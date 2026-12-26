// game.js — game engine: dealing, turns, claims (pon/kan/ron), scoring
//
// Simplified rules for learners: no chi calls, no riichi, no furiten, and any
// complete hand (4 sets + a pair) may win.
//
// Any seat can be a human or a computer player. Humans act through
// act(seat, action); computer players act on their own. The engine never
// assumes which seat is "you": log lines carry both wordings and view()
// returns plain data, so the same state can be drawn from any seat.

const START_SCORE = 25000;
const WIND_ORDER = ['E', 'S', 'W', 'N'];
// everything that has to be kept to carry on later
const KEPT = ['rounds', 'roundNum', 'dealer', 'wall', 'deadWall', 'seats', 'players', 'scores', 'current', 'phase', 'claim', 'lastDiscard', 'drawnTile', 'roundOver', 'roundResult', 'winner'];
const DEFAULT_SEATS = [
  { name: 'Player', human: true },
  { name: 'Mei', human: false },
  { name: 'Kenji', human: false },
  { name: 'Hana', human: false },
];

class MahjongEngine {
  // opts: { seats: [{ name, human }] x4, onRender(engine), onLog(entry), claimTimeoutMs, dealMs,
  //   readyMs (how long the others get to read a result once someone is ready for the next round,
  //   0 = as long as they like), rounds (0 = play on for ever), saved (from toJSON; call resume() once you are ready to draw) }
  constructor(opts = {}) {
    this.onRender = opts.onRender || null;
    this.onLog = opts.onLog || null;
    this.seats = (opts.seats || DEFAULT_SEATS).map(s => ({ name: s.name, human: !!s.human }));
    this.claimTimeoutMs = opts.claimTimeoutMs || 0; // 0 = wait for humans forever
    this.dealMs = opts.dealMs || 0; // how long the table spends on the deal before a computer player starts
    this.readyMs = opts.readyMs || 0;
    this.rounds = opts.rounds || 0;
    this.ready = []; // seats that have finished reading the result
    this.roundNum = 1;
    this.scores = [START_SCORE, START_SCORE, START_SCORE, START_SCORE];
    this.setUp(opts);
    this.gen = 0;  // bumps every round so timers from an old round are ignored
    this.turn = 0; // bumps whenever someone gets a hand to play, so stale timers are ignored
    if (opts.saved) this.bringBack(opts.saved); else this.newRound();
  }

  setUp() {} // for what another set of rules needs before the first deal (mahjong/js/riichi.js)

  get gameOver() { return this.roundOver && this.rounds > 0 && this.roundNum >= this.rounds; }

  // ---- putting the table away and bringing it back ----
  toJSON() {
    const s = {};
    for (const k of KEPT) s[k] = this[k];
    return s;
  }

  // Is this a table we could carry on with? Every tile has to be there, four of each.
  static usable(s) {
    try {
      const seat = i => [0, 1, 2, 3].includes(i), count = {};
      const add = l => l.every(t => isTileId(t) && (count[t] = (count[t] || 0) + 1));
      return s.players.length === 4 && s.seats.length === 4 && s.scores.length === 4 && s.scores.every(Number.isFinite) && s.roundNum > 0
        && add(s.wall) && s.players.every(p => add(p.hand) && add(p.discards) && p.melds.every(m => add(m.tiles) && ['pon', 'kan'].includes(m.type)) && WIND_ORDER.includes(p.seatWind))
        && allTileIds().every(t => count[t] === 4) && ['draw', 'discard', 'claim', 'over'].includes(s.phase) && seat(s.current) && seat(s.dealer)
        && (s.phase !== 'claim' || (isTileId(s.claim.tile) && seat(s.claim.from) && Boolean(s.claim.offers && s.claim.answers))) && (s.phase === 'over') === s.roundOver && (!s.winner || seat(s.winner.idx));
    } catch (err) { return false; }
  }

  bringBack(saved) {
    const s = JSON.parse(JSON.stringify(saved)), human = this.seats;
    for (const k of KEPT) this[k] = s[k];
    this.seats.forEach((x, i) => { x.human = this.players[i].human = human[i].human; }); // who is here now
  }

  // Go on from wherever a table that was brought back had got to
  resume() {
    this.render();
    if (this.phase === 'draw') this.later(() => { if (this.phase === 'draw') this.startTurn(this.current); }, 650);
    else if (this.phase === 'discard') this.nudge(this.current);
    else if (this.phase === 'claim') {
      this.askInTime(this.claim);
      [0, 1, 2, 3].forEach(q => this.nudge(q));
    }
  }

  newRound() {
    this.gen++;
    this.ready = [];
    this.dealer = (this.roundNum - 1) % 4; // the deal passes around the table each round
    this.wall = shuffle(buildTileSet());
    this.deadWall = 14; // tiles reserved, drawn from the back for kan replacements
    this.players = this.seats.map((s, i) => ({
      name: s.name,
      human: s.human,
      hand: [],
      melds: [],          // { type: 'pon'|'kan', tiles: [...] }
      discards: [],
      seatWind: WIND_ORDER[(i - this.dealer + 4) % 4],
    }));
    for (let i = 0; i < 13; i++) {
      for (let p = 0; p < 4; p++) this.players[p].hand.push(this.wall.shift());
    }
    this.players.forEach(p => { p.hand = sortHand(p.hand); });

    this.current = this.dealer;
    this.phase = 'draw';      // 'draw' | 'discard' | 'claim' | 'over'
    this.claim = null;        // { tile, from, offers: {seat: {ron,pon,kan}}, answers: {seat: 'ron'|'pon'|'kan'|'pass'} }
    this.lastDiscard = null;  // { tile, from }
    this.drawnTile = null;
    this.roundOver = false;
    this.roundResult = null;
    this.winner = null;

    const round = `Round ${this.roundNum}${this.rounds ? ` of ${this.rounds}` : ''}.`;
    this.say(this.dealer,
      `${round} You are East, so you go first: discard a tile.`,
      `${round} ${this.players[this.dealer].name} is East and goes first.`);
    // The dealer starts with a 14th tile and discards first.
    this.startTurn(this.dealer, true);
  }

  // ---- output ----
  render() { if (this.onRender) this.onRender(this); }

  // A log line worded two ways: `you` for the player in that seat, `other` for
  // everyone else. Either may be null (e.g. nobody else sees what you drew).
  say(seat, you, other) { if (this.onLog) this.onLog({ seat, you, other }); }
  log(msg) { this.say(null, msg, msg); }

  // Plain-data picture of the whole table, safe to send as JSON.
  view() {
    return {
      roundNum: this.roundNum,
      rounds: this.rounds,
      gameOver: this.gameOver,
      dealer: this.dealer,
      scores: [...this.scores],
      current: this.current,
      phase: this.phase,
      drawnTile: this.drawnTile,
      lastDiscard: this.lastDiscard,
      claim: this.claim,
      roundOver: this.roundOver,
      winner: this.winner,
      ready: [0, 1, 2, 3].map(i => Boolean(this.ready[i])),
      wallLeft: this.wallLeft(),
      players: this.players.map(p => ({
        name: p.name, human: p.human, seatWind: p.seatWind,
        hand: [...p.hand], melds: p.melds, discards: [...p.discards],
      })),
    };
  }

  // Taking a discard back, when you play alone: keep the table as it is before
  // the discard, and put it back later. Timers from the undone moves are dropped.
  save() {
    const { roundNum, wall, players, scores, current, phase, claim, lastDiscard, drawnTile } = this;
    return JSON.stringify({ roundNum, wall, players, scores, current, phase, claim, lastDiscard, drawnTile });
  }

  restore(saved) {
    const s = JSON.parse(saved);
    if (this.roundOver || s.roundNum !== this.roundNum) return false;
    this.gen++;
    this.turn++;
    Object.assign(this, s);
    this.render();
    return true;
  }

  later(fn, ms) {
    const gen = this.gen;
    setTimeout(() => { if (gen === this.gen) fn(); }, ms);
  }

  wallLeft() { return Math.max(0, this.wall.length - this.deadWall); }

  // ---- who controls a seat ----
  // Switch a seat between human and computer at any time (someone joins,
  // leaves, or comes back). A computer player picks up wherever the human left off.
  setHuman(seat, human, name) {
    this.seats[seat].human = this.players[seat].human = !!human;
    if (name) this.seats[seat].name = this.players[seat].name = name;
    if (this.roundOver && !human) {
      this.ready[seat] = false;
      if (this.ready.includes(true) && this.allReady()) { this.dealOn(); return; } // nobody left to wait for
    }
    this.render();
    if (!human) this.nudge(seat);
  }

  // If this seat is a computer player with something to do, do it.
  nudge(seat, delay = 450) {
    const p = this.players[seat];
    if (this.roundOver || p.human) return;
    if (this.phase === 'claim' && this.claim && this.claim.offers[seat] && !(seat in this.claim.answers)) {
      this.claim.answers[seat] = this.botClaimAnswer(seat, this.claim.offers[seat], this.claim.tile);
      this.settleClaim();
      return;
    }
    if (this.phase === 'discard' && this.current === seat) {
      if (isWinningHand(p.hand)) { this.tsumo(seat); return; }
      const turn = this.turn;
      this.later(() => {
        if (turn !== this.turn || this.phase !== 'discard' || this.current !== seat || p.human) return;
        this.discard(seat, bestDiscard(p.hand));
      }, delay);
    }
  }

  // ---- actions from human players ----
  // action: 'tsumo' | 'ron' | 'pon' | 'kan' | 'pass' | 'next' | { type: 'discard', tile }
  // Returns true if the action was legal and applied.
  act(seat, action) {
    const type = typeof action === 'string' ? action : action && action.type;
    const p = this.players[seat];
    if (!p) return false;

    if (type === 'next') {
      if (!this.roundOver) return false;
      if (this.ready[seat]) return false;
      const first = !this.ready.includes(true);
      this.ready[seat] = true;
      if (this.allReady()) { this.dealOn(); return true; }
      // a new game waits for everyone; a round does not wait for ever
      if (first && this.readyMs && !this.gameOver) this.later(() => this.dealOn(), this.readyMs);
      this.render();
      return true;
    }
    if (this.roundOver) return false;

    if (type === 'discard' || type === 'tsumo') {
      if (this.phase !== 'discard' || this.current !== seat) return false;
      if (type === 'tsumo') {
        if (!this.drawnTile || !isWinningHand(p.hand)) return false; // after a call nothing was drawn
        this.tsumo(seat);
        return true;
      }
      if (!p.hand.includes(action.tile)) return false;
      this.discard(seat, action.tile);
      return true;
    }

    if (type === 'ron' || type === 'pon' || type === 'kan' || type === 'pass') {
      const c = this.claim;
      if (this.phase !== 'claim' || !c || !c.offers[seat] || seat in c.answers) return false;
      if (type !== 'pass' && !c.offers[seat][type]) return false;
      c.answers[seat] = type;
      if (type === 'pass') this.say(seat, 'You pass.', null);
      this.settleClaim();
      return true;
    }
    return false;
  }

  // The next round is dealt once every person at the table has read the result
  allReady() { return this.players.every((p, i) => !p.human || this.ready[i]); }
  dealOn() {
    if (this.gameOver) { this.roundNum = 1; this.scores = this.scores.map(() => START_SCORE); }
    else this.roundNum++;
    this.newRound();
  }

  // ---- turns ----
  drawTile(playerIdx) {
    if (this.wall.length <= this.deadWall) {
      this.endRound(null, 'draw');
      return null;
    }
    const tile = this.wall.shift();
    this.players[playerIdx].hand.push(tile);
    this.drawnTile = tile;
    return tile;
  }

  startTurn(seat, firstOfRound) {
    if (this.roundOver) return;
    this.current = seat;
    this.claim = null;
    const tile = this.drawTile(seat);
    if (!tile) return; // the wall ran out; drawTile ended the round
    this.phase = 'discard';
    this.turn++;
    if (!firstOfRound) this.say(seat, `You draw ${tileName(tile)}.`, null);
    this.render();
    this.nudge(seat, firstOfRound ? 450 + this.dealMs : undefined);
  }

  tsumo(seat) {
    this.say(seat, 'You win by tsumo!', `${this.players[seat].name} wins by tsumo!`);
    this.endRound(seat, 'tsumo', { tile: this.drawnTile });
  }

  // move to the next player's turn after a discard nobody claimed
  advance(discarderIdx) {
    if (this.roundOver) return;
    const next = (discarderIdx + 1) % 4;
    this.current = next;
    this.phase = 'draw';
    this.drawnTile = null;
    this.claim = null;
    this.render();
    if (this.players[next].human) {
      this.startTurn(next);
    } else {
      this.later(() => {
        if (this.phase === 'draw' && this.current === next) this.startTurn(next);
      }, 650);
    }
  }

  // ---- discards & claims ----
  discard(playerIdx, tileId) {
    const p = this.players[playerIdx];
    const idx = p.hand.indexOf(tileId);
    if (idx === -1) return; // tile not in hand — ignore stale calls
    p.hand.splice(idx, 1);
    p.hand = sortHand(p.hand);
    this.drawnTile = null;
    this.lastDiscard = { tile: tileId, from: playerIdx };
    p.discards.push(tileId);
    this.say(playerIdx, `You discard ${tileName(tileId)}.`, `${p.name} discards ${tileName(tileId)}.`);
    this.render();
    this.openClaims(playerIdx, tileId);
  }

  // Offer the discarded tile around the table. Computer players answer at
  // once; humans are asked and the round waits for them.
  openClaims(from, tileId) {
    const offers = {}, answers = {};
    const waiting = [];
    for (let i = 1; i <= 3; i++) {
      const q = (from + i) % 4;
      const p = this.players[q];
      const n = countTiles(p.hand)[tileId] || 0;
      const o = { ron: isWinningHand([...p.hand, tileId]), pon: n >= 2, kan: n >= 3 };
      if (!o.ron && !o.pon) continue;
      offers[q] = o;
      if (p.human) waiting.push(q);
      else answers[q] = this.botClaimAnswer(q, o, tileId);
    }
    if (Object.keys(offers).length === 0) { this.advance(from); return; }

    const claim = { tile: tileId, from, offers, answers };
    this.claim = claim;
    this.phase = 'claim';
    for (const q of waiting) {
      this.say(q, `You can ${offers[q].ron ? 'win' : 'call pon'} on ${tileName(tileId)}.`, null);
    }
    if (waiting.length) this.askInTime(claim);
    this.settleClaim();
  }

  // Nobody can hold up a shared table for ever
  askInTime(claim) {
    if (!this.claimTimeoutMs) return;
    this.later(() => {
      if (this.claim !== claim) return;
      for (const q of Object.keys(claim.offers)) if (!(q in claim.answers)) claim.answers[q] = 'pass';
      this.settleClaim();
    }, this.claimTimeoutMs);
  }

  botClaimAnswer(seat, offer, tileId) {
    if (offer.ron) return 'ron';
    return offer.pon && this.aiWantsPon(seat, tileId) ? 'pon' : 'pass';
  }

  aiWantsPon(playerIdx, tileId) {
    // Always take dragons and the seat wind (they score); otherwise call about half the time.
    if (tileId[0] === 'd' || tileId === 'w' + this.players[playerIdx].seatWind) return true;
    return Math.random() < 0.5;
  }

  // Decide the claim once enough answers are in. A win beats a set; if two
  // players can win, the one who plays soonest after the discarder gets it.
  settleClaim() {
    const c = this.claim;
    if (!c || this.phase !== 'claim') return;
    const order = [1, 2, 3].map(i => (c.from + i) % 4).filter(q => c.offers[q]);
    for (const q of order) {
      if (!c.offers[q].ron) continue;
      if (!(q in c.answers)) { this.render(); return; }       // still deciding, and has priority
      if (c.answers[q] === 'ron') { this.declareRon(q, c.tile, c.from); return; }
    }
    for (const q of order) {
      if (!c.offers[q].pon) continue;
      if (!(q in c.answers)) { this.render(); return; }
      if (c.answers[q] === 'kan') { this.declareKan(q, c.tile, c.from); return; }
      if (c.answers[q] === 'pon') { this.declarePon(q, c.tile, c.from); return; }
    }
    this.claim = null; // everyone passed
    this.advance(c.from);
  }

  takeFromDiscards(from, tileId) {
    const pile = this.players[from].discards;
    const dIdx = pile.lastIndexOf(tileId);
    if (dIdx !== -1) pile.splice(dIdx, 1);
    this.lastDiscard = null;
  }

  removeFromHand(p, tileId, n) {
    for (let i = 0; i < n; i++) {
      const hIdx = p.hand.indexOf(tileId);
      if (hIdx !== -1) p.hand.splice(hIdx, 1);
    }
  }

  declarePon(playerIdx, tileId, from) {
    const p = this.players[playerIdx];
    this.takeFromDiscards(from, tileId);
    this.removeFromHand(p, tileId, 2);
    p.melds.push({ type: 'pon', tiles: [tileId, tileId, tileId] });
    this.say(playerIdx, `You call pon on ${tileName(tileId)}.`, `${p.name} calls pon on ${tileName(tileId)}.`);
    this.claim = null;
    this.current = playerIdx;
    this.phase = 'discard';
    this.drawnTile = null;
    this.turn++;
    this.render();
    this.nudge(playerIdx, 700);
  }

  declareKan(playerIdx, tileId, from) {
    const p = this.players[playerIdx];
    this.takeFromDiscards(from, tileId);
    this.removeFromHand(p, tileId, 3);
    p.melds.push({ type: 'kan', tiles: [tileId, tileId, tileId, tileId] });
    this.say(playerIdx, `You call kan on ${tileName(tileId)}.`, `${p.name} calls kan on ${tileName(tileId)}.`);
    this.claim = null;
    this.current = playerIdx;
    // replacement draw from the back of the wall
    if (this.wall.length === 0) { this.endRound(null, 'draw'); return; }
    const tile = this.wall.pop();
    p.hand.push(tile);
    this.drawnTile = tile;
    this.phase = 'discard';
    this.turn++;
    this.say(playerIdx, `You draw a replacement tile: ${tileName(tile)}.`, null);
    this.render();
    this.nudge(playerIdx, 700);
  }

  declareRon(playerIdx, tileId, from) {
    this.claim = null;
    this.takeFromDiscards(from, tileId);
    this.players[playerIdx].hand.push(tileId);
    this.say(playerIdx, 'You win by ron!', `${this.players[playerIdx].name} wins by ron!`);
    this.endRound(playerIdx, 'ron', { tile: tileId, from });
  }

  // ---- round end & simple scoring ----
  endRound(winnerIdx, type, info = {}) {
    if (this.roundOver) return;
    this.roundOver = true;
    this.phase = 'over';
    this.claim = null;
    let msg;
    if (winnerIdx === null) {
      msg = 'The wall ran out, so this round is a draw.';
    } else {
      const p = this.players[winnerIdx];
      p.hand = sortHand(p.hand);
      const yaku = this.scoreHand(winnerIdx, type);
      const han = yaku.reduce((a, y) => a + y.han, 0);
      let points;
      if (type === 'ron') {
        points = han * 1000;
        this.scores[info.from] -= points;
      } else {
        const each = han * 400;
        points = each * 3;
        for (let i = 0; i < 4; i++) if (i !== winnerIdx) this.scores[i] -= each;
      }
      this.scores[winnerIdx] += points;
      this.winner = { idx: winnerIdx, type, yaku, han, points, tile: info.tile || null, from: info.from };
      msg = `${p.name} wins with ${han} han (+${points} points)!`;
      this.say(winnerIdx, `You win with ${han} han (+${points} points)!`, msg);
    }
    if (winnerIdx === null) this.log(msg);
    this.roundResult = msg;
    this.render();
  }

  // Returns the list of scoring reasons: [{ name, han }]
  scoreHand(playerIdx, type) {
    const p = this.players[playerIdx];
    const hand = p.hand;
    const all = hand.concat(p.melds.flatMap(m => m.tiles.slice(0, 3)));
    const counts = countTiles(all);
    const yaku = [{ name: 'Complete hand', han: 1 }];

    if (type === 'tsumo') yaku.push({ name: 'Won on own draw (tsumo)', han: 1 });
    if (p.melds.length === 0) yaku.push({ name: 'Concealed hand (no calls)', han: 1 });

    for (const d of DRAGONS) {
      if (counts['d' + d.key] >= 3) yaku.push({ name: `Set of ${d.name}s`, han: 1 });
    }
    if (counts['w' + p.seatWind] >= 3) {
      yaku.push({ name: `Set of seat wind (${WINDS.find(w => w.key === p.seatWind).name})`, han: 1 });
    }

    // all triplets: the concealed part is one pair plus triplets (calls are always triplets here)
    const vals = Object.values(countTiles(hand));
    if (vals.filter(v => v === 2).length === 1 && vals.every(v => v === 2 || v === 3)) {
      yaku.push({ name: 'All triplets', han: 2 });
    }

    if (all.every(t => !isHonor(t) && t[1] >= '2' && t[1] <= '8')) {
      yaku.push({ name: 'All simples (no 1s, 9s, winds or dragons)', han: 1 });
    }

    const suits = new Set(all.filter(t => !isHonor(t)).map(t => t[0]));
    const honors = all.some(isHonor);
    if (suits.size === 1 && honors) yaku.push({ name: 'One suit plus winds and dragons', han: 2 });
    if (suits.size === 1 && !honors) yaku.push({ name: 'One suit only', han: 5 });
    if (suits.size === 0) yaku.push({ name: 'All winds and dragons', han: 8 });

    return yaku;
  }
}
