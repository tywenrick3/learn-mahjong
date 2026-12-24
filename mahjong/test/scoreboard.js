// How good are the mahjong coach's words? Run from the project folder (a few seconds):
//   node mahjong/test/scoreboard.js            the score, and what moved since the saved one
//   node mahjong/test/scoreboard.js --show     also the words that fall short (practice hands only)
//   node mahjong/test/scoreboard.js --show true, or specific, secret, plain: only those
//   node mahjong/test/scoreboard.js --save     keep this score as the one to beat (scoreboard.json)
//
// It works like the chess one (chess/test/scoreboard.js). 600 fixed moments (hands.json): 200
// where somebody asks for a hint, 200 after a mistake, 200 where a tile is offered. Half are for
// practice; for the half kept back only the totals are shown.
//
// The words pass when they are all of these:
//   true      every sentence holds for the tiles (claims.js), and none is one it can't check
//   specific  they say something about this hand, not only what is always so
//   secret    the first hint doesn't give the tile away, nor does the comment after a mistake
//   plain     short sentences, and no words a beginner hasn't met
// It ends with an error when a score is below the saved one.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..'), claims = require('./claims.js');
const FILE = path.join(__dirname, 'scoreboard.json'), TESTS = ['true', 'specific', 'secret', 'plain'];
const KINDS = { nudge: 'First hint', answer: 'The answer', comment: 'After a mistake', offer: 'Should I take it?' };
const { coach, tileName } = new Function('think', 'localStorage', `${['tiles', 'hand', 'coach'].map(f => fs.readFileSync(path.join(root, `js/${f}.js`), 'utf8')).join('\n')}; return { coach, tileName };`)(require('../js/think.js'), null);

const TERMS = /\b(tenpai|shanten|ukeire|yaku\w*|dora|furiten|ryanmen|kanchan|penchan|tanki|shanpon|terminals?|honou?rs?|flush|tatsu|taatsu|efficiency|acceptance|outs|melds?|blocks?|isolated|expected value|probability)\b/i;
function plain(text) {
  const long = text.split(/(?<=[.?!])\s+/).find(s => s.split(/\s+/).length > 25);
  if (!text.trim() || /undefined|null|NaN| {2}/.test(text)) return 'odd text';
  if (long) return `a long sentence: "${long}"`;
  if (text.split(/\s+/).length > 50) return 'too much to read';
  const odd = TERMS.exec(text) || /[!;—]/.exec(text);
  return odd ? `"${odd[0]}"` : '';
}
// What gives the best discard away
function leak(kind, text, m) {
  if (kind !== 'nudge' && kind !== 'comment') return '';
  if ((text.match(new RegExp(claims.ONE, 'g')) || []).some(x => claims.tileOf(x) === m.best && m.best !== m.t | kind === 'nudge')) return `names ${claims.IDS[m.best]}`;
  return kind === 'nudge' && /single winds and dragons/.test(text) && claims.kinds(m).filter(t => claims.honour(t) && m.c[t] === 1).length === 1 ? 'there is only one single wind or dragon' : '';
}
function mark(kind, text, m) {
  if (!text) return { specific: 'says nothing' };
  const wrong = {}, l = claims.read(text, m), bad = l.filter(x => x.ok === false), unknown = l.filter(x => x.ok === null), told = leak(kind, text, m), hard = plain(text);
  if (bad.length) wrong.true = `untrue: "${bad.map(x => x.text).join('", "')}"`;
  else if (unknown.length) wrong.true = `can't check: "${unknown.map(x => x.text).join('", "')}"`;
  if (!l.some(x => x.says && x.ok)) wrong.specific = 'nothing about this hand';
  if (told) wrong.secret = told;
  if (hard) wrong.plain = hard;
  return wrong;
}

const split = s => s ? s.split(' ') : [];
// A row of hands.json, as the page hands it to the coach
function table(x) {
  const m = claims.moment(x), others = x.others.map((o, i) => ({ name: m.others[i].name, melds: split(o.melds), discards: split(o.discards), wind: o.wind }));
  return { hand: split(x.hand), left: t => m.left[claims.IDS.indexOf(t)], wind: x.wind, around: { wind: x.wind, melds: split(x.melds), turns: x.turns, others } };
}
// Every set of words the coach has for one half of the hands
function hear(coach, half) {
  const out = [], add = (kind, i, x, said, best) => { const text = (said && said.text !== undefined ? said.text : said) || ''; out.push({ kind, id: `${kind} ${i + 1}`, x, best, text, wrong: mark(kind, text, claims.moment(x, best && claims.IDS.indexOf(best))) }); };
  half.hints.forEach((x, i) => {
    const t = table(x), l = coach.judge(t.hand, t.left, t.wind, t.around);
    add('nudge', i, x, coach.nudge(l, t.hand, t.left, t.around), l[0].tile);
    add('answer', i, x, coach.reason(l, t.hand, t.left, t.around), l[0].tile);
  });
  half.mistakes.forEach((x, i) => { const t = table(x), l = coach.judge(t.hand, t.left, t.wind, t.around); add('comment', i, x, coach.review(l, x.tile, t.hand, t.left, t.around), l[0].tile); });
  half.offers.forEach((x, i) => { const t = table(x); add('offer', i, x, coach.claimAdvice(t.hand, x.tile, t.left, t.wind, t.around)); });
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
function score(c = coach, sets = require('./hands.json')) {
  const heard = { practice: hear(c, sets.practice), kept: hear(c, sets.kept) };
  return { heard, totals: { practice: total(heard.practice), kept: total(heard.kept) } };
}
// What went down since a saved score: ['kept back, first hint, true: 98 to 95']
const HALVES = { practice: 'practice', kept: 'kept back' };
function worse(now, was) {
  const l = [];
  for (const h of Object.keys(HALVES)) for (const k of Object.keys(KINDS)) for (const t of [...TESTS, 'all']) if (now[h][k][t] < was[h][k][t]) l.push(`${HALVES[h]}, ${KINDS[k].toLowerCase()}, ${t}: ${was[h][k][t]} to ${now[h][k][t]}`);
  return l;
}

module.exports = { score, mark, worse, plain, table, coach, tileName };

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
    for (const x of heard.practice) for (const t of TESTS) if (x.wrong[t] && (!only || t === only)) console.log(`\n${t}: ${x.wrong[t]}\n  ${x.id}  ${x.x.hand}${x.x.melds ? `  called ${x.x.melds}` : ''}  wind ${x.x.wind}\n  ${[x.x.tile && `tile ${x.x.tile}`, x.best && `best ${x.best}`].filter(Boolean).join(', ')}\n  ${x.text || '(nothing)'}`);
  }
  const down = was ? worse(totals, was) : [];
  if (args.includes('--save')) { fs.writeFileSync(FILE, `${JSON.stringify(totals, null, 2)}\n`); console.log('\nSaved as the score to beat.'); }
  else if (down.length) { console.log(`\nBelow the saved score:\n  ${down.join('\n  ')}`); process.exitCode = 1; }
  else console.log(was ? '\nNothing is below the saved score.' : '\nNo saved score yet. Keep this one with --save.');
}
