// How good are the chess coach's words? Run from the project folder (a few seconds):
//   node chess/test/scoreboard.js            the score, and what moved since the saved one
//   node chess/test/scoreboard.js --show     also the hints that fall short (practice positions only)
//   node chess/test/scoreboard.js --show true, or specific, secret, plain: only those
//   node chess/test/scoreboard.js --save     keep this score as the one to beat (scoreboard.json)
//
// 400 fixed moments (positions.json): 200 where somebody asks for a hint, 200 after a mistake.
// Half are for practice. The rest are kept back: only their totals are shown, so a coach
// whose words were written to fit the practice half gives itself away.
//
// The words pass when they are all of these:
//   true      every claim holds on the board (claims.js), and none is one it can't check
//   specific  they say something about this position, not only what is always so
//   secret    the first hint doesn't give the move away, nor does the comment after a mistake
//   plain     short sentences, no chess shorthand, no terms a beginner hasn't met
// It ends with an error when a score is below the saved one, or anything untrue is new.
const fs = require('fs'), path = require('path'), B = require('../js/board.js'), claims = require('./claims.js');
const FILE = path.join(__dirname, 'scoreboard.json'), TESTS = ['true', 'specific', 'secret', 'plain'];
const KINDS = { nudge: 'First hint', answer: 'The answer', comment: 'After a mistake' };

// Terms the coach explains by showing, and shorthand
const TERMS = /\b(forks?|forked|pins?|pinned|skewers?|tempo|tempi|initiative|develop\w*|outposts?|zugzwang|en passant|fianchetto\w*|prophyla\w+|centipawns?|engine|evaluation|material|exchange|minor pieces?|major pieces?|open files?|ranks?|diagonals?|back rank|passed pawns?|stalemate|zwischenzug|counterplay|compensation|squares? control)\b/i;
const SHORTHAND = /\b[KQRBN][a-h]?[1-8]?x?[a-h][1-8]\b|\b[a-h]x[a-h][1-8]\b|\bO-O\b|[+-]\d+\.\d|\b\d+\.\s?[a-h][1-8]\b/;
function plain(text) {
  const long = text.split(/(?<=[.?!])\s+/).find(s => s.split(/\s+/).length > 25);
  if (!text.trim() || /undefined|null|NaN| {2}/.test(text)) return 'odd text';
  if (long) return `a long sentence: "${long}"`;
  if (text.split(/\s+/).length > 50) return 'too much to read';
  const odd = TERMS.exec(text) || SHORTHAND.exec(text) || /[!;—]/.exec(text);
  return odd ? `"${odd[0]}"` : '';
}
// What gives the best move away
function leak(kind, text, c) {
  if (kind === 'answer') return '';
  const named = text.match(/\b[a-h][1-8]\b/g) || [], at = s => B.square(B.narrow(s)), a = B.from(c.best), z = B.to(c.best);
  if (kind === 'nudge') {
    if (named.length) return `names ${named[0]}`;
    const legal = c.p.legal(), kinds = claims.NAMES.map((n, i) => i).filter(i => i && i === Math.abs(c.p.b[a]) && new RegExp(`\\byour ${claims.NAMES[i]}s?\\b`, 'i').test(text));
    return kinds.length && legal.length > 1 && /(look at|try) (what )?your/i.test(text) && legal.filter(m => Math.abs(c.p.b[B.from(m)]) === kinds[0]).length === 1 ? `the ${claims.NAMES[kinds[0]]} has only one move` : '';
  }
  // squares that are part of what went wrong are fine
  const part = [c.m, c.reply].filter(Boolean).flatMap(m => [at(B.from(m)), at(B.to(m))]);
  return named.includes(at(z)) && !part.includes(at(z)) ? `names ${at(z)}` : '';
}

// One set of words: what is wrong with it, by test. Nothing wrong is {}.
function mark(kind, said, c) {
  if (!said) return { specific: 'says nothing' };
  const wrong = {}, l = claims.read(said.text, c), bad = l.filter(x => x.ok === false), unknown = l.filter(x => x.ok === null);
  if (bad.length) wrong.true = `untrue: "${bad.map(x => x.text).join('", "')}"`;
  else if (kind === 'answer' && !claims.title(said.title, c)) wrong.true = `the title is not the move: "${said.title}"`;
  else if (unknown.length) wrong.true = `can't check: "${unknown.map(x => x.text).join('", "')}"`;
  if (!l.some(x => x.says && x.ok)) wrong.specific = 'nothing about this position';
  const told = leak(kind, said.text, c), hard = plain(said.text) || (kind === 'answer' ? plain(said.title) : '');
  if (told) wrong.secret = told;
  if (hard) wrong.plain = hard;
  return wrong;
}

// Every set of words the coach has for one half of the positions
function hear(coach, half) {
  const out = [];
  half.hints.forEach((x, i) => {
    const c = claims.moment(x), v = { fen: x.fen };
    for (const [kind, level] of [['nudge', 1], ['answer', 2]]) { const said = coach.hint(v, x.look, level); out.push({ kind, id: `hint ${i + 1}`, fen: x.fen, best: x.look.best[0].m, said, wrong: mark(kind, said, c) }); }
  });
  half.mistakes.forEach((x, i) => {
    const said = coach.judge({ fen: x.fen }, { type: 'move', m: x.move }, x.before, x.after);
    out.push({ kind: 'comment', id: `mistake ${i + 1}`, fen: x.fen, played: x.move, best: x.before.best[0].m, said, wrong: mark('comment', said, claims.moment(x)) });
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
function score(coach, sets = require('./positions.json')) {
  const heard = { practice: hear(coach, sets.practice), kept: hear(coach, sets.kept) };
  return { heard, totals: { practice: total(heard.practice), kept: total(heard.kept) } };
}
// What went down since a saved score: ['kept, first hint, true: 98 to 95']
const HALVES = { practice: 'practice', kept: 'kept back' };
function worse(now, was) {
  const l = [];
  for (const h of Object.keys(HALVES)) for (const k of Object.keys(KINDS)) for (const t of [...TESTS, 'all']) if (now[h][k][t] < was[h][k][t]) l.push(`${HALVES[h]}, ${KINDS[k].toLowerCase()}, ${t}: ${was[h][k][t]} to ${now[h][k][t]}`);
  return l;
}

module.exports = { score, mark, worse, total, plain, leak, TESTS };

if (require.main === module) {
  const args = process.argv.slice(2), { heard, totals } = score(require('../js/coach.js')), was = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : null;
  const cell = (n, old) => `${n}${old === undefined || old === n ? '' : ` (${n > old ? '+' : ''}${n - old})`}`.padEnd(12);
  for (const h of Object.keys(HALVES)) {
    console.log(`\n${`${HALVES[h][0].toUpperCase()}${HALVES[h].slice(1)}, out of 100`.padEnd(26)}${[...TESTS, 'all four'].map(t => t.padEnd(12)).join('')}`);
    for (const k of Object.keys(KINDS)) console.log(`  ${KINDS[k].padEnd(24)}${[...TESTS, 'all'].map(t => cell(totals[h][k][t], was?.[h][k][t])).join('')}`);
    console.log(`  ${'Overall'.padEnd(72)}${cell(totals[h].all, was?.[h].all)}`);
  }
  if (args.includes('--show')) {
    const only = TESTS.find(t => args.includes(t));
    for (const x of heard.practice) for (const t of TESTS) if (x.wrong[t] && (!only || t === only)) console.log(`\n${t}: ${x.wrong[t]}\n  ${x.id}, ${KINDS[x.kind].toLowerCase()}  ${x.fen}${x.played ? `\n  played ${x.played},` : '\n '} best ${x.best}\n  ${x.said ? `${x.said.title}: ${x.said.text}` : '(nothing)'}`);
  }
  const down = was ? worse(totals, was) : [];
  if (args.includes('--save')) { fs.writeFileSync(FILE, `${JSON.stringify(totals, null, 2)}\n`); console.log('\nSaved as the score to beat.'); }
  else if (down.length) { console.log(`\nBelow the saved score:\n  ${down.join('\n  ')}`); process.exitCode = 1; }
  else console.log(was ? '\nNothing is below the saved score.' : '\nNo saved score yet. Keep this one with --save.');
}
