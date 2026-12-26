// play.js — chess at the table: what you see, tap, drag and hear

const plural = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;

const chessGame = {
  id: 'chess',
  scene: lake.scene('keep'),
  rules: chess,
  friendly: 'You share one board, and take turns moving a piece.',
  held: null,    // the square of the piece picked up
  spot: null,    // where the keyboard is
  rise: null,    // a pawn at the far side, waiting to hear what it becomes: [from, to]

  coach: {
    async choose(v) {
      const level = $('level').value, look = level === 'first' ? null : await brain.look(v, coach.LEVELS[level].look || brain.FULL).catch(() => null);
      return coach.choose(v, level, look);
    },
  },

  reset() { this.held = this.rise = null; },
  along: v => v.moves.length / 80,
  flip: v => v.me !== v.white,
  side: v => v.me === v.white ? 1 : -1,
  to: (v, s) => v.can.filter(m => m.slice(0, 2) === board.square(s)).map(m => board.at(m.slice(2, 4))),

  // ---- drawing ----
  draw(v, ui) {
    const mine = ui.ready(), side = this.side(v), flip = this.flip(v), { on, taken } = chess.pieces(v), alone = !ui.duel.net && !ui.hold;
    if (!mine || (this.held !== null && v.board[this.held] * side <= 0)) this.reset();
    const last = v.moves.length ? v.moves[v.moves.length - 1] : '', goes = this.held !== null && !this.rise ? [...new Set(this.to(v, this.held))] : [];
    if (this.rise) { const it = on.get(this.rise[0]); on.delete(this.rise[0]); on.set(this.rise[1], it); }
    if (this.spot === null) this.spot = flip ? 11 : 52;
    const pic = draw.view([...on], { flip, last: last ? [board.at(last), board.at(last.slice(2))] : [], held: this.rise ? null : this.held, can: goes, told: ui.told, check: v.check, fell: v.result && v.result.why === 'mate' && (calm || (!ui.due && !ui.busy)) ? v.check : -1,
      danger: alone && ui.pref('danger') && v.phase === 'play' ? coach.danger(v) : [] });
    const sum = l => l.reduce((n, x) => n + coach.WORTH[Math.abs(x.piece)], 0);
    const who = seat => {
      const c = seat === v.white ? 1 : -1, got = taken.filter(x => x.piece * c < 0).sort((a, b) => Math.abs(a.piece) - Math.abs(b.piece)), lead = this.count(v, c) - this.count(v, -c);
      const side = c > 0 ? 'White' : 'Black';
      const said = v.result ? side : v.offer === seat ? (seat === v.me ? 'You offered a draw' : 'Offers you a draw') : lead > 0 ? `${side}, ${plural(lead, 'point')} ahead` : c > 0 && !v.moves.length ? 'White, plays first' : side;
      return `<div data-duck="${seat}" class="ch-who ${seat === v.me ? 'me' : ''} ${v.waiting.includes(seat) ? 'on' : ''}"><strong>${draw.piece(6 * c)}${seat === v.me ? 'You' : ui.label()}</strong><span>${said}</span>
        <span class="ch-taken" role="img" aria-label="${got.length ? `Has taken ${got.map(x => coach.NAMES[Math.abs(x.piece)]).join(', ')}` : ''}">${got.map((x, i) => `<i data-card="${x.id}" class="${i && Math.abs(got[i - 1].piece) !== Math.abs(x.piece) ? 'new' : ''}">${draw.piece(x.piece)}</i>`).join('')}</span></div>`;
    };
    return `<div class="ch-room">${who(1 - v.me)}<div class="ch-board" data-dock>${pic}${draw.points(v.board, { flip, spot: this.spot, mine: s => mine && !this.rise && v.board[s] * side > 0, can: s => goes.includes(s), more: s => goes.includes(s) ? ', you can move here' : s === this.held ? ', picked up' : '' })}</div>${who(v.me)}</div>`;
  },
  count: (v, side) => v.board.reduce((n, p) => p * side > 0 && Math.abs(p) < 6 ? n + coach.WORTH[Math.abs(p)] : n, 0),

  // ---- moving ----
  tap(what, v) {
    const s = Number(what);
    this.spot = s;
    if (this.rise) { this.rise = null; this.held = null; shell.render(); return; }
    if (this.held !== null && this.held !== s && this.to(v, this.held).includes(s)) return this.move(this.held, s, v);
    if (v.board[s] * this.side(v) > 0) {
      this.held = this.held === s ? null : s;
      if (this.held !== null) { sfx.play('lift', { option: 'chess', strength: .7 }); shell.said = this.to(v, s).length ? '' : this.stuck(s, v); }
    } else if (this.held !== null) { shell.said = this.refuse(this.held, s, v); this.held = null; }
    shell.render();
  },
  move(a, z, v) {
    if (Math.abs(v.board[a]) === 1 && (z < 8 || z > 55)) { this.rise = [a, z]; shell.said = ''; shell.render(); return; }
    this.held = null;
    shell.act({ type: 'move', m: board.square(a) + board.square(z) });
  },
  become(letter) { const [a, z] = this.rise; this.held = this.rise = null; shell.act({ type: 'move', m: board.square(a) + board.square(z) + letter }); },
  // Could this piece go there if the king were not in the way of harm?
  steps: (s, z, v) => new board.Position(v.fen).moves().some(m => board.narrow(board.from(m)) === s && (z === null || board.narrow(board.to(m)) === z)),
  stuck(s, v) { return !this.steps(s, null, v) ? `That ${coach.NAMES[Math.abs(v.board[s])]} has nowhere to go just now.` : v.check >= 0 ? `Your king is in check, and that ${coach.NAMES[Math.abs(v.board[s])]} cannot help.` : `That ${coach.NAMES[Math.abs(v.board[s])]} has to stay. Moving it would leave your king open to attack.`; },
  refuse(s, z, v) { const n = coach.NAMES[Math.abs(v.board[s])]; return !this.steps(s, z, v) ? `Your ${n} cannot go to ${board.square(z)}.` : v.check >= 0 ? 'Your king would still be in check.' : 'That would leave your king open to attack.'; },

  // Pieces can be dragged as well as tapped
  hand: {
    ready: () => shell.ready() && !chessGame.rise,
    flip: () => chessGame.flip(shell.shown),
    lift(s) { if (chessGame.held === s) return; chessGame.held = s; sfx.play('lift', { option: 'chess', strength: .7 }); shell.said = ''; shell.render(); },
    drop(a, z) {
      const g = chessGame, v = shell.shown;
      if (!shell.ready()) { g.held = null; return shell.render(); }
      g.spot = z;
      if (g.to(v, a).includes(z)) return g.move(a, z, v);
      if (z !== a) { shell.said = g.refuse(a, z, v); g.held = null; }
      shell.render();
    },
  },

  status(v) {
    if (v.phase !== 'play') return '';
    if (this.rise) return 'What should your pawn become?';
    if (v.offer === 1 - v.me) return `${shell.them()} offers a draw. Make a move to say no.`;
    return v.check >= 0 ? 'Your king is in check.' : v.seen === 2 ? 'This position has come up twice. A third time makes it a draw.' : 'Your turn.';
  },
  // While your friend is to move, you can still answer their offer
  aside(v) { return v.offer === 1 - v.me ? `${shell.them()} offers a draw. You can accept, or wait for their move and play on.` : ''; },
  anytime(v) { return v.phase === 'play' && v.offer === 1 - v.me ? [['Accept the draw', () => shell.duel.act({ type: 'offer' })]] : []; },
  actions(v) {
    if (v.phase !== 'play') return [];
    if (this.rise) return [['Queen', 'q', true], ['Knight', 'n'], ['Rook', 'r'], ['Bishop', 'b']].map(([label, l, first]) => [label, () => this.become(l), first]);
    if (shell.duel.net) return [[v.offer === 1 - v.me ? 'Accept the draw' : 'Offer a draw', () => shell.duel.act({ type: 'offer' }), false, v.offer === v.me || v.moves.length < 2]];
    return [['Take back', () => { this.reset(); shell.rewind(chess.back(shell.duel.t.s, 2)); }, false, v.moves.length < 2]];
  },

  standing(v) { return this.rise ? [] : [['Give up', () => shell.giveUp(), false, false, true]]; }, // beside the board where there is room, see controls.css

  // ---- what happened ----
  told(e, v) {
    const mine = e.seat === v.me, who = mine ? 'You' : shell.them(), s = mine ? '' : 's';
    switch (e.type) {
      case 'move': {
        if (!v.moves.length || e.m !== v.moves[v.moves.length - 1]) return null;
        const a = board.at(e.m), z = board.at(e.m.slice(2)), side = e.seat === v.white ? 1 : -1, up = e.m[4], now = Math.abs(v.board[z]), n = up ? 'pawn' : coach.NAMES[now], took = Number.isInteger(e.took) && e.took > 0 && e.took < 6 ? coach.NAMES[e.took] : '';
        const castled = now === 6 && Math.abs(a - z) === 2, its = mine ? 'your' : 'a', king = now === 6 && !mine ? 'their king' : `${its} ${n}`;
        this.reset();
        const say = castled ? `${who} castle${s}.` : `${who} ${took ? `take${s} a ${took} on ${board.square(z)} with ${king}` : `move${s} ${king} to ${board.square(z)}`}${up ? `, and it becomes a ${coach.NAMES[now]}` : ''}.`;
        return { say: `${say}${v.check >= 0 && v.phase === 'play' && side * this.side(v) > 0 ? ' Check.' : ''}`, sound: took ? 'hit' : 'place', clip: took ? 'capture' : 'chess', pace: 340 };
      }
      case 'offer': return { say: mine ? 'You offer a draw.' : '', pace: 100 };
      case 'agree': return { say: 'You agree on a draw.' };
      case 'resign': return { say: `${who} give${s} up.` };
      case 'deal': this.reset(); this.spot = null; return { say: `A new game. ${v.white === v.me ? 'You have' : `${shell.them()} has`} white.`, pace: 500 };
    }
    return null;
  },
  from: () => null,

  // Checkmate: the king goes down. If you gave it, the board stirs outward from there
  finale(v) {
    if (v.result.why !== 'mate') return null;
    const show = ending.begin();
    if (!show) return null;
    const won = v.winner === v.me, room = $('table').querySelector('.ch-board'), king = room.querySelector(`.ch-piece[data-on="${v.check}"]`), svg = king && king.querySelector('svg'), last = board.at(v.moves[v.moves.length - 1].slice(2));
    show.move(room.querySelector(`.ch-piece[data-on="${last}"]`), [{ transform: 'none' }, { transform: 'scale(1.16)' }, { transform: 'none' }], { duration: 420, delay: 150, easing: 'ease-in-out' });
    show.move(svg, [{ transform: 'none' }, { transform: 'rotate(9deg)', offset: .2 }, { transform: 'rotate(5deg)', offset: .35 }, { transform: 'rotate(86deg)', offset: .85, easing: 'ease-out' }, { transform: 'rotate(82deg)' }], { duration: 950, delay: 650, easing: 'ease-in', fill: 'forwards' });
    show.at(1440, () => sfx.play('place', { option: 'chess' }));
    if (!won) { show.end(1950, 700); return show; }
    show.at(1650, () => shell.sing(v));
    const flip = this.flip(v), spot = s => flip ? [7 - s % 8, 7 - (s >> 3)] : [s % 8, s >> 3], [kx, ky] = spot(v.check);
    const layer = show.add(document.createElement('div'), room);
    room.querySelector('.ch-squares').after(layer); // under the pieces
    for (let s = 0; s < 64; s++) {
      const [x, y] = spot(s), far = Math.hypot(x - kx, y - ky), el = document.createElement('i');
      el.className = 'ch-wave';
      el.style.cssText = `left:${x * 12.5}%;top:${y * 12.5}%`;
      layer.append(el);
      show.move(el, [{ opacity: 0 }, { opacity: .42, offset: .35 }, { opacity: 0 }], { duration: 620, delay: 1450 + far * 115, easing: 'ease-out' });
    }
    show.move($('scene').querySelector('.lk-flag'), [0, 8, -4, 7, -3, 4, 0].map(a => ({ transform: `skewY(${a}deg)` })), { duration: 1700, delay: 1450 });
    show.end(2900, 500);
    return show;
  },

  // Keep the last games for review.html
  finished(v) {
    if (v.moves.length < 4) return;
    const kept = store.get('ts-chess-finished'), list = Array.isArray(kept) ? kept : [];
    this.kept = Date.now();
    store.set('ts-chess-finished', [...list, { when: this.kept, white: v.white, me: v.me, moves: v.moves, result: v.result, ...(shell.duel.net && { friend: shell.them() }) }].slice(-20));
  },
  lost: s => s.moves.length ? `You have played ${plural(Math.ceil(s.moves.length / 2), 'move')}. This game will be lost.` : 'This game will be lost.',

  // Think ahead while the person looks at the board
  study(v) { if (!shell.duel.net) brain.look(v).catch(() => {}); },

  // ---- the coach ----
  intro(v) {
    if (v.phase === 'over') return { title: 'Good game', text: v.result.why === 'mate' ? 'Have a look at the last position. Can you see why the king could not get away?' : 'The review shows where the game turned.' };
    if (v.moves.length < 2) return { title: 'Bring your pieces out', text: 'Start with a pawn in the middle, then your knights and bishops. You win by attacking the king so that it cannot get away. Ask me whenever you are unsure.' };
    if (v.check >= 0) return { title: 'Check', text: 'Your king is attacked. You can move it, put a piece in the way, or take the attacker.' };
    return { title: 'Your move', text: v.moves.length < 24 ? 'Before you move, look at what their last move attacks.' : 'Before you move, check that no piece of yours can be taken for nothing.' };
  },
  asks: v => v.phase === 'play',
  hint: (v, lv) => brain.look(v).then(look => coach.hint(v, look, lv), () => ({ failed: true, title: 'The coach has stopped', text: 'Something went wrong on this device. Reload the page to try again.' })),
  judge(v, a) {
    if (a.type !== 'move') return null;
    return Promise.all([brain.look(v), brain.look({ from: v.from, moves: [...v.moves, a.m] })]).then(([before, after]) => coach.judge(v, a, before, after), () => null);
  },
  winner: v => v.result.winner,
  result(v, them) {
    const { why, winner } = v.result, won = winner === v.me, more = v.moves.length < 4 ? '' : `<a class="lk-btn" href="review.html${this.kept ? `?game=${this.kept}` : ''}" ${shell.duel.net ? 'target="_blank"' : ''}>Review this game</a>`;
    const n = plural(Math.ceil(v.moves.length / 2), 'move');
    if (winner !== null) return { title: won ? 'You win' : `${them} wins`, more, text: why === 'mate' ? `Checkmate after ${n}.` : won ? `${them} gave up.` : 'You gave up this game.' };
    const stuck = v.turn === v.me ? 'You have' : `${them} has`;
    return { title: 'A draw', more, text: { stalemate: `${stuck} no move left, and the king is not in check. That is called stalemate.`, repeat: 'The same position came up three times.', fifty: 'Fifty moves each went by without a capture or a pawn move.', bare: 'Neither side has enough pieces left to give checkmate.', agreed: 'You both agreed to it.' }[why] };
  },
};

shell.giveUp = async function () {
  if (!this.duel.playing || this.shown.phase === 'over') return;
  if (await lake.ask({ title: 'Give up this game?', text: `${this.them()} will win it.${this.duel.net || this.shown.moves.length < 4 ? '' : ' You can still review it afterwards.'}`, yes: 'Give up', no: 'Keep playing' })) this.duel.act({ type: 'resign' });
};

document.addEventListener('pointerdown', () => { sfx.wake().then(() => Promise.all([['place', 'chess'], ['lift', 'chess'], ['hit', 'capture']].map(a => sfx.load(...a)))).catch(() => {}); }, true);
carry(chessGame.hand);
draw.arrows(s => { chessGame.spot = s; });
shell.start(chessGame);
const note = () => { $('levelNote').textContent = coach.LEVELS[$('level').value].note; };
$('level').addEventListener('change', note);
note();
