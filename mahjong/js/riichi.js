// riichi.js — full riichi, on top of the simple game in js/game.js: chi, every kind of kan,
// riichi and its bet, patterns, dora, furiten, dealer repeats, and payment when the wall runs
// out. What a hand scores is worked out in yaku.js.
//
// The rules are the European rule book's (2025), plus red fives. There is no placement bonus,
// no round called off early, and no penalty, as nothing illegal can be played.

const riichiRules = (() => {
  const { waits, score, pay, doraOf } = typeof yaku !== 'undefined' ? yaku : require('./yaku.js');
  const NAMES = t => yaku.IDS[t], same = (a, b) => plain(a) === plain(b);
  const without = (hand, ...tiles) => { const h = [...hand]; for (const t of tiles) h.splice(h.indexOf(t), 1); return h; };
  const holds = (hand, t) => hand.filter(x => same(x, t));
  // From these, take n copies of a tile. A red five goes first: in a set it can't be thrown away
  const copies = (hand, t, n) => holds(hand, t).sort((a, b) => isRedFive(b) - isRedFive(a)).slice(0, n);
  const WINDS_OF = ['E', 'S', 'W', 'N'];
  const TABLE = ['rounds', 'winds', 'red', 'roundNum', 'dealer', 'wind', 'repeats', 'sticks', 'wall', 'dead', 'seats', 'players', 'scores', 'current', 'phase', 'claim', 'lastDiscard', 'drawnTile',
    'barred', 'untouched', 'afterKan', 'declaring', 'roundOver', 'roundResult', 'winner', 'winners', 'drawn', 'changes', 'spare', 'next', 'last'];

  class RiichiEngine extends MahjongEngine {
    // As the simple game, and opts: { winds (1: once round the table, 2: twice), red (red fives) }
    setUp(opts) {
      this.winds = opts.winds === 2 ? 2 : 1;
      this.red = opts.red !== false;
      this.rounds = this.winds * 4; // at least: a dealer who wins, or is one tile away at the end, stays
      this.dealer = this.wind = this.repeats = this.sticks = 0;
      this.next = null;
      this.last = false;
      this.autoMs = opts.autoMs || 0; // after riichi, throw a person's drawn tile for them, this much later
    }
    get gameOver() { return this.roundOver && this.last; }
    get riichi() { return true; }

    // ---- putting the table away and bringing it back ----
    toJSON() { const s = { rules: 'riichi' }; for (const k of TABLE) s[k] = this[k]; return s; }
    bringBack(saved) {
      const s = JSON.parse(JSON.stringify(saved)), human = this.seats;
      for (const k of TABLE) this[k] = s[k];
      this.seats.forEach((x, i) => { x.human = this.players[i].human = human[i].human; });
      this.deadWall = 0;
    }
    save() { return JSON.stringify(this); }
    restore(saved) {
      const s = JSON.parse(saved);
      if (this.roundOver || s.roundNum !== this.roundNum) return false;
      this.gen++;
      this.turn++;
      for (const k of TABLE) this[k] = s[k];
      this.resume(); // if a discard was on offer, the others are asked again too
      return true;
    }
    static usable(s) {
      try {
        const seat = i => [0, 1, 2, 3].includes(i), count = {}, whole = n => Number.isInteger(n) && n >= 0;
        const add = l => l.every(t => isTileId(t) && (count[t] = (count[t] || 0) + 1));
        const twice = t => s.phase === 'over' && s.winners.length > 1 && s.winners[0].tile === t ? s.winners.length - 1 : 0; // shown in each winner's hand
        const fives = t => (count[t] || 0) === (s.red && t[1] === '5' ? 3 : 4) + twice(t);
        return s.rules === 'riichi' && [1, 2].includes(s.winds) && s.rounds === s.winds * 4 && whole(s.wind) && s.wind < s.winds && whole(s.repeats) && whole(s.sticks) && s.roundNum > 0
          && s.players.length === 4 && s.seats.length === 4 && s.scores.length === 4 && s.scores.every(Number.isFinite) && seat(s.dealer) && seat(s.current)
          && add(s.wall) && add(s.dead.draws) && add(s.dead.signs) && add(s.dead.under) && add(s.dead.rest) && whole(s.dead.shown) && s.dead.shown > 0 && s.dead.shown < 6
          && s.players.every(p => add(p.hand) && add(p.discards) && p.melds.every(m => add(m.tiles) && ['chi', 'pon', 'kan'].includes(m.type)) && WINDS_OF.includes(p.seatWind) && [0, 1, 2].includes(p.riichi) && Array.isArray(p.thrown) && Array.isArray(p.passed))
          && allTileIds().every(fives) && ['m0', 'p0', 's0'].every(t => (count[t] || 0) === (s.red ? 1 : 0) + twice(t)) && ['draw', 'discard', 'claim', 'over'].includes(s.phase)
          && (s.phase !== 'claim' || (isTileId(s.claim.tile) && seat(s.claim.from) && Boolean(s.claim.offers && s.claim.answers))) && (s.phase === 'over') === s.roundOver && Array.isArray(s.barred);
      } catch (err) { return false; }
    }

    // ---- the deal ----
    newRound() {
      this.gen++;
      this.ready = [];
      if (this.next) { [this.dealer, this.wind, this.repeats] = this.next; this.next = null; }
      const tiles = buildTileSet();
      if (this.red) for (const s of 'mps') tiles[tiles.indexOf(`${s}5`)] = `${s}0`;
      shuffle(tiles);
      // 14 tiles are set apart: four to draw after a kan, and five pairs for the dora and the hidden dora
      const apart = tiles.splice(-14);
      this.dead = { draws: apart.slice(0, 4), signs: apart.slice(4, 9), under: apart.slice(9), rest: [], shown: 1 };
      this.deadWall = 0;
      this.wall = tiles;
      this.players = this.seats.map((s, i) => ({ name: s.name, human: s.human, hand: [], melds: [], discards: [], seatWind: WINDS_OF[(i - this.dealer + 4) % 4],
        thrown: [],      // everything they discarded, also what was taken: [tile]
        riichi: 0,       // 1, or 2 on their first turn
        turned: -1,      // which of their discards lies sideways
        ippatsu: false,  // still within a turn of riichi
        passed: [],      // tiles thrown since their riichi that they didn't win on: safe against them
        missed: '',      // let a winning tile go, by choice ('pass') or for want of a pattern ('pattern'): no win on a discard until they draw again
        locked: false,   // did so after riichi: not until the next round
        fed: null,       // who gave them the last set of a limit hand
      }));
      for (let i = 0; i < 13; i++) for (const p of this.players) p.hand.push(this.wall.shift());
      this.players.forEach(p => { p.hand = sortHand(p.hand); });
      Object.assign(this, { current: this.dealer, phase: 'draw', claim: null, lastDiscard: null, drawnTile: null, roundOver: false, roundResult: null, winner: null, winners: [], drawn: null, changes: [0, 0, 0, 0],
        spare: null, barred: [], untouched: true, afterKan: false, declaring: null });
      const where = `${this.roundName()}.`;
      this.say(this.dealer, `${where} You are the dealer, so you go first: discard a tile.`, `${where} ${this.players[this.dealer].name} is the dealer and goes first.`);
      this.startTurn(this.dealer, true);
    }
    roundName() { return `${WINDS[this.wind].name} ${this.dealer + 1}${this.repeats ? `, repeat ${this.repeats}` : ''}`; }
    dealOn() {
      if (this.gameOver) { this.roundNum = 1; this.scores = this.scores.map(() => START_SCORE); this.setUp(this); } else this.roundNum++;
      this.newRound();
    }

    // ---- what a player may do ----
    dora() { return this.dead.signs.slice(0, this.dead.shown).map(doraOf); }
    kans() { return this.players.reduce((n, p) => n + p.melds.filter(m => m.type === 'kan').length, 0); }
    closed(p) { return p.melds.every(m => m.closed); }
    // The tiles that would finish a hand, as ids. Kept, as it is asked for often
    waitsOf(p) {
      const key = p.hand.join() + p.melds.length;
      if (!p.known || p.known.key !== key) Object.defineProperty(p, 'known', { value: { key, list: waits(p.hand, p.melds).map(NAMES) }, configurable: true, enumerable: false, writable: true });
      return p.known.list;
    }
    // They threw one of the tiles they need, or let one go: they can only win on their own draw
    furiten(p) { return p.missed || p.locked || this.waitsOf(p).some(t => p.thrown.some(x => same(x, t))); }
    // What the hand scores if this tile finishes it. from: who threw it, or null for their own draw
    worth(seat, tile, from = null, robbed = false) {
      const p = this.players[seat], own = from === null;
      return score({ hand: own ? p.hand : [...p.hand, tile], melds: p.melds, tile, tsumo: own, seat: p.seatWind, round: WINDS_OF[this.wind], riichi: p.riichi, ippatsu: p.ippatsu, afterKan: own && this.afterKan, robbed,
        last: !this.wall.length && !robbed, first: own && this.untouched && !p.thrown.length, dora: this.dora(), ura: this.dead.under.slice(0, this.dead.shown).map(doraOf) });
    }
    // On your own turn: { tsumo, noPattern, riichi: [discards that allow it], kan: [tiles], barred: [tiles you may not throw] }
    options(seat) {
      const p = this.players[seat], none = { tsumo: false, noPattern: false, riichi: [], kan: [], barred: [] };
      if (this.phase !== 'discard' || this.current !== seat || this.roundOver) return none;
      const drew = this.drawnTile, done = Boolean(drew) && this.waitsOf({ ...p, hand: without(p.hand, drew) }).includes(plain(drew)), tsumo = done && Boolean(this.worth(seat, drew));
      const each = [...new Set(p.hand)];
      return { tsumo, noPattern: done && !tsumo, kan: drew && this.wall.length && this.kans() < 4 ? this.kansOf(p) : [],
        riichi: !p.riichi && drew && this.wall.length && this.closed(p) ? each.filter(t => waits(without(p.hand, t), p.melds).length) : [],
        barred: p.riichi ? each.filter(t => t !== drew) : each.filter(t => this.barred.includes(plain(t))) };
    }
    kansOf(p) {
      const four = [...new Set(p.hand.map(plain))].filter(t => holds(p.hand, t).length === 4), more = p.melds.filter(m => m.type === 'pon' && p.hand.some(t => same(t, m.tiles[0]))).map(m => plain(m.tiles[0]));
      if (!p.riichi) return [...four, ...more];
      // after riichi: only with the tile just drawn, and only if nothing about the hand changes
      return four.filter(t => {
        if (!same(t, this.drawnTile)) return false;
        const before = without(p.hand, this.drawnTile), rest = p.hand.filter(x => !same(x, t)), now = waits(before, p.melds), n = yaku.at(t);
        return now.join() === waits(rest, [...p.melds, { tiles: [t, t, t, t] }]).join()
          && now.every(w => { const c = yaku.counts(before); c[w]++; return yaku.splits(c, 4 - p.melds.length).every(s => s.pair !== n && !s.sets.some(x => x.run && n >= x.t && n <= x.t + 2)); });
      });
    }
    // The pairs of tiles you could take this one with, as [[a, b]]
    chisOf(p, tile) {
      if (isHonor(tile)) return [];
      const n = Number(plain(tile)[1]), s = tile[0], out = [];
      for (const [a, b] of [[n - 2, n - 1], [n - 1, n + 1], [n + 1, n + 2]]) {
        if (a < 1 || b > 9) continue;
        const pair = [a, b].map(x => copies(p.hand, s + x, 1)[0]);
        if (pair.every(Boolean) && without(p.hand, ...pair).some(t => !this.swaps(tile, pair).includes(plain(t)))) out.push(pair);
      }
      return out;
    }
    // After taking a tile you may not throw the same one, nor the one from the other end of the sequence
    swaps(tile, pair) {
      const t = plain(tile), n = Number(t[1]), [a, b] = pair.map(x => Number(plain(x)[1]));
      const other = pair.length < 2 || isHonor(t) ? 0 : b === a + 1 ? n < a ? b + 1 : a - 1 : 0;
      return other > 0 && other < 10 ? [t, t[0] + other] : [t];
    }

    // ---- actions ----
    // As the simple game, and: { type: 'discard', tile, riichi: true }, { type: 'chi', tiles: [a, b] },
    // and { type: 'kan', tile } on your own turn
    act(seat, action) {
      const type = typeof action === 'string' ? action : action && action.type, p = this.players[seat];
      if (!p) return false;
      if (type === 'next') return super.act(seat, action);
      if (this.roundOver) return false;
      if (this.phase === 'discard' && this.current === seat) {
        const may = this.options(seat);
        if (type === 'tsumo' && may.tsumo) { this.tsumo(seat); return true; }
        if (type === 'kan' && action.tile && may.kan.includes(plain(action.tile))) { this.ownKan(seat, plain(action.tile)); return true; }
        if (type !== 'discard' || !p.hand.includes(action.tile) || may.barred.includes(action.tile)) return false;
        if (action.riichi && !may.riichi.includes(action.tile)) return false;
        this.discard(seat, action.tile, Boolean(action.riichi));
        return true;
      }
      const c = this.claim, offer = c && this.phase === 'claim' && c.offers[seat];
      if (!offer || seat in c.answers || !['ron', 'pon', 'kan', 'chi', 'pass'].includes(type)) return false;
      if (type === 'chi') {
        const pair = Array.isArray(action.tiles) && offer.chi.find(x => x.join() === action.tiles.join());
        if (!pair) return false;
        c.chi = pair;
      } else if (type !== 'pass' && !offer[type]) return false;
      c.answers[seat] = type;
      if (type === 'pass') this.say(seat, 'You pass.', null);
      this.settleClaim();
      return true;
    }

    drawTile(seat) {
      this.settle(this.players[seat]);
      this.barred = [];
      this.afterKan = false;
      return super.drawTile(seat);
    }

    discard(seat, tile, riichi = false) {
      const p = this.players[seat], at = p.hand.indexOf(tile);
      if (at === -1) return;
      p.hand.splice(at, 1);
      p.hand = sortHand(p.hand);
      p.ippatsu = false;
      if (riichi) { p.riichi = this.untouched && !p.thrown.length ? 2 : 1; this.declaring = seat; }
      const first = p.riichi && p.turned < 0;
      p.discards.push(tile);
      p.thrown.push(tile);
      if (first) p.turned = p.discards.length - 1; // sideways, or the next one if this is taken
      this.drawnTile = null;
      this.afterKan = false;
      this.barred = [];
      this.lastDiscard = { tile, from: seat };
      this.say(seat, `You ${riichi ? 'declare riichi and ' : ''}discard ${tileName(tile)}.`, `${p.name} ${riichi ? 'declares riichi and ' : ''}discards ${tileName(tile)}.`);
      this.render();
      this.openClaims(seat, tile);
    }

    // ---- claims ----
    openClaims(from, tile, rob = null) {
      const offers = {}, answers = {}, waiting = [], open = !rob && this.wall.length > 0;
      for (let i = 1; i <= 3; i++) {
        const q = (from + i) % 4, p = this.players[q], n = holds(p.hand, tile).length, o = { ron: false, pon: false, kan: false, chi: [] };
        const fits = this.waitsOf(p).includes(plain(tile));
        if (fits) {
          const won = !this.furiten(p) && this.worth(q, tile, from, Boolean(rob));
          o.ron = Boolean(won && (rob !== 'closed' || won.yaku.some(y => y.id === 'orphans'))); // a closed kan can only be robbed for thirteen orphans
          if (!o.ron && rob !== 'closed') this.letGo(p, won || this.furiten(p) ? 'pass' : 'pattern');
        }
        if (open && !p.riichi) {
          o.pon = n > 1;
          o.kan = n > 2 && this.kans() < 4;
          if (i === 1) o.chi = this.chisOf(p, tile);
        }
        if (p.riichi) p.passed.push(plain(tile));
        if (!o.ron && !o.pon && !o.chi.length) continue;
        offers[q] = o;
        if (p.human) waiting.push(q); else answers[q] = null;
      }
      const claim = { tile, from, offers, answers: {}, rob };
      this.claim = claim;
      if (!Object.keys(offers).length) { this.unclaimed(); return; }
      this.phase = 'claim';
      for (const q of Object.keys(answers).map(Number)) this.answerFor(q);
      for (const q of waiting) this.say(q, `You can ${offers[q].ron ? 'win' : offers[q].pon ? 'call pon' : 'call chi'} on ${tileName(tile)}.`, null);
      if (waiting.length) this.askInTime(claim);
      this.settleClaim();
    }
    settle(p) { p.missed = p.locked ? 'pass' : ''; }
    letGo(p, why = 'pass') { p.missed = why; if (p.riichi) p.locked = true; }

    // Everybody who can win is asked first, and more than one may. Then pon or kan, then chi
    settleClaim() {
      const c = this.claim;
      if (!c || this.phase !== 'claim') return;
      const order = [1, 2, 3].map(i => (c.from + i) % 4).filter(q => c.offers[q]);
      const can = order.filter(q => c.offers[q].ron);
      if (can.some(q => !(q in c.answers))) { this.render(); return; }
      const won = can.filter(q => c.answers[q] === 'ron');
      if (won.length) { this.win(won, c.tile, c.from, Boolean(c.rob)); return; }
      for (const q of can) this.letGo(this.players[q]);
      for (const q of order) {
        if (!c.offers[q].pon) continue;
        if (!(q in c.answers)) { this.render(); return; }
        if (c.answers[q] === 'kan' || c.answers[q] === 'pon') { this.take(q, c.answers[q], copies(this.players[q].hand, c.tile, c.answers[q] === 'kan' ? 3 : 2)); return; }
      }
      for (const q of order) {
        if (!c.offers[q].chi.length) continue;
        if (!(q in c.answers)) { this.render(); return; }
        if (c.answers[q] === 'chi') { this.take(q, 'chi', c.chi); return; }
      }
      this.unclaimed();
    }
    unclaimed() {
      const { from, rob, tile } = this.claim;
      this.claim = null;
      if (rob) { this.finishKan(from, tile, rob); return; }
      this.bet();
      this.advance(from);
    }
    // Nobody won on the tile they turned sideways, so the riichi stands and the bet is paid
    bet() {
      if (this.declaring === null) return;
      const p = this.players[this.declaring];
      this.scores[this.declaring] -= 1000;
      this.sticks++;
      p.ippatsu = true;
      p.passed = [];
      this.declaring = null;
    }
    // Any call or kan ends everybody's quick win, and the first turn
    disturb() { this.untouched = false; for (const p of this.players) p.ippatsu = false; }

    take(seat, type, own) {
      const { tile, from } = this.claim, p = this.players[seat], giver = this.players[from];
      this.claim = null;
      this.bet();
      this.disturb();
      this.takeFromDiscards(from, tile);
      if (giver.turned >= giver.discards.length) giver.turned = -1; // the sideways tile was taken: turn the next
      p.hand = without(p.hand, ...own);
      this.settle(p);
      const tiles = sortHand(own), side = (from - seat + 4) % 4, taken = side === 3 ? 0 : side === 2 ? 1 : tiles.length;
      tiles.splice(taken, 0, tile); // it lies at the left, in the middle or at the right, like the player who threw it
      p.melds.push({ type, tiles, from, taken, closed: false });
      this.feeds(p, from, tile);
      this.say(seat, `You call ${type} on ${tileName(tile)}.`, `${p.name} calls ${type} on ${tileName(tile)}.`);
      this.current = seat;
      this.drawnTile = null;
      if (type === 'kan') { this.replace(seat); return; }
      this.barred = this.swaps(tile, own.length > 1 && type === 'chi' ? own : []);
      this.phase = 'discard';
      this.turn++;
      this.render();
      this.nudge(seat, 700);
    }
    // Whoever gives the third set of dragons or the fourth of winds answers for the limit hand
    feeds(p, from, tile) {
      const kind = tile[0], sets = p.melds.filter(m => m.type !== 'chi' && m.tiles[0][0] === kind).length;
      if ((kind === 'd' && sets === 3) || (kind === 'w' && sets === 4)) p.fed = { by: from, id: kind === 'd' ? 'bigDragons' : 'bigWinds' };
    }

    // ---- kan on your own turn ----
    ownKan(seat, tile) {
      const p = this.players[seat], pon = p.melds.find(m => m.type === 'pon' && same(m.tiles[0], tile));
      this.say(seat, `You declare kan with ${tileName(tile)}.`, `${p.name} declares kan with ${tileName(tile)}.`);
      // the others may win on the tile first
      this.current = seat;
      this.openClaims(seat, pon ? holds(p.hand, tile)[0] : tile, pon ? 'added' : 'closed');
    }
    finishKan(seat, tile, rob) {
      const p = this.players[seat];
      this.disturb();
      if (rob === 'added') {
        const m = p.melds.find(x => x.type === 'pon' && same(x.tiles[0], tile));
        p.hand = without(p.hand, tile);
        Object.assign(m, { type: 'kan', added: true, tiles: [...m.tiles, tile] });
      } else {
        const tiles = holds(p.hand, tile);
        p.hand = without(p.hand, ...tiles);
        p.melds.push({ type: 'kan', tiles, closed: true, from: seat, taken: -1 });
      }
      this.replace(seat);
    }
    // After a kan: one more dora, a tile from the end, and one fewer left in the wall
    replace(seat) {
      const p = this.players[seat], tile = this.dead.draws.shift();
      this.dead.shown++;
      this.dead.rest.push(this.wall.pop());
      this.settle(p);
      p.hand.push(tile);
      Object.assign(this, { drawnTile: tile, afterKan: true, barred: [], phase: 'discard', current: seat });
      this.turn++;
      this.say(seat, `You draw a replacement tile: ${tileName(tile)}.`, null);
      this.render();
      this.nudge(seat, 700);
    }

    // ---- the end of a round ----
    tsumo(seat) { this.win([seat], this.drawnTile, null); }
    win(seats, tile, from, robbed = false) {
      const own = from === null, before = [...this.scores];
      this.claim = null;
      const wins = seats.map(idx => ({ idx, ...this.worth(idx, tile, from, robbed) }));
      if (this.declaring !== null) { this.players[this.declaring].riichi = 0; this.players[this.declaring].turned = -1; this.declaring = null; } // won on the riichi tile: no bet
      if (!own && !robbed) this.takeFromDiscards(from, tile);
      if (robbed) this.players[from].hand = without(this.players[from].hand, tile);
      const deltas = [0, 0, 0, 0];
      this.winners = wins.map(w => {
        const p = this.players[w.idx], fed = p.fed && w.yaku.some(y => y.id === p.fed.id) ? p.fed.by : null;
        const paid = pay({ base: w.base, winner: w.idx, dealer: this.dealer, from, repeats: this.repeats, liable: fed });
        paid.forEach((x, i) => { deltas[i] += x; });
        if (!own) p.hand.push(tile); // with two winners the tile is shown in both hands
        p.hand = sortHand(p.hand);
        this.say(w.idx, `You win by ${own ? 'tsumo' : 'ron'}!`, `${p.name} wins by ${own ? 'tsumo' : 'ron'}!`);
        return { ...w, type: own ? 'tsumo' : 'ron', tile, from, fed, paid, points: paid[w.idx], sticks: 0, under: p.riichi ? this.dead.under.slice(0, this.dead.shown) : [] };
      });
      // each winner takes back their own bet, and the first after the discarder takes the rest
      for (const w of this.winners) if (this.players[w.idx].riichi && this.sticks) { this.sticks--; w.sticks++; }
      this.winners[0].sticks += this.sticks;
      this.sticks = 0;
      for (const w of this.winners) deltas[w.idx] += 1000 * w.sticks;
      const stays = seats.includes(this.dealer);
      this.close(deltas, before, stays, stays ? this.repeats + 1 : 0);
      this.winner = this.winners[0];
      this.roundResult = this.winners.map(w => `${this.players[w.idx].name} wins ${w.points.toLocaleString('en')} points`).join(', ') + '.';
      for (const w of this.winners) this.say(w.idx, `You win ${w.points.toLocaleString('en')} points.`, `${this.players[w.idx].name} wins ${w.points.toLocaleString('en')} points.`);
      this.render();
    }
    // The wall ran out: whoever is one tile from winning is paid by whoever isn't
    endRound() {
      if (this.roundOver) return;
      const before = [...this.scores], near = [0, 1, 2, 3].filter(i => this.waitsOf(this.players[i]).length), far = 4 - near.length;
      const deltas = [0, 1, 2, 3].map(i => !near.length || !far ? 0 : near.includes(i) ? 3000 / near.length : -3000 / far);
      this.drawn = { near };
      this.close(deltas, before, near.includes(this.dealer), this.repeats + 1);
      this.roundResult = 'The wall ran out, so this round is a draw.';
      this.log(this.roundResult);
      this.render();
    }
    close(deltas, before, stays, repeats) {
      this.roundOver = true;
      this.phase = 'over';
      this.claim = null;
      const dealer = stays ? this.dealer : (this.dealer + 1) % 4, wind = this.wind + (!stays && dealer === 0 ? 1 : 0);
      this.next = [dealer, wind, repeats];
      this.last = wind >= this.winds;
      deltas.forEach((d, i) => { this.scores[i] += d; });
      if (this.last && this.sticks) { // nobody is left to win the bets: they go to whoever came first
        const best = Math.max(...this.scores), top = [0, 1, 2, 3].filter(i => this.scores[i] === best);
        this.spare = { n: this.sticks, to: top };
        for (const i of top) this.scores[i] += Math.floor(this.sticks * 10 / top.length) * 100;
        this.sticks = 0;
      }
      this.changes = this.scores.map((s, i) => s - before[i]);
    }

    // ---- the picture of the table ----
    view() {
      const over = this.roundOver, v = super.view();
      return { ...v, rules: 'riichi', winds: this.winds, red: this.red, wind: this.wind, next: this.next, bet: this.players.map((p, i) => Boolean(p.riichi) && this.declaring !== i), repeats: this.repeats, sticks: this.sticks, dora: this.dora(), signs: this.dead.signs.slice(0, this.dead.shown), kans: this.kans(),
        winners: this.winners, drawn: this.drawn, changes: this.changes, spare: this.spare, afterKan: this.afterKan, options: this.options(this.current),
        players: this.players.map((p, i) => ({ ...v.players[i], thrown: [...p.thrown], passed: [...p.passed], riichi: p.riichi, turned: p.turned, ippatsu: p.ippatsu, missed: p.missed,
          waits: over || p.hand.length % 3 !== 1 ? [] : this.waitsOf(p), furiten: !over && p.hand.length % 3 === 1 && Boolean(this.furiten(p)) })) };
    }

    // ---- computer players ----
    // They see what a person in that seat would: this.mind (players.js) makes the choices
    nudge(seat, delay = 450) {
      const p = this.players[seat];
      if (this.roundOver) return;
      if (p.human) {
        if (!this.autoMs || !p.riichi || this.phase !== 'discard' || this.current !== seat || !this.drawnTile) return;
        const may = this.options(seat), turn = this.turn;
        if (!may.tsumo && !may.kan.length) this.later(() => { if (turn === this.turn && this.phase === 'discard' && this.current === seat) this.discard(seat, this.drawnTile); }, this.autoMs);
        return;
      }
      if (this.phase === 'claim' && this.claim && this.claim.offers[seat] && !(seat in this.claim.answers)) { this.answerFor(seat); this.settleClaim(); return; }
      if (this.phase !== 'discard' || this.current !== seat) return;
      const turn = this.turn;
      this.later(() => {
        if (turn !== this.turn || this.phase !== 'discard' || this.current !== seat || p.human) return;
        if (!this.act(seat, riichiRules.mind.turn(this, seat))) this.act(seat, plainMind.turn(this, seat));
      }, delay);
    }
    answerFor(seat) {
      const c = this.claim, answer = riichiRules.mind.claim(this, seat), type = answer.type || answer;
      if (type === 'chi') c.chi = answer.tiles;
      c.answers[seat] = type;
    }
  }

  // Enough to play on with: the win if there is one, riichi when it can, and otherwise the least useful tile
  const plainMind = {
    turn(e, seat) {
      const p = e.players[seat], may = e.options(seat);
      if (may.tsumo) return 'tsumo';
      if (may.riichi.length) return { type: 'discard', tile: may.riichi[0], riichi: true };
      const free = p.hand.filter(t => !may.barred.includes(t)), least = bestDiscard(p.hand.map(plain));
      return { type: 'discard', tile: free.find(t => plain(t) === least) || free[0] };
    },
    claim: (e, seat) => e.claim.offers[seat].ron ? 'ron' : 'pass',
  };

  return { RiichiEngine, plainMind, mind: plainMind };
})();
const { RiichiEngine } = riichiRules;
