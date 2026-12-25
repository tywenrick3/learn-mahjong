// The computer and the coach of the capture game. What the coach says is checked against a
// slower reader that uses only the rules and tries every answer.
// Run from the project folder:  node go/test/capture.test.js
const G = require('../js/rules.js'), K = require('../js/capture.js'), C = require('../js/coach.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 15) console.log('FAIL:', msg); } };
let seed = 11;
const random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
const N = 7, all = [...Array(N * N).keys()], show = b => all.filter(p => p % N === 0).map(p => b.slice(p, p + N).map(c => '.XO'[c]).join('')).join(' ');
const takes = (b, c) => all.filter(p => { const r = G.put(b, p, c, N); return r && r.took.length; });
const start = () => G.start(null, 0, { size: N, goal: 'capture' }), from = (text, turn = 0) => { const s = start(); s.board = text.replace(/ /g, '').split('').map(c => '.XO'.indexOf(c)); s.turn = turn; return s; };
const at = t => G.point(t, N);

// Does this first move win, whatever they answer? The winner may follow the coach's reading again at each turn
function proves(b, c, p, deep = 16) {
  const r = G.put(b, p, c, N);
  if (!r) return false;
  if (r.took.length) return true;
  if (!deep || takes(r.board, 3 - c).length) return false;
  return all.every(q => { const x = G.put(r.board, q, 3 - c, N); if (!x) return true; const go = K.chase(x.board, N, c); return Boolean(go) && proves(x.board, c, go[0], deep - 1); });
}

// textbook positions
{
  const ladder = from('....... ....... ..OX... ..XO... ...X... ....... .......'), line = K.chase(ladder.board, N, 1);
  assert(!line || proves(ladder.board, 1, line[0]), 'a chase that is found works');
  const one = from('....... ....... ...X... ..XO... ...X... ....... .......');
  assert(K.chase(one.board, N, 1).join() === String(at('E4')), 'a stone with one free side is taken');
  const saved = K.read(G.view(from('....... ....... ...O... ..OX... ...O... ....... .......'), 0));
  assert(saved.holes.length === 1 && saved.best === at('E4'), 'and one of yours is helped');
}

// positions from games between the computer's levels
const names = ['first', 'easy', 'steady', 'strong'], met = [], KEEP = 700;
while (met.length < KEEP) {
  const s = start(), who = [names[met.length % 3], names[Math.floor(random() * 3)]];
  while (s.phase === 'play') {
    const v = G.view(s, s.turn);
    if (random() < .35) met.push(JSON.parse(JSON.stringify(v)));
    const a = K.choose(v, who[s.turn], random);
    assert(G.act(s, s.turn, a), 'the computer plays by the rules');
  }
}
const seenAt = met.map(v => K.read(v)), tally = {}, note = k => { tally[k] = (tally[k] || 0) + 1; };
const point = t => (t.match(/\b[A-H][1-7]\b/g) || []);
let slow = 0;
met.forEach((v, i) => {
  const c = G.colourOf(v, v.me), b = v.board, seen = seenAt[i], here = show(b), can = takes(b, c), bad = takes(b, 3 - c);
  assert(can.length > 0 === seen.takes.length > 0, `sees what can be taken: ${here}`);
  if (!can.length) assert(bad.length > 0 === seen.holes.length > 0, `sees what they can take: ${here}`);
  if (seen.line) { note('line'); assert(proves(b, c, seen.line[0]), `the chase works against every answer: ${here} ${G.name(seen.line[0], N)}`); }
  if (seen.threat) { note('threat'); assert(proves(b, 3 - c, seen.threat[0]), `and so does theirs: ${here}`); }
  assert(G.put(b, seen.best, c, N), 'the advice can be played');
  if (seen.sound.length && !seen.line && !can.length) assert(seen.sound.includes(seen.best), `the advice is safe: ${here}`);

  const h = [1, 2, 3].map(l => K.hint(v, l, seen)), name = G.name(seen.best, N);
  assert(h.every(x => x && x.title && x.text && !/undefined|NaN|null/.test(x.title + x.text)), `three hints: ${here}`);
  assert(!point(h[0].text).length && !h[0].cards && !h[1].cards && !(h[1].title + h[1].text).includes(name), `the first two keep the answer back: ${h[1].text}`);
  assert(h[2].title === `Play ${name}` && h[2].cards[0] === seen.best, 'and the third gives it');
  for (const x of h) for (const t of point(x.text)) assert(b[at(t)] || t === name, `it only names stones that are there: ${x.text} ${here}`);
  const whose = (x, b = v.board) => { for (const m of x.text.matchAll(/(your|their) (?:stone|\w+ stones) at ([A-H][1-7])/gi)) assert(b[at(m[2])] === (m[1].toLowerCase() === 'your' ? c : 3 - c), `whose stones: ${x.text} ${here}`); };
  h.forEach(x => whose(x));
  const after = G.put(b, seen.best, c, N).board;
  if (/you win\.$/.test(h[2].text)) assert(can.includes(seen.best), 'it wins');
  if (/more room\.$|being caught|catching your/.test(h[2].text)) { note('saves'); assert(!takes(after, 3 - c).length && !K.chase(after, N, 3 - c), `it saves: ${here}`); }
  if (/upper hand/.test(h[2].text)) { note('lost'); if (i % 4 === 0) assert(all.every(p => { const r = G.put(b, p, c, N); return !r || r.took.length === 0 && (takes(r.board, 3 - c).length || proves(r.board, 3 - c, K.chase(r.board, N, 3 - c)[0])); }), `nothing would have helped: ${here}`); }
  if (/so they have to answer/.test(h[2].text)) assert(takes(after, c).length, `they must answer: ${here}`);

  // the comment on a random move, on the best one, and on a beginner's
  const fair = all.filter(p => G.put(b, p, c, N)), tries = [fair[Math.floor(random() * fair.length)], fair[Math.floor(random() * fair.length)], seen.best];
  for (const p of tries) {
    const j = K.judge(v, { type: 'play', p }, seen), r = G.put(b, p, c, N);
    if (r.took.length) { assert(j === null, 'nothing to say once you have won'); continue; }
    const them = takes(r.board, 3 - c), theirs = K.chase(r.board, N, 3 - c), helped = !can.length && fair.some(q => { const x = G.put(b, q, c, N).board; return !takes(x, 3 - c).length && !K.chase(x, N, 3 - c); });
    if (p === seen.best && seen.sound.includes(p)) assert(!j || j.symbol === '✓', `its own advice is not a mistake: ${j && j.title} ${here}`);
    if (!j) { assert(!can.length && !((them.length || theirs) && helped), `a mistake goes by without a word: ${here} ${G.name(p, N)}`); continue; }
    note(j.title); whose(j, r.board);
    assert(!point(j.text).some(t => !r.board[at(t)]) && !(j.symbol !== '✓' && p !== seen.best && j.text.includes(name)), `it does not give the answer away: ${j.text}`);
    if (j.title === 'You could have won') assert(can.length, 'you could');
    if (j.title === 'They can take something') assert(them.length && them.some(q => G.put(r.board, q, 3 - c, N).took.includes(at(point(j.text)[0]))), `they can take it: ${j.text} ${here}`);
    if (j.title === 'They can catch you now') assert(proves(r.board, 3 - c, theirs[0]), `they can: ${here}`);
    if (j.title === 'You had them') assert(seen.line && !them.length, 'you had');
    if (j.symbol === '✓') assert(!them.length, `praise is deserved: ${here}`);
  }
});
for (const k of ['line', 'threat', 'saves', 'You could have won', 'They can take something', 'They can catch you now', 'You had them', 'Well played']) assert(tally[k] > 5, `${k} came up: ${JSON.stringify(tally)}`);

// each level is stronger than the one below
for (const [a, b, n, least] of [['easy', 'first', 60, .7], ['steady', 'easy', 60, .6]]) {
  let won = 0;
  for (let i = 0; i < n; i++) { const s = G.start(null, i % 2, { size: N, goal: 'capture' }); while (s.phase === 'play') G.act(s, s.turn, K.choose(G.view(s, s.turn), s.turn ? b : a, random)); if (s.result.winner === 0) won++; }
  assert(won / n >= least, `${a} beats ${b}: ${won} of ${n}`);
}
console.log(met.length, 'positions', JSON.stringify(tally));
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
