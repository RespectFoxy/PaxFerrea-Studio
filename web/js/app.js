/* Pax Ferrea Studio — Main App Router, Mod Hub & Command Palette */
(function () {
  const VIEW_TITLES = {
    hub: 'Mod Hub',
    nation: 'Profilo, Politica & Spiriti',
    focus: 'Albero dei Focus',
    events: 'Eventi & Decisioni',
    loc: 'Localizzazione (.yml)',
    gui: 'Schermate GUI (.gui)',
    gfx: 'Icon Composer & Sprite',
    settings: 'Temi & Aspetto',
    updates: 'Aggiornamenti & Crediti'
  };

  function navigate(view) {
    PFS.currentView = view;
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    document.getElementById('view-title').textContent = VIEW_TITLES[view] || view;
    const vp = document.getElementById('viewport');
    vp.innerHTML = '';
    if (view === 'hub') renderHub(vp);
    else if (view === 'nation') window.renderNationView(vp);
    else if (view === 'focus') window.renderFocusView(vp);
    else if (view === 'events') window.renderEventsView(vp);
    else if (view === 'loc') window.renderLocView(vp);
    else if (view === 'gui') window.renderGuiView(vp);
    else if (view === 'gfx') window.renderGfxView(vp);
    else if (view === 'settings') window.renderSettingsView(vp);
    else if (view === 'updates') window.renderUpdatesView(vp);
  }

  window.openNationPicker = async function () {
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    let tab = 'mod';
    modal.innerHTML = `
      <div class="modal-card" style="width:min(820px,95vw)">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0;color:var(--accent-2)">Seleziona Nazione (Mod vs Vanilla Override)</h3>
          <button class="icon-btn" id="np-close">✕</button>
        </div>
        <div class="subtabs" style="margin-bottom:10px">
          <button class="subtab active" data-nt="mod">🏛 Nazioni della Mod</button>
          <button class="subtab" data-nt="vanilla">🎮 Vanilla HOI4 (Override Sicuro)</button>
          <button class="subtab" data-nt="new">＋ Crea Nuova Nazione</button>
        </div>
        <div id="np-banner" style="font-size:0.8rem;color:var(--text-muted);margin-bottom:8px"></div>
        <div id="np-search-row" style="display:flex;gap:8px;margin-bottom:10px">
          <input id="np-q" type="text" placeholder="Cerca per TAG o nome..." style="flex:1">
        </div>
        <div id="np-body" class="nation-grid">Caricamento...</div>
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
          <button class="btn btn-accent" id="nn-create">✨ Crea e Apri Nazione</button>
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
          <h3 style="margin:0;color:var(--accent-2)">Piano di Generazione Ordinato (${plan.length} file)</h3>
          <button class="icon-btn" id="ap-close">✕</button>
        </div>
        <p style="font-size:0.8rem;color:var(--text-muted);margin:0 0 10px">Tutti i file verranno scritti in ordine nella Mod attiva con <strong>backup automatico</strong>. I file Vanilla non vengono mai modificati.</p>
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
          <button class="btn" id="ap-ai-md">🤖 Guida Modder &amp; AI (.md)</button>
          <div style="flex:1"></div>
          <button class="btn" id="ap-cancel">Annulla</button>
          <button class="btn btn-accent" id="ap-write">✓ Scrivi ${plan.length} file nella Mod (con Backup)</button>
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
        <h3 style="margin:0 0 10px;color:var(--accent-2)">Crea Nuova Mod HOI4 da Zero</h3>
        <div class="field"><label>Nome della Mod</label><input id="cm-name" type="text" placeholder="es. My Grand Mod"></div>
        <div class="field"><label>Nome Cartella (slug)</label><input id="cm-slug" type="text" placeholder="es. my_grand_mod"></div>
        <div class="field"><label>Versione HOI4 Supportata</label><input id="cm-ver" type="text" value="1.20.*"></div>
        <label style="display:flex;gap:8px;align-items:center;font-size:0.82rem;margin:8px 0 14px">
          <input type="checkbox" id="cm-rep"> Usa replace_path per sostituire le nazioni vanilla
        </label>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button class="btn" id="cm-cancel">Annulla</button>
          <button class="btn btn-accent" id="cm-go">✨ Crea Struttura Mod</button>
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
    root.innerHTML = `
      <div class="hero">
        <div>
          <h2>Pax Ferrea Studio</h2>
          <p>Suite unificata e standalone per il modding completo di <strong>Hearts of Iron IV</strong>. Anteprime live, zero dipendenze esterne, temi personalizzabili e aggiornamenti automatici via GitHub. Creata da <strong>RespectFoxy</strong> &amp; <strong>AntiGravity</strong>.</p>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;min-width:220px">
          <button class="btn btn-accent" id="hub-apply-mod">🛠 Applica alla Mod (Piano)</button>
          <button class="btn" id="hub-create-mod">✨ Crea Nuova Mod</button>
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
    navigate('hub');
  });
})();
