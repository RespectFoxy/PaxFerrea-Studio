/* Pax Ferrea Studio — Dedicated National Spirits Studio (v6.6.0)
 * Create, edit, localize, pick GFX icons, build visual modifiers, rules & live Clausewitz/.yml previews.
 */
(function () {
  const MODIFIERS = [
    { k: 'political_power_gain',                it: 'Potere Politico giornaliero',       en: 'Daily Political Power Gain',     def: '0.15' },
    { k: 'political_power_factor',              it: 'Potere Politico (%)',               en: 'Political Power Factor',         def: '0.10' },
    { k: 'stability_factor',                    it: 'Stabilità (%)',                     en: 'Stability Factor',               def: '0.05' },
    { k: 'war_support_factor',                  it: 'Supporto Bellico (%)',              en: 'War Support Factor',             def: '0.05' },
    { k: 'consumer_goods_factor',               it: 'Beni di Consumo (%)',               en: 'Consumer Goods Factor',          def: '-0.05' },
    { k: 'production_factory_max_efficiency_factor', it: 'Efficienza Prod. Max (%)',     en: 'Production Efficiency Cap',      def: '0.10' },
    { k: 'production_factory_efficiency_gain_factor', it: 'Crescita Efficienza (%)',     en: 'Production Efficiency Growth',   def: '0.10' },
    { k: 'industrial_capacity_factory',         it: 'Output Fabbriche Militari (%)',     en: 'Factory Output',                 def: '0.10' },
    { k: 'industrial_capacity_dockyard',        it: 'Output Cantieri Navali (%)',        en: 'Dockyard Output',                def: '0.10' },
    { k: 'production_speed_buildings_factor',   it: 'Velocità Costruzione (%)',          en: 'Construction Speed',             def: '0.10' },
    { k: 'production_speed_industrial_complex_factor', it: 'Costruzione Civili (%)',     en: 'Civ Factory Build Speed',        def: '0.10' },
    { k: 'production_speed_arms_factory_factor', it: 'Costruzione Militari (%)',         en: 'Mil Factory Build Speed',        def: '0.10' },
    { k: 'local_resources_factor',              it: 'Risorse Locali (%)',                en: 'Resource Gain Efficiency',       def: '0.10' },
    { k: 'research_speed_factor',               it: 'Velocità Ricerca (%)',              en: 'Research Speed',                 def: '0.05' },
    { k: 'conscription',                        it: 'Popolazione Reclutabile',           en: 'Recruitable Population',         def: '0.01' },
    { k: 'conscription_factor',                 it: 'Fattore Reclutamento (%)',          en: 'Recruitable Pop Factor',         def: '0.10' },
    { k: 'army_org_factor',                     it: 'Organizzazione Esercito (%)',       en: 'Army Organization',              def: '0.05' },
    { k: 'army_morale_factor',                  it: 'Tasso di Recupero Esercito (%)',    en: 'Division Recovery Rate',         def: '0.10' },
    { k: 'army_attack_factor',                  it: 'Attacco Esercito (%)',              en: 'Division Attack',                def: '0.05' },
    { k: 'army_defence_factor',                 it: 'Difesa Esercito (%)',               en: 'Division Defense',               def: '0.05' },
    { k: 'army_core_attack_factor',             it: 'Attacco su Core (%)',               en: 'Core Territory Attack',          def: '0.10' },
    { k: 'army_core_defence_factor',            it: 'Difesa su Core (%)',                en: 'Core Territory Defense',         def: '0.10' },
    { k: 'supply_consumption_factor',           it: 'Consumo Rifornimenti (%)',          en: 'Supply Consumption',             def: '-0.10' },
    { k: 'training_time_factor',                it: 'Tempo Addestramento (%)',           en: 'Training Time',                  def: '-0.10' },
    { k: 'experience_gain_army_factor',         it: 'XP Esercito (%)',                   en: 'Army XP Gain',                   def: '0.15' },
    { k: 'command_power_gain',                  it: 'Command Power giornaliero',         en: 'Daily Command Power Gain',       def: '0.25' },
    { k: 'fuel_gain_factor',                    it: 'Guadagno Carburante (%)',           en: 'Fuel Gain',                      def: '0.10' },
    { k: 'attrition',                           it: 'Logoramento (Attrition)',           en: 'Attrition',                      def: '-0.10' },
    { k: 'drift_defence_factor',                it: 'Difesa da Derive Ideologiche (%)',  en: 'Ideology Drift Defense',         def: '0.25' },
    { k: 'justify_war_goal_time',               it: 'Tempo Giustificazione Guerra (%)',  en: 'Justify War Goal Time',          def: '-0.25' },
    { k: 'guarantee_cost',                      it: 'Costo Garanzia (%)',                en: 'Guarantee Cost',                 def: '-0.25' },
    { k: 'send_volunteer_size',                 it: 'Max Volontari',                     en: 'Volunteer Divisions',            def: '2' },
    { k: 'trade_opinion_factor',                it: 'Opinione Commerciale (%)',          en: 'Trade Deal Opinion',             def: '0.25' },
    { k: 'resistance_growth',                   it: 'Crescita Resistenza (%)',           en: 'Resistance Growth',              def: '-0.10' },
    { k: 'compliance_gain',                     it: 'Crescita Compliance (%)',           en: 'Compliance Growth',              def: '0.02' }
  ];

  const RULES = [
    'can_create_factions',
    'can_join_factions',
    'can_send_volunteers',
    'can_puppet',
    'can_not_declare_war',
    'can_force_government',
    'can_lower_tension'
  ];

  let _selIdx = 0;
  let _tab = 'basic';
  let _q = '';

  function normSpirit(s) {
    if (!s) return null;
    if (s.picture == null) s.picture = s.id || 'generic_political_support';
    if (s.desc == null) s.desc = '';
    if (s.modifiers == null) s.modifiers = '';
    if (s.removal_cost == null) s.removal_cost = -1;
    if (s.activeAtStart == null) s.activeAtStart = true;
    if (s.allowed == null) s.allowed = 'always = yes';
    if (s.available == null) s.available = '';
    if (s.cancel == null) s.cancel = '';
    if (s.rule == null) s.rule = '';
    if (s.on_add == null) s.on_add = '';
    if (s.on_remove == null) s.on_remove = '';
    return s;
  }

  function buildSpiritCode(s) {
    const lines = [`\t\t${s.id} = {`];
    if (s.picture) lines.push(`\t\t\tpicture = ${s.picture}`);
    lines.push(`\t\t\tremoval_cost = ${s.removal_cost != null ? s.removal_cost : -1}`);
    if (s.allowed) lines.push(`\t\t\tallowed = { ${s.allowed.replace(/\n/g, ' ')} }`);
    if (s.available) lines.push(`\t\t\tavailable = {\n${s.available.split('\n').map(l => '\t\t\t\t' + l).join('\n')}\n\t\t\t}`);
    if (s.cancel) lines.push(`\t\t\tcancel = {\n${s.cancel.split('\n').map(l => '\t\t\t\t' + l).join('\n')}\n\t\t\t}`);
    const modLines = String(s.modifiers || '').split('\n').map(l => l.trim()).filter(Boolean);
    if (modLines.length) lines.push(`\t\t\tmodifier = {\n${modLines.map(l => '\t\t\t\t' + l).join('\n')}\n\t\t\t}`);
    const ruleLines = String(s.rule || '').split('\n').map(l => l.trim()).filter(Boolean);
    if (ruleLines.length) lines.push(`\t\t\trule = {\n${ruleLines.map(l => '\t\t\t\t' + l).join('\n')}\n\t\t\t}`);
    if (s.on_add) lines.push(`\t\t\ton_add = {\n${s.on_add.split('\n').map(l => '\t\t\t\t' + l).join('\n')}\n\t\t\t}`);
    if (s.on_remove) lines.push(`\t\t\ton_remove = {\n${s.on_remove.split('\n').map(l => '\t\t\t\t' + l).join('\n')}\n\t\t\t}`);
    lines.push('\t\t}');
    return lines.join('\n');
  }

  function buildSpiritYml(s) {
    const nm = String(s.name || s.id).replace(/"/g, '\\"');
    const ds = String(s.desc || '').replace(/\n/g, '\\n').replace(/"/g, '\\"');
    return ` ${s.id}:0 "${nm}"\n ${s.id}_desc:0 "${ds}"`;
  }

  function parseModLines(raw) {
    return String(raw || '').split('\n').map(l => l.trim()).filter(Boolean).map(line => {
      const m = line.match(/^([A-Za-z0-9_]+)\s*=\s*(.+)$/);
      return m ? { k: m[1], v: m[2], raw: line } : { k: line, v: '', raw: line };
    });
  }

  window.renderSpiritsView = function (root) {
    const n = PFS.project.nation || (PFS.project.nation = { tag: 'TAG', spirits: [] });
    const spirits = n.spirits || (n.spirits = []);
    spirits.forEach(normSpirit);
    const isEn = PFS.prefs.lang === 'en';
    const ic = (name, sz) => PFS.icon ? PFS.icon(name, { size: sz || 14 }) : '';

    const ql = _q.toLowerCase();
    const filtered = spirits.filter(s => !ql || (s.id || '').toLowerCase().includes(ql) || (s.name || '').toLowerCase().includes(ql));
    if (_selIdx >= filtered.length) _selIdx = Math.max(0, filtered.length - 1);
    const sel = filtered[_selIdx] || null;
    const modRows = sel ? parseModLines(sel.modifiers) : [];

    const iconUrl = (pic) => {
      const sp = String(pic || '').startsWith('GFX_') ? pic : ('GFX_idea_' + (pic || 'generic_political_support'));
      return PFS.resolveSpriteUrl ? PFS.resolveSpriteUrl(sp) : ('/api/gfx/sprite-img?name=' + encodeURIComponent(sp));
    };

    root.innerHTML = `
      <div style="display:grid;grid-template-columns:280px 1fr;gap:14px;align-items:start">
        <!-- Left Roster -->
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <h3 style="margin:0">${ic('sparkles', 15)} ${isEn ? 'National Spirits' : 'Spiriti Nazionali'} (${spirits.length})</h3>
            <button class="btn btn-accent btn-sm" id="spv-add">${ic('plus', 13)} ${isEn ? 'New' : 'Nuovo'}</button>
          </div>
          <input id="spv-q" type="text" value="${PFS.escapeHtml(_q)}" placeholder="${isEn ? 'Search spirits...' : 'Cerca spirito...'}" style="margin-bottom:8px">
          <div style="display:flex;flex-direction:column;gap:5px;max-height:520px;overflow-y:auto;padding-right:3px">
            ${filtered.map((s, i) => `
              <button class="leader-roster-item ${i===_selIdx?'active':''}" data-si="${i}">
                <span style="width:32px;height:32px;border-radius:6px;background:var(--bg-2);border:1px solid var(--border);display:grid;place-items:center;overflow:hidden;flex-shrink:0">
                  <img src="${iconUrl(s.picture)}" alt="" style="width:28px;height:28px;object-fit:contain" onerror="this.style.display='none'">
                </span>
                <span style="flex:1;min-width:0">
                  <strong style="display:block;font-size:0.8rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${PFS.escapeHtml(s.name || s.id)}</strong>
                  <small style="font-size:0.66rem;color:var(--text-dim);font-family:var(--font-mono)">${PFS.escapeHtml(s.id)}</small>
                </span>
                <span class="pill ${s.activeAtStart?'pill-ok':'pill-subtle'}" style="font-size:0.62rem;padding:1px 5px">${s.activeAtStart ? (isEn ? 'Start' : 'Inizio') : 'Event'}</span>
              </button>
            `).join('') || `<p style="color:var(--text-dim);font-size:0.8rem;margin:8px 0">${isEn ? 'No spirits yet. Click "New" to create one.' : 'Nessuno spirito. Clicca "Nuovo" per crearne uno.'}</p>`}
          </div>
        </div>

        <!-- Right Editor -->
        <div style="display:flex;flex-direction:column;gap:14px">
          ${!sel ? `
            <div class="card" style="text-align:center;padding:40px">
              <p style="color:var(--text-muted)">${isEn ? 'Select or create a National Spirit to edit it.' : 'Seleziona o crea uno Spirito Nazionale per modificarlo.'}</p>
            </div>
          ` : `
            <!-- Live Authentic HOI4 Spirit Preview -->
            <div class="card">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                <h3 style="margin:0">${isEn ? 'Live HOI4 In-Game Preview' : 'Anteprima Live in Gioco (HOI4)'}</h3>
                <div style="display:flex;gap:6px">
                  <button class="btn btn-sm" id="spv-dup">${ic('copy', 13)} ${isEn ? 'Duplicate' : 'Duplica'}</button>
                  <button class="btn btn-sm btn-danger" id="spv-del">${ic('trash', 13)} ${isEn ? 'Delete' : 'Elimina'}</button>
                </div>
              </div>
              <div class="hoi4-focus-card" style="align-items:flex-start">
                <div class="hoi4-focus-icon" style="border-radius:10px;width:62px;height:62px">
                  <img src="${iconUrl(sel.picture)}" alt="" style="width:52px;height:52px;object-fit:contain" onerror="this.style.display='none'">
                </div>
                <div style="flex:1;min-width:0">
                  <div style="font-family:var(--font-display);font-size:1.05rem;color:#f3deb0;font-weight:700">${PFS.escapeHtml(sel.name || sel.id)}</div>
                  <div style="font-size:0.78rem;color:#c9d4e8;margin:4px 0 8px;line-height:1.45">${sel.desc ? PFS.formatHoi4Text(sel.desc) : `<span style="color:var(--text-dim)">${isEn ? '(No description yet)' : '(Nessuna descrizione)'}</span>`}</div>
                  <div style="display:flex;flex-wrap:wrap;gap:5px">
                    ${modRows.map(m => `<span class="pill" style="font-size:0.7rem;background:rgba(255,255,255,0.05);border:1px solid ${String(m.v).startsWith('-')?'#e86666':'#4cd090'};color:${String(m.v).startsWith('-')?'#ff9c9c':'#6ee7a8'}">${PFS.escapeHtml(m.k)}: ${PFS.escapeHtml(m.v)}</span>`).join('') || `<span style="font-size:0.72rem;color:var(--text-dim)">${isEn ? 'No modifiers added yet.' : 'Nessun modificatore aggiunto.'}</span>`}
                  </div>
                </div>
              </div>
            </div>

            <!-- 4-Tab Editor -->
            <div class="card">
              <div class="insp-tabs">
                <button class="insp-tab ${_tab==='basic'?'active':''}" data-st="basic">${isEn ? 'Identity & Icon' : 'Identità & Icona'}</button>
                <button class="insp-tab ${_tab==='mods'?'active':''}" data-st="mods">${isEn ? 'Modifiers' : 'Modificatori'} (${modRows.length})</button>
                <button class="insp-tab ${_tab==='adv'?'active':''}" data-st="adv">${isEn ? 'Rules & Triggers' : 'Regole & Trigger'}</button>
                <button class="insp-tab ${_tab==='code'?'active':''}" data-st="code">${isEn ? 'Code & .yml' : 'Codice & .yml'}</button>
              </div>

              ${_tab === 'basic' ? `
                <div class="grid-2">
                  <div class="field"><label>Spirit ID (Clausewitz)</label><input id="spv-id" type="text" value="${PFS.escapeHtml(sel.id)}"></div>
                  <div class="field"><label>${isEn ? 'Localized Name (.yml)' : 'Nome Localizzato (.yml)'}</label><input id="spv-name" type="text" value="${PFS.escapeHtml(sel.name || '')}"></div>
                </div>
                <div class="grid-3">
                  <div class="field" style="grid-column:span 2">
                    <label>${isEn ? 'Icon Sprite (picture)' : 'Icona Sprite (picture)'}</label>
                    <div style="display:flex;gap:6px">
                      <input id="spv-pic" type="text" value="${PFS.escapeHtml(sel.picture || '')}">
                      <button class="btn btn-sm btn-accent" id="spv-pick-gfx">${ic('image', 13)} ${isEn ? 'Pick GFX' : 'Scegli GFX'}</button>
                    </div>
                  </div>
                  <div class="field"><label>removal_cost</label><input id="spv-cost" type="number" value="${sel.removal_cost != null ? sel.removal_cost : -1}"></div>
                </div>
                <label style="display:flex;align-items:center;gap:8px;font-size:0.8rem;margin:6px 0 10px;cursor:pointer">
                  <input id="spv-start" type="checkbox" ${sel.activeAtStart?'checked':''}>
                  <span>${isEn ? 'Active at game start (add_ideas in history/countries)' : 'Attivo a inizio partita (add_ideas in history/countries)'}</span>
                </label>
                <div class="field">
                  <label>${isEn ? 'Localized Description (.yml)' : 'Descrizione Localizzata (.yml)'}</label>
                  <textarea id="spv-desc" rows="3">${PFS.escapeHtml(sel.desc || '')}</textarea>
                </div>
              ` : _tab === 'mods' ? `
                <div class="field">
                  <label>${isEn ? 'Add HOI4 Modifier (zero code)' : 'Aggiungi Modificatore HOI4 (zero codice)'}</label>
                  <div style="display:flex;gap:6px;flex-wrap:wrap">
                    <select id="spv-mod-k" style="flex:2;min-width:200px">
                      ${MODIFIERS.map(m => `<option value="${m.k}" data-def="${m.def}">${PFS.escapeHtml(isEn ? m.en : m.it)} (${m.k})</option>`).join('')}
                    </select>
                    <input id="spv-mod-v" type="text" value="0.15" style="width:100px">
                    <button class="btn btn-accent btn-sm" id="spv-mod-add">${ic('plus', 13)} ${isEn ? 'Add' : 'Aggiungi'}</button>
                  </div>
                </div>
                <div style="display:flex;flex-direction:column;gap:5px;margin:10px 0">
                  ${modRows.map((m, mi) => `
                    <div style="display:flex;align-items:center;gap:8px;padding:6px 9px;border-radius:6px;background:var(--bg-0);border:1px solid var(--border)">
                      <code style="flex:1;font-size:0.78rem;color:var(--accent-2)">${PFS.escapeHtml(m.k)}</code>
                      <strong style="color:${String(m.v).startsWith('-')?'#ff9c9c':'#6ee7a8'};font-size:0.82rem">${PFS.escapeHtml(m.v)}</strong>
                      <button class="icon-btn spv-mod-rm" data-mi="${mi}" style="width:24px;height:24px">${ic('close', 12)}</button>
                    </div>
                  `).join('') || `<p style="color:var(--text-dim);font-size:0.8rem">${isEn ? 'No modifiers yet.' : 'Nessun modificatore ancora.'}</p>`}
                </div>
                <div class="field"><label>${isEn ? 'Raw modifier = { ... }' : 'Blocco grezzo modifier = { ... }'}</label><textarea id="spv-mods-raw" rows="4">${PFS.escapeHtml(sel.modifiers || '')}</textarea></div>
              ` : _tab === 'adv' ? `
                <div class="field">
                  <label>${isEn ? 'Quick Country Rule' : 'Regola Nazione rapida (rule)'}</label>
                  <div style="display:flex;gap:6px;flex-wrap:wrap">
                    <select id="spv-rule-k" style="flex:1;min-width:180px">${RULES.map(r => `<option value="${r}">${r}</option>`).join('')}</select>
                    <select id="spv-rule-v" style="width:90px"><option value="yes">yes</option><option value="no">no</option></select>
                    <button class="btn btn-sm btn-accent" id="spv-rule-add">${ic('plus', 12)} ${isEn ? 'Add' : 'Aggiungi'}</button>
                  </div>
                </div>
                <div class="field"><label>rule = { ... }</label><textarea id="spv-rule" rows="2">${PFS.escapeHtml(sel.rule || '')}</textarea></div>
                <div class="grid-2">
                  <div class="field"><label>allowed = { ... }</label><textarea id="spv-allowed" rows="2">${PFS.escapeHtml(sel.allowed || '')}</textarea></div>
                  <div class="field"><label>available = { ... }</label><textarea id="spv-avail" rows="2">${PFS.escapeHtml(sel.available || '')}</textarea></div>
                </div>
                <div class="field"><label>cancel = { ... }</label><textarea id="spv-cancel" rows="2">${PFS.escapeHtml(sel.cancel || '')}</textarea></div>
                <div class="grid-2">
                  <div class="field"><label>on_add = { ... } <button type="button" class="btn btn-sm" id="spv-onadd-fx" style="padding:1px 6px;font-size:0.68rem">+ Effetti</button></label><textarea id="spv-onadd" rows="3">${PFS.escapeHtml(sel.on_add || '')}</textarea></div>
                  <div class="field"><label>on_remove = { ... } <button type="button" class="btn btn-sm" id="spv-onrm-fx" style="padding:1px 6px;font-size:0.68rem">+ Effetti</button></label><textarea id="spv-onrm" rows="3">${PFS.escapeHtml(sel.on_remove || '')}</textarea></div>
                </div>
              ` : `
                <div style="display:flex;justify-content:flex-end;margin-bottom:6px">
                  <button class="btn btn-sm" id="spv-copy-code">${ic('copy', 13)} ${isEn ? 'Copy Code' : 'Copia Codice'}</button>
                </div>
                <strong style="font-size:0.76rem;color:var(--accent-2)">common/ideas/${PFS.escapeHtml((n.tag || 'TAG').toLowerCase())}_ideas.txt</strong>
                <pre class="code-box" style="max-height:220px;margin:4px 0 10px">${PFS.escapeHtml(buildSpiritCode(sel))}</pre>
                <strong style="font-size:0.76rem;color:var(--accent-2)">localisation/english/${PFS.escapeHtml((n.tag || 'TAG').toLowerCase())}_l_english.yml</strong>
                <pre class="code-box" style="max-height:110px;margin:4px 0 0">${PFS.escapeHtml(buildSpiritYml(sel))}</pre>
              `}
            </div>
          `}
        </div>
      </div>
    `;

    root.querySelectorAll('[data-si]').forEach(b => b.onclick = () => { _selIdx = parseInt(b.dataset.si, 10) || 0; window.renderSpiritsView(root); });
    root.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { _tab = b.dataset.st; window.renderSpiritsView(root); });
    const qEl = document.getElementById('spv-q');
    if (qEl) qEl.oninput = () => { _q = qEl.value; window.renderSpiritsView(root); const f = document.getElementById('spv-q'); if (f) f.focus(); };

    document.getElementById('spv-add').onclick = () => {
      const idx = spirits.length + 1;
      const ns = normSpirit({
        id: `${(n.tag || 'TAG').toUpperCase()}_spirit_${idx}`,
        name: isEn ? `New Spirit ${idx}` : `Nuovo Spirito ${idx}`,
        picture: 'generic_political_support',
        desc: '',
        modifiers: 'political_power_gain = 0.10',
        activeAtStart: true
      });
      spirits.push(ns);
      _q = '';
      _selIdx = spirits.length - 1;
      PFS.save();
      window.renderSpiritsView(root);
    };

    if (!sel) return;
    const dup = document.getElementById('spv-dup');
    if (dup) dup.onclick = () => {
      const c = JSON.parse(JSON.stringify(sel));
      c.id = sel.id + '_copy';
      c.name = (sel.name || sel.id) + ' (Copy)';
      spirits.push(c);
      _selIdx = spirits.length - 1;
      PFS.save(); window.renderSpiritsView(root);
    };
    const del = document.getElementById('spv-del');
    if (del) del.onclick = () => {
      const gi = spirits.indexOf(sel);
      if (gi >= 0) spirits.splice(gi, 1);
      _selIdx = 0;
      PFS.save(); window.renderSpiritsView(root);
    };

    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.onchange = () => { fn(el); PFS.save(); window.renderSpiritsView(root); }; };
    bind('spv-id', el => sel.id = el.value.trim().replace(/\s+/g, '_'));
    bind('spv-name', el => sel.name = el.value);
    bind('spv-pic', el => sel.picture = el.value.trim());
    bind('spv-cost', el => sel.removal_cost = parseInt(el.value, 10));
    bind('spv-start', el => sel.activeAtStart = el.checked);
    const descEl = document.getElementById('spv-desc');
    if (descEl) {
      descEl.oninput = () => { sel.desc = descEl.value; PFS.save(); };
      if (PFS.mountHoi4TextToolbar) PFS.mountHoi4TextToolbar(descEl);
    }
    const pickGfx = document.getElementById('spv-pick-gfx');
    if (pickGfx) pickGfx.onclick = () => {
      if (window.openFocusGfxPicker) {
        window.openFocusGfxPicker(sp => {
          sel.picture = sp.replace(/^GFX_idea_/, '');
          PFS.save(); window.renderSpiritsView(root);
        });
      }
    };

    const modSel = document.getElementById('spv-mod-k');
    if (modSel) modSel.onchange = () => {
      const opt = modSel.options[modSel.selectedIndex];
      const vEl = document.getElementById('spv-mod-v');
      if (opt && vEl) vEl.value = opt.getAttribute('data-def') || '0.05';
    };
    const modAdd = document.getElementById('spv-mod-add');
    if (modAdd) modAdd.onclick = () => {
      const k = document.getElementById('spv-mod-k').value;
      const v = (document.getElementById('spv-mod-v').value || '0.05').trim();
      sel.modifiers = (sel.modifiers ? sel.modifiers.trimEnd() + '\n' : '') + `${k} = ${v}`;
      PFS.save(); window.renderSpiritsView(root);
    };
    root.querySelectorAll('.spv-mod-rm').forEach(btn => btn.onclick = () => {
      const mi = parseInt(btn.dataset.mi, 10);
      const arr = String(sel.modifiers || '').split('\n').map(l => l.trim()).filter(Boolean);
      arr.splice(mi, 1);
      sel.modifiers = arr.join('\n');
      PFS.save(); window.renderSpiritsView(root);
    });
    bind('spv-mods-raw', el => sel.modifiers = el.value);

    const ruleAdd = document.getElementById('spv-rule-add');
    if (ruleAdd) ruleAdd.onclick = () => {
      const k = document.getElementById('spv-rule-k').value;
      const v = document.getElementById('spv-rule-v').value;
      sel.rule = (sel.rule ? sel.rule.trimEnd() + '\n' : '') + `${k} = ${v}`;
      PFS.save(); window.renderSpiritsView(root);
    };
    bind('spv-rule', el => sel.rule = el.value);
    bind('spv-allowed', el => sel.allowed = el.value);
    bind('spv-avail', el => sel.available = el.value);
    bind('spv-cancel', el => sel.cancel = el.value);
    bind('spv-onadd', el => sel.on_add = el.value);
    bind('spv-onrm', el => sel.on_remove = el.value);
    const onAddFx = document.getElementById('spv-onadd-fx');
    if (onAddFx && PFS.openEffectComposer) onAddFx.onclick = () => PFS.openEffectComposer(code => {
      sel.on_add = (sel.on_add ? sel.on_add.trimEnd() + '\n' : '') + code;
      PFS.save(); window.renderSpiritsView(root);
    });
    const onRmFx = document.getElementById('spv-onrm-fx');
    if (onRmFx && PFS.openEffectComposer) onRmFx.onclick = () => PFS.openEffectComposer(code => {
      sel.on_remove = (sel.on_remove ? sel.on_remove.trimEnd() + '\n' : '') + code;
      PFS.save(); window.renderSpiritsView(root);
    });
    const copyBtn = document.getElementById('spv-copy-code');
    if (copyBtn) copyBtn.onclick = () => {
      navigator.clipboard && navigator.clipboard.writeText(buildSpiritCode(sel) + '\n\n' + buildSpiritYml(sel));
      PFS.toast(isEn ? 'Spirit code copied!' : 'Codice spirito copiato!', 'ok');
    };
  };
})();
