// The moment before the result card: it always ends, once, and leaves nothing behind.
// Run from the project folder:  node test/ending.test.js
const fs = require('fs'), vm = require('vm');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const load = calm => {
  const heard = {}, on = (e, fn) => { heard[e] = fn; }, document = { hidden: false, addEventListener: on };
  const ending = vm.runInNewContext(`${fs.readFileSync('js/ending.js', 'utf8')}; ending`, { matchMedia: () => ({ matches: calm }), window: { addEventListener: on }, document, setTimeout, clearTimeout });
  return { ending, heard, document };
};
const thing = () => ({ gone: 0, setAttribute() {}, remove() { this.gone++; } }), host = { append() {} };
const soon = ms => new Promise(done => setTimeout(done, ms));
(async () => {
  assert(load(true).ending.begin() === null, 'nothing plays when motion is off');
  const { ending, heard, document } = load(false);
  let show = ending.begin(), over = 0, late = 0, a = show.add(thing(), host), cancelled = 0;
  show.over.then(() => over++);
  show.move({ animate: () => ({ cancel() { cancelled++; } }) }, [], {});
  show.move(null, [], {});
  show.end(20, 60);
  await soon(35);
  assert(over === 1 && !a.gone, 'the card comes while things still drift');
  await soon(50);
  assert(a.gone === 1 && cancelled === 1, 'everything is cleared at the end');

  for (const [name, skip] of [['a press', () => heard.pointerdown({})], ['leaving the page', () => { document.hidden = true; heard.visibilitychange(); document.hidden = false; }]]) {
    show = ending.begin(); over = 0; a = show.add(thing(), host);
    show.over.then(() => over++);
    show.at(30, () => late++);
    show.end(40);
    skip();
    await soon(0);
    assert(over === 1 && a.gone === 1, `${name} skips it`);
    await soon(50);
    assert(!late, `nothing happens after ${name}`);
  }
  let stopped = 0;
  const enter = { key: 'Enter', preventDefault() { stopped++; } };
  heard.keydown(enter);
  assert(!stopped, 'Enter works as usual when nothing plays');
  ending.begin();
  heard.keydown(enter);
  assert(stopped === 1, 'the Enter that skips does not also press the button that appears');
  const first = ending.begin();
  ending.begin();
  assert(!first.playing(), 'a new one ends the one before');
  ending.stop();
  console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
  process.exit(failures ? 1 : 0);
})();
