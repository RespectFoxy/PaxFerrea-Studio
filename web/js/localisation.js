/* Localisation .yml Editor with live HOI4 color preview & UTF-8 BOM export */
(function () {
  window.renderLocView = function (root) {
    const rows = PFS.project.localisation || (PFS.project.localisation = []);
    root.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
          <div>
            <h3 style="margin:0">Editor Localizzazione (.yml — UTF-8 con BOM)</h3>
            <span style="font-size:0.8rem;color:var(--text-muted)">Usa codici <code>§G</code> verde, <code>§R</code> rosso, <code>§Y</code> giallo, <code>§B</code> blu e chiudi con <code>§!</code>.</span>
          </div>
          <div style="display:flex;gap:8px">
            <button class="btn btn-sm" id="loc-add">＋ Nuova chiave</button>
            <button class="btn btn-accent btn-sm" id="loc-export">💾 Esporta .yml (BOM)</button>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${rows.map((r, i) => `
            <div style="display:grid;grid-template-columns:220px 1fr 1fr 38px;gap:8px;align-items:center">
              <input class="loc-k" data-i="${i}" type="text" value="${PFS.escapeHtml(r.key)}" placeholder="chiave_loc">
              <input class="loc-v" data-i="${i}" type="text" value="${PFS.escapeHtml(r.value)}" placeholder="Testo in gioco...">
              <div style="background:var(--bg-0);border:1px solid var(--border);border-radius:6px;padding:7px 10px;font-size:0.82rem">${PFS.formatHoi4Text(r.value)}</div>
              <button class="icon-btn loc-del" data-i="${i}" title="Rimuovi">✕</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    document.getElementById('loc-add').onclick = () => {
      rows.push({ key: 'NEW_KEY_' + (rows.length + 1), value: 'Testo di esempio §G+10%§!' });
      PFS.save();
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
    root.querySelectorAll('.loc-k').forEach(el => {
      el.oninput = () => { rows[el.dataset.i].key = el.value; PFS.save(); };
    });
    root.querySelectorAll('.loc-v').forEach(el => {
      el.oninput = () => {
        rows[el.dataset.i].value = el.value; PFS.save();
        el.nextElementSibling.innerHTML = PFS.formatHoi4Text(el.value);
      };
    });
    root.querySelectorAll('.loc-del').forEach(el => {
      el.onclick = () => { rows.splice(parseInt(el.dataset.i, 10), 1); PFS.save(); window.renderLocView(root); };
    });
  };
})();
