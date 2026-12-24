// How good are the coach's words in full riichi? Run from the project folder (a few seconds):
//   node mahjong/test/riichi-scoreboard.js            the score, and what moved since the saved one
//   node mahjong/test/riichi-scoreboard.js --show     also the words that fall short (practice hands only)
//   node mahjong/test/riichi-scoreboard.js --show true, or specific, secret, plain: only those
//   node mahjong/test/riichi-scoreboard.js --save     keep this score as the one to beat
//
// The same four tests as the simple game's scoreboard.js: true, specific, secret and plain. 600 fixed
// moments (riichi-hands.json), half for practice; for the half kept back only the totals are shown.
const fs = require('fs'), path = require('path'), claims = require('./riichi-claims.js'), { guide, players, tileName, plain: bare } = require('./riichi-table.js');
const FILE = path.join(__dirname, 'riichi-scoreboard.json'), TESTS = ['true', 'specific', 'secret', 'plain'], { at, IDS } = require('./riichi-table.js').yaku;
const KINDS = { looks: 'What it sees', nudge: 'First hint', answer: 'The answer', comment: 'After a mistake', offer: 'Should I take it?', call: 'After a call' };

// Words from the table itself are fine (dora, riichi, han); these are not
const TERMS = /\b(tenpai|shanten|ukeire|yaku\w*|furiten|suji|genbutsu|ryanmen|kanchan|penchan|tanki|shanpon|terminals?|honou?rs?|flush|tatsu|taatsu|damaten|dama|efficiency|acceptance|outs|melds?|blocks?|isolated|expected value|probability)\b/i;
function plain(text) {
  const long = text.split(/(?<=[.?!])\s+/).find(s => s.split(/\s+/).length > 26);
  if (!text.trim() || /undefined|null|NaN| {2}/.test(text)) return 'odd text';
  if (long) return `a long sentence: "${long}"`;
  if (text.split(/\s+/).length > 60) return 'too much to read';
  const odd = TERMS.exec(text) || /[!;—]/.exec(text);
  return odd ? `"${odd[0]}"` : '';
}
function leak(kind, text, m) { // gives the best discard away
  if (!['looks', 'nudge', 'comment'].includes(kind)) return '';
  if ((text.match(new RegExp(claims.ONE, 'gi')) || []).some(x => claims.tileOf(x) === m.best && (m.best !== m.t || kind !== 'comment'))) return `names ${IDS[m.best]}`;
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
// A row of riichi-hands.json, as the page hands it to the coach
const list = s => s ? s.split(' ') : [];
const meld = s => { const [type, taken, ...tiles] = s.split(' '); return { type: type.replace('!', ''), closed: type.endsWith('!'), taken: +taken, tiles }; };
function table(x) {
  const m = claims.moment(x), signs = m.signs.map(require('./riichi-table.js').yaku.doraOf);
  const v = { hand: list(x.hand), melds: x.melds.map(meld), wind: x.wind, roundWind: x.round, big: x.big, riichi: 0, dora: signs.map(at), left: m.left, turns: Math.floor(x.wall / 4), wall: x.wall, points: x.points, signs, thrown: list(x.thrown).map(at),
    others: x.others.map((o, i) => ({ name: o.name, next: i + 1, thrown: list(o.thrown).map(at), passed: list(o.passed).map(at), melds: o.melds.map(meld), riichi: o.riichi, big: o.big, wind: o.wind })) };
  return { v, may: { barred: list(x.barred), riichi: list(x.riichi), kan: [] }, offer: x.offer && { ...x.offer, chi: x.offer.chi.map(list) } };
}
function hear(coach, half) {
  const out = [], add = (kind, i, x, said, best, before) => { const text = (said && said.text !== undefined ? said.text : said) || '', m = claims.moment(x, best); if (before) before(m); out.push({ kind, id: `${kind} ${i + 1}`, x, best, text, wrong: mark(kind, text, m) }); };
  half.hints.forEach((x, i) => {
    const { v, may } = table(x), l = coach.judge(v, may.barred);
    add('looks', i, x, coach.describe(v, may), l[0].tile);
    add('nudge', i, x, coach.nudge(v, l, may), l[0].tile);
    add('answer', i, x, coach.reason(v, l, may), l[0].tile);
  });
  half.mistakes.forEach((x, i) => { const { v, may } = table(x), l = coach.judge(v, may.barred); add('comment', i, x, coach.review(v, l, x.tile, false, may), l[0].tile); });
  half.offers.forEach((x, i) => {
    const { v, offer } = table(x);
    add('offer', i, x, coach.advise(v, offer, x.tile));
    for (const c of players.weigh(v, offer, x.tile, swaps, players.LEANS.even).calls) { const said = coach.reviewCall(v, offer, x.tile, c.answer); if (said) add('call', i, x, said, undefined, m => claims.make(m, c.type, c.type === 'chi' ? c.own.map(at) : null)); }
  });
  return out;
}
const swaps = (a, b) => require('./riichi-table.js').RiichiEngine.prototype.swaps(a, b);
function total(l) {
  const out = {};
  for (const kind of Object.keys(KINDS)) {
    const mine = l.filter(x => x.kind === kind), share = n => Math.round(n / Math.max(1, mine.length) * 100);
    out[kind] = Object.fromEntries([...TESTS.map(t => [t, share(mine.filter(x => !x.wrong[t]).length)]), ['all', share(mine.filter(x => !Object.keys(x.wrong).length).length)]]);
  }
  out.all = Math.round(l.filter(x => !Object.keys(x.wrong).length).length / l.length * 100);
  return out;
}
function score(c = guide, sets = require('./riichi-hands.json')) {
  const heard = { practice: hear(c, sets.practice), kept: hear(c, sets.kept) };
  return { heard, totals: { practice: total(heard.practice), kept: total(heard.kept) } };
}
const HALVES = { practice: 'practice', kept: 'kept back' };
function worse(now, was) {
  const l = [];
  for (const h of Object.keys(HALVES)) for (const k of Object.keys(KINDS)) for (const t of [...TESTS, 'all']) if (now[h][k][t] < was[h][k][t]) l.push(`${HALVES[h]}, ${KINDS[k].toLowerCase()}, ${t}: ${was[h][k][t]} to ${now[h][k][t]}`);
  return l;
}
module.exports = { score, hear, mark, worse, plain, table, guide, tileName, bare };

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
    for (const x of heard.practice) for (const t of TESTS) if (x.wrong[t] && (!only || t === only)) console.log(`\n${t}: ${x.wrong[t]}\n  ${x.id}  ${x.x.hand} | ${x.x.melds.join(' / ')}  seat ${x.x.wind} round ${x.x.round}  ${x.x.tile ? `tile ${x.x.tile}  ` : ''}best ${x.best}\n  ${x.text}`);
  }
  const down = was ? worse(totals, was) : [];
  if (args.includes('--save')) { fs.writeFileSync(FILE, `${JSON.stringify(totals, null, 2)}\n`); console.log('\nSaved as the score to beat.'); }
  else if (down.length) { console.log(`\nBelow the saved score:\n  ${down.join('\n  ')}`); process.exitCode = 1; }
  else console.log(was ? '\nNothing is below the saved score.' : '\nNo saved score yet. Keep this one with --save.');
}
