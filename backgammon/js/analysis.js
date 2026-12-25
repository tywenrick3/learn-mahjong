// analysis.js — measures a finished game: how the chances moved, how much of
// that was dice, and how much was the way each turn was played. No DOM here.
//
// Everything is counted in points (what the engine calls equity): a plain win is
// worth 1, a gammon 2. The best play of a roll, compared with the chances just
// before it, is the luck. The best play compared with the one chosen is the cost.
// For either player, luck minus cost over the whole game adds up to the result.

const analysis = (() => {
  const C = typeof module !== 'undefined' ? require('./coach.js').coach : coach;
  const cubes = typeof module !== 'undefined' ? require('./cube.js').cube : typeof cube === 'undefined' ? null : cube;
  const R = typeof module !== 'undefined' ? require('./rules.js') : { flip };
  const same = (a, b) => a.join() === b.join();
  const short = n => Math.round(n * 1e4) / 1e4;

  const chances = m => ({ equity: short(m.equity), win: short(m.probabilities.win), gammon: short(m.probabilities.win_gammon), risk: short(m.probabilities.lose_gammon),
    ...(m.probabilities.win_backgammon && { triple: short(m.probabilities.win_backgammon) }), ...(m.probabilities.lose_backgammon && { disaster: short(m.probabilities.lose_backgammon) }) });

  // One turn of the record against the engine's list of moves, best first
  function weigh(turn, moves) {
    const played = moves.find(m => same(m.position, turn.after));
    if (!played) throw new Error('the engine does not know this move');
    const next = moves[1] || moves[0]; // the best of the other moves: what it gives away, and how often it still wins
    return { choices: moves.length, position: [...moves[0].position], best: chances(moves[0]), played: chances(played), gap: short(moves[0].equity - next.equity), next: short(next.probabilities.win) };
  }

  // Ask about every turn, several at a time. ask: functions (position, dice) => promise of moves
  async function weighAll(record, asks, onTurn = () => {}) {
    const out = [];
    let next = 0;
    await Promise.all(asks.map(async ask => {
      while (next < record.length) {
        const i = next++;
        out[i] = weigh(record[i], await ask(record[i].before, record[i].dice, i));
        onTurn(out);
      }
    }));
    return out;
  }

  // Luck, cost and grade for each turn, as far as the answers go without a gap.
  // Numbers belong to the player who moved. In a match, matchAt tells the score at each turn: the same
  // chances are worth something else to the other player, or once the stake has been doubled.
  const EVEN = { win: .5, gammon: .14, risk: .14 };
  const seenBack = ({ win, gammon, risk, triple = 0, disaster = 0 }) => ({ win: 1 - win, win_gammon: risk, lose_gammon: gammon, win_backgammon: disaster, lose_backgammon: triple });
  function turns(record, weighed, matchAt = null) {
    const out = [];
    for (let i = 0; i < record.length && weighed[i]; i++) {
      const w = weighed[i], last = weighed[i - 1];
      const before = last ? { equity: -last.played.equity, win: 1 - last.played.win } : { equity: 0, win: .5 };
      if (matchAt) before.equity = cubes.equity(seenBack(last ? last.played : EVEN), matchAt(i));
      const cost = Math.max(0, w.best.equity - w.played.equity);
      out.push({ ...w, player: record[i].player, before, luck: w.best.equity - before.equity, cost,
        grade: w.choices < 2 ? 'forced' : same(w.position, record[i].after) ? 'best' : C.gradeOf(cost) });
    }
    return out;
  }

  // Every chance to double in a game played with the cube, in order of turns: by turn, what
  // was done and what it cost each side. ask: position => promise of the engine's answer
  async function weighDoubles(game, ask, them) {
    const { record } = game, out = [];
    for (let i = 1; game.cubed && i <= record.length; i++) {
      const { stake, holder, offer } = game.cubeBefore(i), player = 1 - record[i - 1].player;
      if ((i === record.length && !offer) || holder === 1 - player || !game.canTurn(player, stake)) continue;
      const position = R.flip(record[i - 1].after), answer = await ask(position), own = holder !== null, match = game.matchFor(player, stake);
      const j = cubes.judge(answer, position, own ? cubes.MINE : cubes.MIDDLE, match), choice = offer ? 'double' : 'wait', reply = offer && (offer.taken ? 'take' : 'drop');
      out[i] = { player, choice, cost: cubes.cost(j, choice), reply, replyCost: reply ? cubes.cost(j, reply) : 0, about: { j, odds: answer.probabilities, position, stake, holder: own, them, match } };
    }
    return out;
  }
  // The choice about doubling that `me` made there, and what it cost
  const ownChoice = (d, me) => d.player === me ? { choice: d.choice, cost: d.cost } : d.reply ? { choice: d.reply, cost: d.replyCost } : null;
  // Was it a clear mistake? A double not made has to be clearer: nobody asked
  const slipped = c => Boolean(c) && c.cost >= (c.choice === 'wait' ? .08 : .05);

  const bad = t => t.grade === 'mistake' || t.grade === 'blunder';

  // The game as a whole, for the person called `me`
  function summary(list, me) {
    const side = who => {
      const own = list.filter(t => t.player === who), n = grade => own.filter(t => t.grade === grade).length;
      return { luck: own.reduce((a, t) => a + t.luck, 0), cost: own.reduce((a, t) => a + t.cost, 0),
        choices: own.length - n('forced'), mistakes: n('mistake'), blunders: n('blunder') };
    };
    const mine = side(me), theirs = side(1 - me);
    return { mine, theirs, dice: mine.luck - theirs.luck, play: theirs.cost - mine.cost,
      worst: list.map((t, i) => ({ ...t, i })).filter(t => t.player === me && bad(t))
        .sort((a, b) => b.cost - a.cost).slice(0, 6).map(t => t.i).sort((a, b) => a - b) }; // the six that cost most, in the order they were played
  }

  // What decided it, in one line. dice + play is always at least 1 for the winner.
  function headline({ dice, play }, won, them) {
    const Them = them[0].toUpperCase() + them.slice(1), small = .15;
    if (won) {
      if (dice < -small) return `You outplayed ${them}, even with the dice against you`;
      if (play < -small) return 'The dice carried you this time';
      if (play <= small) return 'It was close, and the dice went your way';
      return dice <= small ? 'You won this with good moves' : 'You played better, and the dice helped';
    }
    if (dice > small) return `${Them} won it with better moves`;
    if (play > small) return `You outplayed ${them}, but the dice went their way`;
    if (play >= -small) return 'You played well, but the dice went against you';
    return dice >= -small ? `${Them} won it with better moves` : `${Them} played better, and had the better dice`;
  }

  return { weighDoubles, ownChoice, slipped, weigh, weighAll, turns, summary, headline, bad };
})();

if (typeof module !== 'undefined') module.exports = { analysis };
