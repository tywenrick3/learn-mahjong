// Reactions between friends: what is sent, who may be heard, and hiding somebody's.
// Run from the project folder:  node test/react.test.js
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let failures = 0, now = 1e6;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };

// Just enough of a page: elements hold their html and their children
const make = () => ({ innerHTML: '', className: '', style: {}, dataset: {}, hidden: false, children: [], setAttribute() {}, append(x) { this.children.push(x); x.parent = this; }, after() {}, contains: () => false, querySelector: () => null,
  remove() { this.parent.children = this.parent.children.filter(c => c !== this); }, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 100, width: 300 }), classList: { toggle() {} } });
const timers = [], press = {}, sent = [], stored = {};
let duck = null, seats = [], docks = {}, scene = null, how = {}; // where a duck would stand, if the game says so
const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height }), played = [];
const world = {
  sfx: { prepare() {}, play: (what, { option }) => played.push(option) }, addEventListener() {}, getComputedStyle: el => ({ getPropertyValue: name => (name === '--rim' ? '9px' : how[el.dataset && el.dataset.duck] || '') }),
  document: { createElement: make, body: { ...make(), append(...all) { this.children.push(...all); for (const x of all) x.parent = this; }, dataset: {} }, activeElement: null, createRange: () => ({ selectNodeContents(el) { this.el = el; }, getBoundingClientRect() { return this.el.getBoundingClientRect(); } }), getElementById: make, querySelector: s => (s === '#scene, #shore' ? scene || { getBoundingClientRect: () => rect(0, 0, 0, 0) } : s === '[data-dock=""]' ? duck : /^\[data-duck=/.test(s) ? seats.find(x => s.includes(`"${x.dataset.duck}"`)) || null : docks[s] || null), querySelectorAll: s => (s === '[data-duck]' ? seats : []), addEventListener: (k, f) => { press[k] = f; } },
  sessionStorage: { getItem: k => stored[k] || null, setItem: (k, v) => { stored[k] = v; } },
  net: { peers: ['me', 'ana', 'door'], send: (to, data) => sent.push([to, data]) }, strip: { done() {}, show() {} },
  setTimeout: (f, ms) => timers.push([now + ms, f]), Date: { now: () => now }, innerWidth: 390, innerHeight: 800, scrollX: 0, scrollY: 0,
};
const start = () => new Function(...Object.keys(world), `${read('js/ducks.js')}\n${read('js/react.js')}\nreturn reactions;`)(...Object.values(world));
const later = ms => { now += ms; for (const t of timers.splice(0)) if (t[0] <= now) t[1](); else timers.push(t); };
const click = data => press.click({ target: { closest: () => ({ dataset: data }) } });
let r = start(), water = world.document.body.children[0];
const shown = () => water.children.length, words = () => water.children.map(c => c.innerHTML.replace(/<svg.*<\/svg>/s, '').replace(/<[^>]*>/g, '')).join('|');
const table = (over = false, others = [{ cid: 'ana', name: 'Ana<b>' }]) => r.update({ others, over });

// Alone there is nothing to press and nobody to hear
r.update(null);
assert(!r.on() && r.row.innerHTML === '' && r.thanks() === '', 'nothing when you play alone');
r.hear('ana', 1);
click({ react: '1' });
assert(!shown() && !sent.length, 'and nothing comes or goes');

// Sending: one small message with only a number, and then a rest
table();
assert(/Hello/.test(r.row.innerHTML) && !/Good game/.test(r.row.innerHTML) && !/Ana<b>/.test(r.quiet.innerHTML), 'the ducks, and names are made safe');
click({ react: '1' });
click({ react: '2' });
assert(JSON.stringify(sent) === JSON.stringify([[null, { type: 'react', n: 1 }]]), `one at a time: ${JSON.stringify(sent)}`);
later(3000);
click({ react: '2' });
assert(sent.length === 2, 'and again after three seconds');
later(3000);

// Hearing: only people at the table, only what is in the list, and not too often
for (const n of [-1, 7, 1.5, '1', null, undefined, {}]) r.hear('ana', n);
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
assert(!shown() && /Show Ana/.test(r.quiet.innerHTML), 'hidden');
r = start();
water = world.document.body.children.at(-2);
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
assert(/Good game/.test(r.row.innerHTML) && !/Hello/.test(r.row.innerHTML) && r.thanks(), 'Good game at the end');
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
assert(!r.on() && r.row.innerHTML === '', 'nobody here: no ducks');

// A game that says where its players are: large ducks beside them, on both sides, with a sound
world.net.peers = ['me', 'ana'];
const seat = (n, left, top = 160) => ({ dataset: { duck: String(n) }, children: [{ getBoundingClientRect: () => rect(left, top, 60, 24) }, { getBoundingClientRect: () => rect(left, top + 30, 130, 20) }], getBoundingClientRect: () => rect(left, top, 170, 80) });
duck = { getBoundingClientRect: () => rect(14, 265, 360, 360) };
seats = [seat(1, 14), seat(0, 200)];
r = start();
water = world.document.body.children.at(-2);
const stage = world.document.body.children.at(-1), big = () => stage.children.map(c => `${c.className} ${c.style.top}`);
sent.length = 0;
r.update({ others: [{ cid: 'ana', name: 'Ana<b>', seat: 1 }], me: 0, over: false });
assert(/Laughing|Haha/.test(r.row.innerHTML) && /Wow/.test(r.row.innerHTML) && /Hide Ana&#60;b&#62;/.test(r.quiet.innerHTML), 'six ducks to choose from');
click({ react: '6' });
assert(sent.length === 1 && stage.children.length === 1 && /rx-haha turned/.test(stage.children[0].className), `you see your own: ${big()}`);
assert(!r.resting, 'so the button need not say Sent');
r.hear('ana', 1);
assert(stage.children.length === 2 && /rx-ouch$/.test(stage.children[1].className) && /Ana&#60;b&#62;<span>: Ouch/.test(stage.children[1].innerHTML) && !shown(), `theirs is beside them: ${big()}`);
assert(world.document.body.dataset.ducks === '0 1' && played.join() === 'haha,ouch', `what it covers, and its sound: ${world.document.body.dataset.ducks}, ${played}`);
later(3400);
assert(!stage.children.length && world.document.body.dataset.ducks === '', 'both have gone under');
duck = { getBoundingClientRect: () => rect(14, -300, 360, 360) }; // scrolled down
seats = [seat(1, 14, -405), seat(0, 200, -405)];
r.hear('ana', 2);
click({ react: '1' });
assert(!stage.children.length && shown() === 1 && r.resting, 'out of sight: the note and the word Sent are still there');

// The other ways a game can place them: behind a line or a hand of cards, in the water above a name, and over the player's own place
const at = () => { const { left, top, width } = stage.children[0].style; return [left, top, width].map(parseFloat); }, tallest = size => size * new Function(`${read('js/ducks.js')}\nreturn ducks;`)().high(1) / 64;
const place = (duckAt, top = 300, more = {}) => {
  later(3400);
  how = { 1: duckAt };
  docks = more;
  seats = [seat(1, 100, top)];
  r.hear('ana', 1);
  return stage.children.length ? at().map(Math.round).join() : 'none';
};
const near = (got, left, base, size) => got === [left, base - tallest(size), size].map(Math.round).join();
assert(near(place('ledge right 100px', 300, { '[data-dock~="1"]': { getBoundingClientRect: () => rect(14, 400, 360, 200) } }), 274, 400, 100), `behind a line: ${at()}`);
assert(near(place('ledge mid 100px named', 300, { '[data-hand~="1"]': { getBoundingClientRect: () => rect(14, 372, 360, 90), querySelectorAll: () => [rect(14, 382, 60, 90), rect(134, 390, 60, 90), rect(194, 390, 60, 90), rect(314, 390, 60, 90), rect(20, 100, 60, 90)].map(r => ({ getBoundingClientRect: () => r })) } }), 144, 390, 100) && /named/.test(stage.children[0].className), `behind the cards, not the chosen one or one in the air, with the name: ${at()}`);
assert(near(place('swim left 100px'), 100, 286, 100) && /dk-rings/.test(stage.children[0].innerHTML), `in the water above the name: ${at()}`);
assert(near(place('over left 70px', 48), 100, 48 + tallest(70), 70), `where there is nothing above: ${at()}`);
assert(near(place('after left 70px', 48), 278, 48 + tallest(70), 70), `just past it: ${at()}`);
assert(place('ledge right 100px') === 'none' && shown() === 1, 'with no line and no scenery it is the note');
later(3400);
scene = { getBoundingClientRect: () => rect(0, 60, 400, 100) };
assert(near(place('ledge right 100px'), 14, 160, 96) && /named/.test(stage.children[0].className), `otherwise in front of the scenery: ${at()}`);
later(3400);
r.update(null);
assert(!r.on() && !r.row.innerHTML, 'and nothing is left when you leave the table');

// Every table loads it, after the messages it needs
for (const g of ['mahjong', 'backgammon', 'cribbage', 'hanafuda', 'go', 'chess', 'durak']) {
  const page = read(`${g}/index.html`), at = f => page.indexOf(`../js/${f}`);
  assert(at('net.js') > 0 && at('react.js') > at('ducks.js') && at('ducks.js') > at('net.js') && at('react.js') > at('strip.js'), `${g} has the ducks`);
}
// Every game says where its players are, and where the ducks come up
const marked = { mahjong: ['js/ui.js', 'js/ui.js', 'css/style.css'], backgammon: ['backgammon/index.html', 'backgammon/js/board.js', 'backgammon/css/board.css'], cribbage: ['cribbage/js/talk.js', 'cribbage/js/draw.js', 'cribbage/css/cribbage.css'],
  hanafuda: ['hanafuda/js/talk.js', 'hanafuda/js/talk.js', 'hanafuda/css/hanafuda.css'], go: ['go/js/play.js', 'go/js/draw.js'], chess: ['chess/js/play.js', 'chess/js/play.js'], durak: ['durak/js/play.js', 'durak/js/draw.js', 'durak/css/durak.css'] };
for (const [g, [who, dock, css]] of Object.entries(marked)) assert(/data-duck="/.test(read(who)) && /data-(dock|hand)\b/.test(read(dock)) && (!css || /--duck: (ledge|swim)/.test(read(css))), `${g} has a place for them`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
