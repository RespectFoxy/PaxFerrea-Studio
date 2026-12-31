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
[assembly: AssemblyVersion("6.11.0.0")]

namespace PaxFerreaSetup
{
    public class StyledButton : Control
    {
        public bool Primary;
        private bool _hover;
        private readonly Color Brass = Color.FromArgb(212, 175, 99);
        private readonly Color BrassLight = Color.FromArgb(245, 218, 148);

        public StyledButton(string text, bool primary)
        {
            this.Text = text;
            this.Primary = primary;
            this.DoubleBuffered = true;
            this.Cursor = Cursors.Hand;
            this.Font = new Font("Segoe UI", 9.5f, primary ? FontStyle.Bold : FontStyle.Regular);
            this.MouseEnter += delegate { _hover = true; this.Invalidate(); };
            this.MouseLeave += delegate { _hover = false; this.Invalidate(); };
            this.EnabledChanged += delegate { this.Cursor = this.Enabled ? Cursors.Hand : Cursors.Default; this.Invalidate(); };
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = TextRenderingHint.ClearTypeGridFit;
            Rectangle r = new Rectangle(0, 0, this.Width - 1, this.Height - 1);

            Color bg, border, fg;
            if (!this.Enabled)
            {
                bg = Color.FromArgb(22, 29, 44);
                border = Color.FromArgb(62, 74, 96);
                fg = Color.FromArgb(142, 158, 184); // High-contrast readable disabled text
            }
            else if (Primary)
            {
                bg = _hover ? BrassLight : Brass;
                border = BrassLight;
                fg = Color.FromArgb(16, 18, 22);
            }
            else
            {
                bg = _hover ? Color.FromArgb(36, 50, 76) : Color.FromArgb(26, 36, 56);
                border = Brass;
                fg = Color.FromArgb(244, 247, 252);
            }

            using (SolidBrush br = new SolidBrush(bg)) g.FillRectangle(br, r);
            using (Pen pen = new Pen(border, 1.4f)) g.DrawRectangle(pen, r);
            using (StringFormat sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center })
            using (SolidBrush tb = new SolidBrush(fg))
                g.DrawString(this.Text, this.Font, tb, r, sf);
        }
    }

    public class SmoothProgressBar : Control
    {
        public int Value { get; set; }
        public SmoothProgressBar() { this.DoubleBuffered = true; }
        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = TextRenderingHint.ClearTypeGridFit;
            Rectangle r = new Rectangle(0, 0, this.Width - 1, this.Height - 1);
            using (SolidBrush bg = new SolidBrush(Color.FromArgb(18, 25, 38))) g.FillRectangle(bg, r);
            using (Pen border = new Pen(Color.FromArgb(212, 175, 99), 1.5f)) g.DrawRectangle(border, r);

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
        private const string APP_VER = "6.11.0";
        private string _lang = "it";
        private string L(string it, string en) { return _lang == "en" ? en : it; }
        private readonly bool _autoUpdate;
        private readonly int _waitPid;
        private float _dpi = 1.0f;
        private int _step = 0;
        private bool _installed = false;
        private Image _logoImg;

        private Panel _sidebar;
        private Panel _content;
        private Label _hdrTitle;
        private Label _hdrSub;
        private Panel _body;
        private StyledButton _btnBack;
        private StyledButton _btnNext;
        private StyledButton _btnCancel;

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

        [DllImport("dwmapi.dll")]
        private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

        private int S(int px) { return (int)Math.Round(px * _dpi); }

        public SetupForm(bool autoUpdate, int waitPid, string installDir)
        {
            _autoUpdate = autoUpdate;
            _waitPid = waitPid;

            using (Graphics g = this.CreateGraphics())
            {
                _dpi = g.DpiX / 96f;
                if (_dpi < 1.0f) _dpi = 1.0f;
                if (_dpi > 2.5f) _dpi = 2.5f;
            }

            this.AutoScaleMode = AutoScaleMode.None;
            this.Text = "Pax Ferrea Studio v" + APP_VER + (autoUpdate ? " — Aggiornamento Automatico" : " — Installazione Ufficiale");
            this.ClientSize = new Size(S(920), S(590));
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.StartPosition = FormStartPosition.CenterScreen;
            this.BackColor = Bg;
            this.ForeColor = TextWhite;
            this.Font = new Font("Segoe UI", 9.5f);
            this.DoubleBuffered = true;

            try { int d = 1; DwmSetWindowAttribute(this.Handle, 20, ref d, sizeof(int)); } catch { }
            LoadEmbeddedLogo();

            _sidebar = new Panel();
            _sidebar.Dock = DockStyle.Left;
            _sidebar.Width = S(248);
            _sidebar.Paint += Sidebar_Paint;
            this.Controls.Add(_sidebar);

            _content = new Panel();
            _content.Dock = DockStyle.Fill;
            _content.BackColor = Bg;
            this.Controls.Add(_content);
            _content.BringToFront();

            Panel header = new Panel();
            header.Dock = DockStyle.Top;
            header.Height = S(84);
            header.BackColor = Color.FromArgb(16, 22, 34);
            header.Paint += delegate(object s, PaintEventArgs e)
            {
                using (Pen p = new Pen(Color.FromArgb(95, 212, 175, 99), 1.5f))
                    e.Graphics.DrawLine(p, 0, header.Height - 1, header.Width, header.Height - 1);
            };
            _content.Controls.Add(header);

            _hdrTitle = new Label();
            _hdrTitle.UseMnemonic = false;
            _hdrTitle.Font = new Font("Georgia", 15f, FontStyle.Bold);
            _hdrTitle.ForeColor = BrassLight;
            _hdrTitle.Location = new Point(S(28), S(16));
            _hdrTitle.Size = new Size(S(616), S(32));
            _hdrTitle.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            header.Controls.Add(_hdrTitle);

            _hdrSub = new Label();
            _hdrSub.UseMnemonic = false;
            _hdrSub.Font = new Font("Segoe UI", 9.2f);
            _hdrSub.ForeColor = TextSoft;
            _hdrSub.Location = new Point(S(30), S(50));
            _hdrSub.Size = new Size(S(614), S(24));
            _hdrSub.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            header.Controls.Add(_hdrSub);

            Panel footer = new Panel();
            footer.Dock = DockStyle.Bottom;
            footer.Height = S(66);
            footer.BackColor = Color.FromArgb(16, 22, 34);
            footer.Paint += delegate(object s, PaintEventArgs e)
            {
                using (Pen p = new Pen(Color.FromArgb(65, 212, 175, 99), 1f))
                    e.Graphics.DrawLine(p, 0, 0, footer.Width, 0);
            };
            _content.Controls.Add(footer);

            _btnCancel = new StyledButton("Annulla", false);
            _btnCancel.Location = new Point(S(28), S(15));
            _btnCancel.Size = new Size(S(110), S(36));
            _btnCancel.Click += delegate { this.Close(); };
            footer.Controls.Add(_btnCancel);

            _btnBack = new StyledButton("← Indietro", false);
            _btnBack.Location = new Point(S(382), S(15));
            _btnBack.Size = new Size(S(122), S(36));
            _btnBack.Click += delegate { if (_step > 0 && !_installed) ShowStep(_step - 1); };
            footer.Controls.Add(_btnBack);

            _btnNext = new StyledButton("Avanti →", true);
            _btnNext.Location = new Point(S(514), S(15));
            _btnNext.Size = new Size(S(130), S(36));
            _btnNext.Click += OnNext;
            footer.Controls.Add(_btnNext);

            _body = new Panel();
            _body.Dock = DockStyle.Fill;
            _body.BackColor = Bg;
            _content.Controls.Add(_body);
            _body.BringToFront();

            _chkAccept = new CheckBox();
            _chkAccept.UseMnemonic = false;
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
            _txtPath.Font = new Font("Segoe UI", 9.8f);

            _chkDesktop = new CheckBox();
            _chkDesktop.UseMnemonic = false;
            _chkDesktop.Text = "Crea collegamento rapido sul Desktop";
            _chkDesktop.Checked = true;
            _chkDesktop.ForeColor = TextWhite;
            _chkDesktop.AutoSize = true;

            _chkStartMenu = new CheckBox();
            _chkStartMenu.UseMnemonic = false;
            _chkStartMenu.Text = "Crea collegamento nel Menu Start di Windows";
            _chkStartMenu.Checked = true;
            _chkStartMenu.ForeColor = TextWhite;
            _chkStartMenu.AutoSize = true;

            _chkLaunch = new CheckBox();
            _chkLaunch.UseMnemonic = false;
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
                using (Stream rs = Assembly.GetExecutingAssembly().GetManifestResourceStream("logo.png"))
                    if (rs != null) _logoImg = Image.FromStream(rs);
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
                int lsz = S(84);
                g.DrawImage(_logoImg, new Rectangle((r.Width - lsz) / 2, S(28), lsz, lsz));
            }
            using (Font ft = new Font("Georgia", 11.5f, FontStyle.Bold))
            using (StringFormat sf = new StringFormat { Alignment = StringAlignment.Center })
            using (SolidBrush br = new SolidBrush(BrassLight))
                g.DrawString("PAX FERREA\nSTUDIO", ft, br, new Rectangle(S(10), S(124), r.Width - S(20), S(52)), sf);

            using (SolidBrush pillBg = new SolidBrush(Color.FromArgb(40, 212, 175, 99)))
            using (Pen pillPen = new Pen(Brass, 1.2f))
            {
                Rectangle pr = new Rectangle((r.Width - S(86)) / 2, S(182), S(86), S(26));
                g.FillRectangle(pillBg, pr);
                g.DrawRectangle(pillPen, pr);
                using (Font pv = new Font("Segoe UI", 8.5f, FontStyle.Bold))
                using (StringFormat sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center })
                using (SolidBrush pb = new SolidBrush(BrassLight))
                    g.DrawString("v" + APP_VER, pv, pb, pr, sf);
            }

            int startY = S(246);
            int stepGap = S(48);
            int circleSz = S(26);
            int cx = S(34);
            for (int i = 0; i < _stepNames.Length; i++)
            {
                int cy = startY + i * stepGap;
                bool done = (i < _step) || _installed;
                bool active = (i == _step) && !_installed;
                if (i < _stepNames.Length - 1)
                {
                    using (Pen lp = new Pen(done ? Brass : Color.FromArgb(65, 150, 165, 190), 1.5f))
                        g.DrawLine(lp, cx, cy + circleSz / 2, cx, cy + stepGap - circleSz / 2);
                }
                Rectangle cr = new Rectangle(cx - circleSz / 2, cy - circleSz / 2, circleSz, circleSz);
                using (SolidBrush cb = new SolidBrush(done ? Color.FromArgb(63, 207, 142) : (active ? Brass : Color.FromArgb(24, 34, 52))))
                    g.FillEllipse(cb, cr);
                using (Pen cp = new Pen(done ? Color.FromArgb(63, 207, 142) : (active ? BrassLight : Color.FromArgb(95, 115, 145)), 1.5f))
                    g.DrawEllipse(cp, cr);
                using (Font nf = new Font("Segoe UI", 8.5f, FontStyle.Bold))
                using (StringFormat sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center })
                using (SolidBrush nb = new SolidBrush(done || active ? Color.FromArgb(14, 18, 22) : TextSoft))
                    g.DrawString(done ? "✓" : (i + 1).ToString(), nf, nb, cr, sf);

                using (Font lf = new Font("Segoe UI", 9.1f, active ? FontStyle.Bold : FontStyle.Regular))
                using (StringFormat lsf = new StringFormat { Alignment = StringAlignment.Near, LineAlignment = StringAlignment.Center })
                using (SolidBrush lb = new SolidBrush(active ? TextWhite : (done ? BrassLight : Color.FromArgb(158, 174, 200))))
                    g.DrawString(_stepNames[i], lf, lb, new Rectangle(cx + circleSz / 2 + S(12), cy - S(12), r.Width - (cx + circleSz / 2 + S(20)), S(24)), lsf);
            }

            using (Font cf = new Font("Segoe UI", 8f))
            using (StringFormat sf = new StringFormat { Alignment = StringAlignment.Center })
            using (SolidBrush cb = new SolidBrush(Color.FromArgb(165, 180, 205)))
                g.DrawString("RespectFoxy & AntiGravity\nLicenza MIT · Standalone", cf, cb, new Rectangle(S(8), r.Height - S(52), r.Width - S(16), S(42)), sf);
        }

        private void AddFeatureCard(string title, string desc, int x, int y, int w, int h)
        {
            Panel p = new Panel();
            p.Location = new Point(S(x), S(y));
            p.Size = new Size(S(w), S(h));
            p.BackColor = BgCard;
            p.Paint += delegate(object s, PaintEventArgs e)
            {
                using (Pen pen = new Pen(Color.FromArgb(100, 212, 175, 99), 1.1f))
                    e.Graphics.DrawRectangle(pen, 0, 0, p.Width - 1, p.Height - 1);
            };
            Label t = new Label();
            t.UseMnemonic = false;
            t.Text = title;
            t.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
            t.ForeColor = BrassLight;
            t.Location = new Point(S(14), S(12));
            t.Size = new Size(S(w - 28), S(24));
            p.Controls.Add(t);

            Label d = new Label();
            d.UseMnemonic = false;
            d.Text = desc;
            d.Font = new Font("Segoe UI", 8.8f);
            d.ForeColor = TextSoft;
            d.Location = new Point(S(14), S(40));
            d.Size = new Size(S(w - 28), S(h - 50));
            p.Controls.Add(d);
            _body.Controls.Add(p);
        }

        private void RefreshLangUi()
        {
            _stepNames[0] = L("Benvenuto", "Welcome");
            _stepNames[1] = L("Licenza & Disclaimer", "License & Disclaimer");
            _stepNames[2] = L("Crediti & Moduli", "Credits & Modules");
            _stepNames[3] = L("Destinazione", "Destination");
            _stepNames[4] = L("Installazione", "Installation");
            this.Text = "Pax Ferrea Studio v" + APP_VER + (_autoUpdate ? L(" — Aggiornamento Automatico", " — Automatic Update") : L(" — Installazione Ufficiale", " — Official Setup"));
            _btnCancel.Text = L("Annulla", "Cancel");
            _btnBack.Text = L("← Indietro", "← Back");
            _chkAccept.Text = L("Accetto integralmente la Licenza MIT e il Disclaimer Legale", "I accept the MIT License and Legal Disclaimer");
            _chkDesktop.Text = L("Crea collegamento rapido sul Desktop", "Create Desktop shortcut");
            _chkStartMenu.Text = L("Crea collegamento nel Menu Start di Windows", "Create Start Menu shortcut");
            _chkLaunch.Text = L("Avvia Pax Ferrea Studio al termine", "Launch Pax Ferrea Studio when finished");
            ShowStep(_step);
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
                _hdrTitle.Text = L("Benvenuto in Pax Ferrea Studio", "Welcome to Pax Ferrea Studio");
                _hdrSub.Text = L("Suite desktop unificata e standalone per il modding di Hearts of Iron IV", "Unified standalone desktop suite for Hearts of Iron IV modding");
                _btnNext.Text = L("Inizia →", "Start →");

                Label langLbl = new Label();
                langLbl.UseMnemonic = false;
                langLbl.Text = L("Lingua / Language:", "Language / Lingua:");
                langLbl.ForeColor = BrassLight;
                langLbl.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
                langLbl.Location = new Point(S(28), S(16));
                langLbl.Size = new Size(S(160), S(28));
                _body.Controls.Add(langLbl);

                StyledButton btnIt = new StyledButton("IT · Italiano", _lang == "it");
                btnIt.Location = new Point(S(188), S(12));
                btnIt.Size = new Size(S(155), S(32));
                btnIt.Click += delegate { _lang = "it"; RefreshLangUi(); };
                _body.Controls.Add(btnIt);

                StyledButton btnEn = new StyledButton("EN · English (UK)", _lang == "en");
                btnEn.Location = new Point(S(356), S(12));
                btnEn.Size = new Size(S(175), S(32));
                btnEn.Click += delegate { _lang = "en"; RefreshLangUi(); };
                _body.Controls.Add(btnEn);

                Label intro = new Label();
                intro.UseMnemonic = false;
                intro.Text = L(
                    "Questo installer configurerà Pax Ferrea Studio v" + APP_VER + " in modo sicuro e senza dipendenze esterne (non richiede Python né Node.js).",
                    "This installer sets up Pax Ferrea Studio v" + APP_VER + " safely with zero external dependencies (no Python or Node.js required)."
                );
                intro.ForeColor = TextWhite;
                intro.Location = new Point(S(28), S(54));
                intro.Size = new Size(S(616), S(38));
                _body.Controls.Add(intro);

                AddFeatureCard(L("Nazione Attiva (HOI4 Native)", "Active Nation (HOI4 Native)"), L("Separa nazioni della Mod e Vanilla Override sicuro. Gestisce bandiere, leader multipli, partiti, spiriti, focus, eventi e decisioni.", "Separates Mod nations from safe Vanilla Override. Manages flags, multi-leaders, localized parties, spirits, focus, events and decisions."), 28, 98, 298, 118);
                AddFeatureCard(L("Focus Studio & Simulator", "Focus Studio & Simulator"), L("Editor visuale con linee continue e tratteggiate (OPPURE), icone GFX reali, guida nomi HOI4 e simulatore live.", "Visual editor with solid & dashed (OR) prerequisites, real GFX icons, HOI4 naming guide and live simulator."), 346, 98, 298, 118);
                AddFeatureCard(L("Mappa Live & Editor .gui", "Live Map & .gui Editor"), L("10 livelli mappa in-game, editor anno di inizio e schermate .gui WYSIWYG drag/resize con backup locali automatici.", "10 in-game map modes, start date editor and WYSIWYG .gui drag/resize screens with local automatic backups."), 28, 228, 298, 118);
                AddFeatureCard(L("Open-Source Multi-Language", "Open-Source Multi-Language"), L("Italiano, Inglese (UK) e supporto pacchetti lingua esterni (.json) importabili e condivisibili su GitHub.", "Italian, English (UK) and open-source external language packs (.json) ready to import and share on GitHub."), 346, 228, 298, 118);

                Label foot = new Label();
                foot.UseMnemonic = false;
                foot.Text = L("Ideato da RespectFoxy  ·  Sviluppato con AntiGravity  ·  Solo per uso mod / community", "Created by RespectFoxy  ·  Built with AntiGravity  ·  Open-source modding suite");
                foot.ForeColor = BrassLight;
                foot.Font = new Font("Segoe UI", 8.8f, FontStyle.Bold);
                foot.Location = new Point(S(28), S(374));
                foot.Size = new Size(S(616), S(28));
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
                lic.Location = new Point(S(28), S(20));
                lic.Size = new Size(S(616), S(334));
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

                _chkAccept.Location = new Point(S(28), S(370));
                _body.Controls.Add(_chkAccept);
            }
            else if (step == 2)
            {
                _hdrTitle.Text = "Crediti Trasparenti & Progetto";
                _hdrSub.Text = "Chi ha progettato e realizzato Pax Ferrea Studio";
                _btnNext.Text = "Avanti →";

                AddFeatureCard("RespectFoxy", L("Ideatore del progetto, Direzione Creativa, Concept Funzionale, UX e Design del workflow di modding.", "Project Creator, Creative Direction, Functional Concept, UX & Modding Workflow Design."), 28, 28, 616, 102);
                AddFeatureCard("AntiGravity", L("Architettura Software standalone (.NET 4.8 + WebView2), parser Clausewitz C#, codec TGA/DDS e integrazione GitHub.", "Standalone software architecture (.NET 4.8 + WebView2), C# Clausewitz parser, TGA/DDS codec & GitHub integration."), 28, 146, 616, 102);
                AddFeatureCard(L("Repository Ufficiale & Aggiornamenti", "Official Repository & Updates"), "https://github.com/RespectFoxy/PaxFerrea-Studio\n" + L("Codice sorgente aperto, cronologia release e segnalazioni bug sempre accessibili.", "Open-source code, release history and issue tracker always accessible."), 28, 264, 616, 102);
            }
            else if (step == 3)
            {
                _hdrTitle.Text = "Percorso di Installazione";
                _hdrSub.Text = "Installazione pulita per utente corrente (nessun diritto amministratore richiesto)";
                _btnNext.Text = "Installa ora";

                Label lbl = new Label();
                lbl.UseMnemonic = false;
                lbl.Text = "Cartella di destinazione:";
                lbl.ForeColor = TextWhite;
                lbl.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
                lbl.Location = new Point(S(28), S(30));
                lbl.AutoSize = true;
                _body.Controls.Add(lbl);

                _txtPath.Location = new Point(S(28), S(60));
                _txtPath.Size = new Size(S(494), S(30));
                _body.Controls.Add(_txtPath);

                StyledButton browse = new StyledButton("Sfoglia...", false);
                browse.Location = new Point(S(532), S(58));
                browse.Size = new Size(S(112), S(34));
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

                _chkDesktop.Location = new Point(S(28), S(128));
                _body.Controls.Add(_chkDesktop);

                _chkStartMenu.Location = new Point(S(28), S(162));
                _body.Controls.Add(_chkStartMenu);

                AddFeatureCard(L("Aggiornamento Sicuro", "Safe Upgrade"), L("Se hai già installato una versione precedente, questo setup aggiorna l'app automaticamente chiudendola in modo pulito e conservando i tuoi progetti salvati.", "If a previous version is already installed, this setup closes it cleanly and upgrades in place while preserving your saved projects."), 28, 224, 616, 102);
            }
            else if (step == 4)
            {
                _hdrTitle.Text = _autoUpdate ? "Aggiornamento automatico in corso..." : "Installazione in corso...";
                _hdrSub.Text = "Chiusura sicura, estrazione file standalone e registrazione in Windows";
                _btnNext.Enabled = false;
                _btnBack.Enabled = false;
                _btnCancel.Enabled = false;

                _prog = new SmoothProgressBar();
                _prog.Location = new Point(S(28), S(24));
                _prog.Size = new Size(S(616), S(30));
                _body.Controls.Add(_prog);

                _log = new TextBox();
                _log.Multiline = true;
                _log.ReadOnly = true;
                _log.ScrollBars = ScrollBars.Vertical;
                _log.BackColor = BgCard;
                _log.ForeColor = TextSoft;
                _log.Font = new Font("Consolas", 8.8f);
                _log.Location = new Point(S(28), S(70));
                _log.Size = new Size(S(616), S(310));
                _body.Controls.Add(_log);

                Thread t = new Thread(new ThreadStart(DoInstall));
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

                AddFeatureCard("Tutto pronto!", "Installato in:\n" + _txtPath.Text + "\n\nDisinstallabile in qualsiasi momento da Impostazioni → App di Windows.", 28, 36, 616, 134);

                _chkLaunch.Location = new Point(S(28), S(202));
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
                try { entry.ExtractToFile(dest, true); return; }
                catch { if (attempt == 5) throw; Thread.Sleep(250); }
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
                // Persist selected installer language into app settings.json
                try
                {
                    string appData = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PaxFerreaStudio");
                    Directory.CreateDirectory(appData);
                    string sf = Path.Combine(appData, "settings.json");
                    if (!File.Exists(sf))
                        File.WriteAllText(sf, "{\"mod_path\":\"\",\"vanilla_path\":\"\",\"lang\":\"" + _lang + "\"}", System.Text.Encoding.UTF8);
                }
                catch { }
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
