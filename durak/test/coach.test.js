// Run from the project folder:  node durak/test/coach.test.js
const D = require('../js/rules.js'), T = require('../js/think.js'), C = require('../js/coach.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 15) console.log('FAIL:', msg); } };
let seed = 99;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const play = (s, pick) => { while (!D.over(s)) { const seat = D.waiting(s)[0]; if (!D.act(s, seat, pick(D.view(s, seat), seat))) throw new Error('not allowed'); } return s; };

// the ending search agrees with trying everything, with no memory and no shortcuts
const brute = (s, me) => {
  if (D.over(s)) return s.winner === null ? .5 : s.winner === me ? 1 : 0;
  const seat = D.waiting(s)[0], all = D.moves(s).map(a => { const t = D.copy(s); D.act(t, seat, a); return brute(t, me); });
  return seat === me ? Math.max(...all) : Math.min(...all);
};
let ends = 0;
for (let i = 0; i < 260; i++) {
  const pack = [...D.PACK].sort(() => random() - .5), n = 1 + Math.floor(random() * 3), m = 1 + Math.floor(random() * 3), trump = pack[30];
  const s = { ...D.start(random, 1, { transfer: i % 2 === 1 }), hands: [pack.slice(0, n), pack.slice(n, n + m)], deck: [], trump, gone: pack.slice(n + m), attacker: 0, opener: 0, limit: m };
  const rated = T.rate(D.view(s, 0));
  assert(rated.every(r => r.sure), 'small endings are exact');
  for (const r of rated) { const t = D.copy(s); D.act(t, 0, r.a); assert(r.score === brute(t, 0), 'the same answer as trying everything'); }
  ends++;
}

// only what this seat may know: the real hidden cards make no difference
for (let i = 0; i < 25; i++) {
  const s = D.start(random, undefined, { transfer: i % 2 === 1 });
  for (let k = 0; k < i && !D.over(s); k++) D.act(s, D.waiting(s)[0], T.quick(D.view(s, D.waiting(s)[0])));
  if (D.over(s) || !s.deck.length) continue;
  const me = D.waiting(s)[0], v = D.view(s, me), made = T.imagine(v, random), other = { ...s, hands: made.hands, deck: made.deck };
  assert(JSON.stringify(D.view(other, me)) === JSON.stringify(v), 'an imagined table looks the same from here');
  assert(JSON.stringify(T.rate(v, 20)) === JSON.stringify(T.rate(D.view(other, me), 20)), 'and gets the same answer');
}

// every move and every sentence, all the way through some games
let said = 0;
const relaxed = [0, 0, 0], strong = [0, 0, 0];
for (let g = 0; g < 16; g++) play(D.start(random, undefined, { transfer: g % 2 === 1 }), v => {
  const rated = T.rate(v, 12), a = C.choose(v, false, random);
  for (const x of [C.hint(v, rated, 1), C.hint(v, rated, 2), ...rated.map(m => C.judge(v, m.a, rated))]) if (x) {
    said++;
    assert(x.title && [].concat(x.text).every(t => t && !/undefined|null|NaN/.test(t)) && !/undefined|null/.test(x.title), `a whole sentence: ${JSON.stringify(x)}`);
  }
  return a;
});
// the same with three and four players, where the others go by name
for (let g = 0; g < 18; g++) play(D.start(random, undefined, { players: g > 11 ? 4 : 3 + g % 2, teams: g > 11, transfer: g % 4 > 1, swap: true }), (v, seat) => {
  const rated = T.rate(v, 8), made = T.imagine(v, random);
  assert([...made.hands.flat(), ...made.deck, ...v.gone, ...v.table.flatMap(p => p.by === null ? [p.card] : [p.card, p.by])].length === 36, 'an imagined table has every card once');
  assert(v.hands.every((h, i) => made.hands[i].length === h.length && v.known[i].every(c => made.hands[i].includes(c))), 'and gives everyone what they are known to hold');
  assert(JSON.stringify(T.rate({ ...v, hands: v.hands.map((h, i) => i === seat ? h : h.map(() => null)) }, 8)) === JSON.stringify(rated), 'only what this seat may know');
  for (const x of [C.hint(v, rated, 1), C.hint(v, rated, 2), ...rated.map(m => C.judge(v, m.a, rated))]) if (x) {
    said++;
    const all = [x.title, ...[].concat(x.text)].join(' ');
    assert(!/undefined|null|NaN|false/.test(all) && !/\b(they|their|them)\b/i.test(all.replace(/all of them|held them to a draw/, '')) && !(v.teams && /being the fool/.test(all)), `a whole sentence that names people: ${all}`);
  }
  return C.choose(v, false, random);
});
// a position where the same cards went round for ever: strong players find a way out
{
  const hands = [[13, 35, 5, 9, 44], [24, 11, 32, 37, 45], [0, 26, 25, 21, 38, 8], []];
  const s = { ...D.start(random, 3, { players: 4 }), hands, deck: [], trump: 44, out: [3], known: hands, bouts: 61, limit: 5, gone: D.PACK.filter(c => !hands.flat().includes(c)) };
  let n = 0;
  while (!D.over(s) && n++ < 1500) D.act(s, D.waiting(s)[0], C.choose(D.view(s, D.waiting(s)[0]), true, random));
  assert(D.over(s), 'a long game still ends');
}
const until = Date.now() + 7000;
for (let g = 0; g < 120 && Date.now() < until; g++) {
  const seat = g % 2, s = play(D.start(random, undefined, { transfer: g % 4 > 1 }), (v, i) => i === seat ? T.rate(v, 60)[0].a : C.choose(v, false, random));
  strong[s.winner === null ? 2 : s.winner === seat ? 0 : 1]++;
}
assert(strong[0] > strong[1] * 2.5, `strong beats relaxed clearly: ${strong}`);
// taking: the reason is that you must, when you cannot beat them all
{
  let must = 0, could = 0;
  for (let i = 0; i < 60; i++) play(D.start(random, i % 2, { transfer: true }), v => {
    const moves = D.moves(v), take = moves.find(a => a.type === 'take');
    if (take && moves.length > 1) {
      const open = v.table.filter(p => p.by === null).map(p => p.card), all = (l, h) => !l.length || h.some((c, k) => D.beats(c, l[0], D.suit(v.trump)) && all(l.slice(1), h.filter((x, n) => n !== k)));
      const can = all(open, v.hands[v.me]), said = C.hint(v, [{ a: take, score: 1 }, { a: moves.find(a => a !== take), score: 0 }], 2).text;
      assert(can === !/cannot beat/.test(said), `${open} against ${v.hands[v.me]}: ${said}`);
      if (can) could++; else must++;
    }
    return T.quick(v);
  });
  assert(must > 5 && could > 5, `both came up: ${must} and ${could}`);
}
console.log(failures ? `${failures} failed` : `coach: ${ends} endings, ${said} comments, strong against relaxed ${strong[0]} to ${strong[1]} with ${strong[2]} drawn. All passed`);
process.exit(failures ? 1 : 0);
