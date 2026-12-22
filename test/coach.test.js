// Tests for mahjong's coach. Run:  node test/coach.test.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
eval(['tiles', 'hand', 'coach'].map(f => fs.readFileSync(path.join(root, `js/${f}.js`), 'utf8')).join('\n') +
  ';Object.assign(globalThis, { coach, waitsFor, isWinningHand, buildTileSet, shuffle, countTiles, bestDiscard, isTileId });');
let failures = 0;
const assert = (ok, msg) => { if (!ok) failures++; console.log(ok ? 'ok:' : 'FAILED:', msg); };
const T = s => s.split(' '), leftFor = hand => t => 4 - (countTiles(hand)[t] || 0);
const judge = (hand, wind = 'E') => coach.judge(hand, leftFor(hand), wind);

assert(coach.read(T('m1 m2 m3 p4 p5 p6 s7 s8 s9 dR dR dR p9')).away === 0, 'one tile from winning is ready');
assert(coach.read(T('m1 m2 m3 p4 p5 p6 s7 s8 s9 dR dR dR p9 p9')).away === -1, 'a finished hand is past ready');
assert(coach.read(T('m1 m4 m7 p1 p4 p7 s1 s4 s7 wE wS wW wN')).away === 8, 'nothing connected is eight steps away');
assert(coach.read(T('m1 m2 m3 p9')).away === 0, 'works with called sets');

// It must agree with the game's own win check on any hand
let wrong = 0, ready = 0;
for (let i = 0; i < 400; i++) {
  const wall = shuffle(buildTileSet().filter(t => i % 2 || t[0] === 'm' || t === 'wE' || t === 'dR')), hand = wall.slice(0, [4, 7, 10, 13][i % 4]);
  const waits = waitsFor(hand).filter(t => countTiles(hand)[t] !== 4), away = coach.read(hand).away;
  if (waits.length) ready++;
  if (waits.length ? away !== 0 : away === 0 && !waitsFor(hand).length && !Object.values(countTiles(hand)).includes(4)) wrong++;
  if ((coach.read([...hand, wall[20]]).away === -1) !== isWinningHand([...hand, wall[20]])) wrong++;
}
assert(!wrong && ready > 20, `agrees with the win check on 400 random hands, ${ready} of them ready (${wrong} wrong)`);

const nearly = T('m1 m2 m3 p4 p5 p6 s7 s8 s9 dR dR dR p9 wN');
const top = judge(nearly);
assert(top[0].away === 0 && ['p9', 'wN'].includes(top[0].tile), 'finds the discard that leaves you ready');
const broke = coach.review(top, 'm2', nearly);
assert(broke.kind === 'costly' && /broke up a finished set/.test(broke.text) && /one tile from winning/.test(broke.text), 'says so when you break a set');
assert(coach.review(top, top[1].tile, nearly) === null, 'says nothing between two equal discards');
const early = T('m2 m3 m7 m8 p2 p3 p7 s4 s5 s9 wE wN dW dG');
assert(['wE', 'wN', 'dW', 'dG', 's9', 'p7'].every(t => coach.review(judge(early), t, early)?.kind !== 'good'), 'no praise for throwing a lone tile');
const flush = T('m1 m2 m4 m5 m7 m8 m9 m9 m3 dR dR p5 p6 wE');
assert(coach.review(judge(flush), 'p5', flush) === null, 'no scolding when you may be collecting one suit');
assert(/finished set/.test(coach.describe(nearly, 0)) && !/North|9 of/.test(coach.describe(nearly, 0)), 'describes the hand without naming a tile');
assert(!/North/.test(coach.nudge(judge(early), early)), 'the first hint names no tile');
assert(coach.claimAdvice(T('dR dR m1 m2 m3 p4 p5 p6 s1 s5 s9 wN wS'), 'dR', () => 3, 'E', 0).includes('also scores'), 'values a set of dragons');

// Help fades in the guided round, and only then
coach.setHelp('guided');
assert(coach.opening() === 3, 'a guided round starts by showing the move');
for (let i = 0; i < 4; i++) coach.learned(3, true);
assert(coach.opening() === 2, 'then it offers three to choose from');
coach.learned(2, true); coach.learned(2, false); coach.learned(2, true); coach.learned(3, true); coach.learned(2, true);
assert(coach.prefs.help === 'guided', 'a miss, or asking for the answer, does not count as finding it');
assert(coach.learned(2, true) === true && coach.prefs.help === 'quiet' && coach.opening() === 0, 'three found in a row and it goes quiet');

// How often it speaks, for a player who throws by rough habit
let turns = 0, costly = 0, good = 0, slow = 0;
for (let g = 0; g < 14; g++) {
  const wall = shuffle(buildTileSet()), hand = wall.splice(0, 13);
  for (let i = 0; i < 16; i++) {
    hand.push(wall.shift());
    if (isWinningHand(hand)) break;
    const t0 = Date.now(), choices = judge(hand);
    slow = Math.max(slow, Date.now() - t0);
    const t = bestDiscard(hand), r = coach.review(choices, t, hand);
    turns++;
    if (r) r.kind === 'good' ? good++ : costly++;
    hand.splice(hand.indexOf(t), 1);
  }
}
console.log(`spoke on ${costly + good} of ${turns} discards (${costly} costly, ${good} good); slowest judgement ${slow} ms`);
assert((costly + good) / turns < .4, 'quiet on most turns');
assert(slow < 400, 'judges fast enough not to be felt');
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
