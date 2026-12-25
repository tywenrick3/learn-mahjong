// rules.js — Koi-Koi, the best known hanafuda game for two, over three, six or twelve rounds.
// Pure rules: no screen, no network. A card is a number from 0 to 47: month * 4 + place.

const hana = (() => {
  const LENGTHS = [3, 6, 12], ROUNDS = 6; // how many rounds, and how many if nobody chose
  const DEALT = 6; // what a hand that wins as it is dealt scores
  // each month's four cards. b bright, a animal, r ribbon, p plain
  const KINDS = ['brpp', 'arpp', 'brpp', 'arpp', 'arpp', 'arpp', 'arpp', 'bapp', 'arpp', 'arpp', 'barp', 'bppp'];
  const month = c => Math.floor(c / 4), kind = c => KINDS[month(c)][c % 4];
  const ALL = Array.from({ length: 48 }, (_, i) => i), of = k => ALL.filter(c => kind(c) === k);
  const RAIN = 40, CUP = 32, MOON = 28, CURTAIN = 8;
  const BRIGHTS = of('b'), DRY = BRIGHTS.filter(c => c !== RAIN), ANIMALS = of('a'), RIBBONS = of('r'), PLAINS = [...of('p'), CUP]; // the sake cup is also a plain
  const TRIO = [20, 24, 36], POEMS = [1, 5, 9], BLUES = [21, 33, 37]; // butterflies, boar, deer

  // Some tables play without moon and cherry viewing. A game from before that was a choice has them
  const viewing = s => s.viewing !== false;
  // Every set in the cards a player has taken: { kind, points, cards }
  function sets(taken, views = true) {
    const have = list => list.filter(c => taken.includes(c)), out = [], add = (kind, points, cards) => out.push({ kind, points, cards });
    const b = have(BRIGHTS), dry = have(DRY), a = have(ANIMALS), r = have(RIBBONS), p = have(PLAINS);
    if (b.length === 5) add('five', 10, b);
    else if (dry.length === 4) add('four', 8, dry);
    else if (b.length === 4) add('rainy', 7, b);
    else if (dry.length === 3) add('three', 5, dry);
    if (views && have([MOON, CUP]).length === 2) add('moon', 5, [MOON, CUP]);
    if (views && have([CURTAIN, CUP]).length === 2) add('flower', 5, [CURTAIN, CUP]);
    if (have(TRIO).length === 3) add('trio', 5, TRIO);
    if (have(POEMS).length === 3) add('poems', 5, POEMS);
    if (have(BLUES).length === 3) add('blues', 5, BLUES);
    if (a.length >= 5) add('animals', a.length - 4, a);
    if (r.length >= 5) add('ribbons', r.length - 4, r);
    if (p.length >= 10) add('plains', p.length - 9, p);
    return out;
  }
  const total = items => items.reduce((n, i) => n + i.points, 0);
  const matches = (field, card) => field.filter(c => month(c) === month(card));

  const alike = (l, c) => l.filter(x => month(x) === month(c)).length;
  // A dealt hand that wins at once: all four cards of a month, or four pairs. Null for any other
  function dealt(hand) {
    if (hand.length !== 8 || hand.includes(null)) return null;
    const four = hand.filter(c => alike(hand, c) === 4);
    return four.length ? { kind: 'month', points: DEALT, cards: four.slice(0, 4) } : hand.every(c => alike(hand, c) === 2) ? { kind: 'pairs', points: DEALT, cards: [...hand] } : null;
  }

  function deal(s, random) {
    let d;
    do { // four of one month would never leave the table
      d = [...ALL];
      for (let i = 47; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    } while (d.slice(16, 24).some((c, i, l) => alike(l, c) === 4));
    const sort = l => l.sort((x, y) => x - y);
    Object.assign(s, { phase: 'play', hands: [sort(d.slice(0, 8)), sort(d.slice(8, 16))], field: d.slice(16, 24), deck: d.slice(24), taken: [[], []],
      turn: s.dealer, pending: null, koi: [0, 0], best: [0, 0], result: null, ready: [false, false] });
    if (s.hands.some(dealt)) s.phase = 'dealt'; // whoever holds it shows it, and nobody plays
    if (s.log) s.log.push({ dealer: s.dealer, hands: s.hands.map(h => [...h]), field: [...s.field], deck: [...s.deck], acts: [] });
    s.round++;
  }
  function start(random, dealer = random() < .5 ? 0 : 1, { rounds = ROUNDS, viewing = true } = {}) {
    const s = { scores: [0, 0], dealer, round: 0, rounds: LENGTHS.includes(rounds) ? rounds : ROUNDS, viewing: Boolean(viewing), winner: null, log: [] }; // log: every round, for looking back at the game
    deal(s, random);
    return s;
  }

  // Put a card on the table and take what it matches. False if a choice is needed.
  function lay(s, seat, card, take, from, emit) {
    const options = matches(s.field, card);
    s.field.push(card);
    emit({ type: from, seat, card });
    if (!options.length) return true;
    if (options.length === 2 && take === undefined) { s.phase = 'pick'; s.pending = { card, options }; return false; }
    const took = [card, ...(options.length === 2 ? [take] : options)];
    s.field = s.field.filter(c => !took.includes(c));
    s.taken[seat].push(...took);
    emit({ type: 'take', seat, cards: took });
    return true;
  }
  function endTurn(s, seat, emit) {
    const items = sets(s.taken[seat], viewing(s)), now = total(items);
    if (now > s.best[seat]) {
      s.best[seat] = now;
      s.phase = 'call';
      emit({ type: 'set', seat, points: now });
      if (!s.hands[seat].length) finish(s, seat, emit); // nothing left to go on with
      return;
    }
    s.phase = 'play';
    if (!s.hands[0].length && !s.hands[1].length) finish(s, null, emit);
    else s.turn = 1 - seat;
  }
  // What stopping now would pay
  function payout(s, seat) {
    const items = seat === null ? [] : sets(s.taken[seat], viewing(s)), base = total(items), high = base >= 7, dared = seat !== null && s.koi[1 - seat] > 0;
    return { items, base, high, dared, points: base * (high ? 2 : 1) * (dared ? 2 : 1) };
  }
  function finish(s, seat, emit) {
    close(s, { seat, ...payout(s, seat) }, emit);
  }
  // Hands that won as they were dealt. Two of them cancel out, and the points are never doubled
  function reveal(s, emit) {
    const both = s.hands.map(dealt), seat = both[0] && both[1] ? null : both[0] ? 0 : 1, items = seat === null ? [] : [both[seat]], points = total(items);
    close(s, { seat, items, base: points, high: false, dared: false, points, dealt: both }, emit);
  }
  function close(s, result, emit) {
    const { seat, points } = result;
    if (seat !== null) { s.scores[seat] += points; s.dealer = seat; }
    s.result = result;
    s.phase = s.round >= s.rounds ? 'over' : 'round';
    if (s.phase === 'over') s.winner = s.scores[0] === s.scores[1] ? null : s.scores[0] > s.scores[1] ? 0 : 1;
    emit({ type: 'end', seat, points });
  }

  // How a choice is written in the log, and read back: a card with what it takes, what a turned card
  // takes, or a word. Whose choice it was follows from the round
  const brief = (s, a) => a.type === 'play' ? (matches(s.field, a.card).length === 2 ? [a.card, a.take] : [a.card]) : a.type === 'pick' ? a.take : a.type;
  const full = x => Array.isArray(x) ? { type: 'play', card: x[0], take: x[1] } : typeof x === 'number' ? { type: 'pick', take: x } : { type: x };

  function act(s, seat, a, emit, random = Math.random) {
    if (!a || typeof a !== 'object') return false;
    const now = a.type !== 'ready' && s.log && s.log[s.log.length - 1]; // a game begun before games were kept has no log
    if (now) now.acts.push(brief(s, a));
    const done = perform(s, seat, a, emit, random);
    if (now && !done) now.acts.pop();
    return done;
  }
  function perform(s, seat, a, emit, random) {
    if (a.type === 'play' && s.phase === 'play' && s.turn === seat && s.hands[seat].includes(a.card)) {
      const options = matches(s.field, a.card);
      if (options.length === 2 && !options.includes(a.take)) return false;
      s.hands[seat] = s.hands[seat].filter(c => c !== a.card);
      lay(s, seat, a.card, options.length === 2 ? a.take : undefined, 'lay', emit);
      if (lay(s, seat, s.deck.pop(), undefined, 'flip', emit)) endTurn(s, seat, emit);
      return true;
    }
    if (a.type === 'pick' && s.phase === 'pick' && s.turn === seat && s.pending.options.includes(a.take)) {
      const took = [s.pending.card, a.take];
      s.field = s.field.filter(c => !took.includes(c));
      s.taken[seat].push(...took);
      s.pending = null;
      s.phase = 'play';
      emit({ type: 'take', seat, cards: took });
      endTurn(s, seat, emit);
      return true;
    }
    if (a.type === 'stop' && s.phase === 'call' && s.turn === seat) { finish(s, seat, emit); return true; }
    if (a.type === 'koi' && s.phase === 'call' && s.turn === seat) {
      s.koi[seat]++;
      s.phase = 'play';
      s.turn = 1 - seat;
      emit({ type: 'koi', seat });
      if (!s.hands[1 - seat].length) { if (s.hands[seat].length) s.turn = seat; else finish(s, null, emit); }
      return true;
    }
    if (a.type === 'show' && s.phase === 'dealt' && dealt(s.hands[seat])) {
      emit({ type: 'show', seat, kind: dealt(s.hands[seat]).kind });
      reveal(s, emit);
      return true;
    }
    if (a.type === 'ready' && s.phase === 'round' && !s.ready[seat]) {
      s.ready[seat] = true;
      if (!s.ready[1 - seat]) emit({ type: 'ready', seat });
      else { deal(s, random); emit({ type: 'deal', seat: s.dealer }); }
      return true;
    }
    return false;
  }
  const waiting = s => s.phase === 'over' ? [] : s.phase === 'round' ? [0, 1].filter(i => !s.ready[i]) : s.phase === 'dealt' ? [0, 1].filter(i => dealt(s.hands[i])) : [s.turn];

  function view(s, seat) {
    const { deck, hands, log, ...rest } = s, open = s.phase === 'round' || s.phase === 'over';
    return JSON.parse(JSON.stringify({ ...rest, me: seat, hands: hands.map((h, i) => i === seat || open ? h : h.map(() => null)), left: deck.length, waiting: waiting(s), ...(s.phase === 'over' && log && { log }) }));
  }
  // Is this a list of rounds, as kept in the log?
  function logged(log) {
    const card = c => Number.isInteger(c) && c >= 0 && c < 48, cards = (l, n) => Array.isArray(l) && l.length === n && l.every(card);
    const choice = x => card(x) || ['stop', 'koi', 'show'].includes(x) || (Array.isArray(x) && (x.length === 1 || x.length === 2) && x.every(card));
    return Array.isArray(log) && LENGTHS.includes(log.length) && log.every(r => r && (r.dealer === 0 || r.dealer === 1) && Array.isArray(r.hands) && r.hands.length === 2 && r.hands.every(h => cards(h, 8))
      && cards(r.field, 8) && cards(r.deck, 24) && new Set([...r.hands.flat(), ...r.field, ...r.deck]).size === 48 && Array.isArray(r.acts) && r.acts.length > 0 && r.acts.length < 60 && r.acts.every(choice));
  }
  function check(v) {
    const card = c => Number.isInteger(c) && c >= 0 && c < 48, seat = x => x === 0 || x === 1, num = x => Number.isInteger(x) && x >= 0 && x < 5000;
    const cards = (l, hidden) => Array.isArray(l) && l.length <= 48 && l.every(c => card(c) || (hidden && c === null)), two = (l, ok) => Array.isArray(l) && l.length === 2 && l.every(ok);
    const won = i => i && typeof i.kind === 'string' && num(i.points) && cards(i.cards);
    try {
      return LENGTHS.includes(v.rounds) && (v.viewing === undefined || typeof v.viewing === 'boolean') && ['dealt', 'play', 'pick', 'call', 'round', 'over'].includes(v.phase) && [v.me, v.dealer, v.turn].every(seat) && [v.round, v.rounds, v.left].every(num)
        && two(v.scores, num) && two(v.koi, num) && two(v.best, num) && two(v.hands, h => cards(h, true)) && cards(v.hands[v.me]) && cards(v.field) && two(v.taken, t => cards(t))
        && two(v.ready, x => typeof x === 'boolean') && (v.winner === null || seat(v.winner)) && Array.isArray(v.waiting) && v.waiting.every(seat)
        && (v.phase !== 'pick' || (v.pending && card(v.pending.card) && cards(v.pending.options))) && (!['round', 'over'].includes(v.phase) || v.result) && (v.log === undefined || logged(v.log))
        && (!v.result || ((v.result.seat === null || seat(v.result.seat)) && num(v.result.points) && num(v.result.base) && Array.isArray(v.result.items) && v.result.items.length < 12
          && v.result.items.every(won) && (v.result.dealt === undefined || two(v.result.dealt, i => i === null || won(i)))));
    } catch (err) { return false; }
  }

  return { ROUNDS, LENGTHS, DEALT, month, kind, viewing, dealt, sets, total, payout, matches, start, act, full, view, waiting, check, logged, ALL, BRIGHTS, DRY, ANIMALS, RIBBONS, PLAINS, TRIO, POEMS, BLUES, RAIN, CUP, MOON, CURTAIN,
    over: s => s.phase === 'over', winner: s => s.winner };
})();

if (typeof module !== 'undefined') module.exports = hana;
