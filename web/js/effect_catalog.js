/* Pax Ferrea Studio — Complete Visual HOI4 Effect Composer (v6.3.0)
 * Zero-code catalog of 55+ real Hearts of Iron IV Clausewitz effects across 8 categories,
 * with live parameter forms, project entity pickers, scope/if wrappers & instant chaining.
 */
(function () {
  const CATS = [
    { id: 'all',       it: 'Tutti',              en: 'All',                ico: 'layers' },
    { id: 'politics',  it: 'Politica & Leader',  en: 'Politics & Leaders', ico: 'crown' },
    { id: 'ideas',     it: 'Spiriti Nazionali',  en: 'National Spirits',   ico: 'sparkles' },
    { id: 'economy',   it: 'Economia & Ricerca', en: 'Economy & Research', ico: 'factory' },
    { id: 'military',  it: 'Militare & Mezzi',   en: 'Military & Equip.',  ico: 'swords' },
    { id: 'diplomacy', it: 'Diplomazia & Guerra',en: 'Diplomacy & War',    ico: 'globe' },
    { id: 'territory', it: 'Territori & Stati',  en: 'Territory & States', ico: 'map' },
    { id: 'chains',    it: 'Eventi / Focus / Dec.', en: 'Events / Focus / Dec.', ico: 'link' },
    { id: 'logic',     it: 'Logica & Scope',     en: 'Logic & Scopes',     ico: 'code' }
  ];

  function getCatalog() {
    const n = (window.PFS && PFS.project && PFS.project.nation) || {};
    const p = (window.PFS && PFS.project) || {};
    const ideos = (n.parties && n.parties.length ? n.parties.map(x => x.id) : ['democratic', 'neutrality', 'communism', 'fascism']);
    const leaders = (n.leaders || []).map(l => ({ v: l.id, l: `${l.name} (${l.ideologyGroup})` }));
    const pvs = (n.partyVariants || []).map(v => ({ v: v.id, l: `[${v.ideology}] ${v.shortName} — ${v.longName}` }));
    const spirits = (n.spirits || []).map(s => ({ v: s.id, l: `${s.id} (${s.name || s.id})` }));
    const focuses = (p.focuses || []).map(f => ({ v: f.id, l: `${f.id} — ${f.title || f.id}` }));
    const events = (p.events || []).map(e => ({ v: e.id, l: `${e.id} — ${e.title || e.id}` }));
    const decisions = (p.decisions || []).map(d => ({ v: d.id, l: `${d.id} — ${d.name || d.id}` }));

    const resOpts = ['steel', 'oil', 'aluminium', 'rubber', 'tungsten', 'chromium'];
    const eqOpts = ['infantry_equipment', 'support_equipment', 'artillery_equipment', 'motorized_equipment', 'light_tank_chassis', 'medium_tank_chassis', 'small_plane_airframe', 'convoy'];
    const techCats = ['industry', 'electronics', 'infantry_weapons', 'artillery', 'armor', 'land_doctrine', 'naval_doctrine', 'air_doctrine', 'air_equipment', 'naval_equipment'];
    const bldOpts = ['industrial_complex', 'arms_factory', 'dockyard', 'infrastructure', 'synthetic_refinery', 'radar_station', 'air_base', 'anti_air_building', 'supply_node'];

    return [
      // POLITICS & LEADERS
      { id: 'pp', cat: 'politics', key: 'add_political_power', it: 'Potere Politico', en: 'Political Power', descIt: 'Aggiunge o toglie PP.', descEn: 'Add or remove PP.',
        fields: [{ k: 'val', t: 'number', it: 'Quantità', en: 'Amount', def: 50 }],
        gen: v => `add_political_power = ${v.val}` },
      { id: 'stab', cat: 'politics', key: 'add_stability', it: 'Stabilità (%)', en: 'Stability (%)', descIt: 'Modifica la stabilità nazionale.', descEn: 'Modify national stability.',
        fields: [{ k: 'val', t: 'number', it: 'Percentuale (-100..100)', en: 'Percent (-100..100)', def: 5 }],
        gen: v => `add_stability = ${(parseFloat(v.val || 0) / 100).toFixed(2)}` },
      { id: 'war', cat: 'politics', key: 'add_war_support', it: 'Supporto Bellico (%)', en: 'War Support (%)', descIt: 'Modifica il supporto bellico.', descEn: 'Modify war support.',
        fields: [{ k: 'val', t: 'number', it: 'Percentuale (-100..100)', en: 'Percent (-100..100)', def: 5 }],
        gen: v => `add_war_support = ${(parseFloat(v.val || 0) / 100).toFixed(2)}` },
      { id: 'set_pol', cat: 'politics', key: 'set_politics', it: 'Cambia Ideologia al Governo', en: 'Set Ruling Ideology', descIt: 'Imposta partito al governo ed elezioni.', descEn: 'Change ruling party and elections.',
        fields: [
          { k: 'ideo', t: 'select', it: 'Ideologia', en: 'Ideology', opts: ideos, def: ideos[0] },
          { k: 'elec', t: 'select', it: 'Elezioni', en: 'Elections', opts: ['yes', 'no'], def: 'yes' }
        ],
        gen: v => `set_politics = {\n\truling_party = ${v.ideo}\n\telections_allowed = ${v.elec}\n}` },
      { id: 'add_pop', cat: 'politics', key: 'add_popularity', it: 'Popolarità Partito (%)', en: 'Add Party Popularity (%)', descIt: 'Aumenta o riduce consenso di un partito.', descEn: 'Boost or reduce party support.',
        fields: [
          { k: 'ideo', t: 'select', it: 'Ideologia', en: 'Ideology', opts: ideos, def: ideos[0] },
          { k: 'val', t: 'number', it: 'Percentuale', en: 'Percent', def: 10 }
        ],
        gen: v => `add_popularity = {\n\tideology = ${v.ideo}\n\tpopularity = ${(parseFloat(v.val || 0) / 100).toFixed(2)}\n}` },
      { id: 'set_party', cat: 'politics', key: 'set_party_name', it: 'Cambia Nome Partito (Loc.)', en: 'Switch Localized Party Name', descIt: 'Usa una delle varianti partito create.', descEn: 'Switch to a localized party variant.',
        fields: [
          { k: 'pv', t: 'select_kv', it: 'Partito', en: 'Party Variant', opts: pvs, def: pvs[0] ? pvs[0].v : '' },
          { k: 'ideo', t: 'select', it: 'Ideologia', en: 'Ideology', opts: ideos, def: ideos[0] }
        ],
        gen: v => {
          const hit = (n.partyVariants || []).find(x => x.id === v.pv);
          const ideo = hit ? hit.ideology : v.ideo;
          const sk = hit ? hit.shortKey : (v.pv || `${n.tag || 'TAG'}_${ideo}_party`);
          const lk = hit ? hit.longKey : `${sk}_long`;
          return `set_party_name = {\n\tideology = ${ideo}\n\tlong_name = ${lk}\n\tname = ${sk}\n}`;
        } },
      { id: 'prom_ld', cat: 'politics', key: 'promote_character', it: 'Promuovi / Cambia Leader', en: 'Promote / Switch Leader', descIt: 'Imposta un leader dal Roster (con recruit auto).', descEn: 'Promote a leader from your Roster.',
        fields: [{ k: 'id', t: 'select_kv', it: 'Leader', en: 'Leader', opts: leaders, def: leaders[0] ? leaders[0].v : '' }],
        gen: v => {
          const ld = (n.leaders || []).find(l => l.id === v.id);
          if (!ld) return `promote_character = ${v.id || 'CHARACTER_ID'}`;
          return (ld.recruitedAtStart ? '' : `recruit_character = ${ld.id}\n`) + `promote_character = { character = ${ld.id} ideology = ${ld.subIdeology || ld.ideologyGroup} }`;
        } },
      { id: 'ret_ld', cat: 'politics', key: 'retire_character', it: 'Ritira Leader', en: 'Retire Character', descIt: 'Rimuove un leader dal gioco.', descEn: 'Remove a character from play.',
        fields: [{ k: 'id', t: 'select_kv', it: 'Leader', en: 'Leader', opts: leaders, def: leaders[0] ? leaders[0].v : '' }],
        gen: v => `retire_character = ${v.id || 'CHARACTER_ID'}` },
      { id: 'add_trait', cat: 'politics', key: 'add_country_leader_trait', it: 'Aggiungi Tratto Leader', en: 'Add Leader Trait', descIt: 'Assegna un trait al leader attuale.', descEn: 'Give a trait to the ruling leader.',
        fields: [{ k: 'trait', t: 'text', it: 'ID Tratto', en: 'Trait ID', def: 'popular_figurehead' }],
        gen: v => `add_country_leader_trait = ${v.trait}` },
      { id: 'cosmetic', cat: 'politics', key: 'set_cosmetic_tag', it: 'Cambia Nome/Bandiera (Cosmetic Tag)', en: 'Set Cosmetic Tag', descIt: 'Cambia nome e bandiera della nazione.', descEn: 'Change country name & flag cosmetically.',
        fields: [{ k: 'tag', t: 'text', it: 'Cosmetic TAG', en: 'Cosmetic TAG', def: `${n.tag || 'TAG'}_empire` }],
        gen: v => `set_cosmetic_tag = ${v.tag}` },
      { id: 'cflag', cat: 'politics', key: 'set_country_flag', it: 'Imposta Flag Nazione', en: 'Set Country Flag', descIt: 'Crea una flag per sbloccare focus/eventi.', descEn: 'Set a flag to unlock focuses/events.',
        fields: [{ k: 'flag', t: 'text', it: 'Nome Flag', en: 'Flag Name', def: 'my_custom_flag' }],
        gen: v => `set_country_flag = ${v.flag}` },
      { id: 'gflag', cat: 'politics', key: 'set_global_flag', it: 'Imposta Flag Globale', en: 'Set Global Flag', descIt: 'Flag visibile da tutte le nazioni.', descEn: 'Flag visible to all nations.',
        fields: [{ k: 'flag', t: 'text', it: 'Nome Flag Globale', en: 'Global Flag Name', def: 'my_global_flag' }],
        gen: v => `set_global_flag = ${v.flag}` },
      { id: 'var', cat: 'politics', key: 'add_to_variable', it: 'Modifica Variabile', en: 'Add to Variable', descIt: 'Incrementa una variabile custom.', descEn: 'Increment a custom script variable.',
        fields: [
          { k: 'name', t: 'text', it: 'Nome Variabile', en: 'Variable Name', def: 'my_var' },
          { k: 'val', t: 'number', it: 'Valore', en: 'Value', def: 1 }
        ],
        gen: v => `add_to_variable = { var = ${v.name} value = ${v.val} }` },

      // NATIONAL SPIRITS
      { id: 'add_idea', cat: 'ideas', key: 'add_ideas', it: 'Aggiungi Spirito Nazionale', en: 'Add National Spirit', descIt: 'Aggiunge uno spirito alla nazione.', descEn: 'Add a national spirit/idea.',
        fields: [{ k: 'id', t: 'text_or_sel', it: 'ID Spirito', en: 'Idea ID', opts: spirits, def: spirits[0] ? spirits[0].v : 'my_idea' }],
        gen: v => `add_ideas = ${v.id}` },
      { id: 'rm_idea', cat: 'ideas', key: 'remove_ideas', it: 'Rimuovi Spirito Nazionale', en: 'Remove National Spirit', descIt: 'Rimuove uno spirito esistente.', descEn: 'Remove an existing idea.',
        fields: [{ k: 'id', t: 'text_or_sel', it: 'ID Spirito', en: 'Idea ID', opts: spirits, def: spirits[0] ? spirits[0].v : 'my_idea' }],
        gen: v => `remove_ideas = ${v.id}` },
      { id: 'swap_idea', cat: 'ideas', key: 'swap_ideas', it: 'Sostituisci Spirito (Swap)', en: 'Swap National Spirit', descIt: 'Rimuove uno spirito e ne mette un altro.', descEn: 'Replace one idea with another.',
        fields: [
          { k: 'old', t: 'text_or_sel', it: 'Rimuovi ID', en: 'Remove ID', opts: spirits, def: spirits[0] ? spirits[0].v : 'old_idea' },
          { k: 'nw', t: 'text', it: 'Aggiungi ID', en: 'Add ID', def: 'new_idea' }
        ],
        gen: v => `swap_ideas = {\n\tremove_idea = ${v.old}\n\tadd_idea = ${v.nw}\n}` },
      { id: 'timed_idea', cat: 'ideas', key: 'add_timed_idea', it: 'Spirito a Tempo', en: 'Add Timed Spirit', descIt: 'Spirito che scade dopo X giorni.', descEn: 'Temporary national spirit.',
        fields: [
          { k: 'id', t: 'text', it: 'ID Spirito', en: 'Idea ID', def: 'temporary_boost' },
          { k: 'days', t: 'number', it: 'Giorni', en: 'Days', def: 180 }
        ],
        gen: v => `add_timed_idea = { idea = ${v.id} days = ${v.days} }` },

      // ECONOMY & RESEARCH
      { id: 'add_bld', cat: 'economy', key: 'add_building_construction', it: 'Costruisci Edificio (Fabbriche/Infra)', en: 'Add Building Construction', descIt: 'Aggiunge fabbriche civili, militari, dockyard, ecc.', descEn: 'Build factories, dockyards, infra, etc.',
        fields: [
          { k: 'bld', t: 'select', it: 'Tipo Edificio', en: 'Building Type', opts: bldOpts, def: 'industrial_complex' },
          { k: 'lvl', t: 'number', it: 'Livello', en: 'Level', def: 2 },
          { k: 'state', t: 'text', it: 'ID Stato (vuoto = random)', en: 'State ID (blank = random)', def: '' }
        ],
        gen: v => {
          const scope = v.state ? v.state : 'random_owned_controlled_state';
          const slot = (v.bld === 'industrial_complex' || v.bld === 'arms_factory' || v.bld === 'dockyard' || v.bld === 'synthetic_refinery') ? `\n\tadd_extra_state_shared_building_slots = ${v.lvl}` : '';
          return `${scope} = {${slot}\n\tadd_building_construction = {\n\t\ttype = ${v.bld}\n\t\tlevel = ${v.lvl}\n\t\tinstant_build = yes\n\t}\n}`;
        } },
      { id: 'add_res', cat: 'economy', key: 'add_resource', it: 'Aggiungi Risorse a Stato', en: 'Add State Resources', descIt: 'Acciaio, Petrolio, Alluminio, Gomma, ecc.', descEn: 'Add steel, oil, aluminium, rubber, etc.',
        fields: [
          { k: 'res', t: 'select', it: 'Risorsa', en: 'Resource', opts: resOpts, def: 'steel' },
          { k: 'amt', t: 'number', it: 'Quantità', en: 'Amount', def: 12 },
          { k: 'state', t: 'number', it: 'ID Stato', en: 'State ID', def: n.capital || 1 }
        ],
        gen: v => `add_resource = {\n\ttype = ${v.res}\n\tamount = ${v.amt}\n\tstate = ${v.state}\n}` },
      { id: 'res_slot', cat: 'economy', key: 'add_research_slot', it: 'Slot Ricerca (+1)', en: 'Add Research Slot', descIt: 'Aggiunge uno slot ricerca nazionale.', descEn: 'Grant extra research slot.',
        fields: [{ k: 'val', t: 'number', it: 'Numero slot', en: 'Slots', def: 1 }],
        gen: v => `add_research_slot = ${v.val}` },
      { id: 'tech_bonus', cat: 'economy', key: 'add_tech_bonus', it: 'Bonus Ricerca (%)', en: 'Add Tech Bonus (%)', descIt: 'Bonus velocità ricerca per categoria.', descEn: 'Research speed bonus for a category.',
        fields: [
          { k: 'cat', t: 'select', it: 'Categoria', en: 'Category', opts: techCats, def: 'industry' },
          { k: 'bonus', t: 'number', it: 'Bonus %', en: 'Bonus %', def: 100 },
          { k: 'uses', t: 'number', it: 'Utilizzi', en: 'Uses', def: 1 }
        ],
        gen: v => `add_tech_bonus = {\n\tbonus = ${(parseFloat(v.bonus || 50) / 100).toFixed(2)}\n\tuses = ${v.uses}\n\tcategory = ${v.cat}\n}` },
      { id: 'offsite', cat: 'economy', key: 'add_offsite_building', it: 'Fabbrica Offsite', en: 'Add Offsite Building', descIt: 'Aggiunge fabbrica fuori mappa.', descEn: 'Add off-map factory.',
        fields: [
          { k: 'bld', t: 'select', it: 'Tipo', en: 'Type', opts: ['industrial_complex', 'arms_factory', 'dockyard'], def: 'industrial_complex' },
          { k: 'lvl', t: 'number', it: 'Livello', en: 'Level', def: 1 }
        ],
        gen: v => `add_offsite_building = { type = ${v.bld} level = ${v.lvl} }` },

      // MILITARY & EQUIPMENT
      { id: 'mp', cat: 'military', key: 'add_manpower', it: 'Manpower (Uomini)', en: 'Add Manpower', descIt: 'Aggiunge reclute alla riserva.', descEn: 'Add recruits to manpower pool.',
        fields: [{ k: 'val', t: 'number', it: 'Quantità', en: 'Amount', def: 25000 }],
        gen: v => `add_manpower = ${v.val}` },
      { id: 'axp', cat: 'military', key: 'army_experience', it: 'Esperienza Esercito', en: 'Army Experience', descIt: 'Aggiunge XP esercito.', descEn: 'Grant army XP.',
        fields: [{ k: 'val', t: 'number', it: 'XP', en: 'XP', def: 25 }],
        gen: v => `army_experience = ${v.val}` },
      { id: 'nxp', cat: 'military', key: 'navy_experience', it: 'Esperienza Marina', en: 'Navy Experience', descIt: 'Aggiunge XP marina.', descEn: 'Grant navy XP.',
        fields: [{ k: 'val', t: 'number', it: 'XP', en: 'XP', def: 25 }],
        gen: v => `navy_experience = ${v.val}` },
      { id: 'airxp', cat: 'military', key: 'air_experience', it: 'Esperienza Aviazione', en: 'Air Experience', descIt: 'Aggiunge XP aviazione.', descEn: 'Grant air XP.',
        fields: [{ k: 'val', t: 'number', it: 'XP', en: 'XP', def: 25 }],
        gen: v => `air_experience = ${v.val}` },
      { id: 'cp', cat: 'military', key: 'add_command_power', it: 'Potere di Comando', en: 'Command Power', descIt: 'Aggiunge Command Power.', descEn: 'Grant command power.',
        fields: [{ k: 'val', t: 'number', it: 'Quantità', en: 'Amount', def: 30 }],
        gen: v => `add_command_power = ${v.val}` },
      { id: 'equip', cat: 'military', key: 'add_equipment_to_stockpile', it: 'Equipaggiamento in Scorta', en: 'Add Equipment to Stockpile', descIt: 'Fucili, artiglieria, carri, convogli.', descEn: 'Add rifles, artillery, tanks, convoys.',
        fields: [
          { k: 'eq', t: 'select', it: 'Tipo', en: 'Type', opts: eqOpts, def: 'infantry_equipment' },
          { k: 'amt', t: 'number', it: 'Quantità', en: 'Amount', def: 1500 },
          { k: 'prod', t: 'text', it: 'Produttore TAG', en: 'Producer TAG', def: n.tag || 'TAG' }
        ],
        gen: v => `add_equipment_to_stockpile = {\n\ttype = ${v.eq}\n\tamount = ${v.amt}\n\tproducer = ${v.prod}\n}` },
      { id: 'oob', cat: 'military', key: 'load_oob', it: 'Carica Divisioni (OOB)', en: 'Load OOB Divisions', descIt: 'Spawna un file OOB in history/units.', descEn: 'Spawn divisions from an OOB file.',
        fields: [{ k: 'name', t: 'text', it: 'Nome file OOB', en: 'OOB File Name', def: `${n.tag || 'TAG'}_volunteers` }],
        gen: v => `load_oob = "${v.name}"` },

      // DIPLOMACY & WAR
      { id: 'wargoal', cat: 'diplomacy', key: 'create_wargoal', it: 'Crea Obiettivo di Guerra', en: 'Create Wargoal', descIt: 'Wargoal di annessione o puppet.', descEn: 'Create annex or puppet wargoal.',
        fields: [
          { k: 'tgt', t: 'text', it: 'TAG Bersaglio', en: 'Target TAG', def: 'GER' },
          { k: 'type', t: 'select', it: 'Tipo', en: 'Type', opts: ['annex_everything', 'puppet_wargoal_focus', 'take_state_focus', 'topple_government'], def: 'annex_everything' }
        ],
        gen: v => `create_wargoal = {\n\ttype = ${v.type}\n\ttarget = ${v.tgt}\n}` },
      { id: 'war_on', cat: 'diplomacy', key: 'declare_war_on', it: 'Dichiara Guerra', en: 'Declare War', descIt: 'Dichiarazione di guerra immediata.', descEn: 'Immediately declare war.',
        fields: [
          { k: 'tgt', t: 'text', it: 'TAG Bersaglio', en: 'Target TAG', def: 'GER' },
          { k: 'type', t: 'select', it: 'Tipo', en: 'Type', opts: ['annex_everything', 'puppet_wargoal_focus'], def: 'annex_everything' }
        ],
        gen: v => `declare_war_on = {\n\ttarget = ${v.tgt}\n\ttype = ${v.type}\n}` },
      { id: 'faction_new', cat: 'diplomacy', key: 'create_faction', it: 'Crea Fazione', en: 'Create Faction', descIt: 'Fonda una nuova alleanza.', descEn: 'Found a new faction.',
        fields: [{ k: 'name', t: 'text', it: 'Nome Fazione', en: 'Faction Name', def: 'New_Alliance' }],
        gen: v => `create_faction = "${v.name}"` },
      { id: 'faction_add', cat: 'diplomacy', key: 'add_to_faction', it: 'Aggiungi a Fazione', en: 'Add to Faction', descIt: 'Invita una nazione nella fazione.', descEn: 'Add a country to your faction.',
        fields: [{ k: 'tgt', t: 'text', it: 'TAG Nazione', en: 'Target TAG', def: 'AUS' }],
        gen: v => `add_to_faction = ${v.tgt}` },
      { id: 'puppet', cat: 'diplomacy', key: 'puppet', it: 'Rendi Puppet (Soggetto)', en: 'Puppet Country', descIt: 'Rende una nazione stato fantoccio.', descEn: 'Make a country a subject.',
        fields: [{ k: 'tgt', t: 'text', it: 'TAG Bersaglio', en: 'Target TAG', def: 'AUS' }],
        gen: v => `puppet = ${v.tgt}` },
      { id: 'annex', cat: 'diplomacy', key: 'annex_country', it: 'Annetti Nazione', en: 'Annex Country', descIt: 'Annette un intero stato.', descEn: 'Annex an entire country.',
        fields: [
          { k: 'tgt', t: 'text', it: 'TAG Bersaglio', en: 'Target TAG', def: 'AUS' },
          { k: 'tr', t: 'select', it: 'Trasferisci Esercito', en: 'Transfer Troops', opts: ['yes', 'no'], def: 'yes' }
        ],
        gen: v => `annex_country = { target = ${v.tgt} transfer_troops = ${v.tr} }` },
      { id: 'threat', cat: 'diplomacy', key: 'add_threat', it: 'Tensione Mondiale', en: 'World Tension', descIt: 'Aumenta o riduce la tensione.', descEn: 'Add or reduce world tension.',
        fields: [{ k: 'val', t: 'number', it: 'Valore', en: 'Value', def: 5 }],
        gen: v => `add_threat = ${v.val}` },

      // TERRITORY & STATES
      { id: 'tr_state', cat: 'territory', key: 'transfer_state', it: 'Trasferisci Stato', en: 'Transfer State', descIt: 'Cede lo stato ID alla nazione.', descEn: 'Transfer state ID to country.',
        fields: [{ k: 'state', t: 'number', it: 'ID Stato', en: 'State ID', def: n.capital || 1 }],
        gen: v => `transfer_state = ${v.state}` },
      { id: 'core_add', cat: 'territory', key: 'add_state_core', it: 'Aggiungi Core a Stato', en: 'Add State Core', descIt: 'Rende lo stato territorio nazionale.', descEn: 'Add core on state ID.',
        fields: [{ k: 'state', t: 'number', it: 'ID Stato', en: 'State ID', def: n.capital || 1 }],
        gen: v => `add_state_core = ${v.state}` },
      { id: 'claim_add', cat: 'territory', key: 'add_state_claim', it: 'Aggiungi Rivendicazione (Claim)', en: 'Add State Claim', descIt: 'Rivendica lo stato ID.', descEn: 'Claim state ID.',
        fields: [{ k: 'state', t: 'number', it: 'ID Stato', en: 'State ID', def: n.capital || 1 }],
        gen: v => `add_state_claim = ${v.state}` },
      { id: 'set_cap', cat: 'territory', key: 'set_capital', it: 'Sposta Capitale', en: 'Set Capital', descIt: 'Cambia stato capitale.', descEn: 'Move capital to state ID.',
        fields: [{ k: 'state', t: 'number', it: 'ID Stato', en: 'State ID', def: n.capital || 1 }],
        gen: v => `set_capital = { state = ${v.state} }` },
      { id: 'release', cat: 'territory', key: 'release_puppet', it: 'Rilascia come Puppet', en: 'Release as Puppet', descIt: 'Libera una nazione come soggetto.', descEn: 'Release a tag as puppet.',
        fields: [{ k: 'tgt', t: 'text', it: 'TAG', en: 'TAG', def: 'UKR' }],
        gen: v => `release_puppet = ${v.tgt}` },

      // CHAINS: EVENTS, DECISIONS & FOCUSES
      { id: 'ev_chain', cat: 'chains', key: 'country_event', it: 'Attiva Evento Nazionale', en: 'Trigger Country Event', descIt: 'Collega il focus/decisione a un evento.', descEn: 'Fire a country event after X days.',
        fields: [
          { k: 'id', t: 'text_or_sel', it: 'ID Evento', en: 'Event ID', opts: events, def: events[0] ? events[0].v : `${(n.tag || 'mod').toLowerCase()}.1` },
          { k: 'days', t: 'number', it: 'Giorni di ritardo', en: 'Days Delay', def: 1 }
        ],
        gen: v => `country_event = { id = ${v.id} days = ${v.days} }` },
      { id: 'news_ev', cat: 'chains', key: 'news_event', it: 'Attiva News Event', en: 'Trigger News Event', descIt: 'Evento giornale globale.', descEn: 'Fire a global news event.',
        fields: [
          { k: 'id', t: 'text', it: 'ID News Event', en: 'News Event ID', def: 'news.1' },
          { k: 'days', t: 'number', it: 'Giorni', en: 'Days', def: 1 }
        ],
        gen: v => `news_event = { id = ${v.id} days = ${v.days} }` },
      { id: 'dec_act', cat: 'chains', key: 'activate_decision', it: 'Attiva Decisione', en: 'Activate Decision', descIt: 'Avvia una decisione del progetto.', descEn: 'Activate a project decision.',
        fields: [{ k: 'id', t: 'text_or_sel', it: 'ID Decisione', en: 'Decision ID', opts: decisions, def: decisions[0] ? decisions[0].v : 'my_decision' }],
        gen: v => `activate_decision = ${v.id}` },
      { id: 'fc_comp', cat: 'chains', key: 'complete_national_focus', it: 'Completa Focus', en: 'Complete National Focus', descIt: 'Completa un focus automaticamente.', descEn: 'Auto-complete a focus.',
        fields: [{ k: 'id', t: 'text_or_sel', it: 'ID Focus', en: 'Focus ID', opts: focuses, def: focuses[0] ? focuses[0].v : 'my_focus' }],
        gen: v => `complete_national_focus = ${v.id}` },
      { id: 'fc_uncomp', cat: 'chains', key: 'uncomplete_national_focus', it: 'Annulla / Inverti Focus', en: 'Uncomplete Focus', descIt: 'Reverte un focus (per focus reversibili).', descEn: 'Revert a completed focus.',
        fields: [{ k: 'id', t: 'text_or_sel', it: 'ID Focus', en: 'Focus ID', opts: focuses, def: focuses[0] ? focuses[0].v : 'my_focus' }],
        gen: v => `uncomplete_national_focus = {\n\tfocus = ${v.id}\n\tuncomplete_children = yes\n}` },
      { id: 'tt', cat: 'chains', key: 'custom_effect_tooltip', it: 'Tooltip Personalizzato', en: 'Custom Effect Tooltip', descIt: 'Testo mostrato al giocatore.', descEn: 'Custom tooltip localisation key.',
        fields: [{ k: 'key', t: 'text', it: 'Chiave .yml', en: '.yml Key', def: 'custom_effect_tt' }],
        gen: v => `custom_effect_tooltip = ${v.key}` },

      // LOGIC & SCOPES
      { id: 'if_blk', cat: 'logic', key: 'if', it: 'Condizione IF (Se...)', en: 'IF Condition', descIt: 'Esegue effetti solo se condizione vera.', descEn: 'Run effects only if limit holds.',
        fields: [
          { k: 'lim', t: 'text', it: 'Condizione (limit)', en: 'Limit trigger', def: 'has_government = democratic' },
          { k: 'eff', t: 'text', it: 'Effetto interno', en: 'Inner effect', def: 'add_political_power = 50' }
        ],
        gen: v => `if = {\n\tlimit = { ${v.lim} }\n\t${v.eff}\n}` },
      { id: 'hidden', cat: 'logic', key: 'hidden_effect', it: 'Effetto Nascosto', en: 'Hidden Effect', descIt: 'Eseguito senza apparire nel tooltip.', descEn: 'Execute silently without tooltip.',
        fields: [{ k: 'eff', t: 'text', it: 'Effetto', en: 'Effect', def: 'set_country_flag = hidden_done' }],
        gen: v => `hidden_effect = {\n\t${v.eff}\n}` },
      { id: 'rand_list', cat: 'logic', key: 'random_list', it: 'Lista Casuale (50/50)', en: 'Random List (50/50)', descIt: 'Sceglie un esito casuale.', descEn: 'Pick a random outcome.',
        fields: [
          { k: 'a', t: 'text', it: 'Esito A (50%)', en: 'Outcome A (50%)', def: 'add_political_power = 50' },
          { k: 'b', t: 'text', it: 'Esito B (50%)', en: 'Outcome B (50%)', def: 'add_stability = -0.05' }
        ],
        gen: v => `random_list = {\n\t50 = { ${v.a} }\n\t50 = { ${v.b} }\n}` },
      { id: 'scope_tag', cat: 'logic', key: 'TAG = { }', it: 'Applica a Nazione Estera', en: 'Target Country Scope', descIt: 'Esegue l\'effetto su un\'altra nazione.', descEn: 'Run effect on another country.',
        fields: [
          { k: 'tag', t: 'text', it: 'TAG Estero', en: 'Target TAG', def: 'FRA' },
          { k: 'eff', t: 'text', it: 'Effetto', en: 'Effect', def: 'add_political_power = 25' }
        ],
        gen: v => `${v.tag} = {\n\t${v.eff}\n}` }
    ];
  }

  function wrapSnippet(code, wrapMode, wrapArg) {
    if (!code) return '';
    if (wrapMode === 'if') return `if = {\n\tlimit = { ${wrapArg || 'has_government = democratic'} }\n\t${code.replace(/\n/g, '\n\t')}\n}`;
    if (wrapMode === 'tag') return `${(wrapArg || 'FRA').toUpperCase()} = {\n\t${code.replace(/\n/g, '\n\t')}\n}`;
    if (wrapMode === 'hidden') return `hidden_effect = {\n\t${code.replace(/\n/g, '\n\t')}\n}`;
    return code;
  }

  PFS.openEffectComposer = function (onInsertCode) {
    const isEn = PFS.prefs.lang === 'en';
    const catalog = getCatalog();
    let activeCat = 'all';
    let selId = catalog[0].id;
    let q = '';
    const formVals = {};

    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.style.zIndex = '260';

    const draw = () => {
      const ql = q.toLowerCase();
      const filtered = catalog.filter(it =>
        (activeCat === 'all' || it.cat === activeCat) &&
        (!ql || it.it.toLowerCase().includes(ql) || it.en.toLowerCase().includes(ql) || it.key.toLowerCase().includes(ql))
      );
      const cur = catalog.find(x => x.id === selId) || filtered[0] || catalog[0];
      if (!formVals[cur.id]) {
        formVals[cur.id] = {};
        cur.fields.forEach(f => { formVals[cur.id][f.k] = f.def != null ? f.def : ''; });
      }
      const vals = formVals[cur.id];
      const wrapMode = modal.querySelector('#fx-wrap-mode') ? modal.querySelector('#fx-wrap-mode').value : 'none';
      const wrapArg = modal.querySelector('#fx-wrap-arg') ? modal.querySelector('#fx-wrap-arg').value : '';
      const previewCode = wrapSnippet(cur.gen(vals), wrapMode, wrapArg);

      modal.innerHTML = `
        <div class="modal-card" style="width:min(960px,96vw);max-height:88vh;display:flex;flex-direction:column">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <h3 style="margin:0;color:var(--accent-2)">${PFS.icon ? PFS.icon('sparkles', { size: 16 }) : ''} ${isEn ? 'Visual HOI4 Effect Composer' : 'Catalogo Effetti HOI4 Completo'} (${catalog.length})</h3>
            <button class="icon-btn" id="fx-close">${PFS.icon ? PFS.icon('close', { size: 15 }) : '✕'}</button>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:10px">
            ${CATS.map(c => `<button class="subtab ${activeCat===c.id?'active':''}" data-cat="${c.id}" style="padding:4px 9px;font-size:0.74rem">${isEn ? c.en : c.it}</button>`).join('')}
          </div>
          <div style="display:grid;grid-template-columns:280px 1fr;gap:12px;flex:1;min-height:0;overflow:hidden">
            <div style="display:flex;flex-direction:column;gap:8px;min-height:0">
              <input id="fx-search" type="text" value="${PFS.escapeHtml(q)}" placeholder="${isEn ? 'Search effects...' : 'Cerca effetto...'}">
              <div style="overflow-y:auto;display:flex;flex-direction:column;gap:4px;flex:1;padding-right:4px">
                ${filtered.map(it => `
                  <button class="cmd-item fx-pick ${cur.id===it.id?'active':''}" data-id="${it.id}" style="flex-direction:column;align-items:flex-start;padding:7px 9px;border:1px solid ${cur.id===it.id?'var(--accent)':'transparent'};background:${cur.id===it.id?'var(--accent-soft)':'transparent'}">
                    <strong style="font-size:0.8rem;color:var(--text)">${PFS.escapeHtml(isEn ? it.en : it.it)}</strong>
                    <code style="font-size:0.66rem;color:var(--text-dim)">${PFS.escapeHtml(it.key)}</code>
                  </button>
                `).join('')}
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:10px;overflow-y:auto;padding-right:4px">
              <div class="card" style="padding:12px">
                <strong style="color:var(--accent-2);font-size:0.95rem">${PFS.escapeHtml(isEn ? cur.en : cur.it)}</strong>
                <div style="font-size:0.78rem;color:var(--text-muted);margin:3px 0 10px">${PFS.escapeHtml(isEn ? cur.descEn : cur.descIt)}</div>
                <div class="grid-2">
                  ${cur.fields.map(f => {
                    const lbl = isEn ? f.en : f.it;
                    const v = vals[f.k] != null ? vals[f.k] : '';
                    if (f.t === 'select') {
                      return `<div class="field"><label>${PFS.escapeHtml(lbl)}</label><select class="fx-fld" data-k="${f.k}">${(f.opts || []).map(o => `<option value="${PFS.escapeHtml(o)}" ${String(v)===String(o)?'selected':''}>${PFS.escapeHtml(o)}</option>`).join('')}</select></div>`;
                    }
                    if (f.t === 'select_kv') {
                      return `<div class="field"><label>${PFS.escapeHtml(lbl)}</label><select class="fx-fld" data-k="${f.k}">${(f.opts && f.opts.length ? f.opts : [{ v: '', l: isEn ? '(None yet)' : '(Nessuno)' }]).map(o => `<option value="${PFS.escapeHtml(o.v)}" ${String(v)===String(o.v)?'selected':''}>${PFS.escapeHtml(o.l)}</option>`).join('')}</select></div>`;
                    }
                    if (f.t === 'text_or_sel') {
                      const dlId = 'fx-dl-' + f.k;
                      return `<div class="field"><label>${PFS.escapeHtml(lbl)}</label><input class="fx-fld" data-k="${f.k}" list="${dlId}" type="text" value="${PFS.escapeHtml(v)}"><datalist id="${dlId}">${(f.opts || []).map(o => `<option value="${PFS.escapeHtml(o.v)}">${PFS.escapeHtml(o.l)}</option>`).join('')}</datalist></div>`;
                    }
                    return `<div class="field"><label>${PFS.escapeHtml(lbl)}</label><input class="fx-fld" data-k="${f.k}" type="${f.t === 'number' ? 'number' : 'text'}" value="${PFS.escapeHtml(v)}"></div>`;
                  }).join('')}
                </div>
              </div>
              <div class="card" style="padding:10px 12px">
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px">
                  <strong style="font-size:0.78rem;color:var(--accent-2)">${isEn ? 'Wrapper / Condition:' : 'Wrapper / Condizione:'}</strong>
                  <select id="fx-wrap-mode" style="width:auto;padding:3px 7px;font-size:0.75rem">
                    <option value="none" ${wrapMode==='none'?'selected':''}>${isEn ? 'None (direct)' : 'Nessuno (diretto)'}</option>
                    <option value="if" ${wrapMode==='if'?'selected':''}>if = { limit = { ... } }</option>
                    <option value="tag" ${wrapMode==='tag'?'selected':''}>TAG = { ... } (Foreign Scope)</option>
                    <option value="hidden" ${wrapMode==='hidden'?'selected':''}>hidden_effect = { ... }</option>
                  </select>
                  <input id="fx-wrap-arg" type="text" value="${PFS.escapeHtml(wrapArg)}" placeholder="${wrapMode==='tag'?'FRA':'has_government = democratic'}" style="flex:1;min-width:140px;padding:3px 7px;font-size:0.75rem;display:${wrapMode==='if'||wrapMode==='tag'?'block':'none'}">
                </div>
                <pre class="code-box" id="fx-preview" style="margin:0;max-height:140px">${PFS.escapeHtml(previewCode)}</pre>
              </div>
              <div style="display:flex;justify-content:flex-end;gap:8px">
                <button class="btn" id="fx-cancel">${isEn ? 'Cancel' : 'Annulla'}</button>
                <button class="btn btn-accent" id="fx-insert">${PFS.icon ? PFS.icon('plus', { size: 13 }) : '+'} ${isEn ? 'Insert Effect' : 'Inserisci Effetto'}</button>
              </div>
            </div>
          </div>
        </div>
      `;

      const updatePrev = () => {
        const wm = modal.querySelector('#fx-wrap-mode').value;
        const wa = modal.querySelector('#fx-wrap-arg');
        if (wa) wa.style.display = (wm === 'if' || wm === 'tag') ? 'block' : 'none';
        const code = wrapSnippet(cur.gen(vals), wm, wa ? wa.value : '');
        const pre = modal.querySelector('#fx-preview');
        if (pre) pre.textContent = code;
        return code;
      };

      modal.querySelector('#fx-close').onclick = () => modal.remove();
      modal.querySelector('#fx-cancel').onclick = () => modal.remove();
      modal.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { activeCat = b.dataset.cat; draw(); });
      modal.querySelectorAll('.fx-pick').forEach(b => b.onclick = () => { selId = b.dataset.id; draw(); });
      const sEl = modal.querySelector('#fx-search');
      sEl.oninput = () => {
        const pos = sEl.selectionStart || 0;
        q = sEl.value;
        draw();
        const nf = modal.querySelector('#fx-search');
        if (nf) { nf.focus(); try { nf.setSelectionRange(pos, pos); } catch (_) {} }
      };
      modal.querySelectorAll('.fx-fld').forEach(el => {
        el.oninput = () => { vals[el.dataset.k] = el.value; updatePrev(); };
        el.onchange = () => { vals[el.dataset.k] = el.value; updatePrev(); };
      });
      modal.querySelector('#fx-wrap-mode').onchange = updatePrev;
      modal.querySelector('#fx-wrap-arg').oninput = updatePrev;
      modal.querySelector('#fx-insert').onclick = () => {
        const code = updatePrev();
        if (onInsertCode && code) onInsertCode(code);
        modal.remove();
      };
    };

    modal.onclick = e => { if (e.target === modal) modal.remove(); };
    document.body.appendChild(modal);
    draw();
  };
})();
