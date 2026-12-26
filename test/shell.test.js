// The computer's turn in the shared shell, for every game that uses it: the shell
// must call each coach with only what it expects.
// Run from the project folder:  node test/shell.test.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const el = () => new Proxy(function () {}, { get: (t, k) => k in t && k !== 'length' && k !== 'name' ? t[k] : k === 'value' ? 'easy' : k === 'innerHTML' || k === 'textContent' ? '' : k === Symbol.toPrimitive ? () => '' : k === 'querySelectorAll' ? () => [] : k === 'querySelector' ? () => null : el(), set: () => true, apply: () => el() });
global.matchMedia = () => ({ matches: true });
global.document = { getElementById: el, hidden: true, body: el(), activeElement: null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
global.localStorage = { getItem: () => null, setItem() {} };
global.sfx = { play() {} };
let played = 0;
global.counting = { played() { played++; }, begun() {}, joined() {}, fresh() {} };
global.lake = { stir() {} };
const { Duel } = require('../js/duel.js');
global.Duel = Duel;
const shell = new Function(`${fs.readFileSync(path.join(root, 'js/shell.js'), 'utf8')}\nreturn shell;`)();
shell.render = () => {};
(async () => {
  for (const id of ['cribbage', 'hanafuda', 'go', 'chess', 'durak']) {
    const rules = require(`../${id}/js/rules.js`), coach = require(`../${id}/js/coach.js`);
    shell.game = { id, rules, coach, told: () => null };
    shell.duel = null;
    shell.open(new Duel({ id, rules, show: f => shell.take(f) }));
    let turns = 0;
    for (let i = 0; i < 4000 && turns < 40 && !rules.over(shell.duel.t.s); i++) {
      await new Promise(done => setTimeout(done, 0));
      if (shell.ready()) { turns++; shell.duel.act(coach.choose(shell.shown, false)); }
    }
    assert(turns === 40 || rules.over(shell.duel.t.s), `${id}: the computer keeps taking its turns (stopped after ${turns})`);
  }
  // a comment still being worked out belongs to its own game
  const rules = require('../chess/js/rules.js');
  for (const [how, next] of [['a new game', () => shell.open(new Duel({ id: 'chess', rules, show: f => shell.take(f) }))], ['another round', () => shell.playAgain()], ['the same game', () => {}]]) {
    let say;
    shell.game = { id: 'chess', rules, coach: { choose: () => new Promise(() => {}) }, told: () => null, judge: () => new Promise(done => { say = done; }) };
    shell.pref = () => 'comments';
    shell.open(new Duel({ id: 'chess', rules, show: f => shell.take(f) }));
    for (let i = 0; i < 4000 && !shell.ready(); i++) await new Promise(done => setTimeout(done, 0));
    shell.act({ type: 'move', m: 'e2e4' });
    next();
    say({ title: 'Look again' });
    await new Promise(done => setTimeout(done, 0));
    assert(Boolean(shell.advice) === (how === 'the same game'), `after ${how}: ${JSON.stringify(shell.advice)}`);
  }
  console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
  process.exit(failures ? 1 : 0);
})().catch(err => { console.log('FAIL:', err); process.exit(1); });
process.on('unhandledRejection', err => { console.log('FAIL:', err.message); failures++; });
