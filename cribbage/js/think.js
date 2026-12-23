// think.js — the chance of winning the game after each choice. The cards nobody has
// shown are dealt out many ways, keeping only hands the other side would have kept,
// and a quick player finishes the deal for both. Whoever reaches 121 first has won;
// otherwise win-table.js says how often a player wins from the score that is left.
// rate(view) gives [{ a, score, now, lose, … }], best first: score is the chance of
// winning the game, now and lose the chance that either side wins it in this deal.
// A throw also has own and crib, the points it brings; a card has net, the points
// still to come from playing the cards, yours less theirs.

const think = (() => {
  const node = typeof module !== 'undefined', C = node ? require('./rules.js') : crib, CRIB = node ? require('./crib-table.js') : CRIB_TABLE;
  const WIN = node ? (() => { try { return require('./win-table.js'); } catch (err) { return ''; } })() : WIN_TABLE;
  const THROWS = [200, 500], PLAYS = 800, KEEP = 5; // deals for every throw, then for the best few: the same work on every device
  const { GOAL } = C, R = Array.from({ length: 52 }, (_, c) => c % 13), S = R.map((_, c) => Math.floor(c / 13)), V = R.map(r => Math.min(10, r + 1));

  // ---- counting quickly: every five ranks, worked out once ----
  function ranks5(r) {
    let n = 0;
    for (let m = 3; m < 32; m++) { let s = 0; for (let i = 0; i < 5; i++) if (m >> i & 1) s += V[r[i]]; if (s === 15) n += 2; }
    const c = Array(14).fill(0);
    r.forEach(x => c[x]++);
    for (let i = 0, long = 0, ways = 1; i < 14; i++) {
      n += c[i] * (c[i] - 1);
      if (c[i]) { long++; ways *= c[i]; } else { if (long > 2) n += long * ways; long = 0; ways = 1; }
    }
    return n;
  }
  let FIVE = null; // filled the first time it is needed, so a page that never thinks here loads at once
  function ready() {
    if (FIVE) return;
    FIVE = new Uint8Array(13 ** 5);
    for (let a = 0; a < 13; a++) for (let b = a; b < 13; b++) for (let c = b; c < 13; c++) for (let d = c; d < 13; d++) for (let e = d; e < 13; e++) {
      if (a === e) continue; // there are only four of each
      const n = ranks5([a, b, c, d, e]), q = [a, b, c, d, e];
      if (n) for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if (j !== i) for (let k = 0; k < 5; k++) if (k !== i && k !== j) for (let l = 0; l < 5; l++) if (l !== i && l !== j && l !== k) FIVE[(((q[i] * 13 + q[j]) * 13 + q[k]) * 13 + q[l]) * 13 + q[10 - i - j - k - l]] = n;
    }
  }
  const at4 = (a, b, c, d) => (((R[a] * 13 + R[b]) * 13 + R[c]) * 13 + R[d]) * 13;
  function hand([a, b, c, d], cut, isCrib) {
    let n = FIVE[at4(a, b, c, d) + R[cut]];
    if (S[a] === S[b] && S[a] === S[c] && S[a] === S[d]) n += S[cut] === S[a] ? 5 : isCrib ? 0 : 4;
    for (const x of [a, b, c, d]) if (R[x] === 10 && S[x] === S[cut]) n++;
    return n;
  }

  // ---- throwing quickly: the points alone, for either side ----
  const TWO = [];
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) TWO.push([i, j, ...[0, 1, 2, 3, 4, 5].filter(k => k !== i && k !== j)]);
  const cribWorth = (a, b, whose) => { const lo = Math.min(R[a], R[b]), hi = Math.max(R[a], R[b]); return CRIB[whose][hi * (hi + 1) / 2 + lo] + (S[a] === S[b] ? .05 : 0); };
  const left = new Int8Array(13), suits = new Int8Array(4);
  function count6(h) { left.fill(4); suits.fill(13); for (const c of h) { left[R[c]]--; suits[S[c]]--; } }
  function kept(h, t) { // what the four that stay come to on average
    const [, , i, j, k, l] = t, a = h[i], b = h[j], c = h[k], d = h[l], base = at4(a, b, c, d);
    let n = 0;
    for (let r = 0; r < 13; r++) n += left[r] * FIVE[base + r];
    if (S[a] === S[b] && S[a] === S[c] && S[a] === S[d]) n += 4 * 46 + suits[S[a]];
    for (const x of [a, b, c, d]) if (R[x] === 10) n += suits[S[x]];
    return n / 46;
  }
  function throwing(h, dealing) {
    count6(h);
    return TWO.map(t => kept(h, t) + (dealing ? 1 : -1) * cribWorth(h[t[0]], h[t[1]], dealing ? 0 : 1));
  }

  // ---- playing quickly ----
  // t: { hands, pile (ranks since the count began), n, turn, last, out (cards seen, by rank), scores }
  function peg(pile, r, n) { // what a card of rank r scores on this pile
    let got = n === 15 || n === 31 ? 2 : 0, same = 0, i = pile.length;
    while (same < i && pile[i - 1 - same] === r) same++;
    if (same) return got + same * (same + 1);
    let lo = r, hi = r, mask = 1 << r, run = 0;
    for (let k = 1; k < 7 && k <= i; k++) {
      const x = pile[i - k];
      if (mask >> x & 1) break;
      mask |= 1 << x; if (x < lo) lo = x; if (x > hi) hi = x;
      if (k > 1 && hi - lo === k) run = k + 1;
    }
    return got + run;
  }
  function quick(t, seat, random) {
    const mine = t.hands[seat], theirs = t.hands[1 - seat].length, { pile, n } = t;
    let best = -1, top = -1e9, unseen = 0;
    for (let r = 0; r < 13; r++) { left[r] = 4 - t.out[r]; }
    for (const c of mine) left[R[c]]--;
    for (let r = 0; r < 13; r++) unseen += left[r];
    const chance = theirs / unseen;
    for (let i = 0; i < mine.length; i++) {
      const c = mine[i], r = R[c], after = n + V[c];
      if (after > 31) continue;
      let worth = peg(pile, r, after) + V[c] * .012, risk = 0, reply = 0;
      if (t.scores[seat] + worth >= GOAL) return i;
      if (after < 31) {
        pile.push(r);
        if (theirs) for (let x = 0; x < 13; x++) if (left[x] && after + V[x] <= 31) { risk += left[x] * peg(pile, x, after + V[x]); reply += left[x]; }
        pile.pop();
        worth += Math.max(0, .9 - reply * chance) * .5 - Math.min(risk * chance, 6);
        let pair = false, end = false;
        for (let j = 0; j < mine.length; j++) if (j !== i) { if (R[mine[j]] === r) pair = true; if (after + V[mine[j]] === 31) end = true; }
        if (pair && after + 2 * V[c] <= 31) worth += .35;
        if (end) worth += .3;
      }
      worth += random() * .1;
      if (worth > top) { top = worth; best = i; }
    }
    return best;
  }
  const can = (t, seat) => { for (const c of t.hands[seat]) if (t.n + V[c] <= 31) return true; return false; };
  // Put one card down, as the rules do. Returns the winner if that ends the game, -1 when all are played, else null
  function put(t, i) {
    const seat = t.turn, c = t.hands[seat].splice(i, 1)[0];
    t.n += V[c];
    t.scores[seat] += peg(t.pile, R[c], t.n);
    t.pile.push(R[c]); t.out[R[c]]++; t.last = seat;
    if (t.scores[seat] >= GOAL) return seat;
    if (t.n < 31) {
      if (can(t, 1 - seat)) { t.turn = 1 - seat; return null; }
      if (can(t, seat)) return null;
      if (++t.scores[seat] >= GOAL) return seat;
    }
    t.pile.length = 0; t.n = 0;
    if (!t.hands[0].length && !t.hands[1].length) return -1;
    t.turn = t.hands[1 - seat].length ? 1 - seat : seat;
    return null;
  }
  // Play to the end of the deal. show: what each of the three counts will bring
  function finish(t, dealer, show, random, first) {
    let end = put(t, first === undefined ? quick(t, t.turn, random) : first);
    while (end === null) end = put(t, quick(t, t.turn, random));
    t.played = t.scores[0] - t.scores[1];
    if (end >= 0) return end;
    const pone = 1 - dealer;
    if ((t.scores[pone] += show[0]) >= GOAL) return pone;
    if ((t.scores[dealer] += show[1]) >= GOAL) return dealer;
    if ((t.scores[dealer] += show[2]) >= GOAL) return dealer;
    return -1;
  }

  // ---- the score ----
  const CODE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const WINS = Float32Array.from({ length: WIN.length / 2 }, (_, i) => (CODE.indexOf(WIN[2 * i]) * 64 + CODE.indexOf(WIN[2 * i + 1])) / 4095);
  // How often the player who does not deal next wins, with these scores
  const wins = (own, dealers) => WINS.length ? WINS[own * GOAL + dealers] : .5 + (own - dealers) / 200;
  // The chance for `me` once a deal is over
  function chance(end, scores, dealer, me) {
    if (end >= 0) return end === me ? 1 : 0;
    const w = wins(scores[dealer], scores[1 - dealer]); // the deal passes on
    return me === dealer ? w : 1 - w;
  }
  const slope = (scores, dealer, me) => { // what one more point is worth about here
    const s = [...scores], base = chance(-1, s, dealer, me);
    s[me] = Math.min(GOAL - 1, s[me] + 5);
    return s[me] > scores[me] ? (chance(-1, s, dealer, me) - base) / (s[me] - scores[me]) : 0;
  };

  const generator = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const seedOf = v => [...v.hands[v.me], ...v.pile.map(p => p.card), ...v.scores].reduce((n, c) => (n * 53 + c + 1) % 2147483646, 7) + 1;
  const mix = (l, upto, random) => { for (let i = 0; i < upto; i++) { const j = i + Math.floor(random() * (l.length - i)), x = l[i]; l[i] = l[j]; l[j] = x; } };

  function rateThrows(v, deals) {
    const me = v.me, dealer = v.dealer, dealing = me === dealer, random = generator(seedOf(v)), h = v.hands[me], rest = R.map((_, c) => c).filter(c => !h.includes(c)), at = slope(v.scores, dealer, me);
    count6(h);
    // The points a throw brings are known exactly. The deals only have to say what they do not
    let list = TWO.map(t => { const own = kept(h, t), extra = cribWorth(h[t[0]], h[t[1]], dealing ? 0 : 1); return { t, a: { type: 'discard', cards: [h[t[0]], h[t[1]]] }, keep: t.slice(2).map(i => h[i]), own, crib: extra, now: 0, lose: 0, sure: own + (dealing ? extra : -extra), sum: 0, n: 0 }; }), out = [];
    const score = m => at * m.sure + m.sum / m.n;
    deals.forEach((many, stage) => {
      if (stage) { list.sort((x, y) => score(y) - score(x)); out = list.slice(KEEP); list = list.slice(0, KEEP); }
      for (let d = 0; d < many; d++) {
        mix(rest, 7, random);
        const six = rest.slice(0, 6), cut = rest[6], worth = throwing(six, !dealing), k = worth.indexOf(Math.max(...worth)), theirs = TWO[k].slice(2).map(i => six[i]), gone = [six[TWO[k][0]], six[TWO[k][1]]];
        const other = hand(theirs, cut), seed = Math.floor(random() * 2147483645) + 1, heels = R[cut] === 10 ? 2 : 0;
        for (const m of list) {
          const own = hand(m.keep, cut), box = hand([...m.a.cards, ...gone], cut, true), scores = [...v.scores];
          scores[dealer] += heels;
          let end = scores[dealer] >= GOAL ? dealer : null;
          if (end === null) {
            const t = { hands: me ? [[...theirs], [...m.keep]] : [[...m.keep], [...theirs]], pile: [], n: 0, turn: 1 - dealer, last: null, out: new Int8Array(13), scores };
            t.out[R[cut]]++;
            end = finish(t, dealer, dealing ? [other, own, box] : [own, other, box], generator(seed));
          }
          m.sum += chance(end, scores, dealer, me) - at * (own + (dealing ? box : -box)); m.n++;
          if (end === me) m.now++; else if (end >= 0) m.lose++;
        }
      }
    });
    return [...list, ...out].map(m => ({ a: m.a, score: Math.max(0, Math.min(1, score(m))), now: m.now / m.n, lose: m.lose / m.n, keep: m.keep, own: m.own, crib: m.crib, worth: m.sure })).sort((x, y) => y.score - x.score);
  }

  function ratePlays(v, deals) {
    const me = v.me, them = 1 - me, dealer = v.dealer, random = generator(seedOf(v)), mine = v.hands[me], many = v.hands[them].length, all = [...v.earlier, ...v.pile], n = C.sum(v.pile.map(p => V[p.card]));
    const shown = who => all.filter(p => p.seat === who).map(p => p.card), seen = new Set([...mine, ...v.thrown, v.starter, ...all.map(p => p.card)]), rest = R.map((_, c) => c).filter(c => !seen.has(c)), down = shown(them);
    const list = mine.map((c, i) => ({ a: { type: 'play', card: c }, i, sum: 0, now: 0, lose: 0, net: 0 })).filter(m => n + V[m.a.card] <= 31);
    if (list.length < 2) return list.map(m => ({ a: m.a, score: .5, now: 0, lose: 0, net: 0 }));
    const out = new Int8Array(13), own = hand([...mine, ...shown(me)], v.starter), pile = v.pile.map(p => R[p.card]);
    [v.starter, ...all.map(p => p.card)].forEach(c => { out[R[c]]++; });
    for (let d = 0; d < deals; d++) {
      let theirs, gone;
      for (let tries = 0; tries < 40; tries++) { // a hand they would have kept, from six
        mix(rest, many + 2, random);
        theirs = rest.slice(0, many); gone = rest.slice(many, many + 2);
        if (v.gone && theirs.some(c => n + V[c] <= 31)) continue; // they have said go
        const worth = throwing([...gone, ...theirs, ...down], them === dealer);
        if (worth[0] > Math.max(...worth) - 1) break; // the first pair are the two thrown
      }
      const other = hand([...theirs, ...down], v.starter), box = hand([...v.thrown, ...gone], v.starter, true), show = me === dealer ? [other, own, box] : [own, other, box], seed = Math.floor(random() * 2147483645) + 1;
      for (const m of list) {
        const t = { hands: me ? [[...theirs], [...mine]] : [[...mine], [...theirs]], pile: [...pile], n, turn: me, last: null, out: Int8Array.from(out), scores: [...v.scores] };
        const end = finish(t, dealer, show, generator(seed), m.i);
        m.sum += chance(end, t.scores, dealer, me); m.net += (me ? -1 : 1) * (t.played - v.scores[0] + v.scores[1]);
        if (end === me) m.now++; else if (end >= 0) m.lose++;
      }
    }
    return list.map(m => ({ a: m.a, score: m.sum / deals, now: m.now / deals, lose: m.lose / deals, net: m.net / deals })).sort((x, y) => y.score - x.score);
  }
  const rate = (v, throws = THROWS, plays = PLAYS) => { ready(); return v.phase === 'discard' ? rateThrows(v, throws) : ratePlays(v, plays); };

  return { rate, wins, chance, ready, hand, throwing, TWO, quick, put, finish, peg, CODE, generator, mix };
})();

if (typeof module !== 'undefined') module.exports = think;
