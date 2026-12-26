// Coach tests. Run from the project folder:  node backgammon/test/coach.test.js [seed]
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const R = require('../js/rules.js');
const { coach } = require('../js/coach.js');

let failures = 0;
function assert(cond, msg) {
  if (!cond) failures++;
  console.log(cond ? 'ok:' : 'FAIL:', msg);
}
// Build a position from { point: count }
const P = o => { const p = Array(26).fill(0); for (const k in o) p[k] = o[k]; return p; };
const start = R.START_POSITION;
const play = (p, ...steps) => steps.reduce((q, [from, to]) => R.applyStep(q, { from, to }), p);
const said = (p, ...steps) => coach.explain(p, play(p, ...steps));
let seed = Number(process.argv[2]) || 1;
const random = () => { // small repeatable generator, so a failure can be replayed
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const die = () => 1 + Math.floor(random() * 6);

// --- Shots that can be counted by hand ---
const shots = o => coach.shots(P(o));
assert(shots({ 7: 1, 1: -1 }) === 17, '6 away, nothing blocking: 17 rolls');
assert(shots({ 2: 1, 1: -1 }) === 11, '1 away: 11 rolls');
assert(shots({ 8: 1, 1: -1 }) === 6, '7 away: 6 rolls');
assert(shots({ 13: 1, 1: -1 }) === 3, '12 away: 6-6, 4-4 and 3-3');
assert(shots({ 7: 1, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2, 1: -1 }) === 11, '6 away with every point between held: only a direct 6');
assert(shots({ 7: 2, 1: -1 }) === 0, 'two checkers together cannot be hit');
assert(shots({ 7: 1, 8: -3 }) === 0, 'a lone checker already past them cannot be hit');
assert(shots({ 3: 1, 0: -1 }) === 14, 'from the bar, 3 away: 11 direct, 2-1 and 1-1');
assert(shots({ 13: 1, 7: -1, 0: -2 }) === 2, 'two on the bar must enter first: only 6-6 and 3-3 still hit 6 away');
assert(coach.shots(start) === 0, 'no lone checkers at the start');

// --- Shots against a slow, separate count ---
// Tries every legal turn listed by rules.js (which is itself checked against wildbg).
function slowShots(pos, top = 24) {
  const them = pos.map((_, i) => -pos[25 - i]);
  let n = 0;
  for (let a = 1; a <= 6; a++) {
    for (let b = 1; b <= 6; b++) {
      if (R.legalSequences(them, a, b).some(t => t.steps.some(s => s.to > 0 && 25 - s.to <= top && pos[25 - s.to] === 1))) n++;
    }
  }
  return n;
}
function scatter() { // random checkers on random free points
  const p = P({}), put = sign => {
    for (let left = 4 + Math.floor(random() * 9); left > 0;) {
      const i = random() < .08 ? (sign > 0 ? 25 : 0) : 1 + Math.floor(random() * 24);
      if (p[i] * sign < 0) continue;
      const n = Math.min(left, 1 + Math.floor(random() * 3));
      p[i] += sign * n;
      left -= n;
    }
  };
  put(1); put(-1);
  return p;
}
let compared = 0, wrong = 0;
for (const until = Date.now() + 5000; Date.now() < until && compared < 400; compared++) {
  const p = scatter();
  if (coach.shots(p) !== slowShots(p) || coach.shots(p, 15) !== slowShots(p, 15)) { if (!wrong++) console.log('  differs at', p.join()); }
}
assert(compared >= 50 && !wrong, `${compared} random positions give the same count as the slow way`);

// --- Openings ---
for (const [roll, title, ...steps] of [
  ['3-1', 'Make your 5-point', [8, 5], [6, 5]],
  ['4-2', 'Make your 4-point', [8, 4], [6, 4]],
  ['6-1', 'Make your 7-point', [13, 7], [8, 7]],
  ['5-3', 'Make your 3-point', [8, 3], [6, 3]],
  ['6-5', 'Run a back checker', [24, 18], [18, 13]],
]) {
  const e = said(start, ...steps);
  assert(e.title === title, `opening ${roll}: ${e.title}`);
}
const nudge = (p, ...steps) => coach.hint(p, play(p, ...steps));
assert(nudge(start, [8, 5], [6, 5]).title === 'Look for a new point' && nudge(start, [24, 18], [18, 13]).title === 'Look at your back checkers', 'a hint names the idea and not the move');
const f31 = coach.features(start, play(start, [8, 5], [6, 5]));
assert(f31.pointsMade.join() === '5' && !f31.pointsBroken.length && f31.shotsAfter === 0, '3-1 makes one point, breaks none, risks nothing');
assert(said(start, [13, 7], [8, 7]).text.includes('three points in a row'), '6-1 mentions the three points in a row');

// --- Hitting, the bar, racing and bearing off ---
const hitting = P({ 8: 1, 6: 2, 5: -1, 1: -1 });
assert(said(hitting, [8, 5]).title === 'Hit a lone checker', 'a hit comes first');
assert(said(hitting, [8, 5], [6, 5]).title === 'Hit and make your 5-point', 'a hit that also makes a point says both');
const direct = said(P({ 8: 2, 1: -2 }), [8, 7], [8, 2]);
assert(/The risk: \d+ of 36 rolls can hit you\.$/.test(direct.text), `a direct shot is admitted: ${direct.text}`);
assert(said(P({ 25: 1, 6: 3, 22: -2, 1: -2 }), [25, 23]).title === 'Enter from the bar', 'entering from the bar');
const race = P({ 8: 1, 6: 3, 4: 2, 20: -5 });
assert(said(race, [8, 6]).title === 'Bring a checker home' && said(race, [8, 6]).text.startsWith('All your checkers are home'), 'the last checker comes home');
assert(coach.features(race, play(race, [8, 6])).race && !/risk|hit/.test(said(race, [8, 6]).text), 'a pure race has no risk to report');
const home = P({ 6: 1, 5: 1, 4: 1, 20: -5 });
assert(said(home, [6, 0], [5, 0]).title === 'Take two checkers off', 'bearing off two');
assert(said(P({ 2: 1, 1: 1, 20: -5 }), [2, 0], [1, 0]).text.includes('wins the game'), 'the last checkers win the game');
assert(coach.explain(start, start).title === 'No legal move', 'a lost turn says so');

// --- Review ---
const best = play(start, [8, 5], [6, 5]), worse = play(start, [13, 10], [6, 5]);
const grades = [0.019, 0.02, 0.05, 0.1].map(l => coach.compare(start, best, worse, l).grade);
assert(grades.join() === 'best,fine,mistake,blunder', 'grades follow the thresholds');
assert(coach.compare(start, best, best, 0.5).grade === 'best', 'the same position is always best');
const review = coach.compare(start, best, worse, 0.2).text;
assert(/your 5-point/.test(review) && /of 36 rolls/.test(review), `review: ${review}`);

// --- Random legal moves: every claim matches the board ---
const NUMBERS = { a: 1, two: 2, three: 3, four: 4 };
let moves = 0, bad = 0, slowest = 0;
const wrongClaims = (before, after, { title, text }) => {
  const out = [], all = `${title} ${text}`;
  const point = m => Number(m[2]);
  const hits = before[0] - after[0];
  if (!title || !text) out.push('empty');
  if (/undefined|NaN|null|!|\u2014|blot|\[object/.test(all)) out.push('bad wording');
  if (text.split(/\.(?: |$)/).filter(Boolean).length > 2) out.push('too long');
  if (/\bHit\b/.test(title) !== hits > 0) out.push('hit');
  const gone = text.match(/Their checker on (your|the) (\d+)-point/);
  if (gone && !(before[point(gone)] === -1 && after[point(gone)] >= 0)) out.push('hit place');
  for (const m of all.matchAll(/(?:[Mm]akes?|and) (your|the) (\d+)-point/g)) {
    if (!(before[point(m)] < 2 && after[point(m)] >= 2)) out.push('point made');
  }
  const lost = text.match(/give up (your|the) (\d+)-point/);
  if (lost && !(before[point(lost)] >= 2 && after[point(lost)] < 2)) out.push('point lost');
  const risk = text.match(/(\d+) of 36 rolls (?:that )?can (hit|send)/), real = coach.shots(after), costly = coach.shots(after, 15);
  if (risk && Number(risk[1]) !== costly) out.push('risk');
  if (risk && risk[2] === 'hit' && costly !== real) out.push('risk leaves out some hits');
  if (!risk && costly || !risk && real && !/Some rolls can hit you, but/.test(text)) out.push('risk not told');
  if (/Some rolls can hit you, but/.test(text) && (!real || costly)) out.push('risk played down');
  if (/[Nn]o roll can hit|none can|nobody can be hit/.test(text) && real) out.push('safe');
  if (/None of your checkers is left alone/.test(text) && after.some((n, i) => i > 0 && i < 25 && n === 1)) out.push('alone');
  const off = title.match(/^Take (?:your last )?(?:(\w+) )?checkers? off/);
  if (off && (NUMBERS[off[1]] || 1) !== R.checkersOff(after) - R.checkersOff(before)) out.push('borne off');
  const row = text.match(/hold (\w+) points in a row/);
  if (row && !Array.from({ length: 24 }, (_, i) => i + 1).some(i =>
    after.slice(i, i + ['', '', '', 'three', 'four', 'five', 'six', '7', '8'].indexOf(row[1])).every(n => n >= 2))) out.push('row');
  return out;
};
// A hint leaves the move to be found, and what it says of the board is true
const wrongHint = (before, after, { title, text }) => {
  const out = [], all = `${title} ${text}`, theirs = before.filter((n, i) => i > 0 && i < 25 && n === -1).length, f = coach.features(before, after);
  if (!title || !text || /undefined|NaN|null|!|\u2014|\[object/.test(all)) out.push('hint wording');
  if (/-point/.test(all) || /\d/.test(all.replace(/\d+ of 36 rolls|10 steps/g, ''))) out.push('hint gives the move away');
  if (/checkers (is|are) alone/.test(title) && !(theirs && title.startsWith(theirs === 1 ? 'One of' : 'Some of'))) out.push('hint alone');
  const risk = text.match(/(\d+) of 36 rolls can (hit|send)/);
  if (risk && Number(risk[1]) !== coach.shots(before, risk[2] === 'hit' ? 24 : 15)) out.push('hint risk');
  if (/have to enter/.test(title) && !before[25]) out.push('hint bar');
  if (/new point/.test(title) && !f.pointsMade.length) out.push('hint point');
  if (/pure race/.test(title) && f.contactBefore) out.push('hint race');
  if (/take checkers off/.test(title) && !f.borneOff) out.push('hint off');
  return out;
};
// The same for a review of `played` against `best`.
const wrongReview = (before, best, played, text) => {
  const out = [];
  const point = m => Number(m[2]);
  const hit = text.match(/better move (?:also )?hit their lone checker on (your|the) (\d+)-point/);
  if (hit && !(before[point(hit)] === -1 && best[point(hit)] >= 0 && played[0] === before[0])) out.push('review hit');
  const made = text.match(/better move (?:also )?made (your|the) (\d+)-point/);
  if (made && !(before[point(made)] < 2 && best[point(made)] >= 2 && played[point(made)] < 2)) out.push('review point');
  const lost = text.match(/gave up (your|the) (\d+)-point/);
  if (lost && !(before[point(lost)] >= 2 && best[point(lost)] >= 2 && played[point(lost)] < 2)) out.push('review point lost');
  const risk = text.match(/left (\d+) of 36 rolls that can (hit|send).*, and the better move left (\d+|none)/);
  if (risk && [played, best].some((p, i) => (Number(risk[i ? 3 : 1]) || 0) !== coach.shots(p, 15) || (risk[2] === 'hit' && coach.shots(p) !== coach.shots(p, 15)))) out.push('review risk');
  return out;
};
let gameShots = 0;
for (const until = Date.now() + 9000; Date.now() < until && moves < 6000;) {
  let pos = start;
  for (;;) {
    const turns = R.legalTurns(pos, die(), die());
    const next = turns[Math.floor(random() * turns.length)].position;
    const other = turns[Math.floor(random() * turns.length)].position;
    const t0 = performance.now();
    coach.shots(next);
    slowest = Math.max(slowest, performance.now() - t0);
    const problems = wrongClaims(pos, next, coach.explain(pos, next));
    problems.push(...wrongHint(pos, next, coach.hint(pos, next)));
    const c = coach.compare(pos, next, other, random() * .15);
    problems.push(...wrongReview(pos, next, other, c.text));
    const odds = coach.compare(pos, next, other, .15, [{ win: .6, win_gammon: .2, lose_gammon: .1 }, { win: .5, win_gammon: .2, lose_gammon: .1 }]).text;
    if (/no single reason/.test(c.text + odds) || odds.length < 30 && next.join() !== other.join()) problems.push('no reason given');
    if (moves % 20 === 0 && ++gameShots && coach.shots(next) !== slowShots(next)) problems.push('shot count');
    if (!c.text || !c.label || /undefined|NaN|!/.test(c.text + c.label)) problems.push('compare');
    if (problems.length && bad++ < 5) console.log('  ', problems.join(), pos.join(), '->', next.join(), coach.explain(pos, next), c);
    moves++;
    if (R.winValue(next)) break;
    pos = R.flip(next);
  }
}
assert(moves > 2000 && !bad, `${moves} random moves: every explanation and review matches the board (${gameShots} shot counts rechecked the slow way)`);
assert(slowest < 50, `shots() takes under 50 ms (slowest ${slowest.toFixed(1)} ms)`);

// --- Doubling ---
const { cube } = require('../js/cube.js');
const Q = o => { const p = Array(26).fill(0); for (const k in o) p[k] = o[k]; return p; };
const about = (win, win_gammon, position, holder = false) => { const odds = { win, win_gammon, lose_gammon: 0 }; return { odds, position, holder, stake: 1, them: 'the computer', j: cube.judge({ phase: 'contact', probabilities: odds }, position, holder ? 1 : 0) }; };
const raceAhead = Q({ 6: 5, 5: 5, 4: 3, 19: -5, 18: -5, 17: -5 });
assert(coach.offer(about(.74, 0, raceAhead)).title === 'Yes, double' && /pure race, and you are \d+ steps ahead.*still take it/.test(coach.offer(about(.74, 0, raceAhead)).text), 'doubling: ahead in a race');
assert(/give up, and then you win 1 point/.test(coach.offer(about(.9, 0, raceAhead)).text) && coach.answer(about(.9, 0, raceAhead)).title === 'Give this one up', 'doubling: far ahead');
assert(coach.offer(about(.55, 0, raceAhead)).title === 'No, not yet' && coach.offer(about(.4, 0, raceAhead)).title === 'No, not now' && coach.answer(about(.55, 0, raceAhead)).title === 'Take it', 'doubling: too early');
{ const inMatch = (win, away, stake = 1) => { const match = { away, stake, crawford: false }, a = about(win, 0, raceAhead); return { ...a, stake, match, j: cube.judge({ phase: 'race', probabilities: a.odds }, raceAhead, cube.MIDDLE, match) }; };
  const free = coach.offer(inMatch(.4, [2, 1])), take = coach.answer(inMatch(.7, [5, 5])), drop = coach.answer(inMatch(.55, [2, 1])), wait = coach.offer(inMatch(.55, [2, 5]));
  assert(free.title === 'Yes, double' && /costs you nothing/.test(free.text) && /chances in 100 of winning the match/.test(free.text), 'in a match: nothing to lose by doubling');
  assert(take.title === 'Take it' && /winning the match/.test(take.text) && /cube also becomes yours/.test(take.text) && !/cube also/.test(coach.answer(inMatch(.6, [4, 2])).text), 'in a match: take it, and the cube only when it is of use');
  assert(drop.title === 'Give this one up' && wait.title === 'No, not yet' && /winning the match/.test(wait.text), 'in a match: give up, or wait');
  for (const c of [free, take, drop, wait]) if (/undefined|NaN|  /.test(c.text)) assert(false, c.text); }
assert(coach.offer(about(.85, .6, raceAhead)).title === 'No, play on', 'doubling: so far ahead that a gammon is worth more');
const fenced = Q({ 24: 1, 7: 2, 6: 2, 5: 3, 4: 3, 13: 2, 2: 2, 0: -1, 1: -1, 19: -6, 17: -4, 12: -3 });
assert(/^They have a checker on the bar, and you hold four/.test(coach.standing(fenced, true)) && /^You have a checker on the bar, and they hold four/.test(coach.standing(R.flip(fenced), false)), 'doubling: the same fact from both sides of the board');
assert(!/bar|row/.test(coach.standing(fenced, false)), 'doubling: no reason that points the other way');
for (const [choice, at] of [['double', .55], ['wait', .8], ['take', .9], ['drop', .6]]) {
  const a = about(at, 0, raceAhead), good = { double: .74, wait: .55, take: .74, drop: .9 }[choice], b = about(good, 0, raceAhead);
  const x = coach.judged(choice, cube.cost(a.j, choice), a), y = coach.judged(choice, cube.cost(b.j, choice), b);
  assert(['mistake', 'blunder'].includes(x.grade) && x.title !== y.title && y.grade === 'best', `doubling: judges '${choice}' both ways (${x.title}; ${y.title})`);
}

// --- In the browser: classic scripts sharing one scope ---
const page = vm.createContext({});
for (const file of ['rules.js', 'coach.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', file), 'utf8'), page);
}
const inPage = vm.runInContext('coach.explain(START_POSITION, legalTurns(START_POSITION, 3, 1).find(t => t.position[5] === 2).position).title', page);
assert(inPage === 'Make your 5-point', 'loads after rules.js as a plain script');
assert(vm.runInContext('typeof R === "undefined" && typeof features === "undefined"', page), 'and adds no other names');


// The words fit what the mistake cost
{
  const back = P({ 25: 1, 24: 2, 23: 3, 6: 5, 5: 4, 1: -4, 2: -4, 3: -4 }), a = R.legalTurns(back, 6, 5).map(t => t.position), bare = { win: .02, win_gammon: 0, lose_gammon: .9 };
  const say = (one, two, loss) => coach.compare(back, a[0], a[1], loss, [{ ...bare, ...one }, { ...bare, ...two }]).text, plain = [a[0], a[1]];
  const hid = (one, two) => coach.trouble(plain[0], plain[0], plain[0], [{ ...bare, ...one }, { ...bare, ...two }]);
  const triple = say({ lose_backgammon: .36 }, { lose_backgammon: .53 }, .17);
  assert(!/nearly equal/.test(triple), `a blunder is not called nearly equal: ${triple}`);
  assert(/count three times/.test(hid({ lose_backgammon: .36 }, { lose_backgammon: .53 })), 'more triple losses are named');
  assert(/lose more gammons/.test(hid({ lose_gammon: .3 }, { lose_gammon: .5 })) && /win fewer gammons/.test(hid({ win: .5, win_gammon: .3 }, { win: .5, win_gammon: .1 })), 'and which gammons');
}
console.log(failures ? `\n${failures} FAILED` : '\nALL TESTS PASSED');
process.exit(failures ? 1 : 0);
