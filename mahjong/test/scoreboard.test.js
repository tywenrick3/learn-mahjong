// The mahjong scoreboard catches what it should.  node mahjong/test/scoreboard.test.js
const fs = require('fs'), path = require('path'), claims = require('./claims.js'), moments = require('./make-hands.js'), { score, mark, worse, plain, table, coach, tileName } = require('./scoreboard.js');
const sets = require('./hands.json'), saved = path.join(__dirname, 'scoreboard.json'), { away, IDS } = claims;
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };

// The count everything rests on, proved from the rules: a finished hand is four sets and a pair, and
// a hand is n away when the best tile to draw, and then the best to throw, leaves it n - 1 away
const plus = (c, t, n) => { const d = [...c]; d[t] += n; return d; };
const done = c => { const whole = d => { const t = d.findIndex(n => n); if (t < 0) return true; return (d[t] > 2 && whole(plus(d, t, -3))) || (t < 27 && t % 9 < 7 && d[t + 1] > 0 && d[t + 2] > 0 && whole(plus(plus(plus(d, t, -1), t + 1, -1), t + 2, -1))); }; return c.some((n, t) => n > 1 && whole(plus(c, t, -2))); };
let r = 7, looked = 0, wrong = 0;
const random = () => (r = r * 48271 % 2147483647) / 2147483647;
for (let g = 0; g < 120; g++) {
  const sets = 1 + g % 4, kinds = [9, 14, 20, 34][g >> 2 & 3], c = new Array(34).fill(0); // fewer kinds of tile, readier hands
  for (let n = 0; n < sets * 3 + 1;) { const t = Math.floor(random() * kinds); if (c[t] < 4) { c[t]++; n++; } }
  const n = away(c, sets), draws = IDS.map((_, t) => t).filter(t => c[t] < 4);
  const next = Math.min(...draws.map(t => { const d = plus(c, t, 1); return done(d) ? -1 : Math.min(...IDS.map((_, x) => d[x] ? away(plus(d, x, -1), sets) : 99)); }));
  looked++;
  if (next !== n - 1 && !(n === 0 && !draws.some(t => done(plus(c, t, 1))) && c.includes(4))) wrong++; // waiting for a fifth copy, which there isn't
}
assert(looked === 120 && !wrong, `the distance to winning follows from the rules (${wrong} wrong of ${looked})`);

// true and untrue, on hands small enough to check by eye
const row = (hand, more = {}) => ({ hand, melds: '', wind: 'E', turns: 10, others: [{ melds: 'p2 s8 dG', discards: 'm9 wN', wind: 'S' }, { melds: '', discards: '', wind: 'W' }, { melds: '', discards: '', wind: 'N' }], ...more });
const READY = row('m1 m2 m3 p4 p5 p6 s2 s3 s4 dR dR dR m9 wN'), EARLY = row('m2 m3 m5 m9 p1 p2 p8 s4 s5 s9 wW wN dW dR');
const at = (x, best) => claims.moment(x, best && IDS.indexOf(best)), truth = (x, best, text) => claims.read(text, at(x, best)).map(y => y.ok).join();
for (const [x, best, text, want] of [
  [READY, 'wN', 'It leaves you one tile from winning, and two tiles you haven’t seen would finish the hand.', true], [READY, 'wN', 'It leaves you one tile from winning, and three tiles you haven’t seen would finish the hand.', false], [READY, 'm2', 'It leaves you one tile from winning.', false],
  [EARLY, 'm9', 'You hold nothing within two numbers of it, so it needs two more tiles to make any set.', true], [EARLY, 'm3', 'You hold nothing within two numbers of it, so it needs two more tiles to make any set.', false],
  [EARLY, 'm9', 'A 9 fits one sequence, and your 8 of Dots fits two.', true], [EARLY, 'm9', 'A 9 fits two sequences, and your 8 of Dots fits three.', false],
  [EARLY, 'wW', 'A set of Red Dragon would score a han for you, and a set of this would not.', true], [{ ...EARLY, wind: 'W' }, 'wW', 'A set of Red Dragon would score a han for you, and a set of this would not.', false],
  [EARLY, 'wN', 'Fewer are left to match it than for your West Wind.', true], [EARLY, 'wW', 'Fewer are left to match it than for your North Wind.', false],
  [EARLY, 'm9', 'Mei has already thrown 9 of Characters, so it is unlikely to be the tile they need.', true], [EARLY, 's9', 'Mei has already thrown 9 of Bamboo, so it is unlikely to be the tile they need.', false],
  [{ ...READY, tile: 'm2' }, 'wN', 'That broke up a finished set.', true], [{ ...READY, tile: 'm9' }, 'wN', 'That broke up a finished set.', false],
  [{ ...READY, tile: 'm2' }, 'wN', 'Another discard would have left you one tile from winning.', true], [{ ...READY, tile: 'm9' }, 'wN', 'Another discard would have left you one tile from winning.', false],
  [EARLY, 'wN', 'Your hand leans toward Dots.', false], [row('m1 m2 m4 m5 m7 m9 m9 dR dR wE p2 p6 s4 s8'), 'p2', 'Your hand leans toward Characters.', true],
  [row('m2 m2 m5 m6 p1 p2 p3 s5 s6 s7 wN dG dW', { tile: 'm2' }), undefined, 'Take it: it brings you a step closer.', true], [row('m1 m2 m3 p1 p2 p3 s5 s6 s7 m8 m8 wN wN', { tile: 'wN' }), undefined, 'Take it: it brings you a step closer.', false],
]) assert(truth(x, best, text) === String(want), `${want ? 'true' : 'untrue'}: "${text}" for ${best} of ${x.hand}, said ${truth(x, best, text)}`);

// what is not specific, not secret, not plain, or not known
const says = (x, best, text, kind = 'answer') => mark(kind, text, at(x, best));
assert(says(EARLY, 'm9', 'The rest of your hand works better without it.').specific, 'vague words are vague');
assert(says(EARLY, 'm9', 'It is a flexible shape.').true && says(EARLY, 'm9', 'It is a flexible shape.').specific, 'words nobody can check do not pass as true');
assert(says(EARLY, 'm9', 'Look at your 9 of Characters.', 'nudge').secret && says({ ...EARLY, tile: 'm3' }, 'm9', 'Discarding 9 of Characters would have kept you a step closer to winning.', 'comment').secret, 'the tile is not named before you ask');
assert(says(READY, 'wN', 'Look at your single winds and dragons. They can’t join a sequence.', 'nudge').secret && !says(EARLY, 'wN', 'Look at your single winds and dragons. They can’t join a sequence.', 'nudge').secret, 'a hint that leaves one tile is an answer');
for (const t of ['It is an isolated terminal.', 'You are in tenpai.', 'Well done!', 'It undefined.', `It ${'really '.repeat(26)}helps.`, '']) assert(plain(t), `not plain: "${t.slice(0, 40)}"`);

// everything the coach says now is a sentence the scoreboard knows, and the score never wanders
const now = score(), all = [...now.heard.practice, ...now.heard.kept], unknown = all.filter(x => /can't check/.test(x.wrong.true || ''));
assert(all.length === 800, `800 sets of words, not ${all.length}`);
assert(!unknown.length, `sentences without a check: ${[...new Set(unknown.map(x => x.wrong.true))].slice(0, 5).join(' ')}`);
assert(JSON.stringify(score().totals) === JSON.stringify(now.totals), 'the same score every time');

// a coach that is worse in one way loses points in that way
const but = change => ({ ...coach, ...change }), low = (c, kind, test, most) => { const t = score(c).totals; for (const h of ['practice', 'kept']) assert(t[h][kind][test] <= most, `${kind} ${test} should fall, is ${t[h][kind][test]}`); assert(worse(t, now.totals).length > 0, 'and the comparison notices'); };
low(but({ reason: () => 'Every other East Wind is already showing, so yours can never become a pair.' }), 'answer', 'true', 5);
low(but({ reason: () => 'The rest of your hand works better without it.' }), 'answer', 'specific', 0);
low(but({ nudge: l => `Look at your ${tileName(l[0].tile)}.` }), 'nudge', 'secret', 0);
low(but({ review: () => null }), 'comment', 'specific', 0);
low(but({ claimAdvice: (...a) => `${coach.claimAdvice(...a)} Mind your ukeire.` }), 'offer', 'plain', 0);

// 700 rounds that are in neither half: next to nothing untrue, praise included
const fresh = { hints: [], mistakes: [], offers: [] };
for (let g = 5e5; g < 5e5 + 700; g++) { const m = moments(g); for (const k in fresh) if (m[k]) fresh[k].push(m[k]); }
const heard = score(undefined, { practice: fresh, kept: sets.kept }).heard.practice, lies = heard.filter(x => x.wrong.true || x.wrong.secret || x.wrong.plain), vague = heard.filter(x => x.wrong.specific).length / heard.length;
assert(lies.length <= heard.length * .002, `${lies.length} of ${heard.length} untrue, telling or hard to read: ${lies.slice(0, 2).map(x => `${JSON.stringify(x.wrong)} ${x.x.hand}`).join(' | ')}`);
assert(vague < .03, `says little ${(vague * 100).toFixed(1)}% of the time`);
let praised = 0;
for (const x of fresh.hints) {
  const t = table(x), l = coach.judge(t.hand, t.left, t.wind, t.around), said = coach.review(l, l[0].tile, t.hand, t.left, t.around);
  if (!said) continue;
  praised++;
  const w = mark('praise', said.text, claims.moment({ ...x, tile: l[0].tile }, IDS.indexOf(l[0].tile)));
  assert(said.kind === 'good' && !Object.keys(w).length, `praise: ${JSON.stringify(w)} ${said.text} ${x.hand}`);
}
assert(praised > 5, `it praised only ${praised} times`);

// the coach on the site has not slipped below the saved score
if (fs.existsSync(saved)) { const l = worse(now.totals, JSON.parse(fs.readFileSync(saved, 'utf8'))); assert(!l.length, `below the saved score: ${l.join('; ')}`); }
assert(sets.practice.hints.every(x => !sets.kept.hints.some(y => y.hand === x.hand)), 'the kept hands are not in the practice half');
console.log(`${heard.length} new sets of words: ${lies.length} wrong, ${(vague * 100).toFixed(1)}% say little; praised ${praised} times`);
console.log(failures ? `${failures} failures` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
