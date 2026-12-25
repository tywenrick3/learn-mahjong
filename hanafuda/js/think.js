// think.js — how good each choice is, from what one player may know. The hidden cards
// are dealt out many ways that fit what has been seen, and a quick player finishes the
// round for both sides after each choice. A choice's score is the chance of winning the
// whole game from there, so it knows when to protect a lead; points is what the round
// brings on average, yours less theirs.

const think = (() => {
  const H = typeof module !== 'undefined' ? require('./rules.js') : hana;
  const DEALS = [240, 760]; // for every choice, then for the best few: the same work on every device
  const KEEP = 4, SPREAD = 12; // how far the scores of one round usually drift apart

  // What each card counts toward. Groups: dry brights, the rain man, moon, flower, trio, poems, blues, animals, ribbons, plains
  const GROUPS = [H.DRY, [H.RAIN], [H.MOON, H.CUP], [H.CURTAIN, H.CUP], H.TRIO, H.POEMS, H.BLUES, H.ANIMALS, H.RIBBONS, H.PLAINS];
  const ALL_IN = H.ALL.map(c => GROUPS.map((l, g) => l.includes(c) ? g : -1).filter(g => g >= 0));
  // Without moon and cherry viewing, groups 2 and 3 count for nothing. pack() sets which it is
  const EVERY = GROUPS.map((l, g) => g), FEWER = EVERY.filter(g => g !== 2 && g !== 3), FEWER_IN = ALL_IN.map(l => l.filter(g => FEWER.includes(g)));
  let IN = ALL_IN, COUNT = EVERY;
  const MONTH = H.ALL.map(H.month);
  // How the quick player weighs things, found by letting versions of it play each other.
  // pace, plain: how fast cards come in; the rest are explained where they are used
  const TUNE = {"pace":0.06,"plain":0.06,"chance":2.5,"late":0.15,"keep":0.12,"block":0.75,"leave":1.28,"idle":0.02,"count":0.03,"noise":0.05,"least":2,"most":16,"fear":2.7,"hope":0.333,"held":0.3};
  // WORTH[turns left][group][had][gone]: what a group is likely to bring when you have `had`
  // of its cards and the other side `gone`, if each card still out comes to you as often as any other
  const NEED = [3, 9, 2, 2, 3, 3, 3, 5, 5, 10];
  function likely(g, have, gone, left) {
    if (g === 1) return have * .1;
    const out = GROUPS[g].length - have - gone, p = 1 - Math.exp(-(g === 9 ? TUNE.plain : TUNE.pace) * left);
    let sum = 0, one = (1 - p) ** out; // the chance of exactly x of them
    for (let x = 0; x <= out; x++) {
      const n = have + x;
      sum += one * (n < NEED[g] ? 0 : g === 0 ? (n === 4 ? 8 : 5) : g < 7 ? 5 : n - NEED[g] + 1);
      one *= p >= 1 ? 0 : (out - x) / (x + 1) * p / (1 - p);
    }
    return sum;
  }
  const WORTH = Array.from({ length: 9 }, (_, left) => GROUPS.map((l, g) => Array.from({ length: l.length + 1 }, (_, have) => Array.from({ length: l.length + 1 - have }, (_, gone) => likely(g, have, gone, left)))));
  // one more card of a group, for you
  const GAIN = WORTH.map(at => at.map(l => l.map((row, have) => row.map((w, gone) => l[have + 1] && l[have + 1][gone] !== undefined ? l[have + 1][gone] - w : 0))));

  const generator = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const seedOf = v => [...v.hands[v.me], ...v.field, ...v.taken[0], ...v.taken[1]].reduce((n, c) => (n * 53 + c + 1) % 2147483646, v.left + 1) + 1;

  function points(n) {
    const b = n[0] + n[1];
    return (b === 5 ? 10 : n[0] === 4 ? 8 : b === 4 ? 7 : n[0] === 3 ? 5 : 0) + (n[2] === 2 ? 5 : 0) + (n[3] === 2 ? 5 : 0) + (n[4] === 3 ? 5 : 0) + (n[5] === 3 ? 5 : 0) + (n[6] === 3 ? 5 : 0)
      + (n[7] > 4 ? n[7] - 4 : 0) + (n[8] > 4 ? n[8] - 4 : 0) + (n[9] > 9 ? n[9] - 9 : 0);
  }
  const value = (c, mine, theirs, left) => { let n = 0; const at = GAIN[left]; for (const g of IN[c]) n += at[g][mine[g]][theirs[g]]; return n; };

  // ---- a round in a form that is quick to play ----
  // t: { hands, field (cards by month), n (how many of each group, per seat), deck, turn, best, koi }
  function pack(v) {
    [IN, COUNT] = H.viewing(v) ? [ALL_IN, EVERY] : [FEWER_IN, FEWER];
    const n = v.taken.map(l => GROUPS.map((cards, g) => COUNT.includes(g) ? cards.filter(c => l.includes(c)).length : 0)), field = Array.from({ length: 12 }, () => []);
    v.field.forEach(c => field[MONTH[c]].push(c));
    const out = Array(12).fill(0);
    v.taken.forEach(l => l.forEach(c => out[MONTH[c]]++));
    return { hands: v.hands, field, n, out, deck: null, turn: v.turn, best: v.best, koi: v.koi };
  }
  const copy = t => ({ hands: [t.hands[0].slice(), t.hands[1].slice()], field: t.field.map(l => l.slice()), n: [t.n[0].slice(), t.n[1].slice()], out: t.out.slice(), deck: t.deck.slice(), turn: t.turn, best: t.best.slice(), koi: t.koi.slice() });
  const gather = (t, seat, c) => { t.out[MONTH[c]]++; for (const g of IN[c]) t.n[seat][g]++; };
  function lay(t, seat, c, take) {
    const l = t.field[MONTH[c]];
    if (!l.length) { l.push(c); return; }
    gather(t, seat, c);
    if (l.length === 2) {
      const [a, b] = l, one = take === undefined ? (both(t, seat, a) >= both(t, seat, b) ? a : b) : take;
      gather(t, seat, one);
      l[0] = one === a ? b : a;
      l.length = 1;
    } else { for (const x of l) gather(t, seat, x); l.length = 0; }
  }
  // A card is worth having for yourself, and worth keeping from them
  const both = (t, seat, c) => value(c, t.n[seat], t.n[1 - seat], t.hands[seat].length) + TUNE.block * value(c, t.n[1 - seat], t.n[seat], t.hands[1 - seat].length);

  function quick(t, seat, random) {
    const hand = t.hands[seat], foe = 1 - seat, mine = t.n[seat], theirs = t.n[foe], left = hand.length, foes = t.hands[foe].length, held = Math.min(.95, TUNE.chance * foes / (foes + t.deck.length));
    let best = 0, top = -1e9;
    for (let i = 0; i < left; i++) {
      const c = hand[i], m = MONTH[c], l = t.field[m];
      let own = 0; // how many of the month nobody has seen, apart from this player
      for (const x of hand) if (MONTH[x] === m) own++;
      const odds = 1 - (1 - held) ** (4 - t.out[m] - l.length - own);
      let w = 0;
      if (!l.length) w = -TUNE.idle - TUNE.keep * value(c, mine, theirs, left) - TUNE.leave * odds * value(c, theirs, mine, foes);
      else {
        const late = TUNE.late + (1 - TUNE.late) * odds; // with no rush, it can be taken later
        for (const x of l) {
          const one = late * value(x, mine, theirs, left) + TUNE.block * odds * value(x, theirs, mine, foes);
          w = l.length === 2 ? Math.max(w, one) : w + one;
        }
        w += late * TUNE.held * value(c, mine, theirs, left) + TUNE.count * (l.length === 3 ? 4 : 2);
      }
      w += random() * TUNE.noise;
      if (w > top) { top = w; best = i; }
    }
    return best;
  }
  // Say koi-koi? If there are turns left, more to come for you, and little for them
  function plays_on(t, seat, now) {
    const left = t.hands[seat].length;
    if (now >= TUNE.most || left < TUNE.least || t.koi[1 - seat]) return false;
    const mine = t.n[seat], theirs = t.n[1 - seat], a = WORTH[left], b = WORTH[t.hands[1 - seat].length];
    let more = -now, risk = 0;
    for (const g of COUNT) { more += a[g][mine[g]][theirs[g]]; risk += b[g][theirs[g]][mine[g]]; }
    return risk < TUNE.fear && more > TUNE.hope * now;
  }
  const paid = (t, seat, now) => now * (now >= 7 ? 2 : 1) * (t.koi[1 - seat] ? 2 : 1);

  // After a turn's cards are down: is there a new set, and who goes next?
  // Returns what the round is worth to seat 0 if it is over, else null
  function after(t, seat, on) {
    const now = points(t.n[seat]), sign = seat ? -1 : 1;
    if (now > t.best[seat]) {
      t.best[seat] = now;
      if (!t.hands[seat].length || !(on === undefined ? plays_on(t, seat, now) : on)) return sign * paid(t, seat, now);
      t.koi[seat]++;
      t.turn = t.hands[1 - seat].length ? 1 - seat : seat;
      return null;
    }
    if (!t.hands[0].length && !t.hands[1].length) return 0;
    t.turn = 1 - seat;
    return null;
  }
  function finish(t, random) {
    for (;;) {
      const seat = t.turn, hand = t.hands[seat], c = hand.splice(quick(t, seat, random), 1)[0];
      lay(t, seat, c);
      lay(t, seat, t.deck.pop());
      const end = after(t, seat);
      if (end !== null) return end;
    }
  }

  // Every choice there is now
  function choices(v) {
    if (v.phase === 'dealt') return [{ type: 'show' }];
    if (v.phase === 'pick') return v.pending.options.map(take => ({ type: 'pick', take }));
    if (v.phase === 'call') return [{ type: 'stop' }, { type: 'koi' }];
    return v.hands[v.me].flatMap(card => { const l = H.matches(v.field, card); return l.length === 2 ? l.map(take => ({ type: 'play', card, take })) : [{ type: 'play', card }]; });
  }
  // Returns what the round brings seat 0 when a set made by this very choice is met with the quick
  // player's answer, with stopping, and with koi-koi. Without a new set the three are the same
  function make(t, seat, a, v, random) {
    const same = p => [p, p, p];
    if (a.type === 'play') {
      t.hands[seat].splice(t.hands[seat].indexOf(a.card), 1);
      lay(t, seat, a.card, a.take);
      lay(t, seat, t.deck.pop());
    } else if (a.type === 'pick') {
      const l = t.field[MONTH[a.take]], held = v.pending.card;
      gather(t, seat, held); gather(t, seat, a.take);
      t.field[MONTH[a.take]] = l.filter(c => c !== a.take && c !== held);
    } else if (a.type === 'stop') return same((seat ? -1 : 1) * paid(t, seat, t.best[seat]));
    else {
      t.koi[seat]++;
      if (t.hands[1 - seat].length) t.turn = 1 - seat; else if (!t.hands[seat].length) return same(0);
      return same(finish(t, random));
    }
    const now = points(t.n[seat]);
    if (now > t.best[seat] && t.hands[seat].length) {
      const on = plays_on(t, seat, now), stop = (seat ? -1 : 1) * paid(t, seat, now);
      after(t, seat, true);
      const koi = finish(t, random);
      return [on ? koi : stop, stop, koi];
    }
    const end = after(t, seat);
    return same(end === null ? finish(t, random) : end);
  }

  // The chance of winning the game with this lead and this many rounds to come
  function chance(lead, rounds) {
    if (!rounds) return lead > 0 ? 1 : lead < 0 ? 0 : .5;
    const x = lead / (SPREAD * Math.sqrt(rounds)), k = 1 / (1 + .2316419 * Math.abs(x)), d = .3989423 * Math.exp(-x * x / 2);
    const p = d * k * (.3193815 + k * (-.3565638 + k * (1.781478 + k * (-1.821256 + k * 1.330274))));
    return x > 0 ? 1 - p : p;
  }

  // Every choice with its score, best first. If a choice makes a set, the player may stop or say
  // koi-koi, and each way of deciding is averaged over all the deals before the best one is
  // taken. Taking the better result deal by deal would be deciding with the hidden cards face up
  function rate(v, deals = DEALS) {
    const me = v.me, them = 1 - me, random = generator(seedOf(v)), base = pack(v), lead = v.scores[me] - v.scores[them], rounds = v.rounds - v.round;
    const seen = new Set([...v.hands[me], ...v.field, ...v.taken[0], ...v.taken[1]]), rest = H.ALL.filter(c => !seen.has(c)), many = v.hands[them].length;
    let list = choices(v).map(a => ({ a, sums: [0, 0, 0], pts: [0, 0, 0], n: 0 })), out = [];
    const way = m => m.sums.indexOf(Math.max(...m.sums)), score = m => m.sums[way(m)] / m.n;
    if (list.length > 1) deals.forEach((count, stage) => {
      if (stage) { list.sort((x, y) => score(y) - score(x)); out = list.slice(KEEP); list = list.slice(0, KEEP); }
      for (let d = 0; d < count; d++) {
        for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)), x = rest[i]; rest[i] = rest[j]; rest[j] = x; }
        base.deck = rest.slice(many);
        const theirs = rest.slice(0, many), seed = Math.floor(random() * 2147483645) + 1;
        base.hands = me ? [theirs, v.hands[1]] : [v.hands[0], theirs];
        for (const m of list) {
          const ends = make(copy(base), me, m.a, v, generator(seed)); // the same cards for every choice
          for (let w = 0; w < 3; w++) { const p = me ? -ends[w] : ends[w]; m.pts[w] += p; m.sums[w] += chance(lead + p, rounds); }
          m.n++;
        }
      }
    });
    return [...list, ...out].map(m => ({ a: m.a, score: m.n ? score(m) : 1, points: m.n ? m.pts[way(m)] / m.n : 0 })).sort((x, y) => y.score - x.score || y.points - x.points);
  }

  // The chance of winning for someone who sees both hands, but not the order of the deck. A review draws
  // it (analysis.js). s is the whole table. A player with a choice to make makes the better one
  function outlook(s, me, ways = 150) {
    const lead = s.scores[me] - s.scores[1 - me], rounds = s.rounds - s.round, random = generator(77);
    if (s.phase === 'over' || s.phase === 'round') return chance(lead, rounds);
    const base = pack(s), rest = [...s.deck], list = s.phase === 'play' ? [null] : choices({ ...s, me: s.turn }), sums = list.map(() => 0);
    for (let d = 0; d < ways; d++) {
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      base.deck = rest;
      const seed = Math.floor(random() * 2147483645) + 1;
      list.forEach((a, k) => { const t = copy(base), p = a ? make(t, s.turn, a, s, generator(seed))[0] : finish(t, generator(seed)); sums[k] += chance(lead + (me ? -p : p), rounds); });
    }
    return (s.turn === me ? Math.max(...sums) : Math.min(...sums)) / ways;
  }

  return { rate, choices, chance, outlook, DEALS, table: { quick, lay, after, pack, plays_on } };
})();

if (typeof module !== 'undefined') module.exports = think;
