// play.js — Go at the table: what you see, tap and hear

const plural = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;
const half = n => Number.isInteger(n) ? String(n) : n.toFixed(1);

// A coach that takes this long is still being fetched. It goes on arriving, so asking again later works
const soon = answer => {
  let late;
  return Promise.race([answer, new Promise(done => { late = setTimeout(done, 30000, { failed: true, title: 'The coach is still loading', text: 'It is a big file, and your connection is slow just now. You can keep playing, and ask again in a moment.' }); })]).finally(() => clearTimeout(late));
};

const goGame = {
  id: 'go',
  scene: lake.scene('isles'),
  rules: go,
  friendly: 'You share one board, and take turns placing stones.',
  // The full game, or the capture game (capture.js)
  kind: s => (s ? s.goal : $('kind').value === 'capture') ? 'capture' : '',
  invites: '',   // the kind chosen for a friend, while playing alone stays as it was
  options(friends) {
    const table = friends && shell.friend && shell.friend.t && shell.friend.t.s;
    return (friends ? table ? goGame.kind(table) : goGame.invites : goGame.kind()) ? { size: 7, goal: 'capture' } : undefined;
  },
  chose(now) { this.invites = this.kind(); pickKind(now); },
  left: s => `You left ${s.goal ? 'a capture game' : 'a full game'} after ${plural(Math.ceil(s.moves.length / 2), 'move')}.`,
  hints: v => v.goal ? 3 : 2,
  note: v => v.goal ? `The first to take a stone wins.${shell.duel.hosting && shell.duel.t.old ? ` <strong>${shell.them()} has an older version of this page. Ask them to reload it.</strong>` : ''}` : '',
  held: null,    // on a touch screen the first tap shows the stone, the second places it
  touch: false,
  spot: null,    // where the keyboard is
  fresh: null,   // the move being shown now: { p, took }
  coming: null,  // taken stones on their way to a pile: { seat, n, layer, timer }

  coach: {
    async choose(v, strong) {
      if (v.goal) return capture.choose(v, $('level').value);
      const late = new Promise(done => setTimeout(done, 20000, null)); // on a very slow connection, play on without it
      const look = await Promise.race([kata.read(v).catch(() => null), late]);
      return coach.choose(v, strong, look ? $('level').value : 'first', look);
    },
  },

  // Said while the computer has not answered yet
  slow: () => kata.known.size ? 'The computer is thinking…' : 'The computer is getting ready. The first move can take a little while.',

  reset() { this.held = this.fresh = null; this.land(); },

  // Taken stones slide from the board to the pile of whoever took them. They fly in a
  // layer of their own, so the table can be redrawn meanwhile.
  FLY: 400,
  gap: n => Math.min(50, 350 / n),
  along: v => v.moves.length / (v.goal ? 26 : 60),
  // Where a stone lies on the screen
  box(p, size) {
    const b = $('table').querySelector('.go-board').getBoundingClientRect(), unit = b.width / draw.width(size), d = unit * 9.6;
    return { left: b.left + (draw.EDGE + p % size * 10) * unit - d / 2, top: b.top + (draw.EDGE + Math.floor(p / size) * 10) * unit - d / 2, width: d, height: d, round: true };
  },
  moved(e, v) {
    if (e.type !== 'play' || !v.board[e.p]) return;
    lake.ripple(() => this.box(e.p, v.size), '#table', 60);
    if (!this.coming) return;
    const pile = $('table').querySelectorAll('.go-disc.coming');
    if (!pile.length) { this.land(); return; }
    const n = e.took.length, layer = document.createElement('div');
    layer.className = 'go-air';
    layer.setAttribute('aria-hidden', 'true');
    document.querySelector('.dl-table').append(layer);
    const t = layer.getBoundingClientRect(); // what it lies on differs on a phone held sideways
    e.took.forEach((p, i) => {
      const el = document.createElement('i'), to = pile[Math.min(i, pile.length - 1)].getBoundingClientRect(), delay = 140 + i * this.gap(n);
      const s = this.box(p, v.size), d = s.width, x = s.left - t.left, y = s.top - t.top;
      el.className = `go-disc c${3 - go.colourOf(v, e.seat)}`;
      el.style.cssText = `left:${x}px;top:${y}px;width:${d}px;height:${d}px;border-width:${d * .057}px`;
      el.animate([{ transform: 'none' }, { transform: `translate(${to.left + to.width / 2 - t.left - x - d / 2}px, ${to.top + to.height / 2 - t.top - y - d / 2}px) scale(${to.width / d})` }], { duration: this.FLY, delay, fill: 'both', easing: 'cubic-bezier(.45, .05, .25, 1)' });
      layer.append(el);
      if (i < 8) sfx.play('place', { option: 'go', strength: .3, after: (delay + this.FLY * .9) / 1000 });
    });
    Object.assign(this.coming, { layer, timer: setTimeout(() => this.land(), 140 + (n - 1) * this.gap(n) + this.FLY) });
  },
  // The board is counted from one side to the other. If you win, the water moves around your stones
  finale(v) {
    const won = v.winner === v.me, counted = v.result.why === 'count', show = counted || won ? ending.begin() : null;
    if (!show) return null;
    const { size } = v, at = p => $('table').querySelector(`.go-board svg [data-p="${p}"]:not(.go-dead)`), SWEEP = 1500;
    let done = 0;
    if (counted) {
      const { owner } = go.count(v.board, v.dead, size), tally = [0, 0, 0], when = p => 200 + (p % size + Math.floor(p / size) / size) / size * SWEEP;
      const say = c => { const el = $('table').querySelector(`.go-tally.c${c}`); if (el) el.textContent = plural(tally[c], 'point'); };
      [1, 2].forEach(say);
      owner.forEach((c, p) => {
        if (!c) return;
        const stands = v.board[p] === c;
        show.move(at(p), stands ? [{ transform: 'none' }, { transform: 'scale(1.12)' }, { transform: 'none' }] : [{ transform: 'scale(0)' }, { transform: 'scale(1.5)', offset: .6 }, { transform: 'none' }], { duration: 260, delay: when(p), easing: 'ease-out' });
        show.at(when(p) + 90, () => { tally[c]++; say(c); });
      });
      for (let x = 0; x < size; x++) show.at(200 + (x + .5) / size * SWEEP, () => sfx.play('lift', { option: 'go', strength: .45 }));
      done = 200 + SWEEP + 350;
    }
    show.at(done, () => shell.sing(v));
    if (won) {
      const mine = go.colourOf(v, v.me);
      show.at(done, () => v.board.forEach((c, p) => { if (c === mine && !v.dead.includes(p)) lake.ripple(() => this.box(p, size), '#table', (p % size + Math.floor(p / size)) * 45); }));
    }
    show.end(done + (won ? 1500 : 500));
    return show;
  },
  land() {
    if (!this.coming) return;
    clearTimeout(this.coming.timer);
    if (this.coming.layer) this.coming.layer.remove();
    this.coming = null;
    document.querySelectorAll('.go-disc.coming').forEach(el => el.classList.remove('coming'));
  },

  // Keep the last games for review.html
  finished(v) {
    this.kept = null;
    if (v.moves.length < 2 || v.goal) return; // the review measures points, and the capture game has none
    const kept = store.get('ts-go-finished'), list = Array.isArray(kept) ? kept : [];
    this.kept = Date.now();
    store.set('ts-go-finished', [...list, { when: this.kept, size: v.size, black: v.black, me: v.me, moves: v.moves, dead: v.dead, result: v.result, ...(shell.duel.net && { friend: shell.them() }) }].slice(-20));
  },
  lost: s => s.moves.length ? `You have played ${plural(Math.ceil(s.moves.length / 2), 'move')}. This game will be lost.` : 'This game will be lost.',

  // ---- drawing ----
  draw(v, ui) {
    const { size } = v, me = go.colourOf(v, v.me), mine = ui.ready(), look = v.goal ? null : kata.have(v.moves, size), alone = !ui.duel.net && !ui.hold;
    document.body.classList.toggle('go-capture', Boolean(v.goal));
    if (!mine || v.phase !== 'play' || (this.held !== null && v.board[this.held])) this.held = null;
    const last = v.moves.length ? v.moves[v.moves.length - 1] : -1, f = this.fresh;
    const counted = v.result && v.result.why === 'count' || (v.phase === 'count' && v.suggested) ? go.count(v.board, v.dead, size).owner : null;
    const land = alone && ui.pref('land') && v.phase === 'play' && look ? look.own.map((o, p) => o > .55 ? 1 : o < -.55 ? 2 : 0) : null;
    const pic = draw.board(v.board, size, { last, fresh: Boolean(f), held: this.held, heldColour: me, dead: v.dead, owner: counted || land, told: ui.told });
    this.fresh = null;
    if (this.spot === null || this.spot >= size * size) this.spot = Math.floor(size * size / 2);
    const can = p => v.phase === 'play' ? !v.board[p] && !v.shut.includes(p) : v.phase === 'count' && v.board[p];
    const who = seat => {
      const c = go.colourOf(v, seat), n = v.took[seat], pile = Math.min(n, 14), here = this.coming && this.coming.seat === seat ? Math.min(n - this.coming.n, 13) : pile;
      return `<div data-duck="${seat}" class="go-who ${seat === v.me ? 'me' : ''} ${v.waiting.includes(seat) && v.phase === 'play' ? 'on' : ''}"><strong><i class="go-disc c${c}"></i>${seat === v.me ? 'You' : ui.label()}</strong><span class="go-tally c${c}">${v.result && v.result.points ? `${plural(v.result.points[c - 1], 'point')}${c === 2 ? `, plus ${half(go.KOMI)}` : ''}` : v.goal ? c === 1 ? 'Black, plays first' : 'White' : c === 1 ? 'Black, plays first' : `White, ${half(go.KOMI)} points<span class="why"> for going second</span>`}</span>
        <span class="go-pile">${n ? `${Array.from({ length: pile }, (_, i) => `<i class="go-disc c${3 - c} ${i < here ? '' : 'coming'}"></i>`).join('')}<small>${n} taken</small>` : ''}</span></div>`;
    };
    return `<div class="go-room">${who(1 - v.me)}<div class="go-board ${mine && v.phase === 'play' ? 'open' : ''} c${me}" style="--n:${size}">${pic}${draw.points(v.board, size, { can, dead: v.dead, spot: this.spot })}</div>${who(v.me)}</div>`;
  },

  tap(what, v) {
    const p = Number(what);
    this.spot = p;
    if (v.phase === 'count') { if (v.suggested && v.board[p]) { sfx.play('lift', { option: 'go' }); shell.act({ type: 'mark', p }); } return; }
    if (v.phase !== 'play') return;
    if (v.board[p]) { this.held = null; shell.said = 'There is already a stone there.'; shell.render(); return; }
    if (v.shut.includes(p)) {
      this.held = null;
      shell.said = v.again.includes(p) ? `${go.name(p, v.size)} would repeat the board from a moment ago. Play somewhere else first.` : `A stone at ${go.name(p, v.size)} would have no free side.`;
      shell.render();
      return;
    }
    if (this.touch && this.held !== p) { this.held = p; shell.render(); return; }
    this.place(p);
  },
  place(p) { this.held = null; shell.act({ type: 'play', p }); },

  status(v) {
    if (v.phase === 'count') return v.suggested ? `${v.dead.length ? 'Faded stones count as captured.' : 'No stones count as captured.'} Tap a group to change it.` : 'Working out which stones are captured…';
    if (v.phase !== 'play') return '';
    if (this.held !== null) return `Tap ${go.name(this.held, v.size)} again to place your stone.`;
    return v.moves.length > (v.resumed || 0) && v.moves[v.moves.length - 1] < 0 ? 'Pass too if nothing is left to gain, and the board is counted.' : 'Your turn.';
  },
  actions(v) {
    if (v.phase === 'count') return [['Count the board', () => shell.act({ type: 'agree' }), true, !v.suggested], ['Keep playing', () => shell.act({ type: 'resume' })]];
    if (v.phase !== 'play') return [];
    const l = v.goal ? [] : [['Pass', () => { this.held = null; shell.act({ type: 'pass' }); }]];
    if (!shell.duel.net) l.push(['Take back', () => { this.reset(); shell.rewind(go.back(shell.duel.t.s, 2)); }, false, v.moves.length < 2]);
    if (this.held !== null) l.unshift(['Place it', () => this.place(this.held), true]);
    return l;
  },

  standing() { return [['Give up', () => shell.giveUp(), false, false, true]]; }, // beside the board where there is room, see controls.css

  // ---- what happened ----
  told(e, v) {
    const mine = e.seat === v.me, who = mine ? 'You' : shell.them(), s = mine ? '' : 's', spot = p => Number.isInteger(p) && p >= 0 && p < v.board.length;
    switch (e.type) {
      case 'play': {
        if (!spot(e.p) || !Array.isArray(e.took) || !e.took.every(spot)) return null;
        this.fresh = { p: e.p, took: e.took };
        if (!mine) this.spot = this.spot ?? e.p;
        const n = e.took.length;
        this.land();
        if (n && !calm && !document.hidden) this.coming = { seat: e.seat, n };
        return { say: `${who} play${s} ${go.name(e.p, v.size)}${n ? ` and take${s} ${coach.count(n)}` : ''}.`, sound: n ? 'hit' : 'place', clip: 'go', pace: n ? 560 + (n - 1) * this.gap(n) : 260 };
      }
      case 'pass': return { say: `${who} pass${mine ? '' : 'es'}.`, sound: 'lift', clip: 'go', pace: 400 };
      case 'suggest': return { say: 'You have both passed.', pace: 200 };
      case 'mark': return { say: mine ? '' : `${who} changed a group.` };
      case 'agree': return { say: mine ? `Waiting for ${shell.them()} to agree.` : shell.duel.net ? `${who} agrees with this count.` : '' };
      case 'resume': return { say: `${who} want${s} to keep playing.`, pace: 300 };
      case 'resign': return { say: `${who} give${s} up.` };
      case 'end': return { say: '' };
      case 'deal': this.reset(); return { say: v.black === v.me ? 'A new game. You have black.' : `A new game. ${shell.them()} has black.`, pace: 400 };
    }
    return null;
  },
  from: () => null,

  // Think ahead while the person looks at the board
  study(v) {
    if (v.goal) return;
    if (v.phase === 'count' && !v.suggested && shell.duel.net) { // friends: KataGo offers a first answer, and they decide
      const offer = look => { if (shell.shown.phase === 'count' && !shell.shown.suggested) shell.duel.act({ type: 'suggest', dead: look ? coach.dead(v.board, look.own, v.size) : [] }); };
      kata.look(v.moves, v.size).then(offer, () => offer(null));
    } else if (!shell.duel.net) kata.read(v).then(() => { if (shell.shown === v && shell.pref('land')) shell.render(); }, () => { if (shell.shown === v) shell.render(); });
  },

  // ---- the coach ----
  intro(v) {
    if (v.goal) return v.phase === 'over' ? { title: 'Good game', text: v.result.why === 'capture' ? 'A group is lost when its last free side is filled. Look at how the last few moves closed in.' : 'The game has ended.' }
      : v.moves.length < 2 ? { title: 'Take a stone to win', text: 'The first to take anything wins. Leave their stones short of free sides, and give your own plenty. Ask me whenever you are unsure.' }
      : { title: 'Your move', text: 'Before you play, look for groups with one or two free sides, yours and theirs.' };
    if (kata.broken) return { title: 'The coach cannot start here', text: 'This browser cannot run it. You can still play, and the computer will play like a beginner.' };
    if (v.phase === 'over') return { title: 'Good game', text: 'Look at the squares: each one is a point that somebody surrounded.' };
    if (v.phase === 'count') return { title: 'Counting', text: 'Each side scores its stones on the board and the empty points only it surrounds. Stones that could not avoid capture are taken off first.' };
    if (v.moves.length < 2) return { title: 'Hold more of the board', text: 'You score your stones and the points they surround. A group is taken when it has no free side left. Ask me whenever you are unsure.' };
    return { title: 'Your move', text: 'Before you play, check whether any group, yours or theirs, is running out of free sides.' };
  },
  asks: v => v.phase === 'play' && (Boolean(v.goal) || !kata.broken),
  // The capture game's coach answers at once. It reads each position only once
  seen(v) { if (this.readFor !== v) { this.readFor = v; this.reading = capture.read(v); } return this.reading; },
  news(v) { return kata.broken && !v.goal ? this.intro(v) : null; },
  hint: (v, lv) => v.goal ? capture.hint(v, lv, goGame.seen(v)) : soon(kata.read(v).then(look => kata.stakes(v, look).then(more => coach.hint(v, look, lv, more)), () => ({ failed: true, title: 'The coach has stopped', text: 'It did not load. Check your connection, then ask again in a moment.' }))),
  judge(v, a) {
    if (a.type !== 'play' && a.type !== 'pass') return null;
    if (v.goal) return capture.judge(v, a, this.seen(v));
    return Promise.all([kata.read(v), kata.look([...v.moves, a.type === 'pass' ? -1 : a.p], v.size)]).then(([before, after]) => coach.judge(v, a, before, after), () => null);
  },
  winner: v => v.result.winner,
  result(v, them) {
    const r = v.result, won = r.winner === v.me;
    if (v.goal) {
      const more = won && !shell.duel.net ? '<button type="button" class="lk-btn" data-do="fullGame">Try the full game</button>' : '', whose = go.colourOf(v, 1 - r.winner) === 1 ? 'black' : 'white', last = v.moves.length ? v.moves[v.moves.length - 1] : -1;
      const text = r.why === 'resign' ? won ? `${them} gave up.` : 'You gave up this game.' : r.why === 'stuck' ? `${won ? `${them} has` : 'You have'} nowhere left to play.`
        : `${won ? 'You' : them} took ${r.by === 1 ? `the ${whose} stone` : `${coach.count(r.by, `${whose} stone`)}`} at ${go.name(r.took[0], v.size)} by playing ${go.name(last, v.size)}.`;
      return { title: won ? 'You win' : `${them} wins`, more, text };
    }
    const more = v.moves.length < 2 ? '' : `<a class="lk-btn" href="review.html${this.kept ? `?game=${this.kept}` : ''}" ${shell.duel.net ? 'target="_blank"' : ''}>Review this game</a>`;
    const title = won ? 'You win' : `${them} wins`;
    if (r.why === 'resign') return { title, more, text: won ? `${them} gave up.` : 'You gave up this game.' };
    const [black, white] = r.points, mineBlack = v.black === v.me, my = mineBlack ? black : white, their = mineBlack ? white : black, extra = `${half(go.KOMI)} for going second`;
    return { title: `${title} by ${half(r.by)}`, more, text: mineBlack ? `You hold ${plural(my, 'point')}. ${them} holds ${their}, plus ${extra}.` : `You hold ${plural(my, 'point')}, plus ${extra}. ${them} holds ${their}.` };
  },
};

shell.giveUp = async function () {
  if (!this.duel.playing || this.shown.phase === 'over') return;
  if (await lake.ask({ title: 'Give up this game?', text: `${this.them()} will win it.${this.duel.net || this.shown.goal || this.shown.moves.length < 2 ? '' : ' You can still review it afterwards.'}`, yes: 'Give up', no: 'Keep playing' })) this.duel.act({ type: 'resign' });
};
function pickKind(kind) { $('kind').value = kind || 'full'; $('kind').dispatchEvent(new Event('change', { bubbles: true })); }
// After a capture game: the full game, or the one you left half way
shell.fullGame = function () { pickKind(''); const old = this.saved(); this.solo(!(old && old.n)); };

document.addEventListener('pointerdown', e => {
  goGame.touch = e.pointerType === 'touch';
  sfx.wake().then(() => Promise.all(['place', 'hit', 'lift'].map(a => sfx.load(a, 'go')))).catch(() => {});
}, true);
document.addEventListener('keydown', () => { goGame.touch = false; });
draw.arrows(p => { goGame.spot = p; });
// A link straight to the capture game, from the lessons
if (new URLSearchParams(location.search).get('play') === 'capture') {
  store.set('ts-go-prefs', { ...store.get('ts-go-prefs'), kind: 'capture' });
  history.replaceState(null, '', location.pathname);
}
shell.start(goGame);
