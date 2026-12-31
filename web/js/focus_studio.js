/* Focus Studio v4.0 — HOI4-Authentic Focus Plates, Zero Unrelated Lines, Fullscreen Mouse-First Editor */
(function () {
  const GRID_X = 232;
  const GRID_Y = 166;
  const NODE_W = 198;
  const NODE_H = 128;
  const EMOJIS = ['👑', '🏭', '🏛', '⚔', '🛡', '🚢', '✈', '🚂', '💰', '📜', '🔬', '⚙', '🌾', '🤝', '🔥', '⭐'];

  let cam = { x: 80, y: 40, zoom: 1 };
  let camRaf = false;
  let draggingNode = null;
  let panning = null;
  let simMode = false;
  let fsMode = false;
  let drawerOpen = true;
  let linkMode = null; // null | 'prereq' | 'excl'
  let inspTab = 'base'; // 'base' | 'logic' | 'effects' | 'code'
  let sim = { date: new Date(1936, 0, 1), pp: 50, stab: 60, war: 45, done: {}, log: [] };
  let ctxMenuEl = null;

  function closeCtxMenu() {
    if (ctxMenuEl) { ctxMenuEl.remove(); ctxMenuEl = null; }
  }
  document.addEventListener('click', closeCtxMenu);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && fsMode) {
      fsMode = false;
      const vp = document.getElementById('viewport');
      if (PFS.currentView === 'focus' && vp) window.renderFocusView(vp);
    }
  });

  function buildFocusCode(f) {
    let s = `focus = {\n\tid = ${f.id}\n\ticon = ${f.sprite || 'GFX_goal_generic_construct_civ_factory'}\n\tx = ${f.x}\n\ty = ${f.y}\n\tcost = ${f.cost}\n`;
    if (f.relative_position_id) s += `\trelative_position_id = ${f.relative_position_id}\n`;
    if (f.cancel_if_invalid !== undefined) s += `\tcancel_if_invalid = ${f.cancel_if_invalid ? 'yes' : 'no'}\n`;
    if (f.continue_if_invalid) s += `\tcontinue_if_invalid = yes\n`;
    if (f.available_if_capitulated) s += `\tavailable_if_capitulated = yes\n`;
    if (f.filters && f.filters.length) s += `\tsearch_filters = { ${f.filters.join(' ')} }\n`;
    PFS.normPrereqGroups(f.prerequisites).forEach(g => { s += `\tprerequisite = { ${g.map(id => 'focus = ' + id).join(' ')} }\n`; });
    if (f.mutually_exclusive && f.mutually_exclusive.length) s += `\tmutually_exclusive = { ${f.mutually_exclusive.map(m => 'focus = ' + m).join(' ')} }\n`;
    if (f.available) s += `\tavailable = {\n${f.available.split('\n').map(l => '\t\t' + l).join('\n')}\n\t}\n`;
    if (f.bypass) s += `\tbypass = {\n${f.bypass.split('\n').map(l => '\t\t' + l).join('\n')}\n\t}\n`;
    if (f.ai_will_do_raw) s += `\tai_will_do = {\n${f.ai_will_do_raw.split('\n').map(l => '\t\t' + l).join('\n')}\n\t}\n`;
    else if (f.has_ai_will_do) s += `\tai_will_do = { factor = ${f.ai_factor != null ? f.ai_factor : 10} }\n`;
    if (f.extra_blocks) s += `\t${f.extra_blocks.split('\n').join('\n\t')}\n`;
    if (f.reward && String(f.reward).trim()) s += `\tcompletion_reward = {\n${String(f.reward).split('\n').map(l => '\t\t' + l).join('\n')}\n\t}\n`;
    else s += `\tcompletion_reward = {\n\t}\n`;
    s += `}`;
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
    if ((f.mutually_exclusive || []).some(id => sim.done[id])) return 'locked';
    const groups = PFS.normPrereqGroups(f.prerequisites);
    if (groups.length === 0) return 'avail';
    return groups.every(g => g.some(pid => sim.done[pid] || !byId[pid])) ? 'avail' : 'locked';
  }
  function summarizeRewards(text) {
    const out = [];
    String(text || '').split('\n').forEach(l => {
      let m;
      if ((m = l.match(/add_political_power\s*=\s*(-?\d+)/))) out.push(`⚖ ${m[1] > 0 ? '+' : ''}${m[1]} PP`);
      else if ((m = l.match(/add_stability\s*=\s*(-?\d*\.?\d+)/))) { const v = Math.round(parseFloat(m[1]) * 100); out.push(`🏛 ${v > 0 ? '+' : ''}${v}% Stab`); }
      else if ((m = l.match(/add_war_support\s*=\s*(-?\d*\.?\d+)/))) { const v = Math.round(parseFloat(m[1]) * 100); out.push(`⚔ ${v > 0 ? '+' : ''}${v}% War`); }
      else if ((m = l.match(/add_manpower\s*=\s*(-?\d+)/))) out.push(`👥 ${m[1] > 0 ? '+' : ''}${m[1]}`);
      else if ((m = l.match(/army_experience\s*=\s*(-?\d+)/))) out.push(`🎖 +${m[1]} XP`);
      else if ((m = l.match(/navy_experience\s*=\s*(-?\d+)/))) out.push(`⚓ +${m[1]} XP`);
      else if ((m = l.match(/air_experience\s*=\s*(-?\d+)/))) out.push(`✈ +${m[1]} XP`);
      else if (l.includes('industrial_complex')) out.push('🏭 +Civ');
      else if (l.includes('arms_factory')) out.push('🔧 +Mil');
      else if (l.includes('dockyard')) out.push('🚢 +Dock');
      else if (l.includes('add_ideas')) out.push('✨ Spirito');
      else if (l.includes('country_event')) out.push('📰 Evento');
    });
    return out.slice(0, 3);
  }
  function getHoverTip() {
    let el = document.getElementById('focus-hover-tooltip');
    if (!el) {
      el = document.createElement('div');
      el.id = 'focus-hover-tooltip';
      el.className = 'focus-hover-tooltip hidden';
      document.body.appendChild(el);
    }
    return el;
  }
  function hideHoverTip() {
    const el = document.getElementById('focus-hover-tooltip');
    if (el) el.classList.add('hidden');
  }
  function displayFocusTitle(f) {
    if (!f) return 'Focus';
    if (f.title && String(f.title).trim()) return String(f.title).trim();
    const raw = String(f.id || '').replace(/^[A-Za-z0-9]{2,4}_/, '').replace(/_/g, ' ').trim();
    if (!raw) return 'Focus';
    return raw.replace(/\b\w/g, c => c.toUpperCase());
  }

  function showHoverTip(e, f) {
    if (draggingNode) { hideHoverTip(); return; }
    const tip = getHoverTip();
    const sum = summarizeRewards(f.reward);
    const isAdv = PFS.prefs.mode === 'advanced';
    tip.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
        ${iconMarkup(f, 34)}
        <div>
          <div style="font-weight:700;color:#f3deb0;font-size:0.9rem">${PFS.escapeHtml(displayFocusTitle(f))}</div>
          <div style="font-size:0.68rem;color:#9eb0ca">Durata: ${f.cost * 7} giorni${isAdv ? ` · <code>${PFS.escapeHtml(f.id)}</code>` : ''}</div>
        </div>
      </div>
      ${f.desc ? `<div style="font-size:0.74rem;color:#c7c2b2;margin-bottom:6px;line-height:1.35">${PFS.formatHoi4Text(f.desc)}</div>` : ''}
      <div style="font-size:0.7rem;color:#d4af63;font-weight:700;margin-bottom:3px">Effetti al completamento:</div>
      <div style="display:flex;flex-wrap:wrap;gap:4px">${sum.length ? sum.map(s => `<span class="focus-fx-pill">${s}</span>`).join('') : '<span style="color:#9eb0ca;font-size:0.7rem">Nessun effetto rapido</span>'}</div>
    `;
    tip.style.left = Math.min(window.innerWidth - 326, e.clientX + 16) + 'px';
    tip.style.top = Math.min(window.innerHeight - 190, e.clientY + 14) + 'px';
    tip.classList.remove('hidden');
  }

  function applySimReward(text) {
    String(text || '').split('\n').forEach(l => {
      let m;
      if ((m = l.match(/add_political_power\s*=\s*(-?\d+)/))) sim.pp += parseInt(m[1], 10);
      if ((m = l.match(/add_stability\s*=\s*(-?\d*\.?\d+)/))) sim.stab = Math.max(0, Math.min(100, Math.round(sim.stab + parseFloat(m[1]) * 100)));
      if ((m = l.match(/add_war_support\s*=\s*(-?\d*\.?\d+)/))) sim.war = Math.max(0, Math.min(100, Math.round(sim.war + parseFloat(m[1]) * 100)));
    });
  }
  function iconMarkup(f, size) {
    const sz = size || 50;
    const url = PFS.resolveSpriteUrl(f.sprite);
    const fb = PFS.escapeHtml(f.icon || '⭐');
    if (!url) return `<span style="font-size:${Math.round(sz * 0.56)}px">${fb}</span>`;
    return `<img src="${url}" alt="" draggable="false" style="width:${sz}px;height:${sz}px;object-fit:contain" onerror="this.style.display='none';this.nextElementSibling.style.display='inline'"><span style="display:none;font-size:${Math.round(sz * 0.56)}px">${fb}</span>`;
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
      modal.querySelector('#gp-meta').textContent = res.ok ? `${res.total} sprite trovati` : 'Errore caricamento';
      const customKeys = Object.keys(PFS.project.customIcons || {});
      let html = customKeys.map(k => `<button class="gfx-tile" data-name="${PFS.escapeHtml(k)}"><img src="${PFS.project.customIcons[k]}"><span>${PFS.escapeHtml(k)}</span></button>`).join('');
      if (res.ok && res.sprites) {
        html += res.sprites.map(s => `<button class="gfx-tile" data-name="${PFS.escapeHtml(s.name)}"><img src="${s.img_url}" loading="lazy" onerror="this.style.opacity='0.2'"><span>${PFS.escapeHtml(s.name)}</span></button>`).join('');
      }
      grid.innerHTML = html || '<p style="color:var(--text-dim);grid-column:1/-1">Nessuna icona trovata.</p>';
      grid.querySelectorAll('.gfx-tile').forEach(b => b.onclick = () => { onPick(b.dataset.name); close(); });
    };
    modal.querySelector('#gp-go').onclick = load;
    modal.querySelector('#gp-cat').onchange = load;
    modal.querySelector('#gp-q').onkeydown = e => { if (e.key === 'Enter') load(); };
    load();
  };

  function slugifyFocusId(title, tag) {
    const clean = String(title || 'nuovo_focus')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'nuovo_focus';
    const pref = String(tag || 'MOD').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'MOD';
    return pref + '_' + clean;
  }

  function slugifyGfxName(raw) {
    const clean = String(raw || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    if (!clean) return 'GFX_goal_generic_construct_civ_factory';
    return /^GFX_/i.test(clean) ? ('GFX_' + clean.slice(4)) : ('GFX_' + clean);
  }

  function validateFocusMandatory(f) {
    const idStr = String((f && f.id) || '').trim();
    const gfxStr = String((f && f.sprite) || '').trim();
    const titleStr = String((f && f.title) || '').trim();
    const idOk = /^[A-Za-z][A-Za-z0-9_]+$/.test(idStr);
    const gfxOk = /^GFX_[A-Za-z0-9_]+$/.test(gfxStr);
    const titleOk = titleStr.length > 0;
    return {
      idOk,
      gfxOk,
      titleOk,
      allOk: idOk && gfxOk && titleOk
    };
  }

  function renameFocusIdSafe(oldId, newId) {
    if (!oldId || !newId || oldId === newId) return;
    const focuses = PFS.project.focuses || [];
    const target = focuses.find(x => x.id === oldId);
    if (!target) return;
    target.id = newId;
    if (PFS.selectedFocusId === oldId) PFS.selectedFocusId = newId;
    focuses.forEach(o => {
      if (o.relative_position_id === oldId) o.relative_position_id = newId;
      if (Array.isArray(o.mutually_exclusive)) {
        o.mutually_exclusive = o.mutually_exclusive.map(m => m === oldId ? newId : m);
      }
      if (Array.isArray(o.prerequisites)) {
        const groups = PFS.normPrereqGroups(o.prerequisites).map(g => g.map(p => p === oldId ? newId : p));
        o.prerequisites = groups.map(g => g.length === 1 ? g[0] : g);
      }
    });
  }

  function openFocusEditor(f, root) {
    if (!f) return;
    simMode = false;
    PFS.selectedFocusId = f.id;
    drawerOpen = true;
    inspTab = 'base';
    window.renderFocusView(root);
    requestAnimationFrame(() => {
      const card = document.getElementById('focus-edit-card');
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        card.classList.remove('card-flash');
        void card.offsetWidth;
        card.classList.add('card-flash');
      }
      const inp = document.getElementById('fc-title');
      if (inp) { inp.focus(); inp.select(); }
    });
  }

  function showNodeCtxMenu(e, f, byId, root) {
    closeCtxMenu();
    const menu = document.createElement('div');
    menu.className = 'ctx-menu';
    const items = [
      { ico: '✏️', lbl: 'Modifica Focus', fn: () => openFocusEditor(f, root) },
      { ico: '🖼', lbl: 'Cambia Icona GFX', fn: () => { window.openFocusGfxPicker(sp => { f.sprite = sp; PFS.save(); window.renderFocusView(root); }); } },
      { ico: '🔗', lbl: 'Collega Prerequisito (continuo)', fn: () => { PFS.selectedFocusId = f.id; linkMode = 'prereq'; PFS.toast('Clicca il focus prerequisito obbligatorio', 'ok'); window.renderFocusView(root); } },
      { ico: '┄', lbl: 'Collega OPPURE (tratteggiato)', fn: () => { PFS.selectedFocusId = f.id; linkMode = 'prereq_or'; PFS.toast('Clicca i focus alternativi (OPPURE / tratteggiato)', 'ok'); window.renderFocusView(root); } },
      { ico: '⇄', lbl: 'Rendi Esclusivo con...', fn: () => { PFS.selectedFocusId = f.id; linkMode = 'excl'; PFS.toast('Clicca il focus mutualmente esclusivo', 'ok'); window.renderFocusView(root); } },
      { ico: '⧉', lbl: 'Duplica Focus', fn: () => {
        const c = JSON.parse(JSON.stringify(f));
        c.id = f.id + '_copy'; c.x = (f.x || 0) + 1;
        PFS.project.focuses.push(c); PFS.selectedFocusId = c.id; PFS.save(); window.renderFocusView(root);
      }},
      { ico: '✂️', lbl: 'Rimuovi collegamenti', fn: () => {
        f.prerequisites = []; f.mutually_exclusive = [];
        PFS.project.focuses.forEach(o => {
          o.prerequisites = PFS.normPrereqGroups(o.prerequisites).map(g => g.filter(x => x !== f.id)).filter(g => g.length).map(g => g.length === 1 ? g[0] : g);
          o.mutually_exclusive = (o.mutually_exclusive || []).filter(x => x !== f.id);
        });
        PFS.save(); window.renderFocusView(root);
      }},
      { sep: true },
      { ico: '🗑', lbl: 'Elimina Focus', danger: true, fn: () => {
        PFS.project.focuses = PFS.project.focuses.filter(x => x.id !== f.id);
        PFS.selectedFocusId = null; PFS.save(); window.renderFocusView(root);
      }}
    ];
    items.forEach(it => {
      if (it.sep) {
        const sep = document.createElement('div');
        sep.className = 'ctx-sep';
        menu.appendChild(sep);
        return;
      }
      const b = document.createElement('button');
      if (it.danger) b.className = 'ctx-danger';
      b.innerHTML = `<span class="ctx-ico">${it.ico}</span><span class="ctx-lbl">${PFS.escapeHtml(it.lbl)}</span>`;
      b.onclick = ev => { ev.stopPropagation(); closeCtxMenu(); it.fn(); };
      menu.appendChild(b);
    });
    menu.style.left = Math.max(8, Math.min(window.innerWidth - 250, e.clientX)) + 'px';
    menu.style.top = Math.max(8, Math.min(window.innerHeight - 310, e.clientY)) + 'px';
    document.body.appendChild(menu);
    ctxMenuEl = menu;
  }

  window.renderFocusView = function (root) {
    const p = PFS.project;
    const isAdv = PFS.prefs.mode === 'advanced';
    if (!isAdv && inspTab === 'code') inspTab = 'base';
    const sel = p.focuses.find(f => f.id === PFS.selectedFocusId) || p.focuses[0] || null;
    if (sel) PFS.selectedFocusId = sel.id;
    const byId = {};
    (p.focuses || []).forEach(f => byId[f.id] = f);

    const parseSimpleEffectLines = (text) => {
      const lines = String(text || '').split('\n').map(l => l.trim()).filter(Boolean);
      const labels = [];
      let hasComplex = false;
      lines.forEach((l, idx) => {
        let m;
        if ((m = l.match(/^add_political_power\s*=\s*(-?\d+)$/))) labels.push({ idx, label: `⚖ ${m[1] > 0 ? '+' : ''}${m[1]} Potere Politico` });
        else if ((m = l.match(/^add_stability\s*=\s*(-?\d*\.?\d+)$/))) { const v = Math.round(parseFloat(m[1]) * 100); labels.push({ idx, label: `🏛 ${v > 0 ? '+' : ''}${v}% Stabilità` }); }
        else if ((m = l.match(/^add_war_support\s*=\s*(-?\d*\.?\d+)$/))) { const v = Math.round(parseFloat(m[1]) * 100); labels.push({ idx, label: `⚔ ${v > 0 ? '+' : ''}${v}% Supporto Bellico` }); }
        else if ((m = l.match(/^add_manpower\s*=\s*(-?\d+)$/))) labels.push({ idx, label: `👥 ${m[1] > 0 ? '+' : ''}${m[1]} Manpower` });
        else if ((m = l.match(/^army_experience\s*=\s*(-?\d+)$/))) labels.push({ idx, label: `🎖 +${m[1]} Esp. Esercito` });
        else if ((m = l.match(/^navy_experience\s*=\s*(-?\d+)$/))) labels.push({ idx, label: `⚓ +${m[1]} Esp. Marina` });
        else if ((m = l.match(/^air_experience\s*=\s*(-?\d+)$/))) labels.push({ idx, label: `✈ +${m[1]} Esp. Aviazione` });
        else hasComplex = true;
      });
      return { labels, hasComplex };
    };
    const selFx = sel ? parseSimpleEffectLines(sel.reward) : { labels: [], hasComplex: false };

    root.innerHTML = `
      <div class="${fsMode ? 'fs-workspace' : ''}" id="focus-root-shell" style="display:flex;flex-direction:column;gap:8px;${fsMode ? '' : 'height:calc(100vh - 104px)'}">
        ${simMode ? `
          <div class="sim-hud">
            <span class="sim-stat">📅 ${fmtDate(sim.date)}</span>
            <span class="sim-stat">${PFS.gameIcon('GFX_pol_power', '⚖', 16)} PP: ${sim.pp}</span>
            <span class="sim-stat">${PFS.gameIcon('GFX_stability_icon', '🏛', 16)} Stab: ${sim.stab}%</span>
            <span class="sim-stat">${PFS.gameIcon('GFX_war_support_icon', '⚔', 16)} War: ${sim.war}%</span>
            <span class="pill pill-ok">Clicca un focus dorato per completarlo</span>
            <div style="flex:1"></div>
            <button class="btn btn-sm" id="sim-reset">↺ Riavvia</button>
            <button class="btn btn-accent btn-sm" id="sim-exit">✏ Torna a Modifica</button>
          </div>
        ` : ''}
        <div class="studio-split" style="flex:1;min-height:0;grid-template-columns:${drawerOpen ? 'minmax(0,1fr) 360px' : 'minmax(0,1fr)'}">
          <div class="canvas-shell" id="focus-canvas" title="Doppio clic sullo sfondo per creare un focus · Tasto destro su un focus per il menu">
            <div class="canvas-toolbar">
              <button class="btn btn-sm ${!simMode ? 'btn-accent' : ''}" id="fc-mode-edit">✏ Modifica</button>
              <button class="btn btn-sm ${simMode ? 'btn-accent' : ''}" id="fc-mode-sim">🎮 Simula</button>
              ${!simMode ? `
                <button class="btn btn-sm" id="fc-add">＋ Focus</button>
                <button class="btn btn-sm ${linkMode==='prereq'?'btn-accent':''}" id="fc-link-pre" title="Collega prerequisito obbligatorio (linea continua)">🔗 Collega</button>
                <button class="btn btn-sm ${linkMode==='prereq_or'?'btn-accent':''}" id="fc-link-or" title="Collega prerequisito alternativo OPPURE (linea tratteggiata)">┄ Collega OPPURE</button>
                <button class="btn btn-sm ${linkMode==='excl'?'btn-accent':''}" id="fc-link-ex" title="Mutualmente esclusivo: poi clicca un altro focus">⇄ Esclusivo</button>
                <button class="btn btn-sm" id="fc-import">📂 Importa .txt</button>
              ` : ''}
              <button class="btn btn-sm" id="fc-fit">⌖ Centra</button>
              <span class="pill pill-subtle" id="fc-zoom-lbl">${Math.round(cam.zoom * 100)}%</span>
              <div style="flex:1"></div>
              <button class="btn btn-sm" id="fc-drawer-btn">${drawerOpen ? '▶ Nascondi Ispettore' : '◀ Apri Ispettore'}</button>
              <button class="btn btn-accent btn-sm" id="fc-fs-btn">${fsMode ? '⛶ Esci Fullscreen' : '⛶ Fullscreen'}</button>
            </div>
            <div class="focus-world" id="focus-world" style="transform:translate(${cam.x}px,${cam.y}px) scale(${cam.zoom})">
              <svg id="focus-svg" width="3600" height="2200" style="position:absolute;left:-400px;top:-200px;overflow:visible"></svg>
              <div id="focus-ghost-slot" class="focus-ghost-slot hidden"></div>
              <div id="focus-excl-badges"></div>
              <div id="focus-nodes"></div>
            </div>
          </div>

          <div class="inspector ${drawerOpen ? '' : 'fs-drawer-collapsed'}" id="focus-inspector" style="overflow-y:auto">
            <div class="card">
              <h3>Anteprima Live HOI4</h3>
              ${sel ? `
                <div class="hoi4-focus-card">
                  <div class="hoi4-focus-icon">${iconMarkup(sel, 52)}</div>
                  <div style="min-width:0">
                    <div id="fc-prev-title" style="font-weight:700;color:#f3deb0;font-size:1rem">${PFS.escapeHtml(displayFocusTitle(sel))}</div>
                    <div id="fc-prev-sub" style="font-size:0.74rem;color:#c9b486;margin-top:2px">Durata: ${sel.cost * 7} giorni${isAdv ? ` · <code>${PFS.escapeHtml(sel.id)}</code>` : ''}</div>
                    <div id="fc-prev-desc" style="font-size:0.73rem;color:#a89b80;margin-top:4px;line-height:1.35">${PFS.formatHoi4Text(sel.desc || '')}</div>
                  </div>
                </div>
                <div style="display:flex;gap:6px;margin-top:10px">
                  <button class="btn btn-sm" id="fc-pick-gfx" style="flex:1">🖼 Scegli Icona</button>
                  <button class="btn btn-accent btn-sm" id="fc-edit-gfx" style="flex:1">🎨 Modifica GFX</button>
                </div>
              ` : '<p style="color:var(--text-dim)">Seleziona o crea un Focus (doppio clic sullo sfondo).</p>'}
            </div>

            ${simMode ? `
              <div class="card">
                <h3>Registro Simulazione</h3>
                <div class="code-box" style="max-height:260px;white-space:pre-wrap">${PFS.escapeHtml(sim.log.slice(-15).reverse().join('\n'))}</div>
              </div>
            ` : sel ? `
              <div class="card" id="focus-edit-card">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                  <h3 style="margin:0">Modifica Focus</h3>
                  <button class="btn btn-danger btn-sm" id="fc-del">Elimina</button>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;margin-bottom:8px;border-radius:8px;background:rgba(255,255,255,0.04);border:1px solid var(--border);font-size:0.72rem">
                  <span style="color:var(--text-muted)">${isAdv ? '⚙️ Avanzata: ID tecnici &amp; codice Clausewitz' : '🎓 Semplice: testi &amp; controlli visuali'}</span>
                  <button class="btn btn-sm" id="fc-quick-mode" style="padding:2px 8px;font-size:0.7rem">${isAdv ? 'Passa a Semplice' : 'Avanzata'}</button>
                </div>
                <div class="insp-tabs">
                  <button class="insp-tab ${inspTab==='base'?'active':''}" data-it="base">Base</button>
                  <button class="insp-tab ${inspTab==='effects'?'active':''}" data-it="effects">Effetti</button>
                  <button class="insp-tab ${inspTab==='logic'?'active':''}" data-it="logic">Logica</button>
                  ${isAdv ? `<button class="insp-tab ${inspTab==='code'?'active':''}" data-it="code">Codice</button>` : ''}
                </div>
                ${inspTab === 'base' ? `
                  <div class="field">
                    <label style="display:flex;justify-content:space-between;align-items:center">
                      <span>Titolo in gioco (Localizzazione)</span>
                      ${!sel.hasLoc ? '<span class="pill pill-subtle" style="font-size:0.64rem;padding:1px 6px" title="Nessuna chiave .yml trovata: modifica il titolo per salvarlo nella localizzazione">testo suggerito</span>' : ''}
                    </label>
                    <input id="fc-title" type="text" value="${PFS.escapeHtml(sel.title || displayFocusTitle(sel))}">
                  </div>
                  <div class="field"><label>Descrizione in gioco (Localizzazione)</label><textarea id="fc-desc" rows="2">${PFS.escapeHtml(sel.desc || '')}</textarea></div>
                  <div class="field"><label>Durata (×7g = <strong id="fc-days-lbl">${sel.cost * 7}</strong> giorni)</label><input id="fc-cost" type="number" step="0.5" value="${sel.cost}"></div>
                  ${(() => {
                    const v = validateFocusMandatory(sel);
                    const bCol = v.allOk ? 'rgba(63,207,142,0.45)' : 'rgba(240,201,109,0.6)';
                    const bgCol = v.allOk ? 'rgba(63,207,142,0.06)' : 'rgba(240,201,109,0.08)';
                    return `
                      <div style="border:1px solid ${bCol};background:${bgCol};border-radius:8px;padding:9px;margin:8px 0">
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:0.74rem;font-weight:700;color:${v.allOk ? '#4cd090' : '#f0c96d'}">
                          <span>${v.allOk ? '✓ Nomi Tecnici HOI4 OK' : '⚠ Nomi Tecnici Obbligatori (HOI4)'}</span>
                        </div>
                        <div class="field" style="margin-bottom:8px">
                          <label style="display:flex;justify-content:space-between;align-items:center;font-size:0.72rem">
                            <span>ID Focus (usa <code>_</code>)</span>
                            <span style="color:${v.idOk ? '#4cd090' : '#ff9c9c'}">${v.idOk ? '✓ Valido' : '✗ Usa TAG_nome_focus'}</span>
                          </label>
                          <div style="display:flex;gap:4px">
                            <input id="fc-id-guided" type="text" value="${PFS.escapeHtml(sel.id)}" placeholder="es. DIE_riforma_industriale" style="flex:1;font-family:monospace;font-size:0.76rem">
                            <button class="btn btn-sm" id="fc-id-gen" title="Genera ID con trattini bassi dal titolo">✨ Da titolo</button>
                          </div>
                          <div style="font-size:0.66rem;color:var(--text-dim);margin-top:2px">Obbligatorio: niente spazi o accenti, solo trattini bassi (<code>_</code>).</div>
                        </div>
                        <div class="field" style="margin-bottom:0">
                          <label style="display:flex;justify-content:space-between;align-items:center;font-size:0.72rem">
                            <span>Icona GFX (<code>GFX_...</code>)</span>
                            <span style="color:${v.gfxOk ? '#4cd090' : '#ff9c9c'}">${v.gfxOk ? '✓ Valido' : '✗ Deve iniziare con GFX_'}</span>
                          </label>
                          <div style="display:flex;gap:4px">
                            <input id="fc-sprite-guided" type="text" value="${PFS.escapeHtml(sel.sprite || '')}" placeholder="es. GFX_goal_generic_construct_civ_factory" style="flex:1;font-family:monospace;font-size:0.76rem">
                            <button class="btn btn-sm" id="fc-gfx-fmt" title="Formatta automaticamente come GFX_NOME_FOCUS">✨ GFX_</button>
                            <button class="btn btn-sm" id="fc-gfx-pick2" title="Scegli icona dal catalogo">🖼</button>
                          </div>
                          <div style="font-size:0.66rem;color:var(--text-dim);margin-top:2px">Obbligatorio: inizia con <code>GFX_</code> e usa i trattini bassi (<code>_</code>).</div>
                        </div>
                      </div>
                    `;
                  })()}
                  ${isAdv ? `
                    <div class="grid-2">
                      <div class="field"><label>Colonna (X)</label><input id="fc-x" type="number" value="${sel.x}"></div>
                      <div class="field"><label>Riga (Y)</label><input id="fc-y" type="number" value="${sel.y}"></div>
                    </div>
                    <div class="field"><label>Chiave Localizzazione (.yml)</label><input id="fc-lockey" type="text" value="${PFS.escapeHtml(sel.locKey || sel.id)}"></div>
                  ` : ''}
                  <div class="field"><label>Icona rapida (se manca sprite)</label>
                    <div style="display:flex;flex-wrap:wrap;gap:4px">
                      ${EMOJIS.map(e => `<button class="icon-btn fc-emoji" data-e="${e}" style="width:28px;height:28px;${sel.icon===e?'border-color:var(--accent);background:var(--accent-soft)':''}">${e}</button>`).join('')}
                    </div>
                  </div>
                ` : inspTab === 'logic' ? `
                  ${(() => {
                    const groups = PFS.normPrereqGroups(sel.prerequisites);
                    const solidCount = groups.filter(g => g.length === 1).length;
                    const preHtml = groups.length ? groups.map((g, gidx) => {
                      if (g.length === 1) {
                        const pid = g[0];
                        return `<div style="display:flex;align-items:center;gap:5px;margin-bottom:4px"><span class="pill pill-subtle" style="display:inline-flex;align-items:center;gap:5px;flex:1">━ ${PFS.escapeHtml(byId[pid] ? displayFocusTitle(byId[pid]) : pid)}</span><button class="icon-btn fc-rm-pre" data-gidx="${gidx}" data-pid="${PFS.escapeHtml(pid)}" style="width:20px;height:20px;font-size:0.68rem;padding:0" title="Rimuovi">✕</button></div>`;
                      }
                      return `<div style="border:1px dashed rgba(232,185,84,0.65);border-radius:7px;padding:5px 7px;margin-bottom:6px;background:rgba(232,185,84,0.06)">
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;font-size:0.68rem;color:#f0c96d"><strong>┄ Tratteggiati (OPPURE — basta uno)</strong><button class="btn btn-sm fc-split-or" data-gidx="${gidx}" style="padding:1px 6px;font-size:0.64rem">━ Rendi continui</button></div>
                        <div style="display:flex;flex-wrap:wrap;gap:4px">${g.map(pid => `<span class="pill pill-subtle" style="display:inline-flex;align-items:center;gap:4px">${PFS.escapeHtml(byId[pid] ? displayFocusTitle(byId[pid]) : pid)} <button class="icon-btn fc-rm-pre" data-gidx="${gidx}" data-pid="${PFS.escapeHtml(pid)}" style="width:16px;height:16px;font-size:0.65rem;padding:0">✕</button></span>`).join('')}</div>
                      </div>`;
                    }).join('') : '<span style="font-size:0.75rem;color:var(--text-dim)">Nessun prerequisito</span>';
                    const rawPreVal = groups.map(g => g.join(', ')).join('; ');
                    return `
                      <p style="font-size:0.78rem;color:var(--text-muted);margin:0 0 8px">Collega e scollega i focus direttamente col <strong>mouse</strong> (tasto destro o clic sulla linea).</p>
                      <div class="field">
                        <label>Prerequisiti (━ continui = TUTTI · ┄ tratteggiati = OPPURE)</label>
                        <div style="margin-bottom:6px">${preHtml}</div>
                        <div style="display:flex;flex-wrap:wrap;gap:5px">
                          <button class="btn btn-sm" id="fc-logic-link-pre">🔗 Collega continuo</button>
                          <button class="btn btn-sm" id="fc-logic-link-or">┄ Collega tratteggiato</button>
                          ${solidCount >= 2 ? `<button class="btn btn-sm" id="fc-merge-or">┄ Trasforma in tratteggiati</button>` : ''}
                        </div>
                      </div>
                      <div class="field">
                        <label>Mutualmente esclusivi</label>
                        <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px">
                          ${(sel.mutually_exclusive || []).length ? (sel.mutually_exclusive || []).map(mid => `<span class="pill pill-subtle" style="display:inline-flex;align-items:center;gap:4px">⇄ ${PFS.escapeHtml(byId[mid] ? displayFocusTitle(byId[mid]) : mid)} <button class="icon-btn fc-rm-ex" data-mid="${PFS.escapeHtml(mid)}" style="width:16px;height:16px;font-size:0.65rem;padding:0">✕</button></span>`).join('') : '<span style="font-size:0.75rem;color:var(--text-dim)">Nessuno</span>'}
                        </div>
                        <button class="btn btn-sm" id="fc-logic-link-ex">⇄ Rendi esclusivo</button>
                      </div>
                      ${isAdv ? `
                        <div class="field"><label>Prerequisiti grezzi (<code>;</code> = gruppi E · <code>,</code> = OPPURE)</label><input id="fc-pre" type="text" value="${PFS.escapeHtml(rawPreVal)}"></div>
                        <div class="field"><label>Mutualmente esclusivi (ID grezzi)</label><input id="fc-ex" type="text" value="${PFS.escapeHtml((sel.mutually_exclusive || []).join(', '))}"></div>
                        <div class="field"><label>available = { ... }</label><textarea id="fc-avail" rows="2">${PFS.escapeHtml(sel.available || '')}</textarea></div>
                        <div class="field"><label>bypass = { ... }</label><textarea id="fc-bypass" rows="2">${PFS.escapeHtml(sel.bypass || '')}</textarea></div>
                        <div class="field"><label>ai_will_do factor</label><input id="fc-ai" type="number" value="${sel.ai_factor != null ? sel.ai_factor : 10}"></div>
                      ` : ''}
                    `;
                  })()}
                ` : inspTab === 'effects' ? `
                  <div class="field">
                    <button class="btn btn-accent btn-sm" id="fc-open-fx-catalog" style="width:100%;margin-bottom:8px">${PFS.icon ? PFS.icon('sparkles', { size: 13 }) : '+'} ${PFS.prefs.lang === 'en' ? 'Open Full Effect Catalog (50+ HOI4 Effects)' : 'Apri Catalogo Effetti Completo (50+ Effetti HOI4)'}</button>
                    <label>Effetto rapido (zero codice)</label>
                    <div style="display:flex;gap:5px;margin-bottom:8px">
                      <select id="ef-add-sel" style="flex:1">
                        <option value="add_political_power = 50">⚖ +50 Potere Politico</option>
                        <option value="add_stability = 0.05">🏛 +5% Stabilità</option>
                        <option value="add_war_support = 0.05">⚔ +5% Supporto Bellico</option>
                        <option value="add_manpower = 10000">👥 +10.000 Manpower</option>
                        <option value="army_experience = 25">🎖 +25 Esp. Esercito</option>
                      </select>
                      <button class="btn btn-accent btn-sm" id="ef-add-btn">＋</button>
                    </div>
                    ${selFx.labels.length ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px">${selFx.labels.map(item => `<span class="focus-fx-pill" style="display:inline-flex;align-items:center;gap:4px">${item.label} <button class="icon-btn fc-rm-fx" data-idx="${item.idx}" style="width:15px;height:15px;font-size:0.62rem;padding:0">✕</button></span>`).join('')}</div>` : ''}
                    <div id="fc-pol-fx-mount"></div>
                    ${(!isAdv && selFx.hasComplex) ? `<div style="font-size:0.74rem;color:var(--text-muted);padding:6px 8px;border-radius:6px;background:rgba(212,175,99,0.08);border:1px solid rgba(212,175,99,0.28)">Questo focus contiene effetti avanzati di gioco. Passa alla modalità <strong>Avanzata</strong> per modificare il codice Clausewitz.</div>` : ''}
                    ${isAdv ? `<textarea id="fc-rew" rows="6">${PFS.escapeHtml(sel.reward || '')}</textarea>` : ''}
                  </div>
                ` : `
                  <div class="code-box" style="max-height:320px">${PFS.escapeHtml(buildFocusCode(sel))}</div>
                `}
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;

    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
    bind('fc-mode-edit', () => { simMode = false; window.renderFocusView(root); });
    bind('fc-mode-sim', () => { simMode = true; resetSim(); window.renderFocusView(root); });
    bind('sim-reset', () => { resetSim(); window.renderFocusView(root); });
    bind('sim-exit', () => { simMode = false; window.renderFocusView(root); });
    bind('fc-fs-btn', () => { fsMode = !fsMode; window.renderFocusView(root); });
    bind('fc-drawer-btn', () => { drawerOpen = !drawerOpen; window.renderFocusView(root); });
    bind('fc-link-pre', () => { linkMode = linkMode === 'prereq' ? null : 'prereq'; window.renderFocusView(root); });
    bind('fc-link-or', () => { linkMode = linkMode === 'prereq_or' ? null : 'prereq_or'; window.renderFocusView(root); });
    bind('fc-link-ex', () => { linkMode = linkMode === 'excl' ? null : 'excl'; window.renderFocusView(root); });
    bind('fc-fit', () => { cam = { x: 80, y: 40, zoom: 1 }; applyCam(); });
    bind('fc-open-fx-catalog', () => {
      if (!sel || !PFS.openEffectComposer) return;
      PFS.openEffectComposer((snippet) => {
        sel.reward = ((sel.reward || '').trimEnd() ? (sel.reward.trimEnd() + '\n') : '') + snippet;
        PFS.save();
        PFS.toast(PFS.prefs.lang === 'en' ? 'Effect added to focus!' : 'Effetto aggiunto al focus!', 'ok');
        window.renderFocusView(root);
      });
    });
    if (sel && PFS.mountPoliticalEffectInserter) {
      PFS.mountPoliticalEffectInserter(document.getElementById('fc-pol-fx-mount'), (snippet) => {
        sel.reward = ((sel.reward || '').trimEnd() ? (sel.reward.trimEnd() + '\n') : '') + snippet;
        PFS.save();
        PFS.toast(PFS.prefs.lang === 'en' ? 'Political effect added to focus!' : 'Effetto politico aggiunto al focus!', 'ok');
        window.renderFocusView(root);
      });
    }
    bind('fc-add', () => {
      const id = PFS.project.tag.toLowerCase() + '_focus_' + (p.focuses.length + 1);
      p.focuses.push({ id, title: 'Nuovo Focus', icon: '⭐', sprite: 'GFX_goal_generic_construct_civ_factory', x: 0, y: p.focuses.length % 4, cost: 10, desc: '', prerequisites: [], mutually_exclusive: [], reward: 'add_political_power = 50' });
      PFS.selectedFocusId = id; PFS.save(); window.renderFocusView(root);
    });
    bind('fc-quick-mode', () => {
      PFS.prefs.mode = isAdv ? 'simple' : 'advanced';
      PFS.save(); PFS.applyPrefs(); window.renderFocusView(root);
    });
    bind('fc-logic-link-pre', () => { linkMode = 'prereq'; PFS.toast('Clicca il focus prerequisito obbligatorio', 'ok'); window.renderFocusView(root); });
    bind('fc-logic-link-or', () => { linkMode = 'prereq_or'; PFS.toast('Clicca il focus alternativo (OPPURE / tratteggiato)', 'ok'); window.renderFocusView(root); });
    bind('fc-merge-or', () => {
      if (!sel) return;
      const groups = PFS.normPrereqGroups(sel.prerequisites);
      const solids = groups.filter(g => g.length === 1).map(g => g[0]);
      const others = groups.filter(g => g.length > 1);
      if (solids.length >= 2) {
        const merged = solids.filter((v, i) => solids.indexOf(v) === i);
        sel.prerequisites = [...others, merged].map(g => g.length === 1 ? g[0] : g);
        PFS.save(); window.renderFocusView(root);
        PFS.toast('Prerequisiti trasformati in tratteggiati (OPPURE).', 'ok');
      }
    });
    bind('fc-logic-link-ex', () => { linkMode = 'excl'; PFS.toast('Clicca il focus mutualmente esclusivo sul grafico', 'ok'); window.renderFocusView(root); });
    bind('fc-import', async () => {
      const isEn = PFS.prefs.lang === 'en';
      let r = { ok: false, files: [] };
      try { r = await fetch('/api/focus/list').then(x => x.json()); } catch (_) {}
      let allFiles = (r && r.ok && Array.isArray(r.files)) ? r.files.slice() : [];

      const applyImported = (imp, fileName) => {
        const tree = (imp && imp.ok && imp.trees && imp.trees.length) ? imp.trees[0] : null;
        if (tree && tree.focuses) {
          p.treeId = tree.id || p.treeId;
          p.focuses = tree.focuses.map(f => PFS.normalizeFocusFromBackend(f));
          PFS.selectedFocusId = p.focuses[0] ? p.focuses[0].id : null;
          PFS.save(); window.renderFocusView(root);
          PFS.toast(isEn ? `Imported ${p.focuses.length} focuses!` : `Importati ${p.focuses.length} focus con localizzazione!`, 'ok');
          if (PFS.showFocusImportWarnings && tree.warnings && tree.warnings.length) {
            PFS.showFocusImportWarnings(tree, fileName || tree.source || 'focus.txt');
          }
          return true;
        }
        PFS.toast((imp && imp.error) || (isEn ? 'No focus tree found in file.' : 'Nessun albero focus trovato nel file.'), 'err');
        return false;
      };

      const doImportPath = async (filePath) => {
        const imp = await fetch('/api/focus/import', { method: 'POST', body: JSON.stringify({ path: filePath }) }).then(x => x.json());
        return applyImported(imp);
      };

      const doImportContent = async (fileName, content) => {
        const imp = await fetch('/api/focus/import', { method: 'POST', body: JSON.stringify({ path: fileName, content: content }) }).then(x => x.json());
        return applyImported(imp);
      };

      const modal = document.createElement('div');
      modal.className = 'modal-backdrop';
      modal.innerHTML = `
        <div class="modal-card" style="width:min(600px,94vw)">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <h3 style="margin:0;color:var(--accent-2)">${isEn ? 'Import Focus Tree (.txt)' : 'Importa Albero Focus (.txt)'}</h3>
            <button class="icon-btn" id="fi-close">✕</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <button class="btn btn-accent btn-sm" id="fi-pick-pc">${isEn ? 'Browse File from PC (.txt)' : 'Sfoglia File dal PC (.txt)'}</button>
            <button class="btn btn-sm" id="fi-pick-folder">${isEn ? 'Browse External Folder' : 'Sfoglia Cartella Esterna'}</button>
            <input id="fi-q" type="text" placeholder="${isEn ? 'Filter list...' : 'Filtra elenco...'}" style="flex:1;min-width:140px;padding:4px 8px;font-size:0.78rem">
          </div>
          <div id="fi-list" style="display:flex;flex-direction:column;gap:6px;max-height:360px;overflow-y:auto"></div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.querySelector('#fi-close').onclick = () => modal.remove();
      modal.onclick = e => { if (e.target === modal) modal.remove(); };

      const drawList = () => {
        const q = (modal.querySelector('#fi-q').value || '').toLowerCase();
        const shown = allFiles.filter(f => !q || (f.name || '').toLowerCase().includes(q) || (f.source || '').toLowerCase().includes(q));
        const listEl = modal.querySelector('#fi-list');
        if (!shown.length) {
          listEl.innerHTML = `<p style="color:var(--text-dim);font-size:0.82rem;margin:8px 0">${isEn ? 'No files in list yet. Use the buttons above to pick any .txt file or folder from your PC.' : 'Nessun file in elenco. Usa i pulsanti sopra per scegliere qualsiasi file .txt o cartella dal tuo PC.'}</p>`;
          return;
        }
        listEl.innerHTML = shown.map((f, i) => `<button class="cmd-item fi-pick" data-i="${i}"><span>${PFS.escapeHtml(f.name)}</span><span class="pill pill-subtle">${PFS.escapeHtml(f.source || 'mod')}</span></button>`).join('');
        listEl.querySelectorAll('.fi-pick').forEach(b => b.onclick = async () => {
          const picked = shown[parseInt(b.dataset.i, 10)];
          modal.remove();
          await doImportPath(picked.path);
        });
      };

      modal.querySelector('#fi-q').oninput = drawList;
      modal.querySelector('#fi-pick-pc').onclick = async () => {
        try {
          const pf = await fetch('/api/pick-file', { method: 'POST', body: JSON.stringify({ title: isEn ? 'Select Focus Tree (.txt)' : 'Seleziona File Focus (.txt)', filter: 'Text files (*.txt)|*.txt|All files (*.*)|*.*' }) }).then(x => x.json());
          if (pf && pf.ok && pf.path) { modal.remove(); await doImportPath(pf.path); return; }
        } catch (_) {}
        const inp = document.createElement('input');
        inp.type = 'file'; inp.accept = '.txt';
        inp.onchange = async () => {
          const file = inp.files && inp.files[0];
          if (!file) return;
          const content = await file.text();
          modal.remove();
          await doImportContent(file.name, content);
        };
        inp.click();
      };
      modal.querySelector('#fi-pick-folder').onclick = async () => {
        const pd = await fetch('/api/pick-folder', { method: 'POST', body: JSON.stringify({ title: isEn ? 'Select External Focus Folder' : 'Seleziona Cartella Focus Esterna' }) }).then(x => x.json());
        if (!pd || !pd.ok || !pd.path) return;
        const lf = await fetch('/api/focus/list-folder', { method: 'POST', body: JSON.stringify({ folder: pd.path }) }).then(x => x.json());
        if (lf && lf.ok && Array.isArray(lf.files) && lf.files.length) {
          allFiles = lf.files.concat(allFiles);
          drawList();
          PFS.toast(isEn ? `Found ${lf.files.length} .txt files` : `Trovati ${lf.files.length} file .txt`, 'ok');
        } else {
          PFS.toast(isEn ? 'No .txt files found in that folder.' : 'Nessun file .txt trovato in quella cartella.', 'err');
        }
      };

      drawList();
    });
    bind('fc-pick-gfx', () => { if (sel) window.openFocusGfxPicker(sp => { sel.sprite = sp; PFS.save(); window.renderFocusView(root); }); });
    bind('fc-gfx-pick2', () => { if (sel) window.openFocusGfxPicker(sp => { sel.sprite = sp; PFS.save(); window.renderFocusView(root); }); });
    bind('fc-id-gen', () => {
      if (!sel) return;
      const newId = slugifyFocusId(sel.title || displayFocusTitle(sel), PFS.project.tag);
      renameFocusIdSafe(sel.id, newId);
      PFS.save(); window.renderFocusView(root);
      PFS.toast('ID generato: ' + newId, 'ok');
    });
    bind('fc-gfx-fmt', () => {
      if (!sel) return;
      const raw = (document.getElementById('fc-sprite-guided') || {}).value || sel.sprite || sel.title || sel.id;
      sel.sprite = slugifyGfxName(raw);
      PFS.save(); window.renderFocusView(root);
      PFS.toast('GFX formattato: ' + sel.sprite, 'ok');
    });
    bind('fc-edit-gfx', () => { if (sel) window.openGfxComposerForFocus(sel); });
    bind('fc-del', () => { if (sel) { p.focuses = p.focuses.filter(x => x.id !== sel.id); PFS.selectedFocusId = null; PFS.save(); window.renderFocusView(root); } });
    bind('ef-add-btn', () => {
      if (!sel) return;
      const val = document.getElementById('ef-add-sel').value;
      sel.reward = (sel.reward ? sel.reward.trim() + '\n' : '') + val;
      PFS.save(); window.renderFocusView(root);
    });

    root.querySelectorAll('.insp-tab').forEach(b => b.onclick = () => { inspTab = b.dataset.it; window.renderFocusView(root); });
    root.querySelectorAll('.fc-emoji').forEach(b => b.onclick = () => { if (sel) { sel.icon = b.dataset.e; PFS.save(); window.renderFocusView(root); } });
    root.querySelectorAll('.fc-rm-pre').forEach(b => b.onclick = () => {
      if (!sel) return;
      const gidx = parseInt(b.dataset.gidx, 10);
      const groups = PFS.normPrereqGroups(sel.prerequisites);
      if (groups[gidx]) {
        groups[gidx] = groups[gidx].filter(x => x !== b.dataset.pid);
        sel.prerequisites = groups.filter(g => g.length).map(g => g.length === 1 ? g[0] : g);
        PFS.save(); window.renderFocusView(root);
      }
    });
    root.querySelectorAll('.fc-split-or').forEach(b => b.onclick = () => {
      if (!sel) return;
      const gidx = parseInt(b.dataset.gidx, 10);
      const groups = PFS.normPrereqGroups(sel.prerequisites);
      if (groups[gidx] && groups[gidx].length > 1) {
        const items = groups[gidx];
        groups.splice(gidx, 1, ...items.map(id => [id]));
        sel.prerequisites = groups.map(g => g.length === 1 ? g[0] : g);
        PFS.save(); window.renderFocusView(root);
        PFS.toast('Prerequisiti resi continui (obbligatori).', 'ok');
      }
    });
    root.querySelectorAll('.fc-rm-ex').forEach(b => b.onclick = () => {
      if (!sel) return;
      const mid = b.dataset.mid;
      sel.mutually_exclusive = (sel.mutually_exclusive || []).filter(x => x !== mid);
      if (byId[mid]) byId[mid].mutually_exclusive = (byId[mid].mutually_exclusive || []).filter(x => x !== sel.id);
      PFS.save(); window.renderFocusView(root);
    });
    root.querySelectorAll('.fc-rm-fx').forEach(b => b.onclick = () => {
      if (!sel) return;
      const idx = parseInt(b.dataset.idx, 10);
      const lines = String(sel.reward || '').split('\n').map(l => l.trim()).filter(Boolean);
      if (idx >= 0 && idx < lines.length) {
        lines.splice(idx, 1);
        sel.reward = lines.join('\n');
        PFS.save(); window.renderFocusView(root);
      }
    });

    const onInp = (id, fn) => { const el = document.getElementById(id); if (el) el.oninput = () => { if (sel) { fn(el.value); PFS.save(); drawFocusWorld(root); } }; };
    onInp('fc-title', v => {
      sel.title = v;
      sel.hasLoc = true;
      const pt = document.getElementById('fc-prev-title');
      if (pt) pt.textContent = displayFocusTitle(sel);
    });
    onInp('fc-desc', v => {
      sel.desc = v;
      const pd = document.getElementById('fc-prev-desc');
      if (pd) pd.innerHTML = PFS.formatHoi4Text(sel.desc || '');
    });
    const fcDescEl = document.getElementById('fc-desc');
    if (fcDescEl && PFS.mountHoi4TextToolbar) PFS.mountHoi4TextToolbar(fcDescEl);
    onInp('fc-cost', v => {
      sel.cost = parseFloat(v) || 10;
      const dl = document.getElementById('fc-days-lbl');
      if (dl) dl.textContent = String(sel.cost * 7);
      const ps = document.getElementById('fc-prev-sub');
      if (ps) ps.innerHTML = `Durata: ${sel.cost * 7} giorni${isAdv ? ` · <code>${PFS.escapeHtml(sel.id)}</code>` : ''}`;
    });
    onInp('fc-x', v => sel.x = parseInt(v, 10) || 0);
    onInp('fc-y', v => sel.y = parseInt(v, 10) || 0);
    onInp('fc-id-guided', v => {
      const cleaned = v.trim();
      if (cleaned && cleaned !== sel.id) { renameFocusIdSafe(sel.id, cleaned); }
    });
    onInp('fc-sprite-guided', v => sel.sprite = v.trim());
    onInp('fc-lockey', v => sel.locKey = v.trim() || sel.id);
    onInp('fc-rew', v => sel.reward = v);
    onInp('fc-avail', v => sel.available = v);
    onInp('fc-bypass', v => sel.bypass = v);
    onInp('fc-ai', v => sel.ai_factor = parseInt(v, 10) || 10);
    onInp('fc-pre', v => {
      const groups = String(v || '').split(';').map(g => g.split(',').map(x => x.trim()).filter(Boolean)).filter(g => g.length);
      sel.prerequisites = groups.map(g => g.length === 1 ? g[0] : g);
    });
    onInp('fc-ex', v => sel.mutually_exclusive = v.split(',').map(x => x.trim()).filter(Boolean));

    drawFocusWorld(root);

    const canvas = document.getElementById('focus-canvas');
    canvas.onwheel = e => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const oldZoom = cam.zoom;
      const newZoom = Math.max(0.35, Math.min(2.0, +(oldZoom * (e.deltaY > 0 ? 0.9 : 1.1)).toFixed(3)));
      const ratio = newZoom / oldZoom;
      cam.x = mx - (mx - cam.x) * ratio;
      cam.y = my - (my - cam.y) * ratio;
      cam.zoom = newZoom;
      applyCam();
    };
    canvas.onmousedown = e => {
      if (e.button !== 0 && e.button !== 1) return;
      if (e.target.closest('.hoi4-node-plate, .canvas-toolbar, .hoi4-excl-badge, .focus-edge-hit, .focus-excl-hit, .ctx-menu')) return;
      e.preventDefault();
      const selTxt = window.getSelection && window.getSelection();
      if (selTxt && selTxt.removeAllRanges) selTxt.removeAllRanges();
      panning = { sx: e.clientX, sy: e.clientY, ox: cam.x, oy: cam.y };
      canvas.classList.add('is-panning');
    };
    canvas.ondblclick = e => {
      if (simMode) return;
      if (e.target.closest('.hoi4-node-plate, .canvas-toolbar, .hoi4-excl-badge, .focus-edge-hit, .focus-excl-hit, .ctx-menu')) return;
      const rect = canvas.getBoundingClientRect();
      const gx = Math.max(0, Math.round(((e.clientX - rect.left - cam.x) / cam.zoom) / GRID_X));
      const gy = Math.max(0, Math.round(((e.clientY - rect.top - cam.y) / cam.zoom) / GRID_Y));
      const id = p.tag.toLowerCase() + '_focus_' + (p.focuses.length + 1);
      p.focuses.push({ id, title: 'Nuovo Focus', icon: '⭐', sprite: 'GFX_goal_generic_construct_civ_factory', x: gx, y: gy, cost: 10, desc: '', prerequisites: [], mutually_exclusive: [], reward: 'add_political_power = 50' });
      PFS.selectedFocusId = id; PFS.save(); window.renderFocusView(root);
      PFS.toast(`Creato nuovo focus in (${gx}, ${gy})`, 'ok');
    };
    window.onmousemove = e => {
      if (panning) {
        cam.x = panning.ox + (e.clientX - panning.sx);
        cam.y = panning.oy + (e.clientY - panning.sy);
        if (!camRaf) {
          camRaf = true;
          requestAnimationFrame(() => { camRaf = false; applyCam(); });
        }
      } else if (draggingNode) {
        const dx = (e.clientX - draggingNode.sx) / cam.zoom;
        const dy = (e.clientY - draggingNode.sy) / cam.zoom;
        if (!draggingNode.moved && (Math.abs(e.clientX - draggingNode.sx) > 5 || Math.abs(e.clientY - draggingNode.sy) > 5)) {
          draggingNode.moved = true;
        }
        if (!draggingNode.moved) return;
        hideHoverTip();
        const px = Math.max(0, draggingNode.ox + dx);
        const py = Math.max(0, draggingNode.oy + dy);
        const gx = Math.max(0, Math.round(px / GRID_X));
        const gy = Math.max(0, Math.round(py / GRID_Y));
        draggingNode.tx = gx;
        draggingNode.ty = gy;
        if (draggingNode.el) {
          draggingNode.el.classList.add('dragging');
          draggingNode.el.style.left = px + 'px';
          draggingNode.el.style.top = py + 'px';
        }
        const ghost = document.getElementById('focus-ghost-slot');
        if (ghost) {
          ghost.classList.remove('hidden');
          ghost.style.left = (gx * GRID_X) + 'px';
          ghost.style.top = (gy * GRID_Y) + 'px';
          ghost.style.width = NODE_W + 'px';
          ghost.style.height = NODE_H + 'px';
          ghost.textContent = `Rilascia qui · (${gx}, ${gy})`;
        }
      }
    };
    const endPointer = () => {
      if (draggingNode) {
        const didMove = draggingNode.moved;
        const selChanged = draggingNode.selChanged;
        if (didMove) {
          if (draggingNode.tx != null) draggingNode.f.x = draggingNode.tx;
          if (draggingNode.ty != null) draggingNode.f.y = draggingNode.ty;
          PFS.save();
        }
        const ghost = document.getElementById('focus-ghost-slot');
        if (ghost) ghost.classList.add('hidden');
        if (draggingNode.el) draggingNode.el.classList.remove('dragging');
        draggingNode = null;
        if (didMove || selChanged) window.renderFocusView(root);
      }
      if (panning) {
        panning = null;
        canvas.classList.remove('is-panning');
      }
    };
    window.onmouseup = endPointer;
    window.onblur = endPointer;
  };

  function applyCam() {
    const world = document.getElementById('focus-world');
    const lbl = document.getElementById('fc-zoom-lbl');
    if (world) {
      const rx = Math.round(cam.x), ry = Math.round(cam.y);
      world.style.transform = Math.abs(cam.zoom - 1) < 0.001
        ? `translate(${rx}px, ${ry}px)`
        : `translate(${rx}px, ${ry}px) scale(${cam.zoom})`;
    }
    if (lbl) lbl.textContent = Math.round(cam.zoom * 100) + '%';
  }

  function drawFocusWorld(root) {
    const nodesEl = document.getElementById('focus-nodes');
    const svg = document.getElementById('focus-svg');
    const exclEl = document.getElementById('focus-excl-badges');
    if (!nodesEl || !svg) return;
    const focuses = PFS.project.focuses || [];
    const byId = {};
    focuses.forEach(f => byId[f.id] = f);

    // Precompute mutually exclusive pairs so they replace normal prerequisite lines
    const exclPairs = new Set();
    focuses.forEach(f => {
      (f.mutually_exclusive || []).forEach(mid => {
        if (byId[mid]) exclPairs.add([f.id, mid].sort().join('::'));
      });
    });

    let paths = '';
    let badges = '';
    const seenExcl = new Set();
    focuses.forEach(f => {
      const tx = f.x * GRID_X + NODE_W / 2 + 400;
      const ty = f.y * GRID_Y + 200;
      // Draw orthogonal HOI4 pipes for prerequisites (solid = AND, dashed = OR, skipping pairs replaced by mutually exclusive)
      PFS.normPrereqGroups(f.prerequisites).forEach((group, gidx) => {
        const isOr = group.length > 1;
        const groupSatisfied = simMode && group.some(pid => sim.done[pid] || !byId[pid]);
        group.forEach(pid => {
          const pr = byId[pid]; if (!pr) return;
          if (exclPairs.has([f.id, pid].sort().join('::'))) return;
          const sx = pr.x * GRID_X + NODE_W / 2 + 400;
          const sy = pr.y * GRID_Y + NODE_H + 200;
          const midY = (sy + ty) / 2;
          const color = simMode && (sim.done[pid] || groupSatisfied)
            ? '#3fcf8e'
            : (isOr ? 'rgba(232,185,84,0.88)' : 'rgba(212,175,99,0.75)');
          const dash = isOr ? ' stroke-dasharray="7,5"' : '';
          const tip = isOr
            ? 'Prerequisito alternativo (OPPURE / tratteggiato) — clic per rimuovere'
            : 'Prerequisito obbligatorio (continuo) — clic per rimuovere';
          paths += `<path class="focus-edge-hit" data-from="${PFS.escapeHtml(pid)}" data-to="${PFS.escapeHtml(f.id)}" data-gidx="${gidx}" d="M ${sx} ${sy} L ${sx} ${midY} L ${tx} ${midY} L ${tx} ${ty}" fill="none" stroke="${color}" stroke-width="3"${dash}><title>${tip}</title></path>`;
          paths += `<circle cx="${sx}" cy="${sy}" r="3.5" fill="${color}"/>`;
        });
      });
      // HOI4-style mutually exclusive: strictly orthogonal dashed red connector + ⇄ badge
      (f.mutually_exclusive || []).forEach(mid => {
        const m = byId[mid]; if (!m) return;
        const key = [f.id, m.id].sort().join('::');
        if (seenExcl.has(key)) return;
        seenExcl.add(key);
        const titleTxt = `Mutualmente esclusivi: ${PFS.escapeHtml(displayFocusTitle(f))} ⇄ ${PFS.escapeHtml(displayFocusTitle(m))} (clic per scollegare)`;
        if (f.y === m.y) {
          const left = f.x <= m.x ? f : m;
          const right = f.x <= m.x ? m : f;
          const sx = left.x * GRID_X + NODE_W + 400;
          const ex = right.x * GRID_X + 400;
          const ly = left.y * GRID_Y + NODE_H / 2 + 200;
          paths += `<path class="focus-excl-hit" data-a="${PFS.escapeHtml(f.id)}" data-b="${PFS.escapeHtml(m.id)}" d="M ${sx} ${ly} L ${ex} ${ly}" fill="none" stroke="#e85c5c" stroke-width="2.5" stroke-dasharray="6,4" opacity="0.92"><title>${titleTxt}</title></path>`;
          const bx = ((left.x * GRID_X + NODE_W) + (right.x * GRID_X)) / 2;
          const by = left.y * GRID_Y + NODE_H / 2;
          badges += `<div class="hoi4-excl-badge" data-a="${PFS.escapeHtml(f.id)}" data-b="${PFS.escapeHtml(m.id)}" style="left:${bx}px;top:${by}px" title="${titleTxt}">⇄</div>`;
        } else {
          const topN = f.y < m.y ? f : m;
          const botN = f.y < m.y ? m : f;
          const sx = topN.x * GRID_X + NODE_W / 2 + 400;
          const sy = topN.y * GRID_Y + NODE_H + 200;
          const ex = botN.x * GRID_X + NODE_W / 2 + 400;
          const ey = botN.y * GRID_Y + 200;
          const midY = (sy + ey) / 2;
          paths += `<path class="focus-excl-hit" data-a="${PFS.escapeHtml(f.id)}" data-b="${PFS.escapeHtml(m.id)}" d="M ${sx} ${sy} L ${sx} ${midY} L ${ex} ${midY} L ${ex} ${ey}" fill="none" stroke="#e85c5c" stroke-width="2.5" stroke-dasharray="6,4" opacity="0.92"><title>${titleTxt}</title></path>`;
          const bx = ((topN.x + botN.x) * GRID_X + NODE_W) / 2;
          const by = ((topN.y * GRID_Y + NODE_H) + (botN.y * GRID_Y)) / 2;
          badges += `<div class="hoi4-excl-badge" data-a="${PFS.escapeHtml(f.id)}" data-b="${PFS.escapeHtml(m.id)}" style="left:${bx}px;top:${by}px" title="${titleTxt}">⇄</div>`;
        }
      });
    });
    svg.innerHTML = paths;
    if (exclEl) exclEl.innerHTML = badges;

    svg.querySelectorAll('.focus-edge-hit').forEach(el => {
      el.onclick = e => {
        if (simMode) return;
        e.stopPropagation();
        const target = byId[el.dataset.to];
        if (!target) return;
        const gidx = parseInt(el.dataset.gidx, 10);
        const groups = PFS.normPrereqGroups(target.prerequisites);
        if (!isNaN(gidx) && groups[gidx]) {
          groups[gidx] = groups[gidx].filter(x => x !== el.dataset.from);
          target.prerequisites = groups.filter(g => g.length).map(g => g.length === 1 ? g[0] : g);
        }
        PFS.save(); window.renderFocusView(root);
        PFS.toast('Collegamento rimosso.', 'ok');
      };
    });
    const unlinkExcl = (aId, bId) => {
      if (byId[aId]) byId[aId].mutually_exclusive = (byId[aId].mutually_exclusive || []).filter(x => x !== bId);
      if (byId[bId]) byId[bId].mutually_exclusive = (byId[bId].mutually_exclusive || []).filter(x => x !== aId);
      PFS.save(); window.renderFocusView(root);
      PFS.toast('Esclusione reciproca rimossa.', 'ok');
    };
    svg.querySelectorAll('.focus-excl-hit').forEach(el => {
      el.onclick = e => { if (!simMode) { e.stopPropagation(); unlinkExcl(el.dataset.a, el.dataset.b); } };
    });
    if (exclEl) exclEl.querySelectorAll('.hoi4-excl-badge').forEach(el => {
      el.onclick = e => { if (!simMode) { e.stopPropagation(); unlinkExcl(el.dataset.a, el.dataset.b); } };
    });

    const isAdv = PFS.prefs.mode === 'advanced';
    nodesEl.innerHTML = focuses.map(f => {
      const st = simMode ? 'hoi4-node-' + getFocusStatus(f, byId) : '';
      const isSel = f.id === PFS.selectedFocusId;
      const fx = summarizeRewards(f.reward);
      return `
        <div class="hoi4-node-plate ${isSel ? 'selected' : ''} ${st}" data-id="${PFS.escapeHtml(f.id)}"
             style="left:${f.x * GRID_X}px;top:${f.y * GRID_Y}px;width:${NODE_W}px">
          ${(isSel && !simMode) ? `
            <div class="focus-quick-bar" data-qid="${PFS.escapeHtml(f.id)}">
              <button data-qa="edit" title="Modifica nell'ispettore">✏️</button>
              <button data-qa="icon" title="Cambia Icona GFX">🖼</button>
              <button data-qa="child" title="Crea focus collegato sotto">＋↓</button>
              <button data-qa="link" title="Collega prerequisito continuo">🔗</button>
              <button data-qa="link_or" title="Collega prerequisito tratteggiato (OPPURE)">┄</button>
              <button data-qa="excl" title="Rendi esclusivo">⇄</button>
              <button data-qa="del" title="Elimina focus">🗑</button>
            </div>
          ` : ''}
          <div class="hoi4-node-icon-wrap">${iconMarkup(f, 52)}</div>
          <div class="hoi4-plate-body">
            <div class="hoi4-plate-title">${PFS.escapeHtml(displayFocusTitle(f))}</div>
            <div class="hoi4-plate-sub">${f.cost * 7} giorni${isAdv ? ` · (${f.x},${f.y})` : ''}</div>
            ${isAdv ? `<div style="font-family:monospace;font-size:0.61rem;color:rgba(195,205,220,0.68);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${PFS.escapeHtml(f.id)}</div>` : ''}
            <div class="focus-fx-strip">${fx.length ? fx.map(x => `<span class="focus-fx-pill">${x}</span>`).join('') : '<span class="focus-fx-pill" style="opacity:0.55">Clic per effetti</span>'}</div>
          </div>
        </div>
      `;
    }).join('');

    nodesEl.querySelectorAll('.focus-quick-bar button').forEach(btn => {
      btn.onmousedown = e => e.stopPropagation();
      btn.onclick = e => {
        e.stopPropagation();
        const qid = btn.closest('.focus-quick-bar').dataset.qid;
        const f = byId[qid]; if (!f) return;
        const qa = btn.dataset.qa;
        if (qa === 'edit') { openFocusEditor(f, root); }
        else if (qa === 'icon') { window.openFocusGfxPicker(sp => { f.sprite = sp; PFS.save(); window.renderFocusView(root); }); }
        else if (qa === 'child') {
          const nid = PFS.project.tag.toLowerCase() + '_focus_' + (PFS.project.focuses.length + 1);
          PFS.project.focuses.push({ id: nid, title: 'Nuovo Focus', icon: '⭐', sprite: f.sprite || 'GFX_goal_generic_construct_civ_factory', x: f.x, y: f.y + 1, cost: 10, desc: '', prerequisites: [f.id], mutually_exclusive: [], reward: 'add_political_power = 50' });
          PFS.selectedFocusId = nid; PFS.save(); window.renderFocusView(root);
        }
        else if (qa === 'link') { linkMode = 'prereq'; PFS.toast('Clicca il focus prerequisito obbligatorio', 'ok'); window.renderFocusView(root); }
        else if (qa === 'link_or') { linkMode = 'prereq_or'; PFS.toast('Clicca il focus alternativo (OPPURE / tratteggiato)', 'ok'); window.renderFocusView(root); }
        else if (qa === 'excl') { linkMode = 'excl'; PFS.toast('Clicca il focus mutualmente esclusivo', 'ok'); window.renderFocusView(root); }
        else if (qa === 'del') { PFS.project.focuses = PFS.project.focuses.filter(x => x.id !== f.id); PFS.selectedFocusId = null; PFS.save(); window.renderFocusView(root); }
      };
    });

    nodesEl.querySelectorAll('.hoi4-node-plate').forEach(el => {
      el.onmouseenter = e => { const f = byId[el.dataset.id]; if (f) showHoverTip(e, f); };
      el.onmousemove = e => { const f = byId[el.dataset.id]; if (f) showHoverTip(e, f); };
      el.onmouseleave = hideHoverTip;
      el.oncontextmenu = e => {
        e.preventDefault(); e.stopPropagation();
        const f = byId[el.dataset.id];
        if (f && !simMode) showNodeCtxMenu(e, f, byId, root);
      };
      el.ondblclick = e => {
        e.stopPropagation();
        const f = byId[el.dataset.id];
        if (f && !simMode) openFocusEditor(f, root);
      };
      el.onmousedown = e => {
        if (e.button === 2) return;
        e.preventDefault();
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
              const groups = PFS.normPrereqGroups(active.prerequisites);
              if (!groups.some(g => g.length === 1 && g[0] === f.id)) groups.push([f.id]);
              active.prerequisites = groups.map(g => g.length === 1 ? g[0] : g);
              PFS.toast(`Collegato (continuo): ${displayFocusTitle(f)} → ${displayFocusTitle(active)}`, 'ok');
              PFS.save();
              linkMode = null;
            } else if (linkMode === 'prereq_or') {
              const groups = PFS.normPrereqGroups(active.prerequisites);
              const orIdx = groups.findIndex(g => g.length >= 2);
              if (orIdx >= 0) {
                if (!groups[orIdx].includes(f.id)) groups[orIdx].push(f.id);
                active.prerequisites = groups.map(g => g.length === 1 ? g[0] : g);
                PFS.toast(`Aggiunto al gruppo tratteggiato (OPPURE): ${displayFocusTitle(f)}`, 'ok');
                PFS.save();
                linkMode = null;
              } else if (groups.length > 0) {
                const last = groups[groups.length - 1];
                if (!last.includes(f.id)) last.push(f.id);
                active.prerequisites = groups.map(g => g.length === 1 ? g[0] : g);
                PFS.toast(`Collegati tratteggiati (OPPURE): ${displayFocusTitle(f)} → ${displayFocusTitle(active)}`, 'ok');
                PFS.save();
                linkMode = null;
              } else {
                active.prerequisites = [f.id];
                PFS.save();
                PFS.toast(`Aggiunto "${displayFocusTitle(f)}": clicca un 2° focus per collegarli tratteggiati (OPPURE)!`, 'ok');
                window.renderFocusView(root);
                return;
              }
            } else {
              active.mutually_exclusive = active.mutually_exclusive || [];
              f.mutually_exclusive = f.mutually_exclusive || [];
              if (!active.mutually_exclusive.includes(f.id)) active.mutually_exclusive.push(f.id);
              if (!f.mutually_exclusive.includes(active.id)) f.mutually_exclusive.push(active.id);
              PFS.toast(`Esclusione reciproca: ${displayFocusTitle(active)} ⇄ ${displayFocusTitle(f)}`, 'ok');
              PFS.save();
              linkMode = null;
            }
          } else {
            linkMode = null;
          }
          window.renderFocusView(root);
          return;
        }
        const selChanged = (PFS.selectedFocusId !== f.id);
        PFS.selectedFocusId = f.id;
        draggingNode = { f, el, sx: e.clientX, sy: e.clientY, ox: f.x * GRID_X, oy: f.y * GRID_Y, tx: f.x, ty: f.y, moved: false, selChanged };
        nodesEl.querySelectorAll('.hoi4-node-plate').forEach(n => n.classList.toggle('selected', n === el));
      };
    });
  }
})();
