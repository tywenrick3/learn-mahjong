// What search engines and link previews are told about each page.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
let failed = 0;
const assert = (ok, what) => { if (!ok) { failed++; console.log('FAIL: ' + what); } };
const SITE = 'https://tablesense.twenrick.com/', GAMES = ['mahjong', 'backgammon', 'cribbage', 'hanafuda', 'go', 'chess', 'durak'];
const pages = ['index.html', ...GAMES.flatMap(g => ['index.html', 'learn.html', 'history.html'].map(f => `${g}/${f}`))], seen = new Set();

for (const f of pages) {
  const html = read(f), meta = k => (html.match(new RegExp(`<meta (?:name|property)="${k}" content="([^"]*)">`)) || [])[1] || '';
  const about = meta('description'), pic = meta('og:image');
  assert(about.length > 60 && about.length <= 160, `${f}: a description of up to 160 letters, not ${about.length}`);
  assert(!seen.has(about), `${f}: a description of its own`); seen.add(about);
  assert(meta('og:description') === about && meta('og:title'), `${f}: the link says the same`);
  assert(pic.startsWith(SITE) && fs.existsSync(path.join(root, pic.slice(SITE.length))), `${f}: a picture that exists`);
  if (fs.existsSync(path.join(root, pic.slice(SITE.length)))) { const b = fs.readFileSync(path.join(root, pic.slice(SITE.length))); assert(b.readUInt32BE(16) === 1200 && b.readUInt32BE(20) === 630, `${f}: 1200 by 630`); }
  // some apps open the address named here instead of the link that was sent, and would lose the friend's table in it
  assert(!/og:url|rel="canonical"/.test(html), `${f}: no fixed address`);
}
// what puts a missing file right has to be there before every other file of ours
for (const f of [...pages, '404.html', ...['stats', 'you', 'privacy'].map(d => `${d}/index.html`), ...GAMES.map(g => `${g}/review.html`).filter(f => fs.existsSync(path.join(root, f)))]) {
  const ours = [...read(f).matchAll(/<(?:script[^>]* src|link rel="stylesheet" href)="(?!https:)([^"]*)"/g)].map(m => m[1]);
  assert(/js\/faults\.js$/.test(ours[0]) && ours.filter(u => /faults/.test(u)).length === 1, `${f}: faults.js comes first`);
}
// nothing on a page comes from another company, and the fonts are there under their fingerprints
const { createHash } = require('crypto'), print = f => createHash('sha256').update(fs.readFileSync(path.join(root, f))).digest('hex').slice(0, 10);
const faces = [...read('css/lake.css').matchAll(/font-family: '([^']+)'; font-weight: (\d+); [^}]*url\(\.\.\/(fonts\/[\w-]+\.woff2)\?h=(\w+)\)[^}]*unicode-range: ([^;]+);/g)].map(([, name, weight, file, h, range]) => ({ name, weight, file, h, range: range.split(',').map(r => r.trim().slice(2).split('-').map(x => parseInt(x, 16))) }));
assert(faces.length === fs.readdirSync(path.join(root, 'fonts')).filter(f => f.endsWith('.woff2')).length && faces.every(f => print(f.file) === f.h), 'every font has its fingerprint');
assert(/\bfonts\b/.test(read('deploy.sh').match(/FILES="([^"]*)"/)[1]), 'the fonts are published');
for (const f of [...pages, '404.html', ...['stats', 'you', 'privacy'].map(d => `${d}/index.html`), ...GAMES.map(g => `${g}/review.html`).filter(f => fs.existsSync(path.join(root, f)))]) {
  const html = read(f), early = [...html.matchAll(/<link rel="preload" href="(?:\.\.\/|\/)?(fonts\/[\w-]+\.woff2)\?h=(\w+)" as="font" type="font\/woff2" crossorigin>/g)];
  assert(!/<(?:link|script|img)[^>]*(?:href|src)="https?:/.test(html), `${f}: nothing from elsewhere`);
  assert(early.length === 3 && early.every(([, file, h]) => print(file) === h), `${f}: the three fonts are asked for early`);
}
for (const ch of 'あかよろしのみ') assert(faces.some(f => f.name === 'Zen Old Mincho' && f.range.some(([a, b = a]) => ch.codePointAt(0) >= a && ch.codePointAt(0) <= b)), `the ribbons can be written: ${ch}`);
const listed = [...read('sitemap.xml').matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1].slice(SITE.length));
assert(pages.every(f => listed.includes(f.replace(/index\.html$/, ''))), 'every page is in the sitemap');
assert(listed.every(u => fs.existsSync(path.join(root, u.endsWith('/') || !u ? `${u}index.html` : u))), 'and nothing else');
assert(/robots\.txt sitemap\.xml/.test(read('deploy.sh')), 'both are published');
// a mistake in a file that only a browser loads would stop the whole page
for (const d of ['js', ...GAMES.map(g => `${g}/js`)]) for (const f of fs.readdirSync(path.join(root, d)).filter(f => f.endsWith('.js'))) {
  try { new vm.Script(read(`${d}/${f}`).replace(/^(import|export) .*$/gm, '').replace(/import\.meta/g, 'meta'), { filename: f }); } catch (err) { assert(false, `${d}/${f} can be read: ${err.message}`); }
}
console.log(failed ? `${failed} FAILED` : 'ALL TESTS PASSED');
process.exit(failed ? 1 : 0);
