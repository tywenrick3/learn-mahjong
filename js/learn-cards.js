// learn-cards.js — lesson steps shown with cards, for learn.js.
// A step may carry rows: [{ label, cards, tap }], where null is a card face down,
// and a task with pick (how many to tap), goal(picked), ok and no.

const $ = id => document.getElementById(id);
const cardStage = {
  // game: { key, lessons, ready, scene, card(c, opts), above(step) }
  start(game) {
    this.game = game;
    lake.picker($('light'));
    $('scene').innerHTML = lake.scene(game.scene);
    $('table').addEventListener('click', e => {
      const b = e.target.closest('[data-tap]');
      if (b && !b.disabled) this.tap(Number(b.dataset.tap));
    });
    learn.start({ key: game.key, lessons: game.lessons, ready: game.ready, draw: (step, say) => { Object.assign(this, { step: step || {}, say, picked: [], done: false }); this.render(); } });
  },
  render() {
    const s = this.step, focus = document.activeElement && document.activeElement.dataset.tap;
    $('table').innerHTML = `${this.game.above ? this.game.above(s) : ''}<div class="lc-rows">${(s.rows || []).map(r => `<figure>${r.label ? `<figcaption>${r.label}</figcaption>` : ''}<div class="row">${
      r.cards.map(c => this.game.card(c, { tap: Boolean(r.tap && s.task), off: this.done, more: this.picked.includes(c) ? 'up' : '' })).join('')}</div></figure>`).join('')}</div>`;
    if (focus) { const el = $('table').querySelector(`[data-tap="${focus}"]`); if (el) el.focus({ preventScroll: true }); }
  },
  tap(c) {
    const s = this.step;
    this.picked = this.picked.includes(c) ? this.picked.filter(x => x !== c) : [...this.picked, c];
    sfx.play('lift');
    this.done = this.picked.length === s.pick;
    this.render();
    if (!this.done) return;
    if (s.goal(this.picked)) { sfx.play('place'); this.say.right(s.ok); } else this.say.wrong(typeof s.no === 'function' ? s.no(this.picked) : s.no);
  },
};
