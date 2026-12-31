/* Pax Ferrea Studio v5.0 — Start Date, Bookmark & Scenario Defines Editor */
(function () {
  const PRESETS = [
    { lbl: '1914 (Grande Guerra)', start: '1914.7.28.12', end: '1924.1.1.1', title: 'The Great War', desc: 'Europe stands on the brink of total war.' },
    { lbl: '1933 (Crisi)', start: '1933.1.30.12', end: '1948.1.1.1', title: 'The Gathering Crisis', desc: 'Economic collapse reshapes global politics.' },
    { lbl: '1936 (Classico)', start: '1936.1.1.12', end: '1949.1.1.1', title: 'Gathering Storm', desc: 'Dark times are coming.' },
    { lbl: '1939 (Blitzkrieg)', start: '1939.8.14.12', end: '1949.1.1.1', title: 'Blitzkrieg', desc: 'The storm has arrived.' },
    { lbl: '1946 (Guerra Fredda)', start: '1946.1.1.12', end: '1991.12.26.1', title: 'The Iron Curtain', desc: 'Two superpowers divide the world.' },
    { lbl: '1962 (Crisi Missili)', start: '1962.10.16.12', end: '1995.1.1.1', title: 'Brink of Midnight', desc: 'The Cold War reaches its nuclear peak.' },
    { lbl: '2000 (Millennio)', start: '2000.1.1.12', end: '2050.1.1.1', title: 'New Millennium', desc: 'A multipolar world enters the 21st century.' }
  ];

  window.renderScenarioView = async function (root) {
    root.innerHTML = `<div class="card"><p style="margin:0;color:var(--text-muted)">⏳ Lettura anno di inizio, bookmark e defines...</p></div>`;
    const sc = await fetch('/api/scenario/load').then(r => r.json()).catch(() => ({
      ok: true, start_date: '1936.1.1.12', end_date: '1949.1.1.1',
      pp_gain: 2.0, wargoal_pp: 0.2, tension_join: 0.5,
      bookmark_name: 'New Scenario', bookmark_desc: 'Custom start date scenario.',
      default_country: 'GER', majors: ['GER', 'ENG', 'FRA', 'SOV', 'USA', 'ITA', 'JAP']
    }));

    const isAdv = PFS.prefs.mode === 'advanced';
    const buildLua = () => {
      const sd = document.getElementById('sc-start').value.trim();
      const ed = document.getElementById('sc-end').value.trim();
      const pp = document.getElementById('sc-pp').value;
      const wg = document.getElementById('sc-wg').value;
      const tn = document.getElementById('sc-tn').value;
      return `NDefines.NGame.START_DATE = "${sd}"\nNDefines.NGame.END_DATE = "${ed}"\nNDefines.NCountry.BASE_POLITICAL_POWER_INCREASE = ${pp}\nNDefines.NDiplomacy.BASE_GENERATE_WARGOAL_DAILY_PP = ${wg}\nNDefines.NDiplomacy.TENSION_JOIN_FACTION = ${tn}`;
    };

    root.innerHTML = `
      <div class="grid-2" style="align-items:start">
        <div class="card">
          <h3>📅 Anno di Inizio &amp; Fine Partita</h3>
          <p style="font-size:0.82rem;color:var(--text-muted);margin:0 0 10px">Scegli una data rapida o inserisci qualsiasi anno personalizzato (formato HOI4: <code>ANNO.MESE.GIORNO.ORA</code>).</p>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">
            ${PRESETS.map((p, i) => `<button class="btn btn-sm sc-preset" data-i="${i}">${p.lbl}</button>`).join('')}
          </div>
          <div class="grid-2">
            <div class="field"><label>Data di Inizio (START_DATE)</label><input id="sc-start" type="text" value="${PFS.escapeHtml(sc.start_date || '1936.1.1.12')}"></div>
            <div class="field"><label>Data di Fine (END_DATE)</label><input id="sc-end" type="text" value="${PFS.escapeHtml(sc.end_date || '1949.1.1.1')}"></div>
          </div>
          <div class="field"><label>Titolo Scenario (Bookmark)</label><input id="sc-title" type="text" value="${PFS.escapeHtml(sc.bookmark_name || 'New Scenario')}"></div>
          <div class="field"><label>Descrizione Scenario</label><textarea id="sc-desc" rows="2">${PFS.escapeHtml(sc.bookmark_desc || '')}</textarea></div>
          <div class="grid-2">
            <div class="field"><label>Nazione Predefinita (TAG)</label><input id="sc-def" type="text" maxlength="4" value="${PFS.escapeHtml(sc.default_country || 'GER')}"></div>
            <div class="field"><label>Potenze Maggiori (max 7 TAG)</label><input id="sc-majors" type="text" value="${PFS.escapeHtml((sc.majors || []).join(', '))}"></div>
          </div>
        </div>

        <div class="card">
          <h3>⚙️ Regole di Gioco &amp; Defines</h3>
          <div class="field">
            <label>Potere Politico giornaliero base: <strong id="sc-pp-lbl">${sc.pp_gain}</strong></label>
            <input id="sc-pp" type="range" min="0.5" max="10" step="0.1" value="${sc.pp_gain}">
          </div>
          <div class="field">
            <label>Costo PP/giorno giustificazione guerra: <strong id="sc-wg-lbl">${sc.wargoal_pp}</strong></label>
            <input id="sc-wg" type="range" min="0.05" max="2" step="0.05" value="${sc.wargoal_pp}">
          </div>
          <div class="field">
            <label>Tensione mondiale per entrare in fazione: <strong id="sc-tn-lbl">${Math.round((sc.tension_join || 0.5) * 100)}%</strong></label>
            <input id="sc-tn" type="range" min="0" max="1" step="0.05" value="${sc.tension_join}">
          </div>
          ${isAdv ? `<div class="field"><label>Anteprima Lua (common/defines/00_pax_ferrea_scenario.lua)</label><div id="sc-lua" class="code-box"></div></div>` : ''}
          <button class="btn btn-accent" id="sc-save" style="width:100%;margin-top:8px">🚀 Applica Anno &amp; Scenario alla Mod</button>
          <p style="font-size:0.74rem;color:var(--text-dim);margin:8px 0 0">Scrive automaticamente <code>00_pax_ferrea_scenario.lua</code>, <code>00_pax_ferrea_bookmark.txt</code> e la localizzazione UTF-8 BOM nella tua Mod (senza toccare il gioco base).</p>
        </div>
      </div>
    `;

    const refresh = () => {
      document.getElementById('sc-pp-lbl').textContent = document.getElementById('sc-pp').value;
      document.getElementById('sc-wg-lbl').textContent = document.getElementById('sc-wg').value;
      document.getElementById('sc-tn-lbl').textContent = Math.round(parseFloat(document.getElementById('sc-tn').value) * 100) + '%';
      const lua = document.getElementById('sc-lua');
      if (lua) lua.textContent = buildLua();
    };
    ['sc-start', 'sc-end', 'sc-pp', 'sc-wg', 'sc-tn'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.oninput = refresh;
    });
    refresh();

    root.querySelectorAll('.sc-preset').forEach(b => b.onclick = () => {
      const p = PRESETS[b.dataset.i];
      document.getElementById('sc-start').value = p.start;
      document.getElementById('sc-end').value = p.end;
      document.getElementById('sc-title').value = p.title;
      document.getElementById('sc-desc').value = p.desc;
      refresh();
    });

    document.getElementById('sc-save').onclick = async () => {
      const body = {
        start_date: document.getElementById('sc-start').value.trim(),
        end_date: document.getElementById('sc-end').value.trim(),
        bookmark_title: document.getElementById('sc-title').value.trim(),
        bookmark_desc: document.getElementById('sc-desc').value.trim(),
        default_country: document.getElementById('sc-def').value.trim().toUpperCase(),
        majors: document.getElementById('sc-majors').value.split(',').map(x => x.trim().toUpperCase()).filter(Boolean),
        pp_gain: parseFloat(document.getElementById('sc-pp').value) || 2.0,
        wargoal_pp: parseFloat(document.getElementById('sc-wg').value) || 0.2,
        tension_join: parseFloat(document.getElementById('sc-tn').value) || 0.5
      };
      const res = await fetch('/api/scenario/save', { method: 'POST', body: JSON.stringify(body) }).then(r => r.json());
      if (res.ok) PFS.toast(`Scenario salvato! Inizio: ${res.start_date} · Fine: ${res.end_date}`, 'ok');
      else PFS.toast(res.error || 'Errore salvataggio scenario', 'err');
    };
  };
})();
