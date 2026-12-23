// Three and four players, and swapping the six of trumps.
// Run from the project folder:  node durak/test/table.test.js
const D = require('../js/rules.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 15) console.log('FAIL:', msg); } };
const card = t => 'A23456789TJQK'.indexOf(t[0]) + 13 * 'CDHS'.indexOf(t[1]), cards = t => t ? t.split(' ').map(card) : [];
let seed = 11;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

// Hearts are trumps, seat 0 attacks seat 1, unless said otherwise
const set = (hands, more = {}) => {
  const n = hands.length, s = { ...D.start(random, n - 1, { players: n }), hands: hands.map(cards), deck: [], trump: card('6H'), six: null, table: [], gone: [], known: hands.map(() => []), ...more };
  s.limit = Math.min(6, s.hands[s.defender].length);
  return s;
};
const go = (s, seat, a) => { const seen = []; const ok = D.act(s, seat, a, e => seen.push(e.type)); return ok ? seen.join(' ') : false; };
const at = (s, seat, t) => go(s, seat, { type: 'attack', cards: cards(t) }), beat = (s, seat, c, on) => go(s, seat, { type: 'beat', card: card(c), on: card(on) });
const take = (s, seat) => go(s, seat, { type: 'take' }), done = (s, seat) => go(s, seat, { type: 'done' }), pass = (s, seat, c) => go(s, seat, { type: 'transfer', card: card(c) });
const turn = s => D.waiting(s)[0];

for (const n of [3, 4]) for (let i = 0; i < 300; i++) { // dealing, and who begins
  const s = D.start(random, undefined, { players: n }), low = s.hands.map(h => Math.min(99, ...h.filter(c => D.suit(c) === D.suit(s.trump)).map(D.high)));
  assert(s.hands.length === n && s.deck.length === 36 - 6 * n && s.hands.every(h => h.length === 6), 'six each, the rest in the deck');
  assert(low[s.attacker] === Math.min(...low), 'the lowest trump attacks first');
  assert(s.defender === (s.attacker + 1) % n && s.dealer === (s.attacker + n - 1) % n, 'the next player defends');
  const t = D.start(random, 1, { players: n });
  assert(t.attacker === 2 && t.defender === 3 % n, 'after a fool, the player to their left attacks');
}

{ // adding: nobody else before the first card is beaten, then the attacker is asked first, and round from the defender
  const s = set(['6S 9S KD', '7S TS AH QD KS', '6C 7C KC', '6D 8C 9C']);
  at(s, 0, '6S');
  assert(turn(s) === 1 && !at(s, 2, '6C') && !at(s, 3, '6D'), 'nobody helps before the first card is beaten');
  assert(beat(s, 1, 'TS', '6S') === 'beat' && turn(s) === 2, 'the attacker has nothing that matches, so the player after the defender is asked');
  assert(!at(s, 3, '6D') && done(s, 2) === 'pass' && turn(s) === 3, 'one at a time, in order');
  assert(at(s, 3, '6D') === 'attack' && turn(s) === 1 && s.attacker === 0, 'help comes, and the defender answers');
  assert(beat(s, 1, 'QD', '6D') === 'beat' && turn(s) === 2, 'a new card starts the asking again');
  assert(at(s, 2, '6C') === 'attack' && beat(s, 1, 'AH', '6C') === 'beat beaten', 'and when nobody can add, it ends');
  assert(s.attacker === 1 && s.defender === 2 && s.gone.length === 6, 'the defender beat them all, and attacks next');
}
{ // taking: others may add, and the turn passes over the one who took
  const s = set(['6S 9S KD', '7S TS AH QD KS', '6C 7C AD', '6D 8C 9C']);
  at(s, 0, '6S');
  assert(take(s, 1) === 'take' && turn(s) === 2 && at(s, 2, '6C') === 'attack' && turn(s) === 3, 'the others may give more');
  assert(done(s, 3) === 'taken' && s.hands[1].length === 7 && s.attacker === 2 && s.defender === 3, 'whoever takes misses their turn');
}
{ // six at most between them, or what the defender held
  const s = set(['6S 9S', '7S TS', '6C 7C AD', '6D 8C 9C']);
  at(s, 0, '6S'); take(s, 1);
  assert(at(s, 2, '6C') === 'attack taken' && s.hands[1].length === 4, 'two cards in hand, two attacks at most');
}
{ // drawing: the attacker, on round, and the defender last
  const s = set(['6S 7D 8D 9D JD', '7S TS AH QD KS', '6C 7C AD 8S', 'KC 8C 9C'], { deck: cards('6H AC QC JC TC JS QS TD 9H') });
  at(s, 0, '6S'); beat(s, 1, 'TS', '6S');
  assert(done(s, 2) === 'beaten draw' && !s.deck.length, 'drawn to the end');
  assert(s.hands[0].includes(card('9H')) && s.hands[0].includes(card('TD')) && s.hands[2].includes(card('QS')) && s.hands[2].includes(card('JS')) && s.hands[3].includes(card('TC')) && s.hands[3].length === 6, 'the attacker, then the third and fourth');
  assert(s.hands[1].length === 6 && s.hands[1].includes(card('AC')) && s.hands[1].includes(card('6H')), 'the defender last');
}
{ // passing an attack on, all the way round
  const s = set(['9C KD QD 8D', '9S 8S 7S', '9D 8C JC', '9H TC JD AS'], { transfer: true });
  at(s, 0, '9C');
  assert(pass(s, 1, '9S') === 'transfer' && s.attacker === 1 && s.defender === 2 && turn(s) === 2, 'it goes to the next player');
  assert(pass(s, 2, '9D') === 'transfer' && turn(s) === 3 && pass(s, 3, '9H') === false, 'and on, but not to someone who holds too few cards');
  assert(take(s, 3) === 'take taken' && s.hands[3].length === 7 && s.attacker === 0, 'whoever has it last takes them all');
  const r = set(['9C KD QD 8D 7D', '9S 8S 7S', '9D 8C JC AC'], { transfer: true });
  at(r, 0, '9C'); pass(r, 1, '9S');
  assert(pass(r, 2, '9D') === 'transfer' && turn(r) === 0 && r.defender === 0 && r.limit === 4, 'it can come back to whoever began it');
}
{ // running out of cards
  const s = set(['6S 9S', '7S', '8C 9C', 'KD QD']);
  at(s, 0, '6S');
  assert(beat(s, 1, '7S', '6S') === 'beat beaten out' && String(s.out) === '1' && s.phase === 'attack' && s.attacker === 2 && s.defender === 3, 'a defender who runs out is passed over');
  assert(!at(s, 1, '9S') && at(s, 2, '8C') === 'attack' && take(s, 3) === 'take taken' && s.attacker === 0 && s.defender === 2, 'and stays out');
  at(s, 0, '9S'); assert(beat(s, 2, '9C', '9S') === false && take(s, 2) === 'take taken out' && String(s.out) === '1,0' && s.attacker === 3 && s.defender === 2, 'two are left');
}
{
  const s = set(['6S', '7S 8S', 'TC']); at(s, 0, '6S');
  assert(beat(s, 1, '7S', '6S') === 'beat beaten out' && s.out[0] === 0 && !D.over(s), 'the game goes on without them');
  at(s, 1, '8S');
  assert(take(s, 2) === 'take taken out' && D.over(s) && s.fool === 2 && s.winner === 0, 'the last one with cards is the fool');
  const d = set(['6S', '7S', 'TC'], { out: [2], hands: [cards('6S'), cards('7S'), []] }); at(d, 0, '6S'); beat(d, 1, '7S', '6S');
  assert(D.over(d) && d.fool === null && d.winner === null, 'the last two out together is a draw');
}

{ // the six of trumps
  const deck = cards('KH QC KC JC'), on = { swap: true, trump: card('KH'), deck, six: 1 }, hands = ['6S 7S 8S 9S TS JS', '6H 8C 9C TC 7C AS', '7D 8D 9D TD JD QD'];
  const s = set(hands, on);
  assert(D.canSwap(s, 1) && !D.canSwap(s, 0) && turn(s) === 0, 'whoever was dealt it may swap, on anyone’s turn');
  assert(D.view(s, 1).six === 1 && D.view(s, 0).six === null && D.view(s, 2).six === null, 'and nobody else is told');
  assert(!go(s, 0, { type: 'swap' }) && go(s, 1, { type: 'swap' }) === 'swap', 'only they can');
  assert(s.hands[1].includes(card('KH')) && !s.hands[1].includes(card('6H')) && s.deck[0] === card('6H') && s.trump === card('6H') && s.hands[1].length === 6 && s.deck.length === 4, 'the six goes under the deck');
  assert(s.known[1].includes(card('KH')) && !D.canSwap(s, 1) && turn(s) === 0, 'everyone saw it, it is done once, and the turn has not moved');
  assert(!D.canSwap(s, s.six) && !D.act(s, null, { type: 'swap' }), 'nobody holds it, so nobody can swap');
  assert(!D.canSwap(set(hands, { ...on, swap: false }), 1) && !D.canSwap(set(hands, { ...on, deck: [] }), 1), 'not when it is turned off, nor once the deck is gone');
  const t = set(['6H 7S', '8C 9C', '7D 8D'], { ...on, six: 0, deck: cards('KH QC KC JC AC TC') });
  at(t, 0, '6H'); take(t, 1);
  assert(t.hands[1].includes(card('6H')) && !D.canSwap(t, 1) && !D.canSwap(t, 0), 'not for someone who picked it up');
  const w = set(['7S 9D 8S 9S TS JS', '8C 9C TC 7C AS', '7D 8D 9H TD JD QD'], { swap: true, trump: card('KH'), deck: cards('KH QC 6H KC') });
  at(w, 0, '7S'); beat(w, 1, 'AS', '7S'); done(w, 2);
  assert(w.six === 1 && D.canSwap(w, 1), 'but for someone who drew it');
  let dealt = 0; for (let i = 0; i < 400; i++) { const g = D.start(random, undefined, { players: 4, swap: true }), six = D.suit(g.trump) * 13 + 5, who = g.hands.findIndex(h => h.includes(six)); assert(g.six === (who < 0 ? null : who), 'the deal knows who has it'); if (D.canSwap(g, who)) dealt++; }
  assert(dealt > 150, 'it comes up');
}
{ // a two-player game saved before there were more
  const { defender, adder, passed, swap, six, out, fool, ...old } = D.start(random, 1, { transfer: true });
  assert(D.check(D.view(JSON.parse(JSON.stringify(old)), 0)) && D.act(old, 0, D.moves(old)[0]) && turn(old) === 1, 'an old saved game still opens and plays');
}

{ // two teams, partners opposite: 0 and 2 against 1 and 3
  const team = (hands, more = {}) => set(hands, { teams: true, slot: more.defender ?? 1, ...more });
  assert(!D.start(random, 0, { players: 3, teams: true }).teams && !D.start(random, 0, { players: 4, teams: true, transfer: true }).transfer, 'only with four, and without passing on');
  { const s = team(['6S 9S KD', '7S TS AH QD KS', '6C 7C KC', '6D 8C 9C']);
    at(s, 0, '6S'); assert(beat(s, 1, 'TS', '6S') === 'beat' && turn(s) === 2 && done(s, 2) === 'beaten' && s.attacker === 1 && s.defender === 2, 'only the attacker’s partner may add, never the defender’s'); }
  { const s = team(['6S 9S KD', '7S TS AH', '6C 7C KC', '6D 8C 9C']); at(s, 0, '6S'); take(s, 1); assert(turn(s) === 2 && !at(s, 3, '6D') && at(s, 2, '6C') === 'attack taken' && s.attacker === 2 && s.defender === 3, 'nor when the cards are being taken'); }
  // the published example: West 0, North 1, East 2, South 3
  const s = team(['8S 9S JS QS', 'TS', 'TC JC 6D 7D', '7C 8C 9C QC KD']);
  at(s, 0, '8S'); assert(beat(s, 1, 'TS', '8S') === 'beat beaten out' && String(s.out) === '1' && s.attacker === 3 && s.defender === 2, 'North runs out while defending, and South takes North’s turn and attacks East');
  at(s, 3, '7C'); assert(take(s, 2) === 'take taken' && s.attacker === 3 && s.defender === 0, 'East takes, so it is South again, against West');
  at(s, 3, '8C'); assert(take(s, 0) === 'take taken' && s.attacker === 3 && s.defender === 2, 'West takes, and South stands in for North: South every other turn');
  at(s, 3, 'KD'); assert(take(s, 2) === 'take taken' && s.attacker === 3 && s.defender === 0, 'and round again');
  at(s, 3, '9C'); assert(beat(s, 0, 'QS', '9C') === false && take(s, 0) === 'take taken' && s.attacker === 3, 'and again');
  at(s, 3, 'QC'); assert(take(s, 2) === 'take taken out' && D.over(s) && s.winner === 1 && s.fool % 2 === 0, 'both partners are out, so their team has won, though two others still hold cards');
  assert(s.fool === (s.hands[0].length >= s.hands[2].length ? 0 : 2), 'the loser with more cards deals');
  const d = team(['6S', '7S', '', ''], { out: [2, 3] }); at(d, 0, '6S'); beat(d, 1, '7S', '6S'); assert(D.over(d) && d.fool === null && d.winner === null, 'everyone out together is a draw');
}

// thousands of games of any legal move
let games = 0, longest = 0, draws = 0, swaps = 0;
for (let g = 0; g < 2400; g++) {
  const teams = g % 5 > 2, n = teams ? 4 : 2 + g % 3, s = D.start(random, undefined, { players: n, teams, transfer: g % 2 > 0, swap: g % 4 > 1 });
  let k = 0;
  while (!D.over(s) && k++ < 3000) {
    const seat = turn(s), list = D.moves(s), a = list[Math.floor(random() * list.length)], other = (seat + 1 + Math.floor(random() * (n - 1))) % n;
    for (let i = 0; i < n; i++) if (D.canSwap(s, i) && random() < .3) { assert(D.act(s, i, { type: 'swap' }), 'a swap'); swaps++; }
    if (D.over(s) || turn(s) !== seat || a.card === undefined && !['done', 'take', 'attack'].includes(a.type)) { assert(false, 'a swap changes nobody’s turn'); break; }
    if (!(a.cards || [a.card]).every(c => c === undefined || s.hands[seat].includes(c))) continue; // it was swapped away
    assert(D.act(D.copy(s), other, a) === false, 'only one player moves');
    if (teams) assert(!D.together(s, s.attacker, s.defender) && (a.type === 'beat' || a.type === 'take' || D.together(s, seat, s.attacker)), 'nobody ever attacks their partner');
    const before = JSON.stringify(s), c = D.copy(s);
    assert(D.act(c, seat, a) && JSON.stringify(s) === before, 'a copy is a copy');
    const events = [];
    assert(D.act(s, seat, a, e => { events.push(e); if (k % 5 === 0) for (let i = 0; i < n; i++) assert(D.check(D.view(s, i)), `a view in the middle of a move passes its check: ${e.type}`); }), `a listed move is allowed: ${JSON.stringify(a)}`);
    const all = [...s.hands.flat(), ...s.deck, ...s.gone, ...s.table.flatMap(p => p.by === null ? [p.card] : [p.card, p.by])];
    assert(all.length === 36 && new Set(all).size === 36, 'thirty-six cards, always');
    assert(s.known.every((l, i) => l.every(x => s.hands[i].includes(x))), 'what is known to be held is held');
    assert(s.out.every(i => !s.hands[i].length) && (D.over(s) || (D.moves(s).length && !s.out.includes(turn(s)) && s.defender !== s.attacker)), 'the turn is with someone who can move');
    if (k % 7 === 0) for (let i = 0; i < n; i++) {
      const v = D.view(s, i);
      assert(D.check(v), 'a view passes its own check');
      assert(D.over(s) || (v.hands.every((h, j) => j === i || h.every(x => x === null)) && !('deck' in v) && (v.six === null || v.six === i)), 'nothing hidden is shown');
    }
  }
  assert(D.over(s) && (s.fool === null ? s.hands.every(h => !h.length) : teams ? s.hands.every((h, i) => i % 2 === s.fool % 2 || !h.length) && s.hands[s.fool].length : s.hands[s.fool].length && s.hands.every((h, i) => i === s.fool || !h.length)), 'every game ends, with one fool or none');
  games++; longest = Math.max(longest, k); if (s.fool === null) draws++;
}
const v = D.view(D.start(random, undefined, { players: 4 }), 2);
for (const bad of [{ ...v, me: 4 }, { ...v, defender: 9 }, { ...v, out: [1, 1] }, { ...v, passed: 3 }, { ...v, six: 0 }, { ...v, hands: v.hands.slice(1) }, { ...v, left: 13 }, { ...v, fool: '<b>' }, { ...v, adder: 'x' }, { ...v, teams: 1 }, { ...v, slot: 7 }, { ...v, teams: true, transfer: true }]) assert(!D.check(bad), 'a bad view is refused');
console.log(failures ? `${failures} failed` : `table: ${games} games, longest ${longest} moves, ${draws} draws, ${swaps} swaps. All passed`);
process.exit(failures ? 1 : 0);
