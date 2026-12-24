// What a full riichi hand scores.  node mahjong/test/yaku.test.js
const Y = require('../js/yaku.js');
let failures = 0, checks = 0;
const assert = (ok, what) => { checks++; if (!ok) { failures++; console.log('FAIL:', what); } };
const T = s => s.trim().split(/\s+/).flatMap(g => [...g.slice(1)].map(n => g[0] + n)); // 'm123 dRRR' → tiles
const meld = s => { const closed = s[0] === '!', tiles = T(closed ? s.slice(1) : s); return { type: tiles.length > 3 ? 'kan' : tiles[0] === tiles[1] ? 'pon' : 'chi', tiles, closed }; };
// hand: your own tiles without the winning one
const win = (hand, tile, more = {}) => Y.score({ hand: [...T(hand), tile], tile, seat: 'S', round: 'E', ...more, melds: (more.melds || []).map(meld) });
const ids = r => r ? r.yaku.map(y => y.id).sort().join() : 'none';
const is = (r, yaku, han, fu, what) => assert(ids(r) === yaku.split(' ').sort().join() && r.han === han && r.fu === fu, `${what}: wanted ${yaku} ${han}/${fu}, got ${ids(r)} ${r && r.han}/${r && r.fu}`);

// ---- one hand for every pattern ----
is(win('m234 p345 s22 s678 m67', 'm5', { riichi: 1 }), 'riichi pinfu simples', 3, 30, 'riichi, all sequences, all simples');
is(win('m234 p345 s22 s678 m67', 'm8', { riichi: 1, ippatsu: true, tsumo: true }), 'riichi ippatsu tsumo pinfu simples', 5, 20, 'the same, drawn within a turn');
is(win('m234 p345 s22 s678 m67', 'm5', { riichi: 2 }), 'double pinfu simples', 4, 30, 'riichi on the first turn');
assert(win('m123 p345 s22 m99', 'm9', { melds: ['s789'] }) === null, 'a finished open hand with no pattern can’t win');
assert(win('m123 p345 s22 m99', 'm9', { melds: ['s789'], dora: ['m9'] }) === null, 'dora alone is not a pattern');
assert(win('m123 p345 s22 p789 m99', 'm9') === null, 'nor can a closed one on a discard');
is(win('m123 p345 s22 p789 m99', 'm9', { tsumo: true }), 'tsumo', 1, 30, 'a closed hand can always win on its own draw');
is(win('m223344 p567 s99 s67', 's8'), 'twin pinfu', 2, 30, 'twin sequences');
is(win('m223344 p667788 s9', 's9'), 'twoTwins', 3, 40, 'two pairs of twins, not seven pairs');
is(win('m22 p345 s67', 's8', { melds: ['dRRR', 'm678'] }), 'dR', 1, 30, 'an open set of dragons');
is(win('m22 p345 s67', 's8', { melds: ['wSSS', 'm678'] }), 'seat', 1, 30, 'your own wind');
is(win('m22 p345 s67', 's8', { melds: ['wEEE', 'm678'] }), 'round', 1, 30, 'the round’s wind');
is(win('m22 p345 s67', 's8', { melds: ['wEEE', 'm678'], seat: 'E' }), 'seat round', 2, 30, 'both at once');
assert(win('m22 p345 s67', 's8', { melds: ['wNNN', 'm678'] }) === null, 'somebody else’s wind is nothing');
is(win('m22 p345 s67', 's8', { melds: ['m678', 'p3333'], tsumo: true, afterKan: true }), 'simples kanDraw', 2, 30, 'the tile after a kan');
is(win('m22 p345 s67', 's8', { melds: ['m678', 'p999'], robbed: true }), 'rob', 1, 30, 'robbing a kan');
is(win('m22 p345 s67', 's8', { melds: ['m678', 'p999'], last: true }), 'lastDiscard', 1, 30, 'the last discard');
is(win('m22 p345 s67', 's8', { melds: ['m678', 'p999'], last: true, tsumo: true }), 'lastDraw', 1, 30, 'the last tile');
is(win('m22 p345 s67', 's8', { melds: ['m678', 'p9999'], last: true, tsumo: true, afterKan: true }), 'kanDraw', 1, 40, 'the last tile after a kan counts once');
is(win('m1133 p5588 s2299 dR', 'dR'), 'pairs', 2, 25, 'seven pairs');
assert(win('m1111 p5588 s2299 dR', 'dR') === null, 'four alike are not two pairs');
is(win('m234 p234 s23 m99 p678', 's4'), 'three pinfu', 3, 30, 'one sequence in three suits');
is(win('m234 s23 m99 p678', 's4', { melds: ['p234'] }), 'three', 1, 30, 'the same, open');
is(win('m123456 m78 p55 s234', 'm9'), 'straight pinfu', 3, 30, '1 to 9');
is(win('m12378 p55 s234', 'm9', { melds: ['m456'] }), 'straight', 1, 30, '1 to 9, open');
is(win('m123 p789 s12 wNN dRRR', 's3'), 'outside dR', 3, 40, 'an end or an honour in every set');
is(win('m123 p789 s12 m99 p111', 's3'), 'outsideAll', 3, 40, 'a 1 or a 9 in every set');
is(win('m333 p333 s33 m678 p99', 's3'), 'threeSame', 2, 40, 'one triplet in three suits');
is(win('m333 p555 s44 m678 p99', 's4', { tsumo: true }), 'threeClosed tsumo', 3, 40, 'three closed triplets');
is(win('m333 p555 s44 m678 p99', 's4', { riichi: 1 }), 'riichi', 1, 40, 'a triplet finished on a discard is not closed');
is(win('m67 p99', 'm8', { melds: ['m2222', '!p5555', 's1111'] }), 'threeKans', 2, 60, 'three kans');
is(win('m33 p55', 'm3', { melds: ['p888', 's999', 'm111'] }), 'triplets', 2, 40, 'all triplets');
is(win('dRRR dWW m23567', 'm4', { melds: ['dGGG'] }), 'littleDragons dR dG half', 6, 40, 'little three dragons');
is(win('m111 p99 s99', 's9', { melds: ['p111', 'wWWW'] }), 'ends triplets', 4, 40, 'only ends and honours');
is(win('m1199 p1199 s11 dRR dG', 'dG'), 'ends pairs', 4, 25, 'the same in pairs');
is(win('m234 m678 m111 wEE wNN', 'wE'), 'half round', 4, 50, 'one suit with honours');
is(win('m234 m67 m11', 'm8', { melds: ['m999', 'wNNN'] }), 'half', 2, 30, 'the same, open');
is(win('m234 m11 m55667 m789', 'm7'), 'full pinfu twin', 8, 30, 'one suit only');
is(win('m11234 m67', 'm8', { melds: ['m999', 'm345'] }), 'full', 5, 30, 'the same, open');

// ---- the limit hands ----
const big = (r, id, what) => assert(r && r.limit === 'yakuman' && r.base === 8000 && r.yaku.some(y => y.id === id), `${what}: ${ids(r)}`);
big(win('m19 p19 s19 wESWN dRGW', 'm1'), 'orphans', 'thirteen orphans');
big(win('m119 p19 s19 wESWN dRG', 'dW'), 'orphans', 'thirteen orphans, one wait');
big(win('m1112345678999', 'm5'), 'gates', 'nine gates');
big(win('m1112345678999', 'm1'), 'gates', 'nine gates on the 1');
big(win('m1112345678899', 'm9'), 'gates', 'nine gates from any wait');
is(win('m1112345678889', 'm9'), 'full', 6, 50, 'and not with only two 9s');
big(win('m123 p345 s22 p789 m99', 'm9', { tsumo: true, first: true, seat: 'E' }), 'heaven', 'the dealt hand');
big(win('m123 p345 s22 p789 m99', 'm9', { tsumo: true, first: true }), 'earth', 'the first draw');
big(win('m333 p555 s44 m777 p99', 's4', { tsumo: true }), 'fourClosed', 'four closed triplets');
is(win('m333 p555 s44 m777 p99', 's4'), 'threeClosed triplets', 4, 50, 'on a discard it is only three');
big(win('m333 p555 s444 m777 p9', 'p9'), 'fourClosed', 'four closed, waiting for the pair');
big(win('s2', 's2', { melds: ['m2222', '!p5555', 's1111', 'wEEEE'] }), 'fourKans', 'four kans');
big(win('s223344 s666 s88 dGG', 'dG'), 'green', 'all green, waiting for the dragon');
big(win('m111 p99 s99', 's9', { melds: ['p111', 'm999'] }), 'allEnds', 'only 1s and 9s');
big(win('wEE dRR', 'dR', { melds: ['wSSS', 'wWWW', 'dGGG'] }), 'honours', 'only honours');
big(win('wEESSWWNN dRRGGW', 'dW'), 'honours', 'only honours, in pairs');
big(win('dGG m23 dG p99', 'm4', { melds: ['dWWW', 'dRRR'] }), 'bigDragons', 'big three dragons');
big(win('wNN m23', 'm4', { melds: ['wEEE', 'wSSS', 'wWWW'] }), 'littleWinds', 'little four winds');
big(win('wNN m22', 'wN', { melds: ['wEEE', 'wSSS', 'wWWW'] }), 'bigWinds', 'big four winds');

// ---- the rule book's worked examples (section 4.3), as far as its text gives the tiles ----
const ex = (r, base, what) => assert(r && r.base === base, `${what}: ${r && r.base} (${ids(r)} ${r && r.han}/${r && r.fu})`);
ex(win('s123456 s78 m678 p44', 's9', { riichi: 1, tsumo: true }), 2000, 'example 1, 5 han: mangan');
ex(win('s123456 s78 m678 p44', 's9', { riichi: 1 }), 2000, 'example 2, 4 han 30 fu: rounded up to mangan');
const three = win('s123456 s78 p44', 's9', { melds: ['m678'], dora: ['s7'] });
assert(three.han === 2 && three.fu === 30, `example 3, an open hand with nothing to count is 30 fu: ${three.han}/${three.fu}`);
ex(win('m2233 p5566 s4 s7788', 's4', { riichi: 1, ippatsu: true, tsumo: true }), 3000, 'example 6, seven pairs: haneman');
const seven = win('m1133 p5566 s4 wEEWW', 's4');
assert(seven.han === 2 && seven.fu === 25 && Y.pay({ ...seven, winner: 0, dealer: 0, from: 1 })[0] === 2400 && Y.pay({ ...seven, winner: 1, dealer: 0, from: 2 })[1] === 1600, 'example 7, 2 han 25 fu: 2,400 or 1,600');
const eight = win('m223344 p778899 dR', 'dR', { tsumo: true });
is(eight, 'twoTwins tsumo', 4, 30, 'example 8');

// ---- fu ----
const fu = (r, n, what) => assert(r && r.fu === n, `${what}: ${r && r.fu} fu`);
fu(win('m999 p345 s22 s678 m67', 'm8', { riichi: 1 }), 40, 'a closed triplet of 9s');
fu(win('m345 s22 s678 m67', 'm8', { melds: ['!p1111'], riichi: 1 }), 70, 'a closed kan of 1s');
fu(win('m234 p345 dRR s678 m67', 'm8', { riichi: 1 }), 40, 'a pair of dragons');
fu(win('m234 p345 wEE s678 m67', 'm8', { riichi: 1, seat: 'E' }), 40, 'a wind that scores twice is still 2 fu');
fu(win('m234 p345 s22 s678 m68', 'm7', { riichi: 1 }), 40, 'the middle of a sequence');
is(win('m234 p345 s2 s345678', 's2', { riichi: 1 }), 'riichi simples', 2, 40, 'waiting for the pair');
is(win('m234 p345 s56789 m99', 's7'), 'pinfu', 1, 30, 'the reading that scores most: all sequences');
assert(win('m11122233378 dRR', 'm9', { tsumo: true }).han === 7, 'when two readings pay the same, the one with more han is shown');

// ---- dora ----
const d = win('m234 p340 s22 s678 m67', 'm5', { riichi: 1, dora: ['s2', 's6'], ura: ['m5'] });
assert(d.bonus.map(b => b.han).join() === '3,1,1' && d.han === 8 && d.limit === 'baiman', `dora, hidden dora and a red five: ${JSON.stringify(d.bonus)}`);
assert(!win('m234 p340 s22 m67', 'm5', { melds: ['s678'], ura: ['m5'] }).bonus.some(b => b.ja === 'ura dora'), 'hidden dora only after riichi');
assert('m1 m9 p9 s5 wE wN dR dG dW'.split(' ').map(Y.doraOf).join() === 'm2,m1,p1,s6,wS,wE,dW,dR,dG', 'the next tile round is the dora');
assert(Y.doraOf('m0') === 'm6', 'and after a red five the 6');

// ---- the payment tables, as the rule book prints them ----
const table = { // han: { fu: [non-dealer on a discard, from the dealer, from the others, dealer on a discard, from each] }
  1: { 30: [1000, 500, 300, 1500, 500], 40: [1300, 700, 400, 2000, 700], 50: [1600, 800, 400, 2400, 800], 60: [2000, 1000, 500, 2900, 1000], 70: [2300, 1200, 600, 3400, 1200] },
  2: { 25: [1600, 0, 0, 2400, 0], 30: [2000, 1000, 500, 2900, 1000], 40: [2600, 1300, 700, 3900, 1300], 50: [3200, 1600, 800, 4800, 1600], 60: [3900, 2000, 1000, 5800, 2000], 70: [4500, 2300, 1200, 6800, 2300] },
  3: { 25: [3200, 1600, 800, 4800, 1600], 30: [3900, 2000, 1000, 5800, 2000], 40: [5200, 2600, 1300, 7700, 2600], 50: [6400, 3200, 1600, 9600, 3200], 60: [8000, 4000, 2000, 12000, 4000] },
  4: { 20: [0, 2600, 1300, 0, 2600], 25: [6400, 3200, 1600, 9600, 3200], 30: [8000, 4000, 2000, 12000, 4000] },
  5: { 30: [8000, 4000, 2000, 12000, 4000] }, 6: { 30: [12000, 6000, 3000, 18000, 6000] }, 7: { 30: [12000, 6000, 3000, 18000, 6000] },
  8: { 30: [16000, 8000, 4000, 24000, 8000] }, 10: { 30: [16000, 8000, 4000, 24000, 8000] }, 11: { 30: [24000, 12000, 6000, 36000, 12000] }, 14: { 30: [24000, 12000, 6000, 36000, 12000] },
};
for (const [han, row] of Object.entries(table)) for (const [f, [ron, east, other, dealerRon, each]] of Object.entries(row)) {
  const { base } = Y.price(+han, +f), say = `${han} han ${f} fu`;
  if (ron) assert(Y.pay({ base, winner: 1, dealer: 0, from: 2 })[1] === ron && Y.pay({ base, winner: 0, dealer: 0, from: 2 })[0] === dealerRon, `${say} on a discard`);
  if (east) assert(Y.pay({ base, winner: 1, dealer: 0 }).join() === [-east, east + 2 * other, -other, -other].join() && Y.pay({ base, winner: 0, dealer: 0 }).join() === [3 * each, -each, -each, -each].join(), `${say} on an own draw`);
}
assert(Y.pay({ base: 8000, winner: 1, dealer: 0 }).join() === '-16000,32000,-8000,-8000', 'a limit hand');
assert(Y.pay({ base: 240, winner: 1, dealer: 0, from: 3, repeats: 2 }).join() === '0,1600,0,-1600' && Y.pay({ base: 240, winner: 1, dealer: 0, repeats: 2 }).join() === '-700,1700,-500,-500', 'two repeats add 600');
assert(Y.pay({ base: 8000, winner: 1, dealer: 0, liable: 2, repeats: 1 }).join() === '0,32300,-32300,0', 'who fed the last set pays it all on an own draw');
assert(Y.pay({ base: 8000, winner: 1, dealer: 0, from: 3, liable: 2, repeats: 1 }).join() === '0,32300,-16000,-16300', 'and half on somebody else’s discard');

// ---- what you are waiting for ----
const wait = (s, melds = []) => Y.waits(T(s), melds.map(meld)).map(t => Y.IDS[t]).join();
assert(wait('m1112345678999') === 'm1,m2,m3,m4,m5,m6,m7,m8,m9', 'nine gates waits on all nine');
assert(wait('m19 p19 s19 wESWN dRGW').split(',').length === 13, 'thirteen orphans waits on thirteen');
assert(wait('m1133 p5588 s2299 dR') === 'dR', 'seven pairs waits on one');
assert(wait('m1111', ['s123', 's456', 'p999']) === '', 'a fifth copy is nothing to wait for');
assert(wait('m067 p99 p123 s123 s45') === 's3,s6', 'a red five is a five');

console.log(failures ? `${failures} FAILED` : `ALL TESTS PASSED (${checks} checks)`);
process.exit(failures ? 1 : 0);
