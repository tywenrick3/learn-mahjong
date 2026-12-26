// rules.js — Durak for two to four, each for themselves, or for two teams of two with
// partners opposite: throwing in, with or without transfers and swapping the six of trumps. Pure rules: no screen, no network. Seats go
// round clockwise. A card is a number from 0 to 51, suit * 13 + rank, as in
// cribbage. Rank 0 is the ace, which is high here, and two to five are not used.

const durak = (() => {
  const HAND = 6, MOST = 6, SIX = 5, LONGEST = 2000; // a full hand, the most cards in one attack, the six's rank, and the longest game that is kept to look back at
  const PLAYS = ['attack', 'beat', 'transfer', 'take', 'done', 'swap'];
  const rank = c => c % 13, suit = c => Math.floor(c / 13), high = c => c % 13 || 13; // six is 5, ace is 13
  const PACK = Array.from({ length: 52 }, (_, i) => i).filter(c => high(c) >= 5);
  const beats = (a, b, trumps) => suit(a) === suit(b) ? high(a) > high(b) : suit(a) === trumps; // does a beat b?
  const waitingSeat = s => s.phase === 'over' ? null : s.phase === 'defend' ? s.defender : s.table.length ? s.adder : s.attacker;
  const ranks = s => new Set(s.table.flatMap(p => p.by === null ? [rank(p.card)] : [rank(p.card), rank(p.by)]));

  // ---- who is next ----
  const left = s => s.deck ? s.deck.length : s.left; // a whole game, or one player's view of it
  const inPlay = (s, i) => !s.out.includes(i) && (left(s) > 0 || s.hands[i].length > 0);
  // The next player round who still has cards, or the same one if nobody else has
  function after(s, seat) {
    const n = s.hands.length;
    for (let i = 1; i < n; i++) if (inPlay(s, (seat + i) % n)) return (seat + i) % n;
    return seat;
  }
  // In teams the turns go round the four places. A player who is out leaves theirs to their partner.
  // slot: the place under attack, which its partner may be answering for
  const stand = (s, place) => inPlay(s, place % 4) ? place % 4 : (place + 2) % 4;
  // Who is attacked next if the defender beats everything
  const faces = s => s.teams ? stand(s, s.slot + 1) : after(s, s.defender);
  const together = (s, a, b) => a === b || (s.teams && a % 2 === b % 2);

  // Who may add to an attack, in the order they are asked: the attacker, then on round from the defender
  function adders(s) {
    const n = s.hands.length, list = [s.attacker];
    if (s.teams) return [s.attacker, (s.attacker + 2) % 4];
    for (let i = 1; i < n; i++) { const seat = (s.defender + i) % n; if (seat !== s.attacker) list.push(seat); }
    return list;
  }
  // The next one to ask, or null when nobody else can or wants to add. A new card starts the asking again
  function askNext(s) {
    if (s.table.length >= s.limit) return null;
    const seen = ranks(s), seat = adders(s).find(i => !s.passed.includes(i) && s.hands[i].some(c => seen.has(rank(c))));
    return seat === undefined ? null : seat;
  }

  // The fool deals, and the player to their left attacks. With no fool yet, the lowest trump attacks
  function start(random, dealer, { transfer = false, players = 2, swap = false, teams = false } = {}) {
    const d = [...PACK], n = [2, 3, 4].includes(players) ? players : 2;
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    const hands = Array.from({ length: n }, () => d.splice(-HAND)), trump = d[0], trumps = suit(trump); // drawn from the end, so the trump card comes last
    if (dealer === undefined || !(dealer < n)) {
      const low = hands.map(h => Math.min(99, ...h.filter(c => suit(c) === trumps).map(high))), least = Math.min(...low);
      const first = least === 99 ? (n === 2 ? (random() < .5 ? 1 : 0) : Math.floor(random() * n)) : low.indexOf(least);
      dealer = (first + n - 1) % n;
    }
    return { ...lay({ hands, deck: d, dealer, transfer, swap, teams }), log: { hands: hands.map(h => [...h]), deck: [...d], dealer, transfer: Boolean(transfer), swap: Boolean(swap), teams: Boolean(teams), acts: [] } }; // log: how it was dealt and everything done since, for looking back at the game
  }
  // The table as a game begins, from how the cards were dealt
  function lay({ hands, deck, dealer, transfer, swap, teams }) {
    const n = hands.length, trump = deck[0], trumps = suit(trump), attacker = (dealer + 1) % n, holds = hands.findIndex(h => h.includes(trumps * 13 + SIX));
    return { hands: [...hands], deck: [...deck], trump, dealer, attacker, defender: (attacker + 1) % n, adder: attacker, passed: [], opener: attacker, limit: HAND, phase: 'attack', table: [], gone: [], known: hands.map(() => []), transfer: Boolean(transfer) && !(teams && n === 4), // never played in teams
      teams: Boolean(teams) && n === 4, slot: (attacker + 1) % n,
      swap: Boolean(swap), six: holds < 0 ? null : holds, bouts: 0, out: [], fool: null, winner: null };
  }
  // Games saved before there were more than two players, or teams
  function mend(s) {
    if (s.defender === undefined) Object.assign(s, { defender: 1 - s.attacker, adder: s.attacker, passed: [], swap: false, six: null, out: [], fool: s.winner === null ? null : 1 - s.winner });
    if (s.teams === undefined) Object.assign(s, { teams: false, slot: s.defender });
    return s;
  }

  // The six of trumps for the card under the deck, on anyone's turn. six: who was dealt or drew it and still has it
  const canSwap = (s, seat) => Boolean(s.swap) && Number.isInteger(seat) && s.phase !== 'over' && left(s) > 0 && s.six === seat && rank(s.trump) !== SIX;

  // Everything the player to move may do
  function moves(s) {
    mend(s);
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
        for (let m = 1; m < 1 << same.length; m++) { const cards = same.filter((_, i) => m >> i & 1); if (cards.length > 1 && cards.length <= s.hands[s.defender].length) out.push({ type: 'attack', cards }); }
      }
      return out;
    }
    const seen = ranks(s);
    if (s.table.length < s.limit) for (const c of hand) if (seen.has(rank(c))) out.push({ type: 'attack', cards: [c] });
    out.push({ type: 'done' });
    return out;
  }
  // The attack may go on if nothing is beaten yet and the next player could face it
  function canPass(s) {
    if (!s.transfer || s.table.length >= MOST || !s.table.every(p => p.by === null)) return false;
    const to = after(s, s.defender);
    return to !== s.defender && s.hands[to].length > s.table.length;
  }

  const drop = (s, seat, card) => {
    s.hands[seat] = s.hands[seat].filter(c => c !== card);
    s.known[seat] = s.known[seat].filter(c => c !== card);
    if (s.six === seat && rank(card) === SIX && suit(card) === suit(s.trump)) s.six = null;
  };
  const nothing = () => {};

  // How something done is written in the log, and read back: the cards of an attack, a card and the one it beats,
  // a card that passes the attack on, who swapped the six, or a word
  const short = (seat, a) => a.type === 'attack' ? [...a.cards] : a.type === 'beat' ? ['b', a.card, a.on] : a.type === 'transfer' ? ['t', a.card] : a.type === 'swap' ? ['s', seat] : a.type;
  const full = x => typeof x === 'string' ? { type: x } : typeof x[0] === 'number' ? { type: 'attack', cards: x } : x[0] === 'b' ? { type: 'beat', card: x[1], on: x[2] } : x[0] === 't' ? { type: 'transfer', card: x[1] } : { type: 'swap', seat: x[1] };
  // Is this a whole game, as kept in the log?
  function logged(log) {
    try {
      const n = log.hands.length, all = [...log.hands.flat(), ...log.deck], card = c => PACK.includes(c);
      return [2, 3, 4].includes(n) && log.hands.every(h => h.length === HAND) && all.length === 36 && new Set(all).size === 36 && all.every(card) && Number.isInteger(log.dealer) && log.dealer >= 0 && log.dealer < n && [log.transfer, log.swap, log.teams].every(x => typeof x === 'boolean')
        && Array.isArray(log.acts) && log.acts.length <= LONGEST && log.acts.every(x => x === 'take' || x === 'done' || (Array.isArray(x) && (x[0] === 's' ? x.length === 2 && Number.isInteger(x[1]) && x[1] >= 0 && x[1] < n : x[0] === 'b' ? x.length === 3 && x.slice(1).every(card) : x[0] === 't' ? x.length === 2 && card(x[1]) : x.length > 0 && x.length <= 4 && x.every(card))));
    } catch (err) { return false; }
  }

  function act(s, seat, a, emit) {
    const { log } = s, note = log && a && typeof a === 'object' && PLAYS.includes(a.type) && short(seat, { ...a, cards: Array.isArray(a.cards) ? a.cards : [] });
    if (note) { if (log.acts.length < LONGEST) log.acts.push(note); else delete s.log; } // before anything is told, so that the last view has all of it
    const done = play(s, seat, a, emit);
    if (!done && note && s.log) log.acts.pop();
    return done;
  }

  // Returns false if this is not allowed now. emit({ type, … }) reports each thing
  // that happens, in order; nothing secret goes in there.
  function play(s, seat, a, emit = nothing) {
    if (!a || typeof a !== 'object') return false;
    mend(s);
    if (a.type === 'swap') {
      if (!canSwap(s, seat)) return false;
      const got = s.trump, six = suit(got) * 13 + SIX;
      drop(s, seat, six);
      s.hands[seat] = [...s.hands[seat], got];
      s.known[seat] = [...s.known[seat], got]; // everyone saw it
      s.deck = [six, ...s.deck.slice(1)];
      s.trump = six;
      s.six = null;
      emit({ type: 'swap', seat, card: got, six });
      return true;
    }
    if (seat !== waitingSeat(s)) return false;
    const hand = s.hands[seat];
    if (s.phase === 'defend') {
      if (a.type === 'beat') {
        const p = s.table.find(p => p.by === null && p.card === a.on);
        if (!p || !hand.includes(a.card) || !beats(a.card, p.card, suit(s.trump))) return false;
        p.by = a.card;
        drop(s, seat, a.card);
        if (s.table.every(p => p.by !== null)) { s.phase = 'attack'; s.passed = []; s.adder = askNext(s); }
        emit({ type: 'beat', seat, card: a.card, on: a.on });
        if (s.phase === 'attack' && s.adder === null) finish(s, emit);
        return true;
      }
      if (a.type === 'transfer') {
        if (!canPass(s) || !hand.includes(a.card) || rank(a.card) !== rank(s.table[0].card)) return false;
        const to = after(s, seat);
        s.table.push({ card: a.card, by: null });
        drop(s, seat, a.card);
        s.attacker = seat;
        s.defender = s.slot = to;
        s.limit = Math.min(MOST, s.hands[to].length);
        emit({ type: 'transfer', seat, card: a.card });
        return true;
      }
      if (a.type === 'take') {
        s.phase = 'taking';
        s.passed = [];
        s.adder = askNext(s);
        emit({ type: 'take', seat });
        if (s.adder === null) finish(s, emit);
        return true;
      }
      return false;
    }
    if (a.type === 'attack') {
      const { cards } = a, lead = !s.table.length;
      if (!Array.isArray(cards) || !cards.length || new Set(cards).size !== cards.length || !cards.every(c => hand.includes(c))) return false;
      if (cards.length > 1 && !(lead && s.transfer && cards.every(c => rank(c) === rank(cards[0])))) return false;
      if (lead) { s.opener = seat; s.limit = Math.min(MOST, s.hands[s.defender].length); s.bouts++; }
      else if (!ranks(s).has(rank(cards[0]))) return false;
      if (s.table.length + cards.length > s.limit) return false;
      for (const card of cards) { s.table.push({ card, by: null }); drop(s, seat, card); }
      s.passed = [];
      if (s.phase === 'attack') s.phase = 'defend'; else s.adder = askNext(s);
      emit({ type: 'attack', seat, cards: [...cards], lead, extra: s.phase === 'taking' });
      if (s.phase === 'taking' && s.adder === null) finish(s, emit);
      return true;
    }
    if (a.type === 'done' && s.table.length) {
      s.passed = [...s.passed, seat];
      const next = askNext(s);
      if (next === null) finish(s, emit); else { s.adder = next; emit({ type: 'pass', seat }); }
      return true;
    }
    return false;
  }

  // The attack is over: the cards leave the game or are picked up, and everyone draws
  function finish(s, emit) {
    const { defender } = s, n = s.hands.length, cards = s.table.flatMap(p => p.by === null ? [p.card] : [p.card, p.by]), taken = s.phase === 'taking';
    const from = s.teams ? s.slot : defender, turn = taken ? (from + 1) % n : from; // whoever takes the cards misses their turn
    s.table = [];
    s.phase = 'attack';
    s.passed = [];
    if (taken) { s.hands[defender] = [...s.hands[defender], ...cards]; s.known[defender] = [...s.known[defender], ...cards]; }
    else s.gone = [...s.gone, ...cards];
    const settle = () => {
      const before = s.out.length;
      if (!s.deck.length) ended(s);
      if (s.teams) { s.attacker = stand(s, turn); s.slot = (turn + 1) % n; s.defender = stand(s, s.slot); }
      else { s.attacker = s.phase === 'over' || inPlay(s, turn) ? turn : after(s, turn); s.defender = s.slot = after(s, s.attacker); }
      s.adder = s.attacker;
      return () => { if (n > 2) s.out.slice(before).forEach(seat => emit({ type: 'out', seat })); };
    };
    let tell = settle();
    emit({ type: taken ? 'taken' : 'beaten', seat: defender, n: cards.length });
    tell();
    if (!s.deck.length || s.phase === 'over') return;
    const drew = s.hands.map(() => 0), round = s.hands.map((h, i) => (s.opener + i) % n);
    for (const seat of [...round.filter(i => i === s.opener || i !== defender), ...(defender === s.opener ? [] : [defender])]) {
      while (s.hands[seat].length < HAND && s.deck.length) {
        const c = s.deck.pop();
        s.hands[seat] = [...s.hands[seat], c];
        if (rank(c) === SIX && suit(c) === suit(s.trump)) s.six = seat;
        if (!s.deck.length) s.known[seat] = [...s.known[seat], c]; // everyone saw the trump card
        drew[seat]++;
      }
    }
    tell = settle();
    if (drew.some(Boolean)) emit({ type: 'draw', seat: s.opener, drew });
    tell();
  }
  // With no deck left, an empty hand is out. The last one holding cards is the fool.
  // In teams the game ends once two partners are out. fool is then the loser who deals: the one with more cards
  function ended(s) {
    s.out = [...s.out, ...s.hands.map((h, i) => (s.opener + i) % s.hands.length).filter(i => !s.hands[i].length && !s.out.includes(i))];
    const left = s.hands.map((h, i) => i).filter(i => s.hands[i].length);
    if (s.teams ? left.some(i => i % 2) && left.some(i => i % 2 === 0) : left.length > 1) return;
    if (s.teams) left.sort((a, b) => s.hands[b].length - s.hands[a].length || a - b);
    s.phase = 'over';
    s.fool = left.length ? left[0] : null;
    s.winner = left.length ? s.out.find(i => !together(s, i, s.fool)) : null; // with more than two, the first one out
  }

  const copy = s => ({ ...s, log: undefined, hands: [...s.hands], known: [...s.known], deck: [...s.deck], table: s.table.map(p => ({ ...p })) }); // hands, known and gone are replaced, never changed. A copy is for thinking, so it keeps no log
  const waiting = s => [waitingSeat(mend(s))].filter(seat => seat !== null); // nobody, for the moment before an attack is cleared away

  // What one seat may see: never the other hand or the deck. known is what each
  // player holds that both have seen: cards picked up, and the trump card once drawn
  function view(s, seat) {
    const { deck, hands, six, log, ...rest } = mend(s);
    return JSON.parse(JSON.stringify({ ...rest, me: seat, six: six === seat ? seat : null, left: deck.length, hands: hands.map((h, i) => i === seat || s.phase === 'over' ? h : h.map(() => null)), waiting: waiting(s), ...(s.phase === 'over' && log && { log }) }));
  }

  // A view from another browser: is it shaped like a game?
  function check(v) {
    try {
      const n = v.hands.length, card = c => PACK.includes(c), seat = x => Number.isInteger(x) && x >= 0 && x < n, num = x => Number.isInteger(x) && x >= 0 && x <= 500, maybe = x => x === null || seat(x);
      const cards = (l, hidden) => Array.isArray(l) && l.length <= 36 && l.every(c => card(c) || (hidden && c === null)), each = (l, ok) => Array.isArray(l) && l.length === n && l.every(ok);
      const seats = l => Array.isArray(l) && l.length <= n && l.every(seat) && new Set(l).size === l.length;
      return [2, 3, 4].includes(n) && ['attack', 'defend', 'taking', 'over'].includes(v.phase) && [v.me, v.dealer, v.attacker, v.defender, v.opener, v.slot].every(seat) && typeof v.teams === 'boolean' && (!v.teams || (n === 4 && !v.transfer)) && [v.adder, v.fool, v.winner].every(maybe) && (v.six === null || v.six === v.me)
        && card(v.trump) && typeof v.transfer === 'boolean' && typeof v.swap === 'boolean' && seats(v.out) && seats(v.passed) && seats(v.waiting)
        && num(v.left) && v.left <= 36 - n * HAND && num(v.limit) && num(v.bouts) && each(v.hands, h => cards(h, true)) && cards(v.hands[v.me]) && each(v.known, k => cards(k)) && cards(v.gone)
        && Array.isArray(v.table) && v.table.length <= MOST && v.table.every(p => p && card(p.card) && (p.by === null || card(p.by)))
        && (v.phase === 'attack' || v.phase === 'over' || v.table.length > 0) && (v.log === undefined || (v.phase === 'over' && logged(v.log)));
    } catch (err) { return false; }
  }

  return { HAND, MOST, PACK, rank, suit, high, beats, start, lay, moves, act, full, logged, copy, view, waiting, check, canPass, canSwap, after, faces, together, adders, over: s => s.phase === 'over', winner: s => s.winner, deals: s => s.fool,
    // which seats a finished game is counted for: the winner of two, the winning team, or the fool
    tally: s => s.fool === null ? [] : s.teams ? s.hands.map((h, i) => i).filter(i => !together(s, i, s.fool)) : [s.hands.length > 2 ? s.fool : s.winner],
    loose: a => a.type === 'swap' }; // swapping does not disturb what others are doing
})();

if (typeof module !== 'undefined') module.exports = durak;
