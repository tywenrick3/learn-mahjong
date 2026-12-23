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

// the colours, read from lake.css
const css = fs.readFileSync('css/lake.css', 'utf8'), known = {};
for (const light of lake.LIGHTS) {
  const block = css.split(`[data-light=${light}] {`)[1].split('}')[0];
  known[light] = Object.fromEntries([...block.matchAll(/(--[\w-]+): ([^;]+);/g)].map(m => [m[1], m[2]]));
}
lake.known = known;

const bright = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4).reduce((s, n, i) => s + n * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => { const [p, q] = [bright(a), bright(b)].sort((m, n) => n - m); return (p + .05) / (q + .05); };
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

console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
