// Tests for mahjong's coach. Run:  node test/coach.test.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
eval(['js/tiles', 'js/hand', 'mahjong/js/think', 'js/coach'].map(f => fs.readFileSync(path.join(root, `${f}.js`), 'utf8')).join('\n') +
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
const broke = coach.review(top, 'm2', nearly, leftFor(nearly));
assert(broke.kind === 'costly' && /broke up a finished set/.test(broke.text) && /one tile from winning/.test(broke.text), 'says so when you break a set');
assert(coach.review(top, top[1].tile, nearly, leftFor(nearly)) === null, 'says nothing between two equal discards');
const early = T('m2 m3 m7 m8 p2 p3 p7 s4 s5 s9 wE wN dW dG');
assert(['wE', 'wN', 'dW', 'dG', 's9', 'p7'].every(t => coach.review(judge(early), t, early, leftFor(early))?.kind !== 'good'), 'no praise for throwing a lone tile');
const flush = T('m1 m2 m4 m5 m7 m8 m9 m9 m3 dR dR p5 p6 wE');
assert(coach.review(judge(flush), 'p5', flush, leftFor(flush))?.kind !== 'costly', 'no scolding when you may be collecting one suit');
assert(/finished set/.test(coach.describe(nearly, 0)) && !/North|9 of/.test(coach.describe(nearly, 0)), 'describes the hand without naming a tile');
assert(!/North/.test(coach.nudge(judge(early), early, leftFor(early))), 'the first hint names no tile');
assert(coach.claimAdvice(T('dR dR m1 m2 m3 p4 p5 p6 s1 s5 s9 wN wS'), 'dR', () => 2, 'E').includes('also scores'), 'values a set of dragons');

// Danger: the same hand, with nobody near winning and then with somebody close
const mei = { name: 'Mei', melds: ['s2', 's7', 'dG'], discards: T('wN p1 m9 dW m5 p9 wW wS m1 p2'), wind: 'S' }, quietly = { name: 'Kenji', melds: [], discards: T('wN p1 m9'), wind: 'W' };
const torn = T('m5 p2 p3 p4 p6 p7 p8 s4 s5 s6 s8 p5 p5 s8'), leftTorn = t => Math.max(0, 4 - [...torn, ...mei.discards, ...quietly.discards, 's2', 's2', 's2', 's7', 's7', 's7', 'dG', 'dG', 'dG'].filter(x => x === t).length);
const calm = coach.judge(torn, leftTorn, 'E', { turns: 6, others: [quietly] }), tense = coach.judge(torn, leftTorn, 'E', { turns: 6, others: [quietly, mei] }), risk = t => tense.find(c => c.tile === t).risk;
assert(risk('m5').chance < .02 && risk('s5').chance > .04 && risk('s5').who === 1, 'a tile they have thrown is safe, a middle tile is not, and it knows who to watch');
assert(calm[0].tile === 'm5' && tense[0].tile === 'm5', 'throws the safe tile that does nothing for you');
const bold = coach.review(tense, 's5', torn, leftTorn, { wind: 'E', others: [quietly, mei] });
assert(bold && bold.kind === 'costly', 'speaks up about a dangerous discard');

// Bigger hands: ten tiles of one suit and three strays
const suit = T('m1 m2 m4 m5 m7 m9 m9 dR dR wE p2 p6 s4 s8');
assert(['p2', 'p6', 's4', 's8'].includes(judge(suit)[0].tile) && judge(suit)[0].plan === 'half', 'keeps one suit together when the hand is far from ready');
assert(coach.review(judge(suit), 'p2', suit, leftFor(suit))?.kind !== 'costly', 'and does not mind which stray tile goes');

// How much it says: the choice, and what was chosen before December 2026
const from = saved => { const kept = { 'ts-mj-coach': JSON.stringify(saved) }; return new Function('localStorage', `${['js/tiles', 'js/hand', 'mahjong/js/think', 'js/coach'].map(f => fs.readFileSync(path.join(root, `${f}.js`), 'utf8')).join('\n')}; return coach;`)({ getItem: k => kept[k] || null, setItem: (k, v) => { kept[k] = v; } }).prefs.coach; };
assert(from(null) === 'comments' && from({ help: 'guided' }) === 'comments' && from({ help: 'quiet' }) === 'comments', 'it comments unless told otherwise, as it always did');
assert(from({ help: 'off' }) === 'off' && from({ coach: 'quiet' }) === 'quiet' && from({ coach: 'off' }) === 'off', 'and a choice is kept');

// How often it speaks, for a player who throws by rough habit
let turns = 0, costly = 0, good = 0, slow = 0;
for (let g = 0; g < 14; g++) {
  const wall = shuffle(buildTileSet()), hand = wall.splice(0, 13);
  for (let i = 0; i < 16; i++) {
    hand.push(wall.shift());
    if (isWinningHand(hand)) break;
    const t0 = Date.now(), choices = judge(hand);
    slow = Math.max(slow, Date.now() - t0);
    const t = bestDiscard(hand), r = coach.review(choices, t, hand, leftFor(hand));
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
