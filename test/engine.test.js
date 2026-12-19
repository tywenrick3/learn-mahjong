// Engine tests. Run from the project folder:  node test/engine.test.js
const fs = require('fs');
const path = require('path');
global.setTimeout = (fn) => { fn(); }; // run timers immediately so a round plays out in one go
const root = path.join(__dirname, '..');
const code = ['js/tiles.js', 'js/hand.js', 'js/game.js']
  .map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
eval(code + '\n;globalThis.MahjongEngine = MahjongEngine; globalThis.START_SCORE = START_SCORE;');

let failures = 0;
function assert(cond, msg) {
  if (!cond) { console.log('FAIL:', msg); failures++; }
  else console.log('ok:', msg);
}

// --- Tiles ---
assert(buildTileSet().length === 136, 'tile set has 136 tiles');
assert(allTileIds().every(id => tileSVG(id).startsWith('<svg')), 'every tile has a drawn face');
assert(sortHand(['dR', 'wE', 's1', 'p9', 'm2']).join() === 'm2,p9,s1,wE,dR', 'hand sorts by suit then honors');

// --- Win detection ---
assert(isWinningHand(['m1','m2','m3','p4','p5','p6','s7','s8','s9','dR','dR','dR','p9','p9']), 'standard 14-tile win detected');
assert(!isWinningHand(['m1','m2','m4','p4','p5','p6','s7','s8','s9','dR','dR','dR','p9','p9']), 'non-winning hand rejected');
assert(isWinningHand(['m1','m1','m1','p2','p2','p2','s3','s3','s3','dG','dG','dG','wE','wE']), 'all-triplets win');
assert(isWinningHand(['m1','m2','m3','m4','m5','m6','p1','p2','p3','s1','s2','s3','dR','dR']), 'sequences + pair');
assert(!isWinningHand(['m1','m2','m3','p4','p5','p6','s7','s8','s9','dR','dR','dR','p9']), '13 tiles is not a win');
assert(isWinningHand(['m1','m2','m3','p4','p5','p6','s7','s8','s9','p9','p9']), '11 tiles wins when one set is already called');

// --- Hints ---
const tenpai = ['m1','m2','m3','p4','p5','p6','s7','s8','s9','dR','dR','dR','p9'];
assert(waitsFor(tenpai).join() === 'p9', 'waiting on exactly p9');
const adv = discardAdvice([...tenpai, 'wN']);
assert(['wN', 'p9'].includes(adv.tile) && adv.waits.length === 1, 'advice finds a discard that leaves you one tile away');
const adv2 = discardAdvice(['m2','m3','m4','m7','p1','p5','s8','wN','dW','m9','p9','s1','wE','p6']);
assert(isTileId(adv2.tile) && adv2.waits.length === 0 && adv2.reason, 'advice works when far from winning');

// --- Dealer starts with 14 tiles ---
{
  const e = new MahjongEngine(null, null);
  assert(e.players[0].hand.length === 14, 'dealer (you) starts with 14 tiles');
  assert([1, 2, 3].every(i => e.players[i].hand.length === 13), 'other players start with 13');
  assert(e.phase === 'discard' && e.current === 0, 'you discard first');
}

// --- Scoring ---
{
  const e = new MahjongEngine(null, null);
  e.players[2].hand = ['m2','m3','m4','p4','p5','p6','s6','s7','s8','p2','p2','p2','s5','s5'];
  const y = e.scoreHand(2, 'tsumo').map(v => v.name).join('|');
  assert(/Complete/.test(y) && /tsumo/.test(y) && /Concealed/.test(y) && /simples/.test(y), 'scoring lists the reasons');
  e.players[1].hand = ['m2','m3','m4','wE','wE'];
  e.players[1].melds = [{ type: 'pon', tiles: ['dR','dR','dR'] }, { type: 'pon', tiles: ['m9','m9','m9'] }, { type: 'pon', tiles: ['m5','m5','m5'] }];
  const y2 = e.scoreHand(1, 'ron').map(v => v.name).join('|');
  assert(/Red Dragon/.test(y2) && /One suit plus/.test(y2) && !/Concealed/.test(y2), 'called hand scoring');
  const before = e.scores.reduce((a, b) => a + b, 0);
  e.players[1].hand.push('wE'); e.players[1].hand.pop();
  e.endRound(1, 'ron', { tile: 'wE', from: 3 });
  assert(e.scores.reduce((a, b) => a + b, 0) === before, 'points are transferred, not created');
  assert(e.scores[3] < START_SCORE && e.scores[1] > START_SCORE, 'ron: the discarder pays the winner');
}

// --- Passing lets other players claim ---
{
  const e = new MahjongEngine(null, null);
  e.players[0].hand = ['m1','m1','m5','m9','p1','p5','p9','s1','s5','s9','wE','wS','wW'];
  e.players[1].hand = ['dG','m2','m3','p4','p5','p6','s7','s8','s9','dR','dR','dR','p8'];
  e.players[2].hand = ['m1','m2','m3','p4','p5','p6','s7','s8','s9','dR','wN','wN','p9'];
  e.players[3].hand = ['m4','m2','m6','p2','p7','p3','s2','s4','s6','wW','wS','p1','p9'];
  e.current = 3; e.phase = 'discard';
  e.players[3].hand.push('m1');
  // stop the chain after the claim prompt
  e.discard(3, 'm1');
  assert(e.pendingClaim && e.pendingClaim.options.pon && !e.pendingClaim.options.ron, 'you are offered pon on a tile you hold two of');
  e.humanPon();
  assert(e.players[0].melds.length === 1 && e.players[0].hand.length === 11 && e.current === 0, 'pon moves three tiles into a called set');
  assert(!e.players[3].discards.includes('m1'), 'the called tile leaves the discard pile');
}

// --- Full game simulation ---
function playRound(engine) {
  let guard = 0;
  while (!engine.roundOver && guard++ < 500) {
    if (engine.pendingClaim) { engine.humanPass(); continue; }
    if (engine.phase === 'discard' && engine.current === 0) {
      const h = engine.players[0].hand;
      if (isWinningHand(h)) { engine.humanTsumo(); continue; }
      engine.humanDiscard(discardAdvice(h).tile);
    } else break;
  }
}
console.log('\n--- Simulating 300 full rounds ---');
const outcomes = { you: 0, others: 0, draw: 0 };
let stuck = 0, badTotals = 0, badCounts = 0;
for (let r = 0; r < 300; r++) {
  const engine = new MahjongEngine(null, null);
  playRound(engine);
  if (!engine.roundResult) { stuck++; continue; }
  if (!engine.winner) outcomes.draw++;
  else if (engine.winner.idx === 0) outcomes.you++;
  else outcomes.others++;
  if (engine.scores.reduce((a, b) => a + b, 0) !== START_SCORE * 4) badTotals++;
  const counts = {};
  const collect = arr => arr.forEach(t => counts[t] = (counts[t] || 0) + 1);
  for (const p of engine.players) { collect(p.hand); collect(p.discards); collect(p.melds.flatMap(m => m.tiles)); }
  collect(engine.wall);
  if (Object.keys(counts).length !== 34 || Object.values(counts).some(c => c !== 4)) badCounts++;
  if (engine.winner && !isWinningHand(engine.players[engine.winner.idx].hand)) badCounts++;
}
console.log('Outcomes:', outcomes);
assert(stuck === 0, 'every round finishes');
assert(outcomes.you > 0, 'you can win rounds (the dealer is no longer a tile short)');
assert(outcomes.others > 0, 'the other players win rounds too');
assert(badTotals === 0, 'scores always add up to the starting total');
assert(badCounts === 0, 'every tile appears exactly 4 times and every winner holds a complete hand');

// --- Next round resets cleanly ---
{
  const e = new MahjongEngine(null, null);
  playRound(e);
  e.roundNum++; e.newRound();
  assert(!e.roundOver && e.winner === null && e.players[0].hand.length === 14, 'next round starts fresh');
}

console.log(failures === 0 ? '\nALL TESTS PASSED' : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
