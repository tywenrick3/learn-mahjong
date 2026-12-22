// Works out what two thrown cards are worth in the crib, by dealing many hands
// and letting both sides throw as the coach would. Writes js/crib-table.js.
// Run from the project folder:  node cribbage/test/make-crib-table.js
const fs = require('fs'), path = require('path');
const C = require('../js/rules.js'), coach = require('../js/coach.js'), TABLE = require('../js/crib-table.js');
let seed = 11;
const random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
const key = t => { const [a, b] = t.map(C.rank).sort((x, y) => x - y); return b * (b + 1) / 2 + a; };
for (const deals of [2500, 6000]) { // the second time the throws are better informed
  const thrown = [[], []];
  for (let i = 0; i < deals; i++) {
    const d = Array.from({ length: 52 }, (_, k) => k);
    for (let k = 0; k < 12; k++) { const j = k + Math.floor(random() * (52 - k)); [d[k], d[j]] = [d[j], d[k]]; }
    thrown[0].push(coach.throws(d.slice(0, 6), true)[0].throw);
    thrown[1].push(coach.throws(d.slice(6, 12), false)[0].throw);
  }
  const next = [Array(91).fill(0), Array(91).fill(0)];
  for (let whose = 0; whose < 2; whose++) for (let a = 0; a < 13; a++) for (let b = a; b < 13; b++) {
    const mine = [a, 13 + b];
    let sum = 0, n = 0;
    for (let i = 0; n < 6000; i++) {
      const other = thrown[1 - whose][i % deals].map(c => (c + 13 * (i % 4)) % 52), starter = Math.floor(random() * 52);
      if (new Set([...mine, ...other, starter]).size < 5) continue;
      sum += C.total(C.count([...mine, ...other], starter, true));
      n++;
    }
    next[whose][key(mine)] = Math.round(sum / n * 100) / 100;
  }
  TABLE.splice(0, 2, ...next);
}
fs.writeFileSync(path.join(__dirname, '../js/crib-table.js'), `// crib-table.js — the average crib when these two ranks are thrown into it: first by
// the dealer, then by the other player. Made by test/make-crib-table.js.
const CRIB_TABLE = ${JSON.stringify(TABLE)};
if (typeof module !== 'undefined') module.exports = CRIB_TABLE;
`);
const at = (a, b) => TABLE.map(t => t[b * (b + 1) / 2 + a]);
console.log('5-5', at(4, 4), ' 2-3', at(1, 2), ' 10-K', at(9, 12), ' 7-8', at(6, 7));
