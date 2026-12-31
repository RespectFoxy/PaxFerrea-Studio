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
    panX: 32,
    panY: 32,
    resW: 1920,
    resH: 1080,
    simMode: false,
    snapGrid: true,
    undoStack: [],
    treeQ: '',
    fsMode: false,
    leftOpen: true,
    rightOpen: true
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
      let activeCat = guiState.browserCat || 'CORE';
      let activeSrc = guiState.browserSrc || 'all';
      let showAll = false;
      root.innerHTML = `<div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
          <div>
            <h3 style="margin:0">Menu Schermate GUI (.gui)</h3>
            <p style="color:var(--text-muted);margin:2px 0 0;font-size:0.82rem">Scegli la schermata di Hearts of Iron IV da ispezionare e modificare visivamente.</p>
          </div>
          <div style="display:flex;gap:4px">
            <button class="btn btn-sm ${activeSrc==='all'?'btn-accent':''}" data-gsrc="all">Tutte</button>
            <button class="btn btn-sm ${activeSrc==='mod'?'btn-accent':''}" data-gsrc="mod">Solo Mod</button>
            <button class="btn btn-sm ${activeSrc==='vanilla'?'btn-accent':''}" data-gsrc="vanilla">Solo Vanilla</button>
          </div>
        </div>
        <div style="display:flex;gap:8px;margin-bottom:10px">
          <input id="gm-q" type="text" placeholder="Cerca schermata (es. focus, politics, topbar, decision, air, navy)..." style="max-width:480px">
        </div>
        <div id="gm-cats" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px"></div>
        <div id="gm-content">Caricamento schermate...</div>
      </div>`;
      if (!guiState.files.length) {
        const res = await fetch('/api/gfx/guis').then(r => r.json());
        if (res.ok) guiState.files = res.files || [];
      }
      const drawMenu = () => {
        const q = (document.getElementById('gm-q').value || '').toLowerCase();
        const catsEl = document.getElementById('gm-cats');
        const cont = document.getElementById('gm-content');
        const bySrc = guiState.files.filter(f => activeSrc === 'all' || f.source === activeSrc);
        const catCounts = {};
        let coreCount = 0;
        bySrc.forEach(f => {
          if (f.is_core) coreCount++;
          const c = f.category || 'Componenti Minori';
          catCounts[c] = (catCounts[c] || 0) + 1;
        });
        const catOrder = Object.keys(catCounts).sort((a, b) => catCounts[b] - catCounts[a]);
        catsEl.innerHTML = [
          `<button class="subtab ${activeCat==='CORE'?'active':''}" data-gcat="CORE">⭐ Principali (${coreCount})</button>`,
          ...catOrder.map(c => `<button class="subtab ${activeCat===c?'active':''}" data-gcat="${PFS.escapeHtml(c)}">${PFS.escapeHtml(c)} (${catCounts[c]})</button>`),
          `<button class="subtab ${activeCat==='ALL'?'active':''}" data-gcat="ALL">Tutte (${bySrc.length})</button>`
        ].join('');
        catsEl.querySelectorAll('[data-gcat]').forEach(b => b.onclick = () => {
          activeCat = b.dataset.gcat; guiState.browserCat = activeCat; showAll = false; drawMenu();
        });

        const filtered = bySrc.filter(f => {
          const matchQ = !q || f.name.toLowerCase().includes(q) || (f.friendly_name||'').toLowerCase().includes(q) || (f.category||'').toLowerCase().includes(q) || (f.desc||'').toLowerCase().includes(q);
          if (!matchQ) return false;
          if (q) return true;
          if (activeCat === 'ALL') return true;
          if (activeCat === 'CORE') return !!f.is_core;
          return (f.category || 'Componenti Minori') === activeCat;
        });
        if (!filtered.length) { cont.innerHTML = '<p style="color:var(--text-dim)">Nessuna schermata .gui trovata con questo filtro.</p>'; return; }
        const limit = (showAll || q || activeCat !== 'ALL') ? filtered.length : 80;
        const visible = filtered.slice(0, limit);
        const groups = {};
        visible.forEach(f => { const c = f.category || 'Componenti Minori'; (groups[c] = groups[c] || []).push(f); });
        cont.innerHTML = Object.keys(groups).sort().map(cat => `
          <h4 style="color:var(--accent-2);margin:14px 0 8px;border-bottom:1px solid var(--border);padding-bottom:4px">${PFS.escapeHtml(cat)} (${groups[cat].length})</h4>
          <div class="gui-menu-grid">
            ${groups[cat].map(f => `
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
        `).join('') + (filtered.length > limit ? `<div style="text-align:center;margin-top:14px"><button class="btn btn-accent btn-sm" id="gm-show-all">Mostra tutte le ${filtered.length} schermate</button></div>` : '');
        const sa = document.getElementById('gm-show-all');
        if (sa) sa.onclick = () => { showAll = true; drawMenu(); };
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
      root.querySelectorAll('[data-gsrc]').forEach(b => b.onclick = () => {
        activeSrc = b.dataset.gsrc; guiState.browserSrc = activeSrc;
        root.querySelectorAll('[data-gsrc]').forEach(x => x.classList.toggle('btn-accent', x === b));
        drawMenu();
      });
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
      <div class="${guiState.fsMode ? 'fs-workspace' : ''}" id="gui-fs-wrap" style="display:flex;flex-direction:column;gap:8px">
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
        <button class="btn btn-sm" id="ge-pick-screen" title="Scegli schermata da menu categorizzato">🧭 Schermata: <strong>${PFS.escapeHtml(guiState.docName ? guiState.docName.replace(/\.gui$/i,'').replace(/_/g,' ') : 'Scegli...')}</strong> ▾</button>
        <button class="btn btn-sm ${!guiState.simMode?'btn-accent':''}" id="ge-mode-edit">✏ Modifica</button>
        <button class="btn btn-sm ${guiState.simMode?'btn-accent':''}" id="ge-mode-sim">▶ Simula</button>
        <button class="btn btn-sm" id="ge-zout">−</button>
        <span class="pill pill-subtle" id="ge-zlbl">${Math.round(guiState.zoom*100)}%</span>
        <button class="btn btn-sm" id="ge-zin">＋</button>
        <button class="btn btn-sm" id="ge-fit" title="Centra e adatta la finestra">⌖ Centra</button>
        <button class="btn btn-sm" id="ge-snap">${guiState.snapGrid?'⊞ Griglia':'⊞ Libera'}</button>
        <button class="btn btn-sm" id="ge-undo" ${guiState.undoStack.length?'':'disabled'}>↶ Undo</button>
        <div style="flex:1"></div>
        <button class="btn btn-sm" id="ge-tog-l">${guiState.leftOpen?'◀ Sezioni':'▶ Sezioni'}</button>
        <button class="btn btn-sm" id="ge-tog-r">${guiState.rightOpen?'Proprietà ▶':'◀ Proprietà'}</button>
        <button class="btn btn-accent btn-sm" id="ge-fs">${guiState.fsMode?'⛶ Esci':'⛶ Fullscreen'}</button>
        <button class="btn btn-accent btn-sm" id="ge-save">💾 Salva</button>
      </div>
      <div class="gui-editor-layout" style="grid-template-columns:${guiState.leftOpen?'240px ':''}minmax(0,1fr)${guiState.rightOpen?' 300px':''};flex:1;min-height:0">
        <div class="gui-tree-panel ${guiState.leftOpen?'':'fs-drawer-collapsed'}">
          <input id="ge-tree-q" type="text" placeholder="Filtra elementi..." value="${PFS.escapeHtml(guiState.treeQ)}">
          <div style="display:flex;gap:4px">
            <button class="btn btn-sm" id="ge-add-ico" style="flex:1">+ Img</button>
            <button class="btn btn-sm" id="ge-add-btn" style="flex:1">+ Btn</button>
            <button class="btn btn-sm" id="ge-add-txt" style="flex:1">+ Txt</button>
          </div>
          <button class="btn btn-sm" id="ge-hide-tut" title="Nascondi icone tutorial e debug">✨ Nascondi Tutorial/Debug</button>
          <div id="ge-tree" style="display:flex;flex-direction:column;gap:5px"></div>
        </div>
        <div class="gui-stage-wrap" id="ge-stage-wrap">
          <div class="gui-stage" id="ge-stage"></div>
        </div>
        <div class="gui-props-panel ${guiState.rightOpen?'':'fs-drawer-collapsed'}" id="ge-props" style="box-sizing:border-box;overflow-x:hidden"></div>
      </div>
      </div>
    `;

    if (!guiState.files.length) {
      const res = await fetch('/api/gfx/guis').then(r => r.json());
      if (res.ok) guiState.files = res.files || [];
    }
    const pickBtn = document.getElementById('ge-pick-screen');
    if (pickBtn) pickBtn.onclick = () => {
      guiState.docPath = '';
      window.renderGuiView(document.getElementById('viewport'));
    };

    document.getElementById('ge-mode-edit').onclick = () => { guiState.simMode = false; renderGuiEditor(body); };
    document.getElementById('ge-mode-sim').onclick = () => { guiState.simMode = true; renderGuiEditor(body); };
    const applyGuiTransform = () => {
      const stage = document.getElementById('ge-stage');
      const lbl = document.getElementById('ge-zlbl');
      if (stage) stage.style.transform = `translate3d(${guiState.panX}px,${guiState.panY}px,0) scale(${guiState.zoom})`;
      if (lbl) lbl.textContent = Math.round(guiState.zoom * 100) + '%';
    };
    const fitGuiStage = () => {
      const wrap = document.getElementById('ge-stage-wrap');
      const stage = document.getElementById('ge-stage');
      if (!wrap || !stage) return;
      const sw = parseFloat(stage.style.width) || 760;
      const sh = parseFloat(stage.style.height) || 480;
      const z = Math.max(0.15, Math.min(2.0, Math.min((wrap.clientWidth - 48) / sw, (wrap.clientHeight - 48) / sh)));
      guiState.zoom = +z.toFixed(2);
      guiState.panX = Math.round((wrap.clientWidth - sw * guiState.zoom) / 2);
      guiState.panY = Math.round((wrap.clientHeight - sh * guiState.zoom) / 2);
      applyGuiTransform();
    };
    document.getElementById('ge-zout').onclick = () => { guiState.zoom = Math.max(0.1, +(guiState.zoom / 1.18).toFixed(2)); applyGuiTransform(); };
    document.getElementById('ge-zin').onclick = () => { guiState.zoom = Math.min(4.0, +(guiState.zoom * 1.18).toFixed(2)); applyGuiTransform(); };
    const fitBtn = document.getElementById('ge-fit');
    if (fitBtn) fitBtn.onclick = fitGuiStage;

    const stageWrap = document.getElementById('ge-stage-wrap');
    if (stageWrap) {
      stageWrap.onwheel = e => {
        e.preventDefault();
        const rect = stageWrap.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const oldZ = guiState.zoom;
        const newZ = Math.max(0.1, Math.min(4.0, +(oldZ * (e.deltaY > 0 ? 0.88 : 1.14)).toFixed(3)));
        const ratio = newZ / oldZ;
        guiState.panX = mx - (mx - guiState.panX) * ratio;
        guiState.panY = my - (my - guiState.panY) * ratio;
        guiState.zoom = newZ;
        applyGuiTransform();
      };
      let gPan = null;
      let gRaf = false;
      stageWrap.onmousedown = e => {
        if (e.button !== 0 && e.button !== 1) return;
        if (e.target.closest('.gui-el, .resize-handle')) return;
        e.preventDefault();
        gPan = { sx: e.clientX, sy: e.clientY, ox: guiState.panX, oy: guiState.panY };
        stageWrap.classList.add('is-panning');
      };
      window.addEventListener('mousemove', e => {
        if (!gPan) return;
        guiState.panX = gPan.ox + (e.clientX - gPan.sx);
        guiState.panY = gPan.oy + (e.clientY - gPan.sy);
        if (!gRaf) { gRaf = true; requestAnimationFrame(() => { gRaf = false; applyGuiTransform(); }); }
      });
      window.addEventListener('mouseup', () => {
        if (gPan) { gPan = null; stageWrap.classList.remove('is-panning'); }
      });
    }
    document.getElementById('ge-snap').onclick = () => { guiState.snapGrid = !guiState.snapGrid; renderGuiEditor(body); };
    const fsBtn = document.getElementById('ge-fs');
    if (fsBtn) fsBtn.onclick = () => { guiState.fsMode = !guiState.fsMode; renderGuiEditor(body); };
    const tlBtn = document.getElementById('ge-tog-l');
    if (tlBtn) tlBtn.onclick = () => { guiState.leftOpen = !guiState.leftOpen; renderGuiEditor(body); };
    const trBtn = document.getElementById('ge-tog-r');
    if (trBtn) trBtn.onclick = () => { guiState.rightOpen = !guiState.rightOpen; renderGuiEditor(body); };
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
    const htBtn = document.getElementById('ge-hide-tut');
    if (htBtn) htBtn.onclick = () => {
      const win = guiState.windows[guiState.winIdx]; if (!win) return;
      let count = 0;
      const walk = n => {
        const nm = (n.name || '').toLowerCase();
        if (nm.includes('tutorial') || nm.includes('debug')) { guiState.hiddenIds.add(n._id); count++; }
        (n.children || []).forEach(walk);
      };
      walk(win);
      PFS.toast(count ? `Nascosti ${count} elementi tutorial/debug.` : 'Nessun elemento tutorial/debug trovato.', 'ok');
      renderGuiAll();
    };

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

  function classifyGuiNode(node) {
    const nt = (node.type || '').toLowerCase();
    const nm = (node.name || '').toLowerCase();
    const friendly = (node.name || node.type || 'Elemento').replace(/_/g, ' ');
    if (nm.includes('background') || nm.includes('_bg') || nm.includes('frame') || nm.includes('border') || nm.includes('stripes'))
      return { sec: 'bg', secLbl: '🖼️ Sfondi & Cornici', friendly, desc: 'Immagine di sfondo, cornice o decorazione.' };
    if (nt.includes('button') || nm.includes('btn') || nm.includes('close') || nm.includes('zoom') || nm.includes('clear'))
      return { sec: 'btn', secLbl: '🔘 Bottoni & Controlli', friendly, desc: 'Pulsante interattivo cliccabile in gioco.' };
    if (nt.includes('text') || nt.includes('editbox') || nm.includes('title') || nm.includes('desc'))
      return { sec: 'txt', secLbl: '🔤 Testi & Titoli', friendly, desc: 'Testo, etichetta o campo di ricerca.' };
    if (nt.includes('icon') || nm.includes('glow') || nm.includes('flag') || nm.includes('portrait'))
      return { sec: 'ico', secLbl: '✨ Icone & Immagini', friendly, desc: 'Icona, bandiera, ritratto o effetto grafico.' };
    return { sec: 'box', secLbl: '📦 Riquadri & Sezioni', friendly, desc: 'Contenitore che raggruppa altri elementi.' };
  }

  function renderGuiTree() {
    const el = document.getElementById('ge-tree'); if (!el) return;
    const win = guiState.windows[guiState.winIdx];
    if (!win) { el.innerHTML = '<div style="color:var(--text-dim);font-size:0.78rem;padding:8px">Seleziona una schermata .gui in alto per visualizzarla graficamente.</div>'; return; }
    const q = (guiState.treeQ || '').toLowerCase();
    const isAdv = PFS.prefs && PFS.prefs.mode === 'advanced';
    const order = ['bg', 'btn', 'txt', 'ico', 'box'];
    const labels = {
      bg: '🖼️ Sfondi & Cornici',
      btn: '🔘 Bottoni & Controlli',
      txt: '🔤 Testi & Titoli',
      ico: '✨ Icone & Immagini',
      box: '📦 Riquadri & Sezioni'
    };
    const groups = { bg: [], btn: [], txt: [], ico: [], box: [] };
    const walk = node => {
      const name = node.name || node.type || '';
      const info = classifyGuiNode(node);
      if (!q || name.toLowerCase().includes(q) || info.friendly.toLowerCase().includes(q) || (node.type||'').toLowerCase().includes(q)) {
        groups[info.sec].push({ node, info });
      }
      (node.children || []).forEach(c => walk(c));
    };
    walk(win);
    el.innerHTML = order.filter(k => groups[k].length).map(k => `
      <details open style="border:1px solid var(--border);border-radius:7px;background:rgba(0,0,0,0.18);padding:4px">
        <summary style="cursor:pointer;font-size:0.75rem;font-weight:700;color:var(--accent-2);padding:3px 4px">${labels[k]} <span style="color:var(--text-dim)">(${groups[k].length})</span></summary>
        <div style="display:flex;flex-direction:column;gap:2px;margin-top:3px">
          ${groups[k].map(({ node, info }) => {
            const spName = (node.props && (node.props.spriteType || node.props.quadTextureSprite)) || '';
            const sp = guiState.sprites[spName];
            const ico = sp && sp.img_url ? `<img src="${sp.img_url}" onerror="this.style.display='none'">` : (k==='btn'?'🔘':k==='txt'?'T':k==='bg'?'🖼️':k==='ico'?'✨':'📦');
            return `<div class="gui-tree-item ${node._id===guiState.selectedId?'selected':''}" data-id="${node._id}" title="${PFS.escapeHtml(info.desc + ' (' + (node.name||'') + ')')}">
              <span class="gui-tree-thumb">${ico}</span>
              <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:0.76rem">${PFS.escapeHtml(isAdv ? (node.name || info.friendly) : info.friendly)}</span>
              <span class="ge-eye" data-id="${node._id}" style="opacity:${guiState.hiddenIds.has(node._id)?0.35:0.9}">👁</span>
            </div>`;
          }).join('')}
        </div>
      </details>
    `).join('');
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
    stage.style.transform = `translate3d(${guiState.panX}px,${guiState.panY}px,0) scale(${guiState.zoom})`;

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
        img.onerror = () => { img.style.display = 'none'; div.classList.add('wireframe'); };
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
    const CATS = [
      { id: 'all', lbl: 'Tutti', desc: 'Tutti gli sprite e le texture registrate nella Mod e in HOI4 Vanilla.' },
      { id: 'goals', lbl: '🌳 Focus', desc: 'Icone per gli Alberi dei Focus Nazionali (96×96, cartella gfx/interface/goals).' },
      { id: 'ideas', lbl: '✨ Spiriti & Leggi', desc: 'Icone per Spiriti Nazionali, Leggi, Consiglieri e MIO.' },
      { id: 'portraits', lbl: '👤 Ritratti', desc: 'Ritratti di leader, generali, ammiragli, operativi e scienziati.' },
      { id: 'events', lbl: '📰 Eventi', desc: 'Immagini fotografiche per finestre eventi e giornali.' },
      { id: 'decisions', lbl: '📜 Decisioni', desc: 'Icone e banner per decisioni nazionali e categorie.' },
      { id: 'tech', lbl: '🔬 Tech & Mezzi', desc: 'Icone di tecnologie, dottrine, carri, aerei e navi.' },
      { id: 'units', lbl: '⚔️ Unità & Tratti', desc: 'Pedine divisioni, battaglioni, tratti e medaglie.' },
      { id: 'flags', lbl: '🏳 Bandiere & Ideologie', desc: 'Simboli delle ideologie, autonomie, fazioni e bandiere.' },
      { id: 'gui', lbl: '🖥 Interfaccia & Bottoni', desc: 'Sfondi, cornici, bottoni ed elementi grafici delle finestre .gui.' }
    ];
    let curCat = 'all';
    let curPage = 0;
    const pageSize = 120;
    let totalItems = 0;

    body.innerHTML = `
      <div class="card">
        <div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap;align-items:center">
          <input id="sp-q" type="text" placeholder="Cerca sprite (.gfx / .dds / .tga)..." style="max-width:340px">
          <button class="btn btn-accent btn-sm" id="sp-search">Cerca</button>
          <span id="sp-meta" class="pill pill-subtle"></span>
          <div style="flex:1"></div>
          <div id="sp-pager-top" style="display:flex;gap:4px;align-items:center"></div>
        </div>
        <div id="sp-cats" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px"></div>
        <div id="sp-cat-desc" style="font-size:0.78rem;color:var(--text-muted);margin-bottom:10px;padding:6px 10px;background:rgba(255,255,255,0.03);border-left:3px solid var(--accent);border-radius:4px"></div>
        <div id="sp-grid" class="gfx-picker-grid" style="max-height:62vh;overflow-y:auto">Caricamento...</div>
        <div style="display:flex;justify-content:center;gap:8px;align-items:center;margin-top:12px;flex-wrap:wrap" id="sp-pager-bot"></div>
      </div>
    `;

    const bindTiles = (grid) => {
      grid.querySelectorAll('.sp-item').forEach(b => {
        b.onclick = () => {
          compState.name = b.dataset.name;
          const img = new Image(); img.crossOrigin = 'anonymous';
          img.onload = () => { compState.customImg = img; activeTab = 'composer'; renderGfxView(document.getElementById('viewport')); };
          img.src = PFS.resolveSpriteUrl(b.dataset.name);
        };
      });
    };

    const drawPager = (totalPages) => {
      const html = `
        <button class="btn btn-sm sp-pg" data-pg="0" ${curPage<=0?'disabled':''}>⏮</button>
        <button class="btn btn-sm sp-pg" data-pg="${curPage-1}" ${curPage<=0?'disabled':''}>◀ Prec</button>
        <span class="pill pill-subtle">Pagina ${curPage + 1} / ${totalPages}</span>
        <button class="btn btn-sm sp-pg" data-pg="${curPage+1}" ${curPage+1>=totalPages?'disabled':''}>Succ ▶</button>
        <button class="btn btn-sm sp-pg" data-pg="${totalPages-1}" ${curPage+1>=totalPages?'disabled':''}>⏭</button>
        ${(curPage + 1 < totalPages) ? `<button class="btn btn-accent btn-sm" id="sp-load-more">⬇ Carica altri +${pageSize}</button>` : ''}
      `;
      document.getElementById('sp-pager-top').innerHTML = html;
      document.getElementById('sp-pager-bot').innerHTML = html;
      body.querySelectorAll('.sp-pg').forEach(b => b.onclick = () => {
        curPage = Math.max(0, Math.min(totalPages - 1, parseInt(b.dataset.pg, 10) || 0));
        load(false);
      });
      body.querySelectorAll('#sp-load-more').forEach(b => b.onclick = () => {
        curPage++;
        load(true);
      });
    };

    const load = async (append) => {
      const q = document.getElementById('sp-q').value || '';
      const offset = curPage * pageSize;
      const res = await fetch(`/api/gfx/sprites?q=${encodeURIComponent(q)}&cat=${curCat}&limit=${pageSize}&offset=${offset}`).then(r => r.json());
      const grid = document.getElementById('sp-grid');
      totalItems = res.ok ? (res.total || 0) : 0;
      const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
      document.getElementById('sp-meta').textContent = res.ok ? `${totalItems} sprite totali` : '';

      const counts = (res && res.counts) ? res.counts : {};
      const catsEl = document.getElementById('sp-cats');
      catsEl.innerHTML = CATS.map(c => `<button class="subtab ${curCat===c.id?'active':''}" data-sc="${c.id}">${c.lbl} (${counts[c.id] || 0})</button>`).join('');
      catsEl.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => {
        curCat = b.dataset.sc; curPage = 0; load(false);
      });
      const cMeta = CATS.find(c => c.id === curCat) || CATS[0];
      document.getElementById('sp-cat-desc').textContent = cMeta.desc;

      if (!res.ok || !res.sprites || !res.sprites.length) {
        if (!append) grid.innerHTML = '<p style="color:var(--text-dim);grid-column:1/-1">Nessuno sprite trovato in questa categoria.</p>';
        drawPager(totalPages);
        return;
      }
      const chunk = res.sprites.map(s => `
        <button class="gfx-tile sp-item" data-name="${PFS.escapeHtml(s.name)}" title="Clicca per aprire nell'Icon Composer">
          <img src="${s.img_url}" loading="lazy" onerror="this.style.opacity='0.2'">
          <span>${PFS.escapeHtml(s.name)}</span>
        </button>
      `).join('');
      if (append) grid.insertAdjacentHTML('beforeend', chunk);
      else { grid.innerHTML = chunk; grid.scrollTop = 0; }
      bindTiles(grid);
      drawPager(totalPages);
    };

    document.getElementById('sp-search').onclick = () => { curPage = 0; load(false); };
    document.getElementById('sp-q').onkeydown = e => { if (e.key === 'Enter') { curPage = 0; load(false); } };
    load(false);
  }
})();
