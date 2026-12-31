/* Guided Google Drive / OneDrive / Shared-Folder Collaboration Wizard & Anti-Conflict Locks (v4.3.0) */
(function () {
  const STORE_KEY = 'pf_collab_prefs_v1';
  let prefs = {
    enabled: false,
    userId: 'u_' + Math.random().toString(36).slice(2, 9),
    userName: 'Modder',
    color: '#d4af63',
    sharedModPath: '',
    inviteLink: '',
    inviteTemplate: ''
  };
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (saved) prefs = Object.assign(prefs, JSON.parse(saved));
  } catch (_) {}

  let state = {
    peers: [],
    locks: {},
    activity: [],
    policy: { collab_required: false, leader_id: '', leader_name: '', allow_guest_apply_mod: true },
    lastSharedMtime: 0,
    lockedItem: '',
    timer: null,
    pushTimer: null,
    activeModalRefresh: null
  };

  function getActiveSectionKey() {
    const v = PFS.currentView || 'hub';
    const nationScoped = ['focus', 'nation', 'spirits', 'events', 'loc'];
    if (nationScoped.indexOf(v) >= 0) {
      const tag = (PFS.project && PFS.project.tag && PFS.project.tag !== '---') ? PFS.project.tag.toUpperCase() : '';
      return tag ? `${v}:${tag}` : '';
    }
    const globalLockable = ['gui', 'map', 'scenario'];
    return globalLockable.indexOf(v) >= 0 ? v : '';
  }

  function enforceReadOnlyBanner() {
    const vp = document.getElementById('viewport');
    let banner = document.getElementById('collab-ro-banner');
    const mustLock = Boolean(state.policy && state.policy.collab_required && !prefs.enabled);
    const mySec = getActiveSectionKey();
    const secLock = (prefs.enabled && mySec && state.locks && state.locks[mySec]) ? state.locks[mySec] : null;
    if (mustLock || secLock) {
      if (!banner && vp && vp.parentNode) {
        banner = document.createElement('div');
        banner.id = 'collab-ro-banner';
        banner.className = 'collab-readonly-banner';
        vp.parentNode.insertBefore(banner, vp);
      }
      if (banner) {
        if (mustLock) {
          const lName = (state.policy && state.policy.leader_name) ? state.policy.leader_name : 'Capo';
          banner.innerHTML = `<span>🔒 <strong>SOLA LETTURA</strong> — Questa Mod richiede Sync Live (Capo: ${PFS.escapeHtml(lName)}). Non puoi modificare finché non sei sincronizzato!</span><button class="btn btn-accent btn-sm" id="collab-ro-sync-btn">▶ Attiva Sync Live Ora</button>`;
          const b = document.getElementById('collab-ro-sync-btn');
          if (b) b.onclick = () => { prefs.enabled = true; savePrefs(); startLoop(); enforceReadOnlyBanner(); PFS.toast('Sync Live attivato! Modifiche sbloccate.', 'ok'); };
        } else {
          const isLeader = state.policy && state.policy.leader_id === prefs.userId;
          banner.innerHTML = `<span>🔒 <strong>${PFS.escapeHtml(secLock.user_name || 'Collaboratore')}</strong> sta modificando questa sezione (<code>${PFS.escapeHtml(mySec)}</code>) — sola lettura per evitare conflitti.</span>${isLeader ? '<button class="btn btn-sm" id="collab-force-unlock-btn">🔓 Sblocca (Capo)</button>' : ''}`;
          const fu = document.getElementById('collab-force-unlock-btn');
          if (fu) fu.onclick = async () => {
            await fetch('/api/collab/policy', { method: 'POST', body: JSON.stringify({ user_id: prefs.userId, user_name: prefs.userName, force_unlock_all: true }) });
            state.locks = {}; enforceReadOnlyBanner(); PFS.toast('Lucchetti sbloccati!', 'ok');
          };
        }
      }
      if (vp) vp.classList.add('collab-readonly-lock');
    } else {
      if (banner) banner.remove();
      if (vp) vp.classList.remove('collab-readonly-lock');
    }
  }

  function savePrefs() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(prefs)); } catch (_) {}
  }

  function updateTopbarBadge() {
    const txt = document.getElementById('collab-btn-txt');
    const btn = document.getElementById('btn-collab');
    if (!txt || !btn) return;
    if (prefs.enabled) {
      txt.textContent = `Live (${state.peers.length})`;
      btn.classList.add('btn-accent');
    } else {
      txt.textContent = 'Collabora';
      btn.classList.remove('btn-accent');
    }
  }

  async function heartbeat(forcePull) {
    if (!prefs.enabled || !PFS.backendStatus || !PFS.backendStatus.mod_path) return;
    if (state.heartbeatInFlight) return;
    state.heartbeatInFlight = true;
    const t0 = Date.now();
    if (PFS.backendStatus.client_id && prefs.userId !== PFS.backendStatus.client_id) {
      prefs.userId = PFS.backendStatus.client_id;
      savePrefs();
    }
    try {
      const sec = getActiveSectionKey();
      state.lockedItem = sec;
      const res = await fetch('/api/collab/heartbeat', {
        method: 'POST',
        body: JSON.stringify({
          user_id: prefs.userId,
          user_name: prefs.userName,
          color: prefs.color,
          view: PFS.currentView || 'hub',
          locked_item: sec
        })
      }).then(r => r.json());
      if (res && res.ok) {
        state.peers = res.peers || [];
        state.locks = res.locks || {};
        state.activity = res.activity || [];
        if (res.policy) state.policy = res.policy;
        updateTopbarBadge();
        enforceReadOnlyBanner();
        if (typeof state.activeModalRefresh === 'function') state.activeModalRefresh();
        const isOwnPush = res.shared_sender_id && res.shared_sender_id === prefs.userId;
        if (forcePull && res.shared_mtime) {
          pullState(true);
        } else if (res.shared_mtime && res.shared_mtime > state.lastSharedMtime && state.lastSharedMtime !== 0 && !isOwnPush) {
          pullState(false);
        } else if (res.shared_mtime && state.lastSharedMtime === 0) {
          state.lastSharedMtime = res.shared_mtime;
        }
      }
    } catch (_) {}
    finally {
      state.heartbeatInFlight = false;
      state.lastRttMs = Date.now() - t0;
    }
  }

  async function pullState(force) {
    try {
      const res = await fetch('/api/collab/pull').then(r => r.json());
      if (res && res.ok && res.project_json) {
        if (!force && res.shared_sender_id && res.shared_sender_id === prefs.userId) return;
        state.lastSharedMtime = res.shared_mtime || state.lastSharedMtime;
        const remote = JSON.parse(res.project_json);
        if (!remote) return;
        PFS._fromRemotePull = true;
        try {
          const myTag = (PFS.project && PFS.project.tag) || '---';
          const remTag = remote.tag || '---';
          if (force || remTag === myTag || myTag === '---') {
            PFS.project = Object.assign(PFS.project || {}, remote);
            if (PFS.save) PFS.save();
            if (PFS.applyPrefs) PFS.applyPrefs();
            const ae = document.activeElement;
            const isTyping = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT');
            if (!isTyping) {
              const activeNav = document.querySelector('.nav-item.active');
              if (activeNav) activeNav.click();
            }
            PFS.toast(PFS.prefs.lang === 'en' ? `Live update received (${remTag})` : `Aggiornamento live ricevuto (${remTag})`, 'ok');
          } else {
            // Merge into nations cache without interrupting the user's current nation!
            PFS.project.nations = PFS.project.nations || {};
            if (remote.nations) {
              Object.keys(remote.nations).forEach(t => {
                if (t !== myTag) PFS.project.nations[t] = remote.nations[t];
              });
            }
            if (remTag && remTag !== '---') {
              PFS.project.nations[remTag] = {
                nation: remote.nation, treeId: remote.treeId, focuses: remote.focuses,
                events: remote.events, decisions: remote.decisions, localisation: remote.localisation
              };
            }
            if (PFS.save) PFS.save();
            PFS.toast(PFS.prefs.lang === 'en' ? `Background update saved for [${remTag}]` : `Aggiornamento salvato in background per [${remTag}]`, 'ok');
          }
        } finally {
          PFS._fromRemotePull = false;
        }
      }
    } catch (_) {}
  }

  function scheduleNextHeartbeat() {
    if (!prefs.enabled) return;
    const delay = (state.lastRttMs && state.lastRttMs > 1500) ? 4500 : 2500;
    state.timer = setTimeout(async () => {
      await heartbeat(false);
      scheduleNextHeartbeat();
    }, delay);
  }

  function startLoop() {
    stopLoop();
    if (prefs.enabled) {
      heartbeat(false).then(() => scheduleNextHeartbeat());
    }
    updateTopbarBadge();
  }

  function stopLoop() {
    if (state.timer) { clearTimeout(state.timer); state.timer = null; }
  }

  PFS.collab = {
    get prefs() { return prefs; },
    get state() { return state; },
    setLock(key) {
      state.lockedItem = key || '';
      if (prefs.enabled) heartbeat();
    },
    isLockedByOther(key) {
      return (state.locks && state.locks[key]) ? state.locks[key] : null;
    },
    pushState(summary) {
      if (!prefs.enabled || !PFS.backendStatus || !PFS.backendStatus.mod_path) return;
      clearTimeout(state.pushTimer);
      state.pushTimer = setTimeout(async () => {
        try {
          const res = await fetch('/api/collab/push', {
            method: 'POST',
            body: JSON.stringify({
              user_id: prefs.userId,
              user_name: prefs.userName,
              summary: summary || 'Modifica',
              project_json: JSON.stringify(PFS.project)
            })
          }).then(r => r.json());
          if (res && res.ok && res.shared_mtime) state.lastSharedMtime = res.shared_mtime;
        } catch (_) {}
      }, 800);
    },
    leave() {
      if (!prefs.enabled) return;
      try {
        navigator.sendBeacon && navigator.sendBeacon('/api/collab/leave', JSON.stringify({ user_id: prefs.userId }));
      } catch (_) {}
    }
  };

  window.openCollabModal = async function () {
    let tab = 'wizard';
    let step = prefs.enabled ? 4 : 1;
    let selectedProvider = null;
    let cloudInfo = { providers: [], mod_path: (PFS.backendStatus && PFS.backendStatus.mod_path) || '' };

    try {
      const r = await fetch('/api/collab/detect-cloud').then(x => x.json());
      if (r && r.ok) cloudInfo = r;
    } catch (_) {}

    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';

    const draw = () => {
      const stepperHtml = [
        { n: 1, lbl: '1. App Cloud' },
        { n: 2, lbl: '2. Cartella' },
        { n: 3, lbl: '3. Profilo' },
        { n: 4, lbl: '4. Live & Invito' }
      ].map(s => `<span class="pill ${step === s.n ? 'btn-accent' : (step > s.n ? 'pill-ok' : 'pill-subtle')}" style="cursor:pointer" data-gs="${s.n}">${s.lbl}</span>`).join(' ');

      let bodyHtml = '';
      if (tab === 'room') {
        bodyHtml = `
          <div class="card" style="padding:14px">
            <h4 style="margin:0 0 6px;color:var(--accent-2)">🌐 Stanza Live (Roadmap futura)</h4>
            <p style="font-size:0.84rem;color:var(--text-muted);line-height:1.5">L'architettura a lucchetti e presenza di <strong>Pax Ferrea Studio</strong> è già pronta per una futura modalità <strong>Stanza Live</strong> istantanea con codice stanza (WebSocket / Cloudflare Tunnel).</p>
            <p style="font-size:0.8rem;color:var(--text-dim);margin:0">Usa la scheda <strong>Guida Cartella Condivisa</strong> per collaborare subito con Google Drive o OneDrive!</p>
          </div>`;
      } else if (step === 1) {
        bodyHtml = `
          <p style="font-size:0.84rem;color:var(--text-muted);margin:0 0 10px">Scegli il programma con cui vuoi condividere la cartella della tua Mod. Controlliamo automaticamente cosa è già installato sul tuo PC:</p>
          <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px">
            ${(cloudInfo.providers || []).map(p => `
              <button class="card cl-prov" data-pid="${p.id}" style="text-align:left;padding:12px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;color:var(--text);border-color:${selectedProvider && selectedProvider.id===p.id?'var(--accent)':'var(--border)'}">
                <div>
                  <strong style="color:#f3deb0">${p.icon} ${PFS.escapeHtml(p.name)}</strong>
                  <div style="font-size:0.76rem;color:var(--text-muted);margin-top:2px">${p.found ? 'Trovato: <code>' + PFS.escapeHtml(p.path) + '</code>' : PFS.escapeHtml(p.hint)}</div>
                </div>
                <span class="pill ${p.found ? 'pill-ok' : 'pill-subtle'}">${p.found ? '✓ Rilevato' : 'Scegli'}</span>
              </button>
            `).join('')}
          </div>
          <div class="card" style="padding:10px 12px;margin-bottom:12px;border-color:rgba(76,208,144,0.35)">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <strong style="font-size:0.82rem;color:#4cd090">📖 Non hai ancora Google Drive Desktop?</strong>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button class="btn btn-sm btn-accent" id="cl-dl-gdrive">⬇️ Scarica Drive Desktop (.exe)</button>
                <button class="btn btn-sm" id="cl-page-gdrive">🌐 Pagina Ufficiale</button>
              </div>
            </div>
            <p style="font-size:0.75rem;color:var(--text-muted);margin:6px 0 0;line-height:1.45">
              Si apre nel <strong>tuo browser predefinito</strong> così resti già collegato al tuo account Google.<br>
              1. Installalo (gratuito) e accedi col tuo account Google.<br>
              2. Windows creerà un disco <code>G:\\Il mio Drive</code> che sincronizza i file in automatico.<br>
              3. Quando copi la Mod lì dentro, ogni modifica arriva subito anche ai tuoi amici!
            </p>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px">
            <button class="btn btn-accent btn-sm" id="cl-next1">Avanti →</button>
          </div>`;
      } else if (step === 2) {
        const provPath = (selectedProvider && selectedProvider.path) ? selectedProvider.path : '';
        const provName = (selectedProvider && selectedProvider.name) ? selectedProvider.name : 'Cloud';
        bodyHtml = `
          <div class="grid-2" style="gap:10px;margin-bottom:12px">
            <div class="card" style="padding:12px">
              <h4 style="margin:0 0 6px;color:var(--accent-2)">👑 Sono l'Organizzatore</h4>
              <p style="font-size:0.78rem;color:var(--text-muted);margin:0 0 8px">Vuoi condividere la <strong>tua Mod</strong> con i tuoi amici:</p>
              <div class="field"><label>Nome cartella condivisa</label><input id="cl-folder-name" type="text" value="PaxFerrea_Mod_Condivisa"></div>
              <button class="btn btn-accent btn-sm" id="cl-create-shared" style="width:100%;margin-top:6px">📦 Copia Mod su ${PFS.escapeHtml(provName)} &amp; Apri</button>
              <div id="cl-upload-box" class="hidden" style="margin-top:8px">
                <div style="font-size:0.75rem;color:#f3deb0">⏳ Caricamento / copia della Mod su ${PFS.escapeHtml(provName)} in corso...</div>
                <div class="upload-progress-wrap"><div class="upload-progress-bar"></div></div>
              </div>
              <p style="font-size:0.72rem;color:var(--text-dim);margin:8px 0 0">Dopo il clic si aprirà la cartella: fai <strong>Tasto destro → Condividi con Google Drive</strong> e aggiungi le email degli amici come <strong>Editor</strong>.</p>
            </div>
            <div class="card" style="padding:12px">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px">
                <h4 style="margin:0;color:var(--accent-2)">🤝 Mi hanno invitato</h4>
                <button class="btn btn-sm" id="cl-rescan">🔄 Scansiona Drive</button>
              </div>
              <p style="font-size:0.74rem;color:var(--text-muted);margin:0 0 8px">Trovate automaticamente nel tuo Google Drive / OneDrive (inclusi i <strong>collegamenti condivisi</strong>):</p>
              <div id="cl-found-list" style="display:flex;flex-direction:column;gap:6px;max-height:140px;overflow-y:auto;margin-bottom:8px">
                <small style="color:var(--text-dim)">⏳ Scansione automatica in corso...</small>
              </div>
              <button class="btn btn-sm" id="cl-pick-existing" style="width:100%;margin-bottom:6px">📂 Sfoglia cartella manualmente</button>
              <div style="display:flex;gap:4px">
                <input id="cl-manual-path" type="text" placeholder="O incolla percorso (anche .lnk o descriptor.mod)" style="flex:1;font-size:0.74rem">
                <button class="btn btn-sm" id="cl-manual-connect">Collega</button>
              </div>
            </div>
          </div>
          ${provPath ? `<div style="font-size:0.74rem;color:var(--text-dim);margin-bottom:8px">Cartella cloud rilevata: <code>${PFS.escapeHtml(provPath)}</code></div>` : ''}
          <div style="display:flex;justify-content:space-between">
            <button class="btn btn-sm" id="cl-back2">← Indietro</button>
            <button class="btn btn-accent btn-sm" id="cl-next2">Salta a Profilo →</button>
          </div>`;
      } else if (step === 3) {
        bodyHtml = `
          <p style="font-size:0.84rem;color:var(--text-muted);margin:0 0 10px">Scegli come apparirai agli altri quando modifichi un focus, evento o schermata GUI:</p>
          <div class="grid-2" style="margin-bottom:12px">
            <div class="field"><label>Il tuo nome</label><input id="cl-name" type="text" value="${PFS.escapeHtml(prefs.userName)}"></div>
            <div class="field"><label>Colore del tuo lucchetto</label><input id="cl-col" type="color" value="${prefs.color}"></div>
          </div>
          <div class="card" style="padding:10px;margin-bottom:12px;text-align:center">
            <small style="color:var(--text-dim)">Anteprima badge che vedranno gli amici:</small><br>
            <span id="cl-badge-pv" class="pill pill-subtle" style="margin-top:6px;border-color:${prefs.color}"><span style="color:${prefs.color}">●</span> 🔒 ${PFS.escapeHtml(prefs.userName)} sta modificando...</span>
          </div>
          <div style="display:flex;justify-content:space-between">
            <button class="btn btn-sm" id="cl-back3">← Indietro</button>
            <button class="btn btn-accent btn-sm" id="cl-finish">✓ Attiva Collaborazione Live!</button>
          </div>`;
      } else {
        bodyHtml = `
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap">
            <button class="btn ${prefs.enabled ? 'btn-danger' : 'btn-accent'} btn-sm" id="cl-toggle">${prefs.enabled ? '⏹ Disattiva Sync' : '▶ Attiva Sync'}</button>
            <button class="btn btn-sm" id="cl-force-sync">🔄 Forza Sync</button>
            <button class="btn btn-sm" id="cl-copy-inv">📋 Copia Istruzioni per Amici</button>
            <button class="btn btn-sm" id="cl-open-dir">📂 Apri Cartella</button>
            <button class="btn btn-sm" id="cl-rerun">🧭 Wizard</button>
            <span class="pill ${prefs.enabled ? 'pill-ok' : 'pill-subtle'}">${prefs.enabled ? '● Online (' + state.peers.length + ')' : '○ In pausa'}</span>
          </div>
          <div style="background:rgba(63,207,142,0.1);border:1px solid rgba(63,207,142,0.4);border-radius:8px;padding:8px 10px;margin-bottom:10px;font-size:0.76rem;line-height:1.4">
            <strong style="color:var(--ok)">🔒 Privacy &amp; Accesso Riservato:</strong> chi scarica Pax Ferrea Studio da GitHub <strong>NON</strong> ha alcun accesso automatico alle tue mod. Solo le persone autorizzate con il tuo link privato Google Drive (o email Editor) possono entrare nella cartella condivisa.
          </div>
          <div class="card" style="padding:10px;margin-bottom:10px">
            <div class="field" style="margin-bottom:6px">
              <label>Link Privato Google Drive (solo per collaboratori autorizzati)</label>
              <input id="cl-invite-link" type="text" value="${PFS.escapeHtml(prefs.inviteLink || '')}" placeholder="https://drive.google.com/drive/folders/...">
            </div>
            <div class="field" style="margin-bottom:6px">
              <label>Istruzioni Invito Personalizzabili</label>
              <textarea id="cl-invite-text" rows="4" style="font-size:0.75rem">${PFS.escapeHtml(prefs.inviteTemplate || `Ciao! Lavoriamo insieme alla Mod HOI4 con Pax Ferrea Studio:\n1. Apri il link privato Google Drive qui sotto (solo autorizzati): ${prefs.inviteLink || '[INSERISCI LINK PRIVATO]'}\n2. Clicca "Aggiungi scorciatoia a Drive" (occupa 0 byte sul tuo spazio!).\n3. Apri Pax Ferrea Studio → clicca "Collabora" → "Mi hanno invitato" e seleziona la cartella.\n4. Inserisci il tuo nome e attiva Collaborazione Live!`)}</textarea>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="btn btn-sm btn-accent" id="cl-copy-inv-custom">📋 Copia Istruzioni &amp; Link</button>
              <button class="btn btn-sm" id="cl-reset-inv">↺ Ripristina Testo Base</button>
            </div>
          </div>
          ${prefs.sharedModPath ? `<div style="font-size:0.74rem;color:var(--text-muted);margin-bottom:8px">Cartella condivisa attiva: <code>${PFS.escapeHtml(prefs.sharedModPath)}</code></div>` : ''}
          <div class="card" style="padding:10px;margin-bottom:10px">
            <strong style="font-size:0.82rem;color:var(--accent-2)">Collaboratori attivi ora</strong>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">
              ${state.peers.length ? state.peers.map(p => `<span class="pill pill-subtle" style="border-color:${p.color}"><span style="color:${p.color}">●</span> ${PFS.escapeHtml(p.user_name)}${p.locked_item ? ' · 🔒 ' + PFS.escapeHtml(p.locked_item) : ''}</span>`).join('') : '<small style="color:var(--text-dim)">Sei il solo online al momento. Invita i tuoi amici con il pulsante qui sopra!</small>'}
            </div>
          </div>
          <div class="code-box" style="max-height:140px;white-space:pre-wrap;font-size:0.74rem">${state.activity.length ? PFS.escapeHtml(state.activity.join('\n')) : 'Nessuna attività recente registrata ancora.'}</div>
          <div class="card" style="padding:10px;margin-top:10px;border-color:${state.policy.leader_id===prefs.userId?'var(--accent)':'var(--border)'}">
            ${!state.policy.leader_id ? `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                <span style="font-size:0.8rem;color:var(--text-muted)">Nessun <strong>Capo</strong> assegnato a questa Mod.</span>
                <button class="btn btn-accent btn-sm" id="cl-claim-leader">👑 Diventa Capo &amp; Obbliga Sync</button>
              </div>
            ` : state.policy.leader_id === prefs.userId ? `
              <strong style="font-size:0.84rem;color:var(--accent-2)">👑 Pannello Capo — Regole Team</strong>
              <label style="display:flex;gap:8px;align-items:center;font-size:0.8rem;margin:6px 0"><input id="cp-req" type="checkbox" ${state.policy.collab_required?'checked':''}> Obbliga Sync Live per modificare (chi disattiva passa in sola lettura)</label>
              <label style="display:flex;gap:8px;align-items:center;font-size:0.8rem;margin:6px 0"><input id="cp-guest" type="checkbox" ${state.policy.allow_guest_apply_mod!==false?'checked':''}> Permetti ai collaboratori di scrivere file nella Mod</label>
              <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">
                <button class="btn btn-accent btn-sm" id="cp-save">💾 Salva Regole Team</button>
                <button class="btn btn-sm" id="cp-unlock">🔓 Sblocca tutti i lucchetti</button>
              </div>
              <div style="border-top:1px solid var(--border);margin-top:10px;padding-top:8px">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
                  <strong style="font-size:0.78rem;color:#f3deb0">🔐 Cambio Capo Sicuro (Trasferimento o PIN)</strong>
                  <span class="pill ${state.policy.has_pin ? 'pill-ok' : 'pill-subtle'}" style="font-size:0.68rem">${state.policy.has_pin ? '✓ PIN impostato' : '⚠ Nessun PIN'}</span>
                </div>
                <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">
                  <select id="cp-transfer-sel" style="flex:1;min-width:150px;font-size:0.76rem">
                    <option value="">— Scegli collaboratore online —</option>
                    ${state.peers.filter(p => p.user_id !== prefs.userId).map(p => `<option value="${PFS.escapeHtml(p.user_id + '|' + p.user_name)}">${PFS.escapeHtml(p.user_name)}</option>`).join('')}
                  </select>
                  <button class="btn btn-sm" id="cp-transfer-btn">👑 Trasferisci Capo</button>
                </div>
                <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">
                  <input id="cp-new-pin" type="text" placeholder="Imposta PIN segreto Capo (es. 482910)" style="flex:1;min-width:150px;font-size:0.76rem">
                  <button class="btn btn-sm" id="cp-pin-gen">🎲 Genera</button>
                  <button class="btn btn-accent btn-sm" id="cp-pin-save">🔑 Salva PIN</button>
                </div>
              </div>
            ` : `
              <div style="font-size:0.8rem;margin-bottom:6px">👑 <strong>Capo della Mod:</strong> ${PFS.escapeHtml(state.policy.leader_name || 'Capo')} · <span class="pill ${state.policy.collab_required?'pill-err':'pill-subtle'}">${state.policy.collab_required?'Sync obbligatorio ATTIVO':'Sync facoltativo'}</span></div>
              ${state.policy.has_pin ? `
                <details style="margin-top:4px">
                  <summary style="cursor:pointer;font-size:0.76rem;color:var(--accent-2)">🔑 Hai il PIN segreto del Capo? Riscatta il ruolo</summary>
                  <div style="display:flex;gap:6px;margin-top:6px">
                    <input id="cp-claim-pin" type="password" placeholder="Inserisci PIN segreto" style="flex:1;font-size:0.76rem">
                    <button class="btn btn-accent btn-sm" id="cp-claim-btn">Riscatta</button>
                  </div>
                </details>
              ` : `
                <div style="margin-top:6px;padding:8px;border-radius:7px;background:rgba(212,175,99,0.08);border:1px solid rgba(212,175,99,0.35);font-size:0.75rem;color:var(--text-muted)">
                  ℹ️ <strong>Nessun PIN è mai stato impostato</strong> per il Capo attuale (${PFS.escapeHtml(state.policy.leader_name || 'Capo')}). Se sei tu il Capo, puoi impostarlo ora e recuperare subito il ruolo:
                  <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">
                    <input id="cp-setup-pin" type="text" placeholder="Crea nuovo PIN (min. 4 caratteri)" style="flex:1;min-width:140px;font-size:0.76rem">
                    <button class="btn btn-sm" id="cp-setup-gen">🎲 Genera</button>
                    <button class="btn btn-accent btn-sm" id="cp-setup-claim-btn">👑 Imposta PIN &amp; Diventa Capo</button>
                  </div>
                </div>
              `}
            `}
          </div>`;
      }

      modal.innerHTML = `
        <div class="modal-card" style="width:min(700px,95vw)">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <h3 style="margin:0;color:var(--accent-2)">🤝 Collaborazione Guidata (Google Drive / Cloud)</h3>
            <button class="icon-btn" id="cl-close">✕</button>
          </div>
          <div class="subtabs" style="margin-bottom:10px">
            <button class="subtab ${tab==='wizard'?'active':''}" data-ct="wizard">📁 Cartella Condivisa (Guidata)</button>
            <button class="subtab ${tab==='room'?'active':''}" data-ct="room">🌐 Stanza Live (In arrivo)</button>
          </div>
          ${tab === 'wizard' ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">${stepperHtml}</div>` : ''}
          ${bodyHtml}
        </div>`;

      modal.querySelector('#cl-close').onclick = () => { state.activeModalRefresh = null; modal.remove(); };
      modal.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => { tab = b.dataset.ct; draw(); });
      modal.querySelectorAll('[data-gs]').forEach(b => b.onclick = () => { step = parseInt(b.dataset.gs, 10); draw(); });

      modal.querySelectorAll('.cl-prov').forEach(b => b.onclick = () => {
        selectedProvider = (cloudInfo.providers || []).find(x => x.id === b.dataset.pid) || null;
        draw();
      });
      const n1 = modal.querySelector('#cl-next1'); if (n1) n1.onclick = () => { step = 2; draw(); };
      const b2 = modal.querySelector('#cl-back2'); if (b2) b2.onclick = () => { step = 1; draw(); };
      const n2 = modal.querySelector('#cl-next2'); if (n2) n2.onclick = () => { step = 3; draw(); };
      const b3 = modal.querySelector('#cl-back3'); if (b3) b3.onclick = () => { step = 2; draw(); };

      const dlGd = modal.querySelector('#cl-dl-gdrive');
      if (dlGd) dlGd.onclick = () => fetch('/api/open-url', {
        method: 'POST',
        body: JSON.stringify({ url: 'https://dl.google.com/drive-file-stream/GoogleDriveSetup.exe' })
      });
      const pgGd = modal.querySelector('#cl-page-gdrive');
      if (pgGd) pgGd.onclick = () => fetch('/api/open-url', {
        method: 'POST',
        body: JSON.stringify({ url: 'https://workspace.google.com/products/drive/#download' })
      });
      const createBtn = modal.querySelector('#cl-create-shared');
      if (createBtn) createBtn.onclick = async () => {
        let targetDir = (selectedProvider && selectedProvider.path) ? selectedProvider.path : '';
        if (!targetDir) {
          const pk = await fetch('/api/pick-folder', { method: 'POST' }).then(r => r.json());
          if (!pk || !pk.ok || !pk.path) return;
          targetDir = pk.path;
        }
        const fname = (modal.querySelector('#cl-folder-name').value || 'PaxFerrea_Mod_Condivisa').trim();
        const upBox = modal.querySelector('#cl-upload-box');
        if (upBox) upBox.classList.remove('hidden');
        createBtn.disabled = true;
        const res = await fetch('/api/collab/setup-shared', {
          method: 'POST',
          body: JSON.stringify({ mode: 'copy_mod', target_dir: targetDir, folder_name: fname, open_explorer: true })
        }).then(r => r.json());
        createBtn.disabled = false;
        if (upBox) upBox.classList.add('hidden');
        if (res && res.ok) {
          PFS.backendStatus.mod_path = res.mod_path;
          prefs.sharedModPath = res.mod_path; savePrefs();
          PFS.toast('✓ Caricamento completato in: ' + res.mod_path, 'ok');
          step = 3; draw();
        } else PFS.toast((res && res.error) || 'Errore copia Mod', 'err');
      };

      const connectPath = async (rawPath) => {
        const res = await fetch('/api/collab/setup-shared', {
          method: 'POST',
          body: JSON.stringify({ mode: 'use_existing', target_dir: rawPath, open_explorer: false })
        }).then(r => r.json());
        if (res && res.ok) {
          PFS.backendStatus.mod_path = res.mod_path;
          prefs.sharedModPath = res.mod_path; savePrefs();
          PFS.toast('✓ Cartella condivisa collegata e verificata!', 'ok');
          step = 3; draw();
        } else PFS.toast((res && res.error) || 'Permesso negato sulla cartella', 'err');
      };

      const scanFoundList = async () => {
        const box = modal.querySelector('#cl-found-list');
        if (!box) return;
        box.innerHTML = '<small style="color:var(--text-dim)">⏳ Scansione Google Drive / OneDrive...</small>';
        try {
          const r = await fetch('/api/collab/scan-shared').then(x => x.json());
          const mods = (r && r.found_mods) ? r.found_mods : [];
          if (!mods.length) {
            box.innerHTML = '<small style="color:var(--text-dim)">Nessuna Mod condivisa trovata automaticamente. Assicurati di aver cliccato <strong>Aggiungi scorciatoia a Drive</strong> oppure usa Sfoglia/Incolla qui sotto.</small>';
            return;
          }
          box.innerHTML = mods.map(m => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:6px 8px;border:1px solid var(--border);border-radius:7px;background:rgba(255,255,255,0.03)">
              <div style="min-width:0">
                <div style="font-size:0.78rem;font-weight:700;color:#f3deb0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${PFS.escapeHtml(m.name)}</div>
                <div style="font-size:0.66rem;color:var(--text-muted)">${PFS.escapeHtml(m.provider)}${m.leader_name ? ' · 👑 ' + PFS.escapeHtml(m.leader_name) : ''}</div>
              </div>
              <button class="btn btn-accent btn-sm cl-auto-conn" data-p="${PFS.escapeHtml(m.path)}">⚡ Collegati</button>
            </div>
          `).join('');
          box.querySelectorAll('.cl-auto-conn').forEach(b => b.onclick = () => connectPath(b.dataset.p));
        } catch (_) {
          box.innerHTML = '<small style="color:var(--err)">Errore scansione automatica.</small>';
        }
      };
      if (step === 2) scanFoundList();
      const rsBtn = modal.querySelector('#cl-rescan');
      if (rsBtn) rsBtn.onclick = scanFoundList;

      const pickEx = modal.querySelector('#cl-pick-existing');
      if (pickEx) pickEx.onclick = async () => {
        const pk = await fetch('/api/pick-folder', { method: 'POST' }).then(r => r.json());
        if (!pk || !pk.ok || !pk.path) return;
        await connectPath(pk.path);
      };
      const manBtn = modal.querySelector('#cl-manual-connect');
      if (manBtn) manBtn.onclick = async () => {
        const val = (modal.querySelector('#cl-manual-path').value || '').trim();
        if (!val) return PFS.toast('Incolla prima un percorso.', 'err');
        await connectPath(val);
      };

      const nm = modal.querySelector('#cl-name');
      const cl = modal.querySelector('#cl-col');
      const pv = modal.querySelector('#cl-badge-pv');
      const updPv = () => {
        if (!pv) return;
        pv.style.borderColor = prefs.color;
        pv.innerHTML = `<span style="color:${prefs.color}">●</span> 🔒 ${PFS.escapeHtml(prefs.userName)} sta modificando...`;
      };
      if (nm) nm.oninput = () => { prefs.userName = nm.value.trim() || 'Modder'; savePrefs(); updPv(); };
      if (cl) cl.oninput = () => { prefs.color = cl.value; savePrefs(); updPv(); };

      const fin = modal.querySelector('#cl-finish');
      if (fin) fin.onclick = () => { prefs.enabled = true; savePrefs(); startLoop(); step = 4; draw(); PFS.toast('Collaborazione Live attiva!', 'ok'); };

      const tg = modal.querySelector('#cl-toggle');
      if (tg) tg.onclick = () => { prefs.enabled = !prefs.enabled; savePrefs(); if (prefs.enabled) startLoop(); else { PFS.collab.leave(); stopLoop(); } draw(); };
      const fsBtn = modal.querySelector('#cl-force-sync');
      if (fsBtn) fsBtn.onclick = async () => { await heartbeat(true); draw(); PFS.toast('Sincronizzazione forzata completata!', 'ok'); };
      state.activeModalRefresh = () => {
        if (!document.body.contains(modal)) { state.activeModalRefresh = null; return; }
        const ae = document.activeElement;
        if (step === 4 && (!ae || (ae.tagName !== 'INPUT' && ae.tagName !== 'SELECT' && ae.tagName !== 'TEXTAREA'))) draw();
      };
      const invLink = modal.querySelector('#cl-invite-link');
      const invTxt = modal.querySelector('#cl-invite-text');
      if (invLink) invLink.oninput = () => { prefs.inviteLink = invLink.value; savePrefs(); };
      if (invTxt) invTxt.oninput = () => { prefs.inviteTemplate = invTxt.value; savePrefs(); };
      const cpCustom = modal.querySelector('#cl-copy-inv-custom');
      if (cpCustom && invTxt) cpCustom.onclick = () => {
        navigator.clipboard && navigator.clipboard.writeText(invTxt.value);
        PFS.toast('Istruzioni personalizzate copiate!', 'ok');
      };
      const rstInv = modal.querySelector('#cl-reset-inv');
      if (rstInv) rstInv.onclick = () => {
        prefs.inviteTemplate = '';
        savePrefs();
        draw();
      };
      const cp = modal.querySelector('#cl-copy-inv');
      if (cp) cp.onclick = () => {
        const txt = `Ciao! Lavoriamo insieme alla Mod HOI4 con Pax Ferrea Studio:\n1. Accetta la cartella condivisa su Google Drive (come Editor) e clicca "Aggiungi scorciatoia a Drive".\n2. Apri Pax Ferrea Studio → clicca "Collabora" in alto.\n3. Scegli "Mi hanno invitato" e seleziona la cartella condivisa sul tuo PC.\n4. Inserisci il tuo nome e attiva Collaborazione Live!`;
        navigator.clipboard && navigator.clipboard.writeText(txt);
        PFS.toast('Istruzioni copiate! Incollale su Discord o WhatsApp.', 'ok');
      };
      const od = modal.querySelector('#cl-open-dir');
      if (od) od.onclick = () => fetch('/api/mod/open-folder', {
        method: 'POST',
        body: JSON.stringify({ path: prefs.sharedModPath || PFS.backendStatus.mod_path || '' })
      });
      const rr = modal.querySelector('#cl-rerun');
      if (rr) rr.onclick = () => { step = 1; draw(); };
      const claimBtn = modal.querySelector('#cl-claim-leader');
      if (claimBtn) claimBtn.onclick = async () => {
        const res = await fetch('/api/collab/policy', {
          method: 'POST',
          body: JSON.stringify({ user_id: prefs.userId, user_name: prefs.userName, collab_required: true, allow_guest_apply_mod: true })
        }).then(r => r.json());
        if (res && res.ok) { state.policy = res.policy; enforceReadOnlyBanner(); PFS.toast('Sei ora il Capo della Mod! Sync Live obbligatorio attivato.', 'ok'); draw(); }
      };
      const cpSave = modal.querySelector('#cp-save');
      if (cpSave) cpSave.onclick = async () => {
        const res = await fetch('/api/collab/policy', {
          method: 'POST',
          body: JSON.stringify({
            user_id: prefs.userId, user_name: prefs.userName,
            collab_required: modal.querySelector('#cp-req').checked,
            allow_guest_apply_mod: modal.querySelector('#cp-guest').checked
          })
        }).then(r => r.json());
        if (res && res.ok) { state.policy = res.policy; enforceReadOnlyBanner(); PFS.toast('Regole Team salvate!', 'ok'); draw(); }
        else PFS.toast((res && res.error) || 'Errore', 'err');
      };
      const cpUnlock = modal.querySelector('#cp-unlock');
      if (cpUnlock) cpUnlock.onclick = async () => {
        await fetch('/api/collab/policy', {
          method: 'POST',
          body: JSON.stringify({ user_id: prefs.userId, user_name: prefs.userName, collab_required: state.policy.collab_required, allow_guest_apply_mod: state.policy.allow_guest_apply_mod, force_unlock_all: true })
        });
        PFS.toast('Tutti i lucchetti del team sono stati sbloccati!', 'ok');
      };
      const cpTrans = modal.querySelector('#cp-transfer-btn');
      if (cpTrans) cpTrans.onclick = async () => {
        const val = (modal.querySelector('#cp-transfer-sel').value || '').trim();
        if (!val) return PFS.toast('Scegli prima un collaboratore online.', 'err');
        const parts = val.split('|');
        const res = await fetch('/api/collab/policy', {
          method: 'POST',
          body: JSON.stringify({ user_id: prefs.userId, user_name: prefs.userName, transfer_to_id: parts[0], transfer_to_name: parts[1] })
        }).then(r => r.json());
        if (res && res.ok) { state.policy = res.policy; PFS.toast('Ruolo Capo trasferito a ' + parts[1] + '!', 'ok'); draw(); }
        else PFS.toast((res && res.error) || 'Errore trasferimento', 'err');
      };
      const cpPinGen = modal.querySelector('#cp-pin-gen');
      if (cpPinGen) cpPinGen.onclick = () => {
        const el = modal.querySelector('#cp-new-pin');
        if (el) el.value = String(Math.floor(100000 + Math.random() * 900000));
      };
      const cpPinSave = modal.querySelector('#cp-pin-save');
      if (cpPinSave) cpPinSave.onclick = async () => {
        const pin = (modal.querySelector('#cp-new-pin').value || '').trim();
        if (pin.length < 4) return PFS.toast('Usa un PIN di almeno 4 caratteri.', 'err');
        const res = await fetch('/api/collab/policy', {
          method: 'POST',
          body: JSON.stringify({ user_id: prefs.userId, user_name: prefs.userName, new_pin: pin })
        }).then(r => r.json());
        if (res && res.ok) { state.policy = res.policy; PFS.toast('PIN del Capo salvato: ' + pin + ' (segnatelo!)', 'ok'); draw(); }
        else PFS.toast((res && res.error) || 'Errore PIN', 'err');
      };
      const cpSetupGen = modal.querySelector('#cp-setup-gen');
      if (cpSetupGen) cpSetupGen.onclick = () => {
        const el = modal.querySelector('#cp-setup-pin');
        if (el) el.value = String(Math.floor(100000 + Math.random() * 900000));
      };
      const cpSetupClaim = modal.querySelector('#cp-setup-claim-btn');
      if (cpSetupClaim) cpSetupClaim.onclick = async () => {
        const pin = (modal.querySelector('#cp-setup-pin').value || '').trim();
        if (pin.length < 4) return PFS.toast('Scegli un PIN di almeno 4 caratteri.', 'err');
        const res = await fetch('/api/collab/policy', {
          method: 'POST',
          body: JSON.stringify({ user_id: prefs.userId, user_name: prefs.userName, claim_no_pin: true, new_pin: pin })
        }).then(r => r.json());
        if (res && res.ok) { state.policy = res.policy; PFS.toast('Sei ora il Capo con PIN: ' + pin + ' (segnatelo!)', 'ok'); draw(); }
        else PFS.toast((res && res.error) || 'Errore impostazione PIN', 'err');
      };
      const cpClaim = modal.querySelector('#cp-claim-btn');
      if (cpClaim) cpClaim.onclick = async () => {
        const pin = (modal.querySelector('#cp-claim-pin').value || '').trim();
        if (!pin) return PFS.toast('Inserisci il PIN del Capo.', 'err');
        const res = await fetch('/api/collab/policy', {
          method: 'POST',
          body: JSON.stringify({ user_id: prefs.userId, user_name: prefs.userName, claim_pin: pin })
        }).then(r => r.json());
        if (res && res.ok) { state.policy = res.policy; PFS.toast('Sei ora il nuovo Capo della Mod!', 'ok'); draw(); }
        else PFS.toast((res && res.error) || 'PIN errato', 'err');
      };
    };

    modal.onclick = e => { if (e.target === modal) { state.activeModalRefresh = null; modal.remove(); } };
    document.body.appendChild(modal);
    draw();
  };

  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('btn-collab');
    if (btn) btn.onclick = () => window.openCollabModal();
    window.addEventListener('beforeunload', () => PFS.collab && PFS.collab.leave());
    if (prefs.enabled) startLoop();

    // Global Drive/API Loading & Latency Monitor
    const origFetch = window.fetch.bind(window);
    let actEl = null, actTimer = null, hideTimer = null, activeCount = 0, opStart = 0, opLabel = '';
    const LABEL_MAP = [
      ['/api/collab/scan-shared', 'Scansione Google Drive...'],
      ['/api/collab/setup-shared', 'Copia / verifica cartella Drive...'],
      ['/api/collab/pull', 'Scaricamento modifiche team...'],
      ['/api/collab/push', 'Invio modifiche su Drive...'],
      ['/api/mod/apply', 'Salvataggio file su Drive...'],
      ['/api/mod/nation-detail', 'Caricamento nazione da Drive...'],
      ['/api/mod/nations', 'Lettura nazioni dalla Mod...'],
      ['/api/mod/inspect', 'Analisi cartella Mod...'],
      ['/api/mod/validate-deep', 'Controllo errori Mod...'],
      ['/api/gfx/guis', 'Lettura schermate GUI...'],
      ['/api/gfx/gui-detail', 'Apertura schermata GUI...'],
      ['/api/loc/', 'Lettura localizzazioni (.yml)...']
    ];
    const getLabel = (url) => {
      for (let i = 0; i < LABEL_MAP.length; i++) {
        if (url.includes(LABEL_MAP[i][0])) return LABEL_MAP[i][1];
      }
      return 'Caricamento da Drive...';
    };
    const ensureBar = () => {
      if (!actEl) {
        actEl = document.createElement('div');
        actEl.className = 'drive-activity-bar';
        document.body.appendChild(actEl);
      }
      return actEl;
    };
    window.fetch = async function (input, init) {
      const url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
      const track = url.startsWith('/api/') && !url.includes('/api/collab/heartbeat') && !url.includes('/api/collab/copy-progress') && !url.includes('/api/gfx/image') && !url.includes('/api/gfx/sprite-img');
      if (!track) return origFetch(input, init);

      activeCount++;
      opStart = Date.now();
      opLabel = getLabel(url);
      clearTimeout(hideTimer);
      clearInterval(actTimer);
      actTimer = setInterval(() => {
        const sec = ((Date.now() - opStart) / 1000).toFixed(1);
        if (parseFloat(sec) >= 0.2) {
          const b = ensureBar();
          b.style.display = 'flex';
          b.innerHTML = `<div class="drive-spinner"></div><div style="flex:1"><strong>${PFS.escapeHtml(opLabel)}</strong><div style="font-size:0.68rem;color:#9eb0ca">Tempo trascorso: ${sec}s</div></div>`;
        }
      }, 120);

      try {
        return await origFetch(input, init);
      } finally {
        activeCount = Math.max(0, activeCount - 1);
        const totalSec = ((Date.now() - opStart) / 1000).toFixed(1);
        const pill = document.getElementById('drive-speed-pill');
        if (pill) {
          const ms = parseFloat(totalSec);
          pill.textContent = (ms > 2 ? '🟡 ' : '🟢 ') + totalSec + 's';
        }
        if (activeCount === 0) {
          clearInterval(actTimer);
          if (actEl && actEl.style.display === 'flex') {
            actEl.innerHTML = `<span style="color:#4cd090;font-weight:800">✓</span><div><strong>Completato in ${totalSec}s</strong></div>`;
            hideTimer = setTimeout(() => { if (actEl) actEl.style.display = 'none'; }, 1200);
          }
        }
      }
    };
  });
})();
