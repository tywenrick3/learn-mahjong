// The coach's words: the checker that judges them, and the score they have to keep.
// Run: node cribbage/test/scoreboard.test.js
const fs = require('fs'), path = require('path'), C = require('../js/rules.js'), T = require('../js/think.js'), H = require('./make-hands.js'), claims = require('./claims.js'), board = require('./scoreboard.js');
let failed = 0;
const ok = (yes, what) => { if (yes) console.log(`ok   ${what}`); else { failed++; console.log(`FAIL ${what}`); } };

// The checker counts for itself. Two scorers written apart should never disagree
const random = T.generator(77), deck = [...Array(52).keys()], draw = n => { for (let i = 0; i < n; i++) { const j = i + Math.floor(random() * (52 - i)); [deck[i], deck[j]] = [deck[j], deck[i]]; } return deck.slice(0, n); };
let apart = 0, most = 0;
for (let i = 0; i < 30000; i++) {
  const five = draw(5), l = five.map(H.name), box = i % 2 === 1, n = C.total(C.count(five.slice(0, 4), five[4], box));
  if (n !== claims.count(l.slice(0, 4), l[4], box)) apart++;
  most = Math.max(most, n);
}
ok(!apart && most > 16, '30,000 hands and cribs count the same by a second scorer written apart');
apart = 0;
for (let i = 0; i < 30000; i++) {
  const pile = []; let n = 0;
  for (const c of draw(8)) if (n + C.value(c) <= 31) { pile.push(c); n += C.value(c); }
  for (let k = 1; k <= pile.length; k++) if (C.total(C.peg(pile.slice(0, k))) !== claims.scores(pile.slice(0, k).map(H.name))) apart++;
}
ok(!apart, 'and so do 30,000 piles, card by card');
ok(claims.count(['5C', '5D', '5H', 'JS'], '5S') === 29 && claims.count(['2C', '4C', '6C', '8C'], 'TC', true) === 5 && claims.count(['2C', '4C', '6C', '8C'], 'TD', true) === 0 && claims.count(['2C', '4C', '6C', '8C'], 'KD') === 4, 'the best hand is 29, and a crib needs all five for a flush');

// The checker catches words that are wrong
const sets = require('./hands.json').practice, x = { phase: 'discard', dealer: 'me', scores: [0, 0], hand: '5H 5S 6S 7D KC KH', theirs: 6, rated: [{ a: 'KC KH', score: .6, now: 0, lose: 0, own: 11, crib: 4.6, worth: 15.6 }, { a: '5H 5S', score: .5, now: 0, lose: 0, own: 4, crib: 8.6, worth: 12.6 }] }, m = claims.moment(x), says = t => claims.read(t, m).map(s => s.ok).join();
ok(says('There are four cards here with a run and a pair.') === 'true' && says('There are four cards here with a flush.') === 'false', 'it knows a run from a flush');
ok(says('What you keep has a run and a pair, and comes to about 3.0 points once the starter is turned.') === 'false', 'a wrong average is caught');
ok(says('In your crib those two are worth about 4.6.') === 'true' && says('In their crib those two are worth about 4.6.') === 'false', 'and the wrong crib');
ok(says('Keep the fives, they are lucky.') === '', 'words nobody has taught it to check are not let through');
const nudge = text => board.mark('throwNudge', { title: 'What to look for', text }, m);
ok(nudge('There are four cards here with a run and a pair. Throw the kings.').secret === 'names the card', 'a first hint that names the cards is caught');
ok(nudge('Which four cards give you the best chance from there?').specific && board.plain('Your expected value is higher.') && !board.plain('Keep the run.'), 'so are words that say nothing, and words a beginner has not met');

// The set, and the score
const all = require('./hands.json');
ok(Object.values(all).every(h => Object.values(h).every(l => l.length === 50)) && new Set(Object.values(all).flatMap(h => Object.values(h).flat().map(x => JSON.stringify(x)))).size === 400, '400 different moments, 50 of each kind in each half');
const { heard, totals } = board.score(), was = JSON.parse(fs.readFileSync(path.join(__dirname, 'scoreboard.json'), 'utf8')), down = board.worse(totals, was);
ok(!down.length, `nothing below the saved score${down.length ? `: ${down.join('; ')}` : ''}`);
const untrue = heard.practice.filter(h => h.wrong.true);
ok(!untrue.length, `every word about the practice hands is true${untrue.length ? `: ${untrue[0].id} ${untrue[0].wrong.true}` : ''}`);
const first = heard.practice.filter(h => h.kind === 'cardNudge').map(h => h.said.text), ways = new Set(first.map(t => t.replace(/\d+/g, '#')));
ok(ways.size > 8, `the first hint about a card fits the cards: ${ways.size} different ones`);

console.log(failed ? `\n${failed} FAILED` : '\nALL TESTS PASSED');
process.exit(failed ? 1 : 0);
