/* Pax Ferrea Studio — Universal Drag & Drop & Single-File Importer (v6.10.0)
 * Drop ANY single file anywhere in the app:
 *   Focus (.txt), National Spirits (.txt), Localisation (.yml), Project/Theme (.json), Images (.png/.jpg)
 */
(function () {
  function isEn() { return window.PFS && PFS.prefs && PFS.prefs.lang === 'en'; }

  function pickSingleFileFromPc(accept, onFile) {
    const inp = document.createElement('input');
    inp.type = 'file';
    if (accept) inp.accept = accept;
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (f && onFile) onFile(f);
    };
    inp.click();
  }

  function parseYmlEntries(text) {
    const out = [];
    String(text || '').split(/\r?\n/).forEach(line => {
      const m = line.match(/^\s*([A-Za-z0-9_.\-]+):(?:\d+)?\s+"(.*)"\s*$/);
      if (m) out.push({ key: m[1], value: m[2].replace(/\\"/g, '"') });
    });
    return out;
  }

  function parseIdeasSimple(text) {
    const found = [];
    const countryIdx = text.search(/\bcountry\s*=\s*\{/i);
    const body = countryIdx >= 0 ? text.slice(countryIdx) : text;
    const re = /^\s*([A-Za-z0-9_]+)\s*=\s*\{/gm;
    let m;
    while ((m = re.exec(body)) !== null) {
      const id = m[1];
      if (['country', 'ideas', 'allowed', 'available', 'cancel', 'modifier', 'rule', 'on_add', 'on_remove', 'research_bonus', 'equipment_bonus', 'targeted_modifier'].includes(id.toLowerCase())) continue;
      // Extract shallow block slice
      let depth = 0, i = m.index + m[0].length - 1;
      for (; i < body.length; i++) {
        if (body[i] === '{') depth++;
        else if (body[i] === '}') { depth--; if (depth === 0) break; }
      }
      const blk = body.slice(m.index, i + 1);
      const picM = blk.match(/picture\s*=\s*"?([A-Za-z0-9_]+)"?/);
      const rcM = blk.match(/removal_cost\s*=\s*(-?\d+)/);
      const modM = blk.match(/modifier\s*=\s*\{([^}]*)\}/);
      found.push({
        id: id,
        name: id.replace(/_/g, ' '),
        picture: picM ? picM[1] : id,
        removal_cost: rcM ? parseInt(rcM[1], 10) : -1,
        modifiers: modM ? modM[1].split(/\r?\n/).map(l => l.trim()).filter(Boolean).join('\n') : '',
        desc: '',
        activeAtStart: false
      });
    }
    return found;
  }

  async function importSingleFile(file) {
    if (!file) return;
    const name = file.name || 'file';
    const low = name.toLowerCase();

    if (low.endsWith('.json')) {
      try {
        const data = JSON.parse(await file.text());
        if (data && (data.theme || data.iconStyle) && !data.focuses && !data.nation) {
          Object.assign(PFS.prefs, data);
          PFS.save(); PFS.applyPrefs();
          PFS.toast(isEn() ? `Theme preset imported: ${name}` : `Tema importato: ${name}`, 'ok');
        } else {
          PFS.project = Object.assign(PFS.project || {}, data);
          PFS.save(); PFS.applyPrefs();
          const nav = document.querySelector('.nav-item.active');
          if (nav) nav.click();
          PFS.toast(isEn() ? `Project imported: ${name}` : `Progetto importato: ${name}`, 'ok');
        }
      } catch (_) {
        PFS.toast(isEn() ? 'Invalid JSON file.' : 'File JSON non valido.', 'err');
      }
      return;
    }

    if (low.endsWith('.yml') || low.endsWith('.yaml')) {
      const entries = parseYmlEntries(await file.text());
      if (!entries.length) {
        PFS.toast(isEn() ? 'No HOI4 localisation keys found in file.' : 'Nessuna chiave di localizzazione HOI4 trovata nel file.', 'err');
        return;
      }
      PFS.project.localisation = PFS.project.localisation || [];
      const map = {};
      PFS.project.localisation.forEach((r, idx) => { map[r.key] = idx; });
      entries.forEach(e => {
        if (map[e.key] != null) PFS.project.localisation[map[e.key]].value = e.value;
        else PFS.project.localisation.push(e);
      });
      PFS.save();
      const locBtn = document.querySelector('.nav-item[data-view="loc"]');
      if (locBtn) locBtn.click();
      PFS.toast(isEn() ? `Imported ${entries.length} keys from ${name}` : `Importate ${entries.length} chiavi da ${name}`, 'ok');
      return;
    }

    if (low.endsWith('.txt')) {
      const txt = await file.text();
      if (/\bfocus_tree\s*=/.test(txt)) {
        try {
          const imp = await fetch('/api/focus/import', { method: 'POST', body: JSON.stringify({ path: name, content: txt }) }).then(r => r.json());
          const tree = (imp && imp.ok && imp.trees && imp.trees.length) ? imp.trees[0] : null;
          if (tree && tree.focuses) {
            PFS.project.treeId = tree.id || PFS.project.treeId;
            PFS.project.focuses = tree.focuses.map(f => PFS.normalizeFocusFromBackend(f));
            PFS.selectedFocusId = PFS.project.focuses[0] ? PFS.project.focuses[0].id : null;
            PFS.save();
            const fcBtn = document.querySelector('.nav-item[data-view="focus"]');
            if (fcBtn) fcBtn.click();
            PFS.toast(isEn() ? `Imported ${PFS.project.focuses.length} focuses from ${name}` : `Importati ${PFS.project.focuses.length} focus da ${name}`, 'ok');
            if (PFS.showFocusImportWarnings && tree.warnings && tree.warnings.length) PFS.showFocusImportWarnings(tree, name);
            return;
          }
        } catch (_) {}
      }
      if (/\bideas\s*=/.test(txt)) {
        const list = parseIdeasSimple(txt);
        if (list.length) {
          PFS.project.nation.spirits = (PFS.project.nation.spirits || []).concat(list);
          PFS.save();
          const spBtn = document.querySelector('.nav-item[data-view="spirits"]');
          if (spBtn) spBtn.click();
          PFS.toast(isEn() ? `Imported ${list.length} national spirits from ${name}` : `Importati ${list.length} spiriti nazionali da ${name}`, 'ok');
          return;
        }
      }
      // Fallback: try focus import API
      try {
        const imp = await fetch('/api/focus/import', { method: 'POST', body: JSON.stringify({ path: name, content: txt }) }).then(r => r.json());
        const tree = (imp && imp.ok && imp.trees && imp.trees.length) ? imp.trees[0] : null;
        if (tree && tree.focuses && tree.focuses.length) {
          PFS.project.treeId = tree.id || PFS.project.treeId;
          PFS.project.focuses = tree.focuses.map(f => PFS.normalizeFocusFromBackend(f));
          PFS.selectedFocusId = PFS.project.focuses[0].id;
          PFS.save();
          const fcBtn = document.querySelector('.nav-item[data-view="focus"]');
          if (fcBtn) fcBtn.click();
          PFS.toast(isEn() ? `Imported ${PFS.project.focuses.length} focuses from ${name}` : `Importati ${PFS.project.focuses.length} focus da ${name}`, 'ok');
          return;
        }
      } catch (_) {}
      PFS.toast(isEn() ? `Could not detect Focus or Spirits in ${name}.` : `Impossibile riconoscere Focus o Spiriti in ${name}.`, 'err');
      return;
    }

    if (/\.(png|jpg|jpeg|webp)$/i.test(low)) {
      const reader = new FileReader();
      reader.onload = ev => {
        const dataUrl = ev.target.result;
        PFS.prefs.bgImage = dataUrl;
        PFS.save(); PFS.applyPrefs();
        PFS.toast(isEn() ? `Image loaded as Studio background: ${name}` : `Immagine impostata come sfondo dello Studio: ${name}`, 'ok');
      };
      reader.readAsDataURL(file);
      return;
    }

    PFS.toast(isEn() ? `Unsupported file type: ${name}` : `Formato file non supportato: ${name}`, 'err');
  }

  function ensureOverlay() {
    let ov = document.getElementById('pf-drop-overlay');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'pf-drop-overlay';
    ov.className = 'pf-drop-overlay hidden';
    ov.innerHTML = `
      <div class="pf-drop-card">
        <div style="font-size:2rem;margin-bottom:8px;color:var(--accent-2)">${window.PFS && PFS.icon ? PFS.icon('upload', { size: 42 }) : ''}</div>
        <h2 style="margin:0 0 6px;color:var(--accent-2)">${isEn() ? 'Drop your file here' : 'Rilascia qui il tuo file'}</h2>
        <p style="margin:0;color:var(--text-muted);font-size:0.86rem">${isEn() ? 'Single files supported: Focus (.txt) · Spirits (.txt) · Localisation (.yml) · Project/Theme (.json) · Image (.png/.jpg)' : 'File singoli supportati: Focus (.txt) · Spiriti (.txt) · Localizzazione (.yml) · Progetto/Tema (.json) · Immagine (.png/.jpg)'}</p>
      </div>
    `;
    document.body.appendChild(ov);
    return ov;
  }

  let dragDepth = 0;
  window.addEventListener('dragenter', e => {
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
    e.preventDefault();
    dragDepth++;
    const ov = ensureOverlay();
    ov.classList.remove('hidden');
  });
  window.addEventListener('dragover', e => {
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
    e.preventDefault();
  });
  window.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      const ov = document.getElementById('pf-drop-overlay');
      if (ov) ov.classList.add('hidden');
    }
  });
  window.addEventListener('drop', e => {
    e.preventDefault();
    dragDepth = 0;
    const ov = document.getElementById('pf-drop-overlay');
    if (ov) ov.classList.add('hidden');
    const files = e.dataTransfer && e.dataTransfer.files;
    if (files && files.length) importSingleFile(files[0]);
  });

  if (window.PFS) {
    window.PFS.importSingleFile = importSingleFile;
    window.PFS.pickSingleFileFromPc = pickSingleFileFromPc;
  }
})();
