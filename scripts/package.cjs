// Builds dist/aurora-extract-<version>.zip containing only what the extension needs (store-ready).
// `--tester` builds dist/aurora-extract-<version>-tester.zip instead: the same extension plus content/tester.js, a panel on the
// Facebook / Instagram / TikTok page that lets a browser-testing agent start runs and read results. Never upload that one to the store.
const fs = require('node:fs'), path = require('node:path');
const { makeZip } = require('../core/zip.js');
const ROOT = path.join(__dirname, '..');
const TESTER = process.argv.includes('--tester');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
const include = ['manifest.json', 'report.js', 'background.js', 'dashboard.html', 'dashboard.js', 'popup.html', 'popup.js', 'style.css', 'catalog.js'];
const walk = (d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => !f.startsWith('.')).map((f) => d + '/' + f);
const files = [...include, ...walk('core'), ...walk('content').filter((f) => TESTER || f !== 'content/tester.js'), ...walk('icons')];
const data = (f) => {
  if (f !== 'manifest.json' || !TESTER) return fs.readFileSync(path.join(ROOT, f));
  const m = JSON.parse(JSON.stringify(manifest));
  m.name = 'Aurora Extract (TESTER)';
  const main = m.content_scripts.find((c) => (c.js || []).includes('content/boot.js'));
  main.js.push('content/tester.js');
  return Buffer.from(JSON.stringify(m, null, 2));
};
const zip = makeZip(files.map((f) => ({ name: f, data: data(f) })));
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
const out = path.join(ROOT, 'dist', `aurora-extract-${manifest.version}${TESTER ? '-tester' : ''}.zip`);
fs.writeFileSync(out, zip);
console.log('wrote', out, (zip.length / 1024).toFixed(0) + ' KB,', files.length, 'files');
