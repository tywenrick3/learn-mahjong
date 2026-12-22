// coach.js — what the coach and the computer make of a position. KataGo supplies
// the numbers (a "look", see kata.js); this turns them into moves and plain words.

const coach = (() => {
  const G = typeof module !== 'undefined' ? require('./rules.js') : go;
  const sign = colour => colour === 1 ? 1 : -1;
  const pick = (l, random = Math.random) => l[Math.floor(random() * l.length)];
  const mine = v => G.colourOf(v, v.me);
  const open = v => v.board.map((c, p) => p).filter(p => !v.board[p] && !v.shut.includes(p));

  // A point only you should fill last: your stones on every side, and most corners
  function eye(board, p, colour, size) {
    if (!G.sides(size)[p].every(n => board[n] === colour)) return false;
    const x = p % size, y = Math.floor(p / size), corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [x + a, y + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < size && b < size);
    return corners.filter(([a, b]) => board[b * size + a] !== colour).length <= (corners.length < 4 ? 0 : 1);
  }

  // What a move does that you can see on the board
  function facts(v, p) {
    const c = mine(v), { size, board } = v, r = G.put(board, p, c, size), near = G.sides(size)[p];
    const groups = colour => { const seen = new Set(), l = []; for (const n of near) if (board[n] === colour && !seen.has(n)) { const g = G.group(board, n, size); g.stones.forEach(s => seen.add(s)); l.push(g); } return l; };
    const own = groups(c), theirs = groups(3 - c), g = G.group(r.board, p, size);
    return {
      took: r.took, room: g.free.length, board: r.board,
      saved: g.free.length > 1 ? own.filter(o => o.free.length === 1).flatMap(o => o.stones) : [],
      pressed: theirs.filter(o => o.free.length === 2 && !r.took.includes(o.stones[0])).flatMap(o => o.stones), // one free side left now
      joined: own.length > 1 ? own.length : 0,
    };
  }

  // The computer's beginner: takes stones, saves stones, otherwise plays close to others
  function novice(v, places = open(v), random = Math.random) {
    const c = mine(v), fair = places.filter(p => !eye(v.board, p, c, v.size)).map(p => ({ p, f: facts(v, p) }));
    const worth = ({ f }) => f.took.length * 3 + f.saved.length * 2 - (f.room === 1 ? 4 : 0);
    const best = fair.reduce((a, b) => worth(b) > (a ? worth(a) : 0) ? b : a, null);
    if (best) return best.p;
    const safe = fair.filter(({ f }) => f.room > 1).map(({ p }) => p), close = safe.filter(p => G.sides(v.size)[p].some(n => v.board[n]));
    return close.length && random() < .7 ? pick(close, random) : safe.length ? pick(safe, random) : -1;
  }

  // Groups that KataGo gives to the other side
  function dead(board, own, size) {
    const seen = new Set(), l = [];
    board.forEach((c, p) => {
      if (!c || seen.has(p)) return;
      const g = G.group(board, p, size).stones;
      g.forEach(s => seen.add(s));
      if (g.reduce((a, s) => a + own[s] * sign(c), 0) / g.length < -.4) l.push(...g);
    });
    return l;
  }
  const settled = look => look.own.every(o => Math.abs(o) > .8);

  // The move to play, or null to pass. KataGo passes once it is sure to win, but people
  // play on while there are points to gain. A board can also look settled only because
  // KataGo expects one more move to be made, so look.after says how black stands after
  // a pass (kata.read finds it), and a pass that loses points is never the answer.
  function top(v, look) {
    const k = sign(mine(v)), list = look.best.filter(m => m.p < 0 || (!v.board[m.p] && !v.shut.includes(m.p)));
    if (look.after != null && k * (look.lead - look.after) >= 1) return list.find(m => m.p >= 0) || null;
    if (!list.length || settled(look)) return null;
    return list[0].p >= 0 ? list[0] : list.find(m => m.p >= 0 && m.visits > 3 && k * (m.lead - list[0].lead) > .7) || null;
  }

  // How often each level plays the beginner's move in place of KataGo's
  const LEVELS = { first: 1, easy: .7, steady: .35, strong: 0 };

  // The computer's choice. Without a look it can only play as the beginner.
  function choose(v, strong = false, level = 'first', look = null, random = Math.random) {
    if (v.phase === 'count') return v.suggested ? { type: 'agree' } : { type: 'suggest', dead: look ? dead(v.board, look.own, v.size) : [] };
    const play = p => p < 0 ? { type: 'pass' } : { type: 'play', p }, fair = open(v);
    if (!look) return play(novice(v, fair, random));
    const best = top(v, look), k = sign(mine(v));
    if (!best) return play(-1);
    if (random() < (LEVELS[strong ? 'strong' : level] ?? 0)) {
      const p = novice(v, fair.filter(q => Math.abs(look.own[q]) < .9), random);
      if (p >= 0) return play(p);
    }
    const slack = strong ? (v.moves.length < 4 ? .4 : 0) : 1.5; // a little variety
    return play(pick(look.best.filter(m => fair.includes(m.p) && m.visits > 3 && k * (best.lead - m.lead) <= slack).concat(best), random).p);
  }

  // ---- words ----
  const count = (n, one = 'stone') => `${['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n] || n} ${one}${n === 1 ? '' : 's'}`;
  function where(p, size) {
    const third = i => i < size / 3 ? 0 : i >= size * 2 / 3 ? 2 : 1, x = third(p % size), y = third(Math.floor(p / size));
    return x === 1 && y === 1 ? 'the centre' : x === 1 ? `the ${y ? 'bottom' : 'top'}` : y === 1 ? `the ${x ? 'right' : 'left'} side` : `the ${y ? 'lower' : 'upper'} ${x ? 'right' : 'left'} corner`;
  }
  const reasons = (v, f) => [
    f.took.length && `takes ${count(f.took.length)}`,
    f.saved.length && `gives your ${f.saved.length === 1 ? 'stone' : 'stones'} at ${G.name(f.saved[0], v.size)} more room`,
    f.pressed.length && `leaves their ${f.pressed.length === 1 ? 'stone' : 'group'} at ${G.name(f.pressed[0], v.size)} with one free side`,
    f.joined && 'joins your groups together',
  ].filter(Boolean).slice(0, 2).join(' and ');

  // First a nudge, then the point itself
  function hint(v, look, level) {
    const best = top(v, look);
    if (!best) return level === 1 ? { title: 'What to look for', text: 'Is there any point left that nobody has surrounded? If not, the game may be finished.' } : { title: 'Pass', text: 'There is nothing left to gain. When both of you pass, the board is counted.' };
    const f = facts(v, best.p), place = where(best.p, v.size);
    if (level === 1) return { title: 'What to look for', text: f.took.length ? 'You can take something. Which of their groups has only one free side left?'
      : f.saved.length ? 'One of your groups has only one free side left. Can you give it more room?'
      : f.pressed.length ? `Look around ${place}. Can you leave one of their groups short of room?`
      : f.joined ? `Look around ${place}. Your stones there are stronger together.`
      : v.moves.length < 8 ? `There is still open space. Look around ${place}.` : `The most important place now is around ${place}.` };
    const why = reasons(v, f);
    return { title: `Play ${G.name(best.p, v.size)}`, cards: [best.p], text: why ? `It ${why}.` : v.moves.length < 8 ? `It claims space around ${place} while there is still plenty to claim.` : `It is worth the most just now, around ${place}.` };
  }

  // How bad a loss is, in points. Small ones are within what KataGo itself can miss.
  const grade = lost => lost >= 12 ? 'blunder' : lost >= 3 ? 'mistake' : lost >= .8 ? 'fine' : 'good';

  // What went wrong with a stone, without saying where it should have gone
  function trouble(v, p, before, after) {
    const c = mine(v), k = sign(c), f = facts(v, p), name = G.name(p, v.size);
    if (f.room === 1 && !f.took.length) return `Your ${G.group(f.board, p, v.size).stones.length === 1 ? 'stone' : 'group'} at ${name} has only one free side left, so it can be taken.`;
    const slipped = f.board.map((x, q) => q).filter(q => f.board[q] === c && q !== p && k * before.own[q] > .2 && k * after.own[q] < -.2);
    if (slipped.length) return `Your stones around ${G.name(slipped[0], v.size)} are now in danger.`;
    if (k * after.own[p] < -.4) return `${name} is deep in their area, where a stone will have trouble finding room.`;
    const best = top(v, before), place = best && where(best.p, v.size);
    return !best ? 'It was not needed.' : place === where(p, v.size) ? 'There was a better point close by.' : `Something bigger was waiting around ${place}.`;
  }

  // What a move gave away, from a look before it and one after
  function judge(v, a, before, after) {
    const c = mine(v), k = sign(c), lost = k * (before.lead - after.lead), about = Math.round(lost);
    if (a.type === 'pass') return lost < 2 ? null : { symbol: '?', title: 'There was more to gain', text: `Passing gave up about ${about} points. Take it back if you want another look.` };
    const f = facts(v, a.p), name = G.name(a.p, v.size);
    if (lost < .8) {
      const why = reasons(v, f), second = before.best.find(m => m.p !== before.best[0].p), only = before.best[0].p === a.p && second && k * (before.best[0].lead - second.lead) > 4;
      return f.took.length || f.saved.length || only ? { symbol: '✓', title: 'Well played', text: why ? `${name} ${why}.` : `${name} was the most important point on the board.` } : null;
    }
    if (lost < 3) return null;
    const costly = grade(lost) === 'blunder';
    return { symbol: costly ? '??' : '?', title: costly ? 'That was costly' : 'That gave something away', text: `${trouble(v, a.p, before, after)} It cost about ${about} points. You can take it back and try again.` };
  }

  return { LEVELS, choose, novice, facts, eye, dead, settled, hint, judge, grade, trouble, top, reasons, where, count };
})();

if (typeof module !== 'undefined') module.exports = coach;
