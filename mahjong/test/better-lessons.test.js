// The lessons on playing better say true things, in both games.  node mahjong/test/better-lessons.test.js
// Tiles are counted, and both coaches (js/coach.js and mahjong/js/riichi-coach.js) have to agree with every answer.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..');
const { yaku, guide, think, plain } = require('./riichi-table.js'), { at, IDS } = yaku;
const { LESSONS, coach } = new Function('think', 'localStorage', `${['js/tiles.js', 'js/hand.js', 'js/coach.js', 'mahjong/js/lessons.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n')}; return { LESSONS, coach };`)(think, { getItem: () => null });
let failures = 0, checks = 0;
const assert = (ok, what) => { checks++; if (!ok) { failures++; console.log('FAIL:', what); } };
const from = LESSONS.findIndex(l => l.begins), lessons = LESSONS.slice(from), steps = lessons.flatMap(l => l.steps);
const find = t => { const s = steps.find(x => x.title === t); if (!s) throw new Error(`no step "${t}"`); return s; };
const row = (s, label) => { const r = s.rows.find(x => x.label.startsWith(label)); if (!r) throw new Error(`no row "${label}"`); return r.cards; };
const taps = s => s.rows.find(r => r.tap).cards, less = (l, ...gone) => { const c = l.slice(); gone.forEach(t => c.splice(c.indexOf(t), 1)); return c; };
const picks = (l, n) => n ? l.flatMap((t, i) => picks(l.slice(i + 1), n - 1).map(r => [t, ...r])) : [[]];
const unseen = (...seen) => yaku.counts(seen.flat()).map(n => 4 - n), many = (tiles, left) => tiles.reduce((n, t) => n + left[at(t)], 0);
const waits = hand => yaku.waits(hand).map(t => IDS[t]);
// the tiles that make a set with two of these
const joins = hold => IDS.filter(t => picks(hold, 2).some(p => coach.read([...p, t]).sets === 1));

assert(lessons.length === 5 && lessons.every(l => l.later) && LESSONS.length === from + 5, 'five lessons, at the end');
for (const s of steps) {
  const each = {}; s.rows.flatMap(r => r.tap && s.title === 'Five in a row' ? [] : r.cards).forEach(t => { each[plain(t)] = (each[plain(t)] || 0) + 1; });
  assert(Object.values(each).every(n => n < 5) && s.rows.every(r => r.cards.every(t => at(t) !== undefined)), `${s.title}: real tiles, never five alike`);
  if (s.options) assert(s.options[s.answer] && s.why, `${s.title}: has an answer`);
  if (s.task) { const all = picks(taps(s), s.pick); assert(all.some(s.goal) && all.some(p => !s.goal(p)) && s.ok, `${s.title}: right and wrong`); for (const p of all) if (!s.goal(p)) assert((typeof s.no === 'function' ? s.no(p) : s.no).length > 20, `${s.title}: a reply to ${p}`); }
  const words = [s.title, s.text, s.ok, s.why, ...(s.options || [])].filter(Boolean).join(' ');
  assert(!/—|\bhe\b|\bshe\b|\bher\b|\bhis\b/.test(words) && s.text.length < 420, `${s.title}: plain words, short enough`);
}

// ---- both coaches ----
const NAMES = ['Mei', 'Kenji', 'Sora'], WINDS = ['W', 'N', 'E'];
const players = (known = {}) => NAMES.map((name, i) => ({ name, wind: WINDS[i], thrown: [], sets: [], ...known[name] }));
function judged(hand, seen = [], known) {
  const all = players(known), left = unseen(hand, seen, ...all.map(o => [...o.thrown, ...o.sets.flatMap(t => [t, t, t])]));
  return { simple: coach.judge(hand, t => left[at(t)], 'S', { turns: 12, others: all.map(o => ({ ...o, discards: o.thrown, melds: o.sets })) }).map(m => ({ tile: m.tile, away: m.away, count: m.count, score: m.score, danger: m.risk.chance })),
    riichi: guide.judge(view(hand, left, [], all)).map(m => ({ tile: m.tile, away: m.away, count: m.count, score: m.score, danger: m.danger.chance })) };
}
const view = (hand, left, melds, all) => ({ hand, melds, wind: 'S', roundWind: 'E', big: false, riichi: 0, dora: [at('dW')], signs: ['dW'], left, turns: 12, wall: 48, points: 25000, thrown: [],
  others: all.map((o, i) => ({ name: o.name, wind: o.wind, next: i + 1, thrown: o.thrown.map(at), passed: [], melds: o.sets.map(t => ({ type: 'pon', tiles: [t, t, t], closed: false })), riichi: 0, big: i === 2 })) });
// Every right discard is better than every wrong one, by the coach's points and by the tiles that help
function agree(title, hand, seen = []) {
  const s = find(title), ok = t => s.goal([t]), all = judged(hand, seen);
  assert(hand.length === 14, `${title}: 14 tiles`);
  for (const [game, list] of Object.entries(all)) {
    const good = list.filter(m => ok(m.tile)), bad = list.filter(m => !ok(m.tile));
    assert(good.length && good.every(g => bad.every(b => g.score > b.score * 1.05 && (g.away < b.away || g.count > b.count))), `${title}: the coach agrees (${game}: ${list.slice(0, 4).map(m => `${m.tile} ${m.count} ${m.score.toFixed(0)}`).join(', ')})`);
  }
  return all;
}
{ // shapes
  let s = find('Count the tiles');
  assert(many(joins(row(s, 'You')), unseen()) === 8 && s.options[s.answer] === '8' && many(joins(['p1', 'p2']), unseen()) === 4 && many(joins(['p4', 'p6']), unseen()) === 4, 'eight, and four for the others');
  s = find('Take away what you can see');
  assert(many(joins(row(s, 'You')), unseen(row(s, 'You'), row(s, 'Everyone'))) === Number(s.options[s.answer]), 'what is left');
  s = find('A better shape comes along'); const hand = [...row(s, 'Finished'), ...taps(s)];
  agree(s.title, hand);
  assert(waits(less(hand, 'p4')).join() === 'p5,p8' && waits(less(hand, 'p7')).join() === 'p5', '8 tiles instead of 4');
  s = find('Three tiles with gaps');
  assert(joins(row(s, 'You')).join() === 'p5,p7' && s.options[s.answer] === '8', 'the 5 and the 7');
}
{ // pieces
  let s = find('Five parts'); const hand = row(s, 'Your');
  const groups = [[0, 3], [3, 5], [5, 7], [7, 9], [9, 11], [11, 13]].map(([a, b]) => hand.slice(a, b));
  assert(hand.length === 13 && groups.length === Number(s.options[s.answer]) && coach.read(groups[0]).sets === 1 && groups.slice(1, 5).every(g => joins(g).length) && groups[5][0] === groups[5][1], 'a set, four starts and a pair');
  s = find('Which part goes?');
  assert(less(taps(s), 'p7').join() === hand.join(), 'the same hand, and a 7');
  agree(s.title, taps(s));
  s = find('Count before you choose'); const seen = row(s, 'Everyone'), left = unseen(taps(s), seen);
  agree(s.title, taps(s), seen);
  assert(left[at('m5')] === 1 && left[at('m8')] === 1 && left[at('s5')] === 4 && many(['p1', 'p4'], left) === 8, 'one 5, one 8, and all four of the others');
  s = find('One part short'); const list = judged([...row(s, 'Four'), ...taps(s)]);
  for (const [game, l] of Object.entries(list)) { const loose = l.filter(m => taps(s).includes(m.tile)), five = loose.find(m => m.tile === 'm5'); assert(loose.every(m => m === five || (m.count > five.count && m.score > five.score * 1.05)), `one part short: throwing the 5 costs the most (${game})`); }
}
{ // calls
  const advice = (s, chi) => { const hand = row(s, 'Your hand'), tile = s.rows[0].cards[0], called = s.rows.find(r => r.label === 'Called'), sets = called ? [{ type: 'pon', tiles: called.cards, closed: false, taken: 0 }] : [], left = unseen(hand, [tile], called ? called.cards : []);
    assert(hand.length + sets.length * 3 === 13, `${s.title}: 13 tiles`);
    return [called ? '' : coach.claimAdvice(hand, tile, t => left[at(t)], 'S', { turns: 12, others: [] }), guide.advise(view(hand, left, sets, players()), { pon: !chi, kan: false, chi: chi || [] }, tile)]; };
  let [simple, full] = advice(find('A set that scores'));
  assert(/^Take it/.test(simple) && /^Take it/.test(full) && /is a pattern/.test(full), 'dragons: take them');
  [simple, full] = advice(find('Your only pair'));
  assert(/^Pass\. It doesn’t bring you any closer/.test(simple) && /^Pass\. It doesn’t bring you any closer/.test(full), 'the only pair: leave it');
  let s = find('Will it still have a pattern?'); [simple, full] = advice(s);
  assert(/^Take it/.test(simple) && /^Pass.*no pattern/.test(full), 'good in one game, not in the other');
  const rest = less(row(s, 'Your hand'), 'p9', 'p9', 'wN'), set = [{ type: 'pon', tiles: ['p9', 'p9', 'p9'], closed: false }];
  assert(yaku.waits(rest, set).length === 2 && yaku.waits(rest, set).every(t => yaku.score({ hand: [...rest, IDS[t]], melds: set, tile: IDS[t], seat: 'S', round: 'E' }) === null), 'finished, and it can’t win');
  s = find('With a pattern in hand'); [, full] = advice(s, [['m6', 'm7']]);
  assert(/^Take it with chi/.test(full), 'chi: take it');
  assert(yaku.waits(less(row(s, 'Your hand'), 'm6', 'm7', 'wN'), [{ type: 'pon', tiles: ['dG', 'dG', 'dG'], closed: false }, { type: 'chi', tiles: ['m5', 'm6', 'm7'], closed: false }]).map(t => IDS[t]).join() === 's6,s9', 'then the 6 or the 9');
}
{ // waits
  let s = find('More ways to win'), hand = [...row(s, 'Finished'), ...taps(s)];
  agree(s.title, hand);
  assert(waits(less(hand, 'm9')).join() === 'm5,m8' && waits(less(hand, 'm6')).join() === 'm8' && !waits(less(hand, 'm7')).length, 'two ways, one, or none');
  s = find('Count what you can see'); hand = [...row(s, 'Finished'), ...taps(s)]; let left = unseen(hand, row(s, 'Everyone'));
  agree(s.title, hand, row(s, 'Everyone'));
  assert(waits(less(hand, 's6')).join() === 's4,s7' && many(['s4', 's7'], left) === 2 && waits(less(hand, 's5')).sort().join() === 's6,wW' && left[at('s6')] === 2 && left[at('wW')] === 2, 'two tiles, or four');
  s = find('Five in a row'); hand = ['m2', 'm3', 'm4', 'p6', 'p7', 'p8', 'wW', 'wW', ...row(s, 'You hold')];
  assert(picks(taps(s), 3).every(p => s.goal(p) === (p.join() === waits(hand).join())) && many(waits(hand), unseen(hand)) === 11, 'three tiles, eleven of them');
  s = find('Next to a finished set'); hand = [...row(s, 'Finished'), ...taps(s)]; left = unseen(hand);
  agree(s.title, hand);
  assert(waits(less(hand, 'wW')).join() === 'p5,p8' && many(['p5', 'p8'], left) === 6 && waits(less(hand, 'p5')).join() === 'wW' && left[at('wW')] === 3, 'six tiles, or three');
}
{ // discards. The rest of the hand is made up of tiles that don't matter here
  const filled = t => [...t, ...['m1', 'm1', 'm1', 'p1', 'p1', 'p1', 's1', 's1', 's1', 'wS']];
  let s = find('A suit that is missing'); const kenji = { thrown: row(s, 'Kenji’s'), sets: ['m2', 'm8'] };
  assert(!kenji.thrown.some(t => t[0] === 'm') && taps(s).every(t => kenji.thrown.includes(t) !== s.goal([t])), 'no Characters, and the others have been thrown');
  for (const [game, l] of Object.entries(judged(filled(taps(s)), [], { Kenji: kenji }))) { const d = t => l.find(m => m.tile === t).danger; assert(taps(s).every(t => s.goal([t]) || d('m5') > d(t) * 5), `the riskiest tile (${game})`); }
  s = find('When all four are showing'); const seen = row(s, 'Everyone');
  assert(seen.filter(t => t === 's8').length === 4 && !joins(['s7', 's7']).includes('s9'), 'all four 8s');
  for (const [game, l] of Object.entries(judged(filled(taps(s)).slice(0, 14).map(t => t === 'm1' ? 'dR' : t === 'p1' ? 'wE' : t), seen, { Kenji: { sets: ['p2', 'm7'], thrown: [] } }))) { const d = t => l.find(m => m.tile === t).danger; assert(taps(s).every(t => s.goal([t]) || d('s9') < d(t)), `the safest tile (${game})`); }
  s = find('Where the two games differ');
  assert(row(s, 'Mei').includes('p4') && !/furiten/i.test(fs.readFileSync(path.join(root, 'js/game.js'), 'utf8').replace(/^\/\/.*$/gm, '')) && /no furiten/.test(fs.readFileSync(path.join(root, 'js/game.js'), 'utf8')), 'only full riichi has that rule');
  s = find('How close are they?');
  const p = players({ Mei: { sets: ['p4'] }, Kenji: { sets: ['s2', 'wN', 'm6'] } }), risk = who => judged(filled(['m5', 'p7', 's6', 'wW']), [], Object.fromEntries(p.filter(o => o.name === who).map(o => [who, o])));
  for (const game of ['simple', 'riichi']) { const d = who => risk(who)[game].find(m => m.tile === 's6').danger; assert(d('Kenji') > d('Mei') * 1.5 && d('Kenji') > d('Sora') * 1.5, `Kenji is the closest (${game})`); }
}
console.log(failures ? `${failures} FAILED` : `ALL TESTS PASSED (${checks} checks)`);
process.exit(failures ? 1 : 0);
