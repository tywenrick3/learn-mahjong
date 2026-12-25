// play.js — hanafuda at the table: what you see, tap and hear

const hanafuda = {
  ...talk,
  id: 'hanafuda',
  scene: lake.scene('hill'),
  rules: hana,
  coach: { choose: (v, strong) => strong && v.phase !== 'round' ? brain.rate(v).then(rated => rated[0].a) : coach.choose(v, $('level').value === 'steady' && 'steady') },
  options: () => ({ rounds: Number(shell.pref('rounds')), viewing: shell.pref('viewing') }),
  friendly: 'You each see your own cards, and the table between you. The number of rounds, and moon and cherry viewing, are chosen before you invite them.',
  note: v => `You are playing ${LENGTH[v.rounds]} rounds, ${hana.viewing(v) ? 'with' : 'without'} moon and cherry viewing.`,
  kept: null,   // when the game that has just ended was put away for review.html
  line: null,   // what a turn has done so far, for the words under the table

  reset() { this.held = this.line = this.kept = null; },
  // Keep the last games for review.html
  finished(v) {
    if (!v.log) return;
    const kept = store.get('ts-hanafuda-finished'), list = Array.isArray(kept) ? kept : [];
    this.kept = Date.now();
    store.set('ts-hanafuda-finished', [...list, { when: this.kept, me: v.me, winner: v.winner, scores: v.scores, viewing: hana.viewing(v), log: v.log, ...(shell.duel.net && { friend: shell.them() }) }].slice(-20));
  },
  covering() { return false; },

  along: v => (v.round - 1 + (24 - v.left) / 16) / v.rounds,
  moved(e) { if (e.type === 'lay' || e.type === 'flip') lake.ripple(() => document.querySelector(`.hf-field [data-card="${Number(e.card)}"]`), '#table', 270); },

  // When you win, blossom drifts down over the table
  finale(v) {
    const show = v.winner === v.me ? ending.begin() : null;
    if (!show) return null;
    ending.drift(show, document.querySelector('.dl-table'), 'hf-petal');
    shell.sing(v);
    show.end(1700, 4200);
    return show;
  },

  // Four to one player, four to the table, four to the other, twice over
  gap: 42,
  sample: 'card',
  dealing(v) {
    if (!['play', 'dealt'].includes(v.phase) || v.field.length !== 8 || v.hands.some(h => h.length !== 8) || v.taken.some(t => t.length)) return null;
    const of = row => [...document.querySelectorAll(`#table ${row} .card`)], mine = of('.hf-hand').map(el => ({ el, turn: 'last' })), theirs = of('.hf-back').map(el => ({ el })), table = of('.hf-field').map(el => ({ el, turn: 'now' }));
    const [a, b] = v.dealer === v.me ? [mine, theirs] : [theirs, mine];
    return [0, 4].flatMap(i => [a, table, b].flatMap(l => l.slice(i, i + 4)));
  },

  // ---- drawing ----
  draw(v, ui) {
    this.drawSets(v);
    return talk.draw.call(this, v, ui);
  },
  // The end of a round is as tall as the table was, so that the page does not jump
  height() {
    const box = $('table'), size = `${innerWidth} ${innerHeight}`;
    if (box.querySelector('.hf-hand')) { this.tall = { size, px: box.querySelector('.hf-hand').getBoundingClientRect().bottom - box.querySelector('.hf-side').getBoundingClientRect().top }; store.set('ts-hanafuda-tall', this.tall); }
    else if (!this.tall) this.tall = store.get('ts-hanafuda-tall'); // the page was opened again between rounds
    return this.tall && this.tall.px > 0 && this.tall.size === size ? ` style="min-height:${Math.round(this.tall.px)}px"` : '';
  },
  // Every set, and how far you are
  drawSets(v) {
    const mine = v.taken[v.me], views = hana.viewing(v), open = coach.goals(mine, v.taken[1 - v.me], views), done = hana.sets(mine, views).map(s => s.kind);
    const rows = [['three', 'Three brights, not the rain man', 5, hana.DRY, 3], ['flower', 'Cherry viewing: curtain and cup', 5, [hana.CURTAIN, hana.CUP], 2], ['moon', 'Moon viewing: moon and cup', 5, [hana.MOON, hana.CUP], 2], ['trio', 'Boar, deer, butterflies', 5, hana.TRIO, 3],
      ['poems', 'Three poem ribbons', 5, hana.POEMS, 3], ['blues', 'Three blue ribbons', 5, hana.BLUES, 3], ['animals', 'Five animals', 1, hana.ANIMALS, 5], ['ribbons', 'Five ribbons', 1, hana.RIBBONS, 5], ['plains', 'Ten plain cards', 1, hana.PLAINS, 10]].filter(([kind]) => views || (kind !== 'flower' && kind !== 'moon'));
    $('sets-list').innerHTML = '<li class="head"><span></span><span>You have</span><span>Points</span></li>' + rows.map(([kind, text, pay, cards, need]) => {
      const have = cards.filter(c => mine.includes(c)).length, full = done.includes(kind) || (kind === 'three' && have >= 3), gone = !full && !open.some(g => g.kind === kind);
      return `<li class="${full ? 'done' : gone ? 'gone' : ''}"><span>${text} ${draw.japanese(kind)}</span><span>${Math.min(have, need)} of ${need}</span><span>${pay}</span></li>`;
    }).join('') + '<li class="more">Four brights (<i lang="ja-Latn">shikō</i>) pay 8, or 7 with the rain man (<i lang="ja-Latn">ameshikō</i>), and all five (<i lang="ja-Latn">gokō</i>) pay 10. Each animal, ribbon or plain card beyond the number above adds 1.</li>';
  },

  // ---- tapping: choose a card from your hand, then what it takes ----
  tap(what, v) {
    const c = Number(what);
    if (v.phase === 'pick') { if (v.pending.options.includes(c)) shell.act({ type: 'pick', take: c }); return; }
    if (v.phase !== 'play') return;
    if (this.held !== null && hana.matches(v.field, this.held).includes(c)) { this.put(v, c); return; }
    if (!v.hands[v.me].includes(c)) return;
    if (this.held === c) { const fits = hana.matches(v.field, c); if (fits.length !== 2) { this.put(v); return; } }
    this.held = this.held === c ? null : c;
    sfx.play('cardlift');
    shell.render();
  },
  put(v, take) { const card = this.held, fits = hana.matches(v.field, card); this.held = null; shell.act({ type: 'play', card, take: fits.length === 2 ? take : undefined }); },

  status(v) {
    if (v.phase === 'dealt') return `You were dealt ${this.lucky(hana.dealt(v.hands[v.me]).kind)}. That wins the round at once.`;
    if (v.phase === 'pick') return 'Choose which card it takes.';
    if (v.phase === 'call') {
      const p = hana.payout(v, v.me), why = [p.high && 'for reaching 7', p.dared && 'because they said koi-koi'].filter(Boolean);
      return `${why.length ? `Stopping pays double ${why.join(', and double again ')}. ` : ''}Stop and score, or play on for more?`;
    }
    if (v.phase !== 'play') return '';
    if (this.held === null) return 'Your turn: choose a card.';
    const fits = hana.matches(v.field, this.held).length;
    return !fits ? `Nothing here matches ${draw.name(this.held)}, so it would stay on the table.` : fits === 2 ? 'It matches two cards. Tap the one you want.' : `Your card takes ${fits === 3 ? 'all three' : 'the marked card'}.`;
  },
  actions(v) {
    if (v.phase === 'dealt') return [[`Show it: score ${points(hana.DEALT)}`, () => shell.act({ type: 'show' }), true]];
    if (v.phase === 'call') return [[`Stop: score ${points(hana.payout(v, v.me).points)}`, () => shell.act({ type: 'stop' }), true], ['Koi-koi: play on', () => shell.act({ type: 'koi' })]];
    if (v.phase === 'round') return [['Next round', () => { this.held = null; shell.act({ type: 'ready' }); }, true]];
    if (v.phase !== 'play' || this.held === null) return [];
    const fits = hana.matches(v.field, this.held).length;
    return fits === 2 ? [] : [[fits ? 'Take it' : 'Leave it on the table', () => this.put(v), true]];
  },

  // ---- what happened ----
  told(e, v) {
    const mine = e.seat === v.me, who = mine ? 'You' : shell.them(), s = mine ? '' : 's', ok = c => Number.isInteger(c) && c >= 0 && c < 48;
    switch (e.type) {
      case 'lay': this.line = { put: e.card, took: null, over: null }; return ok(e.card) ? { say: `${who} play${s} ${draw.name(e.card)}.`, sound: 'card', pace: 620 } : null;
      case 'flip': if (this.line) this.line.over = e.card; return ok(e.card) ? { say: mine ? `You turn over ${draw.name(e.card)}.` : this.turn(who, this.line), sound: 'cardturn', pace: 820 } : null;
      case 'take': if (this.line && !mine && Array.isArray(e.cards) && e.cards.every(ok)) { this.line[this.line.over === null ? 'took' : 'last'] = e.cards; return { say: this.turn(who, this.line), sound: 'cardtake', pace: 480 }; } return { sound: 'cardtake', pace: 480 };
      case 'set': return { say: `${who} ${mine ? 'have' : 'has'} a set: ${points(Number(e.points) || 0)}.`, pace: 1100 };
      case 'koi': return { say: `${who} say${s} “koi-koi” and play${s} on.`, sound: 'turn', pace: 1300 };
      case 'show': return { say: `${who} show${s} a hand that wins as it is dealt.`, sound: 'cardtake', pace: 900 };
      case 'end': if (!shell.duel.net) shell.advice = null; return { say: '', pace: 200 };
      case 'ready': return { say: mine ? `Waiting for ${shell.them()}.` : '' };
      case 'deal': this.reset(); return { say: `${who} go${mine ? '' : 'es'} first.`, sound: 'cardshuffle', pace: 500 };
    }
    return null;
  },
  from(card, e, v) { return e.type === 'flip' ? 'deck' : e.type === 'lay' && e.seat !== v.me ? 'them' : e.type === 'deal' ? 'deck' : null; },

  // ---- the coach ----
  intro(v) {
    if (v.phase === 'over') return { title: 'Good game', text: 'Knowing which twelve or so cards matter is most of the game, and that comes with playing.' };
    if (v.phase === 'round') return { title: 'Between rounds', text: v.result && v.result.seat === null ? 'When nobody scores, the same player goes first again.' : 'Whoever scored goes first in the next round, which is a small advantage.' };
    if (v.phase === 'dealt') return { title: 'A hand that wins at once', text: 'All four cards of one month, or four pairs, are worth 6 points as they are dealt. The hand would be hard to play, so the points make up for it. If you both hold one, nobody scores.' };
    if (v.phase === 'call') return { title: 'Stop, or koi-koi?', text: 'Stopping scores what you have. Playing on can earn more, but if they make a set first they score double and you get nothing.' };
    return { title: 'Match the months', text: 'A card takes another of the same month, shown by the number in its corner. Take cards that build toward a set, and try a move yourself first.' };
  },
  study(v) { if (!shell.duel.net && this.asks(v)) brain.rate(v); }, // ready before you ask
  asks: v => ['play', 'pick', 'call'].includes(v.phase),
  hint(v, level) { return this.asks(v) ? brain.rate(v).then(rated => this.advise(v, rated, level)) : null; },
  judge(v, a) { return this.asks(v) && a.type !== 'stop' ? brain.rate(v).then(rated => this.verdict(v, a, rated)) : null; },
  verdict(v, a, rated) {
    const best = rated[0], mine = rated.find(m => m.a.type === a.type && m.a.card === a.card && m.a.take === a.take);
    if (!mine || rated.length < 2 || best.score < .02 || rated[rated.length - 1].score > .98) return null; // no choice, or the game is decided
    const lost = best.score - mine.score, call = v.phase === 'call';
    if (lost < .01) return call && mine !== best ? null : { symbol: '✓', title: call ? 'A good time to play on' : 'Well played', text: this.because(v, mine, rated) };
    if (lost < .025) return null;
    const what = call ? 'Stopping' : upper(draw.name(best.a.card === undefined ? best.a.take : best.a.card));
    return { symbol: lost < .06 ? '?' : '??', title: call ? 'That was a risk' : lost < .06 ? 'There was a better choice' : 'That was costly', text: `${what} would win about ${Math.round(lost * 100)} more games out of 100. ${this.because(v, best, rated)}` };
  },
  result(v, them) {
    const me = v.scores[v.me], other = v.scores[1 - v.me], name = them === 'The computer' ? 'the computer' : them;
    const more = v.log && `<a class="lk-btn" href="review.html${this.kept ? `?game=${this.kept}` : ''}" ${shell.duel.net ? 'target="_blank"' : ''}>Review this game</a>`; // a game begun before games were kept has no log
    return v.winner === null ? { title: 'A tie', text: `${me} each after ${LENGTH[v.rounds]} rounds.`, more } : v.winner === v.me ? { title: 'You win', text: `${me} to ${name}’s ${other} after ${LENGTH[v.rounds]} rounds.`, more } : { title: `${them} wins`, text: `${other} to your ${me} after ${LENGTH[v.rounds]} rounds.`, more };
  },
};
shell.start(hanafuda);
