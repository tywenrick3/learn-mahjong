// think.js — how good each move is, from what one player may know. While cards are
// left in the deck, the hidden ones are dealt out many ways that fit what has been
// seen, and each move is played to the end by a quick player. Once the deck is gone
// both hands are known, so the ending is worked out exactly.
// A move's score is the chance of not being the fool: 1 out first, .5 a draw, 0 the fool.

const think = (() => {
  const D = typeof module !== 'undefined' ? require('./rules.js') : durak;
  const { rank, suit, high } = D;
  const DEALS = 240, POSITIONS = 40000; // the same work on every device

  const cost = (c, trumps) => high(c) - 5 + (suit(c) === trumps ? 9 : 0); // 0 the lowest six, 17 the ace of trumps
  const generator = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const seedOf = v => [...v.hands[v.me], ...v.gone, ...v.table.map(p => p.card)].reduce((n, c) => (n * 53 + c + 1) % 2147483646, v.left + 1) + 1;

  // Cards that could be anywhere: not in this hand, on the table, gone, or known
  function hidden(v) {
    const seen = new Set([...v.hands[v.me], ...v.gone, ...v.known[1 - v.me], ...v.table.flatMap(p => p.by === null ? [p.card] : [p.card, p.by]), ...(v.left ? [v.trump] : [])]);
    return D.PACK.filter(c => !seen.has(c));
  }
  // A whole game that this player cannot tell from the real one
  function imagine(v, random) {
    const them = 1 - v.me, rest = hidden(v), s = { ...v, hands: [null, null], table: v.table.map(p => ({ ...p })) };
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    s.hands[v.me] = v.hands[v.me];
    s.hands[them] = [...v.known[them], ...rest.splice(0, v.hands[them].length - v.known[them].length)];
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
  function finish(s, me, random) {
    while (s.phase !== 'over') {
      let a = quick(s);
      if (random() < .08) { const all = D.moves(s); a = all[Math.floor(random() * all.length)]; }
      D.act(s, D.waiting(s)[0], a);
    }
    return s.winner === null ? .5 : s.winner === me ? 1 : 0;
  }

  // ---- the ending, exactly ----
  function solver(me) {
    const known = new Map();
    let left = POSITIONS;
    return function solve(s) {
      if (s.phase === 'over') return s.winner === null ? .5 : s.winner === me ? 1 : 0;
      const key = `${s.phase[0]}${s.attacker}${s.limit}|${[...s.hands[0]].sort((a, b) => a - b)}|${[...s.hands[1]].sort((a, b) => a - b)}|${s.table.map(p => `${p.card}.${p.by}`)}`;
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
  function rate(v, deals = DEALS) {
    const random = generator(seedOf(v)), trumps = suit(v.trump);
    const list = D.moves(imagine(v, random)).map(a => ({ a, score: 0, sure: false }));
    const order = () => list.sort((x, y) => y.score - x.score || price(x.a, trumps) - price(y.a, trumps));
    if (!v.left) {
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

  return { rate, quick, hidden, imagine, solver, cost, price, DEALS };
})();

if (typeof module !== 'undefined') module.exports = think;
