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
      apart: theirs.filter(o => !r.took.includes(o.stones[0])).map(o => o.stones), // theirs on more than one side of it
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
  const stones = (l, size) => `${l.length === 1 ? 'stone' : count(l.length)} at ${G.name(l[0], size)}`;
  const reasons = (v, f) => [
    f.took.length && `takes ${count(f.took.length)}`,
    f.saved.length && `gives your ${stones(f.saved, v.size)} more room`,
    f.pressed.length && `leaves their ${stones(G.group(v.board, f.pressed[0], v.size).stones, v.size)} with one free side`,
    f.joined && 'joins your groups together',
  ].filter(Boolean).slice(0, 2).join(' and ');

  // ---- what is at stake ----
  // Every group, as lists of points
  function groups(board, size) {
    const seen = new Set(), l = [];
    board.forEach((c, p) => { if (c && !seen.has(p)) { const g = G.group(board, p, size).stones; g.forEach(s => seen.add(s)); l.push(g); } });
    return l;
  }
  // How much of each place is yours in one forecast and in another, the biggest difference first
  function places(a, b, size) {
    const l = {};
    a.forEach((o, p) => { const at = l[where(p, size)] ||= { place: where(p, size), now: 0, then: 0 }; at.now += o; at.then += b[p]; });
    return Object.values(l).sort((x, y) => (y.now - y.then) - (x.now - x.then));
  }
  // more: { best, pass }, KataGo's looks after the best move and after a pass. What separates them is
  // what the move is for: stones that live or are caught, ground, and points
  function stake(v, p, more) {
    if (!more || !more.best || !more.pass) return null;
    const c = mine(v), k = sign(c), kept = more.best.own.map(o => o * k), left = more.pass.own.map(o => o * k), mean = (own, g) => g.reduce((n, s) => n + own[s], 0) / g.length, large = (a, b) => b.length - a.length;
    const all = groups(v.board, v.size), now = G.put(v.board, p, c, v.size).board;
    const caught = all.filter(g => v.board[g[0]] !== c && now[g[0]] && mean(kept, g) > .4 && mean(left, g) < 0).sort(large)[0];
    // the ground around the stone itself, unless far more changes hands somewhere else
    const spots = places(kept, left, v.size), here = spots.find(x => x.place === where(p, v.size)), won = x => x.now - x.then, ground = won(here) > won(spots[0]) * .6 ? here : spots[0];
    return {
      gain: k * (more.best.lead - more.pass.lead), ground,
      lost: all.filter(g => v.board[g[0]] === c && mean(left, g) < -.5 && mean(kept, g) > .4).sort(large)[0],
      caught, sure: caught && mean(kept, caught) > .65,
    };
  }
  // Is there nothing beside this point, and little around it?
  const clear = (v, p) => G.sides(v.size)[p].every(n => !v.board[n]) && v.board.filter((c, q) => c && where(q, v.size) === where(p, v.size)).length < 3;

  // First a nudge, then the point itself
  function hint(v, look, level, more) {
    const best = top(v, look);
    if (!best) return level === 1 ? { title: 'What to look for', text: 'Is there any point left that nobody has surrounded? If not, the game may be finished.' } : { title: 'Pass', text: 'There is nothing left to gain. When both of you pass, the board is counted.' };
    const f = facts(v, best.p), place = where(best.p, v.size), s = stake(v, best.p, more), apart = f.apart.length > 1 && f.apart, small = s && s.gain < 2;
    if (level === 1) return { title: 'What to look for', text: f.took.length ? 'You can take something. Which of their groups has only one free side left?'
      : f.saved.length ? 'One of your groups has only one free side left. Can you give it more room?'
      : s && s.lost ? 'One of your groups will probably be lost if you leave it. Which one needs help?'
      : s && s.caught ? 'You can catch some of their stones. Which of their groups is short of room?'
      : f.pressed.length ? `Look around ${place}. Can you leave one of their groups short of room?`
      : f.joined ? `Look around ${place}. Your stones there are not joined yet.`
      : apart ? `Look around ${place}. Their stones there are not joined yet.`
      : clear(v, best.p) ? `There is still open space around ${place}. Where would a stone claim the most of it?`
      : small ? `Only small gains are left, and one of the largest is around ${place}.`
      : `The most important place now is around ${place}. What would happen if they played there first?` };
    const why = reasons(v, f), said = [why && `It ${why}.`];
    // stones it has just named are "those stones" from then on, if it named only one lot
    const same = (g, l) => g.includes(l[0]) && !f.took.length && !(f.saved.length && f.pressed.length), those = g => g.length === 1 ? 'that stone' : 'those stones', held = s && s.lost && same(s.lost, f.saved);
    const caught = () => { const end = s.sure ? 'cannot get away' : 'will probably be caught'; return same(s.caught, f.pressed) ? `T${those(s.caught).slice(1)} ${end}.` : `After this, their ${stones(s.caught, v.size)} ${end}.`; };
    if (held) said.push(`If you play elsewhere, ${those(s.lost)} will probably be lost.`);
    if (s && s.caught) said.push(caught());
    if (s && s.lost && !held) said.push(`If you play elsewhere, your ${stones(s.lost, v.size)} will probably be lost.`);
    if (!said.some(Boolean) && apart) said.push(`It keeps their stones at ${G.name(apart[0][0], v.size)} and ${G.name(apart[1][0], v.size)} apart.`);
    if (!said.some(Boolean) && clear(v, best.p)) said.push(`It claims open space around ${place}.`);
    if (s && !s.caught && !s.lost && !f.took.length && !small && s.ground.now - s.ground.then > 1) {
      const { place: at, now, then } = s.ground;
      if (now > 1.5 && then < -1.5) said.push(`It decides who holds ${at}.`);
      else if (now > 1.5 && then > 0) said.push(`It makes ${at} more surely yours.`);
      else if (now < -.5) said.push(`It makes their hold on ${at} smaller.`);
      else if (!clear(v, best.p)) said.push(`It gains ground around ${at}.`); // after open space it would only repeat itself
    }
    if (s) said.push(small ? 'Only small gains are left, and this is one of the largest.' : `${/^If you play elsewhere/.test(said[said.length - 1]) ? 'That' : 'Playing elsewhere'} would cost you about ${Math.round(s.gain)} points.`);
    return { title: `Play ${G.name(best.p, v.size)}`, cards: [best.p], text: said.filter(Boolean).join(' ') || `It is worth the most just now, around ${place}.` };
  }

  // How bad a loss is, in points. Small ones are within what KataGo itself can miss.
  const grade = lost => lost >= 12 ? 'blunder' : lost >= 3 ? 'mistake' : lost >= .8 ? 'fine' : 'good';

  // What went wrong with a stone, without saying where it should have gone
  function trouble(v, p, before, after) {
    const c = mine(v), k = sign(c), f = facts(v, p), name = G.name(p, v.size);
    if (f.room === 1 && !f.took.length) return `Your ${G.group(f.board, p, v.size).stones.length === 1 ? 'stone' : 'group'} at ${name} has only one free side left, so it can be taken.`;
    const was = before.own.map(o => o * k), now = after.own.map(o => o * k), mean = (own, g) => g.reduce((n, s) => n + own[s], 0) / g.length, large = (a, b) => b.length - a.length;
    const reply = after.best[0] && after.best[0].p >= 0 && G.put(f.board, after.best[0].p, 3 - c, v.size);
    if (reply && reply.took.length) return `They can now take ${reply.took.length === 1 ? 'your stone' : `${count(reply.took.length).split(' ')[0]} of your stones`} at ${G.name(reply.took[0], v.size)}.`;
    const all = groups(v.board, v.size), them = l => l.length === 1 ? ['was', 'it'] : ['were', 'they'];
    const slipped = all.filter(g => v.board[g[0]] === c && mean(was, g) > .3 && mean(now, g) < -.45).sort(large)[0], freed = all.filter(g => v.board[g[0]] !== c && f.board[g[0]] && mean(was, g) > .4 && mean(now, g) < -.3).sort(large)[0];
    if (slipped) return `Your ${stones(slipped, v.size)} ${mean(was, slipped) > .55 ? `${them(slipped)[0]} safe` : 'could still have been saved'}, and now ${them(slipped)[1]} will probably be lost.`;
    if (freed) return `${mean(was, freed) > .55 ? `Their ${stones(freed, v.size)} ${them(freed)[0]} nearly caught` : `You could have caught their ${stones(freed, v.size)}`}, and now ${them(freed)[1]} can get away.`;
    if (was[p] < -.8 && now[p] < -.6) return `They already held ${name}, and a stone there does not change that.`;
    if (now[p] < -.4) return `${name} is deep in their area, where a stone will have trouble finding room.`;
    const ground = places(was, now, v.size)[0], given = ground.now > .5 && ground.then < -1 ? `It lets them take over ${ground.place}.` : ground.now - ground.then > 1 ? ground.place === where(p, v.size) ? `It gives up ground around ${ground.place}.` : `It leaves ground around ${ground.place} for them to take.` : '';
    const beside = G.sides(v.size)[p];
    if (beside.length < 4 && beside.every(n => !v.board[n]) && v.board.filter(Boolean).length < v.size * 2) return `${name} is right on the edge, where a stone surrounds very little.`;
    if (was[p] > .8) return `You already held ${name}, so a stone there gains nothing. ${given}`.trim();
    const best = top(v, before), place = best && where(best.p, v.size);
    return given || (!best ? 'It was not needed.' : place === where(p, v.size) ? 'There was a better point close by.' : `A move around ${place} was worth more.`);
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
