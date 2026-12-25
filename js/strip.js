// strip.js — on an upright phone, one strip along the bottom of the screen says whose turn
// it is, holds your buttons, and is where the coach talks. The coach's own panel moves into
// it, so there is only ever one coach. When the strip grows, the page slides up by as much,
// so that your hand stays in sight. Everywhere else the coach keeps its place beside the table.
//
// The page marks the row that becomes the strip with class="strip". After drawing, a game calls
//   strip.update({ mine, friend, away, off })
//     mine    it is your turn, and nothing is moving
//     friend  a table with friends: there is no coach, only news of who is there
//     away    the strip is not in use now, as after a game: the coach goes back to its place
//     off     the coach is off: there is no button, unless its panel has news of the game
//     tell    the coach has something a new player needs, so it opens once by itself
//     coach, asked, thinking   for the heron: is there a coach, has it been asked, is it working it out
const strip = (() => {
  const phone = matchMedia('(max-width: 560px)'), $ = s => document.querySelector(s);
  const coach = $('#coach'), home = document.createComment('the coach');
  coach.before(home);
  const button = (cls, label) => Object.assign(document.createElement('button'), { type: 'button', className: cls, textContent: label });
  const ask = button('lk-btn strip-ask', ''), label = document.createElement('span'), shut = button('strip-shut', '');
  ask.append(heron.badge, label);
  const ducks = () => (typeof reactions === 'undefined' ? null : reactions), quick = () => Boolean(ducks() && ducks().on()); // with friends (react.js)
  const slim = () => quick() && !knocked; // only the ducks are needed here: they take the place of the words, and the strip stays as high as it was
  ask.setAttribute('aria-controls', 'coach');
  shut.setAttribute('aria-label', 'Close the coach');
  shut.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>';
  let now = { away: true }, told = false, open = false, knocked = false, read = '', slid = 0, left = 0;

  const question = () => coach.querySelector('[data-do="ask"], [data-do="askCube"], [data-coach="hint"]');
  const further = b => /^(Show me|Narrow it down)$/.test(b.textContent.trim()); // the next step of a hint you have had

  // A word about your last move waits on the button until you have read it. Praise does not
  // wait once there is something to ask, and nothing waits while a discard is offered to you
  const comment = () => {
    const said = coach.querySelector('.verdict, .said'), b = question();
    if (!said || (!open && (read === words(said) || (b && (said.textContent.trim() === '✓' || $('.strip [data-act="pass"]')))))) return null;
    return said;
  };
  const words = said => (said.closest('h2') || said).textContent;

  // Put the coach where it belongs. The table may just have been redrawn, and the strip with it.
  function place(focus = document.activeElement) {
    const row = $('.strip'), used = phone.matches && !now.away && row, d = ducks(), few = used && slim();
    if (used && !few) { if (coach.parentElement !== row) { row.append(coach); if (d) coach.after(d.tray); } }
    else if (coach.previousSibling !== home) { home.after(coach); if (d) coach.after(d.tray); }
    if (used) { if (ask.parentElement !== row) { row.append(shut, ask); if (d) ask.prepend(d.badge); } }
    else if (ask.isConnected) { ask.remove(); shut.remove(); }
    if (few) { if (d.row.parentElement !== row) row.append(d.row); } else if (d && d.row.parentElement !== d.tray) d.tray.prepend(d.row);
    document.body.classList.toggle('has-strip', !!used);
    if (focus && focus !== document.activeElement && focus.isConnected && (focus === ask || focus === shut || coach.contains(focus) || (d && (d.tray.contains(focus) || d.row.contains(focus))))) focus.focus({ preventScroll: true });
    return used;
  }

  function update(next) {
    const was = now;
    now = next;
    if (was.mine && !now.mine) { // you have moved
      read = '';
      open = false;
    }
    if (now.off && coach.hidden && !quick()) open = false;
    if (now.tell && !now.off && !told) told = open = true;
    const knock = !!coach.querySelector('[data-do="letIn"]');
    if (knock && !knocked) open = true; // someone is at the door
    knocked = knock;
    show();
  }

  function show() {
    const row = place();
    heron.update({ coach: now.coach, talking: now.asked && (!row || open), thinking: now.thinking });
    if (!row) { slid = 0; return; }
    const b = question(), said = comment();
    if (open && said) read = words(said);
    row.classList.toggle('talking', !!open && !slim());
    row.classList.toggle('ducking', !!open && slim());
    row.classList.toggle('mine', !!now.mine);
    label.textContent = said && !open ? `${said.matches('.verdict') ? `${said.textContent} ` : ''}Comment`
      : b && open && b.dataset.do === 'askCube' || b && open && further(b) ? b.textContent.trim()
      : b && !further(b) ? 'Hint' : now.off ? 'News' : now.friend ? 'Table' : 'Coach';
    ask.classList.toggle('news', !open && !!said);
    if (quick()) label.textContent = ducks().resting ? 'Sent' : 'React';
    ask.hidden = (coach.hidden && !quick()) || (open && !b);
    ask.setAttribute('aria-expanded', !!open);
    if (now.mine && !(open && slim()) || open && !slim()) requestAnimationFrame(slide); // never while a card is in the air
  }

  // Slide the page so that what is above the strip clears it, and back when it can
  function slide() {
    const row = $('.strip');
    if (!row || !row.contains(ask) || (slim() && !now.mine)) return; // the row of ducks is no taller than the strip
    const most = document.documentElement.scrollHeight - document.documentElement.clientHeight; // the page is shorter once the strip has closed
    const above = $('.strip-over') || row.previousElementSibling, top = above.getBoundingClientRect().bottom;
    const over = Math.ceil(top + row.offsetHeight - document.documentElement.clientHeight), by = over > 0 ? over : slid && Math.abs(scrollY - Math.min(left, most)) < 3 ? -Math.min(slid, -over) : 0;
    if (!by || top < 0) return; // you are reading further down
    const from = scrollY;
    left = Math.max(0, Math.min(most, from + by));
    slid = Math.max(0, slid + left - from);
    scrollTo({ top: left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  ask.addEventListener('click', () => {
    const b = question(), press = b && (open || !further(b) && !comment());
    open = true;
    if (press) b.click();
    show();
  });
  const done = () => { open = false; show(); requestAnimationFrame(slide); }; // closed again, also when you have chosen a duck
  shut.addEventListener('click', () => { done(); ask.focus({ preventScroll: true }); });
  phone.addEventListener('change', show);
  return { update, place, show, done };
})();
