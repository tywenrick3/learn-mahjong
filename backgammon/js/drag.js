// drag.js — pick a checker up and carry it. Tapping still works: a press only
// becomes a drag once it has moved a little. The board is left as it is while a
// checker is carried (only the layer above it changes), so touches are not lost.

const drag = (() => {
  let press = null; // { id, i, x, y, carry, targets, at }

  function mount(area, layer, toBoard, rules) { // rules: { targets(i), position(), drop(i, to, at) }
    const move = at => { press.at = at; layer.lastElementChild.setAttribute('transform', `translate(${at.x} ${at.y - 10}) scale(1.12)`); };

    // Safari pays no heed to touch-action on a shape in a drawing: without this, the page scrolls instead
    area.addEventListener('touchmove', e => { if (e.target.closest('.grab')) e.preventDefault(); }, { passive: false });
    area.addEventListener('pointerdown', e => {
      const el = e.target.closest('.grab');
      if (el && !press && !e.button) press = { id: e.pointerId, i: Number(el.dataset.i), x: e.clientX, y: e.clientY };
    });
    window.addEventListener('pointermove', e => {
      if (!press || e.pointerId !== press.id) return;
      if (!press.carry) {
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) return;
        press.targets = rules.targets(press.i);
        press.top = area.querySelector(`[data-top="${press.i}"]`);
        if (!press.targets.length || !press.top) { press = null; return; }
        press.carry = true;
        area.setPointerCapture(e.pointerId);
        document.body.classList.add('dragging');
        press.top.style.opacity = 0;
        layer.innerHTML = board.marks(rules.position(), press.targets)
          + `<g><circle cx="7" cy="16" r="29" fill="#141a2b" opacity=".25"/>${board.checker(true)}</g>`;
        sfx.play('lift');
      }
      move(toBoard(e));
    });
    const end = (e, let_go) => {
      if (!press || e.pointerId !== press.id) return;
      const p = press;
      press = null;
      if (!p.carry) return;
      document.body.classList.remove('dragging');
      const to = board.placeAt(p.at);
      if (let_go && p.targets.includes(to)) { layer.innerHTML = ''; rules.drop(p.i, to, p.at); return; }
      // not a place it can go: it slides back
      const home = board.topOf(rules.position(), p.i), ghost = layer.lastElementChild;
      layer.replaceChildren(ghost);
      const back = () => { if (layer.contains(ghost)) layer.innerHTML = ''; p.top.style.opacity = ''; };
      const go = ghost.animate([{ transform: `translate(${p.at.x}px, ${p.at.y}px)` }, { transform: `translate(${home.x}px, ${home.y}px)` }], { duration: 180, easing: 'ease-out' });
      go.onfinish = go.oncancel = back;
    };
    window.addEventListener('pointerup', e => end(e, true));
    window.addEventListener('pointercancel', e => end(e, false));
  }

  return { mount };
})();
