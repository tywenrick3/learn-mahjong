// The pictures beside the results, and the low scenery: whole, in colours every light has,
// and the right picture for who won
const fs = require('fs'), vm = require('vm');
let failures = 0;
const assert = (ok, what) => { if (ok) console.log('ok  ', what); else { failures++; console.log('FAIL', what); } };
const read = f => fs.readFileSync(f, 'utf8'), css = read('css/lake.css'), GAMES = ['mahjong', 'backgammon', 'cribbage', 'hanafuda', 'go', 'chess', 'durak'];
const whole = html => !/NaN|undefined|null|\[object|--\d/.test(html) && [...html.matchAll(/var\(--(\w[\w-]*)\)/g)].every(m => css.includes(`--${m[1]}:`));
const all = {};
for (const season of ['winter', 'spring', 'summer', 'autumn']) {
  const root = { dataset: {}, style: { setProperty() {}, removeProperty() {} }, append() {} };
  const page = { console, setInterval() {}, setTimeout() {}, addEventListener() {}, matchMedia: () => ({ matches: false }), localStorage: { getItem: k => k === 'ts-season' ? season : null, setItem() {} }, location: { pathname: '/' }, document: { documentElement: root, createElement: () => ({ dataset: {}, remove() {} }) }, getComputedStyle: () => ({ getPropertyValue: () => '#000000' }), Intl, Date };
  page.globalThis = page; vm.createContext(page);
  vm.runInContext(['lake', 'seasons', 'closing'].map(f => read(`js/${f}.js`)).join(';'), page);
  const run = code => vm.runInContext(code, page);
  assert(run('closing.games').join() === GAMES.join(), `${season}: a place for every game`);
  const drawn = GAMES.flatMap(g => ['win', 'lose', 'draw'].map(h => run(`closing.draw('${g}', '${h}')`)));
  assert(drawn.every(whole), `${season}: whole pictures, in colours every light has`);
  assert(new Set(drawn).size === 21 && GAMES.every(g => run(`closing.draw('${g}', 'win') === closing.draw('${g}', 'win')`)), `${season}: all different, and the same each time it is asked for`);
  const ids = drawn.concat(run('seasons.places.map(x => lake.scene(x))')).join('').match(/ id="[^"]+"/g);
  assert(new Set(ids).size === ids.length, `${season}: no name used twice`);
  const low = run('seasons.places.map(x => lake.scene(x))');
  assert(low.length === 7 && low.every(x => /lk-low/.test(x) && whole(x)), `${season}: every strip has its low version`);
  all[season] = drawn.join('');
}
assert(new Set(Object.values(all)).size === 4, 'four different seasons');
// who won, as the table for two asks it
const how = new Function('v', read('js/shell.js').match(/  how\(v\) \{([\s\S]*?)\n  \},/)[1]);
for (const g of ['chess', 'go']) assert(/winner: v => v\.result\.winner/.test(read(`${g}/js/play.js`)), `${g} says who won`);
const won = { winner: v => v.result.winner };
assert(how.call({ game: {} }, { winner: 0, me: 0, result: { points: 5 } }) === 'win' && how.call({ game: {} }, { winner: 1, me: 0 }) === 'lose' && how.call({ game: {} }, { winner: null, me: 0 }) === 'draw', 'a win, a loss and a tie, whatever the last round brought');
assert(how.call({ game: won }, { me: 1, result: { winner: 1 } }) === 'win' && how.call({ game: won }, { me: 1, result: { winner: null } }) === 'draw', 'and where the result names the winner');
for (const g of GAMES) assert(/js\/seasons\.js"><\/script>\s*<script src="\.\.\/js\/closing\.js"/.test(read(`${g}/index.html`)), `${g} loads the pictures`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
