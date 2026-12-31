/* Nation, Ideologies, National Spirits, Parliament & Multi-Item Events/Decisions (v3.0.0) */
(function () {
  function pieSvg(parties) {
    const total = parties.reduce((s, p) => s + Math.max(0, p.pct), 0) || 1;
    let angle = -Math.PI / 2;
    const cx = 64, cy = 64, r = 56;
    let slices = '';
    parties.forEach(p => {
      const val = Math.max(0, p.pct) / total;
      if (val <= 0) return;
      const a2 = angle + val * Math.PI * 2;
      const x1 = cx + r * Math.cos(angle), y1 = cy + r * Math.sin(angle);
      const x2 = cx + r * Math.cos(a2), y2 = cy + r * Math.sin(a2);
      const large = val > 0.5 ? 1 : 0;
      slices += `<path d="M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z" fill="${p.color}" stroke="#111" stroke-width="1.5"><title>${p.label}: ${p.pct}%</title></path>`;
      angle = a2;
    });
    return `<svg width="128" height="128" viewBox="0 0 128 128">${slices}<circle cx="64" cy="64" r="22" fill="#172033" stroke="#d4af63" stroke-width="1.5"/></svg>`;
  }

  function hemicycleSvg(factions) {
    const dots = [];
    const totalSeats = factions.reduce((s, f) => s + (parseInt(f.seats, 10) || 0), 0) || 1;
    const cx = 200, cy = 190;
    const rows = [74, 96, 118, 140, 162];
    const seatColors = [];
    factions.forEach(f => {
      for (let i = 0; i < (parseInt(f.seats, 10) || 0); i++) seatColors.push({ c: f.color, n: f.name });
    });
    let idx = 0;
    for (let r = 0; r < rows.length && idx < seatColors.length; r++) {
      const rad = rows[r];
      const count = Math.min(seatColors.length - idx, Math.round(totalSeats * (rad / 590)) + 2);
      for (let i = 0; i < count && idx < seatColors.length; i++, idx++) {
        const t = count <= 1 ? 0.5 : i / (count - 1);
        const a = Math.PI - t * Math.PI;
        dots.push(`<circle cx="${(cx + rad * Math.cos(a)).toFixed(1)}" cy="${(cy - rad * Math.sin(a)).toFixed(1)}" r="6.5" fill="${seatColors[idx].c}" stroke="#0d121c" stroke-width="1.2"><title>${seatColors[idx].n}</title></circle>`);
      }
    }
    return `<svg viewBox="0 0 400 205" style="width:100%;max-width:440px;margin:0 auto;display:block">${dots.join('')}</svg>`;
  }

  window.renderNationView = function (root) {
    const n = PFS.project.nation;
    const parl = n.parliament || (n.parliament = { title: 'Parlamento', totalSeats: 100, majority: 51, factions: [] });
    const spirits = n.spirits || (n.spirits = []);
    const coalitionSeats = parl.factions.filter(f => f.inCoalition).reduce((s, f) => s + (parseInt(f.seats, 10) || 0), 0);
    const totalSeats = parl.factions.reduce((s, f) => s + (parseInt(f.seats, 10) || 0), 0) || 1;
    const maj = Math.floor(totalSeats / 2) + 1;

    root.innerHTML = `
      <div class="gui-context-banner" style="margin-bottom:14px">
        <div style="display:flex;align-items:center;gap:12px">
          <span class="ns-flag" style="width:46px;height:30px;background:${n.color}">${n.flagDataUrl ? `<img src="${n.flagDataUrl}">` : PFS.escapeHtml(n.tag)}</span>
          <div><strong>[${PFS.escapeHtml(n.tag)}] ${PFS.escapeHtml(n.name)}</strong><div style="font-size:0.78rem;color:var(--text-muted)">Capitale: Stato ${n.capital || 1} · Leader: ${PFS.escapeHtml(n.leader)}</div></div>
        </div>
        <button class="btn btn-accent btn-sm" id="nt-switch">🌍 Cambia / Carica Nazione</button>
      </div>
      <div class="grid-2">
        <div class="card">
          <h3>Anteprima Pannello Politica HOI4</h3>
          <div class="hoi4-politics-preview">
            <div style="display:flex;gap:14px;align-items:center;margin-bottom:10px">
              <div style="width:74px;height:48px;border-radius:4px;border:2px solid #d4af63;background:${n.color};display:grid;place-items:center;font-weight:900;color:#fff;overflow:hidden">${n.flagDataUrl ? `<img src="${n.flagDataUrl}" style="width:100%;height:100%;object-fit:cover">` : PFS.escapeHtml(n.tag)}</div>
              <div style="flex:1">
                <div style="font-family:var(--font-display);font-size:1.15rem;color:#f3deb0">${PFS.escapeHtml(n.name)}</div>
                <div style="font-size:0.82rem;color:#9eb0ca">Leader: <strong>${PFS.escapeHtml(n.leader)}</strong> · ${PFS.escapeHtml(n.rulingIdeology)}</div>
              </div>
              <div>${pieSvg(n.parties || [])}</div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">
              ${(n.parties || []).map(p => `<span class="pill" style="background:rgba(255,255,255,0.06);border:1px solid ${p.color};color:${p.color}">${PFS.escapeHtml(p.label)} ${p.pct}%</span>`).join('')}
            </div>
            <div style="font-size:0.74rem;color:#9eb0ca">Spiriti Nazionali: ${spirits.length ? spirits.map(s => `<span class="pill pill-warn" style="margin-right:4px">${PFS.escapeHtml(s.name || s.id)}</span>`).join('') : 'nessuno'}</div>
          </div>

          <h3 style="margin-top:16px">Identità &amp; Partiti</h3>
          <div class="grid-3">
            <div class="field"><label>TAG</label><input id="nt-tag" type="text" maxlength="3" value="${PFS.escapeHtml(n.tag)}"></div>
            <div class="field"><label>Capitale (ID)</label><input id="nt-cap" type="number" value="${n.capital || 1}"></div>
            <div class="field"><label>Colore Mappa</label><input id="nt-col" type="color" value="${n.color}"></div>
          </div>
          <div class="grid-2">
            <div class="field"><label>Nome Nazione</label><input id="nt-name" type="text" value="${PFS.escapeHtml(n.name)}"></div>
            <div class="field"><label>Leader</label><input id="nt-leader" type="text" value="${PFS.escapeHtml(n.leader)}"></div>
          </div>
          ${(n.parties || []).map((p, i) => `
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
              <span class="swatch-dot" style="width:14px;height:14px;background:${p.color}"></span>
              <span style="width:120px;font-size:0.8rem">${PFS.escapeHtml(p.label)}</span>
              <input class="nt-pct" data-i="${i}" type="range" min="0" max="100" value="${p.pct}" style="flex:1">
              <strong style="width:38px;text-align:right;font-size:0.8rem">${p.pct}%</strong>
            </div>
          `).join('')}
        </div>

        <div style="display:flex;flex-direction:column;gap:14px">
          <div class="card">
            <h3 style="margin:0 0 8px">🏳 Importa &amp; Converti Bandiera HOI4</h3>
            <p style="font-size:0.78rem;color:var(--text-muted);margin:0 0 8px">Carica qualsiasi immagine (PNG/JPG/WebP). L'app verifica dimensioni/formato e crea i <strong>3 formati TGA 32-bit HOI4</strong> (82×52, 41×26, 10×7) nella tua Mod.</p>
            <input id="fl-file" type="file" accept="image/*">
            <div id="fl-diag" style="font-size:0.78rem;margin:8px 0;color:var(--text-muted)"></div>
            <button class="btn btn-accent btn-sm hidden" id="fl-convert">✨ Converti &amp; Crea Bandiera nella Mod</button>
          </div>
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <h3 style="margin:0">Spiriti Nazionali (${spirits.length})</h3>
              <button class="btn btn-accent btn-sm" id="sp-add">+ Spirito</button>
            </div>
            ${spirits.map((s, i) => `
              <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px">
                <input type="text" class="sp-id" data-i="${i}" value="${PFS.escapeHtml(s.id)}" placeholder="IDEA_ID" style="width:140px">
                <input type="text" class="sp-name" data-i="${i}" value="${PFS.escapeHtml(s.name)}" placeholder="Nome" style="flex:1">
                <button class="icon-btn sp-del" data-i="${i}">✕</button>
              </div>
            `).join('') || '<p style="color:var(--text-dim);font-size:0.82rem">Nessuno spirito nazionale configurato.</p>'}
          </div>

          <div class="card">
            <h3>Emiciclo Parlamento Live</h3>
            ${hemicycleSvg(parl.factions)}
            <div style="text-align:center;margin:8px 0 12px">
              <span class="pill ${coalitionSeats >= maj ? 'pill-ok' : 'pill-warn'}">Coalizione: ${coalitionSeats} / ${totalSeats} seggi (magg.: ${maj})</span>
            </div>
            ${parl.factions.map((f, i) => `
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
                <input type="checkbox" class="pl-coal" data-i="${i}" ${f.inCoalition ? 'checked' : ''}>
                <span class="swatch-dot" style="width:14px;height:14px;background:${f.color}"></span>
                <input type="text" class="pl-name" data-i="${i}" value="${PFS.escapeHtml(f.name)}" style="flex:1">
                <input type="number" class="pl-seats" data-i="${i}" value="${f.seats}" style="width:68px">
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    document.getElementById('nt-switch').onclick = () => window.openNationPicker();
    let pendingFlagDataUrl = '';
    const flInput = document.getElementById('fl-file');
    if (flInput) flInput.onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      const reader = new FileReader();
      reader.onload = ev => {
        pendingFlagDataUrl = ev.target.result;
        const img = new Image();
        img.onload = () => {
          const okSize = (img.width === 82 && img.height === 52);
          const diag = document.getElementById('fl-diag');
          diag.innerHTML = okSize
            ? `<span class="pill pill-ok">✓ ${img.width}×${img.height} conforme</span> — Premi Converti per salvare in TGA 32-bit.`
            : `<span class="pill pill-warn">⚠ ${img.width}×${img.height} non è 82×52</span><br>💡 Consiglio: HOI4 richiede 3 file <strong>TGA 32-bit</strong> (82×52, 41×26, 10×7). Premi <strong>Converti &amp; Crea</strong> qui sotto.`;
          document.getElementById('fl-convert').classList.remove('hidden');
        };
        img.src = pendingFlagDataUrl;
      };
      reader.readAsDataURL(f);
    };
    const flBtn = document.getElementById('fl-convert');
    if (flBtn) flBtn.onclick = async () => {
      if (!pendingFlagDataUrl) return;
      const res = await fetch('/api/gfx/convert-flag', {
        method: 'POST',
        body: JSON.stringify({ data_url: pendingFlagDataUrl, tag: n.tag, ideology: n.rulingIdeology || 'neutrality' })
      }).then(r => r.json());
      if (res.ok) {
        n.flagDataUrl = res.flag_url; PFS.save(); PFS.applyPrefs(); window.renderNationView(root);
        PFS.toast(`Creati ${res.files.length} file bandiera TGA 32-bit nella Mod!`, 'ok');
      } else PFS.toast(res.error || 'Errore conversione bandiera', 'err');
    };
    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.oninput = () => { fn(el.value); PFS.save(); PFS.applyPrefs(); window.renderNationView(root); }; };
    bind('nt-tag', v => { n.tag = v.toUpperCase(); PFS.project.tag = n.tag; });
    bind('nt-cap', v => n.capital = parseInt(v, 10) || 1);
    bind('nt-col', v => n.color = v);
    bind('nt-name', v => n.name = v);
    bind('nt-leader', v => n.leader = v);

    document.getElementById('sp-add').onclick = () => { spirits.push({ id: n.tag + '_idea_' + (spirits.length + 1), name: 'Nuovo Spirito', modifiers: '' }); PFS.save(); window.renderNationView(root); };
    root.querySelectorAll('.sp-id').forEach(el => el.onchange = () => { spirits[el.dataset.i].id = el.value; PFS.save(); });
    root.querySelectorAll('.sp-name').forEach(el => el.onchange = () => { spirits[el.dataset.i].name = el.value; PFS.save(); });
    root.querySelectorAll('.sp-del').forEach(el => el.onclick = () => { spirits.splice(parseInt(el.dataset.i, 10), 1); PFS.save(); window.renderNationView(root); });

    root.querySelectorAll('.nt-pct').forEach(el => el.oninput = () => { n.parties[el.dataset.i].pct = parseInt(el.value, 10) || 0; PFS.save(); window.renderNationView(root); });
    root.querySelectorAll('.pl-coal').forEach(el => el.onchange = () => { parl.factions[el.dataset.i].inCoalition = el.checked; PFS.save(); window.renderNationView(root); });
    root.querySelectorAll('.pl-name').forEach(el => el.onchange = () => { parl.factions[el.dataset.i].name = el.value; PFS.save(); window.renderNationView(root); });
    root.querySelectorAll('.pl-seats').forEach(el => el.onchange = () => { parl.factions[el.dataset.i].seats = Math.max(0, parseInt(el.value, 10) || 0); PFS.save(); window.renderNationView(root); });
  };

  window.renderEventsView = function (root) {
    const p = PFS.project;
    p.events = p.events || [];
    p.decisions = p.decisions || [];
    if (!p.events.length) p.events.push({ id: p.tag.toLowerCase() + '.1', type: 'country_event', title: 'Nuovo Evento', desc: 'Testo evento...', options: [{ name: 'Opzione A', effect: 'add_political_power = 25' }] });
    if (!p.decisions.length) p.decisions.push({ id: p.tag + '_decision_1', category: 'political_actions', name: 'Nuova Decisione', cost: 50, days: 60, desc: 'Descrizione...', effect: '' });
    const ei = Math.min(p.events.length - 1, PFS.selectedEventIdx || 0);
    const di = Math.min(p.decisions.length - 1, PFS.selectedDecisionIdx || 0);
    const ev = p.events[ei];
    const dec = p.decisions[di];

    root.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <h3 style="margin:0">Eventi (${p.events.length})</h3>
            <div style="display:flex;gap:6px">
              <button class="btn btn-accent btn-sm" id="ev-add">+ Evento</button>
              <button class="btn btn-danger btn-sm" id="ev-del">Elimina</button>
            </div>
          </div>
          <select id="ev-sel" style="margin-bottom:10px">${p.events.map((x, i) => `<option value="${i}" ${i===ei?'selected':''}>${PFS.escapeHtml(x.id)} — ${PFS.escapeHtml(x.title)}</option>`).join('')}</select>
          <div class="hoi4-event-win">
            <h3>${PFS.escapeHtml(ev.title)}</h3>
            <p style="font-size:0.9rem;line-height:1.5;margin:0 0 12px">${PFS.formatHoi4Text(ev.desc)}</p>
            ${(ev.options || []).map(o => `<button class="hoi4-event-opt">${PFS.escapeHtml(o.name)}</button>`).join('')}
          </div>
          <div class="grid-2" style="margin-top:12px">
            <div class="field"><label>ID Evento</label><input id="ev-id" type="text" value="${PFS.escapeHtml(ev.id)}"></div>
            <div class="field"><label>Titolo</label><input id="ev-title" type="text" value="${PFS.escapeHtml(ev.title)}"></div>
          </div>
          <div class="field"><label>Testo (§G...§! §R...§! §Y...§!)</label><textarea id="ev-desc" rows="2">${PFS.escapeHtml(ev.desc)}</textarea></div>
        </div>

        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <h3 style="margin:0">Decisioni (${p.decisions.length})</h3>
            <div style="display:flex;gap:6px">
              <button class="btn btn-accent btn-sm" id="dc-add">+ Decisione</button>
              <button class="btn btn-danger btn-sm" id="dc-del">Elimina</button>
            </div>
          </div>
          <select id="dc-sel" style="margin-bottom:10px">${p.decisions.map((x, i) => `<option value="${i}" ${i===di?'selected':''}>${PFS.escapeHtml(x.name)} (${x.cost} PP)</option>`).join('')}</select>
          <div class="hoi4-politics-preview" style="margin-bottom:12px">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="color:#f3deb0">${PFS.escapeHtml(dec.name)}</strong>
              <span class="pill pill-warn">${dec.cost} PP · ${dec.days}g</span>
            </div>
            <p style="font-size:0.84rem;color:#c9d4e8;margin:8px 0 0">${PFS.formatHoi4Text(dec.desc)}</p>
          </div>
          <div class="field"><label>Nome Decisione</label><input id="dc-name" type="text" value="${PFS.escapeHtml(dec.name)}"></div>
          <div class="grid-2">
            <div class="field"><label>Costo PP</label><input id="dc-cost" type="number" value="${dec.cost}"></div>
            <div class="field"><label>Durata (giorni)</label><input id="dc-days" type="number" value="${dec.days}"></div>
          </div>
          <div class="field"><label>Descrizione</label><textarea id="dc-desc" rows="2">${PFS.escapeHtml(dec.desc)}</textarea></div>
          <div class="field"><label>Effetto Clausewitz</label><textarea id="dc-eff" rows="2">${PFS.escapeHtml(dec.effect)}</textarea></div>
        </div>
      </div>
    `;

    document.getElementById('ev-sel').onchange = e => { PFS.selectedEventIdx = parseInt(e.target.value, 10) || 0; window.renderEventsView(root); };
    document.getElementById('ev-add').onclick = () => { p.events.push({ id: p.tag.toLowerCase() + '.' + (p.events.length + 1), type: 'country_event', title: 'Nuovo Evento ' + (p.events.length + 1), desc: 'Descrizione...', options: [{ name: 'OK', effect: '' }] }); PFS.selectedEventIdx = p.events.length - 1; PFS.save(); window.renderEventsView(root); };
    document.getElementById('ev-del').onclick = () => { if (p.events.length > 1) { p.events.splice(ei, 1); PFS.selectedEventIdx = 0; PFS.save(); window.renderEventsView(root); } };

    document.getElementById('dc-sel').onchange = e => { PFS.selectedDecisionIdx = parseInt(e.target.value, 10) || 0; window.renderEventsView(root); };
    document.getElementById('dc-add').onclick = () => { p.decisions.push({ id: p.tag + '_dec_' + (p.decisions.length + 1), category: 'political_actions', name: 'Nuova Decisione ' + (p.decisions.length + 1), cost: 50, days: 60, desc: 'Descrizione...', effect: '' }); PFS.selectedDecisionIdx = p.decisions.length - 1; PFS.save(); window.renderEventsView(root); };
    document.getElementById('dc-del').onclick = () => { if (p.decisions.length > 1) { p.decisions.splice(di, 1); PFS.selectedDecisionIdx = 0; PFS.save(); window.renderEventsView(root); } };

    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.oninput = () => { fn(el.value); PFS.save(); window.renderEventsView(root); }; };
    bind('ev-id', v => ev.id = v);
    bind('ev-title', v => ev.title = v);
    bind('ev-desc', v => ev.desc = v);
    bind('dc-name', v => dec.name = v);
    bind('dc-cost', v => dec.cost = parseInt(v, 10) || 0);
    bind('dc-days', v => dec.days = parseInt(v, 10) || 0);
    bind('dc-desc', v => dec.desc = v);
    bind('dc-eff', v => dec.effect = v);
  };
})();
