// stage.js — the practice board beside the lessons: place a stone or tap what is asked

(() => {
  const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const list = (t, size) => (t || '').split(' ').filter(Boolean).map(n => go.point(n, size));
  let now = null; // { step, size, board, found, done, say, spot }

  function show({ last = -1, took = [], colour = 1 } = {}) {
    const { step, size, board, found } = now, squares = list(step.square, size);
    const owner = step.land ? go.count(board, [], size).owner : squares.length ? board.map((c, p) => squares.includes(p) ? 1 : 0) : null;
    const el = $('table'), focused = el.contains(document.activeElement) ? document.activeElement.dataset.tap : null;
    const pic = draw.board(board, size, { last, fresh: last >= 0, gone: took.map(p => [p, 3 - colour]), owner, told: now.moved ? [] : list(step.mark, size), found });
    el.innerHTML = `<div class="go-board ${step.play && !now.done ? 'open' : ''} c1" style="--n:${size}">${pic}${step.task ? draw.points(board, size, { can: p => step.play && !board[p] || step.all && !board[p] || step.stone, spot: now.spot }) : ''}</div>`;
    if (focused !== null && el.querySelector(`[data-tap="${focused}"]`)) el.querySelector(`[data-tap="${focused}"]`).focus({ preventScroll: true });
  }

  function put(p, colour) {
    const r = go.put(now.board, p, colour, now.size);
    if (!r) return null;
    now.board = r.board;
    now.moved = true;
    sfx.play(r.took.length ? 'hit' : 'place', { option: 'go' });
    show({ last: p, took: r.took, colour });
    return r;
  }

  function tap(p) {
    const { step, size, board, say } = now, name = go.name(p, size);
    now.spot = p;
    if (now.done) return;
    if (step.all) {
      const all = list(step.all, size);
      if (now.found.includes(p)) return;
      if (!all.includes(p)) return say.hint(step.no);
      now.found.push(p);
      sfx.play('lift', { option: 'go' });
      show();
      const left = all.length - now.found.length;
      if (left) return say.hint(`${left} more.`);
      now.done = true;
      return say.right(step.ok);
    }
    if (step.stone) {
      const at = go.point(step.stone, size), right = board[at] ? go.group(board, at, size).stones : [at];
      if (!right.includes(p)) return say.hint(board[p] === 1 ? 'Those are black stones. Look at the white ones.' : !board[p] ? 'There is no stone there. Tap one of the white ones.' : step.no); // tapping changes nothing, so just look again
      now.done = true;
      now.found = right;
      show();
      return say.right(step.ok);
    }
    if (board[p]) return;
    const right = step.play === 'any' || list(step.play, size).includes(p);
    if (!put(p, 1)) return say.hint(`A stone at ${name} would have no free side.`);
    now.done = true;
    if (right) return say.right(step.ok);
    const back = step.reply && (step.reply[name] || step.reply['*']);
    if (!back) return say.wrong(step.no);
    const turn = now;
    setTimeout(() => { if (turn !== now) return; put(go.point(back, size), 2); say.wrong(step.no); }, calm ? 200 : 550);
  }

  lake.picker($('light'));
  $('scene').innerHTML = lake.scene('isles');
  $('table').addEventListener('click', e => { const b = e.target.closest('[data-tap]'); if (b) tap(Number(b.dataset.tap)); });
  draw.arrows(p => { now.spot = p; });
  document.addEventListener('pointerdown', () => { sfx.wake().then(() => Promise.all(['place', 'hit', 'lift'].map(a => sfx.load(a, 'go')))).catch(() => {}); }, true);
  learn.start({
    key: 'ts-learn-go', lessons: LESSONS,
    draw(step, say) {
      const s = step || LESSONS[LESSONS.length - 1].steps.slice(-1)[0], rows = s.board.split(' '), size = rows.length;
      // on a small screen the answer may be below the fold: bring it up, and keep the board in sight
      const tell = kind => text => { say[kind](text); const b = document.querySelector('.ln-buttons'); if (b.getBoundingClientRect().bottom > innerHeight) b.scrollIntoView({ block: 'end', behavior: calm ? 'auto' : 'smooth' }); };
      now = { step: step || { board: s.board }, size, board: rows.join('').split('').map(c => '.XO'.indexOf(c)), found: [], done: false, moved: false, say: { right: tell('right'), wrong: tell('wrong'), hint: tell('hint') }, spot: Math.floor(size * size / 2) };
      show();
    },
    ready: { title: 'You are ready to play', text: 'Your first game is on the 9x9 board against the computer, with the coach beside you. You will lose some stones, and you can take any move back.', links: [['Play a game', './']] },
  });
})();

lake.early(['engine/katago.wasm?h=09e1271835', 'engine/katago-small.bin.gz?h=f5d32604e3']);
