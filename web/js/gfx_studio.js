/* GFX & GUI Studio v2.0 — True WYSIWYG Visual .gui Editor, Icon Composer (Linked to Focus!) & Sprite Browser */
(function () {
  let activeTab = 'gui';
  let compState = {
    name: 'GFX_goal_custom_order',
    preset: 'focus',
    frame: 'brass',
    bgColor: '#1f2838',
    accent: '#d4af63',
    symbol: '⚖',
    customImg: null,
    scale: 1,
    rotation: 0,
    flipH: false,
    brightness: 100,
    contrast: 105,
    folder: 'goals',
    width: 96,
    height: 96
  };

  let guiState = {
    files: [],
    docPath: '',
    docName: '',
    windows: [],
    winIdx: 0,
    sprites: {},
    loc: {},
    selectedId: null,
    hiddenIds: new Set(),
    zoom: 0.72,
    resW: 1920,
    resH: 1080,
    simMode: false,
    snapGrid: true,
    undoStack: [],
    treeQ: ''
  };

  const PRESETS = {
    focus: { label: 'Focus Icon (96×96)', w: 96, h: 96, folder: 'goals' },
    idea: { label: 'Idea / Spirit (60×60)', w: 60, h: 60, folder: 'ideas' },
    portrait: { label: 'Leader Portrait (156×210)', w: 156, h: 210, folder: 'leaders' },
    flag: { label: 'Flag Large (82×52)', w: 82, h: 52, folder: 'flags' },
    gui: { label: 'GUI Sprite (256×256)', w: 256, h: 256, folder: 'gui' }
  };

  window.openGfxComposerForFocus = function (focus) {
    activeTab = 'composer';
    compState.name = focus.sprite || ('GFX_' + focus.id);
    compState.symbol = focus.icon || '⭐';
    compState.preset = 'focus';
    compState.width = 96;
    compState.height = 96;
    compState.folder = 'goals';
    compState.customImg = null;
    const url = PFS.resolveSpriteUrl(focus.sprite);
    if (url) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => { compState.customImg = img; drawComposer(); };
      img.src = url;
    }
    const navBtn = document.querySelector('.nav-item[data-view="gfx"]');
    if (navBtn) navBtn.click();
  };

  window.renderGuiView = async function (root) {
    if (!guiState.docPath) {
      root.innerHTML = `<div class="card"><h3>Menu Schermate GUI (.gui)</h3><p style="color:var(--text-muted);margin-top:-6px">Scegli la schermata di Hearts of Iron IV da ispezionare e modificare visivamente.</p><div style="display:flex;gap:8px;margin-bottom:12px"><input id="gm-q" type="text" placeholder="Cerca schermata (es. politics, topbar, decision, focus)..." style="max-width:420px"></div><div id="gm-content">Caricamento schermate...</div></div>`;
      if (!guiState.files.length) {
        const res = await fetch('/api/gfx/guis').then(r => r.json());
        if (res.ok) guiState.files = res.files || [];
      }
      const drawMenu = () => {
        const q = (document.getElementById('gm-q').value || '').toLowerCase();
        const cont = document.getElementById('gm-content');
        const filtered = guiState.files.filter(f => !q || f.name.toLowerCase().includes(q) || (f.category||'').toLowerCase().includes(q) || (f.desc||'').toLowerCase().includes(q));
        if (!filtered.length) { cont.innerHTML = '<p style="color:var(--text-dim)">Nessuna schermata .gui trovata. Collega la cartella Mod o Vanilla nel Mod Hub.</p>'; return; }
        const groups = {};
        filtered.forEach(f => { const c = f.category || 'Altro'; (groups[c] = groups[c] || []).push(f); });
        cont.innerHTML = Object.keys(groups).sort().map(cat => `
          <h4 style="color:var(--accent-2);margin:14px 0 8px;border-bottom:1px solid var(--border);padding-bottom:4px">${PFS.escapeHtml(cat)} (${groups[cat].length})</h4>
          <div class="gui-menu-grid">
            ${groups[cat].slice(0, 24).map(f => `
              <button class="gui-menu-card gm-open" data-p="${PFS.escapeHtml(f.path)}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                  <strong>${PFS.escapeHtml(f.icon || '🪟')} ${PFS.escapeHtml(f.friendly_name || f.name)}</strong>
                  <span class="pill pill-subtle">${f.source}</span>
                </div>
                <p>${PFS.escapeHtml(f.desc || 'Schermata interfaccia HOI4.')}</p>
                <small style="color:var(--text-dim);font-family:var(--font-mono);font-size:0.68rem">${PFS.escapeHtml(f.name)}</small>
              </button>
            `).join('')}
          </div>
        `).join('');
        cont.querySelectorAll('.gm-open').forEach(b => {
          b.onclick = async () => {
            const d = await fetch('/api/gfx/gui-detail?path=' + encodeURIComponent(b.dataset.p)).then(r => r.json());
            if (!d.ok) return PFS.toast(d.error || 'Errore lettura .gui', 'err');
            guiState.docPath = d.path; guiState.docName = d.name; guiState.windows = d.windows || [];
            guiState.winIdx = 0; guiState.sprites = d.sprites || {}; guiState.loc = d.loc || {};
            guiState.selectedId = guiState.windows[0] ? guiState.windows[0]._id : null; guiState.undoStack = [];
            window.renderGuiView(root);
          };
        });
      };
      document.getElementById('gm-q').oninput = drawMenu;
      drawMenu();
      return;
    }
    const curMeta = guiState.files.find(x => x.path === guiState.docPath) || { icon: '🪟', friendly_name: guiState.docName, name: guiState.docName };
    root.innerHTML = `<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
      <button class="btn btn-sm" id="gm-back">🧭 Cambia Schermata: <strong>${PFS.escapeHtml(curMeta.icon || '🪟')} ${PFS.escapeHtml(curMeta.friendly_name || guiState.docName)}</strong> ▾</button>
      <span class="pill pill-subtle" style="font-family:var(--font-mono)">${PFS.escapeHtml(guiState.docName)}</span>
    </div><div id="gui-ed-host"></div>`;
    document.getElementById('gm-back').onclick = () => { guiState.docPath = ''; window.renderGuiView(root); };
    renderGuiEditor(document.getElementById('gui-ed-host'));
  };

  window.renderGfxView = function (root) {
    if (activeTab === 'gui') activeTab = 'composer';
    root.innerHTML = `
      <div class="subtabs">
        <button class="subtab ${activeTab==='composer'?'active':''}" data-t="composer">✨ Icon Composer &amp; Adattatore HOI4</button>
        <button class="subtab ${activeTab==='sprites'?'active':''}" data-t="sprites">🖼 Browser Sprite &amp; Texture</button>
      </div>
      <div id="gfx-body"></div>
    `;
    root.querySelectorAll('.subtab').forEach(b => {
      b.onclick = () => { activeTab = b.dataset.t; window.renderGfxView(root); };
    });
    const body = document.getElementById('gfx-body');
    if (activeTab === 'composer') renderComposer(body);
    else renderSprites(body);
  };

  // ==================== 1. WYSIWYG .gui VISUAL EDITOR ====================
  function computeBox(node, pw, ph, isRoot) {
    const p = node.props || {};
    let w = p.w_pct != null ? (pw * p.w_pct / 100) : (parseFloat(p.width) || 0);
    let h = p.h_pct != null ? (ph * p.h_pct / 100) : (parseFloat(p.height) || 0);
    if (isRoot && w <= 0) w = pw;
    if (isRoot && h <= 0) h = ph;
    if (!isRoot && (node.type || '').toLowerCase() === 'background') {
      if (w <= 0) w = pw;
      if (h <= 0) h = ph;
    }
    if (w <= 0) w = 44;
    if (h <= 0) h = 32;
    const ox = p.x_pct != null ? (pw * p.x_pct / 100) : (parseFloat(p.x) || 0);
    const oy = p.y_pct != null ? (ph * p.y_pct / 100) : (parseFloat(p.y) || 0);
    const ori = String(p.orientation || 'UPPER_LEFT').toUpperCase();
    let ax = 0, ay = 0;
    if (ori.includes('RIGHT')) ax = pw;
    else if (ori.includes('CENTER')) ax = pw / 2;
    if (ori.includes('LOWER') || ori.includes('BOTTOM')) ay = ph;
    else if (ori === 'CENTER' || ori === 'CENTER_LEFT' || ori === 'CENTER_RIGHT') ay = ph / 2;
    return { left: ax + ox, top: ay + oy, width: w, height: h };
  }

  function findNode(node, id) {
    if (!node) return null;
    if (node._id === id) return node;
    const chs = node.children || [];
    for (let i = 0; i < chs.length; i++) {
      const r = findNode(chs[i], id);
      if (r) return r;
    }
    return null;
  }

  function findParent(root, id) {
    const chs = root.children || [];
    for (let i = 0; i < chs.length; i++) {
      if (chs[i]._id === id) return { parent: root, idx: i };
      const r = findParent(chs[i], id);
      if (r) return r;
    }
    return null;
  }

  async function renderGuiEditor(body) {
    body.innerHTML = `
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px">
        <select id="ge-file" style="max-width:290px"><option value="">Scegli file .gui...</option></select>
        <select id="ge-win" style="max-width:240px"><option value="0">Finestra 1</option></select>
        <button class="btn btn-sm ${!guiState.simMode?'btn-accent':''}" id="ge-mode-edit">✏ Modifica</button>
        <button class="btn btn-sm ${guiState.simMode?'btn-accent':''}" id="ge-mode-sim">▶ Simula</button>
        <button class="btn btn-sm" id="ge-zout">−</button>
        <span class="pill pill-subtle" id="ge-zlbl">${Math.round(guiState.zoom*100)}%</span>
        <button class="btn btn-sm" id="ge-zin">＋</button>
        <button class="btn btn-sm" id="ge-snap">${guiState.snapGrid?'⊞ Griglia ON':'⊞ Griglia OFF'}</button>
        <button class="btn btn-sm" id="ge-undo" ${guiState.undoStack.length?'':'disabled'}>↶ Undo</button>
        <div style="flex:1"></div>
        <button class="btn btn-accent btn-sm" id="ge-save">💾 Salva .gui nella Mod</button>
      </div>
      <div class="gui-editor-layout">
        <div class="gui-tree-panel">
          <input id="ge-tree-q" type="text" placeholder="Filtra elementi..." value="${PFS.escapeHtml(guiState.treeQ)}">
          <div style="display:flex;gap:4px">
            <button class="btn btn-sm" id="ge-add-ico" style="flex:1">+ Img</button>
            <button class="btn btn-sm" id="ge-add-btn" style="flex:1">+ Btn</button>
            <button class="btn btn-sm" id="ge-add-txt" style="flex:1">+ Txt</button>
          </div>
          <div id="ge-tree" style="display:flex;flex-direction:column;gap:3px"></div>
        </div>
        <div class="gui-stage-wrap" id="ge-stage-wrap">
          <div class="gui-stage" id="ge-stage"></div>
        </div>
        <div class="gui-props-panel" id="ge-props"></div>
      </div>
    `;

    const selFile = document.getElementById('ge-file');
    if (!guiState.files.length) {
      const res = await fetch('/api/gfx/guis').then(r => r.json());
      if (res.ok) guiState.files = res.files || [];
    }
    selFile.innerHTML = '<option value="">— Scegli schermata .gui —</option>' +
      guiState.files.map(f => `<option value="${PFS.escapeHtml(f.path)}" ${f.path===guiState.docPath?'selected':''}>[${f.source}] ${PFS.escapeHtml(f.name)}</option>`).join('');

    selFile.onchange = async () => {
      if (!selFile.value) return;
      const d = await fetch('/api/gfx/gui-detail?path=' + encodeURIComponent(selFile.value)).then(r => r.json());
      if (!d.ok) return PFS.toast(d.error || 'Errore lettura .gui', 'err');
      guiState.docPath = d.path;
      guiState.docName = d.name;
      guiState.windows = d.windows || [];
      guiState.winIdx = 0;
      guiState.sprites = d.sprites || {};
      guiState.loc = d.loc || {};
      guiState.selectedId = guiState.windows[0] ? guiState.windows[0]._id : null;
      guiState.undoStack = [];
      renderGuiAll();
    };

    document.getElementById('ge-mode-edit').onclick = () => { guiState.simMode = false; renderGuiEditor(body); };
    document.getElementById('ge-mode-sim').onclick = () => { guiState.simMode = true; renderGuiEditor(body); };
    document.getElementById('ge-zout').onclick = () => { guiState.zoom = Math.max(0.25, guiState.zoom - 0.1); renderGuiCanvas(); };
    document.getElementById('ge-zin').onclick = () => { guiState.zoom = Math.min(2.0, guiState.zoom + 0.1); renderGuiCanvas(); };
    document.getElementById('ge-snap').onclick = () => { guiState.snapGrid = !guiState.snapGrid; renderGuiEditor(body); };
    document.getElementById('ge-undo').onclick = () => {
      if (!guiState.undoStack.length) return;
      guiState.windows = JSON.parse(guiState.undoStack.pop());
      renderGuiAll();
    };
    document.getElementById('ge-tree-q').oninput = e => { guiState.treeQ = e.target.value; renderGuiTree(); };

    const addChild = (type) => {
      const win = guiState.windows[guiState.winIdx]; if (!win) return;
      guiState.undoStack.push(JSON.stringify(guiState.windows));
      const parent = findNode(win, guiState.selectedId) || win;
      parent.children = parent.children || [];
      const id = 'n_new_' + Date.now();
      parent.children.push({
        _id: id, type: type, name: 'new_' + type.toLowerCase(),
        props: { x: 40, y: 40, width: type==='instantTextBoxType'?160:64, height: type==='instantTextBoxType'?28:64, orientation: 'UPPER_LEFT', spriteType: '', quadTextureSprite: '', text: type==='instantTextBoxType'?'Nuovo testo':'' },
        children: []
      });
      guiState.selectedId = id;
      renderGuiAll();
    };
    document.getElementById('ge-add-ico').onclick = () => addChild('iconType');
    document.getElementById('ge-add-btn').onclick = () => addChild('buttonType');
    document.getElementById('ge-add-txt').onclick = () => addChild('instantTextBoxType');

    document.getElementById('ge-save').onclick = async () => {
      if (!guiState.docName || !guiState.windows.length) return PFS.toast('Apri prima un file .gui', 'err');
      const res = await fetch('/api/gfx/gui-save', {
        method: 'POST',
        body: JSON.stringify({ name: guiState.docName, windows: guiState.windows })
      }).then(r => r.json());
      if (res.ok) PFS.toast('Salvato con backup: ' + res.path, 'ok');
      else PFS.toast(res.error || 'Errore salvataggio', 'err');
    };

    renderGuiAll();
  }

  function renderGuiAll() {
    const selWin = document.getElementById('ge-win');
    if (selWin) {
      selWin.innerHTML = guiState.windows.map((w, i) => `<option value="${i}" ${i===guiState.winIdx?'selected':''}>${PFS.escapeHtml(w.name || ('Finestra ' + (i+1)))}</option>`).join('');
      selWin.onchange = () => {
        guiState.winIdx = parseInt(selWin.value, 10) || 0;
        guiState.selectedId = guiState.windows[guiState.winIdx] ? guiState.windows[guiState.winIdx]._id : null;
        renderGuiAll();
      };
    }
    renderGuiTree();
    renderGuiCanvas();
    renderGuiProps();
  }

  function renderGuiTree() {
    const el = document.getElementById('ge-tree'); if (!el) return;
    const win = guiState.windows[guiState.winIdx];
    if (!win) { el.innerHTML = '<div style="color:var(--text-dim);font-size:0.78rem;padding:8px">Seleziona una schermata .gui in alto per visualizzarla graficamente.</div>'; return; }
    const q = (guiState.treeQ || '').toLowerCase();
    const out = [];
    const walk = (node, depth) => {
      const name = node.name || node.type || '';
      if (!q || name.toLowerCase().includes(q) || (node.type||'').toLowerCase().includes(q)) {
        const spName = (node.props && (node.props.spriteType || node.props.quadTextureSprite)) || '';
        const sp = guiState.sprites[spName];
        const ico = sp && sp.img_url ? `<img src="${sp.img_url}">` : (node.type==='buttonType'?'🔘':node.type==='instantTextBoxType'?'T':'📦');
        out.push(`<div class="gui-tree-item ${node._id===guiState.selectedId?'selected':''}" data-id="${node._id}" style="margin-left:${Math.min(depth,5)*10}px">
          <span class="gui-tree-thumb">${ico}</span>
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${PFS.escapeHtml(name)}</span>
          <span class="ge-eye" data-id="${node._id}" style="opacity:${guiState.hiddenIds.has(node._id)?0.35:0.9}">👁</span>
        </div>`);
      }
      (node.children || []).forEach(c => walk(c, depth + 1));
    };
    walk(win, 0);
    el.innerHTML = out.join('');
    el.querySelectorAll('.gui-tree-item').forEach(item => {
      item.onclick = () => { guiState.selectedId = item.dataset.id; renderGuiAll(); };
    });
    el.querySelectorAll('.ge-eye').forEach(eye => {
      eye.onclick = e => {
        e.stopPropagation();
        if (guiState.hiddenIds.has(eye.dataset.id)) guiState.hiddenIds.delete(eye.dataset.id);
        else guiState.hiddenIds.add(eye.dataset.id);
        renderGuiAll();
      };
    });
  }

  function renderGuiCanvas() {
    const stage = document.getElementById('ge-stage');
    const lbl = document.getElementById('ge-zlbl');
    if (lbl) lbl.textContent = Math.round(guiState.zoom * 100) + '%';
    if (!stage) return;
    const win = guiState.windows[guiState.winIdx];
    stage.innerHTML = '';
    if (!win) {
      stage.style.width = '760px'; stage.style.height = '420px';
      stage.style.transform = 'scale(1)';
      stage.innerHTML = '<div style="display:grid;place-items:center;height:100%;color:var(--text-muted)">Scegli un file <strong>.gui</strong> dal menu in alto per aprire il visualizzatore grafico WYSIWYG.</div>';
      return;
    }
    const rootBox = computeBox(win, guiState.resW, guiState.resH, true);
    const sw = Math.max(480, Math.round(rootBox.width));
    const sh = Math.max(360, Math.round(rootBox.height));
    stage.style.width = sw + 'px';
    stage.style.height = sh + 'px';
    stage.style.transform = `scale(${guiState.zoom})`;

    const buildEl = (node, pw, ph, isRoot) => {
      if (guiState.hiddenIds.has(node._id)) return null;
      const box = computeBox(node, pw, ph, isRoot);
      if (!isRoot && (Math.abs(box.left) > 3000 || Math.abs(box.top) > 3000)) return null;
      const div = document.createElement('div');
      const nt = (node.type || '').toLowerCase();
      div.className = 'gui-el' + (node._id === guiState.selectedId && !guiState.simMode ? ' selected' : '') + (nt.includes('button') ? ' is-button' : '');
      div.style.left = (isRoot ? 0 : box.left) + 'px';
      div.style.top = (isRoot ? 0 : box.top) + 'px';
      div.style.width = Math.max(8, box.width) + 'px';
      div.style.height = Math.max(8, box.height) + 'px';

      const p = node.props || {};
      const spName = p.spriteType || p.quadTextureSprite || '';
      const sp = guiState.sprites[spName];
      if (sp && sp.img_url) {
        const img = document.createElement('img');
        img.src = sp.img_url + '&frame=' + (p.frame || 1);
        div.appendChild(img);
        if (guiState.simMode && nt.includes('button') && (sp.noOfFrames || 1) >= 2) {
          div.onmouseenter = () => img.src = sp.img_url + '&frame=2';
          div.onmouseleave = () => img.src = sp.img_url + '&frame=' + (p.frame || 1);
        }
      } else if (nt.includes('text')) {
        const t = document.createElement('div');
        t.className = 'gui-el-text' + ((p.maxHeight || 0) > 28 ? ' multiline' : '');
        const key = p.text || '';
        t.textContent = guiState.loc[key] || key || node.name;
        const fmt = (p.format || 'left').toLowerCase();
        t.style.justifyContent = (fmt === 'center' || fmt === 'centre') ? 'center' : (fmt === 'right' ? 'flex-end' : 'flex-start');
        div.appendChild(t);
      } else if (!isRoot) {
        div.classList.add('wireframe');
      }

      if (guiState.simMode) {
        if (nt.includes('button')) {
          div.onclick = e => { e.stopPropagation(); PFS.toast('Simulazione click: ' + (node.name || 'Pulsante')); };
        }
      } else {
        div.onmousedown = e => {
          if (e.target.classList.contains('resize-handle')) return;
          e.stopPropagation();
          guiState.selectedId = node._id;
          const sx = e.clientX, sy = e.clientY;
          const ox = parseFloat(p.x) || 0, oy = parseFloat(p.y) || 0;
          const onMove = me => {
            if (isRoot) return;
            const dx = (me.clientX - sx) / guiState.zoom;
            const dy = (me.clientY - sy) / guiState.zoom;
            const step = guiState.snapGrid ? 2 : 1;
            p.x = Math.round((ox + dx) / step) * step;
            p.y = Math.round((oy + dy) / step) * step;
            delete p.x_pct; delete p.y_pct;
            div.style.left = p.x + 'px'; div.style.top = p.y + 'px';
          };
          const onUp = () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
            renderGuiAll();
          };
          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
          renderGuiTree(); renderGuiProps();
        };
        if (node._id === guiState.selectedId && !isRoot) {
          ['se', 'e', 's'].forEach(dir => {
            const h = document.createElement('div');
            h.className = 'resize-handle';
            h.style.right = '-5px'; h.style.bottom = '-5px';
            if (dir === 'e') { h.style.bottom = 'calc(50% - 4px)'; }
            if (dir === 's') { h.style.right = 'calc(50% - 4px)'; }
            h.onmousedown = e => {
              e.stopPropagation();
              const sx = e.clientX, sy = e.clientY;
              const ow = parseFloat(p.width) || box.width, oh = parseFloat(p.height) || box.height;
              const onMove = me => {
                if (dir !== 's') p.width = Math.max(8, Math.round(ow + (me.clientX - sx) / guiState.zoom));
                if (dir !== 'e') p.height = Math.max(8, Math.round(oh + (me.clientY - sy) / guiState.zoom));
                div.style.width = p.width + 'px'; div.style.height = p.height + 'px';
              };
              const onUp = () => {
                window.removeEventListener('mousemove', onMove);
                window.removeEventListener('mouseup', onUp);
                renderGuiAll();
              };
              window.addEventListener('mousemove', onMove);
              window.addEventListener('mouseup', onUp);
            };
            div.appendChild(h);
          });
        }
      }

      (node.children || []).forEach(c => {
        const ce = buildEl(c, box.width, box.height, false);
        if (ce) div.appendChild(ce);
      });
      return div;
    };
    const rootEl = buildEl(win, sw, sh, true);
    if (rootEl) stage.appendChild(rootEl);
  }

  function renderGuiProps() {
    const el = document.getElementById('ge-props'); if (!el) return;
    const win = guiState.windows[guiState.winIdx];
    const node = win ? findNode(win, guiState.selectedId) : null;
    if (!node) { el.innerHTML = '<div style="color:var(--text-dim);font-size:0.8rem">Seleziona un elemento sulla schermata o nell\'albero per modificarne posizione, dimensione, testo o sprite.</div>'; return; }
    const p = node.props || (node.props = {});
    const spName = p.spriteType || p.quadTextureSprite || '';
    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center">
        <strong style="color:var(--accent-2)">${PFS.escapeHtml(node.type)}</strong>
        ${node !== win ? `<button class="btn btn-danger btn-sm" id="gp-del">Elimina</button>` : ''}
      </div>
      <div class="field"><label>Nome</label><input id="gp-name" type="text" value="${PFS.escapeHtml(node.name)}"></div>
      <div class="grid-2">
        <div class="field"><label>X</label><input id="gp-x" type="number" value="${Math.round(parseFloat(p.x)||0)}"></div>
        <div class="field"><label>Y</label><input id="gp-y" type="number" value="${Math.round(parseFloat(p.y)||0)}"></div>
        <div class="field"><label>Larghezza</label><input id="gp-w" type="number" value="${Math.round(parseFloat(p.width)||0)}"></div>
        <div class="field"><label>Altezza</label><input id="gp-h" type="number" value="${Math.round(parseFloat(p.height)||0)}"></div>
      </div>
      <div class="field"><label>Sprite GFX</label>
        <div style="display:flex;gap:5px">
          <input id="gp-sp" type="text" value="${PFS.escapeHtml(spName)}">
          <button class="btn btn-sm" id="gp-sp-pick">🖼</button>
        </div>
      </div>
      <div class="field"><label>Testo (chiave loc o letterale)</label><input id="gp-txt" type="text" value="${PFS.escapeHtml(p.text||'')}"></div>
      <div class="field"><label>Font</label><input id="gp-font" type="text" value="${PFS.escapeHtml(p.font||'')}"></div>
      <div class="field"><label>Frame</label><input id="gp-fr" type="number" min="1" value="${p.frame||1}"></div>
    `;
    const bind = (id, fn) => {
      const inp = document.getElementById(id);
      if (inp) inp.oninput = () => { fn(inp.value); renderGuiCanvas(); renderGuiTree(); };
    };
    bind('gp-name', v => node.name = v);
    bind('gp-x', v => { p.x = parseFloat(v) || 0; delete p.x_pct; });
    bind('gp-y', v => { p.y = parseFloat(v) || 0; delete p.y_pct; });
    bind('gp-w', v => { p.width = parseFloat(v) || 0; delete p.w_pct; });
    bind('gp-h', v => { p.height = parseFloat(v) || 0; delete p.h_pct; });
    bind('gp-txt', v => p.text = v);
    bind('gp-font', v => p.font = v);
    bind('gp-fr', v => p.frame = Math.max(1, parseInt(v, 10) || 1));
    bind('gp-sp', v => { if (node.type === 'iconType') p.spriteType = v; else p.quadTextureSprite = v; });

    document.getElementById('gp-sp-pick').onclick = () => window.openFocusGfxPicker(name => {
      if (node.type === 'iconType') p.spriteType = name; else p.quadTextureSprite = name;
      guiState.sprites[name] = { name: name, img_url: '/api/gfx/sprite-img?name=' + encodeURIComponent(name) };
      renderGuiAll();
    });
    const delBtn = document.getElementById('gp-del');
    if (delBtn) delBtn.onclick = () => {
      const par = findParent(win, node._id);
      if (par) { guiState.undoStack.push(JSON.stringify(guiState.windows)); par.parent.children.splice(par.idx, 1); guiState.selectedId = win._id; renderGuiAll(); }
    };
  }

  // ==================== 2. ICON COMPOSER (LINKED TO FOCUS) ====================
  function renderComposer(body) {
    const linkedFocus = PFS.editingFocusGfxId ? (PFS.project.focuses || []).find(f => f.id === PFS.editingFocusGfxId) : null;
    body.innerHTML = `
      ${linkedFocus ? `
        <div class="gui-context-banner">
          <span>🎨 Stai modificando la grafica GFX del focus: <strong>${PFS.escapeHtml(linkedFocus.title || linkedFocus.id)}</strong> (<code>${PFS.escapeHtml(linkedFocus.sprite)}</code>)</span>
          <div style="display:flex;gap:8px">
            <button class="btn btn-accent btn-sm" id="cmp-save-return">✓ Salva &amp; Applica al Focus</button>
            <button class="btn btn-sm" id="cmp-cancel-link">✕ Scollega</button>
          </div>
        </div>
      ` : ''}
      <div class="grid-2">
        <div class="card" style="display:flex;flex-direction:column;align-items:center;gap:14px">
          <h3 style="align-self:flex-start;margin:0">Anteprima Icona (${compState.width}×${compState.height} · Shine Live)</h3>
          <div class="shine-preview">
            <canvas id="comp-canvas" width="256" height="256" style="width:220px;height:220px;border-radius:14px;background:#090d14;border:1px solid var(--border-strong)"></canvas>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center">
            <button class="btn btn-accent btn-sm" id="cmp-exp-tga">💾 Salva TGA 32-bit + .gfx</button>
            <button class="btn btn-sm" id="cmp-exp-png">🖼 Esporta PNG</button>
            <button class="btn btn-sm" id="cmp-apply-focus">🔗 Applica al Focus attivo</button>
          </div>
          <div class="code-box" style="width:100%" id="cmp-gfx-code"></div>
        </div>
        <div class="card">
          <h3>Controlli Icon Composer &amp; Adattatore</h3>
          <div class="grid-2">
            <div class="field"><label>Nome Sprite GFX</label><input id="cmp-name" type="text" value="${PFS.escapeHtml(compState.name)}"></div>
            <div class="field">
              <label>Preset Dimensione HOI4</label>
              <select id="cmp-preset">
                ${Object.keys(PRESETS).map(k => `<option value="${k}" ${compState.preset===k?'selected':''}>${PRESETS[k].label}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="grid-2">
            <div class="field">
              <label>Cornice</label>
              <select id="cmp-frame">
                <option value="brass" ${compState.frame==='brass'?'selected':''}>Imperial Brass (Rotonda)</option>
                <option value="shield" ${compState.frame==='shield'?'selected':''}>Scudo Araldico</option>
                <option value="hexagon" ${compState.frame==='hexagon'?'selected':''}>Esagono Tecnocratico</option>
                <option value="none" ${compState.frame==='none'?'selected':''}>Nessuna Cornice</option>
              </select>
            </div>
            <div class="field"><label>Simbolo rapido</label><input id="cmp-symbol" type="text" value="${PFS.escapeHtml(compState.symbol)}"></div>
          </div>
          <div class="grid-2">
            <div class="field"><label>Colore Fondo</label><input id="cmp-bg" type="color" value="${compState.bgColor}"></div>
            <div class="field"><label>Colore Cornice</label><input id="cmp-acc" type="color" value="${compState.accent}"></div>
          </div>
          <div class="field"><label>Carica immagine (PNG / JPG / WebP)</label><input id="cmp-file" type="file" accept="image/*"></div>
          <div style="display:flex;gap:8px;margin-bottom:10px">
            <button class="btn btn-sm" id="cmp-rot90">↻ Ruota 90°</button>
            <button class="btn btn-sm" id="cmp-fliph">⇄ Rifletti</button>
            <button class="btn btn-sm" id="cmp-pick-base">🖼 Usa sprite esistente</button>
          </div>
          <div class="grid-2">
            <div class="field"><label>Scala (${compState.scale.toFixed(2)})</label><input id="cmp-scale" type="range" min="0.4" max="2.0" step="0.05" value="${compState.scale}"></div>
            <div class="field"><label>Luminosità (${compState.brightness}%)</label><input id="cmp-bri" type="range" min="50" max="180" value="${compState.brightness}"></div>
            <div class="field"><label>Contrasto (${compState.contrast}%)</label><input id="cmp-con" type="range" min="50" max="180" value="${compState.contrast}"></div>
          </div>
        </div>
      </div>
    `;
    drawComposer();

    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.oninput = () => { fn(el.value); drawComposer(); }; };
    bind('cmp-name', v => compState.name = v.trim() || 'GFX_goal_custom');
    bind('cmp-frame', v => compState.frame = v);
    bind('cmp-symbol', v => compState.symbol = v);
    bind('cmp-bg', v => compState.bgColor = v);
    bind('cmp-acc', v => compState.accent = v);
    bind('cmp-scale', v => compState.scale = parseFloat(v));
    bind('cmp-bri', v => compState.brightness = parseInt(v, 10));
    bind('cmp-con', v => compState.contrast = parseInt(v, 10));
    document.getElementById('cmp-preset').onchange = e => {
      const pr = PRESETS[e.target.value]; compState.preset = e.target.value;
      compState.width = pr.w; compState.height = pr.h; compState.folder = pr.folder;
      renderComposer(body);
    };
    document.getElementById('cmp-rot90').onclick = () => { compState.rotation = (compState.rotation + 90) % 360; drawComposer(); };
    document.getElementById('cmp-fliph').onclick = () => { compState.flipH = !compState.flipH; drawComposer(); };
    document.getElementById('cmp-pick-base').onclick = () => window.openFocusGfxPicker(name => {
      const img = new Image(); img.crossOrigin = 'anonymous';
      img.onload = () => { compState.customImg = img; drawComposer(); };
      img.src = PFS.resolveSpriteUrl(name);
    });
    document.getElementById('cmp-file').onchange = e => {
      const file = e.target.files[0]; if (!file) return;
      const img = new Image();
      img.onload = () => { compState.customImg = img; drawComposer(); };
      img.src = URL.createObjectURL(file);
    };

    const applyToFocus = async (returnToFocus) => {
      const canvas = document.getElementById('comp-canvas');
      const dataUrl = canvas.toDataURL('image/png');
      PFS.project.customIcons = PFS.project.customIcons || {};
      PFS.project.customIcons[compState.name] = dataUrl;
      const targetFocus = (PFS.project.focuses || []).find(f => f.id === (PFS.editingFocusGfxId || PFS.selectedFocusId));
      if (targetFocus) { targetFocus.sprite = compState.name; if (compState.symbol) targetFocus.icon = compState.symbol; }
      PFS.save();
      await fetch('/api/gfx/export-icon', {
        method: 'POST',
        body: JSON.stringify({ data_url: dataUrl, name: compState.name, format: 'tga', folder: compState.folder, width: compState.width, height: compState.height, register_gfx: true })
      });
      PFS.toast('GFX salvata e applicata al focus: ' + compState.name, 'ok');
      if (returnToFocus) {
        PFS.editingFocusGfxId = null;
        const navBtn = document.querySelector('.nav-item[data-view="focus"]');
        if (navBtn) navBtn.click();
      }
    };

    document.getElementById('cmp-exp-tga').onclick = async () => {
      const dataUrl = document.getElementById('comp-canvas').toDataURL('image/png');
      const res = await fetch('/api/gfx/export-icon', {
        method: 'POST',
        body: JSON.stringify({ data_url: dataUrl, name: compState.name, format: 'tga', folder: compState.folder, width: compState.width, height: compState.height, register_gfx: true })
      }).then(r => r.json());
      if (res.ok) PFS.toast('Salvata TGA 32-bit: ' + res.path, 'ok');
      else PFS.toast(res.error || 'Errore', 'err');
    };
    document.getElementById('cmp-exp-png').onclick = async () => {
      const dataUrl = document.getElementById('comp-canvas').toDataURL('image/png');
      const res = await fetch('/api/gfx/export-icon', {
        method: 'POST',
        body: JSON.stringify({ data_url: dataUrl, name: compState.name, format: 'png', folder: compState.folder, width: compState.width, height: compState.height, register_gfx: false })
      }).then(r => r.json());
      if (res.ok) PFS.toast('Salvata PNG: ' + res.path, 'ok');
    };
    document.getElementById('cmp-apply-focus').onclick = () => applyToFocus(false);
    const saveRet = document.getElementById('cmp-save-return');
    if (saveRet) saveRet.onclick = () => applyToFocus(true);
    const cancelLink = document.getElementById('cmp-cancel-link');
    if (cancelLink) cancelLink.onclick = () => { PFS.editingFocusGfxId = null; renderComposer(body); };
  }

  function drawComposer() {
    const c = document.getElementById('comp-canvas'); if (!c) return;
    const ctx = c.getContext('2d');
    const w = c.width, h = c.height, cx = w / 2, cy = h / 2;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    if (compState.frame === 'brass') ctx.arc(cx, cy, 108, 0, Math.PI * 2);
    else if (compState.frame === 'hexagon') {
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        const px = cx + Math.cos(a) * 108, py = cy + Math.sin(a) * 108;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (compState.frame === 'shield') {
      ctx.moveTo(cx, 20); ctx.lineTo(w - 28, 52); ctx.lineTo(w - 40, 152);
      ctx.quadraticCurveTo(cx, 240, cx, 240); ctx.quadraticCurveTo(40, 152, 40, 152); ctx.lineTo(28, 52); ctx.closePath();
    } else ctx.rect(18, 18, w - 36, h - 36);
    ctx.fillStyle = compState.bgColor; ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.filter = `brightness(${compState.brightness}%) contrast(${compState.contrast}%)`;
    ctx.translate(cx, cy);
    ctx.scale(compState.flipH ? -compState.scale : compState.scale, compState.scale);
    ctx.rotate(compState.rotation * Math.PI / 180);
    if (compState.customImg) ctx.drawImage(compState.customImg, -104, -104, 208, 208);
    else {
      ctx.font = 'bold 116px "Segoe UI Emoji", "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff5dc'; ctx.fillText(compState.symbol || '★', 0, 8);
    }
    ctx.restore();
    if (compState.frame !== 'none') {
      ctx.strokeStyle = compState.accent; ctx.lineWidth = 10; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();

    const fileBase = compState.name.replace(/^GFX_/, '');
    const code = document.getElementById('cmp-gfx-code');
    if (code) code.textContent = `spriteTypes = {\n\tspriteType = {\n\t\tname = "${compState.name}"\n\t\ttexturefile = "gfx/interface/${compState.folder}/${fileBase}.tga"\n\t}\n}`;
  }

  // ==================== 3. SPRITE & TEXTURE BROWSER ====================
  async function renderSprites(body) {
    body.innerHTML = `
      <div class="card">
        <div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap">
          <input id="sp-q" type="text" placeholder="Cerca sprite (.gfx / .dds / .tga)..." style="max-width:340px">
          <select id="sp-cat" style="width:150px">
            <option value="all">Tutti</option>
            <option value="goals">Focus / Goals</option>
            <option value="ideas">Ideas / Spirits</option>
            <option value="gui">GUI &amp; Altro</option>
          </select>
          <button class="btn btn-accent btn-sm" id="sp-search">Cerca</button>
          <span id="sp-meta" class="pill pill-subtle"></span>
        </div>
        <div id="sp-grid" class="gfx-picker-grid" style="max-height:520px">Caricamento...</div>
      </div>
    `;
    const load = async () => {
      const q = document.getElementById('sp-q').value || '';
      const cat = document.getElementById('sp-cat').value || 'all';
      const res = await fetch(`/api/gfx/sprites?q=${encodeURIComponent(q)}&cat=${cat}&limit=100`).then(r => r.json());
      const grid = document.getElementById('sp-grid');
      document.getElementById('sp-meta').textContent = res.ok ? `${res.total} totali` : '';
      if (!res.ok || !res.sprites || !res.sprites.length) {
        grid.innerHTML = '<p style="color:var(--text-dim);grid-column:1/-1">Nessuno sprite trovato.</p>';
        return;
      }
      grid.innerHTML = res.sprites.map(s => `
        <button class="gfx-tile sp-item" data-name="${PFS.escapeHtml(s.name)}" title="Clicca per aprire nell'Icon Composer">
          <img src="${s.img_url}" loading="lazy" onerror="this.style.opacity='0.2'">
          <span>${PFS.escapeHtml(s.name)}</span>
        </button>
      `).join('');
      grid.querySelectorAll('.sp-item').forEach(b => {
        b.onclick = () => {
          compState.name = b.dataset.name;
          const img = new Image(); img.crossOrigin = 'anonymous';
          img.onload = () => { compState.customImg = img; activeTab = 'composer'; renderGfxView(document.getElementById('viewport')); };
          img.src = PFS.resolveSpriteUrl(b.dataset.name);
        };
      });
    };
    document.getElementById('sp-search').onclick = load;
    document.getElementById('sp-cat').onchange = load;
    document.getElementById('sp-q').onkeydown = e => { if (e.key === 'Enter') load(); };
    load();
  }
})();
