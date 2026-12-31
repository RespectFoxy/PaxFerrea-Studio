/* Nation, Ideologies, Parliament Hemicycle & Events/Decisions Previews */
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
        const x = cx + rad * Math.cos(a);
        const y = cy - rad * Math.sin(a);
        dots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6.5" fill="${seatColors[idx].c}" stroke="#0d121c" stroke-width="1.2"><title>${seatColors[idx].n}</title></circle>`);
      }
    }
    return `<svg viewBox="0 0 400 205" style="width:100%;max-width:440px;margin:0 auto;display:block">${dots.join('')}</svg>`;
  }

  window.renderNationView = function (root) {
    const n = PFS.project.nation;
    const parl = n.parliament;
    const coalitionSeats = parl.factions.filter(f => f.inCoalition).reduce((s, f) => s + (parseInt(f.seats, 10) || 0), 0);
    const totalSeats = parl.factions.reduce((s, f) => s + (parseInt(f.seats, 10) || 0), 0) || 1;
    const maj = Math.floor(totalSeats / 2) + 1;

    root.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3>Anteprima Pannello Politica HOI4</h3>
          <div class="hoi4-politics-preview">
            <div style="display:flex;gap:14px;align-items:center;margin-bottom:14px">
              <div style="width:74px;height:48px;border-radius:4px;border:2px solid #d4af63;background:${n.color};display:grid;place-items:center;font-weight:900;color:#fff;text-shadow:0 1px 4px #000">${PFS.escapeHtml(n.tag)}</div>
              <div style="flex:1">
                <div style="font-family:var(--font-display);font-size:1.15rem;color:#f3deb0">${PFS.escapeHtml(n.name)}</div>
                <div style="font-size:0.82rem;color:#9eb0ca">Leader: <strong>${PFS.escapeHtml(n.leader)}</strong> · ${PFS.escapeHtml(n.rulingIdeology)}</div>
              </div>
              <div>${pieSvg(n.parties)}</div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px">
              ${n.parties.map(p => `<span class="pill" style="background:rgba(255,255,255,0.06);border:1px solid ${p.color};color:${p.color}">${PFS.escapeHtml(p.label)} ${p.pct}%</span>`).join('')}
            </div>
          </div>

          <h3 style="margin-top:16px">Modifica Nazione &amp; Partiti</h3>
          <div class="grid-2">
            <div class="field"><label>TAG (3 lettere)</label><input id="nt-tag" type="text" maxlength="3" value="${PFS.escapeHtml(n.tag)}"></div>
            <div class="field"><label>Colore Mappa</label><input id="nt-col" type="color" value="${n.color}"></div>
          </div>
          <div class="field"><label>Nome Nazione</label><input id="nt-name" type="text" value="${PFS.escapeHtml(n.name)}"></div>
          <div class="field"><label>Leader</label><input id="nt-leader" type="text" value="${PFS.escapeHtml(n.leader)}"></div>
          ${n.parties.map((p, i) => `
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
              <span class="swatch-dot" style="width:14px;height:14px;background:${p.color}"></span>
              <span style="width:130px;font-size:0.82rem">${PFS.escapeHtml(p.label)}</span>
              <input class="nt-pct" data-i="${i}" type="range" min="0" max="100" value="${p.pct}" style="flex:1">
              <strong style="width:40px;text-align:right;font-size:0.82rem">${p.pct}%</strong>
            </div>
          `).join('')}
        </div>

        <div class="card">
          <h3>Emiciclo Parlamento Live</h3>
          ${hemicycleSvg(parl.factions)}
          <div style="text-align:center;margin:8px 0 14px">
            <span class="pill ${coalitionSeats >= maj ? 'pill-ok' : 'pill-warn'}">
              Coalizione: ${coalitionSeats} / ${totalSeats} seggi (maggioranza: ${maj})
            </span>
          </div>
          ${parl.factions.map((f, i) => `
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
              <input type="checkbox" class="pl-coal" data-i="${i}" ${f.inCoalition ? 'checked' : ''} title="In coalizione">
              <span class="swatch-dot" style="width:14px;height:14px;background:${f.color}"></span>
              <input type="text" class="pl-name" data-i="${i}" value="${PFS.escapeHtml(f.name)}" style="flex:1">
              <input type="number" class="pl-seats" data-i="${i}" value="${f.seats}" style="width:74px">
            </div>
          `).join('')}
        </div>
      </div>
    `;

    const bind = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.oninput = () => { fn(el.value); PFS.save(); window.renderNationView(root); };
    };
    bind('nt-tag', v => { n.tag = v.toUpperCase(); PFS.project.tag = n.tag; });
    bind('nt-col', v => n.color = v);
    bind('nt-name', v => n.name = v);
    bind('nt-leader', v => n.leader = v);

    root.querySelectorAll('.nt-pct').forEach(el => {
      el.oninput = () => { n.parties[el.dataset.i].pct = parseInt(el.value, 10) || 0; PFS.save(); window.renderNationView(root); };
    });
    root.querySelectorAll('.pl-coal').forEach(el => {
      el.onchange = () => { parl.factions[el.dataset.i].inCoalition = el.checked; PFS.save(); window.renderNationView(root); };
    });
    root.querySelectorAll('.pl-name').forEach(el => {
      el.onchange = () => { parl.factions[el.dataset.i].name = el.value; PFS.save(); window.renderNationView(root); };
    });
    root.querySelectorAll('.pl-seats').forEach(el => {
      el.onchange = () => { parl.factions[el.dataset.i].seats = Math.max(0, parseInt(el.value, 10) || 0); PFS.save(); window.renderNationView(root); };
    });
  };

  window.renderEventsView = function (root) {
    const p = PFS.project;
    const ev = p.events[0] || { id: 'mod.1', type: 'country_event', title: 'Nuovo Evento', desc: '', options: [] };
    const dec = p.decisions[0] || { id: 'mod_dec', category: 'political_actions', name: 'Nuova Decisione', cost: 50, days: 60, desc: '', effect: '' };

    root.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3>Anteprima Live Evento HOI4</h3>
          <div class="hoi4-event-win">
            <h3>${PFS.escapeHtml(ev.title)}</h3>
            <p style="font-size:0.9rem;line-height:1.55;margin:0 0 14px">${PFS.formatHoi4Text(ev.desc)}</p>
            ${(ev.options || []).map(o => `<button class="hoi4-event-opt">${PFS.escapeHtml(o.name)}</button>`).join('')}
          </div>
          <div class="field" style="margin-top:14px"><label>ID Evento</label><input id="ev-id" type="text" value="${PFS.escapeHtml(ev.id)}"></div>
          <div class="field"><label>Titolo</label><input id="ev-title" type="text" value="${PFS.escapeHtml(ev.title)}"></div>
          <div class="field"><label>Testo (supporta §G...§! §R...§! §Y...§!)</label><textarea id="ev-desc" rows="3">${PFS.escapeHtml(ev.desc)}</textarea></div>
        </div>

        <div class="card">
          <h3>Anteprima Live Decisione</h3>
          <div class="hoi4-politics-preview" style="margin-bottom:14px">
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

    const bind = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.oninput = () => { fn(el.value); PFS.save(); window.renderEventsView(root); };
    };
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
