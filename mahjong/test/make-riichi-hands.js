// Makes riichi-hands.json, the 600 fixed moments the riichi coach is marked on:
//   node mahjong/test/make-riichi-hands.js
// The computer plays with itself, and one seat now and then throws a rougher tile, forgets to
// declare riichi, or is offered a call. One moment of each kind at most is kept from a round.
// moments(seed) gives the same from any round, so that the tests can use new ones.
const fs = require('fs'), path = require('path'), { RiichiEngine, riichiRules, players, plain, yaku, queue } = require('./riichi-table.js');
const EACH = 100, NAMES = ['You', 'Mei', 'Kenji', 'Hana'];
let seed = 1;
const random = () => (seed = seed * 48271 % 2147483647) / 2147483647, pick = l => l[Math.floor(random() * l.length)];
const meld = m => `${m.type}${m.closed ? '!' : ''} ${m.taken ?? -1} ${m.tiles.join(' ')}`;
// What the player sees, small enough to keep
function keep(v, more) {
  return { hand: v.hand.join(' '), melds: v.melds.map(meld), wind: v.wind, round: v.roundWind, big: v.big, signs: v.shown.join(' '), wall: v.wall, points: v.points, left: v.left.join(''), thrown: v.thrownIds,
    others: v.others.map(o => ({ name: o.name, thrown: o.thrown.map(t => yaku.IDS[t]).join(' '), passed: o.riichi ? o.passed.map(t => yaku.IDS[t]).join(' ') : '', melds: o.melds.map(meld), riichi: o.riichi, big: o.big, wind: o.wind })), ...more };
}

function moments(game) {
  seed = (game * 7919 + 13) % 2147483646 + 1;
  const old = Math.random, mind = riichiRules.mind, found = { hints: [], mistakes: [], offers: [] };
  Math.random = random;
  const look = (e, i) => { const v = players.sight(e, i); v.shown = e.dead.signs.slice(0, e.dead.shown); v.thrownIds = e.players[i].thrown.map(plain).join(' '); return v; };
  riichiRules.mind = {
    turn(e, i) {
      const a = players.turn(e, i), p = e.players[i];
      if (i || p.riichi || !a.tile || a.type === 'kan') return a;
      const v = look(e, i), may = e.options(i), about = { barred: may.barred.join(' '), riichi: may.riichi.join(' ') };
      if (new Set(v.hand.map(plain)).size > 1) found.hints.push(keep(v, about));
      const list = players.rate(v, v.hand, v.melds, may.barred, players.LEANS.even), b = random() < .5 ? pick(list) : pick(list.slice(0, 4)), silent = may.riichi.includes(b.tile);
      if (list[0].score - b.score > 380 || (silent && random() < .6)) found.mistakes.push(keep(v, { ...about, tile: b.tile }));
      return random() < .8 ? a : { type: 'discard', tile: b.tile };
    },
    claim(e, i) {
      const o = e.claim.offers[i], a = players.claim(e, i);
      if (i || o.ron) return a;
      found.offers.push(keep(look(e, i), { barred: '', riichi: '', tile: e.claim.tile, offer: { pon: Boolean(o.pon), kan: Boolean(o.kan), chi: o.chi.map(l => l.join(' ')) } }));
      return random() < .8 ? a : 'pass';
    },
  };
  queue.length = 0;
  const e = new RiichiEngine({ seats: NAMES.map(name => ({ name, human: false })), red: game % 4 > 0 });
  if (game % 3) { queue.length = 0; e.dealer = game % 4; e.wind = game % 2; e.scores = [25000, 25000, 25000, 25000].map((s, i) => s + (i === game % 4 ? 3000 : -1000)); e.newRound(); }
  for (let k = 0; queue.length && k < 2000 && !e.roundOver; k++) queue.shift()();
  queue.length = 0;
  riichiRules.mind = mind; Math.random = old;
  return Object.fromEntries(Object.entries(found).map(([k, l]) => { seed = (game * 31 + k.length) % 2147483646 + 1; return [k, l.length ? pick(l) : null]; }));
}
module.exports = moments;
if (require.main !== module) return;

const sets = { hints: [], mistakes: [], offers: [] };
let game = 0;
while (Object.values(sets).some(l => l.length < 2 * EACH)) { const m = moments(game++); for (const k in sets) if (m[k] && sets[k].length < 2 * EACH) sets[k].push(m[k]); }
const half = n => `{\n${Object.keys(sets).map(k => `  "${k}": [\n${sets[k].filter((_, i) => i % 2 === n).map(x => `    ${JSON.stringify(x)}`).join(',\n')}\n  ]`).join(',\n')}\n}`;
fs.writeFileSync(path.join(__dirname, 'riichi-hands.json'), `{\n"practice": ${half(0)},\n"kept": ${half(1)}\n}\n`);
console.log(`${EACH} of each in each half, from ${game} rounds`);
