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

  let _selLeaderIdx = 0;
  let _leaderFilter = 'all';
  let _partyFilter = 'all';
  let _previewLeaderId = '';
  let _previewPartyId = '';

  window.renderNationView = function (root) {
    const n = PFS.project.nation;
    const parl = n.parliament || (n.parliament = { title: 'Parlamento', totalSeats: 100, majority: 51, factions: [] });
    const spirits = n.spirits || (n.spirits = []);
    const leaders = Array.isArray(n.leaders) ? n.leaders : (n.leaders = []);
    const partyVariants = Array.isArray(n.partyVariants) ? n.partyVariants : (n.partyVariants = []);
    const ideos = (n.parties || []).map(p => p.id);
    if (!ideos.length) ideos.push('democratic', 'neutrality', 'communism', 'fascism');
    const isEn = PFS.prefs.lang === 'en';
    const ic = (name, sz) => PFS.icon ? PFS.icon(name, { size: sz || 14 }) : '';

    const activeLd = PFS.getActiveLeader ? PFS.getActiveLeader(n, _previewLeaderId) : { name: n.leader || 'Leader', ideologyGroup: n.rulingIdeology, subIdeology: n.subIdeology || '', portraitUrl: n.portraitDataUrl || '', traits: [] };
    const pvIdeo = activeLd.ideologyGroup || n.rulingIdeology || 'neutrality';
    const activePv = PFS.getActiveParty ? PFS.getActiveParty(n, pvIdeo, _previewPartyId) : { shortName: pvIdeo, longName: pvIdeo };
    const activePortrait = activeLd.portraitUrl || n.portraitDataUrl || '';

    const coalitionSeats = parl.factions.filter(f => f.inCoalition).reduce((s, f) => s + (parseInt(f.seats, 10) || 0), 0);
    const totalSeats = parl.factions.reduce((s, f) => s + (parseInt(f.seats, 10) || 0), 0) || 1;
    const maj = Math.floor(totalSeats / 2) + 1;

    const filteredLeaders = _leaderFilter === 'all' ? leaders : leaders.filter(l => l.ideologyGroup === _leaderFilter);
    if (_selLeaderIdx >= filteredLeaders.length) _selLeaderIdx = Math.max(0, filteredLeaders.length - 1);
    const selLeader = filteredLeaders[_selLeaderIdx] || null;
    const filteredParties = _partyFilter === 'all' ? partyVariants : partyVariants.filter(v => v.ideology === _partyFilter);
    const subMap = n.ideologySubtypes || {};
    const subOptionsFor = (grp) => (Array.isArray(subMap[grp]) && subMap[grp].length) ? subMap[grp] : [grp];

    root.innerHTML = `
      <div class="gui-context-banner" style="margin-bottom:14px">
        <div style="display:flex;align-items:center;gap:12px">
          <span class="ns-flag" style="width:46px;height:30px;background:${n.color}">${n.flagDataUrl ? `<img src="${n.flagDataUrl}" alt="">` : PFS.escapeHtml(n.tag)}</span>
          <div><strong>[${PFS.escapeHtml(n.tag)}] ${PFS.escapeHtml(n.name)}</strong><div style="font-size:0.78rem;color:var(--text-muted)">${isEn ? 'Capital: State' : 'Capitale: Stato'} ${n.capital || 1} · ${isEn ? 'Leader' : 'Leader'}: ${PFS.escapeHtml(activeLd.name || n.leader)} · ${leaders.length} ${isEn ? 'leaders' : 'leader'} · ${partyVariants.length} ${isEn ? 'parties' : 'partiti'}</div></div>
        </div>
        <button class="btn btn-accent btn-sm" id="nt-switch">${ic('globe', 14)} ${isEn ? 'Change / Load Nation' : 'Cambia / Carica Nazione'}</button>
      </div>
      <div class="grid-2">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
            <h3 style="margin:0">${isEn ? 'HOI4 Politics Panel Preview' : 'Anteprima Pannello Politica HOI4'}</h3>
            <div style="display:flex;gap:5px;flex-wrap:wrap">
              <select id="nt-pv-leader" title="${isEn ? 'Simulate government leader' : 'Simula leader al governo'}" style="width:auto;max-width:170px;padding:4px 7px;font-size:0.74rem">
                <option value="">${isEn ? 'Active Leader' : 'Leader Attuale'}</option>
                ${leaders.map(l => `<option value="${PFS.escapeHtml(l.id)}" ${_previewLeaderId===l.id?'selected':''}>${PFS.escapeHtml(l.name)} (${PFS.escapeHtml(l.ideologyGroup)})</option>`).join('')}
              </select>
              <select id="nt-pv-party" title="${isEn ? 'Simulate localized party' : 'Simula partito localizzato'}" style="width:auto;max-width:170px;padding:4px 7px;font-size:0.74rem">
                <option value="">${isEn ? 'Default Party' : 'Partito Predefinito'}</option>
                ${partyVariants.map(v => `<option value="${PFS.escapeHtml(v.id)}" ${_previewPartyId===v.id?'selected':''}>[${PFS.escapeHtml(v.ideology)}] ${PFS.escapeHtml(v.shortName)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="hoi4-politics-preview">
            <div style="display:flex;gap:14px;align-items:flex-start;margin-bottom:10px">
              <div class="hoi4-portrait-frame">
                ${activePortrait ? `<img src="${activePortrait}" alt="" onerror="this.style.display='none'">` : ic('user', 36)}
              </div>
              <div style="flex:1;min-width:0">
                <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
                  <div style="width:54px;height:35px;border-radius:3px;border:1px solid #d4af63;background:${n.color};display:grid;place-items:center;font-weight:900;color:#fff;overflow:hidden;flex-shrink:0">${n.flagDataUrl ? `<img src="${n.flagDataUrl}" style="width:100%;height:100%;object-fit:cover">` : PFS.escapeHtml(n.tag)}</div>
                  <div style="font-family:var(--font-display);font-size:1.12rem;color:#f3deb0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${PFS.escapeHtml(n.name)}</div>
                </div>
                <div style="font-size:0.86rem;color:#eef2f8;font-weight:700">${PFS.escapeHtml(activeLd.name || n.leader)}</div>
                <div style="font-size:0.76rem;color:#d4af63;margin:2px 0">${PFS.escapeHtml(activePv.longName || activePv.shortName || pvIdeo)}${activePv.shortName && activePv.shortName !== activePv.longName ? ` (${PFS.escapeHtml(activePv.shortName)})` : ''}</div>
                <div style="font-size:0.72rem;color:#9eb0ca">${PFS.escapeHtml(pvIdeo)}${activeLd.subIdeology && activeLd.subIdeology !== pvIdeo ? ` · ${PFS.escapeHtml(activeLd.subIdeology)}` : ''}</div>
                ${(activeLd.traits && activeLd.traits.length) ? `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px">${activeLd.traits.map(tr => `<span class="pill pill-subtle" style="font-size:0.65rem;padding:1px 6px">${PFS.escapeHtml(tr)}</span>`).join('')}</div>` : ''}
              </div>
              <div style="flex-shrink:0"><div id="nt-pie-wrap">${pieSvg(n.parties || [])}</div></div>
            </div>
            <div id="nt-party-pills" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">
              ${(n.parties || []).map(p => `<span class="pill" style="background:rgba(255,255,255,0.06);border:1px solid ${p.color};color:${p.color}">${PFS.escapeHtml(p.label)} ${p.pct}%</span>`).join('')}
            </div>
            <div style="font-size:0.74rem;color:#9eb0ca">${isEn ? 'National Spirits:' : 'Spiriti Nazionali:'} ${spirits.length ? spirits.map(s => `<span class="pill pill-warn" style="margin-right:4px">${PFS.escapeHtml(s.name || s.id)}</span>`).join('') : (isEn ? 'none' : 'nessuno')}</div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:16px;margin-bottom:8px">
            <h3 style="margin:0">${isEn ? 'Identity & Parties' : 'Identità & Partiti'}</h3>
            <button class="btn btn-sm" id="nt-norm-100" title="${isEn ? 'Balance party popularities to exactly 100%' : 'Normalizza automaticamente le percentuali al 100% esatto'}">${ic('scale', 13)} ${isEn ? 'Balance to 100%' : 'Bilancia al 100%'}</button>
          </div>
          <p style="font-size:0.75rem;color:var(--text-muted);margin:0 0 8px">${isEn ? 'In HOI4 party popularities must sum to exactly' : 'In HOI4 la somma dei partiti deve fare esattamente'} <strong>100%</strong>.</p>
          <div class="grid-3">
            <div class="field"><label>TAG</label><input id="nt-tag" type="text" maxlength="3" value="${PFS.escapeHtml(n.tag)}"></div>
            <div class="field"><label>${isEn ? 'Capital (ID)' : 'Capitale (ID)'}</label><input id="nt-cap" type="number" value="${n.capital || 1}"></div>
            <div class="field"><label>${isEn ? 'Map Colour' : 'Colore Mappa'}</label><input id="nt-col" type="color" value="${n.color}"></div>
          </div>
          <div class="grid-2">
            <div class="field"><label>${isEn ? 'Nation Name' : 'Nome Nazione'}</label><input id="nt-name" type="text" value="${PFS.escapeHtml(n.name)}"></div>
            <div class="field"><label>${isEn ? 'Ruling Leader (Display)' : 'Leader Attuale (Display)'}</label><input id="nt-leader" type="text" value="${PFS.escapeHtml(n.leader)}"></div>
          </div>
          ${(n.parties || []).map((p, i) => `
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
              <span class="swatch-dot" style="width:14px;height:14px;background:${p.color}"></span>
              <span style="width:120px;font-size:0.8rem">${PFS.escapeHtml(p.label)}</span>
              <input class="nt-pct" data-i="${i}" type="range" min="0" max="100" value="${p.pct}" style="flex:1">
              <strong style="width:38px;text-align:right;font-size:0.8rem">${p.pct}%</strong>
            </div>
          `).join('')}

          <!-- Multi-Leader Roster & Editor -->
          <div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--border)">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
              <h3 style="margin:0">${ic('users', 15)} ${isEn ? 'Country Leaders Roster' : 'Roster Leader Nazionali'} (${leaders.length})</h3>
              <button class="btn btn-accent btn-sm" id="ld-add">${ic('plus', 13)} ${isEn ? 'New Leader' : 'Nuovo Leader'}</button>
            </div>
            <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px">
              <button class="subtab ${_leaderFilter==='all'?'active':''}" data-lf="all" style="padding:3px 9px;font-size:0.72rem">${isEn ? 'All' : 'Tutti'}</button>
              ${ideos.map(id => `<button class="subtab ${_leaderFilter===id?'active':''}" data-lf="${PFS.escapeHtml(id)}" style="padding:3px 9px;font-size:0.72rem">${PFS.escapeHtml(id)}</button>`).join('')}
            </div>
            <div class="leader-roster-list" style="margin-bottom:10px">
              ${filteredLeaders.map((ld, idx) => `
                <button class="leader-roster-item ${idx===_selLeaderIdx?'active':''}" data-li="${idx}">
                  <span class="leader-thumb-sm">${ld.portraitUrl ? `<img src="${ld.portraitUrl}" alt="" onerror="this.style.display='none'">` : ic('user', 16)}</span>
                  <span style="flex:1;min-width:0">
                    <strong style="display:block;font-size:0.8rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${PFS.escapeHtml(ld.name)}</strong>
                    <small style="font-size:0.68rem;color:var(--text-dim)">${PFS.escapeHtml(ld.subIdeology || ld.ideologyGroup)}</small>
                  </span>
                  <span class="pill ${ld.recruitedAtStart?'pill-ok':'pill-subtle'}" style="font-size:0.64rem;padding:1px 6px">${ld.recruitedAtStart ? (isEn ? 'Start' : 'Inizio') : 'Event/Focus'}</span>
                  ${ld.isActive ? `<span class="pill pill-warn" style="font-size:0.64rem;padding:1px 6px">${isEn ? 'Active' : 'Attuale'}</span>` : ''}
                </button>
              `).join('') || `<p style="color:var(--text-dim);font-size:0.8rem;margin:4px 0">${isEn ? 'No leaders in this ideology yet. Click "+ New Leader" to create one.' : 'Nessun leader per questa ideologia. Clicca "Nuovo Leader" per crearne uno.'}</p>`}
            </div>
            ${selLeader ? `
              <div style="padding:10px;border-radius:var(--radius-sm);background:var(--bg-0);border:1px solid var(--border)">
                <div class="grid-2">
                  <div class="field"><label>Character ID</label><input id="ld-id" type="text" value="${PFS.escapeHtml(selLeader.id)}"></div>
                  <div class="field"><label>${isEn ? 'Localized Name' : 'Nome Localizzato'}</label><input id="ld-name" type="text" value="${PFS.escapeHtml(selLeader.name)}"></div>
                  <div class="field"><label>${isEn ? 'Ideology Group' : 'Gruppo Ideologia'}</label><select id="ld-grp">${ideos.map(id => `<option value="${PFS.escapeHtml(id)}" ${selLeader.ideologyGroup===id?'selected':''}>${PFS.escapeHtml(id)}</option>`).join('')}</select></div>
                  <div class="field"><label>${isEn ? 'Sub-Ideology' : 'Sotto-Ideologia'}</label><select id="ld-sub">${subOptionsFor(selLeader.ideologyGroup).map(s => `<option value="${PFS.escapeHtml(s)}" ${selLeader.subIdeology===s?'selected':''}>${PFS.escapeHtml(s)}</option>`).join('')}</select></div>
                  <div class="field"><label>${isEn ? 'Traits (comma-separated)' : 'Tratti (separati da virgola)'}</label><input id="ld-traits" type="text" value="${PFS.escapeHtml((selLeader.traits || []).join(', '))}"></div>
                  <div class="field"><label>${isEn ? 'Expire Date' : 'Data Scadenza'}</label><input id="ld-exp" type="text" value="${PFS.escapeHtml(selLeader.expire || '1965.1.1.1')}"></div>
                </div>
                <div class="field"><label>${isEn ? 'Biography / Description (Loc.)' : 'Biografia / Descrizione (Loc.)'}</label><textarea id="ld-desc" rows="2">${PFS.escapeHtml(selLeader.desc || '')}</textarea></div>
                <label style="display:flex;align-items:center;gap:8px;font-size:0.78rem;margin:6px 0 10px;cursor:pointer">
                  <input id="ld-rec" type="checkbox" ${selLeader.recruitedAtStart?'checked':''}>
                  <span>${isEn ? 'Recruited at game start (recruit_character)' : 'Reclutato a inizio partita (recruit_character)'}</span>
                </label>
                <div style="display:flex;gap:8px;align-items:center;padding:8px;border-radius:8px;background:rgba(255,255,255,0.03);border:1px solid var(--border);margin-bottom:8px">
                  <div style="width:46px;height:62px;border-radius:4px;border:1px solid var(--accent);background:#0d131f;overflow:hidden;flex-shrink:0;display:grid;place-items:center">
                    ${selLeader.portraitUrl ? `<img src="${selLeader.portraitUrl}" style="width:100%;height:100%;object-fit:cover">` : ic('user', 20)}
                  </div>
                  <div style="flex:1;min-width:0">
                    <strong style="font-size:0.76rem;color:var(--accent-2)">${isEn ? 'Leader Portrait (156×210 32-bit TGA)' : 'Ritratto Leader (156×210 TGA 32-bit)'}</strong>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:4px">
                      <input id="pt-file" type="file" accept="image/*" style="flex:1;min-width:120px;font-size:0.72rem">
                      <button class="btn btn-accent btn-sm" id="pt-convert">${ic('upload', 12)} ${isEn ? 'Convert TGA' : 'Converti TGA'}</button>
                    </div>
                  </div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <button class="btn btn-sm btn-accent" id="ld-set-active">${ic('check', 13)} ${isEn ? 'Set as Active Leader' : 'Imposta come Leader Attuale'}</button>
                  <div style="flex:1"></div>
                  <button class="btn btn-sm btn-danger" id="ld-del">${ic('trash', 13)} ${isEn ? 'Delete' : 'Elimina'}</button>
                </div>
              </div>
            ` : ''}
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:14px">
          <!-- Multi-Party & Localisation Manager -->
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
              <h3 style="margin:0">${ic('flag', 15)} ${isEn ? 'Localized Parties & Variants' : 'Partiti Localizzati & Varianti'} (${partyVariants.length})</h3>
              <button class="btn btn-accent btn-sm" id="pv-add">${ic('plus', 13)} ${isEn ? 'New Party Variant' : 'Nuovo Partito'}</button>
            </div>
            <p style="font-size:0.74rem;color:var(--text-muted);margin:0 0 8px">${isEn ? 'Create multiple localized parties per ideology (e.g. 10 different Democratic parties) and switch them via Events, Decisions, or Focuses using set_party_name.' : 'Crea più partiti localizzati per la stessa ideologia (es. 10 partiti democratici diversi) e cambiali con Eventi, Decisioni o Focus tramite set_party_name.'}</p>
            <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px">
              <button class="subtab ${_partyFilter==='all'?'active':''}" data-pf="all" style="padding:3px 9px;font-size:0.72rem">${isEn ? 'All' : 'Tutti'}</button>
              ${ideos.map(id => `<button class="subtab ${_partyFilter===id?'active':''}" data-pf="${PFS.escapeHtml(id)}" style="padding:3px 9px;font-size:0.72rem">${PFS.escapeHtml(id)}</button>`).join('')}
            </div>
            <div style="max-height:260px;overflow-y:auto;padding-right:4px">
              ${filteredParties.map(pv => `
                <div class="party-var-row" data-pvid="${PFS.escapeHtml(pv.id)}">
                  <select class="pv-ideo" data-pvid="${PFS.escapeHtml(pv.id)}" style="padding:4px 6px;font-size:0.74rem">
                    ${ideos.map(id => `<option value="${PFS.escapeHtml(id)}" ${pv.ideology===id?'selected':''}>${PFS.escapeHtml(id)}</option>`).join('')}
                  </select>
                  <div><small>${PFS.escapeHtml(pv.shortKey)}</small><input class="pv-short" data-pvid="${PFS.escapeHtml(pv.id)}" type="text" value="${PFS.escapeHtml(pv.shortName)}" placeholder="Short" style="padding:4px 6px;font-size:0.76rem"></div>
                  <div><small>${PFS.escapeHtml(pv.longKey)}</small><input class="pv-long" data-pvid="${PFS.escapeHtml(pv.id)}" type="text" value="${PFS.escapeHtml(pv.longName)}" placeholder="Long name" style="padding:4px 6px;font-size:0.76rem"></div>
                  <button class="icon-btn pv-del" data-pvid="${PFS.escapeHtml(pv.id)}" title="${isEn ? 'Delete' : 'Elimina'}">${ic('close', 13)}</button>
                </div>
              `).join('') || `<p style="color:var(--text-dim);font-size:0.8rem">${isEn ? 'No party variants yet.' : 'Nessuna variante partito.'}</p>`}
            </div>
          </div>

          <div class="card">
            <h3 style="margin:0 0 8px">${ic('flag', 15)} ${isEn ? 'National Flags (3 HOI4 Sizes) & Division Icons' : 'Bandiere Nazionali (3 Formati HOI4) & Insegne Divisioni'}</h3>
            <p style="font-size:0.78rem;color:var(--text-muted);margin:0 0 8px">Anteprima reale delle bandiere di <strong>${PFS.escapeHtml(n.tag)}</strong> (Mod / Vanilla) e spiegazione d'uso in gioco. Importa qualsiasi immagine per generare automaticamente i <strong>3 TGA 32-bit</strong>.</p>
            <div id="na-flags-sizes" class="flag-size-grid" style="margin-bottom:10px">
              <div class="flag-size-box"><div style="font-size:0.7rem;color:var(--text-dim)">Caricamento bandiere...</div></div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px">
              <input id="fl-file" type="file" accept="image/*" style="flex:1;min-width:180px">
              <button class="btn btn-accent btn-sm hidden" id="fl-convert">✨ Converti &amp; Salva TGA</button>
            </div>
            <div id="fl-diag" style="font-size:0.76rem;margin-bottom:8px;color:var(--text-muted)"></div>
            <div id="na-variants" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px"></div>
            <details style="border-top:1px solid var(--border);padding-top:8px">
              <summary style="cursor:pointer;font-weight:700;font-size:0.84rem;color:var(--accent-2)">🎖 Insegne &amp; Icone Divisioni (Map Counters)</summary>
              <p style="font-size:0.75rem;color:var(--text-muted);margin:6px 0">Queste icone compaiono sulle pedine dell'esercito sulla mappa (<code>42×42 large</code> e <code>20×20 small</code>).</p>
              <div style="display:flex;gap:6px;margin-bottom:8px;flex-wrap:wrap">
                <input id="div-name" type="text" placeholder="nome_icona (es. infantry_elite)" style="width:180px">
                <input id="div-file" type="file" accept="image/*" style="flex:1;min-width:150px">
                <button class="btn btn-sm btn-accent" id="div-convert">＋ Importa Icona</button>
              </div>
              <div id="na-div-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(72px,1fr));gap:6px;max-height:180px;overflow-y:auto"></div>
            </details>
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

    // Load all real base flags (3 HOI4 sizes) + ideology variants + division icons
    fetch(`/api/mod/nation-assets?tag=${encodeURIComponent(n.tag)}`).then(r => r.json()).then(res => {
      const box = document.getElementById('na-flags-sizes');
      const vBox = document.getElementById('na-variants');
      const dBox = document.getElementById('na-div-grid');
      if (!box || !res || !res.ok) return;
      const flags = res.flags || [];
      const baseFlag = flags.find(f => f.ideology === (n.rulingIdeology || 'neutrality')) || flags.find(f => f.ideology === 'base') || flags[0];
      if (baseFlag) {
        if (!n.flagDataUrl) { n.flagDataUrl = baseFlag.large_url; PFS.applyPrefs(); }
        box.innerHTML = `
          <div class="flag-size-box">
            <div class="mock-topbar">
              <img src="${baseFlag.large_url}" style="width:58px;height:37px;border:1px solid #d4af63;border-radius:2px">
              <div style="text-align:left;font-size:0.65rem;line-height:1.25">
                <div style="color:#f3deb0;font-weight:700">${PFS.escapeHtml(n.tag)}</div>
                <div style="color:#4cd090">⚖ 50 · 🏛 60%</div>
              </div>
            </div>
            <strong>82×52 Grande</strong>
            <small style="color:var(--text-dim)">Usata in Topbar &amp; Pannello Politica</small>
            <a class="btn btn-sm" href="${baseFlag.large_url}" download="${n.tag}_large.png">⬇ Esporta</a>
          </div>
          <div class="flag-size-box">
            <div class="mock-diplo">
              <img src="${baseFlag.medium_url}" style="width:41px;height:26px;border:1px solid #8a7242">
              <div style="text-align:left;font-size:0.64rem;line-height:1.25">
                <div style="color:#eef2f8;font-weight:700">${PFS.escapeHtml(n.name.slice(0,16))}</div>
                <div style="color:#9eb0ca">${PFS.escapeHtml(n.rulingIdeology)}</div>
              </div>
            </div>
            <strong>41×26 Media</strong>
            <small style="color:var(--text-dim)">Usata in Diplomazia &amp; Eventi</small>
            <a class="btn btn-sm" href="${baseFlag.medium_url}" download="${n.tag}_medium.png">⬇ Esporta</a>
          </div>
          <div class="flag-size-box">
            <div class="mock-map-tile">
              <div class="mock-counter">
                <img src="${baseFlag.small_url}" style="width:14px;height:10px;image-rendering:pixelated">
                <img id="mock-div-ico" src="${(res.division_icons && res.division_icons[0]) ? res.division_icons[0].img_url : baseFlag.small_url}" style="width:22px;height:22px;object-fit:contain">
                <div style="width:4px;height:20px;background:#4cd090;border-radius:1px"></div>
              </div>
            </div>
            <strong>10×7 Piccola + Pedina</strong>
            <small style="color:var(--text-dim)">Usata sulle Divisioni sulla mappa</small>
            <a class="btn btn-sm" href="${baseFlag.small_url}" download="${n.tag}_small.png">⬇ Esporta</a>
          </div>
        `;
      } else {
        box.innerHTML = `<div class="flag-size-box" style="grid-column:1/-1"><small style="color:var(--text-dim)">Nessuna bandiera trovata per ${PFS.escapeHtml(n.tag)}. Collega Mod/Vanilla nel Mod Hub o importane una sopra.</small></div>`;
      }
      if (vBox) {
        vBox.innerHTML = flags.slice(0, 12).map(f => `<span class="pill pill-subtle" style="gap:6px"><img src="${f.small_url}" style="width:18px;height:12px">${PFS.escapeHtml(f.ideology)} (${f.source})</span>`).join('');
      }
      if (dBox) {
        dBox.innerHTML = (res.division_icons || []).map(d => `<div class="flag-size-box" style="padding:5px" title="${PFS.escapeHtml(d.usage)}"><img src="${d.img_url}" style="width:36px;height:36px;object-fit:contain"><small style="font-size:0.62rem;overflow:hidden;text-overflow:ellipsis;max-width:64px;white-space:nowrap">${PFS.escapeHtml(d.name)}</small></div>`).join('') || '<small style="color:var(--text-dim)">Nessuna icona divisione trovata.</small>';
      }
    }).catch(() => {});

    // Auto-hydrate leaders & portraits from Mod/Vanilla when missing on cached nations (e.g. DIE Otto von Habsburg)
    if (n.tag && n.tag !== '---' && (!leaders.length || !activePortrait) && !n._hydratedV62) {
      n._hydratedV62 = true;
      fetch(`/api/mod/nation-detail?tag=${encodeURIComponent(n.tag)}`).then(r => r.json()).then(det => {
        if (!det || !det.ok) return;
        let changed = false;
        if (Array.isArray(det.leaders) && det.leaders.length && !leaders.length) {
          n.leaders = det.leaders.map(ld => ({
            id: ld.id || (n.tag + '_leader'),
            nameKey: ld.name_key || ld.id || '',
            name: ld.name || ld.id || 'Leader',
            ideologyGroup: ld.ideology_group || (n.rulingIdeology || 'neutrality'),
            subIdeology: ld.sub_ideology || ld.ideology_group || (n.rulingIdeology || 'neutrality'),
            portraitSprite: ld.portrait_sprite || '',
            portraitUrl: ld.portrait_url || '',
            traits: Array.isArray(ld.traits) ? ld.traits : [],
            desc: ld.desc || '',
            expire: ld.expire || '1965.1.1.1',
            recruitedAtStart: ld.recruited !== false,
            isActive: !!(det.active_leader && det.active_leader.id === ld.id)
          }));
          changed = true;
        }
        if (det.active_leader && det.active_leader.portrait_url && !n.portraitDataUrl) {
          n.portraitDataUrl = det.active_leader.portrait_url;
          changed = true;
        }
        if (Array.isArray(det.party_variants) && det.party_variants.length && !partyVariants.length) {
          n.partyVariants = det.party_variants.map(pv => ({
            id: pv.id, ideology: pv.ideology || 'neutrality',
            shortKey: pv.short_key || pv.id, shortName: pv.short_name || pv.ideology,
            longKey: pv.long_key || (pv.id + '_long'), longName: pv.long_name || pv.short_name,
            isDefault: pv.is_default !== false
          }));
          changed = true;
        }
        if (changed) { PFS.save(); window.renderNationView(root); }
      }).catch(() => {});
    }

    const ptBtn = document.getElementById('pt-convert');
    if (ptBtn) ptBtn.onclick = () => {
      const fi = document.getElementById('pt-file');
      const f = fi && fi.files ? fi.files[0] : null;
      if (!f) return PFS.toast(isEn ? 'Select an image for the leader portrait first.' : 'Seleziona prima un\'immagine per il ritratto del leader.', 'err');
      const targetName = selLeader ? (selLeader.name || selLeader.id) : (n.leader || 'leader');
      const reader = new FileReader();
      reader.onload = async ev => {
        const res = await fetch('/api/gfx/convert-portrait', {
          method: 'POST',
          body: JSON.stringify({ data_url: ev.target.result, tag: n.tag, name: targetName })
        }).then(r => r.json());
        if (res && res.ok) {
          if (selLeader) {
            selLeader.portraitSprite = res.sprite;
            selLeader.portraitUrl = res.img_url;
            if (selLeader.isActive) n.portraitDataUrl = res.img_url;
          } else {
            n.portraitDataUrl = res.img_url;
          }
          PFS.save(); window.renderNationView(root);
          PFS.toast(`Portrait saved (156×210 TGA): ${res.sprite}`, 'ok');
        } else PFS.toast((res && res.error) || 'Portrait conversion error', 'err');
      };
      reader.readAsDataURL(f);
    };

    // Preview simulation dropdowns
    const pvLd = document.getElementById('nt-pv-leader');
    if (pvLd) pvLd.onchange = e => { _previewLeaderId = e.target.value; window.renderNationView(root); };
    const pvPt = document.getElementById('nt-pv-party');
    if (pvPt) pvPt.onchange = e => { _previewPartyId = e.target.value; window.renderNationView(root); };

    // Multi-Leader Roster bindings
    root.querySelectorAll('[data-lf]').forEach(b => b.onclick = () => { _leaderFilter = b.dataset.lf; _selLeaderIdx = 0; window.renderNationView(root); });
    root.querySelectorAll('[data-li]').forEach(b => b.onclick = () => { _selLeaderIdx = parseInt(b.dataset.li, 10) || 0; window.renderNationView(root); });
    const ldAdd = document.getElementById('ld-add');
    if (ldAdd) ldAdd.onclick = () => {
      if (PFS.snapshot) PFS.snapshot();
      const grp = _leaderFilter === 'all' ? (n.rulingIdeology || 'democratic') : _leaderFilter;
      const idx = leaders.length + 1;
      leaders.push({
        id: `${n.tag}_leader_${idx}`,
        nameKey: `${n.tag}_leader_${idx}`,
        name: isEn ? `New Leader ${idx}` : `Nuovo Leader ${idx}`,
        ideologyGroup: grp,
        subIdeology: (subOptionsFor(grp)[0] || grp),
        portraitSprite: '', portraitUrl: '', traits: [], desc: '', expire: '1965.1.1.1',
        recruitedAtStart: false, isActive: false
      });
      _selLeaderIdx = (_leaderFilter === 'all' ? leaders.length : leaders.filter(l => l.ideologyGroup === _leaderFilter).length) - 1;
      PFS.save(); window.renderNationView(root);
    };
    if (selLeader) {
      const bLd = (id, fn) => { const el = document.getElementById(id); if (el) el.onchange = () => { fn(el); PFS.save(); window.renderNationView(root); }; };
      bLd('ld-id', el => { selLeader.id = el.value.trim(); selLeader.nameKey = selLeader.id; });
      bLd('ld-name', el => { selLeader.name = el.value; if (selLeader.isActive) n.leader = el.value; });
      bLd('ld-grp', el => { selLeader.ideologyGroup = el.value; selLeader.subIdeology = subOptionsFor(el.value)[0] || el.value; });
      bLd('ld-sub', el => { selLeader.subIdeology = el.value; });
      bLd('ld-traits', el => { selLeader.traits = el.value.split(',').map(s => s.trim()).filter(Boolean); });
      bLd('ld-exp', el => { selLeader.expire = el.value.trim() || '1965.1.1.1'; });
      bLd('ld-desc', el => { selLeader.desc = el.value; });
      bLd('ld-rec', el => { selLeader.recruitedAtStart = el.checked; });
      const ldAct = document.getElementById('ld-set-active');
      if (ldAct) ldAct.onclick = () => {
        leaders.forEach(l => l.isActive = false);
        selLeader.isActive = true;
        selLeader.recruitedAtStart = true;
        n.leader = selLeader.name;
        n.rulingIdeology = selLeader.ideologyGroup;
        n.subIdeology = selLeader.subIdeology;
        if (selLeader.portraitUrl) n.portraitDataUrl = selLeader.portraitUrl;
        _previewLeaderId = '';
        PFS.save(); PFS.applyPrefs(); window.renderNationView(root);
        PFS.toast(isEn ? `${selLeader.name} set as active leader.` : `${selLeader.name} impostato come leader attuale.`, 'ok');
      };
      const ldDel = document.getElementById('ld-del');
      if (ldDel) ldDel.onclick = () => {
        const gi = leaders.indexOf(selLeader);
        if (gi >= 0) leaders.splice(gi, 1);
        _selLeaderIdx = 0;
        PFS.save(); window.renderNationView(root);
      };
    }

    // Multi-Party Variant bindings
    root.querySelectorAll('[data-pf]').forEach(b => b.onclick = () => { _partyFilter = b.dataset.pf; window.renderNationView(root); });
    const pvAdd = document.getElementById('pv-add');
    if (pvAdd) pvAdd.onclick = () => {
      if (PFS.snapshot) PFS.snapshot();
      const grp = _partyFilter === 'all' ? (n.rulingIdeology || 'democratic') : _partyFilter;
      const num = partyVariants.filter(v => v.ideology === grp).length + 1;
      const sk = `${n.tag}_${grp}_party_var${num}`;
      partyVariants.push({
        id: sk, ideology: grp, shortKey: sk, shortName: `Party ${num}`,
        longKey: sk + '_long', longName: `Localized Party Variant ${num}`, isDefault: false
      });
      PFS.save(); window.renderNationView(root);
    };
    const findPv = (id) => partyVariants.find(v => v.id === id);
    root.querySelectorAll('.pv-ideo').forEach(el => el.onchange = () => { const v = findPv(el.dataset.pvid); if (v) { v.ideology = el.value; PFS.save(); window.renderNationView(root); } });
    root.querySelectorAll('.pv-short').forEach(el => el.onchange = () => { const v = findPv(el.dataset.pvid); if (v) { v.shortName = el.value; PFS.save(); } });
    root.querySelectorAll('.pv-long').forEach(el => el.onchange = () => { const v = findPv(el.dataset.pvid); if (v) { v.longName = el.value; PFS.save(); } });
    root.querySelectorAll('.pv-del').forEach(el => el.onclick = () => {
      const idx = partyVariants.findIndex(v => v.id === el.dataset.pvid);
      if (idx >= 0) partyVariants.splice(idx, 1);
      PFS.save(); window.renderNationView(root);
    });
    const divBtn = document.getElementById('div-convert');
    if (divBtn) divBtn.onclick = () => {
      const fi = document.getElementById('div-file');
      const f = fi && fi.files ? fi.files[0] : null;
      if (!f) return PFS.toast('Seleziona prima un file immagine per l\'icona divisione.', 'err');
      const name = (document.getElementById('div-name').value || f.name.replace(/\.[^.]+$/, '')).trim();
      const reader = new FileReader();
      reader.onload = async ev => {
        const res = await fetch('/api/gfx/convert-division-icon', { method: 'POST', body: JSON.stringify({ data_url: ev.target.result, name }) }).then(r => r.json());
        if (res.ok) { PFS.toast('Icona divisione salvata (42×42 + 20×20 TGA)!', 'ok'); window.renderNationView(root); }
        else PFS.toast(res.error || 'Errore', 'err');
      };
      reader.readAsDataURL(f);
    };
    let saveTimer = null;
    const debouncedSave = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { PFS.save(); PFS.applyPrefs(); }, 180); };
    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.oninput = () => { fn(el.value); debouncedSave(); }; };
    bind('nt-tag', v => { n.tag = v.toUpperCase(); PFS.project.tag = n.tag; });
    bind('nt-cap', v => n.capital = parseInt(v, 10) || 1);
    bind('nt-col', v => n.color = v);
    bind('nt-name', v => n.name = v);
    bind('nt-leader', v => n.leader = v);

    document.getElementById('sp-add').onclick = () => { if (PFS.snapshot) PFS.snapshot(); spirits.push({ id: n.tag + '_idea_' + (spirits.length + 1), name: 'Nuovo Spirito', modifiers: '' }); PFS.save(); window.renderNationView(root); };
    const normBtn = document.getElementById('nt-norm-100');
    if (normBtn) normBtn.onclick = () => {
      const parties = n.parties || [];
      if (!parties.length) return;
      if (PFS.snapshot) PFS.snapshot();
      const sum = parties.reduce((s, p) => s + Math.max(0, parseInt(p.pct, 10) || 0), 0);
      if (sum <= 0) {
        const each = Math.floor(100 / parties.length);
        parties.forEach((p, i) => p.pct = (i === 0 ? 100 - each * (parties.length - 1) : each));
      } else {
        let rem = 100;
        parties.forEach((p, i) => {
          if (i === parties.length - 1) { p.pct = Math.max(0, rem); }
          else { const v = Math.round((Math.max(0, p.pct) / sum) * 100); p.pct = v; rem -= v; }
        });
      }
      PFS.save(); window.renderNationView(root);
      PFS.toast('⚖ Partiti bilanciati al 100% esatto!', 'ok');
    };
    root.querySelectorAll('.sp-id').forEach(el => el.onchange = () => { if (PFS.snapshot) PFS.snapshot(); spirits[el.dataset.i].id = el.value; PFS.save(); });
    root.querySelectorAll('.sp-name').forEach(el => el.onchange = () => { if (PFS.snapshot) PFS.snapshot(); spirits[el.dataset.i].name = el.value; PFS.save(); });
    root.querySelectorAll('.sp-del').forEach(el => el.onclick = () => { if (PFS.snapshot) PFS.snapshot(); spirits.splice(parseInt(el.dataset.i, 10), 1); PFS.save(); window.renderNationView(root); });

    // 60fps in-place slider updates (ZERO DOM rebuild, ZERO image flicker!)
    root.querySelectorAll('.nt-pct').forEach(el => el.oninput = () => {
      const idx = parseInt(el.dataset.i, 10);
      const val = parseInt(el.value, 10) || 0;
      n.parties[idx].pct = val;
      if (el.nextElementSibling) el.nextElementSibling.textContent = val + '%';
      const pieWrap = document.getElementById('nt-pie-wrap');
      if (pieWrap) pieWrap.innerHTML = pieSvg(n.parties || []);
      const pills = document.getElementById('nt-party-pills');
      if (pills) pills.innerHTML = (n.parties || []).map(p => `<span class="pill" style="background:rgba(255,255,255,0.06);border:1px solid ${p.color};color:${p.color}">${PFS.escapeHtml(p.label)} ${p.pct}%</span>`).join('');
      debouncedSave();
    });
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
          ${(() => {
            const DEF_ET = { bgColor: '#dfd3b8', borderColor: '#8a7242', titleColor: '#2b1e10', textColor: '#2e2418', btnBg: '#2e241a', btnText: '#f3deb0', bgImage: '', bgOpacity: 0.25 };
            const et = Object.assign({}, DEF_ET, p.eventTheme || {});
            p.eventTheme = et;
            return `
              <div id="ev-pv-box" class="hoi4-event-win" style="background:${et.bgColor};border:2px solid ${et.borderColor};color:${et.textColor};position:relative;overflow:hidden">
                <img id="ev-pv-img" src="${et.bgImage || ''}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:${et.bgOpacity};pointer-events:none;display:${et.bgImage?'block':'none'}">
                <div style="position:relative">
                  <h3 id="ev-pv-title" style="color:${et.titleColor};border-color:${et.borderColor}">${PFS.escapeHtml(ev.title)}</h3>
                  <p id="ev-pv-desc" style="font-size:0.9rem;line-height:1.5;margin:0 0 12px;color:${et.textColor}">${PFS.formatHoi4Text(ev.desc)}</p>
                  ${(ev.options || []).map(o => `<button class="hoi4-event-opt ev-pv-opt" style="background:${et.btnBg};color:${et.btnText};border-color:${et.borderColor}">${PFS.escapeHtml(o.name)}</button>`).join('')}
                </div>
              </div>
              <details style="margin-top:10px;border:1px solid var(--border);border-radius:8px;padding:8px">
                <summary style="cursor:pointer;font-weight:700;font-size:0.82rem;color:var(--accent-2)">🎨 Personalizza Sfondo &amp; Colori Eventi</summary>
                <div class="grid-3" style="margin-top:8px">
                  <div class="field"><label>Sfondo</label><input id="et-bg" type="color" value="${et.bgColor}"></div>
                  <div class="field"><label>Bordo</label><input id="et-brd" type="color" value="${et.borderColor}"></div>
                  <div class="field"><label>Titolo</label><input id="et-tit" type="color" value="${et.titleColor}"></div>
                  <div class="field"><label>Testo</label><input id="et-txt" type="color" value="${et.textColor}"></div>
                  <div class="field"><label>Pulsante</label><input id="et-btn" type="color" value="${et.btnBg}"></div>
                  <div class="field"><label>Testo Puls.</label><input id="et-btnt" type="color" value="${et.btnText}"></div>
                </div>
                <div style="display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap">
                  <input id="et-img" type="file" accept="image/*" style="flex:1;min-width:160px">
                  <label style="font-size:0.75rem">Opacità <input id="et-op" type="range" min="0.05" max="1" step="0.05" value="${et.bgOpacity}" style="width:90px"></label>
                  <button class="btn btn-sm" id="et-reset">↺ Ripristina Base HOI4</button>
                </div>
              </details>
            `;
          })()}
          <div class="grid-2" style="margin-top:12px">
            <div class="field"><label>ID Evento</label><input id="ev-id" type="text" value="${PFS.escapeHtml(ev.id)}"></div>
            <div class="field"><label>Titolo</label><input id="ev-title" type="text" value="${PFS.escapeHtml(ev.title)}"></div>
          </div>
          <div class="field"><label>Testo (§G...§! §R...§! §Y...§!)</label><textarea id="ev-desc" rows="2">${PFS.escapeHtml(ev.desc)}</textarea></div>
          <div style="margin-top:10px;border-top:1px solid var(--border);padding-top:10px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <strong style="font-size:0.82rem;color:var(--accent-2)">${PFS.prefs.lang === 'en' ? 'Event Options & Political Effects' : 'Opzioni Evento & Effetti Politici'}</strong>
              <button class="btn btn-sm btn-accent" id="ev-opt-add">+ ${PFS.prefs.lang === 'en' ? 'Add Option' : 'Aggiungi Opzione'}</button>
            </div>
            <div id="ev-opts-editor">
              ${(ev.options || []).map((o, oi) => `
                <div class="ev-opt-card" data-oi="${oi}">
                  <div style="display:flex;gap:6px;align-items:center;margin-bottom:5px">
                    <input type="text" class="ev-opt-name" data-oi="${oi}" value="${PFS.escapeHtml(o.name || '')}" placeholder="Option text" style="flex:1">
                    <button class="icon-btn ev-opt-del" data-oi="${oi}">✕</button>
                  </div>
                  <div class="ev-opt-pol-fx" data-oi="${oi}"></div>
                  <button type="button" class="btn btn-sm ev-opt-fx-cat" data-oi="${oi}" style="margin-bottom:5px">${PFS.icon ? PFS.icon('sparkles', { size: 12 }) : '+'} ${PFS.prefs.lang === 'en' ? 'Full Effect Catalog (50+)' : 'Catalogo Effetti (50+)'}</button>
                  <textarea class="ev-opt-eff" data-oi="${oi}" rows="2" placeholder="Clausewitz effect...">${PFS.escapeHtml(o.effect || '')}</textarea>
                </div>
              `).join('')}
            </div>
          </div>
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
          ${(() => {
            const DEF_DT = { bgColor: '#131b2b', cardColor: '#1a2438', borderColor: '#d4af63', titleColor: '#f3deb0', textColor: '#c9d4e8', accentColor: '#e6b85c', bgImage: '', bgOpacity: 0.35 };
            const dt = Object.assign({}, DEF_DT, p.decisionTheme || {});
            p.decisionTheme = dt;
            return `
              <div id="dc-pv-wrap" style="background:${dt.bgColor};border:1px solid ${dt.borderColor};border-radius:10px;padding:12px;margin-bottom:10px;position:relative;overflow:hidden">
                <img id="dc-pv-img" src="${dt.bgImage || ''}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:${dt.bgOpacity};pointer-events:none;display:${dt.bgImage?'block':'none'}">
                <div id="dc-pv-card" style="position:relative;background:${dt.cardColor};border:1px solid ${dt.borderColor};border-radius:8px;padding:10px">
                  <div style="display:flex;justify-content:space-between;align-items:center">
                    <strong id="dc-pv-name" style="color:${dt.titleColor}">${PFS.escapeHtml(dec.name)}</strong>
                    <span id="dc-pv-badge" class="pill" style="background:${dt.accentColor};color:#0b101a">${dec.cost} PP · ${dec.days}g</span>
                  </div>
                  <p id="dc-pv-desc" style="font-size:0.84rem;color:${dt.textColor};margin:8px 0 0">${PFS.formatHoi4Text(dec.desc)}</p>
                </div>
              </div>
              <details style="margin-bottom:10px;border:1px solid var(--border);border-radius:8px;padding:8px">
                <summary style="cursor:pointer;font-weight:700;font-size:0.82rem;color:var(--accent-2)">🎨 Personalizza Sfondo &amp; Colori Decisioni</summary>
                <div class="grid-3" style="margin-top:8px">
                  <div class="field"><label>Sfondo</label><input id="dt-bg" type="color" value="${dt.bgColor}"></div>
                  <div class="field"><label>Scheda</label><input id="dt-card" type="color" value="${dt.cardColor}"></div>
                  <div class="field"><label>Bordo</label><input id="dt-brd" type="color" value="${dt.borderColor}"></div>
                  <div class="field"><label>Titolo</label><input id="dt-tit" type="color" value="${dt.titleColor}"></div>
                  <div class="field"><label>Testo</label><input id="dt-txt" type="color" value="${dt.textColor}"></div>
                  <div class="field"><label>Badge PP</label><input id="dt-acc" type="color" value="${dt.accentColor}"></div>
                </div>
                <div style="display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap">
                  <input id="dt-img" type="file" accept="image/*" style="flex:1;min-width:160px">
                  <label style="font-size:0.75rem">Opacità <input id="dt-op" type="range" min="0.05" max="1" step="0.05" value="${dt.bgOpacity}" style="width:90px"></label>
                  <button class="btn btn-sm" id="dt-reset">↺ Ripristina Base HOI4</button>
                </div>
              </details>
            `;
          })()}
          <div class="field"><label>Nome Decisione</label><input id="dc-name" type="text" value="${PFS.escapeHtml(dec.name)}"></div>
          <div class="grid-2">
            <div class="field"><label>Costo PP</label><input id="dc-cost" type="number" value="${dec.cost}"></div>
            <div class="field"><label>Durata (giorni)</label><input id="dc-days" type="number" value="${dec.days}"></div>
          </div>
          <div class="field"><label>Descrizione</label><textarea id="dc-desc" rows="2">${PFS.escapeHtml(dec.desc)}</textarea></div>
          <div id="dc-pol-fx-mount"></div>
          <button type="button" class="btn btn-sm btn-accent" id="dc-fx-cat" style="width:100%;margin-bottom:6px">${PFS.icon ? PFS.icon('sparkles', { size: 12 }) : '+'} ${PFS.prefs.lang === 'en' ? 'Open Full Effect Catalog (50+ HOI4 Effects)' : 'Catalogo Effetti Completo (50+ Effetti HOI4)'}</button>
          <div class="field"><label>Effetto Clausewitz</label><textarea id="dc-eff" rows="2">${PFS.escapeHtml(dec.effect)}</textarea></div>
        </div>
      </div>
    `;

    let evSaveTimer = null;
    const saveSoon = () => { clearTimeout(evSaveTimer); evSaveTimer = setTimeout(() => PFS.save(), 180); };
    const applyEventPreview = () => {
      const et = p.eventTheme;
      const box = document.getElementById('ev-pv-box');
      if (box) { box.style.background = et.bgColor; box.style.borderColor = et.borderColor; box.style.color = et.textColor; }
      const img = document.getElementById('ev-pv-img');
      if (img) { img.src = et.bgImage || ''; img.style.opacity = et.bgOpacity; img.style.display = et.bgImage ? 'block' : 'none'; }
      const ti = document.getElementById('ev-pv-title');
      if (ti) { ti.style.color = et.titleColor; ti.style.borderColor = et.borderColor; ti.textContent = ev.title; }
      const ds = document.getElementById('ev-pv-desc');
      if (ds) { ds.style.color = et.textColor; ds.innerHTML = PFS.formatHoi4Text(ev.desc); }
      root.querySelectorAll('.ev-pv-opt').forEach(b => { b.style.background = et.btnBg; b.style.color = et.btnText; b.style.borderColor = et.borderColor; });
    };
    const applyDecisionPreview = () => {
      const dt = p.decisionTheme;
      const w = document.getElementById('dc-pv-wrap');
      if (w) { w.style.background = dt.bgColor; w.style.borderColor = dt.borderColor; }
      const img = document.getElementById('dc-pv-img');
      if (img) { img.src = dt.bgImage || ''; img.style.opacity = dt.bgOpacity; img.style.display = dt.bgImage ? 'block' : 'none'; }
      const c = document.getElementById('dc-pv-card');
      if (c) { c.style.background = dt.cardColor; c.style.borderColor = dt.borderColor; }
      const nm = document.getElementById('dc-pv-name');
      if (nm) { nm.style.color = dt.titleColor; nm.textContent = dec.name; }
      const bg = document.getElementById('dc-pv-badge');
      if (bg) { bg.style.background = dt.accentColor; bg.textContent = `${dec.cost} PP · ${dec.days}g`; }
      const ds = document.getElementById('dc-pv-desc');
      if (ds) { ds.style.color = dt.textColor; ds.innerHTML = PFS.formatHoi4Text(dec.desc); }
    };

    document.getElementById('ev-sel').onchange = e => { PFS.selectedEventIdx = parseInt(e.target.value, 10) || 0; window.renderEventsView(root); };
    const bindEt = (id, key) => { const el = document.getElementById(id); if (el) el.oninput = () => { p.eventTheme[key] = el.type === 'range' ? parseFloat(el.value) : el.value; applyEventPreview(); saveSoon(); }; };
    bindEt('et-bg', 'bgColor'); bindEt('et-brd', 'borderColor'); bindEt('et-tit', 'titleColor');
    bindEt('et-txt', 'textColor'); bindEt('et-btn', 'btnBg'); bindEt('et-btnt', 'btnText'); bindEt('et-op', 'bgOpacity');
    const etImg = document.getElementById('et-img');
    if (etImg) etImg.onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = ev => { p.eventTheme.bgImage = ev.target.result; applyEventPreview(); saveSoon(); };
      r.readAsDataURL(f);
    };
    const etReset = document.getElementById('et-reset');
    if (etReset) etReset.onclick = () => {
      p.eventTheme = { bgColor: '#dfd3b8', borderColor: '#8a7242', titleColor: '#2b1e10', textColor: '#2e2418', btnBg: '#2e241a', btnText: '#f3deb0', bgImage: '', bgOpacity: 0.25 };
      PFS.save(); window.renderEventsView(root); PFS.toast('Colori eventi ripristinati allo stile base HOI4.', 'ok');
    };
    const bindDt = (id, key) => { const el = document.getElementById(id); if (el) el.oninput = () => { p.decisionTheme[key] = el.type === 'range' ? parseFloat(el.value) : el.value; applyDecisionPreview(); saveSoon(); }; };
    bindDt('dt-bg', 'bgColor'); bindDt('dt-card', 'cardColor'); bindDt('dt-brd', 'borderColor');
    bindDt('dt-tit', 'titleColor'); bindDt('dt-txt', 'textColor'); bindDt('dt-acc', 'accentColor'); bindDt('dt-op', 'bgOpacity');
    const dtImg = document.getElementById('dt-img');
    if (dtImg) dtImg.onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = ev => { p.decisionTheme.bgImage = ev.target.result; applyDecisionPreview(); saveSoon(); };
      r.readAsDataURL(f);
    };
    const dtReset = document.getElementById('dt-reset');
    if (dtReset) dtReset.onclick = () => {
      p.decisionTheme = { bgColor: '#131b2b', cardColor: '#1a2438', borderColor: '#d4af63', titleColor: '#f3deb0', textColor: '#c9d4e8', accentColor: '#e6b85c', bgImage: '', bgOpacity: 0.35 };
      PFS.save(); window.renderEventsView(root); PFS.toast('Colori decisioni ripristinati allo stile base HOI4.', 'ok');
    };
    document.getElementById('ev-add').onclick = () => { p.events.push({ id: p.tag.toLowerCase() + '.' + (p.events.length + 1), type: 'country_event', title: 'Nuovo Evento ' + (p.events.length + 1), desc: 'Descrizione...', options: [{ name: 'OK', effect: '' }] }); PFS.selectedEventIdx = p.events.length - 1; PFS.save(); window.renderEventsView(root); };
    document.getElementById('ev-del').onclick = () => { if (p.events.length > 1) { p.events.splice(ei, 1); PFS.selectedEventIdx = 0; PFS.save(); window.renderEventsView(root); } };

    document.getElementById('dc-sel').onchange = e => { PFS.selectedDecisionIdx = parseInt(e.target.value, 10) || 0; window.renderEventsView(root); };
    document.getElementById('dc-add').onclick = () => { p.decisions.push({ id: p.tag + '_dec_' + (p.decisions.length + 1), category: 'political_actions', name: 'Nuova Decisione ' + (p.decisions.length + 1), cost: 50, days: 60, desc: 'Descrizione...', effect: '' }); PFS.selectedDecisionIdx = p.decisions.length - 1; PFS.save(); window.renderEventsView(root); };
    document.getElementById('dc-del').onclick = () => { if (p.decisions.length > 1) { p.decisions.splice(di, 1); PFS.selectedDecisionIdx = 0; PFS.save(); window.renderEventsView(root); } };

    const bindEv = (id, fn) => { const el = document.getElementById(id); if (el) el.oninput = () => { fn(el.value); applyEventPreview(); saveSoon(); }; };
    const bindDc = (id, fn) => { const el = document.getElementById(id); if (el) el.oninput = () => { fn(el.value); applyDecisionPreview(); saveSoon(); }; };
    bindEv('ev-id', v => ev.id = v);
    bindEv('ev-title', v => ev.title = v);
    bindEv('ev-desc', v => ev.desc = v);
    bindDc('dc-name', v => dec.name = v);
    bindDc('dc-cost', v => dec.cost = parseInt(v, 10) || 0);
    bindDc('dc-days', v => dec.days = parseInt(v, 10) || 0);
    bindDc('dc-desc', v => dec.desc = v);
    const bindDcEff = document.getElementById('dc-eff');
    if (bindDcEff) bindDcEff.oninput = () => { dec.effect = bindDcEff.value; saveSoon(); };

    // Mount Political Effect Inserters on Event Options & Decisions
    if (PFS.mountPoliticalEffectInserter) {
      PFS.mountPoliticalEffectInserter(document.getElementById('dc-pol-fx-mount'), (snippet) => {
        dec.effect = (dec.effect ? dec.effect.trimEnd() + '\n' : '') + snippet;
        if (bindDcEff) bindDcEff.value = dec.effect;
        PFS.save();
        PFS.toast(PFS.prefs.lang === 'en' ? 'Political effect added to decision!' : 'Effetto politico aggiunto alla decisione!', 'ok');
      });
      root.querySelectorAll('.ev-opt-pol-fx').forEach(slot => {
        const oi = parseInt(slot.dataset.oi, 10);
        PFS.mountPoliticalEffectInserter(slot, (snippet) => {
          const opt = ev.options[oi];
          if (!opt) return;
          opt.effect = (opt.effect ? opt.effect.trimEnd() + '\n' : '') + snippet;
          const ta = root.querySelector(`.ev-opt-eff[data-oi="${oi}"]`);
          if (ta) ta.value = opt.effect;
          PFS.save();
          PFS.toast(PFS.prefs.lang === 'en' ? 'Political effect added to event option!' : 'Effetto politico aggiunto all\'opzione!', 'ok');
        });
      });
    }
    const dcFxCat = document.getElementById('dc-fx-cat');
    if (dcFxCat && PFS.openEffectComposer) dcFxCat.onclick = () => {
      PFS.openEffectComposer((snippet) => {
        dec.effect = (dec.effect ? dec.effect.trimEnd() + '\n' : '') + snippet;
        if (bindDcEff) bindDcEff.value = dec.effect;
        PFS.save();
        PFS.toast(PFS.prefs.lang === 'en' ? 'Effect added to decision!' : 'Effetto aggiunto alla decisione!', 'ok');
      });
    };
    root.querySelectorAll('.ev-opt-fx-cat').forEach(btn => btn.onclick = () => {
      if (!PFS.openEffectComposer) return;
      const oi = parseInt(btn.dataset.oi, 10);
      PFS.openEffectComposer((snippet) => {
        const opt = ev.options[oi];
        if (!opt) return;
        opt.effect = (opt.effect ? opt.effect.trimEnd() + '\n' : '') + snippet;
        const ta = root.querySelector(`.ev-opt-eff[data-oi="${oi}"]`);
        if (ta) ta.value = opt.effect;
        PFS.save();
        PFS.toast(PFS.prefs.lang === 'en' ? 'Effect added to event option!' : 'Effetto aggiunto all\'opzione!', 'ok');
      });
    });
    const evOptAdd = document.getElementById('ev-opt-add');
    if (evOptAdd) evOptAdd.onclick = () => {
      ev.options = ev.options || [];
      ev.options.push({ name: 'Option ' + (ev.options.length + 1), effect: '' });
      PFS.save(); window.renderEventsView(root);
    };
    root.querySelectorAll('.ev-opt-name').forEach(el => el.oninput = () => {
      const oi = parseInt(el.dataset.oi, 10);
      if (ev.options[oi]) { ev.options[oi].name = el.value; saveSoon(); }
    });
    root.querySelectorAll('.ev-opt-eff').forEach(el => el.oninput = () => {
      const oi = parseInt(el.dataset.oi, 10);
      if (ev.options[oi]) { ev.options[oi].effect = el.value; saveSoon(); }
    });
    root.querySelectorAll('.ev-opt-del').forEach(el => el.onclick = () => {
      const oi = parseInt(el.dataset.oi, 10);
      if (ev.options.length > 1) { ev.options.splice(oi, 1); PFS.save(); window.renderEventsView(root); }
    });
  };
})();
