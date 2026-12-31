using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace PaxFerreaStudio
{
    public class MainForm : Form
    {
        private WebView2 _webView;
        private BackendServer _server;

        [DllImport("dwmapi.dll")]
        private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

        public MainForm(string appDir)
        {
            this.Text = "Pax Ferrea Studio — RespectFoxy & AntiGravity";
            this.Size = new Size(1460, 900);
            this.MinimumSize = new Size(1024, 680);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.BackColor = Color.FromArgb(12, 16, 24);
            this.ForeColor = Color.FromArgb(238, 242, 248);
            this.KeyPreview = true;

            try
            {
                string icoPath = Path.Combine(appDir, "pax_ferrea_studio.ico");
                if (File.Exists(icoPath))
                    this.Icon = new Icon(icoPath);
            }
            catch { }

            EnableDarkTitleBar();

            _server = new BackendServer(appDir, PickFolderUi, PickFileUi, RequestExitUi);
            _server.Start();

            _webView = new WebView2();
            _webView.Dock = DockStyle.Fill;
            _webView.DefaultBackgroundColor = Color.FromArgb(12, 16, 24);
            this.Controls.Add(_webView);

            this.Load += MainForm_Load;
            this.FormClosing += MainForm_FormClosing;
            this.KeyDown += MainForm_KeyDown;
        }

        private void EnableDarkTitleBar()
        {
            try
            {
                int useDark = 1;
                DwmSetWindowAttribute(this.Handle, 20, ref useDark, sizeof(int));
            }
            catch { }
        }

        private void RequestExitUi()
        {
            if (this.InvokeRequired)
                this.BeginInvoke(new MethodInvoker(delegate { this.Close(); }));
            else
                this.Close();
        }

        private string PickFolderUi(string title)
        {
            string result = "";
            if (this.InvokeRequired)
            {
                this.Invoke(new MethodInvoker(delegate { result = ShowFolderDialog(title); }));
            }
            else
            {
                result = ShowFolderDialog(title);
            }
            return result;
        }

        private string ShowFolderDialog(string title)
        {
            using (FolderBrowserDialog fbd = new FolderBrowserDialog())
            {
                fbd.Description = title;
                fbd.ShowNewFolderButton = true;
                if (fbd.ShowDialog(this) == DialogResult.OK)
                    return fbd.SelectedPath;
            }
            return "";
        }

        private string PickFileUi(string filter)
        {
            string result = "";
            if (this.InvokeRequired)
            {
                this.Invoke(new MethodInvoker(delegate { result = ShowFileDialog(filter); }));
            }
            else
            {
                result = ShowFileDialog(filter);
            }
            return result;
        }

        private string ShowFileDialog(string filter)
        {
            using (OpenFileDialog ofd = new OpenFileDialog())
            {
                ofd.Filter = filter;
                if (ofd.ShowDialog(this) == DialogResult.OK)
                    return ofd.FileName;
            }
            return "";
        }

        private async void MainForm_Load(object sender, EventArgs e)
        {
            try
            {
                string userData = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "PaxFerreaStudio", "webview_data");
                if (!Directory.Exists(userData)) Directory.CreateDirectory(userData);

                CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, userData);
                await _webView.EnsureCoreWebView2Async(env);
                _webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = true;
                _webView.CoreWebView2.Settings.IsStatusBarEnabled = false;
                _webView.CoreWebView2.Settings.IsZoomControlEnabled = true;
                _webView.CoreWebView2.Navigate(_server.BaseUrl + "index.html");
            }
            catch (Exception ex)
            {
                DialogResult dr = MessageBox.Show(
                    "Microsoft Edge WebView2 Runtime non risulta disponibile su questo PC.\n\n" +
                    "Dettaglio: " + ex.Message + "\n\n" +
                    "Vuoi aprire la pagina ufficiale Microsoft per scaricare WebView2 Runtime?",
                    "Pax Ferrea Studio — WebView2 richiesto",
                    MessageBoxButtons.YesNo,
                    MessageBoxIcon.Warning);
                if (dr == DialogResult.Yes)
                {
                    try { Process.Start("https://go.microsoft.com/fwlink/p/?LinkId=2124703"); } catch { }
                }
                this.Close();
            }
        }

        private void MainForm_KeyDown(object sender, KeyEventArgs e)
        {
            if (e.KeyCode == Keys.F5 || (e.Control && e.KeyCode == Keys.R))
            {
                if (_webView != null && _webView.CoreWebView2 != null)
                {
                    _webView.CoreWebView2.Reload();
                    e.Handled = true;
                }
            }
        }

        private void MainForm_FormClosing(object sender, FormClosingEventArgs e)
        {
            if (_server != null) _server.Stop();
        }
    }

    internal static class Program
    {
        [DllImport("user32.dll")]
        private static extern bool SetProcessDpiAwarenessContext(IntPtr dpiFlag);

        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();

        private static void EnableHiDpi()
        {
            try
            {
                if (!SetProcessDpiAwarenessContext((IntPtr)(-4)))
                    SetProcessDPIAware();
            }
            catch
            {
                try { SetProcessDPIAware(); } catch { }
            }
        }

        private static int RunSmokeTest(string appDir)
        {
            BackendServer server = new BackendServer(appDir, null, null, null);
            try
            {
                server.Start();
                string statusJson;
                using (WebClient wc = new WebClient())
                {
                    wc.Encoding = Encoding.UTF8;
                    statusJson = wc.DownloadString(server.BaseUrl + "api/status");
                }
                if (!statusJson.Contains("Pax Ferrea Studio"))
                    throw new Exception("Unexpected /api/status payload: " + statusJson);

                // Verify Clausewitz parser
                string sample = "focus_tree = { id = test_tree focus = { id = f_one x = 2 y = 0 cost = 10 } }";
                int bal, line;
                if (!PdxParser.CheckBraceBalance(sample, out bal, out line))
                    throw new Exception("Brace balance check failed");
                if (PdxParser.ParseFocusTrees(sample, "mem").Count != 1)
                    throw new Exception("Focus tree parse failed");

                // Verify TGA 32-bit round-trip
                string tmpTga = Path.Combine(Path.GetTempPath(), "pfs_smoke_test.tga");
                using (Bitmap bmp = new Bitmap(8, 8, PixelFormat.Format32bppArgb))
                {
                    bmp.SetPixel(0, 0, Color.FromArgb(255, 212, 175, 99));
                    ImageCodec.SaveTga32(bmp, tmpTga);
                }
                using (Bitmap decoded = ImageCodec.LoadAny(tmpTga))
                {
                    if (decoded.Width != 8 || decoded.Height != 8)
                        throw new Exception("TGA decode dimensions mismatch");
                    Color c = decoded.GetPixel(0, 0);
                    if (c.R != 212 || c.G != 175 || c.B != 99)
                        throw new Exception("TGA pixel mismatch: " + c.ToString());
                }
                try { File.Delete(tmpTga); } catch { }

                // Verify GUI parser & serializer
                string sampleGui = "guiTypes = { containerWindowType = { name = \"test_win\" position = { x = 10 y = 20 } size = { width = 400 height = 300 } iconType = { name = \"bg\" spriteType = \"GFX_test\" position = { x = 0 y = 0 } } } }";
                System.Collections.Generic.List<System.Collections.Generic.Dictionary<string, object>> wins = PdxParser.ParseGuiDocument(sampleGui);
                if (wins.Count != 1) throw new Exception("GUI parse failed");
                string serGui = PdxParser.SerializeGuiDocument(new System.Collections.ArrayList(wins));
                if (!serGui.Contains("containerWindowType")) throw new Exception("GUI serialize failed");

                string nationsJson;
                using (WebClient wc = new WebClient())
                {
                    wc.Encoding = Encoding.UTF8;
                    nationsJson = wc.DownloadString(server.BaseUrl + "api/mod/nations");
                }
                if (!nationsJson.Contains("\"ok\":true"))
                    throw new Exception("Unexpected /api/mod/nations payload: " + nationsJson);

                Console.WriteLine("SMOKE_TEST_OK " + statusJson);
                return 0;
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine("SMOKE_TEST_FAIL: " + ex.Message);
                return 1;
            }
            finally
            {
                server.Stop();
            }
        }

        [STAThread]
        private static int Main(string[] args)
        {
            string appDir = AppDomain.CurrentDomain.BaseDirectory;
            if (args != null && args.Length > 0 && args[0] == "--smoke-test")
            {
                return RunSmokeTest(appDir);
            }
            EnableHiDpi();
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm(appDir));
            return 0;
        }
    }
}
