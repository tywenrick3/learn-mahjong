// Run from the project folder:  node durak/test/rules.test.js
const D = require('../js/rules.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 15) console.log('FAIL:', msg); } };
const card = t => 'A23456789TJQK'.indexOf(t[0]) + 13 * 'CDHS'.indexOf(t[1]), cards = t => t ? t.split(' ').map(card) : [];
let seed = 7;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

// A position made by hand. Hearts are trumps unless said otherwise
const set = (a, b, more = {}) => {
  const s = { ...D.start(random, 1), hands: [cards(a), cards(b)], deck: [], trump: card('6H'), attacker: 0, opener: 0, table: [], gone: [], known: [[], []], phase: 'attack', transfer: false, ...more };
  s.limit = Math.min(6, s.hands[1 - s.attacker].length);
  return s;
};
const go = (s, seat, a) => { const seen = []; const ok = D.act(s, seat, a, e => seen.push(e.type)); return ok ? seen.join(' ') : false; };
const at = (s, seat, t) => go(s, seat, { type: 'attack', cards: cards(t) }), beat = (s, seat, c, on) => go(s, seat, { type: 'beat', card: card(c), on: card(on) });

// the pack, and who starts
assert(D.PACK.length === 36, 'thirty-six cards');
for (let i = 0; i < 400; i++) {
  const s = D.start(random), low = s.hands.map(h => Math.min(99, ...h.filter(c => D.suit(c) === D.suit(s.trump)).map(D.high)));
  assert(low[0] === low[1] || low[s.attacker] < low[1 - s.attacker], 'the lowest trump attacks first');
  assert(s.deck.length === 24 && s.deck[0] === s.trump && s.hands.every(h => h.length === 6), 'six each, the trump card at the bottom');
}
assert(D.start(random, 0).attacker === 1 && D.start(random, 1).attacker === 0, 'the loser deals, and the other attacks');

// what beats what
const b = (x, y) => D.beats(card(x), card(y), 2);
assert(b('7S', '6S') && !b('6S', '7S') && b('AS', 'KS') && !b('KS', 'AS'), 'higher in the same suit, ace high');
assert(b('6H', 'AS') && !b('AS', '6H') && !b('KC', '6S') && b('7H', '6H') && !b('6H', '7H'), 'trumps beat the rest, and only a higher trump beats a trump');

{ // beating an attack, adding by rank, and the turn going over
  const s = set('6S 9S KD', '9C TS AH QD KS');
  assert(!at(s, 1, '9C') && !go(s, 0, { type: 'done' }) && !at(s, 0, '6S 9S') && !at(s, 0, 'KS'), 'only the attacker, with one of their own cards');
  assert(at(s, 0, '6S') === 'attack' && !beat(s, 1, '9C', '6S') && beat(s, 1, 'TS', '6S') === 'beat beaten', 'beaten, and nothing matches, so it ends');
  assert(s.attacker === 1 && s.gone.length === 2 && s.phase === 'attack' && !s.table.length, 'the cards are gone and the defender attacks');
}
{
  const s = set('6S 9S KD TD', '9C TS AH QD KS');
  at(s, 0, '6S'); beat(s, 1, 'TS', '6S');
  assert(!at(s, 0, 'KD') && at(s, 0, 'TD') === 'attack' && beat(s, 1, 'QD', 'TD') === 'beat beaten', 'only a rank that is on the table can be added');
}
{ // taking, with more added
  const s = set('6S 6C 9D KD', '9C TS KS', { known: [[], []] });
  at(s, 0, '6S');
  assert(go(s, 1, { type: 'take' }) === 'take' && s.phase === 'taking' && D.waiting(s)[0] === 0, 'the attacker may add before they are picked up');
  assert(!at(s, 0, 'KD') && at(s, 0, '6C') === 'attack taken', 'the last matching card, and they are taken');
  assert(s.hands[1].length === 5 && s.known[1].length === 2 && s.attacker === 0, 'both cards are picked up, seen, and the same player attacks');
}
{ // limits
  const s = set('6S 6C 6D 9D', '9C TS');
  at(s, 0, '6S'); go(s, 1, { type: 'take' });
  assert(at(s, 0, '6C') === 'attack taken' && s.hands[1].length === 4 && s.hands[0].length === 2, 'never more cards than the defender held');
  const t = set('6S 6C 6D 7S 7C 7D 8S', '7H 8H 9H TH JH QH KH AH');
  at(t, 0, '6S'); beat(t, 1, '7H', '6S'); at(t, 0, '6C'); beat(t, 1, '8H', '6C'); at(t, 0, '6D'); beat(t, 1, '9H', '6D'); at(t, 0, '7S'); beat(t, 1, 'TH', '7S'); at(t, 0, '7C'); beat(t, 1, 'JH', '7C'); at(t, 0, '7D');
  assert(beat(t, 1, 'QH', '7D') === 'beat beaten' && t.hands[0].length === 1 && t.gone.length === 12, 'six attacks are the most');
}
{ // drawing: the attacker first, and the trump card last
  const s = set('6S 7S 8S 9S TS JS', '7C 8C 9C TC JC AS', { deck: cards('6H QC KC') });
  at(s, 0, '6S');
  assert(beat(s, 1, 'AS', '6S') === 'beat beaten draw', 'beaten, cleared, then both draw');
  assert(s.deck.length === 1 && s.hands[0].includes(card('KC')) && s.hands[1].includes(card('QC')), 'the attacker draws first');
}
{
  const s = set('6S 7S 8S 9S', '7C 8C 9C TC JC AS', { deck: cards('6H QC') });
  at(s, 0, '6S'); beat(s, 1, 'AS', '6S');
  assert(!s.deck.length && s.hands[0].includes(card('6H')) && s.known[0].includes(card('6H')) && s.hands[1].length === 5, 'the deck runs out on the way, and the trump card is no secret');
}
{ // the end
  const w = set('6S', '7S 8S'); at(w, 0, '6S'); beat(w, 1, '7S', '6S');
  assert(D.over(w) && D.winner(w) === 0, 'out of cards: the other is the fool');
  const d = set('6S', '7S'); at(d, 0, '6S'); beat(d, 1, '7S', '6S');
  assert(D.over(d) && D.winner(d) === null, 'both out together is a draw');
  const t = set('6S', '7C 8C'); at(t, 0, '6S'); go(t, 1, { type: 'take' });
  assert(D.over(t) && D.winner(t) === 0, 'taking the last card loses');
  const e = set('6S 9D', '7S'); at(e, 0, '6S'); beat(e, 1, '7S', '6S');
  assert(D.over(e) && D.winner(e) === 1, 'a defender can go out too');
}
{ // transfers
  const on = { transfer: true }, s = set('9C KD QD', '9S 8S 7S', on);
  at(s, 0, '9C');
  assert(!go(set('9C', '9S'), 1, { type: 'transfer', card: card('9S') }), 'not in the other version');
  assert(go(s, 1, { type: 'transfer', card: card('9S') }) === 'transfer' && s.attacker === 1 && s.phase === 'defend' && D.waiting(s)[0] === 0 && s.table.length === 2 && s.limit === 2, 'sent back, and now the other must answer both');
  assert(go(s, 0, { type: 'take' }) === 'take taken' && s.hands[0].length === 4 && s.attacker === 1, 'and may take them');
  const n = set('9C QD', '9S 8S 7S 6S 6C', on); at(n, 0, '9C');
  assert(!go(n, 1, { type: 'transfer', card: card('9S') }), 'not when the other holds too few cards');
  const m = set('9C 9D QD KD', '9S AC AD 6C', on); at(m, 0, '9C 9D');
  assert(m.table.length === 2 && beat(m, 1, 'AC', '9C') === 'beat' && !go(m, 1, { type: 'transfer', card: card('9S') }), 'two at once, and no transfer once a card is beaten');
  // the published example: both nines at once win, one nine loses
  const x = set('9H 9C QS', '9S QD AC', { ...on, trump: card('6H') }); at(x, 0, '9H 9C');
  assert(!D.moves(x).some(a => a.type === 'transfer'), 'two nines cannot be sent back to one card');
  const f = set('9C 7D 8D JD', '9S 9D 8C 7C', { ...on, deck: cards('6H TS TC TD') }); at(f, 0, '9C'); go(f, 1, { type: 'transfer', card: card('9S') }); go(f, 0, { type: 'take' }); go(f, 1, { type: 'done' });
  assert(f.opener === 0 && f.hands[0].length === 6 && f.hands[1].includes(card('TS')) , 'whoever opened draws first');
}

// thousands of games of any legal move, in both versions
let games = 0, longest = 0, draws = 0;
for (const transfer of [false, true]) for (let g = 0; g < 2500; g++) {
  const s = D.start(random, undefined, { transfer });
  let n = 0;
  while (!D.over(s) && n++ < 2000) {
    const seat = D.waiting(s)[0], list = D.moves(s), a = list[Math.floor(random() * list.length)];
    assert(D.act(D.copy(s), 1 - seat, a) === false, 'only one player moves');
    const before = JSON.stringify(s), c = D.copy(s);
    assert(D.act(c, seat, a) && JSON.stringify(s) === before, 'a copy is a copy');
    assert(D.act(s, seat, a), `a listed move is allowed: ${JSON.stringify(a)}`);
    const all = [...s.hands[0], ...s.hands[1], ...s.deck, ...s.gone, ...s.table.flatMap(p => p.by === null ? [p.card] : [p.card, p.by])];
    assert(all.length === 36 && new Set(all).size === 36, 'thirty-six cards, always');
    assert(s.known.every((k, i) => k.every(x => s.hands[i].includes(x))), 'what is known to be held is held');
    assert(D.over(s) || D.moves(s).length, 'someone can always do something');
    if (n % 7 === 0) for (const i of [0, 1]) {
      const v = D.view(s, i);
      assert(D.check(v), 'a view passes its own check');
      assert(D.over(s) || (v.hands[1 - i].every(c => c === null) && !('deck' in v)), 'nothing hidden is shown');
    }
  }
  assert(D.over(s), 'every game ends');
  games++; longest = Math.max(longest, n); if (s.winner === null) draws++;
}
const v = D.view(D.start(random), 0);
for (const bad of [null, {}, { ...v, trump: 1 }, { ...v, table: [{}] }, { ...v, me: 2 }, { ...v, phase: 'x' }, { ...v, hands: [[null], []] }, { ...v, left: 99 }, { ...v, transfer: 1 }]) assert(!D.check(bad), 'a bad view is refused');
console.log(failures ? `${failures} failed` : `rules: ${games} games, longest ${longest} moves, ${draws} draws. All passed`);
process.exit(failures ? 1 : 0);
