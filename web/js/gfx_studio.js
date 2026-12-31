/* GFX & GUI Studio — Icon Composer (PNG/TGA 32-bit), Sprite Browser & GUI Visual Inspector */
(function () {
  let activeTab = 'composer';
  let compState = {
    name: 'GFX_goal_custom_order',
    frame: 'brass',
    bgColor: '#1f2838',
    accent: '#d4af63',
    symbol: '⚖',
    customImg: null,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    brightness: 100,
    contrast: 105
  };

  window.renderGfxView = function (root) {
    root.innerHTML = `
      <div class="subtabs">
        <button class="subtab ${activeTab==='composer'?'active':''}" data-t="composer">✨ Icon Composer (PNG / TGA)</button>
        <button class="subtab ${activeTab==='sprites'?'active':''}" data-t="sprites">🖼 Browser Sprite &amp; Texture (.gfx/.dds/.tga)</button>
        <button class="subtab ${activeTab==='gui'?'active':''}" data-t="gui">📐 Ispettore Visuale .gui</button>
      </div>
      <div id="gfx-body"></div>
    `;
    root.querySelectorAll('.subtab').forEach(b => {
      b.onclick = () => { activeTab = b.dataset.t; window.renderGfxView(root); };
    });
    const body = document.getElementById('gfx-body');
    if (activeTab === 'composer') renderComposer(body);
    else if (activeTab === 'sprites') renderSprites(body);
    else renderGuiInspector(body);
  };

  function renderComposer(body) {
    body.innerHTML = `
      <div class="grid-2">
        <div class="card" style="display:flex;flex-direction:column;align-items:center;gap:14px">
          <h3 style="align-self:flex-start;margin:0">Anteprima Icona (96×96 HD · Shine Live)</h3>
          <div class="shine-preview">
            <canvas id="comp-canvas" width="256" height="256" style="width:220px;height:220px;border-radius:14px;background:#090d14;border:1px solid var(--border-strong)"></canvas>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center">
            <button class="btn btn-accent btn-sm" id="cmp-exp-tga">💾 Esporta TGA 32-bit</button>
            <button class="btn btn-sm" id="cmp-exp-png">🖼 Esporta PNG</button>
            <button class="btn btn-sm" id="cmp-apply-focus">🔗 Applica al Focus attivo</button>
          </div>
          <div class="code-box" style="width:100%" id="cmp-gfx-code"></div>
        </div>
        <div class="card">
          <h3>Controlli Icon Composer</h3>
          <div class="field"><label>Nome Sprite GFX</label><input id="cmp-name" type="text" value="${PFS.escapeHtml(compState.name)}"></div>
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
          <div class="field">
            <label>Carica immagine personalizzata (PNG / JPG / WebP)</label>
            <input id="cmp-file" type="file" accept="image/*">
          </div>
          <div class="grid-2">
            <div class="field"><label>Scala (${compState.scale.toFixed(2)})</label><input id="cmp-scale" type="range" min="0.4" max="2.0" step="0.05" value="${compState.scale}"></div>
            <div class="field"><label>Rotazione (${compState.rotation}°)</label><input id="cmp-rot" type="range" min="-180" max="180" step="1" value="${compState.rotation}"></div>
            <div class="field"><label>Luminosità (${compState.brightness}%)</label><input id="cmp-bri" type="range" min="50" max="180" value="${compState.brightness}"></div>
            <div class="field"><label>Contrasto (${compState.contrast}%)</label><input id="cmp-con" type="range" min="50" max="180" value="${compState.contrast}"></div>
          </div>
        </div>
      </div>
    `;

    drawComposer();

    const bind = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.oninput = () => { fn(el.value); drawComposer(); };
    };
    bind('cmp-name', v => compState.name = v.trim() || 'GFX_goal_custom');
    bind('cmp-frame', v => compState.frame = v);
    bind('cmp-symbol', v => compState.symbol = v);
    bind('cmp-bg', v => compState.bgColor = v);
    bind('cmp-acc', v => compState.accent = v);
    bind('cmp-scale', v => compState.scale = parseFloat(v));
    bind('cmp-rot', v => compState.rotation = parseInt(v, 10));
    bind('cmp-bri', v => compState.brightness = parseInt(v, 10));
    bind('cmp-con', v => compState.contrast = parseInt(v, 10));

    document.getElementById('cmp-file').onchange = e => {
      const file = e.target.files[0];
      if (!file) return;
      const img = new Image();
      img.onload = () => { compState.customImg = img; drawComposer(); };
      img.src = URL.createObjectURL(file);
    };

    const exportIcon = async (format) => {
      const canvas = document.getElementById('comp-canvas');
      const dataUrl = canvas.toDataURL('image/png');
      const res = await fetch('/api/gfx/export-icon', {
        method: 'POST',
        body: JSON.stringify({ data_url: dataUrl, name: compState.name.replace(/^GFX_/, ''), format: format })
      }).then(r => r.json());
      if (res.ok) PFS.toast('Icona salvata: ' + res.path, 'ok');
      else PFS.toast(res.error || 'Errore salvataggio', 'err');
    };

    document.getElementById('cmp-exp-tga').onclick = () => exportIcon('tga');
    document.getElementById('cmp-exp-png').onclick = () => exportIcon('png');
    document.getElementById('cmp-apply-focus').onclick = () => {
      const f = (PFS.project.focuses || []).find(x => x.id === PFS.selectedFocusId);
      if (!f) return PFS.toast('Seleziona prima un Focus in Focus Studio.', 'err');
      f.sprite = compState.name;
      if (compState.symbol) f.icon = compState.symbol;
      PFS.save();
      PFS.toast(`Collegato ${compState.name} a ${f.id}`, 'ok');
    };
  }

  function drawComposer() {
    const c = document.getElementById('comp-canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const w = c.width, h = c.height, cx = w / 2, cy = h / 2;
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    // Clip shape
    ctx.beginPath();
    if (compState.frame === 'brass') {
      ctx.arc(cx, cy, 108, 0, Math.PI * 2);
    } else if (compState.frame === 'hexagon') {
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        const px = cx + Math.cos(a) * 108, py = cy + Math.sin(a) * 108;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (compState.frame === 'shield') {
      ctx.moveTo(cx, 20); ctx.lineTo(w - 28, 52); ctx.lineTo(w - 40, 152);
      ctx.quadraticCurveTo(cx, 240, cx, 240);
      ctx.quadraticCurveTo(40, 152, 40, 152); ctx.lineTo(28, 52); ctx.closePath();
    } else {
      ctx.rect(18, 18, w - 36, h - 36);
    }
    ctx.fillStyle = compState.bgColor;
    ctx.fill();

    // Inner artwork
    ctx.save();
    ctx.clip();
    ctx.filter = `brightness(${compState.brightness}%) contrast(${compState.contrast}%)`;
    ctx.translate(cx + compState.offsetX, cy + compState.offsetY);
    ctx.rotate(compState.rotation * Math.PI / 180);
    ctx.scale(compState.scale, compState.scale);
    if (compState.customImg) {
      ctx.drawImage(compState.customImg, -100, -100, 200, 200);
    } else {
      ctx.font = 'bold 116px "Segoe UI Emoji", "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff5dc';
      ctx.fillText(compState.symbol || '★', 0, 8);
    }
    ctx.restore();

    // Frame stroke
    if (compState.frame !== 'none') {
      ctx.strokeStyle = compState.accent;
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();

    const fileBase = compState.name.replace(/^GFX_/, '');
    const code = document.getElementById('cmp-gfx-code');
    if (code) {
      code.textContent = `spriteTypes = {\n\tspriteType = {\n\t\tname = "${compState.name}"\n\t\ttexturefile = "gfx/interface/goals/${fileBase}.tga"\n\t}\n}`;
    }
  }

  async function renderSprites(body) {
    body.innerHTML = `
      <div class="card">
        <div style="display:flex;gap:10px;margin-bottom:12px">
          <input id="sp-q" type="text" placeholder="Filtra sprite (.gfx / .dds / .tga)..." style="max-width:360px">
          <button class="btn btn-accent btn-sm" id="sp-search">Cerca</button>
        </div>
        <div id="sp-grid" class="grid-4">Caricamento sprite...</div>
      </div>
    `;
    const load = async () => {
      const q = document.getElementById('sp-q').value || '';
      const res = await fetch('/api/gfx/sprites?q=' + encodeURIComponent(q)).then(r => r.json());
      const grid = document.getElementById('sp-grid');
      if (!res.ok || !res.sprites || !res.sprites.length) {
        grid.innerHTML = '<p style="color:var(--text-dim);grid-column:1/-1">Nessuno sprite trovato. Imposta la cartella Mod o Vanilla nel Mod Hub.</p>';
        return;
      }
      grid.innerHTML = res.sprites.slice(0, 60).map(s => `
        <div class="stat-card" style="display:flex;flex-direction:column;gap:6px;overflow:hidden">
          <div style="height:64px;display:grid;place-items:center;background:var(--bg-0);border-radius:6px">
            <img src="/api/gfx/image?rel=${encodeURIComponent(s.texturefile)}&frames=${s.noOfFrames||1}&frame=1"
                 style="max-width:56px;max-height:56px" loading="lazy" onerror="this.style.opacity='0.2'">
          </div>
          <div style="font-size:0.74rem;font-weight:700;word-break:break-all">${PFS.escapeHtml(s.name)}</div>
          <div style="font-size:0.68rem;color:var(--text-dim)">${PFS.escapeHtml(s.source)} · ${s.noOfFrames} frame</div>
        </div>
      `).join('');
    };
    document.getElementById('sp-search').onclick = load;
    document.getElementById('sp-q').onkeydown = e => { if (e.key === 'Enter') load(); };
    load();
  }

  async function renderGuiInspector(body) {
    body.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3>File .gui (Mod &amp; Vanilla)</h3>
          <div id="gui-list" style="max-height:460px;overflow-y:auto;display:flex;flex-direction:column;gap:5px">Caricamento...</div>
        </div>
        <div class="card">
          <h3>Anteprima Struttura GUI</h3>
          <div id="gui-detail" style="color:var(--text-dim)">Seleziona un file .gui a sinistra per ispezionare finestre, pulsanti e coordinate.</div>
        </div>
      </div>
    `;
    const res = await fetch('/api/gfx/guis').then(r => r.json());
    const list = document.getElementById('gui-list');
    if (!res.ok || !res.files || !res.files.length) {
      list.innerHTML = '<p style="color:var(--text-dim)">Nessun file .gui trovato. Configura Mod o Vanilla nel Mod Hub.</p>';
      return;
    }
    list.innerHTML = res.files.slice(0, 120).map(f => `
      <button class="cmd-item gui-pick" data-p="${PFS.escapeHtml(f.path)}">
        <span>${PFS.escapeHtml(f.name)}</span>
        <span class="pill pill-subtle">${f.source}</span>
      </button>
    `).join('');
    list.querySelectorAll('.gui-pick').forEach(b => {
      b.onclick = async () => {
        const d = await fetch('/api/gfx/gui-detail?path=' + encodeURIComponent(b.dataset.p)).then(r => r.json());
        const detail = document.getElementById('gui-detail');
        if (!d.ok) return detail.textContent = d.error;
        const els = (d.elements || []);
        detail.innerHTML = `
          <div style="margin-bottom:10px"><strong>${els.length}</strong> container root trovati.</div>
          <div class="code-box" style="max-height:380px">${PFS.escapeHtml(JSON.stringify(els.slice(0, 8), null, 2))}</div>
        `;
      };
    });
  }
})();
