// What the coach and the table say about cards taken.  node hanafuda/test/talk.test.js
const H = global.hana = require('../js/rules.js'), C = global.coach = require('../js/coach.js');
global.document = { querySelector: () => null };
const FLOWERS = ['pine', 'plum', 'cherry', 'wisteria', 'iris', 'peony', 'bush clover', 'pampas grass', 'chrysanthemum', 'maple', 'willow', 'paulownia'];
global.draw = { FLOWERS, month: H.month, name: c => H.kind(c) === 'p' ? `a plain ${FLOWERS[H.month(c)]}` : `card ${c}`, SETS: { five: 'Five brights', four: 'Four brights', rainy: 'Four brights with the rain man', three: 'Three brights', moon: 'Moon viewing', flower: 'Cherry viewing', animals: 'Animals' } };
const talk = require('../js/talk.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const plain = H.ALL.filter(c => H.month(c) === 8 && H.kind(c) === 'p');
assert(talk.turn('You', { took: plain }) === 'You took two plain chrysanthemum cards.', talk.turn('You', { took: plain }));
assert(talk.turn('You', { took: [plain[0], 33] }) === 'You took a plain chrysanthemum and card 33.', 'one plain card keeps its name');

const willow = H.ALL.filter(c => H.month(c) === 10 && c !== 40), dry = H.DRY;
const v = (mine, hand, field) => ({ me: 0, phase: 'play', viewing: true, taken: [mine, []], hands: [[hand], [null]], field, left: 10, round: 1, rounds: 3, scores: [0, 0], dealer: 0 });
const said = talk.why(v(dry.slice(0, 3), willow[0], [40]), { type: 'play', card: willow[0] });
assert(/completes a set: four brights with the rain man/.test(said), `the rain man after three brights: ${said}`);
assert(/completes a set: five brights/.test(talk.why(v(dry, willow[0], [40]), { type: 'play', card: willow[0] })), 'and after four');
const animals = H.ANIMALS.slice(0, 5), more = H.ANIMALS[6], mate = H.ALL.find(c => H.month(c) === H.month(more) && H.kind(c) === 'p');
assert(!/completes/.test(talk.why(v(animals, mate, [more]), { type: 'play', card: mate })), 'a sixth animal completes nothing new');
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
