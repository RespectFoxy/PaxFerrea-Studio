using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Pax Ferrea Studio — Setup Installer")]
[assembly: AssemblyDescription("Installer ufficiale di Pax Ferrea Studio")]
[assembly: AssemblyCompany("RespectFoxy & AntiGravity")]
[assembly: AssemblyProduct("Pax Ferrea Studio Setup")]
[assembly: AssemblyCopyright("Copyright (c) 2026 RespectFoxy & AntiGravity — MIT License")]
[assembly: AssemblyVersion("1.0.0.0")]

namespace PaxFerreaSetup
{
    public class SetupForm : Form
    {
        private int _step = 0;
        private Panel _body;
        private Button _btnBack;
        private Button _btnNext;
        private Button _btnCancel;
        private Label _lblStep;

        private CheckBox _chkAccept;
        private TextBox _txtPath;
        private CheckBox _chkDesktop;
        private CheckBox _chkStartMenu;
        private CheckBox _chkLaunch;
        private ProgressBar _prog;
        private TextBox _log;
        private bool _installed = false;

        private readonly Color Bg = Color.FromArgb(12, 16, 24);
        private readonly Color Bg2 = Color.FromArgb(20, 27, 42);
        private readonly Color Brass = Color.FromArgb(212, 175, 99);
        private readonly Color TextMain = Color.FromArgb(238, 242, 248);
        private readonly Color TextMuted = Color.FromArgb(160, 176, 202);

        public SetupForm()
        {
            this.Text = "Installazione — Pax Ferrea Studio v1.0.0";
            this.ClientSize = new Size(680, 480);
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.StartPosition = FormStartPosition.CenterScreen;
            this.BackColor = Bg;
            this.ForeColor = TextMain;
            this.Font = new Font("Segoe UI", 9.5f);
            this.AutoScaleMode = AutoScaleMode.Dpi;
            this.AutoScaleDimensions = new SizeF(96f, 96f);

            Panel header = new Panel();
            header.Dock = DockStyle.Top;
            header.Height = 68;
            header.BackColor = Bg2;
            header.Paint += delegate(object s, PaintEventArgs e)
            {
                using (Pen p = new Pen(Brass, 2))
                    e.Graphics.DrawLine(p, 0, header.Height - 1, header.Width, header.Height - 1);
            };
            this.Controls.Add(header);

            Label lblTitle = new Label();
            lblTitle.Text = "PAX FERREA STUDIO — v1.0.0";
            lblTitle.Font = new Font("Georgia", 15f, FontStyle.Bold);
            lblTitle.ForeColor = Brass;
            lblTitle.Location = new Point(22, 14);
            lblTitle.AutoSize = true;
            header.Controls.Add(lblTitle);

            _lblStep = new Label();
            _lblStep.ForeColor = TextMuted;
            _lblStep.Location = new Point(24, 42);
            _lblStep.AutoSize = true;
            header.Controls.Add(_lblStep);

            Panel footer = new Panel();
            footer.Dock = DockStyle.Bottom;
            footer.Height = 58;
            footer.BackColor = Bg2;
            this.Controls.Add(footer);

            _btnCancel = MakeBtn("Annulla", 22, 13, 100);
            _btnCancel.Click += delegate { this.Close(); };
            footer.Controls.Add(_btnCancel);

            _btnBack = MakeBtn("← Indietro", 420, 13, 110);
            _btnBack.Click += delegate { if (_step > 0 && !_installed) ShowStep(_step - 1); };
            footer.Controls.Add(_btnBack);

            _btnNext = MakeBtn("Avanti →", 540, 13, 118);
            _btnNext.BackColor = Brass;
            _btnNext.ForeColor = Color.FromArgb(18, 18, 18);
            _btnNext.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
            _btnNext.Click += OnNext;
            footer.Controls.Add(_btnNext);

            _body = new Panel();
            _body.Dock = DockStyle.Fill;
            _body.Padding = new Padding(24);
            this.Controls.Add(_body);
            _body.BringToFront();

            _chkAccept = new CheckBox();
            _chkAccept.Text = "Accetto la Licenza MIT, il Disclaimer Legale Paradox e i Crediti";
            _chkAccept.ForeColor = TextMain;
            _chkAccept.AutoSize = true;
            _chkAccept.CheckedChanged += delegate { if (_step == 1) _btnNext.Enabled = _chkAccept.Checked; };

            _txtPath = new TextBox();
            _txtPath.Text = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PaxFerreaStudio");
            _txtPath.BackColor = Bg2;
            _txtPath.ForeColor = TextMain;
            _txtPath.BorderStyle = BorderStyle.FixedSingle;

            _chkDesktop = new CheckBox();
            _chkDesktop.Text = "Crea collegamento sul Desktop";
            _chkDesktop.Checked = true;
            _chkDesktop.AutoSize = true;
            _chkDesktop.ForeColor = TextMain;

            _chkStartMenu = new CheckBox();
            _chkStartMenu.Text = "Crea collegamento nel Menu Start";
            _chkStartMenu.Checked = true;
            _chkStartMenu.AutoSize = true;
            _chkStartMenu.ForeColor = TextMain;

            _chkLaunch = new CheckBox();
            _chkLaunch.Text = "Avvia Pax Ferrea Studio al termine";
            _chkLaunch.Checked = true;
            _chkLaunch.AutoSize = true;
            _chkLaunch.ForeColor = Brass;

            ShowStep(0);
        }

        private Button MakeBtn(string text, int x, int y, int w)
        {
            Button b = new Button();
            b.Text = text;
            b.Location = new Point(x, y);
            b.Size = new Size(w, 32);
            b.FlatStyle = FlatStyle.Flat;
            b.FlatAppearance.BorderColor = Brass;
            b.BackColor = Color.FromArgb(26, 36, 56);
            b.ForeColor = TextMain;
            b.Cursor = Cursors.Hand;
            return b;
        }

        private void ShowStep(int step)
        {
            _step = step;
            _body.Controls.Clear();
            _btnBack.Enabled = (step > 0 && step < 3);
            _btnNext.Enabled = true;

            if (step == 0)
            {
                _lblStep.Text = "Passo 1 di 5 — Benvenuto";
                _btnNext.Text = "Avanti →";
                Label h = new Label();
                h.Text = "Benvenuto in Pax Ferrea Studio";
                h.Font = new Font("Georgia", 13f, FontStyle.Bold);
                h.ForeColor = TextMain;
                h.Location = new Point(24, 24);
                h.AutoSize = true;
                _body.Controls.Add(h);

                Label p = new Label();
                p.Text =
                    "Suite desktop unificata e standalone per il modding completo di Hearts of Iron IV:\n\n" +
                    "  •  Focus Studio (canvas pan/zoom, card live, import/export .txt)\n" +
                    "  •  GFX & GUI Studio (Icon Composer PNG/TGA 32-bit, browser .dds/.tga)\n" +
                    "  •  Nazione, Ideologie & Emiciclo Parlamento live\n" +
                    "  •  Eventi, Decisioni e Localizzazione .yml (UTF-8 con BOM)\n" +
                    "  •  Aggiornamenti automatici tramite GitHub Releases\n\n" +
                    "Ideato da RespectFoxy  ·  Sviluppato con AntiGravity\n" +
                    "Zero dipendenze esterne: non richiede Python né Node.js.";
                p.ForeColor = TextMuted;
                p.Location = new Point(24, 62);
                p.Size = new Size(620, 230);
                _body.Controls.Add(p);
            }
            else if (step == 1)
            {
                _lblStep.Text = "Passo 2 di 5 — Licenza, Disclaimer Legale & Crediti";
                _btnNext.Text = "Accetto e Avanti →";
                _btnNext.Enabled = _chkAccept.Checked;

                TextBox lic = new TextBox();
                lic.Multiline = true;
                lic.ReadOnly = true;
                lic.ScrollBars = ScrollBars.Vertical;
                lic.BackColor = Bg2;
                lic.ForeColor = TextMain;
                lic.Location = new Point(24, 18);
                lic.Size = new Size(620, 240);
                lic.Text =
                    "LICENZA MIT — Copyright (c) 2026 RespectFoxy & AntiGravity\r\n\r\n" +
                    "Il software è concesso gratuitamente, così com'è (AS IS), senza garanzie di alcun tipo.\r\n\r\n" +
                    "DISCLAIMER LEGALE PARADOX INTERACTIVE\r\n" +
                    "Pax Ferrea Studio è uno strumento indipendente della community e NON è affiliato, " +
                    "sponsorizzato, approvato o supportato da Paradox Interactive AB. Hearts of Iron IV " +
                    "è un marchio registrato di Paradox Interactive AB.\r\n\r\n" +
                    "SOLA LETTURA & SICUREZZA\r\n" +
                    "I file originali di Hearts of Iron IV e del Workshop Steam vengono trattati strettamente " +
                    "in sola lettura. Nessun dato personale viene inviato a server esterni.\r\n\r\n" +
                    "CREDITI TRASPARENTI\r\n" +
                    "• RespectFoxy — Ideazione, Direzione Creativa & Design\r\n" +
                    "• AntiGravity — Architettura Software, Sviluppo & Integrazione\r\n" +
                    "• Repository ufficiale: https://github.com/RespectFoxy/PaxFerrea-Studio";
                _body.Controls.Add(lic);

                _chkAccept.Location = new Point(24, 272);
                _body.Controls.Add(_chkAccept);
            }
            else if (step == 2)
            {
                _lblStep.Text = "Passo 3 di 5 — Percorso & Collegamenti";
                _btnNext.Text = "Installa →";

                Label lbl = new Label();
                lbl.Text = "Cartella di installazione (installazione utente, senza diritti amministratore):";
                lbl.ForeColor = TextMuted;
                lbl.Location = new Point(24, 24);
                lbl.AutoSize = true;
                _body.Controls.Add(lbl);

                _txtPath.Location = new Point(24, 52);
                _txtPath.Size = new Size(510, 26);
                _body.Controls.Add(_txtPath);

                Button browse = MakeBtn("Sfoglia...", 542, 49, 102);
                browse.Click += delegate
                {
                    using (FolderBrowserDialog fbd = new FolderBrowserDialog())
                    {
                        fbd.SelectedPath = _txtPath.Text;
                        if (fbd.ShowDialog(this) == DialogResult.OK)
                            _txtPath.Text = Path.Combine(fbd.SelectedPath, "PaxFerreaStudio");
                    }
                };
                _body.Controls.Add(browse);

                _chkDesktop.Location = new Point(24, 110);
                _body.Controls.Add(_chkDesktop);

                _chkStartMenu.Location = new Point(24, 142);
                _body.Controls.Add(_chkStartMenu);

                Label note = new Label();
                note.Text = "Aggiornamenti: se Pax Ferrea Studio è già installato, i tuoi progetti e le preferenze vengono preservati.";
                note.ForeColor = TextMuted;
                note.Location = new Point(24, 198);
                note.Size = new Size(620, 44);
                _body.Controls.Add(note);
            }
            else if (step == 3)
            {
                _lblStep.Text = "Passo 4 di 5 — Installazione in corso...";
                _btnNext.Enabled = false;
                _btnBack.Enabled = false;
                _btnCancel.Enabled = false;

                _prog = new ProgressBar();
                _prog.Location = new Point(24, 26);
                _prog.Size = new Size(620, 24);
                _prog.Minimum = 0;
                _prog.Maximum = 100;
                _body.Controls.Add(_prog);

                _log = new TextBox();
                _log.Multiline = true;
                _log.ReadOnly = true;
                _log.ScrollBars = ScrollBars.Vertical;
                _log.BackColor = Bg2;
                _log.ForeColor = TextMuted;
                _log.Location = new Point(24, 66);
                _log.Size = new Size(620, 220);
                _body.Controls.Add(_log);

                Thread t = new Thread(DoInstall);
                t.IsBackground = true;
                t.Start();
            }
            else if (step == 4)
            {
                _lblStep.Text = "Passo 5 di 5 — Installazione completata!";
                _btnBack.Enabled = false;
                _btnCancel.Enabled = false;
                _btnNext.Enabled = true;
                _btnNext.Text = "Fine";

                Label h = new Label();
                h.Text = "✓ Pax Ferrea Studio è stato installato con successo!";
                h.Font = new Font("Georgia", 13f, FontStyle.Bold);
                h.ForeColor = Color.FromArgb(63, 207, 142);
                h.Location = new Point(24, 34);
                h.AutoSize = true;
                _body.Controls.Add(h);

                Label p = new Label();
                p.Text = "Percorso: " + _txtPath.Text + "\n\nCreato da RespectFoxy & AntiGravity.\nPuoi disinstallarlo in qualsiasi momento da Impostazioni → App di Windows.";
                p.ForeColor = TextMuted;
                p.Location = new Point(24, 78);
                p.Size = new Size(620, 100);
                _body.Controls.Add(p);

                _chkLaunch.Location = new Point(24, 196);
                _body.Controls.Add(_chkLaunch);
            }
        }

        private void OnNext(object sender, EventArgs e)
        {
            if (_step == 4)
            {
                if (_chkLaunch.Checked)
                {
                    string exe = Path.Combine(_txtPath.Text, "PaxFerreaStudio.exe");
                    if (File.Exists(exe))
                        Process.Start(new ProcessStartInfo(exe) { WorkingDirectory = _txtPath.Text, UseShellExecute = true });
                }
                this.Close();
                return;
            }
            ShowStep(_step + 1);
        }

        private void AppendLog(string msg, int pct)
        {
            if (this.InvokeRequired)
            {
                this.Invoke(new MethodInvoker(delegate { AppendLog(msg, pct); }));
                return;
            }
            if (_log != null) _log.AppendText(msg + "\r\n");
            if (_prog != null && pct >= 0 && pct <= 100) _prog.Value = pct;
        }

        private void DoInstall()
        {
            string target = _txtPath.Text;
            try
            {
                AppendLog("Creazione cartella: " + target, 10);
                Directory.CreateDirectory(target);

                Assembly asm = Assembly.GetExecutingAssembly();
                using (Stream rs = asm.GetManifestResourceStream("app_payload.zip"))
                {
                    if (rs == null) throw new Exception("Payload incorporato non trovato.");
                    using (ZipArchive zip = new ZipArchive(rs, ZipArchiveMode.Read))
                    {
                        int total = zip.Entries.Count;
                        for (int i = 0; i < total; i++)
                        {
                            ZipArchiveEntry entry = zip.Entries[i];
                            string dest = Path.Combine(target, entry.FullName.Replace('/', Path.DirectorySeparatorChar));
                            if (string.IsNullOrEmpty(entry.Name))
                            {
                                Directory.CreateDirectory(dest);
                                continue;
                            }
                            string dir = Path.GetDirectoryName(dest);
                            if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                            entry.ExtractToFile(dest, true);
                            int pct = 15 + (int)((i + 1) * 65.0 / Math.Max(1, total));
                            AppendLog("Estratto: " + entry.FullName, pct);
                        }
                    }
                }

                string exePath = Path.Combine(target, "PaxFerreaStudio.exe");
                string uninstPath = Path.Combine(target, "Uninstall_PaxFerreaStudio.exe");
                string icoPath = Path.Combine(target, "pax_ferrea_studio.ico");

                if (_chkDesktop.Checked)
                {
                    string lnk = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Pax Ferrea Studio.lnk");
                    CreateShortcut(lnk, exePath, target, icoPath);
                    AppendLog("Collegamento Desktop creato.", 86);
                }

                if (_chkStartMenu.Checked)
                {
                    string smDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Pax Ferrea Studio");
                    Directory.CreateDirectory(smDir);
                    CreateShortcut(Path.Combine(smDir, "Pax Ferrea Studio.lnk"), exePath, target, icoPath);
                    CreateShortcut(Path.Combine(smDir, "Disinstalla Pax Ferrea Studio.lnk"), uninstPath, target, icoPath);
                    AppendLog("Collegamenti Menu Start creati.", 92);
                }

                using (RegistryKey rk = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\PaxFerreaStudio"))
                {
                    rk.SetValue("DisplayName", "Pax Ferrea Studio");
                    rk.SetValue("DisplayVersion", "1.0.0");
                    rk.SetValue("Publisher", "RespectFoxy & AntiGravity");
                    rk.SetValue("DisplayIcon", exePath);
                    rk.SetValue("InstallLocation", target);
                    rk.SetValue("UninstallString", "\"" + uninstPath + "\"");
                    rk.SetValue("URLInfoAbout", "https://github.com/RespectFoxy/PaxFerrea-Studio");
                    rk.SetValue("NoModify", 1, RegistryValueKind.DWord);
                    rk.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                }
                AppendLog("Registrazione in App installate completata.", 100);
                _installed = true;
                this.Invoke(new MethodInvoker(delegate { ShowStep(4); }));
            }
            catch (Exception ex)
            {
                AppendLog("ERRORE: " + ex.Message, 0);
                this.Invoke(new MethodInvoker(delegate
                {
                    _btnCancel.Enabled = true;
                    MessageBox.Show(this, "Errore durante l'installazione:\n" + ex.Message, "Pax Ferrea Studio Setup", MessageBoxButtons.OK, MessageBoxIcon.Error);
                }));
            }
        }

        private static void CreateShortcut(string lnkPath, string targetPath, string workDir, string iconPath)
        {
            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            dynamic shell = Activator.CreateInstance(shellType);
            dynamic sc = shell.CreateShortcut(lnkPath);
            sc.TargetPath = targetPath;
            sc.WorkingDirectory = workDir;
            sc.IconLocation = iconPath;
            sc.Description = "Pax Ferrea Studio — RespectFoxy & AntiGravity";
            sc.Save();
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
            Application.Run(new SetupForm());
        }
    }
}
