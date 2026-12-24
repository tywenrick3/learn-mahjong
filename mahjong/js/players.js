// players.js — how the computer plays full riichi. It weighs each move by the points it should
// bring: the chance of winning times what the hand would pay, less what the tile could cost.
// It is only ever given what a person in that seat can see (sight).
//
// Each player leans a different way: Mei is careful, Kenji calls readily, Hana wants big hands.

const players = (() => {
  const Y = typeof yaku !== 'undefined' ? yaku : require('./yaku.js'), T = typeof think !== 'undefined' ? think : require('./think.js');
  const { far, KEY, suitOf } = T, { at, IDS, end } = Y;
  const LEANS = { // care: how much danger counts. call: how good a call looks. big: how much more a big hand pleases
    Mei: { care: 1.35, call: .85, big: 0 }, Kenji: { care: 1, call: 1.25, big: 0 }, Hana: { care: 1, call: .85, big: .12 }, even: { care: 1.1, call: 1, big: 0 } };

  // Numbers found by letting versions play each other. fear: how much danger counts for everybody. pace: how quickly a
  // usual hand comes along. slow: the chance nobody else ends the round before your next draw. eager: the worth of a call
  const TUNE = { fear: .6, pace: .6, slow: .975, eager: 1.1, lone: .2, from: 2, keep: .06 };

  // What the player in this seat sees: { hand, melds, seat, round, dealer, riichi, dora: [n], left: [n], turns, others }
  function sight(e, i) {
    const p = e.players[i], dora = e.dora().map(at), left = new Array(34).fill(4), see = t => { left[at(t)]--; };
    p.hand.forEach(see);
    e.players.forEach(q => { q.discards.forEach(see); q.melds.forEach(m => m.tiles.forEach(see)); });
    e.dead.signs.slice(0, e.dead.shown).forEach(see);
    return { hand: [...p.hand], melds: p.melds, wind: p.seatWind, roundWind: ['E', 'S', 'W', 'N'][e.wind], big: e.dealer === i, riichi: p.riichi, dora, left, turns: Math.floor(e.wall.length / 4), wall: e.wall.length, points: e.scores[i],
      signs: e.dora(), thrown: p.thrown.map(at), others: [1, 2, 3].map(d => { const q = e.players[(i + d) % 4]; return { name: q.name, next: d, thrown: q.thrown.map(at), passed: q.passed.map(at), melds: q.melds, riichi: q.riichi, big: e.dealer === (i + d) % 4, wind: q.seatWind }; }) };
  }

  // ---- what a discard may cost ----
  const READY = [[0, .01, .03, .07, .12, .18], [.01, .05, .12, .2, .3, .38], [.05, .14, .28, .42, .53, .6], [.3, .45, .6, .72, .8, .85], [1, 1, 1, 1, 1, 1]];
  const LIVE = [.05, .08, .105, .13]; // chance that a ready hand waits for this number, by the sequences it could end
  function threat(o) {
    const open = o.melds.filter(m => !m.closed), ready = o.riichi ? 1 : READY[Math.min(4, open.length)][Math.min(5, Math.floor(o.thrown.length / 3))];
    return { ready, pays: (o.riichi ? 6000 : 2600 + 700 * open.length) * (o.big ? 1.45 : 1) };
  }
  function danger(v, t) {
    let cost = 0, chance = 0, who = -1, top = 0;
    for (const [i, o] of v.others.entries()) {
      if (o.thrown.includes(t) || (o.riichi && o.passed.includes(t))) continue; // they can't win on it
      const gone = x => o.thrown.includes(x) || (o.riichi && o.passed.includes(x));
      let p;
      if (t > 26) p = v.left[t] > 1 ? .05 : v.left[t] === 1 ? .025 : .002;
      else { // a sequence waiting on both sides also waits for the tile three away: if they threw that, it isn't one
        const n = t % 9; let ways = 0;
        if (n > 2 && !gone(t - 3) && v.left[t - 1] > 0 && v.left[t - 2] > 0) ways++;
        if (n < 6 && !gone(t + 3) && v.left[t + 1] > 0 && v.left[t + 2] > 0) ways++;
        p = LIVE[ways] - (n === 0 || n === 8 ? .02 : 0);
      }
      const { ready, pays } = threat(o), worth = pays * (v.dora.includes(t) ? 1.6 : 1);
      chance += ready * p;
      cost += ready * p * worth;
      if (ready * p * worth > top) { top = ready * p * worth; who = i; }
    }
    return { chance, cost, who }; // who: the one most likely to win on it, by their place in v.others
  }

  // ---- what a hand should pay ----
  const PAY = [0, 1300, 2600, 5200, 7900, 8000, 12000, 12000, 16000, 16000, 16000, 24000, 24000, 32000];
  const pays = (han, big) => { const n = Math.max(0, Math.min(13, han)), a = Math.floor(n); return (PAY[a] + (PAY[Math.min(13, a + 1)] - PAY[a]) * (n - a)) * (big ? 1.5 : 1); };
  // The chance of winning from `away`, with `u` useful tiles about, over the turns left
  const USUAL = [6.5, 15, 24, 34, 44, 54, 60];
  function chance(v, away, u, tune) {
    let row = null;
    for (let s = 0; s <= away; s++) {
      const r = Math.min(.8, (s === away ? u : USUAL[s] * tune.pace) / 70), next = row;
      row = new Array(v.turns + 1).fill(0);
      for (let j = 1; j <= v.turns; j++) row[j] = r * (s ? next[j - 1] : 1) + (1 - r) * tune.slow * row[j - 1];
    }
    return row[v.turns];
  }

  const keys = c => { const k = [0, 0, 0, 0]; for (let t = 0; t < 34; t++) if (c[t]) k[suitOf(t)] += c[t] * KEY[t]; return k; };
  const kindOf = m => { const t = Math.min(...m.tiles.map(at)); return { t, run: m.type === 'chi' }; };
  // The value of holding these tiles, one short of a full hand: the best plan there is for them.
  // Every plan but the first leads to a pattern of its own, so only those are any use once you have called
  function hold(v, hand, melds, lean) {
    const tune = lean.tune || TUNE;
    const c = Y.counts(hand), need = 4 - melds.length, closed = melds.every(m => m.closed), sets = melds.map(kindOf), k = keys(c);
    const all = hand.concat(...melds.map(m => m.tiles)), bonus = all.reduce((n, t) => n + v.dora.filter(d => d === at(t)).length + (Y.isRed(t) ? 1 : 0), 0);
    const scoring = [31, 32, 33, at(`w${v.wind}`), at(`w${v.roundWind}`)], has = t => sets.some(s => s.t === t && !s.run) || c[t] > 2;
    const sure = scoring.filter(has).length, hoped = [...new Set(scoring)].filter(t => !has(t) && c[t] === 2 && v.left[t] > 0);
    const calls = closed ? .35 : 1, out = []; // how much a tile you could call counts for, beside one you draw
    const weigh = (t, n) => { const pon = c[t] > 1 ? 2.1 : 0, chi = !c[t] || c[t] < 2 ? .75 : 0; return n * (1 + calls * (pon || chi)); };
    const add = (away, u, han, plan, suit) => { if (u > 0) { const p = chance(v, away, u, tune), points = pays(han, v.big); out.push({ away, u, han, p, points, plan, suit, value: p * (points + 700) * (1 + lean.big * Math.max(0, han - 2)) }); } };
    // Far from winning, a draw that only matches a tile standing alone is worth less than one that starts a sequence
    const lonely = t => c[t] === 1 && (t > 26 ? !scoring.includes(t) : !(t % 9 > 0 && c[t - 1]) && !(t % 9 < 8 && c[t + 1]) && !(t % 9 > 1 && c[t - 2]) && !(t % 9 < 7 && c[t + 2]));
    const useful = (kk, away, fits, open) => { let u = 0; for (let t = 0; t < 34; t++) if (v.left[t] > 0 && fits(t)) { kk[suitOf(t)] += KEY[t]; if (far(kk, need) < away) u += (open ? weigh(t, v.left[t]) : v.left[t]) * (away >= tune.from && lonely(t) ? tune.lone : 1); kk[suitOf(t)] -= KEY[t]; } return u; };
    const plan = (fits, han, name, suit) => { // using only these tiles
      const kk = [...k];
      for (let t = 0; t < 34; t++) if (c[t] && !fits(t)) kk[suitOf(t)] -= c[t] * KEY[t];
      const away = Math.max(0, far(kk, need));
      if (away < 6) add(away, useful(kk, away, fits, true), han, name, suit);
      return away;
    };
    const any = far(k, need);
    if (any === 0) { // ready: count it exactly
      const waits = Y.waits(hand, melds), own = waits.some(t => v.thrown.includes(t));
      let u = 0, sum = 0;
      for (const t of waits) {
        if (v.left[t] < 1) continue;
        const base = { hand: [...hand, IDS[t]], melds, tile: IDS[t], seat: v.wind, round: v.roundWind, dora: v.signs, riichi: closed && v.points >= 1000 && v.wall ? 1 : 0 };
        const ron = own ? null : Y.score(base), draw = Y.score({ ...base, tsumo: true });
        const worth = ((ron ? ron.base * 4 * 1.9 : 0) + (draw ? draw.base * 4 : 0)) * (v.big ? 1.5 : 1), n = v.left[t] * ((ron ? 1.9 : 0) + (draw ? 1 : 0));
        u += n; sum += v.left[t] * worth;
      }
      if (u) { const points = sum / u, p = chance(v, 0, u, tune); out.push({ away: 0, u, han: 0, p, points, plan: 'ready', value: p * (points + 700) * (1 + lean.big * Math.max(0, Math.log2(points / 2600))) }); }
      else out.push({ away: 0, u: 0, han: 0, p: 0, points: 0, plan: 'ready', value: 0 });
    } else if (closed) add(any, useful(k, any, () => true, false) * 1.15, 1.9 + bonus + sure + hoped.length * .35, 'riichi');
    // a set of dragons or of your wind makes everything else free
    if (sure) plan(() => true, sure + bonus + (closed ? .3 : 0), 'set');
    else if (hoped.length) { // counting on a pair to become that set
      const kk = [...k], t = hoped[0];
      const away = Math.max(1, any);
      add(away, useful(kk, any, () => true, true) * .45 * Math.min(1.2, .5 + v.left[t] * .3), 1 + bonus, 'pair');
    }
    const simple = t => !end(t);
    if (sets.every(s => s.run ? s.t % 9 > 0 && s.t % 9 < 6 : simple(s.t))) plan(simple, 1 + bonus + (closed ? .6 : 0), 'simples');
    const used = new Set(sets.filter(s => s.t < 27).map(s => suitOf(s.t)));
    if (used.size < 2) for (const s of [0, 1, 2]) {
      if (used.size && !used.has(s)) continue;
      const fits = t => suitOf(t) === s || t > 26;
      if (hand.filter(t => fits(at(t))).length >= hand.length - 5) { plan(fits, (closed ? 3.4 : 2) + bonus + sure + hoped.length * .4, 'half', s); if (!sets.some(x => x.t > 26)) plan(t => suitOf(t) === s, (closed ? 6 : 5) + bonus, 'full', s); }
    }
    if (!sets.some(s => s.run)) { // all triplets
      let threes = 0, pairs = 0;
      for (let t = 0; t < 34; t++) if (c[t] > 2) threes++; else if (c[t] === 2) pairs++;
      if (threes + pairs >= need) {
        const away = 2 * need - 2 * threes - Math.min(need - threes + 1, pairs);
        let u = 0;
        for (let t = 0; t < 34; t++) if (c[t] === 2) u += v.left[t] * (closed ? 1.8 : 2.8);
        if (away >= 0) add(away, u, 2 + bonus + sure + hoped.length * .7, 'triplets');
      }
    }
    if (!melds.length) {
      let pairs = 0, single = 0, kinds = 0, twice = 0;
      for (let t = 0; t < 34; t++) { if (c[t] > 1) pairs++; else if (c[t]) single += v.left[t]; if (end(t) && c[t]) { kinds++; if (c[t] > 1) twice = 1; } }
      if (pairs > 3 && any > 0) add(6 - pairs, single, 3 + bonus + bonus * .5, 'pairs');
      const gone = 13 - kinds - twice;
      if (kinds > 8 && gone < 5) { let u = 0; for (let t = 0; t < 34; t++) if (end(t) && !c[t]) u += v.left[t]; add(gone, u || 20, 13, 'orphans'); }
    }
    return out.reduce((a, b) => !a || b.value > a.value ? b : a, null) || { away: 9, u: 0, han: 0, p: 0, points: 0, value: 0 };
  }

  // How much this tile could still become, from 0 to about 1: many discards leave a hand just as close, and then the
  // tile with the least future should go
  function future(v, c, t) {
    if (c[t] > 1) return .9;
    if (t > 26) return .25 * ((t > 30) + (t === at(`w${v.wind}`)) + (t === at(`w${v.roundWind}`))) + .04 * v.left[t];
    const n = t % 9, has = d => n + d >= 0 && n + d < 9 && c[t + d] > 0;
    return (has(-1) || has(1) ? .5 : 0) + (has(-2) || has(2) ? .3 : 0) + .09 * Math.min(3, n + 1, 9 - n) + (v.dora.includes(t) ? .3 : 0);
  }
  // Every discard, best first
  function rate(v, hand, melds, barred, lean) {
    const out = [], tune = lean.tune || TUNE, c = Y.counts(hand);
    for (const t of new Set(hand)) {
      if (barred.includes(t)) continue;
      const rest = [...hand];
      rest.splice(rest.indexOf(t), 1);
      const h = hold(v, rest, melds, lean), d = danger(v, at(t));
      out.push({ tile: t, ...h, danger: d, score: h.value * (1 - d.chance - (h.away ? tune.keep * future(v, c, at(t)) : 0)) - tune.fear * lean.care * d.cost });
    }
    return out.sort((a, b) => b.score - a.score || (Y.isRed(a.tile) ? 1 : 0) - (Y.isRed(b.tile) ? 1 : 0));
  }
  const leanOf = name => LEANS[name] || LEANS.even;

  function turn(e, i) {
    const may = e.options(i), p = e.players[i];
    if (may.tsumo) return 'tsumo';
    const v = sight(e, i), lean = leanOf(p.name), alarm = v.others.some(o => o.riichi);
    for (const tile of may.kan) { // an extra tile and an extra dora, but for everybody
      if (p.riichi) return { type: 'kan', tile };
      const t = at(tile), rest = v.hand.filter(x => at(x) !== t), meld = { type: 'kan', tiles: [tile, tile, tile, tile], closed: v.hand.filter(x => at(x) === t).length === 4 };
      const now = rate(v, v.hand, v.melds, may.barred, lean)[0], then = hold(v, rest, meld.closed ? [...v.melds, meld] : v.melds, lean);
      if (!alarm && then.away <= now.away && then.value > now.value * .9) return { type: 'kan', tile };
    }
    if (p.riichi) return { type: 'discard', tile: e.drawnTile };
    const list = rate(v, v.hand, v.melds, may.barred, lean), best = list[0];
    return { type: 'discard', tile: best.tile, riichi: may.riichi.includes(best.tile) && best.away === 0 && best.u > 0 && v.turns > 1 && v.points >= 1000 };
  }

  // What each call you could make is worth beside letting the tile go: { stay, calls: [{ answer, type, rest, melds, after, value }] }
  function weigh(v, o, tile, swaps, lean) {
    const calls = [], tryIt = (own, type, barred) => {
      const rest = [...v.hand];
      for (const t of own) rest.splice(rest.indexOf(t), 1);
      const melds = [...v.melds, { type, tiles: [...own, tile], closed: false }];
      const after = type === 'kan' ? hold(v, rest, melds, lean) : rate(v, rest, melds, rest.filter(t => barred.includes(plain(t))), lean)[0];
      if (after) calls.push({ answer: type === 'chi' ? { type, tiles: own } : type, type, own, rest, melds, after, barred, value: (type === 'kan' ? after.value * .9 : after.score) * lean.call * (lean.tune || TUNE).eager });
    };
    const same = v.hand.filter(t => plain(t) === plain(tile)).sort((a, b) => isRedFive(b) - isRedFive(a));
    if (o.pon) tryIt(same.slice(0, 2), 'pon', [plain(tile)]);
    if (o.kan) tryIt(same.slice(0, 3), 'kan', []);
    for (const pair of o.chi) tryIt(pair, 'chi', swaps(tile, pair));
    const stay = hold(v, v.hand, v.melds, lean);
    return { stay, limit: stay.value * 1.02 + 60, calls: calls.sort((a, b) => b.value - a.value) };
  }
  function claim(e, i) {
    const o = e.claim.offers[i];
    if (o.ron) return 'ron';
    const { limit, calls } = weigh(sight(e, i), o, e.claim.tile, e.swaps, leanOf(e.players[i].name));
    return calls.length && calls[0].value > limit ? calls[0].answer : 'pass';
  }

  return { turn, claim, weigh, rate, hold, sight, danger, LEANS, TUNE };
})();
riichiRules.mind = players;
