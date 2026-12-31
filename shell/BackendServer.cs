using System;
using System.Collections.Generic;
using System.Drawing;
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

        public string AppVersion = "1.0.0";
        public string Repo = "RespectFoxy/PaxFerrea-Studio";
        public string ModPath = "";
        public string VanillaPath = "";
        public int Port { get; private set; }
        public string BaseUrl { get { return "http://127.0.0.1:" + Port + "/"; } }

        public BackendServer(string appDir, Func<string, string> pickFolderCallback, Func<string, string> pickFileCallback)
        {
            _appDir = appDir;
            _webDir = Path.Combine(appDir, "web");
            _pickFolderCallback = pickFolderCallback;
            _pickFileCallback = pickFileCallback;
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
                {
                    HandleApi(ctx, path);
                }
                else
                {
                    ServeStatic(ctx, path);
                }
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
                Dictionary<string, object> d = new Dictionary<string, object>();
                d["ok"] = !string.IsNullOrEmpty(selected);
                d["path"] = selected ?? "";
                WriteJson(resp, d, 200);
                return;
            }

            if (path == "/api/pick-file" && req.HttpMethod == "POST")
            {
                Dictionary<string, object> body = ReadJsonBody(req);
                string filter = body.ContainsKey("filter") ? Convert.ToString(body["filter"]) : "Tutti i file (*.*)|*.*";
                string selected = _pickFileCallback != null ? _pickFileCallback(filter) : "";
                Dictionary<string, object> d = new Dictionary<string, object>();
                d["ok"] = !string.IsNullOrEmpty(selected);
                d["path"] = selected ?? "";
                WriteJson(resp, d, 200);
                return;
            }

            if (path == "/api/project/set-paths" && req.HttpMethod == "POST")
            {
                Dictionary<string, object> body = ReadJsonBody(req);
                if (body.ContainsKey("mod_path")) ModPath = Convert.ToString(body["mod_path"] ?? "").Trim();
                if (body.ContainsKey("vanilla_path")) VanillaPath = Convert.ToString(body["vanilla_path"] ?? "").Trim();
                if (string.IsNullOrEmpty(VanillaPath)) VanillaPath = DetectVanillaPath();
                SaveSettings();
                Dictionary<string, object> d = new Dictionary<string, object>();
                d["ok"] = true;
                d["mod_path"] = ModPath;
                d["vanilla_path"] = VanillaPath;
                WriteJson(resp, d, 200);
                return;
            }

            if (path == "/api/mod/scan")
            {
                WriteJson(resp, ScanModHealth(), 200);
                return;
            }

            if (path == "/api/file/read")
            {
                string filePath = req.QueryString["path"] ?? "";
                if (string.IsNullOrEmpty(filePath) || !File.Exists(filePath))
                {
                    Dictionary<string, object> err = new Dictionary<string, object>();
                    err["ok"] = false;
                    err["error"] = "File not found.";
                    WriteJson(resp, err, 404);
                    return;
                }
                string content = File.ReadAllText(filePath, Encoding.UTF8);
                Dictionary<string, object> d = new Dictionary<string, object>();
                d["ok"] = true;
                d["path"] = filePath;
                d["has_bom"] = PdxParser.HasUtf8Bom(filePath);
                d["content"] = content;
                WriteJson(resp, d, 200);
                return;
            }

            if (path == "/api/file/write" && req.HttpMethod == "POST")
            {
                Dictionary<string, object> body = ReadJsonBody(req);
                string filePath = body.ContainsKey("path") ? Convert.ToString(body["path"]) : "";
                string content = body.ContainsKey("content") ? Convert.ToString(body["content"]) : "";
                bool useBom = body.ContainsKey("bom") && Convert.ToBoolean(body["bom"]);
                if (string.IsNullOrEmpty(filePath))
                {
                    WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", "Missing path" } }, 400);
                    return;
                }
                if (IsProtectedReadOnlyPath(filePath, VanillaPath))
                {
                    WriteJson(resp, new Dictionary<string, object> { { "ok", false }, { "error", "BLOCKED: Vanilla HOI4 and Steam Workshop folders are strictly read-only." } }, 403);
                    return;
                }
                if (useBom) PdxParser.WriteUtf8Bom(filePath, content);
                else PdxParser.WriteUtf8NoBom(filePath, content);
                WriteJson(resp, new Dictionary<string, object> { { "ok", true }, { "path", filePath } }, 200);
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
                WriteJson(resp, new Dictionary<string, object> { { "ok", true }, { "trees", trees } }, 200);
                return;
            }

            if (path == "/api/gfx/sprites")
            {
                string filter = (req.QueryString["q"] ?? "").ToLowerInvariant();
                WriteJson(resp, ListSprites(filter), 200);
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
                List<Dictionary<string, object>> elements = PdxParser.ParseGuiElements(text);
                WriteJson(resp, new Dictionary<string, object> { { "ok", true }, { "path", filePath }, { "elements", elements }, { "raw", text } }, 200);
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

            if (path == "/api/gfx/export-icon" && req.HttpMethod == "POST")
            {
                Dictionary<string, object> body = ReadJsonBody(req);
                string dataUrl = body.ContainsKey("data_url") ? Convert.ToString(body["data_url"]) : "";
                string fileName = body.ContainsKey("name") ? Convert.ToString(body["name"]) : "custom_icon";
                string format = body.ContainsKey("format") ? Convert.ToString(body["format"]).ToLowerInvariant() : "tga";
                string targetDir = body.ContainsKey("target_dir") ? Convert.ToString(body["target_dir"]) : "";
                if (string.IsNullOrEmpty(targetDir))
                {
                    if (!string.IsNullOrEmpty(ModPath))
                        targetDir = Path.Combine(ModPath, "gfx", "interface", "goals");
                    else
                        targetDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "PaxFerreaStudio_Exports");
                }
                if (IsProtectedReadOnlyPath(targetDir, VanillaPath))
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
                if (!Directory.Exists(targetDir)) Directory.CreateDirectory(targetDir);
                string safeName = Path.GetFileNameWithoutExtension(fileName);
                string outPath = Path.Combine(targetDir, safeName + "." + (format == "png" ? "png" : "tga"));
                if (format == "png")
                {
                    File.WriteAllBytes(outPath, rawPng);
                }
                else
                {
                    using (MemoryStream ms = new MemoryStream(rawPng))
                    using (Bitmap bmp = new Bitmap(ms))
                    {
                        ImageCodec.SaveTga32(bmp, outPath);
                    }
                }
                WriteJson(resp, new Dictionary<string, object> { { "ok", true }, { "path", outPath } }, 200);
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
                WriteJson(resp, GitHubUpdater.DownloadAndLaunchInstaller(dlUrl, ver), 200);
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
            AddFilesFrom(items, !string.IsNullOrEmpty(ModPath) ? Path.Combine(ModPath, "interface") : "", "*.gui", "mod");
            AddFilesFrom(items, !string.IsNullOrEmpty(VanillaPath) ? Path.Combine(VanillaPath, "interface") : "", "*.gui", "vanilla");
            return new Dictionary<string, object> { { "ok", true }, { "files", items } };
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

        private Dictionary<string, object> ListSprites(string filter)
        {
            List<Dictionary<string, object>> items = new List<Dictionary<string, object>>();
            string[] roots = new string[] { ModPath, VanillaPath };
            string[] tags = new string[] { "mod", "vanilla" };
            for (int r = 0; r < roots.Length; r++)
            {
                if (string.IsNullOrEmpty(roots[r])) continue;
                string iface = Path.Combine(roots[r], "interface");
                if (!Directory.Exists(iface)) continue;
                string[] gfxs = Directory.GetFiles(iface, "*.gfx", SearchOption.AllDirectories);
                for (int i = 0; i < gfxs.Length && items.Count < 350; i++)
                {
                    try
                    {
                        string text = File.ReadAllText(gfxs[i], Encoding.UTF8);
                        List<Dictionary<string, object>> parsed = PdxParser.ParseSprites(text, tags[r]);
                        for (int j = 0; j < parsed.Count && items.Count < 350; j++)
                        {
                            string name = Convert.ToString(parsed[j]["name"]);
                            string tex = Convert.ToString(parsed[j]["texturefile"]);
                            if (!string.IsNullOrEmpty(filter) &&
                                !name.ToLowerInvariant().Contains(filter) &&
                                !tex.ToLowerInvariant().Contains(filter))
                                continue;
                            items.Add(parsed[j]);
                        }
                    }
                    catch { }
                }
            }
            return new Dictionary<string, object> { { "ok", true }, { "sprites", items } };
        }
    }
}
