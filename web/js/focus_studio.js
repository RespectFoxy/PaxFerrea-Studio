/* Focus Studio v2.0 — Real GFX Icons, Visual GFX Picker, 1-Click GFX Edit Bridge, Link Mode & Full Simulator */
(function () {
  const GRID_X = 200;
  const GRID_Y = 136;
  const NODE_W = 172;
  const NODE_H = 102;
  const EMOJIS = ['👑', '🏭', '🏛', '⚔', '🛡', '🚢', '✈', '🚂', '💰', '📜', '🔬', '⚙', '🌾', '🤝', '🔥', '⭐'];

  let cam = { x: 80, y: 40, zoom: 1 };
  let draggingNode = null;
  let panning = null;
  let simMode = false;
  let linkMode = null; // null | 'prereq' | 'excl'
  let inspTab = 'base'; // 'base' | 'logic' | 'effects' | 'code'
  let sim = { date: new Date(1936, 0, 1), pp: 50, stab: 60, war: 45, done: {}, log: [] };

  function buildFocusCode(f) {
    let s = `focus = {\n\tid = ${f.id}\n\ticon = ${f.sprite || 'GFX_goal_generic_construct_civ_factory'}\n\tx = ${f.x}\n\ty = ${f.y}\n\tcost = ${f.cost}\n`;
    if (f.relative_position_id) s += `\trelative_position_id = ${f.relative_position_id}\n`;
    if (f.cancel_if_invalid !== undefined) s += `\tcancel_if_invalid = ${f.cancel_if_invalid ? 'yes' : 'no'}\n`;
    if (f.continue_if_invalid) s += `\tcontinue_if_invalid = yes\n`;
    if (f.available_if_capitulated) s += `\tavailable_if_capitulated = yes\n`;
    if (f.filters && f.filters.length) s += `\tsearch_filters = { ${f.filters.join(' ')} }\n`;
    (f.prerequisites || []).forEach(pr => { s += `\tprerequisite = { focus = ${pr} }\n`; });
    if (f.mutually_exclusive && f.mutually_exclusive.length) s += `\tmutually_exclusive = { ${f.mutually_exclusive.map(m => 'focus = ' + m).join(' ')} }\n`;
    if (f.available) s += `\tavailable = {\n${f.available.split('\n').map(l => '\t\t' + l).join('\n')}\n\t}\n`;
    if (f.bypass) s += `\tbypass = {\n${f.bypass.split('\n').map(l => '\t\t' + l).join('\n')}\n\t}\n`;
    s += `\tai_will_do = { factor = ${f.ai_factor != null ? f.ai_factor : 10} }\n`;
    s += `\tcompletion_reward = {\n${(f.reward || 'add_political_power = 50').split('\n').map(l => '\t\t' + l).join('\n')}\n\t}\n}`;
    return s;
  }

  function resetSim() {
    sim = { date: new Date(1936, 0, 1), pp: 50, stab: 60, war: 45, done: {}, log: ['Simulazione iniziata: 1 Gen 1936'] };
  }

  function fmtDate(d) {
    const m = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
    return `${d.getDate()} ${m[d.getMonth()]} ${d.getFullYear()}`;
  }

  function getFocusStatus(f, byId) {
    if (sim.done[f.id]) return 'done';
    const exclHit = (f.mutually_exclusive || []).some(id => sim.done[id]);
    if (exclHit) return 'locked';
    const prereqs = f.prerequisites || [];
    if (prereqs.length === 0) return 'avail';
    const allOk = prereqs.every(pid => sim.done[pid] || !byId[pid]);
    return allOk ? 'avail' : 'locked';
  }

  function applySimReward(text) {
    const lines = String(text || '').split('\n');
    lines.forEach(l => {
      let m;
      if ((m = l.match(/add_political_power\s*=\s*(-?\d+)/))) sim.pp += parseInt(m[1], 10);
      if ((m = l.match(/add_stability\s*=\s*(-?\d*\.?\d+)/))) sim.stab = Math.max(0, Math.min(100, Math.round(sim.stab + parseFloat(m[1]) * 100)));
      if ((m = l.match(/add_war_support\s*=\s*(-?\d*\.?\d+)/))) sim.war = Math.max(0, Math.min(100, Math.round(sim.war + parseFloat(m[1]) * 100)));
    });
  }

  function iconMarkup(f, size) {
    const sz = size || 52;
    const url = PFS.resolveSpriteUrl(f.sprite);
    const fb = PFS.escapeHtml(f.icon || '⭐');
    if (!url) return `<span style="font-size:${Math.round(sz * 0.55)}px">${fb}</span>`;
    return `<img src="${url}" alt="" style="width:${sz}px;height:${sz}px;object-fit:contain" onerror="this.style.display='none';this.nextElementSibling.style.display='inline'"><span style="display:none;font-size:${Math.round(sz * 0.55)}px">${fb}</span>`;
  }

  window.openFocusGfxPicker = function (onPick) {
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="width:min(780px,94vw)">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0;color:var(--accent-2)">Scegli Icona GFX Reale (Mod + Vanilla)</h3>
          <button class="icon-btn" id="gp-close">✕</button>
        </div>
        <div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">
          <input id="gp-q" type="text" placeholder="Cerca GFX_goal_..., GFX_focus_..., tank, industry..." style="flex:1;min-width:200px">
          <select id="gp-cat" style="width:150px">
            <option value="goals">Focus / Goals</option>
            <option value="ideas">Ideas / Spirits</option>
            <option value="all">Tutti gli Sprite</option>
          </select>
          <button class="btn btn-accent btn-sm" id="gp-go">Cerca</button>
        </div>
        <div id="gp-meta" style="font-size:0.76rem;color:var(--text-dim);margin-bottom:6px"></div>
        <div id="gp-grid" class="gfx-picker-grid">Caricamento catalogo GFX...</div>
      </div>
    `;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector('#gp-close').onclick = close;
    modal.onclick = e => { if (e.target === modal) close(); };

    const load = async () => {
      const q = modal.querySelector('#gp-q').value || '';
      const cat = modal.querySelector('#gp-cat').value || 'goals';
      const grid = modal.querySelector('#gp-grid');
      const res = await fetch(`/api/gfx/sprites?q=${encodeURIComponent(q)}&cat=${cat}&limit=80`).then(r => r.json());
      modal.querySelector('#gp-meta').textContent = res.ok ? `${res.total} sprite trovati (mostrati ${res.sprites.length})` : 'Errore caricamento';
      const customKeys = Object.keys(PFS.project.customIcons || {});
      let html = customKeys.map(k => `
        <button class="gfx-tile" data-name="${PFS.escapeHtml(k)}">
          <img src="${PFS.project.customIcons[k]}">
          <span>${PFS.escapeHtml(k)}</span>
        </button>
      `).join('');
      if (res.ok && res.sprites) {
        html += res.sprites.map(s => `
          <button class="gfx-tile" data-name="${PFS.escapeHtml(s.name)}">
            <img src="${s.img_url}" loading="lazy" onerror="this.style.opacity='0.2'">
            <span>${PFS.escapeHtml(s.name)}</span>
          </button>
        `).join('');
      }
      grid.innerHTML = html || '<p style="color:var(--text-dim);grid-column:1/-1">Nessuna icona trovata. Imposta la cartella Mod o Vanilla nel Mod Hub.</p>';
      grid.querySelectorAll('.gfx-tile').forEach(b => {
        b.onclick = () => { onPick(b.dataset.name); close(); };
      });
    };
    modal.querySelector('#gp-go').onclick = load;
    modal.querySelector('#gp-cat').onchange = load;
    modal.querySelector('#gp-q').onkeydown = e => { if (e.key === 'Enter') load(); };
    load();
  };

  window.renderFocusView = function (root) {
    const p = PFS.project;
    const isAdv = PFS.prefs.mode === 'advanced';
    const sel = p.focuses.find(f => f.id === PFS.selectedFocusId) || p.focuses[0] || null;
    if (sel) PFS.selectedFocusId = sel.id;

    root.innerHTML = `
      ${simMode ? `
        <div class="sim-hud">
          <span class="sim-stat">📅 ${fmtDate(sim.date)}</span>
          <span class="sim-stat">${PFS.gameIcon('GFX_pol_power', '⚖', 16)} PP: ${sim.pp}</span>
          <span class="sim-stat">${PFS.gameIcon('GFX_stability_icon', '🏛', 16)} Stab: ${sim.stab}%</span>
          <span class="sim-stat">${PFS.gameIcon('GFX_war_support_icon', '⚔', 16)} War: ${sim.war}%</span>
          <span class="pill pill-ok">Clicca un focus illuminato per completarlo</span>
          <div style="flex:1"></div>
          <button class="btn btn-sm" id="sim-reset">↺ Riavvia Sim</button>
          <button class="btn btn-accent btn-sm" id="sim-exit">✏ Torna a Modifica</button>
        </div>
      ` : ''}
      <div class="studio-split" style="${simMode ? 'height:calc(100vh - 156px)' : ''}">
        <div class="canvas-shell" id="focus-canvas">
          <div class="canvas-toolbar">
            <button class="btn btn-sm ${!simMode ? 'btn-accent' : ''}" id="fc-mode-edit">✏ Modifica</button>
            <button class="btn btn-sm ${simMode ? 'btn-accent' : ''}" id="fc-mode-sim">🎮 Simula</button>
            ${!simMode ? `
              <button class="btn btn-sm" id="fc-add">＋ Focus</button>
              <button class="btn btn-sm" id="fc-dup">⧉ Duplica</button>
              <button class="btn btn-sm ${linkMode==='prereq'?'btn-accent':''}" id="fc-link-pre" title="Clicca poi un altro focus">🔗 Collega Prereq</button>
              <button class="btn btn-sm ${linkMode==='excl'?'btn-accent':''}" id="fc-link-ex" title="Clicca poi un altro focus">⚡ Esclusivo</button>
              <button class="btn btn-sm" id="fc-import">📂 Importa .txt</button>
              <button class="btn btn-sm" id="fc-export">💾 Esporta</button>
            ` : ''}
            <button class="btn btn-sm" id="fc-fit">⌖ Centra</button>
            <span class="pill pill-subtle" id="fc-zoom-lbl">${Math.round(cam.zoom * 100)}%</span>
          </div>
          <div class="focus-world" id="focus-world" style="transform:translate(${cam.x}px,${cam.y}px) scale(${cam.zoom})">
            <svg id="focus-svg" width="3200" height="2000" style="position:absolute;left:-400px;top:-200px;pointer-events:none;overflow:visible"></svg>
            <div id="focus-nodes"></div>
          </div>
        </div>
        <div class="inspector">
          <div class="card">
            <h3>Anteprima Live HOI4</h3>
            ${sel ? `
              <div class="hoi4-focus-card">
                <div class="hoi4-focus-icon">${iconMarkup(sel, 50)}</div>
                <div style="min-width:0">
                  <div style="font-weight:700;color:#f3deb0;font-size:1rem">${PFS.escapeHtml(sel.title || sel.id)}</div>
                  <div style="font-size:0.74rem;color:#c9b486;margin-top:2px">Durata: ${sel.cost * 7} giorni (cost = ${sel.cost})</div>
                  <div style="font-size:0.73rem;color:#a89b80;margin-top:4px;line-height:1.35">${PFS.formatHoi4Text(sel.desc || '')}</div>
                </div>
              </div>
              <div style="display:flex;gap:6px;margin-top:10px">
                <button class="btn btn-sm" id="fc-pick-gfx" style="flex:1">🖼 Scegli Icona GFX</button>
                <button class="btn btn-accent btn-sm" id="fc-edit-gfx" style="flex:1">🎨 Modifica GFX</button>
              </div>
            ` : '<p style="color:var(--text-dim)">Seleziona o crea un Focus.</p>'}
          </div>

          ${simMode ? `
            <div class="card">
              <h3>Registro Simulazione</h3>
              <div class="code-box" style="max-height:260px;white-space:pre-wrap">${PFS.escapeHtml(sim.log.slice(-15).reverse().join('\n'))}</div>
            </div>
          ` : sel ? `
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <h3 style="margin:0">Personalizza Focus</h3>
              <button class="btn btn-danger btn-sm" id="fc-del">Elimina</button>
            </div>
            <div class="insp-tabs">
              <button class="insp-tab ${inspTab==='base'?'active':''}" data-it="base">Base</button>
              <button class="insp-tab ${inspTab==='logic'?'active':''}" data-it="logic">Logica</button>
              <button class="insp-tab ${inspTab==='effects'?'active':''}" data-it="effects">Effetti</button>
              <button class="insp-tab ${inspTab==='code'?'active':''}" data-it="code">Codice</button>
            </div>
            ${inspTab === 'base' ? `
              <div class="field"><label>Titolo</label><input id="fc-title" type="text" value="${PFS.escapeHtml(sel.title)}"></div>
              <div class="field"><label>ID univoco</label><input id="fc-id" type="text" value="${PFS.escapeHtml(sel.id)}"></div>
              <div class="field"><label>Descrizione</label><textarea id="fc-desc" rows="2">${PFS.escapeHtml(sel.desc || '')}</textarea></div>
              <div class="grid-3">
                <div class="field"><label>X</label><input id="fc-x" type="number" value="${sel.x}"></div>
                <div class="field"><label>Y</label><input id="fc-y" type="number" value="${sel.y}"></div>
                <div class="field"><label>Cost</label><input id="fc-cost" type="number" step="0.5" value="${sel.cost}"></div>
              </div>
              <div class="field"><label>relative_position_id</label>
                <select id="fc-rel">
                  <option value="">(Assoluta)</option>
                  ${p.focuses.filter(x => x.id !== sel.id).map(x => `<option value="${PFS.escapeHtml(x.id)}" ${sel.relative_position_id===x.id?'selected':''}>${PFS.escapeHtml(x.id)}</option>`).join('')}
                </select>
              </div>
              <div class="field"><label>Sprite GFX</label><input id="fc-sprite" type="text" value="${PFS.escapeHtml(sel.sprite || '')}"></div>
              <div class="field"><label>📝 Note per Modder / AI (esportate nel file .md)</label><textarea id="fc-ainote" rows="2" placeholder="Spiega a parole cosa vuoi che faccia questo focus...">${PFS.escapeHtml(sel.aiNote || '')}</textarea></div>
              <div class="field"><label>Fallback Emoji</label>
                <div style="display:flex;flex-wrap:wrap;gap:4px">
                  ${EMOJIS.map(e => `<button class="icon-btn fc-emoji" data-e="${e}" style="width:28px;height:28px;${sel.icon===e?'border-color:var(--accent);background:var(--accent-soft)':''}">${e}</button>`).join('')}
                </div>
              </div>
            ` : inspTab === 'logic' ? `
              <div class="field"><label>Prerequisiti (separati da virgola)</label><input id="fc-pre" type="text" value="${PFS.escapeHtml((sel.prerequisites || []).join(', '))}"></div>
              <div class="field"><label>Mutualmente esclusivi</label><input id="fc-ex" type="text" value="${PFS.escapeHtml((sel.mutually_exclusive || []).join(', '))}"></div>
              <div class="field"><label>available = { ... }</label><textarea id="fc-avail" rows="2">${PFS.escapeHtml(sel.available || '')}</textarea></div>
              <div class="field"><label>bypass = { ... }</label><textarea id="fc-bypass" rows="2">${PFS.escapeHtml(sel.bypass || '')}</textarea></div>
              <div class="field"><label>ai_will_do factor</label><input id="fc-ai" type="number" value="${sel.ai_factor != null ? sel.ai_factor : 10}"></div>
              <label style="display:flex;gap:8px;align-items:center;font-size:0.8rem;margin-top:6px"><input type="checkbox" id="fc-cap" ${sel.available_if_capitulated?'checked':''}> available_if_capitulated</label>
              <label style="display:flex;gap:8px;align-items:center;font-size:0.8rem;margin-top:4px"><input type="checkbox" id="fc-cont" ${sel.continue_if_invalid?'checked':''}> continue_if_invalid</label>
            ` : inspTab === 'effects' ? `
              <div class="field">
                <label style="display:flex;justify-content:space-between;align-items:center">
                  <span>Builder Visuale (senza codice)</span>
                  <button class="btn btn-sm" id="fc-toggle-code">${sel.manualCode ? '✨ Torna al Visuale' : '💻 Codice Manuale'}</button>
                </label>
                ${sel.manualCode ? `
                  <textarea id="fc-rew" rows="8">${PFS.escapeHtml(sel.reward || '')}</textarea>
                ` : `
                  <div style="display:flex;gap:5px;margin-bottom:8px">
                    <select id="ef-new-type" style="flex:1">
                      <option value="pp">⚖ Potere Politico (PP)</option>
                      <option value="stab">🏛 Stabilità (%)</option>
                      <option value="war">⚔ Supporto Bellico (%)</option>
                      <option value="manpower">👥 Manpower</option>
                      <option value="civ_factory">🏭 Fabbrica Civile</option>
                      <option value="mil_factory">🏭 Fabbrica Militare</option>
                      <option value="army_xp">🎖 Army XP</option>
                      <option value="add_idea">✨ Aggiungi Spirito</option>
                      <option value="remove_idea">🗑 Rimuovi Spirito</option>
                      <option value="event">📰 Scatena Evento</option>
                      <option value="flag">🚩 Imposta Flag</option>
                      <option value="other">🧩 Altro (richiesta libera per AI/Modder)</option>
                    </select>
                    <button class="btn btn-accent btn-sm" id="ef-add">＋</button>
                  </div>
                  <div id="ef-list" style="display:flex;flex-direction:column;gap:5px;max-height:220px;overflow-y:auto">
                    ${(sel.effects || []).map((ef, i) => `
                      <div style="display:flex;gap:4px;align-items:center;background:var(--bg-0);padding:5px;border-radius:6px;border:1px solid var(--border)">
                        <span style="font-size:0.74rem;width:64px;color:var(--accent-2);font-weight:700">${PFS.escapeHtml(ef.type)}</span>
                        ${['add_idea','remove_idea','event','flag','other'].includes(ef.type)
                          ? `<input class="ef-val-t" data-i="${i}" type="text" value="${PFS.escapeHtml(ef.type==='other'?(ef.note||''):(ef.target||''))}" placeholder="${ef.type==='other'?'Descrivi cosa fare...':'ID...'}" style="flex:1;padding:4px 6px;font-size:0.78rem">`
                          : `<input class="ef-val-n" data-i="${i}" type="number" value="${ef.value!=null?ef.value:0}" style="flex:1;padding:4px 6px;font-size:0.78rem">`}
                        <button class="icon-btn ef-del" data-i="${i}" style="width:24px;height:24px;font-size:0.7rem">✕</button>
                      </div>
                    `).join('') || '<div style="font-size:0.76rem;color:var(--text-dim)">Nessun effetto visuale aggiunto. Scegli sopra e premi ＋</div>'}
                  </div>
                `}
              </div>
            ` : `
              <div class="code-box" style="max-height:220px">${PFS.escapeHtml(buildFocusCode(sel))}</div>
              <div style="display:flex;gap:6px;margin-top:8px">
                <button class="btn btn-accent btn-sm" id="fc-copy-code" style="flex:1">📋 Copia Codice</button>
                <button class="btn btn-sm" id="fc-ai-md" style="flex:1">🤖 Guida AI (.md)</button>
              </div>
            `}
          </div>
          ` : ''}
        </div>
      </div>
    `;

    drawFocusWorld(root);

    document.getElementById('fc-mode-edit').onclick = () => { simMode = false; linkMode = null; window.renderFocusView(root); };
    document.getElementById('fc-mode-sim').onclick = () => { simMode = true; linkMode = null; window.renderFocusView(root); };
    document.getElementById('fc-fit').onclick = () => { cam = { x: 80, y: 40, zoom: 1 }; applyCam(); };

    if (simMode) {
      document.getElementById('sim-reset').onclick = () => { resetSim(); window.renderFocusView(root); };
      document.getElementById('sim-exit').onclick = () => { simMode = false; window.renderFocusView(root); };
    } else {
      document.getElementById('fc-add').onclick = () => {
        const id = (p.tag || 'TAG') + '_focus_' + (p.focuses.length + 1);
        p.focuses.push({
          id: id, title: 'Nuovo Focus ' + (p.focuses.length + 1), desc: 'Descrizione del focus nazionale.',
          icon: '⭐', sprite: 'GFX_goal_generic_construct_civ_factory',
          x: sel ? sel.x : 2, y: sel ? sel.y + 1 : 0, cost: 10,
          prerequisites: sel ? [sel.id] : [], mutually_exclusive: [], reward: 'add_political_power = 50', available: ''
        });
        PFS.selectedFocusId = id;
        PFS.save();
        window.renderFocusView(root);
      };
      document.getElementById('fc-dup').onclick = () => {
        if (!sel) return;
        const copy = JSON.parse(JSON.stringify(sel));
        copy.id = sel.id + '_copy'; copy.x = sel.x + 2;
        p.focuses.push(copy); PFS.selectedFocusId = copy.id;
        PFS.save(); window.renderFocusView(root);
      };
      document.getElementById('fc-link-pre').onclick = () => {
        if (!sel) return;
        linkMode = (linkMode === 'prereq') ? null : 'prereq';
        if (linkMode) PFS.toast('Clicca sul focus che deve diventare PREREQUISITO di ' + sel.id);
        window.renderFocusView(root);
      };
      document.getElementById('fc-link-ex').onclick = () => {
        if (!sel) return;
        linkMode = (linkMode === 'excl') ? null : 'excl';
        if (linkMode) PFS.toast('Clicca sul focus MUTUALMENTE ESCLUSIVO con ' + sel.id);
        window.renderFocusView(root);
      };
      document.getElementById('fc-import').onclick = async () => {
        const pick = await fetch('/api/pick-file', { method: 'POST', body: JSON.stringify({ filter: 'HOI4 Focus (*.txt)|*.txt' }) }).then(r => r.json());
        if (!pick.ok) return;
        const res = await fetch('/api/focus/import', { method: 'POST', body: JSON.stringify({ path: pick.path }) }).then(r => r.json());
        if (!res.ok || !res.trees || !res.trees.length) return PFS.toast('Nessun focus_tree trovato.', 'err');
        const tr = res.trees[0];
        p.treeId = tr.id;
        p.focuses = (tr.focuses || []).map(f => ({
          id: f.id, title: f.title || f.id.replace(/_/g, ' '), desc: f.desc || '',
          icon: '⭐', sprite: f.icon, x: f.x, y: f.y, cost: f.cost,
          prerequisites: (f.prerequisites || []).map(g => Array.isArray(g) ? g[0] : g).filter(Boolean),
          mutually_exclusive: f.mutually_exclusive || [],
          reward: (f.completion_reward || '').trim(), available: (f.available || '').trim()
        }));
        PFS.selectedFocusId = p.focuses[0] ? p.focuses[0].id : null;
        PFS.save(); window.renderFocusView(root);
        PFS.toast('Importati ' + p.focuses.length + ' focus da ' + tr.id, 'ok');
      };
      document.getElementById('fc-export').onclick = async () => {
        const files = PFS.buildModFilesMap();
        const key = Object.keys(files).find(k => k.startsWith('common/national_focus/'));
        const res = await fetch('/api/export/mod-zip', {
          method: 'POST', body: JSON.stringify({ mod_name: p.name + '_focus', files: { [key]: files[key] } })
        }).then(r => r.json());
        if (res.ok) PFS.toast('Esportato: ' + res.path, 'ok');
      };
    }

    if (sel) {
      const pickBtn = document.getElementById('fc-pick-gfx');
      if (pickBtn) pickBtn.onclick = () => window.openFocusGfxPicker(name => {
        sel.sprite = name; PFS.save(); window.renderFocusView(root);
        PFS.toast('Icona GFX applicata: ' + name, 'ok');
      });
      const editGfxBtn = document.getElementById('fc-edit-gfx');
      if (editGfxBtn) editGfxBtn.onclick = () => {
        PFS.editingFocusGfxId = sel.id;
        window.openGfxComposerForFocus(sel);
      };

      const delBtn = document.getElementById('fc-del');
      if (delBtn) delBtn.onclick = () => {
        p.focuses = p.focuses.filter(f => f.id !== sel.id);
        PFS.selectedFocusId = p.focuses[0] ? p.focuses[0].id : null;
        PFS.save(); window.renderFocusView(root);
      };

      const bind = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.oninput = () => { fn(el.value); PFS.save(); drawFocusWorld(root); };
      };
      bind('fc-title', v => sel.title = v);
      bind('fc-id', v => { sel.id = v.trim() || sel.id; PFS.selectedFocusId = sel.id; });
      bind('fc-desc', v => sel.desc = v);
      bind('fc-x', v => sel.x = parseInt(v, 10) || 0);
      bind('fc-y', v => sel.y = parseInt(v, 10) || 0);
      bind('fc-cost', v => sel.cost = parseFloat(v) || 10);
      bind('fc-sprite', v => sel.sprite = v);
      bind('fc-rew', v => sel.reward = v);
      bind('fc-pre', v => sel.prerequisites = v.split(',').map(s => s.trim()).filter(Boolean));
      bind('fc-ex', v => sel.mutually_exclusive = v.split(',').map(s => s.trim()).filter(Boolean));
      bind('fc-avail', v => sel.available = v);
      bind('fc-bypass', v => sel.bypass = v);
      bind('fc-ai', v => sel.ai_factor = parseInt(v, 10) || 10);
      bind('fc-rel', v => sel.relative_position_id = v);
      bind('fc-ainote', v => sel.aiNote = v);
      const tc = document.getElementById('fc-toggle-code'); if (tc) tc.onclick = () => { sel.manualCode = !sel.manualCode; PFS.save(); window.renderFocusView(root); };
      const efAdd = document.getElementById('ef-add'); if (efAdd) efAdd.onclick = () => {
        const tp = document.getElementById('ef-new-type').value;
        sel.effects = sel.effects || [];
        sel.effects.push({ type: tp, value: (tp==='stab'||tp==='war'?5:tp==='manpower'?50000:tp==='pp'?50:1), target: '', note: '' });
        sel.reward = PFS.effectsToClausewitz(sel.effects);
        PFS.save(); window.renderFocusView(root);
      };
      root.querySelectorAll('.ef-val-n').forEach(el => el.onchange = () => { sel.effects[el.dataset.i].value = parseFloat(el.value) || 0; sel.reward = PFS.effectsToClausewitz(sel.effects); PFS.save(); });
      root.querySelectorAll('.ef-val-t').forEach(el => el.onchange = () => { const ef = sel.effects[el.dataset.i]; if (ef.type === 'other') ef.note = el.value; else ef.target = el.value; sel.reward = PFS.effectsToClausewitz(sel.effects); PFS.save(); });
      root.querySelectorAll('.ef-del').forEach(el => el.onclick = () => { sel.effects.splice(parseInt(el.dataset.i, 10), 1); sel.reward = PFS.effectsToClausewitz(sel.effects); PFS.save(); window.renderFocusView(root); });
      const aiMd = document.getElementById('fc-ai-md'); if (aiMd) aiMd.onclick = () => PFS.downloadAiModderGuide();
      const cap = document.getElementById('fc-cap'); if (cap) cap.onchange = () => { sel.available_if_capitulated = cap.checked; PFS.save(); };
      const cont = document.getElementById('fc-cont'); if (cont) cont.onchange = () => { sel.continue_if_invalid = cont.checked; PFS.save(); };
      const cpy = document.getElementById('fc-copy-code'); if (cpy) cpy.onclick = () => { navigator.clipboard.writeText(buildFocusCode(sel)); PFS.toast('Codice copiato!', 'ok'); };
      root.querySelectorAll('.insp-tab').forEach(b => { b.onclick = () => { inspTab = b.dataset.it; window.renderFocusView(root); }; });
      root.querySelectorAll('.fc-emoji').forEach(b => { b.onclick = () => { sel.icon = b.dataset.e; PFS.save(); window.renderFocusView(root); }; });
      root.querySelectorAll('.fc-qrew').forEach(b => {
        b.onclick = () => { sel.reward = (sel.reward ? sel.reward.trim() + '\n' : '') + b.dataset.r; PFS.save(); window.renderFocusView(root); };
      });
    }

    const canvas = document.getElementById('focus-canvas');
    canvas.onwheel = e => {
      e.preventDefault();
      cam.zoom = Math.max(0.4, Math.min(2.0, cam.zoom + (e.deltaY < 0 ? 0.1 : -0.1)));
      applyCam();
    };
    canvas.onmousedown = e => {
      if (e.target === canvas || e.target.id === 'focus-world') {
        panning = { sx: e.clientX, sy: e.clientY, ox: cam.x, oy: cam.y };
      }
    };
    window.onmousemove = e => {
      if (panning) {
        cam.x = panning.ox + (e.clientX - panning.sx);
        cam.y = panning.oy + (e.clientY - panning.sy);
        applyCam();
      } else if (draggingNode) {
        const dx = (e.clientX - draggingNode.sx) / cam.zoom;
        const dy = (e.clientY - draggingNode.sy) / cam.zoom;
        draggingNode.f.x = Math.max(0, Math.round((draggingNode.ox + dx) / GRID_X));
        draggingNode.f.y = Math.max(0, Math.round((draggingNode.oy + dy) / GRID_Y));
        drawFocusWorld(root);
      }
    };
    window.onmouseup = () => {
      if (draggingNode) { PFS.save(); draggingNode = null; window.renderFocusView(root); }
      panning = null;
    };
  };

  function applyCam() {
    const world = document.getElementById('focus-world');
    const lbl = document.getElementById('fc-zoom-lbl');
    if (world) world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.zoom})`;
    if (lbl) lbl.textContent = Math.round(cam.zoom * 100) + '%';
  }

  function drawFocusWorld(root) {
    const nodesEl = document.getElementById('focus-nodes');
    const svg = document.getElementById('focus-svg');
    if (!nodesEl || !svg) return;
    const focuses = PFS.project.focuses || [];
    const byId = {};
    focuses.forEach(f => byId[f.id] = f);

    let paths = '';
    focuses.forEach(f => {
      const tx = f.x * GRID_X + NODE_W / 2 + 400;
      const ty = f.y * GRID_Y + 200;
      (f.prerequisites || []).forEach(pid => {
        const pr = byId[pid]; if (!pr) return;
        const sx = pr.x * GRID_X + NODE_W / 2 + 400;
        const sy = pr.y * GRID_Y + NODE_H + 200;
        const midY = (sy + ty) / 2;
        const color = simMode && sim.done[pid] ? '#3fcf8e' : 'rgba(212,175,99,0.72)';
        paths += `<path d="M ${sx} ${sy} L ${sx} ${midY} L ${tx} ${midY} L ${tx} ${ty}" fill="none" stroke="${color}" stroke-width="2.5"/>`;
      });
      (f.mutually_exclusive || []).forEach(mid => {
        const m = byId[mid]; if (!m || m.id < f.id) return;
        const sx = f.x * GRID_X + NODE_W + 400, sy = f.y * GRID_Y + NODE_H / 2 + 200;
        const ex = m.x * GRID_X + 400, ey = m.y * GRID_Y + NODE_H / 2 + 200;
        paths += `<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="#e86666" stroke-width="2" stroke-dasharray="6,5"/>`;
      });
    });
    svg.innerHTML = paths;

    nodesEl.innerHTML = focuses.map(f => {
      const st = simMode ? 'sim-' + getFocusStatus(f, byId) : '';
      const lt = (linkMode && f.id !== PFS.selectedFocusId) ? 'link-target' : '';
      return `
        <div class="focus-node ${f.id === PFS.selectedFocusId ? 'selected' : ''} ${st} ${lt}" data-id="${PFS.escapeHtml(f.id)}"
             style="left:${f.x * GRID_X}px;top:${f.y * GRID_Y}px;width:${NODE_W}px">
          <div class="focus-node-gfx">${iconMarkup(f, 48)}</div>
          <div class="focus-node-title">${PFS.escapeHtml(f.title || f.id)}</div>
          <div class="focus-node-meta">${f.cost * 7}d · (${f.x},${f.y})</div>
        </div>
      `;
    }).join('');

    nodesEl.querySelectorAll('.focus-node').forEach(el => {
      el.onmousedown = e => {
        e.stopPropagation();
        const f = byId[el.dataset.id]; if (!f) return;

        if (simMode) {
          PFS.selectedFocusId = f.id;
          const status = getFocusStatus(f, byId);
          if (status === 'avail') {
            sim.done[f.id] = true;
            sim.date = new Date(sim.date.getTime() + (f.cost * 7) * 86400000);
            applySimReward(f.reward);
            sim.log.push(`✓ ${fmtDate(sim.date)}: Completato "${f.title || f.id}"`);
            PFS.toast('Completato: ' + (f.title || f.id), 'ok');
          } else if (status === 'locked') {
            PFS.toast('Focus bloccato: completa prima i prerequisiti.', 'err');
          }
          window.renderFocusView(root);
          return;
        }

        if (linkMode) {
          const active = byId[PFS.selectedFocusId];
          if (active && f.id !== active.id) {
            if (linkMode === 'prereq') {
              active.prerequisites = active.prerequisites || [];
              if (!active.prerequisites.includes(f.id)) active.prerequisites.push(f.id);
              PFS.toast(`Prerequisito collegato: ${f.id} → ${active.id}`, 'ok');
            } else {
              active.mutually_exclusive = active.mutually_exclusive || [];
              f.mutually_exclusive = f.mutually_exclusive || [];
              if (!active.mutually_exclusive.includes(f.id)) active.mutually_exclusive.push(f.id);
              if (!f.mutually_exclusive.includes(active.id)) f.mutually_exclusive.push(active.id);
              PFS.toast(`Esclusione reciproca: ${active.id} ↔ ${f.id}`, 'ok');
            }
            PFS.save();
          }
          linkMode = null;
          window.renderFocusView(root);
          return;
        }

        PFS.selectedFocusId = f.id;
        draggingNode = { f: f, sx: e.clientX, sy: e.clientY, ox: f.x * GRID_X, oy: f.y * GRID_Y };
        nodesEl.querySelectorAll('.focus-node').forEach(n => n.classList.toggle('selected', n === el));
      };
    });
  }
})();
