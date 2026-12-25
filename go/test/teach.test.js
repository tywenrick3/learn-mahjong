// The lesson a review points to after a mistake.  node go/test/teach.test.js
// It goes through the 200 mistakes in positions.json, which have KataGo's answers with them.
const G = require('../js/rules.js'), C = require('../js/coach.js'), T = require('../js/teach.js'), { LESSONS } = require('../js/lessons.js'), sets = require('./positions.json');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
for (const [title, n] of Object.entries(T.LESSONS)) assert(LESSONS[n - 1] && LESSONS[n - 1].title === title, `lesson ${n} is ${title}`);

const seen = {}, all = [...sets.practice.mistakes, ...sets.kept.mistakes];
for (const x of all) {
  const s = G.start(null, 0, 9);
  for (const p of x.moves) G.act(s, s.turn, p < 0 ? { type: 'pass' } : { type: 'play', p });
  const v = G.view(s, s.turn), top = C.top(v, x.before), best = top ? top.p : -1, l = T.lesson(v, x.p, best, x.before, x.after), at = `move ${v.moves.length + 1}, ${G.name(x.p, 9)}`;
  seen[l] = (seen[l] || 0) + 1;
  assert(l === null || l in T.LESSONS, `${l} is a lesson`);
  const said = C.trouble(v, x.p, x.before, x.after), b = best >= 0 && C.facts(v, best);
  if (l === 'The first ten moves') assert(v.moves.length < 12, `${at} is early`);
  if (l === 'Is it really over?') assert(best < 0 || v.moves.length >= 12, `${at} is late`);
  if (['Chasing a stone', 'Catching without touching'].includes(l)) assert(/their/i.test(said), `${at}: something of theirs could have been caught (${said})`);
  if (l === 'Chasing a stone') assert(b.pressed.length, `${at}: the better move leaves it one free side`);
  if (l === 'Joining and cutting') assert(b.joined || b.apart.length > 1, `${at}: the better move joins or cuts`);
  if (/ has only one free side left/.test(said)) assert(l === 'Capturing', `${at} could be taken at once`);
  assert(T.lesson(v, -1, best, x.before, x.after) === 'Is it really over?', 'passing too soon');
}
assert(['Capturing', 'Joining and cutting', 'Chasing a stone', 'Catching without touching', 'The first ten moves', 'Which move matters most', 'Is it really over?'].every(l => seen[l]) && seen.null, `each comes up: ${JSON.stringify(seen)}`);

// Your group has three empty points in a row, and the middle one makes two eyes
const board = ['.........', '.........', '.........', '.........', '.........', '.........', 'OOOOO....', 'XXXXO....', '...XO....'].join('').split('').map(c => '.XO'.indexOf(c));
const v = { size: 9, board, me: 0, black: 0, shut: [], moves: Array(30).fill(0) }, own = alive => board.map((c, p) => c === 2 ? -.9 : c === 1 ? alive : 0), look = alive => ({ lead: 0, own: own(alive), best: [] });
assert(T.lesson(v, 30, 73, look(.8), look(-.9)) === 'Shapes that live and die', `an eye shape: ${T.lesson(v, 30, 73, look(.8), look(-.9))}`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
