/* Themes, Accessibility, Interactive Guide, GitHub Updates & Legal Credits */
(function () {
  const THEMES = [
    { id: 'imperial-brass', name: 'Imperial Brass', color: '#d4af63' },
    { id: 'obsidian-cyan', name: 'Obsidian Cyan', color: '#4ad2ff' },
    { id: 'emerald-command', name: 'Emerald Command', color: '#48d698' },
    { id: 'crimson-syndicate', name: 'Crimson Syndicate', color: '#e85c5c' },
    { id: 'daylight-parchment', name: 'Daylight Parchment', color: '#a67828' },
    { id: 'high-contrast', name: 'High Contrast AAA', color: '#ffd60a' }
  ];

  const GUIDES = {
    hub: { title: 'Guida — Mod Hub', body: '<h4>Benvenuto</h4><p>Qui colleghi la cartella della tua mod e quella di HOI4 vanilla (sempre in <b>sola lettura</b>).</p><ul><li>Usa <b>Scansiona Mod</b> per controllare parentesi graffe e UTF-8 BOM.</li><li>Esporta l\'intero progetto come <b>.pfstudio.json</b> o come <b>archivio .zip giocabile</b>.</li></ul>' },
    focus: { title: 'Guida — Focus Studio', body: '<ul><li><b>Trascina</b> i nodi sulla griglia per spostarli.</li><li><b>Rotella</b> del mouse per zoomare, trascina lo sfondo per navigare.</li><li>Usa la modalità <b>Avanzata</b> per prerequisiti, blocchi <code>available</code> ed esclusioni reciproche.</li></ul>' },
    gfx: { title: 'Guida — GFX & GUI Studio', body: '<ul><li><b>Icon Composer:</b> crea icone con anteprima shine live ed esporta in PNG o <b>TGA 32-bit</b> pronto per HOI4.</li><li><b>Browser Sprite:</b> decodifica nativamente file <code>.dds</code> e <code>.tga</code> senza strumenti esterni.</li><li><b>Ispettore .gui:</b> esplora i file di interfaccia della mod o di vanilla.</li></ul>' },
    nation: { title: 'Guida — Nazione & Parlamento', body: '<p>Modifica nome, TAG, leader, colore mappa, popolarità dei partiti ed emiciclo parlamentare con anteprima in tempo reale.</p>' },
    events: { title: 'Guida — Eventi & Decisioni', body: '<p>Scrivi eventi e decisioni con preview immediata in stile HOI4 e colori <code>§G</code>, <code>§R</code>, <code>§Y</code>.</p>' },
    loc: { title: 'Guida — Localizzazione', body: '<p>I file <code>.yml</code> vengono sempre esportati in <b>UTF-8 con BOM</b>, obbligatorio per evitare errori di testo in HOI4.</p>' },
    settings: { title: 'Guida — Temi & Accessibilità', body: '<p>Personalizza colori, font, scala del testo, raggio dei bordi, riduzione animazioni e lingua. Tutte le modifiche si salvano automaticamente.</p>' },
    updates: { title: 'Guida — Aggiornamenti & Crediti', body: '<p>Pax Ferrea Studio verifica nuove release direttamente su GitHub (<code>RespectFoxy/PaxFerrea-Studio</code>) senza inviare alcun dato personale.</p>' }
  };

  window.openGuideForView = function (view) {
    const g = GUIDES[view] || GUIDES.hub;
    document.getElementById('guide-drawer-title').textContent = g.title;
    document.getElementById('guide-drawer-body').innerHTML = g.body;
    document.getElementById('guide-drawer').classList.add('open');
  };

  window.renderSettingsView = function (root) {
    const pr = PFS.prefs;
    root.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3>Temi Visivi Integrati</h3>
          <div class="grid-2">
            ${THEMES.map(t => `
              <button class="theme-swatch ${pr.theme===t.id?'active':''}" data-theme="${t.id}" data-acc="${t.color}">
                <span class="swatch-dot" style="background:${t.color}"></span>
                <strong>${t.name}</strong>
              </button>
            `).join('')}
          </div>
          <div class="field" style="margin-top:16px">
            <label>Colore Accento Personalizzato</label>
            <input id="st-acc" type="color" value="${pr.accent || '#d4af63'}">
          </div>
        </div>
        <div class="card">
          <h3>Font, Scala &amp; Accessibilità</h3>
          <div class="field">
            <label>Lingua Interfaccia</label>
            <select id="st-lang">
              <option value="it" ${pr.lang==='it'?'selected':''}>Italiano</option>
              <option value="en" ${pr.lang==='en'?'selected':''}>English</option>
            </select>
          </div>
          <div class="field">
            <label>Famiglia Font</label>
            <select id="st-font">
              <option value="ui" ${pr.font==='ui'?'selected':''}>Segoe UI / Modern Sans</option>
              <option value="serif" ${pr.font==='serif'?'selected':''}>Georgia / Classico Storico</option>
              <option value="mono" ${pr.font==='mono'?'selected':''}>Cascadia Code / Tecnico</option>
            </select>
          </div>
          <div class="field">
            <label>Scala Interfaccia (${Math.round((pr.scale||1)*100)}%)</label>
            <input id="st-scale" type="range" min="0.85" max="1.25" step="0.05" value="${pr.scale||1}">
          </div>
          <div class="field">
            <label>Raggio Bordi (${pr.radius||12}px)</label>
            <input id="st-rad" type="range" min="2" max="20" step="1" value="${pr.radius||12}">
          </div>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;margin-top:10px">
            <input id="st-motion" type="checkbox" ${pr.reduceMotion?'checked':''}>
            Riduci animazioni e transizioni (accessibilità)
          </label>
        </div>
      </div>
    `;
    root.querySelectorAll('.theme-swatch').forEach(b => {
      b.onclick = () => {
        pr.theme = b.dataset.theme; pr.accent = b.dataset.acc;
        PFS.save(); PFS.applyPrefs(); window.renderSettingsView(root);
      };
    });
    document.getElementById('st-acc').oninput = e => { pr.accent = e.target.value; PFS.save(); PFS.applyPrefs(); };
    document.getElementById('st-lang').onchange = e => { pr.lang = e.target.value; PFS.save(); PFS.applyPrefs(); window.renderSettingsView(root); };
    document.getElementById('st-font').onchange = e => { pr.font = e.target.value; PFS.save(); PFS.applyPrefs(); };
    document.getElementById('st-scale').oninput = e => { pr.scale = parseFloat(e.target.value); PFS.save(); PFS.applyPrefs(); };
    document.getElementById('st-rad').oninput = e => { pr.radius = parseInt(e.target.value, 10); PFS.save(); PFS.applyPrefs(); };
    document.getElementById('st-motion').onchange = e => { pr.reduceMotion = e.target.checked; PFS.save(); PFS.applyPrefs(); };
  };

  window.renderUpdatesView = function (root) {
    const up = PFS.latestUpdate;
    root.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3>Aggiornamenti GitHub Releases</h3>
          <p style="color:var(--text-muted)">Repository ufficiale: <code>RespectFoxy/PaxFerrea-Studio</code><br>Versione installata: <strong>v${PFS.escapeHtml(PFS.backendStatus.version || '1.0.0')}</strong></p>
          <div style="display:flex;gap:8px;margin-bottom:12px">
            <button class="btn btn-accent" id="up-check">🔄 Verifica aggiornamenti ora</button>
            ${up && up.update_available && up.download_url ? `<button class="btn" id="up-install">⬇️ Installa v${up.latest_version}</button>` : ''}
          </div>
          <div id="up-result" class="code-box" style="max-height:200px">${up ? PFS.escapeHtml(JSON.stringify(up, null, 2)) : 'Premi "Verifica aggiornamenti ora" per controllare GitHub.'}</div>
        </div>
        <div class="card">
          <h3>Crediti Trasparenti &amp; Disclaimer Legale</h3>
          <p style="line-height:1.6">
            <strong>Pax Ferrea Studio</strong> è creato in totale trasparenza da:<br>
            • <strong>RespectFoxy</strong> — Ideatore, Direzione Creativa &amp; Design<br>
            • <strong>AntiGravity</strong> — Architettura Software, Sviluppo &amp; Integrazione
          </p>
          <p style="color:var(--text-muted);font-size:0.86rem;line-height:1.55">
            Licenza: <strong>MIT License</strong> (© 2026 RespectFoxy &amp; AntiGravity).<br>
            <strong>Disclaimer:</strong> Questo software è uno strumento indipendente della community e non è affiliato, approvato o sponsorizzato da Paradox Interactive AB. <em>Hearts of Iron IV</em> è un marchio registrato di Paradox Interactive AB. I file originali di gioco vengono trattati esclusivamente in sola lettura.
          </p>
        </div>
      </div>
    `;
    document.getElementById('up-check').onclick = async () => {
      const box = document.getElementById('up-result');
      box.textContent = 'Connessione a GitHub Releases...';
      const res = await fetch('/api/update/check').then(r => r.json());
      PFS.latestUpdate = res;
      if (res.ok && res.update_available) {
        PFS.toast('Nuova versione disponibile: v' + res.latest_version, 'ok');
        const b = document.getElementById('btn-update-badge');
        if (b) { b.classList.remove('hidden'); document.getElementById('update-badge-txt').textContent = 'v' + res.latest_version; }
      } else if (res.ok) {
        PFS.toast('Sei già all\'ultima versione (v' + res.current_version + ')', 'ok');
      } else {
        PFS.toast('Impossibile contattare GitHub: ' + (res.error || ''), 'err');
      }
      window.renderUpdatesView(root);
    };
    const inst = document.getElementById('up-install');
    if (inst) {
      inst.onclick = async () => {
        PFS.toast('Download installer v' + up.latest_version + '...');
        await fetch('/api/update/install', { method: 'POST', body: JSON.stringify({ download_url: up.download_url, version: up.latest_version }) });
      };
    }
  };

  const TOUR_STEPS = [
    { t: 'Benvenuto in Pax Ferrea Studio', d: 'Un\'unica app desktop nativa, veloce e zero-dipendenze per modificare ogni aspetto di Hearts of Iron IV, creata da RespectFoxy & AntiGravity.' },
    { t: 'Mod Hub & Sicurezza Vanilla', d: 'Collega la tua mod nel Mod Hub. La cartella di HOI4 vanilla è sempre protetta in sola lettura.' },
    { t: 'Focus Studio & GFX Studio', d: 'Crea alberi di focus con anteprima live e disegna icone PNG / TGA 32-bit con l\'Icon Composer collegato direttamente ai focus.' },
    { t: 'Modalità Semplice & Avanzata', d: 'Usa il selettore in alto a destra per passare dai comandi visuali rapidi alle impostazioni Clausewitz avanzate.' },
    { t: 'Personalizzazione & Aggiornamenti', d: 'Premi Ctrl+K per aprire la Command Palette, "?" per la guida contestuale e cambia tema quando vuoi!' }
  ];
  let tourIdx = 0;

  window.startTour = function () {
    tourIdx = 0;
    const ov = document.getElementById('tour-overlay');
    ov.classList.remove('hidden');
    const draw = () => {
      document.getElementById('tour-step-lbl').textContent = `Passo ${tourIdx + 1} di ${TOUR_STEPS.length}`;
      document.getElementById('tour-title').textContent = TOUR_STEPS[tourIdx].t;
      document.getElementById('tour-desc').textContent = TOUR_STEPS[tourIdx].d;
      document.getElementById('tour-prev').disabled = tourIdx === 0;
      document.getElementById('tour-next').textContent = tourIdx === TOUR_STEPS.length - 1 ? 'Fine' : 'Avanti';
    };
    document.getElementById('tour-skip').onclick = () => ov.classList.add('hidden');
    document.getElementById('tour-prev').onclick = () => { if (tourIdx > 0) { tourIdx--; draw(); } };
    document.getElementById('tour-next').onclick = () => {
      if (tourIdx < TOUR_STEPS.length - 1) { tourIdx++; draw(); } else ov.classList.add('hidden');
    };
    draw();
  };
})();
