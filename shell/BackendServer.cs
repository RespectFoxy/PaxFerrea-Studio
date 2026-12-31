using System;
using System.Collections;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;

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

        public string AppVersion = "3.5.0";
        public string Repo = "RespectFoxy/PaxFerrea-Studio";
        public string ModPath = "";
        public string VanillaPath = "";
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
                }
            }
            catch { }
        }

        private void SaveSettings()
        {
            try
            {
                Dictionary<string, object> d = new Dictionary<string, object>();
                d["mod_path"] = ModPath ?? "";
                d["vanilla_path"] = VanillaPath ?? "";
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
                string bakPath = Path.Combine(ModPath, "_pax_ferrea_backups", stamp, rel);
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

            if (path == "/api/mod/apply" && req.HttpMethod == "POST")
            {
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

            if (path == "/api/focus/list")
            {
                WriteJson(resp, ListFocusFiles(), 200);
                return;
            }

            if (path == "/api/focus/import" && req.HttpMethod == "POST")
            {
                Dictionary<string, object> body = ReadJsonBody(req);
                string filePath = body.ContainsKey("path") ? Convert.ToString(body["path"]) : "";
                if (string.IsNullOrEmpty(filePath) || !File.Exists(filePath))
                {
                    WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", "File not found" } }, 404);
                    return;
                }
                string text = File.ReadAllText(filePath, Encoding.UTF8);
                List<Dictionary<string, object>> trees = PdxParser.ParseFocusTrees(text, filePath);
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
                int limit = 60, offset = 0;
                int.TryParse(req.QueryString["limit"] ?? "60", out limit);
                int.TryParse(req.QueryString["offset"] ?? "0", out offset);
                if (limit < 1) limit = 60;
                if (limit > 200) limit = 200;

                Dictionary<string, Dictionary<string, object>> idx = EnsureSpriteIndex();
                List<Dictionary<string, object>> matches = new List<Dictionary<string, object>>();
                foreach (KeyValuePair<string, Dictionary<string, object>> kv in idx)
                {
                    Dictionary<string, object> sp = kv.Value;
                    string name = kv.Key.ToLowerInvariant();
                    string tex = Convert.ToString(sp["texturefile"]).ToLowerInvariant();
                    if (cat == "goals" && !(name.Contains("goal") || name.Contains("focus") || tex.Contains("/goals/"))) continue;
                    if (cat == "ideas" && !(name.Contains("idea") || name.Contains("spirit") || tex.Contains("/ideas/"))) continue;
                    if (cat == "gui" && (name.Contains("goal") || name.Contains("focus") || name.Contains("idea"))) continue;
                    if (!string.IsNullOrEmpty(filter) && !name.Contains(filter) && !tex.Contains(filter)) continue;
                    matches.Add(sp);
                }
                List<Dictionary<string, object>> page = new List<Dictionary<string, object>>();
                for (int i = offset; i < matches.Count && page.Count < limit; i++)
                    page.Add(matches[i]);
                WriteJson(resp, new Dictionary<string, object> { { "ok", true }, { "total", matches.Count }, { "sprites", page } }, 200);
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

        private string ResolveFlagUrl(string tag, string rulingIdeology)
        {
            string[] candidates = new string[]
            {
                "gfx/flags/" + tag + "_" + rulingIdeology + ".tga",
                "gfx/flags/" + tag + ".tga",
                "gfx/flags/" + tag + "_democratic.tga",
                "gfx/flags/" + tag + "_fascism.tga",
                "gfx/flags/" + tag + "_communism.tga",
                "gfx/flags/" + tag + "_neutrality.tga"
            };
            for (int i = 0; i < candidates.Length; i++)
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

        private static void ClassifyGui(string fileName, out string category, out string friendlyName, out string icon, out string desc)
        {
            string f = (fileName ?? "").ToLowerInvariant();
            if (f.Contains("countrypoliticsview"))
            { category = "Politica"; friendlyName = "Pannello Politica & Governo"; icon = "🏛"; desc = "Leader, partiti, grafico ideologie, leggi e spiriti nazionali."; }
            else if (f.Contains("politic") || f.Contains("government") || f.Contains("ideolog") || f.Contains("cabinet") || f.Contains("faction") || f.Contains("diet") || f.Contains("parliament"))
            { category = "Politica"; friendlyName = PrettyGuiName(fileName); icon = "⚖"; desc = "Sotto-schermata politica, governo, partiti o parlamento."; }
            else if (f.Contains("topbar"))
            { category = "Topbar & HUD"; friendlyName = "Barra Superiore (Topbar)"; icon = "📊"; desc = "Barra superiore con bandiera, PP, stabilità, guerra e fabbriche."; }
            else if (f.Contains("hud") || f.Contains("alert") || f.Contains("minimap") || f.Contains("speed"))
            { category = "Topbar & HUD"; friendlyName = PrettyGuiName(fileName); icon = "🧭"; desc = "Controlli HUD, notifiche, minimappa o velocità di gioco."; }
            else if (f.Contains("decision"))
            { category = "Decisioni"; friendlyName = "Decisioni Nazionali"; icon = "📜"; desc = "Categorie, schede e pulsanti delle decisioni nazionali."; }
            else if (f.Contains("nationalfocus") || f.Contains("focus"))
            { category = "Focus Tree"; friendlyName = "Albero dei Focus Nazionali"; icon = "🌳"; desc = "Finestra, card e layout dell'albero dei focus."; }
            else if (f.Contains("tech") || f.Contains("research") || f.Contains("doctrine") || f.Contains("mio"))
            { category = "Ricerca & Tech"; friendlyName = PrettyGuiName(fileName); icon = "🔬"; desc = "Alberi tecnologici, slot di ricerca, dottrine e MIO."; }
            else if (f.Contains("event") || f.Contains("popup") || f.Contains("news"))
            { category = "Eventi"; friendlyName = PrettyGuiName(fileName); icon = "📰"; desc = "Finestre eventi nazionali, giornali e popup di scelta."; }
            else if (f.Contains("frontend") || f.Contains("mainmenu") || f.Contains("load_screen") || f.Contains("lobby") || f.Contains("select"))
            { category = "Menu Principale"; friendlyName = PrettyGuiName(fileName); icon = "🌍"; desc = "Schermata iniziale, selezione nazione e caricamento."; }
            else if (f.Contains("diploma") || f.Contains("war") || f.Contains("peace") || f.Contains("intel") || f.Contains("spy") || f.Contains("agency"))
            { category = "Diplomazia & Guerra"; friendlyName = PrettyGuiName(fileName); icon = "⚔"; desc = "Diplomazia, guerre, conferenze di pace e spionaggio."; }
            else
            { category = "Altro"; friendlyName = PrettyGuiName(fileName); icon = "🪟"; desc = "Finestra o componente dell'interfaccia di gioco."; }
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
            for (int i = 0; i < files.Length && items.Count < 400; i++)
            {
                string fn = Path.GetFileName(files[i]);
                string cat, friendly, icon, desc;
                ClassifyGui(fn, out cat, out friendly, out icon, out desc);
                items.Add(new Dictionary<string, object>
                {
                    { "name", fn },
                    { "friendly_name", friendly },
                    { "icon", icon },
                    { "path", files[i] },
                    { "source", source },
                    { "category", cat },
                    { "desc", desc }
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
                string flagUrl = ResolveFlagUrl(tag, "neutrality");
                list.Add(new Dictionary<string, object>
                {
                    { "tag", tag },
                    { "name", name },
                    { "source", sourceTag },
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
                if (loc.ContainsKey(id)) focuses[i]["title"] = loc[id];
                string dk = id + "_desc";
                if (loc.ContainsKey(dk)) focuses[i]["desc"] = loc[dk];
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
                { "focuses", focuses }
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
    }
}
