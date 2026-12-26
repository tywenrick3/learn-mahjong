// analysis.js — measures a finished game: how each side stood after every move, what
// each move gave away, and which ones mattered. No DOM here.
//
// A saved game is { when, white, me, moves, result, friend }. A look is what the search
// made of a position (search.js). looks[i] is the position before move i, so a game of
// n moves has n + 1 of them.

const analysis = (() => {
  const node = typeof module !== 'undefined', B = node ? require('./board.js') : board, R = node ? require('./rules.js') : chess, C = node ? require('./coach.js') : coach;

  // Every position as the player to move saw it, and the last one. Null if the moves make no sense.
  function replay(item) {
    if (!item || !Array.isArray(item.moves) || ![0, 1].includes(item.white) || ![0, 1].includes(item.me) || !item.result) return null;
    const s = R.start(null, item.white), out = [];
    for (const m of item.moves) {
      out.push(R.view(s, s.turn));
      if (!R.act(s, s.turn, { type: 'move', m })) return null;
    }
    return [...out, R.view(s, s.turn)];
  }
  // Small enough to keep with the game
  const pack = look => ({ score: look.score, best: look.best.slice(0, 2).map(({ m, score }) => ({ m, score })) });

  // Each move as far as the looks go. before and after are chances for the one who moved.
  // 'missed' is a move the search wanted too, and thought badly of only once it was played.
  function turns(views, looks) {
    const out = [], { moves } = views[views.length - 1];
    for (let i = 0; i < views.length - 1 && looks[i] && looks[i + 1]; i++) {
      const v = views[i], white = v.me === v.white, high = score => white ? C.chance(score) : 1 - C.chance(score), m = moves[i], best = looks[i].best[0].m;
      const drawn = i === views.length - 2 && views[i + 1].phase === 'over' && views[i + 1].winner === null, before = high(looks[i].score), after = drawn ? .5 : high(looks[i + 1].score), cost = Math.max(0, before - after), grade = C.grade(cost, drawn ? 0 : C.drop(looks[i].score, looks[i + 1].score, white ? 1 : -1), before);
      out.push({ player: v.me, m, best, before, after, cost, white: white ? after : 1 - after, grade: m !== best ? grade : cost < .1 ? 'best' : 'missed' });
    }
    return out;
  }
  const bad = t => t.grade === 'mistake' || t.grade === 'blunder';
  const STAND = [[.93, 'Winning'], [.65, 'Ahead'], [.35, 'Even'], [.07, 'Behind'], [-1, 'Losing']];
  const standing = chance => STAND.find(([least]) => chance >= least)[1];

  // Where a move left its player. One word can cover a wide range, so say so when both ends share it
  const LESS = { Winning: 'Winning by less', Ahead: 'Ahead by less', Even: 'A little worse', Behind: 'Further behind', Losing: 'Losing by more' };
  const left = t => standing(t.before) === standing(t.after) ? LESS[standing(t.after)] : standing(t.after);

  // The game as a whole, for the person in seat `me`
  function summary(list, me) {
    const side = who => { const l = list.filter(t => t.player === who && bad(t)); return { slips: l.length, costly: l.filter(t => t.grade === 'blunder').length }; };
    return { mine: side(me), theirs: side(1 - me), worst: list.map((t, i) => ({ ...t, i })).filter(t => t.player === me && bad(t)).sort((a, b) => b.cost - a.cost).slice(0, 6).map(t => t.i).sort((a, b) => a - b) }; // the six that cost most, in the order they were played
  }

  // Where the game turned, in one line
  function headline(list, item, them) {
    const Them = them[0].toUpperCase() + them.slice(1), { winner, why } = item.result, mine = list.map(t => item.me === item.white ? t.white : 1 - t.white), move = i => Math.floor(i / 2) + 1;
    if (winner === null) return Math.max(...mine) > .9 ? 'A draw, from a winning position' : Math.min(...mine) < .1 ? 'You saved a draw' : 'A level game';
    const won = winner === item.me, who = won ? 'You' : Them, high = mine.map(c => won ? c : 1 - c), last = high.map(c => c < .65).lastIndexOf(true);
    if (why === 'resign' && high[high.length - 1] < .35) return won ? `${Them} gave up while ahead` : 'You were ahead when you gave up';
    if (Math.min(...high) < .1) return won ? `You came back to win from move ${move(last + 1)}` : `The game turned at move ${move(last + 1)}`;
    if (last < 10) return `${who} led for nearly the whole game`;
    return `${who} took the lead for good at move ${move(last + 1)}`;
  }

  return { replay, pack, turns, summary, headline, standing, left, bad };
})();

if (typeof module !== 'undefined') module.exports = analysis;
