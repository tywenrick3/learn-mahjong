// play.js — hanafuda at the table: what you see, tap and hear

const points = n => `${n} ${n === 1 ? 'point' : 'points'}`;
const list = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
const lower = kind => { const n = draw.SETS[kind] || ''; return n.charAt(0).toLowerCase() + n.slice(1); };
const aimed = kind => ({ animals: 'five animals', ribbons: 'five ribbons', plains: 'ten plain cards' }[kind] || lower(kind));
const LENGTH = { 3: 'three', 6: 'six', 12: 'twelve' };
const upper = s => s.charAt(0).toUpperCase() + s.slice(1);

const hanafuda = {
  id: 'hanafuda',
  scene: lake.scene('hill'),
  rules: hana,
  coach: { choose: (v, strong) => strong && v.phase !== 'round' ? brain.rate(v).then(rated => rated[0].a) : coach.choose(v, false) },
  options: () => ({ rounds: Number(shell.pref('rounds')), viewing: shell.pref('viewing') }),
  friendly: 'You each see your own cards, and the table between you. The number of rounds, and moon and cherry viewing, are chosen before you invite them.',
  note: v => `You are playing ${LENGTH[v.rounds]} rounds, ${hana.viewing(v) ? 'with' : 'without'} moon and cherry viewing.`,
  held: null,   // the card from your hand that you are about to play

  line: null,   // what a turn has done so far, for the words under the table

  reset() { this.held = this.line = null; },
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
    if (v.result && (v.phase === 'round' || v.phase === 'over')) return this.drawEnd(v, ui);
    const me = v.me, them = 1 - me, mine = ui.ready(), pick = v.phase === 'pick' && mine ? v.pending.options : null;
    if (this.held !== null && !v.hands[me].includes(this.held)) this.held = null;
    const fits = pick || (this.held !== null ? hana.matches(v.field, this.held) : []);
    const taken = seat => ['b', 'a', 'r', 'p'].map(k => [k, v.taken[seat].filter(c => hana.kind(c) === k)]).filter(([, l]) => l.length).map(([k, l]) => `<div class="${k}">${l.map(c => draw.card(c)).join('')}</div>`).join('');
    const side = (seat, name) => `<div class="hf-side" data-duck="${seat}"><div class="hf-who">${name}<b>${v.scores[seat]}</b>${v.koi[seat] ? '<small>said koi-koi</small>' : v.best[seat] ? `<small>${points(v.best[seat])} so far</small>` : seat === v.dealer ? '<small>went first</small>' : '<small>&nbsp;</small>'}${seat === them ? `<div class="hf-back" data-place="them">${v.hands[them].map(() => draw.card(null)).join('')}</div>` : ''}</div><div class="hf-taken" data-place="taken${seat}">${taken(seat)}</div></div>`;
    const canPlay = v.phase === 'play' && mine, shows = v.phase === 'dealt' && hana.dealt(v.hands[me]), won = shows ? shows.cards : [];
    return `${side(them, ui.label())}
      <div class="hf-mid" data-dock="${them}"><div class="hf-deck ${v.left > 8 ? 'deep' : ''}" data-place="deck">${v.left ? draw.card(null) : ''}<div>${v.left} left</div><div class="hf-round">Round ${v.round} of ${v.rounds}, ${draw.MONTHS[v.round - 1]}</div></div>
        <div class="hf-field">${v.field.map(c => draw.card(c, { tap: fits.includes(c), more: `${fits.includes(c) ? 'match' : ''} ${ui.told.includes(c) ? 'told' : ''}` })).join('')}</div></div>
      ${side(me, 'You')}
      <div class="row mid hf-hand" data-place="me" data-hand="${me}">${v.hands[me].map(c => draw.card(c, { tap: true, off: mine && !canPlay && !won.includes(c), more: `${this.held === c ? 'up' : ''} ${ui.told.includes(c) || won.includes(c) ? 'told' : ''}` })).join('')}</div>`;
  },
  drawEnd(v, ui) {
    // as tall as the table was, so that the page does not jump
    const box = $('table'), size = `${innerWidth} ${innerHeight}`;
    if (box.querySelector('.hf-hand')) { this.tall = { size, px: box.querySelector('.hf-hand').getBoundingClientRect().bottom - box.querySelector('.hf-side').getBoundingClientRect().top }; store.set('ts-hanafuda-tall', this.tall); }
    else if (!this.tall) this.tall = store.get('ts-hanafuda-tall'); // the page was opened again between rounds
    const tall = this.tall && this.tall.px > 0 && this.tall.size === size ? ` style="min-height:${Math.round(this.tall.px)}px"` : '';
    const r = v.result, won = r.seat === v.me, who = won ? 'You score' : `${ui.them()} scores`;
    const them = ui.them() === 'The computer' ? 'the computer' : ui.them(), so = `<p>You ${v.scores[v.me]}, ${them} ${v.scores[1 - v.me]}, after round ${v.round} of ${v.rounds}.</p>`;
    const line = i => `<li><span>${draw.SETS[i.kind] || ''}, ${points(i.points)}${draw.japanese(i.kind)}</span><span class="row">${i.cards.map(c => draw.card(c, { still: true })).join('')}</span></li>`;
    if (r.seat === null && r.dealt) return `<div class="hf-end"${tall}><h2>Nobody scores</h2><p>You were both dealt a hand that wins at once, so they cancel out.</p><ul>${[v.me, 1 - v.me].map(i => line(r.dealt[i])).join('')}</ul>${so}</div>`;
    if (r.seat === null) return `<div class="hf-end"${tall}><h2>Nobody scores</h2><p>The cards ran out before anyone stopped with a set.${v.phase === 'over' ? '' : ` ${v.dealer === v.me ? 'You go' : `${upper(them)} goes`} first again.`}</p>${so}</div>`;
    const why = [r.high && 'doubled for reaching 7', r.dared && `doubled because ${won ? 'they' : 'you'} had said koi-koi`].filter(Boolean);
    return `<div class="hf-end"${tall}><h2>${who} ${r.points}</h2><ul>${r.items.map(line).join('')}</ul>
      ${r.dealt ? `<p>${won ? 'You were' : `${upper(them)} was`} dealt ${r.items[0].kind === 'month' ? 'all four cards of one month' : 'four pairs'}, which wins the round at once.</p>` : ''}${why.length ? `<p>${points(r.base)}, ${list(why)}.</p>` : ''}${so}</div>`;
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
    if (v.phase === 'dealt') return `You were dealt ${hana.dealt(v.hands[v.me]).kind === 'month' ? 'all four cards of one month' : 'four pairs'}. That wins the round at once.`;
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
      case 'flip': if (this.line) this.line.over = e.card; return ok(e.card) ? { say: mine ? `You turn over ${draw.name(e.card)}.` : this.turn(who, ok), sound: 'cardturn', pace: 820 } : null;
      case 'take': if (this.line && !mine && Array.isArray(e.cards) && e.cards.every(ok)) { this.line[this.line.over === null ? 'took' : 'last'] = e.cards; return { say: this.turn(who, ok), sound: 'cardtake', pace: 480 }; } return { sound: 'cardtake', pace: 480 };
      case 'set': return { say: `${who} ${mine ? 'have' : 'has'} a set: ${points(Number(e.points) || 0)}.`, pace: 1100 };
      case 'koi': return { say: `${who} say${s} “koi-koi” and play${s} on.`, sound: 'turn', pace: 1300 };
      case 'show': return { say: `${who} show${s} a hand that wins as it is dealt.`, sound: 'cardtake', pace: 900 };
      case 'end': if (!shell.duel.net) shell.advice = null; return { say: '', pace: 200 };
      case 'ready': return { say: mine ? `Waiting for ${shell.them()}.` : '' };
      case 'deal': this.reset(); return { say: `${who} go${mine ? '' : 'es'} first.`, sound: 'cardshuffle', pace: 500 };
    }
    return null;
  },
  // The other side's whole turn in one line, since each new message replaces the last
  turn(who, ok) {
    const { put, took, over, last } = this.line, names = l => list(l.map(draw.name));
    const first = took ? `${who} took ${names(took)}` : ok(put) ? `${who} left ${draw.name(put)}` : '';
    if (!first) return `${who} turned over ${draw.name(over)}.`;
    return over === null ? `${first}.` : last ? `${first}, then ${names(last)}.` : `${first}, then turned over ${draw.name(over)}.`;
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
  near(v, took) { // the set these cards help most with
    const mine = v.taken[v.me], after = coach.goals([...mine, ...took], v.taken[1 - v.me], hana.viewing(v)).filter(g => took.some(c => g.cards.includes(c)));
    return after.sort((a, b) => a.missing - b.missing || b.points - a.points)[0];
  },
  why(v, a) {
    const p = coach.detail(v, a), name = draw.name(p.card);
    if (!p.took.length) {
      const again = v.hands[v.me].some(c => c !== p.card && hana.month(c) === hana.month(p.card)), any = v.hands[v.me].some(c => hana.matches(v.field, c).length);
      return `${any ? 'It takes nothing, but it costs you less than spending any of your other cards.' : `Nothing you hold matches the table, so one card has to stay there, and ${name} costs you least.`}${!coach.unseen(v, p.card) ? ' You can see every other card of its month, so they cannot take it.' : again ? ' You hold another of its month, so you may be able to take it back.' : ''}`;
    }
    const rank = c => 'barp'.indexOf(hana.kind(c)), best = p.took.filter(c => c !== p.card).sort((a, b) => rank(a) - rank(b))[0], keeps = rank(p.card) < rank(best);
    const g = this.near(v, p.took), missing = g ? g.missing : 9, had = g && hana.sets(v.taken[v.me], hana.viewing(v)).some(s => s.kind === g.kind);
    const aim = !g ? '' : missing === 0 ? had ? '' : ` That completes a set: ${aimed(g.kind)}.` : missing <= 3 ? ` It leaves you ${missing} away from ${aimed(g.kind)}.` : '';
    return `It takes ${draw.name(best)}${keeps ? `, and you keep ${name}` : ''}.${aim}${p.blocks > .4 ? ' It also keeps a card from them that they want.' : ''}`;
  },
  whyPick(v, take) {
    const g = this.near(v, [v.pending.card, take]);
    return g && g.missing <= 3 ? g.missing ? `It leaves you ${g.missing} away from ${aimed(g.kind)}.` : `It gives you ${aimed(g.kind)}.` : 'It is worth more to you, or to them, than the other one.';
  },
  // Stop or play on, in points and in what the score needs
  whyCall(v, rated) {
    const of = type => rated.find(m => m.a.type === type).points, stop = of('stop'), on = of('koi'), last = v.round === v.rounds, lead = v.scores[v.me] - v.scores[1 - v.me] + stop;
    const n = Math.round(Math.abs(on)), brings = on <= -.5 ? `costs you about ${points(n)}` : n ? `brings you about ${points(n)}` : 'brings you next to nothing', sum = `Stopping scores ${stop}. Playing on ${brings} on average, since they may get a set first.`;
    if (rated[0].a.type === 'koi') return last && lead < 0 ? `This is the last round, and stopping would leave you ${points(-lead)} short.` : last && !lead ? 'This is the last round, and stopping would only make it a tie.'
      : on > stop + .5 ? sum : lead < stop ? 'The two come out about the same in points, but you are behind, and playing on gives you the better chance of catching up.' : 'There is little between the two here. Playing on comes out just ahead.';
    return last && lead > 0 ? 'This is the last round, and stopping wins the game.' : on > stop ? 'Playing on could earn a little more, but the score matters too. Here the sure points give you the better chance of winning the game.' : sum;
  },
  because(v, m, rated) { return v.phase === 'call' ? this.whyCall(v, rated) : v.phase === 'pick' ? this.whyPick(v, m.a.take) : this.why(v, m.a); },
  study(v) { if (!shell.duel.net && this.asks(v)) brain.rate(v); }, // ready before you ask
  asks: v => ['play', 'pick', 'call'].includes(v.phase),
  hint(v, level) { return this.asks(v) ? brain.rate(v).then(rated => this.advise(v, rated, level)) : null; },
  advise(v, rated, level) {
    const best = rated[0], { a } = best, text = this.because(v, best, rated);
    if (v.phase === 'play') {
      const p = coach.detail(v, a), g = p.took.length ? this.near(v, p.took) : null, any = v.hands[v.me].some(c => hana.matches(v.field, c).length);
      if (level === 1) return { title: 'What to look for', text: !p.took.length ? `${any ? 'Taking a card is not the best choice this time.' : 'Nothing you hold matches the table.'} Which card can you leave there without helping them?` : p.blocks > p.gain ? 'There is a card on the table that they want more than you do. Can you take it first?' : g && g.points > 1 ? p.took.some(c => c !== p.card && g.cards.includes(c)) ? `One of the cards on the table helps with ${lower(g.kind)}. Can you match its month?` : `You hold a card that helps with ${lower(g.kind)}. Can you take something with it?` : 'Which cards on the table could they take next turn? Some can wait, and some cannot.' };
      return { title: `Play ${draw.name(p.card)}`, text, cards: [p.card, ...p.took.filter(c => c !== p.card)] };
    }
    if (v.phase === 'pick') return level === 1 ? { title: 'What to look for', text: 'Which of the two belongs to a set you could still finish, or one they are close to?' } : { title: `Take ${draw.name(a.take)}`, text, cards: [a.take] };
    const left = v.hands[v.me].length, last = v.round === v.rounds, behind = v.scores[1 - v.me] - v.scores[v.me];
    if (level === 1) return { title: 'What to weigh', text: last ? `This is the last round, and before it you were ${behind > 0 ? `${points(behind)} behind` : behind ? `${points(-behind)} ahead` : 'level'}. Would stopping be enough to win?` : `You have ${left} ${left === 1 ? 'card' : 'cards'} left to play. Look at what they have taken: how close are they to a set of their own?` };
    return { title: a.type === 'koi' ? 'Play on' : 'Stop here', text };
  },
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
    return v.winner === null ? { title: 'A tie', text: `${me} each after ${LENGTH[v.rounds]} rounds.` } : v.winner === v.me ? { title: 'You win', text: `${me} to ${name}’s ${other} after ${LENGTH[v.rounds]} rounds.` } : { title: `${them} wins`, text: `${other} to your ${me} after ${LENGTH[v.rounds]} rounds.` };
  },
};
shell.start(hanafuda);
