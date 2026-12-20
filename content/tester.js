/* Aurora Extract — TESTER BUILD ONLY (never in the store zip).
   A panel on the Facebook / Instagram / TikTok page itself, so a browser-testing agent that cannot open extension pages
   (popup, dashboard) can still start runs, stop them and read the results. Same runs as the dashboard: nothing extra is collected. */
(function () {
  'use strict';
  const A = globalThis.AuroraX;
  if (!A || A.testerOn || window.top !== window) return;
  A.testerOn = true;
  const send = (m) => new Promise((r) => { try { chrome.runtime.sendMessage(m, (x) => r(x || {})); } catch (_) { r({}); } });
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SPEED = { gentle: 2200, normal: 1200, fast: 600 };
  const platformId = () => Object.keys(A.platforms).find((p) => A.platforms[p].hosts.test(location.hostname));

  (async () => {
    const hello = await send({ type: 'tester:hello' });
    if (hello.worker) return; // the small run window shows no tester panel
    const host = document.createElement('div');
    host.id = 'aurora-extract-tester';
    host.style.cssText = 'all:initial;position:fixed;left:12px;top:70px;z-index:2147483646';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      .p{font:13px/1.4 system-ui,-apple-system,'Segoe UI',sans-serif;color:#17152a;background:#fff;border:2px solid #0d9488;border-radius:12px;box-shadow:0 12px 30px rgba(0,0,0,.25);width:340px;max-height:80vh;overflow:auto;padding:10px}
      h1{font-size:13px;margin:0 0 6px}label{display:block;font-weight:600;margin:6px 0 2px}select,input{width:100%;box-sizing:border-box;font:inherit;padding:4px}
      button{font:inherit;cursor:pointer;border:1px solid #999;background:#f4f4f4;border-radius:8px;padding:5px 10px;margin:6px 4px 0 0}button.go{background:#0d9488;color:#fff;border-color:#0d9488}
      .s{margin-top:8px;padding:6px;background:#f0fdfa;border-radius:8px;white-space:pre-wrap}table{border-collapse:collapse;font-size:11px;margin-top:6px}td,th{border:1px solid #ddd;padding:2px 4px;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}
      textarea{width:100%;box-sizing:border-box;height:140px;font:11px monospace;margin-top:6px}.min{position:absolute;right:8px;top:6px;margin:0;padding:0 6px}
    </style><div class="p" id="p"></div>`;
    document.documentElement.appendChild(host);
    const P = root.getElementById('p');
    const $ = (s) => root.querySelector(s);
    let runId = null, poll = null, min = false;

    function form() {
      const id = platformId(); const def = id && A.platforms[id];
      let page = null; try { page = def && def.detect(new URL(location.href)); } catch (_) {}
      if (min) { P.innerHTML = '<button id="max">Aurora Extract TEST ▸</button>'; $('#max').onclick = () => { min = false; form(); }; return; }
      if (!page || !page.kinds || !page.kinds.length) { P.innerHTML = `<h1>Aurora Extract — TEST PANEL</h1><button class="min" id="min">–</button><div class="s" id="status">No extraction for this page. Open a profile, page, group, post, hashtag or Marketplace page. <button id="re">Check again</button></div>`; $('#re').onclick = form; $('#min').onclick = () => { min = true; form(); }; return; }
      P.innerHTML = `<h1>Aurora Extract — TEST PANEL</h1><button class="min" id="min">–</button>
        <div>Page: <b id="pagelabel">${esc(page.label)}</b></div>
        <label for="kind">What to collect</label><select id="kind">${page.kinds.map((k) => `<option value="${esc(k.id)}" ${k.id === page.primary ? 'selected' : ''}>${esc(k.label)}</option>`).join('')}</select>
        <label for="limit">How many (limit)</label><input id="limit" type="number" min="1" max="5000" value="20">
        <label for="speed">Speed</label><select id="speed"><option value="gentle">Gentle</option><option value="normal" selected>Normal</option><option value="fast">Fast</option></select>
        <label><input id="media" type="checkbox" checked style="width:auto"> Include photos/videos</label>
        ${id === 'facebook' ? '<label><input id="dates" type="checkbox" style="width:auto"> Get Facebook post dates (slower)</label>' : ''}
        <button class="go" id="start">▶ Start</button><button id="stop" disabled>■ Stop</button><button id="last">Show last result</button>
        <div class="s" id="status">Ready.</div><div id="out"></div>`;
      $('#min').onclick = () => { min = true; form(); };
      $('#start').onclick = async () => {
        const kind = $('#kind').value, k = page.kinds.find((x) => x.id === kind);
        $('#start').disabled = true; $('#status').textContent = 'Starting…'; $('#out').innerHTML = '';
        const r = await send({ type: 'tester:start', kind, goto: k.goto, platform: id, label: def.name + ' · ' + k.label, opts: { limit: Math.max(1, +$('#limit').value || 20), delayMs: SPEED[$('#speed').value], media: $('#media').checked, dates: !!($('#dates') && $('#dates').checked) } });
        if (!r.ok) { $('#start').disabled = false; $('#status').textContent = 'Could not start: ' + (r.error || 'unknown error'); return; }
        runId = r.runId; $('#stop').disabled = false; watch();
      };
      $('#stop').onclick = async () => { if (runId) await send({ type: 'stopRun', runId }); $('#status').textContent += '\nStop pressed…'; };
      $('#last').onclick = () => { runId = null; show(true); };
    }
    function watch() { clearInterval(poll); poll = setInterval(() => show(false), 1500); show(false); }
    async function show(full) {
      const r = await send({ type: 'tester:result', runId });
      const run = r.run; if (!run) { $('#status').textContent = 'No run found for this tab yet.'; return; }
      runId = run.id;
      const secs = Math.round(((run.finishedAt || Date.now()) - run.startedAt) / 1000);
      const over = !['running', 'paused'].includes(run.status);
      $('#status').textContent = `RUN ${run.label}\nSTATUS: ${run.status.toUpperCase()}\nROWS: ${run.count || 0}\nTIME: ${secs}s` + (run.note ? `\nNOTE: ${run.note}` : '') + (run.warning ? `\nWARNING: ${run.warning}` : '') + (run.error ? `\nERROR: ${run.error}` : '');
      if (!over && !full) return;
      clearInterval(poll); $('#start') && ($('#start').disabled = false); $('#stop') && ($('#stop').disabled = true);
      const rows = r.rows || [];
      const cols = Array.from(rows.reduce((s, x) => { Object.keys(x).forEach((k) => s.add(k)); return s; }, new Set())).filter((k) => !['platform', 'kind', 'sourceUrl', 'collectedAt'].includes(k));
      const keyOf = (x) => x.id || x.url || x.username || x.profileUrl || JSON.stringify(x);
      const dup = rows.length - new Set(rows.map(keyOf)).size;
      const fill = cols.map((c) => `${c}: ${rows.filter((x) => x[c] != null && String(x[c]).trim() !== '' && !(Array.isArray(x[c]) && !x[c].length)).length}/${rows.length}`).join('\n');
      const cell = (v) => esc(Array.isArray(v) ? v.length + ' items' : typeof v === 'object' && v ? JSON.stringify(v) : v).slice(0, 120);
      const table = (n, all) => { const cs = all ? cols : cols.slice(0, 8); return `<tr><th>#</th>${cs.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>${rows.slice(0, n).map((x, i) => `<tr><td>${i + 1}</td>${cs.map((c) => `<td title="${cell(x[c])}">${cell(x[c])}</td>`).join('')}</tr>`).join('')}`; };
      $('#out').innerHTML = `<div class="s" id="summary">ROWS: ${rows.length}\nDUPLICATES: ${dup}\nCOLUMNS FILLED:\n${esc(fill)}</div>
        <div id="tablewrap" style="overflow:auto;max-height:340px"><table id="rows">${table(15, false)}</table></div>
        ${rows.length > 15 || cols.length > 8 ? `<button id="allrows">Show all ${rows.length} rows and all columns</button>` : ''}
        <label for="log">Debug log (copy this into the report)</label><textarea id="log" readonly>${esc(r.log || '')}</textarea>`;
      if ($('#allrows')) $('#allrows').onclick = () => { $('#rows').innerHTML = table(Math.min(rows.length, 1000), true); $('#allrows').textContent = rows.length > 1000 ? 'Showing the first 1000 rows (all columns)' : `Showing all ${rows.length} rows (all columns)`; $('#allrows').disabled = true; };
    }
    form();
    let last = location.href; setInterval(() => { if (location.href !== last) { last = location.href; if (!poll || !runId) form(); } }, 1500); // single-page sites change page without reloading
  })();
})();
