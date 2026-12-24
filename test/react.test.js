// Reactions between friends: what is sent, who may be heard, and hiding somebody's.
// Run from the project folder:  node test/react.test.js
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let failures = 0, now = 1e6;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };

// Just enough of a page: elements hold their html and their children
const make = () => ({ innerHTML: '', className: '', style: {}, hidden: false, children: [], setAttribute() {}, append(x) { this.children.push(x); x.parent = this; }, after() {}, contains: () => false, querySelector: () => null,
  remove() { this.parent.children = this.parent.children.filter(c => c !== this); }, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 100, width: 300 }), classList: { toggle() {} } });
const timers = [], press = {}, sent = [], stored = {};
const world = {
  document: { createElement: make, body: make(), activeElement: null, getElementById: make, querySelector: s => (s === '#scene, #shore' ? make() : null), querySelectorAll: () => [], addEventListener: (k, f) => { press[k] = f; } },
  sessionStorage: { getItem: k => stored[k] || null, setItem: (k, v) => { stored[k] = v; } },
  net: { peers: ['me', 'ana', 'door'], send: (to, data) => sent.push([to, data]) }, strip: { done() {}, show() {} },
  setTimeout: (f, ms) => timers.push([now + ms, f]), Date: { now: () => now }, innerWidth: 1000, innerHeight: 800, scrollX: 0, scrollY: 0,
};
const start = () => new Function(...Object.keys(world), `${read('js/react.js')}\nreturn reactions;`)(...Object.values(world));
const later = ms => { now += ms; for (const t of timers.splice(0)) if (t[0] <= now) t[1](); else timers.push(t); };
const click = data => press.click({ target: { closest: () => ({ dataset: data }) } });
let r = start(), water = world.document.body.children[0];
const shown = () => water.children.length, words = () => water.children.map(c => c.innerHTML.replace(/<svg.*<\/svg>/s, '').replace(/<[^>]*>/g, '')).join('|');
const table = (over = false, others = [{ cid: 'ana', name: 'Ana<b>' }]) => r.update({ others, over });

// Alone there is nothing to press and nobody to hear
r.update(null);
assert(!r.on() && r.tray.innerHTML === '' && r.thanks() === '', 'nothing when you play alone');
r.hear('ana', 1);
click({ react: '1' });
assert(!shown() && !sent.length, 'and nothing comes or goes');

// Sending: one small message with only a number, and then a rest
table();
assert(/Hello/.test(r.tray.innerHTML) && !/Good game/.test(r.tray.innerHTML) && !/Ana<b>/.test(r.tray.innerHTML), 'the four ducks, and names are made safe');
click({ react: '1' });
click({ react: '2' });
assert(JSON.stringify(sent) === JSON.stringify([[null, { type: 'react', n: 1 }]]), `one at a time: ${JSON.stringify(sent)}`);
later(3000);
click({ react: '2' });
assert(sent.length === 2, 'and again after three seconds');
later(3000);

// Hearing: only people at the table, only what is in the list, and not too often
for (const n of [-1, 5, 1.5, '1', null, undefined, {}]) r.hear('ana', n);
r.hear('door', 1);
r.hear('stranger', 1);
assert(!shown(), 'nothing from strangers, and nothing that is not in the list');
r.hear('ana', 1);
r.hear('ana', 2);
assert(shown() === 1 && words().trim() === 'Ana&#60;b&#62; Ouch', `one at a time: ${words()}`);
later(3400);
assert(!shown(), 'gone after three seconds');

// Hiding somebody, also after a reload
click({ quiet: 'ana' });
r.hear('ana', 1);
assert(!shown() && /Show Ana/.test(r.tray.innerHTML), 'hidden');
r = start();
water = world.document.body.children[1];
table();
r.hear('ana', 1);
assert(!shown(), 'still hidden after a reload');
click({ quiet: 'ana' });
r.hear('ana', 1);
assert(shown() === 1, 'and back again');
later(5000);

// The end: Good game takes the place of Hello, once beside Play again, and waits while the duck rests
sent.length = 0;
table(true);
assert(/Good game/.test(r.tray.innerHTML) && !/Hello/.test(r.tray.innerHTML) && r.thanks(), 'Good game at the end');
click({ react: '1' });
click({ react: '4', thanks: '' });
click({ react: '4', thanks: '' });
assert(sent.length === 1 && r.thanks() === '', 'the button is used up');
later(3000);
later(3000);
assert(sent.map(m => m[1].n).join() === '1,4', `and it was sent when the duck had rested: ${sent.map(m => m[1].n)}`);
table(false);
table(true);
assert(r.thanks(), 'the next game has its own');
world.net.peers = ['me'];
table();
assert(!r.on() && r.tray.innerHTML === '', 'nobody here: no ducks');

// Every table loads it, after the messages it needs
for (const g of ['mahjong', 'backgammon', 'cribbage', 'hanafuda', 'go', 'chess', 'durak']) {
  const page = read(`${g}/index.html`), at = f => page.indexOf(`../js/${f}`);
  assert(at('net.js') > 0 && at('react.js') > at('net.js') && at('react.js') > at('strip.js'), `${g} has the ducks`);
}
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
