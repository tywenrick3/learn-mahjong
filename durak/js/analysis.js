// analysis.js — measures a finished game of Durak: every choice against the best there was, and
// between two players how much of the result was the cards themselves. No DOM here.
//
// A saved game is { when, me, winner, fool, log, friend, names }, and the log is how it was dealt and
// everything done since (rules.js). names are the others by name, going round from your left. Each choice is judged on
// what its player could see, as the coach does at the table. The ridge is different: it sees every hand,
// though not the order of the deck.
//
// Costs are counted in chances of not being the fool, or of your team winning. Between two players the
// cost of their choices, less the cost of yours, plus the luck of the cards, adds up to the result.
// With more players only yours are judged.

const analysis = (() => {
  const node = typeof module !== 'undefined', D = node ? require('./rules.js') : durak, T = node ? require('./think.js') : think, C = node ? require('./coach.js') : coach;
  // How many deals a choice is weighed over: more than at the table, or the computer would be marked by its
  // own sums. One that looks like a mistake is weighed over still more before it is called one
  const DEALS = 480, AGAIN = 1200;

  // Everything that happened, in order: { kind, bout, seat, a, see, v, told, s }.
  // kind is what was done (see act() in rules.js), and bout the attack it belongs to. see is what the player who
  // chose could see, v the table as `me` then saw it, before a finished attack is cleared away, told what
  // came of it as [{ e, v }], and s the whole table afterwards. Null if the game makes no sense.
  // bare: only find out whether it does, which is much quicker
  function replay(item, bare = false) {
    if (!item || !D.logged(item.log)) return null;
    const { me, log } = item, s = D.lay(log), n = s.hands.length, out = [];
    if (!Number.isInteger(me) || me < 0 || me >= n) return null;
    for (const x of log.acts) {
      const { seat = D.waiting(s)[0], ...a } = D.full(x), told = [];
      if (seat === undefined) return null;
      const see = bare ? null : D.view(s, seat), before = bare || a.type !== 'done' ? null : D.view(s, me);
      if (!D.act(s, seat, a, e => { if (!bare) told.push({ e, v: D.view(s, me) }); })) return null;
      if (!bare) out.push({ kind: a.type, bout: s.bouts, seat, a, see, v: before || told[0].v, told, s: D.copy(s) });
    }
    return D.over(s) && s.winner === item.winner && s.fool === item.fool ? out : null;
  }
  const many = item => item.log.hands.length > 2;
  // The table when everything was over, with every hand open
  const end = steps => steps[steps.length - 1].told.slice(-1)[0].v;

  const choice = step => step.kind !== 'swap' && D.moves(step.see).length > 1; // is there anything to judge?

  // The same lines the coach draws at the table. With more players the fool is less often you, so the same mistake costs less
  const part = v => v.teams ? 1 : 2 / v.hands.length;
  const decided = rated => rated[0].score < .02 || rated[rated.length - 1].score > .98; // whatever is played
  const grade = (cost, rated, v) => decided(rated) ? 'fine' : cost < .05 * part(v) ? 'best' : cost < .1 * part(v) ? 'fine' : cost < .22 * part(v) ? 'mistake' : 'blunder';
  // One choice against everything else there was. best is what the coach would say
  function weigh(v, a, rated) {
    const mine = rated.find(m => C.same(a, m.a)), best = C.advise(v, rated), cost = Math.max(0, best.score - mine.score);
    return { a, best, mine, cost, before: best.score, after: mine.score, sure: best.sure, grade: grade(cost, rated, v), decided: decided(rated), gap: best.score - (rated.find(m => !C.same(m.a, best.a)) || best).score };
  }
  const bad = t => Boolean(t) && (t.grade === 'mistake' || t.grade === 'blunder');
  // A close look is only needed where the first one was a guess that something was wrong
  const doubtful = t => bad(t) && !t.sure;

  const opening = item => item.log.teams ? .5 : 1 - 1 / item.log.hands.length; // before a card was seen
  const result = item => item.fool === null ? (many(item) && !item.log.teams ? 1 : .5) : D.together(item.log, item.fool, item.me) ? 0 : 1;
  // The game as a whole. list: for each step, what weigh() said, or null where nothing was judged
  function summary(steps, list, item) {
    const of = whose => {
      const own = list.map((t, i) => ({ t, i })).filter(({ t, i }) => t && whose(steps[i].seat)), slips = own.filter(({ t }) => bad(t));
      return { cost: own.reduce((n, { t }) => n + (t.grade === 'best' ? 0 : t.cost), 0), slips: slips.length,
        worst: slips.sort((a, b) => b.t.cost - a.t.cost).slice(0, 6).map(({ i }) => i).sort((a, b) => a - b) }; // the six that cost most, in the order they were played
    };
    const mine = of(seat => seat === item.me), theirs = of(seat => seat !== item.me), play = theirs.cost - mine.cost;
    return { mine, theirs, worst: mine.worst, play, cards: result(item) - opening(item) - play };
  }
  // The six of trumps you could have changed for a better one and never did: that better card, or null
  function unswapped(steps, me) {
    if (steps.some(x => x.kind === 'swap' && x.seat === me)) return null;
    const x = steps.find(x => D.canSwap(x.v, me));
    return x ? x.v.trump : null;
  }

  // What decided it, in one line
  function headline(sum, item, them) {
    const { cards, play, mine } = sum, Them = C.upper(them), small = .1, won = result(item);
    if (many(item)) {
      const dear = mine.cost > .15;
      if (item.log.teams) return won === .5 ? 'A draw between the teams' : won ? dear ? 'Your team won, though some of your choices were costly' : 'Your team won, and you chose well' : dear ? 'Your team lost, and some of your choices were costly' : 'Your team lost, but you chose well';
      return item.fool === null ? 'Nobody was the fool' : won ? dear ? 'You got out, though some of your choices were costly' : 'You got out, and you chose well' : dear ? 'You were the fool, and some of your choices were costly' : 'You were the fool, but you chose well';
    }
    if (won === .5) return Math.abs(play) <= small ? 'A draw, and evenly played' : play > 0 ? `You outplayed ${them}, but the cards made it a draw` : `${Them} played better, but the cards made it a draw`;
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

  return { DEALS, AGAIN, replay, many, end, choice, weigh, bad, doubtful, summary, headline, opening, result, unswapped };
})();

if (typeof module !== 'undefined') module.exports = analysis;
