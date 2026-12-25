// The lessons on full riichi and the scoring list say what the rules say.  node mahjong/test/riichi-lessons.test.js
const fs = require('fs'), path = require('path');
const files = ['js/tiles.js', 'js/hand.js', 'mahjong/js/yaku.js', 'mahjong/js/scoring.js', 'mahjong/js/lessons.js'].map(f => fs.readFileSync(path.join(__dirname, '../..', f), 'utf8')).join('\n');
const { LESSONS, yaku: Y, scoringList: S, plain } = new Function('module', `${files}; return { LESSONS, yaku, scoringList, plain };`)(undefined);
let failures = 0, checks = 0;
const assert = (ok, what) => { checks++; if (!ok) { failures++; console.log('FAIL:', what); } };
const better = LESSONS.findIndex(l => l.begins); // the lessons on playing better have their own test
const later = LESSONS.slice(0, better).filter(l => l.later), steps = later.flatMap(l => l.steps), find = t => { const s = steps.find(x => x.title === t); if (!s) throw new Error(`no step "${t}"`); return s; };
const row = (s, label) => { const r = s.rows.find(x => x.label && x.label.startsWith(label)); if (!r) throw new Error(`no row "${label}"`); return r.cards; };
const taps = s => s.rows.find(r => r.tap).cards, less = (l, t) => { const c = l.slice(); c.splice(c.indexOf(t), 1); return c; };
const chi = tiles => ({ type: 'chi', tiles, closed: false }), pon = tiles => ({ type: 'pon', tiles, closed: false });
const waits = (hand, melds = []) => Y.waits(hand, melds).map(t => Y.IDS[t]).join();
const win = (hand, tile, more = {}) => Y.score({ hand: [...hand, tile], tile, seat: 'S', round: 'E', ...more });
const ids = w => w ? w.yaku.map(y => y.id) : [];
const right = s => s.options[s.answer];

assert(later.length === 7 && LESSONS.findIndex(l => l.later) === better - 7, 'seven lessons, after the simple ones');
{ // calls
  let s = find('Chi'); const hand = row(s, 'Part');
  const run = t => [[-2, -1], [-1, 1], [1, 2]].some(d => d.every(k => /[mps]/.test(t[0]) && hand.includes(t[0] + (Number(t[1]) + k))));
  assert(taps(s).every(t => run(t) === s.goal([t])), 'chi: only one discard finishes a sequence');
  s = find('What a call costs');
  assert(row(s, 'Called').length + row(s, 'The rest').length === 13, 'what a call costs: 13 tiles');
}
{ // patterns
  let s = find('Finished, but it can’t win'); const called = [chi(row(s, 'Called'))], hand = row(s, 'Your hand');
  assert(waits(hand, called) === 'wN' && win(hand, 'wN', { melds: called }) === null && win(hand, 'wN', { melds: called, tsumo: true }) === null, 'the finished hand has no pattern');
  s = find('Draw the last tile yourself'); const same = row(s, 'Your hand');
  assert([...called[0].tiles, ...hand].sort().join() === [...same].sort().join(), 'the same tiles, as it says');
  assert(waits(same) === 'wN' && win(same, 'wN') === null && ids(win(same, 'wN', { tsumo: true })).includes('tsumo') && ids(win(same, 'wN', { riichi: 1 })).join() === 'riichi', 'closed: by drawing, or on a discard after riichi');
  s = find('All simples');
  assert(waits(row(s, 'Your hand'), [chi(row(s, 'Called'))]) === taps(s).join() && taps(s).every(t => Boolean(win(row(s, 'Your hand'), t, { melds: [chi(row(s, 'Called'))] })) === s.goal([t])), 'all simples: both finish it, one wins');
  s = find('Dragons and winds that count');
  assert(taps(s).every(t => Boolean(win(['m2', 'm2', 'p3', 'p4', 'p5', 's6', 's7'], 's8', { melds: [pon([t, t, t]), chi(['m6', 'm7', 'm8'])] })) !== s.goal([t])), 'the set that does not count');
  assert(taps(s).every(t => s.goal([t]) || s.no([t])), 'and a reason for each that does');
  s = find('Which pattern is left?');
  assert(row(s, 'Your hand').length === 10 && ids(win(row(s, 'Your hand'), 's4', { melds: [pon(row(s, 'Called'))] })).join() === 'simples', 'all simples is still there');
}
{ // riichi
  let s = find('Declare riichi');
  assert(taps(s).length === 14 && taps(s).every(t => Boolean(waits(less(taps(s), t))) === s.goal([t])) && waits(less(taps(s), 'wN')) === 'p7', 'one discard leaves you waiting, for the 7 of Dots');
  assert(win(less(taps(s), 'wN'), 'p7') === null && ids(win(less(taps(s), 'wN'), 'p7', { riichi: 1 })).includes('riichi'), 'and only riichi lets it win on a discard');
  const rest = less(taps(s), 'wN').sort().join();
  for (const t of ['No more changes', 'What the bet brings']) assert([...row(find(t), 'Your hand')].sort().join() === rest, `${t}: the same hand`);
  assert(!waits(row(find('No more changes'), 'Your hand')).includes('m5'), 'the 5 does not finish it');
  s = find('Which hand can do it?'); const two = row(s, 'Second');
  assert(waits(row(s, 'First')) === 'p5,p8' && waits(two.slice(3), [pon(two.slice(0, 3))]) === 'p5,p8' && row(s, 'Third').length === 13 && !waits(row(s, 'Third')), 'three hands: ready, ready with a call, not ready');
}
{ // dora
  let s = find('Bonus tiles'); const hand = row(s, 'Your winning');
  assert(String(win(hand.slice(1), hand[0], { dora: row(s, 'The dora') }).bonus[0].han) === right(s), 'the dora are counted');
  s = find('Dora is not a pattern'); const melds = [chi(row(s, 'Called'))];
  assert(waits(row(s, 'Your hand'), melds) === 'wN' && row(s, 'Your hand').filter(t => t === row(s, 'The dora')[0]).length === 3 && win(row(s, 'Your hand'), 'wN', { melds, dora: ['p9'] }) === null, 'three dora and no pattern');
  s = find('Red fives'); assert(taps(s).every(t => Y.isRed(t) === s.goal([t])), 'one of them is red');
  s = find('At a table with real tiles'); assert(taps(s).every(t => (Y.doraOf(row(s, 'Turned')[0]) === t) === s.goal([t])), 'the next one up');
  assert(Y.doraOf('s9') === 's1' && ['wE', 'wS', 'wW', 'wN'].map(Y.doraOf).join() === 'wS,wW,wN,wE' && ['dW', 'dG', 'dR'].map(Y.doraOf).join() === 'dG,dR,dW', 'and round again');
}
{ // furiten
  let s = find('Your own discards count against you'); const hand = row(s, 'Your hand');
  assert(waits(hand) === 'p3,p6' && taps(s).every(t => waits(hand).split(',').includes(t) === s.goal([t])), 'one discard would have finished it');
  s = find('Change what you wait for'); const other = hand.filter(t => !['p4', 'p5'].includes(t)), after = t => waits([...other, ...less(taps(s), t)]).split(',').filter(Boolean);
  assert(taps(s).every(t => (after(t).length > 0 && !after(t).includes('p3')) === s.goal([t])) && after('p4').join() === 'p6' && after('p7').includes('p3'), 'one discard leaves it waiting for something else');
}
{ // safety
  let s = find('A tile they can’t win on');
  assert(taps(s).every(t => row(s, 'Mei').includes(t) === s.goal([t])), 'one tile is among Mei’s discards');
  s = find('When nothing is certain'); const out = row(s, 'Mei');
  // could two in a row be waiting for it, without furiten?
  const open = t => [[-2, -1, -3], [1, 2, 3]].some(([a, b, far]) => { const n = Number(t[1]), at = k => n + k; return at(a) > 0 && at(b) > 0 && at(a) < 10 && at(b) < 10 && at(far) > 0 && at(far) < 10 && !out.includes(t[0] + at(far)); });
  assert(taps(s).every(t => !out.includes(t) && !open(t) === s.goal([t])), 'only one can’t meet two in a row');
  // how many tiles from winning: four sets and a pair, or seven pairs
  s = find('Go on, or give up the round?'); const c = Y.counts(row(s, 'Your hand')); let best = 0;
  const walk = (i, sets, parts, pair) => { best = Math.max(best, 2 * sets + Math.min(parts, 4 - sets) + pair); if (i > 33) return; walk(i + 1, sets, parts, pair);
    for (const [g, a, b, d] of [[[0, 0, 0], 1, 0, 0], [[0, 1, 2], 1, 0, 0], [[0, 0], 0, 1, 0], [[0, 0], 0, 0, 1], [[0, 1], 0, 1, 0], [[0, 2], 0, 1, 0]]) { if ((d && pair) || (Math.max(...g) && (i > 26 || i % 9 + Math.max(...g) > 8))) continue;
      const need = {}; g.forEach(k => { need[i + k] = (need[i + k] || 0) + 1; }); if (Object.keys(need).some(k => c[k] < need[k])) continue; for (const k in need) c[k] -= need[k]; walk(i, sets + a, parts + b, pair + d); for (const k in need) c[k] += need[k]; } };
  walk(0, 0, 0, 0);
  assert(row(s, 'Your hand').length === 13 && 9 - best === 4, `four tiles from winning (${9 - best})`);
}
{ // paying
  let s = find('Add up the han'); const hand = row(s, 'Your winning'), last = hand[hand.length - 1], w = win(hand.slice(0, -1), last, { riichi: 1, dora: row(s, 'The dora') });
  assert(String(w.han) === right(s) && ids(w).sort().join() === 'riichi,simples' && w.bonus.length === 1, 'riichi, all simples and one dora');
  const paid = (han, dealer, more = {}) => Y.pay({ base: Y.price(han, 30).base, winner: 0, dealer, from: 1, ...more });
  assert([1000, 2000, 4000, 8000].every((n, i) => Math.abs(paid(i + 1, 2)[0] - n) <= n * .05) && paid(5, 2)[0] === 8000 && paid(6, 2)[0] === 12000 && paid(8, 2)[0] === 16000, 'about 1,000, 2,000, 4,000 and 8,000');
  assert(paid(5, 0)[0].toLocaleString('en') === right(find('From han to points')), 'the dealer’s 5 han');
  assert((-paid(5, 2, { from: null })[2]).toLocaleString('en') === right(find('When you draw it yourself')) && paid(5, 2, { from: null })[1] === -2000, 'and half of it from the dealer');
  assert(paid(5, 2, { repeats: 1 })[0] - paid(5, 2)[0] === 300 && paid(5, 2, { from: null, repeats: 1 })[0] - paid(5, 2, { from: null })[0] === 300, 'a repeat adds 300');
  s = find('The scoring list'); assert(ids(win(row(s, 'One').slice(1), row(s, 'One')[0])).includes('pairs'), 'seven pairs');
}
{ // the scoring list
  const all = S.GROUPS.flatMap(g => g.items), listed = all.flatMap(i => i[0]);
  assert(listed.length === new Set(listed).size && Object.keys(Y.LIST).every(id => listed.includes(id)) && listed.every(id => Y.LIST[id]), 'every pattern, once');
  for (const [list, what, hand, called] of all) {
    assert(/^[A-Z1][^“”]*\.$/.test(what), `${list}: a plain sentence`);
    if (!hand) { assert(!/^(simples|pinfu)$/.test(list[0]), 'an example is missing'); continue; }
    const groups = S.tilesOf(hand), kan = g => g.length > 3 && new Set(g).size === 1, shut = groups.filter(kan).map(g => ({ type: 'kan', tiles: g, closed: true })), own = groups.filter(g => !kan(g)), open = (called || []).map(m => S.tilesOf(m)[0]);
    const melds = called ? [...open.filter(m => m.length < 4).map(pon), ...open.filter(m => m.length > 3).map(m => ({ type: 'kan', tiles: m, closed: false }))] : shut;
    const rest = groups.filter(g => !called || !open.some(m => m.join() === g.join())), tiles = rest.filter(g => !kan(g)).flat();
    const got = tiles.map(t => ids(Y.score({ hand: tiles, tile: t, melds, tsumo: true, seat: 'E', round: 'S' })));
    assert(tiles.length + melds.length * 3 === 14 && got.some(l => list.some(id => l.includes(id))), `${list}: its example scores it (${got[0]})`);
    if (own.length === groups.length) assert(groups.flat().length === 14, `${list}: 14 tiles`);
    const each = {}; groups.flat().forEach(t => { each[plain(t)] = (each[plain(t)] || 0) + 1; }); assert(Object.values(each).every(n => n < 5), `${list}: never five alike`);
  }
  for (const g of S.GROUPS) { const n = Number(g.title[0]); if (n < 3) assert(g.items.every(([l]) => Y.LIST[l[0]][2] === n), `${g.title}: all of them are`); if (n === 3) assert(g.items.every(([l]) => Y.LIST[l[0]][2] > 2 && Y.LIST[l[0]][2] < 13), g.title); }
  assert(S.pays.map(p => p[1]).join() === '1000,2000,3900,8000,8000,12000,16000,24000,32000' && S.pays.every(p => Math.abs(p[2] - p[1] * 1.5) <= 100), `the table of payments ${S.pays.map(p => p.join(' '))}`);
  const page = S.html(); assert(!/undefined|null|NaN|\[object/.test(page), 'whole words');
}
for (const s of steps) { const words = [s.title, s.text, s.ok, s.why, ...(s.options || [])].filter(Boolean).join(' '); assert(!/—|\bhe\b|\bshe\b|\bher\b|\bhis\b/.test(words), `${s.title}: plain words`); assert(s.text.length < 420, `${s.title}: short enough (${s.text.length})`); }
console.log(failures ? `${failures} FAILED` : `ALL TESTS PASSED (${checks} checks)`);
process.exit(failures ? 1 : 0);
