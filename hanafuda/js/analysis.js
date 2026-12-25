// analysis.js — measures a finished game: every card played, and every time a set gave the
// choice to stop or play on, against the best there was, and how much of the result was
// the cards themselves. No DOM here.
//
// A saved game is { when, me, winner, scores, viewing, log, friend }, and the log is every
// round (rules.js). Each choice is judged on what its player could see, as the coach does at
// the table. The ridge is different: it sees both hands, though not the order of the deck.
//
// Costs are counted in chances of winning the game. Over a whole game the cost of their
// choices, less the cost of yours, plus the luck of the cards, adds up to the result.

const analysis = (() => {
  const node = typeof module !== 'undefined', H = node ? require('./rules.js') : hana, T = node ? require('./think.js') : think;

  // Everything that happened, in order: { kind, round, seat, a, see, v, line, s }.
  // kind is play, pick, call (stop or koi-koi), show (a hand that wins as it is dealt) or end, when
  // the cards ran out. see is what the player who chose could see, v the table afterwards as `me` saw
  // it, line what the turn did (see turn() in talk.js), and s the whole table afterwards. Null if the
  // game makes no sense. bare: only find out whether it does, which is much quicker
  function replay(item, bare = false) {
    if (!item || ![0, 1].includes(item.me) || !Array.isArray(item.scores) || !H.logged(item.log)) return null;
    const { me, log } = item, s = { scores: [0, 0], dealer: log[0].dealer, round: 0, rounds: log.length, viewing: item.viewing !== false, winner: null, phase: 'round' }, out = [];
    for (const r of log) {
      if (s.phase !== 'round' || s.dealer !== r.dealer) return null;
      Object.assign(s, { phase: 'play', hands: r.hands.map(h => [...h]), field: [...r.field], deck: [...r.deck], taken: [[], []], turn: r.dealer, pending: null, koi: [0, 0], best: [0, 0], result: null, ready: [false, false], round: s.round + 1 });
      if (s.hands.some(H.dealt)) s.phase = 'dealt';
      for (const x of r.acts) {
        const a = H.full(x), seat = s.phase === 'dealt' ? s.hands.findIndex(H.dealt) : s.turn, see = bare ? null : H.view(s, seat), line = {};
        let v = null;
        if (!H.act(s, seat, a, e => {
          if (bare) return;
          if (e.type === 'lay') line.put = e.card;
          if (e.type === 'flip') line.over = e.card;
          if (e.type === 'take') line[line.over === undefined ? 'took' : 'last'] = e.cards;
          if (e.type !== 'end') v = H.view(s, me);
        })) return null;
        if (bare) continue;
        const ended = s.phase === 'round' || s.phase === 'over', after = JSON.parse(JSON.stringify(s)), kind = a.type === 'stop' || a.type === 'koi' ? 'call' : a.type, step = { kind, round: s.round, seat, a, see, v, line, s: after };
        out.push(step);
        if (!ended) continue;
        const end = H.view(s, me);
        if (kind === 'play' || kind === 'pick' || a.type === 'koi') out.push({ kind: 'end', round: s.round, seat: s.result.seat, a: null, see: null, v: end, line, s: after });
        else step.v = end;
      }
    }
    return s.phase === 'over' && s.winner === item.winner && s.scores.join() === item.scores.join() ? (bare ? [] : out) : null;
  }
  const outlook = (step, me) => T.outlook(step.s, me);

  const choice = step => ['play', 'pick', 'call'].includes(step.kind) && T.choices(step.see).length > 1; // is there anything to judge?
  const same = (a, b) => a.type === b.type && a.card === b.card && a.take === b.take;
  // Two plain cards of one month are the same to everybody
  const look = c => c === undefined ? '' : H.kind(c) === 'p' ? `p${H.month(c)}` : c, alike = (a, b) => a.type === b.type && look(a.card) === look(b.card) && look(a.take) === look(b.take);

  // The same lines the coach draws at the table (talk.js)
  const decided = rated => rated[0].score < .02 || rated[rated.length - 1].score > .98; // whatever is played
  const grade = (cost, rated) => decided(rated) ? 'fine' : cost < .01 ? 'best' : cost < .025 ? 'fine' : cost < .06 ? 'mistake' : 'blunder';
  // One choice against everything else there was. points: what it cost on average, which can be
  // less than nothing when the score asks for something else
  function weigh(a, rated) {
    const mine = rated.find(m => same(a, m.a)), best = rated[0], cost = Math.max(0, best.score - mine.score);
    return { a, best, mine, cost, before: best.score, after: mine.score, points: best.points - mine.points, grade: grade(cost, rated), decided: decided(rated), gap: best.score - (rated.find(m => !alike(m.a, best.a)) || best).score };
  }
  const bad = t => Boolean(t) && (t.grade === 'mistake' || t.grade === 'blunder');

  const result = item => item.winner === null ? .5 : item.winner === item.me ? 1 : 0;
  const OPENING = .5; // before a card was seen
  // The game as a whole. list: for each step, what weigh() said, or null where nothing was chosen
  function summary(steps, list, item) {
    const of = who => {
      const own = list.map((t, i) => ({ t, i })).filter(({ t, i }) => t && steps[i].seat === who), slips = own.filter(({ t }) => bad(t)), lost = calls => slips.filter(({ i }) => (steps[i].kind === 'call') === calls).reduce((n, { t }) => n + Math.max(0, t.points), 0);
      return { cost: own.reduce((n, { t }) => n + (t.grade === 'best' ? 0 : t.cost), 0), slips: slips.length, lost: { cards: lost(false), calls: lost(true) },
        worst: slips.sort((a, b) => b.t.cost - a.t.cost).slice(0, 6).map(({ i }) => i).sort((a, b) => a - b) }; // the six that cost most, in the order they were played
    };
    const mine = of(item.me), theirs = of(1 - item.me), play = theirs.cost - mine.cost;
    return { mine, theirs, worst: mine.worst, play, cards: result(item) - OPENING - play, calls: steps.map((x, i) => i).filter(i => steps[i].kind === 'call' && steps[i].seat === item.me) };
  }

  // What decided it, in one line. cards + play is more than nothing for the winner
  function headline({ cards, play }, winner, me, them) {
    const Them = them[0].toUpperCase() + them.slice(1), small = .08;
    if (winner === null) return Math.abs(play) <= small ? 'A tie, and evenly played' : play > 0 ? `You outplayed ${them}, but the cards made it a tie` : `${Them} played better, but the cards made it a tie`;
    if (winner === me) {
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

  return { OPENING, replay, outlook, choice, weigh, summary, headline, result, bad, same };
})();

if (typeof module !== 'undefined') module.exports = analysis;
