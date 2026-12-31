/* Mod Inspector, Paradox Launcher Live Preview, descriptor.mod Editor & Deep Error Validator (v4.0.0) */
(function () {
  function fmtBytes(b) {
    if (!b || b < 1024) return (b || 0) + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / (1024 * 1024)).toFixed(2) + ' MB';
  }

  window.renderModPackView = async function (root) {
    root.innerHTML = `<div class="card"><p style="color:var(--text-muted)">Analisi della cartella Mod in corso...</p></div>`;
    let info;
    try {
      info = await fetch('/api/mod/inspect').then(r => r.json());
    } catch (e) {
      info = { ok: false, error: 'Errore di comunicazione con il backend.' };
    }

    if (!info || !info.ok) {
      root.innerHTML = `
        <div class="card">
          <h3>Mod, Launcher &amp; Controllo Errori</h3>
          <p style="color:var(--text-muted)">${PFS.escapeHtml((info && info.error) || 'Nessuna cartella Mod selezionata.')}</p>
          <p style="font-size:0.84rem;color:var(--text-dim)">Vai nel <strong>Mod Hub</strong> per collegare o creare una Mod.</p>
        </div>`;
      return;
    }

    const d = info.descriptor || {};
    const files = info.files || [];
    const grouped = {};
    files.forEach(f => {
      const k = f.folder || '(root)';
      (grouped[k] = grouped[k] || []).push(f);
    });
    const folderKeys = Object.keys(grouped).sort();
    const createdSet = PFS.sessionCreatedFiles || new Set();
    let pendingThumbUrl = '';

    root.innerHTML = `
      <div class="grid-2" style="align-items:start;margin-bottom:14px">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px">
            <h3 style="margin:0">Anteprima Paradox Launcher</h3>
            <button class="btn btn-sm" id="mp-open-dir">📂 Apri Cartella Mod</button>
          </div>
          <div class="launcher-preview-card" id="mp-launcher-card">
            ${d.thumbnail_url ? `<img class="launcher-thumb" id="mp-thumb-img" src="${d.thumbnail_url}">` : `<div class="launcher-thumb" id="mp-thumb-img">HOI4</div>`}
            <div style="min-width:0;flex:1">
              <div style="font-size:1.15rem;font-weight:800;color:#f3deb0" id="mp-pv-name">${PFS.escapeHtml(d.name || 'La Tua Mod')}</div>
              <div style="font-size:0.78rem;color:#9eb0ca;margin:3px 0">Versione: <strong id="mp-pv-ver">${PFS.escapeHtml(d.version || '1.0.0')}</strong> · HOI4: <strong id="mp-pv-sup">${PFS.escapeHtml(d.supported_version || '1.20.*')}</strong></div>
              <div style="display:flex;flex-wrap:wrap;gap:4px;margin:6px 0" id="mp-pv-tags">${(d.tags || []).map(t => `<span class="pill pill-subtle">${PFS.escapeHtml(t)}</span>`).join('')}</div>
              <div style="font-size:0.74rem;color:#4cd090">● Pronta · ${info.file_count} file · ${info.folder_count} cartelle · <strong>${fmtBytes(info.total_bytes)}</strong></div>
            </div>
          </div>

          <h4 style="margin:14px 0 8px;color:var(--accent-2)">Modifica descriptor.mod</h4>
          <div class="grid-2">
            <div class="field"><label>Nome Mod</label><input id="mp-name" type="text" value="${PFS.escapeHtml(d.name || '')}"></div>
            <div class="field"><label>Versione Mod</label><input id="mp-ver" type="text" value="${PFS.escapeHtml(d.version || '1.0.0')}"></div>
            <div class="field"><label>Versione HOI4 Supportata</label><input id="mp-sup" type="text" value="${PFS.escapeHtml(d.supported_version || '1.20.*')}"></div>
            <div class="field"><label>Tag (separati da virgola)</label><input id="mp-tags" type="text" value="${PFS.escapeHtml((d.tags || []).join(', '))}"></div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap">
            <label style="font-size:0.76rem;color:var(--text-muted)">Miniatura (thumbnail.png): <input id="mp-thumb" type="file" accept="image/png,image/jpeg"></label>
            <div style="flex:1"></div>
            <button class="btn btn-accent btn-sm" id="mp-save-desc">💾 Salva descriptor.mod</button>
          </div>
        </div>

        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <h3 style="margin:0">Controllo Errori Completo</h3>
            <button class="btn btn-accent btn-sm" id="mp-validate-btn">🔍 Controlla Errori</button>
          </div>
          <div id="mp-val-result">
            <p style="font-size:0.84rem;color:var(--text-muted)">Premi <strong>Controlla Errori</strong> per analizzare <code>descriptor.mod</code>, parentesi <code>{ }</code> di tutti i file <code>.txt/.gui/.gfx</code> e la codifica <strong>UTF-8 con BOM</strong> di tutti i file <code>.yml</code>.</p>
          </div>
        </div>
      </div>

      <div class="card" id="mp-tree-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px">
          <h3 style="margin:0">Cartelle &amp; File della Mod (${info.file_count} file · ${fmtBytes(info.total_bytes)})</h3>
          <span style="font-size:0.76rem;color:var(--text-muted)">Percorso: <code>${PFS.escapeHtml(info.mod_path)}</code></span>
        </div>
        <div style="max-height:420px;overflow-y:auto">
          ${folderKeys.map(fk => `
            <details class="folder-group" ${fk === '(root)' ? 'open' : ''}>
              <summary>📁 ${PFS.escapeHtml(fk)} <span style="color:var(--text-dim);font-weight:400">(${grouped[fk].length} file)</span></summary>
              ${grouped[fk].map(f => {
                const isNew = createdSet.has(f.rel_path);
                return `<div class="folder-file-row"><span>${isNew ? '🆕' : '📄'} <code>${PFS.escapeHtml(f.name)}</code> ${isNew ? '<span class="pill pill-ok" style="font-size:0.62rem">Creato/Modificato ora</span>' : ''}</span><span style="color:var(--text-dim)">${fmtBytes(f.size)}</span></div>`;
              }).join('')}
            </details>
          `).join('')}
        </div>
      </div>
    `;

    document.getElementById('mp-open-dir').onclick = () => fetch('/api/mod/open-folder', { method: 'POST' });

    const syncPv = () => {
      document.getElementById('mp-pv-name').textContent = document.getElementById('mp-name').value || 'Mod';
      document.getElementById('mp-pv-ver').textContent = document.getElementById('mp-ver').value || '1.0.0';
      document.getElementById('mp-pv-sup').textContent = document.getElementById('mp-sup').value || '1.20.*';
      const ts = document.getElementById('mp-tags').value.split(',').map(x => x.trim()).filter(Boolean);
      document.getElementById('mp-pv-tags').innerHTML = ts.map(t => `<span class="pill pill-subtle">${PFS.escapeHtml(t)}</span>`).join('');
    };
    ['mp-name', 'mp-ver', 'mp-sup', 'mp-tags'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.oninput = syncPv;
    });

    document.getElementById('mp-thumb').onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = ev => { pendingThumbUrl = ev.target.result; const ti = document.getElementById('mp-thumb-img'); if (ti && ti.tagName === 'IMG') ti.src = pendingThumbUrl; };
      r.readAsDataURL(f);
    };

    document.getElementById('mp-save-desc').onclick = async () => {
      const payload = {
        name: document.getElementById('mp-name').value.trim(),
        version: document.getElementById('mp-ver').value.trim(),
        supported_version: document.getElementById('mp-sup').value.trim(),
        tags: document.getElementById('mp-tags').value.split(',').map(x => x.trim()).filter(Boolean),
        thumbnail_data_url: pendingThumbUrl
      };
      const res = await fetch('/api/mod/save-descriptor', { method: 'POST', body: JSON.stringify(payload) }).then(r => r.json());
      if (res.ok) { PFS.toast('descriptor.mod salvato con successo!', 'ok'); window.renderModPackView(root); }
      else PFS.toast(res.error || 'Errore salvataggio', 'err');
    };

    document.getElementById('mp-validate-btn').onclick = async () => {
      const out = document.getElementById('mp-val-result');
      out.innerHTML = '<p style="color:var(--text-muted)">Controllo in corso...</p>';
      const res = await fetch('/api/mod/validate-deep').then(r => r.json());
      if (!res.ok) { out.innerHTML = `<p style="color:var(--err)">${PFS.escapeHtml(res.error || 'Errore')}</p>`; return; }
      const errs = res.errors || [];
      const warns = res.warnings || [];
      const pass = res.passed || [];
      out.innerHTML = `
        <div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">
          <span class="pill ${errs.length ? 'pill-err' : 'pill-ok'}">🔴 ${errs.length} Errori</span>
          <span class="pill ${warns.length ? 'pill-warn' : 'pill-ok'}">🟡 ${warns.length} Avvisi</span>
          <span class="pill pill-ok">🟢 ${pass.length} OK</span>
        </div>
        ${errs.length ? `<div class="code-box" style="border-color:#e85c5c;color:#ff9c9c;max-height:140px;margin-bottom:8px;white-space:pre-wrap">${PFS.escapeHtml(errs.join('\n'))}</div>` : ''}
        ${warns.length ? `<div class="code-box" style="border-color:#e6b85c;color:#f3d280;max-height:100px;margin-bottom:8px;white-space:pre-wrap">${PFS.escapeHtml(warns.join('\n'))}</div>` : ''}
        ${pass.map(x => `<div style="font-size:0.8rem;color:#4cd090;margin:3px 0">✓ ${PFS.escapeHtml(x)}</div>`).join('')}
      `;
    };
  };
})();
