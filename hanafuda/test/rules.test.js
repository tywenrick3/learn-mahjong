// Run from the project folder:  node hanafuda/test/rules.test.js
const H = require('../js/rules.js'), coach = require('../js/coach.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 15) console.log('FAIL:', msg); } };
assert(H.BRIGHTS.length === 5 && H.ANIMALS.length === 9 && H.RIBBONS.length === 10 && H.PLAINS.length === 25, 'five brights, nine animals, ten ribbons, 24 plains and the cup');
const pays = (cards, n, msg) => assert(H.total(H.sets(cards)) === n, `${msg}: ${n}, got ${H.total(H.sets(cards))}`);
pays([], 0, 'nothing'); pays(H.BRIGHTS, 10, 'five brights'); pays(H.DRY, 8, 'four brights'); pays([...H.DRY.slice(1), H.RAIN], 7, 'rainy four'); pays(H.DRY.slice(1), 5, 'three brights'); pays([H.RAIN, ...H.DRY.slice(2)], 0, 'the rain man does not make three');
pays([H.MOON, H.CUP], 5, 'moon viewing'); pays([H.CURTAIN, H.CUP], 5, 'flower viewing'); pays([H.MOON, H.CURTAIN, H.CUP], 10, 'both'); pays(H.TRIO, 5, 'boar, deer, butterflies'); pays(H.POEMS, 5, 'poems'); pays(H.BLUES, 5, 'blues');
pays(H.RIBBONS.filter(c => !H.BLUES.includes(c)).slice(1, 6), 1, 'five ribbons'); pays(H.ANIMALS.filter(c => !H.TRIO.includes(c)).slice(0, 5), 1, 'five animals'); pays(H.PLAINS.slice(0, 9), 0, 'nine plains'); pays(H.PLAINS.slice(0, 11), 2, 'eleven plains'); pays([...H.PLAINS.slice(0, 9), H.CUP], 1, 'the cup is a plain too');

// hands that win as they are dealt, and the sets some tables leave out
{
  const four = [4, 5, 6, 7, 8, 12, 16, 20], pairs = [0, 1, 4, 5, 8, 9, 12, 13], other = [24, 28, 32, 36, 40, 44, 45, 25];
  assert(H.dealt(four).kind === 'month' && H.dealt(four).cards.join() === '4,5,6,7' && H.dealt([...pairs].reverse()).kind === 'pairs' && H.dealt(other) === null, 'all four of a month, or four pairs, and nothing else');
  assert(H.dealt([0, 1, 2, 3, 4, 5, 8, 9]).kind === 'month' && H.dealt([0, 1, 2, 4, 5, 6, 8, 9]) === null && H.dealt(pairs.slice(0, 6)) === null && H.dealt(Array(8).fill(null)) === null, 'four alike and two pairs is one hand, threes are none, and only a full hand counts');
  const nothing = () => {}, table = (hands, { round = 1, rounds = 6 } = {}) => Object.assign(H.start(Math.random, 0, { rounds }), { hands, round, phase: 'dealt', result: null, log: undefined }); // made up, so there is nothing to look back at
  for (const [seat, hands] of [[0, [four, other]], [1, [other, pairs]], [null, [[0, 1, 2, 3, 24, 28, 32, 36], [4, 5, 8, 9, 12, 13, 16, 17]]]]) for (const round of [1, 6]) {
    const s = table(hands, { round }), said = [];
    assert(H.waiting(s).join() === (seat === null ? '0,1' : `${seat}`), 'whoever holds it shows it');
    assert([0, 1].every(i => H.check(H.view(s, i)) && H.view(s, i).hands[1 - i].every(c => c === null)), 'and it stays hidden until then');
    if (seat !== null) assert(!H.act(s, 1 - seat, { type: 'show' }, nothing), 'the other player has nothing to show');
    const who = seat === null ? 1 : seat;
    assert(!H.act(s, who, { type: 'play', card: hands[who][0] }, nothing) && !H.act(s, who, { type: 'stop' }, nothing), 'nobody plays');
    assert(coach.choose(H.view(s, who), false).type === 'show' && require('../js/think.js').rate(H.view(s, who))[0].a.type === 'show', 'the computer shows it at either level');
    assert(H.act(s, who, { type: 'show' }, e => said.push(e.type)) && said.join() === 'show,end', 'shown, and the round is over');
    assert(s.phase === (round === 6 ? 'over' : 'round') && s.scores.join() === [seat === 0 ? 6 : 0, seat === 1 ? 6 : 0].join() && s.dealer === (seat === null ? 0 : seat), '6 points and the next deal, or neither');
    assert(s.winner === (round < 6 ? null : seat) && [0, 1].every(i => H.check(H.view(s, i))), 'a winner only after the last round');
    if (round < 6) { H.act(s, 0, { type: 'ready' }, nothing); H.act(s, 1, { type: 'ready' }, nothing); assert(s.round === 2 && s.result === null, 'and on to the next round'); }
  }
  assert(H.sets([H.MOON, H.CURTAIN, H.CUP], false).length === 0 && H.total(H.sets([...H.TRIO, H.MOON, H.CUP], false)) === 5, 'without moon and cherry viewing');
  const plain = H.start(Math.random, 0, { viewing: false });
  plain.taken = [[H.MOON, H.CUP], []];
  assert(H.payout(plain, 0).points === 0 && H.payout(H.view(plain, 0), 0).points === 0, 'and stopping pays nothing for them');
  assert(coach.goals([H.CUP], [], false).every(g => g.kind !== 'moon' && g.kind !== 'flower') && coach.goals([H.CUP], []).some(g => g.kind === 'moon'), 'nor does the coach aim for them');
  // a game saved before there was anything to choose
  const old = H.start(Math.random, 0);
  delete old.viewing;
  assert(H.check(H.view(old, 0)) && H.viewing(old) && old.rounds === 6, 'an older game goes on as it was');
  assert(H.start(Math.random, 0, { rounds: 7 }).rounds === 6 && !H.check({ ...H.view(old, 0), rounds: 7 }) && !H.check({ ...H.view(old, 0), viewing: 'x' }), 'only the lengths there are');
}

const r = { dealt: 0, games: 0, rounds: 0, none: 0, koi: 0, points: 0 }, until = Date.now() + 8000;
while (Date.now() < until && r.games < 1000) {
  const rounds = H.LENGTHS[r.games % 3], viewing = r.games % 2 === 0, s = H.start(Math.random, undefined, { rounds, viewing });
  let acts = 0;
  while (s.phase !== 'over') {
    const seat = H.waiting(s)[0], v = H.view(s, seat), was = s.phase, scores = [...s.scores];
    assert(H.check(v), 'the view is well shaped');
    assert(!('deck' in v) && (['round', 'over'].includes(s.phase) || v.hands[1 - seat].every(c => c === null)), 'the deck and the other hand are hidden');
    const all = [...s.hands[0], ...s.hands[1], ...s.field, ...s.deck, ...s.taken[0], ...s.taken[1]];
    assert(all.length === 48 && new Set(all).size === 48, 'all 48 cards are somewhere');
    if (was === 'play') assert(!H.act(s, 1 - seat, { type: 'play', card: s.hands[1 - seat][0] }, () => {}), 'only the player whose turn it is may play');
    const a = coach.choose(v, false);
    if (a.type === 'koi') r.koi++;
    assert(H.act(s, seat, a, () => {}), `the coach plays legally (${JSON.stringify(a)})`);
    if (was !== s.phase && s.result && ['round', 'over'].includes(s.phase) && was !== 'round') {
      const { seat: w, base, high, dared, points } = s.result;
      if (was === 'dealt') r.dealt++;
      r.rounds++; if (w === null) r.none++; else { r.points += points; assert(points === base * (high ? 2 : 1) * (dared ? 2 : 1) && (viewing || s.result.items.every(i => i.kind !== 'moon' && i.kind !== 'flower')) && s.scores[w] === scores[w] + points && base > 0, 'the round is paid'); }
    }
    for (const m of new Set(s.field.map(H.month))) assert(s.field.filter(c => H.month(c) === m).length < 4, 'four of a month never stay on the table');
    if (++acts > 900) { assert(false, 'the game ends'); break; }
  }
  assert(s.round === rounds, 'as many rounds as were chosen'); r.games++;
}
assert(r.games > 200, 'enough games to mean something');
assert(r.dealt / r.rounds > .006 && r.dealt / r.rounds < .02, `a dealt hand wins about one round in 84 (${r.dealt} of ${r.rounds})`);

// what stopping pays: doubled from 7 points, and again if the other side said koi-koi
{
  const s = H.start(Math.random);
  let told = 0;
  for (let i = 0; i < 400 && told < 40; i++) {
    const t = H.start(Math.random), all = [...Array(48).keys()].sort(() => Math.random() - .5).slice(0, 18);
    t.taken = [all, []]; t.koi = [0, i % 2];
    const p = H.payout(t, 0), base = H.total(H.sets(all));
    if (!base) continue;
    told++;
    assert(p.points === base * (base >= 7 ? 2 : 1) * (i % 2 ? 2 : 1), 'the promised points include every doubling');
    assert(H.payout(H.view(t, 0), 0).points === p.points, 'and the player can be told the same number');
  }
  assert(told > 5 && H.payout(s, null).points === 0, 'nobody scoring pays nothing');
}
console.log(`${r.games} games; ${(r.none / r.rounds * 100).toFixed(0)}% of rounds end with nobody scoring; ${(r.points / (r.rounds - r.none)).toFixed(1)} points for a win; ${(r.koi / r.rounds).toFixed(2)} koi-koi a round`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
