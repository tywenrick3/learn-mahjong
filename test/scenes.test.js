// The drawn scenes in the history pages: every one named in a page exists, and every one drawn is used.
//   node test/scenes.test.js
const fs = require('fs'), path = require('path');
globalThis.lake = new Function('document', 'localStorage', 'matchMedia', 'location', 'setInterval', 'addEventListener', `${fs.readFileSync(path.join(__dirname, '../js/lake.js'), 'utf8').split('\nlake.apply();')[0]}\nreturn lake;`)({ documentElement: { dataset: {} } }, {}, () => ({ matches: false }), {}, () => {}, () => {});
globalThis.seasons = new Function('localStorage', `${fs.readFileSync(path.join(__dirname, '../js/seasons.js'), 'utf8')}\nreturn seasons;`)({});
const scenes = require('../js/scenes.js');
const css = fs.readFileSync(path.join(__dirname, '../css/lake.css'), 'utf8');
let failed = 0;
const ok = (yes, what) => { console.log(yes ? 'ok' : 'FAIL', what); if (!yes) failed++; };

// whatever the season outside, a scene stays as it was
const plain = scenes.names.map(n => scenes.draw(n).replace(/hs-sky-\d+/g, ''));
Object.assign(lake, { snowy: true, sides: false });
ok(scenes.names.every((n, i) => scenes.draw(n).replace(/hs-sky-\d+/g, '') === plain[i]) && lake.snowy && !lake.sides, 'the season outside does not reach the scenes');

const used = [];
for (const game of ['mahjong', 'backgammon', 'cribbage', 'hanafuda', 'go', 'chess', 'durak']) {
  const page = fs.readFileSync(path.join(__dirname, '..', game, 'history.html'), 'utf8');
  const here = [...page.matchAll(/data-scene="(\w+)"/g)].map(m => m[1]);
  used.push(...here);
  ok(here.length > 0 && page.indexOf('js/scenes.js') < page.indexOf('js/history.js') && page.includes('js/scenes.js'), `${game}: scenes, and the file that draws them comes first`);
  ok(!/<figcaption><\/figcaption>/.test(page), `${game}: every picture has words under it`);
}
ok(used.every(n => scenes.names.includes(n)), 'every scene in a page is drawn');
ok(scenes.names.every(n => used.includes(n)) && new Set(used).size === used.length, 'every scene drawn is used, once');
for (const n of scenes.names) {
  const svg = scenes.draw(n);
  const colours = [...svg.matchAll(/var\((--\w+)\)/g)].map(m => m[1]);
  ok(!/NaN|undefined|\[object/.test(svg) && colours.every(c => css.includes(`${c}:`)), `${n}: whole, in the colours of the light`);
}
const wheat = scenes.draw('wheat');
ok((wheat.match(/<ellipse/g) || []).length === 255, 'wheat: 1 + 2 + 4 and so on to 128 is 255 grains');
ok((scenes.draw('moves').match(/r="[12]\.\d*"|r="[12]"/g) || []).length === 400, 'moves: 400 lights');
console.log(failed ? `${failed} FAILED` : 'ALL TESTS PASSED');
process.exit(failed ? 1 : 0);
