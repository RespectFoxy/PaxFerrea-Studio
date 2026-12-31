/* Pax Ferrea Studio v5.1.2 — HD HiDPI HOI4 World Map Editor with Strictly Contextual Mode Editing */
(function () {
  const MAP_MODES = [
    { id: 'political', lbl: '🌍 Politica' },
    { id: 'states',    lbl: '🗺 Stati' },
    { id: 'provinces', lbl: '🧩 Province' },
    { id: 'terrain',   lbl: '⛰ Terreno' },
    { id: 'ideology',  lbl: '⚖ Ideologie' },
    { id: 'regions',   lbl: '✈ Regioni' },
    { id: 'resources', lbl: '⛏ Risorse' },
    { id: 'buildings', lbl: '🏭 Fabbriche' },
    { id: 'manpower',  lbl: '👥 Popolazione' },
    { id: 'supply',    lbl: '🚂 Logistica' }
  ];

  const MODE_CONTEXT = {
    political: { section: 'state',    label: 'Stato & Politica',       tools: ['inspect', 'paint_owner'],   hint: 'Visuale Politica: puoi ispezionare stati e dipingere il proprietario (Owner).' },
    ideology:  { section: 'state',    label: 'Stato & Politica',       tools: ['inspect', 'paint_owner'],   hint: 'Visuale Ideologie: puoi ispezionare stati e cambiare nazione proprietaria.' },
    states:    { section: 'state',    label: 'Stato',                  tools: ['inspect', 'new_state'],     hint: 'Visuale Stati: modifichi solo gli Stati (owner, core, categoria, punti vittoria).' },
    provinces: { section: 'prov',     label: 'Provincia',              tools: ['inspect', 'new_prov', 'draw_brush', 'draw_line', 'draw_polygon', 'draw_bucket', 'eyedropper', 'paint_state'], hint: 'Visuale Province: crea nuove province con colore unico e disegnale pixel-per-pixel su provinces.bmp.' },
    terrain:   { section: 'terrain',  label: 'Terreno Provincia',      tools: ['inspect', 'paint_terrain'], hint: 'Visuale Terreno: dipingi o modifica solo il terreno e la costa.' },
    regions:   { section: 'region',   label: 'Regione Strategica',     tools: ['inspect', 'paint_region'],  hint: 'Visuale Regioni: assegni o sposti le province tra Regioni Strategiche.' },
    resources: { section: 'econ',     label: 'Risorse & Edifici',      tools: ['inspect'],                  hint: 'Visuale Risorse: modifichi le risorse dello stato selezionato.' },
    buildings: { section: 'econ',     label: 'Edifici & Risorse',      tools: ['inspect'],                  hint: 'Visuale Fabbriche: modifichi gli edifici dello stato selezionato.' },
    supply:    { section: 'econ',     label: 'Infrastrutture',         tools: ['inspect'],                  hint: 'Visuale Logistica: ispezioni ferrovie, supply hub e infrastrutture.' },
    manpower:  { section: 'manpower', label: 'Popolazione Stato',      tools: ['inspect'],                  hint: 'Visuale Popolazione: modifichi manpower e categoria dello stato.' }
  };

  const BUILDING_LABELS = {
    infrastructure: 'Infrastrutture',
    industrial_complex: 'Fabbriche Civili',
    arms_factory: 'Fabbriche Militari',
    dockyard: 'Cantieri Navali',
    air_base: 'Basi Aeree',
    anti_air_building: 'Contraerea (AA)',
    radar_station: 'Radar',
    fuel_silo: 'Silos Carburante',
    rocket_site: 'Siti Razzi',
    nuclear_reactor: 'Reattore Nucleare'
  };

  const RESOURCE_LABELS = {
    oil: '🛢 Petrolio',
    aluminium: '🔩 Alluminio',
    rubber: '🛞 Gomma',
    tungsten: '⚙ Tungsteno',
    steel: '⛓ Acciaio',
    chromium: '💎 Cromo'
  };

  let state = {
    mode: 'political',
    tool: 'inspect',
    brushValue: '',
    showLabels: true,
    showVps: true,
    showRails: false,
    fsMode: false,
    summary: null,
    selected: null,
    mapImg: null,
    cam: { x: 0, y: 0, zoom: 1 },
    drawProvId: 0,
    drawProvColor: '#e85c5c',
    brushSize: 3,
    polyPts: [],
    lineStart: null,
    strokePts: [],
    drawUndoCount: 0,
    pendingCount: 0
  };

  const CONTINENT_NAMES = [
    '0 — Nessuno / Mare',
    '1 — Europa',
    '2 — Nord America',
    '3 — Sud America',
    '4 — Oceania',
    '5 — Africa',
    '6 — Asia',
    '7 — Medio Oriente'
  ];

  let panning = null;
  let camRaf = false;

  function ctxInfo() {
    return MODE_CONTEXT[state.mode] || MODE_CONTEXT.political;
  }

  function loadMapImage(rev) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { state.mapImg = img; resolve(img); };
      img.onerror = () => resolve(null);
      img.src = `/api/map/render?mode=${encodeURIComponent(state.mode)}&r=${rev || Date.now()}`;
    });
  }

  function updateZoomLabel() {
    const lbl = document.getElementById('map-zoom-lbl');
    if (lbl) lbl.textContent = Math.round(state.cam.zoom * 100) + '%';
  }

  function redrawCanvas() {
    const cv = document.getElementById('pf-map-canvas');
    if (!cv || !state.mapImg) return;
    const ctx = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0e1726';
    ctx.fillRect(0, 0, w, h);

    ctx.setTransform(state.cam.zoom, 0, 0, state.cam.zoom, state.cam.x, state.cam.y);
    ctx.imageSmoothingEnabled = state.cam.zoom < 1.2;
    ctx.drawImage(state.mapImg, 0, 0);

    const sum = state.summary;
    if (!sum) return;

    // Switch back to screen space so markers/labels stay razor-sharp & NEVER turn into giant blobs!
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const toSx = x => x * state.cam.zoom + state.cam.x;
    const toSy = y => y * state.cam.zoom + state.cam.y;

    if (state.showRails || state.mode === 'supply') {
      ctx.strokeStyle = 'rgba(255, 224, 140, 0.72)';
      ctx.lineWidth = Math.max(1, 1.3 * dpr);
      (sum.railways || []).forEach(line => {
        if (!line || line.length < 2) return;
        ctx.beginPath();
        ctx.moveTo(toSx(line[0][0]), toSy(line[0][1]));
        for (let i = 1; i < line.length; i++) ctx.lineTo(toSx(line[i][0]), toSy(line[i][1]));
        ctx.stroke();
      });
      ctx.fillStyle = '#4ad2ff';
      const r = 3 * dpr;
      (sum.supply_nodes || []).forEach(pt => {
        const sx = toSx(pt[0]), sy = toSy(pt[1]);
        if (sx < -6 || sy < -6 || sx > w + 6 || sy > h + 6) return;
        ctx.fillRect(sx - r / 2, sy - r / 2, r, r);
      });
    }

    const showVpHere = state.showVps && state.mode !== 'provinces' && state.mode !== 'terrain';
    if (showVpHere && state.cam.zoom >= 0.45) {
      const vr = 2.6 * dpr;
      ctx.fillStyle = '#f2cf74';
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.lineWidth = 1;
      (sum.victory_points || []).forEach(vp => {
        if (vp.value < 5 && state.cam.zoom < 1.2) return;
        const sx = toSx(vp.cx), sy = toSy(vp.cy);
        if (sx < -8 || sy < -8 || sx > w + 8 || sy > h + 8) return;
        ctx.beginPath();
        ctx.arc(sx, sy, vr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    }

    if (state.showLabels && (state.mode === 'political' || state.mode === 'ideology')) {
      const fs = Math.round(11.5 * dpr);
      ctx.font = `700 ${fs}px "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      (sum.nations || []).forEach(n => {
        if (n.states < 2 && state.cam.zoom < 1.4) return;
        const sx = toSx(n.cx), sy = toSy(n.cy);
        if (sx < -40 || sy < -20 || sx > w + 40 || sy > h + 20) return;
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fillText(n.tag, sx + 1, sy + 1);
        ctx.fillStyle = '#f8f0dc';
        ctx.fillText(n.tag, sx, sy);
      });
    }

    // Highlight selected state centroid in crisp screen space
    if (state.selected && state.selected.state && state.selected.state.cx > 0) {
      const sx = toSx(state.selected.state.cx), sy = toSy(state.selected.state.cy);
      ctx.strokeStyle = '#f2cf74';
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      ctx.arc(sx, sy, 8 * dpr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Live preview for active drawing tool (brush stroke, line, polygon vertices)
    if (state.strokePts.length > 1) {
      ctx.strokeStyle = state.drawProvColor;
      ctx.lineWidth = Math.max(1.5, (state.brushSize * 2) * state.cam.zoom);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(toSx(state.strokePts[0][0]), toSy(state.strokePts[0][1]));
      for (let i = 1; i < state.strokePts.length; i++) ctx.lineTo(toSx(state.strokePts[i][0]), toSy(state.strokePts[i][1]));
      ctx.stroke();
    }
    if (state.lineStart) {
      ctx.fillStyle = '#f2cf74';
      ctx.beginPath(); ctx.arc(toSx(state.lineStart[0]), toSy(state.lineStart[1]), 4 * dpr, 0, Math.PI * 2); ctx.fill();
    }
    if (state.polyPts.length > 0) {
      ctx.strokeStyle = '#f2cf74';
      ctx.fillStyle = 'rgba(242,207,116,0.22)';
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      ctx.moveTo(toSx(state.polyPts[0][0]), toSy(state.polyPts[0][1]));
      for (let i = 1; i < state.polyPts.length; i++) ctx.lineTo(toSx(state.polyPts[i][0]), toSy(state.polyPts[i][1]));
      if (state.polyPts.length >= 3) { ctx.closePath(); ctx.fill(); }
      ctx.stroke();
      ctx.fillStyle = '#fff';
      state.polyPts.forEach(pt => { ctx.beginPath(); ctx.arc(toSx(pt[0]), toSy(pt[1]), 3.5 * dpr, 0, Math.PI * 2); ctx.fill(); });
    }

    updateZoomLabel();
  }

  function fitCanvas() {
    const cv = document.getElementById('pf-map-canvas');
    if (!cv || !state.summary) return;
    const z = Math.min(cv.width / state.summary.width, cv.height / state.summary.height);
    state.cam.zoom = z;
    state.cam.x = (cv.width - state.summary.width * z) / 2;
    state.cam.y = (cv.height - state.summary.height * z) / 2;
    redrawCanvas();
  }

  function zoomBy(factor) {
    const cv = document.getElementById('pf-map-canvas');
    if (!cv) return;
    const mx = cv.width / 2, my = cv.height / 2;
    const oldZ = state.cam.zoom;
    const newZ = Math.max(0.15, Math.min(32.0, oldZ * factor));
    const ratio = newZ / oldZ;
    state.cam.x = mx - (mx - state.cam.x) * ratio;
    state.cam.y = my - (my - state.cam.y) * ratio;
    state.cam.zoom = newZ;
    redrawCanvas();
  }

  function screenToMap(cv, clientX, clientY) {
    const rect = cv.getBoundingClientRect();
    const sx = (clientX - rect.left) * (cv.width / rect.width);
    const sy = (clientY - rect.top) * (cv.height / rect.height);
    return {
      x: Math.floor((sx - state.cam.x) / state.cam.zoom),
      y: Math.floor((sy - state.cam.y) / state.cam.zoom)
    };
  }

  function renderBrushControlHtml() {
    const sum = state.summary || {};
    if (state.tool === 'paint_owner') {
      const opts = (sum.nations || []).map(n => `<option value="${n.tag}" ${state.brushValue===n.tag?'selected':''}>${n.tag} — ${PFS.escapeHtml(n.name)}</option>`).join('');
      return `<select id="map-brush-val" style="width:190px;padding:4px 8px">${opts}</select>`;
    }
    if (state.tool === 'paint_terrain') {
      const opts = (sum.terrains || []).map(t => `<option value="${t}" ${state.brushValue===t?'selected':''}>${t}</option>`).join('');
      return `<select id="map-brush-val" style="width:150px;padding:4px 8px">${opts}</select>`;
    }
    if (state.tool === 'paint_region') {
      const opts = (sum.regions || []).map(r => `<option value="${r.id}" ${String(state.brushValue)===String(r.id)?'selected':''}>#${r.id} — ${PFS.escapeHtml(r.name)}</option>`).join('');
      return `<select id="map-brush-val" style="width:210px;padding:4px 8px">${opts}</select>`;
    }
    if (state.tool === 'paint_state') {
      return `<input id="map-brush-val" type="number" value="${PFS.escapeHtml(state.brushValue)}" placeholder="ID Stato destinazione" style="width:150px;padding:4px 8px">`;
    }
    if (['draw_brush', 'draw_line', 'draw_polygon', 'draw_bucket'].includes(state.tool)) {
      const targetPill = state.drawProvId
        ? `<span class="pill pill-subtle" style="gap:5px"><span style="width:11px;height:11px;border-radius:3px;background:${state.drawProvColor};display:inline-block"></span>Prov #${state.drawProvId}</span>`
        : `<span class="pill pill-warn">Scegli una provincia (o ＋ Nuova)</span>`;
      const sizeHtml = (state.tool === 'draw_brush' || state.tool === 'draw_line')
        ? `<label style="font-size:0.72rem;display:flex;align-items:center;gap:4px">Raggio: <input id="map-brush-sz" type="range" min="1" max="25" value="${state.brushSize}" style="width:76px"><strong id="map-bsz-lbl">${state.brushSize}px</strong></label>`
        : '';
      const polyHtml = (state.tool === 'draw_polygon' && state.polyPts.length >= 3)
        ? `<button class="btn btn-accent btn-sm" id="map-poly-apply">✓ Riempi Poligono (${state.polyPts.length})</button><button class="btn btn-sm" id="map-poly-clear">✕</button>`
        : (state.tool === 'draw_polygon' && state.polyPts.length > 0 ? `<button class="btn btn-sm" id="map-poly-clear">✕ Annulla (${state.polyPts.length})</button>` : '');
      const undoHtml = `<button class="btn btn-sm" id="map-draw-undo" ${state.drawUndoCount ? '' : 'disabled'} title="Annulla ultimo tratto disegnato">↶ Tratto (${state.drawUndoCount})</button>`;
      return `${targetPill}${sizeHtml}${polyHtml}${undoHtml}`;
    }
    return '';
  }

  function renderInspectorHtml() {
    const ci = ctxInfo();
    const sel = state.selected;
    if (!sel || !sel.province) {
      return `<div class="card"><h3 style="margin-top:0">${PFS.escapeHtml(ci.label)}</h3><p style="font-size:0.82rem;color:var(--text-muted);line-height:1.5">${PFS.escapeHtml(ci.hint)}</p><p style="font-size:0.78rem;color:var(--text-dim);margin:0">Clicca su un punto della mappa per ispezionarlo.</p></div>`;
    }
    const p = sel.province;
    const s = sel.state;
    const rg = sel.region;
    const sum = state.summary || {};

    return `
      <div class="card" style="padding:12px">
        <div style="margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid var(--border)">
          <div style="font-size:0.68rem;color:var(--accent-2);font-weight:700;text-transform:uppercase;letter-spacing:0.05em">${PFS.escapeHtml(ci.label)}</div>
          <strong style="color:var(--text);font-size:0.98rem">${s ? PFS.escapeHtml(s.loc_name) : 'Provincia #' + p.id}</strong>
          <div style="font-size:0.72rem;color:var(--text-dim)">Prov #${p.id}${s ? ` · Stato #${s.id} · ${PFS.escapeHtml(s.owner || '—')}` : ' · Acqua'}</div>
        </div>
        <div style="font-size:0.74rem;color:var(--text-muted);margin-bottom:8px;padding:6px 8px;border-radius:6px;background:rgba(255,255,255,0.03)">${PFS.escapeHtml(ci.hint)}</div>

        ${ci.section === 'state' ? (s ? `
          <div class="field">
            <label>🏷 Nome Stato in Gioco (Localizzazione)</label>
            <input id="ms-locname" type="text" value="${PFS.escapeHtml(s.loc_name || s.name || '')}">
            <small style="color:var(--text-dim);font-size:0.68rem">Il nome che appare sulla mappa in HOI4 (salvato nel file <code>.yml</code> quando clicchi Applica).</small>
          </div>
          <div class="grid-2">
            <div class="field">
              <label>Proprietario (Owner)</label>
              <input id="ms-owner" type="text" maxlength="4" value="${PFS.escapeHtml(s.owner || '')}">
              <small style="color:var(--text-dim);font-size:0.65rem">Nazione che possiede legalmente lo stato.</small>
            </div>
            <div class="field">
              <label>Controllore</label>
              <input id="ms-ctrl" type="text" maxlength="4" value="${PFS.escapeHtml(s.controller || s.owner || '')}">
              <small style="color:var(--text-dim);font-size:0.65rem">Chi lo occupa ora (di solito uguale all'Owner).</small>
            </div>
          </div>
          <div class="grid-2">
            <div class="field">
              <label>Popolazione (Manpower)</label>
              <input id="ms-mp" type="number" value="${s.manpower || 0}">
              <small style="color:var(--text-dim);font-size:0.65rem">Abitanti che danno soldati reclutabili.</small>
            </div>
            <div class="field">
              <label>Categoria Stato</label>
              <select id="ms-cat">${(sum.state_categories || []).map(c => `<option value="${c}" ${s.state_category===c?'selected':''}>${c}</option>`).join('')}</select>
              <small style="color:var(--text-dim);font-size:0.65rem">Quanti slot fabbriche ha questo stato.</small>
            </div>
          </div>
          <div class="field">
            <label>Core (TAG separati da virgola)</label>
            <input id="ms-cores" type="text" value="${PFS.escapeHtml((s.cores || []).join(', '))}">
            <small style="color:var(--text-dim);font-size:0.65rem">Nazioni che considerano lo stato territorio nazionale (100% reclute, 0% resistenza).</small>
          </div>
          <div class="field">
            <label>Claim (TAG separati da virgola)</label>
            <input id="ms-claims" type="text" value="${PFS.escapeHtml((s.claims || []).join(', '))}">
            <small style="color:var(--text-dim);font-size:0.65rem">Rivendicazioni per giustificare guerre più facilmente.</small>
          </div>
          <div class="field">
            <label>Punti Vittoria (provincia:valore)</label>
            <input id="ms-vps" type="text" value="${PFS.escapeHtml((s.victory_points || []).map(v => v.prov + ':' + v.value).join(', '))}">
            <small style="color:var(--text-dim);font-size:0.65rem">Es. <code>925:10</code> = città da 10 VP nella provincia #925 (serve per la resa).</small>
          </div>
          <button class="btn btn-accent" id="ms-save" style="width:100%">📝 Salva Stato in Bozza</button>
          <div style="display:flex;gap:5px;margin-top:6px;flex-wrap:wrap">
            <button class="btn btn-sm" id="ms-jump-prov" style="flex:1">🧩 Modifica Province</button>
            <button class="btn btn-sm" id="ms-jump-econ" style="flex:1">🏭 Edifici &amp; Risorse</button>
          </div>
          ${state.mode === 'states' ? `<button class="btn btn-sm" id="map-new-state" style="width:100%;margin-top:6px">＋ Crea Nuovo Stato da Prov #${p.id}</button>` : ''}
        ` : '<p style="font-size:0.8rem;color:var(--text-dim)">Questa provincia non appartiene a uno stato terrestre.</p>') : ''}

        ${ci.section === 'manpower' ? (s ? `
          <div class="field"><label>Popolazione (Manpower)</label><input id="ms-mp" type="number" value="${s.manpower || 0}"></div>
          <div class="field"><label>Categoria Stato</label>
            <select id="ms-cat">${(sum.state_categories || []).map(c => `<option value="${c}" ${s.state_category===c?'selected':''}>${c}</option>`).join('')}</select>
          </div>
          <button class="btn btn-accent" id="ms-save-mp" style="width:100%">💾 Salva Popolazione</button>
        ` : '<p style="font-size:0.8rem;color:var(--text-dim)">Nessuno stato selezionato.</p>') : ''}

        ${ci.section === 'econ' ? (s ? `
          <div style="font-size:0.74rem;color:var(--accent-2);font-weight:700;margin-bottom:4px">Edifici dello Stato</div>
          <div class="grid-2">
            ${Object.keys(BUILDING_LABELS).map(k => `<div class="field" style="margin-bottom:6px"><label>${BUILDING_LABELS[k]}</label><input class="ms-bld" data-k="${k}" type="number" min="0" value="${(s.buildings && s.buildings[k]) || 0}"></div>`).join('')}
          </div>
          <div style="font-size:0.74rem;color:var(--accent-2);font-weight:700;margin:8px 0 4px">Risorse</div>
          <div class="grid-2">
            ${Object.keys(RESOURCE_LABELS).map(k => `<div class="field" style="margin-bottom:6px"><label>${RESOURCE_LABELS[k]}</label><input class="ms-res" data-k="${k}" type="number" min="0" value="${(s.resources && s.resources[k]) || 0}"></div>`).join('')}
          </div>
          <button class="btn btn-accent" id="ms-save-econ" style="width:100%;margin-top:6px">💾 Salva Edifici &amp; Risorse</button>
        ` : '<p style="font-size:0.8rem;color:var(--text-dim)">Nessuno stato selezionato.</p>') : ''}

        ${ci.section === 'prov' ? `
          <div style="display:flex;align-items:center;gap:10px;padding:8px;border-radius:8px;background:rgba(255,255,255,0.04);border:1px solid var(--border);margin-bottom:10px">
            <div style="width:36px;height:36px;border-radius:6px;background:${p.color || '#666'};border:2px solid #f2cf74;flex-shrink:0"></div>
            <div style="font-size:0.74rem;line-height:1.3">
              <strong>Colore univoco: <code>${PFS.escapeHtml(p.color || '')}</code></strong>
              <div style="color:var(--text-dim)">Identifica questa provincia in <code>map/provinces.bmp</code>.</div>
            </div>
          </div>
          <div class="grid-3" style="gap:5px;margin-bottom:10px;font-size:0.68rem;text-align:center">
            <div style="padding:5px;border-radius:6px;background:${p.type==='land'?'rgba(63,207,142,0.16)':'rgba(255,255,255,0.03)'};border:1px solid ${p.type==='land'?'#3fcf8e':'var(--border)'}">🟢 <strong>Terra</strong><br>Divisioni</div>
            <div style="padding:5px;border-radius:6px;background:${p.type==='sea'?'rgba(74,160,255,0.16)':'rgba(255,255,255,0.03)'};border:1px solid ${p.type==='sea'?'#4aa0ff':'var(--border)'}">🌊 <strong>Mare</strong><br>Solo navi</div>
            <div style="padding:5px;border-radius:6px;background:${p.type==='lake'?'rgba(74,210,255,0.16)':'rgba(255,255,255,0.03)'};border:1px solid ${p.type==='lake'?'#4ad2ff':'var(--border)'}">💧 <strong>Lago</strong><br>Interno</div>
          </div>
          <div class="grid-2">
            <div class="field"><label>Tipo Provincia</label>
              <select id="mp-type">
                <option value="land" ${p.type==='land'?'selected':''}>land (Terra)</option>
                <option value="sea" ${p.type==='sea'?'selected':''}>sea (Mare)</option>
                <option value="lake" ${p.type==='lake'?'selected':''}>lake (Lago)</option>
              </select>
            </div>
            <div class="field"><label>Continente</label>
              <select id="mp-cont">${CONTINENT_NAMES.map((cn, idx) => `<option value="${idx}" ${(p.continent||0)===idx?'selected':''}>${cn}</option>`).join('')}</select>
            </div>
          </div>
          <div class="field"><label>Sposta in Stato ID</label><input id="mp-sid" type="number" value="${p.state_id || 0}"></div>
          <label style="display:flex;align-items:center;gap:8px;font-size:0.8rem;margin-bottom:10px;padding:6px 8px;border-radius:6px;background:rgba(255,255,255,0.03)">
            <input type="checkbox" id="mp-coastal" ${p.coastal?'checked':''}> ${p.coastal ? '⚓ <strong>Costiera</strong> — permette porti e sbarchi navali' : '⛰ <strong>Interna</strong> — nessun porto o sbarco navale'}
          </label>
          <button class="btn btn-accent" id="mp-save-prov" style="width:100%">💾 Salva Provincia (definition.csv)</button>
          <button class="btn btn-sm" id="mp-use-draw" style="width:100%;margin-top:6px">🖌 Usa questa Provincia per disegnare</button>
        ` : ''}

        ${ci.section === 'terrain' ? `
          <div class="field"><label>Terreno Provincia #${p.id}</label>
            <select id="mp-terrain">${(sum.terrains || []).map(t => `<option value="${t}" ${p.terrain===t?'selected':''}>${t}</option>`).join('')}</select>
          </div>
          <label style="display:flex;align-items:center;gap:8px;font-size:0.82rem;margin-bottom:10px">
            <input type="checkbox" id="mp-coastal" ${p.coastal?'checked':''}> Provincia costiera (coastal)
          </label>
          <button class="btn btn-accent" id="mp-save-terrain" style="width:100%">💾 Salva Terreno</button>
        ` : ''}

        ${ci.section === 'region' ? `
          <div class="field"><label>Regione Strategica attuale</label>
            <div style="font-size:0.84rem;font-weight:700;color:var(--accent-2)">${rg ? `#${rg.id} — ${PFS.escapeHtml(rg.name)} (${rg.prov_count} prov.)` : 'Nessuna'}</div>
          </div>
          ${rg ? `
            <div class="field">
              <label>🏷 Nome Regione in Gioco (Localizzazione)</label>
              <input id="mr-locname" type="text" value="${PFS.escapeHtml(rg.name || '')}">
              <small style="color:var(--text-dim);font-size:0.68rem">Nome che appare in HOI4 per le operazioni aeree/navali (salvato nel <code>.yml</code>).</small>
            </div>
            <button class="btn btn-sm" id="mr-save-name" style="width:100%;margin-bottom:8px">📝 Salva Nome Regione in Bozza</button>
          ` : ''}
          <div class="field"><label>Assegna Provincia #${p.id} a Regione</label>
            <select id="mr-rid">${(sum.regions || []).map(r => `<option value="${r.id}" ${p.region_id===r.id?'selected':''}>#${r.id} — ${PFS.escapeHtml(r.name)}</option>`).join('')}</select>
          </div>
          <button class="btn btn-accent" id="mr-save" style="width:100%">📝 Salva Assegnazione in Bozza</button>
          <button class="btn btn-sm" id="mr-jump-prov" style="width:100%;margin-top:6px">🧩 Modifica Province</button>
        ` : ''}
      </div>
    `;
  }

  function bindInspector(root) {
    const sel = state.selected;
    const nsBtn = document.getElementById('map-new-state');
    if (nsBtn && sel && sel.province) {
      nsBtn.onclick = async () => {
        const res = await fetch('/api/map/state/create', {
          method: 'POST',
          body: JSON.stringify({ prov_id: sel.province.id, owner: sel.state ? sel.state.owner : '' })
        }).then(r => r.json());
        if (res.ok) {
          PFS.toast(`Creato nuovo stato #${res.state.id}!`, 'ok');
          state.selected.state = res.state;
          state.selected.province.state_id = res.state.id;
          await loadMapImage(res.revision); redrawCanvas();
          document.getElementById('map-insp').innerHTML = renderInspectorHtml();
          bindInspector(root);
        } else PFS.toast(res.error || 'Errore creazione stato', 'err');
      };
    }
    const saveStateBtn = document.getElementById('ms-save');
    if (saveStateBtn && sel && sel.state) {
      saveStateBtn.onclick = async () => {
        const vps = (document.getElementById('ms-vps').value || '').split(',').map(x => {
          const parts = x.trim().split(':');
          return parts.length === 2 ? { prov: parseInt(parts[0], 10) || 0, value: parseInt(parts[1], 10) || 0 } : null;
        }).filter(v => v && v.prov > 0 && v.value > 0);
        const body = {
          id: sel.state.id,
          loc_name: (document.getElementById('ms-locname') || {}).value || sel.state.loc_name,
          owner: document.getElementById('ms-owner').value.trim().toUpperCase(),
          controller: document.getElementById('ms-ctrl').value.trim().toUpperCase(),
          manpower: parseInt(document.getElementById('ms-mp').value, 10) || 0,
          state_category: document.getElementById('ms-cat').value,
          cores: document.getElementById('ms-cores').value.split(',').map(x => x.trim()).filter(Boolean),
          claims: document.getElementById('ms-claims').value.split(',').map(x => x.trim()).filter(Boolean),
          victory_points: vps
        };
        const res = await fetch('/api/map/state/save', { method: 'POST', body: JSON.stringify(body) }).then(r => r.json());
        if (res.ok) {
          state.selected.state = res.state;
          state.pendingCount = res.pending_count || state.pendingCount;
          if (PFS.updateHistoryButtons) PFS.updateHistoryButtons();
          await loadMapImage(res.revision); redrawCanvas();
          PFS.toast(`📝 Stato #${res.state.id} salvato in Bozza (clicca Applica per Drive)!`, 'ok');
        } else PFS.toast(res.error || 'Errore salvataggio', 'err');
      };
    }
    const jp = document.getElementById('ms-jump-prov');
    if (jp) jp.onclick = () => { state.mode = 'provinces'; state.tool = 'inspect'; window.renderMapView(root); };
    const je = document.getElementById('ms-jump-econ');
    if (je) je.onclick = () => { state.mode = 'buildings'; state.tool = 'inspect'; window.renderMapView(root); };
    const mrjp = document.getElementById('mr-jump-prov');
    if (mrjp) mrjp.onclick = () => { state.mode = 'provinces'; state.tool = 'inspect'; window.renderMapView(root); };
    const mrSaveName = document.getElementById('mr-save-name');
    if (mrSaveName && sel && sel.region) {
      mrSaveName.onclick = async () => {
        const ln = (document.getElementById('mr-locname') || {}).value || '';
        const res = await fetch('/api/map/region/save', { method: 'POST', body: JSON.stringify({ id: sel.region.id, loc_name: ln }) }).then(r => r.json());
        if (res && res.ok) {
          state.selected.region = res.region;
          state.pendingCount = res.pending_count || state.pendingCount;
          PFS.toast(`📝 Nome regione #${sel.region.id} salvato in Bozza!`, 'ok');
        } else PFS.toast((res && res.error) || 'Errore regione', 'err');
      };
    }
    const saveMpBtn = document.getElementById('ms-save-mp');
    if (saveMpBtn && sel && sel.state) {
      saveMpBtn.onclick = async () => {
        const body = {
          id: sel.state.id,
          manpower: parseInt(document.getElementById('ms-mp').value, 10) || 0,
          state_category: document.getElementById('ms-cat').value
        };
        const res = await fetch('/api/map/state/save', { method: 'POST', body: JSON.stringify(body) }).then(r => r.json());
        if (res.ok) {
          state.selected.state = res.state;
          await loadMapImage(res.revision); redrawCanvas();
          PFS.toast(`Popolazione stato #${res.state.id} salvata!`, 'ok');
        } else PFS.toast(res.error || 'Errore', 'err');
      };
    }
    const saveEconBtn = document.getElementById('ms-save-econ');
    if (saveEconBtn && sel && sel.state) {
      saveEconBtn.onclick = async () => {
        const buildings = {}, resources = {};
        document.querySelectorAll('.ms-bld').forEach(i => buildings[i.dataset.k] = parseInt(i.value, 10) || 0);
        document.querySelectorAll('.ms-res').forEach(i => resources[i.dataset.k] = parseInt(i.value, 10) || 0);
        const res = await fetch('/api/map/state/save', { method: 'POST', body: JSON.stringify({ id: sel.state.id, buildings, resources }) }).then(r => r.json());
        if (res.ok) {
          state.selected.state = res.state;
          await loadMapImage(res.revision); redrawCanvas();
          PFS.toast(`Edifici e risorse stato #${res.state.id} salvati!`, 'ok');
        } else PFS.toast(res.error || 'Errore', 'err');
      };
    }
    const useDrawBtn = document.getElementById('mp-use-draw');
    if (useDrawBtn && sel && sel.province) {
      useDrawBtn.onclick = () => {
        state.drawProvId = sel.province.id;
        state.drawProvColor = sel.province.color || '#e85c5c';
        state.tool = 'draw_brush';
        window.renderMapView(root);
        PFS.toast(`Pronto a disegnare Provincia #${state.drawProvId}!`, 'ok');
      };
    }
    const saveProvBtn = document.getElementById('mp-save-prov');
    if (saveProvBtn && sel && sel.province) {
      saveProvBtn.onclick = async () => {
        const body = {
          id: sel.province.id,
          type: document.getElementById('mp-type').value,
          continent: parseInt(document.getElementById('mp-cont').value, 10) || 0,
          coastal: document.getElementById('mp-coastal').checked,
          state_id: parseInt(document.getElementById('mp-sid').value, 10) || 0
        };
        const res = await fetch('/api/map/province/save', { method: 'POST', body: JSON.stringify(body) }).then(r => r.json());
        if (res.ok) {
          await loadMapImage(res.revision); redrawCanvas();
          PFS.toast(`Provincia #${sel.province.id} aggiornata!`, 'ok');
        } else PFS.toast(res.error || 'Errore', 'err');
      };
    }
    const saveTerBtn = document.getElementById('mp-save-terrain');
    if (saveTerBtn && sel && sel.province) {
      saveTerBtn.onclick = async () => {
        const body = {
          id: sel.province.id,
          terrain: document.getElementById('mp-terrain').value,
          coastal: document.getElementById('mp-coastal').checked
        };
        const res = await fetch('/api/map/province/save', { method: 'POST', body: JSON.stringify(body) }).then(r => r.json());
        if (res.ok) {
          sel.province.terrain = body.terrain;
          await loadMapImage(res.revision); redrawCanvas();
          PFS.toast(`Terreno provincia #${sel.province.id} aggiornato!`, 'ok');
        } else PFS.toast(res.error || 'Errore', 'err');
      };
    }
    const saveRegBtn = document.getElementById('mr-save');
    if (saveRegBtn && sel && sel.province) {
      saveRegBtn.onclick = async () => {
        const rid = parseInt(document.getElementById('mr-rid').value, 10) || 0;
        const res = await fetch('/api/map/province/save', { method: 'POST', body: JSON.stringify({ id: sel.province.id, region_id: rid }) }).then(r => r.json());
        if (res.ok) {
          sel.province.region_id = rid;
          await loadMapImage(res.revision); redrawCanvas();
          PFS.toast(`Provincia spostata nella regione #${rid}!`, 'ok');
        } else PFS.toast(res.error || 'Errore', 'err');
      };
    }
  }

  window.renderMapView = async function (root) {
    root.innerHTML = `<div class="card"><p style="margin:0;color:var(--text-muted)">⏳ Caricamento mappa HD (2816×1024, stati, regioni, ferrovie)...</p></div>`;
    const sum = await fetch('/api/map/summary').then(r => r.json()).catch(() => ({ ok: false, error: 'Errore di rete' }));
    if (!sum || !sum.ok) {
      root.innerHTML = `<div class="card"><h3>Mappa non disponibile</h3><p style="color:var(--text-muted)">${PFS.escapeHtml((sum && sum.error) || 'Seleziona una Mod o imposta il percorso di HOI4 Vanilla nel Mod Hub.')}</p></div>`;
      return;
    }
    state.summary = sum;
    state.pendingCount = sum.pending_count || 0;
    const ci = ctxInfo();
    if (!ci.tools.includes(state.tool)) state.tool = 'inspect';

    const toolBtnMap = {
      inspect:       { lbl: '👆 Ispeziona' },
      new_prov:      { lbl: '＋ Nuova Prov.' },
      draw_brush:    { lbl: '🖌 Pennello' },
      draw_line:     { lbl: '／ Linea' },
      draw_polygon:  { lbl: '⬟ Poligono' },
      draw_bucket:   { lbl: '🪣 Secchiello' },
      eyedropper:    { lbl: '💉 Contagocce' },
      paint_owner:   { lbl: '🖌 Dipingi Nazione' },
      paint_state:   { lbl: '🧩 Sposta in Stato' },
      paint_terrain: { lbl: '⛰ Dipingi Terreno' },
      paint_region:  { lbl: '✈ Dipingi Regione' },
      new_state:     { lbl: '＋ Nuovo Stato' }
    };

    root.innerHTML = `
      <div class="${state.fsMode ? 'fs-workspace' : ''}" style="display:flex;flex-direction:column;gap:8px;${state.fsMode ? '' : 'height:calc(100vh - 108px)'}">
        ${state.pendingCount > 0 ? `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:7px 12px;border-radius:8px;background:rgba(240,201,109,0.14);border:1px solid #d4af63;font-size:0.78rem">
            <span>📝 <strong>Bozza Mappa Locale:</strong> ${state.pendingCount} file in attesa — <em>nessuna modifica è ancora stata scritta su Google Drive</em>.</span>
            <div style="display:flex;gap:6px">
              <button class="btn btn-sm" id="map-draft-discard">↺ Scarta Bozza</button>
              <button class="btn btn-accent btn-sm" id="map-draft-apply">🚀 Applica Mappa alla Mod</button>
            </div>
          </div>
        ` : ''}
        <div class="map-layer-bar">
          ${MAP_MODES.map(m => `<button class="btn btn-sm ${state.mode===m.id?'btn-accent':''}" data-mmode="${m.id}">${m.lbl}</button>`).join('')}
          <div style="flex:1"></div>
          <span class="pill pill-subtle">${sum.width}×${sum.height} HD</span>
          <button class="btn btn-sm" id="map-zoom-out" title="Zoom indietro">−</button>
          <span class="pill pill-subtle" id="map-zoom-lbl">100%</span>
          <button class="btn btn-sm" id="map-zoom-in" title="Zoom avanti">＋</button>
          <button class="btn btn-sm" id="map-fit">⌖ Centra</button>
          <button class="btn btn-accent btn-sm" id="map-fs">${state.fsMode ? '⛶ Esci Fullscreen' : '⛶ Fullscreen'}</button>
        </div>

        <div class="map-tool-bar">
          ${ci.tools.map(t => `<button class="btn btn-sm ${state.tool===t?'btn-accent':''}" data-mtool="${t}">${toolBtnMap[t].lbl}</button>`).join('')}
          ${renderBrushControlHtml()}
          <div style="flex:1"></div>
          <label style="font-size:0.74rem;display:flex;align-items:center;gap:4px"><input type="checkbox" id="ov-lbl" ${state.showLabels?'checked':''}> Nomi</label>
          <label style="font-size:0.74rem;display:flex;align-items:center;gap:4px"><input type="checkbox" id="ov-vp" ${state.showVps?'checked':''}> Punti Vittoria</label>
          <label style="font-size:0.74rem;display:flex;align-items:center;gap:4px"><input type="checkbox" id="ov-rail" ${state.showRails?'checked':''}> Ferrovie</label>
        </div>

        <div class="studio-split" style="flex:1;min-height:0;grid-template-columns:minmax(0,1fr) 330px">
          <div style="display:flex;flex-direction:column;gap:4px;min-height:0">
            <div class="map-canvas-wrap" id="map-wrap" style="flex:1;min-height:0">
              <canvas id="pf-map-canvas" style="width:100%;height:100%;display:block"></canvas>
            </div>
            <div style="font-size:0.7rem;color:var(--text-dim);padding:2px 6px;display:flex;gap:12px;flex-wrap:wrap">
              <span>🖱 <strong>Sinistro:</strong> Seleziona / Disegna</span>
              <span>🖱 <strong>Destro:</strong> Menu rapido</span>
              <span>🖱 <strong>Rotellina:</strong> Zoom 32×</span>
              <span>🖱 <strong>Trascina:</strong> Sposta mappa</span>
              <span>⌨ <strong>Ctrl+Z:</strong> Annulla tratto</span>
            </div>
          </div>
          <div id="map-insp" style="overflow-y:auto">${renderInspectorHtml()}</div>
        </div>
      </div>
    `;

    await loadMapImage(sum.revision);
    const cv = document.getElementById('pf-map-canvas');
    const wrap = document.getElementById('map-wrap');
    if (cv && wrap) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.max(800, Math.round(wrap.clientWidth * dpr));
      cv.height = Math.max(460, Math.round(wrap.clientHeight * dpr));
      fitCanvas();
    }

    root.querySelectorAll('[data-mmode]').forEach(b => b.onclick = () => {
      state.mode = b.dataset.mmode;
      state.tool = 'inspect';
      window.renderMapView(root);
    });
    root.querySelectorAll('[data-mtool]').forEach(b => b.onclick = async () => {
      const t = b.dataset.mtool;
      if (t === 'new_prov') {
        const res = await fetch('/api/map/province/create', {
          method: 'POST',
          body: JSON.stringify({
            type: 'land', coastal: false, terrain: 'plains',
            continent: state.selected && state.selected.province ? (state.selected.province.continent || 1) : 1,
            state_id: state.selected && state.selected.state ? state.selected.state.id : 0
          })
        }).then(r => r.json());
        if (res && res.ok) {
          state.drawProvId = res.province.id;
          state.drawProvColor = res.province.color || '#e85c5c';
          state.selected = { province: res.province, state: state.selected ? state.selected.state : null, region: null };
          state.tool = 'draw_brush';
          window.renderMapView(root);
          PFS.toast(`Creata Provincia #${res.province.id} (${res.province.color}) — disegnala sulla mappa!`, 'ok');
        } else PFS.toast((res && res.error) || 'Errore creazione provincia', 'err');
        return;
      }
      state.tool = t;
      state.polyPts = [];
      state.lineStart = null;
      state.strokePts = [];
      if (state.tool === 'paint_owner' && sum.nations && sum.nations.length) state.brushValue = sum.nations[0].tag;
      if (state.tool === 'paint_terrain' && sum.terrains && sum.terrains.length) state.brushValue = sum.terrains[0];
      if (state.tool === 'paint_region' && sum.regions && sum.regions.length) state.brushValue = String(sum.regions[0].id);
      if (state.tool === 'paint_state') state.brushValue = state.selected && state.selected.state ? String(state.selected.state.id) : '1';
      window.renderMapView(root);
    });
    const bsz = document.getElementById('map-brush-sz');
    if (bsz) bsz.oninput = () => {
      state.brushSize = parseInt(bsz.value, 10) || 2;
      const lbl = document.getElementById('map-bsz-lbl');
      if (lbl) lbl.textContent = state.brushSize + 'px';
    };
    const commitDraw = async (toolName, pts) => {
      if (!state.drawProvId) return PFS.toast('Crea o scegli prima una provincia da disegnare!', 'err');
      const res = await fetch('/api/map/province/draw', {
        method: 'POST',
        body: JSON.stringify({ prov_id: state.drawProvId, tool: toolName, radius: state.brushSize, points: pts })
      }).then(r => r.json());
      if (res && res.ok) {
        state.drawUndoCount = res.undo_count || 0;
        await loadMapImage(res.revision);
        redrawCanvas();
        const ub = document.getElementById('map-draw-undo');
        if (ub) { ub.disabled = !state.drawUndoCount; ub.textContent = `↶ Tratto (${state.drawUndoCount})`; }
        if (res.changed_pixels > 0) PFS.toast(`Aggiornati ${res.changed_pixels} pixel su Prov #${state.drawProvId}`, 'ok');
      } else PFS.toast((res && res.error) || 'Errore disegno', 'err');
    };
    const polyApply = document.getElementById('map-poly-apply');
    if (polyApply) polyApply.onclick = async () => {
      const pts = state.polyPts.slice();
      state.polyPts = [];
      await commitDraw('polygon', pts);
      window.renderMapView(root);
    };
    const polyClear = document.getElementById('map-poly-clear');
    if (polyClear) polyClear.onclick = () => { state.polyPts = []; window.renderMapView(root); };
    const undoDrawBtn = document.getElementById('map-draw-undo');
    if (undoDrawBtn) undoDrawBtn.onclick = async () => {
      const res = await fetch('/api/map/province/undo', { method: 'POST', body: '{}' }).then(r => r.json());
      if (res && res.ok) {
        state.drawUndoCount = res.undo_count || 0;
        await loadMapImage(res.revision);
        redrawCanvas();
        undoDrawBtn.disabled = !state.drawUndoCount;
        undoDrawBtn.textContent = `↶ Tratto (${state.drawUndoCount})`;
        PFS.toast('↶ Tratto annullato!', 'ok');
      }
    };
    const bv = document.getElementById('map-brush-val');
    if (bv) {
      bv.onchange = () => state.brushValue = bv.value.trim();
      bv.oninput = () => state.brushValue = bv.value.trim();
    }

    document.getElementById('map-zoom-in').onclick = () => zoomBy(1.35);
    document.getElementById('map-zoom-out').onclick = () => zoomBy(0.74);
    const da = document.getElementById('map-draft-apply');
    if (da) da.onclick = async () => {
      const r = await fetch('/api/map/apply', { method: 'POST', body: '{}' }).then(x => x.json());
      if (r && r.ok) { state.pendingCount = 0; PFS.toast(`🚀 Applicati ${r.written} file mappa alla Mod!`, 'ok'); window.renderMapView(root); }
      else PFS.toast((r && r.error) || 'Errore applicazione mappa', 'err');
    };
    const dd = document.getElementById('map-draft-discard');
    if (dd) dd.onclick = async () => {
      await fetch('/api/map/discard', { method: 'POST', body: '{}' });
      state.pendingCount = 0; state.drawUndoCount = 0;
      PFS.toast('↺ Bozza mappa scartata (nessun file modificato su Drive).', 'ok');
      window.renderMapView(root);
    };
    document.getElementById('map-fit').onclick = fitCanvas;
    document.getElementById('map-fs').onclick = () => { state.fsMode = !state.fsMode; window.renderMapView(root); };
    document.getElementById('ov-lbl').onchange = e => { state.showLabels = e.target.checked; redrawCanvas(); };
    document.getElementById('ov-vp').onchange = e => { state.showVps = e.target.checked; redrawCanvas(); };
    document.getElementById('ov-rail').onchange = e => { state.showRails = e.target.checked; redrawCanvas(); };

    bindInspector(root);

    window.pfMapHistoryCounts = () => ({ undo: state.drawUndoCount, pending: state.pendingCount });
    window.pfMapUndo = async () => {
      const res = await fetch('/api/map/province/undo', { method: 'POST', body: '{}' }).then(r => r.json());
      if (res && res.ok) {
        state.drawUndoCount = res.undo_count || 0;
        state.pendingCount = res.pending_count || 0;
        await loadMapImage(res.revision); redrawCanvas();
        if (PFS.updateHistoryButtons) PFS.updateHistoryButtons();
        PFS.toast('↶ Tratto mappa annullato!', 'ok');
      } else {
        PFS.toast('Nessun tratto da annullare (usa ↺ Ripristina per scartare tutta la bozza).', 'err');
      }
    };
    window.pfMapDiscard = async () => {
      await fetch('/api/map/discard', { method: 'POST', body: '{}' });
      state.pendingCount = 0; state.drawUndoCount = 0;
      if (PFS.updateHistoryButtons) PFS.updateHistoryButtons();
      PFS.toast('↺ Bozza mappa ripristinata allo stato originale su Drive!', 'ok');
      window.renderMapView(root);
    };
    if (PFS.updateHistoryButtons) PFS.updateHistoryButtons();

    cv.oncontextmenu = async e => {
      e.preventDefault();
      e.stopPropagation();
      const pt = screenToMap(cv, e.clientX, e.clientY);
      if (pt.x < 0 || pt.y < 0 || pt.x >= state.summary.width || pt.y >= state.summary.height) return;
      const picked = await fetch(`/api/map/pick?x=${pt.x}&y=${pt.y}`).then(r => r.json());
      if (!picked || !picked.ok) return;
      state.selected = picked;
      redrawCanvas();
      document.getElementById('map-insp').innerHTML = renderInspectorHtml();
      bindInspector(root);
      const old = document.getElementById('pf-map-ctx'); if (old) old.remove();
      const m = document.createElement('div');
      m.id = 'pf-map-ctx'; m.className = 'ctx-menu';
      m.style.left = Math.min(window.innerWidth - 250, e.clientX) + 'px';
      m.style.top = Math.min(window.innerHeight - 280, e.clientY) + 'px';
      const items = [
        { ico: '👁', lbl: `Ispeziona Prov #${picked.province.id}`, fn: () => { state.tool = 'inspect'; } },
        { ico: '🏷', lbl: 'Modifica Stato / Nome', fn: () => { state.mode = 'states'; state.tool = 'inspect'; window.renderMapView(root); } },
        { ico: '🧩', lbl: 'Disegna / Modifica Province', fn: () => { state.mode = 'provinces'; state.tool = 'draw_brush'; state.drawProvId = picked.province.id; state.drawProvColor = picked.province.color || '#e85c5c'; window.renderMapView(root); } },
        { ico: '🏭', lbl: 'Edifici & Risorse qui', fn: () => { state.mode = 'buildings'; state.tool = 'inspect'; window.renderMapView(root); } },
        { ico: '✈', lbl: 'Modifica Regione / Nome', fn: () => { state.mode = 'regions'; state.tool = 'inspect'; window.renderMapView(root); } },
        { sep: true },
        { ico: '↶', lbl: 'Annulla ultimo tratto (Ctrl+Z)', fn: () => window.pfMapUndo() }
      ];
      items.forEach(it => {
        if (it.sep) { const s = document.createElement('div'); s.className = 'ctx-sep'; m.appendChild(s); return; }
        const b = document.createElement('button');
        b.innerHTML = `<span class="ctx-ico">${it.ico}</span><span class="ctx-lbl">${PFS.escapeHtml(it.lbl)}</span>`;
        b.onclick = ev => { ev.stopPropagation(); m.remove(); it.fn(); };
        m.appendChild(b);
      });
      document.body.appendChild(m);
      setTimeout(() => document.addEventListener('click', () => { const x = document.getElementById('pf-map-ctx'); if (x) x.remove(); }, { once: true }), 0);
    };

    cv.onwheel = e => {
      e.preventDefault();
      const rect = cv.getBoundingClientRect();
      const mx = (e.clientX - rect.left) * (cv.width / rect.width);
      const my = (e.clientY - rect.top) * (cv.height / rect.height);
      const oldZ = state.cam.zoom;
      const newZ = Math.max(0.15, Math.min(32.0, oldZ * (e.deltaY > 0 ? 0.84 : 1.2)));
      const ratio = newZ / oldZ;
      state.cam.x = mx - (mx - state.cam.x) * ratio;
      state.cam.y = my - (my - state.cam.y) * ratio;
      state.cam.zoom = newZ;
      redrawCanvas();
    };

    let drawingBrush = false;
    cv.onmousedown = e => {
      if (e.button === 1 || (e.button === 0 && state.tool === 'inspect')) {
        panning = { sx: e.clientX, sy: e.clientY, ox: state.cam.x, oy: state.cam.y, moved: false };
      } else if (e.button === 0 && state.tool === 'draw_brush') {
        const pt = screenToMap(cv, e.clientX, e.clientY);
        drawingBrush = true;
        state.strokePts = [[pt.x, pt.y]];
        redrawCanvas();
      }
    };
    window.onmousemove = e => {
      if (panning) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const dx = (e.clientX - panning.sx) * dpr, dy = (e.clientY - panning.sy) * dpr;
        if (Math.abs(e.clientX - panning.sx) > 4 || Math.abs(e.clientY - panning.sy) > 4) panning.moved = true;
        state.cam.x = panning.ox + dx;
        state.cam.y = panning.oy + dy;
        if (!camRaf) { camRaf = true; requestAnimationFrame(() => { camRaf = false; redrawCanvas(); }); }
      } else if (drawingBrush) {
        const pt = screenToMap(cv, e.clientX, e.clientY);
        const last = state.strokePts[state.strokePts.length - 1];
        if (!last || Math.abs(pt.x - last[0]) + Math.abs(pt.y - last[1]) >= 1) {
          state.strokePts.push([pt.x, pt.y]);
          if (!camRaf) { camRaf = true; requestAnimationFrame(() => { camRaf = false; redrawCanvas(); }); }
        }
      }
    };
    window.onmouseup = async e => {
      if (drawingBrush) {
        drawingBrush = false;
        const pts = state.strokePts.slice();
        state.strokePts = [];
        if (pts.length) await commitDraw('brush', pts);
        return;
      }
      const wasPan = panning && panning.moved;
      panning = null;
      if (wasPan || e.target !== cv) return;
      const pt = screenToMap(cv, e.clientX, e.clientY);
      if (pt.x < 0 || pt.y < 0 || pt.x >= state.summary.width || pt.y >= state.summary.height) return;

      if (state.tool === 'draw_line') {
        if (!state.lineStart) {
          state.lineStart = [pt.x, pt.y];
          redrawCanvas();
          PFS.toast('Punto iniziale fissato: clicca il punto finale della linea.', 'ok');
        } else {
          const pts = [state.lineStart, [pt.x, pt.y]];
          state.lineStart = null;
          await commitDraw('line', pts);
        }
        return;
      }
      if (state.tool === 'draw_polygon') {
        state.polyPts.push([pt.x, pt.y]);
        window.renderMapView(root);
        return;
      }
      if (state.tool === 'draw_bucket') {
        await commitDraw('bucket', [[pt.x, pt.y]]);
        return;
      }

      const picked = await fetch(`/api/map/pick?x=${pt.x}&y=${pt.y}`).then(r => r.json());
      if (!picked || !picked.ok) return;

      if (state.tool === 'eyedropper') {
        state.drawProvId = picked.province.id;
        state.drawProvColor = picked.province.color || '#e85c5c';
        state.selected = picked;
        state.tool = 'draw_brush';
        window.renderMapView(root);
        PFS.toast(`💉 Campionata Provincia #${state.drawProvId} (${state.drawProvColor})`, 'ok');
        return;
      }

      if (state.tool === 'inspect') {
        state.selected = picked;
        redrawCanvas();
        document.getElementById('map-insp').innerHTML = renderInspectorHtml();
        bindInspector(root);
      } else if (state.tool === 'new_state') {
        const res = await fetch('/api/map/state/create', {
          method: 'POST',
          body: JSON.stringify({ prov_id: picked.province.id, owner: picked.state ? picked.state.owner : '' })
        }).then(r => r.json());
        if (res.ok) {
          await loadMapImage(res.revision); redrawCanvas();
          PFS.toast(`Creato nuovo stato #${res.state.id} da Prov #${picked.province.id}!`, 'ok');
        } else PFS.toast(res.error || 'Errore creazione stato', 'err');
      } else {
        const brush = state.tool.replace('paint_', '');
        const res = await fetch('/api/map/paint', {
          method: 'POST',
          body: JSON.stringify({ brush, value: state.brushValue, prov_id: picked.province.id })
        }).then(r => r.json());
        if (res.ok) {
          await loadMapImage(res.revision); redrawCanvas();
          PFS.toast(`Applicato ${brush} = ${state.brushValue} su Prov #${picked.province.id}`, 'ok');
        } else PFS.toast(res.error || 'Errore pennello', 'err');
      }
    };
  };
})();
