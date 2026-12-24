// How good are the Go coach's words? Run from the project folder (a few seconds):
//   node go/test/scoreboard.js            the score, and what moved since the saved one
//   node go/test/scoreboard.js --show     also the words that fall short (practice positions only)
//   node go/test/scoreboard.js --show true, or specific, secret, plain: only those
//   node go/test/scoreboard.js --save     keep this score as the one to beat (scoreboard.json)
//
// It works like the chess one (chess/test/scoreboard.js). 400 fixed moments (positions.json): 200
// where somebody asks for a hint, 200 after a mistake. Half are for practice; for the half kept
// back only the totals are shown.
//
// The words pass when they are all of these:
//   true      every sentence holds (claims.js), and none is one it can't check
//   specific  they say something about this position, not only what is always so
//   secret    the first hint doesn't name the point, nor does the comment after a mistake
//   plain     short sentences, and no words a beginner hasn't met
// It ends with an error when a score is below the saved one.
const fs = require('fs'), path = require('path'), G = require('../js/rules.js'), claims = require('./claims.js');
const FILE = path.join(__dirname, 'scoreboard.json'), TESTS = ['true', 'specific', 'secret', 'plain'];
const KINDS = { nudge: 'First hint', answer: 'The answer', comment: 'After a mistake' };

const TERMS = /\b(libert(?:y|ies)|atari|ko|sente|gote|moyo|joseki|hane|tesuji|aji|tenuki|influence|shape|territor\w+|ladder|net|seki|semeai|ownership|visits|expected|engine|probability|score lead)\b/i;
function plain(text) {
  const long = text.split(/(?<=[.?!])\s+/).find(s => s.split(/\s+/).length > 25);
  if (!text.trim() || /undefined|null|NaN| {2}/.test(text)) return 'odd text';
  if (long) return `a long sentence: "${long}"`;
  if (text.split(/\s+/).length > 50) return 'too much to read';
  const odd = TERMS.exec(text) || /[!;—]/.exec(text);
  return odd ? `"${odd[0]}"` : '';
}
const leak = (kind, text, m) => kind !== 'answer' && (text.match(/\b[A-HJ][1-9]\b/g) || []).some(s => claims.at(s) === m.best && m.best !== m.x.p) ? `names ${claims.named(m.best)}` : '';

// One set of words: what is wrong with it, by test. Nothing wrong is {}.
function mark(kind, said, m) {
  if (!said) return { specific: 'says nothing' };
  const wrong = {}, l = claims.read(said.text, m), bad = l.filter(x => x.ok === false), unknown = l.filter(x => x.ok === null), told = leak(kind, said.text, m), hard = plain(said.text);
  if (bad.length) wrong.true = `untrue: "${bad.map(x => x.text).join('", "')}"`;
  else if (kind === 'answer' && said.title !== `Play ${claims.named(m.best)}`) wrong.true = `the title is not the move: "${said.title}"`;
  else if (unknown.length) wrong.true = `can't check: "${unknown.map(x => x.text).join('", "')}"`;
  if (!l.some(x => x.says && x.ok)) wrong.specific = 'nothing about this position';
  if (told) wrong.secret = told;
  if (hard) wrong.plain = hard;
  return wrong;
}
// The position as the player to move sees it
function view(moves) { const s = G.start(null, 0, 9); for (const p of moves) G.act(s, s.turn, p < 0 ? { type: 'pass' } : { type: 'play', p }); return G.view(s, s.turn); }

// Every set of words the coach has for one half of the positions
function hear(coach, half) {
  const out = [];
  half.hints.forEach((x, i) => {
    const v = view(x.moves), best = coach.top(v, x.look).p, m = claims.moment(x, best);
    for (const [kind, level] of [['nudge', 1], ['answer', 2]]) { const said = coach.hint(v, x.look, level, { best: x.best, pass: x.pass }); out.push({ kind, id: `hint ${i + 1}`, x, best, said, wrong: mark(kind, said, m) }); }
  });
  half.mistakes.forEach((x, i) => {
    const v = view(x.moves), top = coach.top(v, x.before), best = top ? top.p : -1, said = coach.judge(v, { type: 'play', p: x.p }, x.before, x.after);
    out.push({ kind: 'comment', id: `mistake ${i + 1}`, x, best, said, wrong: mark('comment', said, claims.moment(x, best)) });
  });
  return out;
}
function total(l) {
  const out = {};
  for (const kind of Object.keys(KINDS)) {
    const mine = l.filter(x => x.kind === kind), share = n => Math.round(n / mine.length * 100);
    out[kind] = Object.fromEntries([...TESTS.map(t => [t, share(mine.filter(x => !x.wrong[t]).length)]), ['all', share(mine.filter(x => !Object.keys(x.wrong).length).length)]]);
  }
  out.all = Math.round(l.filter(x => !Object.keys(x.wrong).length).length / l.length * 100);
  return out;
}
function score(coach = require('../js/coach.js'), sets = require('./positions.json')) {
  const heard = { practice: hear(coach, sets.practice), kept: hear(coach, sets.kept) };
  return { heard, totals: { practice: total(heard.practice), kept: total(heard.kept) } };
}
// What went down since a saved score: ['kept back, first hint, true: 98 to 95']
const HALVES = { practice: 'practice', kept: 'kept back' };
function worse(now, was) {
  const l = [];
  for (const h of Object.keys(HALVES)) for (const k of Object.keys(KINDS)) for (const t of [...TESTS, 'all']) if (now[h][k][t] < was[h][k][t]) l.push(`${HALVES[h]}, ${KINDS[k].toLowerCase()}, ${t}: ${was[h][k][t]} to ${now[h][k][t]}`);
  return l;
}
// The board as text, with the move played or the best one marked
function picture(x, best) { const b = claims.board(x.moves), me = x.moves.length % 2 + 1; return b.map((c, p) => (p % 9 ? '' : `\n    ${9 - p / 9} `) + (p === x.p ? '*' : p === best ? '+' : c ? c === me ? 'O' : 'x' : '.')).join(' ') + '\n      A B C D E F G H J   O you, x them, + best, * played'; }

module.exports = { score, mark, worse, total, plain, view, picture, TESTS };

if (require.main === module) {
  const args = process.argv.slice(2), { heard, totals } = score(), was = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : null;
  const cell = (n, old) => `${n}${old === undefined || old === n ? '' : ` (${n > old ? '+' : ''}${n - old})`}`.padEnd(12);
  for (const h of Object.keys(HALVES)) {
    console.log(`\n${`${HALVES[h][0].toUpperCase()}${HALVES[h].slice(1)}, out of 100`.padEnd(26)}${[...TESTS, 'all four'].map(t => t.padEnd(12)).join('')}`);
    for (const k of Object.keys(KINDS)) console.log(`  ${KINDS[k].padEnd(24)}${[...TESTS, 'all'].map(t => cell(totals[h][k][t], was?.[h][k][t])).join('')}`);
    console.log(`  ${'Overall'.padEnd(72)}${cell(totals[h].all, was?.[h].all)}`);
  }
  if (args.includes('--show')) {
    const only = TESTS.find(t => args.includes(t));
    for (const x of heard.practice) for (const t of TESTS) if (x.wrong[t] && (!only || t === only)) console.log(`\n${t}: ${x.wrong[t]}\n  ${x.id}, ${KINDS[x.kind].toLowerCase()}${picture(x.x, x.best)}\n  ${x.said ? `${x.said.title}: ${x.said.text}` : '(nothing)'}`);
  }
  const down = was ? worse(totals, was) : [];
  if (args.includes('--save')) { fs.writeFileSync(FILE, `${JSON.stringify(totals, null, 2)}\n`); console.log('\nSaved as the score to beat.'); }
  else if (down.length) { console.log(`\nBelow the saved score:\n  ${down.join('\n  ')}`); process.exitCode = 1; }
  else console.log(was ? '\nNothing is below the saved score.' : '\nNo saved score yet. Keep this one with --save.');
}
