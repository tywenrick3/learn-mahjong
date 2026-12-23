// coach.js — what the coach and the computer make of a position. The search supplies
// the moves and scores (a "look", see search.js); this turns them into plain words.

const coach = (() => {
  const node = typeof module !== 'undefined', B = node ? require('./board.js') : board, S = node ? require('./search.js') : search;
  const { Position, KING, QUEEN, ROOK, BISHOP, KNIGHT, PAWN } = B;
  const NAMES = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'], WORTH = [0, 1, 3, 3, 5, 9, 100];
  const pick = (l, random = Math.random) => l[Math.floor(random() * l.length)];
  const at = v => new Position(v.fen);
  const sq = s => B.square(B.narrow(s));
  const mated = score => Math.abs(score) > S.MATE - 200;
  const movesTo = score => Math.ceil((S.MATE - Math.abs(score)) / 2); // the winner's moves until checkmate

  // ---- what can be taken ----
  // What the side to move gains by starting to take on a square, if both sides take back sensibly
  function gain(p, s) {
    const worth = m => WORTH[Math.abs(p.b[B.from(m)])];
    const m = p.moves(true).filter(x => B.to(x) === s).sort((a, b) => worth(a) - worth(b)).find(x => { const ok = p.make(x); p.undo(); return ok; });
    if (!m) return 0;
    const prize = WORTH[Math.abs(p.b[s])] + (B.becomes(m) ? WORTH[B.becomes(m)] - 1 : 0);
    p.make(m);
    const back = gain(p, s);
    p.undo();
    return Math.max(0, prize - back);
  }
  // Pieces of `side` that the other side could win now: [{ s, piece, loss }], the worst first
  function loose(p, side) {
    const passed = p.turn === side, l = [];
    if (passed) p.pass();
    for (let s = 0; s < 128; s++) if (!(s & 0x88) && p.b[s] * side > 0 && Math.abs(p.b[s]) !== KING && p.attacked(s, -side)) { const loss = gain(p, s); if (loss > 0) l.push({ s, piece: Math.abs(p.b[s]), loss }); }
    if (passed) p.unpass();
    return l.sort((a, b) => b.loss - a.loss);
  }

  // What a move does that you can see on the board
  function facts(p, text) {
    const m = p.read(text), side = p.turn, a = B.from(m), z = B.to(m), piece = Math.abs(p.b[a]), k = B.kind(m), took = k === B.EP ? PAWN : Math.abs(p.b[z]);
    const before = loose(p, side), san = p.san(m), wasCheck = p.check(), untouched = side > 0 ? 7 : 0;
    p.make(m);
    const check = p.check(), mate = check && !p.legal().length, now = B.becomes(m) || piece;
    const risk = gain(p, z), after = loose(p, side), hit = [];
    for (let s = 0; s < 128; s++) { // what the moved piece now attacks that is worth attacking
      const q = p.b[s];
      if (s & 0x88 || q * side >= 0 || !reaches(p, z, s)) continue;
      const kind = Math.abs(q), free = !p.attacked(s, -side);
      if (kind === KING || WORTH[kind] > WORTH[now] || (free && kind !== PAWN)) hit.push({ s, piece: kind });
    }
    p.undo();
    const won = took ? WORTH[took] - risk : 0;
    return { m, san, piece, from: a, to: z, took, won, risk, check, mate, wasCheck, castles: k === B.CASTLE, becomes: B.becomes(m),
      fork: hit.length > 1 && risk <= 0 ? hit : [], hit: risk <= 0 ? hit : [],
      saved: before.filter(x => !after.some(y => y.s === (x.s === a ? z : x.s)) && !(x.s === a && risk > 0)), left: after,
      wakes: (piece === KNIGHT || piece === BISHOP) && a >> 4 === untouched && z >> 4 !== untouched, middle: piece === PAWN && [51, 52, 67, 68].includes(z) };
  }
  // Does the piece on a attack z?
  function reaches(p, a, z) {
    const piece = Math.abs(p.b[a]), side = Math.sign(p.b[a]), d = z - a;
    if (piece === PAWN) return d === -15 * side || d === -17 * side;
    for (const step of B.STEP[piece]) for (let q = a + step; !(q & 0x88); q += step) { if (q === z) return true; if (p.b[q] || piece === KNIGHT || piece === KING) break; }
    return false;
  }

  // ---- the computer's play ----
  // A beginner sees some things and misses others. Long diagonals, knights and moves that go
  // backwards are the easy ones to miss; a pawn next door is not. sight 0 is a first game, 1 misses nothing.
  function novice(v, sight = 0, random = Math.random) {
    const p = at(v), side = p.turn, noticed = new Map();
    const sees = (m, mine) => {
      const a = B.from(m), z = B.to(m), piece = Math.abs(p.b[a]), key = `${a} ${z}`;
      if (!noticed.has(key)) {
        const far = Math.max(Math.abs((a & 7) - (z & 7)), Math.abs((a >> 4) - (z >> 4))), back = (z - a) * Math.sign(p.b[a]) > 15;
        const miss = (piece === KNIGHT ? .3 : piece === PAWN ? .06 : far * (piece === ROOK ? .06 : .09)) + (back ? .15 : 0);
        noticed.set(key, random() >= miss * (mine ? .7 : 1.1) * (1 - sight));
      }
      return noticed.get(key);
    };
    let best = null;
    const last = v.moves.length > 1 ? v.moves[v.moves.length - 2] : '';
    for (const m of p.legal()) {
      const z = B.to(m), piece = Math.abs(p.b[B.from(m)]), took = p.b[z] && sees(m, true) ? WORTH[Math.abs(p.b[z])] : 0, open = -p.turn * S.judge(p);
      let score = took + (B.becomes(m) === QUEEN ? 8 : 0) + (B.kind(m) === B.CASTLE ? .6 : 0) + (random() - .5) * (1.1 - sight * .7);
      if (piece === KING && B.kind(m) !== B.CASTLE && v.moves.length < 40) score -= .5;
      if (piece === QUEEN && v.moves.length < 8) score -= .3;
      if (B.write(m) === last.slice(2, 4) + last.slice(0, 2)) score -= .6; // not straight back again
      p.make(m);
      score += (side * S.judge(p) + open) / 100 * .35 - took * .35; // where pieces stand well
      if (p.check()) { score += .25; if (!p.legal().length && random() > .35 * (1 - sight)) score += 200; }
      let worst = 0;
      for (const r of p.moves(true)) if (p.b[B.to(r)] && sees(r, false)) {
        const ok = p.make(r); p.undo();
        if (!ok) continue;
        const prize = WORTH[Math.abs(p.b[B.to(r)])];
        if (prize > worst) worst = Math.max(worst, Math.min(prize, gain(p, B.to(r))));
      }
      p.undo();
      score -= worst * .9;
      if (!best || score > best.score) best = { m, score };
    }
    return best ? B.write(best.m) : null;
  }

  // sight: what the level misses. alone: how often it plays the beginner's move rather than the search's.
  // slack: how much worse than the best its other choices may be, in hundredths of a pawn
  const LEVELS = { first: { sight: 0, alone: 1 }, easy: { sight: .45, alone: .93, slack: 80 }, steady: { sight: .6, alone: .75, slack: 60 }, hard: { sight: .85, alone: .35, slack: 40 }, strong: { alone: 0, slack: 12 } };
  function choose(v, level = 'first', look = null, random = Math.random) {
    const l = LEVELS[level] || LEVELS.first;
    if (!look || !look.best.length || random() < l.alone) { const m = novice(v, l.sight, random); return m && { type: 'move', m }; }
    const side = at(v).turn, best = look.best[0], open = mated(best.score) || (level === 'strong' && v.moves.length > 9) ? 0 : l.slack;
    return { type: 'move', m: pick(look.best.filter(x => side * (best.score - x.score) <= open), random).m };
  }

  // ---- words ----
  const list = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
  const name = (p, s) => `${NAMES[Math.abs(p.b[s])]} on ${sq(s)}`;
  const say = (p, text) => { // a move in words, for someone who does not read Nf3 yet
    const m = p.read(text), a = B.from(m), z = B.to(m);
    if (B.kind(m) === B.CASTLE) return `castle on the ${z > a ? 'king’s' : 'queen’s'} side`;
    return `${p.b[z] || B.kind(m) === B.EP ? `take on ${sq(z)} with` : 'move'} your ${name(p, a)}${p.b[z] || B.kind(m) === B.EP ? '' : ` to ${sq(z)}`}${B.becomes(m) ? ` and make it a ${NAMES[B.becomes(m)]}` : ''}`;
  };
  const capital = t => t[0].toUpperCase() + t.slice(1);

  function reasons(p, f) {
    const l = [];
    if (f.mate) return 'is checkmate';
    if (f.becomes) l.push(`turns your pawn into a ${NAMES[f.becomes]}`);
    if (f.took && f.won > 0) l.push(f.risk <= 0 ? `takes a ${NAMES[f.took]} for nothing` : WORTH[f.piece] < WORTH[f.took] ? `wins a ${NAMES[f.took]} for a ${NAMES[f.piece]}` : 'comes out ahead after the trades');
    else if (f.took && f.won === 0) l.push(`trades a ${NAMES[f.piece]} for a ${NAMES[f.took]}`);
    if (f.fork.length) l.push(`attacks their ${list(f.fork.slice(0, 3).map(x => NAMES[x.piece]))} at the same time`);
    if (f.saved.length && !f.wasCheck) l.push(`${f.saved[0].s === f.from ? 'gets' : 'protects'} your ${name(p, f.saved[0].s)}${f.saved[0].s === f.from ? ' out of danger' : ''}`);
    if (f.castles) l.push('puts your king behind its pawns and brings a rook out');
    if (!l.length && f.hit.length) l.push(f.hit[0].piece === KING ? 'gives check' : `attacks their ${name(p, f.hit[0].s)}`);
    if (!l.length && f.wakes) l.push(`brings your ${NAMES[f.piece]} into the game`);
    if (!l.length && f.middle) l.push('takes space in the middle of the board');
    return l.slice(0, 2).join(' and ');
  }

  // First a nudge, then the move itself
  function hint(v, look, level) {
    const p = at(v), best = look.best[0], side = p.turn, f = facts(p, best.m), won = mated(best.score) && best.score * side > 0, danger = loose(p, side);
    if (level > 1) {
      const why = reasons(p, f), n = won ? movesTo(best.score) : 0;
      return { title: capital(say(p, best.m)), cards: [B.narrow(f.from), B.narrow(f.to)], text: f.mate ? 'That is checkmate.' : `${why ? `It ${why}.` : f.wasCheck ? 'It gets your king out of check.' : `Your ${NAMES[f.piece]} has more to do there.`}${n > 1 ? ` It also leads to checkmate in ${n} moves.` : ''}` };
    }
    const text = f.mate ? 'You can win with this move. Look for a check that leaves the king nowhere to go.'
      : won ? `You can force checkmate from here. ${f.check ? 'Start by looking at your checks.' : 'The first move is a quiet one.'}`
      : f.wasCheck ? `Your king is in check. You can move it, put something in the way, or take the piece that attacks it. ${f.took ? 'One of those wins you something here.' : f.piece === KING ? 'Here the king itself should move.' : 'Here the king can stay where it is.'}`
      : f.took && f.won > 0 ? 'One of their pieces can be taken for less than it is worth. Can you find it?'
      : f.fork.length ? `One of your pieces can attack two things at once. Try your ${f.piece === PAWN ? 'pawns' : `${NAMES[f.piece]}${count(p, f.piece * side) > 1 ? 's' : ''}`}.`
      : f.saved.length ? `They can win something of yours. Which of your pieces is in danger${danger.length > 1 ? ' most' : ''}?`
      : f.castles ? 'Think about your king. Is it safe in the middle of the board?'
      : f.becomes || (f.piece === PAWN && f.to >> 4 === (side > 0 ? 1 : 6)) ? 'One of your pawns is close to the far side.'
      : f.wakes ? 'Some of your pieces have not moved yet. Which one could come out?'
      : f.middle ? 'Who controls the middle of the board? One of your pawns could help there.'
      : f.took ? 'There is a fair trade on the board. Would it help you?'
      : f.hit.length ? `Can you attack something? Look at what your ${NAMES[f.piece]} could reach.`
      : `Look at your ${NAMES[f.piece]}${count(p, f.piece * side) > 1 ? 's' : ''}. Is there a better square?`;
    return { title: 'What to look for', text };
  }
  const count = (p, piece) => { let n = 0; for (let s = 0; s < 128; s++) if (!(s & 0x88) && p.b[s] === piece) n++; return n; };

  // ---- how good a move was ----
  // The chance of winning that a score stands for, for White: what people make of a lead, not a promise
  const chance = score => mated(score) ? (score > 0 ? 1 : 0) : 1 / (1 + Math.exp(-.0037 * score));
  // When a game is already going badly the chance hardly moves, so there a piece given away counts by itself.
  const grade = (lost, dropped = 0, had = 1) => lost >= .22 ? 'blunder' : lost >= .1 || (had < .4 && dropped >= 250) ? 'mistake' : lost >= .04 || dropped >= 250 ? 'fine' : 'good';
  // How much worse one score is than another for `side`, in hundredths of a pawn; nothing once mate is in sight
  const drop = (before, after, side) => mated(before) || mated(after) ? 0 : Math.max(0, side * (before - after));

  // What is wrong with a move, going by the best answer to it. Does not say what was better.
  function trouble(v, text, before, after) {
    const p = at(v), side = p.turn, f = facts(p, text), reply = after.best[0], had = before.best[0], missed = facts(p, had.m);
    if (!reply && p.make(f.m)) {
      const stuck = !p.check() && !p.legal().length;
      p.undo();
      return stuck ? 'They have no move and are not in check, so the game is a draw. When you are far ahead, make sure their king always has a move until you give checkmate.' : 'The game ends in a draw here.';
    }
    if (mated(after.score) && after.score * side < 0) { const n = movesTo(after.score); return n === 1 ? 'They can give checkmate with their next move.' : `They can now force checkmate in ${n} moves.`; }
    if (mated(had.score) && had.score * side > 0) return movesTo(had.score) === 1 ? 'You had checkmate on the board.' : `You had a way to force checkmate in ${movesTo(had.score)} moves.`;
    p.make(f.m);
    const r = facts(p, reply.m), target = name(p, r.to), by = name(p, r.from), was = r.took && Math.abs(p.b[r.to]);
    let t = '';
    if (r.took && r.won > 0) t = `Their ${by} can take your ${target}${r.risk > 0 ? `, which is worth more than what you take back` : was && !p.attacked(r.to, side) ? ', and nothing protects it' : ''}.${r.fork.length ? ` From there it attacks your ${list(r.fork.slice(0, 3).map(x => NAMES[x.piece]))}${r.fork.length > 1 ? ' at once' : ''}.` : ''}`;
    else if (r.fork.length) t = `Their ${by} can go to ${sq(r.to)} and attack your ${list(r.fork.slice(0, 3).map(x => NAMES[x.piece]))} at once.`;
    else if (f.left.length) t = `Your ${name(p, f.left[0].s)} is in danger.`;
    p.undo();
    if (missed.took && missed.won > 0 && (!t || missed.won >= 3) && had.m !== text && missed.to !== f.to) return t && f.left.length ? t : 'You could have won something here.';
    return t || (missed.fork.length ? 'You had a move that attacked two things at once.' : missed.saved.length ? `Your ${name(p, missed.saved[0].s)} needed help first.` : 'It lets them have the easier game.');
  }

  // What to say after a move, from a look before it and one after. Null when there is nothing to add.
  function judge(v, a, before, after) {
    if (a.type !== 'move') return null;
    const p = at(v), side = p.turn, f = facts(p, a.m), high = s => side > 0 ? chance(s) : 1 - chance(s), ends = !after.best.length, lost = high(before.score) - (ends ? .5 : high(after.score)), how = grade(lost, ends ? 0 : drop(before.score, after.score, side), high(before.score));
    if (f.mate) return { symbol: '✓', title: 'Checkmate', text: 'Their king is attacked and has nowhere to go.' };
    if (how === 'good') {
      const why = reasons(p, f), next = before.best[1], only = before.best[0].m === a.m && next && high(before.best[0].score) - high(next.score) > .15;
      return (f.took && f.won > 0) || f.fork.length || f.saved.some(x => x.loss > 1) || f.castles || only ? { symbol: '✓', title: 'Well played', text: why ? `That ${why}.` : f.wasCheck ? 'That was the way out of check.' : 'The other moves here were much worse.' } : null;
    }
    if (how === 'fine') return null;
    const costly = how === 'blunder';
    return { symbol: costly ? '??' : '?', title: costly ? 'Look again' : 'Something to watch', text: `${trouble(v, a.m, before, after)}${ends ? '' : ' You can take the move back and try another.'}` };
  }

  // Pieces of the person looking that could be won from them now
  const danger = v => loose(at(v), v.me === v.white ? 1 : -1).map(x => B.narrow(x.s));

  return { NAMES, WORTH, LEVELS, choose, novice, facts, loose, danger, hint, judge, trouble, reasons, say, chance, grade, drop, mated, movesTo, capital };
})();

if (typeof module !== 'undefined') module.exports = coach;
