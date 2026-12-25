// stage.js — the practice board beside the lessons: move a piece or tap what is asked

(() => {
  const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const list = t => (t || '').split(' ').filter(Boolean).map(board.at);
  let now = null; // { step, p, on, found, held, last, begun, turn, wait, done, say, spot }

  const moves = () => (now.step.play || now.step.line) && !now.done && !now.wait ? now.p.legal() : [];
  const goes = s => [...new Set(moves().filter(m => board.narrow(board.from(m)) === s).map(m => board.narrow(board.to(m))))];

  // Pieces keep their name as they move, and slide to where they went
  function show(slide = true) {
    const { step, on, found, held, last, p } = now, can = held === null ? [] : goes(held), k = p.check() ? board.narrow(p.kings[p.turn > 0 ? 0 : 1]) : -1;
    const pic = draw.view([...on], { last, held, can, found, check: k, told: now.begun ? [] : list(step.mark) });
    draw.swap($('table'), `<div class="ch-board">${pic}${step.task ? draw.points(p.squares(), { spot: now.spot, mine: s => goes(s).length > 0, can: s => can.includes(s) || step.tap || step.all }) : ''}</div>`, slide);
  }
  // What to say to a wrong answer: some have their own reason
  const no = (step, what) => (step.nos && step.nos[what]) || step.no;
  function make(text) {
    const { p, on } = now, m = p.read(text), a = board.narrow(board.from(m)), z = board.narrow(board.to(m)), it = on.get(a), took = on.has(z) || board.kind(m) === board.EP;
    if (board.kind(m) === board.EP) on.delete(z + 8 * p.turn);
    on.delete(a);
    p.make(m);
    on.set(z, { ...it, piece: p.squares()[z] });
    if (board.kind(m) === board.CASTLE) { const [r, q] = z > a ? [z + 1, z - 1] : [z - 2, z + 1]; on.set(q, on.get(r)); on.delete(r); }
    Object.assign(now, { held: null, last: [a, z], begun: true });
    sfx.play(took ? 'hit' : 'place', { option: took ? 'capture' : 'chess' });
    show();
  }

  function move(a, z) {
    const { step, say, p } = now, at = board.square(a) + board.square(z), text = p.read(at) ? at : `${at}q`;
    const [good, answer] = step.line ? step.line.split(' ')[now.turn].split('>') : [], right = good ? good === text : rightMove(step, text), turn = now;
    const later = (m, then) => { now.wait = true; setTimeout(() => { if (turn !== now) return; now.wait = false; make(m); then(); }, calm ? 250 : 650); };
    now.done = !right || !answer;
    make(text);
    if (right && answer) { now.turn++; return later(answer, () => say.hint(step.on)); } // Black plays on, and so do you
    if (right) return say.right(step.ok);
    const back = step.reply && (step.reply[text] || step.reply['*']);
    if (!back || !p.read(back)) return say.wrong(no(step, text));
    later(back, () => say.wrong(no(step, text)));
  }

  function tap(s) {
    const { step, say, found } = now;
    now.spot = s;
    if (now.done) return;
    if (step.all) {
      const all = list(step.all);
      if (found.includes(s)) return;
      if (!all.includes(s)) return say.hint(no(step, board.square(s)));
      found.push(s);
      sfx.play('lift', { option: 'chess' });
      show();
      if (found.length < all.length) return say.hint(`${all.length - found.length} more.`);
      now.done = true;
      return say.right(step.ok);
    }
    if (step.tap) {
      if (s !== board.at(step.tap)) return say.hint(step.no);
      now.done = true;
      found.push(s);
      show();
      return say.right(step.ok);
    }
    if (now.held !== null && now.held !== s && goes(now.held).includes(s)) return move(now.held, s);
    now.held = now.held === s || !goes(s).length ? null : s;
    if (now.held !== null) sfx.play('lift', { option: 'chess', strength: .7 });
    show();
  }

  lake.picker($('light'));
  $('scene').innerHTML = lake.scene('keep');
  $('table').addEventListener('click', e => { const b = e.target.closest('[data-tap]'); if (b) tap(Number(b.dataset.tap)); });
  carry({ ready: () => !now.done && !now.wait && Boolean(now.step.play || now.step.line), flip: () => false, lift(s) { now.held = s; sfx.play('lift', { option: 'chess', strength: .7 }); show(false); },
    drop(a, z) { if (goes(a).includes(z)) return move(a, z); if (a !== z) now.held = null; show(); } });
  draw.arrows(s => { now.spot = s; });
  document.addEventListener('pointerdown', () => { sfx.wake().then(() => Promise.all([['place', 'chess'], ['lift', 'chess'], ['hit', 'capture']].map(a => sfx.load(...a)))).catch(() => {}); }, true);
  learn.start({
    key: 'ts-learn-chess', lessons: LESSONS,
    draw(step, say) {
      const s = step || LESSONS[0].steps[0], p = new board.Position(s.fen);
      const first = p.squares().findIndex(n => n > 0);
      now = { step: step || { fen: s.fen }, p, on: new Map(draw.plain(p.squares())), found: [], held: null, last: list(s.last), turn: 0, wait: false, done: false, say, spot: first < 0 ? 35 : first };
      show(false);
    },
    ready: { title: 'You are ready to play', text: 'Play the computer with the coach beside you. You will lose some pieces, and you can take any move back.', links: [['Play a game', './']] },
    further: { heading: 'After your first games', count: 'Later lesson', ready: { title: 'That is every lesson', text: 'Play a few games and look for one of these ideas in each. The review shows you the moves that mattered most.', links: [['Play a game', './'], ['Review a game', 'review.html']] } },
  });
})();
