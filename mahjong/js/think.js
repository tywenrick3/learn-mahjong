// think.js — quick mahjong sums on tiles as numbers: 0-8 Characters, 9-17 Dots,
// 18-26 Bamboo, 27-30 winds E S W N, 31-33 dragons R G W. It weighs a discard by the
// points it should bring: the chance of winning times what the hand would score, less
// what the tile would cost if somebody is waiting for it.

const think = (() => {
  // ---- how far a hand is from being ready, quickly ----
  // For one suit: the most starts (two tiles of a set) with m sets, with and without a pair
  const POW = Array.from({ length: 9 }, (_, i) => 5 ** i), KEY = Array.from({ length: 34 }, (_, t) => t < 27 ? POW[t % 9] : POW[t - 27]);
  const suitOf = t => t < 9 ? 0 : t < 18 ? 1 : t < 27 ? 2 : 3, known = [new Map(), new Map()];
  function splits(key, runs) {
    const had = known[runs].get(key);
    if (had) return had;
    const c = POW.map(p => Math.floor(key / p) % 5), best = new Int8Array(10).fill(-1); // [pair * 5 + sets]
    (function walk(i, m, d, h) {
      while (i < 9 && !c[i]) i++;
      if (i === 9) { if (m < 5 && d > best[h * 5 + m]) best[h * 5 + m] = d; return; }
      if (c[i] > 2) { c[i] -= 3; walk(i, m + 1, d, h); c[i] += 3; }
      if (c[i] > 1) { c[i] -= 2; walk(i, m, d + 1, h); if (!h) walk(i, m, d, 1); c[i] += 2; }
      if (runs && i < 8) {
        const a = c[i + 1], b = i < 7 && c[i + 2];
        if (a && b) { c[i]--; c[i + 1]--; c[i + 2]--; walk(i, m + 1, d, h); c[i]++; c[i + 1]++; c[i + 2]++; }
        if (a) { c[i]--; c[i + 1]--; walk(i, m, d + 1, h); c[i]++; c[i + 1]++; }
        if (b) { c[i]--; c[i + 2]--; walk(i, m, d + 1, h); c[i]++; c[i + 2]++; }
      }
      const n = c[i];
      c[i] = 0; walk(i + 1, m, d, h); c[i] = n;
    })(0, 0, 0, 0);
    const list = []; // only the ways worth having, as [sets, starts, pair]
    for (let h = 0; h < 2; h++) for (let m = 0; m < 5; m++) if (best[h * 5 + m] >= 0) list.push([m, best[h * 5 + m], h]);
    known[runs].set(key, list);
    return list;
  }
  const keysOf = c => { const k = [0, 0, 0, 0]; for (let t = 0; t < 34; t++) if (c[t]) k[suitOf(t)] += c[t] * KEY[t]; return k; };
  // need: sets still to make. 0 away is one tile from winning, -1 is a finished hand
  function far(k, need) {
    const A = splits(k[0], 1), B = splits(k[1], 1), C = splits(k[2], 1), D = splits(k[3], 0);
    let best = 0;
    for (const a of A) for (const b of B) {
      const h1 = a[2] + b[2]; if (h1 > 1) continue;
      const m1 = a[0] + b[0], d1 = a[1] + b[1];
      for (const c of C) {
        const h2 = h1 + c[2]; if (h2 > 1) continue;
        const m2 = m1 + c[0], d2 = d1 + c[1];
        for (const d of D) {
          const h = h2 + d[2]; if (h > 1) continue;
          const m = Math.min(need, m2 + d[0]), v = 2 * m + Math.min(need - m, d2 + d[1]) + h;
          if (v > best) best = v;
        }
      }
    }
    return 2 * need - best;
  }

  // ---- danger: how often a discard was punished, counted over many rounds ----
  // Chance that a player is one tile from winning, by sets called and discards made (0-2, 3-5, …)
  const READY = [[.001, .012, .037, .067, .098, .125], [.004, .025, .074, .13, .18, .222], [.03, .072, .173, .272, .354, .426], [.3, .4, .47, .63, .73, .81], [1, 1, 1, 1, 1, 1]];
  // and then that this number tile is the one: by ways left to wait for it in a sequence, and copies unseen
  const WAIT = [[.01, .011, .063, .096], [.031, .032, .061, .097], [.05, .051, .071, .099], [.065, .065, .079, .104], [.079, .08, .09, .109], [.105, .1, .102, .113]];
  const NEAR = [1.18, .95, .66, .43], OWN = .007, HONOUR = [0, 0, .021, .034];
  const scoring = (t, wind) => t > 30 || t === wind;
  const readiness = (o, more = 0) => READY[Math.min(4, o.melds.length)][Math.min(5, Math.floor((o.discards.length + o.melds.length + more) / 3))];
  function waiting(o, t, left) {
    if (o.discards.includes(t)) return OWN;
    if (t > 26) return HONOUR[Math.min(3, Math.max(0, left[t]))];
    const n = t % 9, at = d => n + d < 0 || n + d > 8 ? 0 : Math.max(0, left[t + d]), ways = at(-2) * at(-1) + at(-1) * at(1) + at(1) * at(2);
    const near = o.discards.filter(x => x < 27 && suitOf(x) === suitOf(t) && Math.abs(x - t) < 3).length;
    return WAIT[Math.min(5, Math.floor(ways / 6))][Math.min(3, Math.max(0, left[t]))] * NEAR[Math.min(3, near)];
  }
  // What their hand would cost, in han
  function theirs(o) {
    const m = o.melds.length, same = m > 1 && new Set(o.melds.filter(t => t < 27).map(suitOf)).size < 2;
    return [2.36, 1.42, 1.64, 2.3, 3.3][Math.min(4, m)] + .78 * o.melds.filter(t => scoring(t, o.wind)).length + (same ? .8 : 0);
  }
  // The points a discard gives away on average, and the player most likely to take it
  function danger(v, t) {
    let cost = 0, chance = 0, who = -1, top = 0;
    v.others.forEach((o, i) => { const p = readiness(o) * waiting(o, t, v.left), c = p * theirs(o) * 1000; cost += c; chance += p; if (c > top) { top = c; who = i; } });
    return { cost, chance, who };
  }

  // ---- what a hand is worth going on with ----
  // Found by letting versions of it play the same deals. g: how readily others throw what you need. typ: useful tiles
  // a usual hand has when 0, 1, 2… from ready. end: how often a ready player wins each turn. pair: the chance a scoring
  // pair becomes a set. simples to full: how each aim compares with a usual hand. mix: the worth of a second aim.
  // call: how often calling a set suits a closed hand. care: how much danger counts. tsumo: wins on your own draw.
  const TUNE = { g: 0.781, typ0: 2.769, typ1: 9.286, typ2: 15.587, typ3: 36.856, typ4: 19.458, end: 0.412, pair: 0.442, simples: 0.92, triplets: 1.234, half: 1.103, full: 0.908, mix: 0.418, call: 1.003, care: 0.553, tsumo: 0.36 };
  const PLANS = ['any', 'simples', 'triplets', 'half', 'full'];
  // The chance of getting home from `away` with `u` useful tiles, over the turns left
  function chances(v, tune) {
    const U = v.unseen, T = v.turns, end = [];
    for (let j = 0; j <= T; j++) end.push(v.others.reduce((p, o) => p * (1 - tune.end * readiness(o, j)), 1));
    const typ = [tune.typ0 * (1 + 3 * tune.g), tune.typ1, tune.typ2, tune.typ3, tune.typ4], kept = new Map();
    const table = (scale, s) => { // chance from s away with j turns gone, for a usual hand
      const key = s + Math.round(scale * 1000) * 10;
      if (kept.has(key)) return kept.get(key);
      const r = Math.min(.9, typ[Math.min(4, s)] * scale / U), next = s ? table(scale, s - 1) : null, out = new Float64Array(T + 2);
      for (let j = T - 1; j >= 0; j--) out[j] = r * (s ? next[j + 1] : 1) + (1 - r) * end[j] * out[j + 1];
      kept.set(key, out);
      return out;
    };
    return (s, u, scale) => {
      if (s < 0) return 1;
      const r = Math.min(.95, u / U), next = s ? table(scale, s - 1) : null;
      let p = 0, still = 1;
      for (let j = 0; j < T; j++) { p += still * r * (s ? next[j + 1] : 1); still *= (1 - r) * end[j]; }
      return p;
    };
  }
  const pays = (han, tune) => tune.tsumo * 1200 * (han + 1) + (1 - tune.tsumo) * 1000 * han; // more often on someone's discard than your own draw

  // The han in a finished hand, as the rules score it, won on a discard
  function han(c, melds, wind) {
    const all = Uint8Array.from(c), suit = [0, 0, 0, 0];
    melds.forEach(t => { all[t] += 3; });
    let n = 1 + (melds.length ? 0 : 1), pairs = 0, threes = true, simple = true;
    for (let t = 0; t < 34; t++) {
      if (c[t] === 2) pairs++; else if (c[t] && c[t] !== 3) threes = false;
      if (!all[t]) continue;
      suit[suitOf(t)] = 1;
      if (t > 26 || t % 9 === 0 || t % 9 === 8) simple = false;
      if (all[t] > 2 && scoring(t, wind)) n++;
    }
    if (threes && pairs === 1) n += 2;
    if (simple) n++;
    const suits = suit[0] + suit[1] + suit[2];
    return n + (suits === 1 ? suit[3] ? 2 : 5 : suits ? 0 : 8);
  }

  const inPlan = (plan, t, suit) => plan === 'any' || plan === 'triplets' || (plan === 'simples' ? t < 27 && t % 9 > 0 && t % 9 < 8 : suitOf(t) === suit || (plan === 'half' && t > 26));
  // The value of holding these tiles (one short of a full hand). Returns the plan it is best for
  function hold(c, k, melds, v, chance, tune) {
    const need = Math.floor(c.reduce((a, b) => a + b, 0) / 3), { left, wind } = v, g3 = 3 * tune.g;
    const bonus = honours => { let n = 0; for (const t of new Set([31, 32, 33, wind])) n += melds.includes(t) || c[t] > 2 ? 1 : honours && c[t] === 2 && left[t] > 0 ? tune.pair : 0; return n; };
    const base = 1 + (melds.length ? 0 : 1), out = [];
    const suits = [0, 1, 2].map(s => { let n = 0; for (let t = s * 9; t < s * 9 + 9; t++) n += c[t]; return n; }), called = new Set(melds.filter(t => t < 27).map(suitOf));
    const suit = called.size === 1 ? [...called][0] : suits.indexOf(Math.max(...suits)), honours = c.slice(27).reduce((a, b) => a + b, 0), mine = 3 * need + 1;
    for (const plan of PLANS) {
      if (plan === 'simples' && !melds.every(t => inPlan(plan, t))) continue;
      if ((plan === 'half' || plan === 'full') && (called.size > 1 || (plan === 'full' && melds.some(t => t > 26)) || suits[suit] + (plan === 'half' ? honours : 0) < mine - 5)) continue;
      let away, u = 0, sum = 0;
      const helps = [];
      if (plan === 'triplets') {
        let threes = 0, pairs = 0;
        for (let t = 0; t < 34; t++) if (c[t] > 2) threes++; else if (c[t] === 2) pairs++;
        if (threes + pairs < need - 1) continue;
        const read = (a, b) => 2 * need - 2 * Math.min(a, need) - Math.min(need - Math.min(a, need) + 1, b + Math.max(0, a - need));
        away = read(threes, pairs);
        for (let t = 0; t < 34; t++) if (left[t] > 0 && (c[t] === 2 ? read(threes + 1, pairs - 1) : c[t] === 1 ? read(threes, pairs + 1) : away) < away) { const n = left[t] * (away ? c[t] === 2 ? 1 + g3 : 1 : 1); u += n; helps.push(t); }
      } else {
        const kk = [...k];
        if (plan !== 'any') for (let t = 0; t < 34; t++) if (c[t] && !inPlan(plan, t, suit)) kk[suitOf(t)] -= c[t] * KEY[t];
        away = far(kk, need);
        if (away > 6 && plan !== 'any') continue;
        for (let t = 0; t < 34; t++) if (left[t] > 0 && inPlan(plan, t, suit)) {
          kk[suitOf(t)] += KEY[t];
          if (far(kk, need) < away) {
            helps.push(t);
            if (!away) { c[t]++; const n = left[t]; u += n; sum += n * pays(han(c, melds, wind), tune); c[t]--; }
            else u += left[t] * (c[t] > 1 && melds.length ? 1 + g3 : c[t] > 1 ? 1 + g3 * tune.call : 1);
          }
          kk[suitOf(t)] -= KEY[t];
        }
      }
      if (!away && plan !== 'any') continue; // ready: every way of scoring is already counted
      const worth = away ? base + bonus(plan === 'any' || plan === 'triplets' || plan === 'half') + { any: 0, simples: 1, triplets: 2, half: 2, full: 5 }[plan] : 0;
      const p = u ? chance(away, away ? u : u * (1 + g3), plan === 'any' ? 1 : tune[plan]) : 0, points = away ? pays(worth, tune) : u ? sum / u : 0;
      out.push({ plan, suit, away, count: helps.reduce((a, t) => a + left[t], 0), helps, win: p, worth: away ? worth : points / 1000, value: p * points });
    }
    out.sort((a, b) => b.value - a.value);
    return { ...out[0], value: out[0].value + tune.mix * (out[1] ? out[1].value : 0), any: out.find(x => x.plan === 'any') };
  }

  // v: { c (your tiles, by kind), melds, wind, left (copies unseen), unseen, turns (draws you still have),
  //      others: [{ melds, discards, wind }] }
  // Every discard, best first: { t, score (points this round, on average), hold…, danger }
  function rate(v, tune = TUNE) {
    const c = Uint8Array.from(v.c), k = keysOf(c), chance = chances(v, tune), out = [];
    for (let t = 0; t < 34; t++) if (c[t]) {
      c[t]--; k[suitOf(t)] -= KEY[t];
      const h = hold(c, k, v.melds, v, chance, tune), d = danger(v, t);
      c[t]++; k[suitOf(t)] += KEY[t];
      out.push({ t, ...h, danger: d, score: h.value * (1 - d.chance) - tune.care * d.cost });
    }
    return out.sort((a, b) => b.score - a.score);
  }
  // Someone threw t: is a set of it worth calling? { call, pass } in points, and all: every discard after calling
  function claim(v, t, tune = TUNE) {
    const c = Uint8Array.from(v.c), pass = hold(c, keysOf(c), v.melds, v, chances(v, tune), tune);
    c[t] -= 2;
    const all = rate({ ...v, c, melds: [...v.melds, t] }, tune);
    return { call: all[0].score, pass: pass.value, best: all[0], stay: pass, all };
  }

  return { rate, claim, danger, han, far, keysOf, KEY, suitOf, TUNE };
})();

if (typeof module !== 'undefined') module.exports = think;
