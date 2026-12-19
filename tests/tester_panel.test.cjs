// TESTER build: the panel on the page starts a run, shows status, rows, filled columns and the debug log; the store zip has no panel.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os'), { execFileSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..');
const check = (name, ok, extra) => { if (!ok) { console.error('FAIL ' + name, extra || ''); process.exit(1); } console.log('PASS ' + name); };
(async () => {
  execFileSync('node', ['scripts/package.cjs'], { cwd: ROOT }); execFileSync('node', ['scripts/package.cjs', '--tester'], { cwd: ROOT });
  const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'))).version;
  const list = (z) => execFileSync('unzip', ['-Z1', z]).toString();
  check('the store zip has no tester panel', !/tester\.js/.test(list(path.join(ROOT, 'dist', `aurora-extract-${v}.zip`))));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'axt-')); execFileSync('unzip', ['-q', path.join(ROOT, 'dist', `aurora-extract-${v}-tester.zip`), '-d', dir]);
  const man = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json')));
  check('the tester zip loads the panel and says TESTER in its name', /TESTER/.test(man.name) && man.content_scripts.some((c) => c.js.includes('content/tester.js')));
  const exe = fs.readdirSync('/opt/pw-browsers').filter((d) => /^chromium-/.test(d)).map((d) => `/opt/pw-browsers/${d}/chrome-linux/chrome`).find(fs.existsSync);
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'ax-')), { executablePath: exe, headless: false, ignoreHTTPSErrors: true, args: ['--headless=new', '--no-sandbox', `--disable-extensions-except=${dir}`, `--load-extension=${dir}`, '--host-resolver-rules=MAP *.facebook.com 127.0.0.1', '--ignore-certificate-errors', '--no-proxy-server'] });
  try {
    if (!ctx.serviceWorkers()[0]) await ctx.waitForEvent('serviceworker', { timeout: 15000 });
    await ctx.route('https://www.facebook.com/**', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><title>Marketplace</title><body>
      <a href="/marketplace/item/1001/"><div>$250</div><div>Road bike</div><div>Austin, TX</div></a>
      <a href="/marketplace/item/1002/"><div>$40</div><div>Lamp</div><div>Dallas, TX</div></a>` }));
    const page = await ctx.newPage(); await page.goto('https://www.facebook.com/marketplace/austin'); await page.waitForTimeout(1500);
    const sh = (sel) => page.evaluate((s) => { const r = document.getElementById('aurora-extract-tester'); const e = r && r.shadowRoot.querySelector(s); return e ? (e.value != null && e.tagName !== 'BUTTON' ? e.value : e.textContent) : null; }, sel);
    check('the panel is on the page and detects the page', /Marketplace/i.test(await sh('#pagelabel') || ''), await sh('#status'));
    await page.locator('#aurora-extract-tester >> #start').click();
    await page.waitForFunction(() => /STATUS: DONE/.test(document.getElementById('aurora-extract-tester').shadowRoot.querySelector('#status').textContent), null, { timeout: 40000 });
    const status = await sh('#status'), summary = await sh('#summary'), table = await sh('#rows'), log = await sh('#log');
    check('the panel shows the run finished with its row count and time', /ROWS: 2/.test(status) && /TIME: \d+s/.test(status), status);
    check('the panel shows rows, duplicates and how full each column is', /ROWS: 2/.test(summary) && /DUPLICATES: 0/.test(summary) && /\/2/.test(summary), summary);
    check('the first rows are readable on the page', /Road bike/.test(table), table);
    check('the debug log is on the page to copy', /start facebook/.test(log) && /finished: 2 rows/.test(log), log.slice(0, 300));
    // the run window closes by itself 1.5 s after the run ends
    let pops = []; for (let i = 0; i < 25; i++) { pops = ctx.pages().filter((p) => /facebook/.test(p.url())); if (pops.length === 1) break; await page.waitForTimeout(200); }
    check('the small run window closed after the run and shows no panel of its own', pops.length === 1, pops.map((p) => p.url()));
  } finally { await ctx.close(); }
  console.log('tester panel test passed');
})().catch((e) => { console.error(e); process.exit(1); });
