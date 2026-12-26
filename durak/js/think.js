// think.js — how good each move is, from what one player may know. While cards are
// left in the deck, the hidden ones are dealt out many ways that fit what has been
// seen, and each move is played to the end by a quick player. Once the deck is gone
// and two players are left, both hands are known, so the ending is worked out exactly.
// A move's score is the chance of not being the fool: 1 out in time, 0 the fool. Between two
// or in teams a draw is .5; with more, nobody is the fool then, so it is as good as being out.
// In teams it is the chance that the other team loses.

const think = (() => {
  const D = typeof module !== 'undefined' ? require('./rules.js') : durak;
  const { rank, suit, high } = D;
  const DEALS = 240, POSITIONS = 40000; // the same work on every device

  const cost = (c, trumps) => high(c) - 5 + (suit(c) === trumps ? 9 : 0); // 0 the lowest six, 17 the ace of trumps
  const generator = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const seedOf = v => [...v.hands[v.me], ...v.gone, ...v.table.map(p => p.card)].reduce((n, c) => (n * 53 + c + 1) % 2147483646, v.left + 1) + 1;

  // Cards that could be anywhere: not in this hand, on the table, gone, or known
  function hidden(v) {
    const seen = new Set([...v.hands[v.me], ...v.gone, ...v.known.flat(), ...v.table.flatMap(p => p.by === null ? [p.card] : [p.card, p.by]), ...(v.left ? [v.trump] : [])]);
    return D.PACK.filter(c => !seen.has(c));
  }
  // A whole game that this player cannot tell from the real one
  function imagine(v, random) {
    const rest = hidden(v), s = { ...v, hands: [...v.hands], known: [...v.known], table: v.table.map(p => ({ ...p })) }, six = suit(v.trump) * 13 + 5;
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    // anyone holding the six of trumps would have swapped it by now, so it is still in the deck
    if (v.swap && v.left > 1 && rest.includes(six)) rest.push(...rest.splice(rest.indexOf(six), 1));
    v.hands.forEach((h, i) => { if (i !== v.me) s.hands[i] = [...v.known[i], ...rest.splice(0, h.length - v.known[i].length)]; });
    if (v.swap) for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    s.deck = v.left ? [v.trump, ...rest] : [];
    return s;
  }

  // ---- the quick player: cheap cards first, and trumps kept for later ----
  function quick(s) {
    const me = D.waiting(s)[0], hand = s.hands[me], trumps = suit(s.trump), more = (s.deck ? s.deck.length : s.left) > 0;
    const cheapest = list => list.reduce((best, c) => best === null || cost(c, trumps) < cost(best, trumps) ? c : best, null);
    if (s.phase === 'defend') {
      const open = s.table.filter(p => p.by === null);
      if (D.canPass(s)) {
        const c = cheapest(hand.filter(c => rank(c) === rank(open[0].card)));
        if (c !== null && (cost(c, trumps) < 9 || !more)) return { type: 'transfer', card: c };
      }
      const used = [];
      let first = null, dear = 0;
      for (const p of open) { // can all of them be beaten?
        const c = cheapest(hand.filter(c => !used.includes(c) && D.beats(c, p.card, trumps)));
        if (c === null) return { type: 'take' };
        used.push(c);
        dear = Math.max(dear, cost(c, trumps));
        if (!first) first = { type: 'beat', card: c, on: p.card };
      }
      return more && dear > 13 && s.table.length < 3 ? { type: 'take' } : first; // keep the high trumps
    }
    if (!s.table.length) {
      const twice = c => hand.some(x => x !== c && rank(x) === rank(c)) ? 1.5 : 0; // a second one can follow
      return { type: 'attack', cards: [hand.reduce((a, b) => cost(b, trumps) - twice(b) < cost(a, trumps) - twice(a) ? b : a)] };
    }
    const on = new Set(s.table.flatMap(p => p.by === null ? [rank(p.card)] : [rank(p.card), rank(p.by)]));
    const c = s.table.length < s.limit ? cheapest(hand.filter(c => on.has(rank(c)))) : null;
    return c !== null && (!more || cost(c, trumps) < (s.phase === 'taking' ? 5 : 6)) ? { type: 'attack', cards: [c] } : { type: 'done' };
  }
  const worth = (s, me) => s.fool === null ? (s.hands.length > 2 && !s.teams ? 1 : .5) : D.together(s, s.fool, me) ? 0 : 1;
  function finish(s, me, random) {
    const more = s.hands.length > 2 && !s.teams;
    while (s.phase !== 'over') {
      if (more && s.out.includes(me)) return 1; // whoever is the fool, it is not this player
      if (s.swap && s.six !== null && D.canSwap(s, s.six)) D.act(s, s.six, { type: 'swap' });
      let a = quick(s);
      if (random() < .08) { const all = D.moves(s); a = all[Math.floor(random() * all.length)]; }
      D.act(s, D.waiting(s)[0], a);
    }
    return worth(s, me);
  }

  // ---- the ending, exactly ----
  function solver(me) {
    const known = new Map();
    let left = POSITIONS;
    return function solve(s) {
      if (s.phase === 'over') return worth(s, me);
      const key = `${s.phase[0]}${s.attacker}${s.slot}${s.defender}${s.adder}${s.passed}/${s.limit}|${s.hands.map(h => [...h].sort((a, b) => a - b)).join('|')}|${s.table.map(p => `${p.card}.${p.by}`)}`;
      if (known.has(key)) return known.get(key);
      if (--left < 0) throw new Error('too many positions');
      const seat = D.waiting(s)[0], mine = seat === me, trumps = suit(s.trump);
      const list = D.moves(s).sort((a, b) => price(a, trumps) - price(b, trumps));
      let best = mine ? 0 : 1;
      for (const a of list) {
        const t = D.copy(s);
        D.act(t, seat, a);
        const n = solve(t);
        best = mine ? Math.max(best, n) : Math.min(best, n);
        if (best === (mine ? 1 : 0)) break;
      }
      known.set(key, best);
      return best;
    };
  }
  // What a move spends. Taking is dear, and stopping comes after adding
  const price = (a, trumps) => a.type === 'take' ? 40 : a.type === 'done' ? 30 : a.type === 'attack' ? Math.min(...a.cards.map(c => cost(c, trumps))) - a.cards.length : cost(a.card, trumps);

  // Every move with its score, best first. sure: the ending was worked out exactly
  function rate(v, deals = v.hands.length > 2 ? DEALS * 2 : DEALS) { // more hands to guess at, and smaller differences
    const random = generator(seedOf(v)), trumps = suit(v.trump);
    const list = D.moves(imagine(v, random)).map(a => ({ a, score: 0, sure: false }));
    const order = () => list.sort((x, y) => y.score - x.score || price(x.a, trumps) - price(y.a, trumps));
    if (!v.left && v.hands.filter(h => h.length).length <= 2) {
      const s = imagine(v, random), solve = solver(v.me);
      try {
        for (const m of list) { const t = D.copy(s); D.act(t, v.me, m.a); m.score = solve(t); m.sure = true; }
        return order();
      } catch (err) { list.forEach(m => { m.score = 0; m.sure = false; }); }
    }
    for (let i = 0; i < deals; i++) {
      const s = imagine(v, random), seed = Math.floor(random() * 2147483645) + 1;
      for (const m of list) { const t = D.copy(s); D.act(t, v.me, m.a); m.score += finish(t, v.me, generator(seed)) / deals; } // the same luck for every move
    }
    return order();
  }

  // The chance of not being the fool for one seat of a whole game, as whoever sees every hand would put it.
  // Only the order of the deck is guessed at, and the ending is worked out exactly where it can be
  const LOOKS = 160;
  function outlook(s, me) {
    if (s.phase === 'over') return worth(s, me);
    if (s.hands.length > 2 && !s.teams && s.out.includes(me)) return 1;
    if (!s.deck.length && s.hands.filter(h => h.length).length <= 2) {
      try { return solver(me)(D.copy(s)); } catch (err) { /* too many positions: play it out many times */ }
    }
    const random = generator(s.gone.length * 97 + s.deck.length * 7919 + s.table.length * 31 + s.bouts + 1);
    let sum = 0;
    for (let i = 0; i < LOOKS; i++) {
      const c = D.copy(s), d = c.deck;
      for (let k = d.length - 1; k > 1; k--) { const j = 1 + Math.floor(random() * k); [d[k], d[j]] = [d[j], d[k]]; } // the trump card stays last
      sum += finish(c, me, random);
    }
    return sum / LOOKS;
  }

  return { rate, outlook, quick, hidden, imagine, solver, cost, price, DEALS };
})();

if (typeof module !== 'undefined') module.exports = think;
