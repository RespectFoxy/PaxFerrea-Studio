/* Themes, Full Appearance Customization Studio, Interactive Spotlight Guide, GitHub Updates & Legal Credits (v6.0.0) */
(function () {
  const THEMES = [
    { id: 'imperial-brass',    name: 'Imperial Brass',     color: '#d4af63', bg: '#101624' },
    { id: 'paradox-classic',   name: 'Paradox Classic',    color: '#c9a659', bg: '#181b16' },
    { id: 'steel-command',     name: 'Steel Command',      color: '#6ea8fe', bg: '#131922' },
    { id: 'obsidian-cyan',     name: 'Obsidian Cyan',      color: '#4ad2ff', bg: '#0c1622' },
    { id: 'emerald-command',   name: 'Emerald Command',    color: '#48d698', bg: '#0d1e18' },
    { id: 'crimson-syndicate', name: 'Crimson Syndicate',  color: '#e85c5c', bg: '#1f0e12' },
    { id: 'daylight-parchment',name: 'Daylight Parchment', color: '#a67828', bg: '#faf7f0' },
    { id: 'high-contrast',     name: 'High Contrast AAA',  color: '#ffd60a', bg: '#0b0b0b' }
  ];

  const GUIDES = {
    hub: {
      title: { it: 'Guida — Mod Hub', en: 'Guide — Mod Hub' },
      items: [
        { t: { it: 'Collega la tua Mod', en: 'Connect your Mod' }, d: { it: 'Seleziona la cartella della mod e quella di HOI4 vanilla (sempre protetta in sola lettura).', en: 'Select your mod folder and HOI4 vanilla folder (always protected read-only).' }, sel: '.viewport' },
        { t: { it: 'Modalità Semplice / Avanzata', en: 'Simple / Advanced Mode' }, d: { it: 'Usa il pulsante in alto a destra per passare dai comandi visuali alle opzioni tecniche Clausewitz.', en: 'Use the top-right toggle to switch between visual controls and raw Clausewitz options.' }, sel: '#btn-mode-toggle' },
        { t: { it: 'Esporta o Applica', en: 'Export or Apply' }, d: { it: 'Applica le modifiche in ordine alla mod attiva con backup automatico.', en: 'Apply changes in order to the active mod with automatic backup.' }, sel: '#btn-topbar-export' }
      ]
    },
    modpack: {
      title: { it: 'Guida — Mod, Launcher & Errori', en: 'Guide — Mod, Launcher & Errors' },
      items: [
        { t: { it: 'Anteprima Paradox Launcher', en: 'Paradox Launcher Preview' }, d: { it: 'Vedi come appare la tua mod nel launcher di HOI4, cambia nome, versione, tag e miniatura.', en: 'See how your mod appears in the HOI4 launcher; edit name, version, tags and thumbnail.' }, sel: '.launcher-preview-card' },
        { t: { it: 'Cartelle & Peso della Mod', en: 'Mod Folders & Size' }, d: { it: 'Controlla cosa hai creato in questa sessione rispetto ai file già presenti e il peso totale.', en: 'Review files created this session alongside existing mod files and total size.' }, sel: '#mp-tree-card' },
        { t: { it: 'Controllo Errori Completo', en: 'Full Error Check' }, d: { it: 'Verifica descriptor.mod, parentesi { } e codifica UTF-8 BOM dei file .yml.', en: 'Check descriptor.mod, balanced { } braces and UTF-8 BOM encoding for .yml files.' }, sel: '#mp-validate-btn' }
      ]
    },
    nation: {
      title: { it: 'Guida — Nazione, Bandiere & Parlamento', en: 'Guide — Nation, Flags & Parliament' },
      items: [
        { t: { it: 'Anteprima Politica HOI4', en: 'HOI4 Politics Preview' }, d: { it: 'Visualizza subito leader, bandiera, grafico partiti e spiriti nazionali.', en: 'Preview leader, flag, party pie chart and national spirits live.' }, sel: '.hoi4-politics-preview' },
        { t: { it: '3 Formati Bandiera & Divisioni', en: '3 Flag Sizes & Divisions' }, d: { it: 'Ispeziona le bandiere 82×52, 41×26 e 10×7 reali del gioco, importane di nuove e gestisci le icone divisioni.', en: 'Inspect 82×52, 41×26 and 10×7 game flags, import new ones and manage division icons.' }, sel: '#na-flags-sizes' }
      ]
    },
    focus: {
      title: { it: 'Guida — Albero dei Focus', en: 'Guide — Focus Tree' },
      items: [
        { t: { it: 'Canvas Simulativo HOI4', en: 'HOI4 Simulation Canvas' }, d: { it: 'Solo i focus collegati da prerequisiti mostrano una linea. Gli esclusivi mostrano il badge reciproco.', en: 'Only linked focuses show prerequisite lines. Mutually exclusive pairs show a badge.' }, sel: '#focus-canvas' },
        { t: { it: 'Comandi Mouse', en: 'Mouse Controls' }, d: { it: 'Doppio clic sullo sfondo per creare un focus. Tasto destro per il menu rapido. Clic su una linea per rimuoverla.', en: 'Double-click background to create a focus. Right-click for quick menu. Click a line to remove it.' }, sel: '#fc-fs-btn' }
      ]
    },
    events: {
      title: { it: 'Guida — Eventi & Decisioni', en: 'Guide — Events & Decisions' },
      items: [
        { t: { it: 'Preview Eventi & Decisioni', en: 'Events & Decisions Preview' }, d: { it: 'Scrivi eventi e decisioni vedendo subito il risultato in stile HOI4.', en: 'Write events and decisions with live HOI4-style previews.' }, sel: '.hoi4-event-win' }
      ]
    },
    loc: {
      title: { it: 'Guida — Localizzazione (.yml)', en: 'Guide — Localisation (.yml)' },
      items: [
        { t: { it: 'Categorie & File Reali', en: 'Categories & Real Files' }, d: { it: 'Filtra per Nazioni, Focus, Eventi, Decisioni, Spiriti oppure carica direttamente un file .yml della mod.', en: 'Filter by Nations, Focuses, Events, Decisions, Spirits or load a real .yml file from the mod.' }, sel: '#loc-live-mockup' }
      ]
    },
    gui: {
      title: { it: 'Guida — Schermate GUI (.gui)', en: 'Guide — GUI Screens (.gui)' },
      items: [
        { t: { it: 'Sezioni & Fullscreen', en: 'Sections & Fullscreen' }, d: { it: 'Usa il pulsante Fullscreen per lavorare a schermo intero con i pannelli Sezioni e Proprietà apribili.', en: 'Use Fullscreen mode with collapsible Sections and Properties drawers.' }, sel: '#viewport' }
      ]
    },
    gfx: {
      title: { it: 'Guida — Icon Composer & Sprite', en: 'Guide — Icon Composer & Sprites' },
      items: [
        { t: { it: 'Icon Composer', en: 'Icon Composer' }, d: { it: 'Crea icone con anteprima live e salvale in PNG o TGA 32-bit pronte per HOI4.', en: 'Compose icons with live preview and export ready-to-use PNG or 32-bit TGA for HOI4.' }, sel: '#viewport' }
      ]
    },
    settings: {
      title: { it: 'Guida — Temi & Personalizzazione', en: 'Guide — Themes & Customisation' },
      items: [
        { t: { it: 'Personalizza lo Studio', en: 'Customise the Studio' }, d: { it: 'Scegli tema, palette, stile icone (HOI4 / Vettoriale), layout, sfondo e font. Puoi esportare e importare preset .json.', en: 'Choose theme, custom palette, icon style (HOI4 / Vector), layout, wallpaper and fonts. Export/import .json presets.' }, sel: '#viewport' }
      ]
    },
    updates: {
      title: { it: 'Guida — Aggiornamenti & Crediti', en: 'Guide — Updates & Credits' },
      items: [
        { t: { it: 'GitHub Releases', en: 'GitHub Releases' }, d: { it: 'Verifica e installa nuove versioni direttamente da RespectFoxy/PaxFerrea-Studio.', en: 'Check and install new versions directly from RespectFoxy/PaxFerrea-Studio.' }, sel: '#viewport' }
      ]
    }
  };

  function pick(obj) {
    if (typeof obj === 'string') return obj;
    return (PFS.prefs.lang === 'en' ? obj.en : obj.it) || obj.it || '';
  }

  let ringEl = null;
  function clearSpotlight() {
    if (ringEl) { ringEl.remove(); ringEl = null; }
  }
  function spotlightSelector(sel) {
    clearSpotlight();
    if (!sel) return;
    const target = document.querySelector(sel);
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => {
      const r = target.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      ringEl = document.createElement('div');
      ringEl.className = 'guide-spotlight-ring';
      ringEl.style.left = Math.max(4, r.left - 6) + 'px';
      ringEl.style.top = Math.max(4, r.top - 6) + 'px';
      ringEl.style.width = Math.min(window.innerWidth - 8, r.width + 12) + 'px';
      ringEl.style.height = Math.min(window.innerHeight - 8, r.height + 12) + 'px';
      document.body.appendChild(ringEl);
      setTimeout(clearSpotlight, 3000);
    }, 180);
  }

  window.openGuideForView = function (view) {
    const g = GUIDES[view] || GUIDES.hub;
    document.getElementById('guide-drawer-title').textContent = pick(g.title);
    const body = document.getElementById('guide-drawer-body');
    body.innerHTML = g.items.map((it, i) => `
      <div class="card" style="margin-bottom:10px;padding:12px">
        <h4 style="margin:0 0 4px;color:var(--accent-2)">${PFS.escapeHtml(pick(it.t))}</h4>
        <p style="margin:0 0 8px;font-size:0.84rem;color:var(--text-muted)">${PFS.escapeHtml(pick(it.d))}</p>
        <button class="btn btn-sm guide-spot-btn" data-i="${i}">${PFS.icon('eye', { size: 13 })} ${PFS.escapeHtml(PFS.t('tour_show'))}</button>
      </div>
    `).join('');
    body.querySelectorAll('.guide-spot-btn').forEach(b => {
      b.onclick = () => spotlightSelector(g.items[b.dataset.i].sel);
    });
    document.getElementById('guide-drawer').classList.add('open');
  };

  window.startTour = function () {
    const g = GUIDES[PFS.currentView] || GUIDES.hub;
    const steps = g.items || [];
    if (!steps.length) return;
    let tourIdx = 0;
    const ov = document.getElementById('tour-overlay');
    ov.classList.remove('hidden');
    const draw = () => {
      const s = steps[tourIdx];
      const stepWord = PFS.prefs.lang === 'en' ? 'Step' : 'Passo';
      const ofWord = PFS.prefs.lang === 'en' ? 'of' : 'di';
      document.getElementById('tour-step-lbl').textContent = `${pick(g.title)} · ${stepWord} ${tourIdx + 1} ${ofWord} ${steps.length}`;
      document.getElementById('tour-title').textContent = pick(s.t);
      document.getElementById('tour-desc').textContent = pick(s.d);
      document.getElementById('tour-prev').disabled = tourIdx === 0;
      document.getElementById('tour-next').textContent = tourIdx === steps.length - 1 ? PFS.t('tour_finish') : PFS.t('tour_next');
      spotlightSelector(s.sel);
    };
    document.getElementById('tour-skip').onclick = () => { clearSpotlight(); ov.classList.add('hidden'); };
    document.getElementById('tour-prev').onclick = () => { if (tourIdx > 0) { tourIdx--; draw(); } };
    document.getElementById('tour-next').onclick = () => {
      if (tourIdx < steps.length - 1) { tourIdx++; draw(); } else { clearSpotlight(); ov.classList.add('hidden'); }
    };
    draw();
  };

  window.renderSettingsView = function (root) {
    const pr = PFS.prefs;
    const cc = pr.customColors || {};
    const curStyle = pr.iconStyle || 'hybrid';
    const previewKeys = ['hub', 'nation', 'focus', 'events', 'map', 'gfx'];
    const ic = (n, sz) => PFS.icon ? PFS.icon(n, { size: sz || 15 }) : '';

    root.innerHTML = `
      <div class="grid-2" style="margin-bottom:14px">
        <div class="card">
          <h3>${ic('palette', 16)} ${PFS.escapeHtml(PFS.t('st_themes_title'))}</h3>
          <div class="grid-2">
            ${THEMES.map(t => `
              <button class="theme-swatch ${pr.theme === t.id ? 'active' : ''}" data-theme="${t.id}" data-acc="${t.color}">
                <span class="theme-swatch-dots">
                  <span class="swatch-dot" style="background:${t.bg}"></span>
                  <span class="swatch-dot" style="background:${t.color}"></span>
                </span>
                <strong>${t.name}</strong>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <h3>${ic('sliders', 16)} ${PFS.escapeHtml(PFS.t('st_custom_palette'))}</h3>
          <div class="color-picker-grid">
            <label class="color-pick-item"><span>${PFS.escapeHtml(PFS.t('st_accent'))}</span><input id="st-acc" type="color" value="${pr.accent || '#d4af63'}"></label>
            <label class="color-pick-item"><span>${PFS.escapeHtml(PFS.t('st_accent2'))}</span><input id="st-acc2" type="color" value="${pr.accent2 || pr.accent || '#f0d28c'}"></label>
            <label class="color-pick-item"><span>${PFS.escapeHtml(PFS.t('st_bg0'))}</span><input id="st-bg0" type="color" value="${cc.bg0 || '#0a0e16'}"></label>
            <label class="color-pick-item"><span>${PFS.escapeHtml(PFS.t('st_bg1'))}</span><input id="st-bg1" type="color" value="${cc.bg1 || '#101624'}"></label>
            <label class="color-pick-item"><span>${PFS.escapeHtml(PFS.t('st_bg2'))}</span><input id="st-bg2" type="color" value="${cc.bg2 || '#172033'}"></label>
            <label class="color-pick-item"><span>${PFS.escapeHtml(PFS.t('st_text'))}</span><input id="st-txt" type="color" value="${cc.text || '#eef2f8'}"></label>
          </div>
          <div style="margin-top:12px">
            <button class="btn btn-sm" id="st-reset-colors">${ic('reset', 13)} ${PFS.escapeHtml(PFS.t('st_reset_colors'))}</button>
          </div>
        </div>
      </div>

      <div class="card" style="margin-bottom:14px">
        <h3>${ic('image', 16)} ${PFS.escapeHtml(PFS.t('st_icons_title'))}</h3>
        <div class="icon-style-grid">
          <button class="icon-style-card ${curStyle === 'hybrid' ? 'active' : ''}" data-istyle="hybrid">
            <strong>${PFS.escapeHtml(PFS.t('st_icon_hybrid'))}</strong>
            <small>${PFS.escapeHtml(PFS.t('st_icon_hybrid_desc'))}</small>
          </button>
          <button class="icon-style-card ${curStyle === 'hoi4' ? 'active' : ''}" data-istyle="hoi4">
            <strong>${PFS.escapeHtml(PFS.t('st_icon_hoi4'))}</strong>
            <small>${PFS.escapeHtml(PFS.t('st_icon_hoi4_desc'))}</small>
          </button>
          <button class="icon-style-card ${curStyle === 'vector' ? 'active' : ''}" data-istyle="vector">
            <strong>${PFS.escapeHtml(PFS.t('st_icon_vector'))}</strong>
            <small>${PFS.escapeHtml(PFS.t('st_icon_vector_desc'))}</small>
          </button>
        </div>
        <div class="icon-preview-strip" id="st-icon-preview">
          ${previewKeys.map(k => `<span class="pill pill-subtle" style="padding:5px 10px;gap:7px">${PFS.moduleIcon ? PFS.moduleIcon(k, 20) : ''}<span>${PFS.escapeHtml(PFS.t('nav_' + k))}</span></span>`).join('')}
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:14px">
        <div class="card">
          <h3>${ic('layout', 16)} ${PFS.escapeHtml(PFS.t('st_layout_title'))}</h3>
          <div class="field">
            <label>${PFS.escapeHtml(PFS.t('st_sidebar_pos'))}</label>
            <div class="seg-control">
              <button data-spos="left" class="${(pr.sidebarPos || 'left') === 'left' ? 'active' : ''}">${PFS.escapeHtml(PFS.t('st_pos_left'))}</button>
              <button data-spos="right" class="${pr.sidebarPos === 'right' ? 'active' : ''}">${PFS.escapeHtml(PFS.t('st_pos_right'))}</button>
            </div>
          </div>
          <div class="field">
            <label>${PFS.escapeHtml(PFS.t('st_sidebar_w'))} (<span id="st-sw-val">${pr.sidebarWidth || 252}px</span>)</label>
            <input id="st-sw" type="range" min="210" max="300" step="4" value="${pr.sidebarWidth || 252}">
          </div>
          <div class="field">
            <label>${PFS.escapeHtml(PFS.t('st_density'))}</label>
            <div class="seg-control">
              <button data-dens="compact" class="${pr.density === 'compact' ? 'active' : ''}">${PFS.escapeHtml(PFS.t('st_density_compact'))}</button>
              <button data-dens="comfortable" class="${(pr.density || 'comfortable') === 'comfortable' ? 'active' : ''}">${PFS.escapeHtml(PFS.t('st_density_comfortable'))}</button>
              <button data-dens="spacious" class="${pr.density === 'spacious' ? 'active' : ''}">${PFS.escapeHtml(PFS.t('st_density_spacious'))}</button>
            </div>
          </div>
          <div class="field">
            <label>${PFS.escapeHtml(PFS.t('st_surface'))}</label>
            <div class="seg-control">
              <button data-surf="glass" class="${(pr.surfaceStyle || 'glass') === 'glass' ? 'active' : ''}">${PFS.escapeHtml(PFS.t('st_surface_glass'))}</button>
              <button data-surf="solid" class="${pr.surfaceStyle === 'solid' ? 'active' : ''}">${PFS.escapeHtml(PFS.t('st_surface_solid'))}</button>
              <button data-surf="flat" class="${pr.surfaceStyle === 'flat' ? 'active' : ''}">${PFS.escapeHtml(PFS.t('st_surface_flat'))}</button>
            </div>
          </div>
          <div class="field">
            <label>${PFS.escapeHtml(PFS.t('st_pattern'))}</label>
            <div class="seg-control">
              <button data-pat="none" class="${pr.bgPattern === 'none' ? 'active' : ''}">${PFS.escapeHtml(PFS.t('st_pat_none'))}</button>
              <button data-pat="grid" class="${(pr.bgPattern || 'grid') === 'grid' ? 'active' : ''}">${PFS.escapeHtml(PFS.t('st_pat_grid'))}</button>
              <button data-pat="dots" class="${pr.bgPattern === 'dots' ? 'active' : ''}">${PFS.escapeHtml(PFS.t('st_pat_dots'))}</button>
              <button data-pat="blueprint" class="${pr.bgPattern === 'blueprint' ? 'active' : ''}">${PFS.escapeHtml(PFS.t('st_pat_blueprint'))}</button>
            </div>
          </div>
          <div class="field" style="margin-top:8px">
            <label>${PFS.escapeHtml(PFS.t('st_wallpaper'))}</label>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-sm" id="st-wp-upload">${ic('upload', 13)} ${PFS.escapeHtml(PFS.t('st_wp_upload'))}</button>
              ${pr.bgImage ? `<button class="btn btn-sm btn-danger" id="st-wp-clear">${ic('trash', 13)} ${PFS.escapeHtml(PFS.t('st_wp_clear'))}</button>` : ''}
            </div>
            ${pr.bgImage ? `
              <div class="grid-2" style="margin-top:8px">
                <div><label style="font-size:0.72rem">${PFS.escapeHtml(PFS.t('st_wp_opacity'))} (${Math.round((pr.bgImageOpacity != null ? pr.bgImageOpacity : 0.16) * 100)}%)</label><input id="st-wp-op" type="range" min="0.04" max="0.5" step="0.02" value="${pr.bgImageOpacity != null ? pr.bgImageOpacity : 0.16}"></div>
                <div><label style="font-size:0.72rem">${PFS.escapeHtml(PFS.t('st_wp_blur'))} (${pr.bgImageBlur != null ? pr.bgImageBlur : 4}px)</label><input id="st-wp-blur" type="range" min="0" max="16" step="1" value="${pr.bgImageBlur != null ? pr.bgImageBlur : 4}"></div>
              </div>` : ''}
          </div>
        </div>

        <div class="card">
          <h3>${ic('type', 16)} ${PFS.escapeHtml(PFS.t('st_typo_title'))}</h3>
          <div class="field">
            <label>${PFS.escapeHtml(PFS.t('st_lang'))}</label>
            <select id="st-lang">
              <option value="it" ${pr.lang === 'it' ? 'selected' : ''}>Italiano (IT)</option>
              <option value="en" ${pr.lang === 'en' ? 'selected' : ''}>English (UK)</option>
            </select>
          </div>
          <div class="field">
            <label>${PFS.escapeHtml(PFS.t('st_font_ui'))}</label>
            <select id="st-font">
              <option value="ui" ${pr.font === 'ui' ? 'selected' : ''}>Segoe UI / Modern Sans</option>
              <option value="serif" ${pr.font === 'serif' ? 'selected' : ''}>Georgia / Classic Serif</option>
              <option value="mono" ${pr.font === 'mono' ? 'selected' : ''}>Cascadia Code / Technical</option>
            </select>
          </div>
          <div class="field">
            <label>${PFS.escapeHtml(PFS.t('st_font_display'))}</label>
            <select id="st-dfont">
              <option value="serif" ${(pr.displayFont || 'serif') === 'serif' ? 'selected' : ''}>Georgia / Classic Serif</option>
              <option value="ui" ${pr.displayFont === 'ui' ? 'selected' : ''}>Segoe UI / Modern Sans</option>
              <option value="mono" ${pr.displayFont === 'mono' ? 'selected' : ''}>Cascadia Code / Technical</option>
            </select>
          </div>
          <div class="field">
            <label>${PFS.escapeHtml(PFS.t('st_scale'))} (<span id="st-sc-val">${Math.round((pr.scale || 1) * 100)}%</span>)</label>
            <input id="st-scale" type="range" min="0.85" max="1.25" step="0.05" value="${pr.scale || 1}">
          </div>
          <div class="field">
            <label>${PFS.escapeHtml(PFS.t('st_radius'))} (<span id="st-rd-val">${pr.radius != null ? pr.radius : 10}px</span>)</label>
            <input id="st-rad" type="range" min="0" max="18" step="1" value="${pr.radius != null ? pr.radius : 10}">
          </div>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;margin-top:10px">
            <input id="st-motion" type="checkbox" ${pr.reduceMotion ? 'checked' : ''}>
            <span>${PFS.escapeHtml(PFS.t('st_reduce_motion'))}</span>
          </label>
        </div>
      </div>

      <div class="card">
        <h3>${ic('save', 16)} ${PFS.escapeHtml(PFS.t('st_presets_title'))}</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-accent btn-sm" id="st-exp-preset">${ic('download', 13)} ${PFS.escapeHtml(PFS.t('st_export_preset'))}</button>
          <button class="btn btn-sm" id="st-imp-preset">${ic('upload', 13)} ${PFS.escapeHtml(PFS.t('st_import_preset'))}</button>
          <div style="flex:1"></div>
          <button class="btn btn-danger btn-sm" id="st-reset-all">${ic('reset', 13)} ${PFS.escapeHtml(PFS.t('st_reset_all'))}</button>
        </div>
      </div>
    `;

    const applyAndSave = () => { PFS.save(); PFS.applyPrefs(); };

    root.querySelectorAll('.theme-swatch').forEach(b => b.onclick = () => {
      pr.theme = b.dataset.theme;
      pr.accent = b.dataset.acc;
      pr.accent2 = '';
      pr.customColors = {};
      applyAndSave();
      window.renderSettingsView(root);
    });

    root.querySelectorAll('[data-istyle]').forEach(b => b.onclick = () => {
      pr.iconStyle = b.dataset.istyle;
      applyAndSave();
      window.renderSettingsView(root);
    });

    const bindColor = (id, key, isCustom) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.oninput = e => {
        if (isCustom) { pr.customColors = pr.customColors || {}; pr.customColors[key] = e.target.value; }
        else pr[key] = e.target.value;
        applyAndSave();
      };
    };
    bindColor('st-acc', 'accent', false);
    bindColor('st-acc2', 'accent2', false);
    bindColor('st-bg0', 'bg0', true);
    bindColor('st-bg1', 'bg1', true);
    bindColor('st-bg2', 'bg2', true);
    bindColor('st-txt', 'text', true);

    document.getElementById('st-reset-colors').onclick = () => {
      pr.customColors = {};
      pr.accent2 = '';
      const th = THEMES.find(t => t.id === pr.theme);
      if (th) pr.accent = th.color;
      applyAndSave();
      window.renderSettingsView(root);
    };

    root.querySelectorAll('[data-spos]').forEach(b => b.onclick = () => { pr.sidebarPos = b.dataset.spos; applyAndSave(); window.renderSettingsView(root); });
    root.querySelectorAll('[data-dens]').forEach(b => b.onclick = () => { pr.density = b.dataset.dens; applyAndSave(); window.renderSettingsView(root); });
    root.querySelectorAll('[data-surf]').forEach(b => b.onclick = () => { pr.surfaceStyle = b.dataset.surf; applyAndSave(); window.renderSettingsView(root); });
    root.querySelectorAll('[data-pat]').forEach(b => b.onclick = () => { pr.bgPattern = b.dataset.pat; applyAndSave(); window.renderSettingsView(root); });

    document.getElementById('st-sw').oninput = e => {
      pr.sidebarWidth = parseInt(e.target.value, 10);
      document.getElementById('st-sw-val').textContent = pr.sidebarWidth + 'px';
      applyAndSave();
    };
    document.getElementById('st-lang').onchange = e => { PFS.setLanguage(e.target.value); };
    document.getElementById('st-font').onchange = e => { pr.font = e.target.value; applyAndSave(); };
    document.getElementById('st-dfont').onchange = e => { pr.displayFont = e.target.value; applyAndSave(); };
    document.getElementById('st-scale').oninput = e => {
      pr.scale = parseFloat(e.target.value);
      document.getElementById('st-sc-val').textContent = Math.round(pr.scale * 100) + '%';
      applyAndSave();
    };
    document.getElementById('st-rad').oninput = e => {
      pr.radius = parseInt(e.target.value, 10);
      document.getElementById('st-rd-val').textContent = pr.radius + 'px';
      applyAndSave();
    };
    document.getElementById('st-motion').onchange = e => { pr.reduceMotion = e.target.checked; applyAndSave(); };

    const wpUp = document.getElementById('st-wp-upload');
    if (wpUp) wpUp.onclick = () => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*';
      inp.onchange = () => {
        const f = inp.files[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = () => { pr.bgImage = rd.result; applyAndSave(); window.renderSettingsView(root); };
        rd.readAsDataURL(f);
      };
      inp.click();
    };
    const wpClr = document.getElementById('st-wp-clear');
    if (wpClr) wpClr.onclick = () => { pr.bgImage = ''; applyAndSave(); window.renderSettingsView(root); };
    const wpOp = document.getElementById('st-wp-op');
    if (wpOp) wpOp.oninput = e => { pr.bgImageOpacity = parseFloat(e.target.value); applyAndSave(); };
    const wpBlur = document.getElementById('st-wp-blur');
    if (wpBlur) wpBlur.oninput = e => { pr.bgImageBlur = parseInt(e.target.value, 10); applyAndSave(); };

    document.getElementById('st-exp-preset').onclick = () => {
      const preset = Object.assign({}, pr);
      const blob = new Blob([JSON.stringify(preset, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `pax_ferrea_theme_${pr.theme || 'custom'}.json`;
      a.click();
      PFS.toast('Theme preset exported!', 'ok');
    };
    document.getElementById('st-imp-preset').onclick = () => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = '.json';
      inp.onchange = async () => {
        if (!inp.files[0]) return;
        try {
          const data = JSON.parse(await inp.files[0].text());
          Object.assign(pr, data);
          applyAndSave();
          window.renderSettingsView(root);
          PFS.toast('Theme preset imported!', 'ok');
        } catch (_) { PFS.toast('Invalid JSON file', 'err'); }
      };
      inp.click();
    };
    document.getElementById('st-reset-all').onclick = () => {
      const keepLang = pr.lang;
      Object.assign(pr, {
        theme: 'imperial-brass', accent: '#d4af63', accent2: '', customColors: {},
        iconStyle: 'hybrid', sidebarWidth: 252, sidebarPos: 'left', sidebarCollapsed: false,
        density: 'comfortable', surfaceStyle: 'glass', bgPattern: 'grid',
        bgImage: '', bgImageOpacity: 0.16, bgImageBlur: 4,
        font: 'ui', displayFont: 'serif', scale: 1, radius: 10, reduceMotion: false,
        lang: keepLang
      });
      applyAndSave();
      window.renderSettingsView(root);
    };
  };

  window.renderUpdatesView = function (root) {
    const up = PFS.latestUpdate;
    const ic = (n, sz) => PFS.icon ? PFS.icon(n, { size: sz || 14 }) : '';
    root.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3>${ic('refresh', 16)} ${PFS.escapeHtml(PFS.t('up_title'))}</h3>
          <p style="color:var(--text-muted)">${PFS.escapeHtml(PFS.t('up_repo'))} <code>RespectFoxy/PaxFerrea-Studio</code><br>${PFS.escapeHtml(PFS.t('up_installed'))} <strong>v${PFS.escapeHtml(PFS.backendStatus.version || '6.0.0')}</strong></p>
          <div style="display:flex;gap:8px;margin-bottom:12px">
            <button class="btn btn-accent" id="up-check">${ic('refresh', 14)} ${PFS.escapeHtml(PFS.t('up_check'))}</button>
            ${up && up.update_available && up.download_url ? `<button class="btn" id="up-install">${ic('download', 14)} ${PFS.escapeHtml(PFS.t('up_install'))} v${PFS.escapeHtml(up.latest_version)}</button>` : ''}
          </div>
          <div id="up-result" class="code-box" style="max-height:200px">${up ? PFS.escapeHtml(JSON.stringify(up, null, 2)) : PFS.escapeHtml(PFS.t('up_idle'))}</div>
          <div style="background:rgba(212,175,99,0.12);border:1px solid rgba(212,175,99,0.45);border-radius:8px;padding:10px;margin-top:12px;font-size:0.78rem;line-height:1.45;color:var(--text)">
            <strong style="color:var(--accent-2)">${ic('shield', 13)} ${PFS.escapeHtml(PFS.t('up_smartscreen_title'))}</strong><br>
            ${PFS.escapeHtml(PFS.t('up_smartscreen_body'))}
          </div>
        </div>
        <div class="card">
          <h3>${ic('info', 16)} ${PFS.escapeHtml(PFS.t('up_credits_title'))}</h3>
          <p style="line-height:1.6"><strong>Pax Ferrea Studio</strong> ${PFS.escapeHtml(PFS.t('up_created_by'))}<br>• <strong>RespectFoxy</strong> — Creative Direction &amp; Design<br>• <strong>AntiGravity</strong> — Software Architecture &amp; Engineering</p>
          <p style="color:var(--text-muted);font-size:0.86rem;line-height:1.55">License: <strong>MIT License</strong> (© 2026 RespectFoxy &amp; AntiGravity).<br><strong>Disclaimer:</strong> ${PFS.escapeHtml(PFS.t('up_disclaimer'))}</p>
        </div>
      </div>
    `;
    document.getElementById('up-check').onclick = async () => {
      const box = document.getElementById('up-result');
      box.textContent = PFS.prefs.lang === 'en' ? 'Connecting to GitHub Releases...' : 'Connessione a GitHub Releases...';
      const res = await fetch('/api/update/check').then(r => r.json());
      PFS.latestUpdate = res;
      if (res.ok && res.update_available) {
        PFS.toast('Update available: v' + res.latest_version, 'ok');
      } else if (res.ok) {
        PFS.toast('You are on the latest version (v' + res.current_version + ')', 'ok');
      } else {
        PFS.toast('Could not contact GitHub: ' + (res.error || ''), 'err');
      }
      window.renderUpdatesView(root);
    };
    const inst = document.getElementById('up-install');
    if (inst) inst.onclick = async () => {
      PFS.toast('Downloading installer v' + up.latest_version + '...');
      await fetch('/api/update/install', { method: 'POST', body: JSON.stringify({ download_url: up.download_url, version: up.latest_version }) });
    };
  };
})();
