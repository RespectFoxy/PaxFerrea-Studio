using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Disinstalla Pax Ferrea Studio")]
[assembly: AssemblyCompany("RespectFoxy & AntiGravity")]
[assembly: AssemblyProduct("Pax Ferrea Studio")]
[assembly: AssemblyCopyright("Copyright (c) 2026 RespectFoxy & AntiGravity — MIT License")]
[assembly: AssemblyVersion("6.10.0.0")]
[assembly: AssemblyFileVersion("6.10.0.0")]

namespace PaxFerreaUninstaller
{
    public class SmoothBar : Control
    {
        public int Value { get; set; }
        public SmoothBar() { this.DoubleBuffered = true; this.Height = 24; }
        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = TextRenderingHint.ClearTypeGridFit;
            Rectangle r = new Rectangle(0, 0, this.Width - 1, this.Height - 1);
            using (SolidBrush bg = new SolidBrush(Color.FromArgb(18, 25, 38))) g.FillRectangle(bg, r);
            using (Pen bp = new Pen(Color.FromArgb(212, 175, 99), 1.5f)) g.DrawRectangle(bp, r);
            int pct = Math.Max(0, Math.Min(100, Value));
            int fw = (int)((this.Width - 4) * (pct / 100.0));
            if (fw > 0)
            {
                Rectangle fr = new Rectangle(2, 2, fw, this.Height - 4);
                using (LinearGradientBrush gb = new LinearGradientBrush(fr, Color.FromArgb(196, 154, 68), Color.FromArgb(245, 218, 146), LinearGradientMode.Horizontal))
                    g.FillRectangle(gb, fr);
            }
            using (Font f = new Font("Segoe UI", 8.8f, FontStyle.Bold))
            using (StringFormat sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center })
            using (SolidBrush tb = new SolidBrush(pct > 52 ? Color.FromArgb(16, 18, 22) : Color.FromArgb(242, 246, 252)))
                g.DrawString(pct + "%", f, tb, r, sf);
        }
    }

    public class UninstallForm : Form
    {
        private readonly string _appDir;
        private readonly Color Bg = Color.FromArgb(12, 17, 26);
        private readonly Color BgCard = Color.FromArgb(20, 28, 44);
        private readonly Color Brass = Color.FromArgb(212, 175, 99);
        private readonly Color BrassLight = Color.FromArgb(245, 218, 148);
        private readonly Color TextWhite = Color.FromArgb(244, 247, 252);
        private readonly Color TextSoft = Color.FromArgb(196, 208, 228);

        private Panel _body;
        private Button _btnCancel;
        private const string APP_VER = "6.10.0";
        private Button _btnAction;
        private CheckBox _chkCloseApp;
        private CheckBox _chkRemoveData;
        private SmoothBar _prog;
        private TextBox _log;
        private Image _logoImg;
        private bool _done = false;

        public UninstallForm()
        {
            _appDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
            this.Text = "Disinstallazione — Pax Ferrea Studio v" + APP_VER;
            this.ClientSize = new Size(580, 420);
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.StartPosition = FormStartPosition.CenterScreen;
            this.BackColor = Bg;
            this.ForeColor = TextWhite;
            this.Font = new Font("Segoe UI", 9.5f);
            this.DoubleBuffered = true;
            this.AutoScaleMode = AutoScaleMode.Dpi;
            this.AutoScaleDimensions = new SizeF(96f, 96f);

            try
            {
                using (Stream rs = Assembly.GetExecutingAssembly().GetManifestResourceStream("logo.png"))
                    if (rs != null) _logoImg = Image.FromStream(rs);
            }
            catch { }

            Panel header = new Panel();
            header.Dock = DockStyle.Top;
            header.Height = 76;
            header.BackColor = Color.FromArgb(16, 22, 34);
            header.Paint += delegate(object s, PaintEventArgs e)
            {
                e.Graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
                e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
                if (_logoImg != null) e.Graphics.DrawImage(_logoImg, new Rectangle(20, 14, 48, 48));
                using (Pen p = new Pen(Brass, 1.5f)) e.Graphics.DrawLine(p, 0, header.Height - 1, header.Width, header.Height - 1);
            };
            this.Controls.Add(header);

            Label ht = new Label();
            ht.Text = "Disinstalla Pax Ferrea Studio";
            ht.Font = new Font("Georgia", 14.5f, FontStyle.Bold);
            ht.ForeColor = BrassLight;
            ht.Location = new Point(82, 16);
            ht.AutoSize = true;
            header.Controls.Add(ht);

            Label hs = new Label();
            hs.Text = "Rimozione guidata, pulita e sicura · RespectFoxy & AntiGravity";
            hs.Font = new Font("Segoe UI", 8.8f);
            hs.ForeColor = TextSoft;
            hs.Location = new Point(84, 44);
            hs.AutoSize = true;
            header.Controls.Add(hs);

            Panel footer = new Panel();
            footer.Dock = DockStyle.Bottom;
            footer.Height = 58;
            footer.BackColor = Color.FromArgb(16, 22, 34);
            this.Controls.Add(footer);

            _btnCancel = MakeBtn("Annulla", 24, 13, 100, false);
            _btnCancel.Click += delegate { this.Close(); };
            footer.Controls.Add(_btnCancel);

            _btnAction = MakeBtn("Disinstalla ora", 412, 13, 144, true);
            _btnAction.Click += OnAction;
            footer.Controls.Add(_btnAction);

            _body = new Panel();
            _body.Dock = DockStyle.Fill;
            _body.BackColor = Bg;
            this.Controls.Add(_body);
            _body.BringToFront();

            ShowConfirm();
        }

        private Button MakeBtn(string text, int x, int y, int w, bool primary)
        {
            Button b = new Button();
            b.Text = text;
            b.Location = new Point(x, y);
            b.Size = new Size(w, 32);
            b.FlatStyle = FlatStyle.Flat;
            b.FlatAppearance.BorderColor = primary ? BrassLight : Brass;
            b.BackColor = primary ? Brass : Color.FromArgb(26, 36, 56);
            b.ForeColor = primary ? Color.FromArgb(16, 18, 22) : TextWhite;
            b.Font = new Font("Segoe UI", 9.2f, primary ? FontStyle.Bold : FontStyle.Regular);
            b.Cursor = Cursors.Hand;
            return b;
        }

        private void ShowConfirm()
        {
            _body.Controls.Clear();
            Panel card = new Panel();
            card.Location = new Point(24, 22);
            card.Size = new Size(532, 118);
            card.BackColor = BgCard;
            card.Paint += delegate(object s, PaintEventArgs e)
            {
                using (Pen p = new Pen(Color.FromArgb(100, 212, 175, 99), 1f))
                    e.Graphics.DrawRectangle(p, 0, 0, card.Width - 1, card.Height - 1);
            };
            Label info = new Label();
            info.Text =
                "Questa procedura rimuoverà Pax Ferrea Studio, i collegamenti Desktop / Menu Start " +
                "e la voce in Impostazioni → App di Windows.\n\n" +
                "✓  Le tue mod personalizzate e i file di Hearts of Iron IV NON verranno mai toccati.\n" +
                "✓  Se l'app è aperta, verrà chiusa automaticamente prima della rimozione.";
            info.ForeColor = TextWhite;
            info.Location = new Point(16, 14);
            info.Size = new Size(500, 92);
            card.Controls.Add(info);
            _body.Controls.Add(card);

            _chkCloseApp = new CheckBox();
            _chkCloseApp.Text = "Chiudi automaticamente Pax Ferrea Studio se è in esecuzione";
            _chkCloseApp.Checked = true;
            _chkCloseApp.ForeColor = TextWhite;
            _chkCloseApp.Location = new Point(26, 162);
            _chkCloseApp.AutoSize = true;
            _body.Controls.Add(_chkCloseApp);

            _chkRemoveData = new CheckBox();
            _chkRemoveData.Text = "Rimuovi anche impostazioni e cache locale (%LocalAppData%\\PaxFerreaStudio)";
            _chkRemoveData.Checked = false;
            _chkRemoveData.ForeColor = TextSoft;
            _chkRemoveData.Location = new Point(26, 194);
            _chkRemoveData.AutoSize = true;
            _body.Controls.Add(_chkRemoveData);
        }

        private void OnAction(object sender, EventArgs e)
        {
            if (_done)
            {
                string cmd = string.Format("/C timeout /t 2 /nobreak >nul & rmdir /s /q \"{0}\"", _appDir);
                Process.Start(new ProcessStartInfo("cmd.exe", cmd) { CreateNoWindow = true, UseShellExecute = false });
                this.Close();
                return;
            }
            _btnCancel.Enabled = false;
            _btnAction.Enabled = false;
            _body.Controls.Clear();

            _prog = new SmoothBar();
            _prog.Location = new Point(24, 24);
            _prog.Size = new Size(532, 26);
            _body.Controls.Add(_prog);

            _log = new TextBox();
            _log.Multiline = true;
            _log.ReadOnly = true;
            _log.ScrollBars = ScrollBars.Vertical;
            _log.BackColor = BgCard;
            _log.ForeColor = TextSoft;
            _log.Font = new Font("Consolas", 8.6f);
            _log.Location = new Point(24, 62);
            _log.Size = new Size(532, 190);
            _body.Controls.Add(_log);

            bool closeApp = _chkCloseApp.Checked;
            bool rmData = _chkRemoveData.Checked;
            Thread t = new Thread(new ThreadStart(delegate { DoUninstall(closeApp, rmData); }));
            t.IsBackground = true;
            t.Start();
        }

        private void AppendLog(string msg, int pct)
        {
            this.Invoke(new MethodInvoker(delegate
            {
                if (_log != null) _log.AppendText(msg + "\r\n");
                if (_prog != null) { _prog.Value = pct; _prog.Invalidate(); }
            }));
        }

        private void DoUninstall(bool closeApp, bool rmData)
        {
            if (closeApp)
            {
                AppendLog("[1/4] Controllo e chiusura automatica di Pax Ferrea Studio...", 20);
                try
                {
                    Process[] procs = Process.GetProcessesByName("PaxFerreaStudio");
                    for (int i = 0; i < procs.Length; i++)
                    {
                        try
                        {
                            procs[i].CloseMainWindow();
                            if (!procs[i].WaitForExit(1500)) procs[i].Kill();
                        }
                        catch { }
                    }
                    if (procs.Length > 0) Thread.Sleep(400);
                }
                catch { }
            }

            AppendLog("[2/4] Rimozione collegamenti Desktop e Menu Start...", 50);
            try
            {
                string desk = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Pax Ferrea Studio.lnk");
                if (File.Exists(desk)) File.Delete(desk);
                string sm = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Pax Ferrea Studio");
                if (Directory.Exists(sm)) Directory.Delete(sm, true);
            }
            catch { }

            AppendLog("[3/4] Pulizia registro di Windows...", 75);
            try
            {
                Registry.CurrentUser.DeleteSubKeyTree(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\PaxFerreaStudio", false);
            }
            catch { }

            if (rmData)
            {
                AppendLog("[4/4] Rimozione impostazioni e cache locale...", 90);
                try
                {
                    string ld = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PaxFerreaStudio");
                    if (Directory.Exists(ld) && !string.Equals(Path.GetFullPath(ld).TrimEnd('\\'), Path.GetFullPath(_appDir).TrimEnd('\\'), StringComparison.OrdinalIgnoreCase))
                        Directory.Delete(ld, true);
                }
                catch { }
            }
            else
            {
                AppendLog("[4/4] Preferenze e cache utente conservate.", 90);
            }

            AppendLog("✓ Disinstallazione completata. Premi Chiudi per terminare la pulizia della cartella.", 100);
            _done = true;
            this.Invoke(new MethodInvoker(delegate
            {
                _btnAction.Text = "Chiudi";
                _btnAction.Enabled = true;
            }));
        }
    }

    internal static class Program
    {
        [DllImport("user32.dll")]
        private static extern bool SetProcessDpiAwarenessContext(IntPtr dpiFlag);
        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();

        [STAThread]
        private static void Main()
        {
            try { if (!SetProcessDpiAwarenessContext((IntPtr)(-4))) SetProcessDPIAware(); }
            catch { try { SetProcessDPIAware(); } catch { } }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new UninstallForm());
        }
    }
}
