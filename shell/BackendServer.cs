using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using Match = System.Text.RegularExpressions.Match;

namespace PaxFerreaStudio
{
    public class BackendServer
    {
        private HttpListener _listener;
        private Thread _thread;
        private volatile bool _running;
        private readonly string _appDir;
        private readonly string _webDir;
        private readonly string _settingsPath;
        private readonly JavaScriptSerializer _json;
        private readonly Func<string, string> _pickFolderCallback;
        private readonly Func<string, string> _pickFileCallback;
        private readonly Action _requestExitCallback;
        private readonly object _indexLock = new object();
        private Dictionary<string, Dictionary<string, object>> _spriteIndex = null;
        private Dictionary<string, string> _locCache = null;
        private readonly MapEngine _mapEngine = new MapEngine();

        public string AppVersion = "3.5.0";
        public string Repo = "RespectFoxy/PaxFerrea-Studio";
        public string ModPath = "";
        public string VanillaPath = "";
        public string Language = "it";
        public string ClientId = "";
        private DateTime _lastCollabHeartbeatUtc = DateTime.MinValue;
        private string _lastCollabUserId = "";
        private DateTime _lastPresenceDiskWriteUtc = DateTime.MinValue;
        private string _lastPresenceKey = "";
        private volatile bool _copyActive = false;
        private int _copyDone = 0;
        private int _copyTotal = 0;
        private string _copyCurrent = "";
        private DateTime _copyStartUtc = DateTime.MinValue;
        public int Port { get; private set; }
        public string BaseUrl { get { return "http://127.0.0.1:" + Port + "/"; } }

        public BackendServer(string appDir, Func<string, string> pickFolderCallback, Func<string, string> pickFileCallback, Action requestExitCallback)
        {
            _appDir = appDir;
            _webDir = Path.Combine(appDir, "web");
            _pickFolderCallback = pickFolderCallback;
            _pickFileCallback = pickFileCallback;
            _requestExitCallback = requestExitCallback;
            _json = new JavaScriptSerializer();
            _json.MaxJsonLength = 64 * 1024 * 1024;

            string localData = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PaxFerreaStudio");
            if (!Directory.Exists(localData)) Directory.CreateDirectory(localData);
            _settingsPath = Path.Combine(localData, "settings.json");

            LoadVersionInfo();
            LoadSettings();
            if (string.IsNullOrEmpty(VanillaPath))
                VanillaPath = DetectVanillaPath();
        }

        private void LoadVersionInfo()
        {
            try
            {
                string vp = Path.Combine(_appDir, "version.json");
                if (File.Exists(vp))
                {
                    Dictionary<string, object> d = _json.Deserialize<Dictionary<string, object>>(File.ReadAllText(vp, Encoding.UTF8));
                    if (d.ContainsKey("version")) AppVersion = Convert.ToString(d["version"]);
                    if (d.ContainsKey("repo")) Repo = Convert.ToString(d["repo"]);
                }
            }
            catch { }
        }

        private void LoadSettings()
        {
            try
            {
                if (File.Exists(_settingsPath))
                {
                    Dictionary<string, object> d = _json.Deserialize<Dictionary<string, object>>(File.ReadAllText(_settingsPath, Encoding.UTF8));
                    if (d.ContainsKey("mod_path")) ModPath = Convert.ToString(d["mod_path"] ?? "");
                    if (d.ContainsKey("vanilla_path")) VanillaPath = Convert.ToString(d["vanilla_path"] ?? "");
                    if (d.ContainsKey("lang") && !string.IsNullOrWhiteSpace(Convert.ToString(d["lang"]))) Language = Convert.ToString(d["lang"]).Trim().ToLowerInvariant();
                    if (d.ContainsKey("client_id") && !string.IsNullOrWhiteSpace(Convert.ToString(d["client_id"]))) ClientId = Convert.ToString(d["client_id"]).Trim();
                }
            }
            catch { }
            if (string.IsNullOrEmpty(ClientId))
            {
                ClientId = "u_" + Guid.NewGuid().ToString("N").Substring(0, 8);
                SaveSettings();
            }
        }

        private void SaveSettings()
        {
            try
            {
                Dictionary<string, object> d = new Dictionary<string, object>();
                d["mod_path"] = ModPath ?? "";
                d["vanilla_path"] = VanillaPath ?? "";
                d["lang"] = string.IsNullOrEmpty(Language) ? "it" : Language;
                d["client_id"] = string.IsNullOrEmpty(ClientId) ? ("u_" + Guid.NewGuid().ToString("N").Substring(0, 8)) : ClientId;
                File.WriteAllText(_settingsPath, _json.Serialize(d), new UTF8Encoding(false));
            }
            catch { }
        }

        private static string DetectVanillaPath()
        {
            string[] candidates = new string[]
            {
                @"C:\Program Files (x86)\Steam\steamapps\common\Hearts of Iron IV",
                @"C:\Program Files\Steam\steamapps\common\Hearts of Iron IV",
                @"D:\SteamLibrary\steamapps\common\Hearts of Iron IV",
                @"E:\SteamLibrary\steamapps\common\Hearts of Iron IV"
            };
            for (int i = 0; i < candidates.Length; i++)
            {
                if (Directory.Exists(candidates[i]) && File.Exists(Path.Combine(candidates[i], "hoi4.exe")))
                    return candidates[i];
            }
            return "";
        }

        private static int GetFreePort()
        {
            TcpListener tl = new TcpListener(IPAddress.Loopback, 0);
            tl.Start();
            int port = ((IPEndPoint)tl.LocalEndpoint).Port;
            tl.Stop();
            return port;
        }

        public void Start()
        {
            Port = GetFreePort();
            _listener = new HttpListener();
            _listener.Prefixes.Add(BaseUrl);
            _listener.Start();
            _running = true;
            _thread = new Thread(ListenLoop);
            _thread.IsBackground = true;
            _thread.Start();
        }

        public void Stop()
        {
            _running = false;
            try
            {
                string cid = !string.IsNullOrEmpty(_lastCollabUserId) ? _lastCollabUserId : ClientId;
                if (!string.IsNullOrEmpty(ModPath) && !string.IsNullOrEmpty(cid))
                {
                    string pf = Path.Combine(ModPath, ".pf_collab", "presence_" + cid + ".json");
                    if (File.Exists(pf)) File.Delete(pf);
                }
            }
            catch { }
            try
            {
                if (_listener != null)
                {
                    _listener.Stop();
                    _listener.Close();
                }
            }
            catch { }
        }

        private void InvalidateIndexes()
        {
            lock (_indexLock)
            {
                _spriteIndex = null;
                _locCache = null;
            }
            _mapEngine.Invalidate();
        }

        private Dictionary<string, Dictionary<string, object>> EnsureSpriteIndex()
        {
            lock (_indexLock)
            {
                if (_spriteIndex != null) return _spriteIndex;
                Dictionary<string, Dictionary<string, object>> idx = new Dictionary<string, Dictionary<string, object>>(StringComparer.OrdinalIgnoreCase);
                string[] roots = new string[] { VanillaPath, ModPath };
                string[] tags = new string[] { "vanilla", "mod" };
                for (int r = 0; r < roots.Length; r++)
                {
                    if (string.IsNullOrEmpty(roots[r])) continue;
                    string iface = Path.Combine(roots[r], "interface");
                    if (!Directory.Exists(iface)) continue;
                    string[] gfxs;
                    try { gfxs = Directory.GetFiles(iface, "*.gfx", SearchOption.AllDirectories); }
                    catch { continue; }
                    for (int i = 0; i < gfxs.Length; i++)
                    {
                        try
                        {
                            string text = File.ReadAllText(gfxs[i], Encoding.UTF8);
                            List<Dictionary<string, object>> parsed = PdxParser.ParseSprites(text, tags[r]);
                            for (int j = 0; j < parsed.Count; j++)
                            {
                                string name = Convert.ToString(parsed[j]["name"]);
                                if (!string.IsNullOrEmpty(name))
                                {
                                    parsed[j]["img_url"] = "/api/gfx/sprite-img?name=" + Uri.EscapeDataString(name);
                                    idx[name] = parsed[j];
                                }
                            }
                        }
                        catch { }
                    }
                }
                _spriteIndex = idx;
                return _spriteIndex;
            }
        }

        private Dictionary<string, string> EnsureLocCache()
        {
            lock (_indexLock)
            {
                if (_locCache != null) return _locCache;
                _locCache = PdxParser.LoadLocalisationMap(ModPath, VanillaPath);
                return _locCache;
            }
        }

        private void ListenLoop()
        {
            while (_running)
            {
                try
                {
                    HttpListenerContext ctx = _listener.GetContext();
                    ThreadPool.QueueUserWorkItem(HandleRequest, ctx);
                }
                catch
                {
                    if (!_running) break;
                }
            }
        }

        private void HandleRequest(object state)
        {
            HttpListenerContext ctx = (HttpListenerContext)state;
            try
            {
                string path = ctx.Request.Url.AbsolutePath;
                if (path.StartsWith("/api/", StringComparison.OrdinalIgnoreCase))
                    HandleApi(ctx, path);
                else
                    ServeStatic(ctx, path);
            }
            catch (Exception ex)
            {
                try
                {
                    Dictionary<string, object> err = new Dictionary<string, object>();
                    err["ok"] = false;
                    err["error"] = ex.Message;
                    WriteJson(ctx.Response, err, 500);
                }
                catch { }
            }
            finally
            {
                try { ctx.Response.Close(); } catch { }
            }
        }

        private void ServeStatic(HttpListenerContext ctx, string path)
        {
            if (path == "/" || string.IsNullOrEmpty(path)) path = "/index.html";
            string rel = path.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
            string full = Path.GetFullPath(Path.Combine(_webDir, rel));
            string webRoot = Path.GetFullPath(_webDir);
            if (!full.StartsWith(webRoot, StringComparison.OrdinalIgnoreCase) || !File.Exists(full))
            {
                ctx.Response.StatusCode = 404;
                byte[] msg = Encoding.UTF8.GetBytes("Not found");
                ctx.Response.OutputStream.Write(msg, 0, msg.Length);
                return;
            }
            byte[] bytes = File.ReadAllBytes(full);
            ctx.Response.ContentType = GetMimeType(full);
            ctx.Response.Headers.Add("Cache-Control", "no-cache, no-store, must-revalidate");
            ctx.Response.ContentLength64 = bytes.Length;
            ctx.Response.OutputStream.Write(bytes, 0, bytes.Length);
        }

        private static string GetMimeType(string filePath)
        {
            string ext = Path.GetExtension(filePath).ToLowerInvariant();
            if (ext == ".html") return "text/html; charset=utf-8";
            if (ext == ".css") return "text/css; charset=utf-8";
            if (ext == ".js") return "application/javascript; charset=utf-8";
            if (ext == ".json") return "application/json; charset=utf-8";
            if (ext == ".svg") return "image/svg+xml";
            if (ext == ".png") return "image/png";
            if (ext == ".jpg" || ext == ".jpeg") return "image/jpeg";
            if (ext == ".ico") return "image/x-icon";
            if (ext == ".webp") return "image/webp";
            if (ext == ".md" || ext == ".txt") return "text/plain; charset=utf-8";
            return "application/octet-stream";
        }

        private Dictionary<string, object> ReadJsonBody(HttpListenerRequest req)
        {
            using (StreamReader sr = new StreamReader(req.InputStream, Encoding.UTF8))
            {
                string body = sr.ReadToEnd();
                if (string.IsNullOrWhiteSpace(body)) return new Dictionary<string, object>();
                return _json.Deserialize<Dictionary<string, object>>(body);
            }
        }

        private void WriteJson(HttpListenerResponse resp, object obj, int statusCode)
        {
            string s = _json.Serialize(obj);
            byte[] bytes = Encoding.UTF8.GetBytes(s);
            resp.StatusCode = statusCode;
            resp.ContentType = "application/json; charset=utf-8";
            resp.Headers.Add("Cache-Control", "no-cache");
            resp.ContentLength64 = bytes.Length;
            resp.OutputStream.Write(bytes, 0, bytes.Length);
        }

        private static bool IsProtectedReadOnlyPath(string fullPath, string vanillaPath)
        {
            string norm = Path.GetFullPath(fullPath).ToLowerInvariant();
            if (!string.IsNullOrEmpty(vanillaPath))
            {
                string vnorm = Path.GetFullPath(vanillaPath).ToLowerInvariant();
                if (norm.StartsWith(vnorm, StringComparison.OrdinalIgnoreCase)) return true;
            }
            if (norm.Contains(@"\steamapps\common\hearts of iron iv")) return true;
            if (norm.Contains(@"\steamapps\workshop\content\394360")) return true;
            return false;
        }

        private void BackupFileIfExists(string targetPath)
        {
            if (!File.Exists(targetPath) || string.IsNullOrEmpty(ModPath)) return;
            try
            {
                string rel = MakeRel(targetPath, ModPath);
                string stamp = DateTime.Now.ToString("yyyyMMdd_HHmmss");
                string modSlug = Regex.Replace(Path.GetFileName(ModPath.TrimEnd('\\', '/')) ?? "mod", @"[^A-Za-z0-9_\-]", "_");
                string localBase = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "PaxFerreaStudio", "backups", modSlug, stamp);
                string bakPath = Path.Combine(localBase, rel);
                string dir = Path.GetDirectoryName(bakPath);
                if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                File.Copy(targetPath, bakPath, true);
            }
            catch { }
        }

        private void CollectGuiRefs(ArrayList nodes, HashSet<string> sprites, HashSet<string> textKeys)
        {
            if (nodes == null) return;
            for (int i = 0; i < nodes.Count; i++)
            {
                Dictionary<string, object> n = nodes[i] as Dictionary<string, object>;
                if (n == null) continue;
                Dictionary<string, object> props = n.ContainsKey("props") ? (n["props"] as Dictionary<string, object>) : null;
                if (props != null)
                {
                    string sp1 = props.ContainsKey("spriteType") ? Convert.ToString(props["spriteType"] ?? "") : "";
                    string sp2 = props.ContainsKey("quadTextureSprite") ? Convert.ToString(props["quadTextureSprite"] ?? "") : "";
                    string txt = props.ContainsKey("text") ? Convert.ToString(props["text"] ?? "") : "";
                    if (!string.IsNullOrEmpty(sp1)) sprites.Add(sp1);
                    if (!string.IsNullOrEmpty(sp2)) sprites.Add(sp2);
                    if (!string.IsNullOrEmpty(txt)) textKeys.Add(txt);
                }
                if (n.ContainsKey("children") && n["children"] is ArrayList)
                    CollectGuiRefs((ArrayList)n["children"], sprites, textKeys);
            }
        }

        private void CollectGuiRefsList(List<Dictionary<string, object>> nodes, HashSet<string> sprites, HashSet<string> textKeys)
        {
            if (nodes == null) return;
            for (int i = 0; i < nodes.Count; i++)
            {
                Dictionary<string, object> n = nodes[i];
                Dictionary<string, object> props = n.ContainsKey("props") ? (n["props"] as Dictionary<string, object>) : null;
                if (props != null)
                {
                    string sp1 = props.ContainsKey("spriteType") ? Convert.ToString(props["spriteType"] ?? "") : "";
                    string sp2 = props.ContainsKey("quadTextureSprite") ? Convert.ToString(props["quadTextureSprite"] ?? "") : "";
                    string txt = props.ContainsKey("text") ? Convert.ToString(props["text"] ?? "") : "";
                    if (!string.IsNullOrEmpty(sp1)) sprites.Add(sp1);
                    if (!string.IsNullOrEmpty(sp2)) sprites.Add(sp2);
                    if (!string.IsNullOrEmpty(txt)) textKeys.Add(txt);
                }
                if (n.ContainsKey("children") && n["children"] is List<Dictionary<string, object>>)
                    CollectGuiRefsList((List<Dictionary<string, object>>)n["children"], sprites, textKeys);
            }
        }

        private void HandleApi(HttpListenerContext ctx, string path)
        {
            HttpListenerRequest req = ctx.Request;
            HttpListenerResponse resp = ctx.Response;

            if (path == "/api/status")
            {
                Dictionary<string, object> d = new Dictionary<string, object>();
                d["ok"] = true;
                d["app_name"] = "Pax Ferrea Studio";
                d["version"] = AppVersion;
                d["repo"] = Repo;
                d["standalone"] = true;
                d["runtime"] = ".NET Framework 4.8 + WebView2";
                d["creators"] = new string[] { "RespectFoxy", "AntiGravity" };
                d["mod_path"] = ModPath;
                d["vanilla_path"] = VanillaPath;
                d["client_id"] = ClientId;
                d["lang"] = Language;
                d["mod_exists"] = !string.IsNullOrEmpty(ModPath) && Directory.Exists(ModPath);
                d["vanilla_exists"] = !string.IsNullOrEmpty(VanillaPath) && Directory.Exists(VanillaPath);
                WriteJson(resp, d, 200);
                return;
            }

            if (path == "/api/pick-folder" && req.HttpMethod == "POST")
            {
                Dictionary<string, object> body = ReadJsonBody(req);
                string title = body.ContainsKey("title") ? Convert.ToString(body["title"]) : "Seleziona cartella";
                string selected = _pickFolderCallback != null ? _pickFolderCallback(title) : "";
                WriteJson(resp, new Dictionary<string, object> { { "ok", !string.IsNullOrEmpty(selected) }, { "path", selected ?? "" } }, 200);
                return;
            }

            if (path == "/api/pick-file" && req.HttpMethod == "POST")
            {
                Dictionary<string, object> body = ReadJsonBody(req);
                string filter = body.ContainsKey("filter") ? Convert.ToString(body["filter"]) : "Tutti i file (*.*)|*.*";
                string selected = _pickFileCallback != null ? _pickFileCallback(filter) : "";
                WriteJson(resp, new Dictionary<string, object> { { "ok", !string.IsNullOrEmpty(selected) }, { "path", selected ?? "" } }, 200);
                return;
            }

            if (path == "/api/project/set-paths" && req.HttpMethod == "POST")
            {
                Dictionary<string, object> body = ReadJsonBody(req);
                if (body.ContainsKey("mod_path")) ModPath = Convert.ToString(body["mod_path"] ?? "").Trim();
                if (body.ContainsKey("vanilla_path")) VanillaPath = Convert.ToString(body["vanilla_path"] ?? "").Trim();
                if (string.IsNullOrEmpty(VanillaPath)) VanillaPath = DetectVanillaPath();
                SaveSettings();
                InvalidateIndexes();
                WriteJson(resp, new Dictionary<string, object> { { "ok", true }, { "mod_path", ModPath }, { "vanilla_path", VanillaPath } }, 200);
                return;
            }

            if (path == "/api/mod/scan")
            {
                WriteJson(resp, ScanModHealth(), 200);
                return;
            }

            if (path == "/api/mod/nations")
            {
                WriteJson(resp, ListModNations(), 200);
                return;
            }

            if (path == "/api/mod/list-local")
            {
                WriteJson(resp, ListLocalMods(), 200);
                return;
            }

            if (path == "/api/mod/create" && req.HttpMethod == "POST")
            {
                WriteJson(resp, CreateNewMod(ReadJsonBody(req)), 200);
                return;
            }

            if (path == "/api/mod/nation-detail")
            {
                string tag = (req.QueryString["tag"] ?? "").Trim().ToUpperInvariant();
                string src = (req.QueryString["source"] ?? "").Trim().ToLowerInvariant();
                WriteJson(resp, LoadNationDetail(tag, src), 200);
                return;
            }

            if (path == "/api/mod/nation-assets")
            {
                string tag = (req.QueryString["tag"] ?? "").Trim().ToUpperInvariant();
                WriteJson(resp, GetNationAssets(tag), 200);
                return;
            }

            if (path == "/api/gfx/convert-division-icon" && req.HttpMethod == "POST")
            {
                WriteJson(resp, ConvertAndSaveDivisionIcon(ReadJsonBody(req)), 200);
                return;
            }

            if (path == "/api/gfx/convert-portrait" && req.HttpMethod == "POST")
            {
                WriteJson(resp, ConvertAndSavePortrait(ReadJsonBody(req)), 200);
                return;
            }

            if (path == "/api/mod/set-thumbnail" && req.HttpMethod == "POST")
            {
                WriteJson(resp, SaveModThumbnail(ReadJsonBody(req)), 200);
                return;
            }

            if (path == "/api/mod/set-startup-bg" && req.HttpMethod == "POST")
            {
                WriteJson(resp, SaveModStartupBg(ReadJsonBody(req)), 200);
                return;
            }

            if (path == "/api/loc/files")
            {
                WriteJson(resp, ListLocFiles(), 200);
                return;
            }

            if (path == "/api/loc/read")
            {
                string rel = req.QueryString["rel"] ?? "";
                string src = req.QueryString["source"] ?? "mod";
                WriteJson(resp, ReadLocFile(rel, src), 200);
                return;
            }

            if (path == "/api/loc/save" && req.HttpMethod == "POST")
            {
                WriteJson(resp, SaveLocFile(ReadJsonBody(req)), 200);
                return;
            }

            if (path == "/api/mod/inspect")
            {
                WriteJson(resp, InspectModFolder(), 200);
                return;
            }

            if (path == "/api/mod/save-descriptor" && req.HttpMethod == "POST")
            {
                WriteJson(resp, SaveDescriptor(ReadJsonBody(req)), 200);
                return;
            }

            if (path == "/api/mod/open-folder" && req.HttpMethod == "POST")
            {
                Dictionary<string, object> ob = null;
                try { ob = ReadJsonBody(req); } catch { }
                string reqPath = (ob != null && ob.ContainsKey("path")) ? Convert.ToString(ob["path"] ?? "").Trim() : "";
                string target = (!string.IsNullOrEmpty(reqPath) && Directory.Exists(reqPath)) ? reqPath : ModPath;
                if (!string.IsNullOrEmpty(target) && Directory.Exists(target))
                {
                    try { Process.Start("explorer.exe", target); } catch { }
                    WriteJson(resp, new Dictionary<string, object> { { "ok", true }, { "path", target } }, 200);
                }
                else
                {
                    WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", "Nessuna cartella Mod selezionata." } }, 400);
                }
                return;
            }

            if (path == "/api/open-url" && req.HttpMethod == "POST")
            {
                Dictionary<string, object> ub = null;
                try { ub = ReadJsonBody(req); } catch { }
                string url = (ub != null && ub.ContainsKey("url")) ? Convert.ToString(ub["url"] ?? "").Trim() : "";
                if (!url.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                {
                    WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", "URL non valido." } }, 400);
                    return;
                }
                try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); } catch { }
                WriteJson(resp, new Dictionary<string, object> { { "ok", true } }, 200);
                return;
            }

            if (path == "/api/mod/validate-deep")
            {
                WriteJson(resp, ValidateModDeep(), 200);
                return;
            }

            if (path == "/api/collab/heartbeat" && req.HttpMethod == "POST")
            {
                WriteJson(resp, CollabHeartbeat(ReadJsonBody(req)), 200);
                return;
            }

            if (path == "/api/collab/push" && req.HttpMethod == "POST")
            {
                WriteJson(resp, CollabPush(ReadJsonBody(req)), 200);
                return;
            }

            if (path == "/api/collab/pull")
            {
                WriteJson(resp, CollabPull(), 200);
                return;
            }

            if (path == "/api/collab/leave" && req.HttpMethod == "POST")
            {
                WriteJson(resp, CollabLeave(ReadJsonBody(req)), 200);
                return;
            }

            if (path == "/api/collab/detect-cloud")
            {
                WriteJson(resp, CollabDetectCloud(), 200);
                return;
            }

            if (path == "/api/collab/scan-shared")
            {
                WriteJson(resp, CollabScanSharedMods(), 200);
                return;
            }

            if (path == "/api/collab/copy-progress")
            {
                double elapsed = _copyStartUtc == DateTime.MinValue ? 0 : (DateTime.UtcNow - _copyStartUtc).TotalSeconds;
                WriteJson(resp, new Dictionary<string, object>
                {
                    { "ok", true },
                    { "active", _copyActive },
                    { "done", _copyDone },
                    { "total", _copyTotal },
                    { "current", _copyCurrent ?? "" },
                    { "elapsed_sec", Math.Round(elapsed, 1) }
                }, 200);
                return;
            }

            if (path == "/api/collab/setup-shared" && req.HttpMethod == "POST")
            {
                WriteJson(resp, CollabSetupShared(ReadJsonBody(req)), 200);
                return;
            }

            if (path == "/api/collab/policy")
            {
                if (req.HttpMethod == "POST")
                    WriteJson(resp, SaveCollabPolicy(ReadJsonBody(req)), 200);
                else
                    WriteJson(resp, new Dictionary<string, object>
                    {
                        { "ok", true },
                        { "policy", LoadCollabPolicy() },
                        { "is_synced", (DateTime.UtcNow - _lastCollabHeartbeatUtc).TotalSeconds <= 15 }
                    }, 200);
                return;
            }

            if (path == "/api/mod/apply" && req.HttpMethod == "POST")
            {
                string lockErr;
                if (!CheckCollabWriteAllowed(out lockErr))
                {
                    WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", lockErr }, { "collab_blocked", true } }, 403);
                    return;
                }
                Dictionary<string, object> body = ReadJsonBody(req);
                Dictionary<string, object> files = body.ContainsKey("files") ? (body["files"] as Dictionary<string, object>) : null;
                if (string.IsNullOrEmpty(ModPath) || !Directory.Exists(ModPath))
                {
                    WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", "Nessuna cartella Mod selezionata." } }, 400);
                    return;
                }
                if (IsProtectedReadOnlyPath(ModPath, VanillaPath))
                {
                    WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", "BLOCCATO: la cartella vanilla/workshop è in sola lettura." } }, 403);
                    return;
                }
                if (files == null || files.Count == 0)
                {
                    WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", "Nessun file da scrivere." } }, 400);
                    return;
                }
                int written = 0;
                foreach (KeyValuePair<string, object> kv in files)
                {
                    string rel = kv.Key.Replace('/', Path.DirectorySeparatorChar).TrimStart(Path.DirectorySeparatorChar);
                    string target = Path.GetFullPath(Path.Combine(ModPath, rel));
                    if (!target.StartsWith(Path.GetFullPath(ModPath), StringComparison.OrdinalIgnoreCase)) continue;
                    BackupFileIfExists(target);
                    string content = Convert.ToString(kv.Value ?? "");
                    if (target.EndsWith(".yml", StringComparison.OrdinalIgnoreCase))
                        PdxParser.WriteUtf8Bom(target, content);
                    else
                        PdxParser.WriteUtf8NoBom(target, content);
                    written++;
                }
                InvalidateIndexes();
                WriteJson(resp, new Dictionary<string, object> { { "ok", true }, { "written", written }, { "mod_path", ModPath } }, 200);
                return;
            }

            if (path == "/api/lang/list")
            {
                WriteJson(resp, ListLanguagePacks(), 200);
                return;
            }

            if (path == "/api/lang/set" && req.HttpMethod == "POST")
            {
                Dictionary<string, object> body = ReadJsonBody(req);
                string code = body.ContainsKey("lang") ? Convert.ToString(body["lang"]).Trim().ToLowerInvariant() : "it";
                if (string.IsNullOrEmpty(code)) code = "it";
                Language = code;
                SaveSettings();
                WriteJson(resp, new Dictionary<string, object> { { "ok", true }, { "lang", Language } }, 200);
                return;
            }

            if (path == "/api/lang/import" && req.HttpMethod == "POST")
            {
                WriteJson(resp, ImportLanguagePack(ReadJsonBody(req)), 200);
                return;
            }

            if (path == "/api/focus/list")
            {
                WriteJson(resp, ListFocusFiles(), 200);
                return;
            }

            if (path == "/api/map/summary")
            {
                _mapEngine.EnsureLoaded(ModPath, VanillaPath, EnsureLocCache());
                WriteJson(resp, _mapEngine.GetSummary(), 200);
                return;
            }

            if (path == "/api/map/render")
            {
                _mapEngine.EnsureLoaded(ModPath, VanillaPath, EnsureLocCache());
                string mode = req.QueryString["mode"] ?? "political";
                byte[] png = _mapEngine.RenderModePng(mode);
                if (png == null || png.Length == 0) { resp.StatusCode = 404; return; }
                resp.ContentType = "image/png";
                resp.ContentLength64 = png.Length;
                resp.OutputStream.Write(png, 0, png.Length);
                return;
            }

            if (path == "/api/map/pick")
            {
                _mapEngine.EnsureLoaded(ModPath, VanillaPath, EnsureLocCache());
                int mx = 0, my = 0;
                int.TryParse(req.QueryString["x"] ?? "0", out mx);
                int.TryParse(req.QueryString["y"] ?? "0", out my);
                WriteJson(resp, _mapEngine.Pick(mx, my), 200);
                return;
            }

            if (path == "/api/map/state/save" && req.HttpMethod == "POST")
            {
                _mapEngine.EnsureLoaded(ModPath, VanillaPath, EnsureLocCache());
                WriteJson(resp, _mapEngine.SaveState(ReadJsonBody(req), ModPath), 200);
                return;
            }

            if (path == "/api/map/paint" && req.HttpMethod == "POST")
            {
                _mapEngine.EnsureLoaded(ModPath, VanillaPath, EnsureLocCache());
                WriteJson(resp, _mapEngine.Paint(ReadJsonBody(req), ModPath), 200);
                return;
            }

            if (path == "/api/map/state/create" && req.HttpMethod == "POST")
            {
                _mapEngine.EnsureLoaded(ModPath, VanillaPath, EnsureLocCache());
                WriteJson(resp, _mapEngine.CreateState(ReadJsonBody(req), ModPath), 200);
                return;
            }

            if (path == "/api/map/province/save" && req.HttpMethod == "POST")
            {
                _mapEngine.EnsureLoaded(ModPath, VanillaPath, EnsureLocCache());
                WriteJson(resp, _mapEngine.SaveProvince(ReadJsonBody(req), ModPath), 200);
                return;
            }

            if (path == "/api/map/province/create" && req.HttpMethod == "POST")
            {
                _mapEngine.EnsureLoaded(ModPath, VanillaPath, EnsureLocCache());
                WriteJson(resp, _mapEngine.CreateProvince(ReadJsonBody(req), ModPath), 200);
                return;
            }

            if (path == "/api/map/province/draw" && req.HttpMethod == "POST")
            {
                _mapEngine.EnsureLoaded(ModPath, VanillaPath, EnsureLocCache());
                WriteJson(resp, _mapEngine.DrawProvince(ReadJsonBody(req), ModPath), 200);
                return;
            }

            if (path == "/api/map/province/undo" && req.HttpMethod == "POST")
            {
                _mapEngine.EnsureLoaded(ModPath, VanillaPath, EnsureLocCache());
                WriteJson(resp, _mapEngine.UndoProvinceDraw(ModPath), 200);
                return;
            }

            if (path == "/api/map/apply" && req.HttpMethod == "POST")
            {
                _mapEngine.EnsureLoaded(ModPath, VanillaPath, EnsureLocCache());
                WriteJson(resp, _mapEngine.ApplyMapDraft(ModPath), 200);
                return;
            }

            if (path == "/api/map/discard" && req.HttpMethod == "POST")
            {
                WriteJson(resp, _mapEngine.DiscardMapDraft(), 200);
                return;
            }

            if (path == "/api/map/region/save" && req.HttpMethod == "POST")
            {
                _mapEngine.EnsureLoaded(ModPath, VanillaPath, EnsureLocCache());
                WriteJson(resp, _mapEngine.SaveRegion(ReadJsonBody(req), ModPath), 200);
                return;
            }

            if (path == "/api/scenario/load")
            {
                WriteJson(resp, _mapEngine.LoadScenario(ModPath, VanillaPath), 200);
                return;
            }

            if (path == "/api/scenario/save" && req.HttpMethod == "POST")
            {
                WriteJson(resp, _mapEngine.SaveScenario(ReadJsonBody(req), ModPath), 200);
                return;
            }

            if (path == "/api/focus/list-folder" && req.HttpMethod == "POST")
            {
                Dictionary<string, object> body = ReadJsonBody(req);
                string folder = body.ContainsKey("folder") ? Convert.ToString(body["folder"]).Trim() : "";
                List<Dictionary<string, object>> found = new List<Dictionary<string, object>>();
                if (!string.IsNullOrEmpty(folder) && Directory.Exists(folder))
                {
                    string[] dirs = new string[] { folder, Path.Combine(folder, "common", "national_focus") };
                    HashSet<string> seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                    foreach (string d in dirs)
                    {
                        if (!Directory.Exists(d)) continue;
                        try
                        {
                            foreach (string f in Directory.GetFiles(d, "*.txt"))
                            {
                                if (seen.Add(f))
                                {
                                    found.Add(new Dictionary<string, object>
                                    {
                                        { "name", Path.GetFileName(f) },
                                        { "path", f },
                                        { "source", "external" }
                                    });
                                }
                            }
                        }
                        catch { }
                    }
                }
                WriteJson(resp, new Dictionary<string, object> { { "ok", true }, { "files", found } }, 200);
                return;
            }

            if (path == "/api/focus/import" && req.HttpMethod == "POST")
            {
                Dictionary<string, object> body = ReadJsonBody(req);
                string filePath = body.ContainsKey("path") ? Convert.ToString(body["path"]) : "";
                string rawContent = body.ContainsKey("content") ? Convert.ToString(body["content"]) : "";
                string text = "";
                string sourceLabel = string.IsNullOrEmpty(filePath) ? "external.txt" : filePath;
                if (!string.IsNullOrEmpty(rawContent))
                {
                    text = rawContent;
                }
                else if (!string.IsNullOrEmpty(filePath) && File.Exists(filePath))
                {
                    text = File.ReadAllText(filePath, Encoding.UTF8);
                }
                else
                {
                    WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", "File not found" } }, 404);
                    return;
                }
                List<Dictionary<string, object>> trees = PdxParser.ParseFocusTrees(text, sourceLabel);
                for (int i = 0; i < trees.Count; i++)
                {
                    List<Dictionary<string, object>> fs = trees[i]["focuses"] as List<Dictionary<string, object>>;
                    if (fs != null) EnrichFocusesWithLoc(fs);
                }
                WriteJson(resp, new Dictionary<string, object> { { "ok", true }, { "trees", trees } }, 200);
                return;
            }

            if (path == "/api/gfx/sprites")
            {
                string filter = (req.QueryString["q"] ?? "").ToLowerInvariant();
                string cat = (req.QueryString["cat"] ?? "all").ToLowerInvariant();
                int limit = 120, offset = 0;
                int.TryParse(req.QueryString["limit"] ?? "120", out limit);
                int.TryParse(req.QueryString["offset"] ?? "0", out offset);
                if (limit < 1) limit = 60;
                if (limit > 200) limit = 200;
                if (offset < 0) offset = 0;

                Dictionary<string, Dictionary<string, object>> idx = EnsureSpriteIndex();
                Dictionary<string, int> counts = new Dictionary<string, int>
                {
                    { "all", 0 }, { "goals", 0 }, { "ideas", 0 }, { "portraits", 0 },
                    { "events", 0 }, { "decisions", 0 }, { "tech", 0 }, { "units", 0 },
                    { "flags", 0 }, { "gui", 0 }
                };
                List<Dictionary<string, object>> matches = new List<Dictionary<string, object>>();
                foreach (KeyValuePair<string, Dictionary<string, object>> kv in idx)
                {
                    Dictionary<string, object> sp = kv.Value;
                    string name = kv.Key.ToLowerInvariant();
                    string tex = Convert.ToString(sp["texturefile"]).ToLowerInvariant();
                    if (!string.IsNullOrEmpty(filter) && !name.Contains(filter) && !tex.Contains(filter)) continue;

                    string spCat = "gui";
                    if (name.Contains("goal") || name.Contains("focus") || tex.Contains("/goals/")) spCat = "goals";
                    else if (name.Contains("idea") || name.Contains("spirit") || tex.Contains("/ideas/") || name.Contains("advisor") || name.Contains("minister") || name.Contains("mio")) spCat = "ideas";
                    else if (name.Contains("portrait") || tex.Contains("/leaders/") || name.Contains("general") || name.Contains("admiral") || name.Contains("operative") || name.Contains("scientist")) spCat = "portraits";
                    else if (name.Contains("report_event") || name.Contains("news_event") || tex.Contains("/event_pictures/")) spCat = "events";
                    else if (name.Contains("decision") || tex.Contains("/decisions/")) spCat = "decisions";
                    else if (name.Contains("tech") || tex.Contains("/technologies/") || name.Contains("equipment") || name.Contains("tank") || name.Contains("plane") || name.Contains("ship") || name.Contains("weapon") || name.Contains("doctrine")) spCat = "tech";
                    else if (name.Contains("counter") || name.Contains("division") || name.Contains("unit") || name.Contains("battalion") || name.Contains("trait") || name.Contains("medal")) spCat = "units";
                    else if (name.Contains("flag") || name.Contains("ideology") || tex.Contains("/ideologies/") || name.Contains("autonomy") || name.Contains("faction")) spCat = "flags";

                    counts["all"] = counts["all"] + 1;
                    counts[spCat] = counts[spCat] + 1;
                    if (cat != "all" && spCat != cat) continue;
                    matches.Add(sp);
                }
                List<Dictionary<string, object>> page = new List<Dictionary<string, object>>();
                for (int i = offset; i < matches.Count && page.Count < limit; i++)
                    page.Add(matches[i]);
                WriteJson(resp, new Dictionary<string, object>
                {
                    { "ok", true },
                    { "total", matches.Count },
                    { "offset", offset },
                    { "limit", limit },
                    { "counts", counts },
                    { "sprites", page }
                }, 200);
                return;
            }

            if (path == "/api/gfx/sprite-img")
            {
                string name = req.QueryString["name"] ?? "";
                int frame = 1;
                int.TryParse(req.QueryString["frame"] ?? "1", out frame);
                Dictionary<string, Dictionary<string, object>> idx = EnsureSpriteIndex();
                if (string.IsNullOrEmpty(name) || !idx.ContainsKey(name))
                {
                    resp.StatusCode = 404;
                    return;
                }
                Dictionary<string, object> sp = idx[name];
                string absPath = sp.ContainsKey("abs_path") ? Convert.ToString(sp["abs_path"]) : "";
                string rel = sp.ContainsKey("texturefile") ? Convert.ToString(sp["texturefile"]) : "";
                int frames = sp.ContainsKey("noOfFrames") ? Convert.ToInt32(sp["noOfFrames"]) : 1;
                string resolved = ResolveAssetPath(absPath, rel);
                if (string.IsNullOrEmpty(resolved) || !File.Exists(resolved))
                {
                    resp.StatusCode = 404;
                    return;
                }
                byte[] png = ImageCodec.LoadAsPngBytes(resolved, frames, frame);
                resp.StatusCode = 200;
                resp.ContentType = "image/png";
                resp.Headers.Add("Cache-Control", "public, max-age=120");
                resp.ContentLength64 = png.Length;
                resp.OutputStream.Write(png, 0, png.Length);
                return;
            }

            if (path == "/api/gfx/guis")
            {
                WriteJson(resp, ListGuiFiles(), 200);
                return;
            }

            if (path == "/api/gfx/gui-detail")
            {
                string filePath = req.QueryString["path"] ?? "";
                if (string.IsNullOrEmpty(filePath) || !File.Exists(filePath))
                {
                    WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", "GUI file not found" } }, 404);
                    return;
                }
                string text = File.ReadAllText(filePath, Encoding.UTF8);
                List<Dictionary<string, object>> windows = PdxParser.ParseGuiDocument(text);
                HashSet<string> refSprites = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                HashSet<string> refKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                CollectGuiRefsList(windows, refSprites, refKeys);

                Dictionary<string, Dictionary<string, object>> idx = EnsureSpriteIndex();
                Dictionary<string, object> spriteMap = new Dictionary<string, object>();
                foreach (string s in refSprites)
                {
                    if (idx.ContainsKey(s)) spriteMap[s] = idx[s];
                }

                Dictionary<string, string> allLoc = EnsureLocCache();
                Dictionary<string, string> locMap = new Dictionary<string, string>();
                foreach (string k in refKeys)
                {
                    if (allLoc.ContainsKey(k)) locMap[k] = allLoc[k];
                }

                WriteJson(resp, new Dictionary<string, object>
                {
                    { "ok", true },
                    { "path", filePath },
                    { "name", Path.GetFileName(filePath) },
                    { "windows", windows },
                    { "sprites", spriteMap },
                    { "loc", locMap },
                    { "raw", text }
                }, 200);
                return;
            }

            if (path == "/api/gfx/gui-save" && req.HttpMethod == "POST")
            {
                Dictionary<string, object> body = ReadJsonBody(req);
                string fileName = body.ContainsKey("name") ? Path.GetFileName(Convert.ToString(body["name"])) : "custom.gui";
                ArrayList windows = body.ContainsKey("windows") ? (body["windows"] as ArrayList) : null;
                if (string.IsNullOrEmpty(ModPath) || !Directory.Exists(ModPath))
                {
                    WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", "Nessuna cartella Mod selezionata." } }, 400);
                    return;
                }
                if (IsProtectedReadOnlyPath(ModPath, VanillaPath))
                {
                    WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", "Vanilla è in sola lettura." } }, 403);
                    return;
                }
                string target = Path.Combine(ModPath, "interface", fileName);
                BackupFileIfExists(target);
                string serialized = PdxParser.SerializeGuiDocument(windows);
                PdxParser.WriteUtf8NoBom(target, serialized);
                WriteJson(resp, new Dictionary<string, object> { { "ok", true }, { "path", target } }, 200);
                return;
            }

            if (path == "/api/gfx/image")
            {
                string filePath = req.QueryString["path"] ?? "";
                string rel = req.QueryString["rel"] ?? "";
                int frames = 1, frame = 1;
                int.TryParse(req.QueryString["frames"] ?? "1", out frames);
                int.TryParse(req.QueryString["frame"] ?? "1", out frame);
                string resolved = ResolveAssetPath(filePath, rel);
                if (string.IsNullOrEmpty(resolved) || !File.Exists(resolved))
                {
                    resp.StatusCode = 404;
                    return;
                }
                byte[] png = ImageCodec.LoadAsPngBytes(resolved, frames, frame);
                resp.StatusCode = 200;
                resp.ContentType = "image/png";
                resp.ContentLength64 = png.Length;
                resp.OutputStream.Write(png, 0, png.Length);
                return;
            }

            if (path == "/api/gfx/convert-flag" && req.HttpMethod == "POST")
            {
                WriteJson(resp, ConvertAndSaveFlag(ReadJsonBody(req)), 200);
                return;
            }

            if ((path == "/api/gfx/export-icon" || path == "/api/gfx/adapt") && req.HttpMethod == "POST")
            {
                Dictionary<string, object> body = ReadJsonBody(req);
                string dataUrl = body.ContainsKey("data_url") ? Convert.ToString(body["data_url"]) : "";
                string spriteName = body.ContainsKey("name") ? Convert.ToString(body["name"]) : "GFX_goal_custom";
                string format = body.ContainsKey("format") ? Convert.ToString(body["format"]).ToLowerInvariant() : "tga";
                string folder = body.ContainsKey("folder") ? Convert.ToString(body["folder"]).Trim('/', '\\') : "goals";
                int outW = body.ContainsKey("width") ? Convert.ToInt32(body["width"]) : 0;
                int outH = body.ContainsKey("height") ? Convert.ToInt32(body["height"]) : 0;
                bool registerGfx = body.ContainsKey("register_gfx") && Convert.ToBoolean(body["register_gfx"]);

                string fileBase = spriteName.StartsWith("GFX_", StringComparison.OrdinalIgnoreCase)
                    ? spriteName.Substring(4)
                    : spriteName;
                fileBase = Path.GetFileNameWithoutExtension(fileBase);

                string rootOut = !string.IsNullOrEmpty(ModPath)
                    ? Path.Combine(ModPath, "gfx", "interface", folder)
                    : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "PaxFerreaStudio_Exports");
                if (IsProtectedReadOnlyPath(rootOut, VanillaPath))
                {
                    WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", "Cannot export into read-only vanilla/workshop folder." } }, 403);
                    return;
                }
                int comma = dataUrl.IndexOf(',');
                if (comma < 0)
                {
                    WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", "Invalid image data" } }, 400);
                    return;
                }
                byte[] rawPng = Convert.FromBase64String(dataUrl.Substring(comma + 1));
                if (!Directory.Exists(rootOut)) Directory.CreateDirectory(rootOut);
                string ext = (format == "png") ? "png" : "tga";
                string outPath = Path.Combine(rootOut, fileBase + "." + ext);

                using (MemoryStream ms = new MemoryStream(rawPng))
                using (Bitmap src = new Bitmap(ms))
                {
                    Bitmap finalBmp = src;
                    bool disposeFinal = false;
                    if (outW > 0 && outH > 0 && (src.Width != outW || src.Height != outH))
                    {
                        finalBmp = new Bitmap(outW, outH, PixelFormat.Format32bppArgb);
                        disposeFinal = true;
                        using (Graphics g = Graphics.FromImage(finalBmp))
                        {
                            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                            g.SmoothingMode = SmoothingMode.HighQuality;
                            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                            g.DrawImage(src, 0, 0, outW, outH);
                        }
                    }
                    try
                    {
                        if (ext == "png") finalBmp.Save(outPath, ImageFormat.Png);
                        else ImageCodec.SaveTga32(finalBmp, outPath);
                    }
                    finally
                    {
                        if (disposeFinal) finalBmp.Dispose();
                    }
                }

                string relTex = "gfx/interface/" + folder.Replace('\\', '/') + "/" + fileBase + "." + ext;
                if (registerGfx && !string.IsNullOrEmpty(ModPath) && Directory.Exists(ModPath))
                {
                    string gfxFile = Path.Combine(ModPath, "interface", "pax_ferrea_studio_custom.gfx");
                    string entry = string.Format("\tspriteType = {{\n\t\tname = \"{0}\"\n\t\ttexturefile = \"{1}\"\n\t}}\n", spriteName, relTex);
                    if (!File.Exists(gfxFile))
                    {
                        PdxParser.WriteUtf8NoBom(gfxFile, "spriteTypes = {\n" + entry + "}\n");
                    }
                    else
                    {
                        string existing = File.ReadAllText(gfxFile, Encoding.UTF8);
                        if (!existing.Contains("\"" + spriteName + "\""))
                        {
                            int lastBrace = existing.LastIndexOf('}');
                            if (lastBrace >= 0)
                                existing = existing.Insert(lastBrace, entry);
                            else
                                existing = existing + "\nspriteTypes = {\n" + entry + "}\n";
                            PdxParser.WriteUtf8NoBom(gfxFile, existing);
                        }
                    }
                }

                // Update live sprite index immediately
                lock (_indexLock)
                {
                    if (_spriteIndex != null)
                    {
                        _spriteIndex[spriteName] = new Dictionary<string, object>
                        {
                            { "name", spriteName },
                            { "type", "spriteType" },
                            { "texturefile", relTex },
                            { "abs_path", outPath },
                            { "noOfFrames", 1 },
                            { "source", "mod" },
                            { "img_url", "/api/gfx/sprite-img?name=" + Uri.EscapeDataString(spriteName) }
                        };
                    }
                }

                WriteJson(resp, new Dictionary<string, object>
                {
                    { "ok", true },
                    { "path", outPath },
                    { "sprite_name", spriteName },
                    { "texturefile", relTex },
                    { "img_url", "/api/gfx/sprite-img?name=" + Uri.EscapeDataString(spriteName) + "&t=" + DateTime.UtcNow.Ticks }
                }, 200);
                return;
            }

            if (path == "/api/export/mod-zip" && req.HttpMethod == "POST")
            {
                Dictionary<string, object> body = ReadJsonBody(req);
                string modName = body.ContainsKey("mod_name") ? Convert.ToString(body["mod_name"]) : "PaxFerrea_Mod";
                Dictionary<string, object> files = body.ContainsKey("files") ? (body["files"] as Dictionary<string, object>) : null;
                if (files == null || files.Count == 0)
                {
                    WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", "No files to export." } }, 400);
                    return;
                }
                string safeName = modName.Replace(' ', '_').Replace('/', '_').Replace('\\', '_').Replace(':', '_');
                string outDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "PaxFerreaStudio_Exports");
                if (!Directory.Exists(outDir)) Directory.CreateDirectory(outDir);
                string zipPath = Path.Combine(outDir, safeName + ".zip");
                if (File.Exists(zipPath)) File.Delete(zipPath);
                using (ZipArchive zip = ZipFile.Open(zipPath, ZipArchiveMode.Create))
                {
                    foreach (KeyValuePair<string, object> kv in files)
                    {
                        string entryName = kv.Key.Replace('\\', '/').TrimStart('/');
                        string content = Convert.ToString(kv.Value ?? "");
                        ZipArchiveEntry entry = zip.CreateEntry(entryName);
                        using (Stream s = entry.Open())
                        {
                            Encoding enc = entryName.EndsWith(".yml", StringComparison.OrdinalIgnoreCase)
                                ? new UTF8Encoding(true)
                                : new UTF8Encoding(false);
                            byte[] bytes = enc.GetBytes(content);
                            if (entryName.EndsWith(".yml", StringComparison.OrdinalIgnoreCase))
                            {
                                byte[] bom = enc.GetPreamble();
                                s.Write(bom, 0, bom.Length);
                            }
                            s.Write(bytes, 0, bytes.Length);
                        }
                    }
                }
                WriteJson(resp, new Dictionary<string, object> { { "ok", true }, { "path", zipPath }, { "count", files.Count } }, 200);
                return;
            }

            if (path == "/api/update/check")
            {
                WriteJson(resp, GitHubUpdater.CheckLatest(Repo, AppVersion), 200);
                return;
            }

            if (path == "/api/update/install" && req.HttpMethod == "POST")
            {
                Dictionary<string, object> body = ReadJsonBody(req);
                string dlUrl = body.ContainsKey("download_url") ? Convert.ToString(body["download_url"]) : "";
                string ver = body.ContainsKey("version") ? Convert.ToString(body["version"]) : "latest";
                Dictionary<string, object> ures = GitHubUpdater.DownloadAndLaunchInstaller(dlUrl, ver, _appDir);
                WriteJson(resp, ures, 200);
                if (ures.ContainsKey("ok") && ures["ok"] is bool && (bool)ures["ok"] && _requestExitCallback != null)
                {
                    ThreadPool.QueueUserWorkItem(delegate
                    {
                        Thread.Sleep(500);
                        try { _requestExitCallback(); } catch { }
                    });
                }
                return;
            }

            WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", "Unknown endpoint: " + path } }, 404);
        }

        private string ResolveAssetPath(string absPath, string rel)
        {
            if (!string.IsNullOrEmpty(absPath) && File.Exists(absPath)) return absPath;
            if (!string.IsNullOrEmpty(rel))
            {
                string r = rel.Replace('/', Path.DirectorySeparatorChar).TrimStart(Path.DirectorySeparatorChar);
                if (!string.IsNullOrEmpty(ModPath))
                {
                    string mp = Path.Combine(ModPath, r);
                    if (File.Exists(mp)) return mp;
                }
                if (!string.IsNullOrEmpty(VanillaPath))
                {
                    string vp = Path.Combine(VanillaPath, r);
                    if (File.Exists(vp)) return vp;
                }
            }
            return "";
        }

        private Dictionary<string, object> ScanModHealth()
        {
            Dictionary<string, object> res = new Dictionary<string, object>();
            if (string.IsNullOrEmpty(ModPath) || !Directory.Exists(ModPath))
            {
                res["ok"] = false;
                res["error"] = "No mod folder selected.";
                return res;
            }
            int txtCount = 0, guiCount = 0, gfxCount = 0, ymlCount = 0;
            List<string> issues = new List<string>();

            ScanCategory(Path.Combine(ModPath, "common"), "*.txt", ref txtCount, issues, true);
            ScanCategory(Path.Combine(ModPath, "events"), "*.txt", ref txtCount, issues, true);
            ScanCategory(Path.Combine(ModPath, "interface"), "*.gui", ref guiCount, issues, true);
            ScanCategory(Path.Combine(ModPath, "interface"), "*.gfx", ref gfxCount, issues, true);

            string locDir = Path.Combine(ModPath, "localisation");
            if (Directory.Exists(locDir))
            {
                string[] ymls = Directory.GetFiles(locDir, "*.yml", SearchOption.AllDirectories);
                ymlCount = ymls.Length;
                for (int i = 0; i < ymls.Length && issues.Count < 40; i++)
                {
                    if (!PdxParser.HasUtf8Bom(ymls[i]))
                        issues.Add("Missing UTF-8 BOM: " + MakeRel(ymls[i], ModPath));
                }
            }

            res["ok"] = true;
            res["mod_path"] = ModPath;
            res["txt_count"] = txtCount;
            res["gui_count"] = guiCount;
            res["gfx_count"] = gfxCount;
            res["yml_count"] = ymlCount;
            res["issues_count"] = issues.Count;
            res["issues"] = issues;
            return res;
        }

        private static void ScanCategory(string dir, string pattern, ref int count, List<string> issues, bool checkBraces)
        {
            if (!Directory.Exists(dir)) return;
            string[] files = Directory.GetFiles(dir, pattern, SearchOption.AllDirectories);
            count += files.Length;
            if (!checkBraces) return;
            for (int i = 0; i < files.Length && issues.Count < 40; i++)
            {
                try
                {
                    int bal, line;
                    string txt = File.ReadAllText(files[i], Encoding.UTF8);
                    if (!PdxParser.CheckBraceBalance(txt, out bal, out line))
                    {
                        issues.Add(string.Format("Unbalanced braces (balance={0}, line={1}): {2}", bal, line, Path.GetFileName(files[i])));
                    }
                }
                catch { }
            }
        }

        private static string MakeRel(string full, string root)
        {
            if (full.StartsWith(root, StringComparison.OrdinalIgnoreCase))
                return full.Substring(root.Length).TrimStart('\\', '/');
            return full;
        }

        private Dictionary<string, object> ListFocusFiles()
        {
            List<Dictionary<string, object>> items = new List<Dictionary<string, object>>();
            AddFilesFrom(items, !string.IsNullOrEmpty(ModPath) ? Path.Combine(ModPath, "common", "national_focus") : "", "*.txt", "mod");
            AddFilesFrom(items, !string.IsNullOrEmpty(VanillaPath) ? Path.Combine(VanillaPath, "common", "national_focus") : "", "*.txt", "vanilla");
            return new Dictionary<string, object> { { "ok", true }, { "files", items } };
        }

        private Dictionary<string, object> ListGuiFiles()
        {
            List<Dictionary<string, object>> items = new List<Dictionary<string, object>>();
            AddGuiFilesFrom(items, !string.IsNullOrEmpty(ModPath) ? Path.Combine(ModPath, "interface") : "", "mod");
            AddGuiFilesFrom(items, !string.IsNullOrEmpty(VanillaPath) ? Path.Combine(VanillaPath, "interface") : "", "vanilla");
            return new Dictionary<string, object> { { "ok", true }, { "files", items } };
        }

        private Dictionary<string, object> ConvertAndSaveFlag(Dictionary<string, object> body)
        {
            string dataUrl = body.ContainsKey("data_url") ? Convert.ToString(body["data_url"]) : "";
            string tag = body.ContainsKey("tag") ? Convert.ToString(body["tag"]).Trim().ToUpperInvariant() : "NEW";
            string ideology = body.ContainsKey("ideology") ? Convert.ToString(body["ideology"]).Trim().ToLowerInvariant() : "neutrality";
            if (tag.Length > 3) tag = tag.Substring(0, 3);
            if (string.IsNullOrEmpty(ModPath) || !Directory.Exists(ModPath))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Seleziona o crea prima una Mod nel Mod Hub." } };
            if (IsProtectedReadOnlyPath(ModPath, VanillaPath))
                return new Dictionary<string, object> { { "ok", false }, { "error", "BLOCCATO: impossibile scrivere in Vanilla/Workshop." } };
            int comma = dataUrl.IndexOf(',');
            if (comma < 0)
                return new Dictionary<string, object> { { "ok", false }, { "error", "Immagine non valida." } };

            byte[] rawPng = Convert.FromBase64String(dataUrl.Substring(comma + 1));
            List<string> written = new List<string>();
            int[] ws = new int[] { 82, 41, 10 };
            int[] hs = new int[] { 52, 26, 7 };
            string[] subs = new string[] { "", "medium", "small" };
            using (MemoryStream ms = new MemoryStream(rawPng))
            using (Bitmap src = new Bitmap(ms))
            {
                for (int i = 0; i < 3; i++)
                {
                    string dir = string.IsNullOrEmpty(subs[i]) ? Path.Combine(ModPath, "gfx", "flags") : Path.Combine(ModPath, "gfx", "flags", subs[i]);
                    Directory.CreateDirectory(dir);
                    using (Bitmap bmp = new Bitmap(ws[i], hs[i], PixelFormat.Format32bppArgb))
                    {
                        using (Graphics g = Graphics.FromImage(bmp))
                        {
                            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                            g.SmoothingMode = SmoothingMode.HighQuality;
                            g.DrawImage(src, 0, 0, ws[i], hs[i]);
                        }
                        string p1 = Path.Combine(dir, tag + ".tga");
                        ImageCodec.SaveTga32(bmp, p1);
                        written.Add(MakeRel(p1, ModPath));
                        if (!string.IsNullOrEmpty(ideology))
                        {
                            string p2 = Path.Combine(dir, tag + "_" + ideology + ".tga");
                            ImageCodec.SaveTga32(bmp, p2);
                            written.Add(MakeRel(p2, ModPath));
                        }
                    }
                }
            }
            string relMain = "gfx/flags/" + tag + ".tga";
            return new Dictionary<string, object>
            {
                { "ok", true },
                { "files", written },
                { "flag_url", "/api/gfx/image?rel=" + Uri.EscapeDataString(relMain) + "&t=" + DateTime.UtcNow.Ticks }
            };
        }

        private string ResolveFlagUrl(string tag, string rulingIdeology, string cosmeticTag = "")
        {
            List<string> candidates = new List<string>();
            if (!string.IsNullOrEmpty(cosmeticTag))
            {
                candidates.Add("gfx/flags/" + cosmeticTag + "_" + rulingIdeology + ".tga");
                candidates.Add("gfx/flags/" + cosmeticTag + ".tga");
            }
            candidates.Add("gfx/flags/" + tag + "_" + rulingIdeology + ".tga");
            candidates.Add("gfx/flags/" + tag + ".tga");
            candidates.Add("gfx/flags/" + tag + "_democratic.tga");
            candidates.Add("gfx/flags/" + tag + "_neutrality.tga");
            candidates.Add("gfx/flags/" + tag + "_fascism.tga");
            candidates.Add("gfx/flags/" + tag + "_communism.tga");
            candidates.Add("gfx/flags/" + tag + "_authoritarianism.tga");
            candidates.Add("gfx/flags/" + tag + "_libertarianism.tga");
            candidates.Add("gfx/flags/" + tag + "_technocracy.tga");
            candidates.Add("gfx/flags/medium/" + tag + "_" + rulingIdeology + ".tga");
            candidates.Add("gfx/flags/medium/" + tag + ".tga");
            candidates.Add("gfx/flags/small/" + tag + ".tga");
            for (int i = 0; i < candidates.Count; i++)
            {
                if (!string.IsNullOrEmpty(ResolveAssetPath("", candidates[i])))
                    return "/api/gfx/image?rel=" + Uri.EscapeDataString(candidates[i]);
            }
            string[] roots = new string[] { ModPath, VanillaPath };
            for (int r = 0; r < roots.Length; r++)
            {
                if (string.IsNullOrEmpty(roots[r])) continue;
                string fdir = Path.Combine(roots[r], "gfx", "flags");
                if (!Directory.Exists(fdir)) continue;
                try
                {
                    string[] hits = Directory.GetFiles(fdir, tag + "_*.tga");
                    if (hits.Length > 0)
                        return "/api/gfx/image?rel=" + Uri.EscapeDataString("gfx/flags/" + Path.GetFileName(hits[0]));
                }
                catch { }
            }
            return "";
        }

        private static void ClassifyGui(string fileName, out string category, out string friendlyName, out string icon, out string desc, out bool isCore)
        {
            string f = (fileName ?? "").ToLowerInvariant();
            isCore = false;

            // 1. Exact Core HOI4 Screens
            if (f == "nationalfocusview.gui")
            { category = "Focus Tree"; friendlyName = "Albero dei Focus Nazionali"; icon = "🌳"; desc = "Finestra principale, card e layout dell'albero dei focus."; isCore = true; return; }
            if (f == "countrypoliticsview.gui")
            { category = "Politica & Stati"; friendlyName = "Pannello Politica & Governo"; icon = "🏛"; desc = "Leader, partiti, grafico ideologie, leggi e spiriti nazionali."; isCore = true; return; }
            if (f == "countrystateview.gui")
            { category = "Politica & Stati"; friendlyName = "Pannello Stato & Provincia"; icon = "🗺"; desc = "Dettagli stato, fabbriche, risorse, resistenza e infrastrutture."; isCore = true; return; }
            if (f == "powerbalanceview.gui")
            { category = "Politica & Stati"; friendlyName = "Bilancia del Potere (BoP)"; icon = "⚖"; desc = "Indicatore e modificatori della Bilancia del Potere."; isCore = true; return; }
            if (f == "topbar.gui")
            { category = "Topbar & HUD"; friendlyName = "Barra Superiore (Topbar)"; icon = "📊"; desc = "Barra superiore con bandiera, PP, stabilità, guerra e fabbriche."; isCore = true; return; }
            if (f == "countrydecisionview.gui")
            { category = "Decisioni & Eventi"; friendlyName = "Decisioni Nazionali"; icon = "📜"; desc = "Categorie, schede e pulsanti delle decisioni nazionali."; isCore = true; return; }
            if (f == "eventwindow.gui")
            { category = "Decisioni & Eventi"; friendlyName = "Finestra Eventi"; icon = "📰"; desc = "Popup eventi nazionali, giornali e pulsanti scelta."; isCore = true; return; }
            if (f == "countrytechnologyview.gui" || f == "countrytechtreeview.gui" || f == "countrydoctrinetreeview.gui")
            { category = "Ricerca & Tech"; friendlyName = PrettyGuiName(fileName); icon = "🔬"; desc = "Alberi tecnologici, slot di ricerca e dottrine."; isCore = true; return; }
            if (f == "countryconstructionsview.gui" || f == "countryproductionlineview.gui" || f == "countrylogisticsview.gui")
            { category = "Industria & Produzione"; friendlyName = PrettyGuiName(fileName); icon = "🏭"; desc = "Costruzioni, linee di produzione e logistica."; isCore = true; return; }
            if (f == "countrydiplomacyview.gui" || f == "countrytradeview.gui")
            { category = "Diplomazia & Commercio"; friendlyName = PrettyGuiName(fileName); icon = "🌍"; desc = "Diplomazia tra nazioni e commercio risorse."; isCore = true; return; }
            if (f == "divisiondesignerview.gui" || f == "countryarmyview.gui" || f == "countryofficercorpview.gui")
            { category = "Esercito & Divisioni"; friendlyName = PrettyGuiName(fileName); icon = "⚔️"; desc = "Progettazione divisioni, esercito e corpo ufficiali."; isCore = true; return; }
            if (f == "countryintelligenceagencyview.gui" || f == "countryoccupationview.gui")
            { category = "Spionaggio & Occupazione"; friendlyName = PrettyGuiName(fileName); icon = "🕵️"; desc = "Agenzia di spionaggio, operativi e territori occupati."; isCore = true; return; }
            if (f == "frontendmainview.gui" || f == "frontendgamesetupview.gui")
            { category = "Menu & Sistema"; friendlyName = PrettyGuiName(fileName); icon = "🖥"; desc = "Menu principale e selezione nazione."; isCore = true; return; }

            // 2. Country-specific / DLC Scripted GUIs (prevents CZE_industry_focus_scripted_gui in Focus Tree!)
            if (f.Contains("scripted_gui") || Regex.IsMatch(f, @"^[a-z]{3}_"))
            { category = "Scripted GUI Nazioni / DLC"; friendlyName = PrettyGuiName(fileName); icon = "🌍"; desc = "Finestra speciale / meccanica specifica di una nazione o DLC."; return; }

            // 3. Mod Custom GUIs
            if (f.StartsWith("ordine_") || f.StartsWith("pf_") || f.StartsWith("pax_"))
            { category = "Politica & Stati"; friendlyName = PrettyGuiName(fileName); icon = "⭐"; desc = "Schermata personalizzata della Mod."; isCore = true; return; }

            // 4. All remaining HOI4 areas
            if (f.Contains("air") || f.Contains("plane") || f.Contains("wing") || f.Contains("ace") || f.Contains("carrier"))
            { category = "Aviazione"; friendlyName = PrettyGuiName(fileName); icon = "✈️"; desc = "Squadriglie aeree, designer aerei e assi."; }
            else if (f.Contains("nav") || f.Contains("ship") || f.Contains("fleet") || f.Contains("convoy") || f.Contains("submarine") || f.Contains("admiral") || f.Contains("taskforce"))
            { category = "Marina & Flotte"; friendlyName = PrettyGuiName(fileName); icon = "⚓"; desc = "Flotte, navi, sottomarini e convogli."; }
            else if (f.Contains("army") || f.Contains("division") || f.Contains("unit") || f.Contains("commander") || f.Contains("general") || f.Contains("officer") || f.Contains("combat") || f.Contains("battle") || f.Contains("tactic") || f.Contains("railway") || f.Contains("deployment") || f.Contains("theatre") || f.Contains("command_character") || f.Contains("medal") || f.Contains("corps"))
            { category = "Esercito & Divisioni"; friendlyName = PrettyGuiName(fileName); icon = "⚔️"; desc = "Esercito, divisioni, generali, battaglie e ferrovie."; }
            else if (f.Contains("construction") || f.Contains("production") || f.Contains("factory") || f.Contains("equipment") || f.Contains("industrial") || f.Contains("facility") || f.Contains("resource") || f.Contains("logistics") || f.Contains("supply") || f.Contains("market") || f.Contains("mio") || f.Contains("designer") || f.Contains("tank") || f.Contains("upgrade") || f.Contains("license"))
            { category = "Industria & Produzione"; friendlyName = PrettyGuiName(fileName); icon = "🏭"; desc = "Industria, fabbriche, equipaggiamento, MIO e designer."; }
            else if (f.Contains("intel") || f.Contains("operative") || f.Contains("operation") || f.Contains("agency") || f.Contains("raid") || f.Contains("crypt") || f.Contains("resistance") || f.Contains("occupation") || f.Contains("garrison") || f.Contains("spy") || f.Contains("collab"))
            { category = "Spionaggio & Occupazione"; friendlyName = PrettyGuiName(fileName); icon = "🕵️"; desc = "Spionaggio, operazioni segrete, raid e occupazione."; }
            else if (f.Contains("politic") || f.Contains("government") || f.Contains("ideolog") || f.Contains("cabinet") || f.Contains("faction") || f.Contains("diet") || f.Contains("parliament") || f.Contains("state") || f.Contains("province") || f.Contains("powerbalance") || f.Contains("bop") || f.Contains("autonomy") || f.Contains("puppet") || f.Contains("exile") || f.Contains("subject") || f.Contains("advisor") || f.Contains("idea") || f.Contains("law") || f.Contains("leader"))
            { category = "Politica & Stati"; friendlyName = PrettyGuiName(fileName); icon = "🏛"; desc = "Politica, governo, fazioni, stati e leggi."; }
            else if (f.Contains("decision") || f.Contains("event") || f.Contains("news") || f.Contains("popup") || f.Contains("mission") || f.Contains("super_event"))
            { category = "Decisioni & Eventi"; friendlyName = PrettyGuiName(fileName); icon = "📜"; desc = "Decisioni, missioni, eventi e giornali."; }
            else if (f.Contains("tech") || f.Contains("research") || f.Contains("doctrine") || f.Contains("special_project") || f.Contains("scientist") || f.Contains("nuclear"))
            { category = "Ricerca & Tech"; friendlyName = PrettyGuiName(fileName); icon = "🔬"; desc = "Tecnologie, ricerche, dottrine e progetti speciali."; }
            else if (f.Contains("diploma") || f.Contains("war") || f.Contains("peace") || f.Contains("trade") || f.Contains("lend") || f.Contains("embargo") || f.Contains("volunteer") || f.Contains("conference") || f.Contains("treaty") || f.Contains("worldtension") || f.Contains("threat"))
            { category = "Diplomazia & Commercio"; friendlyName = PrettyGuiName(fileName); icon = "🌍"; desc = "Diplomazia, trattati, conferenze di pace e commercio."; }
            else if (f.Contains("topbar") || f.Contains("hud") || f.Contains("alert") || f.Contains("minimap") || f.Contains("speed") || f.Contains("mapmode") || f.Contains("mapicon") || f.Contains("tooltip") || f.Contains("ping") || f.Contains("ledger") || f.Contains("pause"))
            { category = "Topbar & HUD"; friendlyName = PrettyGuiName(fileName); icon = "📊"; desc = "Barra superiore, HUD, avvisi, minimappa e map mode."; }
            else if (f.Contains("frontend") || f.Contains("mainmenu") || f.Contains("load") || f.Contains("lobby") || f.Contains("select") || f.Contains("music") || f.Contains("audio") || f.Contains("option") || f.Contains("setting") || f.Contains("save") || f.Contains("chat") || f.Contains("multiplayer") || f.Contains("achievement") || f.Contains("career") || f.Contains("tutorial") || f.Contains("credits") || f.Contains("console") || f.Contains("debug") || f.Contains("dialog") || f.Contains("confirm") || f.Contains("message") || f.Contains("window") || f.Contains("bookmark") || f.Contains("launcher"))
            { category = "Menu & Sistema"; friendlyName = PrettyGuiName(fileName); icon = "🖥"; desc = "Menu principale, opzioni, caricamento e finestre di sistema."; }
            else
            { category = "Componenti Minori"; friendlyName = PrettyGuiName(fileName); icon = "🧩"; desc = "Componente secondario dell'interfaccia di gioco."; }
        }

        private static string PrettyGuiName(string fileName)
        {
            string s = Path.GetFileNameWithoutExtension(fileName ?? "");
            s = s.Replace("_", " ").Replace("country", "").Replace("view", " ").Trim();
            if (s.Length == 0) return fileName;
            return char.ToUpperInvariant(s[0]) + s.Substring(1);
        }

        private static void AddGuiFilesFrom(List<Dictionary<string, object>> items, string dir, string source)
        {
            if (string.IsNullOrEmpty(dir) || !Directory.Exists(dir)) return;
            string[] files = Directory.GetFiles(dir, "*.gui", SearchOption.AllDirectories);
            Array.Sort(files);
            for (int i = 0; i < files.Length && items.Count < 2000; i++)
            {
                string fn = Path.GetFileName(files[i]);
                string cat, friendly, icon, desc;
                bool isCore;
                ClassifyGui(fn, out cat, out friendly, out icon, out desc, out isCore);
                items.Add(new Dictionary<string, object>
                {
                    { "name", fn },
                    { "friendly_name", friendly },
                    { "icon", icon },
                    { "path", files[i] },
                    { "source", source },
                    { "category", cat },
                    { "desc", desc },
                    { "is_core", isCore }
                });
            }
        }

        private Dictionary<string, object> ListLocalMods()
        {
            string docs = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
            string modsRoot = Path.Combine(docs, "Paradox Interactive", "Hearts of Iron IV", "mod");
            List<Dictionary<string, object>> mods = new List<Dictionary<string, object>>();
            if (Directory.Exists(modsRoot))
            {
                string[] dirs = Directory.GetDirectories(modsRoot);
                Array.Sort(dirs);
                for (int i = 0; i < dirs.Length; i++)
                {
                    string desc = Path.Combine(dirs[i], "descriptor.mod");
                    if (!File.Exists(desc)) continue;
                    string name = Path.GetFileName(dirs[i]);
                    string ver = "1.*";
                    List<string> replaces = new List<string>();
                    try
                    {
                        string txt = File.ReadAllText(desc, Encoding.UTF8);
                        PdxNode root = PdxParser.Parse(txt);
                        name = root.GetString("name", name);
                        ver = root.GetString("supported_version", ver);
                        List<PdxNode> rps = root.GetChildren("replace_path");
                        for (int j = 0; j < rps.Count; j++)
                            if (!string.IsNullOrEmpty(rps[j].Value)) replaces.Add(rps[j].Value);
                    }
                    catch { }
                    mods.Add(new Dictionary<string, object>
                    {
                        { "name", name },
                        { "path", dirs[i] },
                        { "version", ver },
                        { "replace_paths", replaces }
                    });
                }
            }
            return new Dictionary<string, object> { { "ok", true }, { "mods_root", modsRoot }, { "mods", mods } };
        }

        private Dictionary<string, object> CreateNewMod(Dictionary<string, object> body)
        {
            string name = body.ContainsKey("name") ? Convert.ToString(body["name"]).Trim() : "My HOI4 Mod";
            string rawSlug = body.ContainsKey("slug") ? Convert.ToString(body["slug"]).Trim() : name.ToLowerInvariant().Replace(' ', '_');
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < rawSlug.Length; i++)
            {
                char c = rawSlug[i];
                if ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '_' || c == '-') sb.Append(c);
            }
            string slug = sb.Length > 0 ? sb.ToString() : "my_hoi4_mod";
            string supVer = body.ContainsKey("supported_version") ? Convert.ToString(body["supported_version"]).Trim() : "1.20.*";
            bool replaceCountries = body.ContainsKey("replace_countries") && Convert.ToBoolean(body["replace_countries"]);

            string docs = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
            string modsRoot = Path.Combine(docs, "Paradox Interactive", "Hearts of Iron IV", "mod");
            if (body.ContainsKey("base_dir") && !string.IsNullOrWhiteSpace(Convert.ToString(body["base_dir"])))
                modsRoot = Convert.ToString(body["base_dir"]).Trim();

            string modDir = Path.Combine(modsRoot, slug);
            if (IsProtectedReadOnlyPath(modDir, VanillaPath))
                return new Dictionary<string, object> { { "ok", false }, { "error", "BLOCCATO: impossibile creare una mod nella cartella vanilla/workshop." } };

            string[] subDirs = new string[] {
                "common\\country_tags", "common\\countries", "common\\ideas",
                "common\\national_focus", "common\\decisions\\categories",
                "events", "history\\countries", "interface", "localisation\\english",
                "gfx\\flags", "gfx\\interface\\goals"
            };
            Directory.CreateDirectory(modDir);
            for (int i = 0; i < subDirs.Length; i++) Directory.CreateDirectory(Path.Combine(modDir, subDirs[i]));

            string replaceBlock = replaceCountries ? "\nreplace_path=\"history/countries\"\nreplace_path=\"common/country_tags\"\n" : "\n";
            string descContent = string.Format("version=\"1.0.0\"\ntags={{\n\t\"Alternative History\"\n}}\nname=\"{0}\"\nsupported_version=\"{1}\"{2}", name, supVer, replaceBlock);
            PdxParser.WriteUtf8NoBom(Path.Combine(modDir, "descriptor.mod"), descContent);

            string launcherMod = Path.Combine(modsRoot, slug + ".mod");
            string launcherContent = descContent + "path=\"mod/" + slug + "\"\n";
            PdxParser.WriteUtf8NoBom(launcherMod, launcherContent);

            ModPath = modDir;
            SaveSettings();
            InvalidateIndexes();
            return new Dictionary<string, object> { { "ok", true }, { "mod_path", modDir }, { "launcher_mod_file", launcherMod }, { "name", name } };
        }

        private List<Dictionary<string, object>> ScanNationsInRoot(string root, string sourceTag, HashSet<string> overrideCheck)
        {
            List<Dictionary<string, object>> list = new List<Dictionary<string, object>>();
            if (string.IsNullOrEmpty(root)) return list;
            string hc = Path.Combine(root, "history", "countries");
            if (!Directory.Exists(hc)) return list;
            string[] files;
            try { files = Directory.GetFiles(hc, "*.txt"); } catch { return list; }
            Array.Sort(files);
            HashSet<string> seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            for (int i = 0; i < files.Length && list.Count < 400; i++)
            {
                string fn = Path.GetFileNameWithoutExtension(files[i]);
                string tag = fn.Length >= 3 ? fn.Substring(0, 3).ToUpperInvariant() : fn.ToUpperInvariant();
                if (seen.Contains(tag)) continue;
                seen.Add(tag);
                string name = fn;
                int dash = fn.IndexOf('-');
                if (dash >= 0 && dash + 1 < fn.Length) name = fn.Substring(dash + 1).Trim();
                string ruling = "neutrality";
                string cosmetic = "";
                try
                {
                    string htxt = File.ReadAllText(files[i], Encoding.UTF8);
                    Match mr = Regex.Match(htxt, @"ruling_party\s*=\s*([A-Za-z0-9_]+)");
                    if (mr.Success) ruling = mr.Groups[1].Value;
                    Match mc = Regex.Match(htxt, @"set_cosmetic_tag\s*=\s*([A-Za-z0-9_]+)");
                    if (mc.Success) cosmetic = mc.Groups[1].Value;
                }
                catch { }
                string flagUrl = ResolveFlagUrl(tag, ruling, cosmetic);
                list.Add(new Dictionary<string, object>
                {
                    { "tag", tag },
                    { "name", name },
                    { "source", sourceTag },
                    { "ruling_party", ruling },
                    { "rel_path", "history/countries/" + Path.GetFileName(files[i]) },
                    { "path", files[i] },
                    { "flag_url", flagUrl },
                    { "overridden_in_mod", overrideCheck != null && overrideCheck.Contains(tag) }
                });
            }
            return list;
        }

        private Dictionary<string, object> ListModNations()
        {
            bool hasMod = !string.IsNullOrEmpty(ModPath) && Directory.Exists(ModPath);
            bool replacesCountries = false;
            if (hasMod)
            {
                string desc = Path.Combine(ModPath, "descriptor.mod");
                if (File.Exists(desc))
                {
                    try
                    {
                        string txt = File.ReadAllText(desc, Encoding.UTF8);
                        if (txt.Contains("history/countries") || txt.Contains("common/country_tags"))
                            replacesCountries = true;
                    }
                    catch { }
                }
            }
            List<Dictionary<string, object>> modNations = hasMod ? ScanNationsInRoot(ModPath, "mod", null) : new List<Dictionary<string, object>>();
            HashSet<string> modTags = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            for (int i = 0; i < modNations.Count; i++) modTags.Add(Convert.ToString(modNations[i]["tag"]));
            List<Dictionary<string, object>> vanillaNations = ScanNationsInRoot(VanillaPath, "vanilla", modTags);

            return new Dictionary<string, object>
            {
                { "ok", true },
                { "has_mod", hasMod },
                { "replaces_countries", replacesCountries },
                { "mod_nations", modNations },
                { "vanilla_nations", vanillaNations },
                { "nations", modNations.Count > 0 ? modNations : vanillaNations }
            };
        }

        private void EnrichFocusesWithLoc(List<Dictionary<string, object>> focuses)
        {
            if (focuses == null || focuses.Count == 0) return;
            Dictionary<string, string> loc = EnsureLocCache();
            for (int i = 0; i < focuses.Count; i++)
            {
                string id = Convert.ToString(focuses[i]["id"]);
                string textOverride = focuses[i].ContainsKey("text") ? Convert.ToString(focuses[i]["text"]) : "";
                string locKey = !string.IsNullOrWhiteSpace(textOverride) ? textOverride.Trim() : id;
                focuses[i]["loc_key"] = locKey;
                if (!string.IsNullOrEmpty(locKey) && loc.ContainsKey(locKey))
                {
                    focuses[i]["title"] = loc[locKey];
                    focuses[i]["has_loc"] = true;
                }
                else
                {
                    focuses[i]["has_loc"] = false;
                }
                string dk = locKey + "_desc";
                if (!string.IsNullOrEmpty(locKey) && loc.ContainsKey(dk))
                    focuses[i]["desc"] = loc[dk];
                else if (!string.IsNullOrEmpty(id) && loc.ContainsKey(id + "_desc"))
                    focuses[i]["desc"] = loc[id + "_desc"];
            }
        }

        private Dictionary<string, object> LoadNationDetail(string tag, string sourcePref)
        {
            if (string.IsNullOrEmpty(tag))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Missing tag" } };

            string[] roots;
            string origin = "mod";
            if (sourcePref == "vanilla") { roots = new string[] { VanillaPath }; origin = "vanilla_override"; }
            else if (sourcePref == "mod") { roots = new string[] { ModPath }; origin = "mod"; }
            else { roots = new string[] { ModPath, VanillaPath }; }

            string matchFile = null;
            string name = tag;
            string historyRel = "history/countries/" + tag + " - " + tag + ".txt";
            string rawHistory = "";
            for (int r = 0; r < roots.Length && matchFile == null; r++)
            {
                if (string.IsNullOrEmpty(roots[r])) continue;
                string hc = Path.Combine(roots[r], "history", "countries");
                if (!Directory.Exists(hc)) continue;
                string[] files = Directory.GetFiles(hc, tag + "*.txt");
                if (files.Length > 0)
                {
                    matchFile = files[0];
                    historyRel = "history/countries/" + Path.GetFileName(matchFile);
                    string fn = Path.GetFileNameWithoutExtension(matchFile);
                    int dash = fn.IndexOf('-');
                    if (dash >= 0 && dash + 1 < fn.Length) name = fn.Substring(dash + 1).Trim();
                    if (sourcePref != "mod" && string.Equals(roots[r], VanillaPath, StringComparison.OrdinalIgnoreCase))
                        origin = "vanilla_override";
                }
            }

            int capital = 1;
            string ruling = "neutrality";
            Dictionary<string, int> pops = new Dictionary<string, int>();
            List<string> ideas = new List<string>();
            if (matchFile != null)
            {
                try
                {
                    rawHistory = File.ReadAllText(matchFile, Encoding.UTF8);
                    PdxNode root = PdxParser.Parse(rawHistory);
                    capital = root.GetInt("capital", 1);
                    PdxNode pol = root.GetChild("set_politics");
                    if (pol != null) ruling = pol.GetString("ruling_party", "neutrality");
                    PdxNode sp = root.GetChild("set_popularities");
                    if (sp != null && sp.Children != null)
                    {
                        for (int i = 0; i < sp.Children.Count; i++)
                        {
                            PdxNode ch = sp.Children[i];
                            if (!ch.IsBlock && !string.IsNullOrEmpty(ch.Key))
                            {
                                int v = 0;
                                int.TryParse(ch.Value, out v);
                                pops[ch.Key] = v;
                            }
                        }
                    }
                    List<PdxNode> ideaBlocks = root.GetChildren("add_ideas");
                    for (int i = 0; i < ideaBlocks.Count; i++)
                    {
                        if (ideaBlocks[i].Children == null) continue;
                        for (int j = 0; j < ideaBlocks[i].Children.Count; j++)
                        {
                            string idv = ideaBlocks[i].Children[j].Value;
                            if (!string.IsNullOrEmpty(idv)) ideas.Add(idv);
                        }
                    }
                }
                catch { }
            }

            string treeId = tag.ToLowerInvariant() + "_focus";
            string focusRel = "common/national_focus/" + tag.ToLowerInvariant() + "_focus.txt";
            List<Dictionary<string, object>> focuses = new List<Dictionary<string, object>>();
            for (int r = 0; r < roots.Length && focuses.Count == 0; r++)
            {
                if (string.IsNullOrEmpty(roots[r])) continue;
                string nf = Path.Combine(roots[r], "common", "national_focus");
                if (!Directory.Exists(nf)) continue;
                string[] files;
                try { files = Directory.GetFiles(nf, "*.txt"); } catch { continue; }
                for (int i = 0; i < files.Length && focuses.Count == 0; i++)
                {
                    try
                    {
                        string txt = File.ReadAllText(files[i], Encoding.UTF8);
                        if (!txt.Contains("tag = " + tag) && !txt.Contains("tag=" + tag)) continue;
                        List<Dictionary<string, object>> trees = PdxParser.ParseFocusTrees(txt, files[i]);
                        if (trees.Count > 0)
                        {
                            treeId = Convert.ToString(trees[0]["id"]);
                            focusRel = "common/national_focus/" + Path.GetFileName(files[i]);
                            focuses = trees[0]["focuses"] as List<Dictionary<string, object>>;
                            if (focuses == null) focuses = new List<Dictionary<string, object>>();
                            EnrichFocusesWithLoc(focuses);
                        }
                    }
                    catch { }
                }
            }

            string flagUrl = ResolveFlagUrl(tag, ruling);

            // --- v6.1.0: Parse ideology subtypes, recruited characters, country leaders & localized party variants ---
            Dictionary<string, string> loc = EnsureLocCache();
            HashSet<string> recruitedChars = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            if (!string.IsNullOrEmpty(rawHistory))
            {
                foreach (Match rm in Regex.Matches(rawHistory, @"recruit_character\s*=\s*([A-Za-z0-9_]+)"))
                {
                    recruitedChars.Add(rm.Groups[1].Value.Trim());
                }
            }

            Dictionary<string, List<string>> ideologySubtypes = new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase);
            Dictionary<string, string> subToGroup = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            for (int r = 0; r < roots.Length; r++)
            {
                if (string.IsNullOrEmpty(roots[r])) continue;
                string idDir = Path.Combine(roots[r], "common", "ideologies");
                if (!Directory.Exists(idDir)) continue;
                string[] idFiles;
                try { idFiles = Directory.GetFiles(idDir, "*.txt"); } catch { continue; }
                for (int fi = 0; fi < idFiles.Length; fi++)
                {
                    try
                    {
                        PdxNode idRoot = PdxParser.Parse(File.ReadAllText(idFiles[fi], Encoding.UTF8));
                        PdxNode ideologiesNode = idRoot.GetChild("ideologies");
                        if (ideologiesNode == null || ideologiesNode.Children == null) continue;
                        for (int ci = 0; ci < ideologiesNode.Children.Count; ci++)
                        {
                            PdxNode grp = ideologiesNode.Children[ci];
                            if (!grp.IsBlock || string.IsNullOrEmpty(grp.Key)) continue;
                            if (!ideologySubtypes.ContainsKey(grp.Key)) ideologySubtypes[grp.Key] = new List<string>();
                            PdxNode typesNode = grp.GetChild("types");
                            if (typesNode != null && typesNode.Children != null)
                            {
                                for (int ti = 0; ti < typesNode.Children.Count; ti++)
                                {
                                    PdxNode tn = typesNode.Children[ti];
                                    if (!string.IsNullOrEmpty(tn.Key) && !ideologySubtypes[grp.Key].Contains(tn.Key))
                                    {
                                        ideologySubtypes[grp.Key].Add(tn.Key);
                                        if (!subToGroup.ContainsKey(tn.Key)) subToGroup[tn.Key] = grp.Key;
                                    }
                                }
                            }
                        }
                    }
                    catch { }
                }
                if (ideologySubtypes.Count > 0) break;
            }

            List<Dictionary<string, object>> leaders = new List<Dictionary<string, object>>();
            HashSet<string> seenChars = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            for (int r = 0; r < roots.Length; r++)
            {
                if (string.IsNullOrEmpty(roots[r])) continue;
                string chDir = Path.Combine(roots[r], "common", "characters");
                if (!Directory.Exists(chDir)) continue;
                string[] chFiles;
                try { chFiles = Directory.GetFiles(chDir, "*.txt"); } catch { continue; }
                for (int fi = 0; fi < chFiles.Length; fi++)
                {
                    string fn = Path.GetFileNameWithoutExtension(chFiles[fi]);
                    bool relevantName = fn.StartsWith(tag, StringComparison.OrdinalIgnoreCase);
                    string txt = "";
                    try { txt = File.ReadAllText(chFiles[fi], Encoding.UTF8); } catch { continue; }
                    if (!relevantName)
                    {
                        bool anyMatch = false;
                        foreach (string rc in recruitedChars)
                        {
                            if (txt.IndexOf(rc, StringComparison.OrdinalIgnoreCase) >= 0) { anyMatch = true; break; }
                        }
                        if (!anyMatch) continue;
                    }
                    try
                    {
                        PdxNode cRoot = PdxParser.Parse(txt);
                        PdxNode charsNode = cRoot.GetChild("characters");
                        if (charsNode == null || charsNode.Children == null) continue;
                        for (int ci = 0; ci < charsNode.Children.Count; ci++)
                        {
                            PdxNode ch = charsNode.Children[ci];
                            if (!ch.IsBlock || string.IsNullOrEmpty(ch.Key)) continue;
                            string cid = ch.Key;
                            bool isRecruited = recruitedChars.Contains(cid);
                            if (!isRecruited && !cid.StartsWith(tag + "_", StringComparison.OrdinalIgnoreCase)) continue;
                            if (seenChars.Contains(cid)) continue;

                            PdxNode cl = ch.GetChild("country_leader");
                            if (cl == null) continue;

                            seenChars.Add(cid);
                            string nameKey = ch.GetString("name", cid);
                            string dispName = (loc.ContainsKey(nameKey) && !string.IsNullOrEmpty(loc[nameKey])) ? loc[nameKey] : nameKey;
                            string portraitSprite = "";
                            PdxNode portraits = ch.GetChild("portraits");
                            if (portraits != null)
                            {
                                PdxNode civ = portraits.GetChild("civilian");
                                if (civ != null) portraitSprite = civ.GetString("large", "");
                                if (string.IsNullOrEmpty(portraitSprite))
                                {
                                    PdxNode army = portraits.GetChild("army");
                                    if (army != null) portraitSprite = army.GetString("large", "");
                                }
                            }
                            portraitSprite = (portraitSprite ?? "").Trim().Trim('"');
                            string portraitUrl = "";
                            if (portraitSprite.StartsWith("GFX_", StringComparison.OrdinalIgnoreCase))
                                portraitUrl = "/api/gfx/sprite-img?name=" + Uri.EscapeDataString(portraitSprite);
                            else if (!string.IsNullOrEmpty(portraitSprite))
                                portraitUrl = "/api/gfx/image?rel=" + Uri.EscapeDataString(portraitSprite.Replace('\\', '/'));

                            string subIdeo = cl.GetString("ideology", ruling);
                            string grpIdeo = subToGroup.ContainsKey(subIdeo) ? subToGroup[subIdeo] : ruling;
                            string expire = cl.GetString("expire", "1965.1.1.1");
                            string descKey = cl.GetString("desc", "");
                            string descVal = (!string.IsNullOrEmpty(descKey) && loc.ContainsKey(descKey)) ? loc[descKey] : descKey;
                            List<string> traits = new List<string>();
                            PdxNode trNode = cl.GetChild("traits");
                            if (trNode != null && trNode.Children != null)
                            {
                                for (int ti = 0; ti < trNode.Children.Count; ti++)
                                {
                                    string tv = (trNode.Children[ti].Value ?? trNode.Children[ti].Key ?? "").Trim();
                                    if (!string.IsNullOrEmpty(tv)) traits.Add(tv);
                                }
                            }

                            leaders.Add(new Dictionary<string, object>
                            {
                                { "id", cid },
                                { "name_key", nameKey },
                                { "name", dispName },
                                { "ideology_group", grpIdeo },
                                { "sub_ideology", subIdeo },
                                { "portrait_sprite", portraitSprite },
                                { "portrait_url", portraitUrl },
                                { "traits", traits },
                                { "desc", descVal },
                                { "expire", expire },
                                { "recruited", isRecruited },
                                { "is_country_leader", true }
                            });
                        }
                    }
                    catch { }
                }
            }

            Dictionary<string, object> activeLeader = null;
            for (int i = 0; i < leaders.Count; i++)
            {
                bool rec = Convert.ToBoolean(leaders[i]["recruited"]);
                string grp = Convert.ToString(leaders[i]["ideology_group"]);
                if (rec && string.Equals(grp, ruling, StringComparison.OrdinalIgnoreCase)) { activeLeader = leaders[i]; break; }
            }
            if (activeLeader == null)
            {
                for (int i = 0; i < leaders.Count; i++)
                {
                    if (Convert.ToBoolean(leaders[i]["recruited"])) { activeLeader = leaders[i]; break; }
                }
            }
            if (activeLeader == null && leaders.Count > 0) activeLeader = leaders[0];

            List<Dictionary<string, object>> partyVariants = new List<Dictionary<string, object>>();
            HashSet<string> seenPartyKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            HashSet<string> partyIdeos = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (string pk in pops.Keys) partyIdeos.Add(pk);
            foreach (string pk in ideologySubtypes.Keys) partyIdeos.Add(pk);
            foreach (string idGrp in partyIdeos)
            {
                string sk = tag + "_" + idGrp + "_party";
                string lk = sk + "_long";
                string sn = loc.ContainsKey(sk) ? loc[sk] : (idGrp.Substring(0, 1).ToUpperInvariant() + idGrp.Substring(1));
                string ln = loc.ContainsKey(lk) ? loc[lk] : sn;
                seenPartyKeys.Add(sk);
                partyVariants.Add(new Dictionary<string, object>
                {
                    { "id", sk },
                    { "ideology", idGrp },
                    { "short_key", sk },
                    { "short_name", sn },
                    { "long_key", lk },
                    { "long_name", ln },
                    { "is_default", true }
                });
            }
            Regex customPartyRe = new Regex("^" + Regex.Escape(tag) + "_([a-z_]+)_party_([a-z0-9_]+)$", RegexOptions.IgnoreCase);
            foreach (KeyValuePair<string, string> kv in loc)
            {
                if (kv.Key.EndsWith("_long", StringComparison.OrdinalIgnoreCase)) continue;
                Match pm = customPartyRe.Match(kv.Key);
                if (!pm.Success) continue;
                if (seenPartyKeys.Contains(kv.Key)) continue;
                seenPartyKeys.Add(kv.Key);
                string lk = kv.Key + "_long";
                partyVariants.Add(new Dictionary<string, object>
                {
                    { "id", kv.Key },
                    { "ideology", pm.Groups[1].Value },
                    { "short_key", kv.Key },
                    { "short_name", kv.Value },
                    { "long_key", lk },
                    { "long_name", loc.ContainsKey(lk) ? loc[lk] : kv.Value },
                    { "is_default", false }
                });
            }

            return new Dictionary<string, object>
            {
                { "ok", true },
                { "tag", tag },
                { "name", name },
                { "origin", origin },
                { "history_rel_path", historyRel },
                { "raw_history", rawHistory },
                { "focus_rel_path", focusRel },
                { "capital", capital },
                { "ruling_party", ruling },
                { "popularities", pops },
                { "ideas", ideas },
                { "flag_url", flagUrl },
                { "focus_tree_id", treeId },
                { "focuses", focuses },
                { "leaders", leaders },
                { "active_leader", activeLeader },
                { "party_variants", partyVariants },
                { "ideology_subtypes", ideologySubtypes }
            };
        }

        private static void AddFilesFrom(List<Dictionary<string, object>> items, string dir, string pattern, string source)
        {
            if (string.IsNullOrEmpty(dir) || !Directory.Exists(dir)) return;
            string[] files = Directory.GetFiles(dir, pattern, SearchOption.AllDirectories);
            Array.Sort(files);
            for (int i = 0; i < files.Length && items.Count < 400; i++)
            {
                items.Add(new Dictionary<string, object>
                {
                    { "name", Path.GetFileName(files[i]) },
                    { "path", files[i] },
                    { "source", source }
                });
            }
        }

        private Dictionary<string, object> GetNationAssets(string tag)
        {
            List<Dictionary<string, object>> flags = new List<Dictionary<string, object>>();
            HashSet<string> seenFlags = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            string[] roots = new string[] { ModPath, VanillaPath };
            string[] srcNames = new string[] { "Mod", "Vanilla" };

            for (int r = 0; r < roots.Length; r++)
            {
                if (string.IsNullOrEmpty(roots[r])) continue;
                string fdir = Path.Combine(roots[r], "gfx", "flags");
                if (!Directory.Exists(fdir)) continue;
                try
                {
                    string[] hits = Directory.GetFiles(fdir, tag + "*.tga");
                    Array.Sort(hits);
                    foreach (string h in hits)
                    {
                        string fn = Path.GetFileName(h);
                        string stem = Path.GetFileNameWithoutExtension(h);
                        if (!stem.Equals(tag, StringComparison.OrdinalIgnoreCase) && !stem.StartsWith(tag + "_", StringComparison.OrdinalIgnoreCase))
                            continue;
                        if (seenFlags.Contains(fn)) continue;
                        seenFlags.Add(fn);
                        string ideo = stem.Equals(tag, StringComparison.OrdinalIgnoreCase) ? "base" : stem.Substring(tag.Length + 1);
                        string relL = "gfx/flags/" + fn;
                        string relM = "gfx/flags/medium/" + fn;
                        string relS = "gfx/flags/small/" + fn;
                        flags.Add(new Dictionary<string, object>
                        {
                            { "name", fn },
                            { "ideology", ideo },
                            { "source", srcNames[r] },
                            { "rel_path", relL },
                            { "large_url", "/api/gfx/image?rel=" + Uri.EscapeDataString(relL) },
                            { "medium_url", !string.IsNullOrEmpty(ResolveAssetPath("", relM)) ? "/api/gfx/image?rel=" + Uri.EscapeDataString(relM) : "/api/gfx/image?rel=" + Uri.EscapeDataString(relL) },
                            { "small_url", !string.IsNullOrEmpty(ResolveAssetPath("", relS)) ? "/api/gfx/image?rel=" + Uri.EscapeDataString(relS) : "/api/gfx/image?rel=" + Uri.EscapeDataString(relL) }
                        });
                    }
                }
                catch { }
            }

            List<Dictionary<string, object>> divIcons = new List<Dictionary<string, object>>();
            HashSet<string> seenDiv = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            for (int r = 0; r < roots.Length; r++)
            {
                if (string.IsNullOrEmpty(roots[r])) continue;
                string ddir = Path.Combine(roots[r], "gfx", "interface", "counters", "divisions_large");
                if (!Directory.Exists(ddir)) continue;
                try
                {
                    string[] hits = Directory.GetFiles(ddir, "*.*");
                    Array.Sort(hits);
                    foreach (string h in hits)
                    {
                        if (divIcons.Count >= 48) break;
                        string ext = Path.GetExtension(h).ToLowerInvariant();
                        if (ext != ".dds" && ext != ".tga" && ext != ".png") continue;
                        string fn = Path.GetFileName(h);
                        if (seenDiv.Contains(fn)) continue;
                        seenDiv.Add(fn);
                        string rel = "gfx/interface/counters/divisions_large/" + fn;
                        divIcons.Add(new Dictionary<string, object>
                        {
                            { "name", Path.GetFileNameWithoutExtension(h) },
                            { "source", srcNames[r] },
                            { "rel_path", rel },
                            { "img_url", "/api/gfx/image?rel=" + Uri.EscapeDataString(rel) },
                            { "usage", "Icona divisione sulla mappa e nel designer (42x42 large / 20x20 small)." }
                        });
                    }
                }
                catch { }
            }

            return new Dictionary<string, object>
            {
                { "ok", true },
                { "tag", tag },
                { "flags", flags },
                { "division_icons", divIcons }
            };
        }

        private Dictionary<string, object> ConvertAndSavePortrait(Dictionary<string, object> body)
        {
            if (string.IsNullOrEmpty(ModPath) || !Directory.Exists(ModPath))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Nessuna cartella Mod selezionata." } };
            string dataUrl = body.ContainsKey("data_url") ? Convert.ToString(body["data_url"]) : "";
            string tag = body.ContainsKey("tag") ? Regex.Replace(Convert.ToString(body["tag"]).ToUpperInvariant(), @"[^A-Z0-9]", "") : "TAG";
            if (string.IsNullOrEmpty(tag)) tag = "TAG";
            string rawName = body.ContainsKey("name") ? Convert.ToString(body["name"]) : "leader";
            string slug = Regex.Replace(rawName.ToLowerInvariant(), @"[^a-z0-9_]+", "_").Trim('_');
            if (string.IsNullOrEmpty(slug)) slug = "leader";
            int comma = dataUrl.IndexOf(',');
            if (comma < 0) return new Dictionary<string, object> { { "ok", false }, { "error", "Immagine non valida." } };
            byte[] bytes = Convert.FromBase64String(dataUrl.Substring(comma + 1));
            string rel = "gfx/leaders/" + tag + "/portrait_" + slug + ".tga";
            string dest = Path.Combine(ModPath, rel.Replace('/', Path.DirectorySeparatorChar));
            Directory.CreateDirectory(Path.GetDirectoryName(dest));
            using (MemoryStream ms = new MemoryStream(bytes))
            using (Bitmap src = new Bitmap(ms))
            using (Bitmap dst = new Bitmap(156, 210, PixelFormat.Format32bppArgb))
            using (Graphics g = Graphics.FromImage(dst))
            {
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.DrawImage(src, new Rectangle(0, 0, 156, 210));
                ImageCodec.SaveTga32(dst, dest);
            }
            string spName = "GFX_portrait_" + tag + "_" + slug;
            string gfxFile = Path.Combine(ModPath, "interface", "pax_ferrea_portraits.gfx");
            Directory.CreateDirectory(Path.GetDirectoryName(gfxFile));
            string entry = "\tspriteType = { name = \"" + spName + "\" texturefile = \"" + rel + "\" }\n";
            if (!File.Exists(gfxFile))
                PdxParser.WriteUtf8NoBom(gfxFile, "spriteTypes = {\n" + entry + "}\n");
            else
            {
                string cur = File.ReadAllText(gfxFile, Encoding.UTF8);
                if (!cur.Contains(spName))
                {
                    int idx = cur.LastIndexOf('}');
                    if (idx >= 0) cur = cur.Insert(idx, entry);
                    PdxParser.WriteUtf8NoBom(gfxFile, cur);
                }
            }
            InvalidateIndexes();
            return new Dictionary<string, object>
            {
                { "ok", true },
                { "sprite", spName },
                { "rel_path", rel },
                { "img_url", "/api/gfx/image?rel=" + Uri.EscapeDataString(rel) + "&t=" + DateTime.UtcNow.Ticks }
            };
        }

        private Dictionary<string, object> SaveModThumbnail(Dictionary<string, object> body)
        {
            if (string.IsNullOrEmpty(ModPath) || !Directory.Exists(ModPath))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Nessuna cartella Mod selezionata." } };
            string dataUrl = body.ContainsKey("data_url") ? Convert.ToString(body["data_url"]) : "";
            int comma = dataUrl.IndexOf(',');
            if (comma < 0) return new Dictionary<string, object> { { "ok", false }, { "error", "Immagine non valida." } };
            byte[] bytes = Convert.FromBase64String(dataUrl.Substring(comma + 1));
            string dest = Path.Combine(ModPath, "thumbnail.png");
            File.WriteAllBytes(dest, bytes);
            string descPath = Path.Combine(ModPath, "descriptor.mod");
            if (File.Exists(descPath))
            {
                string desc = File.ReadAllText(descPath, Encoding.UTF8);
                if (!desc.Contains("picture="))
                    desc = desc.TrimEnd() + "\npicture=\"thumbnail.png\"\n";
                PdxParser.WriteUtf8NoBom(descPath, desc);
            }
            return new Dictionary<string, object> { { "ok", true }, { "img_url", "/api/gfx/image?rel=thumbnail.png&t=" + DateTime.UtcNow.Ticks } };
        }

        private Dictionary<string, object> SaveModStartupBg(Dictionary<string, object> body)
        {
            if (string.IsNullOrEmpty(ModPath) || !Directory.Exists(ModPath))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Nessuna cartella Mod selezionata." } };
            string dataUrl = body.ContainsKey("data_url") ? Convert.ToString(body["data_url"]) : "";
            int comma = dataUrl.IndexOf(',');
            if (comma < 0) return new Dictionary<string, object> { { "ok", false }, { "error", "Immagine non valida." } };
            byte[] bytes = Convert.FromBase64String(dataUrl.Substring(comma + 1));
            string rel = "gfx/loadingscreens/load_pax_ferrea.tga";
            string dest = Path.Combine(ModPath, rel.Replace('/', Path.DirectorySeparatorChar));
            Directory.CreateDirectory(Path.GetDirectoryName(dest));
            using (MemoryStream ms = new MemoryStream(bytes))
            using (Bitmap src = new Bitmap(ms))
            using (Bitmap dst = new Bitmap(1920, 1080, PixelFormat.Format32bppArgb))
            using (Graphics g = Graphics.FromImage(dst))
            {
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.DrawImage(src, new Rectangle(0, 0, 1920, 1080));
                ImageCodec.SaveTga32(dst, dest);
            }
            return new Dictionary<string, object> { { "ok", true }, { "rel_path", rel }, { "img_url", "/api/gfx/image?rel=" + Uri.EscapeDataString(rel) + "&t=" + DateTime.UtcNow.Ticks } };
        }

        private Dictionary<string, object> ConvertAndSaveDivisionIcon(Dictionary<string, object> body)
        {
            if (string.IsNullOrEmpty(ModPath) || !Directory.Exists(ModPath))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Nessuna cartella Mod selezionata." } };
            string dataUrl = body.ContainsKey("data_url") ? Convert.ToString(body["data_url"]) : "";
            string rawName = body.ContainsKey("name") ? Convert.ToString(body["name"]) : "custom_unit";
            string name = Regex.Replace(rawName.ToLowerInvariant(), @"[^a-z0-9_]+", "_").Trim('_');
            if (string.IsNullOrEmpty(name)) name = "custom_unit";
            int comma = dataUrl.IndexOf(',');
            if (comma < 0) return new Dictionary<string, object> { { "ok", false }, { "error", "Immagine non valida." } };
            byte[] bytes = Convert.FromBase64String(dataUrl.Substring(comma + 1));
            using (MemoryStream ms = new MemoryStream(bytes))
            using (Bitmap src = new Bitmap(ms))
            {
                string dirL = Path.Combine(ModPath, "gfx", "interface", "counters", "divisions_large");
                string dirS = Path.Combine(ModPath, "gfx", "interface", "counters", "divisions_small");
                Directory.CreateDirectory(dirL);
                Directory.CreateDirectory(dirS);
                using (Bitmap bL = new Bitmap(src, new Size(42, 42))) { ImageCodec.SaveTga32(bL, Path.Combine(dirL, name + ".tga")); }
                using (Bitmap bS = new Bitmap(src, new Size(20, 20))) { ImageCodec.SaveTga32(bS, Path.Combine(dirS, name + ".tga")); }
            }
            string rel = "gfx/interface/counters/divisions_large/" + name + ".tga";
            return new Dictionary<string, object>
            {
                { "ok", true },
                { "files", new string[] { rel, "gfx/interface/counters/divisions_small/" + name + ".tga" } },
                { "img_url", "/api/gfx/image?rel=" + Uri.EscapeDataString(rel) + "&t=" + DateTime.UtcNow.Ticks }
            };
        }

        private Dictionary<string, object> ListLocFiles()
        {
            List<Dictionary<string, object>> items = new List<Dictionary<string, object>>();
            string[] roots = new string[] { ModPath, VanillaPath };
            string[] srcNames = new string[] { "mod", "vanilla" };
            for (int r = 0; r < roots.Length; r++)
            {
                if (string.IsNullOrEmpty(roots[r])) continue;
                string ldir = Path.Combine(roots[r], "localisation", "english");
                if (!Directory.Exists(ldir)) continue;
                try
                {
                    string[] files = Directory.GetFiles(ldir, "*.yml", SearchOption.AllDirectories);
                    Array.Sort(files);
                    for (int i = 0; i < files.Length && items.Count < 300; i++)
                    {
                        string rel = files[i].Substring(roots[r].Length).TrimStart('\\', '/').Replace('\\', '/');
                        FileInfo fi = new FileInfo(files[i]);
                        items.Add(new Dictionary<string, object>
                        {
                            { "name", Path.GetFileName(files[i]) },
                            { "rel_path", rel },
                            { "source", srcNames[r] },
                            { "size", fi.Length }
                        });
                    }
                }
                catch { }
            }
            return new Dictionary<string, object> { { "ok", true }, { "files", items } };
        }

        private Dictionary<string, object> ReadLocFile(string rel, string source)
        {
            string root = (source == "vanilla") ? VanillaPath : ModPath;
            if (string.IsNullOrEmpty(root))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Cartella non configurata." } };
            string full = Path.Combine(root, rel.Replace('/', Path.DirectorySeparatorChar));
            if (!File.Exists(full))
                return new Dictionary<string, object> { { "ok", false }, { "error", "File non trovato." } };
            List<Dictionary<string, object>> entries = new List<Dictionary<string, object>>();
            string[] lines = File.ReadAllLines(full, Encoding.UTF8);
            foreach (string line in lines)
            {
                Match m = Regex.Match(line, @"^\s*([A-Za-z0-9_.\-]+):(\d*)\s*""(.*)""\s*$");
                if (m.Success)
                {
                    entries.Add(new Dictionary<string, object>
                    {
                        { "key", m.Groups[1].Value },
                        { "ver", m.Groups[2].Value },
                        { "value", m.Groups[3].Value }
                    });
                }
            }
            return new Dictionary<string, object> { { "ok", true }, { "rel_path", rel }, { "entries", entries } };
        }

        private Dictionary<string, object> SaveLocFile(Dictionary<string, object> body)
        {
            if (string.IsNullOrEmpty(ModPath) || !Directory.Exists(ModPath))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Nessuna cartella Mod selezionata." } };
            string rel = body.ContainsKey("rel_path") ? Convert.ToString(body["rel_path"]) : "localisation/english/pfstudio_custom_l_english.yml";
            if (string.IsNullOrEmpty(rel)) rel = "localisation/english/pfstudio_custom_l_english.yml";
            object[] rawEntries = body.ContainsKey("entries") ? (body["entries"] as object[]) : null;
            if (rawEntries == null) rawEntries = new object[0];

            StringBuilder sb = new StringBuilder();
            sb.AppendLine("l_english:");
            foreach (object obj in rawEntries)
            {
                Dictionary<string, object> e = obj as Dictionary<string, object>;
                if (e == null) continue;
                string k = e.ContainsKey("key") ? Convert.ToString(e["key"]).Trim() : "";
                string v = e.ContainsKey("ver") ? Convert.ToString(e["ver"]).Trim() : "0";
                string val = e.ContainsKey("value") ? Convert.ToString(e["value"]) : "";
                if (string.IsNullOrEmpty(k)) continue;
                val = val.Replace("\r", " ").Replace("\n", "\\n").Replace("\"", "'");
                sb.AppendLine(" " + k + ":" + (string.IsNullOrEmpty(v) ? "0" : v) + " \"" + val + "\"");
            }
            string dest = Path.Combine(ModPath, rel.Replace('/', Path.DirectorySeparatorChar));
            Directory.CreateDirectory(Path.GetDirectoryName(dest));
            if (File.Exists(dest))
            {
                string modSlug = Regex.Replace(Path.GetFileName((ModPath ?? "").TrimEnd('\\', '/')) ?? "mod", @"[^A-Za-z0-9_\-]", "_");
                string bakDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "PaxFerreaStudio", "backups", modSlug, "loc");
                Directory.CreateDirectory(bakDir);
                File.Copy(dest, Path.Combine(bakDir, Path.GetFileName(dest) + ".bak"), true);
            }
            File.WriteAllText(dest, sb.ToString(), new UTF8Encoding(true));
            return new Dictionary<string, object> { { "ok", true }, { "rel_path", rel }, { "count", rawEntries.Length } };
        }

        private Dictionary<string, object> InspectModFolder()
        {
            if (string.IsNullOrEmpty(ModPath) || !Directory.Exists(ModPath))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Nessuna cartella Mod selezionata." } };

            long totalBytes = 0;
            int fileCount = 0;
            HashSet<string> folders = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            List<Dictionary<string, object>> filesList = new List<Dictionary<string, object>>();

            try
            {
                foreach (string f in Directory.GetFiles(ModPath, "*", SearchOption.AllDirectories))
                {
                    string rel = f.Substring(ModPath.Length).TrimStart('\\', '/').Replace('\\', '/');
                    if (rel.StartsWith(".git/", StringComparison.OrdinalIgnoreCase) || rel.StartsWith("apps/", StringComparison.OrdinalIgnoreCase) || rel.StartsWith("_backup/", StringComparison.OrdinalIgnoreCase) || rel.StartsWith(".pf_collab/", StringComparison.OrdinalIgnoreCase))
                        continue;
                    FileInfo fi = new FileInfo(f);
                    totalBytes += fi.Length;
                    fileCount++;
                    string dir = Path.GetDirectoryName(rel).Replace('\\', '/');
                    if (!string.IsNullOrEmpty(dir)) folders.Add(dir);
                    if (filesList.Count < 800)
                    {
                        filesList.Add(new Dictionary<string, object>
                        {
                            { "rel_path", rel },
                            { "folder", string.IsNullOrEmpty(dir) ? "(root)" : dir },
                            { "name", Path.GetFileName(f) },
                            { "size", fi.Length },
                            { "modified", fi.LastWriteTimeUtc.ToString("yyyy-MM-dd HH:mm") }
                        });
                    }
                }
            }
            catch { }

            string descName = Path.GetFileName(ModPath);
            string descVer = "1.0.0";
            string descSup = "1.20.*";
            string descPic = "thumbnail.png";
            List<string> tags = new List<string>();
            List<string> replacePaths = new List<string>();

            string descPath = Path.Combine(ModPath, "descriptor.mod");
            if (File.Exists(descPath))
            {
                try
                {
                    string txt = File.ReadAllText(descPath, Encoding.UTF8);
                    Match m;
                    if ((m = Regex.Match(txt, @"name\s*=\s*""([^""]*)""")).Success) descName = m.Groups[1].Value;
                    if ((m = Regex.Match(txt, @"version\s*=\s*""([^""]*)""")).Success) descVer = m.Groups[1].Value;
                    if ((m = Regex.Match(txt, @"supported_version\s*=\s*""([^""]*)""")).Success) descSup = m.Groups[1].Value;
                    if ((m = Regex.Match(txt, @"picture\s*=\s*""([^""]*)""")).Success) descPic = m.Groups[1].Value;
                    Match tm = Regex.Match(txt, @"tags\s*=\s*\{([^}]*)\}");
                    if (tm.Success)
                    {
                        foreach (Match t in Regex.Matches(tm.Groups[1].Value, @"""([^""]+)"""))
                            tags.Add(t.Groups[1].Value);
                    }
                    foreach (Match rp in Regex.Matches(txt, @"replace_path\s*=\s*""([^""]+)"""))
                        replacePaths.Add(rp.Groups[1].Value);
                }
                catch { }
            }

            string thumbUrl = "";
            if (!string.IsNullOrEmpty(descPic) && File.Exists(Path.Combine(ModPath, descPic)))
                thumbUrl = "/api/gfx/image?rel=" + Uri.EscapeDataString(descPic) + "&t=" + DateTime.UtcNow.Ticks;

            return new Dictionary<string, object>
            {
                { "ok", true },
                { "mod_path", ModPath },
                { "total_bytes", totalBytes },
                { "file_count", fileCount },
                { "folder_count", folders.Count },
                { "files", filesList },
                { "descriptor", new Dictionary<string, object>
                    {
                        { "name", descName },
                        { "version", descVer },
                        { "supported_version", descSup },
                        { "picture", descPic },
                        { "tags", tags.ToArray() },
                        { "replace_path", replacePaths.ToArray() },
                        { "thumbnail_url", thumbUrl }
                    }
                }
            };
        }

        private Dictionary<string, object> SaveDescriptor(Dictionary<string, object> body)
        {
            if (string.IsNullOrEmpty(ModPath) || !Directory.Exists(ModPath))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Nessuna cartella Mod selezionata." } };

            string name = body.ContainsKey("name") ? Convert.ToString(body["name"]).Trim() : "My HOI4 Mod";
            string ver = body.ContainsKey("version") ? Convert.ToString(body["version"]).Trim() : "1.0.0";
            string sup = body.ContainsKey("supported_version") ? Convert.ToString(body["supported_version"]).Trim() : "1.20.*";
            string pic = body.ContainsKey("picture") ? Convert.ToString(body["picture"]).Trim() : "thumbnail.png";
            if (string.IsNullOrEmpty(pic)) pic = "thumbnail.png";

            List<string> tags = new List<string>();
            if (body.ContainsKey("tags") && body["tags"] is object[])
            {
                foreach (object o in (object[])body["tags"])
                {
                    string s = Convert.ToString(o).Trim();
                    if (!string.IsNullOrEmpty(s)) tags.Add(s);
                }
            }

            List<string> replacePaths = new List<string>();
            string descPath = Path.Combine(ModPath, "descriptor.mod");
            if (File.Exists(descPath))
            {
                try
                {
                    string old = File.ReadAllText(descPath, Encoding.UTF8);
                    foreach (Match rp in Regex.Matches(old, @"replace_path\s*=\s*""([^""]+)"""))
                        replacePaths.Add(rp.Groups[1].Value);
                }
                catch { }
            }

            if (body.ContainsKey("thumbnail_data_url"))
            {
                string durl = Convert.ToString(body["thumbnail_data_url"] ?? "");
                int comma = durl.IndexOf(',');
                if (comma > 0)
                {
                    byte[] bytes = Convert.FromBase64String(durl.Substring(comma + 1));
                    File.WriteAllBytes(Path.Combine(ModPath, pic), bytes);
                }
            }

            StringBuilder sb = new StringBuilder();
            sb.AppendLine("version=\"" + ver.Replace("\"", "") + "\"");
            sb.AppendLine("tags={");
            foreach (string t in tags) sb.AppendLine("\t\"" + t.Replace("\"", "") + "\"");
            sb.AppendLine("}");
            sb.AppendLine("name=\"" + name.Replace("\"", "") + "\"");
            sb.AppendLine("picture=\"" + pic.Replace("\"", "") + "\"");
            foreach (string rp in replacePaths) sb.AppendLine("replace_path=\"" + rp + "\"");
            sb.AppendLine("supported_version=\"" + sup.Replace("\"", "") + "\"");
            File.WriteAllText(descPath, sb.ToString(), new UTF8Encoding(false));

            return new Dictionary<string, object> { { "ok", true }, { "path", descPath } };
        }

        private Dictionary<string, object> ValidateModDeep()
        {
            List<string> errors = new List<string>();
            List<string> warnings = new List<string>();
            List<string> passed = new List<string>();

            if (string.IsNullOrEmpty(ModPath) || !Directory.Exists(ModPath))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Nessuna cartella Mod selezionata." } };

            string descPath = Path.Combine(ModPath, "descriptor.mod");
            if (!File.Exists(descPath)) errors.Add("descriptor.mod mancante nella root della Mod.");
            else
            {
                string dt = File.ReadAllText(descPath, Encoding.UTF8);
                if (!Regex.IsMatch(dt, @"name\s*=\s*""[^""]+""")) errors.Add("descriptor.mod: campo name mancante o vuoto.");
                if (!Regex.IsMatch(dt, @"supported_version\s*=\s*""[^""]+""")) warnings.Add("descriptor.mod: supported_version mancante.");
                if (!File.Exists(Path.Combine(ModPath, "thumbnail.png"))) warnings.Add("thumbnail.png mancante (consigliato per il Launcher Paradox).");
                passed.Add("descriptor.mod presente e leggibile.");
            }

            int braceChecked = 0, braceErrs = 0;
            foreach (string f in Directory.GetFiles(ModPath, "*.*", SearchOption.AllDirectories))
            {
                string rel = f.Substring(ModPath.Length).TrimStart('\\', '/').Replace('\\', '/');
                if (rel.StartsWith(".git/", StringComparison.OrdinalIgnoreCase) || rel.StartsWith("apps/", StringComparison.OrdinalIgnoreCase) || rel.StartsWith("_backup/", StringComparison.OrdinalIgnoreCase) || rel.StartsWith(".pf_collab/", StringComparison.OrdinalIgnoreCase))
                    continue;
                string ext = Path.GetExtension(f).ToLowerInvariant();
                if (ext != ".txt" && ext != ".gui" && ext != ".gfx") continue;
                braceChecked++;
                try
                {
                    string[] lines = File.ReadAllLines(f, Encoding.UTF8);
                    int depth = 0;
                    for (int i = 0; i < lines.Length; i++)
                    {
                        string ln = lines[i];
                        int hash = ln.IndexOf('#');
                        if (hash >= 0) ln = ln.Substring(0, hash);
                        foreach (char c in ln)
                        {
                            if (c == '{') depth++;
                            else if (c == '}') depth--;
                            if (depth < 0)
                            {
                                errors.Add(rel + " (riga " + (i + 1) + "): parentesi '}' in eccesso.");
                                braceErrs++;
                                break;
                            }
                        }
                        if (depth < 0) break;
                    }
                    if (depth > 0) { errors.Add(rel + ": " + depth + " parentesi '{' non chiusa/e."); braceErrs++; }
                }
                catch { }
            }
            if (braceErrs == 0) passed.Add("Parentesi graffe { } bilanciate su tutti i " + braceChecked + " file .txt/.gui/.gfx.");

            int ymlChecked = 0, ymlErrs = 0;
            string locDir = Path.Combine(ModPath, "localisation");
            if (Directory.Exists(locDir))
            {
                foreach (string f in Directory.GetFiles(locDir, "*.yml", SearchOption.AllDirectories))
                {
                    ymlChecked++;
                    string rel = f.Substring(ModPath.Length).TrimStart('\\', '/').Replace('\\', '/');
                    byte[] raw = File.ReadAllBytes(f);
                    if (raw.Length < 3 || raw[0] != 0xEF || raw[1] != 0xBB || raw[2] != 0xBF)
                    {
                        errors.Add(rel + ": manca codifica UTF-8 con BOM (obbligatoria in HOI4).");
                        ymlErrs++;
                    }
                    string txt = Encoding.UTF8.GetString(raw).TrimStart('\uFEFF');
                    if (!txt.TrimStart().StartsWith("l_english:"))
                        warnings.Add(rel + ": prima riga non inizia con 'l_english:'.");
                }
            }
            if (ymlErrs == 0) passed.Add("Codifica UTF-8 con BOM verificata su " + ymlChecked + " file .yml.");

            return new Dictionary<string, object>
            {
                { "ok", true },
                { "errors", errors.ToArray() },
                { "warnings", warnings.ToArray() },
                { "passed", passed.ToArray() },
                { "stats", new Dictionary<string, object>
                    {
                        { "files_checked", braceChecked },
                        { "yml_checked", ymlChecked },
                        { "error_count", errors.Count },
                        { "warning_count", warnings.Count }
                    }
                }
            };
        }

        private string GetCollabDir()
        {
            if (string.IsNullOrEmpty(ModPath) || !Directory.Exists(ModPath)) return "";
            string dir = Path.Combine(ModPath, ".pf_collab");
            Directory.CreateDirectory(dir);
            return dir;
        }

        private Dictionary<string, object> CollabHeartbeat(Dictionary<string, object> body)
        {
            string dir = GetCollabDir();
            if (string.IsNullOrEmpty(dir))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Nessuna cartella Mod selezionata." } };

            string uid = body.ContainsKey("user_id") ? Regex.Replace(Convert.ToString(body["user_id"]), @"[^A-Za-z0-9_\-]", "") : "anon";
            string uname = body.ContainsKey("user_name") ? Convert.ToString(body["user_name"]) : "Modder";
            string color = body.ContainsKey("color") ? Convert.ToString(body["color"]) : "#d4af63";
            string view = body.ContainsKey("view") ? Convert.ToString(body["view"]) : "hub";
            string locked = body.ContainsKey("locked_item") ? Convert.ToString(body["locked_item"]) : "";
            long now = (long)(DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalSeconds;

            Dictionary<string, object> mine = new Dictionary<string, object>
            {
                { "user_id", uid },
                { "user_name", uname },
                { "color", color },
                { "view", view },
                { "locked_item", locked },
                { "ts", now }
            };
            string myKey = uname + "|" + view + "|" + locked;
            bool forceDisk = (DateTime.UtcNow - _lastPresenceDiskWriteUtc).TotalSeconds >= 12.0 || myKey != _lastPresenceKey;
            string myFile = Path.Combine(dir, "presence_" + uid + ".json");
            if (forceDisk || !File.Exists(myFile))
            {
                WriteFileWithRetry(myFile, _json.Serialize(mine));
                _lastPresenceDiskWriteUtc = DateTime.UtcNow;
                _lastPresenceKey = myKey;
            }
            _lastCollabHeartbeatUtc = DateTime.UtcNow;
            _lastCollabUserId = uid;

            Dictionary<string, Dictionary<string, object>> byUid = new Dictionary<string, Dictionary<string, object>>(StringComparer.OrdinalIgnoreCase);
            Dictionary<string, long> byUidTs = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);
            Dictionary<string, string> byNameToUid = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            byUid[uid] = mine;
            byUidTs[uid] = now;
            if (!string.IsNullOrEmpty(uname)) byNameToUid[uname.Trim().ToLowerInvariant()] = uid;
            try
            {
                foreach (string f in Directory.GetFiles(dir, "presence_*.json"))
                {
                    try
                    {
                        Dictionary<string, object> p = _json.Deserialize<Dictionary<string, object>>(File.ReadAllText(f, Encoding.UTF8));
                        if (p == null) continue;
                        long ts = p.ContainsKey("ts") ? Convert.ToInt64(p["ts"]) : 0;
                        long fts = (long)(File.GetLastWriteTimeUtc(f) - new DateTime(1970, 1, 1)).TotalSeconds;
                        long effTs = ts > 0 ? ts : fts;
                        if (now - effTs > 600) { try { File.Delete(f); } catch { } continue; }
                        if (now - effTs > 180) continue;
                        string puid = p.ContainsKey("user_id") ? Convert.ToString(p["user_id"]) : "";
                        if (string.IsNullOrEmpty(puid)) continue;
                        if (puid == uid) continue;
                        // Deduplicate strictly by user_id (never drop a friend with the same display name!)
                        if (!byUidTs.ContainsKey(puid) || effTs > byUidTs[puid])
                        {
                            byUid[puid] = p;
                            byUidTs[puid] = effTs;
                        }
                    }
                    catch { }
                }
            }
            catch { }

            List<Dictionary<string, object>> peers = new List<Dictionary<string, object>>();
            Dictionary<string, object> locks = new Dictionary<string, object>();
            foreach (KeyValuePair<string, Dictionary<string, object>> kv in byUid)
            {
                Dictionary<string, object> p = kv.Value;
                peers.Add(p);
                string plock = p.ContainsKey("locked_item") ? Convert.ToString(p["locked_item"]) : "";
                if (!string.IsNullOrEmpty(plock) && kv.Key != uid)
                    locks[plock] = p;
            }
            peers.Sort((a, b) => string.Compare(Convert.ToString(a["user_name"]), Convert.ToString(b["user_name"]), StringComparison.OrdinalIgnoreCase));

            long sharedMtime = 0;
            string sharedPath = Path.Combine(dir, "shared_project.json");
            if (File.Exists(sharedPath))
                sharedMtime = File.GetLastWriteTimeUtc(sharedPath).Ticks;
            string senderId = "";
            string senderPath = Path.Combine(dir, "shared_sender.txt");
            if (File.Exists(senderPath))
            {
                try { senderId = File.ReadAllText(senderPath, Encoding.UTF8).Trim(); } catch { }
            }

            List<string> activity = new List<string>();
            string logPath = Path.Combine(dir, "activity.log");
            if (File.Exists(logPath))
            {
                try
                {
                    string[] lines = File.ReadAllLines(logPath, Encoding.UTF8);
                    int start = Math.Max(0, lines.Length - 15);
                    for (int i = start; i < lines.Length; i++) activity.Add(lines[i]);
                }
                catch { }
            }

            return new Dictionary<string, object>
            {
                { "ok", true },
                { "peers", peers },
                { "locks", locks },
                { "shared_mtime", sharedMtime },
                { "shared_sender_id", senderId },
                { "activity", activity },
                { "policy", LoadCollabPolicy() }
            };
        }

        private static void WriteFileWithRetry(string path, string content)
        {
            for (int attempt = 0; attempt < 3; attempt++)
            {
                try
                {
                    File.WriteAllText(path, content, Encoding.UTF8);
                    return;
                }
                catch (IOException)
                {
                    if (attempt == 2) return;
                    Thread.Sleep(40);
                }
                catch { return; }
            }
        }

        private Dictionary<string, object> CollabPush(Dictionary<string, object> body)
        {
            string dir = GetCollabDir();
            if (string.IsNullOrEmpty(dir))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Nessuna cartella Mod selezionata." } };

            string uid = body.ContainsKey("user_id") ? Convert.ToString(body["user_id"]) : "";
            string uname = body.ContainsKey("user_name") ? Convert.ToString(body["user_name"]) : "Modder";
            string summary = body.ContainsKey("summary") ? Convert.ToString(body["summary"]) : "Aggiornamento progetto";
            string projJson = body.ContainsKey("project_json") ? Convert.ToString(body["project_json"]) : "";
            string sharedPath = Path.Combine(dir, "shared_project.json");
            WriteFileWithRetry(sharedPath, projJson);
            if (!string.IsNullOrEmpty(uid))
                WriteFileWithRetry(Path.Combine(dir, "shared_sender.txt"), uid);

            string logPath = Path.Combine(dir, "activity.log");
            string line = "[" + DateTime.Now.ToString("HH:mm:ss") + "] " + uname + ": " + summary + Environment.NewLine;
            try { File.AppendAllText(logPath, line, Encoding.UTF8); } catch { }

            return new Dictionary<string, object> { { "ok", true }, { "shared_mtime", File.GetLastWriteTimeUtc(sharedPath).Ticks } };
        }

        private Dictionary<string, object> CollabPull()
        {
            string dir = GetCollabDir();
            if (string.IsNullOrEmpty(dir))
                return new Dictionary<string, object> { { "ok", false } };
            string sharedPath = Path.Combine(dir, "shared_project.json");
            if (!File.Exists(sharedPath))
                return new Dictionary<string, object> { { "ok", true }, { "shared_mtime", 0 }, { "project_json", "" }, { "shared_sender_id", "" } };
            string senderId = "";
            string senderPath = Path.Combine(dir, "shared_sender.txt");
            if (File.Exists(senderPath))
            {
                try { senderId = File.ReadAllText(senderPath, Encoding.UTF8).Trim(); } catch { }
            }
            return new Dictionary<string, object>
            {
                { "ok", true },
                { "shared_mtime", File.GetLastWriteTimeUtc(sharedPath).Ticks },
                { "shared_sender_id", senderId },
                { "project_json", File.ReadAllText(sharedPath, Encoding.UTF8) }
            };
        }

        private Dictionary<string, object> CollabLeave(Dictionary<string, object> body)
        {
            string dir = GetCollabDir();
            if (string.IsNullOrEmpty(dir)) return new Dictionary<string, object> { { "ok", true } };
            string uid = body.ContainsKey("user_id") ? Regex.Replace(Convert.ToString(body["user_id"]), @"[^A-Za-z0-9_\-]", "") : "";
            if (!string.IsNullOrEmpty(uid))
            {
                string f = Path.Combine(dir, "presence_" + uid + ".json");
                try { if (File.Exists(f)) File.Delete(f); } catch { }
            }
            return new Dictionary<string, object> { { "ok", true } };
        }

        private Dictionary<string, object> LoadCollabPolicy()
        {
            Dictionary<string, object> def = new Dictionary<string, object>
            {
                { "collab_required", false },
                { "leader_id", "" },
                { "leader_name", "" },
                { "allow_guest_apply_mod", true }
            };
            if (string.IsNullOrEmpty(ModPath) || !Directory.Exists(ModPath)) return def;
            string pFile = Path.Combine(ModPath, ".pf_collab", "policy.json");
            if (!File.Exists(pFile)) return def;
            try
            {
                Dictionary<string, object> d = _json.Deserialize<Dictionary<string, object>>(File.ReadAllText(pFile, Encoding.UTF8));
                if (d != null)
                {
                    string ph = d.ContainsKey("pin_hash") ? Convert.ToString(d["pin_hash"]) : "";
                    d["has_pin"] = !string.IsNullOrEmpty(ph);
                    return d;
                }
            }
            catch { }
            return def;
        }

        private bool CheckCollabWriteAllowed(out string reason)
        {
            reason = "";
            Dictionary<string, object> pol = LoadCollabPolicy();
            bool req = pol.ContainsKey("collab_required") && Convert.ToBoolean(pol["collab_required"]);
            if (!req) return true;
            string leaderId = pol.ContainsKey("leader_id") ? Convert.ToString(pol["leader_id"]) : "";
            string leaderName = pol.ContainsKey("leader_name") ? Convert.ToString(pol["leader_name"]) : "Capo";
            bool allowGuest = !pol.ContainsKey("allow_guest_apply_mod") || Convert.ToBoolean(pol["allow_guest_apply_mod"]);

            if ((DateTime.UtcNow - _lastCollabHeartbeatUtc).TotalSeconds > 30)
            {
                reason = "🔒 Mod in Collaborazione Obbligatoria (Capo: " + leaderName + "). Attiva Sync Live per poter modificare!";
                return false;
            }
            if (!allowGuest && !string.IsNullOrEmpty(leaderId) && _lastCollabUserId != leaderId)
            {
                reason = "👑 Solo il Capo (" + leaderName + ") può scrivere direttamente i file della Mod.";
                return false;
            }
            return true;
        }

        private static string HashPin(string pin)
        {
            if (string.IsNullOrEmpty(pin)) return "";
            using (var sha = System.Security.Cryptography.SHA256.Create())
            {
                byte[] b = sha.ComputeHash(Encoding.UTF8.GetBytes("PFSTUDIO_PIN:" + pin.Trim()));
                return BitConverter.ToString(b).Replace("-", "").ToLowerInvariant();
            }
        }

        private Dictionary<string, object> SaveCollabPolicy(Dictionary<string, object> body)
        {
            string dir = GetCollabDir();
            if (string.IsNullOrEmpty(dir))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Nessuna cartella Mod selezionata." } };

            string uid = body.ContainsKey("user_id") ? Convert.ToString(body["user_id"]) : "";
            string uname = body.ContainsKey("user_name") ? Convert.ToString(body["user_name"]) : "Capo";
            Dictionary<string, object> cur = LoadCollabPolicy();
            string curLeader = cur.ContainsKey("leader_id") ? Convert.ToString(cur["leader_id"]) : "";
            string curPinHash = cur.ContainsKey("pin_hash") ? Convert.ToString(cur["pin_hash"]) : "";

            // A posteriori PIN setup & recovery when NO PIN was ever set for the Capo
            bool claimNoPin = body.ContainsKey("claim_no_pin") && Convert.ToBoolean(body["claim_no_pin"]);
            if (claimNoPin)
            {
                if (!string.IsNullOrEmpty(curPinHash))
                    return new Dictionary<string, object> { { "ok", false }, { "error", "Esiste già un PIN impostato: usa il campo di riscatto con il PIN segreto." } };
                string setPin = body.ContainsKey("new_pin") ? Convert.ToString(body["new_pin"]).Trim() : "";
                if (setPin.Length < 4)
                    return new Dictionary<string, object> { { "ok", false }, { "error", "Scegli un PIN di almeno 4 caratteri." } };
                cur["leader_id"] = uid;
                cur["leader_name"] = uname;
                cur["pin_hash"] = HashPin(setPin);
                cur["has_pin"] = true;
                WriteFileWithRetry(Path.Combine(dir, "policy.json"), _json.Serialize(cur));
                try { File.AppendAllText(Path.Combine(dir, "activity.log"), "[" + DateTime.Now.ToString("HH:mm:ss") + "] " + uname + ": Ruolo Capo recuperato e nuovo PIN impostato" + Environment.NewLine, Encoding.UTF8); } catch { }
                return new Dictionary<string, object> { { "ok", true }, { "policy", cur } };
            }

            // Safe PIN recovery transfer for any collaborator who knows the secret PIN
            string claimPin = body.ContainsKey("claim_pin") ? Convert.ToString(body["claim_pin"]).Trim() : "";
            if (!string.IsNullOrEmpty(claimPin))
            {
                if (string.IsNullOrEmpty(curPinHash) || HashPin(claimPin) != curPinHash)
                    return new Dictionary<string, object> { { "ok", false }, { "error", "PIN del Capo non valido." } };
                cur["leader_id"] = uid;
                cur["leader_name"] = uname;
                cur["has_pin"] = true;
                WriteFileWithRetry(Path.Combine(dir, "policy.json"), _json.Serialize(cur));
                try { File.AppendAllText(Path.Combine(dir, "activity.log"), "[" + DateTime.Now.ToString("HH:mm:ss") + "] " + uname + ": Ruolo Capo riscattato tramite PIN sicuro" + Environment.NewLine, Encoding.UTF8); } catch { }
                return new Dictionary<string, object> { { "ok", true }, { "policy", cur } };
            }

            if (!string.IsNullOrEmpty(curLeader) && curLeader != uid)
                return new Dictionary<string, object> { { "ok", false }, { "error", "Solo il Capo (" + Convert.ToString(cur["leader_name"]) + ") può modificare le impostazioni del team." } };

            // Safe direct transfer to an online teammate
            string transferId = body.ContainsKey("transfer_to_id") ? Convert.ToString(body["transfer_to_id"]).Trim() : "";
            string transferName = body.ContainsKey("transfer_to_name") ? Convert.ToString(body["transfer_to_name"]).Trim() : "";
            string newLeaderId = !string.IsNullOrEmpty(transferId) ? transferId : (string.IsNullOrEmpty(curLeader) ? uid : curLeader);
            string newLeaderName = !string.IsNullOrEmpty(transferName) ? transferName : uname;

            string newPin = body.ContainsKey("new_pin") ? Convert.ToString(body["new_pin"]).Trim() : "";
            string pinHashToSave = !string.IsNullOrEmpty(newPin) ? HashPin(newPin) : curPinHash;

            Dictionary<string, object> pol = new Dictionary<string, object>
            {
                { "collab_required", body.ContainsKey("collab_required") ? Convert.ToBoolean(body["collab_required"]) : (cur.ContainsKey("collab_required") && Convert.ToBoolean(cur["collab_required"])) },
                { "leader_id", newLeaderId },
                { "leader_name", newLeaderName },
                { "allow_guest_apply_mod", body.ContainsKey("allow_guest_apply_mod") ? Convert.ToBoolean(body["allow_guest_apply_mod"]) : (!cur.ContainsKey("allow_guest_apply_mod") || Convert.ToBoolean(cur["allow_guest_apply_mod"])) },
                { "pin_hash", pinHashToSave },
                { "has_pin", !string.IsNullOrEmpty(pinHashToSave) }
            };
            File.WriteAllText(Path.Combine(dir, "policy.json"), _json.Serialize(pol), Encoding.UTF8);

            if (!string.IsNullOrEmpty(transferId))
            {
                try { File.AppendAllText(Path.Combine(dir, "activity.log"), "[" + DateTime.Now.ToString("HH:mm:ss") + "] " + uname + ": Ruolo Capo trasferito a " + newLeaderName + Environment.NewLine, Encoding.UTF8); } catch { }
            }

            bool unlockAll = body.ContainsKey("force_unlock_all") && Convert.ToBoolean(body["force_unlock_all"]);
            if (unlockAll)
            {
                try
                {
                    foreach (string f in Directory.GetFiles(dir, "presence_*.json"))
                    {
                        Dictionary<string, object> p = _json.Deserialize<Dictionary<string, object>>(File.ReadAllText(f, Encoding.UTF8));
                        if (p != null) { p["locked_item"] = ""; File.WriteAllText(f, _json.Serialize(p), Encoding.UTF8); }
                    }
                }
                catch { }
            }

            return new Dictionary<string, object> { { "ok", true }, { "policy", pol } };
        }

        private string GetUserLanguagesDir()
        {
            string dir = Path.Combine(Path.GetDirectoryName(_settingsPath) ?? "", "languages");
            if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
            return dir;
        }

        private Dictionary<string, object> ListLanguagePacks()
        {
            Dictionary<string, Dictionary<string, object>> byCode = new Dictionary<string, Dictionary<string, object>>(StringComparer.OrdinalIgnoreCase);
            string[] dirs = new string[] {
                Path.Combine(_appDir, "languages"),
                GetUserLanguagesDir()
            };
            for (int r = 0; r < dirs.Length; r++)
            {
                if (!Directory.Exists(dirs[r])) continue;
                string[] files;
                try { files = Directory.GetFiles(dirs[r], "*.json"); } catch { continue; }
                Array.Sort(files, StringComparer.OrdinalIgnoreCase);
                for (int i = 0; i < files.Length; i++)
                {
                    try
                    {
                        Dictionary<string, object> d = _json.Deserialize<Dictionary<string, object>>(File.ReadAllText(files[i], Encoding.UTF8));
                        if (d == null || !d.ContainsKey("code") || !d.ContainsKey("strings")) continue;
                        string code = Convert.ToString(d["code"]).Trim().ToLowerInvariant();
                        if (string.IsNullOrEmpty(code)) continue;
                        d["source"] = (r == 0) ? "builtin" : "imported";
                        byCode[code] = d;
                    }
                    catch { }
                }
            }
            List<Dictionary<string, object>> list = new List<Dictionary<string, object>>(byCode.Values);
            return new Dictionary<string, object> { { "ok", true }, { "active", Language }, { "languages", list }, { "user_dir", GetUserLanguagesDir() } };
        }

        private Dictionary<string, object> ImportLanguagePack(Dictionary<string, object> body)
        {
            string rawJson = "";
            if (body.ContainsKey("json") && !string.IsNullOrWhiteSpace(Convert.ToString(body["json"])))
            {
                rawJson = Convert.ToString(body["json"]);
            }
            else
            {
                string fp = body.ContainsKey("path") ? Convert.ToString(body["path"]).Trim() : "";
                if (string.IsNullOrEmpty(fp) && _pickFileCallback != null)
                    fp = _pickFileCallback("Language Pack (*.json)|*.json") ?? "";
                if (string.IsNullOrEmpty(fp) || !File.Exists(fp))
                    return new Dictionary<string, object> { { "ok", false }, { "error", "Nessun file lingua selezionato." } };
                rawJson = File.ReadAllText(fp, Encoding.UTF8);
            }
            try
            {
                Dictionary<string, object> d = _json.Deserialize<Dictionary<string, object>>(rawJson);
                if (d == null || !d.ContainsKey("code") || !d.ContainsKey("name") || !d.ContainsKey("strings"))
                    return new Dictionary<string, object> { { "ok", false }, { "error", "File lingua non valido (richiesti: code, name, strings)." } };
                string code = Regex.Replace(Convert.ToString(d["code"]).Trim().ToLowerInvariant(), @"[^a-z0-9_\-]", "");
                if (string.IsNullOrEmpty(code))
                    return new Dictionary<string, object> { { "ok", false }, { "error", "Codice lingua non valido." } };
                string dest = Path.Combine(GetUserLanguagesDir(), code + ".json");
                File.WriteAllText(dest, rawJson, new UTF8Encoding(false));
                Language = code;
                SaveSettings();
                return new Dictionary<string, object> { { "ok", true }, { "lang", code }, { "path", dest } };
            }
            catch (Exception ex)
            {
                return new Dictionary<string, object> { { "ok", false }, { "error", "Errore JSON: " + ex.Message } };
            }
        }

        private Dictionary<string, object> CollabDetectCloud()
        {
            string home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            List<Dictionary<string, object>> providers = new List<Dictionary<string, object>>();

            // Google Drive Desktop
            string[] gCandidates = new string[]
            {
                @"G:\Il mio Drive", @"G:\My Drive",
                @"H:\Il mio Drive", @"H:\My Drive",
                @"I:\Il mio Drive", @"I:\My Drive",
                Path.Combine(home, "Google Drive")
            };
            string gFound = "";
            foreach (string c in gCandidates) { if (Directory.Exists(c)) { gFound = c; break; } }
            providers.Add(new Dictionary<string, object>
            {
                { "id", "gdrive" }, { "name", "Google Drive Desktop" }, { "icon", "🟢" },
                { "found", !string.IsNullOrEmpty(gFound) }, { "path", gFound },
                { "hint", "Gratuito. Installa Google Drive per Desktop e accedi con il tuo account Google." }
            });

            // OneDrive
            string[] oCandidates = new string[]
            {
                Environment.GetEnvironmentVariable("OneDrive") ?? "",
                Environment.GetEnvironmentVariable("OneDriveConsumer") ?? "",
                Path.Combine(home, "OneDrive")
            };
            string oFound = "";
            foreach (string c in oCandidates) { if (!string.IsNullOrEmpty(c) && Directory.Exists(c)) { oFound = c; break; } }
            providers.Add(new Dictionary<string, object>
            {
                { "id", "onedrive" }, { "name", "Microsoft OneDrive" }, { "icon", "🔵" },
                { "found", !string.IsNullOrEmpty(oFound) }, { "path", oFound },
                { "hint", "Già incluso in Windows 10/11." }
            });

            // Dropbox
            string dbPath = Path.Combine(home, "Dropbox");
            providers.Add(new Dictionary<string, object>
            {
                { "id", "dropbox" }, { "name", "Dropbox / Syncthing / Altra cartella" }, { "icon", "📦" },
                { "found", Directory.Exists(dbPath) }, { "path", Directory.Exists(dbPath) ? dbPath : "" },
                { "hint", "Funziona con qualsiasi cartella sincronizzata sul tuo PC." }
            });

            return new Dictionary<string, object> { { "ok", true }, { "mod_path", ModPath }, { "providers", providers } };
        }

        private static bool IsExcludedCopyDir(string name)
        {
            return name.Equals(".git", StringComparison.OrdinalIgnoreCase) ||
                   name.Equals("apps", StringComparison.OrdinalIgnoreCase) ||
                   name.Equals("_backup", StringComparison.OrdinalIgnoreCase) ||
                   name.Equals("_pax_ferrea_backups", StringComparison.OrdinalIgnoreCase) ||
                   name.Equals(".asset", StringComparison.OrdinalIgnoreCase) ||
                   name.Equals(".vs", StringComparison.OrdinalIgnoreCase) ||
                   name.Equals("build", StringComparison.OrdinalIgnoreCase) ||
                   name.Equals("dist", StringComparison.OrdinalIgnoreCase) ||
                   name.Equals("tools", StringComparison.OrdinalIgnoreCase) ||
                   name.Equals("docs", StringComparison.OrdinalIgnoreCase) ||
                   name.Equals("node_modules", StringComparison.OrdinalIgnoreCase) ||
                   name.Equals("__pycache__", StringComparison.OrdinalIgnoreCase) ||
                   name.Equals(".pf_collab", StringComparison.OrdinalIgnoreCase);
        }

        private static int CountModFiles(string src)
        {
            int c = 0;
            try
            {
                c += Directory.GetFiles(src).Length;
                foreach (string d in Directory.GetDirectories(src))
                {
                    if (IsExcludedCopyDir(Path.GetFileName(d))) continue;
                    c += CountModFiles(d);
                }
            }
            catch { }
            return c;
        }

        private void CopyModRecursive(string src, string dst)
        {
            Directory.CreateDirectory(dst);
            foreach (string f in Directory.GetFiles(src))
            {
                string fn = Path.GetFileName(f);
                _copyCurrent = fn;
                File.Copy(f, Path.Combine(dst, fn), true);
                System.Threading.Interlocked.Increment(ref _copyDone);
            }
            foreach (string d in Directory.GetDirectories(src))
            {
                string name = Path.GetFileName(d);
                if (IsExcludedCopyDir(name)) continue;
                CopyModRecursive(d, Path.Combine(dst, name));
            }
        }

        private static string ResolveSmartFolderPath(string rawPath)
        {
            string p = (rawPath ?? "").Trim().Trim('"');
            if (string.IsNullOrEmpty(p)) return "";
            try
            {
                if (File.Exists(p))
                {
                    if (p.EndsWith(".lnk", StringComparison.OrdinalIgnoreCase))
                    {
                        Type st = Type.GetTypeFromProgID("WScript.Shell");
                        if (st != null)
                        {
                            object shell = Activator.CreateInstance(st);
                            object sc = st.InvokeMember("CreateShortcut", System.Reflection.BindingFlags.InvokeMethod, null, shell, new object[] { p });
                            string tgt = Convert.ToString(sc.GetType().InvokeMember("TargetPath", System.Reflection.BindingFlags.GetProperty, null, sc, null) ?? "");
                            if (!string.IsNullOrEmpty(tgt) && Directory.Exists(tgt)) return tgt;
                        }
                    }
                    return Path.GetDirectoryName(p) ?? p;
                }
            }
            catch { }
            return p;
        }

        private Dictionary<string, object> CollabScanSharedMods()
        {
            List<Tuple<string, string>> roots = new List<Tuple<string, string>>();
            string home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            foreach (string drv in new string[] { "G:", "H:", "I:", "D:", "E:" })
            {
                roots.Add(Tuple.Create(drv + @"\.shortcut-targets-by-id", "Google Drive (Condivisa)"));
                roots.Add(Tuple.Create(drv + @"\Drive condivisi", "Google Drive (Condivisa)"));
                roots.Add(Tuple.Create(drv + @"\Shared drives", "Google Drive (Condivisa)"));
                roots.Add(Tuple.Create(drv + @"\Il mio Drive", "Google Drive"));
                roots.Add(Tuple.Create(drv + @"\My Drive", "Google Drive"));
            }
            roots.Add(Tuple.Create(Environment.GetEnvironmentVariable("OneDrive") ?? "", "OneDrive"));
            roots.Add(Tuple.Create(Environment.GetEnvironmentVariable("OneDriveConsumer") ?? "", "OneDrive"));
            roots.Add(Tuple.Create(Path.Combine(home, "OneDrive"), "OneDrive"));
            roots.Add(Tuple.Create(Path.Combine(home, "Google Drive"), "Google Drive"));
            roots.Add(Tuple.Create(Path.Combine(home, "Dropbox"), "Dropbox"));

            HashSet<string> seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            List<Dictionary<string, object>> found = new List<Dictionary<string, object>>();

            Action<string, string, int> scanDir = null;
            scanDir = (dir, provider, depth) =>
            {
                if (string.IsNullOrEmpty(dir) || !Directory.Exists(dir) || depth > 2 || found.Count >= 40) return;
                bool hasDesc = File.Exists(Path.Combine(dir, "descriptor.mod"));
                bool hasCollab = File.Exists(Path.Combine(dir, ".pf_collab", "policy.json")) || File.Exists(Path.Combine(dir, ".pf_collab", "shared_project.json"));
                if (hasDesc || hasCollab)
                {
                    if (!seen.Contains(dir))
                    {
                        seen.Add(dir);
                        string modName = Path.GetFileName(dir);
                        string leaderName = "";
                        if (hasDesc)
                        {
                            try
                            {
                                Match m = Regex.Match(File.ReadAllText(Path.Combine(dir, "descriptor.mod"), Encoding.UTF8), @"name\s*=\s*""([^""]+)""");
                                if (m.Success) modName = m.Groups[1].Value;
                            }
                            catch { }
                        }
                        if (File.Exists(Path.Combine(dir, ".pf_collab", "policy.json")))
                        {
                            try
                            {
                                Dictionary<string, object> pol = _json.Deserialize<Dictionary<string, object>>(File.ReadAllText(Path.Combine(dir, ".pf_collab", "policy.json"), Encoding.UTF8));
                                if (pol != null && pol.ContainsKey("leader_name")) leaderName = Convert.ToString(pol["leader_name"]);
                            }
                            catch { }
                        }
                        found.Add(new Dictionary<string, object>
                        {
                            { "name", modName },
                            { "folder_name", Path.GetFileName(dir) },
                            { "path", dir },
                            { "provider", provider },
                            { "leader_name", leaderName },
                            { "has_collab", hasCollab }
                        });
                    }
                    return;
                }
                if (depth == 2) return;
                try
                {
                    foreach (string sub in Directory.GetDirectories(dir))
                        scanDir(sub, provider, depth + 1);
                }
                catch { }
            };

            foreach (Tuple<string, string> r in roots)
            {
                if (!string.IsNullOrEmpty(r.Item1) && Directory.Exists(r.Item1))
                    scanDir(r.Item1, r.Item2, 0);
            }
            return new Dictionary<string, object> { { "ok", true }, { "found_mods", found } };
        }

        private Dictionary<string, object> CollabSetupShared(Dictionary<string, object> body)
        {
            string mode = body.ContainsKey("mode") ? Convert.ToString(body["mode"]) : "use_existing";
            string targetDir = ResolveSmartFolderPath(body.ContainsKey("target_dir") ? Convert.ToString(body["target_dir"]).Trim() : "");
            string folderName = body.ContainsKey("folder_name") ? Convert.ToString(body["folder_name"]).Trim() : "PaxFerrea_Mod_Condivisa";
            bool openExplorer = body.ContainsKey("open_explorer") && Convert.ToBoolean(body["open_explorer"]);

            if (string.IsNullOrEmpty(targetDir) || !Directory.Exists(targetDir))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Cartella di destinazione non trovata." } };

            string dest = targetDir;
            if (mode == "copy_mod")
            {
                if (string.IsNullOrEmpty(ModPath) || !Directory.Exists(ModPath))
                    return new Dictionary<string, object> { { "ok", false }, { "error", "Seleziona prima la tua Mod nel Mod Hub." } };
                string safe = Regex.Replace(folderName, @"[^A-Za-z0-9_\- ]", "_").Trim();
                if (string.IsNullOrEmpty(safe)) safe = "PaxFerrea_Mod_Condivisa";
                dest = Path.Combine(targetDir, safe);
                // Prevent collaborators from duplicating an already-shared mod onto their own Google Drive
                if (!Directory.Exists(Path.Combine(dest, ".pf_collab")))
                {
                    _copyActive = true;
                    _copyDone = 0;
                    _copyTotal = Math.Max(1, CountModFiles(ModPath));
                    _copyCurrent = "";
                    _copyStartUtc = DateTime.UtcNow;
                    try { CopyModRecursive(ModPath, dest); }
                    finally { _copyActive = false; }
                }
            }

            string collabDir = Path.Combine(dest, ".pf_collab");
            Directory.CreateDirectory(collabDir);
            string testFile = Path.Combine(collabDir, ".rw_test");
            try
            {
                File.WriteAllText(testFile, "ok", Encoding.UTF8);
                File.Delete(testFile);
            }
            catch (Exception ex)
            {
                return new Dictionary<string, object> { { "ok", false }, { "error", "Permesso di scrittura negato: " + ex.Message } };
            }

            ModPath = dest;
            SaveSettings();
            InvalidateIndexes();

            if (openExplorer)
            {
                try { Process.Start("explorer.exe", "/select,\"" + dest + "\""); } catch { }
            }

            return new Dictionary<string, object>
            {
                { "ok", true },
                { "mod_path", ModPath },
                { "has_existing_collab", File.Exists(Path.Combine(collabDir, "shared_project.json")) }
            };
        }
    }
}
