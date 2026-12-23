// The scoreboard catches what it should.  node chess/test/scoreboard.test.js
const fs = require('fs'), path = require('path'), C = require('../js/coach.js'), B = require('../js/board.js'), claims = require('./claims.js'), { score, mark, worse, plain } = require('./scoreboard.js');
const sets = require('./positions.json'), saved = path.join(__dirname, 'scoreboard.json');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const at = (fen, m) => claims.moment({ fen, look: { best: [{ m, score: 0 }], score: 0 } });
const says = (fen, m, text, kind = 'answer') => mark(kind, { title: '', text }, at(fen, m));
const truth = (fen, m, text) => claims.read(text, at(fen, m)).map(x => x.ok);

// true and untrue, on boards small enough to check by eye
const FREE = '4k3/8/8/3n4/4P3/8/8/4K3 w - - 0 1', GUARDED = '4k3/8/2p5/3n4/4P3/8/8/4K3 w - - 0 1', FORK = 'r3k3/8/8/1N6/8/8/5PPP/6K1 w - - 0 1';
for (const [fen, m, text, want] of [
  [FREE, 'e4d5', 'It takes a knight for nothing.', true], [GUARDED, 'e4d5', 'It takes a knight for nothing.', false], [FREE, 'e4d5', 'It takes a rook for nothing.', false],
  [GUARDED, 'e4d5', 'It wins a knight for a pawn.', true], [GUARDED, 'e4d5', 'It trades a pawn for a knight.', false],
  [FORK, 'b5c7', 'It attacks their king and rook at the same time.', true], [FORK, 'b5c7', 'It attacks their queen and rook at the same time.', false], [FORK, 'b5d6', 'It attacks their king and rook at the same time.', false],
  ['6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', 'e1e8', 'That is checkmate.', true], ['6k1/5pp1/7p/8/8/8/5PPP/4R1K1 w - - 0 1', 'e1e8', 'That is checkmate.', false],
  ['4k3/8/8/3q4/8/8/8/R3K2N w - - 0 1', 'h1g3', 'It gets your knight on h1 out of danger.', true], ['4k3/8/8/3q4/8/8/8/R3K2N w - - 0 1', 'a1a2', 'It protects your knight on h1.', false],
  [undefined, 'g1f3', 'It brings your knight into the game.', true], [undefined, 'e2e4', 'It takes space in the middle of the board.', true], [undefined, 'a2a4', 'It takes space in the middle of the board.', false],
  [undefined, 'e2e4', 'You can force checkmate from here.', false], [undefined, 'e2e4', 'There is a fair trade on the board. Would it help you?', false],
].map(x => [x[0] || B.START, ...x.slice(1)])) {
  const got = truth(fen, m, text);
  assert(got.length === 1 && got[0] === want, `${want ? 'true' : 'untrue'}: "${text}" for ${m} at ${fen}, said ${got}`);
}
assert(truth(FORK, 'b5c7', 'It attacks their king and rook at the same time and gives check.').join() === 'true,true', 'two claims in one sentence');
// a piece that can't move without giving up its king attacks nothing
assert(claims.threats(new B.Position('4r1k1/8/3p4/8/4N3/8/8/4K3 b - - 0 1'), B.wide(B.at('e4'))).length === 0, 'a pinned knight threatens nothing');
assert(claims.exchange(new B.Position('4k3/8/2p5/3n4/4P3/8/8/4K3 w - - 0 1'), B.wide(B.at('d5'))) === 2, 'a pawn for a knight is worth two');

// what is not specific, not secret, not plain, or not known
assert(says(FREE, 'e4d5', 'Your pawn has more to do there.').specific, 'vague words are vague');
assert(says(FREE, 'e4d5', 'This gives you lasting pressure.').true && says(FREE, 'e4d5', 'This gives you lasting pressure.').specific, 'words nobody can check do not pass as true');
assert(says(FORK, 'b5c7', 'Your knight belongs on c7.', 'nudge').secret && !says(FORK, 'b5c7', 'One of your pieces can attack two things at once. Try your knight.', 'nudge').secret, 'a nudge that names the square');
assert(says('7k/8/8/8/8/p7/P7/K6N w - - 0 1', 'h1g3', 'Look at your knight. Is there a better square?', 'nudge').secret === undefined && says('7k/8/8/8/8/1p6/1P5P/K7 w - - 0 1', 'a1b1', 'Look at your king. Is there a better square?', 'nudge').secret, 'a nudge to a piece with one move');
for (const t of ['It wins material.', 'It develops your knight.', 'Play Nf3 next.', 'Well done!', 'It undefined.', `It ${'really '.repeat(26)}helps.`, '']) assert(plain(t), `not plain: "${t.slice(0, 40)}"`);
assert(!plain('Their queen on d8 can take your knight on g5, and nothing protects it.'), 'plain words pass');

// every sentence the coach has now is one the scoreboard knows, and the answer is always the move
const now = score(C), all = [...now.heard.practice, ...now.heard.kept];
assert(all.length === 600, `600 sets of words, not ${all.length}`);
const unknown = all.filter(x => /can't check/.test(x.wrong.true || '') && x.wrong.plain !== 'odd text'); // odd text is the coach's slip, not a missing check
assert(!unknown.length, `sentences without a check: ${[...new Set(unknown.map(x => x.wrong.true))].slice(0, 5).join(' ')}`);
assert(!all.some(x => /title/.test(x.wrong.true || '')), 'the title is the best move');
assert(JSON.stringify(score(C).totals) === JSON.stringify(now.totals), 'the same score every time');

// coaches that are worse in one way lose points in that way
const change = (hint, judge) => ({ hint: (v, l, n) => hint(C.hint(v, l, n), n, l), judge: (...a) => judge ? judge(C.judge(...a)) : C.judge(...a) });
const low = (coach, kind, test, most) => { const t = score(coach).totals; for (const h of ['practice', 'kept']) assert(t[h][kind][test] <= most, `${kind} ${test} should fall, is ${t[h][kind][test]}`); assert(worse(t, now.totals).length > 0, 'and the comparison notices'); };
low(change((h, n) => n > 1 ? { ...h, text: 'It takes a queen for nothing.' } : h), 'answer', 'true', 5);
low(change((h, n) => n > 1 ? { ...h, text: 'It is a strong and useful move.' } : h), 'answer', 'true', 0);
low(change((h, n, l) => n > 1 ? h : { ...h, text: `Look at ${l.best[0].m.slice(2, 4)}.` }), 'nudge', 'secret', 0);
low(change((h, n) => n > 1 ? { ...h, text: `${h.text} It develops with tempo.` } : h), 'answer', 'plain', 0);
low(change(h => h, () => null), 'comment', 'specific', 0);
low(change(h => h, j => j && { ...j, text: 'It lets them have the easier game.' }), 'comment', 'specific', 0);

// the coach on the site has not slipped below the saved score
if (fs.existsSync(saved)) { const l = worse(now.totals, JSON.parse(fs.readFileSync(saved, 'utf8'))); assert(!l.length, `below the saved score: ${l.join('; ')}`); }
assert(sets.practice.hints.every(x => !sets.kept.hints.some(y => y.fen === x.fen)), 'the kept positions are not in the practice half');

console.log(failures ? `${failures} failures` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
