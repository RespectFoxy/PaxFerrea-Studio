/* Localisation Studio v4.0 — Categories, Real .yml File Browser, Formatting Toolbar & Realistic In-Game Preview */
(function () {
  let locCat = 'all'; // all | nation | focus | event | decision | spirit | file
  let activeIdx = 0;
  let loadedFileRel = '';
  let loadedFileEntries = null;
  let availableFiles = [];
  let fileFilterCat = 'ALL';
  let fileFilterSrc = 'all';
  let fileSearchQ = '';

  function classifyLocFile(f) {
    const n = String((f && f.name) || '').toLowerCase();
    const base = n.replace(/_l_english\.yml$/i, '').replace(/\.yml$/i, '').replace(/^ordine_/i, '');
    const friendly = base.replace(/_/g, ' ').trim();
    const title = friendly ? friendly.charAt(0).toUpperCase() + friendly.slice(1) : n;
    if (n.includes('focus') || n.includes('tree'))
      return { cat: '🌳 Focus Nazionali', icon: '🌳', title, desc: 'Titoli e descrizioni degli alberi dei focus nazionali.' };
    if (n.includes('event') || n.includes('news') || n.includes('intro') || n.includes('lore') || n.includes('bookmark') || n.includes('super_event'))
      return { cat: '📰 Eventi & Storia', icon: '📰', title, desc: 'Testi di eventi, popup narrativi, introduzioni e scelte.' };
    if (n.includes('decision') || n.includes('mission') || n.includes('strait') || n.includes('crisis') || n.includes('r2b'))
      return { cat: '📜 Decisioni & Missioni', icon: '📜', title, desc: 'Nomi e descrizioni delle decisioni nazionali e delle crisi.' };
    if (n.includes('politic') || n.includes('party') || n.includes('parties') || n.includes('ideolog') || n.includes('parliament') || n.includes('diet') || n.includes('faction') || n.includes('federal') || n.includes('autonomy') || n.includes('institution') || n.includes('r2a') || n.includes('charter') || n.includes('westminster') || n.includes('countr') || n.includes('superstate'))
      return { cat: '🏛 Politica & Nazioni', icon: '🏛', title, desc: 'Nomi nazioni, partiti, fazioni, parlamento e istituzioni.' };
    if (n.includes('character') || n.includes('leader') || n.includes('advisor') || n.includes('general') || n.includes('admiral') || n.includes('operative'))
      return { cat: '👤 Personaggi & Leader', icon: '👤', title, desc: 'Nomi e biografie di leader, generali, ministri e consiglieri.' };
    if (n.includes('idea') || n.includes('spirit') || n.includes('mio') || n.includes('trait') || n.includes('modifier') || n.includes('eco'))
      return { cat: '✨ Spiriti, Idee & MIO', icon: '✨', title, desc: 'Spiriti nazionali, leggi, tratti e organizzazioni industriali (MIO).' };
    if (n.includes('tech') || n.includes('equipment') || n.includes('unit') || n.includes('division') || n.includes('navy') || n.includes('air') || n.includes('army') || n.includes('doctrine') || n.includes('weapon') || n.includes('tank') || n.includes('ship') || n.includes('plane'))
      return { cat: '⚔️ Militare & Tech', icon: '⚔️', title, desc: 'Nomi di unità, divisioni, tecnologie ed equipaggiamenti.' };
    if (n.includes('state') || n.includes('strategic') || n.includes('victory') || n.includes('vp') || n.includes('province') || n.includes('region') || n.includes('continent') || n.includes('balkan') || n.includes('europe') || n.includes('world'))
      return { cat: '🌍 Mappa & Stati', icon: '🌍', title, desc: 'Nomi di stati, città, regioni strategiche e mappa.' };
    return { cat: '🖥 Interfaccia & Sistema', icon: '🖥', title, desc: 'Frasi di caricamento, pulsanti interfaccia e testi di sistema.' };
  }

  function inferCat(key) {
    const k = String(key || '').toLowerCase();
    if (k.includes('_focus_') || k.includes('focus')) return 'focus';
    if (k.includes('.t') || k.includes('.d') || k.includes('event')) return 'event';
    if (k.includes('decision') || k.includes('_dec_')) return 'decision';
    if (k.includes('idea') || k.includes('spirit')) return 'spirit';
    return 'nation';
  }

  function renderInGameMockup(row) {
    if (!row) return '<p style="color:var(--text-dim)">Seleziona una voce per vedere esattamente dove compare in gioco.</p>';
    const cat = inferCat(row.key);
    const txt = PFS.formatHoi4Text(row.value || '');
    if (cat === 'focus') {
      return `
        <div class="hoi4-focus-card" style="flex-direction:column;align-items:flex-start;gap:6px">
          <span class="pill pill-warn" style="font-size:0.66rem">🌳 Anteprima Tooltip Focus</span>
          <div style="font-weight:700;color:#f3deb0;font-size:1.05rem">${txt}</div>
          <div style="font-size:0.74rem;color:#9eb0ca">Durata: 70 giorni · Chiave: <code>${PFS.escapeHtml(row.key)}</code></div>
        </div>`;
    }
    if (cat === 'event') {
      return `
        <div class="hoi4-event-win">
          <span class="pill pill-subtle" style="font-size:0.66rem;margin-bottom:6px">📰 Anteprima Finestra Evento</span>
          <p style="font-size:0.9rem;line-height:1.5;margin:6px 0 10px">${txt}</p>
          <button class="hoi4-event-opt">Opzione di esempio</button>
        </div>`;
    }
    if (cat === 'decision') {
      return `
        <div class="hoi4-politics-preview">
          <span class="pill pill-warn" style="font-size:0.66rem;margin-bottom:6px">📜 Anteprima Scheda Decisione</span>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">
            <strong style="color:#f3deb0">${txt}</strong>
            <span class="pill pill-warn">50 PP</span>
          </div>
        </div>`;
    }
    if (cat === 'spirit') {
      return `
        <div class="hoi4-politics-preview">
          <span class="pill pill-ok" style="font-size:0.66rem;margin-bottom:6px">✨ Anteprima Spirito Nazionale</span>
          <div style="font-weight:700;color:#f3deb0;margin-top:6px">${txt}</div>
        </div>`;
    }
    return `
      <div class="hoi4-politics-preview">
        <span class="pill pill-subtle" style="font-size:0.66rem;margin-bottom:6px">🌍 Anteprima Profilo Nazione / Politica</span>
        <div style="font-family:var(--font-display);font-size:1.25rem;color:#f3deb0;margin-top:6px">${txt}</div>
      </div>`;
  }

  window.renderLocView = async function (root) {
    const isFileMode = (locCat === 'file');
    const rows = isFileMode ? (loadedFileEntries || []) : (PFS.project.localisation || (PFS.project.localisation = []));

    if (!availableFiles.length) {
      try {
        const res = await fetch('/api/loc/files').then(r => r.json());
        if (res.ok) availableFiles = res.files || [];
      } catch (_) {}
    }

    const filtered = isFileMode
      ? rows.map((r, i) => ({ r, i }))
      : rows.map((r, i) => ({ r, i })).filter(x => locCat === 'all' || inferCat(x.r.key) === locCat);

    const activeRow = rows[Math.min(activeIdx, Math.max(0, rows.length - 1))] || null;

    root.innerHTML = `
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
        <button class="subtab ${locCat==='all'?'active':''}" data-lc="all">Tutte</button>
        <button class="subtab ${locCat==='nation'?'active':''}" data-lc="nation">🌍 Nazioni</button>
        <button class="subtab ${locCat==='focus'?'active':''}" data-lc="focus">🌳 Focus</button>
        <button class="subtab ${locCat==='event'?'active':''}" data-lc="event">📰 Eventi</button>
        <button class="subtab ${locCat==='decision'?'active':''}" data-lc="decision">📜 Decisioni</button>
        <button class="subtab ${locCat==='spirit'?'active':''}" data-lc="spirit">✨ Spiriti</button>
        <button class="subtab ${locCat==='file'?'active':''}" data-lc="file">📂 File .yml Mod/Vanilla</button>
      </div>

      ${isFileMode && !loadedFileRel ? `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
            <div>
              <h3 style="margin:0">Scegli un File di Localizzazione (.yml)</h3>
              <p style="font-size:0.8rem;color:var(--text-muted);margin:2px 0 0">Tutti i file sono divisi automaticamente per categoria con una breve spiegazione di cosa contengono.</p>
            </div>
            <div style="display:flex;gap:4px">
              <button class="btn btn-sm ${fileFilterSrc==='all'?'btn-accent':''}" data-lsrc="all">Tutti</button>
              <button class="btn btn-sm ${fileFilterSrc==='mod'?'btn-accent':''}" data-lsrc="mod">Solo Mod</button>
              <button class="btn btn-sm ${fileFilterSrc==='vanilla'?'btn-accent':''}" data-lsrc="vanilla">Solo Vanilla</button>
            </div>
          </div>
          <input id="loc-file-q" type="text" value="${PFS.escapeHtml(fileSearchQ)}" placeholder="Cerca file .yml per nome o argomento..." style="max-width:460px;margin-bottom:10px">
          <div id="loc-file-cats" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px"></div>
          <div id="loc-file-grid"></div>
        </div>
      ` : `
      ${isFileMode && loadedFileRel ? `
        <div class="card" style="margin-bottom:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <button class="btn btn-sm" id="loc-change-file">🧭 Cambia File: <strong>${PFS.escapeHtml(loadedFileRel.split('/').pop())}</strong> ▾</button>
          <span class="pill pill-subtle" style="font-family:var(--font-mono)">${PFS.escapeHtml(loadedFileRel)}</span>
          <div style="flex:1"></div>
          <button class="btn btn-accent btn-sm" id="loc-save-real">💾 Salva nella Mod (UTF-8 BOM)</button>
        </div>
      ` : ''}

      <div class="grid-2" style="grid-template-columns:minmax(0,1.4fr) minmax(0,0.8fr);align-items:start">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px">
            <h3 style="margin:0">Voci (${filtered.length})</h3>
            <div style="display:flex;gap:6px">
              <button class="btn btn-sm" id="loc-add">＋ Nuova voce</button>
              <button class="btn btn-accent btn-sm" id="loc-export">💾 Esporta .yml (BOM)</button>
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:10px">
            <span style="font-size:0.74rem;color:var(--text-dim);align-self:center;margin-right:4px">Inserisci rapido:</span>
            <button class="btn btn-sm loc-ins" data-tok="§Gtesto§!" style="color:#4cd090">Verde</button>
            <button class="btn btn-sm loc-ins" data-tok="§Rtesto§!" style="color:#e86666">Rosso</button>
            <button class="btn btn-sm loc-ins" data-tok="§Ytesto§!" style="color:#f0c96d">Giallo</button>
            <button class="btn btn-sm loc-ins" data-tok="§Btesto§!" style="color:#5eb3ff">Blu</button>
            <button class="btn btn-sm loc-ins" data-tok="£pol_power">⚖ PP</button>
            <button class="btn btn-sm loc-ins" data-tok="£stability_texticon">🏛 Stab</button>
            <button class="btn btn-sm loc-ins" data-tok="£war_support_texticon">⚔ War</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;max-height:520px;overflow-y:auto">
            ${filtered.slice(0, 150).map(({ r, i }) => `
              <div style="display:grid;grid-template-columns:190px 1fr 34px;gap:6px;align-items:center;padding:4px;border-radius:6px;background:${i===activeIdx?'rgba(212,175,99,0.12)':'transparent'}">
                <input class="loc-k" data-i="${i}" type="text" value="${PFS.escapeHtml(r.key)}" placeholder="chiave_loc">
                <input class="loc-v" data-i="${i}" type="text" value="${PFS.escapeHtml(r.value)}" placeholder="Testo in gioco...">
                <button class="icon-btn loc-del" data-i="${i}" title="Rimuovi">✕</button>
              </div>
            `).join('') || '<p style="color:var(--text-dim)">Nessuna voce in questa categoria.</p>'}
          </div>
        </div>

        <div class="card" style="position:sticky;top:12px">
          <h3>Anteprima Realistica in Gioco</h3>
          <div id="loc-live-mockup">${renderInGameMockup(activeRow)}</div>
          <p style="font-size:0.75rem;color:var(--text-muted);margin-top:10px">Tutti i file vengono salvati automaticamente in <strong>UTF-8 con BOM</strong> e intestazione <code>l_english:</code> richiesta da Hearts of Iron IV.</p>
        </div>
      </div>
      `}
    `;

    root.querySelectorAll('[data-lc]').forEach(b => b.onclick = () => { locCat = b.dataset.lc; activeIdx = 0; window.renderLocView(root); });
    if (isFileMode && !loadedFileRel) {
      const renderBrowser = () => {
        const bySrc = availableFiles.filter(f => fileFilterSrc === 'all' || f.source === fileFilterSrc);
        const enriched = bySrc.map(f => ({ f, info: classifyLocFile(f) }));
        const counts = {};
        enriched.forEach(x => counts[x.info.cat] = (counts[x.info.cat] || 0) + 1);
        const catsEl = document.getElementById('loc-file-cats');
        catsEl.innerHTML = [
          `<button class="subtab ${fileFilterCat==='ALL'?'active':''}" data-lfc="ALL">Tutti (${enriched.length})</button>`,
          ...Object.keys(counts).sort().map(c => `<button class="subtab ${fileFilterCat===c?'active':''}" data-lfc="${PFS.escapeHtml(c)}">${PFS.escapeHtml(c)} (${counts[c]})</button>`)
        ].join('');
        catsEl.querySelectorAll('[data-lfc]').forEach(b => b.onclick = () => { fileFilterCat = b.dataset.lfc; renderBrowser(); });

        const ql = (fileSearchQ || '').toLowerCase();
        const shown = enriched.filter(({ f, info }) => {
          const okC = fileFilterCat === 'ALL' || info.cat === fileFilterCat;
          const okQ = !ql || f.name.toLowerCase().includes(ql) || info.title.toLowerCase().includes(ql) || info.desc.toLowerCase().includes(ql);
          return okC && okQ;
        });
        const grid = document.getElementById('loc-file-grid');
        if (!shown.length) { grid.innerHTML = '<p style="color:var(--text-dim)">Nessun file .yml trovato.</p>'; return; }
        const groups = {};
        shown.forEach(x => (groups[x.info.cat] = groups[x.info.cat] || []).push(x));
        grid.innerHTML = Object.keys(groups).sort().map(cat => `
          <h4 style="color:var(--accent-2);margin:14px 0 8px;border-bottom:1px solid var(--border);padding-bottom:4px">${PFS.escapeHtml(cat)} (${groups[cat].length})</h4>
          <div class="gui-menu-grid">
            ${groups[cat].map(({ f, info }) => `
              <button class="gui-menu-card loc-open-card" data-src="${PFS.escapeHtml(f.source)}" data-rel="${PFS.escapeHtml(f.rel_path)}" style="color:var(--text)">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                  <strong style="color:#f3deb0">${info.icon} ${PFS.escapeHtml(info.title)}</strong>
                  <span class="pill pill-subtle">${f.source.toUpperCase()}</span>
                </div>
                <p style="color:var(--text-muted)">${PFS.escapeHtml(info.desc)}</p>
                <small style="color:var(--text-dim);font-family:var(--font-mono);font-size:0.68rem">${PFS.escapeHtml(f.name)} · ${((f.size || 0) / 1024).toFixed(1)} KB</small>
              </button>
            `).join('')}
          </div>
        `).join('');
        grid.querySelectorAll('.loc-open-card').forEach(b => b.onclick = async () => {
          const res = await fetch(`/api/loc/read?source=${encodeURIComponent(b.dataset.src)}&rel=${encodeURIComponent(b.dataset.rel)}`).then(r => r.json());
          if (res.ok) { loadedFileRel = res.rel_path; loadedFileEntries = res.entries || []; activeIdx = 0; window.renderLocView(root); }
          else PFS.toast(res.error || 'Errore apertura file', 'err');
        });
      };
      root.querySelectorAll('[data-lsrc]').forEach(b => b.onclick = () => {
        fileFilterSrc = b.dataset.lsrc;
        root.querySelectorAll('[data-lsrc]').forEach(x => x.classList.toggle('btn-accent', x === b));
        renderBrowser();
      });
      const qEl = document.getElementById('loc-file-q');
      if (qEl) qEl.oninput = () => { fileSearchQ = qEl.value; renderBrowser(); };
      renderBrowser();
      return;
    }
    const chBtn = document.getElementById('loc-change-file');
    if (chBtn) chBtn.onclick = () => { loadedFileRel = ''; loadedFileEntries = null; window.renderLocView(root); };
    const saveReal = document.getElementById('loc-save-real');
    if (saveReal) saveReal.onclick = async () => {
      if (!loadedFileRel) return PFS.toast('Seleziona prima un file .yml.', 'err');
      const res = await fetch('/api/loc/save', { method: 'POST', body: JSON.stringify({ rel_path: loadedFileRel, entries: loadedFileEntries || [] }) }).then(r => r.json());
      if (res.ok) PFS.toast(`Salvato ${res.rel_path} (${res.count} chiavi, UTF-8 BOM)!`, 'ok');
      else PFS.toast(res.error || 'Errore salvataggio', 'err');
    };
    document.getElementById('loc-add').onclick = () => {
      rows.push({ key: 'NEW_KEY_' + (rows.length + 1), value: 'Testo di esempio §G+10%§!' });
      activeIdx = rows.length - 1;
      if (!isFileMode) PFS.save();
      window.renderLocView(root);
    };
    document.getElementById('loc-export').onclick = async () => {
      const files = PFS.buildModFilesMap();
      const key = Object.keys(files).find(k => k.endsWith('.yml'));
      const res = await fetch('/api/export/mod-zip', {
        method: 'POST',
        body: JSON.stringify({ mod_name: PFS.project.name + '_loc', files: { [key]: files[key] } })
      }).then(r => r.json());
      if (res.ok) PFS.toast('Esportato .yml UTF-8-BOM: ' + res.path, 'ok');
      else PFS.toast(res.error || 'Errore', 'err');
    };
    root.querySelectorAll('.loc-ins').forEach(b => b.onclick = () => {
      const r = rows[activeIdx]; if (!r) return;
      r.value = (r.value || '') + ' ' + b.dataset.tok;
      if (!isFileMode) PFS.save();
      window.renderLocView(root);
    });
    root.querySelectorAll('.loc-k').forEach(el => {
      el.onfocus = () => { activeIdx = parseInt(el.dataset.i, 10); document.getElementById('loc-live-mockup').innerHTML = renderInGameMockup(rows[activeIdx]); };
      el.oninput = () => { rows[el.dataset.i].key = el.value; if (!isFileMode) PFS.save(); };
    });
    root.querySelectorAll('.loc-v').forEach(el => {
      el.onfocus = () => { activeIdx = parseInt(el.dataset.i, 10); document.getElementById('loc-live-mockup').innerHTML = renderInGameMockup(rows[activeIdx]); };
      el.oninput = () => {
        rows[el.dataset.i].value = el.value; if (!isFileMode) PFS.save();
        document.getElementById('loc-live-mockup').innerHTML = renderInGameMockup(rows[el.dataset.i]);
      };
    });
    root.querySelectorAll('.loc-del').forEach(el => el.onclick = () => {
      rows.splice(parseInt(el.dataset.i, 10), 1); if (!isFileMode) PFS.save(); window.renderLocView(root);
    });
  };
})();
