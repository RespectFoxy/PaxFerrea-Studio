/* Pax Ferrea Studio — Main App Router, Mod Hub & Command Palette */
(function () {
  const VIEW_TITLES = {
    hub: 'Mod Hub',
    focus: 'Focus Studio',
    gfx: 'GFX & GUI Studio',
    nation: 'Nazione & Parlamento',
    events: 'Eventi & Decisioni',
    loc: 'Localizzazione',
    settings: 'Temi & Accessibilità',
    updates: 'Aggiornamenti & Crediti'
  };

  function navigate(view) {
    PFS.currentView = view;
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    document.getElementById('view-title').textContent = VIEW_TITLES[view] || view;
    const vp = document.getElementById('viewport');
    vp.innerHTML = '';
    if (view === 'hub') renderHub(vp);
    else if (view === 'focus') window.renderFocusView(vp);
    else if (view === 'gfx') window.renderGfxView(vp);
    else if (view === 'nation') window.renderNationView(vp);
    else if (view === 'events') window.renderEventsView(vp);
    else if (view === 'loc') window.renderLocView(vp);
    else if (view === 'settings') window.renderSettingsView(vp);
    else if (view === 'updates') window.renderUpdatesView(vp);
  }

  function renderHub(root) {
    const s = PFS.backendStatus;
    const p = PFS.project;
    root.innerHTML = `
      <div class="hero">
        <div>
          <h2>Pax Ferrea Studio</h2>
          <p>Suite unificata e standalone per il modding completo di <strong>Hearts of Iron IV</strong>. Anteprime live, zero dipendenze esterne, temi personalizzabili e aggiornamenti automatici via GitHub. Creata da <strong>RespectFoxy</strong> &amp; <strong>AntiGravity</strong>.</p>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;min-width:220px">
          <button class="btn btn-accent" id="hub-apply-mod">🛠 Applica alla Mod (Backup)</button>
          <button class="btn" id="hub-exp-zip">📦 Esporta Mod (.zip)</button>
          <button class="btn" id="hub-exp-json">💾 Esporta Progetto (.json)</button>
        </div>
      </div>

      <div class="grid-4" style="margin-bottom:16px">
        <div class="stat-card"><div class="stat-val">${(p.focuses || []).length}</div><div class="stat-lbl">Focus nel progetto</div></div>
        <div class="stat-card"><div class="stat-val">${(p.events || []).length}</div><div class="stat-lbl">Eventi attivi</div></div>
        <div class="stat-card"><div class="stat-val">${(p.decisions || []).length}</div><div class="stat-lbl">Decisioni</div></div>
        <div class="stat-card"><div class="stat-val">${(p.localisation || []).length}</div><div class="stat-lbl">Chiavi .yml</div></div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3>Cartelle Mod &amp; Vanilla (Sola Lettura)</h3>
          <div class="field">
            <label>Cartella Mod Attiva</label>
            <div style="display:flex;gap:8px">
              <input id="hub-mod-path" type="text" value="${PFS.escapeHtml(s.mod_path || '')}" placeholder="Seleziona la cartella della tua mod...">
              <button class="btn btn-sm" id="hub-pick-mod">Sfoglia</button>
            </div>
          </div>
          <div class="field">
            <label>Cartella HOI4 Vanilla (protetta in sola lettura)</label>
            <div style="display:flex;gap:8px">
              <input id="hub-van-path" type="text" value="${PFS.escapeHtml(s.vanilla_path || '')}" placeholder="Rilevata automaticamente se presente...">
              <button class="btn btn-sm" id="hub-pick-van">Sfoglia</button>
            </div>
          </div>
          <div style="display:flex;gap:8px;margin-top:8px">
            <button class="btn btn-accent btn-sm" id="hub-scan">🔍 Scansiona Salute Mod</button>
            <button class="btn btn-sm" id="hub-imp-json">📂 Importa .pfstudio.json</button>
            <button class="btn btn-sm" id="hub-reset-demo">↺ Ripristina Demo</button>
          </div>
          <div id="hub-scan-out" style="margin-top:12px"></div>
        </div>

        <div class="card">
          <h3>Accesso Rapido Moduli</h3>
          <div class="grid-2">
            <button class="btn" data-go="focus">🌳 Focus Studio</button>
            <button class="btn" data-go="gfx">🎨 Icon Composer</button>
            <button class="btn" data-go="nation">⚖ Nazione &amp; Parlamento</button>
            <button class="btn" data-go="events">📰 Eventi &amp; Decisioni</button>
            <button class="btn" data-go="loc">🌐 Localizzazione .yml</button>
            <button class="btn" data-go="settings">✨ Temi &amp; Font</button>
          </div>
        </div>
      </div>
    `;

    root.querySelectorAll('[data-go]').forEach(b => b.onclick = () => navigate(b.dataset.go));
    document.getElementById('hub-exp-json').onclick = () => PFS.exportProjectJson();
    document.getElementById('hub-apply-mod').onclick = async () => {
      if (!s.mod_path) return PFS.toast('Seleziona prima la cartella della tua Mod qui sotto!', 'err');
      const files = PFS.buildModFilesMap();
      const res = await fetch('/api/mod/apply', {
        method: 'POST',
        body: JSON.stringify({ files: files })
      }).then(r => r.json());
      if (res.ok) PFS.toast(`Scritti ${res.written} file nella mod (backup automatico creato)!`, 'ok');
      else PFS.toast(res.error || 'Errore scrittura mod', 'err');
    };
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
    document.getElementById('btn-collapse-sidebar').onclick = () => document.getElementById('app').classList.toggle('collapsed');
    document.getElementById('btn-mode-simple').onclick = () => { PFS.prefs.mode = 'simple'; PFS.save(); PFS.applyPrefs(); navigate(PFS.currentView); };
    document.getElementById('btn-mode-adv').onclick = () => { PFS.prefs.mode = 'advanced'; PFS.save(); PFS.applyPrefs(); navigate(PFS.currentView); };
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
    navigate('hub');
  });
})();
