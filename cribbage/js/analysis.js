// analysis.js — measures a finished game: every throw and every card against the best
// one there was, and how much of the result was the cards themselves. No DOM here.
//
// A saved game is { when, me, winner, scores, log, friend }, and the log is every deal
// (rules.js). Each choice is judged on what its player could see, as the coach does at
// the table. The ridge is different: it knows every card, so it moves when a deal is kind.
//
// Costs are counted in chances of winning the game. Over a whole game the cost of their
// choices, less the cost of yours, plus the luck of the cards, adds up to the result.

const analysis = (() => {
  const node = typeof module !== 'undefined', C = node ? require('./rules.js') : crib, T = node ? require('./think.js') : think;
  const WAYS = 150; // how many times the rest of a deal is played out for the ridge

  // Everything that happened, in order: { kind, deal, seat, a, see, v, chance }.
  // kind is throw, play or show; see is what the player who chose could see, and v the table
  // afterwards as `me` saw it. chance is how good it looked for me. Null if it makes no sense.
  function replay(item) {
    if (!item || ![0, 1].includes(item.me) || !C.dealt(item.log)) return null;
    const { me, log } = item, s = { ...C.start(() => .5, log[0].dealer), log: null }, out = [];
    T.ready();
    for (let n = 0; n < log.length; n++) {
      const d = log[n], deal = n + 1;
      if (s.phase !== 'discard' || s.dealer !== d.dealer || s.round !== deal) return null;
      s.hands = d.hands.map(h => [...h]);
      s.deck = [d.starter === null ? 0 : d.starter];
      const step = (kind, seat, a) => {
        const see = C.view(s, seat), shows = [];
        let v = null;
        const ok = C.act(s, seat, a, e => {
          if (e.type === 'show') shows.push({ kind: 'show', deal, seat: e.seat, at: e.at, points: e.points, v: C.view(s, me) });
          else if (e.type !== 'fresh') v = C.view(s, me); // before a full pile is cleared away
        }, () => 0);
        if (!ok) return false;
        out.push({ kind, deal, seat, a, see, v });
        out.push(...shows);
        return true;
      };
      for (const seat of [me, 1 - me]) if (!step('throw', seat, { type: 'discard', cards: d.thrown[seat] })) return null;
      out[out.length - 1].chance = known(s, me);
      for (const card of d.plays) {
        if (s.phase !== 'play') return null;
        const before = out.length;
        if (!step('play', s.turn, { type: 'play', card })) return null;
        const chance = known(s, me);
        for (let i = before; i < out.length; i++) out[i].chance = chance;
      }
      while (s.phase === 'show') {
        const last = s.show.at === 2;
        for (const seat of [0, 1]) C.act(s, seat, { type: 'ready' }, e => { if (e.type === 'show') out.push({ kind: 'show', deal, seat: e.seat, at: e.at, points: e.points, v: C.view(s, me) }); }, () => .5);
        if (last) break;
        out[out.length - 1].chance = known(s, me);
      }
    }
    return s.phase === 'over' && s.winner === item.winner ? out : null;
  }

  // The chance of winning for someone who knows every card, once both have thrown
  function known(s, me) {
    if (s.phase === 'over') return s.winner === me ? 1 : 0;
    const { dealer } = s, pone = 1 - dealer, worth = [T.hand(s.kept[pone], s.starter), T.hand(s.kept[dealer], s.starter), T.hand(s.crib, s.starter, true)];
    if (s.phase === 'show') {
      const scores = [...s.scores];
      for (let at = s.show.at + 1; at < 3; at++) { const who = at ? dealer : pone; if ((scores[who] += worth[at]) >= C.GOAL) return who === me ? 1 : 0; }
      return T.chance(-1, scores, dealer, me);
    }
    const out = new Int8Array(13), pile = s.pile.map(p => C.rank(p.card)), n = C.sum(s.pile.map(p => C.value(p.card))), random = T.generator(77);
    for (const c of [s.starter, ...s.pile.map(p => p.card), ...s.earlier.map(p => p.card)]) out[C.rank(c)]++;
    let sum = 0;
    for (let i = 0; i < WAYS; i++) {
      const t = { hands: s.hands.map(h => [...h]), pile: [...pile], n, turn: s.turn, last: s.last, out: Int8Array.from(out), scores: [...s.scores] };
      sum += T.chance(T.finish(t, dealer, worth, random), t.scores, dealer, me);
    }
    return sum / WAYS;
  }

  const fits = v => { const n = C.sum(v.pile.map(p => C.value(p.card))); return v.hands[v.me].filter(c => n + C.value(c) <= 31); };
  const choice = s => s.kind === 'throw' || (s.kind === 'play' && fits(s.see).length > 1); // is there anything to judge?
  const same = (a, b) => a.type === 'discard' ? a.cards.every(c => b.cards.includes(c)) : a.card === b.card;

  const alike = (a, b) => { const r = x => (x.type === 'discard' ? x.cards : [x.card]).map(C.rank).sort((p, q) => p - q).join(); return r(a) === r(b); }; // the same ranks

  // The same lines the coach draws at the table (talk.js)
  const decided = (kind, rated) => kind === 'play' && (rated[0].score < .02 || rated[rated.length - 1].score > .98); // whatever is played
  function grade(kind, cost, rated) {
    if (decided(kind, rated)) return 'fine';
    const [best, fine] = kind === 'throw' ? [.005, .02] : [.01, .025];
    return cost < best ? 'best' : cost < fine ? 'fine' : cost < .06 ? 'mistake' : 'blunder';
  }
  // One choice against everything else there was. points: what it cost on average, which can be
  // less than nothing when the score asks for something else
  function weigh(step, a, rated) {
    const mine = rated.find(m => same(a, m.a)), best = rated[0], cost = Math.max(0, best.score - mine.score);
    return { a, best, mine, cost, before: best.score, after: mine.score, points: step.kind === 'throw' ? best.worth - mine.worth : best.net - mine.net, grade: grade(step.kind, cost, rated), decided: decided(step.kind, rated), gap: best.score - (rated.find(m => !alike(m.a, best.a)) || best).score };
  }
  const bad = t => Boolean(t) && (t.grade === 'mistake' || t.grade === 'blunder');

  // The game as a whole. list: for each step, what weigh() said, or null where nothing was chosen
  function summary(steps, list, item) {
    const of = who => {
      const own = list.map((t, i) => ({ t, i })).filter(({ t, i }) => t && steps[i].seat === who), slips = own.filter(({ t }) => bad(t)), lost = kind => slips.filter(({ i }) => steps[i].kind === kind).reduce((n, { t }) => n + Math.max(0, t.points), 0);
      return { cost: own.reduce((n, { t }) => n + (t.grade === 'best' ? 0 : t.cost), 0), slips: slips.length, throws: slips.filter(({ i }) => steps[i].kind === 'throw').length, lost: { throw: lost('throw'), play: lost('play') },
        worst: slips.sort((a, b) => b.t.cost - a.t.cost).slice(0, 6).map(({ i }) => i).sort((a, b) => a - b) }; // the six that cost most, in the order they were played
    };
    const mine = of(item.me), theirs = of(1 - item.me), play = theirs.cost - mine.cost;
    return { mine, theirs, worst: mine.worst, play, cards: (item.winner === item.me ? 1 : 0) - opening(item) - play };
  }
  const opening = item => T.chance(-1, [0, 0], 1 - item.log[0].dealer, item.me); // before a card was seen

  // What decided it, in one line. cards + play is more than nothing for the winner
  function headline({ cards, play }, won, them) {
    const Them = them[0].toUpperCase() + them.slice(1), small = .08;
    if (won) {
      if (cards < -small) return `You outplayed ${them}, even with the cards against you`;
      if (play < -small) return 'The cards carried you this time';
      if (play <= small) return 'It was evenly played, and the cards went your way';
      return cards <= small ? 'You won this with good choices' : 'You played better, and the cards helped';
    }
    if (cards > small) return `${Them} won it with better choices`;
    if (play > small) return `You outplayed ${them}, but the cards went their way`;
    if (play >= -small) return 'It was evenly played, but the cards went against you';
    return cards >= -small ? `${Them} won it with better choices` : `${Them} played better, and had the better cards`;
  }

  return { replay, choice, weigh, summary, headline, opening, bad, same, fits };
})();

if (typeof module !== 'undefined') module.exports = analysis;
