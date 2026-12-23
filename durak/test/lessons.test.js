// The lessons say true things: every answer is put to the rules.
// Run from the project folder:  node durak/test/lessons.test.js
const D = require('../js/rules.js'), T = require('../js/think.js'), { LESSONS } = require('../js/lessons.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const card = t => 'A23456789TJQK'.indexOf(t[0]) + 13 * 'CDHS'.indexOf(t[1]), cards = t => t ? t.split(' ').map(card) : [];
const steps = LESSONS.flatMap(l => l.steps), at = title => { const s = steps.find(s => s.title === title); if (!s) throw new Error(title); return s; };
const pickings = (l, n) => n ? l.flatMap((c, i) => pickings(l.slice(i + 1), n - 1).map(r => [c, ...r])) : [[]];
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

// The step as a real game. Cards nobody mentions go to the other hand, then the deck, then away
function game(s, more = {}) {
  const t = s.table, mine = (s.rows || []).find(r => /hand|marked/.test(r.label)) || { cards: [] }, on = t.pairs.flatMap(p => p.by === null ? [p.card] : [p.card, p.by]);
  const used = new Set([...mine.cards, ...on, ...(s.them || []), ...(more.them || []), t.trump]), rest = D.PACK.filter(c => !used.has(c));
  const them = s.them || more.them || rest.splice(0, 6), deck = t.left ? [t.trump, ...rest.splice(0, t.left - 1)] : [];
  const open = t.pairs.some(p => p.by === null);
  return { hands: [[...mine.cards], [...them]], deck, trump: t.trump, dealer: 1 - t.attacker, attacker: t.attacker, opener: t.attacker, limit: 6, phase: open ? 'defend' : 'attack', table: t.pairs.map(p => ({ ...p })), gone: rest, known: [[], []], transfer: Boolean(s.transfer), bouts: 3, winner: null, ...more.state };
}
const moves = (s, more) => D.moves(game(s, more));

for (const s of steps) {
  assert(s.title && s.text, 'words');
  assert(s.table || (s.rows && s.rows.length), `${s.title}: something to look at`);
  const seen = [...(s.rows || []).flatMap(r => r.cards), ...(s.them || []), ...(s.table ? s.table.pairs.flatMap(p => p.by === null ? [p.card] : [p.card, p.by]) : [])];
  if (s.table && s.table.left) seen.push(s.table.trump);
  assert(new Set(seen).size === seen.length && seen.every(c => D.PACK.includes(c)), `${s.title}: real cards, each only once`);
  if (s.table) for (const p of s.table.pairs) assert(p.by === null || D.beats(p.by, p.card, D.suit(s.table.trump)), `${s.title}: what is beaten is really beaten`);
  if (s.table) for (let i = 1; i < s.table.pairs.length; i++) { const before = s.table.pairs.slice(0, i).flatMap(p => p.by === null ? [p.card] : [p.card, p.by]).map(D.rank); assert(before.includes(D.rank(s.table.pairs[i].card)), `${s.title}: added cards match`); }
  for (const r of s.rows || []) assert((r.told || []).every(c => r.cards.includes(c)), `${s.title}: marks a card that is there`);
  if (s.options) assert(s.options[s.answer] && s.why && !s.task, `${s.title}: has an answer`);
  if (s.task) {
    const row = s.rows.find(r => r.tap), all = pickings(row.cards, s.pick), good = all.filter(s.goal);
    assert(good.length === 1, `${s.title}: exactly one answer, found ${good.length}`);
    assert(s.ok && s.no, `${s.title}: answers both ways`);
    for (const p of all.filter(p => !s.goal(p))) assert(!/undefined|null/.test(typeof s.no === 'function' ? s.no(p) : s.no), `${s.title}: a whole sentence`);
  }
}
const answer = title => { const s = at(title); return s.options[s.answer]; }, picked = title => { const s = at(title); return pickings(s.rows.find(r => r.tap).cards, s.pick).find(s.goal); };

// what the rules allow
const beaters = title => moves(at(title)).filter(a => a.type === 'beat').map(a => a.card);
for (const t of ['Higher in the same suit', 'Or any trump', 'Beating a trump']) assert(same(beaters(t), picked(t)), `${t}: the only card that beats it`);
assert(beaters('Spend as little as you can').length === 3 && beaters('Spend as little as you can').includes(picked('Spend as little as you can')[0]), 'three beat it');
const adders = (s, more) => moves(s, more).filter(a => a.type === 'attack').flatMap(a => a.cards);
assert(same(adders(at('Add a card that matches')), picked('Add a card that matches')), 'the only card to add');
assert(!adders(at('Six at most')).length, 'six at most');
assert(same(adders(at('They take everything'), { state: { phase: 'taking' } }), picked('They take everything')), 'the only one to add while they take');
assert(moves(at('When you cannot beat it')).every(a => a.type === 'take') && answer('When you cannot beat it') === 'Take the king', 'nothing but taking');
{ const s = game(at('When everything is beaten')); D.act(s, 0, { type: 'done' }); assert(s.attacker === 1, 'they attack next'); }
{ const s = game(at('When you cannot beat it')); D.act(s, 0, { type: 'take' }); if (s.phase === 'taking') D.act(s, 1, { type: 'done' }); assert(s.attacker === 1, 'they attack again'); }
{ // the last two cards of the deck
  const s = game(at('The turned-up card goes last')), extra = card('6C');
  s.hands[0].push(extra); s.hands[1] = cards('7C 8C TC KC QC AC').filter(c => !s.hands[0].includes(c)); s.gone = [];
  D.act(s, 0, { type: 'attack', cards: [extra] }); D.act(s, 1, { type: 'beat', card: card('7C'), on: extra }); if (s.table.length) D.act(s, 0, { type: 'done' });
  assert(s.hands[0].length === 6 && s.hands[1].includes(card('AH')), 'the ace goes to the defender');
}
{ const s = game(at('Out together')); s.table = []; s.hands = [cards('7D'), cards('QD')]; s.phase = 'attack'; D.act(s, 0, { type: 'attack', cards: cards('7D') }); D.act(s, 1, { type: 'beat', card: card('QD'), on: card('7D') }); assert(D.over(s) && s.winner === null, 'a draw'); }

// passing back
const passes = title => moves(at(title)).filter(a => a.type === 'transfer').map(a => a.card);
assert(same(passes('Another version'), picked('Another version')), 'the only card that passes it back');
assert(!passes('Only at the start').length, 'too late');
assert(moves(at('Two at once')).filter(a => a.type === 'attack' && a.cards.length === 2).length === 1, 'one pair to open with');

// endings, worked out exactly
for (const t of ['The deck is gone', 'Remember what they took']) {
  const rated = T.rate(D.view(game(at(t), { state: { gone: [] , known: [[], at(t).them] } }), 0));
  assert(rated.every(m => m.sure) && rated.every(m => m.score === (m.a.cards[0] === picked(t)[0] ? 1 : 0)), `${t}: only that card is safe`);
}
// what the coach thinks, over many deals
const rate = t => { // low cards of the plain suits have gone, as they would have
  const v = D.view(game(at(t), { state: { gone: [] } }), 0), trumps = D.suit(v.trump), away = T.hidden(v).length - v.hands[1].length - v.left + 1;
  v.gone = T.hidden(v).filter(c => D.suit(c) !== trumps).sort((a, b) => D.high(a) - D.high(b)).slice(0, away);
  return T.rate(v, 2000);
};
{ const [best, next] = rate('Is it worth an ace?'); assert(best.a.type === 'take' && best.score - next.score > .03, `better to take: ${JSON.stringify([best, next])}`); }
for (const [t, c] of [['Your coach', 'JC'], ['Spend as little as you can', 'JC'], ['Start low', '6C']]) { const all = rate(t), m = all.find(m => (m.a.card ?? m.a.cards?.[0]) === card(c)); assert(all[0].score - m.score < .03, `${t}: the coach would not call it a mistake: ${JSON.stringify([all[0], m])}`); }
{ const t = at('Count the trumps').rows.flatMap(r => r.cards); assert(t.length === 8 && D.PACK.filter(c => D.suit(c) === 2).length === 9 && !t.includes(card('8H')), 'one trump is missing, the eight'); }
{ const s = at('Who attacks first'), low = Math.min(...s.rows[0].cards.filter(c => D.suit(c) === 2).map(D.high)); assert(low === D.high(card('8H')), 'the lowest trump is the eight'); }
// more than two players, and the six: each step as a real game with its own seats
{
  const NAMES = ['You', 'Vera', 'Misha', 'Olya'];
  const table = (s, attacker, defender, more = {}) => {
    const mine = s.rows[0].cards, on = s.table.pairs.flatMap(p => p.by === null ? [p.card] : [p.card, p.by]), rest = D.PACK.filter(c => ![...mine, ...on, s.table.trump].includes(c)), take = n => rest.splice(0, n);
    const hands = [[...mine], ...(s.seats || [{ cards: 6 }]).map(x => take(x.cards))], open = s.table.pairs.some(p => p.by === null);
    return { ...D.start(() => .5, 0, { players: hands.length, swap: true }), hands, deck: s.table.left ? [s.table.trump, ...take(s.table.left - 1)] : [], trump: s.table.trump, attacker, defender, adder: 0, passed: [], opener: attacker, limit: 6, phase: open ? 'defend' : 'attack',
      table: s.table.pairs.map(p => ({ ...p })), gone: rest, known: hands.map(() => []), six: null, out: hands.map((h, i) => i).filter(i => !hands[i].length), ...more };
  };
  for (const l of LESSONS.slice(-3)) for (const s of l.steps) if (s.seats) { // who is said to do what fits the order round the table
    const a = s.seats.findIndex(x => /attacks/.test(x.does)), d = s.seats.findIndex(x => /defends|takes/.test(x.does));
    assert((a < 0 && d < 0) || d === a + 1, `${s.title}: the next player round is attacked`);
    assert(s.seats.every((x, i) => x.name === NAMES[i + 1]), `${s.title}: everyone in their own seat`);
  }
  { const s = at('The next player round'), g = table(s, 0, 1); assert(D.after(g, 0) === 1 && answer(s.title) === 'Vera', 'you attack Vera'); D.act(g, 0, { type: 'attack', cards: [g.hands[0][0]] }); assert(D.waiting(g)[0] === 1, 'who answers'); }
  { const s = at('Joining in'), g = table(s, 1, 2); assert(same(D.moves(g).flatMap(a => a.cards || []), picked(s.title)), 'the only card to add'); }
  { const s = at('Taking misses a turn'), g = table(s, 1, 2); D.act(g, 2, { type: 'take' }); while (g.table.length) assert(D.act(g, D.waiting(g)[0], { type: 'done' }), 'nobody adds'); assert(NAMES[g.attacker] === answer(s.title) && g.defender === 0, 'the player after the one who took, and you are attacked'); }
  { const s = at('When it helps to join in'), g = table(s, 2, 3), t = D.copy(g); assert(D.moves(g).some(a => a.type === 'attack' && a.cards[0] === card('8D')), 'you may add the eight');
    while (g.table.length) assert(D.act(g, D.waiting(g)[0], { type: 'done' }), 'nobody adds'); assert(g.attacker === 3 && NAMES[g.defender] === answer(s.title), 'then you are attacked');
    t.phase = 'taking'; while (t.table.length) D.act(t, D.waiting(t)[0], { type: 'done' }); assert(t.attacker === 0, 'if Olya takes, you attack'); }
  { const s = at('Players who are out'), g = table(s, 0, 2); assert(NAMES[D.after(g, 0)] === answer(s.title), 'Vera is passed over'); }
  // two against two
  const pairs = (s, a, d, more) => table({ rows: [{ cards: [] }], ...s }, a, d, { teams: true, slot: d, adder: a, ...more }), asked = g => { const who = new Set(), t = D.copy(g); while (t.table.length) { who.add(D.waiting(t)[0]); D.act(t, D.waiting(t)[0], { type: 'done' }); } return who; };
  { const s = at('Your partner sits opposite'), g = pairs(s, 0, 1); g.hands[2].push(card('JS')); g.hands[3].push(card('JC')); const who = asked({ ...g, adder: 2 }); assert(who.has(2) && !who.has(3) && answer(s.title) === 'Only Misha', 'only your partner may add'); }
  { const s = at('Helping your partner'), g = pairs(s, 2, 3, { adder: 0 }); assert(same(D.moves(g).flatMap(a => a.cards || []), picked(s.title)) && D.faces(g) === 0, 'the only card to add, and you are next'); }
  { const s = at('A defender is alone'), g = pairs(s, 1, 2); assert(!D.act(g, 0, { type: 'beat', card: card('AS'), on: card('TS') }) && answer(s.title) === 'No', 'you cannot beat it');
    D.act(g, 2, { type: 'take' }); assert(!g.table.length || !asked(g).has(0), 'nor add to it'); }
  { const s = at('Playing for two'), g = pairs({ ...s, table: { ...s.table, pairs: [{ card: card('TS'), by: null }] } }, 0, 1); D.act(g, 1, { type: 'take' }); while (g.table.length) D.act(g, D.waiting(g)[0], { type: 'done' }); assert(g.attacker === 0 && g.slot === 3 && answer(s.title) === 'You attack instead', 'you stand in for Misha'); }
  { const s = at('Which team wins'), g = pairs({ ...s, rows: [{ cards: cards('AS') }] }, 0, 1); D.act(g, 0, { type: 'attack', cards: cards('AS') }); D.act(g, 1, { type: 'take' }); assert(D.over(g) && g.fool % 2 === 1 && answer(s.title) === 'You and Misha', 'your team has won'); }
  const six = card('6H'), swaps = (s, held) => D.canSwap(table(s, 1, 0, { six: held }), 0);
  { const s = at('A good swap'), g = table(s, 1, 0, { six: 0 }); assert(picked(s.title)[0] === six && D.act(g, 0, { type: 'swap' }) && g.hands[0].includes(card('KH')) && g.deck[0] === six, 'the swap'); }
  { const s = at('At any time'), g = table(s, 1, 0, { six: 0 }), can = () => D.moves(g).some(a => a.type === 'beat'); assert(!can() && D.act(g, 0, { type: 'swap' }) && can() && D.moves(g).find(a => a.type === 'beat').card === card('QH'), 'only the queen beats it'); }
  assert(swaps(at('A good swap'), 0) && !swaps(at('Not from an attack'), null) && !swaps(at('Before the deck runs out'), 0), 'when it may be swapped');
}
console.log(failures ? `${failures} FAILED` : `ok: ${steps.length} steps in ${LESSONS.length} lessons\nALL TESTS PASSED`);
process.exit(failures ? 1 : 0);
