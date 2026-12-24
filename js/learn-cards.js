// learn-cards.js — lesson steps shown with cards, for learn.js.
// A step may carry rows: [{ label, cards, tap, told }], where null is a card face down,
// told lists the cards that the coach marks,
// and a task with pick (how many to tap), goal(picked), ok and no. With look, a
// tapped card only says its name.

const $ = id => document.getElementById(id);
const cardStage = {
  // game: { key, lessons, ready, scene, card(c, opts), above(step), name(c), sounds: [pick up, put down] }
  // Cards are picked by their place, as a hand may hold the same tile twice.
  start(game) {
    this.game = { sounds: ['cardlift', 'card'], ...game };
    lake.picker($('light'));
    $('scene').innerHTML = lake.scene(game.scene);
    $('table').addEventListener('click', e => {
      const b = e.target.closest('[data-tap]');
      if (b && !b.disabled) this.tap(Number(b.dataset.tap));
    });
    learn.start({ key: game.key, lessons: game.lessons, ready: game.ready, further: game.further, draw: (step, say) => { Object.assign(this, { step: step || {}, say, picked: [], done: false }); this.render(); } });
  },
  render() {
    const s = this.step, focus = document.activeElement && document.activeElement.dataset.tap;
    this.places = [];
    $('table').innerHTML = `${this.game.above ? this.game.above(s) : ''}<div class="lc-rows">${(s.rows || []).map(r => `<figure>${r.label ? `<figcaption>${r.label}</figcaption>` : ''}<div class="row">${
      r.cards.map(c => {
        const tap = Boolean(r.tap && (s.task || s.look)), place = tap ? this.places.push(c) - 1 : -1;
        return this.game.card(c, { tap, off: this.done, more: this.picked.includes(place) ? 'up' : r.told && r.told.includes(c) ? 'told' : '' });
      }).join('')}</div></figure>`).join('')}</div>`;
    $('table').querySelectorAll('[data-tap]').forEach((b, i) => { b.dataset.tap = i; });
    if (focus) { const el = $('table').querySelector(`[data-tap="${focus}"]`); if (el) el.focus({ preventScroll: true }); }
  },
  tap(i) {
    const s = this.step, [lift, put] = this.game.sounds;
    sfx.play(lift);
    if (s.look) { this.picked = [i]; this.render(); this.say.hint(this.game.name(this.places[i])); return; }
    this.picked = this.picked.includes(i) ? this.picked.filter(x => x !== i) : [...this.picked, i];
    this.done = this.picked.length === s.pick;
    this.render();
    if (!this.done) return;
    const cards = this.picked.map(k => this.places[k]);
    if (s.goal(cards)) { sfx.play(put); this.say.right(s.ok); } else this.say.wrong(typeof s.no === 'function' ? s.no(cards) : s.no);
  },
};
