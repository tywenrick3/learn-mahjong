// The light that moves on during a game: words on the water must stay readable.
// Run from the project folder:  node test/lake.test.js
const fs = require('fs'), vm = require('vm');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };

const root = { dataset: {}, style: { set: {}, setProperty(k, v) { this.set[k] = v; }, removeProperty(k) { delete this.set[k]; } } };
const kept = {}, box = { matchMedia: () => ({ matches: false }), setInterval() {}, document: { documentElement: root }, localStorage: { getItem: k => kept[k] || null, setItem: (k, v) => { kept[k] = v; } } };
const lake = vm.runInNewContext(`${fs.readFileSync('js/lake.js', 'utf8')}; lake`, box);

// how much the coach says, and what an older choice becomes
assert(lake.help({}) === 'comments' && lake.help({ comments: true }) === 'comments' && lake.help({ comments: false }) === 'quiet', 'a choice from before is carried over');
assert(lake.help({ coach: 'off', comments: true }) === 'off' && lake.help({ coach: 'loud' }) === 'comments', 'a new choice counts, and nonsense does not');

// the name of the tab while you look at something else
const tab = box.document; Object.assign(tab, { title: 'Go | Table Sense', hidden: false, addEventListener: (what, f) => { tab.changed = f; } });
const look = hidden => { tab.hidden = hidden; tab.changed(); return tab.title; };
lake.call('invite', 'Ana invites you');
assert(tab.title === 'Go | Table Sense' && look(true) === 'Ana invites you | Go | Table Sense', 'an invitation is in the name of a tab you are not looking at');
lake.call('turn', 'Your turn');
assert(tab.title === 'Your turn | Go | Table Sense' && look(false) === 'Go | Table Sense', 'your turn comes first, and the name is as it was when you are back');
look(true); lake.call('turn', ''); lake.call('invite', '');
assert(tab.title === 'Go | Table Sense', 'and when there is nothing to say');

// the colours, read from lake.css
const css = fs.readFileSync('css/lake.css', 'utf8'), known = {};
for (const light of lake.LIGHTS) {
  const block = css.split(`[data-light=${light}] {`)[1].split('}')[0];
  known[light] = Object.fromEntries([...block.matchAll(/(--[\w-]+): ([^;]+);/g)].map(m => [m[1], m[2]]));
}
lake.known = known;

const bright = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4).reduce((s, n, i) => s + n * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => { const [p, q] = [bright(a), bright(b)].sort((m, n) => n - m); return (p + .05) / (q + .05); };
// the water deepens toward the page, and words on it must stay as easy to read; ink must show on the wood
const mix = (a, b, part) => `#${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - part) + parseInt(b.slice(i, i + 2), 16) * part).toString(16).padStart(2, '0')).join('')}`;
const basic = Object.fromEntries([...css.split(':root {')[1].split('}')[0].matchAll(/(--[\w-]+): (#[^;]+);/g)].map(m => [m[1], m[2]]));
for (const light of lake.LIGHTS) {
  const c = { ...basic, ...known[light] }, said = contrast(c['--water'], c['--on-water']);
  for (const part of [.13, .26, .4]) assert(contrast(mix(c['--water'], c['--page'], part), c['--on-water']) >= said, `${light}: words on deeper water can be read`);
  const wood = mix(c['--paper'], c['--pale'], .52);
  for (const w of [wood, mix(wood, c['--rust'], .42)]) assert(contrast(w, c['--ink']) >= 4.5, `${light}: ink shows on the wood`);
}
for (const light of lake.LIGHTS) {
  const a = known[light], b = known[lake.NEXT[light]], least = Math.min(4.5, contrast(a['--water'], a['--on-water']));
  for (let i = 0; i <= 50; i++) {
    const d = lake.drift(a, b, i / 50, light);
    assert(lake.SHADES.every(k => k === '--sun-y' ? /^[\d.]+px$/.test(d[k]) : /^#[0-9a-f]{6}$/.test(d[k])), `${light}: every colour is a colour`);
    assert(contrast(d['--water'], a['--on-water']) >= least, `${light}: words on the water can be read at ${i / 50}`);
  }
  const end = lake.drift(a, b, 1, light)['--sky1'];
  assert(lake.drift(a, b, 0, light)['--sky1'] === a['--sky1'] && end !== a['--sky1'] && end !== b['--sky1'], `${light}: the sky goes part of the way`);
}

let hour = 12;
lake.byClock = () => hour < 17 ? 'noon' : 'dusk';
lake.along(0);
assert(root.dataset.light === 'noon' && !root.style.set['--sky1'], 'a new game starts in the light of the clock');
lake.along(.5);
assert(root.style.set['--sky1'] && root.style.set['--sky1'] !== known.noon['--sky1'], 'and drifts');
hour = 18;
lake.apply();
assert(root.dataset.light === 'noon', 'the clock does not change the light in the middle of a game');
lake.along(0);
assert(root.dataset.light === 'dusk' && !root.style.set['--sky1'], 'the next game starts with the clock again');
lake.along(.7);
lake.set('morning');
assert(root.dataset.light === 'morning' && !root.style.set['--sky1'], 'a light somebody chose stays as it is');
lake.along(.8);
assert(!root.style.set['--sky1'], 'for the whole game');
lake.set('auto');
assert(root.style.set['--sky1'], 'until they go back to the clock');
lake.along(null);
assert(!root.style.set['--sky1'], 'no game, no drift');

// the season, by the calendar, turned round in the south
const on = (month, zone = 'Europe/Paris') => lake.season(new Date(2027, month - 1, 15), zone);
assert([12, 1, 2].every(m => on(m) === 'winter') && [3, 4, 5].every(m => on(m) === 'spring') && [6, 7, 8].every(m => on(m) === 'summer') && [9, 10, 11].every(m => on(m) === 'autumn'), 'three months to a season');
assert(on(12, 'Australia/Sydney') === 'summer' && on(7, 'America/Argentina/Cordoba') === 'winter' && on(7, 'Pacific/Auckland') === 'winter' && on(1, 'America/New_York') === 'winter' && on(1, '') === 'winter', 'winter comes in July in the south');
kept['ts-season'] = 'winter';
assert(on(7) === 'winter', 'a season can be chosen to look at');
kept['ts-season'] = 'monsoon';
assert(on(7) === 'summer', 'nonsense is passed over');
delete kept['ts-season'];

// the shared buildings and birches: snow only where a page asks for it
const shared = () => lake.river.pavilion(0, 0, 1) + lake.river.pine(0, 0, 1) + lake.castle(0, 0, 1) + lake.grove.house(0, 0, 1) + lake.grove.leaves(0, 0, 80, 60, 8, 14);
const plain = shared();
lake.snowy = true;
const white = shared();
assert(!lake.grove.leaves(0, 0, 80, 60, 8, 14).includes('fill:var(--near)') && white !== plain && !/NaN|undefined/.test(white), 'snow on the roofs, and bare birches');
lake.snowy = false;
assert(shared() === plain && !lake.snow('M0 0'), 'and gone again');

// the start screen, drawn whole in every season
const drawn = {}, strip = {};
for (const season of lake.SEASONS) {
  kept['ts-season'] = season;
  const parts = {}, el = id => parts[id] = parts[id] || { innerHTML: '', classList: { add() {}, remove() {}, toggle() {} } };
  const page = { ...box, setTimeout() {}, clearTimeout() {}, IntersectionObserver: class { observe() {} }, document: { documentElement: root, getElementById: el, querySelectorAll: () => [] } };
  vm.createContext(page); vm.runInContext(`${["lake", "seasons"].map(f => fs.readFileSync(`js/${f}.js`, 'utf8')).join(';')}; lake.picker = () => {}; ${fs.readFileSync('js/home.js', 'utf8')}`, page);
  const html = drawn[season] = parts.games.innerHTML;
  assert((html.match(/<article/g) || []).length === 7 && !/NaN|undefined|\[object/.test(html), `${season}: seven whole panels`);
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
  assert(new Set(ids).size === ids.length, `${season}: no name used twice`);
  // the strips above the tables
  const strips = vm.runInContext('seasons.places.map(x => lake.scene(x))', page).join('');
  assert((strips.match(/<svg class="lk-scene"/g) || []).length === 7 && !/NaN|undefined|\[object/.test(strips), `${season}: seven whole strips`);
  assert(['lake', 'harbour', 'pier', 'hill', 'isles', 'birch', 'keep'].every(x => vm.runInContext(`!!seasons.places.includes('${x}')`, page)), `${season}: one for every game`);
  assert(['lk-lamp', 'lk-smoke', 'lk-petal', 'lk-beam', 'lk-tall', 'lk-birds'].every(c => strips.includes(c)), `${season}: what stirs and what lights up is still there`);
  const names = [...strips.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
  assert(new Set(names).size === names.length && [...strips.matchAll(/url\(#([^)]+)\)/g)].every(m => names.includes(m[1])), `${season}: every strip has its own sky`);
  strip[season] = strips;
  const mist = vm.runInContext("lake.scene('mist')", page);
  assert(!/NaN|undefined|\[object/.test(mist) && mist.includes('lk-boat') && [...mist.matchAll(/var\(--(\w[\w-]*)\)/g)].every(m => css.includes(`--${m[1]}:`)), `${season}: the boat on the page that is not there`);
  for (const [, c] of (html + strips).matchAll(/var\(--(\w+)\)/g)) assert(lake.LIGHTS.every(l => known[l]['--' + c] || css.includes(`--${c}:`)), `${season}: ${c} is a colour in every light`);
}
assert(new Set(Object.values(drawn)).size === 4 && new Set(Object.values(strip)).size === 4, 'four different seasons');
// the scenery comes with seasons.js, so every page with lake.js has both, in that order
for (const f of fs.readdirSync('.', { recursive: true }).filter(f => f.endsWith('.html') && !/node_modules|^\.|^docs/.test(f))) { const t = fs.readFileSync(f, 'utf8'); if (/js\/lake\.js"/.test(t)) assert(/js\/lake\.js"><\/script>\s*<script src="[^"]*js\/seasons\.js"/.test(t), `${f}: seasons after lake`); }
for (const c of ['shade', 'bloom', 'petal', 'fresh', 'lush', 'gold', 'pale', 'rust', 'straw', 'iris']) assert(lake.LIGHTS.every(l => /^#[0-9a-f]{6}$/.test(known[l]['--' + c])), `${c} in every light`);
delete kept['ts-season'];

console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
