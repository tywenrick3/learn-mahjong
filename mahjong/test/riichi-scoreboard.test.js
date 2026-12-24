// The riichi scoreboard catches what it should, and the coach keeps its score.  node mahjong/test/riichi-scoreboard.test.js
// It runs in three parts at once, as new rounds take a while to play.
const { fork } = require('child_process'), fs = require('fs'), path = require('path');
const claims = require('./riichi-claims.js'), moments = require('./make-riichi-hands.js'), { score, hear, mark, worse, plain, table, guide, tileName } = require('./riichi-scoreboard.js'), { players, yaku } = require('./riichi-table.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const part = process.argv[2];

if (part) { // rounds in neither half: next to nothing untrue, the counting right, and praise earned
  const fresh = { hints: [], mistakes: [], offers: [] }, from = 5e5 + 1000 * part;
  for (let g = from; g < from + 200; g++) { const m = moments(g); for (const k in fresh) if (m[k]) fresh[k].push(m[k]); }
  const heard = hear(guide, fresh), lies = heard.filter(x => x.wrong.true || x.wrong.secret || x.wrong.plain), vague = heard.filter(x => x.wrong.specific).length;
  let praised = 0, silent = 0;
  for (const x of fresh.hints) {
    const { v, may } = table(x), l = guide.judge(v, may.barred), said = guide.review(v, l, l[0].tile, may.riichi.includes(l[0].tile), may), m = claims.moment(x, l[0].tile);
    assert(l[0].away === claims.step(m, m.t), 'the coach and the checker count the same distance');
    if (!said) { silent++; continue; }
    praised++;
    const w = mark('praise', said.text, claims.moment({ ...x, tile: l[0].tile }, l[0].tile));
    assert(said.kind === 'good' && !Object.keys(w).length, `praise: ${JSON.stringify(w)} ${said.text} ${x.hand}`);
  }
  process.send({ failures, heard: heard.length, lies: lies.map(x => `${JSON.stringify(x.wrong)} ${x.x.hand}`), vague, praised, silent });
  process.disconnect();
  return;
}

// true and untrue, on hands small enough to check by eye
const row = (hand, more = {}) => ({ hand, melds: [], wind: 'S', round: 'E', big: false, signs: 'm8', wall: 40, points: 25000, thrown: '', barred: '', riichi: '', ...more,
  others: [{ name: 'Mei', thrown: 'm9 p4 wN', passed: 's2', melds: [], riichi: 1, big: false, wind: 'W' }, { name: 'Kenji', thrown: 'wN', passed: '', melds: ['pon 0 p2 p2 p2'], riichi: 0, big: false, wind: 'N' }, { name: 'Hana', thrown: 'p2', passed: '', melds: [], riichi: 0, big: true, wind: 'E' }] });
const READY = row('m2 m3 m4 p4 p5 p6 s2 s3 s4 dR dR p8 p9 wN', { riichi: 'wN' }), EARLY = row('m2 m3 m5 m9 p1 p7 p8 s4 s5 s9 wS wN dW dR');
const says = (x, best, text) => claims.read(text, claims.moment(x, best)).every(y => y.ok);
for (const [x, best, text, want] of [
  [READY, 'wN', 'It leaves you one tile from winning, and four tiles you haven’t seen would finish the hand.', true], [READY, 'wN', 'It leaves you one tile from winning, and three tiles you haven’t seen would finish the hand.', false],
  [READY, 'wN', 'The hand has no other pattern yet, and riichi gives it one.', true], [READY, 'wN', 'Riichi adds 1 han, for a bet of 1,000 points.', false],
  [{ ...READY, thrown: 'p7' }, 'wN', 'You have thrown 7 of Dots, so you can only win by drawing.', true], [READY, 'wN', 'You have thrown 7 of Dots, so you can only win by drawing.', false],
  [EARLY, 'm9', 'Mei has already thrown 9 of Characters, so they can’t win on yours.', true], [EARLY, 's9', 'Mei has already thrown 9 of Bamboo, so they can’t win on yours.', false],
  [EARLY, 'm9', 'It is a dora.', false], [{ ...EARLY, tile: 'm9' }, 'wN', 'That was a dora, worth 1 han in a finished hand.', true], [{ ...EARLY, tile: 's9' }, 'wN', 'That was a dora, worth 1 han in a finished hand.', false],
  [EARLY, 'wN', 'A set of South Wind would be a pattern, and a set of this would not.', true], [{ ...EARLY, wind: 'W' }, 'wN', 'A set of South Wind would be a pattern, and a set of this would not.', false],
  [EARLY, 'wN', 'Kenji has declared riichi.', false], [EARLY, 'p1', 'Mei has declared riichi. 1 of Dots is less likely to be the tile they need, because most waits for it would also win on 4 of Dots.', true], [EARLY, 'p8', 'Mei has declared riichi. 8 of Dots is less likely to be the tile they need, because most waits for it would also win on 5 of Dots.', false],
  [row('m2 m2 m5 m6 p1 p2 p3 s5 s6 s7 wN dG dW', { tile: 'm2', offer: { pon: true, kan: false, chi: [] } }), undefined, 'Take it with pon. Your pattern would be all simples: only 2s to 8s.', false],
  [row('m2 m2 m5 m6 p1 p2 p3 s5 s6 s7 wN dG dG', { tile: 'dG', offer: { pon: true, kan: false, chi: [] } }), undefined, 'Take it with pon. It brings you a step closer. A set of Green Dragon is a pattern, so any finished hand can win.', true],
]) assert(says(x, best, text) === want, `${want ? 'true' : 'untrue'}: "${text}" for ${best} of ${x.hand}`);

const bad = (text, kind = 'answer', best = 'm9') => mark(kind, text, claims.moment(EARLY, best));
assert(bad('It is a flexible shape.').true && bad('It is a flexible shape.').specific, 'words nobody can check do not pass as true');
assert(bad('Look at your 9 of Characters.', 'nudge').secret && !bad('9 of Bamboo is a dora.', 'nudge').secret, 'the tile is not named before you ask');
for (const t of ['It is an isolated terminal.', 'You are in tenpai.', 'You are furiten.', 'Well done!', 'It undefined.', `It ${'really '.repeat(27)}helps.`, '']) assert(plain(t), `not plain: "${t.slice(0, 40)}"`);

const sets = require('./riichi-hands.json'), now = score(), all = [...now.heard.practice, ...now.heard.kept], unknown = all.filter(x => /can't check/.test(x.wrong.true || ''));
assert(unknown.length < all.length * .01, `sentences without a check: ${[...new Set(unknown.map(x => x.wrong.true))].slice(0, 5).join(' ')}`);
assert(JSON.stringify(score().totals) === JSON.stringify(now.totals), 'the same score every time');
// every tile nobody has shown is counted: the checker works it out from the table, the player counted as they went
for (const x of [...sets.practice.hints, ...sets.kept.offers]) assert(claims.moment(x).left.join('') === x.left, 'the tiles still unseen are the same either way');
// a coach that is worse in one way loses points in that way
const but = change => ({ ...guide, ...change }), low = (c, kind, test, most) => { const t = score(c).totals; for (const h of ['practice', 'kept']) assert(t[h][kind][test] <= most, `${kind} ${test} should fall, is ${t[h][kind][test]}`); assert(worse(t, now.totals).length, 'and it is reported'); };
low(but({ reason: () => 'Every other East Wind is already showing, so yours can never become a pair.' }), 'answer', 'true', 5);
low(but({ reason: () => 'The rest of your hand works better without it.' }), 'answer', 'specific', 0);
low(but({ nudge: (v, l) => `Look at your ${tileName(l[0].tile)}.` }), 'nudge', 'secret', 0);
low(but({ review: () => null }), 'comment', 'specific', 0);
low(but({ advise: (...a) => `${guide.advise(...a)} Mind your ukeire.` }), 'offer', 'plain', 0);
const saved = path.join(__dirname, 'riichi-scoreboard.json');
if (fs.existsSync(saved)) { const l = worse(now.totals, JSON.parse(fs.readFileSync(saved, 'utf8'))); assert(!l.length, `below the saved score: ${l.join('; ')}`); }
assert(sets.practice.hints.every(x => !sets.kept.hints.some(y => y.hand === x.hand)), 'the kept hands are not in the practice half');

Promise.all([1, 2, 3].map(n => new Promise(done => fork(__filename, [String(n)]).on('message', done).on('exit', code => { if (code) { failures++; done(null); } })))).then(l => {
  const sum = k => l.reduce((n, x) => n + x[k], 0), lies = l.flatMap(x => x.lies), heard = sum('heard');
  failures += sum('failures');
  assert(lies.length <= heard * .004, `${lies.length} of ${heard} untrue, telling or hard to read: ${lies.slice(0, 4).join(' | ')}`);
  assert(sum('vague') < heard * .03, `says little ${sum('vague')} times of ${heard}`);
  assert(sum('praised') > 2 && sum('praised') < sum('silent') * .2, `it praised ${sum('praised')} times`);
  console.log(`${heard} new sets of words: ${lies.length} wrong, ${(sum('vague') / heard * 100).toFixed(1)}% say little; praised ${sum('praised')} times, quiet ${sum('silent')}`);
  for (const x of lies.slice(0, 12)) if (process.argv.includes('--show') || lies.length > heard * .004) console.log(x);
  console.log(failures ? `${failures} failures` : 'ALL TESTS PASSED');
  process.exit(failures ? 1 : 0);
});
