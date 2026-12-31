using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Pax Ferrea Studio — Setup Installer")]
[assembly: AssemblyDescription("Installer ufficiale HD di Pax Ferrea Studio")]
[assembly: AssemblyCompany("RespectFoxy & AntiGravity")]
[assembly: AssemblyProduct("Pax Ferrea Studio Setup")]
[assembly: AssemblyCopyright("Copyright (c) 2026 RespectFoxy & AntiGravity — MIT License")]
[assembly: AssemblyVersion("3.3.0.0")]

namespace PaxFerreaSetup
{
    public class SmoothProgressBar : Control
    {
        public int Value { get; set; }
        public SmoothProgressBar()
        {
            this.DoubleBuffered = true;
            this.Height = 26;
        }
        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = TextRenderingHint.ClearTypeGridFit;
            Rectangle r = new Rectangle(0, 0, this.Width - 1, this.Height - 1);
            using (SolidBrush bg = new SolidBrush(Color.FromArgb(18, 25, 38)))
                g.FillRectangle(bg, r);
            using (Pen border = new Pen(Color.FromArgb(212, 175, 99), 1.5f))
                g.DrawRectangle(border, r);

            int pct = Math.Max(0, Math.Min(100, Value));
            int fw = (int)((this.Width - 4) * (pct / 100.0));
            if (fw > 0)
            {
                Rectangle fr = new Rectangle(2, 2, fw, this.Height - 4);
                using (LinearGradientBrush gb = new LinearGradientBrush(fr, Color.FromArgb(196, 154, 68), Color.FromArgb(245, 218, 146), LinearGradientMode.Horizontal))
                    g.FillRectangle(gb, fr);
            }
            string txt = pct + "%";
            using (Font f = new Font("Segoe UI", 9f, FontStyle.Bold))
            using (StringFormat sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center })
            using (SolidBrush tb = new SolidBrush(pct > 52 ? Color.FromArgb(16, 18, 22) : Color.FromArgb(242, 246, 252)))
                g.DrawString(txt, f, tb, r, sf);
        }
    }

    public class SetupForm : Form
    {
        private const string APP_VER = "3.3.0";
        private readonly bool _autoUpdate;
        private readonly int _waitPid;
        private int _step = 0;
        private bool _installed = false;
        private Image _logoImg;

        private Panel _sidebar;
        private Panel _content;
        private Label _hdrTitle;
        private Label _hdrSub;
        private Panel _body;
        private Button _btnBack;
        private Button _btnNext;
        private Button _btnCancel;

        private CheckBox _chkAccept;
        private TextBox _txtPath;
        private CheckBox _chkDesktop;
        private CheckBox _chkStartMenu;
        private CheckBox _chkLaunch;
        private SmoothProgressBar _prog;
        private TextBox _log;

        private readonly string[] _stepNames = new string[] {
            "Benvenuto",
            "Licenza & Disclaimer",
            "Crediti & Moduli",
            "Destinazione",
            "Installazione"
        };

        private readonly Color Bg = Color.FromArgb(12, 17, 26);
        private readonly Color BgCard = Color.FromArgb(20, 28, 44);
        private readonly Color Brass = Color.FromArgb(212, 175, 99);
        private readonly Color BrassLight = Color.FromArgb(245, 218, 148);
        private readonly Color TextWhite = Color.FromArgb(244, 247, 252);
        private readonly Color TextSoft = Color.FromArgb(196, 208, 228);

        public SetupForm(bool autoUpdate, int waitPid, string installDir)
        {
            _autoUpdate = autoUpdate;
            _waitPid = waitPid;
            this.Text = "Pax Ferrea Studio v" + APP_VER + (autoUpdate ? " — Aggiornamento Automatico" : " — Installazione Ufficiale");
            this.ClientSize = new Size(780, 540);
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.StartPosition = FormStartPosition.CenterScreen;
            this.BackColor = Bg;
            this.ForeColor = TextWhite;
            this.Font = new Font("Segoe UI", 9.5f);
            this.DoubleBuffered = true;
            this.AutoScaleMode = AutoScaleMode.Dpi;
            this.AutoScaleDimensions = new SizeF(96f, 96f);

            LoadEmbeddedLogo();

            _sidebar = new Panel();
            _sidebar.Dock = DockStyle.Left;
            _sidebar.Width = 228;
            _sidebar.Paint += Sidebar_Paint;
            this.Controls.Add(_sidebar);

            _content = new Panel();
            _content.Dock = DockStyle.Fill;
            _content.BackColor = Bg;
            this.Controls.Add(_content);
            _content.BringToFront();

            Panel header = new Panel();
            header.Dock = DockStyle.Top;
            header.Height = 76;
            header.BackColor = Color.FromArgb(16, 22, 34);
            header.Paint += delegate(object s, PaintEventArgs e)
            {
                using (Pen p = new Pen(Color.FromArgb(90, 212, 175, 99), 1.5f))
                    e.Graphics.DrawLine(p, 0, header.Height - 1, header.Width, header.Height - 1);
            };
            _content.Controls.Add(header);

            _hdrTitle = new Label();
            _hdrTitle.Font = new Font("Georgia", 15f, FontStyle.Bold);
            _hdrTitle.ForeColor = BrassLight;
            _hdrTitle.Location = new Point(26, 16);
            _hdrTitle.AutoSize = true;
            header.Controls.Add(_hdrTitle);

            _hdrSub = new Label();
            _hdrSub.Font = new Font("Segoe UI", 9f);
            _hdrSub.ForeColor = TextSoft;
            _hdrSub.Location = new Point(28, 45);
            _hdrSub.AutoSize = true;
            header.Controls.Add(_hdrSub);

            Panel footer = new Panel();
            footer.Dock = DockStyle.Bottom;
            footer.Height = 62;
            footer.BackColor = Color.FromArgb(16, 22, 34);
            footer.Paint += delegate(object s, PaintEventArgs e)
            {
                using (Pen p = new Pen(Color.FromArgb(65, 212, 175, 99), 1f))
                    e.Graphics.DrawLine(p, 0, 0, footer.Width, 0);
            };
            _content.Controls.Add(footer);

            _btnCancel = MakeBtn("Annulla", 26, 15, 96, false);
            _btnCancel.Click += delegate { this.Close(); };
            footer.Controls.Add(_btnCancel);

            _btnBack = MakeBtn("← Indietro", 282, 15, 112, false);
            _btnBack.Click += delegate { if (_step > 0 && !_installed) ShowStep(_step - 1); };
            footer.Controls.Add(_btnBack);

            _btnNext = MakeBtn("Avanti →", 404, 15, 126, true);
            _btnNext.Click += OnNext;
            footer.Controls.Add(_btnNext);

            _body = new Panel();
            _body.Dock = DockStyle.Fill;
            _body.BackColor = Bg;
            _content.Controls.Add(_body);
            _body.BringToFront();

            _chkAccept = new CheckBox();
            _chkAccept.Text = "Accetto integralmente la Licenza MIT e il Disclaimer Legale";
            _chkAccept.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
            _chkAccept.ForeColor = TextWhite;
            _chkAccept.BackColor = Bg;
            _chkAccept.AutoSize = true;
            _chkAccept.CheckedChanged += delegate { if (_step == 1) _btnNext.Enabled = _chkAccept.Checked; };

            _txtPath = new TextBox();
            _txtPath.Text = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PaxFerreaStudio");
            _txtPath.BackColor = BgCard;
            _txtPath.ForeColor = TextWhite;
            _txtPath.BorderStyle = BorderStyle.FixedSingle;
            _txtPath.Font = new Font("Segoe UI", 10f);

            _chkDesktop = new CheckBox();
            _chkDesktop.Text = "Crea collegamento rapido sul Desktop";
            _chkDesktop.Checked = true;
            _chkDesktop.ForeColor = TextWhite;
            _chkDesktop.AutoSize = true;

            _chkStartMenu = new CheckBox();
            _chkStartMenu.Text = "Crea collegamento nel Menu Start di Windows";
            _chkStartMenu.Checked = true;
            _chkStartMenu.ForeColor = TextWhite;
            _chkStartMenu.AutoSize = true;

            _chkLaunch = new CheckBox();
            _chkLaunch.Text = "Avvia Pax Ferrea Studio al termine";
            _chkLaunch.Checked = true;
            _chkLaunch.Font = new Font("Segoe UI", 10f, FontStyle.Bold);
            _chkLaunch.ForeColor = BrassLight;
            _chkLaunch.AutoSize = true;

            if (!string.IsNullOrEmpty(installDir)) _txtPath.Text = installDir;
            ShowStep(_autoUpdate ? 4 : 0);
        }

        private void LoadEmbeddedLogo()
        {
            try
            {
                Assembly asm = Assembly.GetExecutingAssembly();
                using (Stream rs = asm.GetManifestResourceStream("logo.png"))
                {
                    if (rs != null) _logoImg = Image.FromStream(rs);
                }
            }
            catch { }
        }

        private void Sidebar_Paint(object sender, PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.TextRenderingHint = TextRenderingHint.ClearTypeGridFit;

            Rectangle r = _sidebar.ClientRectangle;
            using (LinearGradientBrush gb = new LinearGradientBrush(r, Color.FromArgb(14, 20, 34), Color.FromArgb(8, 12, 20), LinearGradientMode.Vertical))
                g.FillRectangle(gb, r);
            using (Pen border = new Pen(Color.FromArgb(140, 212, 175, 99), 1.5f))
                g.DrawLine(border, r.Width - 1, 0, r.Width - 1, r.Height);

            if (_logoImg != null)
            {
                Rectangle lr = new Rectangle((r.Width - 82) / 2, 28, 82, 82);
                g.DrawImage(_logoImg, lr);
            }
            using (Font ft = new Font("Georgia", 11.5f, FontStyle.Bold))
            using (StringFormat sf = new StringFormat { Alignment = StringAlignment.Center })
            using (SolidBrush br = new SolidBrush(BrassLight))
                g.DrawString("PAX FERREA\nSTUDIO", ft, br, new Rectangle(10, 122, r.Width - 20, 48), sf);

            using (SolidBrush pillBg = new SolidBrush(Color.FromArgb(40, 212, 175, 99)))
            using (Pen pillPen = new Pen(Brass, 1f))
            {
                Rectangle pr = new Rectangle((r.Width - 78) / 2, 176, 78, 22);
                g.FillRectangle(pillBg, pr);
                g.DrawRectangle(pillPen, pr);
                using (Font pv = new Font("Segoe UI", 8.2f, FontStyle.Bold))
                using (StringFormat sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center })
                using (SolidBrush pb = new SolidBrush(BrassLight))
                    g.DrawString("v" + APP_VER, pv, pb, pr, sf);
            }

            // 5-Step stepper
            int startY = 232;
            int stepGap = 44;
            for (int i = 0; i < _stepNames.Length; i++)
            {
                int cy = startY + i * stepGap;
                bool done = (i < _step) || _installed;
                bool active = (i == _step) && !_installed;
                if (i < _stepNames.Length - 1)
                {
                    using (Pen lp = new Pen(done ? Brass : Color.FromArgb(60, 150, 165, 190), 1.5f))
                        g.DrawLine(lp, 34, cy + 12, 34, cy + stepGap - 12);
                }
                Rectangle cr = new Rectangle(22, cy - 12, 24, 24);
                using (SolidBrush cb = new SolidBrush(done ? Color.FromArgb(63, 207, 142) : (active ? Brass : Color.FromArgb(24, 34, 52))))
                    g.FillEllipse(cb, cr);
                using (Pen cp = new Pen(done ? Color.FromArgb(63, 207, 142) : (active ? BrassLight : Color.FromArgb(95, 115, 145)), 1.5f))
                    g.DrawEllipse(cp, cr);
                using (Font nf = new Font("Segoe UI", 8.5f, FontStyle.Bold))
                using (StringFormat sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center })
                using (SolidBrush nb = new SolidBrush(done || active ? Color.FromArgb(14, 18, 22) : TextSoft))
                    g.DrawString(done ? "✓" : (i + 1).ToString(), nf, nb, cr, sf);

                using (Font lf = new Font("Segoe UI", 9.2f, active ? FontStyle.Bold : FontStyle.Regular))
                using (SolidBrush lb = new SolidBrush(active ? TextWhite : (done ? BrassLight : Color.FromArgb(148, 164, 190))))
                    g.DrawString(_stepNames[i], lf, lb, new PointF(56, cy - 9));
            }

            using (Font cf = new Font("Segoe UI", 7.8f))
            using (StringFormat sf = new StringFormat { Alignment = StringAlignment.Center })
            using (SolidBrush cb = new SolidBrush(Color.FromArgb(155, 170, 195)))
                g.DrawString("RespectFoxy & AntiGravity\nLicenza MIT · Standalone", cf, cb, new Rectangle(8, r.Height - 46, r.Width - 16, 38), sf);
        }

        private Button MakeBtn(string text, int x, int y, int w, bool primary)
        {
            Button b = new Button();
            b.Text = text;
            b.Location = new Point(x, y);
            b.Size = new Size(w, 33);
            b.FlatStyle = FlatStyle.Flat;
            b.FlatAppearance.BorderColor = primary ? BrassLight : Brass;
            b.BackColor = primary ? Brass : Color.FromArgb(26, 36, 56);
            b.ForeColor = primary ? Color.FromArgb(16, 18, 22) : TextWhite;
            b.Font = new Font("Segoe UI", 9.3f, primary ? FontStyle.Bold : FontStyle.Regular);
            b.Cursor = Cursors.Hand;
            return b;
        }

        private void AddFeatureCard(string title, string desc, int x, int y, int w, int h)
        {
            Panel p = new Panel();
            p.Location = new Point(x, y);
            p.Size = new Size(w, h);
            p.BackColor = BgCard;
            p.Paint += delegate(object s, PaintEventArgs e)
            {
                using (Pen pen = new Pen(Color.FromArgb(100, 212, 175, 99), 1f))
                    e.Graphics.DrawRectangle(pen, 0, 0, p.Width - 1, p.Height - 1);
            };
            Label t = new Label();
            t.Text = title;
            t.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
            t.ForeColor = BrassLight;
            t.Location = new Point(12, 10);
            t.AutoSize = true;
            p.Controls.Add(t);

            Label d = new Label();
            d.Text = desc;
            d.Font = new Font("Segoe UI", 8.6f);
            d.ForeColor = TextSoft;
            d.Location = new Point(12, 32);
            d.Size = new Size(w - 24, h - 38);
            p.Controls.Add(d);
            _body.Controls.Add(p);
        }

        private void ShowStep(int step)
        {
            _step = step;
            _body.Controls.Clear();
            _sidebar.Invalidate();
            _btnBack.Enabled = (step > 0 && step < 4);
            _btnNext.Enabled = true;

            if (step == 0)
            {
                _hdrTitle.Text = "Benvenuto in Pax Ferrea Studio";
                _hdrSub.Text = "Suite desktop unificata e standalone per il modding di Hearts of Iron IV";
                _btnNext.Text = "Inizia →";

                Label intro = new Label();
                intro.Text = "Questo installer configurerà Pax Ferrea Studio v" + APP_VER + " in modo sicuro e senza dipendenze esterne (non richiede Python né Node.js).";
                intro.ForeColor = TextWhite;
                intro.Location = new Point(26, 22);
                intro.Size = new Size(496, 44);
                _body.Controls.Add(intro);

                AddFeatureCard("🌍 Nazione-Attiva (HOI4 Native)", "Carica nazioni reali da Mod/Vanilla con bandiere, politica, partiti, spiriti, focus, eventi e decisioni.", 26, 80, 240, 96);
                AddFeatureCard("🌳 Focus Studio & Simulator", "Inspector a 4 tab (Base, Logica, Effetti, Codice), icone GFX reali e simulatore in tempo reale.", 282, 80, 240, 96);
                AddFeatureCard("🖥 Editor Visuale .gui WYSIWYG", "Menu schermate categorizzato e spiegato, anteprime reali decodificate, drag/resize e backup.", 26, 190, 240, 96);
                AddFeatureCard("✨ Icon Composer & Auto-Update", "Crea icone PNG / TGA 32-bit collegate ai Focus e aggiorna automaticamente da GitHub.", 282, 190, 240, 96);

                Label foot = new Label();
                foot.Text = "Ideato da RespectFoxy  ·  Sviluppato con AntiGravity  ·  Solo per uso mod/community";
                foot.ForeColor = BrassLight;
                foot.Font = new Font("Segoe UI", 8.8f, FontStyle.Bold);
                foot.Location = new Point(26, 314);
                foot.AutoSize = true;
                _body.Controls.Add(foot);
            }
            else if (step == 1)
            {
                _hdrTitle.Text = "Licenza MIT & Disclaimer Legale";
                _hdrSub.Text = "Leggi attentamente le condizioni d'uso e tutela dei diritti d'autore";
                _btnNext.Text = "Accetto →";
                _btnNext.Enabled = _chkAccept.Checked;

                RichTextBox lic = new RichTextBox();
                lic.ReadOnly = true;
                lic.BackColor = BgCard;
                lic.ForeColor = TextWhite;
                lic.BorderStyle = BorderStyle.FixedSingle;
                lic.Font = new Font("Segoe UI", 9.1f);
                lic.Location = new Point(26, 18);
                lic.Size = new Size(496, 290);
                lic.Text =
                    "1. NON AFFILIAZIONE CON PARADOX INTERACTIVE\n" +
                    "Pax Ferrea Studio è uno strumento indipendente creato dalla community per il modding di Hearts of Iron IV. NON è affiliato, sponsorizzato, approvato o supportato da Paradox Interactive AB. Hearts of Iron IV, i marchi e il motore Clausewitz appartengono ai rispettivi titolari.\n\n" +
                    "2. ASSET GRAFICI (GFX / DDS / TGA) & COPYRIGHT\n" +
                    "Questo pacchetto di installazione NON include né ridistribuisce alcun asset grafico proprietario di Hearts of Iron IV o di mod di terze parti. Tutte le icone di gioco, bandiere e texture visualizzate nell'app sono lette esclusivamente in locale e in sola lettura dalla copia legittima di HOI4 installata sul PC dell'utente.\n\n" +
                    "3. PROTEZIONE FILE ORIGINALI & BACKUP\n" +
                    "Il backend applica un blocco tecnico di sola lettura su HOI4 Vanilla e Steam Workshop. Prima di sovrascrivere file della mod dell'utente viene creato un backup automatico.\n\n" +
                    "4. LICENZA MIT — ESCLUSIONE DI GARANZIA (AS IS)\n" +
                    "Copyright (c) 2026 RespectFoxy & AntiGravity. Il software è distribuito gratuitamente «così com'è», senza garanzie di alcun tipo. L'utente è responsabile dei propri backup e dei contenuti creati/pubblicati.\n\n" +
                    "5. PRIVACY & AGGIORNAMENTI\n" +
                    "Nessuna telemetria né raccolta di dati personali. Il controllo aggiornamenti interroga esclusivamente l'API pubblica GitHub Releases di RespectFoxy/PaxFerrea-Studio.";
                _body.Controls.Add(lic);

                _chkAccept.Location = new Point(26, 322);
                _body.Controls.Add(_chkAccept);
            }
            else if (step == 2)
            {
                _hdrTitle.Text = "Crediti Trasparenti & Progetto";
                _hdrSub.Text = "Chi ha progettato e realizzato Pax Ferrea Studio";
                _btnNext.Text = "Avanti →";

                AddFeatureCard("👑 RespectFoxy", "Ideatore del progetto, Direzione Creativa, Concept Funzionale, UX e Design del workflow di modding.", 26, 26, 496, 86);
                AddFeatureCard("⚡ AntiGravity", "Architettura Software standalone (.NET 4.8 + WebView2), parser Clausewitz C#, codec TGA/DDS e integrazione GitHub.", 26, 126, 496, 86);
                AddFeatureCard("🌐 Repository Ufficiale & Aggiornamenti", "https://github.com/RespectFoxy/PaxFerrea-Studio\nCodice sorgente aperto, cronologia release e segnalazioni bug sempre accessibili.", 26, 226, 496, 86);
            }
            else if (step == 3)
            {
                _hdrTitle.Text = "Percorso di Installazione";
                _hdrSub.Text = "Installazione pulita per utente corrente (nessun diritto amministratore richiesto)";
                _btnNext.Text = "Installa ora";

                Label lbl = new Label();
                lbl.Text = "Cartella di destinazione:";
                lbl.ForeColor = TextWhite;
                lbl.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
                lbl.Location = new Point(26, 28);
                lbl.AutoSize = true;
                _body.Controls.Add(lbl);

                _txtPath.Location = new Point(26, 56);
                _txtPath.Size = new Size(388, 28);
                _body.Controls.Add(_txtPath);

                Button browse = MakeBtn("Sfoglia...", 422, 54, 100, false);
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

                _chkDesktop.Location = new Point(26, 118);
                _body.Controls.Add(_chkDesktop);

                _chkStartMenu.Location = new Point(26, 150);
                _body.Controls.Add(_chkStartMenu);

                AddFeatureCard("🔄 Aggiornamento Sicuro", "Se hai già installato una versione precedente, questo setup aggiorna l'app senza cancellare i tuoi progetti salvati.", 26, 208, 496, 78);
            }
            else if (step == 4)
            {
                _hdrTitle.Text = "Installazione in corso...";
                _hdrSub.Text = "Estrazione file standalone e registrazione in Windows";
                _btnNext.Enabled = false;
                _btnBack.Enabled = false;
                _btnCancel.Enabled = false;

                _prog = new SmoothProgressBar();
                _prog.Location = new Point(26, 24);
                _prog.Size = new Size(496, 28);
                _body.Controls.Add(_prog);

                _log = new TextBox();
                _log.Multiline = true;
                _log.ReadOnly = true;
                _log.ScrollBars = ScrollBars.Vertical;
                _log.BackColor = BgCard;
                _log.ForeColor = TextSoft;
                _log.Font = new Font("Consolas", 8.5f);
                _log.Location = new Point(26, 66);
                _log.Size = new Size(496, 224);
                _body.Controls.Add(_log);

                Thread t = new Thread(DoInstall);
                t.IsBackground = true;
                t.Start();
            }
            else if (step == 5)
            {
                _hdrTitle.Text = "✓ Installazione Completata!";
                _hdrSub.Text = "Pax Ferrea Studio v" + APP_VER + " è pronto all'uso";
                _btnBack.Enabled = false;
                _btnCancel.Enabled = false;
                _btnNext.Enabled = true;
                _btnNext.Text = "Fine";

                AddFeatureCard("Tutto pronto!", "Installato in:\n" + _txtPath.Text + "\n\nDisinstallabile in qualsiasi momento da Impostazioni → App di Windows.", 26, 36, 496, 118);

                _chkLaunch.Location = new Point(26, 182);
                _body.Controls.Add(_chkLaunch);
            }
        }

        private void OnNext(object sender, EventArgs e)
        {
            if (_step == 5)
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
            if (_prog != null) { _prog.Value = pct; _prog.Invalidate(); }
        }

        private void CloseRunningApp(int waitPid)
        {
            if (waitPid > 0)
            {
                try
                {
                    Process p = Process.GetProcessById(waitPid);
                    AppendLog("[0/4] Attesa chiusura pulita di Pax Ferrea Studio (PID " + waitPid + ")...", 4);
                    if (!p.WaitForExit(4000))
                    {
                        try { p.CloseMainWindow(); } catch { }
                        if (!p.WaitForExit(1500)) try { p.Kill(); } catch { }
                    }
                }
                catch { }
            }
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
                if (procs.Length > 0) Thread.Sleep(350);
            }
            catch { }
        }

        private static void ExtractEntryWithRetry(ZipArchiveEntry entry, string dest)
        {
            for (int attempt = 1; attempt <= 5; attempt++)
            {
                try
                {
                    entry.ExtractToFile(dest, true);
                    return;
                }
                catch
                {
                    if (attempt == 5) throw;
                    Thread.Sleep(250);
                }
            }
        }

        private void DoInstall()
        {
            string target = _txtPath.Text;
            try
            {
                CloseRunningApp(_waitPid);
                AppendLog("[1/4] Creazione cartella: " + target, 8);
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
                            if (string.IsNullOrEmpty(entry.Name)) { Directory.CreateDirectory(dest); continue; }
                            string dir = Path.GetDirectoryName(dest);
                            if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                            ExtractEntryWithRetry(entry, dest);
                            int pct = 12 + (int)((i + 1) * 68.0 / Math.Max(1, total));
                            AppendLog("  ✓ " + entry.FullName, pct);
                        }
                    }
                }

                string exePath = Path.Combine(target, "PaxFerreaStudio.exe");
                string uninstPath = Path.Combine(target, "Uninstall_PaxFerreaStudio.exe");
                string icoPath = Path.Combine(target, "pax_ferrea_studio.ico");

                if (_chkDesktop.Checked)
                {
                    CreateShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Pax Ferrea Studio.lnk"), exePath, target, icoPath);
                    AppendLog("[2/4] Collegamento Desktop creato.", 86);
                }
                if (_chkStartMenu.Checked)
                {
                    string smDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Pax Ferrea Studio");
                    Directory.CreateDirectory(smDir);
                    CreateShortcut(Path.Combine(smDir, "Pax Ferrea Studio.lnk"), exePath, target, icoPath);
                    CreateShortcut(Path.Combine(smDir, "Disinstalla Pax Ferrea Studio.lnk"), uninstPath, target, icoPath);
                    AppendLog("[3/4] Collegamenti Menu Start creati.", 93);
                }

                using (RegistryKey rk = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\PaxFerreaStudio"))
                {
                    rk.SetValue("DisplayName", "Pax Ferrea Studio");
                    rk.SetValue("DisplayVersion", APP_VER);
                    rk.SetValue("Publisher", "RespectFoxy & AntiGravity");
                    rk.SetValue("DisplayIcon", exePath);
                    rk.SetValue("InstallLocation", target);
                    rk.SetValue("UninstallString", "\"" + uninstPath + "\"");
                    rk.SetValue("URLInfoAbout", "https://github.com/RespectFoxy/PaxFerrea-Studio");
                    rk.SetValue("NoModify", 1, RegistryValueKind.DWord);
                    rk.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                }
                AppendLog("[4/4] Registrazione in App installate completata.", 100);
                _installed = true;
                Thread.Sleep(260);
                if (_autoUpdate)
                {
                    AppendLog("Riavvio automatico di Pax Ferrea Studio...", 100);
                    if (File.Exists(exePath))
                        Process.Start(new ProcessStartInfo(exePath) { WorkingDirectory = target, UseShellExecute = true });
                    this.Invoke(new MethodInvoker(delegate { this.Close(); }));
                }
                else
                {
                    this.Invoke(new MethodInvoker(delegate { ShowStep(5); }));
                }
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
        private static void Main(string[] args)
        {
            bool autoUpdate = false;
            int waitPid = 0;
            string installDir = "";
            if (args != null)
            {
                for (int i = 0; i < args.Length; i++)
                {
                    if (args[i] == "--update") autoUpdate = true;
                    else if (args[i] == "--wait-pid" && i + 1 < args.Length) { int.TryParse(args[i + 1], out waitPid); i++; }
                    else if (args[i] == "--install-dir" && i + 1 < args.Length) { installDir = args[i + 1]; i++; }
                }
            }
            try { if (!SetProcessDpiAwarenessContext((IntPtr)(-4))) SetProcessDPIAware(); }
            catch { try { SetProcessDPIAware(); } catch { } }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new SetupForm(autoUpdate, waitPid, installDir));
        }
    }
}
