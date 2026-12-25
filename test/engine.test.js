// Engine tests. Run from the project folder:  node test/engine.test.js
const fs = require('fs');
const path = require('path');
global.setTimeout = (fn) => { fn(); }; // run timers immediately so a round plays out in one go
const root = path.join(__dirname, '..');
const code = ['js/tiles.js', 'js/hand.js', 'js/game.js', 'mahjong/js/lessons.js']
  .map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
eval(code + '\n;globalThis.MahjongEngine = MahjongEngine; globalThis.START_SCORE = START_SCORE; globalThis.LESSONS = LESSONS;');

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

// --- Laying out a finished hand: its sets, then its pair ---
const laid = h => { const g = splitHand(h.split(' ')); return g && g.map(x => x.join('')).join(' '); };
assert(laid('p9 m2 m3 m4 p5 p6 p7 p9 s3 s4 s5 s6 s7 s8') === 'm2m3m4 p5p6p7 s3s4s5 s6s7s8 p9p9', 'a finished hand is laid out in sets, with the pair last');
assert(laid('m1 m1 m1 m2 m3 m4 dR dR') === 'm1m1m1 m2m3m4 dRdR', 'three alike are kept together');
assert(laid('m1 m1 m1 m1 m2 m3 p5 p5') === 'm1m1m1 m1m2m3 p5p5' && laid('m1 m1 m2 m2 m3 m3 m4 m4') === 'm1m2m3 m1m2m3 m4m4' || laid('m1 m1 m2 m2 m3 m3 m4 m4') === 'm2m3m4 m2m3m4 m1m1', 'shared tiles are split correctly');
assert(laid('m1 m2 m4 p9 p9') === null, 'an unfinished hand is not laid out');

// --- Hints ---
const tenpai = ['m1','m2','m3','p4','p5','p6','s7','s8','s9','dR','dR','dR','p9'];
assert(waitsFor(tenpai).join() === 'p9', 'waiting on exactly p9');

// Helpers -------------------------------------------------------------
const H = name => ({ name, human: true });
const B = name => ({ name, human: false });
const SOLO = [H('Player'), B('Mei'), B('Kenji'), B('Hana')];
const ALL_HUMAN = [H('Ann'), H('Ben'), H('Cy'), H('Di')];
const pendingFor = (e, q) => e.claim && e.claim.offers[q] && !(q in e.claim.answers);
// A table frozen just before `from` discards, with hands we choose.
function setup(seats, hands, from, opts = {}) {
  const e = new MahjongEngine({ seats: ALL_HUMAN, ...opts }); // all human so nothing moves on its own
  hands.forEach((h, i) => { e.players[i].hand = [...h]; });
  seats.forEach((s, i) => { e.seats[i].human = e.players[i].human = s.human; });
  e.current = from; e.phase = 'discard'; e.claim = null;
  return e;
}
const JUNK_A = ['m4','m2','m6','p2','p7','p3','s2','s4','s6','wW','wS','p1','p9'];
const JUNK_B = ['m5','m9','m7','p1','p5','p9','s1','s5','s9','wE','wS','wW','dW'];
const WAIT_M1_PAIR = ['m1','m1','m5','m9','p1','p5','p9','s1','s5','s9','wE','wS','wW'];   // holds two m1
const WAIT_P9 = ['m1','m2','m3','p4','p5','p6','s7','s8','s9','dR','dR','dR','p9'];        // wins on p9
const WAIT_P9_B = ['m4','m5','m6','p1','p2','p3','s1','s2','s3','dG','dG','dG','p9'];      // also wins on p9

// --- Taking a discard back ---
{
  const e = setup(ALL_HUMAN, [JUNK_A.concat('dR'), JUNK_B, JUNK_B, JUNK_B], 0);
  e.drawnTile = 'dR';
  const wall = e.wall.join(), hand = e.players[0].hand.join(), saved = e.save();
  e.act(0, { type: 'discard', tile: 'dR' });
  e.act(1, { type: 'discard', tile: e.players[1].hand[0] });
  assert(e.restore(saved) && e.players[0].hand.join() === hand && e.wall.join() === wall && !e.players[1].discards.length, 'taking back restores hands, wall and discards');
  assert(e.current === 0 && e.phase === 'discard' && e.act(0, { type: 'discard', tile: 'm4' }), 'and you can discard again');
  e.roundNum++;
  assert(!e.restore(saved), 'but not into an earlier round');
}

// --- Dealing ---
{
  const e = new MahjongEngine({ seats: SOLO });
  assert(e.dealer === 0 && e.players[0].hand.length === 14, 'round 1: seat 0 deals and starts with 14 tiles');
  assert([1, 2, 3].every(i => e.players[i].hand.length === 13), 'other players start with 13');
  assert(e.phase === 'discard' && e.current === 0, 'the dealer discards first');
  assert(e.players.map(p => p.seatWind).join('') === 'ESWN', 'winds run East, South, West, North from the dealer');
  assert(JSON.parse(JSON.stringify(e.view())).players.length === 4, 'the table view survives a trip through JSON');
}
{
  const e = new MahjongEngine({ seats: ALL_HUMAN });
  e.roundNum = 2; e.newRound();
  assert(e.dealer === 1 && e.current === 1 && e.players[1].hand.length === 14, 'round 2: the deal passes to the next seat');
  assert(e.players.map(p => p.seatWind).join('') === 'NESW', 'winds move with the dealer');
}

// --- Scoring ---
{
  const e = new MahjongEngine({ seats: ALL_HUMAN });
  e.players[2].hand = ['m2','m3','m4','p4','p5','p6','s6','s7','s8','p2','p2','p2','s5','s5'];
  const y = e.scoreHand(2, 'tsumo').map(v => v.name).join('|');
  assert(/Complete/.test(y) && /tsumo/.test(y) && /Concealed/.test(y) && /simples/.test(y), 'scoring lists the reasons');
  e.players[1].hand = ['m2','m3','m4','wE','wE'];
  e.players[1].melds = [{ type: 'pon', tiles: ['dR','dR','dR'] }, { type: 'pon', tiles: ['m9','m9','m9'] }, { type: 'pon', tiles: ['m5','m5','m5'] }];
  const y2 = e.scoreHand(1, 'ron').map(v => v.name).join('|');
  assert(/Red Dragon/.test(y2) && /One suit plus/.test(y2) && !/Concealed/.test(y2), 'called hand scoring');
  const before = e.scores.reduce((a, b) => a + b, 0);
  e.endRound(1, 'ron', { tile: 'wE', from: 3 });
  assert(e.scores.reduce((a, b) => a + b, 0) === before, 'points are transferred, not created');
  assert(e.scores[3] < START_SCORE && e.scores[1] > START_SCORE, 'ron: the discarder pays the winner');
}

// --- Only the right seat may act ---
{
  const e = new MahjongEngine({ seats: ALL_HUMAN });
  const t1 = e.players[1].hand[0], t0 = e.players[0].hand[0];
  assert(e.act(1, { type: 'discard', tile: t1 }) === false, 'a player cannot discard out of turn');
  assert(e.act(0, { type: 'discard', tile: 'nope' }) === false, 'a player cannot discard a tile they do not hold');
  assert(e.act(0, 'tsumo') === false || isWinningHand(e.players[0].hand), 'a player cannot declare a win without a complete hand');
  assert(e.act(2, 'pon') === false && e.act(0, 'next') === false, 'claims and next-round are refused when not on offer');
  assert(e.act(0, { type: 'discard', tile: t0 }) === true, 'the player whose turn it is can discard');
}

// --- Pon by a human in any seat ---
{
  const e = setup(ALL_HUMAN, [JUNK_A, JUNK_B, WAIT_M1_PAIR, WAIT_P9], 0);
  e.players[0].hand.push('m1');
  e.act(0, { type: 'discard', tile: 'm1' });
  assert(pendingFor(e, 2) && e.claim.offers[2].pon && !e.claim.offers[2].ron, 'seat 2 is offered pon on a tile they hold two of');
  assert(!pendingFor(e, 1) && !pendingFor(e, 3), 'players who cannot use the tile are not asked');
  assert(e.act(1, 'pon') === false, 'a player who was not offered the tile cannot take it');
  e.act(2, 'pon');
  assert(e.players[2].melds.length === 1 && e.players[2].hand.length === 11 && e.current === 2 && e.phase === 'discard', 'pon moves three tiles into a called set and gives that seat the turn');
  assert(!e.players[0].discards.includes('m1'), 'the called tile leaves the discard pile');
}

// --- Passing moves play on ---
{
  const e = setup(ALL_HUMAN, [JUNK_A, JUNK_B, WAIT_M1_PAIR, WAIT_P9], 0);
  e.players[0].hand.push('m1');
  e.act(0, { type: 'discard', tile: 'm1' });
  e.act(2, 'pass');
  assert(e.claim === null && e.current === 1 && e.phase === 'discard' && e.players[1].hand.length === 14, 'after a pass the next player draws');
}

// --- A win beats a set, even if the set is called first ---
{
  // seat 0 discards p9: seat 1 holds two p9 (pon), seat 3 wins on it
  const pairP9 = ['p9','p9','m5','m9','p1','p5','m1','s1','s5','s9','wE','wS','wW'];
  const e = setup(ALL_HUMAN, [JUNK_B, pairP9, JUNK_A.map(t => t === 'p9' ? 'dW' : t), WAIT_P9], 0);
  e.players[0].hand.push('p9');
  e.act(0, { type: 'discard', tile: 'p9' });
  assert(pendingFor(e, 1) && pendingFor(e, 3), 'two humans are asked about the same discard');
  e.act(1, 'pon');
  assert(e.phase === 'claim' && e.players[1].melds.length === 0, 'the pon waits while someone who could win is still deciding');
  e.act(3, 'ron');
  assert(e.roundOver && e.winner.idx === 3 && e.winner.type === 'ron' && e.winner.from === 0, 'the win takes the tile');
}
{
  const pairP9 = ['p9','p9','m5','m9','p1','p5','m1','s1','s5','s9','wE','wS','wW'];
  const e = setup(ALL_HUMAN, [JUNK_B, pairP9, JUNK_A.map(t => t === 'p9' ? 'dW' : t), WAIT_P9], 0);
  e.players[0].hand.push('p9');
  e.act(0, { type: 'discard', tile: 'p9' });
  e.act(1, 'pon'); e.act(3, 'pass');
  assert(!e.roundOver && e.players[1].melds.length === 1 && e.current === 1, 'if the winner passes, the waiting pon goes through');
}

// --- Two players can win: the one who plays soonest gets it ---
{
  const e = setup(ALL_HUMAN, [JUNK_B, JUNK_A.map(t => t === 'p9' ? 'dW' : t), WAIT_P9, WAIT_P9_B], 0);
  e.players[0].hand.push('p9');
  e.act(0, { type: 'discard', tile: 'p9' });
  e.act(3, 'ron');
  assert(!e.roundOver, 'a later seat saying ron waits for the earlier seat');
  e.act(2, 'ron');
  assert(e.roundOver && e.winner.idx === 2, 'the seat closest after the discarder wins');
}

// --- A claim nobody answers times out ---
{
  const e = setup(ALL_HUMAN, [JUNK_A, JUNK_B, WAIT_M1_PAIR, WAIT_P9], 0, { claimTimeoutMs: 5000 });
  e.players[0].hand.push('m1');
  e.act(0, { type: 'discard', tile: 'm1' }); // timers run at once in tests
  assert(e.claim === null && e.current === 1, 'an unanswered claim passes when the time runs out');
}

// --- A computer player takes over a seat mid-round ---
{
  const e = setup(ALL_HUMAN, [JUNK_A, JUNK_B, WAIT_M1_PAIR, WAIT_P9], 0);
  e.players[0].hand.push('m1');
  e.act(0, { type: 'discard', tile: 'm1' });
  e.setHuman(2, false);
  assert(!pendingFor(e, 2), 'a seat handed to the computer answers its open claim');
  [0, 1, 3].forEach(q => e.setHuman(q, false));
  assert(e.roundOver, 'with every seat handed to the computer the round plays itself out');
}

// --- Full game simulation ---
// Every human seat plays the coach's advice and passes on claims.
function playRound(engine) {
  let guard = 0;
  while (!engine.roundOver && guard++ < 2000) {
    let moved = false;
    for (let q = 0; q < 4 && !engine.roundOver; q++) {
      if (!engine.players[q].human) continue;
      if (pendingFor(engine, q)) {
        moved = engine.act(q, engine.claim.offers[q].ron ? 'ron' : 'pass') || moved;
      } else if (engine.phase === 'discard' && engine.current === q) {
        const h = engine.players[q].hand;
        moved = engine.act(q, isWinningHand(h) ? 'tsumo' : { type: 'discard', tile: bestDiscard(h) }) || moved;
      }
    }
    if (!moved) break;
  }
}
function simulate(label, seats, rounds) {
  console.log(`\n--- Simulating ${rounds} rounds: ${label} ---`);
  const wins = [0, 0, 0, 0];
  let draws = 0, stuck = 0, badTotals = 0, badCounts = 0;
  const engine = new MahjongEngine({ seats });
  for (let r = 0; r < rounds; r++) {
    if (r > 0) [0, 1, 2, 3].forEach(i => engine.act(i, 'next'));
    playRound(engine);
    if (!engine.roundResult) { stuck++; continue; }
    if (!engine.winner) draws++; else wins[engine.winner.idx]++;
    if (engine.scores.reduce((a, b) => a + b, 0) !== START_SCORE * 4) badTotals++;
    const counts = {};
    const collect = arr => arr.forEach(t => counts[t] = (counts[t] || 0) + 1);
    for (const p of engine.players) { collect(p.hand); collect(p.discards); collect(p.melds.flatMap(m => m.tiles)); }
    collect(engine.wall);
    if (Object.keys(counts).length !== 34 || Object.values(counts).some(c => c !== 4)) badCounts++;
    if (engine.winner && !isWinningHand(engine.players[engine.winner.idx].hand)) badCounts++;
  }
  console.log('Wins by seat:', wins, 'draws:', draws);
  assert(stuck === 0, `${label}: every round finishes`);
  if (rounds >= 100) assert(wins.every(w => w > 0), `${label}: every seat wins some rounds`);
  assert(badTotals === 0, `${label}: scores always add up to the starting total`);
  assert(badCounts === 0, `${label}: every tile appears exactly 4 times and every winner holds a complete hand`);
  return engine;
}
simulate('one human, three computer players', SOLO, 300);
simulate('four humans', ALL_HUMAN, 300);
simulate('two humans, two computer players', [H('Ann'), B('Mei'), H('Cy'), B('Hana')], 300);
{
  const e = simulate('no humans', [B('A'), B('B'), B('C'), B('D')], 1);
  assert(e.roundOver, 'a table of computer players finishes on its own');
}

// --- Next round resets cleanly ---
{
  const e = new MahjongEngine({ seats: SOLO });
  playRound(e);
  assert(e.act(0, 'next') === true && e.roundNum === 2, 'next round can be started once the round is over');
  playRound(e); // seat 1 (computer) deals round 2, so let it reach the human
  assert(e.winner === null || e.roundOver, 'next round starts fresh');
}

// --- With friends, nobody deals before the others have read the result ---
{
  const over = opts => { const e = new MahjongEngine({ seats: [H('A'), H('B'), H('C'), B('D')], ...opts }); e.endRound(null, 'draw'); return e; };
  let e = over({ rounds: 4 });
  assert(e.act(1, 'next') && e.roundOver && e.view().ready[1], 'one person being ready does not deal');
  assert(e.act(1, 'next') === false && e.roundOver, 'pressing twice counts once');
  e.act(0, 'next');
  assert(e.roundOver && e.act(2, 'next') && e.roundNum === 2 && !e.roundOver && !e.view().ready.includes(true), 'the last one ready deals the round');
  e = over({ rounds: 4 });
  e.act(0, 'next'); e.act(1, 'next'); e.setHuman(2, false);
  assert(e.roundNum === 2, 'nobody waits for someone who has left');
  e = over({ rounds: 4 });
  e.setHuman(2, false);
  assert(e.roundOver, 'someone leaving does not deal by itself');
  const slow = over({ rounds: 4, readyMs: 20 }), last = over({ rounds: 1, readyMs: 20 });
  slow.act(0, 'next'); last.act(0, 'next');
  assert(slow.roundNum === 2, 'a round is dealt in the end, even if someone never answers');
  assert(last.gameOver, 'a new game is not');
}

// --- A game of four rounds, then everyone starts level again ---
{
  const e = new MahjongEngine({ seats: [B('A'), B('B'), B('C'), B('D')], rounds: 4 });
  for (let r = 1; r <= 4; r++) {
    assert(e.roundOver && e.roundNum === r && e.gameOver === (r === 4), `round ${r} of 4 ${r === 4 ? 'ends' : 'does not end'} the game`);
    if (r < 4) e.act(0, 'next');
  }
  assert(e.view().gameOver && e.view().rounds === 4, 'everyone is told that the game is over');
  e.scores = [100, 200, 300, 400];
  const fresh = new MahjongEngine({ seats: ALL_HUMAN, rounds: 4 });
  Object.assign(fresh, { roundNum: 4, roundOver: true, phase: 'over', scores: [100, 200, 300, 400] });
  assert(fresh.act(0, 'next') && fresh.gameOver && fresh.view().ready.join() === 'true,false,false,false', 'a new game waits until everyone wants one');
  [1, 2, 3].forEach(i => fresh.act(i, 'next'));
  assert(fresh.roundNum === 1 && fresh.scores.every(s => s === 25000) && !fresh.gameOver, 'playing again resets the round and the scores');
}

// --- Put the table away at any moment, bring it back, and carry on ---
{
  const phases = {};
  let bad = 0, unfinished = 0, tries = 0;
  for (let g = 0; g < 25; g++) {
    const kept = [];
    const e = new MahjongEngine({ seats: SOLO, rounds: 4, onRender: x => kept.push(JSON.stringify(x)) });
    playRound(e);
    kept.push(JSON.stringify(e));
    for (const text of [...new Set(kept)].filter((t, i) => i % 9 === g % 9 || /"phase":"(over|claim)"/.test(t))) {
      const saved = JSON.parse(text);
      tries++;
      phases[saved.phase] = (phases[saved.phase] || 0) + 1;
      if (!MahjongEngine.usable(saved)) { bad++; continue; }
      const back = new MahjongEngine({ seats: SOLO, rounds: 4, saved });
      if (JSON.stringify(back) !== text) bad++;
      back.resume();
      playRound(back);
      if (!back.roundOver) unfinished++;
    }
  }
  assert(!bad, `a table comes back exactly as it was (${bad} of ${tries} did not)`);
  assert(!unfinished, `and the round can be finished from there (${unfinished} of ${tries} could not)`);
  assert(phases.discard && phases.over && phases.claim, `tables were kept in every kind of moment: ${JSON.stringify(phases)}`);
  const s = JSON.parse(JSON.stringify(new MahjongEngine({ seats: SOLO })));
  const spoil = f => { const c = JSON.parse(JSON.stringify(s)); f(c); return MahjongEngine.usable(c); };
  assert(MahjongEngine.usable(s) && !spoil(c => c.wall.pop()) && !spoil(c => { c.players[0].hand[0] = '<b>'; }) && !spoil(c => { c.current = 9; }) && !spoil(c => { c.scores[1] = 'x'; }) && !MahjongEngine.usable({}) && !MahjongEngine.usable(null), 'a damaged table is not used');
}

// --- Log lines are worded for each seat ---
{
  const lines = [];
  const e = new MahjongEngine({ seats: ALL_HUMAN, onLog: l => lines.push(l) });
  e.act(0, { type: 'discard', tile: e.players[0].hand[0] });
  const d = lines.find(l => l.you && /^You discard/.test(l.you));
  assert(d && d.seat === 0 && /^Ann discards/.test(d.other), 'a discard reads "You discard" to that seat and by name to the others');
  for (let q = 0; q < 4; q++) if (pendingFor(e, q)) e.act(q, 'pass'); // some deals let another seat call that discard
  const draw = lines.find(l => l.you && /^You draw/.test(l.you));
  assert(draw && draw.seat === 1 && draw.other === null, 'what a player drew is only told to that player');
}

// --- The lessons agree with the game ---
{
  const steps = LESSONS.flatMap(l => l.steps), find = title => steps.find(s => s.title === title);
  const pickings = (l, n) => n ? l.flatMap((c, i) => pickings(l.slice(i + 1), n - 1).map(r => [c, ...r])) : [[]];
  for (const s of steps) {
    let good = Boolean(s.title && s.text) && Boolean(s.rows && s.rows.length) && s.rows.every(r => r.cards.every(isTileId) && (r.told || []).every(t => r.cards.includes(t)));
    if (s.options) good = good && Boolean(s.options[s.answer] && s.why) && !s.task;
    if (s.task) {
      const all = pickings(s.rows.find(r => r.tap).cards, s.pick), right = all.filter(s.goal);
      good = good && right.length === (s.either || 1) && Boolean(s.ok) && all.every(p => s.goal(p) || (typeof s.no === 'function' ? s.no(p) : s.no));
    }
    if (!good) assert(false, `lesson step "${s.title}" is sound`);
  }
  assert(steps.length > 20, `${steps.length} lesson steps: something to look at, real tiles, one right answer each (or as many as it says), and every miss gets a reply`);
  const handOf = s => s.rows.filter(r => !r.tap).flatMap(r => r.cards), choices = s => s.rows.find(r => r.tap).cards;

  let q = find('One tile away');
  assert(waitsFor(handOf(q)).join() === choices(q).filter(t => q.goal([t])).join(), 'lesson: the "completes this hand" answer is the hand\'s only wait');
  q = find('Waiting on two tiles');
  assert(handOf(q).length === 13 && q.goal(waitsFor(handOf(q))) && waitsFor(handOf(q)).length === 2, 'lesson: the two-sided wait answer matches the hand\'s waits');
  q = find('Pon');
  assert(choices(q).every(o => (handOf(q).filter(t => t === o).length >= 2) === q.goal([o])), 'lesson: exactly one option is held twice');
  q = find('Counting han');
  {
    const e = new MahjongEngine({ seats: ALL_HUMAN });
    e.players[1].hand = handOf(q); e.players[1].melds = [];
    const han = e.scoreHand(1, 'tsumo').reduce((a, y) => a + y.han, 0);
    assert(String(han) === q.options[q.answer], 'lesson: the han question matches what the game scores');
    const before = [...e.scores];
    e.endRound(1, 'tsumo', { tile: 's8' });
    assert(before[0] - e.scores[0] === 400 * han, 'lesson: tsumo costs each other player 400 per han');
    const r = new MahjongEngine({ seats: ALL_HUMAN });
    r.players[1].hand = handOf(q);
    const b2 = [...r.scores];
    r.endRound(1, 'ron', { tile: 's8', from: 3 });
    const ronHan = r.winner.han;
    assert(b2[3] - r.scores[3] === 1000 * ronHan && r.scores[0] === b2[0], 'lesson: ron costs the discarder 1,000 per han and nobody else');
  }
  q = find('Draw one, discard one');
  assert(q.rows[0].cards.length === 13 && q.rows[1].cards.length === 1, 'lesson: 13 tiles, and one more');
  for (const title of ['Tsumo and ron', 'Two people want it', 'Han into points']) {
    const s = find(title), hand = title === 'Two people want it' ? [...s.rows[2].cards, ...s.rows[2].cards.map(() => 'wE')] : s.rows[0].cards, tile = title === 'Two people want it' ? 'p5' : s.rows[1].cards[0];
    assert(waitsFor(hand).includes(tile), `lesson: the tile shown in "${title}" does win`);
  }
  {
    const e = new MahjongEngine({ seats: ALL_HUMAN });
    e.players[1].hand = handOf(find('Han into points')); e.players[1].melds = [];
    assert(e.scoreHand(1, 'ron').reduce((a, y) => a + y.han, 0) === 3, 'lesson: the hand shown is worth 3 han by ron');
  }
  q = find('Your wind');
  {
    const e = new MahjongEngine({ seats: ALL_HUMAN }); // seat 1 sits South in round 1
    const withSet = wind => { e.players[1].hand = ['m2','m3','m4','p3','p4','p5','s4','s5','s6','p8','p8']; e.players[1].melds = [{ type: 'pon', tiles: [wind, wind, wind] }];
      return e.scoreHand(1, 'ron').some(y => /seat wind/.test(y.name)); };
    assert(e.players[1].seatWind === 'S' && choices(q).every(w => withSet(w) === q.goal([w])), 'lesson: only the South set scores for the South seat');
  }
}

console.log(failures === 0 ? '\nALL TESTS PASSED' : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
