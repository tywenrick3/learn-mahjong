// The shell asks a game for optional things by name. A game that uses one of these names for
// something of its own would break as soon as the page opens, so they are kept for the shell.
// Run from the project folder:  node test/shell-hooks.test.js
const fs = require('fs');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const shell = fs.readFileSync('js/shell.js', 'utf8'), ONLY = { hints: ['go'], kind: ['go'], left: ['go'], chose: ['go'] }; // who gives them on purpose
for (const [hook, who] of Object.entries(ONLY)) {
  assert(new RegExp(`game\\.${hook}\\b`).test(shell), `the shell asks for ${hook}`);
  for (const g of ['go', 'chess', 'cribbage', 'hanafuda', 'durak']) {
    const has = new RegExp(`^  (?:async )?${hook}\\s*[:(,]`, 'm').test(fs.readFileSync(`${g}/js/play.js`, 'utf8'));
    assert(has === who.includes(g), `${g} ${has ? 'uses' : 'lacks'} ${hook}`);
  }
}
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
