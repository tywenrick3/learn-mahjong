// Makes hands.json, the fixed moments the scoreboard goes by. Takes about half a minute.
//   node cribbage/test/make-hands.js
//   node cribbage/test/make-hands.js 5000 200 more.json    another 200 of each, from game 5000 on
// Run it only to change the set itself: scores from two different sets can't be compared.
//
// Every moment comes from its own game, between somebody who follows the coach about half the
// time and the computer. What think.js made of it is saved too, so a score moves when the
// coach's words change and not when its sums do.
//   throws, cards        you ask, before throwing two cards or playing one
//   badThrows, badCards  a choice that lost two games in a hundred or more, or 2.5 for a card
// Half are for practice. The rest are kept back: only their totals are shown.
const fs = require('fs'), path = require('path'), C = require('../js/rules.js'), T = require('../js/think.js'), coach = require('../js/coach.js');
const EACH = 50;
const NAMES = 'A23456789TJQK', name = c => NAMES[c % 13] + 'CDHS'[Math.floor(c / 13)], names = l => l.map(name).join(' ');
const round = n => Math.round(n * 1e4) / 1e4;
const keep = v => ({ phase: v.phase, dealer: v.dealer === v.me ? 'me' : 'them', scores: [v.scores[v.me], v.scores[1 - v.me]], hand: names(v.hands[v.me]), theirs: v.hands[1 - v.me].length,
  ...(v.phase === 'play' && { thrown: names(v.thrown), starter: name(v.starter), gone: Boolean(v.gone), pile: v.pile.map(p => `${p.seat === v.me ? '+' : '-'}${name(p.card)}`).join(' '), earlier: v.earlier.map(p => `${p.seat === v.me ? '+' : '-'}${name(p.card)}`).join(' ') }) });
const rates = l => l.map(m => ({ a: m.a.type === 'discard' ? names(m.a.cards) : name(m.a.card), ...Object.fromEntries(['score', 'now', 'lose', 'own', 'crib', 'worth', 'net'].filter(k => m[k] !== undefined).map(k => [k, round(m[k])])) }));

// Back to what the coach is given: you are always seat 0
const card = t => NAMES.indexOf(t[0]) + 13 * 'CDHS'.indexOf(t[1]), cards = t => t ? t.split(' ').map(card) : [], played = t => t ? t.split(' ').map(x => ({ seat: x[0] === '+' ? 0 : 1, card: card(x.slice(1)) })) : [];
const view = x => ({ me: 0, phase: x.phase, dealer: x.dealer === 'me' ? 0 : 1, turn: x.phase === 'play' ? 0 : null, scores: x.scores, hands: [cards(x.hand), Array(x.theirs).fill(null)], thrown: cards(x.thrown), starter: x.starter ? card(x.starter) : null, gone: x.gone, pile: played(x.pile), earlier: played(x.earlier), crib: [] });
const rated = (x, l = x.rated) => l.map(m => { const cs = cards(m.a); return { ...m, a: cs.length > 1 ? { type: 'discard', cards: cs } : { type: 'play', card: cs[0] }, ...(cs.length > 1 && { keep: cards(x.hand).filter(c => !cs.includes(c)) }) }; });

function moments(game) {
  const random = T.generator(game * 7919 + 13), found = { throws: [], cards: [], badThrows: [], badCards: [] }, s = C.start(random), me = game % 2, pick = l => l[Math.floor(random() * l.length)];
  while (s.phase !== 'over') {
    const seat = C.waiting(s)[0], v = C.view(s, seat);
    let a = coach.choose(v, false, random);
    if (seat === me && (v.phase === 'discard' || (v.phase === 'play' && v.hands[me].filter(c => C.sum(v.pile.map(p => C.value(p.card))) + C.value(c) <= 31).length > 1))) {
      const quick = T.rate(v, [40, 60], 80), same = m => a.type === 'discard' ? a.cards.every(c => m.a.cards.includes(c)) : a.card === m.a.card, kind = a.type === 'discard' ? 'Throws' : 'Cards';
      found[kind.toLowerCase()].push({ v, rough: a });
      if (quick[0].score - quick.find(same).score > (kind === 'Throws' ? .02 : .025)) found[`bad${kind}`].push({ v, a, same });
      if (random() < .5) a = quick[0].a;
    }
    C.act(s, seat, a, () => {}, random);
  }
  const out = {};
  for (const k of ['throws', 'cards']) { const { v } = pick(found[k]); out[k] = { ...keep(v), rated: rates(T.rate(v)) }; }
  for (const k of ['badThrows', 'badCards']) for (let tries = 0; tries < 3 && found[k].length && !out[k]; tries++) {
    const { v, a, same } = pick(found[k]), full = T.rate(v);
    if (full[0].score - full.find(same).score > (k === 'badThrows' ? .02 : .025)) out[k] = { ...keep(v), did: a.type === 'discard' ? names(a.cards) : name(a.card), rated: rates(full) };
  }
  return out;
}

module.exports = { view, rated, cards, names, card, name };
if (require.main !== module) return;

const [from = 0, each = 2 * EACH, file] = process.argv.slice(2).map((x, i) => i < 2 ? Number(x) : x), sets = { throws: [], cards: [], badThrows: [], badCards: [] };
let game = from;
while (Object.values(sets).some(l => l.length < each)) {
  const m = moments(game++);
  for (const k in sets) if (m[k] && sets[k].length < each) sets[k].push(m[k]);
}
const write = ok => `{\n${Object.keys(sets).map(k => `  "${k}": [\n${sets[k].filter((_, i) => ok(i)).map(x => `    ${JSON.stringify(x)}`).join(',\n')}\n  ]`).join(',\n')}\n}`;
fs.writeFileSync(file || path.join(__dirname, 'hands.json'), file ? write(() => true) : `{\n"practice": ${write(i => i % 2 === 0)},\n"kept": ${write(i => i % 2 === 1)}\n}\n`);
console.log(`${each} of each, from ${game - from} games`);
