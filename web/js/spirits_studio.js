/* Pax Ferrea Studio — Dedicated National Spirits Studio (v6.6.0)
 * Create, edit, localize, pick GFX icons, build visual modifiers, rules & live Clausewitz/.yml previews.
 */
(function () {
  const MOD_CATS = [
    { id: 'all',        it: 'Tutti',         en: 'All' },
    { id: 'politics',   it: 'Politica',      en: 'Politics' },
    { id: 'economy',    it: 'Economia',      en: 'Economy' },
    { id: 'research',   it: 'Ricerca',       en: 'Research' },
    { id: 'army',       it: 'Esercito',      en: 'Army' },
    { id: 'air_navy',   it: 'Aria & Marina', en: 'Air & Navy' },
    { id: 'diplomacy',  it: 'Diplomazia',    en: 'Diplomacy' },
    { id: 'occupation', it: 'Occupazione',   en: 'Occupation' }
  ];

  const MODIFIERS = [
    // Politics
    { k: 'political_power_gain',                cat: 'politics',   fmt: 'flat', it: 'Potere Politico giornaliero',      en: 'Daily Political Power Gain',     def: '0.15' },
    { k: 'political_power_factor',              cat: 'politics',   fmt: 'pct',  it: 'Potere Politico',                  en: 'Political Power Factor',         def: '0.10' },
    { k: 'stability_factor',                    cat: 'politics',   fmt: 'pct',  it: 'Stabilità',                        en: 'Stability Factor',               def: '0.05' },
    { k: 'stability_weekly',                    cat: 'politics',   fmt: 'pct',  it: 'Stabilità settimanale',            en: 'Weekly Stability',               def: '0.005' },
    { k: 'war_support_factor',                  cat: 'politics',   fmt: 'pct',  it: 'Supporto Bellico',                 en: 'War Support Factor',             def: '0.05' },
    { k: 'war_support_weekly',                  cat: 'politics',   fmt: 'pct',  it: 'Supporto Bellico settimanale',     en: 'Weekly War Support',             def: '0.005' },
    { k: 'drift_defence_factor',                cat: 'politics',   fmt: 'pct',  it: 'Difesa Derive Ideologiche',        en: 'Ideology Drift Defense',         def: '0.25' },
    { k: 'surrender_limit',                     cat: 'politics',   fmt: 'pct',  it: 'Limite di Resa',                   en: 'Surrender Limit',                def: '0.10' },
    // Economy
    { k: 'consumer_goods_factor',               cat: 'economy',    fmt: 'pct',  goodIfNeg: true, it: 'Beni di Consumo',         en: 'Consumer Goods Factor',          def: '-0.05' },
    { k: 'production_factory_max_efficiency_factor', cat: 'economy', fmt: 'pct', it: 'Efficienza Prod. Max',            en: 'Production Efficiency Cap',      def: '0.10' },
    { k: 'production_factory_efficiency_gain_factor', cat: 'economy', fmt: 'pct', it: 'Crescita Efficienza',           en: 'Production Efficiency Growth',   def: '0.10' },
    { k: 'industrial_capacity_factory',         cat: 'economy',    fmt: 'pct',  it: 'Output Fabbriche Militari',        en: 'Factory Output',                 def: '0.10' },
    { k: 'industrial_capacity_dockyard',        cat: 'economy',    fmt: 'pct',  it: 'Output Cantieri Navali',           en: 'Dockyard Output',                def: '0.10' },
    { k: 'production_speed_buildings_factor',   cat: 'economy',    fmt: 'pct',  it: 'Velocità Costruzione',             en: 'Construction Speed',             def: '0.10' },
    { k: 'production_speed_industrial_complex_factor', cat: 'economy', fmt: 'pct', it: 'Costruzione Civili',            en: 'Civ Factory Build Speed',        def: '0.10' },
    { k: 'production_speed_arms_factory_factor', cat: 'economy',   fmt: 'pct',  it: 'Costruzione Militari',             en: 'Mil Factory Build Speed',        def: '0.10' },
    { k: 'production_speed_dockyard_factor',    cat: 'economy',    fmt: 'pct',  it: 'Costruzione Cantieri',             en: 'Dockyard Build Speed',           def: '0.10' },
    { k: 'production_speed_infrastructure_factor', cat: 'economy', fmt: 'pct',  it: 'Costruzione Infrastrutture',       en: 'Infrastructure Build Speed',     def: '0.15' },
    { k: 'local_resources_factor',              cat: 'economy',    fmt: 'pct',  it: 'Risorse Locali',                   en: 'Resource Gain Efficiency',       def: '0.10' },
    { k: 'fuel_gain_factor',                    cat: 'economy',    fmt: 'pct',  it: 'Guadagno Carburante',              en: 'Fuel Gain',                      def: '0.10' },
    { k: 'global_building_slots_factor',        cat: 'economy',    fmt: 'pct',  it: 'Slot Costruzione Globali',         en: 'Max Factories in State',         def: '0.10' },
    // Research
    { k: 'research_speed_factor',               cat: 'research',   fmt: 'pct',  it: 'Velocità Ricerca',                 en: 'Research Speed',                 def: '0.05' },
    { k: 'land_doctrine_cost_factor',           cat: 'research',   fmt: 'pct',  goodIfNeg: true, it: 'Costo Dottrina Terra',    en: 'Land Doctrine Cost',             def: '-0.10' },
    { k: 'naval_doctrine_cost_factor',          cat: 'research',   fmt: 'pct',  goodIfNeg: true, it: 'Costo Dottrina Mare',     en: 'Naval Doctrine Cost',            def: '-0.10' },
    { k: 'air_doctrine_cost_factor',            cat: 'research',   fmt: 'pct',  goodIfNeg: true, it: 'Costo Dottrina Aria',     en: 'Air Doctrine Cost',              def: '-0.10' },
    // Army
    { k: 'conscription',                        cat: 'army',       fmt: 'pct',  it: 'Popolazione Reclutabile',          en: 'Recruitable Population',         def: '0.01' },
    { k: 'conscription_factor',                 cat: 'army',       fmt: 'pct',  it: 'Fattore Reclutamento',             en: 'Recruitable Pop Factor',         def: '0.10' },
    { k: 'army_org_factor',                     cat: 'army',       fmt: 'pct',  it: 'Organizzazione Esercito',          en: 'Army Organization',              def: '0.05' },
    { k: 'army_morale_factor',                  cat: 'army',       fmt: 'pct',  it: 'Recupero Esercito',                en: 'Division Recovery Rate',         def: '0.10' },
    { k: 'army_attack_factor',                  cat: 'army',       fmt: 'pct',  it: 'Attacco Divisioni',                en: 'Division Attack',                def: '0.05' },
    { k: 'army_defence_factor',                 cat: 'army',       fmt: 'pct',  it: 'Difesa Divisioni',                 en: 'Division Defense',               def: '0.05' },
    { k: 'army_core_attack_factor',             cat: 'army',       fmt: 'pct',  it: 'Attacco su Core',                  en: 'Core Territory Attack',          def: '0.10' },
    { k: 'army_core_defence_factor',            cat: 'army',       fmt: 'pct',  it: 'Difesa su Core',                   en: 'Core Territory Defense',         def: '0.10' },
    { k: 'army_speed_factor',                   cat: 'army',       fmt: 'pct',  it: 'Velocità Divisioni',               en: 'Division Speed',                 def: '0.05' },
    { k: 'breakthrough_factor',                 cat: 'army',       fmt: 'pct',  it: 'Sfondamento (Breakthrough)',       en: 'Breakthrough',                   def: '0.05' },
    { k: 'planning_speed',                      cat: 'army',       fmt: 'pct',  it: 'Velocità Pianificazione',          en: 'Planning Speed',                 def: '0.15' },
    { k: 'max_planning',                        cat: 'army',       fmt: 'pct',  it: 'Pianificazione Max',               en: 'Max Planning',                   def: '0.10' },
    { k: 'max_dig_in',                          cat: 'army',       fmt: 'flat', it: 'Trinceramento Max',                en: 'Max Entrenchment',               def: '2' },
    { k: 'supply_consumption_factor',           cat: 'army',       fmt: 'pct',  goodIfNeg: true, it: 'Consumo Rifornimenti',    en: 'Supply Consumption',             def: '-0.10' },
    { k: 'training_time_factor',                cat: 'army',       fmt: 'pct',  goodIfNeg: true, it: 'Tempo Addestramento',     en: 'Training Time',                  def: '-0.10' },
    { k: 'attrition',                           cat: 'army',       fmt: 'pct',  goodIfNeg: true, it: 'Logoramento (Attrition)', en: 'Attrition',                      def: '-0.10' },
    { k: 'experience_gain_army_factor',         cat: 'army',       fmt: 'pct',  it: 'Guadagno XP Esercito',             en: 'Army XP Gain',                   def: '0.15' },
    { k: 'command_power_gain',                  cat: 'army',       fmt: 'flat', it: 'Command Power giornaliero',        en: 'Daily Command Power Gain',       def: '0.25' },
    // Air & Navy
    { k: 'air_attack_factor',                   cat: 'air_navy',   fmt: 'pct',  it: 'Attacco Aereo',                    en: 'Air Attack',                     def: '0.05' },
    { k: 'air_defence_factor',                  cat: 'air_navy',   fmt: 'pct',  it: 'Difesa Aerea',                     en: 'Air Defense',                    def: '0.05' },
    { k: 'air_ace_generation_chance_factor',    cat: 'air_navy',   fmt: 'pct',  it: 'Probabilità Assi Aerei',           en: 'Ace Generation Chance',          def: '0.15' },
    { k: 'experience_gain_air_factor',          cat: 'air_navy',   fmt: 'pct',  it: 'Guadagno XP Aviazione',            en: 'Air XP Gain',                    def: '0.15' },
    { k: 'naval_damage_factor',                 cat: 'air_navy',   fmt: 'pct',  it: 'Danno Navale',                     en: 'Naval Damage',                   def: '0.05' },
    { k: 'naval_defense_factor',                cat: 'air_navy',   fmt: 'pct',  it: 'Difesa Navale',                    en: 'Naval Defense',                  def: '0.05' },
    { k: 'convoy_escort_efficiency',            cat: 'air_navy',   fmt: 'pct',  it: 'Efficienza Scorta Convogli',       en: 'Convoy Escort Efficiency',       def: '0.15' },
    { k: 'experience_gain_navy_factor',         cat: 'air_navy',   fmt: 'pct',  it: 'Guadagno XP Marina',               en: 'Navy XP Gain',                   def: '0.15' },
    // Diplomacy
    { k: 'justify_war_goal_time',               cat: 'diplomacy',  fmt: 'pct',  goodIfNeg: true, it: 'Tempo Giustificazione Guerra', en: 'Justify War Goal Time',     def: '-0.25' },
    { k: 'guarantee_cost',                      cat: 'diplomacy',  fmt: 'pct',  goodIfNeg: true, it: 'Costo Garanzia',               en: 'Guarantee Cost',            def: '-0.25' },
    { k: 'send_volunteer_size',                 cat: 'diplomacy',  fmt: 'flat', it: 'Max Divisioni Volontarie',         en: 'Volunteer Divisions',            def: '2' },
    { k: 'trade_opinion_factor',                cat: 'diplomacy',  fmt: 'pct',  it: 'Opinione Commerciale',             en: 'Trade Deal Opinion',             def: '0.25' },
    { k: 'opinion_gain_monthly_factor',         cat: 'diplomacy',  fmt: 'pct',  it: 'Miglioramento Relazioni',          en: 'Improve Relations Speed',        def: '0.20' },
    { k: 'generate_wargoal_tension',            cat: 'diplomacy',  fmt: 'pct',  goodIfNeg: true, it: 'Tensione per Wargoal',         en: 'Wargoal Tension Limit',     def: '-0.15' },
    // Occupation
    { k: 'resistance_growth',                   cat: 'occupation', fmt: 'pct',  goodIfNeg: true, it: 'Crescita Resistenza',          en: 'Resistance Growth',         def: '-0.10' },
    { k: 'compliance_gain',                     cat: 'occupation', fmt: 'pct',  it: 'Crescita Compliance',              en: 'Compliance Growth',              def: '0.02' },
    { k: 'required_garrison_factor',            cat: 'occupation', fmt: 'pct',  goodIfNeg: true, it: 'Guarnigione Richiesta',        en: 'Required Garrisons',        def: '-0.15' },
    { k: 'non_core_manpower',                   cat: 'occupation', fmt: 'pct',  it: 'Manpower da Non-Core',             en: 'Non-Core Manpower',              def: '0.02' }
  ];

  let _modCat = 'all';
  let _modQ = '';

  function formatModDisplay(m, isEn) {
    const def = MODIFIERS.find(x => x.k === m.k);
    const num = parseFloat(m.v);
    const label = def ? (isEn ? def.en : def.it) : m.k;
    if (isNaN(num)) return { text: `${label}: ${m.v}`, good: true };
    const isGood = def && def.goodIfNeg ? (num <= 0) : (num >= 0);
    const sign = num > 0 ? '+' : '';
    const valStr = (def && def.fmt === 'pct') ? `${sign}${(num * 100).toFixed(1)}%` : `${sign}${m.v}`;
    return { text: `${label}: ${valStr}`, good: isGood };
  }

  const RULES = [
    { k: 'can_create_factions',  ico: 'users',  it: 'Può creare fazioni',          en: 'Can create factions',      descIt: 'Permette alla nazione di fondare nuove alleanze.',               descEn: 'Allows creating new alliances.' },
    { k: 'can_join_factions',    ico: 'globe',  it: 'Può entrare in fazioni',      en: 'Can join factions',        descIt: 'Permette di accettare inviti in fazioni esistenti.',             descEn: 'Allows joining existing alliances.' },
    { k: 'can_send_volunteers',  ico: 'swords', it: 'Può inviare volontari',       en: 'Can send volunteers',      descIt: 'Abilita l\'invio di divisioni volontarie in guerre altrui.',     descEn: 'Allows sending volunteer divisions abroad.' },
    { k: 'can_puppet',           ico: 'crown',  it: 'Può creare puppet',           en: 'Can puppet nations',       descIt: 'Consente di sottomettere nazioni come stati fantoccio.',         descEn: 'Allows puppeting other nations.' },
    { k: 'can_not_declare_war',  ico: 'shield', it: 'Non può dichiarare guerra',   en: 'Cannot declare war',       descIt: 'Blocca completamente la dichiarazione di guerra.',               descEn: 'Prevents declaring war.' },
    { k: 'can_force_government', ico: 'flag',   it: 'Può imporre il governo',      en: 'Can force government',     descIt: 'Permette di cambiare ideologia a una nazione nella pace.',       descEn: 'Allows forcing ideology in peace deals.' },
    { k: 'can_lower_tension',    ico: 'scale',  it: 'Può abbassare la tensione',   en: 'Can lower world tension',  descIt: 'Permette di ridurre la tensione mondiale con le garanzie.',      descEn: 'Allows lowering world tension.' }
  ];

  const COND_PRESETS = [
    { code: 'has_war = yes',                 it: 'Solo in Guerra',          en: 'Only at War' },
    { code: 'has_war = no',                  it: 'Solo in Pace',            en: 'Only at Peace' },
    { code: 'is_in_faction = yes',           it: 'È in una Fazione',        en: 'In a Faction' },
    { code: 'is_in_faction = no',            it: 'Non è in Fazione',        en: 'Not in a Faction' },
    { code: 'is_subject = no',               it: 'Nazione Indipendente',    en: 'Independent Nation' },
    { code: 'has_government = democratic',   it: 'Governo Democratico',     en: 'Democratic Gov.' },
    { code: 'has_government = communism',    it: 'Governo Comunista',       en: 'Communist Gov.' },
    { code: 'has_government = fascism',      it: 'Governo Fascista',        en: 'Fascist Gov.' },
    { code: 'has_government = neutrality',   it: 'Governo Neutrale',        en: 'Neutral Gov.' }
  ];

  function parseRuleMap(raw) {
    const map = {};
    String(raw || '').split('\n').forEach(l => {
      const m = l.trim().match(/^([A-Za-z0-9_]+)\s*=\s*(yes|no)$/i);
      if (m) map[m[1]] = m[2].toLowerCase();
    });
    return map;
  }
  function serializeRuleMap(map) {
    return Object.keys(map).filter(k => map[k] === 'yes' || map[k] === 'no').map(k => `${k} = ${map[k]}`).join('\n');
  }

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
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:4px;flex-wrap:wrap">
            <h3 style="margin:0">${ic('sparkles', 15)} ${isEn ? 'National Spirits' : 'Spiriti Nazionali'} (${spirits.length})</h3>
            <div style="display:flex;gap:4px">
              <button class="btn btn-sm" id="spv-imp-file" title="${isEn ? 'Import a single ideas .txt file from PC' : 'Importa un singolo file .txt degli spiriti dal PC'}">${ic('upload', 12)} .txt</button>
              <button class="btn btn-accent btn-sm" id="spv-add">${ic('plus', 13)} ${isEn ? 'New' : 'Nuovo'}</button>
            </div>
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
                    ${modRows.map(m => { const fm = formatModDisplay(m, isEn); return `<span class="pill" style="font-size:0.72rem;background:rgba(255,255,255,0.05);border:1px solid ${fm.good?'#4cd090':'#e86666'};color:${fm.good?'#6ee7a8':'#ff9c9c'}">${PFS.escapeHtml(fm.text)}</span>`; }).join('') || `<span style="font-size:0.72rem;color:var(--text-dim)">${isEn ? 'No modifiers added yet.' : 'Nessun modificatore aggiunto.'}</span>`}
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
                <div class="field">
                  <label>${isEn ? 'Icon Sprite (picture)' : 'Icona Sprite (picture)'}</label>
                  <div style="display:flex;gap:8px">
                    <input id="spv-pic" type="text" value="${PFS.escapeHtml(sel.picture || '')}" style="flex:1">
                    <button class="btn btn-sm btn-accent" id="spv-pick-gfx">${ic('image', 13)} ${isEn ? 'Pick GFX' : 'Scegli GFX'}</button>
                  </div>
                </div>
                <div class="grid-2" style="margin-bottom:8px">
                  <div class="field">
                    <label>${isEn ? 'Removal Cost (how to remove it)' : 'Costo di Rimozione (come si toglie)'}</label>
                    <div class="seg-control" style="margin-bottom:4px">
                      <button type="button" class="spv-cost-preset ${sel.removal_cost===-1?'active':''}" data-c="-1">${isEn ? 'Permanent (-1)' : 'Permanente (-1)'}</button>
                      <button type="button" class="spv-cost-preset ${sel.removal_cost===150?'active':''}" data-c="150">150 PP</button>
                      <button type="button" class="spv-cost-preset ${sel.removal_cost!==-1&&sel.removal_cost!==150?'active':''}" data-c="custom">${isEn ? 'Custom' : 'Altro'}</button>
                    </div>
                    <input id="spv-cost" type="number" value="${sel.removal_cost != null ? sel.removal_cost : -1}">
                    <small style="font-size:0.68rem;color:var(--text-dim)">${isEn ? '-1 means the player cannot click to remove it; it only changes via Focus, Event, or Decision.' : '-1 significa che il giocatore non può toglierlo cliccando: cambia solo con Focus, Eventi o Decisioni.'}</small>
                  </div>
                  <div class="field">
                    <label>${isEn ? 'Active at Game Start?' : 'Attivo a Inizio Partita?'}</label>
                    <label style="display:flex;align-items:center;gap:8px;font-size:0.82rem;padding:9px 10px;border-radius:6px;background:var(--bg-0);border:1px solid var(--border);cursor:pointer">
                      <input id="spv-start" type="checkbox" ${sel.activeAtStart?'checked':''}>
                      <span>${isEn ? 'Yes, active from 1936 (add_ideas)' : 'Sì, attivo dal 1936 (add_ideas)'}</span>
                    </label>
                    <small style="font-size:0.68rem;color:var(--text-dim)">${isEn ? 'Uncheck if this spirit should only be unlocked later by a Focus, Event, or Decision.' : 'Deseleziona se questo spirito va sbloccato più avanti tramite Focus, Evento o Decisione.'}</small>
                  </div>
                </div>
                <div class="field">
                  <label>${isEn ? 'Localized Description (.yml)' : 'Descrizione Localizzata (.yml)'}</label>
                  <textarea id="spv-desc" rows="3">${PFS.escapeHtml(sel.desc || '')}</textarea>
                </div>
              ` : _tab === 'mods' ? `
                <div style="background:rgba(212,175,99,0.08);border:1px solid rgba(212,175,99,0.3);border-radius:8px;padding:7px 10px;margin-bottom:10px;font-size:0.74rem;color:var(--text-muted)">
                  ${isEn ? 'Tip: Values like <strong>0.10</strong> mean <strong>+10.0%</strong>. For costs like <em>Consumer Goods</em> or <em>Attrition</em>, negative values (e.g. <strong>-0.05</strong>) are <strong>positive</strong> (green in-game)!' : 'Suggerimento: valori come <strong>0.10</strong> significano <strong>+10.0%</strong>. Per costi come <em>Beni di Consumo</em> o <em>Logoramento</em>, i valori negativi (es. <strong>-0.05</strong>) sono <strong>positivi</strong> (verdi in gioco)!'}
                </div>
                <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px">
                  ${MOD_CATS.map(c => `<button class="subtab ${_modCat===c.id?'active':''}" data-mc="${c.id}" style="padding:3px 9px;font-size:0.72rem">${isEn ? c.en : c.it}</button>`).join('')}
                </div>
                <div class="field">
                  <label>${isEn ? 'Add HOI4 Modifier (60+ categorized, zero code)' : 'Aggiungi Modificatore HOI4 (60+ per categoria, zero codice)'}</label>
                  <div style="display:flex;gap:6px;flex-wrap:wrap">
                    <input id="spv-mod-q" type="text" value="${PFS.escapeHtml(_modQ)}" placeholder="${isEn ? 'Search...' : 'Filtra...'}" style="width:130px">
                    <select id="spv-mod-k" style="flex:2;min-width:200px">
                      ${MODIFIERS.filter(m => (_modCat === 'all' || m.cat === _modCat) && (!_modQ || m.it.toLowerCase().includes(_modQ.toLowerCase()) || m.en.toLowerCase().includes(_modQ.toLowerCase()) || m.k.toLowerCase().includes(_modQ.toLowerCase()))).map(m => `<option value="${m.k}" data-def="${m.def}">${PFS.escapeHtml(isEn ? m.en : m.it)} (${m.k})</option>`).join('')}
                    </select>
                    <input id="spv-mod-v" type="text" value="0.10" style="width:90px">
                    <button class="btn btn-accent btn-sm" id="spv-mod-add">${ic('plus', 13)} ${isEn ? 'Add' : 'Aggiungi'}</button>
                  </div>
                </div>
                <div style="display:flex;flex-direction:column;gap:5px;margin:10px 0">
                  ${modRows.map((m, mi) => { const fm = formatModDisplay(m, isEn); return `
                    <div style="display:flex;align-items:center;gap:8px;padding:6px 9px;border-radius:6px;background:var(--bg-0);border:1px solid var(--border)">
                      <span style="flex:1;font-size:0.8rem"><strong>${PFS.escapeHtml(fm.text)}</strong> <code style="font-size:0.68rem;color:var(--text-dim)">${PFS.escapeHtml(m.k)}</code></span>
                      <span class="pill" style="font-size:0.7rem;border-color:${fm.good?'#4cd090':'#e86666'};color:${fm.good?'#6ee7a8':'#ff9c9c'}">${PFS.escapeHtml(m.v)}</span>
                      <button class="icon-btn spv-mod-rm" data-mi="${mi}" style="width:24px;height:24px">${ic('close', 12)}</button>
                    </div>`; }).join('') || `<p style="color:var(--text-dim);font-size:0.8rem">${isEn ? 'No modifiers yet.' : 'Nessun modificatore ancora.'}</p>`}
                </div>
                <div class="field"><label>${isEn ? 'Editable Raw modifier = { ... }' : 'Blocco modificabile modifier = { ... }'}</label><textarea id="spv-mods-raw" rows="4">${PFS.escapeHtml(sel.modifiers || '')}</textarea></div>
              ` : _tab === 'adv' ? (() => {
                const rMap = parseRuleMap(sel.rule);
                return `
                <div class="spirit-hint-box">
                  ${ic('info', 13)} ${isEn ? 'Use the visual switches below to control what this nation can and cannot do diplomatically, when the spirit stays active, and what happens when it is added or removed.' : 'Usa gli interruttori visuali qui sotto per decidere <strong>cosa la nazione può o non può fare</strong>, <strong>quando lo spirito è attivo</strong> e <strong>cosa succede quando viene aggiunto o rimosso</strong>.'}
                </div>
                <h4 style="margin:0 0 8px;color:var(--accent-2);font-size:0.86rem">${ic('shield', 14)} ${isEn ? 'Diplomatic Permissions (rule)' : 'Permessi Diplomatici (Regole)'}</h4>
                <div style="margin-bottom:12px">
                  ${RULES.map(r => {
                    const st = rMap[r.k] || '';
                    return `
                      <div class="spirit-rule-card">
                        <span class="quick-mod-ico" style="width:32px;height:32px">${ic(r.ico, 15)}</span>
                        <div class="sr-meta">
                          <strong>${PFS.escapeHtml(isEn ? r.en : r.it)}</strong>
                          <small>${PFS.escapeHtml(isEn ? r.descEn : r.descIt)}</small>
                        </div>
                        <div class="spirit-tri-seg" data-rk="${r.k}">
                          <button type="button" data-rv="" class="${st===''?'active-na':''}">—</button>
                          <button type="button" data-rv="yes" class="${st==='yes'?'active-yes':''}">✓ ${isEn ? 'Yes' : 'Sì'}</button>
                          <button type="button" data-rv="no" class="${st==='no'?'active-no':''}">✕ No</button>
                        </div>
                      </div>`;
                  }).join('')}
                </div>
                <div class="grid-2" style="margin-bottom:12px">
                  <div class="card" style="padding:10px">
                    <strong style="font-size:0.8rem;color:var(--accent-2)">${ic('check', 13)} ${isEn ? 'Stay Active When (available)' : 'Attivo solo se (available)'}</strong>
                    <div style="font-size:0.7rem;color:var(--text-dim);margin:2px 0 6px">${isEn ? 'Click a chip to add a condition:' : 'Clicca per aggiungere una condizione:'}</div>
                    <div style="display:flex;flex-wrap:wrap;gap:4px">
                      ${COND_PRESETS.map(c => {
                        const isOn = String(sel.available || '').includes(c.code);
                        return `<button type="button" class="btn btn-sm spv-cond-add ${isOn?'btn-accent':''}" data-tgt="available" data-code="${PFS.escapeHtml(c.code)}" style="padding:2px 7px;font-size:0.68rem">${isOn?'✓ ':'+ '}${PFS.escapeHtml(isEn ? c.en : c.it)}</button>`;
                      }).join('')}
                    </div>
                  </div>
                  <div class="card" style="padding:10px">
                    <strong style="font-size:0.8rem;color:var(--accent-2)">${ic('close', 13)} ${isEn ? 'Auto-Remove When (cancel)' : 'Si rimuove automaticamente se (cancel)'}</strong>
                    <div style="font-size:0.7rem;color:var(--text-dim);margin:2px 0 6px">${isEn ? 'Click to toggle a cancel trigger:' : 'Clicca per attivare/togliere una condizione:'}</div>
                    <div style="display:flex;flex-wrap:wrap;gap:4px">
                      ${COND_PRESETS.map(c => {
                        const isOn = String(sel.cancel || '').includes(c.code);
                        return `<button type="button" class="btn btn-sm spv-cond-add ${isOn?'btn-danger':''}" data-tgt="cancel" data-code="${PFS.escapeHtml(c.code)}" style="padding:2px 7px;font-size:0.68rem">${isOn?'✓ ':'+ '}${PFS.escapeHtml(isEn ? c.en : c.it)}</button>`;
                      }).join('')}
                    </div>
                  </div>
                </div>
                <div class="grid-2" style="margin-bottom:10px">
                  <div class="card" style="padding:10px">
                    <strong style="font-size:0.8rem;color:var(--accent-2)">${ic('play', 13)} ${isEn ? 'When Spirit is Added (on_add)' : 'Quando viene Aggiunto (on_add)'}</strong>
                    <div style="font-size:0.7rem;color:var(--text-dim);margin:2px 0 6px">${isEn ? 'Runs once the moment this spirit activates.' : 'Eseguito una sola volta appena lo spirito si attiva.'}</div>
                    <button type="button" class="btn btn-sm btn-accent" id="spv-onadd-fx" style="width:100%">${ic('sparkles', 12)} ${isEn ? 'Pick from Effect Catalog (50+)' : 'Scegli dal Catalogo Effetti (50+)'}</button>
                  </div>
                  <div class="card" style="padding:10px">
                    <strong style="font-size:0.8rem;color:var(--accent-2)">${ic('trash', 13)} ${isEn ? 'When Spirit is Removed (on_remove)' : 'Quando viene Rimosso (on_remove)'}</strong>
                    <div style="font-size:0.7rem;color:var(--text-dim);margin:2px 0 6px">${isEn ? 'Runs once when this spirit disappears.' : 'Eseguito una sola volta quando lo spirito sparisce.'}</div>
                    <button type="button" class="btn btn-sm btn-accent" id="spv-onrm-fx" style="width:100%">${ic('sparkles', 12)} ${isEn ? 'Pick from Effect Catalog (50+)' : 'Scegli dal Catalogo Effetti (50+)'}</button>
                  </div>
                </div>
                <details style="border:1px solid var(--border);border-radius:8px;padding:8px">
                  <summary style="cursor:pointer;font-size:0.78rem;font-weight:700;color:var(--text-muted)">${ic('code', 13)} ${isEn ? 'Edit Raw Trigger / Rule Code (Advanced)' : 'Modifica Codice Trigger / Regole (Avanzato)'}</summary>
                  <div class="field" style="margin-top:8px"><label>rule = { ... }</label><textarea id="spv-rule" rows="2">${PFS.escapeHtml(sel.rule || '')}</textarea></div>
                  <div class="grid-2">
                    <div class="field"><label>allowed = { ... }</label><textarea id="spv-allowed" rows="2">${PFS.escapeHtml(sel.allowed || '')}</textarea></div>
                    <div class="field"><label>available = { ... }</label><textarea id="spv-avail" rows="2">${PFS.escapeHtml(sel.available || '')}</textarea></div>
                  </div>
                  <div class="field"><label>cancel = { ... }</label><textarea id="spv-cancel" rows="2">${PFS.escapeHtml(sel.cancel || '')}</textarea></div>
                  <div class="grid-2">
                    <div class="field"><label>on_add = { ... }</label><textarea id="spv-onadd" rows="2">${PFS.escapeHtml(sel.on_add || '')}</textarea></div>
                    <div class="field"><label>on_remove = { ... }</label><textarea id="spv-onrm" rows="2">${PFS.escapeHtml(sel.on_remove || '')}</textarea></div>
                  </div>
                </details>`;
              })() : `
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
    root.querySelectorAll('[data-mc]').forEach(b => b.onclick = () => { _modCat = b.dataset.mc; window.renderSpiritsView(root); });
    const mqEl = document.getElementById('spv-mod-q');
    if (mqEl) mqEl.oninput = () => {
      const pos = mqEl.selectionStart || 0;
      _modQ = mqEl.value;
      window.renderSpiritsView(root);
      const f = document.getElementById('spv-mod-q');
      if (f) { f.focus(); try { f.setSelectionRange(pos, pos); } catch (_) {} }
    };
    const qEl = document.getElementById('spv-q');
    if (qEl) qEl.oninput = () => {
      const pos = qEl.selectionStart || 0;
      _q = qEl.value;
      window.renderSpiritsView(root);
      const f = document.getElementById('spv-q');
      if (f) { f.focus(); try { f.setSelectionRange(pos, pos); } catch (_) {} }
    };

    const impSpBtn = document.getElementById('spv-imp-file');
    if (impSpBtn) impSpBtn.onclick = () => {
      if (PFS.pickSingleFileFromPc) PFS.pickSingleFileFromPc('.txt', f => PFS.importSingleFile && PFS.importSingleFile(f));
    };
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

    root.querySelectorAll('.spv-cost-preset').forEach(b => b.onclick = () => {
      if (b.dataset.c === 'custom') { document.getElementById('spv-cost').focus(); return; }
      sel.removal_cost = parseInt(b.dataset.c, 10);
      PFS.save(); window.renderSpiritsView(root);
    });
    root.querySelectorAll('.spirit-tri-seg button').forEach(b => b.onclick = () => {
      const rk = b.parentNode.dataset.rk;
      const rv = b.dataset.rv;
      const map = parseRuleMap(sel.rule);
      if (!rv) delete map[rk]; else map[rk] = rv;
      sel.rule = serializeRuleMap(map);
      PFS.save(); window.renderSpiritsView(root);
    });
    root.querySelectorAll('.spv-cond-add').forEach(b => b.onclick = () => {
      const tgt = b.dataset.tgt;
      const code = b.dataset.code;
      const lines = String(sel[tgt] || '').split('\n').map(l => l.trim()).filter(Boolean);
      const idx = lines.indexOf(code);
      if (idx >= 0) lines.splice(idx, 1);
      else lines.push(code);
      sel[tgt] = lines.join('\n');
      PFS.save();
      window.renderSpiritsView(root);
    });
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
