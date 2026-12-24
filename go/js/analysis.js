// analysis.js — measures a finished game: how far ahead each side was after every
// move, what each move gave away, and which ones mattered. No DOM here.
//
// A saved game is { when, size, black, me, moves, dead, result, friend }. A look is
// what KataGo made of a position (kata.js). looks[i] is the position before move i,
// so a game of n moves has n + 1 of them.

const analysis = (() => {
  const node = typeof module !== 'undefined', G = node ? require('./rules.js') : go, C = node ? require('./coach.js') : coach;

  // Every position as the player to move saw it, and the last one. Null if the moves make no sense.
  function replay(item) {
    if (!item || !Array.isArray(item.moves) || !Number.isInteger(item.size) || item.size < 5 || item.size > 19) return null;
    const s = G.start(null, item.black ? 1 : 0, item.size), out = [];
    for (const p of item.moves) {
      if (s.phase === 'count') G.act(s, s.turn, { type: 'resume' }); // they had passed, and then went on
      out.push(G.view(s, s.turn));
      if (!G.act(s, s.turn, p === -1 ? { type: 'pass' } : { type: 'play', p })) return null;
    }
    return [...out, G.view(s, s.turn)];
  }

  // Small enough to keep with the game
  const pack = look => ({ ...(look.win != null && { win: Math.round(look.win * 100) / 100 }), ...(look.hidden && { hidden: true }), lead: Math.round(look.lead * 10) / 10, after: look.after == null ? null : Math.round(look.after * 10) / 10, own: look.own.map(o => Math.round(o * 10) / 10), best: look.best.slice(0, 6).map(m => ({ p: m.p, lead: Math.round(m.lead * 10) / 10, visits: m.visits })) });

  // Each move as far as the looks go without a gap. lead is black's, cost the mover's.
  // 'missed' is a move KataGo wanted too, and thought badly of only once it was played.
  function turns(views, looks) {
    const out = [];
    for (let i = 0; i < views.length - 1 && looks[i] && looks[i + 1]; i++) {
      const v = views[i], p = views[views.length - 1].moves[i], k = G.colourOf(v, v.me) === 1 ? 1 : -1, first = C.top(v, looks[i]), best = first ? first.p : -1;
      const cost = Math.max(0, k * (looks[i].lead - looks[i + 1].lead)), grade = C.grade(cost);
      out.push({ player: v.me, p, best, before: looks[i].lead, lead: looks[i + 1].lead, cost, grade: p !== best ? grade : cost < 3 ? 'best' : 'missed' });
    }
    return out;
  }
  const bad = t => t.grade === 'mistake' || t.grade === 'blunder';

  // The game as a whole, for the person in seat `me`
  function summary(list, me) {
    const side = who => { const l = list.filter(t => t.player === who && bad(t)); return { slips: l.length, costly: l.filter(t => t.grade === 'blunder').length, points: Math.round(l.reduce((a, t) => a + t.cost, 0)) }; };
    return { mine: side(me), theirs: side(1 - me), worst: list.map((t, i) => ({ ...t, i })).filter(t => t.player === me && bad(t)).sort((a, b) => b.cost - a.cost).slice(0, 6).map(t => t.i).sort((a, b) => a - b) }; // the six that cost most, in the order they were played
  }

  // When the winner went ahead for the last time, in one line
  function headline(list, item, them) {
    const Them = them[0].toUpperCase() + them.slice(1), won = item.result.winner === item.me, who = won ? 'You' : Them, k = item.result.winner === item.black ? 1 : -1;
    const ahead = list.map(t => k * t.lead > 0), last = ahead.lastIndexOf(false);
    if (item.result.why === 'resign' && list.length && k * list[list.length - 1].lead < -3) return won ? `${Them} gave up while ahead` : 'You were ahead when you gave up';
    if (last === ahead.length - 1) return `${who} won a close game`;
    if (last < 6) return `${who} led for nearly the whole game`;
    return `${who} took the lead for good at move ${last + 2}`;
  }

  return { replay, pack, turns, summary, headline, bad };
})();

if (typeof module !== 'undefined') module.exports = analysis;
