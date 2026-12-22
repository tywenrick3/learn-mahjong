// drag.js — picking a piece up and carrying it. Tapping is separate: a press that does not
// travel stays an ordinary click on the square.
//
// carry({ ready(), flip(), lift(s), drop(from, to) })
//   lift    the piece on s has left the board; redraw if you like
//   drop    it was let go over a square, or over its own when it left the board

const carry = hand => {
  let now = null;
  const room = () => document.querySelector('#table .ch-board').getBoundingClientRect();
  const hear = e => {
    if (e.type === 'pointerdown') {
      const b = e.target.closest && e.target.closest('#table .ch-points .mine');
      now = b && !e.button && hand.ready() ? { s: Number(b.dataset.tap), x: e.clientX, y: e.clientY, on: false } : null;
      return;
    }
    if (!now) return;
    if (e.type === 'pointermove') {
      if (!now.on) {
        if (Math.hypot(e.clientX - now.x, e.clientY - now.y) < 7) return;
        now.on = true;
        document.body.classList.add('dragging');
        hand.lift(now.s);
      }
      const el = document.querySelector(`#table .ch-piece[data-on="${now.s}"]`), box = room(), one = box.width / 8;
      if (!el) return;
      el.getAnimations().forEach(a => a.cancel());
      el.classList.add('drag');
      el.style.transform = `translate(${e.clientX - box.left - parseFloat(el.style.left) / 100 * box.width - one / 2}px, ${e.clientY - box.top - parseFloat(el.style.top) / 100 * box.height - one / 2}px) scale(1.15)`;
      return;
    }
    const { s, on } = now, box = room(), x = Math.floor((e.clientX - box.left) / box.width * 8), y = Math.floor((e.clientY - box.top) / box.height * 8);
    now = null;
    if (!on) return;
    document.body.classList.remove('dragging');
    hand.drop(s, e.type === 'pointercancel' || x < 0 || y < 0 || x > 7 || y > 7 ? s : hand.flip() ? 63 - y * 8 - x : y * 8 + x);
  };
  for (const e of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) document.addEventListener(e, hear);
};
