// The coach that plays rounds out. Run from the project folder:  node hanafuda/test/think.test.js
const H = require('../js/rules.js'), T = require('../js/think.js'), coach = require('../js/coach.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 15) console.log('FAIL:', msg); } };
const nothing = () => {};

// The quick round scores exactly as the rules do
// half of them without moon and cherry viewing
const playable = viewing => { for (;;) { const s = H.start(Math.random, undefined, { viewing }); if (s.phase === 'play') return s; } };
for (let k = 0; k < 400; k++) {
  const s = playable(k % 2 === 0), deck = [...s.deck], t = { ...T.table.pack(H.view({ ...s }, 0)), hands: s.hands.map(h => [...h]), deck, best: [0, 0], koi: [0, 0], turn: s.turn };
  for (;;) {
    const seat = t.turn, card = t.hands[seat][Math.floor(Math.random() * t.hands[seat].length)], options = H.matches(s.field, card), take = options.length === 2 ? options[0] : undefined;
    t.hands[seat].splice(t.hands[seat].indexOf(card), 1);
    T.table.lay(t, seat, card, take);
    H.act(s, seat, { type: 'play', card, take }, nothing);
    const shown = t.deck.pop(), had = s.phase === 'pick' ? s.pending.options[0] : undefined;
    T.table.lay(t, seat, shown, had);
    if (s.phase === 'pick') H.act(s, seat, { type: 'pick', take: had }, nothing);
    const go = Math.random() < .5, end = T.table.after(t, seat, go);
    if (s.phase === 'call') H.act(s, seat, { type: go ? 'koi' : 'stop' }, nothing);
    if (end === null) { assert(s.phase === 'play' && s.turn === t.turn && [...s.field].sort().join() === t.field.flat().sort().join(), 'the same table after a turn'); if (s.phase !== 'play') break; continue; }
    const r = s.result;
    assert(r && end === (r.seat === null ? 0 : r.seat ? -r.points : r.points), 'the same score at the end');
    break;
  }
}

// Whole games: legal, repeatable, and blind to what is hidden. Then: is it any good?
const r = { games: 0, won: 0, slow: 0, asked: 0, ms: 0 }, LESS = [100, 200]; // fewer deals than in play, for more games
while (r.games < 80) {
  const s = H.start(Math.random, undefined, { rounds: 6, viewing: r.games % 4 < 2 }), me = r.games % 2;
  while (s.phase !== 'over') {
    const seat = H.waiting(s)[0], v = H.view(s, seat);
    let a;
    if (seat === me && s.phase !== 'round') {
      const t0 = process.hrtime.bigint(), rated = T.rate(v, LESS), ms = Number(process.hrtime.bigint() - t0) / 1e6;
      r.ms += ms; r.asked++; r.slow = Math.max(r.slow, ms); a = rated[0].a;
      assert(rated.every((m, i) => m.score >= 0 && m.score <= 1 && (!i || m.score <= rated[i - 1].score)), 'scores are chances, best first');
      if (s.phase === 'call' && s.hands[seat].length) assert(rated.find(m => m.a.type === 'stop').points === H.payout(s, seat).points, 'stopping is worth what the rules pay');
      if (r.asked % 40 === 0) assert(JSON.stringify(T.rate(JSON.parse(JSON.stringify(v)), LESS)) === JSON.stringify(rated), 'the same table gets the same answer');
    } else a = coach.choose(v, false);
    assert(H.act(s, seat, a, nothing), `a legal choice (${JSON.stringify(a)})`);
  }
  r.games++; r.won += s.winner === null ? .5 : s.winner === me ? 1 : 0;
}
assert(r.won / r.games > .6, `Strong beats Relaxed (${r.won} of ${r.games})`);

// Steady is the level between them: the best card by the cards alone, every time
{
  let won = 0, seed = 12, same = 0;
  const random = () => (seed = seed * 48271 % 2147483647) / 2147483647, GAMES = 600;
  for (let k = 0; k < GAMES; k++) {
    const s = H.start(random, undefined, { rounds: 3 });
    while (s.phase !== 'over') {
      const seat = H.waiting(s)[0], v = H.view(s, seat), a = coach.choose(v, seat === k % 2 ? 'steady' : false, random);
      if (seat === k % 2 && s.phase === 'play') { const [best] = coach.plays(v); same++; assert(a.card === best.card && a.take === best.take, 'Steady never takes a lesser card'); }
      assert(H.act(s, seat, a, nothing, random), 'a legal choice');
    }
    won += s.winner === null ? .5 : s.winner === k % 2 ? 1 : 0;
  }
  assert(same > 1000 && won / GAMES > .56, `Steady beats Relaxed (${won} of ${GAMES})`);
  const page = require('fs').readFileSync(require('path').join(__dirname, '../index.html'), 'utf8').match(/<select id="level">.*?<\/select>/)[0];
  assert([...page.matchAll(/value="(\w+)"/g)].map(m => m[1]).join() === 'easy,steady,strong', 'the three levels on the page, Relaxed first');
}

// A game without the two viewing sets leaves nothing behind for the next one
{
  const v = H.view(playable(true), 0), was = JSON.stringify(T.rate(v, LESS)), off = JSON.stringify(T.rate({ ...v, viewing: false }, LESS));
  assert(JSON.stringify(T.rate(v, LESS)) === was && off !== was, 'the setting changes the answer, and only while it is set');
  const cards = [H.MOON, H.CUP], t = { ...v, viewing: false, taken: [cards, []], hands: v.hands, field: v.field };
  assert(T.table.pack(t).n[0].slice(2, 4).join() === '0,0' && T.table.pack({ ...t, viewing: true }).n[0][2] === 2, 'the moon and the cup are no pair without it');
}

// The score matters in the last round: a set of 5, a round to go or none
{
  const cards = [...H.TRIO], pool = H.ALL.filter(c => !cards.includes(c)), hands = [pool.slice(0, 4), [null, null, null, null]], rest = pool.slice(4);
  const v = (scores, round) => ({ me: 0, phase: 'call', turn: 0, round, rounds: 6, scores, best: [5, 0], koi: [0, 0], hands, field: rest.slice(0, 4), taken: [cards, []], left: 12, pending: null });
  assert(T.rate(v([10, 12], 6))[0].a.type === 'stop', 'last round: stops when that wins');
  assert(T.rate(v([10, 40], 6)).find(m => m.a.type === 'stop').score === 0, 'last round: stopping far behind cannot win');
  assert(T.chance(5, 1) > T.chance(5, 4) && Math.abs(T.chance(0, 3) - .5) < 1e-6 && Math.abs(T.chance(7, 2) + T.chance(-7, 2) - 1) < 1e-6, 'a lead is worth more with fewer rounds to come');
}
// A set that can be made with a card from the hand is worth at least what stopping with it pays
{
  // three brights, with the other side one butterfly short of theirs
  const v = { me: 0, phase: 'play', turn: 0, round: 3, rounds: 6, scores: [0, 0], best: [0, 0], koi: [0, 0], hands: [[10, 22, 43, 46], [null, null, null, null]], field: [8, 13, 20], taken: [[0, 44], [24, 36]], left: 33, pending: null };
  const rated = T.rate(v), three = rated.find(m => m.a.card === 10);
  assert(three.score >= T.chance(5, 3) - 1e-9 && three.points >= 5 - 1e-9 && rated[0].score >= three.score, `the curtain makes three brights (${three.points.toFixed(1)} points)`);
  let seed = 31, met = 0;
  const random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  while (met < 300) {
    const s = H.start(random, undefined, { rounds: 6 });
    while (s.phase !== 'over') {
      const seat = H.waiting(s)[0], v = H.view(s, seat);
      if (s.phase === 'play' && T.choices(v).length > 1) {
        const made = T.choices(v).map(a => { const l = H.matches(v.field, a.card), took = !l.length ? [] : [a.card, ...(l.length === 2 ? [a.take] : l)]; return { a, base: H.total(H.sets([...v.taken[seat], ...took])) }; }).filter(m => m.base > v.best[seat]);
        const rated = made.length ? T.rate(v, LESS) : [];
        for (const { a, base } of made) {
          const sure = base * (base >= 7 ? 2 : 1) * (v.koi[1 - seat] ? 2 : 1), m = rated.find(m => m.a.card === a.card && m.a.take === a.take);
          met++;
          assert(m.score >= T.chance(v.scores[seat] - v.scores[1 - seat] + sure, v.rounds - v.round) - 1e-9, `a set of ${base} is worth stopping with (${m.score.toFixed(3)})`);
        }
      }
      H.act(s, seat, coach.choose(v, 'steady', random), nothing, random);
    }
  }
}
console.log(`${r.games} games, Strong beats Relaxed ${(r.won / r.games * 100).toFixed(0)}%; ${(r.ms / r.asked).toFixed(0)} ms a choice, ${r.slow.toFixed(0)} at most`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
