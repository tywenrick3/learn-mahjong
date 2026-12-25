// capture.js — the computer and the coach for the capture game, where the first to take
// anything wins. KataGo plays for space, so this game has a reader of its own.
//
// What decides the game is a chase: every move leaves one of their groups with a single free
// side, so they have only one answer, until two groups are short at once or there is nowhere
// to run. chase() reads those to the end, so what it finds is certain. Around that is a
// short search for the quiet moves.

const capture = (() => {
  const G = typeof module !== 'undefined' ? require('./rules.js') : go;
  const C = typeof module !== 'undefined' ? require('./coach.js') : coach;
  const WIN = 1000, FAR = 14; // how many moves of a chase are read
  const pick = (l, random) => l[Math.floor(random() * l.length)];

  // ---- reading ----
  // Every group: { colour, stones, free }
  function groups(board, size) {
    const sides = G.sides(size), seen = new Uint8Array(board.length), mark = new Int16Array(board.length).fill(-1), l = [];
    for (let p = 0; p < board.length; p++) {
      if (!board[p] || seen[p]) continue;
      const g = { colour: board[p], stones: [p], free: [] }, id = l.length;
      seen[p] = 1;
      for (let i = 0; i < g.stones.length; i++) for (const n of sides[g.stones[i]]) {
        if (!board[n]) { if (mark[n] !== id) { mark[n] = id; g.free.push(n); } } else if (board[n] === g.colour && !seen[n]) { seen[n] = 1; g.stones.push(n); }
      }
      l.push(g);
    }
    return l;
  }
  const short = (l, colour) => l.filter(g => g.colour === colour && g.free.length === 1);
  const put = (board, p, colour) => { const b = [...board]; b[p] = colour; return b; }; // only where nothing is taken

  // Colour c is to move. Can it take something by force, every move leaving a group with one
  // free side? Returns the moves, theirs in between, ending with the one that takes; or null.
  function chase(board, size, c, deep = FAR, budget = { left: 3000 }) {
    const l = groups(board, size), theirs = short(l, 3 - c);
    if (theirs.length) return [theirs[0].free[0]];
    if (deep <= 0 || --budget.left < 0) return null;
    const holes = [...new Set(short(l, c).map(g => g.free[0]))]; // mine that they would take
    if (holes.length > 1) return null;
    const tries = new Set();
    for (const g of l) if (g.colour !== c && g.free.length === 2) for (const p of g.free) if (!holes.length || p === holes[0]) tries.add(p);
    for (const p of tries) {
      const b = put(board, p, c), now = groups(b, size);
      if (now.some(g => g.colour === c && g.free.length < 2)) continue; // they would take first
      const ends = [...new Set(short(now, 3 - c).map(g => g.free[0]))];
      if (!ends.length) continue;
      if (ends.length > 1) return [p, ends[0], ends[1]];
      const next = put(b, ends[0], 3 - c), after = groups(next, size), own = after.find(g => g.colour !== c && g.stones.includes(ends[0]));
      if (own.free.length === 0) return [p, null, ends[0]]; // it cannot even run
      const rest = chase(next, size, c, deep - 1, budget);
      if (rest) return [p, ends[0], ...rest];
    }
    return null;
  }

  // Where colour c may play at all
  const open = (board, size, c) => board.map((x, p) => p).filter(p => !board[p] && G.put(board, p, c, size));

  // How the board looks for colour c when nothing is about to be taken
  function judgeBoard(board, size, c, l) {
    const low = { 1: 9, 2: 9 }, n = { 1: 0, 2: 0 }, room = { 1: new Set(), 2: new Set() };
    for (const g of l) { low[g.colour] = Math.min(low[g.colour], g.free.length); n[g.colour]++; g.free.forEach(p => room[g.colour].add(p)); }
    // who is nearer to each empty point: in the end, room of your own is what you still can play
    const sides = G.sides(size), near = new Int8Array(board.length), dist = new Int8Array(board.length).fill(99), q = [];
    board.forEach((x, p) => { if (x) { near[p] = x; dist[p] = 0; q.push(p); } });
    for (let i = 0; i < q.length; i++) for (const m of sides[q[i]]) {
      if (dist[m] === 99) { dist[m] = dist[q[i]] + 1; near[m] = near[q[i]]; q.push(m); } else if (dist[m] === dist[q[i]] + 1 && near[m] !== near[q[i]]) near[m] = 3;
    }
    let land = 0;
    board.forEach((x, p) => { if (!x && near[p] < 3) land += near[p] === c ? 1 : -1; });
    const d = 3 - c;
    return 4 * (Math.min(low[c], 4) - Math.min(low[d], 4)) + (room[c].size - room[d].size) + 1.2 * land - 2 * (n[c] - n[d]);
  }

  // The worth of a position for c, who is to move
  function search(board, size, c, depth, alpha, beta, budget) {
    const l = groups(board, size), d = 3 - c;
    if (short(l, d).length) return WIN + depth;
    const holes = [...new Set(short(l, c).map(g => g.free[0]))];
    if (holes.length > 1) return -WIN - depth;
    if (chase(board, size, c, 8, { left: 60 })) return WIN;
    if (depth <= 0 || budget.left <= 0) return holes.length ? judgeBoard(board, size, c, l) - 6 : judgeBoard(board, size, c, l);
    const tries = holes.length ? holes : ordered(board, size, c, l);
    let best = -WIN * 2;
    for (const p of tries) {
      budget.left--;
      const b = put(board, p, c), own = groups(b, size).find(g => g.colour === c && g.stones.includes(p));
      const v = own.free.length < 2 ? -WIN - depth : -search(b, size, d, depth - 1, -beta, -alpha, budget);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best === -WIN * 2 ? -WIN - depth : best;
  }
  // Points worth trying, the most promising first
  function ordered(board, size, c, l) {
    const worth = new Float32Array(board.length), sides = G.sides(size), mid = (size - 1) / 2;
    for (const g of l) for (const p of g.free) worth[p] += 6 / g.free.length + 1;
    return board.map((x, p) => p).filter(p => !board[p]).map(p => ({ p, w: worth[p] - (Math.abs(p % size - mid) + Math.abs(Math.floor(p / size) - mid)) * .3 - (sides[p].every(n => board[n] === c) ? 9 : 0) }))
      .sort((a, b) => b.w - a.w).map(x => x.p);
  }

  // Every move for colour c with its worth, best first
  function rate(board, size, c, depth = 2, budget = { left: 1500 }) {
    const l = groups(board, size), d = 3 - c, fair = new Set(open(board, size, c)), list = [];
    const takes = new Set(short(l, d).map(g => g.free[0]));
    for (const p of [...takes, ...ordered(board, size, c, l).filter(q => !takes.has(q))]) {
      if (!fair.has(p)) continue;
      if (takes.has(p)) { list.push({ p, v: WIN * 2 }); continue; }
      const b = put(board, p, c), now = groups(b, size);
      list.push({ p, v: short(now, c).length ? -WIN * 2 : -search(b, size, d, depth - 1, -WIN * 2, WIN * 2, { left: Math.max(20, budget.left / fair.size) }) });
    }
    return list.sort((a, b) => b.v - a.v);
  }

  // ---- the computer ----
  // miss: how often it overlooks something about to be taken. deep: how far it reads chases.
  // depth: how many moves it searches. loose: how much worse than the best a move may be
  const LEVELS = { first: { miss: .3 }, easy: { miss: .1, deep: 1, loose: 10 }, steady: { deep: 3, depth: 1, loose: 9 }, strong: { deep: FAR, depth: 3, loose: 1 } };
  function choose(v, level = 'first', random = Math.random) {
    const { board, size } = v, c = G.colourOf(v, v.me), d = 3 - c, how = LEVELS[level] || LEVELS.first, fair = open(board, size, c), play = p => ({ type: 'play', p });
    if (!fair.length) return { type: 'resign' };
    const l = groups(board, size), takes = short(l, d), holes = short(l, c);
    if (takes.length && random() >= (how.miss || 0)) return play(takes[0].free[0]);
    if (!board.some(Boolean)) return play(pick(ordered(board, size, c, l).slice(0, 9), random)); // around the centre
    const kept = p => !short(groups(put(board, p, c), size), c).length; // nothing of ours can be taken at once
    if (!how.depth) {
      const saves = holes.length && random() >= how.miss ? holes.map(g => g.free[0]).filter(p => fair.includes(p) && kept(p)) : [];
      if (saves.length) return play(pick(saves, random));
      const safe = fair.filter(p => G.group(put(board, p, c), p, size).free.length > 1), close = safe.filter(p => G.sides(size)[p].some(n => board[n]));
      if (level === 'first' || !how.deep) return play(pick(close.length && random() < .75 ? close : safe.length ? safe : fair, random));
      const sound = safe.filter(p => kept(p) && !chase(put(board, p, c), size, d, how.deep)), from = sound.length ? sound : safe.length ? safe : fair;
      const list = from.map(p => ({ p, w: judgeBoard(put(board, p, c), size, c, groups(put(board, p, c), size)) })).sort((a, b) => b.w - a.w);
      return play(pick(list.filter(x => x.w >= list[0].w - how.loose), random).p);
    }
    const line = chase(board, size, c, how.deep);
    if (line) return play(line[0]);
    let list = rate(board, size, c, how.depth, { left: 6000 });
    const sound = list.filter(m => kept(m.p) && !chase(put(board, m.p, c), size, d, how.deep));
    if (sound.length) list = sound;
    return play(pick(list.filter(m => m.v >= list[0].v - (Math.abs(list[0].v) >= WIN ? 0 : how.loose)), random).p);
  }

  // ---- what the coach sees ----
  // For the player to move: { takes, holes, line, threat, best }
  // takes: their groups that can be taken now. holes: yours that they could take.
  // line: a chase you can win. threat: one they would win if you played nowhere near it.
  function read(v) {
    const { board, size } = v, c = G.colourOf(v, v.me), d = 3 - c, l = groups(board, size), takes = short(l, d), holes = short(l, c);
    const line = takes.length ? null : chase(board, size, c), threat = takes.length || line || holes.length ? null : chase(board, size, d);
    const fair = open(board, size, c), sound = takes.length ? [] : fair.filter(p => safe(board, size, p, c));
    const rated = takes.length || line ? [] : rate(board, size, c, 3).filter(m => !sound.length || sound.includes(m.p));
    return { takes, holes, line, threat, sound, best: takes.length ? takes[0].free[0] : line ? line[0] : rated.length ? rated[0].p : fair[0] ?? -1 };
  }
  // After this move, can they take nothing and win no chase?
  const safe = (board, size, p, c) => { const b = put(board, p, c); return !short(groups(b, size), c).length && !chase(b, size, 3 - c); };

  // The stones on this board that a chase ends by taking, or null if they are not down yet
  function caught(board, size, c, line) {
    let b = board;
    line.slice(0, -1).forEach((p, i) => { if (p !== null) b = put(b, p, i % 2 ? 3 - c : c); });
    const end = line[line.length - 1], all = groups(b, size).filter(g => g.colour !== c && g.free.length === 1 && g.free[0] === end).flatMap(g => g.stones).filter(p => board[p]);
    return all.length ? all : null;
  }

  // ---- words ----
  const stones = (l, size) => `${l.length === 1 ? 'stone' : C.count(l.length)} at ${G.name(l[0], size)}`;
  const it = l => l.length === 1 ? 'it' : 'them';

  // Three steps: what to look for, where, and the move
  function hint(v, level, seen = read(v)) {
    const { size } = v, c = G.colourOf(v, v.me), { takes, holes, line, threat, best } = seen, name = G.name(best, size), told = { title: `Play ${name}`, cards: [best] };
    if (best < 0) return null;
    if (takes.length) {
      const g = takes[0].stones;
      return level === 1 ? { title: 'What to look for', text: 'You can take something now. Which of their groups has only one free side left?' }
        : level === 2 ? { title: 'Look closer', text: `Look at their ${stones(g, size)}. Where is the last free side?` }
        : { ...told, text: `It fills the last free side of their ${stones(g, size)}, and you win.` };
    }
    if (line) {
      const g = caught(v.board, size, c, line), b = put(v.board, best, c), pressed = short(groups(b, size), 3 - c), two = new Set(pressed.map(x => x.free[0])).size > 1;
      return level === 1 ? { title: 'What to look for', text: `You can win from here. ${holes.length ? 'One of your own groups is short of room too, so your move has to do two things.' : 'Which move leaves them short of room, whatever they answer?'}` }
        : level === 2 ? { title: 'Look closer', text: g ? `Look at their ${stones(g, size)}. Which side would you close first?` : `Look around ${C.where(best, size)}. Which side would you close first?` }
        : { ...told, text: two ? 'It leaves two of their groups with one free side each. They can only save one.' : `It leaves their ${stones(pressed[0].stones, size)} with one free side. However they run, you can keep closing in until you take something.` };
    }
    if (holes.length) {
      const g = holes[0].stones, saved = seen.sound.includes(best);
      return level === 1 ? { title: 'What to look for', text: 'One of your groups has only one free side left. Can you give it more room?' }
        : level === 2 ? { title: 'Look closer', text: `Look at your ${stones(g, size)}. Where can ${g.length === 1 ? 'it' : 'they'} still grow?` }
        : { ...told, text: holes.length > 1 || !saved ? 'They have the upper hand here, and this holds out the longest.' : `It gives your ${stones(g, size)} more room.` };
    }
    if (threat) {
      const g = caught(v.board, size, 3 - c, threat);
      return level === 1 ? { title: 'What to look for', text: 'If you leave things as they are, they can catch something of yours. Which of your groups has the least room?' }
        : level === 2 ? { title: 'Look closer', text: g ? `Look at your ${stones(g, size)}. How could ${g.length === 1 ? 'it' : 'they'} get more room?` : `Look around ${C.where(best, size)}.` }
        : { ...told, text: !seen.sound.includes(best) ? 'They have the upper hand here, and this holds out the longest.' : g ? `It keeps your ${stones(g, size)} from being caught.` : 'It stops them from catching your stones.' };
    }
    const f = C.facts(v, best), few = f.pressed.length ? null : groups(put(v.board, best, c), size).filter(g => g.colour !== c && g.free.length === 2 && g.stones.some(s => G.sides(size)[best].includes(s)))[0];
    return level === 1 ? { title: 'What to look for', text: v.board.some(Boolean) ? 'Nothing is about to be taken. Look for a move that gives you more room and leaves them less.' : 'A stone in the open has four free sides, and one in the corner has two. Where is there most room?' }
      : level === 2 ? { title: 'Look closer', text: `Look around ${C.where(best, size)}.` }
      : { ...told, text: f.pressed.length ? `It leaves their ${stones(f.pressed, size)} with one free side, so they have to answer.` : f.joined ? 'It joins your groups together, so they share their free sides.' : few ? `It leaves their ${stones(few.stones, size)} with only two free sides.` : f.apart.length > 1 ? `It keeps their stones at ${G.name(f.apart[0][0], size)} and ${G.name(f.apart[1][0], size)} apart.` : `Your stone${f.room > 3 ? ` has ${C.count(f.room, 'free side')} there` : ' has room there'}, and you hold more of ${C.where(best, size)}.` };
  }

  // After your move: what you missed or left open, without saying where to play instead
  function judge(v, a, seen = read(v)) {
    if (a.type !== 'play') return null;
    const { size, board } = v, c = G.colourOf(v, v.me), again = 'You can take it back and try again.';
    if (G.put(board, a.p, c, size).took.length) return null; // you have won
    if (seen.takes.length) return { symbol: '??', title: 'You could have won', text: `One of their groups had only one free side left, and you could have taken ${it(seen.takes[0].stones)}. ${again}` };
    const b = put(board, a.p, c), open = short(groups(b, size), c), could = seen.sound.length > 0;
    if (open.length) {
      const g = open[0].stones, was = seen.holes.some(h => g.some(s => h.stones.includes(s)));
      if (!could && !seen.line) return null; // nothing would have saved you
      return { symbol: '??', title: 'They can take something', text: `Your ${stones(g, size)} ${g.length === 1 ? 'has' : 'have'} ${was ? 'still only' : 'only'} one free side, so they can win now. ${again}` };
    }
    const line = chase(b, size, 3 - c);
    if (line && could) {
      const g = caught(b, size, 3 - c, line);
      return { symbol: '??', title: 'They can catch you now', text: `${g ? `Your ${stones(g, size)} cannot get away if they close in the right way.` : 'If they close in the right way, they will take something of yours.'} ${again}` };
    }
    if (seen.line) {
      const kept = chase(put(board, a.p, c), size, c) && short(groups(b, size), 3 - c).length; // another way to win
      if (seen.line[0] === a.p || kept) return { symbol: '✓', title: 'Well played', text: 'They are short of room. Before each move, look for the side they would run to.' };
      return { symbol: '?', title: 'You had them', text: `There was a move they could not have answered. ${again}` };
    }
    if (seen.holes.length || seen.threat) return could ? { symbol: '✓', title: 'Well played', text: seen.holes.length ? `Your ${stones(seen.holes[0].stones, size)} ${seen.holes[0].stones.length === 1 ? 'has' : 'have'} room again.` : 'They could have caught something there, and now they cannot.' } : null;
    return null;
  }

  return { LEVELS, groups, chase, rate, choose, read, hint, judge, safe, caught };
})();

if (typeof module !== 'undefined') module.exports = capture;
