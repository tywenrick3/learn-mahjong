// game.js — game engine: dealing, turns, claims (pon/kan/ron), scoring
//
// Simplified rules for learners: no chi calls, no riichi, no furiten, and any
// complete hand (4 sets + a pair) may win.

const START_SCORE = 25000;

class MahjongEngine {
  constructor(onRender, onLog) {
    this.onRender = onRender;
    this.onLog = onLog;
    this.seatNames = ['You', 'Mei', 'Kenji', 'Hana']; // you, right, across, left
    this.roundNum = 1;
    this.scores = [START_SCORE, START_SCORE, START_SCORE, START_SCORE];
    this.gen = 0; // bumps every round so timers from an old round are ignored
    this.newRound();
  }

  newRound() {
    this.gen++;
    this.wall = shuffle(buildTileSet());
    this.deadWall = 14; // tiles reserved, drawn from the back for kan replacements
    this.players = [];
    for (let i = 0; i < 4; i++) {
      this.players.push({
        name: this.seatNames[i],
        hand: [],
        melds: [],          // { type: 'pon'|'kan', tiles: [...] }
        discards: [],
        seatWind: ['E', 'S', 'W', 'N'][i],
      });
    }
    for (let i = 0; i < 13; i++) {
      for (let p = 0; p < 4; p++) this.players[p].hand.push(this.wall.shift());
    }
    this.players.forEach(p => { p.hand = sortHand(p.hand); });

    this.current = 0;         // East (you) goes first
    this.phase = 'discard';
    this.pendingClaim = null; // { tile, from, by, options: {ron, pon, kan} }
    this.lastDiscard = null;  // { tile, from }
    this.roundOver = false;
    this.roundResult = null;
    this.winner = null;

    // The dealer starts with a 14th tile and discards first.
    const first = this.wall.shift();
    this.players[0].hand.push(first);
    this.drawnTile = first;

    this.log(`Round ${this.roundNum}. You are East, so you go first: discard a tile.`);
    this.render();
  }

  render() { if (this.onRender) this.onRender(this); }
  log(msg) { if (this.onLog) this.onLog(msg); }

  later(fn, ms) {
    const gen = this.gen;
    setTimeout(() => { if (gen === this.gen) fn(); }, ms);
  }

  wallLeft() { return Math.max(0, this.wall.length - this.deadWall); }

  // ---- drawing ----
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

  // ---- human actions ----
  humanDiscard(tileId) {
    if (this.roundOver || this.phase !== 'discard' || this.current !== 0 || this.pendingClaim) return;
    if (!this.players[0].hand.includes(tileId)) return;
    this.discard(0, tileId);
  }

  humanTsumo() {
    if (this.phase !== 'discard' || this.current !== 0 || this.roundOver) return;
    if (isWinningHand(this.players[0].hand)) {
      this.log('You win by tsumo!');
      this.endRound(0, 'tsumo', { tile: this.drawnTile });
    }
  }

  humanRon() {
    if (!this.pendingClaim || !this.pendingClaim.options.ron) return;
    const { by, from, tile } = this.pendingClaim;
    this.declareRon(by, tile, from);
  }

  humanPon() {
    if (!this.pendingClaim || !this.pendingClaim.options.pon) return;
    const { by, from, tile } = this.pendingClaim;
    this.declarePon(by, tile, from);
  }

  humanKan() {
    if (!this.pendingClaim || !this.pendingClaim.options.kan) return;
    const { by, from, tile } = this.pendingClaim;
    this.declareKan(by, tile, from);
  }

  humanPass() {
    if (!this.pendingClaim) return;
    const { from, tile } = this.pendingClaim;
    this.pendingClaim = null;
    this.log('You pass.');
    // the other players still get their chance at the tile
    this.resolveClaims(from, tile, true);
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
    this.log(`${playerIdx === 0 ? 'You discard' : p.name + ' discards'} ${tileName(tileId)}.`);
    this.render();
    this.resolveClaims(playerIdx, tileId, false);
  }

  // Offer the discarded tile around the table: wins first, then pon/kan.
  resolveClaims(from, tileId, skipHuman) {
    // 1. Ron (any player whose hand + tile wins)
    for (let i = 1; i <= 3; i++) {
      const q = (from + i) % 4;
      if (q === 0 && skipHuman) continue;
      if (!isWinningHand([...this.players[q].hand, tileId])) continue;
      if (q === 0) {
        const n = countTiles(this.players[0].hand)[tileId] || 0;
        this.pendingClaim = { tile: tileId, from, by: 0, options: { ron: true, pon: n >= 2, kan: n >= 3 } };
        this.phase = 'claim';
        this.log(`You can win on ${tileName(tileId)}.`);
        this.render();
      } else {
        this.declareRon(q, tileId, from);
      }
      return;
    }
    // 2. Pon / Kan
    for (let i = 1; i <= 3; i++) {
      const q = (from + i) % 4;
      if (q === 0 && skipHuman) continue;
      const n = countTiles(this.players[q].hand)[tileId] || 0;
      if (n < 2) continue;
      if (q === 0) {
        this.pendingClaim = { tile: tileId, from, by: 0, options: { ron: false, pon: true, kan: n >= 3 } };
        this.phase = 'claim';
        this.log(`You can call pon on ${tileName(tileId)}.`);
        this.render();
        return;
      } else if (this.aiWantsPon(q, tileId)) {
        this.declarePon(q, tileId, from);
        return;
      }
    }
    this.advanceAfterDiscard(from);
  }

  aiWantsPon(playerIdx, tileId) {
    // Always take dragons and the seat wind (they score); otherwise call about half the time.
    if (tileId[0] === 'd' || tileId === 'w' + this.players[playerIdx].seatWind) return true;
    return Math.random() < 0.5;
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
    this.log(`${playerIdx === 0 ? 'You call' : p.name + ' calls'} pon on ${tileName(tileId)}.`);
    this.pendingClaim = null;
    this.current = playerIdx;
    this.phase = 'discard';
    this.drawnTile = null;
    this.render();
    if (playerIdx !== 0) this.later(() => this.discard(playerIdx, bestDiscard(p.hand)), 700);
  }

  declareKan(playerIdx, tileId, from) {
    const p = this.players[playerIdx];
    this.takeFromDiscards(from, tileId);
    this.removeFromHand(p, tileId, 3);
    p.melds.push({ type: 'kan', tiles: [tileId, tileId, tileId, tileId] });
    this.log(`${playerIdx === 0 ? 'You call' : p.name + ' calls'} kan on ${tileName(tileId)}.`);
    this.pendingClaim = null;
    this.current = playerIdx;
    // replacement draw from the back of the wall
    if (this.wall.length === 0) { this.endRound(null, 'draw'); return; }
    const tile = this.wall.pop();
    p.hand.push(tile);
    this.drawnTile = tile;
    this.phase = 'discard';
    if (playerIdx === 0) this.log(`You draw a replacement tile: ${tileName(tile)}.`);
    this.render();
    if (playerIdx !== 0) {
      if (isWinningHand(p.hand)) {
        this.log(`${p.name} wins by tsumo!`);
        this.endRound(playerIdx, 'tsumo', { tile });
      } else {
        this.later(() => this.discard(playerIdx, bestDiscard(p.hand)), 700);
      }
    }
  }

  declareRon(playerIdx, tileId, from) {
    this.pendingClaim = null;
    this.takeFromDiscards(from, tileId);
    this.players[playerIdx].hand.push(tileId);
    this.log(`${playerIdx === 0 ? 'You win' : this.players[playerIdx].name + ' wins'} by ron!`);
    this.endRound(playerIdx, 'ron', { tile: tileId, from });
  }

  // move to next player's turn after a non-claimed discard
  advanceAfterDiscard(discarderIdx) {
    if (this.roundOver) return;
    this.current = (discarderIdx + 1) % 4;
    const next = this.current;
    this.phase = 'draw';
    this.drawnTile = null;
    this.render();
    if (next !== 0) {
      this.later(() => this.aiTurn(next), 650);
    } else {
      const tile = this.drawTile(0);
      if (tile) {
        this.phase = 'discard';
        this.log(`You draw ${tileName(tile)}.`);
        this.render();
      }
    }
  }

  aiTurn(playerIdx) {
    if (this.roundOver) return;
    const p = this.players[playerIdx];
    const tile = this.drawTile(playerIdx);
    if (!tile) return; // exhaustive draw handled in drawTile
    this.phase = 'discard';

    if (isWinningHand(p.hand)) {
      this.log(`${p.name} wins by tsumo!`);
      this.endRound(playerIdx, 'tsumo', { tile });
      return;
    }
    const best = bestDiscard(p.hand);
    this.later(() => this.discard(playerIdx, best), 450);
  }

  // ---- round end & simple scoring ----
  endRound(winnerIdx, type, info = {}) {
    if (this.roundOver) return;
    this.roundOver = true;
    this.phase = 'over';
    this.pendingClaim = null;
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
      msg = `${winnerIdx === 0 ? 'You win' : p.name + ' wins'} with ${han} han (+${points} points)!`;
    }
    this.log(msg);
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

    if (type === 'tsumo') yaku.push({ name: 'Won on your own draw (tsumo)', han: 1 });
    if (p.melds.length === 0) yaku.push({ name: 'Concealed hand (no calls)', han: 1 });

    for (const d of DRAGONS) {
      if (counts['d' + d.key] >= 3) yaku.push({ name: `Set of ${d.name}s`, han: 1 });
    }
    if (counts['w' + p.seatWind] >= 3) {
      yaku.push({ name: `Set of your seat wind (${WINDS.find(w => w.key === p.seatWind).name})`, han: 1 });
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
