// The scoreboard catches what it should.  node go/test/scoreboard.test.js
const fs = require('fs'), path = require('path'), C = require('../js/coach.js'), claims = require('./claims.js'), { score, mark, worse, plain } = require('./scoreboard.js');
const sets = require('./positions.json'), saved = path.join(__dirname, 'scoreboard.json'), at = claims.at;
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };

// Boards small enough to check by eye. Black is to move, and is asked about p. Forecasts are all
// even except where given: { E5: .9 } is nine tenths sure to be black's
const own = o => { const l = Array(81).fill(0); for (const s in o) l[at(s)] = o[s]; return l; };
const look = (lead, o = {}, best) => ({ lead, own: own(o), best: best ? [{ p: at(best), lead, visits: 100 }] : [] });
const hint = (moves, p, kept = {}, left = {}, gain = 10) => claims.moment({ moves: moves.split(' ').map(s => s === '-' ? -1 : at(s)), look: look(0, {}, p), best: look(gain, kept), pass: look(0, left) }, at(p));
const slip = (moves, p, before, after, reply, lost = 6) => claims.moment({ moves: moves.split(' ').map(s => s === '-' ? -1 : at(s)), p: at(p), before: look(lost, before, 'E5'), after: look(0, after, reply) }, at('E5'));
// white's stone at A9 has one free side, A8. Black's at C1 has one too, C2
const TAKE = hint('B9 A9', 'A8'), SAVE = hint('C1 B1 G7 D1', 'C2', { C1: .8, C2: .8 }, { C1: -.8 }), CATCH = hint('E6 E5 D5 A1', 'F5', { E5: .9 }, { E5: -.5 }), APART = hint('A1 D5 A2 F5', 'E5');
const LOST = slip('E3 G7 E4 G8', 'A1', { E3: .9, E4: .9 }, { E3: -.8, E4: -.8 }), OPEN = slip('C1 B1 G7 D1', 'A9', { C1: .9 }, { C1: -.9 }, 'C2');
for (const [m, text, want] of [
  [TAKE, 'It takes one stone.', true], [TAKE, 'It takes two stones.', false], [SAVE, 'It takes one stone.', false],
  [SAVE, 'It gives your stone at C1 more room.', true], [SAVE, 'It gives your stone at G7 more room.', false], [SAVE, 'If you play elsewhere, your stone at C1 will probably be lost.', true], [SAVE, 'If you play elsewhere, your stone at G7 will probably be lost.', false],
  [SAVE, 'If you play elsewhere, your two stones at C1 will probably be lost.', false],
  [CATCH, 'It leaves their stone at E5 with one free side.', true], [CATCH, 'It leaves their stone at A1 with one free side.', false], [CATCH, 'After this, their stone at E5 cannot get away.', true], [CATCH, 'After this, their stone at A1 cannot get away.', false],
  [APART, 'It keeps their stones at D5 and F5 apart.', true], [CATCH, 'It keeps their stones at E5 and A1 apart.', false],
  [CATCH, 'Playing elsewhere would cost you about 10 points.', true], [CATCH, 'Playing elsewhere would cost you about 14 points.', false], [CATCH, 'Only small gains are left, and this is one of the largest.', false],
  [LOST, 'Your two stones at E3 were safe, and now they will probably be lost.', true], [LOST, 'Your three stones at E3 were safe, and now they will probably be lost.', false], [LOST, 'Your stone at A1 has only one free side left, so it can be taken.', false],
  [LOST, 'A1 is right on the edge, where a stone surrounds very little.', true], [LOST, 'They can now take your stone at E3.', false], [OPEN, 'They can now take your stone at C1.', true],
  [LOST, 'It gives up ground around the top.', false], [LOST, 'It leaves ground around the bottom for them to take.', true], [LOST, 'It leaves ground around the top for them to take.', false],
]) {
  const got = claims.read(text, m).map(x => x.ok);
  assert(got.length === 1 && got[0] === want, `${want ? 'true' : 'untrue'}: "${text}", said ${got}`);
}
assert(claims.read('It gives your stone at C1 more room and joins your groups together.', SAVE).map(x => x.ok).join() === 'true,false', 'two claims in one sentence');
assert(claims.read('It gives your stone at C1 more room. If you play elsewhere, that stone will probably be lost.', SAVE).every(x => x.ok) && claims.read('If you play elsewhere, that stone will probably be lost.', SAVE)[0].ok === false, '"that stone" needs a stone to have been named');

// what is not specific, not secret, not plain, or not known
const says = (m, text, kind = 'answer') => mark(kind, { title: '', text }, m);
assert(says(CATCH, 'It is worth the most just now, around the centre.').specific, 'words that fit any move are vague');
assert(says(CATCH, 'Playing elsewhere would cost you about 10 points.').specific, 'how much is not why');
assert(says(CATCH, 'This gives you lasting pressure.').true && says(CATCH, 'This gives you lasting pressure.').specific, 'words nobody can check do not pass as true');
assert(says(CATCH, 'Look at F5.', 'nudge').secret && !says(CATCH, 'Look around the centre.', 'nudge').secret && !says(CATCH, 'Play F5.').secret, 'only the answer names the point');
for (const t of ['It puts them in atari.', 'It takes away liberties.', 'Well done!', 'It undefined.', `It ${'really '.repeat(26)}helps.`, '']) assert(plain(t), `not plain: "${t.slice(0, 40)}"`);
assert(!plain('It leaves their two stones at E5 with one free side.'), 'plain words pass');

// every sentence the coach has now is one the scoreboard knows, and the answer is always the move
const now = score(C), all = [...now.heard.practice, ...now.heard.kept];
assert(all.length === 600, `600 sets of words, not ${all.length}`);
const unknown = all.filter(x => /can't check/.test(x.wrong.true || ''));
assert(!unknown.length, `sentences without a check: ${[...new Set(unknown.map(x => x.wrong.true))].slice(0, 5).join(' ')}`);
assert(!all.some(x => /title/.test(x.wrong.true || '')), 'the title is the best move');
// the extra looks may not come. The words are plainer then, and still true
const alone = score({ ...C, hint: (v, l, n) => C.hint(v, l, n) }).totals;
for (const h of ['practice', 'kept']) for (const k of ['nudge', 'answer']) for (const t of ['true', 'secret', 'plain']) assert(alone[h][k][t] === 100, `without the extra looks, ${h} ${k} ${t} is ${alone[h][k][t]}`);

// coaches that are worse in one way lose points in that way
const change = (hint, judge) => ({ ...C, hint: (v, l, n, m) => hint(C.hint(v, l, n, m), n, l), judge: (...a) => judge ? judge(C.judge(...a)) : C.judge(...a) });
const low = (coach, kind, test, most) => { const t = score(coach).totals; for (const h of ['practice', 'kept']) assert(t[h][kind][test] <= most, `${kind} ${test} should fall, is ${t[h][kind][test]}`); assert(worse(t, now.totals).length > 0, 'and the comparison notices'); };
low(change((h, n) => n > 1 ? { ...h, text: 'It takes nine stones.' } : h), 'answer', 'true', 5);
low(change((h, n) => n > 1 ? { ...h, text: 'It is a strong and useful move.' } : h), 'answer', 'true', 0);
low(change((h, n, l) => n > 1 ? h : { ...h, text: `Look at ${claims.named(l.best[0].p)}.` }), 'nudge', 'secret', 5);
low(change((h, n) => n > 1 ? { ...h, text: `${h.text} It keeps sente.` } : h), 'answer', 'plain', 0);
low(change(h => h, () => null), 'comment', 'specific', 0);
low(change(h => h, j => j && { ...j, text: 'There was more to gain elsewhere.' }), 'comment', 'specific', 0);

// the coach on the site has not slipped below the saved score
if (fs.existsSync(saved)) { const l = worse(now.totals, JSON.parse(fs.readFileSync(saved, 'utf8'))); assert(!l.length, `below the saved score: ${l.join('; ')}`); }
assert(sets.practice.hints.every(x => !sets.kept.hints.some(y => String(y.moves) === String(x.moves))), 'the kept positions are not in the practice half');

console.log(failures ? `${failures} failures` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
