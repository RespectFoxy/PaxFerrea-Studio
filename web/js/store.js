/* Pax Ferrea Studio — Reactive State, i18n & Project Storage
 * Creators: RespectFoxy & AntiGravity
 */
(function () {
  const STORAGE_KEY = 'pax_ferrea_studio_state_v1';

  const _builtin = window.PFS_BUILTIN_I18N || {};
  const I18N = {
    it: Object.assign({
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
    }, _builtin.it || {}),
    en: Object.assign({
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
    }, _builtin.en || {})
  };

  function createDemoProject() {
    return {
      name: 'Nessuna Mod selezionata',
      tag: '---',
      treeId: 'custom_focus_tree',
      focuses: [],
      nation: {
        tag: '---',
        name: 'Seleziona una Nazione',
        leader: '—',
        rulingIdeology: 'neutrality',
        subIdeology: '',
        color: '#4a5a75',
        portraitDataUrl: '',
        flagDataUrl: '',
        parties: [
          { id: 'democratic', label: 'Democratic', color: '#3076cc', pct: 25 },
          { id: 'communism', label: 'Communism', color: '#c42a2a', pct: 25 },
          { id: 'fascism', label: 'Fascism', color: '#b56c2c', pct: 25 },
          { id: 'neutrality', label: 'Non-Aligned', color: '#8f9aa8', pct: 25 }
        ],
        spirits: [],
        parliament: {
          title: 'Parlamento',
          totalSeats: 100,
          majority: 51,
          factions: []
        }
      },
      events: [],
      decisions: [],
      localisation: []
    };
  }

  function defaultPrefs() {
    return {
      theme: 'imperial-brass',
      accent: '#d4af63',
      accent2: '',
      customColors: {},
      iconStyle: 'hybrid',
      sidebarWidth: 252,
      sidebarPos: 'left',
      sidebarCollapsed: false,
      density: 'comfortable',
      surfaceStyle: 'glass',
      bgPattern: 'grid',
      bgImage: '',
      bgImageOpacity: 0.16,
      bgImageBlur: 4,
      font: 'ui',
      displayFont: 'serif',
      scale: 1,
      radius: 10,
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
        const proj = parsed.project || {};
        const isOldDemo = (proj.name === 'Progetto Demo — Ordine dei Compromessi') || (proj.tag === 'DIE' && proj.treeId === 'die_imperial_focus');
        return {
          prefs: Object.assign(defaultPrefs(), parsed.prefs || {}),
          project: isOldDemo ? createDemoProject() : Object.assign(createDemoProject(), proj)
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
        const nextJson = JSON.stringify(this.project);
        if (!this._inHistoryOp && !this._fromRemotePull) {
          if (this.history.current && nextJson !== this.history.current) {
            this.history.past.push(this.history.current);
            if (this.history.past.length > 60) this.history.past.shift();
            this.history.future = [];
          }
          this.history.current = nextJson;
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ prefs: this.prefs, project: this.project }));
      } catch (e) {}
      if (this.updateHistoryButtons) this.updateHistoryButtons();
      if (!this._fromRemotePull && this.collab && this.collab.prefs && this.collab.prefs.enabled && this.collab.pushState) {
        this.collab.pushState('Auto-sync');
      }
    },

    history: { past: [], future: [], baseline: null, current: null },

    captureBaseline: function () {
      try {
        const snap = JSON.stringify(this.project);
        this.history.baseline = JSON.parse(snap);
        this.history.current = snap;
        this.history.past = [];
        this.history.future = [];
      } catch (e) {}
      if (this.updateHistoryButtons) this.updateHistoryButtons();
    },

    snapshot: function () {
      try {
        const cur = JSON.stringify(this.project);
        if (!this.history.current) { this.history.current = cur; return; }
        if (this.history.current !== cur) {
          this.history.past.push(this.history.current);
          if (this.history.past.length > 60) this.history.past.shift();
          this.history.future = [];
          this.history.current = cur;
          this.updateHistoryButtons();
        }
      } catch (e) {}
    },

    updateHistoryButtons: function () {
      const u = document.getElementById('sab-undo');
      const r = document.getElementById('sab-redo');
      if (this.currentView === 'map' && typeof window.pfMapHistoryCounts === 'function') {
        const mc = window.pfMapHistoryCounts();
        if (u) { u.disabled = !mc.undo; u.title = `Annulla ultimo tratto / modifica mappa (Ctrl+Z) · ${mc.undo} passi`; }
        if (r) { r.disabled = !mc.pending; r.title = `Modifiche in bozza mappa: ${mc.pending}`; }
        return;
      }
      if (u) {
        u.disabled = !this.history.past.length;
        u.title = `Annulla ultima modifica (Ctrl+Z) · ${this.history.past.length} passi`;
      }
      if (r) {
        r.disabled = !this.history.future.length;
        r.title = `Ripristina modifica (Ctrl+Y) · ${this.history.future.length} passi`;
      }
    },

    undo: function () {
      if (this.currentView === 'map' && typeof window.pfMapUndo === 'function') {
        window.pfMapUndo(); return;
      }
      if (!this.history.past.length) return this.toast(this.prefs.lang === 'en' ? 'Nothing to undo.' : 'Nessuna modifica da annullare.', 'err');
      this._inHistoryOp = true;
      try {
        this.history.future.push(JSON.stringify(this.project));
        const prev = this.history.past.pop();
        this.project = JSON.parse(prev);
        this.history.current = prev;
        if (Array.isArray(this.project.focuses) && this.project.focuses.length && !this.project.focuses.some(f => f.id === this.selectedFocusId)) {
          this.selectedFocusId = this.project.focuses[0].id;
        }
        this.save();
        this.applyPrefs();
        const nav = document.querySelector('.nav-item.active');
        if (nav) nav.click();
        this.toast(this.prefs.lang === 'en' ? 'Undone (Ctrl+Z)' : '↶ Annullato (Ctrl+Z)', 'ok');
      } catch (e) {}
      finally { this._inHistoryOp = false; this.updateHistoryButtons(); }
    },

    redo: function () {
      if (!this.history.future.length) return this.toast(this.prefs.lang === 'en' ? 'Nothing to redo.' : 'Nessuna modifica da ripristinare.', 'err');
      this._inHistoryOp = true;
      try {
        this.history.past.push(JSON.stringify(this.project));
        const next = this.history.future.pop();
        this.project = JSON.parse(next);
        this.history.current = next;
        if (Array.isArray(this.project.focuses) && this.project.focuses.length && !this.project.focuses.some(f => f.id === this.selectedFocusId)) {
          this.selectedFocusId = this.project.focuses[0].id;
        }
        this.save();
        this.applyPrefs();
        const nav = document.querySelector('.nav-item.active');
        if (nav) nav.click();
        this.toast(this.prefs.lang === 'en' ? 'Redone (Ctrl+Y)' : '↷ Ripristinato (Ctrl+Y)', 'ok');
      } catch (e) {}
      finally { this._inHistoryOp = false; this.updateHistoryButtons(); }
    },

    resetSection: function (view) {
      if (view === 'map' && typeof window.pfMapDiscard === 'function') {
        window.pfMapDiscard(); return;
      }
      if (!this.history.baseline) return this.toast('Nessuno stato iniziale da ripristinare.', 'err');
      this.snapshot();
      const b = this.history.baseline;
      if (view === 'nation' && b.nation) {
        this.project.nation = JSON.parse(JSON.stringify(b.nation));
        this.project.tag = this.project.nation.tag || this.project.tag;
      } else if (view === 'focus' && b.focuses) {
        this.project.focuses = JSON.parse(JSON.stringify(b.focuses));
      } else if (view === 'events') {
        if (b.events) this.project.events = JSON.parse(JSON.stringify(b.events));
        if (b.decisions) this.project.decisions = JSON.parse(JSON.stringify(b.decisions));
      } else if (view === 'loc' && b.localisation) {
        this.project.localisation = JSON.parse(JSON.stringify(b.localisation));
      } else {
        this.project = JSON.parse(JSON.stringify(b));
      }
      this.save();
      this.applyPrefs();
      const nav = document.querySelector('.nav-item.active');
      if (nav) nav.click();
      this.toast('↺ Sezione ripristinata (premi Ctrl+Z per annullare)', 'ok');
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

    gameIcon: function (spriteName, fallbackIcon, size) {
      const sz = size || 18;
      if (this.hoi4Icon) return this.hoi4Icon(spriteName, fallbackIcon || 'star', { size: sz });
      const url = this.resolveSpriteUrl(spriteName);
      if (!spriteName) return this.icon ? this.icon(fallbackIcon || 'star', { size: sz }) : '';
      return `<img src="${url}" alt="" style="width:${sz}px;height:${sz}px;object-fit:contain;vertical-align:middle" onerror="this.style.display='none'">`;
    },

    editingFocusGfxId: null,

    t: function (key) {
      const dict = I18N[this.prefs.lang] || I18N.it;
      return dict[key] || (I18N.en && I18N.en[key]) || (I18N.it && I18N.it[key]) || key;
    },

    languages: [],

    loadLanguages: async function () {
      try {
        const res = await fetch('/api/lang/list').then(r => r.json());
        if (res && res.ok && Array.isArray(res.languages)) {
          this.languages = res.languages;
          res.languages.forEach(lp => {
            if (lp && lp.code && lp.strings) I18N[lp.code] = Object.assign({}, I18N[lp.code] || {}, lp.strings);
          });
          if (res.active && !localStorage.getItem('pf_lang_user_set')) {
            this.prefs.lang = res.active;
          }
          this.applyPrefs();
        }
      } catch (_) {}
    },

    setLanguage: async function (code) {
      if (!code) return;
      this.prefs.lang = code;
      try { localStorage.setItem('pf_lang_user_set', '1'); } catch (_) {}
      this.save();
      this.applyPrefs();
      try {
        await fetch('/api/lang/set', { method: 'POST', body: JSON.stringify({ lang: code }) });
      } catch (_) {}
      const activeNav = document.querySelector('.nav-item.active');
      if (activeNav) activeNav.click();
      this.toast(code === 'en' ? 'Language switched to English (UK)' : ('Lingua impostata: ' + code.toUpperCase()), 'ok');
    },

    _translating: false,
    _enRules: null,

    translateText: function (str) {
      if (!str || this.prefs.lang === 'it') return str;
      this._buildEnRules();
      let out = String(str);
      for (let i = 0; i < this._enRules.length; i++) {
        const r = this._enRules[i];
        out = out.replace(r.re, '$1' + r.val);
      }
      return out;
    },

    _buildEnRules: function () {
      if (this._enRules) return;
      const dict = Object.assign({}, window.PFS_EN_DICT || {});
      const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      this._enRules = Object.keys(dict)
        .sort((a, b) => b.length - a.length)
        .map(k => ({
          re: new RegExp('(^|[^A-Za-zÀ-ÿ0-9_])' + esc(k) + '(?=$|[^A-Za-zÀ-ÿ0-9_])', 'g'),
          val: dict[k]
        }));
    },

    translateSubtree: function (rootEl) {
      if (!rootEl || this.prefs.lang === 'it' || this._translating) return;
      this._buildEnRules();
      const applyNode = (node) => {
        const parent = node.parentNode;
        if (!parent || parent.tagName === 'SCRIPT' || parent.tagName === 'STYLE' || parent.tagName === 'TEXTAREA' || parent.tagName === 'CODE') return;
        const orig = node.nodeValue;
        if (!orig || !orig.trim()) return;
        const out = this.translateText(orig);
        if (out !== orig) node.nodeValue = out;
      };
      const applyAttrs = (el) => {
        if (!el || el.nodeType !== 1) return;
        ['title', 'placeholder', 'aria-label'].forEach(attr => {
          const val = el.getAttribute(attr);
          if (val && val.trim()) {
            const out = this.translateText(val);
            if (out !== val) el.setAttribute(attr, out);
          }
        });
      };
      this._translating = true;
      try {
        if (rootEl.nodeType === 3) {
          applyNode(rootEl);
        } else if (rootEl.nodeType === 1) {
          applyAttrs(rootEl);
          const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null, false);
          let n;
          while ((n = walker.nextNode())) applyNode(n);
          rootEl.querySelectorAll('[title],[placeholder],[aria-label]').forEach(applyAttrs);
        }
      } finally {
        this._translating = false;
      }
    },

    applyPrefs: function () {
      const root = document.documentElement;
      const p = this.prefs;
      root.setAttribute('data-theme', p.theme || 'imperial-brass');
      root.setAttribute('data-density', p.density || 'comfortable');
      root.setAttribute('data-surface', p.surfaceStyle || 'glass');
      root.setAttribute('data-pattern', p.bgPattern || 'grid');
      root.setAttribute('data-sidebar-pos', p.sidebarPos || 'left');

      const appEl = document.getElementById('app');
      if (appEl) appEl.classList.toggle('collapsed', !!p.sidebarCollapsed);

      const cc = p.customColors || {};
      const setOrClear = (prop, val) => { if (val) root.style.setProperty(prop, val); else root.style.removeProperty(prop); };
      setOrClear('--accent', p.accent || '');
      setOrClear('--accent-2', p.accent2 || '');
      setOrClear('--bg-0', cc.bg0 || '');
      setOrClear('--bg-1', cc.bg1 || '');
      setOrClear('--bg-2', cc.bg2 || '');
      setOrClear('--text', cc.text || '');
      setOrClear('--text-muted', cc.textMuted || '');
      setOrClear('--border', cc.border || '');

      root.style.setProperty('--sidebar-w', (p.sidebarWidth || 252) + 'px');
      root.style.setProperty('--ui-scale', String(p.scale || 1));
      root.style.setProperty('--radius', (p.radius != null ? p.radius : 10) + 'px');

      const fonts = {
        ui: '"Segoe UI", system-ui, -apple-system, sans-serif',
        serif: '"Georgia", "Times New Roman", serif',
        mono: '"Cascadia Code", "Consolas", monospace'
      };
      root.style.setProperty('--font-ui', fonts[p.font] || fonts.ui);
      root.style.setProperty('--font-display', fonts[p.displayFont || 'serif'] || fonts.serif);
      document.body.classList.toggle('reduce-motion', !!p.reduceMotion);
      document.documentElement.lang = p.lang || 'it';

      // Custom wallpaper background layer
      const wp = document.getElementById('bg-wallpaper-layer');
      if (wp) {
        if (p.bgImage) {
          wp.style.backgroundImage = `url("${p.bgImage}")`;
          wp.style.opacity = String(p.bgImageOpacity != null ? p.bgImageOpacity : 0.16);
          wp.style.filter = `blur(${p.bgImageBlur != null ? p.bgImageBlur : 4}px)`;
          wp.classList.add('active');
        } else {
          wp.style.backgroundImage = 'none';
          wp.classList.remove('active');
        }
      }

      document.querySelectorAll('[data-i18n]').forEach(el => {
        el.textContent = this.t(el.getAttribute('data-i18n'));
      });
      document.querySelectorAll('[data-i18n-title]').forEach(el => {
        el.setAttribute('title', this.t(el.getAttribute('data-i18n-title')));
      });
      document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        el.setAttribute('placeholder', this.t(el.getAttribute('data-i18n-placeholder')));
      });

      const bIt = document.getElementById('btn-lang-it');
      const bEn = document.getElementById('btn-lang-en');
      if (bIt) bIt.classList.toggle('active', this.prefs.lang === 'it');
      if (bEn) bEn.classList.toggle('active', this.prefs.lang === 'en');

      const pill = document.getElementById('project-pill');
      const n = this.project.nation || {};
      if (pill) {
        const tag = n.tag || this.project.tag || '---';
        const nm = (tag === '---') ? this.t('no_mod') : (n.name || this.project.name || '');
        pill.textContent = (tag === '---') ? nm : (tag + ' — ' + nm);
      }
      const nsFlag = document.getElementById('ns-flag');
      const nsName = document.getElementById('ns-name');
      if (nsFlag) {
        if (n.flagDataUrl) nsFlag.innerHTML = `<img src="${n.flagDataUrl}" alt="">`;
        else { nsFlag.textContent = n.tag || '---'; nsFlag.style.background = n.color || '#334155'; }
      }
      if (nsName) {
        const isUnset = !n.tag || n.tag === '---';
        nsName.textContent = isUnset ? this.t('no_nation') : (n.name || this.project.name || this.t('no_nation'));
      }

      if (this.syncShellIcons) this.syncShellIcons();
      if (this.prefs.lang !== 'it') this.translateSubtree(document.body);
    },

    normPrereqGroups: function (prereqs) {
      const out = [];
      (prereqs || []).forEach(item => {
        if (Array.isArray(item)) {
          const clean = item.map(x => String(x || '').trim()).filter(Boolean);
          const uniq = clean.filter((v, i) => clean.indexOf(v) === i);
          if (uniq.length) out.push(uniq);
        } else {
          const s = String(item || '').trim();
          if (s) out.push([s]);
        }
      });
      return out;
    },

    normalizeFocusFromBackend: function (f) {
      const rawGroups = this.normPrereqGroups(f.prerequisites);
      const prereqs = rawGroups.map(g => g.length === 1 ? g[0] : g);
      return {
        id: f.id,
        locKey: f.loc_key || f.text || f.id,
        hasLoc: !!f.has_loc,
        title: (f.title != null && String(f.title).trim() !== '') ? String(f.title) : '',
        desc: f.desc || '',
        icon: '⭐',
        sprite: f.icon || 'GFX_goal_generic_construct_civ_factory',
        x: f.x || 0,
        y: f.y || 0,
        cost: f.cost || 10,
        relative_position_id: f.relative_position_id || '',
        prerequisites: prereqs,
        mutually_exclusive: f.mutually_exclusive || [],
        reward: (f.completion_reward || '').trim(),
        available: (f.available || '').trim(),
        bypass: (f.bypass || '').trim(),
        ai_factor: f.ai_factor != null ? f.ai_factor : 10
      };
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
        const focuses = (detail.focuses || []).map(f => this.normalizeFocusFromBackend(f));
        const rawLeaders = Array.isArray(detail.leaders) ? detail.leaders : [];
        const leaders = rawLeaders.map(ld => ({
          id: ld.id || (newTag + '_leader'),
          nameKey: ld.name_key || ld.id || '',
          name: ld.name || ld.id || 'Leader',
          ideologyGroup: ld.ideology_group || (detail.ruling_party || 'neutrality'),
          subIdeology: ld.sub_ideology || ld.ideology_group || (detail.ruling_party || 'neutrality'),
          portraitSprite: ld.portrait_sprite || '',
          portraitUrl: ld.portrait_url || '',
          traits: Array.isArray(ld.traits) ? ld.traits : [],
          desc: ld.desc || '',
          expire: ld.expire || '1965.1.1.1',
          recruitedAtStart: ld.recruited !== false,
          isActive: !!(detail.active_leader && detail.active_leader.id === ld.id)
        }));
        const activeLd = leaders.find(l => l.isActive) || leaders[0] || null;
        const rawPv = Array.isArray(detail.party_variants) ? detail.party_variants : [];
        const partyVariants = rawPv.map(pv => ({
          id: pv.id,
          ideology: pv.ideology || 'neutrality',
          shortKey: pv.short_key || pv.id,
          shortName: pv.short_name || pv.ideology || 'Party',
          longKey: pv.long_key || (pv.id + '_long'),
          longName: pv.long_name || pv.short_name || pv.ideology || 'Party',
          isDefault: pv.is_default !== false
        }));
        p.tag = newTag;
        p.name = detail.name || newTag;
        p.treeId = detail.focus_tree_id || (newTag.toLowerCase() + '_focus');
        p.nation = {
          tag: newTag, name: detail.name || newTag,
          leader: activeLd ? activeLd.name : 'Leader',
          origin: detail.origin || 'mod',
          historyRelPath: detail.history_rel_path || `history/countries/${newTag} - ${detail.name || newTag}.txt`,
          rawHistoryBase: detail.raw_history || '',
          focusRelPath: detail.focus_rel_path || `common/national_focus/${newTag.toLowerCase()}_focus.txt`,
          capital: detail.capital || 1,
          rulingIdeology: detail.ruling_party || 'neutrality',
          subIdeology: activeLd ? activeLd.subIdeology : '',
          color: detail.color || '#c29430',
          flagDataUrl: detail.flag_url || '',
          portraitDataUrl: activeLd ? activeLd.portraitUrl : '',
          leaders: leaders,
          partyVariants: partyVariants,
          ideologySubtypes: detail.ideology_subtypes || {},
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
      this.captureBaseline();
      this.save();
      this.applyPrefs();
    },

    toast: function (msg, kind) {
      const wrap = document.getElementById('toasts');
      if (!wrap) return;
      const div = document.createElement('div');
      div.className = 'toast ' + (kind || '');
      div.textContent = this.translateText ? this.translateText(msg) : msg;
      wrap.appendChild(div);
      setTimeout(() => { div.style.opacity = '0'; setTimeout(() => div.remove(), 220); }, 3200);
    },

    escapeHtml: function (str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    },

    formatHoi4Text: function (str) {
      let s = this.escapeHtml(str || '');
      // 1. Convert both literal "\n" and actual newlines into <br>
      s = s.replace(/\\n/g, '<br>').replace(/\r?\n/g, '<br>');

      // 2. Render all HOI4 texticons (£name) as real GFX sprite with smart emoji fallback
      const iconFallback = (name) => {
        const k = name.toLowerCase();
        if (k.includes('stability') || k.includes('stab')) return '🏛';
        if (k.includes('war_support') || k.includes('war')) return '⚔';
        if (k.includes('pol_power') || k.includes('political')) return '⚖';
        if (k.includes('manpower') || k.includes('pop')) return '👥';
        if (k.includes('civ') || k.includes('industrial')) return '🏭';
        if (k.includes('mil') || k.includes('arms')) return '🔧';
        if (k.includes('dock') || k.includes('navy') || k.includes('naval')) return '⚓';
        if (k.includes('air')) return '✈';
        if (k.includes('army') || k.includes('xp') || k.includes('exp')) return '🎖';
        if (k.includes('command')) return '⭐';
        if (k.includes('consumer')) return '📦';
        if (k.includes('research') || k.includes('tech')) return '🔬';
        if (k.includes('fuel') || k.includes('oil')) return '🛢';
        if (k.includes('efficiency') || k.includes('output')) return '⚙';
        if (k.includes('convoy')) return '🚢';
        return '✦';
      };
      s = s.replace(/£([A-Za-z0-9_]+)/g, (_, icon) => {
        const fb = iconFallback(icon);
        return `<span title="£${icon}" style="display:inline-flex;align-items:center;vertical-align:middle;margin:0 2px"><img src="/api/gfx/sprite-img?name=${encodeURIComponent('GFX_' + icon)}" style="width:16px;height:16px;object-fit:contain" onerror="this.style.display='none';this.nextElementSibling.style.display='inline'"><span style="display:none;font-size:0.95em">${fb}</span></span>`;
      });

      // 3. Stateful parser for all HOI4 color codes (§G, §R, §Y, §B, §W, §O, §H, §L, §g, §C, §M, §t, §!)
      const COLOR_MAP = {
        G: '#4cd090', R: '#e86666', Y: '#f0c96d', B: '#5eb3ff', W: '#ffffff',
        O: '#f29f4b', H: '#ffd966', L: '#8fd18f', g: '#9ea8b8', C: '#4ad2ff',
        M: '#d18be8', t: '#3fcfb5'
      };
      let out = '';
      let openSpan = false;
      for (let i = 0; i < s.length; i++) {
        if (s[i] === '§' && i + 1 < s.length) {
          const code = s[i + 1];
          if (code === '!') {
            if (openSpan) { out += '</span>'; openSpan = false; }
            i++; continue;
          }
          if (COLOR_MAP[code]) {
            if (openSpan) out += '</span>';
            out += `<span style="color:${COLOR_MAP[code]};font-weight:600">`;
            openSpan = true;
            i++; continue;
          }
        }
        out += s[i];
      }
      if (openSpan) out += '</span>';

      // 4. Subtle styling for dynamic tokens ([Root.GetName] / $VAR$)
      out = out.replace(/\[([A-Za-z0-9_.]+)\]/g, '<span style="background:rgba(212,175,99,0.16);border:1px solid rgba(212,175,99,0.35);border-radius:3px;padding:0 3px;font-size:0.86em">[$1]</span>');
      return out;
    },

    mountHoi4TextToolbar: function (ta) {
      if (!ta || ta.dataset.hoi4Tb) return;
      ta.dataset.hoi4Tb = '1';
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:3px;margin:4px 0;padding:4px 6px;border-radius:6px;background:rgba(255,255,255,0.03);border:1px solid var(--border);align-items:center';
      const colors = [
        { lbl: 'Verde', code: 'G', col: '#4cd090' },
        { lbl: 'Rosso', code: 'R', col: '#e86666' },
        { lbl: 'Oro', code: 'Y', col: '#f0c96d' },
        { lbl: 'Blu', code: 'B', col: '#5eb3ff' },
        { lbl: 'Bianco', code: 'W', col: '#fff' }
      ];
      const icons = [
        { lbl: '⚖ PP', tag: '£pol_power' },
        { lbl: '🏛 Stab', tag: '£stability_texticon' },
        { lbl: '⚔ War', tag: '£war_support_texticon' },
        { lbl: '🏭 Civ', tag: '£civ_factory' },
        { lbl: '🔧 Mil', tag: '£mil_factory' },
        { lbl: '👥 MP', tag: '£manpower_texticon' },
        { lbl: '🎖 XP', tag: '£army_experience' }
      ];
      const insertAtCursor = (prefix, suffix) => {
        const s = ta.selectionStart || 0, e = ta.selectionEnd || 0;
        const val = ta.value || '';
        const sel = val.slice(s, e) || (suffix ? 'testo' : '');
        ta.value = val.slice(0, s) + prefix + sel + (suffix || '') + val.slice(e);
        ta.focus();
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        updatePrev();
      };
      colors.forEach(c => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'btn btn-sm';
        b.style.cssText = `padding:1px 6px;font-size:0.68rem;border-color:${c.col};color:${c.col}`;
        b.textContent = c.lbl; b.title = `Colora il testo selezionato (§${c.code}...§!)`;
        b.onclick = () => insertAtCursor(`§${c.code}`, '§!');
        wrap.appendChild(b);
      });
      const nl = document.createElement('button');
      nl.type = 'button'; nl.className = 'btn btn-sm';
      nl.style.cssText = 'padding:1px 6px;font-size:0.68rem'; nl.textContent = '↵ A capo';
      nl.onclick = () => insertAtCursor('\\n', '');
      wrap.appendChild(nl);
      icons.forEach(ic => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'btn btn-sm';
        b.style.cssText = 'padding:1px 5px;font-size:0.66rem';
        b.textContent = ic.lbl; b.title = `Inserisci icona di gioco ${ic.tag}`;
        b.onclick = () => insertAtCursor(ic.tag + ' ', '');
        wrap.appendChild(b);
      });
      const hint = document.createElement('div');
      hint.style.cssText = 'width:100%;font-size:0.63rem;color:var(--text-dim)';
      hint.innerHTML = 'Seleziona una parola e clicca un colore (es. <code>§G+5%§!</code>) o aggiungi un\'icona <code>£...</code>.';
      wrap.appendChild(hint);

      const prev = document.createElement('div');
      prev.style.cssText = 'margin-top:4px;padding:6px 8px;border-radius:6px;background:#141a26;border:1px solid rgba(212,175,99,0.28);font-size:0.74rem;line-height:1.4;min-height:24px';
      const updatePrev = () => { prev.innerHTML = ta.value ? PFS.formatHoi4Text(ta.value) : '<span style="color:var(--text-dim)">Anteprima in gioco...</span>'; };
      ta.addEventListener('input', updatePrev);
      ta.parentNode.insertBefore(wrap, ta);
      ta.parentNode.insertBefore(prev, ta.nextSibling);
      updatePrev();
    },

    getActiveLeader: function (nation, leaderIdOverride) {
      const n = nation || this.project.nation || {};
      const list = Array.isArray(n.leaders) ? n.leaders : [];
      if (leaderIdOverride) {
        const hit = list.find(l => l.id === leaderIdOverride);
        if (hit) return hit;
      }
      return list.find(l => l.isActive)
        || list.find(l => l.recruitedAtStart && l.ideologyGroup === n.rulingIdeology)
        || list.find(l => l.recruitedAtStart)
        || list[0]
        || { id: (n.tag || 'TAG') + '_leader', name: n.leader || 'Leader', ideologyGroup: n.rulingIdeology || 'neutrality', subIdeology: n.subIdeology || n.rulingIdeology || 'neutrality', portraitUrl: n.portraitDataUrl || '', portraitSprite: '', traits: [], desc: '' };
    },

    getActiveParty: function (nation, ideology, variantIdOverride) {
      const n = nation || this.project.nation || {};
      const list = Array.isArray(n.partyVariants) ? n.partyVariants : [];
      if (variantIdOverride) {
        const hit = list.find(v => v.id === variantIdOverride);
        if (hit) return hit;
      }
      const ideo = ideology || n.rulingIdeology || 'neutrality';
      return list.find(v => v.ideology === ideo && v.isDefault)
        || list.find(v => v.ideology === ideo)
        || { id: (n.tag || 'TAG') + '_' + ideo + '_party', ideology: ideo, shortName: ideo.charAt(0).toUpperCase() + ideo.slice(1), longName: ideo.charAt(0).toUpperCase() + ideo.slice(1) };
    },

    buildPoliticalEffectSnippet: function (kind, opts) {
      const o = opts || {};
      const n = this.project.nation || {};
      if (kind === 'promote_leader') {
        const ld = (n.leaders || []).find(l => l.id === o.leaderId);
        if (!ld) return '';
        const lines = [];
        if (!ld.recruitedAtStart) lines.push(`recruit_character = ${ld.id}`);
        lines.push(`promote_character = { character = ${ld.id} ideology = ${ld.subIdeology || ld.ideologyGroup || 'conservatism'} }`);
        return lines.join('\n');
      }
      if (kind === 'retire_leader') {
        return o.leaderId ? `retire_character = ${o.leaderId}` : '';
      }
      if (kind === 'set_party_name') {
        const pv = (n.partyVariants || []).find(v => v.id === o.partyId);
        if (!pv) return '';
        return `set_party_name = { ideology = ${pv.ideology} long_name = ${pv.longKey || (pv.id + '_long')} name = ${pv.shortKey || pv.id} }`;
      }
      if (kind === 'set_politics') {
        return `set_politics = { ruling_party = ${o.ideology || 'democratic'} elections_allowed = ${o.elections === false ? 'no' : 'yes'} }`;
      }
      if (kind === 'add_popularity') {
        const val = ((parseFloat(o.pct) || 10) / 100).toFixed(2);
        return `add_popularity = { ideology = ${o.ideology || 'democratic'} popularity = ${val} }`;
      }
      return '';
    },

    mountPoliticalEffectInserter: function (containerEl, onInsertCode) {
      if (!containerEl) return;
      const n = this.project.nation || {};
      const leaders = Array.isArray(n.leaders) ? n.leaders : [];
      const pvs = Array.isArray(n.partyVariants) ? n.partyVariants : [];
      const parties = Array.isArray(n.parties) ? n.parties : [];
      const isEn = this.prefs.lang === 'en';
      containerEl.innerHTML = `
        <div class="pol-fx-bar">
          <span class="pol-fx-lbl">${this.icon ? this.icon('crown', { size: 12 }) : ''} ${isEn ? 'Political Effect:' : 'Effetto Politico:'}</span>
          <select class="pol-fx-kind" style="flex:1;min-width:145px">
            <option value="promote_leader">${isEn ? 'Promote / Switch Leader' : 'Promuovi / Cambia Leader'}</option>
            <option value="retire_leader">${isEn ? 'Retire Leader' : 'Ritira Leader'}</option>
            <option value="set_party_name">${isEn ? 'Switch Party Name (Loc.)' : 'Cambia Nome Partito (Loc.)'}</option>
            <option value="set_politics">${isEn ? 'Change Ruling Ideology' : 'Cambia Ideologia al Governo'}</option>
            <option value="add_popularity">${isEn ? 'Add Party Popularity (+10%)' : 'Aggiungi Popolarità (+10%)'}</option>
          </select>
          <select class="pol-fx-target" style="flex:1;min-width:145px"></select>
          <button type="button" class="btn btn-sm btn-accent pol-fx-add">${this.icon ? this.icon('plus', { size: 12 }) : '+'} ${isEn ? 'Insert' : 'Inserisci'}</button>
        </div>
      `;
      const kindSel = containerEl.querySelector('.pol-fx-kind');
      const tgtSel = containerEl.querySelector('.pol-fx-target');
      const addBtn = containerEl.querySelector('.pol-fx-add');
      const fillTargets = () => {
        const k = kindSel.value;
        if (k === 'promote_leader' || k === 'retire_leader') {
          tgtSel.innerHTML = leaders.length
            ? leaders.map(l => `<option value="${this.escapeHtml(l.id)}">${this.escapeHtml(l.name)} (${this.escapeHtml(l.ideologyGroup)})</option>`).join('')
            : `<option value="">${isEn ? '(Create a leader first)' : '(Crea prima un leader)'}</option>`;
        } else if (k === 'set_party_name') {
          tgtSel.innerHTML = pvs.length
            ? pvs.map(v => `<option value="${this.escapeHtml(v.id)}">[${this.escapeHtml(v.ideology)}] ${this.escapeHtml(v.shortName)} — ${this.escapeHtml(v.longName)}</option>`).join('')
            : `<option value="">${isEn ? '(Create a party first)' : '(Crea prima un partito)'}</option>`;
        } else {
          tgtSel.innerHTML = (parties.length ? parties : [{ id: 'democratic', label: 'Democratic' }, { id: 'neutrality', label: 'Neutrality' }, { id: 'communism', label: 'Communism' }, { id: 'fascism', label: 'Fascism' }])
            .map(pt => `<option value="${this.escapeHtml(pt.id)}">${this.escapeHtml(pt.label || pt.id)}</option>`).join('');
        }
      };
      kindSel.onchange = fillTargets;
      addBtn.onclick = () => {
        const k = kindSel.value;
        const val = tgtSel.value;
        if (!val) return this.toast(isEn ? 'Select a target first.' : 'Seleziona prima un elemento.', 'err');
        const snippet = this.buildPoliticalEffectSnippet(k, {
          leaderId: val,
          partyId: val,
          ideology: val,
          pct: 10,
          elections: val === 'democratic'
        });
        if (snippet && onInsertCode) onInsertCode(snippet);
      };
      fillTargets();
    },

    showFocusImportWarnings: function (tree, fileName) {
      const warns = (tree && Array.isArray(tree.warnings)) ? tree.warnings : [];
      if (!warns.length) return;
      const isEn = this.prefs.lang === 'en';
      const modal = document.createElement('div');
      modal.className = 'modal-backdrop';
      modal.style.zIndex = '280';
      modal.innerHTML = `
        <div class="modal-card" style="width:min(580px,94vw)">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <h3 style="margin:0;color:var(--warn)">${this.icon ? this.icon('warning', { size: 16 }) : ''} ${isEn ? 'Focus Import Notice' : 'Avviso Importazione Focus'}</h3>
            <button class="icon-btn" id="fiw-close">${this.icon ? this.icon('close', { size: 14 }) : '✕'}</button>
          </div>
          <p style="font-size:0.82rem;color:var(--text-muted);margin:0 0 8px">
            ${isEn
              ? `Imported <strong>${(tree.focuses || []).length}</strong> focuses from <code>${this.escapeHtml(fileName || 'focus.txt')}</code>. <strong>No effects were added automatically.</strong>`
              : `Importati <strong>${(tree.focuses || []).length}</strong> focus da <code>${this.escapeHtml(fileName || 'focus.txt')}</code>. <strong>Nessun effetto è stato aggiunto automaticamente.</strong>`}
          </p>
          <div style="font-size:0.78rem;color:var(--text);background:rgba(240,180,76,0.08);border:1px solid rgba(240,180,76,0.35);border-radius:8px;padding:10px;max-height:220px;overflow-y:auto;margin-bottom:10px">
            <strong style="display:block;margin-bottom:5px">${isEn ? 'Advanced blocks preserved as raw code (not visually editable):' : 'Blocchi avanzati non leggibili visualmente (conservati nel codice):'}</strong>
            <ul style="margin:0;padding-left:18px;line-height:1.5">
              ${warns.map(w => `<li>${this.escapeHtml(w)}</li>`).join('')}
            </ul>
          </div>
          <div style="display:flex;justify-content:flex-end">
            <button class="btn btn-accent btn-sm" id="fiw-ok">${isEn ? 'Got it' : 'Ho capito'}</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      const close = () => modal.remove();
      modal.querySelector('#fiw-close').onclick = close;
      modal.querySelector('#fiw-ok').onclick = close;
      modal.onclick = e => { if (e.target === modal) close(); };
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
        const pg = this.normPrereqGroups(f.prerequisites);
        if (pg.length) lines.push(`- **Prerequisiti:** ${pg.map(g => g.map(x => `\`${x}\``).join(' OPPURE ')).join(', ')}`);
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

    openDevNotesBoard: function () {
      const p = this.project || {};
      p.devNotes = Array.isArray(p.devNotes) ? p.devNotes : [];
      const isEn = this.prefs.lang === 'en';
      const modal = document.createElement('div');
      modal.className = 'modal-backdrop';
      modal.style.zIndex = '270';

      const collectItemNotes = () => {
        const items = [];
        const n = p.nation || {};
        if (n.aiNote && String(n.aiNote).trim()) items.push({ sec: 'Nation', ref: n.tag || 'TAG', text: n.aiNote });
        (p.focuses || []).forEach(f => { if (f.aiNote && String(f.aiNote).trim()) items.push({ sec: 'Focus', ref: f.id, text: f.aiNote }); });
        (p.events || []).forEach(e => { if (e.aiNote && String(e.aiNote).trim()) items.push({ sec: 'Event', ref: e.id, text: e.aiNote }); });
        (p.decisions || []).forEach(d => { if (d.aiNote && String(d.aiNote).trim()) items.push({ sec: 'Decision', ref: d.id, text: d.aiNote }); });
        return items;
      };

      const draw = () => {
        const itemNotes = collectItemNotes();
        const curSec = this.currentView || 'general';
        modal.innerHTML = `
          <div class="modal-card" style="width:min(760px,95vw);max-height:86vh;display:flex;flex-direction:column">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
              <h3 style="margin:0;color:var(--accent-2)">${this.icon ? this.icon('edit', { size: 16 }) : ''} ${isEn ? 'Modder & AI Dev Notes' : 'Note Scrivibili & Richieste Modder / AI'}</h3>
              <button class="icon-btn" id="dn-close">${this.icon ? this.icon('close', { size: 15 }) : '✕'}</button>
            </div>
            <p style="font-size:0.78rem;color:var(--text-muted);margin:0 0 10px">${isEn ? 'Write down missing features, bugs or requests for any section. Notes auto-sync live and can be copied as Markdown for AI development.' : 'Scrivi funzioni mancanti, bug o richieste per qualsiasi sezione. Le note si sincronizzano live e puoi copiarle in Markdown per l\'AI.'}</p>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
              <select id="dn-sec" style="width:130px">
                ${['general', 'focus', 'nation', 'events', 'decisions', 'loc', 'map', 'gui', 'gfx'].map(s => `<option value="${s}" ${curSec===s?'selected':''}>${s}</option>`).join('')}
              </select>
              <input id="dn-text" type="text" placeholder="${isEn ? 'Write a note or missing feature request...' : 'Scrivi una nota o richiesta funzione mancante...'}" style="flex:1;min-width:200px">
              <button class="btn btn-accent btn-sm" id="dn-add">${this.icon ? this.icon('plus', { size: 13 }) : '+'} ${isEn ? 'Add' : 'Aggiungi'}</button>
            </div>
            <div style="overflow-y:auto;flex:1;display:flex;flex-direction:column;gap:6px;margin-bottom:10px;padding-right:4px">
              ${p.devNotes.map((nt, i) => `
                <div class="card" style="padding:8px 10px;display:flex;align-items:flex-start;gap:8px;opacity:${nt.done?0.55:1}">
                  <input type="checkbox" class="dn-done" data-i="${i}" ${nt.done?'checked':''} style="margin-top:3px">
                  <div style="flex:1;min-width:0">
                    <div style="font-size:0.7rem;color:var(--accent-2);font-weight:700">[${this.escapeHtml(nt.section || 'general')}] ${this.escapeHtml(nt.author || 'Modder')} · ${this.escapeHtml(nt.ts || '')}</div>
                    <div style="font-size:0.82rem;text-decoration:${nt.done?'line-through':'none'}">${this.escapeHtml(nt.text)}</div>
                  </div>
                  <button class="icon-btn dn-del" data-i="${i}">${this.icon ? this.icon('trash', { size: 13 }) : '✕'}</button>
                </div>
              `).join('') || `<p style="color:var(--text-dim);font-size:0.8rem;margin:4px 0">${isEn ? 'No general notes yet.' : 'Nessuna nota generale.'}</p>`}
              ${itemNotes.length ? `<h4 style="margin:10px 0 4px;color:var(--accent-2);font-size:0.82rem">${isEn ? 'Per-Item Notes (Focus / Events / Decisions / Nation)' : 'Note sui singoli elementi (Focus / Eventi / Decisioni / Nazione)'}</h4>` + itemNotes.map(it => `
                <div class="card" style="padding:7px 10px">
                  <div style="font-size:0.7rem;color:var(--text-dim);font-weight:700">[${this.escapeHtml(it.sec)}] <code>${this.escapeHtml(it.ref)}</code></div>
                  <div style="font-size:0.82rem">${this.escapeHtml(it.text)}</div>
                </div>
              `).join('') : ''}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">
              <button class="btn btn-sm" id="dn-copy">${this.icon ? this.icon('copy', { size: 13 }) : ''} ${isEn ? 'Copy All Notes (Markdown)' : 'Copia tutte le Note (Markdown)'}</button>
              <button class="btn btn-accent btn-sm" id="dn-export">${this.icon ? this.icon('download', { size: 13 }) : ''} ${isEn ? 'Export AI Guide (.md)' : 'Esporta Guida Modder & AI (.md)'}</button>
            </div>
          </div>
        `;
        modal.querySelector('#dn-close').onclick = () => modal.remove();
        modal.querySelector('#dn-add').onclick = () => {
          const txt = (modal.querySelector('#dn-text').value || '').trim();
          if (!txt) return;
          const author = (this.collab && this.collab.prefs && this.collab.prefs.userName) || 'Modder';
          p.devNotes.unshift({
            id: 'n_' + Date.now(),
            section: modal.querySelector('#dn-sec').value,
            author: author,
            text: txt,
            done: false,
            ts: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          });
          this.save();
          draw();
        };
        modal.querySelectorAll('.dn-done').forEach(el => el.onchange = () => {
          const i = parseInt(el.dataset.i, 10);
          if (p.devNotes[i]) { p.devNotes[i].done = el.checked; this.save(); draw(); }
        });
        modal.querySelectorAll('.dn-del').forEach(el => el.onclick = () => {
          p.devNotes.splice(parseInt(el.dataset.i, 10), 1);
          this.save();
          draw();
        });
        modal.querySelector('#dn-copy').onclick = () => {
          const md = this.generateAiModderGuideMd();
          navigator.clipboard && navigator.clipboard.writeText(md);
          this.toast(isEn ? 'All notes copied to clipboard!' : 'Tutte le note copiate negli appunti!', 'ok');
        };
        modal.querySelector('#dn-export').onclick = () => this.downloadAiModderGuide();
      };
      modal.onclick = e => { if (e.target === modal) modal.remove(); };
      document.body.appendChild(modal);
      draw();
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
      const recruitLines = (n.leaders || []).filter(l => l.recruitedAtStart).map(l => `recruit_character = ${l.id}`).join('\n');
      let histContent = '';
      if (n.origin === 'vanilla_override' && n.rawHistoryBase) {
        histContent = n.rawHistoryBase;
        histContent = histContent.replace(/capital\s*=\s*\d+/i, `capital = ${n.capital || 1}`);
        histContent = histContent.replace(/set_popularities\s*=\s*\{[^}]*\}/i, `set_popularities = {\n${popsBlock}\n}`);
        if (recruitLines) histContent += `\n# Leaders (Pax Ferrea Studio)\n${recruitLines}\n`;
        if (ideasList) histContent += `\n# Override generato da Pax Ferrea Studio\nadd_ideas = {\n${ideasList}\n}\n`;
      } else {
        histContent = `capital = ${n.capital || 1}\n\nset_politics = {\n\truling_party = ${n.rulingIdeology || 'neutrality'}\n\tlast_election = "1936.1.1"\n\telection_frequency = 48\n\telections_allowed = no\n}\n\nset_popularities = {\n${popsBlock}\n}\n` + (recruitLines ? `\n${recruitLines}\n` : '') + (ideasList ? `\nadd_ideas = {\n${ideasList}\n}\n` : '');
      }
      plan.push({ order: 3, group: 'Storia', path: histPath, badge: n.origin === 'vanilla_override' ? 'OVERRIDE VANILLA' : 'AGGIORNA', content: histContent });

      // 2.5 Characters / Multi-Leaders file
      if (Array.isArray(n.leaders) && n.leaders.length) {
        let chTxt = 'characters = {\n';
        n.leaders.forEach(ld => {
          const sp = ld.portraitSprite || `GFX_portrait_${tag}_${(ld.name || ld.id).toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
          chTxt += `\t${ld.id} = {\n`;
          chTxt += `\t\tname = ${ld.nameKey || ld.id}\n`;
          chTxt += `\t\tportraits = {\n\t\t\tcivilian = {\n\t\t\t\tlarge = "${sp}"\n\t\t\t}\n\t\t}\n`;
          chTxt += `\t\tcountry_leader = {\n`;
          chTxt += `\t\t\tideology = ${ld.subIdeology || ld.ideologyGroup || 'neutrality'}\n`;
          if (ld.traits && ld.traits.length) chTxt += `\t\t\ttraits = { ${ld.traits.join(' ')} }\n`;
          if (ld.desc) chTxt += `\t\t\tdesc = ${ld.id}_desc\n`;
          chTxt += `\t\t\texpire = "${ld.expire || '1965.1.1.1'}"\n`;
          chTxt += `\t\t}\n\t}\n`;
        });
        chTxt += '}\n';
        plan.push({ order: 3, group: 'Personaggi', path: `common/characters/${ltag}_characters.txt`, badge: 'LEADERS', content: chTxt });
      }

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
        this.normPrereqGroups(f.prerequisites).forEach(g => { ft += `\t\tprerequisite = { ${g.map(id => 'focus = ' + id).join(' ')} }\n`; });
        if (f.mutually_exclusive && f.mutually_exclusive.length) {
          ft += `\t\tmutually_exclusive = { ${f.mutually_exclusive.map(m => 'focus = ' + m).join(' ')} }\n`;
        }
        if (f.available) ft += `\t\tavailable = {\n${f.available.split('\n').map(l => '\t\t\t' + l).join('\n')}\n\t\t}\n`;
        if (f.bypass) ft += `\t\tbypass = {\n${f.bypass.split('\n').map(l => '\t\t\t' + l).join('\n')}\n\t\t}\n`;
        if (f.extra_blocks) ft += `\t\t${f.extra_blocks.split('\n').join('\n\t\t')}\n`;
        if (f.reward && String(f.reward).trim()) ft += `\t\tcompletion_reward = {\n${String(f.reward).split('\n').map(l => '\t\t\t' + l).join('\n')}\n\t\t}\n`;
        else ft += `\t\tcompletion_reward = {\n\t\t}\n`;
        ft += `\t}\n`;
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
        const lk = f.locKey || f.id;
        if (!seen[lk]) { yml += ` ${lk}:0 "${(f.title || lk).replace(/"/g, '\\"')}"\n`; seen[lk] = true; }
        if (!seen[lk + '_desc']) { yml += ` ${lk}_desc:0 "${(f.desc || '').replace(/"/g, '\\"')}"\n`; seen[lk + '_desc'] = true; }
      });
      const nObj = p.nation || {};
      (nObj.leaders || []).forEach(ld => {
        const nk = ld.nameKey || ld.id;
        if (!seen[nk]) { yml += ` ${nk}:0 "${(ld.name || nk).replace(/"/g, '\\"')}"\n`; seen[nk] = true; }
        if (ld.desc && !seen[ld.id + '_desc']) { yml += ` ${ld.id}_desc:0 "${String(ld.desc).replace(/"/g, '\\"')}"\n`; seen[ld.id + '_desc'] = true; }
      });
      (nObj.partyVariants || []).forEach(pv => {
        const sk = pv.shortKey || pv.id;
        const lk = pv.longKey || (sk + '_long');
        if (!seen[sk]) { yml += ` ${sk}:0 "${(pv.shortName || sk).replace(/"/g, '\\"')}"\n`; seen[sk] = true; }
        if (!seen[lk]) { yml += ` ${lk}:0 "${(pv.longName || pv.shortName || lk).replace(/"/g, '\\"')}"\n`; seen[lk] = true; }
      });
      (p.events || []).forEach(e => {
        if (!seen[e.id + '.t']) { yml += ` ${e.id}.t:0 "${(e.title || e.id).replace(/"/g, '\\"')}"\n`; seen[e.id + '.t'] = true; }
        if (!seen[e.id + '.d']) { yml += ` ${e.id}.d:0 "${(e.desc || '').replace(/"/g, '\\"')}"\n`; seen[e.id + '.d'] = true; }
        (e.options || []).forEach((o, i) => {
          const ok = `${e.id}.${String.fromCharCode(97 + i)}`;
          if (!seen[ok]) { yml += ` ${ok}:0 "${(o.name || ok).replace(/"/g, '\\"')}"\n`; seen[ok] = true; }
        });
      });
      files[`localisation/english/${tag.toLowerCase()}_l_english.yml`] = yml;
      return files;
    }
  };

  window.openLanguageModal = function () {
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    const draw = () => {
      const langs = (PFS.languages && PFS.languages.length) ? PFS.languages : [
        { code: 'it', name: 'Italiano', flag: '🇮🇹', source: 'builtin' },
        { code: 'en', name: 'English (UK)', flag: '🇬🇧', source: 'builtin' }
      ];
      modal.innerHTML = `
        <div class="modal-card" style="width:min(540px,94vw)">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <h3 style="margin:0;color:var(--accent-2)">🌐 Lingue &amp; Pacchetti Open-Source</h3>
            <button class="icon-btn" id="lm-close">✕</button>
          </div>
          <p style="font-size:0.8rem;color:var(--text-muted);margin:0 0 10px">Scegli una lingua oppure importa un pacchetto traduzione esterno <code>.json</code> creato dalla community.</p>
          <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:12px">
            ${langs.map(l => `
              <button class="card lm-pick" data-code="${PFS.escapeHtml(l.code)}" style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;cursor:pointer;text-align:left;border-color:${PFS.prefs.lang===l.code?'var(--accent)':'var(--border)'}">
                <span><strong style="font-size:0.9rem">${PFS.escapeHtml(l.flag || '🌐')} ${PFS.escapeHtml(l.name)}</strong> <small style="color:var(--text-dim)">(${PFS.escapeHtml(l.code)})</small></span>
                <span class="pill ${PFS.prefs.lang===l.code?'pill-ok':'pill-subtle'}">${PFS.prefs.lang===l.code?'✓ Attiva':(l.source==='imported'?'Importata':'Inclusa')}</span>
              </button>
            `).join('')}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-accent btn-sm" id="lm-import">📥 Importa Lingua (.json)</button>
            <button class="btn btn-sm" id="lm-export">📤 Esporta Modello (en.json)</button>
            <div style="flex:1"></div>
            <button class="btn btn-sm" id="lm-github">🌐 GitHub Open-Source</button>
          </div>
        </div>`;
      modal.querySelector('#lm-close').onclick = () => modal.remove();
      modal.querySelectorAll('.lm-pick').forEach(b => b.onclick = async () => {
        await PFS.setLanguage(b.dataset.code);
        draw();
      });
      modal.querySelector('#lm-import').onclick = async () => {
        const res = await fetch('/api/lang/import', { method: 'POST', body: '{}' }).then(r => r.json());
        if (res && res.ok) {
          await PFS.loadLanguages();
          await PFS.setLanguage(res.lang);
          draw();
        } else PFS.toast((res && res.error) || 'Importazione annullata', 'err');
      };
      modal.querySelector('#lm-export').onclick = () => {
        const tmpl = JSON.stringify({ code: 'xx', name: 'My Language', flag: '🏳️', author: 'YourName', strings: I18N.en || {} }, null, 2);
        const blob = new Blob([tmpl], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'pax_ferrea_lang_template.json';
        a.click();
        PFS.toast('Modello lingua esportato!', 'ok');
      };
      modal.querySelector('#lm-github').onclick = () => fetch('/api/open-url', {
        method: 'POST',
        body: JSON.stringify({ url: 'https://github.com/RespectFoxy/PaxFerrea-Studio' })
      });
    };
    modal.onclick = e => { if (e.target === modal) modal.remove(); };
    document.body.appendChild(modal);
    draw();
  };

  document.addEventListener('DOMContentLoaded', () => {
    const bIt = document.getElementById('btn-lang-it');
    const bEn = document.getElementById('btn-lang-en');
    const bMore = document.getElementById('btn-lang-more');
    if (bIt) bIt.onclick = () => PFS.setLanguage('it');
    if (bEn) bEn.onclick = () => PFS.setLanguage('en');
    if (bMore) bMore.onclick = () => window.openLanguageModal();
    const obs = new MutationObserver((muts) => {
      if (PFS.prefs.lang === 'it' || PFS._translating) return;
      for (let i = 0; i < muts.length; i++) {
        const added = muts[i].addedNodes;
        for (let j = 0; j < added.length; j++) PFS.translateSubtree(added[j]);
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
    PFS.captureBaseline();
    PFS.loadLanguages();
    document.addEventListener('keydown', (e) => {
      const ae = document.activeElement;
      const inText = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        const sb = document.getElementById('sab-save');
        if (sb) sb.click(); else { PFS.save(); PFS.toast('💾 Salvato! (Ctrl+S)', 'ok'); }
      } else if (!inText && (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        PFS.undo();
      } else if (!inText && (e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault();
        PFS.redo();
      } else if (e.altKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        PFS.undo();
      }
    });
  });
})();
