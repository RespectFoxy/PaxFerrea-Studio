/* Focus Studio — Pan/Zoom Canvas, Drag & Drop, Live HOI4 Card Preview */
(function () {
  const GRID_X = 200;
  const GRID_Y = 128;
  const NODE_W = 170;
  const NODE_H = 88;
  const EMOJIS = ['👑', '🏭', '🏛', '⚔', '🛡', '🚢', '✈', '🚂', '💰', '📜', '🔬', '⚙', '🌾', '🤝', '🔥', '⭐'];

  let cam = { x: 80, y: 50, zoom: 1 };
  let draggingNode = null;
  let panning = null;

  window.renderFocusView = function (root) {
    const p = PFS.project;
    const isAdv = PFS.prefs.mode === 'advanced';
    const sel = p.focuses.find(f => f.id === PFS.selectedFocusId) || p.focuses[0] || null;
    if (sel) PFS.selectedFocusId = sel.id;

    root.innerHTML = `
      <div class="studio-split">
        <div class="canvas-shell" id="focus-canvas">
          <div class="canvas-toolbar">
            <button class="btn btn-accent btn-sm" id="fc-add">＋ Nuovo Focus</button>
            <button class="btn btn-sm" id="fc-dup">⧉ Duplica</button>
            <button class="btn btn-sm" id="fc-fit">⌖ Centra</button>
            <button class="btn btn-sm" id="fc-import">📂 Importa .txt</button>
            <button class="btn btn-sm" id="fc-export">💾 Esporta Focus</button>
            <span class="pill pill-subtle" id="fc-zoom-lbl">${Math.round(cam.zoom * 100)}%</span>
          </div>
          <div class="focus-world" id="focus-world" style="transform:translate(${cam.x}px,${cam.y}px) scale(${cam.zoom})">
            <svg id="focus-svg" width="2600" height="1600" style="position:absolute;left:-400px;top:-200px;pointer-events:none;overflow:visible"></svg>
            <div id="focus-nodes"></div>
          </div>
        </div>
        <div class="inspector">
          <div class="card">
            <h3>Anteprima Live HOI4</h3>
            ${sel ? `
              <div class="hoi4-focus-card">
                <div class="hoi4-focus-icon">${PFS.escapeHtml(sel.icon || '⭐')}</div>
                <div style="min-width:0">
                  <div style="font-weight:700;color:#f3deb0;font-size:1rem">${PFS.escapeHtml(sel.title || sel.id)}</div>
                  <div style="font-size:0.75rem;color:#c9b486;margin-top:2px">Durata: ${sel.cost * 7} giorni (cost = ${sel.cost})</div>
                  <div style="font-size:0.74rem;color:#a89b80;margin-top:4px;line-height:1.35">${PFS.formatHoi4Text(sel.desc || '')}</div>
                </div>
              </div>
            ` : '<p style="color:var(--text-dim)">Seleziona o crea un Focus per vedere l\'anteprima.</p>'}
          </div>

          ${sel ? `
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <h3 style="margin:0">Proprietà Focus</h3>
              <button class="btn btn-danger btn-sm" id="fc-del">Elimina</button>
            </div>
            <div class="field"><label>Titolo</label><input id="fc-title" type="text" value="${PFS.escapeHtml(sel.title)}"></div>
            <div class="field"><label>ID univoco</label><input id="fc-id" type="text" value="${PFS.escapeHtml(sel.id)}"></div>
            <div class="field"><label>Descrizione</label><textarea id="fc-desc" rows="2">${PFS.escapeHtml(sel.desc || '')}</textarea></div>
            <div class="grid-3">
              <div class="field"><label>X</label><input id="fc-x" type="number" value="${sel.x}"></div>
              <div class="field"><label>Y</label><input id="fc-y" type="number" value="${sel.y}"></div>
              <div class="field"><label>Cost</label><input id="fc-cost" type="number" step="0.5" value="${sel.cost}"></div>
            </div>
            <div class="field">
              <label>Icona rapida</label>
              <div style="display:flex;flex-wrap:wrap;gap:5px">
                ${EMOJIS.map(e => `<button class="icon-btn fc-emoji" data-e="${e}" style="${sel.icon===e?'border-color:var(--accent);background:var(--accent-soft)':''}">${e}</button>`).join('')}
              </div>
            </div>
            <div class="field"><label>Sprite GFX (collegato a GFX Studio)</label><input id="fc-sprite" type="text" value="${PFS.escapeHtml(sel.sprite || '')}"></div>
            <div class="field"><label>Ricompense rapide</label>
              <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px">
                <button class="btn btn-sm fc-qrew" data-r="add_political_power = 100">+100 PP</button>
                <button class="btn btn-sm fc-qrew" data-r="add_stability = 0.05">+5% Stab</button>
                <button class="btn btn-sm fc-qrew" data-r="add_war_support = 0.05">+5% War</button>
                <button class="btn btn-sm fc-qrew" data-r="add_manpower = 50000">+50k MP</button>
              </div>
              <textarea id="fc-rew" rows="3">${PFS.escapeHtml(sel.reward || '')}</textarea>
            </div>
            ${isAdv ? `
              <div class="field"><label>Prerequisiti (ID separati da virgola)</label><input id="fc-pre" type="text" value="${PFS.escapeHtml((sel.prerequisites || []).join(', '))}"></div>
              <div class="field"><label>Mutualmente esclusivo (ID separati da virgola)</label><input id="fc-ex" type="text" value="${PFS.escapeHtml((sel.mutually_exclusive || []).join(', '))}"></div>
              <div class="field"><label>Blocco available = { ... }</label><textarea id="fc-avail" rows="2">${PFS.escapeHtml(sel.available || '')}</textarea></div>
            ` : ''}
          </div>
          ` : ''}
        </div>
      </div>
    `;

    drawFocusWorld();

    // Events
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
      PFS.toast('Nuovo focus aggiunto', 'ok');
    };

    document.getElementById('fc-dup').onclick = () => {
      if (!sel) return;
      const copy = JSON.parse(JSON.stringify(sel));
      copy.id = sel.id + '_copy';
      copy.x = sel.x + 2;
      p.focuses.push(copy);
      PFS.selectedFocusId = copy.id;
      PFS.save();
      window.renderFocusView(root);
    };

    document.getElementById('fc-fit').onclick = () => { cam = { x: 80, y: 50, zoom: 1 }; applyCam(); };

    document.getElementById('fc-import').onclick = async () => {
      const pick = await fetch('/api/pick-file', { method: 'POST', body: JSON.stringify({ filter: 'HOI4 Focus (*.txt)|*.txt' }) }).then(r => r.json());
      if (!pick.ok) return;
      const res = await fetch('/api/focus/import', { method: 'POST', body: JSON.stringify({ path: pick.path }) }).then(r => r.json());
      if (!res.ok || !res.trees || !res.trees.length) return PFS.toast('Nessun focus_tree trovato nel file.', 'err');
      const tr = res.trees[0];
      p.treeId = tr.id;
      p.focuses = (tr.focuses || []).slice(0, 60).map(f => ({
        id: f.id, title: f.id.replace(/_/g, ' '), desc: '',
        icon: '⭐', sprite: f.icon, x: f.x, y: f.y, cost: f.cost,
        prerequisites: (f.prerequisites || []).map(g => g[0]).filter(Boolean),
        mutually_exclusive: f.mutually_exclusive || [],
        reward: (f.completion_reward || '').trim(), available: (f.available || '').trim()
      }));
      PFS.selectedFocusId = p.focuses[0] ? p.focuses[0].id : null;
      PFS.save();
      window.renderFocusView(root);
      PFS.toast('Importati ' + p.focuses.length + ' focus da ' + tr.id, 'ok');
    };

    document.getElementById('fc-export').onclick = async () => {
      const files = PFS.buildModFilesMap();
      const key = Object.keys(files).find(k => k.startsWith('common/national_focus/'));
      const res = await fetch('/api/export/mod-zip', {
        method: 'POST',
        body: JSON.stringify({ mod_name: p.name + '_focus', files: { [key]: files[key] } })
      }).then(r => r.json());
      if (res.ok) PFS.toast('Esportato su Desktop: ' + res.path, 'ok');
      else PFS.toast(res.error || 'Errore export', 'err');
    };

    if (sel) {
      document.getElementById('fc-del').onclick = () => {
        p.focuses = p.focuses.filter(f => f.id !== sel.id);
        PFS.selectedFocusId = p.focuses[0] ? p.focuses[0].id : null;
        PFS.save();
        window.renderFocusView(root);
      };
      const bind = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.oninput = () => { fn(el.value); PFS.save(); drawFocusWorld(); };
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

      root.querySelectorAll('.fc-emoji').forEach(b => {
        b.onclick = () => { sel.icon = b.dataset.e; PFS.save(); window.renderFocusView(root); };
      });
      root.querySelectorAll('.fc-qrew').forEach(b => {
        b.onclick = () => {
          sel.reward = (sel.reward ? sel.reward.trim() + '\n' : '') + b.dataset.r;
          PFS.save();
          window.renderFocusView(root);
        };
      });
    }

    // Canvas pan & zoom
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
        drawFocusWorld();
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

  function drawFocusWorld() {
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
        const pr = byId[pid];
        if (!pr) return;
        const sx = pr.x * GRID_X + NODE_W / 2 + 400;
        const sy = pr.y * GRID_Y + NODE_H + 200;
        const midY = (sy + ty) / 2;
        paths += `<path d="M ${sx} ${sy} L ${sx} ${midY} L ${tx} ${midY} L ${tx} ${ty}" fill="none" stroke="rgba(212,175,99,0.72)" stroke-width="2.5"/>`;
      });
      (f.mutually_exclusive || []).forEach(mid => {
        const m = byId[mid];
        if (!m || m.id < f.id) return;
        const sx = f.x * GRID_X + NODE_W + 400;
        const sy = f.y * GRID_Y + NODE_H / 2 + 200;
        const ex = m.x * GRID_X + 400;
        const ey = m.y * GRID_Y + NODE_H / 2 + 200;
        paths += `<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="#e86666" stroke-width="2" stroke-dasharray="6,5"/>`;
      });
    });
    svg.innerHTML = paths;

    nodesEl.innerHTML = focuses.map(f => `
      <div class="focus-node ${f.id === PFS.selectedFocusId ? 'selected' : ''}" data-id="${PFS.escapeHtml(f.id)}"
           style="left:${f.x * GRID_X}px;top:${f.y * GRID_Y}px">
        <div class="focus-node-badge">${PFS.escapeHtml(f.icon || '⭐')}</div>
        <div class="focus-node-title">${PFS.escapeHtml(f.title || f.id)}</div>
        <div class="focus-node-meta">${f.cost * 7}d · (${f.x},${f.y})</div>
      </div>
    `).join('');

    nodesEl.querySelectorAll('.focus-node').forEach(el => {
      el.onmousedown = e => {
        e.stopPropagation();
        const f = byId[el.dataset.id];
        if (!f) return;
        PFS.selectedFocusId = f.id;
        draggingNode = { f: f, sx: e.clientX, sy: e.clientY, ox: f.x * GRID_X, oy: f.y * GRID_Y };
        nodesEl.querySelectorAll('.focus-node').forEach(n => n.classList.toggle('selected', n === el));
      };
    });
  }
})();
