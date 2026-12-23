// rules.js — two-player cribbage to 121. Pure rules: no screen, no network.
// A card is a number from 0 to 51: suit * 13 + rank, where rank 0 is the ace.

const crib = (() => {
  const GOAL = 121;
  const rank = c => c % 13, suit = c => Math.floor(c / 13), value = c => Math.min(10, c % 13 + 1);
  const sum = list => list.reduce((a, b) => a + b, 0);

  // ---- counting a hand: four cards and the starter ----
  // Every way to score, as { kind, cards, points }
  function count(hand, starter, isCrib = false) {
    const all = [...hand, starter], items = [];
    const sets = [];
    for (let m = 1; m < 1 << all.length; m++) sets.push(all.filter((_, i) => m >> i & 1));
    sets.sort((a, b) => a.length - b.length);
    for (const s of sets) if (s.length > 1 && sum(s.map(value)) === 15) items.push({ kind: 'fifteen', cards: s, points: 2 });
    for (let n = 5; n >= 3; n--) {
      const runs = sets.filter(s => s.length === n).filter(s => { const r = s.map(rank).sort((a, b) => a - b); return r.every((x, i) => !i || x === r[i - 1] + 1); });
      if (runs.length) { for (const s of runs) items.push({ kind: 'run', cards: s, points: n }); break; }
    }
    for (let r = 0; r < 13; r++) {
      const same = all.filter(c => rank(c) === r);
      if (same.length > 1) items.push({ kind: ['pair', 'three', 'four'][same.length - 2], cards: same, points: same.length * (same.length - 1) });
    }
    if (hand.length === 4 && hand.every(c => suit(c) === suit(hand[0]))) {
      if (suit(starter) === suit(hand[0])) items.push({ kind: 'flush', cards: all, points: 5 });
      else if (!isCrib) items.push({ kind: 'flush', cards: [...hand], points: 4 });
    }
    const jack = hand.find(c => rank(c) === 10 && suit(c) === suit(starter));
    if (jack !== undefined) items.push({ kind: 'nobs', cards: [jack], points: 1 });
    return items;
  }
  const total = items => sum(items.map(i => i.points));

  // ---- playing cards in turn: what the last card on the pile scores ----
  function peg(pile) {
    const items = [], n = sum(pile.map(value)), last = pile[pile.length - 1];
    if (n === 15) items.push({ kind: 'fifteen', points: 2 });
    if (n === 31) items.push({ kind: 'thirtyone', points: 2 });
    let same = 1;
    while (same < pile.length && rank(pile[pile.length - 1 - same]) === rank(last)) same++;
    if (same > 1) items.push({ kind: ['pair', 'three', 'four'][same - 2], points: same * (same - 1) });
    for (let k = Math.min(7, pile.length); k >= 3; k--) {
      const r = pile.slice(-k).map(rank).sort((a, b) => a - b);
      if (r.every((x, i) => !i || x === r[i - 1] + 1)) { items.push({ kind: 'run', points: k }); break; }
    }
    return items;
  }

  // ---- the game ----
  function shuffled(random) {
    const d = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    return d;
  }
  const byRank = (a, b) => rank(a) - rank(b) || a - b;

  function deal(s, random) {
    const d = shuffled(random);
    Object.assign(s, { phase: 'discard', hands: [d.slice(0, 6).sort(byRank), d.slice(6, 12).sort(byRank)], deck: d.slice(12), kept: [[], []], thrown: [[], []],
      crib: [], starter: null, pile: [], earlier: [], turn: 1 - s.dealer, last: null, gone: false, show: null, ready: [false, false] });
    s.round++;
    if (s.log) s.log.push({ dealer: s.dealer, hands: [[...s.hands[0]], [...s.hands[1]]], thrown: [[], []], starter: null, plays: [] });
  }
  function start(random, dealer = random() < .5 ? 0 : 1) {
    const s = { scores: [0, 0], back: [0, 0], dealer, round: 0, winner: null, log: [] }; // log: every deal, for looking back at the game
    deal(s, random);
    return s;
  }
  // True when these points end the game
  function add(s, seat, points) {
    if (points) { s.back[seat] = s.scores[seat]; s.scores[seat] = Math.min(GOAL, s.scores[seat] + points); }
    if (s.scores[seat] < GOAL) return false;
    s.phase = 'over';
    s.winner = seat;
    return true;
  }
  const countOf = s => sum(s.pile.map(p => value(p.card)));
  const can = (s, seat) => s.hands[seat].some(c => countOf(s) + value(c) <= 31);

  function fresh(s, emit) {
    s.earlier.push(...s.pile);
    s.pile = [];
    s.gone = false;
    if (!s.hands[0].length && !s.hands[1].length) { showNext(s, 0, emit); return; }
    s.turn = s.hands[1 - s.last].length ? 1 - s.last : s.last;
    emit({ type: 'fresh', seat: s.turn });
  }
  // The other player counts first, then the dealer, then the dealer's crib
  function showNext(s, at, emit) {
    const isCrib = at === 2, seat = at === 0 ? 1 - s.dealer : s.dealer;
    s.phase = 'show';
    s.hands = [[...s.kept[0]], [...s.kept[1]]];
    s.ready = [false, false];
    const cards = isCrib ? [...s.crib].sort(byRank) : [...s.kept[seat]], items = count(cards, s.starter, isCrib);
    s.show = { at, seat, cards, items };
    add(s, seat, total(items));
    emit({ type: 'show', seat, at, points: total(items) });
  }

  const noted = s => s.log && s.log.length ? s.log[s.log.length - 1] : { thrown: [], plays: [] }; // a game begun before games were kept has no log

  // Returns false if this is not allowed now. emit({ type, … }) reports each
  // thing that happens, in order; nothing secret goes in there.
  function act(s, seat, a, emit, random = Math.random) {
    if (!a || typeof a !== 'object') return false;
    if (a.type === 'discard' && s.phase === 'discard') {
      const c = a.cards;
      if (!Array.isArray(c) || c.length !== 2 || c[0] === c[1] || s.hands[seat].length !== 6 || !c.every(x => s.hands[seat].includes(x))) return false;
      s.hands[seat] = s.hands[seat].filter(x => !c.includes(x));
      s.thrown[seat] = [...c];
      noted(s).thrown[seat] = [...c];
      s.crib.push(...c);
      emit({ type: 'discard', seat });
      if (s.crib.length < 4) return true;
      s.kept = [[...s.hands[0]], [...s.hands[1]]];
      s.starter = s.deck[Math.floor(random() * s.deck.length)];
      noted(s).starter = s.starter;
      s.phase = 'play';
      const heels = rank(s.starter) === 10;
      if (heels) add(s, s.dealer, 2);
      emit({ type: 'cut', card: s.starter, seat: s.dealer, points: heels ? 2 : 0 });
      return true;
    }
    if (a.type === 'play' && s.phase === 'play') {
      if (s.turn !== seat || !s.hands[seat].includes(a.card) || countOf(s) + value(a.card) > 31) return false;
      s.hands[seat] = s.hands[seat].filter(x => x !== a.card);
      s.pile.push({ seat, card: a.card });
      noted(s).plays.push(a.card);
      s.last = seat;
      const items = peg(s.pile.map(p => p.card)), n = countOf(s), won = add(s, seat, total(items));
      const next = !won && n < 31 && (can(s, 1 - seat) ? 1 - seat : can(s, seat) ? seat : null);
      if (typeof next === 'number') s.turn = next;
      emit({ type: 'play', seat, card: a.card, count: n, items, points: total(items) });
      if (won) return true;
      if (n === 31) { fresh(s, emit); return true; }
      if (next === seat && !s.gone && s.hands[1 - seat].length) { s.gone = true; emit({ type: 'go', seat: 1 - seat }); }
      if (next === null) {
        const ended = add(s, seat, 1);
        emit({ type: 'last', seat, points: 1, end: !s.hands[0].length && !s.hands[1].length });
        if (!ended) fresh(s, emit);
      }
      return true;
    }
    if (a.type === 'ready' && s.phase === 'show' && !s.ready[seat]) {
      s.ready[seat] = true;
      if (!s.ready[1 - seat]) { emit({ type: 'ready', seat }); return true; }
      if (s.show.at < 2) showNext(s, s.show.at + 1, emit);
      else { s.dealer = 1 - s.dealer; deal(s, random); emit({ type: 'deal', seat: s.dealer }); }
      return true;
    }
    return false;
  }

  // Who has to do something now
  function waiting(s) {
    if (s.phase === 'discard') return [0, 1].filter(i => s.hands[i].length === 6);
    if (s.phase === 'play') return [s.turn];
    if (s.phase === 'show') return [0, 1].filter(i => !s.ready[i]);
    return [];
  }

  // What one seat may see: never the other hand, the crib or the deck. Once the game is over, everything
  function view(s, seat) {
    const open = s.phase === 'show' || (s.phase === 'over' && s.show);
    const { deck, kept, thrown, crib, hands, log, ...rest } = s;
    return JSON.parse(JSON.stringify({ ...rest, me: seat, hands: hands.map((h, i) => i === seat || open ? h : h.map(() => null)), thrown: thrown[seat],
      crib: s.show && s.show.at === 2 ? crib : crib.map(() => null), waiting: waiting(s), ...(s.phase === 'over' && log && { log }) }));
  }

  // Is this a list of deals, as kept in the log?
  function dealt(log) {
    const card = c => Number.isInteger(c) && c >= 0 && c < 52, cards = (l, most) => Array.isArray(l) && l.length <= most && l.every(card), two = (l, ok) => Array.isArray(l) && l.length === 2 && l.every(ok);
    return Array.isArray(log) && log.length > 0 && log.length < 100 && log.every(d => d && (d.dealer === 0 || d.dealer === 1) && two(d.hands, h => cards(h, 6) && h.length === 6) && new Set(d.hands.flat()).size === 12
      && two(d.thrown, t => cards(t, 2)) && (d.starter === null || card(d.starter)) && cards(d.plays, 8));
  }

  // A view from another browser: is it shaped like a game?
  function check(v) {
    const card = c => Number.isInteger(c) && c >= 0 && c < 52, seat = x => x === 0 || x === 1, num = x => Number.isInteger(x) && x >= 0 && x <= 500;
    const cards = (l, max, hidden) => Array.isArray(l) && l.length <= max && l.every(c => card(c) || (hidden && c === null));
    const pair = (l, ok) => Array.isArray(l) && l.length === 2 && l.every(ok), plays = l => Array.isArray(l) && l.length <= 8 && l.every(p => p && seat(p.seat) && card(p.card));
    try {
      return ['discard', 'play', 'show', 'over'].includes(v.phase) && seat(v.me) && seat(v.dealer) && seat(v.turn) && num(v.round)
        && pair(v.scores, num) && pair(v.back, num) && pair(v.hands, h => cards(h, 6, true)) && cards(v.hands[v.me], 6) && cards(v.thrown, 2) && cards(v.crib, 4, true)
        && (v.starter === null || card(v.starter)) && plays(v.pile) && plays(v.earlier) && pair(v.ready, x => typeof x === 'boolean')
        && (v.winner === null || seat(v.winner)) && Array.isArray(v.waiting) && v.waiting.every(seat)
        && (v.log === undefined || dealt(v.log)) && (v.phase !== 'show' || v.show) && (!v.show || (seat(v.show.seat) && [0, 1, 2].includes(v.show.at) && cards(v.show.cards, 4) && Array.isArray(v.show.items)
          && v.show.items.length < 30 && v.show.items.every(i => typeof i.kind === 'string' && num(i.points) && cards(i.cards, 5))));
    } catch (err) { return false; }
  }

  return { GOAL, rank, suit, value, sum, count, total, peg, start, act, view, waiting, check, dealt, byRank, over: s => s.phase === 'over', winner: s => s.winner,
    worth: s => s.scores[1 - s.winner] < 91 ? 2 : 1 }; // a skunk counts as two games
})();

if (typeof module !== 'undefined') module.exports = crib;
