// How good are the cribbage coach's words? Run from the project folder (a second or two):
//   node cribbage/test/scoreboard.js            the score, and what moved since the saved one
//   node cribbage/test/scoreboard.js --show     also the words that fall short (practice hands only)
//   node cribbage/test/scoreboard.js --show true, or specific, secret, plain: only those
//   node cribbage/test/scoreboard.js --save     keep this score as the one to beat (scoreboard.json)
//
// It works like the chess one (chess/test/scoreboard.js). 400 fixed moments (hands.json), half
// for practice; for the half kept back only the totals are shown.
//
// The words pass when they are all of these:
//   true      every sentence holds (claims.js), and none is one it can't check
//   specific  they say something about these cards, not only what is always so
//   secret    the first hint doesn't name the cards. After a choice the coach does name the better
//             one: nothing can be taken back here, because the next card has been seen
//   plain     short sentences, and no words a beginner hasn't met
// It ends with an error when a score is below the saved one.
const fs = require('fs'), path = require('path'), H = require('./make-hands.js'), claims = require('./claims.js');
global.crib = require('../js/rules.js'); global.coach = require('../js/coach.js');
global.draw = { NAMES: ['Ace', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King'] };
const FILE = path.join(__dirname, 'scoreboard.json'), TESTS = ['true', 'specific', 'secret', 'plain'];
const KINDS = { throwNudge: 'Throwing: first hint', throwAnswer: 'Throwing: the answer', throwComment: 'After a poor throw', cardNudge: 'A card: first hint', cardAnswer: 'A card: the answer', cardComment: 'After a poor card' };

const TERMS = /\b(expected value|average pegging|equity|EV|pone|muggins|nibs|probability|discard)\b/i;
function plain(text) {
  const long = text.split(/(?<=[.?!])\s+/).find(s => s.split(/\s+/).length > 28);
  if (!text.trim() || /undefined|null|NaN| {2}/.test(text)) return 'odd text';
  if (long) return `a long sentence: "${long}"`;
  if (text.split(/\s+/).length > 60) return 'too much to read';
  const odd = TERMS.exec(text) || /[!;—]/.exec(text);
  return odd ? `"${odd[0]}"` : '';
}
// A first hint may name a card you hold two of, but not say which to play or throw
function leak(kind, said, m) {
  if (!/Nudge/.test(kind)) return '';
  if (said.cards) return 'lifts the cards';
  const named = Object.keys(claims.WORD).filter(w => new RegExp(`\\b(?:the|your|throw|play) ${w}s?\\b`, 'i').test(said.text)).map(w => claims.WORD[w]);
  return claims.cards(m.best.a).some(c => named.includes(claims.rank(c))) ? 'names the card' : '';
}
// One set of words: what is wrong with it, by test. Nothing wrong is {}.
function mark(kind, said, m) {
  if (!said) return { specific: 'says nothing' };
  const wrong = {}, l = claims.read(said.text, m), bad = l.filter(x => x.ok === false), unknown = l.filter(x => x.ok === null), told = leak(kind, said, m), hard = plain(said.text);
  const best = claims.cards(m.best.a).map(claims.rank), title = Object.keys(claims.WORD).filter(w => new RegExp(`\\b${w}(s|es)?\\b`, 'i').test(said.title)).map(w => claims.WORD[w]);
  if (bad.length) wrong.true = `untrue: "${bad.map(x => x.text).join('", "')}"`;
  else if (/Answer/.test(kind) && ![...new Set(best)].every(r => title.includes(r))) wrong.true = `the title is not the choice: "${said.title}"`;
  else if (unknown.length) wrong.true = `can't check: "${unknown.map(x => x.text).join('", "')}"`;
  if (!l.some(x => x.says && x.ok)) wrong.specific = 'nothing about these cards';
  if (told) wrong.secret = told;
  if (hard) wrong.plain = hard;
  return wrong;
}

// Every set of words the coach has for one half of the hands
function hear(talk, half) {
  const out = [];
  for (const [set, kind] of [['throws', 'throw'], ['cards', 'card']]) half[set].forEach((x, i) => {
    const v = H.view(x), rated = H.rated(x), m = claims.moment(x);
    for (const [k, level] of [['Nudge', 1], ['Answer', 2]]) { const said = talk.advise(v, rated, level); out.push({ kind: kind + k, id: `${set} ${i + 1}`, x, said, wrong: mark(kind + k, said, m) }); }
  });
  for (const [set, kind] of [['badThrows', 'throwComment'], ['badCards', 'cardComment']]) half[set].forEach((x, i) => {
    const did = H.cards(x.did), done = x.rated.find(r => claims.cards(r.a).every(c => claims.cards(x.did).includes(c)));
    const said = talk.verdict(H.view(x), did.length > 1 ? { type: 'discard', cards: did } : { type: 'play', card: did[0] }, H.rated(x));
    // the reasons in it are the better choice's, when there was one
    const m = Object.assign(claims.moment(x, said && !/better|could have/.test(said.title) ? done.a : undefined), { did: done });
    out.push({ kind, id: `${set} ${i + 1}`, x, said, wrong: mark(kind, said, m) });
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
function score(talk = require('../js/talk.js'), sets = require('./hands.json')) {
  const heard = { practice: hear(talk, sets.practice), kept: hear(talk, sets.kept) };
  return { heard, totals: { practice: total(heard.practice), kept: total(heard.kept) } };
}
// What went down since a saved score: ['kept back, the answer, true: 98 to 95']
const HALVES = { practice: 'practice', kept: 'kept back' };
function worse(now, was) {
  const l = [];
  for (const h of Object.keys(HALVES)) for (const k of Object.keys(KINDS)) for (const t of [...TESTS, 'all']) if (now[h][k][t] < was[h][k][t]) l.push(`${HALVES[h]}, ${KINDS[k].toLowerCase()}, ${t}: ${was[h][k][t]} to ${now[h][k][t]}`);
  return l;
}
const picture = x => `${x.hand}${x.phase === 'play' ? `  on ${x.pile || 'nothing'}, they hold ${x.theirs}` : ''}  ${x.dealer === 'me' ? 'your' : 'their'} crib, ${x.scores.join(' to ')}${x.did ? `, chose ${x.did}` : ''}, best ${x.rated[0].a}`;

module.exports = { score, mark, worse, total, plain, picture, TESTS };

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
    for (const x of heard.practice) for (const t of TESTS) if (x.wrong[t] && (!only || t === only)) console.log(`\n${t}: ${x.wrong[t]}\n  ${x.id}, ${KINDS[x.kind].toLowerCase()}: ${picture(x.x)}\n  ${x.said ? `${x.said.title}: ${x.said.text}` : '(nothing)'}`);
  }
  const down = was ? worse(totals, was) : [];
  if (args.includes('--save')) { fs.writeFileSync(FILE, `${JSON.stringify(totals, null, 2)}\n`); console.log('\nSaved as the score to beat.'); }
  else if (down.length) { console.log(`\nBelow the saved score:\n  ${down.join('\n  ')}`); process.exitCode = 1; }
  else console.log(was ? '\nNothing is below the saved score.' : '\nNo saved score yet. Keep this one with --save.');
}
