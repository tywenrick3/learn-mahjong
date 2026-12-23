// rules.js — two-player Durak, throwing in, with or without transfers. Pure rules:
// no screen, no network. A card is a number from 0 to 51, suit * 13 + rank, as in
// cribbage. Rank 0 is the ace, which is high here, and two to five are not used.

const durak = (() => {
  const HAND = 6, MOST = 6; // a full hand, and the most cards in one attack
  const rank = c => c % 13, suit = c => Math.floor(c / 13), high = c => c % 13 || 13; // six is 5, ace is 13
  const PACK = Array.from({ length: 52 }, (_, i) => i).filter(c => high(c) >= 5);
  const beats = (a, b, trumps) => suit(a) === suit(b) ? high(a) > high(b) : suit(a) === trumps; // does a beat b?
  const waitingSeat = s => s.phase === 'over' ? null : s.phase === 'defend' ? 1 - s.attacker : s.attacker;
  const ranks = s => new Set(s.table.flatMap(p => p.by === null ? [rank(p.card)] : [rank(p.card), rank(p.by)]));

  // The loser deals, and the other player attacks. With no loser yet, the lowest trump attacks
  function start(random, dealer, { transfer = false } = {}) {
    const d = [...PACK];
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    const hands = [d.splice(-HAND), d.splice(-HAND)], trump = d[0], trumps = suit(trump); // drawn from the end, so the trump card comes last
    if (dealer === undefined) {
      const low = hands.map(h => Math.min(99, ...h.filter(c => suit(c) === trumps).map(high)));
      dealer = low[0] === low[1] ? (random() < .5 ? 0 : 1) : low[0] < low[1] ? 1 : 0;
    }
    const s = { hands, deck: d, trump, dealer, attacker: 1 - dealer, opener: 1 - dealer, limit: HAND, phase: 'attack', table: [], gone: [], known: [[], []], transfer: Boolean(transfer), bouts: 0, winner: null };
    return s;
  }

  // Everything the player to move may do
  function moves(s) {
    const me = waitingSeat(s), out = [];
    if (me === null) return out;
    const hand = s.hands[me], trumps = suit(s.trump);
    if (s.phase === 'defend') {
      const open = s.table.filter(p => p.by === null);
      for (const p of open) for (const c of hand) if (beats(c, p.card, trumps)) out.push({ type: 'beat', card: c, on: p.card });
      if (canPass(s)) for (const c of hand) if (rank(c) === rank(s.table[0].card)) out.push({ type: 'transfer', card: c });
      out.push({ type: 'take' });
      return out;
    }
    if (!s.table.length) {
      for (const c of hand) out.push({ type: 'attack', cards: [c] });
      if (s.transfer) for (const r of new Set(hand.map(rank))) { // two or more of a rank at once
        const same = hand.filter(c => rank(c) === r);
        for (let m = 1; m < 1 << same.length; m++) { const cards = same.filter((_, i) => m >> i & 1); if (cards.length > 1 && cards.length <= s.hands[1 - me].length) out.push({ type: 'attack', cards }); }
      }
      return out;
    }
    const seen = ranks(s);
    if (s.table.length < s.limit) for (const c of hand) if (seen.has(rank(c))) out.push({ type: 'attack', cards: [c] });
    out.push({ type: 'done' });
    return out;
  }
  // The attack may go back if nothing is beaten yet and the other player could face it
  const canPass = s => s.transfer && s.table.length < MOST && s.table.every(p => p.by === null) && s.hands[s.attacker].length > s.table.length;

  const drop = (s, seat, card) => {
    s.hands[seat] = s.hands[seat].filter(c => c !== card);
    s.known[seat] = s.known[seat].filter(c => c !== card);
  };
  const nothing = () => {};

  // Returns false if this is not allowed now. emit({ type, … }) reports each thing
  // that happens, in order; nothing secret goes in there.
  function act(s, seat, a, emit = nothing) {
    if (!a || typeof a !== 'object' || seat !== waitingSeat(s)) return false;
    const hand = s.hands[seat], other = 1 - seat;
    if (s.phase === 'defend') {
      if (a.type === 'beat') {
        const p = s.table.find(p => p.by === null && p.card === a.on);
        if (!p || !hand.includes(a.card) || !beats(a.card, p.card, suit(s.trump))) return false;
        p.by = a.card;
        drop(s, seat, a.card);
        if (s.table.every(p => p.by !== null)) s.phase = 'attack';
        emit({ type: 'beat', seat, card: a.card, on: a.on });
        if (s.phase === 'attack' && !canAdd(s)) finish(s, emit);
        return true;
      }
      if (a.type === 'transfer') {
        if (!canPass(s) || !hand.includes(a.card) || rank(a.card) !== rank(s.table[0].card)) return false;
        s.table.push({ card: a.card, by: null });
        drop(s, seat, a.card);
        s.attacker = seat;
        s.limit = Math.min(MOST, s.hands[other].length);
        emit({ type: 'transfer', seat, card: a.card });
        return true;
      }
      if (a.type === 'take') {
        s.phase = 'taking';
        emit({ type: 'take', seat });
        if (!canAdd(s)) finish(s, emit);
        return true;
      }
      return false;
    }
    if (a.type === 'attack') {
      const { cards } = a, lead = !s.table.length;
      if (!Array.isArray(cards) || !cards.length || new Set(cards).size !== cards.length || !cards.every(c => hand.includes(c))) return false;
      if (cards.length > 1 && !(lead && s.transfer && cards.every(c => rank(c) === rank(cards[0])))) return false;
      if (lead) { s.opener = seat; s.limit = Math.min(MOST, s.hands[other].length); s.bouts++; }
      else if (!ranks(s).has(rank(cards[0]))) return false;
      if (s.table.length + cards.length > s.limit) return false;
      for (const card of cards) { s.table.push({ card, by: null }); drop(s, seat, card); }
      if (s.phase === 'attack') s.phase = 'defend';
      emit({ type: 'attack', seat, cards: [...cards], lead, extra: s.phase === 'taking' });
      if (s.phase === 'taking' && !canAdd(s)) finish(s, emit);
      return true;
    }
    if (a.type === 'done' && s.table.length) { finish(s, emit); return true; }
    return false;
  }
  function canAdd(s) {
    if (s.table.length >= s.limit) return false;
    const seen = ranks(s);
    return s.hands[s.attacker].some(c => seen.has(rank(c)));
  }

  // The attack is over: the cards leave the game or are picked up, and both draw
  function finish(s, emit) {
    const defender = 1 - s.attacker, cards = s.table.flatMap(p => p.by === null ? [p.card] : [p.card, p.by]), taken = s.phase === 'taking';
    s.table = [];
    s.phase = 'attack';
    if (taken) { s.hands[defender] = [...s.hands[defender], ...cards]; s.known[defender] = [...s.known[defender], ...cards]; }
    else { s.gone = [...s.gone, ...cards]; s.attacker = defender; }
    if (!s.deck.length) ended(s);
    emit({ type: taken ? 'taken' : 'beaten', seat: defender, n: cards.length });
    if (!s.deck.length) return;
    const drew = [0, 0];
    for (const seat of [s.opener, 1 - s.opener]) {
      while (s.hands[seat].length < HAND && s.deck.length) {
        const c = s.deck.pop();
        s.hands[seat] = [...s.hands[seat], c];
        if (!s.deck.length) s.known[seat] = [...s.known[seat], c]; // everyone saw the trump card
        drew[seat]++;
      }
    }
    if (!s.deck.length) ended(s);
    if (drew[0] + drew[1]) emit({ type: 'draw', seat: s.opener, drew });
  }
  function ended(s) {
    const out = s.hands.map(h => !h.length);
    if (!out[0] && !out[1]) return;
    s.phase = 'over';
    s.winner = out[0] && out[1] ? null : out[0] ? 0 : 1;
  }

  const copy = s => ({ ...s, hands: [...s.hands], known: [...s.known], deck: [...s.deck], table: s.table.map(p => ({ ...p })) }); // hands, known and gone are replaced, never changed
  const waiting = s => s.phase === 'over' ? [] : [waitingSeat(s)];

  // What one seat may see: never the other hand or the deck. known is what each
  // player holds that both have seen: cards picked up, and the trump card once drawn
  function view(s, seat) {
    const { deck, hands, ...rest } = s;
    return JSON.parse(JSON.stringify({ ...rest, me: seat, left: deck.length, hands: hands.map((h, i) => i === seat || s.phase === 'over' ? h : h.map(() => null)), waiting: waiting(s) }));
  }

  // A view from another browser: is it shaped like a game?
  function check(v) {
    const card = c => PACK.includes(c), seat = x => x === 0 || x === 1, num = x => Number.isInteger(x) && x >= 0 && x <= 500;
    const cards = (l, hidden) => Array.isArray(l) && l.length <= 36 && l.every(c => card(c) || (hidden && c === null)), pair = (l, ok) => Array.isArray(l) && l.length === 2 && l.every(ok);
    try {
      return ['attack', 'defend', 'taking', 'over'].includes(v.phase) && [v.me, v.dealer, v.attacker, v.opener].every(seat) && card(v.trump) && typeof v.transfer === 'boolean'
        && num(v.left) && v.left <= 24 && num(v.limit) && num(v.bouts) && pair(v.hands, h => cards(h, true)) && cards(v.hands[v.me]) && pair(v.known, k => cards(k)) && cards(v.gone)
        && Array.isArray(v.table) && v.table.length <= MOST && v.table.every(p => p && card(p.card) && (p.by === null || card(p.by)))
        && (v.phase === 'attack' || v.phase === 'over' || v.table.length > 0) && (v.winner === null || seat(v.winner)) && Array.isArray(v.waiting) && v.waiting.every(seat);
    } catch (err) { return false; }
  }

  return { HAND, MOST, PACK, rank, suit, high, beats, start, moves, act, copy, view, waiting, check, canPass, over: s => s.phase === 'over', winner: s => s.winner };
})();

if (typeof module !== 'undefined') module.exports = durak;
