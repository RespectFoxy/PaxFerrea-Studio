using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Text;
using System.Web.Script.Serialization;

namespace PaxFerreaStudio
{
    public static class GitHubUpdater
    {
        private static void EnableTls()
        {
            try { ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072 | (SecurityProtocolType)12288; }
            catch { ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; }
            ServicePointManager.Expect100Continue = false;
        }

        public static int CompareVersions(string a, string b)
        {
            string ca = (a ?? "0.0.0").Trim().TrimStart('v', 'V');
            string cb = (b ?? "0.0.0").Trim().TrimStart('v', 'V');
            string[] pa = ca.Split('.');
            string[] pb = cb.Split('.');
            int max = Math.Max(pa.Length, pb.Length);
            for (int i = 0; i < max; i++)
            {
                int va = 0, vb = 0;
                if (i < pa.Length) int.TryParse(pa[i], out va);
                if (i < pb.Length) int.TryParse(pb[i], out vb);
                if (va != vb) return va.CompareTo(vb);
            }
            return 0;
        }

        private static bool CheckLatestViaRedirect(string repo, string currentVersion, Dictionary<string, object> res)
        {
            try
            {
                EnableTls();
                string url = "https://github.com/" + repo + "/releases/latest";
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create(url);
                req.Method = "GET";
                req.AllowAutoRedirect = false;
                req.UserAgent = "Mozilla/5.0 PaxFerreaStudio/" + currentVersion;
                req.Timeout = 12000;

                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                {
                    string loc = resp.Headers["Location"] ?? "";
                    int idx = loc.LastIndexOf("/tag/");
                    if (idx < 0) return false;
                    string tag = loc.Substring(idx + 5).Trim('/');
                    if (string.IsNullOrEmpty(tag)) return false;
                    string latest = tag.TrimStart('v', 'V');
                    res["latest_version"] = latest;
                    res["tag_name"] = tag;
                    res["release_name"] = "Pax Ferrea Studio " + tag;
                    res["body"] = "Aggiornamento rilevato da GitHub Releases (modalita diretta senza limiti API).";
                    res["html_url"] = "https://github.com/" + repo + "/releases/tag/" + tag;
                    res["published_at"] = "";
                    res["update_available"] = CompareVersions(latest, currentVersion) > 0;
                    res["download_url"] = "https://github.com/" + repo + "/releases/download/" + tag + "/PaxFerreaStudio_Setup.exe";
                    res["ok"] = true;
                    return true;
                }
            }
            catch { return false; }
        }

        public static Dictionary<string, object> CheckLatest(string repo, string currentVersion)
        {
            Dictionary<string, object> res = new Dictionary<string, object>();
            res["current_version"] = currentVersion;
            res["repo"] = repo;
            res["update_available"] = false;
            try
            {
                EnableTls();
                string url = "https://api.github.com/repos/" + repo + "/releases/latest";
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create(url);
                req.Method = "GET";
                req.UserAgent = "PaxFerreaStudio/" + currentVersion;
                req.Accept = "application/vnd.github+json";
                req.Timeout = 10000;

                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                using (StreamReader sr = new StreamReader(resp.GetResponseStream(), Encoding.UTF8))
                {
                    string json = sr.ReadToEnd();
                    JavaScriptSerializer ser = new JavaScriptSerializer();
                    Dictionary<string, object> data = ser.Deserialize<Dictionary<string, object>>(json);
                    string tag = data.ContainsKey("tag_name") ? Convert.ToString(data["tag_name"]) : "";
                    string latest = tag.TrimStart('v', 'V');
                    res["latest_version"] = latest;
                    res["tag_name"] = tag;
                    res["release_name"] = data.ContainsKey("name") ? Convert.ToString(data["name"]) : tag;
                    res["body"] = data.ContainsKey("body") ? Convert.ToString(data["body"]) : "";
                    res["html_url"] = data.ContainsKey("html_url") ? Convert.ToString(data["html_url"]) : ("https://github.com/" + repo + "/releases");
                    res["published_at"] = data.ContainsKey("published_at") ? Convert.ToString(data["published_at"]) : "";
                    res["update_available"] = CompareVersions(latest, currentVersion) > 0;

                    string exeUrl = "";
                    if (data.ContainsKey("assets") && data["assets"] is System.Collections.ArrayList)
                    {
                        System.Collections.ArrayList assets = (System.Collections.ArrayList)data["assets"];
                        for (int i = 0; i < assets.Count; i++)
                        {
                            Dictionary<string, object> asset = assets[i] as Dictionary<string, object>;
                            if (asset == null) continue;
                            string name = asset.ContainsKey("name") ? Convert.ToString(asset["name"]) : "";
                            string dl = asset.ContainsKey("browser_download_url") ? Convert.ToString(asset["browser_download_url"]) : "";
                            if (name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
                            {
                                exeUrl = dl;
                                break;
                            }
                        }
                    }
                    if (string.IsNullOrEmpty(exeUrl) && !string.IsNullOrEmpty(tag))
                        exeUrl = "https://github.com/" + repo + "/releases/download/" + tag + "/PaxFerreaStudio_Setup.exe";
                    res["download_url"] = exeUrl;
                    res["ok"] = true;
                }
            }
            catch (Exception ex)
            {
                // Fallback to direct github.com redirect (avoids HTTP 403 API rate limits!)
                if (!CheckLatestViaRedirect(repo, currentVersion, res))
                {
                    res["ok"] = false;
                    res["error"] = ex.Message;
                }
            }
            return res;
        }

        private static void DownloadWithRedirect(string url, string destPath, string userAgent)
        {
            HttpWebRequest req = (HttpWebRequest)WebRequest.Create(url);
            req.Method = "GET";
            req.AllowAutoRedirect = true;
            req.UserAgent = userAgent;
            req.Timeout = 30000;
            using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
            using (Stream s = resp.GetResponseStream())
            using (FileStream fs = new FileStream(destPath, FileMode.Create, FileAccess.Write))
            {
                byte[] buf = new byte[16384];
                int n;
                while ((n = s.Read(buf, 0, buf.Length)) > 0) fs.Write(buf, 0, n);
            }
        }

        public static Dictionary<string, object> DownloadAndLaunchInstaller(string downloadUrl, string version, string installDir)
        {
            Dictionary<string, object> res = new Dictionary<string, object>();
            string primary = downloadUrl ?? "";
            string fallback = "https://github.com/RespectFoxy/PaxFerrea-Studio/releases/latest/download/PaxFerreaStudio_Setup.exe";
            if (string.IsNullOrEmpty(primary) || !primary.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                primary = fallback;
            try
            {
                EnableTls();
                string safeVer = (version ?? "latest").Replace("..", "").Replace("/", "").Replace("\\", "");
                string tempExe = Path.Combine(Path.GetTempPath(), "PaxFerreaStudio_Setup_" + safeVer + ".exe");
                try
                {
                    DownloadWithRedirect(primary, tempExe, "Mozilla/5.0 PaxFerreaStudio/" + safeVer);
                }
                catch
                {
                    DownloadWithRedirect(fallback, tempExe, "Mozilla/5.0 PaxFerreaStudio/" + safeVer);
                }
                FileInfo fi = new FileInfo(tempExe);
                if (!fi.Exists || fi.Length < 100 * 1024)
                    throw new Exception("File installer scaricato non valido o incompleto.");

                int pid = Process.GetCurrentProcess().Id;
                string args = string.Format("--update --wait-pid {0} --install-dir \"{1}\"", pid, (installDir ?? "").TrimEnd('\\'));
                Process.Start(new ProcessStartInfo(tempExe, args) { UseShellExecute = true });
                res["ok"] = true;
                res["closing"] = true;
                res["path"] = tempExe;
                res["message"] = "Installer avviato. Chiusura automatica in corso...";
            }
            catch (Exception ex)
            {
                res["ok"] = false;
                res["error"] = ex.Message;
            }
            return res;
        }
    }
}
