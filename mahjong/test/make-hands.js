// Makes hands.json, the fixed moments the scoreboard goes by. Takes a few seconds.
//   node mahjong/test/make-hands.js
// Run it only to change the set itself: scores from two different sets can't be compared.
//
// Every moment comes from its own round, played by the site's computer players and, in seat 0,
// by somebody who follows the coach about half the time.
//   hints      it is your turn, and you ask
//   mistakes   a discard that gave away a clear number of points
//   offers     somebody throws a tile you hold two of
// Half are for practice. The rest are kept back: only their totals are shown.
const fs = require('fs'), path = require('path'), S = require('./table.js'), { T } = S;
const EACH = 100, IDS = [...['m', 'p', 's'].flatMap(s => [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => s + n)), 'wE', 'wS', 'wW', 'wN', 'dR', 'dG', 'dW'];
const spell = c => IDS.flatMap((t, i) => Array(c[i]).fill(t)).join(' '), names = l => l.map(t => IDS[t]).join(' ');
const keep = v => ({ hand: spell(v.c), melds: names(v.melds), wind: IDS[v.wind][1], turns: v.turns, others: v.others.map(o => ({ melds: names(o.melds), discards: names(o.discards), wind: IDS[o.wind][1] })) });

function moments(game) {
  let r = game * 7919 + 13;
  const random = () => (r = r * 48271 % 2147483647) / 2147483647, pick = l => l[Math.floor(random() * l.length)];
  for (let i = 0; i < 5; i++) random();
  const found = { hints: [], mistakes: [], offers: [] };
  S.round(9e6 + game, game % 4, {
    discard(st, drawn) {
      const v = S.view(st), rated = T.rate(v), rough = random() < .8 ? S.bot(v.c, drawn) : pick(rated).t, mine = rated.find(x => x.t === rough), lost = rated[0].score - mine.score;
      if (rated.length > 1) found.hints.push(keep(v));
      // keeping to a bigger hand that is close is a fair choice, not a mistake
      if (lost >= 140 && !(['half', 'full', 'triplets'].includes(mine.plan) && mine.away < 3 && lost < rated[0].score * .3)) found.mistakes.push({ ...keep(v), tile: IDS[rough] });
      return random() < .5 ? rated[0].t : rough;
    },
    pon(st, t) { found.offers.push({ ...keep(S.view(st)), tile: IDS[t] }); return S.coached.pon(st, t); },
  });
  return Object.fromEntries(Object.entries(found).map(([k, l]) => [k, l.length ? pick(l) : null]));
}

module.exports = moments;
if (require.main !== module) return;

const sets = { hints: [], mistakes: [], offers: [] };
let game = 0;
while (Object.values(sets).some(l => l.length < 2 * EACH)) {
  const m = moments(game++);
  for (const k in sets) if (m[k] && sets[k].length < 2 * EACH) sets[k].push(m[k]);
}
const half = n => `{\n${Object.keys(sets).map(k => `  "${k}": [\n${sets[k].filter((_, i) => i % 2 === n).map(x => `    ${JSON.stringify(x)}`).join(',\n')}\n  ]`).join(',\n')}\n}`;
fs.writeFileSync(path.join(__dirname, 'hands.json'), `{\n"practice": ${half(0)},\n"kept": ${half(1)}\n}\n`);
console.log(`${EACH} of each in each half, from ${game} rounds`);
