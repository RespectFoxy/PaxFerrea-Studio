/* Pax Ferrea Studio — Main App Router, Mod Hub & Command Palette */
(function () {
  const VIEW_TITLES = {
    hub: 'Mod Hub',
    modpack: 'Mod, Launcher & Controllo Errori',
    nation: 'Profilo, Politica & Spiriti',
    spirits: 'Spiriti Nazionali',
    focus: 'Albero dei Focus',
    events: 'Eventi & Decisioni',
    loc: 'Localizzazione (.yml)',
    map: 'Mappa del Mondo (Editor Live)',
    scenario: 'Anno di Inizio & Scenario',
    gui: 'Schermate GUI (.gui)',
    gfx: 'Icon Composer & Sprite',
    settings: 'Temi & Aspetto',
    updates: 'Aggiornamenti & Crediti'
  };

  const SECTION_META = {
    nation:   { label: 'Nazione',        prefixes: ['history/countries/', 'common/characters/', 'common/ideas/', 'common/countries/', 'common/country_tags/', 'localisation/'] },
    spirits:  { label: 'Spiriti',        prefixes: ['common/ideas/', 'history/countries/', 'localisation/'] },
    focus:    { label: 'Focus Tree',     prefixes: ['common/national_focus/', 'localisation/'] },
    events:   { label: 'Eventi/Dec.',    prefixes: ['events/', 'common/decisions/'] },
    loc:      { label: 'Localizzazione', prefixes: ['localisation/'] },
    map:      { label: 'Mappa',          prefixes: ['history/states/', 'map/'] },
    scenario: { label: 'Scenario',       prefixes: ['common/defines/', 'common/bookmarks/', 'localisation/'] },
    gui:      { label: 'GUI (.gui)',     prefixes: ['interface/'] },
    gfx:      { label: 'Icone & Sprite', prefixes: ['gfx/', 'interface/'] },
    modpack:  { label: 'Mod Completa',   prefixes: [''] }
  };

  const SECTION_HELP = {
    nation:   'Modifichi identità, leader, popolarità dei partiti (totale 100%), bandiere (3 formati TGA), spiriti nazionali e parlamento.',
    focus:    'Costruisci l\'albero dei focus col mouse: doppio clic per creare, tasto destro per menu, 🔗 continuo (TUTTI), ┄ tratteggiato (OPPURE), ⇄ esclusivo.',
    events:   'Crei eventi e decisioni nazionali con anteprima in-game e personalizzazione colori. Salva con Ctrl+S.',
    loc:      'Modifichi i testi ufficiali di gioco (.yml UTF-8 con BOM) con anteprima dei colori §G/§R/§Y e icone £....',
    map:      'Modalità Bozza Locale attiva: nessuna modifica tocca Google Drive finché non clicchi 🚀 Applica alla Mod. Ogni modalità modifica solo il proprio livello.',
    scenario: 'Configuri data di inizio/fine partita, bookmark, potenze maggiori e regole base (defines Lua).',
    gui:      'Editor visuale drag & resize per le schermate .gui. Rotellina per zoom 10%–400%, pan libero anche fuori dalla griglia.',
    gfx:      'Componi nuove icone TGA/PNG e sfogli tutti gli sprite grafici della Mod e di HOI4 Vanilla.',
    modpack:  'Controlli struttura cartelle, descriptor.mod, anteprima nel Launcher Paradox ed errori di sintassi.'
  };

  function filterFilesForSection(view) {
    const all = PFS.buildModFilesMap ? PFS.buildModFilesMap() : {};
    const meta = SECTION_META[view];
    if (!meta || view === 'modpack') return all;
    const out = {};
    Object.keys(all).forEach(k => {
      if (meta.prefixes.some(p => k.startsWith(p))) out[k] = all[k];
    });
    return Object.keys(out).length ? out : all;
  }

  function createSectionActionBar(view) {
    const meta = SECTION_META[view];
    if (!meta) return null;
    const bar = document.createElement('div');
    bar.className = 'section-action-bar';
    const secLabel = PFS.t('sec_' + view) || meta.label;
    const secHelp = PFS.t('help_' + view) || SECTION_HELP[view] || '';
    bar.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;width:100%">
        <div class="sab-title">${PFS.moduleIcon ? PFS.moduleIcon(view, 18) : ''} ${PFS.escapeHtml(secLabel)} <span style="font-weight:400;color:var(--text-dim);font-size:0.72rem">${PFS.escapeHtml(PFS.t('sab_shortcuts'))}</span></div>
        <div class="sab-btns">
          <button class="btn btn-sm" id="sab-notes" title="Note Scrivibili & Richieste Modder / AI">${PFS.icon('edit', { size: 13 })} ${PFS.prefs.lang === 'en' ? 'Dev Notes' : 'Note AI'}</button>
          <button class="btn btn-sm" id="sab-undo" title="${PFS.escapeHtml(PFS.t('sab_undo'))} (Ctrl+Z)">${PFS.icon('undo', { size: 13 })} ${PFS.escapeHtml(PFS.t('sab_undo'))}</button>
          <button class="btn btn-sm" id="sab-redo" title="${PFS.escapeHtml(PFS.t('sab_redo'))} (Ctrl+Y)">${PFS.icon('redo', { size: 13 })} ${PFS.escapeHtml(PFS.t('sab_redo'))}</button>
          <button class="btn btn-sm" id="sab-reset" title="${PFS.escapeHtml(PFS.t('sab_reset'))}">${PFS.icon('reset', { size: 13 })} ${PFS.escapeHtml(PFS.t('sab_reset'))}</button>
          <button class="btn btn-sm" id="sab-save" title="${PFS.escapeHtml(PFS.t('sab_save'))} (Ctrl+S)">${PFS.icon('save', { size: 13 })} ${PFS.escapeHtml(PFS.t('sab_save'))}</button>
          <button class="btn btn-sm" id="sab-export">${PFS.icon('export', { size: 13 })} ${PFS.escapeHtml(PFS.t('sab_export'))}</button>
          <button class="btn btn-accent btn-sm" id="sab-apply">${PFS.icon('apply', { size: 13 })} ${PFS.escapeHtml(PFS.t('sab_apply'))}</button>
        </div>
      </div>
      ${secHelp ? `<div style="width:100%;font-size:0.74rem;color:var(--text-muted);padding-top:5px;border-top:1px solid rgba(255,255,255,0.06);display:flex;align-items:center;gap:6px">${PFS.icon('book', { size: 13 })} <span>${PFS.escapeHtml(secHelp)}</span></div>` : ''}
    `;
    bar.querySelector('#sab-notes').onclick = () => PFS.openDevNotesBoard && PFS.openDevNotesBoard();
    bar.querySelector('#sab-undo').onclick = () => PFS.undo && PFS.undo();
    bar.querySelector('#sab-redo').onclick = () => PFS.redo && PFS.redo();
    bar.querySelector('#sab-reset').onclick = () => PFS.resetSection && PFS.resetSection(view);
    setTimeout(() => PFS.updateHistoryButtons && PFS.updateHistoryButtons(), 0);
    bar.querySelector('#sab-save').onclick = () => {
      if (view === 'map') {
        PFS.toast('📝 Modifiche mappa salvate in Bozza locale (clicca 🚀 Applica alla Mod per scrivere su Drive).', 'ok');
        return;
      }
      if (view === 'scenario') {
        const sb = document.getElementById('sc-save');
        if (sb) { sb.click(); return; }
      }
      if (view === 'gui') {
        const b = document.getElementById('ge-save');
        if (b) { b.click(); return; }
        PFS.toast('Apri prima una schermata .gui da modificare.', 'err'); return;
      }
      if (view === 'loc') {
        const b = document.getElementById('loc-save-real');
        if (b) { b.click(); return; }
      }
      if (view === 'modpack') {
        const b = document.getElementById('mp-save-desc');
        if (b) { b.click(); return; }
      }
      PFS.save();
      if (PFS.collab) PFS.collab.pushState('Salvato: ' + meta.label);
      PFS.toast(`✓ ${meta.label} salvata!`, 'ok');
    };
    bar.querySelector('#sab-export').onclick = async () => {
      const files = filterFilesForSection(view);
      const res = await fetch('/api/export/mod-zip', {
        method: 'POST',
        body: JSON.stringify({ mod_name: `${PFS.project.name || 'mod'}_${view}`, files })
      }).then(r => r.json()).catch(() => ({ ok: false, error: 'Errore di rete' }));
      if (res.ok) PFS.toast(`📦 Esportato ${meta.label}: ${res.path}`, 'ok');
      else PFS.toast(res.error || 'Errore esportazione', 'err');
    };
    bar.querySelector('#sab-apply').onclick = async () => {
      if (view === 'map') {
        const ab = document.getElementById('map-draft-apply');
        if (ab) { ab.click(); return; }
        const r = await fetch('/api/map/apply', { method: 'POST', body: '{}' }).then(x => x.json());
        if (r && r.ok) PFS.toast(`🚀 Applicati ${r.written} file mappa alla Mod!`, 'ok');
        else PFS.toast((r && r.error) || 'Nessuna modifica mappa da applicare.', 'ok');
        return;
      }
      if (view === 'scenario') {
        const sb = document.getElementById('sc-save');
        if (sb) { sb.click(); return; }
      }
      if (view === 'gui') {
        const b = document.getElementById('ge-save');
        if (b) { b.click(); return; }
        PFS.toast('Apri prima una schermata .gui da applicare.', 'err'); return;
      }
      if (view === 'loc') {
        const b = document.getElementById('loc-save-real');
        if (b) { b.click(); return; }
      }
      if (view === 'modpack') {
        openApplyPlanModal(); return;
      }
      if (!PFS.backendStatus.mod_path) return PFS.toast('Seleziona o crea prima una Mod nel Mod Hub!', 'err');
      const files = filterFilesForSection(view);
      const res = await fetch('/api/mod/apply', {
        method: 'POST',
        body: JSON.stringify({ files })
      }).then(r => r.json()).catch(() => ({ ok: false, error: 'Errore di rete' }));
      if (res.ok) {
        if (!PFS.sessionCreatedFiles) PFS.sessionCreatedFiles = new Set();
        Object.keys(files).forEach(k => PFS.sessionCreatedFiles.add(k));
        PFS.toast(`🚀 Applicati ${res.written} file di ${meta.label} alla Mod!`, 'ok');
      } else {
        PFS.toast(res.error || 'Errore applicazione alla Mod', 'err');
      }
    };
    return bar;
  }

  function navigate(view) {
    PFS.currentView = view;
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    document.getElementById('view-title').textContent = PFS.t('title_' + view) || VIEW_TITLES[view] || view;
    const vp = document.getElementById('viewport');
    vp.innerHTML = '';
    const bar = createSectionActionBar(view);
    let target = vp;
    if (bar) {
      vp.appendChild(bar);
      target = document.createElement('div');
      target.id = 'view-body';
      vp.appendChild(target);
    }
    if (view === 'hub') renderHub(target);
    else if (view === 'modpack') window.renderModPackView(target);
    else if (view === 'nation') window.renderNationView(target);
    else if (view === 'spirits') window.renderSpiritsView(target);
    else if (view === 'focus') window.renderFocusView(target);
    else if (view === 'events') window.renderEventsView(target);
    else if (view === 'loc') window.renderLocView(target);
    else if (view === 'map') window.renderMapView(target);
    else if (view === 'scenario') window.renderScenarioView(target);
    else if (view === 'gui') window.renderGuiView(target);
    else if (view === 'gfx') window.renderGfxView(target);
    else if (view === 'settings') window.renderSettingsView(target);
    else if (view === 'updates') window.renderUpdatesView(target);
  }

  window.openNationPicker = async function () {
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    let tab = 'mod';
    modal.innerHTML = `
      <div class="modal-card" style="width:min(820px,95vw)">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0;color:var(--accent-2)">${PFS.escapeHtml(PFS.t('np_title'))}</h3>
          <button class="icon-btn" id="np-close">${PFS.icon('close', { size: 15 })}</button>
        </div>
        <div class="subtabs" style="margin-bottom:10px">
          <button class="subtab active" data-nt="mod">${PFS.icon('hub', { size: 13 })} ${PFS.escapeHtml(PFS.t('np_tab_mod'))}</button>
          <button class="subtab" data-nt="vanilla">${PFS.icon('shield', { size: 13 })} ${PFS.escapeHtml(PFS.t('np_tab_vanilla'))}</button>
          <button class="subtab" data-nt="new">${PFS.icon('plus', { size: 13 })} ${PFS.escapeHtml(PFS.t('np_tab_new'))}</button>
        </div>
        <div id="np-banner" style="font-size:0.8rem;color:var(--text-muted);margin-bottom:8px"></div>
        <div id="np-search-row" style="display:flex;gap:8px;margin-bottom:10px">
          <input id="np-q" type="text" placeholder="${PFS.escapeHtml(PFS.t('np_search'))}" style="flex:1">
        </div>
        <div id="np-body" class="nation-grid">${PFS.prefs.lang === 'en' ? 'Loading...' : 'Caricamento...'}</div>
      </div>
    `;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector('#np-close').onclick = close;
    modal.onclick = e => { if (e.target === modal) close(); };

    const res = await fetch('/api/mod/nations').then(r => r.json()).catch(() => ({ ok: false, mod_nations: [], vanilla_nations: [] }));
    const modList = (res && res.mod_nations) ? res.mod_nations : [];
    const vanList = (res && res.vanilla_nations) ? res.vanilla_nations : [];
    if (!res.has_mod || (!modList.length && vanList.length)) tab = 'vanilla';

    const draw = () => {
      modal.querySelectorAll('[data-nt]').forEach(b => b.classList.toggle('active', b.dataset.nt === tab));
      const banner = modal.querySelector('#np-banner');
      const srow = modal.querySelector('#np-search-row');
      const body = modal.querySelector('#np-body');

      if (tab === 'new') {
        srow.style.display = 'none';
        banner.textContent = 'Crea una nazione completamente nuova: verranno generati TAG, colore, history, spiriti, focus e localizzazione in ordine nella tua mod.';
        body.className = '';
        body.innerHTML = `
          <div class="grid-2" style="margin-bottom:10px">
            <div class="field"><label>TAG (3 lettere)</label><input id="nn-tag" type="text" maxlength="3" placeholder="es. RME"></div>
            <div class="field"><label>Nome Nazione</label><input id="nn-name" type="text" placeholder="es. Roman Empire"></div>
            <div class="field"><label>Capitale (ID Stato)</label><input id="nn-cap" type="number" value="2"></div>
            <div class="field"><label>Colore Mappa</label><input id="nn-col" type="color" value="#a82c2c"></div>
          </div>
          <button class="btn btn-accent" id="nn-create">${PFS.icon('plus', { size: 14 })} ${PFS.escapeHtml(PFS.t('np_create_btn'))}</button>
        `;
        body.querySelector('#nn-create').onclick = () => {
          const tag = (body.querySelector('#nn-tag').value || '').trim().toUpperCase().slice(0, 3);
          const name = (body.querySelector('#nn-name').value || tag).trim();
          if (!tag || tag.length < 3) return PFS.toast('Inserisci un TAG di 3 lettere.', 'err');
          PFS.switchToNationBundle({
            tag: tag, name: name, origin: 'new',
            capital: parseInt(body.querySelector('#nn-cap').value, 10) || 1,
            color: body.querySelector('#nn-col').value || '#a82c2c',
            _forceReload: true
          });
          close(); navigate(PFS.currentView);
          PFS.toast(`Creata nuova nazione [${tag}] ${name}`, 'ok');
        };
        return;
      }

      srow.style.display = 'flex';
      body.className = 'nation-grid';
      const isMod = (tab === 'mod');
      banner.innerHTML = isMod
        ? `Solo le nazioni consentite e presenti nella Mod attiva (${modList.length} trovate).`
        : `<strong>Modalità Override Sicuro:</strong> i file di HOI4 Vanilla NON vengono mai toccati. Le modifiche vengono generate nella tua Mod riutilizzando la base Vanilla.${res.replaces_countries ? ' <em>(Nota: questa mod usa replace_path sulle nazioni)</em>' : ''}`;
      const q = (modal.querySelector('#np-q').value || '').toLowerCase();
      const src = isMod ? modList : vanList;
      const list = src.filter(n => !q || n.tag.toLowerCase().includes(q) || (n.name || '').toLowerCase().includes(q));
      if (!list.length) {
        body.innerHTML = `<p style="color:var(--text-dim);grid-column:1/-1">${isMod ? 'Nessuna nazione trovata nella Mod attiva.' : 'Nessuna nazione Vanilla trovata.'}</p>`;
        return;
      }
      body.innerHTML = list.slice(0, 140).map(n => `
        <button class="nation-tile" data-tag="${PFS.escapeHtml(n.tag)}" data-src="${isMod ? 'mod' : 'vanilla'}">
          <span class="ns-flag">${n.flag_url ? `<img src="${n.flag_url}" loading="lazy">` : PFS.escapeHtml(n.tag)}</span>
          <div><strong>${PFS.escapeHtml(n.name)}</strong><small>${PFS.escapeHtml(n.tag)}${n.overridden_in_mod ? ' · override' : ''}</small></div>
        </button>
      `).join('');
      body.querySelectorAll('.nation-tile').forEach(b => {
        b.onclick = async () => {
          PFS.toast(`Caricamento ${b.dataset.tag} (${b.dataset.src})...`);
          const det = await fetch(`/api/mod/nation-detail?tag=${encodeURIComponent(b.dataset.tag)}&source=${b.dataset.src}`).then(r => r.json());
          if (det && det.ok) {
            det._forceReload = true;
            PFS.switchToNationBundle(det);
            close(); navigate(PFS.currentView);
            PFS.toast(`Caricata [${det.tag}] ${det.name} (${det.origin === 'vanilla_override' ? 'Override Vanilla' : 'Mod'})`, 'ok');
          }
        };
      });
    };

    modal.querySelectorAll('[data-nt]').forEach(b => b.onclick = () => { tab = b.dataset.nt; draw(); });
    modal.querySelector('#np-q').oninput = draw;
    draw();
  };

  function openApplyPlanModal() {
    if (!PFS.backendStatus.mod_path) return PFS.toast('Seleziona o crea prima una Mod nel Mod Hub!', 'err');
    const plan = PFS.buildOrderedModPlan();
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="width:min(820px,95vw)">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0;color:var(--accent-2)">${PFS.escapeHtml(PFS.t('ap_title'))} (${plan.length})</h3>
          <button class="icon-btn" id="ap-close">${PFS.icon('close', { size: 15 })}</button>
        </div>
        <p style="font-size:0.8rem;color:var(--text-muted);margin:0 0 10px">${PFS.escapeHtml(PFS.t('ap_desc'))}</p>
        <div id="ap-list" style="max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;margin-bottom:10px">
          ${plan.map((f, i) => `
            <button class="cmd-item ap-item" data-i="${i}">
              <span><strong>${f.order}.</strong> <code>${PFS.escapeHtml(f.path)}</code></span>
              <span class="pill pill-subtle">${f.badge}</span>
            </button>
          `).join('')}
        </div>
        <div id="ap-prev" class="code-box" style="max-height:170px">${plan[0] ? PFS.escapeHtml(plan[0].content) : ''}</div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;flex-wrap:wrap">
          <button class="btn" id="ap-ai-md">${PFS.icon('robot', { size: 14 })} ${PFS.escapeHtml(PFS.t('ap_ai_guide'))}</button>
          <div style="flex:1"></div>
          <button class="btn" id="ap-cancel">${PFS.escapeHtml(PFS.t('ap_cancel'))}</button>
          <button class="btn btn-accent" id="ap-write">${PFS.icon('check', { size: 14 })} ${PFS.escapeHtml(PFS.t('ap_write'))} (${plan.length})</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector('#ap-close').onclick = close;
    modal.querySelector('#ap-cancel').onclick = close;
    modal.querySelector('#ap-ai-md').onclick = () => PFS.downloadAiModderGuide();
    modal.querySelectorAll('.ap-item').forEach(b => b.onclick = () => { modal.querySelector('#ap-prev').textContent = plan[b.dataset.i].content; });
    modal.querySelector('#ap-write').onclick = async () => {
      const files = {};
      plan.forEach(f => { files[f.path] = f.content; });
      const res = await fetch('/api/mod/apply', { method: 'POST', body: JSON.stringify({ files: files }) }).then(r => r.json());
      if (res.ok) { PFS.toast(`Scritti ${res.written} file in ordine nella Mod!`, 'ok'); close(); }
      else PFS.toast(res.error || 'Errore scrittura', 'err');
    };
  }

  function openCreateModModal(onDone) {
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="width:min(520px,94vw)">
        <h3 style="margin:0 0 10px;color:var(--accent-2)">${PFS.escapeHtml(PFS.t('cm_title'))}</h3>
        <div class="field"><label>${PFS.escapeHtml(PFS.t('cm_name'))}</label><input id="cm-name" type="text" placeholder="e.g. My Grand Mod"></div>
        <div class="field"><label>${PFS.escapeHtml(PFS.t('cm_slug'))}</label><input id="cm-slug" type="text" placeholder="e.g. my_grand_mod"></div>
        <div class="field"><label>${PFS.escapeHtml(PFS.t('cm_ver'))}</label><input id="cm-ver" type="text" value="1.20.*"></div>
        <label style="display:flex;gap:8px;align-items:center;font-size:0.82rem;margin:8px 0 14px">
          <input type="checkbox" id="cm-rep"> ${PFS.escapeHtml(PFS.t('cm_replace'))}
        </label>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button class="btn" id="cm-cancel">${PFS.escapeHtml(PFS.t('ap_cancel'))}</button>
          <button class="btn btn-accent" id="cm-go">${PFS.icon('plus', { size: 14 })} ${PFS.escapeHtml(PFS.t('cm_create'))}</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector('#cm-cancel').onclick = close;
    modal.querySelector('#cm-go').onclick = async () => {
      const name = (modal.querySelector('#cm-name').value || 'My HOI4 Mod').trim();
      const slug = (modal.querySelector('#cm-slug').value || name.toLowerCase().replace(/[^a-z0-9]+/g, '_')).trim();
      const ver = (modal.querySelector('#cm-ver').value || '1.20.*').trim();
      const rep = modal.querySelector('#cm-rep').checked;
      const res = await fetch('/api/mod/create', { method: 'POST', body: JSON.stringify({ name: name, slug: slug, supported_version: ver, replace_countries: rep }) }).then(r => r.json());
      if (res.ok) {
        PFS.backendStatus.mod_path = res.mod_path;
        PFS.toast('Nuova Mod creata: ' + res.mod_path, 'ok');
        close(); if (onDone) onDone();
      } else PFS.toast(res.error || 'Errore creazione mod', 'err');
    };
  }

  function renderHub(root) {
    const s = PFS.backendStatus;
    const p = PFS.project;
    const ic = (n, sz) => PFS.icon(n, { size: sz || 14 });
    const modCard = (go, key, subKey) => `
      <button class="quick-mod-btn" data-go="${go}">
        <span class="quick-mod-ico">${PFS.moduleIcon(key, 22)}</span>
        <span class="quick-mod-txt">
          <strong>${PFS.escapeHtml(PFS.t('nav_' + key))}</strong>
          <small>${PFS.escapeHtml(PFS.t(subKey))}</small>
        </span>
      </button>
    `;
    root.innerHTML = `
      <div class="hero">
        <div>
          <h2>Pax Ferrea Studio</h2>
          <p>${PFS.escapeHtml(PFS.t('hub_hero_desc'))}</p>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;min-width:225px">
          <button class="btn btn-accent" id="hub-apply-mod">${ic('apply')} ${PFS.escapeHtml(PFS.t('hub_apply_plan'))}</button>
          <button class="btn" id="hub-create-mod">${ic('plus')} ${PFS.escapeHtml(PFS.t('hub_create_mod'))}</button>
          <button class="btn" id="hub-exp-zip">${ic('export')} ${PFS.escapeHtml(PFS.t('hub_export_zip'))}</button>
          <button class="btn" id="hub-exp-json">${ic('save')} ${PFS.escapeHtml(PFS.t('hub_export_json'))}</button>
        </div>
      </div>

      <div class="grid-4" style="margin-bottom:16px">
        <div class="stat-card"><div><div class="stat-val">${(p.focuses || []).length}</div><div class="stat-lbl">${PFS.escapeHtml(PFS.t('hub_stat_focus'))}</div></div><span class="stat-ico">${PFS.moduleIcon('focus', 20)}</span></div>
        <div class="stat-card"><div><div class="stat-val">${(p.events || []).length}</div><div class="stat-lbl">${PFS.escapeHtml(PFS.t('hub_stat_events'))}</div></div><span class="stat-ico">${PFS.moduleIcon('events', 20)}</span></div>
        <div class="stat-card"><div><div class="stat-val">${(p.decisions || []).length}</div><div class="stat-lbl">${PFS.escapeHtml(PFS.t('hub_stat_decisions'))}</div></div><span class="stat-ico">${ic('scale', 18)}</span></div>
        <div class="stat-card"><div><div class="stat-val">${(p.localisation || []).length}</div><div class="stat-lbl">${PFS.escapeHtml(PFS.t('hub_stat_loc'))}</div></div><span class="stat-ico">${PFS.moduleIcon('loc', 20)}</span></div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3>${PFS.escapeHtml(PFS.t('hub_folders_title'))}</h3>
          <div class="field">
            <label>${PFS.escapeHtml(PFS.t('hub_mod_folder'))}</label>
            <div style="display:flex;gap:8px">
              <input id="hub-mod-path" type="text" value="${PFS.escapeHtml(s.mod_path || '')}" placeholder="${PFS.escapeHtml(PFS.t('hub_mod_placeholder'))}">
              <button class="btn btn-sm" id="hub-pick-mod">${PFS.escapeHtml(PFS.t('hub_browse'))}</button>
            </div>
          </div>
          <div class="field">
            <label>${PFS.escapeHtml(PFS.t('hub_van_folder'))}</label>
            <div style="display:flex;gap:8px">
              <input id="hub-van-path" type="text" value="${PFS.escapeHtml(s.vanilla_path || '')}" placeholder="${PFS.escapeHtml(PFS.t('hub_van_placeholder'))}">
              <button class="btn btn-sm" id="hub-pick-van">${PFS.escapeHtml(PFS.t('hub_browse'))}</button>
            </div>
          </div>
          <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
            <button class="btn btn-accent btn-sm" id="hub-scan">${ic('search', 13)} ${PFS.escapeHtml(PFS.t('hub_scan'))}</button>
            <button class="btn btn-sm" id="hub-imp-json">${ic('folder_open', 13)} ${PFS.escapeHtml(PFS.t('hub_import_json'))}</button>
            <button class="btn btn-sm" id="hub-reset-demo">${ic('reset', 13)} ${PFS.escapeHtml(PFS.t('hub_reset_demo'))}</button>
          </div>
          <div id="hub-scan-out" style="margin-top:12px"></div>
          <div class="pf-dropzone" id="hub-dropzone" style="margin-top:12px">
            ${ic('upload', 18)}<br>
            <strong>${PFS.prefs.lang === 'en' ? 'Drag & Drop a Single File Here (or click to browse)' : 'Trascina qui un Singolo File (o clicca per sceglierlo dal PC)'}</strong><br>
            <small>${PFS.prefs.lang === 'en' ? 'Focus (.txt) · National Spirits (.txt) · Localisation (.yml) · Project/Theme (.json) · Image (.png/.jpg)' : 'Focus (.txt) · Spiriti Nazionali (.txt) · Localizzazione (.yml) · Progetto/Tema (.json) · Immagine (.png/.jpg)'}</small>
          </div>
        </div>

        <div class="card">
          <h3>${PFS.escapeHtml(PFS.t('hub_quick_title'))}</h3>
          <div class="grid-2">
            ${modCard('focus', 'focus', 'hub_q_focus_sub')}
            ${modCard('gfx', 'gfx', 'hub_q_gfx_sub')}
            ${modCard('nation', 'nation', 'hub_q_nation_sub')}
            ${modCard('events', 'events', 'hub_q_events_sub')}
            ${modCard('loc', 'loc', 'hub_q_loc_sub')}
            ${modCard('settings', 'settings', 'hub_q_settings_sub')}
          </div>
        </div>
      </div>
    `;

    root.querySelectorAll('[data-go]').forEach(b => b.onclick = () => navigate(b.dataset.go));
    document.getElementById('hub-create-mod').onclick = () => openCreateModModal(() => renderHub(root));
    document.getElementById('hub-exp-json').onclick = () => PFS.exportProjectJson();
    document.getElementById('hub-apply-mod').onclick = () => openApplyPlanModal();
    document.getElementById('hub-exp-zip').onclick = async () => {
      const files = PFS.buildModFilesMap();
      const res = await fetch('/api/export/mod-zip', {
        method: 'POST',
        body: JSON.stringify({ mod_name: p.name, files: files })
      }).then(r => r.json());
      if (res.ok) PFS.toast(`Mod esportata (${res.count} file): ${res.path}`, 'ok');
      else PFS.toast(res.error || 'Errore export', 'err');
    };
    document.getElementById('hub-pick-mod').onclick = async () => {
      const r = await fetch('/api/pick-folder', { method: 'POST', body: JSON.stringify({ title: 'Seleziona cartella Mod' }) }).then(x => x.json());
      if (!r.ok) return;
      s.mod_path = r.path;
      await fetch('/api/project/set-paths', { method: 'POST', body: JSON.stringify({ mod_path: s.mod_path, vanilla_path: s.vanilla_path }) });
      renderHub(root);
    };
    document.getElementById('hub-pick-van').onclick = async () => {
      const r = await fetch('/api/pick-folder', { method: 'POST', body: JSON.stringify({ title: 'Seleziona cartella HOI4 Vanilla' }) }).then(x => x.json());
      if (!r.ok) return;
      s.vanilla_path = r.path;
      await fetch('/api/project/set-paths', { method: 'POST', body: JSON.stringify({ mod_path: s.mod_path, vanilla_path: s.vanilla_path }) });
      renderHub(root);
    };
    document.getElementById('hub-scan').onclick = async () => {
      const out = document.getElementById('hub-scan-out');
      out.innerHTML = 'Scansione in corso...';
      const r = await fetch('/api/mod/scan').then(x => x.json());
      if (!r.ok) { out.innerHTML = `<span class="pill pill-warn">${PFS.escapeHtml(r.error)}</span>`; return; }
      out.innerHTML = `
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">
          <span class="pill pill-subtle">${r.txt_count} .txt</span>
          <span class="pill pill-subtle">${r.gui_count} .gui</span>
          <span class="pill pill-subtle">${r.gfx_count} .gfx</span>
          <span class="pill pill-subtle">${r.yml_count} .yml</span>
          <span class="pill ${r.issues_count===0?'pill-ok':'pill-warn'}">${r.issues_count} avvisi</span>
        </div>
        ${r.issues && r.issues.length ? `<div class="code-box" style="max-height:120px">${PFS.escapeHtml(r.issues.join('\n'))}</div>` : ''}
      `;
    };
    document.getElementById('hub-imp-json').onclick = () => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = '.json';
      inp.onchange = async () => {
        if (!inp.files[0]) return;
        const txt = await inp.files[0].text();
        try {
          PFS.project = JSON.parse(txt);
          PFS.save(); PFS.applyPrefs(); renderHub(root);
          PFS.toast('Progetto importato!', 'ok');
        } catch (e) { PFS.toast('File JSON non valido', 'err'); }
      };
      inp.click();
    };
    document.getElementById('hub-reset-demo').onclick = () => {
      PFS.resetDemo(); PFS.applyPrefs(); renderHub(root); PFS.toast('Progetto Demo ripristinato');
    };
    const hdz = document.getElementById('hub-dropzone');
    if (hdz) hdz.onclick = () => {
      if (PFS.pickSingleFileFromPc) PFS.pickSingleFileFromPc('.txt,.yml,.yaml,.json,.png,.jpg,.jpeg,.webp', f => PFS.importSingleFile && PFS.importSingleFile(f));
    };
  }

  function openCmdPalette() {
    const modal = document.getElementById('cmd-modal');
    const inp = document.getElementById('cmd-input');
    const list = document.getElementById('cmd-list');
    const cmds = Object.keys(VIEW_TITLES).map(k => ({ label: 'Vai a: ' + VIEW_TITLES[k], run: () => navigate(k) }))
      .concat([
        { label: 'Avvia Guida Interattiva', run: () => window.startTour() },
        { label: 'Esporta Progetto (.pfstudio.json)', run: () => PFS.exportProjectJson() },
        { label: 'Modalità Semplice', run: () => { PFS.prefs.mode = 'simple'; PFS.save(); PFS.applyPrefs(); navigate(PFS.currentView); } },
        { label: 'Modalità Avanzata', run: () => { PFS.prefs.mode = 'advanced'; PFS.save(); PFS.applyPrefs(); navigate(PFS.currentView); } }
      ]);
    const render = () => {
      const q = (inp.value || '').toLowerCase();
      list.innerHTML = cmds.filter(c => c.label.toLowerCase().includes(q)).map((c, i) => `<button class="cmd-item" data-i="${i}">${PFS.escapeHtml(c.label)}</button>`).join('');
      const filtered = cmds.filter(c => c.label.toLowerCase().includes(q));
      list.querySelectorAll('.cmd-item').forEach((b, i) => b.onclick = () => { modal.classList.add('hidden'); filtered[i].run(); });
    };
    inp.value = '';
    modal.classList.remove('hidden');
    inp.focus();
    inp.oninput = render;
    render();
  }

  document.addEventListener('DOMContentLoaded', async () => {
    PFS.applyPrefs();

    document.querySelectorAll('.nav-item').forEach(b => b.onclick = () => navigate(b.dataset.view));
    document.getElementById('btn-collapse-sidebar').onclick = () => {
      const appEl = document.getElementById('app');
      appEl.classList.toggle('collapsed');
      PFS.prefs.sidebarCollapsed = appEl.classList.contains('collapsed');
      PFS.save();
      if (PFS.syncShellIcons) PFS.syncShellIcons();
    };
    const modeBtn = document.getElementById('btn-mode-toggle');
    const syncModeBtn = () => {
      if (!modeBtn) return;
      const isAdv = PFS.prefs.mode === 'advanced';
      modeBtn.innerHTML = `${PFS.icon(isAdv ? 'mode_adv' : 'mode_simple', { size: 14 })} <span>${PFS.escapeHtml(PFS.t(isAdv ? 'mode_adv' : 'mode_simple'))}</span>`;
      modeBtn.classList.toggle('btn-accent', isAdv);
    };
    syncModeBtn();
    if (modeBtn) modeBtn.onclick = () => {
      PFS.prefs.mode = PFS.prefs.mode === 'advanced' ? 'simple' : 'advanced';
      PFS.save();
      syncModeBtn();
      navigate(PFS.currentView);
      PFS.toast(PFS.prefs.mode === 'advanced' ? 'Modalità Avanzata attiva (codice e campi tecnici visibili).' : 'Modalità Semplice attiva (solo controlli visuali).', 'ok');
    };
    document.getElementById('btn-active-nation').onclick = () => window.openNationPicker();
    document.getElementById('btn-topbar-nation').onclick = () => window.openNationPicker();
    document.getElementById('btn-topbar-export').onclick = () => openApplyPlanModal();
    document.getElementById('btn-guide-drawer').onclick = () => window.openGuideForView(PFS.currentView);
    document.getElementById('btn-close-guide').onclick = () => document.getElementById('guide-drawer').classList.remove('open');
    document.getElementById('btn-start-tour').onclick = () => window.startTour();
    document.getElementById('btn-cmd-palette').onclick = openCmdPalette;
    document.getElementById('cmd-modal').onclick = e => { if (e.target.id === 'cmd-modal') e.target.classList.add('hidden'); };
    document.getElementById('btn-update-badge').onclick = () => navigate('updates');

    document.addEventListener('keydown', e => {
      if (e.ctrlKey && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmdPalette(); }
      if (e.key === 'Escape') {
        document.getElementById('cmd-modal').classList.add('hidden');
        document.getElementById('guide-drawer').classList.remove('open');
      }
    });

    try {
      const status = await fetch('/api/status').then(r => r.json());
      if (status && status.ok) PFS.backendStatus = status;
    } catch (e) {}

    // Automatic periodic update check (4.5s after launch + every 5 minutes)
    const showUpdatePopup = (up) => {
      if (document.getElementById('pf-update-popup')) return;
      const m = document.createElement('div');
      m.id = 'pf-update-popup';
      m.className = 'modal-backdrop';
      m.innerHTML = `
        <div class="modal-card" style="width:min(520px,94vw)">
          <h3 style="margin:0 0 8px;color:var(--accent-2)">🚀 Nuovo Aggiornamento Disponibile: v${PFS.escapeHtml(up.latest_version)}</h3>
          <p style="font-size:0.84rem;color:var(--text-muted);margin:0 0 10px">Versione attuale: <strong>v${PFS.escapeHtml(up.current_version || '')}</strong></p>
          ${up.notes ? `<div class="code-box" style="max-height:160px;white-space:pre-wrap;margin-bottom:12px">${PFS.escapeHtml(up.notes)}</div>` : ''}
          <div style="background:rgba(212,175,99,0.12);border:1px solid rgba(212,175,99,0.45);border-radius:8px;padding:10px;margin-bottom:12px;font-size:0.78rem;line-height:1.45;color:var(--text)">
            <strong style="color:#f3deb0">🛡️ Nota su Windows SmartScreen (prima dell'avvio):</strong><br>
            Se Windows mostra la schermata blu <em>«PC protetto da Windows»</em>, è normale perché Pax Ferrea Studio è un'app indipendente open-source (MIT) senza certificato commerciale a pagamento.<br>
            <strong>Come procedere:</strong> clicca <strong>«Ulteriori informazioni»</strong> → <strong>«Esegui comunque»</strong>.
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px">
            <button class="btn btn-sm" id="pf-up-later">Più tardi</button>
            <button class="btn btn-accent btn-sm" id="pf-up-now">⬇️ Aggiorna Ora</button>
          </div>
        </div>`;
      document.body.appendChild(m);
      m.querySelector('#pf-up-later').onclick = () => {
        try { sessionStorage.setItem('pf_dismissed_ver', up.latest_version); } catch (_) {}
        m.remove();
      };
      m.querySelector('#pf-up-now').onclick = async () => {
        PFS.toast('Download aggiornamento v' + up.latest_version + '...', 'ok');
        await fetch('/api/update/install', {
          method: 'POST',
          body: JSON.stringify({ download_url: up.download_url, version: up.latest_version })
        });
        m.remove();
      };
    };
    const checkAutoUpdate = async () => {
      try {
        const res = await fetch('/api/update/check').then(r => r.json());
        if (res && res.ok && res.update_available) {
          PFS.latestUpdate = res;
          const b = document.getElementById('btn-update-badge');
          const t = document.getElementById('update-badge-txt');
          if (b && t) { b.classList.remove('hidden'); t.textContent = 'v' + res.latest_version; }
          let dismissed = '';
          try { dismissed = sessionStorage.getItem('pf_dismissed_ver') || ''; } catch (_) {}
          if (dismissed !== res.latest_version) {
            PFS.toast('🚀 Nuova versione v' + res.latest_version + ' disponibile!', 'ok');
            showUpdatePopup(res);
          }
        }
      } catch (_) {}
    };
    setTimeout(checkAutoUpdate, 4500);
    setInterval(checkAutoUpdate, 5 * 60 * 1000);

    navigate('hub');
  });
})();
