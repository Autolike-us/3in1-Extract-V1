// The service worker must not lose log lines, rows or run updates when many messages arrive at once.
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const store = {}; let listener; const calls = [];
const delay = () => new Promise((r) => setTimeout(r, Math.random() * 6)); // slow, jittery storage exposes races
const chrome = {
  runtime: { id: 'x', onMessage: { addListener: (f) => { listener = f; } }, onInstalled: { addListener() {} }, onStartup: { addListener() {} }, getURL: (u) => u },
  storage: { local: {
    get: async (k) => { await delay(); const o = {}; for (const key of [].concat(k)) if (key in store) o[key] = JSON.parse(JSON.stringify(store[key])); await delay(); return o; },
    set: async (o) => { await delay(); Object.assign(store, JSON.parse(JSON.stringify(o))); },
    remove: async (k) => { await delay(); for (const key of [].concat(k)) delete store[key]; },
  } },
  declarativeNetRequest: { updateSessionRules: async () => {} },
  tabs: { query: async () => [], create: async () => {}, update: async () => ({}), get: async (id) => (id === 1 ? { id: 1, windowId: 1, url: 'https://www.instagram.com/shop/', status: 'complete' } : { id, windowId: 5, status: 'complete' }), sendMessage: async (id, m) => { calls.push(['msg', id, m.type, m.state]); return { ok: true }; }, onUpdated: { addListener() {}, removeListener() {} } },
  windows: { update: async (id, o) => { calls.push(['focus', id, !!(o && o.focused)]); }, get: async () => ({ left: 0, top: 0 }), create: async (o) => { calls.push(['create', o.type, o.focused, o.url]); return { id: 5, tabs: [{ id: 42 }] }; }, remove: async (id) => { calls.push(['remove', id]); }, onRemoved: { addListener() {} } },
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8'), { chrome, setTimeout, clearTimeout, console, Date, Math, JSON, Promise, Array, Object, String });
const send = (m) => new Promise((r) => listener(m, {}, r));
(async () => {
  store.runs = [{ id: 'r1', status: 'running', count: 0, tabId: 1 }]; store['rows:r1'] = [];
  const jobs = [];
  for (let i = 0; i < 300; i++) jobs.push(send({ type: 'log', runId: 'r1', entry: { t: i, l: 'info', m: 'line ' + i } }));
  for (let i = 0; i < 60; i++) jobs.push(send({ type: 'rows', runId: 'r1', rows: [{ id: 'a' + i }, { id: 'b' + i }] }));
  for (let i = 0; i < 40; i++) jobs.push(send({ type: 'progress', runId: 'r1', count: i, note: 'n' + i }));
  await Promise.all(jobs);
  await send({ type: 'done', runId: 'r1', count: 120, stopped: false, error: null, warning: 'w' });
  await new Promise((r) => setTimeout(r, 1200));
  const lines = new Set((store.debugLog || []).map((e) => e.m));
  assert.equal(lines.size, 300, 'all 300 log lines kept, got ' + lines.size);
  assert.equal(store['rows:r1'].length, 120, 'all 120 rows kept, got ' + store['rows:r1'].length);
  assert.equal(store.runs[0].status, 'done'); assert.equal(store.runs[0].count, 120); assert.equal(store.runs[0].warning, 'w');
  // the run happens in its own small window; the user's tab is left alone, gets a progress card, and the window closes afterwards
  const started = await send({ type: 'startRun', tabId: 1, kind: 'followers', platform: 'instagram', label: 'IG', opts: {}, goto: null });
  assert(started.ok, 'run started');
  const run = store.runs.find((r) => r.id === started.runId);
  assert.equal(run.tabId, 42, 'work runs in the new window'); assert.equal(run.originTabId, 1, 'user tab remembered');
  assert(calls.some((c) => c[0] === 'create' && c[1] === 'popup' && c[2] === true && c[3] === 'https://www.instagram.com/shop/'), 'opened the popup window in front (a covered window is paused by Chrome)');
  assert(!calls.some((c) => c[0] === 'focus' && c[1] === 1), 'does not push the run window behind the user window');
  assert(calls.some((c) => c[0] === 'msg' && c[1] === 42 && c[2] === 'start'), 'start sent to the new window');
  assert(!calls.some((c) => c[0] === 'msg' && c[1] === 1 && c[2] === 'start'), 'user tab is never started');
  assert(calls.some((c) => c[0] === 'msg' && c[1] === 1 && c[2] === 'hud' && c[3] === 'start'), 'progress card sent to the user tab');
  assert.equal(store.windowTips, 1, 'the first runs remind you to keep the small window visible');
  // the run window got covered: it is brought to the front once by itself, and the card in the user tab gets a "Show" button
  await send({ type: 'hidden', runId: started.runId }); await send({ type: 'hidden', runId: started.runId });
  assert.equal(calls.filter((c) => c[0] === 'focus' && c[1] === 5).length, 1, 'raised the hidden run window once only');
  assert(calls.some((c) => c[0] === 'msg' && c[1] === 1 && c[2] === 'hud' && c[3] === 'hidden'), 'card told the run window is hidden');
  await send({ type: 'showWorker', runId: started.runId });
  assert.equal(calls.filter((c) => c[0] === 'focus' && c[1] === 5).length, 2, 'Show button brings the run window to the front');
  await send({ type: 'done', runId: started.runId, count: 3, stopped: false, error: null });
  await new Promise((r) => setTimeout(r, 1900));
  assert(calls.some((c) => c[0] === 'msg' && c[1] === 1 && c[3] === 'done'), 'user tab told it finished');
  assert(calls.some((c) => c[0] === 'remove' && c[1] === 5), 'small window closed after completion');
  console.log('PASS run opens its own window, keeps the user tab, shows a card there and closes the window');
  console.log('PASS background keeps every log line, row and run update under concurrent messages');
})().catch((e) => { console.error(e); process.exit(1); });
