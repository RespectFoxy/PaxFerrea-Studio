/* Pax Ferrea Studio — Reactive State, i18n & Project Storage
 * Creators: RespectFoxy & AntiGravity
 */
(function () {
  const STORAGE_KEY = 'pax_ferrea_studio_state_v1';

  const I18N = {
    it: {
      nav_hub: 'Mod Hub',
      nav_focus: 'Focus Studio',
      nav_gfx: 'GFX & GUI',
      nav_nation: 'Nazione & Parlamento',
      nav_events: 'Eventi & Decisioni',
      nav_loc: 'Localizzazione',
      nav_settings: 'Temi & Aspetto',
      nav_updates: 'Aggiornamenti & Crediti',
      mode_simple: 'Semplice',
      mode_adv: 'Avanzata',
      btn_tour: 'Guida',
    },
    en: {
      nav_hub: 'Mod Hub',
      nav_focus: 'Focus Studio',
      nav_gfx: 'GFX & GUI',
      nav_nation: 'Nation & Parliament',
      nav_events: 'Events & Decisions',
      nav_loc: 'Localisation',
      nav_settings: 'Themes & Look',
      nav_updates: 'Updates & Credits',
      mode_simple: 'Simple',
      mode_adv: 'Advanced',
      btn_tour: 'Guide',
    }
  };

  function createDemoProject() {
    return {
      name: 'Progetto Demo — Ordine dei Compromessi',
      tag: 'DIE',
      treeId: 'die_imperial_focus',
      focuses: [
        {
          id: 'DIE_imperial_charter',
          title: 'The Imperial Charter',
          desc: 'Draft the constitutional compromise uniting the European provinces under a single Directorate.',
          icon: '👑',
          sprite: 'GFX_goal_generic_imperial_charter',
          x: 2, y: 0, cost: 10,
          prerequisites: [],
          mutually_exclusive: [],
          reward: 'add_political_power = 120\nadd_stability = 0.05',
          available: ''
        },
        {
          id: 'DIE_industrial_pact',
          title: 'Rhine Industrial Pact',
          desc: 'Expand rail lines and heavy foundry complexes across the imperial heartland.',
          icon: '🏭',
          sprite: 'GFX_goal_generic_construct_civ_factory',
          x: 0, y: 1, cost: 10,
          prerequisites: ['DIE_imperial_charter'],
          mutually_exclusive: [],
          reward: 'add_political_power = 50\nadd_offsite_building = { type = industrial_complex level = 2 }',
          available: ''
        },
        {
          id: 'DIE_reform_diet',
          title: 'Reform the Federal Diet',
          desc: 'Grant wider parliamentary representation to moderate and regional factions.',
          icon: '🏛',
          sprite: 'GFX_goal_generic_major_alliance',
          x: 2, y: 1, cost: 10,
          prerequisites: ['DIE_imperial_charter'],
          mutually_exclusive: ['DIE_emergency_decrees'],
          reward: 'add_stability = 0.08\nadd_popularity = { ideology = democratic popularity = 0.1 }',
          available: ''
        },
        {
          id: 'DIE_emergency_decrees',
          title: 'Emergency Decrees',
          desc: 'Centralize executive authority in the hands of the Directorate Council.',
          icon: '⚔',
          sprite: 'GFX_goal_generic_political_pressure',
          x: 4, y: 1, cost: 10,
          prerequisites: ['DIE_imperial_charter'],
          mutually_exclusive: ['DIE_reform_diet'],
          reward: 'add_war_support = 0.08\nadd_popularity = { ideology = neutrality popularity = 0.1 }',
          available: ''
        }
      ],
      nation: {
        tag: 'DIE',
        name: 'European Imperial Directorate',
        leader: 'Otto von Habsburg',
        rulingIdeology: 'neutrality',
        subIdeology: 'imperial_federalism',
        color: '#c29430',
        portraitDataUrl: '',
        flagDataUrl: '',
        parties: [
          { id: 'neutrality', label: 'Imperial Order', color: '#c29430', pct: 46 },
          { id: 'democratic', label: 'Federal Democrats', color: '#3076cc', pct: 26 },
          { id: 'communism', label: 'Labour Bloc', color: '#c42a2a', pct: 12 },
          { id: 'technocracy', label: 'Industrialists', color: '#1c8e84', pct: 10 },
          { id: 'fascism', label: 'Ultranationalists', color: '#70381c', pct: 6 }
        ],
        spirits: [
          { id: 'DIE_fragile_coalition', name: 'Fragile Coalition', modifiers: 'political_power_factor = -0.10\nstability_factor = -0.05' }
        ],
        parliament: {
          title: 'Imperial Federal Diet',
          totalSeats: 120,
          majority: 61,
          factions: [
            { name: 'Imperial Order', color: '#c29430', seats: 48, inCoalition: true },
            { name: 'Federal Democrats', color: '#3076cc', seats: 30, inCoalition: true },
            { name: 'Technocrats', color: '#1c8e84', seats: 16, inCoalition: false },
            { name: 'Labour Bloc', color: '#c42a2a', seats: 16, inCoalition: false },
            { name: 'Nationalists', color: '#70381c', seats: 10, inCoalition: false }
          ]
        }
      },
      events: [
        {
          id: 'die_politics.1',
          type: 'country_event',
          title: 'The Strasbourg Compromise',
          desc: 'Delegates from every province have assembled in Strasbourg. Our decision will shape stability (§G+5%§!) or political tension (§R-10 PP§!) for years to come.',
          options: [
            { name: 'Ratify the Compromise', effect: 'add_stability = 0.05\nadd_political_power = 40' },
            { name: 'Delay the Vote', effect: 'add_political_power = -10' }
          ]
        }
      ],
      decisions: [
        {
          id: 'DIE_bond_campaign',
          category: 'DIE_economic_policy',
          name: 'Imperial Bond Campaign',
          cost: 50,
          days: 60,
          desc: 'Raise §Y50 PP§! in public bonds to boost §Gconsumer goods§! and industrial capacity.',
          effect: 'add_timed_idea = { idea = DIE_bonds_active days = 180 }'
        }
      ],
      localisation: [
        { key: 'DIE_imperial_charter', value: 'The Imperial Charter' },
        { key: 'DIE_imperial_charter_desc', value: 'Unite the provinces under a §Yconstitutional compromise§!.' },
        { key: 'die_politics.1.t', value: 'The Strasbourg Compromise' },
        { key: 'die_politics.1.d', value: 'Delegates have reached a §Ghistoric agreement§! in Strasbourg.' }
      ]
    };
  }

  function defaultPrefs() {
    return {
      theme: 'imperial-brass',
      accent: '#d4af63',
      font: 'ui',
      scale: 1,
      radius: 12,
      reduceMotion: false,
      lang: 'it',
      mode: 'simple'
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          prefs: Object.assign(defaultPrefs(), parsed.prefs || {}),
          project: Object.assign(createDemoProject(), parsed.project || {})
        };
      }
    } catch (e) {}
    return { prefs: defaultPrefs(), project: createDemoProject() };
  }

  const initial = loadState();

  window.PFS = {
    prefs: initial.prefs,
    project: initial.project,
    selectedFocusId: initial.project.focuses[0] ? initial.project.focuses[0].id : null,
    selectedEventIdx: 0,
    selectedDecisionIdx: 0,
    backendStatus: { ok: false, version: '1.0.0', mod_path: '', vanilla_path: '' },
    latestUpdate: null,
    currentView: 'hub',

    save: function () {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ prefs: this.prefs, project: this.project }));
      } catch (e) {}
    },

    resetDemo: function () {
      this.project = createDemoProject();
      this.selectedFocusId = this.project.focuses[0].id;
      this.save();
    },

    resolveSpriteUrl: function (spriteName) {
      if (!spriteName) return '';
      if (this.project.customIcons && this.project.customIcons[spriteName]) {
        return this.project.customIcons[spriteName];
      }
      return '/api/gfx/sprite-img?name=' + encodeURIComponent(spriteName);
    },

    gameIcon: function (spriteName, fallbackEmoji, size) {
      const sz = size || 18;
      const fb = this.escapeHtml(fallbackEmoji || '★');
      if (!spriteName) return fb;
      const url = this.resolveSpriteUrl(spriteName);
      return `<img src="${url}" alt="" style="width:${sz}px;height:${sz}px;object-fit:contain;vertical-align:middle" onerror="this.style.display='none';this.nextElementSibling.style.display='inline'"><span style="display:none">${fb}</span>`;
    },

    editingFocusGfxId: null,

    t: function (key) {
      const dict = I18N[this.prefs.lang] || I18N.it;
      return dict[key] || key;
    },

    applyPrefs: function () {
      const root = document.documentElement;
      root.setAttribute('data-theme', this.prefs.theme || 'imperial-brass');
      if (this.prefs.accent) root.style.setProperty('--accent', this.prefs.accent);
      root.style.setProperty('--ui-scale', String(this.prefs.scale || 1));
      root.style.setProperty('--radius', (this.prefs.radius || 12) + 'px');
      const fonts = {
        ui: '"Segoe UI", system-ui, sans-serif',
        serif: '"Georgia", "Times New Roman", serif',
        mono: '"Cascadia Code", "Consolas", monospace'
      };
      root.style.setProperty('--font-ui', fonts[this.prefs.font] || fonts.ui);
      document.body.classList.toggle('reduce-motion', !!this.prefs.reduceMotion);
      document.documentElement.lang = this.prefs.lang || 'it';

      document.querySelectorAll('[data-i18n]').forEach(el => {
        el.textContent = this.t(el.getAttribute('data-i18n'));
      });
      const bSimple = document.getElementById('btn-mode-simple');
      const bAdv = document.getElementById('btn-mode-adv');
      if (bSimple && bAdv) {
        bSimple.classList.toggle('active', this.prefs.mode !== 'advanced');
        bAdv.classList.toggle('active', this.prefs.mode === 'advanced');
      }
      const pill = document.getElementById('project-pill');
      const n = this.project.nation || {};
      if (pill) pill.textContent = (n.tag || this.project.tag || 'TAG') + ' — ' + (n.name || this.project.name || '');
      const nsFlag = document.getElementById('ns-flag');
      const nsName = document.getElementById('ns-name');
      if (nsFlag) {
        if (n.flagDataUrl) nsFlag.innerHTML = `<img src="${n.flagDataUrl}">`;
        else { nsFlag.textContent = n.tag || 'TAG'; nsFlag.style.background = n.color || '#c29430'; }
      }
      if (nsName) nsName.textContent = n.name || this.project.name || 'Nazione';
    },

    switchToNationBundle: function (detail) {
      const p = this.project;
      p.nations = p.nations || {};
      const oldTag = p.tag || (p.nation && p.nation.tag) || 'DIE';
      p.nations[oldTag] = JSON.parse(JSON.stringify({
        nation: p.nation, treeId: p.treeId, focuses: p.focuses,
        events: p.events, decisions: p.decisions, localisation: p.localisation
      }));
      const newTag = (detail.tag || 'NEW').toUpperCase();
      if (p.nations[newTag] && !detail._forceReload) {
        const b = p.nations[newTag];
        p.tag = newTag; p.nation = b.nation; p.treeId = b.treeId;
        p.focuses = b.focuses; p.events = b.events; p.decisions = b.decisions; p.localisation = b.localisation;
      } else {
        const pops = detail.popularities || {};
        const popColors = { neutrality: '#c29430', democratic: '#3076cc', communism: '#c42a2a', fascism: '#70381c', technocracy: '#1c8e84', authoritarianism: '#6c7680', libertarianism: '#7d1c26' };
        const parties = Object.keys(pops).length
          ? Object.keys(pops).map(k => ({ id: k, label: k.charAt(0).toUpperCase() + k.slice(1), color: popColors[k] || '#888', pct: pops[k] }))
          : [{ id: 'neutrality', label: 'Neutrality', color: '#c29430', pct: 100 }];
        const spirits = (detail.ideas || []).map(id => ({ id: id, name: id.replace(/_/g, ' '), modifiers: '' }));
        const focuses = (detail.focuses || []).map(f => ({
          id: f.id, title: f.id.replace(/_/g, ' '), desc: '', icon: '⭐',
          sprite: f.icon || 'GFX_goal_generic_construct_civ_factory',
          x: f.x || 0, y: f.y || 0, cost: f.cost || 10,
          prerequisites: (f.prerequisites || []).map(g => Array.isArray(g) ? g[0] : g).filter(Boolean),
          mutually_exclusive: f.mutually_exclusive || [],
          reward: (f.completion_reward || '').trim(), available: (f.available || '').trim()
        }));
        p.tag = newTag;
        p.name = detail.name || newTag;
        p.treeId = detail.focus_tree_id || (newTag.toLowerCase() + '_focus');
        p.nation = {
          tag: newTag, name: detail.name || newTag, leader: 'Leader',
          origin: detail.origin || 'mod',
          historyRelPath: detail.history_rel_path || `history/countries/${newTag} - ${detail.name || newTag}.txt`,
          rawHistoryBase: detail.raw_history || '',
          focusRelPath: detail.focus_rel_path || `common/national_focus/${newTag.toLowerCase()}_focus.txt`,
          capital: detail.capital || 1,
          rulingIdeology: detail.ruling_party || 'neutrality',
          subIdeology: '', color: detail.color || '#c29430',
          flagDataUrl: detail.flag_url || '',
          parties: parties, spirits: spirits,
          parliament: { title: 'Parlamento ' + newTag, totalSeats: 100, majority: 51, factions: parties.map(pt => ({ name: pt.label, color: pt.color, seats: pt.pct, inCoalition: pt.id === (detail.ruling_party || 'neutrality') })) }
        };
        p.focuses = focuses;
        p.events = [];
        p.decisions = [];
        p.localisation = [];
        p.nations[newTag] = JSON.parse(JSON.stringify({
          nation: p.nation, treeId: p.treeId, focuses: p.focuses,
          events: p.events, decisions: p.decisions, localisation: p.localisation
        }));
      }
      this.selectedFocusId = p.focuses[0] ? p.focuses[0].id : null;
      this.save();
      this.applyPrefs();
    },

    toast: function (msg, kind) {
      const wrap = document.getElementById('toasts');
      if (!wrap) return;
      const div = document.createElement('div');
      div.className = 'toast ' + (kind || '');
      div.textContent = msg;
      wrap.appendChild(div);
      setTimeout(() => { div.style.opacity = '0'; setTimeout(() => div.remove(), 220); }, 3200);
    },

    escapeHtml: function (str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    },

    formatHoi4Text: function (str) {
      let s = this.escapeHtml(str || '');
      s = s.replace(/§G([^§]*)§!/g, '<span class="loc-g">$1</span>');
      s = s.replace(/§R([^§]*)§!/g, '<span class="loc-r">$1</span>');
      s = s.replace(/§Y([^§]*)§!/g, '<span class="loc-y">$1</span>');
      s = s.replace(/§B([^§]*)§!/g, '<span class="loc-b">$1</span>');
      s = s.replace(/§W([^§]*)§!/g, '<span class="loc-w">$1</span>');
      return s;
    },

    exportProjectJson: function () {
      const blob = new Blob([JSON.stringify(this.project, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (this.project.tag || 'mod') + '.pfstudio.json';
      a.click();
      this.toast('Progetto esportato in .pfstudio.json', 'ok');
    },

    effectsToClausewitz: function (effects) {
      if (!effects || !effects.length) return '';
      const lines = [];
      effects.forEach(ef => {
        const v = ef.value != null ? ef.value : 0;
        const t = ef.target || '';
        if (ef.type === 'pp') lines.push(`add_political_power = ${v}`);
        else if (ef.type === 'stab') lines.push(`add_stability = ${(parseFloat(v) / 100).toFixed(2)}`);
        else if (ef.type === 'war') lines.push(`add_war_support = ${(parseFloat(v) / 100).toFixed(2)}`);
        else if (ef.type === 'manpower') lines.push(`add_manpower = ${v}`);
        else if (ef.type === 'civ_factory') lines.push(`random_owned_controlled_state = { add_building_construction = { type = industrial_complex level = ${v} instant_build = yes } }`);
        else if (ef.type === 'mil_factory') lines.push(`random_owned_controlled_state = { add_building_construction = { type = arms_factory level = ${v} instant_build = yes } }`);
        else if (ef.type === 'add_idea') lines.push(`add_ideas = ${t || 'IDEA_ID'}`);
        else if (ef.type === 'remove_idea') lines.push(`remove_ideas = ${t || 'IDEA_ID'}`);
        else if (ef.type === 'event') lines.push(`country_event = { id = ${t || 'event.1'} days = 1 }`);
        else if (ef.type === 'flag') lines.push(`set_country_flag = ${t || 'my_flag'}`);
        else if (ef.type === 'army_xp') lines.push(`army_experience = ${v}`);
        else if (ef.type === 'other') lines.push(`# TODO (Richiesta Utente): ${(ef.note || t || v || '').replace(/\n/g, ' ')}`);
      });
      return lines.join('\n');
    },

    generateAiModderGuideMd: function () {
      const p = this.project;
      const n = p.nation || {};
      const lines = [];
      lines.push(`# Guida per Modder & AI — [${n.tag || p.tag}] ${n.name || p.name}`);
      lines.push(`> Generata automaticamente da **Pax Ferrea Studio** (RespectFoxy & AntiGravity)`);
      lines.push('');
      lines.push('## Istruzioni per l\'AI / Modder');
      lines.push('Implementa esattamente i focus, gli effetti, gli eventi e le note richieste qui sotto in script *Hearts of Iron IV* validi (UTF-8 senza BOM per `.txt`/`.gfx`, UTF-8 con BOM per `.yml`).');
      lines.push('');
      lines.push(`## Profilo Nazione: \`${n.tag || p.tag}\``);
      lines.push(`- **Nome:** ${n.name || p.name}`);
      lines.push(`- **Capitale (ID stato):** ${n.capital || 1}`);
      lines.push(`- **Ideologia al governo:** ${n.rulingIdeology || 'neutrality'}`);
      lines.push(`- **Origine file:** ${n.origin || 'mod'}`);
      if (n.spirits && n.spirits.length) {
        lines.push(`- **Spiriti Nazionali:** ${n.spirits.map(s => `\`${s.id}\` (${s.name})`).join(', ')}`);
      }
      lines.push('');
      lines.push(`## Albero dei Focus (\`${p.treeId || 'focus_tree'}\` — ${(p.focuses || []).length} focus)`);
      (p.focuses || []).forEach(f => {
        lines.push(`### \`${f.id}\` — ${f.title || f.id}`);
        lines.push(`- **Posizione:** (${f.x}, ${f.y}) · **Costo:** ${f.cost} (${f.cost * 7} giorni) · **GFX:** \`${f.sprite || ''}\``);
        if (f.prerequisites && f.prerequisites.length) lines.push(`- **Prerequisiti:** ${f.prerequisites.map(x => `\`${x}\``).join(', ')}`);
        if (f.mutually_exclusive && f.mutually_exclusive.length) lines.push(`- **Mutualmente esclusivi:** ${f.mutually_exclusive.map(x => `\`${x}\``).join(', ')}`);
        if (f.desc) lines.push(`- **Descrizione:** ${f.desc}`);
        if (f.effects && f.effects.length) {
          lines.push('- **Effetti visuali:**');
          f.effects.forEach(ef => lines.push(`  - \`${ef.type}\`: ${ef.target || ''} ${ef.value != null ? ef.value : ''} ${ef.note || ''}`.trim()));
        }
        if (f.reward) lines.push(`- **Codice reward:**\n\`\`\`txt\n${f.reward}\n\`\`\``);
        if (f.aiNote) lines.push(`- **📝 Nota per Modder / AI:** ${f.aiNote}`);
        lines.push('');
      });
      return lines.join('\n');
    },

    downloadAiModderGuide: function () {
      const md = this.generateAiModderGuideMd();
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (this.project.tag || 'MOD') + '_AI_MODDER_HANDOFF.md';
      a.click();
      this.toast('Guida Modder & AI (.md) scaricata!', 'ok');
    },

    buildOrderedModPlan: function () {
      const p = this.project;
      const n = p.nation || {};
      const tag = (n.tag || p.tag || 'DIE').toUpperCase();
      const ltag = tag.toLowerCase();
      const plan = [];

      // 1. Custom TAG & Country color (only for brand-new nations)
      if (n.origin === 'new') {
        plan.push({ order: 1, group: 'Nazione', path: `common/country_tags/00_pax_ferrea_custom_tags.txt`, badge: 'NUOVO TAG', content: `${tag} = "countries/${tag}.txt"\n` });
        const hex = (n.color || '#c29430').replace('#', '');
        const r = parseInt(hex.slice(0, 2), 16) || 194, g = parseInt(hex.slice(2, 4), 16) || 148, b = parseInt(hex.slice(4, 6), 16) || 48;
        plan.push({ order: 2, group: 'Nazione', path: `common/countries/${tag}.txt`, badge: 'NUOVO', content: `graphical_culture = western_european_gfx\ngraphical_culture_2d = western_european_2d\ncolor = { ${r} ${g} ${b} }\n` });
      }

      // 2. History file (if vanilla_override, reuses rawHistoryBase!)
      const histPath = n.historyRelPath || `history/countries/${tag} - ${n.name || tag}.txt`;
      const popsBlock = (n.parties || []).map(pt => `\t${pt.id} = ${pt.pct}`).join('\n');
      const ideasList = (n.spirits || []).map(s => `\t${s.id}`).join('\n');
      let histContent = '';
      if (n.origin === 'vanilla_override' && n.rawHistoryBase) {
        histContent = n.rawHistoryBase;
        histContent = histContent.replace(/capital\s*=\s*\d+/i, `capital = ${n.capital || 1}`);
        histContent = histContent.replace(/set_popularities\s*=\s*\{[^}]*\}/i, `set_popularities = {\n${popsBlock}\n}`);
        if (ideasList) histContent += `\n# Override generato da Pax Ferrea Studio\nadd_ideas = {\n${ideasList}\n}\n`;
      } else {
        histContent = `capital = ${n.capital || 1}\n\nset_politics = {\n\truling_party = ${n.rulingIdeology || 'neutrality'}\n\tlast_election = "1936.1.1"\n\telection_frequency = 48\n\telections_allowed = no\n}\n\nset_popularities = {\n${popsBlock}\n}\n` + (ideasList ? `\nadd_ideas = {\n${ideasList}\n}\n` : '');
      }
      plan.push({ order: 3, group: 'Storia', path: histPath, badge: n.origin === 'vanilla_override' ? 'OVERRIDE VANILLA' : 'AGGIORNA', content: histContent });

      // 3. Ideas / National Spirits
      if (n.spirits && n.spirits.length) {
        let ideasTxt = 'ideas = {\n\tcountry = {\n';
        n.spirits.forEach(s => {
          ideasTxt += `\t\t${s.id} = {\n\t\t\tallowed = { always = no }\n\t\t\tmodifier = {\n${(s.modifiers || '').split('\n').filter(Boolean).map(l => '\t\t\t\t' + l).join('\n')}\n\t\t\t}\n\t\t}\n`;
        });
        ideasTxt += '\t}\n}\n';
        plan.push({ order: 4, group: 'Spiriti', path: `common/ideas/${ltag}_ideas.txt`, badge: 'GENERATO', content: ideasTxt });
      }

      // 4. Focus Tree
      const files = this.buildModFilesMap();
      const fk = Object.keys(files).find(k => k.startsWith('common/national_focus/'));
      if (fk) plan.push({ order: 5, group: 'Focus Tree', path: n.focusRelPath || fk, badge: 'GENERATO', content: files[fk] });

      // 5. Decisions & Events
      const dk = Object.keys(files).find(k => k.startsWith('common/decisions/'));
      if (dk) plan.push({ order: 6, group: 'Decisioni', path: dk, badge: 'GENERATO', content: files[dk] });
      const ek = Object.keys(files).find(k => k.startsWith('events/'));
      if (ek) plan.push({ order: 7, group: 'Eventi', path: ek, badge: 'GENERATO', content: files[ek] });

      // 6. Localisation UTF-8-BOM
      const lk = Object.keys(files).find(k => k.endsWith('.yml'));
      if (lk) plan.push({ order: 8, group: 'Localizzazione', path: lk, badge: 'UTF-8 BOM', content: files[lk] });
      return plan;
    },

    buildModFilesMap: function () {
      const p = this.project;
      const tag = p.tag || 'DIE';
      const files = {};
      files['descriptor.mod'] = `version="1.0.0"\ntags={\n\t"Alternative History"\n}\nname="${p.name}"\nsupported_version="1.20.*"\n`;
      // Focus tree
      let ft = `focus_tree = {\n\tid = ${p.treeId || (tag.toLowerCase() + '_focus')}\n\tcountry = {\n\t\tfactor = 0\n\t\tmodifier = {\n\t\t\tadd = 10\n\t\t\ttag = ${tag}\n\t\t}\n\t}\n\tdefault = no\n`;
      (p.focuses || []).forEach(f => {
        ft += `\n\tfocus = {\n\t\tid = ${f.id}\n\t\ticon = ${f.sprite || 'GFX_goal_generic_construct_civ_factory'}\n\t\tx = ${f.x}\n\t\ty = ${f.y}\n\t\tcost = ${f.cost}\n`;
        (f.prerequisites || []).forEach(pr => { ft += `\t\tprerequisite = { focus = ${pr} }\n`; });
        if (f.mutually_exclusive && f.mutually_exclusive.length) {
          ft += `\t\tmutually_exclusive = { ${f.mutually_exclusive.map(m => 'focus = ' + m).join(' ')} }\n`;
        }
        if (f.available) ft += `\t\tavailable = {\n${f.available.split('\n').map(l => '\t\t\t' + l).join('\n')}\n\t\t}\n`;
        ft += `\t\tcompletion_reward = {\n${(f.reward || 'add_political_power = 50').split('\n').map(l => '\t\t\t' + l).join('\n')}\n\t\t}\n\t}\n`;
      });
      ft += '}\n';
      files[`common/national_focus/${tag.toLowerCase()}_focus.txt`] = ft;

      // Events
      let ev = `add_namespace = ${tag.toLowerCase()}_events\n`;
      (p.events || []).forEach(e => {
        ev += `\n${e.type || 'country_event'} = {\n\tid = ${e.id}\n\ttitle = ${e.id}.t\n\tdesc = ${e.id}.d\n\tis_triggered_only = yes\n`;
        (e.options || []).forEach((o, i) => {
          ev += `\toption = {\n\t\tname = ${e.id}.${String.fromCharCode(97 + i)}\n${(o.effect || '').split('\n').map(l => '\t\t' + l).join('\n')}\n\t}\n`;
        });
        ev += '}\n';
      });
      files[`events/${tag.toLowerCase()}_events.txt`] = ev;

      // Decisions
      let dec = '';
      (p.decisions || []).forEach(d => {
        dec += `${d.category || 'political_actions'} = {\n\t${d.id} = {\n\t\tcost = ${d.cost || 50}\n\t\tdays_remove = ${d.days || 60}\n\t\tcomplete_effect = {\n${(d.effect || '').split('\n').map(l => '\t\t\t' + l).join('\n')}\n\t\t}\n\t}\n}\n\n`;
      });
      if (dec) files[`common/decisions/${tag.toLowerCase()}_decisions.txt`] = dec;

      // Localisation UTF-8-BOM (added by backend)
      let yml = 'l_english:\n';
      const seen = {};
      (p.localisation || []).forEach(row => {
        if (!row.key || seen[row.key]) return;
        seen[row.key] = true;
        yml += ` ${row.key}:0 "${(row.value || '').replace(/"/g, '\\"')}"\n`;
      });
      (p.focuses || []).forEach(f => {
        if (!seen[f.id]) { yml += ` ${f.id}:0 "${(f.title || f.id).replace(/"/g, '\\"')}"\n`; seen[f.id] = true; }
        if (!seen[f.id + '_desc']) { yml += ` ${f.id}_desc:0 "${(f.desc || '').replace(/"/g, '\\"')}"\n`; seen[f.id + '_desc'] = true; }
      });
      files[`localisation/english/${tag.toLowerCase()}_l_english.yml`] = yml;
      return files;
    }
  };
})();
