// play.js — hanafuda at the table: what you see, tap and hear

const points = n => `${n} ${n === 1 ? 'point' : 'points'}`;
const list = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
const lower = kind => { const n = draw.SETS[kind] || ''; return n.charAt(0).toLowerCase() + n.slice(1); };
const upper = s => s.charAt(0).toUpperCase() + s.slice(1);

const hanafuda = {
  id: 'hanafuda',
  scene: lake.scene('hill'),
  rules: hana,
  coach,
  held: null,   // the card from your hand that you are about to play

  reset() { this.held = null; },
  covering() { return false; },

  along: v => (v.round - 1 + (24 - v.left) / 16) / v.rounds,
  moved(e) { if (e.type === 'lay' || e.type === 'flip') lake.ripple(() => document.querySelector(`.hf-field [data-card="${Number(e.card)}"]`), '#table', 270); },

  // When you win, blossom drifts down over the table
  finale(v) {
    const show = v.winner === v.me ? ending.begin() : null;
    if (!show) return null;
    const sheet = ending.sheet(show, document.querySelector('.dl-table')), { width, height } = sheet.getBoundingClientRect(), n = Math.round(Math.min(26, 10 + width / 50)), any = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < n; i++) {
      const el = document.createElement('i'), size = any(13, 22), x = (i + Math.random()) / n * width, drift = any(30, 110), turn = any(-180, 180), sway = any(14, 34);
      el.className = 'hf-petal';
      el.style.cssText = `left:${x - drift / 2}px;width:${size}px;height:${size}px`;
      sheet.append(el);
      const down = q => `translate(${drift * q + Math.sin(q * 9) * sway}px, ${-30 + (height + 60) * q}px) rotate(${turn + 260 * q}deg) scaleX(${.7 + .3 * Math.cos(q * 11)})`;
      show.move(el, Array.from({ length: 13 }, (_, k) => ({ transform: down(k / 12) })), { duration: any(2300, 3300), delay: any(0, 900), fill: 'both' });
    }
    shell.sing(v);
    show.end(1700, 4200);
    return show;
  },

  // Four to one player, four to the table, four to the other, twice over
  gap: 42,
  sample: 'card',
  dealing(v) {
    if (v.phase !== 'play' || v.field.length !== 8 || v.hands.some(h => h.length !== 8) || v.taken.some(t => t.length)) return null;
    const of = row => [...document.querySelectorAll(`#table ${row} .card`)], mine = of('.hf-hand').map(el => ({ el, turn: 'last' })), theirs = of('.hf-back').map(el => ({ el })), table = of('.hf-field').map(el => ({ el, turn: 'now' }));
    const [a, b] = v.dealer === v.me ? [mine, theirs] : [theirs, mine];
    return [0, 4].flatMap(i => [a, table, b].flatMap(l => l.slice(i, i + 4)));
  },

  // ---- drawing ----
  draw(v, ui) {
    this.drawSets(v);
    if (v.result && (v.phase === 'round' || v.phase === 'over')) return this.drawEnd(v, ui);
    const me = v.me, them = 1 - me, mine = ui.ready(), pick = v.phase === 'pick' && mine ? v.pending.options : null;
    if (this.held !== null && !v.hands[me].includes(this.held)) this.held = null;
    const fits = pick || (this.held !== null ? hana.matches(v.field, this.held) : []);
    const taken = seat => ['b', 'a', 'r', 'p'].map(k => [k, v.taken[seat].filter(c => hana.kind(c) === k)]).filter(([, l]) => l.length).map(([k, l]) => `<div class="${k}">${l.map(c => draw.card(c)).join('')}</div>`).join('');
    const side = (seat, name) => `<div class="hf-side"><div class="hf-who">${name}<b>${v.scores[seat]}</b>${v.koi[seat] ? '<small>said koi-koi</small>' : v.best[seat] ? `<small>${points(v.best[seat])} so far</small>` : seat === v.dealer ? '<small>went first</small>' : ''}${seat === them ? `<div class="hf-back" data-place="them">${v.hands[them].map(() => draw.card(null)).join('')}</div>` : ''}</div><div class="hf-taken" data-place="taken${seat}">${taken(seat)}</div></div>`;
    const canPlay = v.phase === 'play' && mine;
    return `${side(them, ui.label())}
      <div class="hf-mid"><div class="hf-deck" data-place="deck">${v.left ? draw.card(null) : ''}<div>${v.left} left</div></div>
        <div class="hf-field">${v.field.map(c => draw.card(c, { tap: fits.includes(c), more: `${fits.includes(c) ? 'match' : ''} ${ui.told.includes(c) ? 'told' : ''}` })).join('')}</div></div>
      ${side(me, 'You')}
      <div class="row mid hf-hand" data-place="me">${v.hands[me].map(c => draw.card(c, { tap: true, off: mine && !canPlay, more: `${this.held === c ? 'up' : ''} ${ui.told.includes(c) ? 'told' : ''}` })).join('')}</div>`;
  },
  drawEnd(v, ui) {
    const r = v.result, won = r.seat === v.me, who = won ? 'You score' : `${ui.them()} scores`;
    if (r.seat === null) return '<div class="hf-end"><h2>Nobody scores</h2><p>The cards ran out before anyone stopped with a set.</p></div>';
    const why = [r.high && 'doubled for reaching 7', r.dared && `doubled because ${won ? 'they' : 'you'} had said koi-koi`].filter(Boolean);
    return `<div class="hf-end"><h2>${who} ${r.points}</h2><ul>${r.items.map(i => `<li><span>${draw.SETS[i.kind] || ''}, ${points(i.points)}</span><span class="row">${i.cards.map(c => draw.card(c, { still: true })).join('')}</span></li>`).join('')}</ul>
      ${why.length ? `<p>${points(r.base)}, ${list(why)}.</p>` : ''}<p>You ${v.scores[v.me]}, ${ui.them() === 'The computer' ? 'the computer' : ui.them()} ${v.scores[1 - v.me]}, after round ${v.round} of ${v.rounds}.</p></div>`;
  },
  // Every set, and how far you are
  drawSets(v) {
    const mine = v.taken[v.me], open = coach.goals(mine, v.taken[1 - v.me]), done = hana.sets(mine).map(s => s.kind);
    const rows = [['three', 'Three brights, not the rain man', 5, hana.DRY, 3], ['flower', 'Cherry viewing: curtain and cup', 5, [hana.CURTAIN, hana.CUP], 2], ['moon', 'Moon viewing: moon and cup', 5, [hana.MOON, hana.CUP], 2], ['trio', 'Boar, deer, butterflies', 5, hana.TRIO, 3],
      ['poems', 'Three poem ribbons', 5, hana.POEMS, 3], ['blues', 'Three blue ribbons', 5, hana.BLUES, 3], ['animals', 'Five animals', 1, hana.ANIMALS, 5], ['ribbons', 'Five ribbons', 1, hana.RIBBONS, 5], ['plains', 'Ten plain cards', 1, hana.PLAINS, 10]];
    $('sets-list').innerHTML = '<li class="head"><span></span><span>You have</span><span>Points</span></li>' + rows.map(([kind, text, pay, cards, need]) => {
      const have = cards.filter(c => mine.includes(c)).length, full = done.includes(kind) || (kind === 'three' && have >= 3), gone = !full && !open.some(g => g.kind === kind);
      return `<li class="${full ? 'done' : gone ? 'gone' : ''}"><span>${text}</span><span>${Math.min(have, need)} of ${need}</span><span>${pay}</span></li>`;
    }).join('');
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
    if (v.phase === 'pick') return `You turned over ${draw.name(v.pending.card)}. Choose which card it takes.`;
    if (v.phase === 'call') {
      const p = hana.payout(v, v.me), why = [p.high && 'for reaching 7', p.dared && 'because they said koi-koi'].filter(Boolean);
      return `${why.length ? `Stopping pays double ${why.join(', and double again ')}. ` : ''}Stop and score, or play on for more?`;
    }
    if (v.phase !== 'play') return '';
    if (this.held === null) return 'Your turn: choose a card.';
    const fits = hana.matches(v.field, this.held).length;
    return !fits ? `Nothing here matches ${draw.name(this.held)}, so it would stay on the table.` : fits === 2 ? 'It matches two cards. Tap the one you want.' : `It takes ${fits === 3 ? 'all three' : 'the marked card'}.`;
  },
  actions(v) {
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
      case 'lay': return ok(e.card) ? { say: `${who} play${s} ${draw.name(e.card)}.`, sound: 'card', pace: 620 } : null;
      case 'flip': return ok(e.card) ? { say: `${who} turn${s} over ${draw.name(e.card)}.`, sound: 'cardturn', pace: 820 } : null;
      case 'take': return { sound: 'cardtake', pace: 480 };
      case 'set': return { say: `${who} ${mine ? 'have' : 'has'} a set: ${points(Number(e.points) || 0)}.`, pace: 1100 };
      case 'koi': return { say: `${who} say${s} “koi-koi” and play${s} on.`, sound: 'turn', pace: 1300 };
      case 'end': return { say: '', pace: 200 };
      case 'ready': return { say: mine ? `Waiting for ${shell.them()}.` : '' };
      case 'deal': this.reset(); return { say: `${who} go${mine ? '' : 'es'} first.`, sound: 'cardshuffle', pace: 500 };
    }
    return null;
  },
  from(card, e, v) { return e.type === 'flip' ? 'deck' : e.type === 'lay' && e.seat !== v.me ? 'them' : e.type === 'deal' ? 'deck' : null; },

  // ---- the coach ----
  intro(v) {
    if (v.phase === 'over') return { title: 'Good game', text: 'Knowing which twelve or so cards matter is most of the game, and that comes with playing.' };
    if (v.phase === 'round') return { title: 'Between rounds', text: 'Whoever scored goes first in the next round, which is a small advantage.' };
    if (v.phase === 'call') return { title: 'Stop, or koi-koi?', text: 'Stopping scores what you have. Playing on can earn more, but if they make a set first they score double and you get nothing.' };
    return { title: 'Match the months', text: 'A card takes another of the same month, shown by the number in its corner. Take cards that build toward a set, and try a move yourself first.' };
  },
  near(v, took) { // the set these cards help most with
    const mine = v.taken[v.me], after = coach.goals([...mine, ...took], v.taken[1 - v.me]).filter(g => took.some(c => g.cards.includes(c)));
    return after.sort((a, b) => a.missing - b.missing || b.points - a.points)[0];
  },
  why(v, p) {
    if (!p.took.length) return `Nothing you hold is worth more on the table just now, and ${draw.name(p.card)} gives them the least to work with.`;
    const best = [...p.took].sort((a, b) => 'barp'.indexOf(hana.kind(a)) - 'barp'.indexOf(hana.kind(b)))[0], g = this.near(v, p.took), missing = g ? g.missing : 9;
    const aim = !g ? '' : missing === 0 ? ` That completes a set: ${lower(g.kind)}.` : missing <= 3 && g.points > 1 ? ` It leaves you ${missing} away from ${lower(g.kind)}.` : '';
    return `It takes ${draw.name(best)}.${aim}${p.blocks > .4 ? ' It also keeps that card from them.' : ''}`;
  },
  hint(v, level) {
    if (v.phase === 'play') {
      const p = coach.plays(v)[0], g = p.took.length ? this.near(v, p.took) : null;
      if (level === 1) return { title: 'What to look for', text: !p.took.length ? 'Nothing here is worth taking for its own sake. Which card can you leave on the table without helping them?' : p.blocks > p.gain ? 'There is a card on the table that they want more than you do. Can you take it first?' : g && g.points > 1 ? `One of the cards on the table helps with ${lower(g.kind)}. Can you match its month?` : 'Look for the most valuable card on the table, then check your hand for its month.' };
      return { title: `Play ${draw.name(p.card)}`, text: this.why(v, p), cards: [p.card, ...p.took.filter(c => c !== p.card)] };
    }
    if (v.phase === 'pick') { const p = coach.picks(v)[0]; return level === 1 ? { title: 'What to look for', text: 'Which of the two belongs to a set you could still finish, or one they are close to?' } : { title: `Take ${draw.name(p.take)}`, text: 'It does more for your sets, or against theirs.', cards: [p.take] }; }
    if (v.phase === 'call') {
      const c = coach.call(v);
      if (level === 1) return { title: 'What to weigh', text: `You have ${c.left} ${c.left === 1 ? 'card' : 'cards'} left to play. Look at what they have taken: how close are they to a set of their own?` };
      return c.on ? { title: 'Play on', text: 'You are one card from another set, they are not close to one, and there are turns enough left.' } : { title: 'Stop here', text: c.points >= 7 ? 'Seven or more is doubled already. There is little left to gain by risking it.' : c.danger ? 'They are one card from a set of their own, and it would count double.' : c.left < 4 ? 'There are few turns left to build anything more.' : 'Nothing else of yours is close enough to be worth the risk.' };
    }
    return null;
  },
  judge(v, a) {
    if (a.type === 'play') {
      const all = coach.plays(v), best = all[0], mine = all.find(p => p.card === a.card && p.take === a.take), lost = mine ? best.worth - mine.worth : 0;
      if (!mine || all.length < 2) return null;
      if (lost < .12) return { symbol: '✓', title: 'Well played', text: this.why(v, mine) };
      if (lost < .8) return null;
      return { symbol: '?', title: 'There was more on offer', text: `${upper(draw.name(best.card))} was stronger. ${this.why(v, best)}` };
    }
    if (a.type === 'stop' || a.type === 'koi') {
      const c = coach.call(v);
      if (a.type === 'koi' && !c.on && c.danger) return { symbol: '?', title: 'A brave call', text: 'They are one card from a set, and it now counts double. Watch what they need.' };
    }
    return null;
  },
  result(v, them) {
    const me = v.scores[v.me], other = v.scores[1 - v.me], name = them === 'The computer' ? 'the computer' : them;
    return v.winner === null ? { title: 'A tie', text: `${me} each after six rounds.` } : v.winner === v.me ? { title: 'You win', text: `${me} to ${name}’s ${other} after six rounds.` } : { title: `${them} wins`, text: `${other} to your ${me} after six rounds.` };
  },
};
shell.start(hanafuda);
