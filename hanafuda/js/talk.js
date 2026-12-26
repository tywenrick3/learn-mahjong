// talk.js — the hanafuda table as you see it, and the coach's words about a choice.
// Shared by the game (play.js) and by looking back at one (review.js).

const points = n => `${n} ${n === 1 ? 'point' : 'points'}`;
const list = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
const lower = kind => { const n = draw.SETS[kind] || ''; return n.charAt(0).toLowerCase() + n.slice(1); };
const aimed = kind => ({ animals: 'five animals', ribbons: 'five ribbons', plains: 'ten plain cards' }[kind] || lower(kind));
const LENGTH = { 3: 'three', 6: 'six', 12: 'twelve' };
const upper = s => s.charAt(0).toUpperCase() + s.slice(1);

const talk = {
  held: null,   // the card from your hand that is raised

  // ---- drawing ----
  draw(v, ui) {
    if (v.result && (v.phase === 'round' || v.phase === 'over')) return this.drawEnd(v, ui);
    const me = v.me, them = 1 - me, mine = ui.ready(), pick = v.phase === 'pick' && mine ? v.pending.options : null;
    if (this.held !== null && !v.hands[me].includes(this.held)) this.held = null;
    const fits = ui.takes || pick || (this.held !== null ? hana.matches(v.field, this.held) : []);
    const just = c => ui.just && ui.just.includes(c) ? 'just' : ''; // what the last turn moved
    const taken = seat => ['b', 'a', 'r', 'p'].map(k => [k, v.taken[seat].filter(c => hana.kind(c) === k)]).filter(([, l]) => l.length).map(([k, l]) => `<div class="${k}">${l.map(c => draw.card(c, { more: just(c) })).join('')}</div>`).join('');
    const side = (seat, name) => `<div class="hf-side" data-duck="${seat}"><div class="hf-who">${name}<b>${v.scores[seat]}</b>${v.koi[seat] ? '<small>said koi-koi</small>' : v.best[seat] ? `<small>${points(v.best[seat])} so far</small>` : seat === v.dealer ? '<small>went first</small>' : '<small>&nbsp;</small>'}${seat === them ? `<div class="hf-back" data-place="them">${v.hands[them].map(() => draw.card(null)).join('')}</div>` : ''}</div><div class="hf-taken" data-place="taken${seat}">${taken(seat)}</div></div>`;
    const canPlay = v.phase === 'play' && mine, shows = v.phase === 'dealt' && hana.dealt(v.hands[me]), won = shows ? shows.cards : [];
    return `${side(them, ui.label())}
      <div class="hf-mid" data-dock="${them}"><div class="hf-deck ${v.left > 8 ? 'deep' : ''}" data-place="deck">${v.left ? draw.card(null) : ''}<div>${v.left} left</div><div class="hf-round">Round ${v.round} of ${v.rounds}, ${draw.MONTHS[v.round - 1]}</div></div>
        <div class="hf-field">${v.field.map(c => draw.card(c, { tap: fits.includes(c), more: `${fits.includes(c) ? 'match' : ''} ${ui.told.includes(c) ? 'told' : ''} ${just(c)}` })).join('')}</div></div>
      ${side(me, 'You')}
      <div class="row mid hf-hand" data-place="me" data-hand="${me}">${v.hands[me].map(c => draw.card(c, { tap: true, off: mine && !canPlay && !won.includes(c), more: `${this.held === c ? 'up' : ''} ${ui.told.includes(c) || won.includes(c) ? 'told' : ''}` })).join('')}</div>`;
  },
  drawEnd(v, ui) {
    const tall = this.height(), r = v.result, won = r.seat === v.me, who = won ? 'You score' : `${ui.them()} scores`;
    const them = ui.them() === 'The computer' ? 'the computer' : ui.them(), so = `<p>You ${v.scores[v.me]}, ${them} ${v.scores[1 - v.me]}, after round ${v.round} of ${v.rounds}.</p>`;
    const line = i => `<li><span>${draw.SETS[i.kind] || ''}, ${points(i.points)}${draw.japanese(i.kind)}</span><span class="row">${i.cards.map(c => draw.card(c, { still: true })).join('')}</span></li>`;
    if (r.seat === null && r.dealt) return `<div class="hf-end"${tall}><h2>Nobody scores</h2><p>You were both dealt a hand that wins at once, so they cancel out.</p><ul>${[v.me, 1 - v.me].map(i => line(r.dealt[i])).join('')}</ul>${so}</div>`;
    if (r.seat === null) return `<div class="hf-end"${tall}><h2>Nobody scores</h2><p>The cards ran out before anyone stopped with a set.${v.phase === 'over' ? '' : ` ${v.dealer === v.me ? 'You go' : `${upper(them)} goes`} first again.`}</p>${so}</div>`;
    const why = [r.high && 'doubled for reaching 7', r.dared && `doubled because ${won ? 'they' : 'you'} had said koi-koi`].filter(Boolean);
    return `<div class="hf-end"${tall}><h2>${who} ${r.points}</h2><ul>${r.items.map(line).join('')}</ul>
      ${r.dealt ? `<p>${won ? 'You were' : `${upper(them)} was`} dealt ${this.lucky(r.items[0].kind)}, which wins the round at once.</p>` : ''}${why.length ? `<p>${points(r.base)}, ${list(why)}.</p>` : ''}${so}</div>`;
  },
  height: () => '', // the game keeps the end of a round as tall as the table
  lucky: kind => kind === 'month' ? 'all four cards of one month' : 'four pairs',
  // A whole turn in one line. line is what it did: { put, took, over, last }
  turn(who, { put, took, over, last }) {
    // cards taken together are of one month, so two plain ones have the same name
    const plain = c => hana.kind(c) === 'p' && c !== 43, names = l => { const p = l.filter(plain); return list(p.length < 2 ? l.map(draw.name) : [`${p.length > 2 ? 'three' : 'two'} plain ${draw.FLOWERS[draw.month(p[0])]} cards`, ...l.filter(c => !plain(c)).map(draw.name)]); };
    const first = took ? `${who} took ${names(took)}` : put !== undefined && put !== null ? `${who} left ${draw.name(put)}` : '';
    if (!first) return `${who} turned over ${draw.name(over)}.`;
    return over === null || over === undefined ? `${first}.` : last ? `${first}, then ${took ? '' : 'took '}${names(last)}.` : `${first}, then turned over ${draw.name(over)}.`;
  },

  // ---- the coach ----
  near(v, took) { // the set these cards help most with
    const mine = v.taken[v.me], after = coach.goals([...mine, ...took], v.taken[1 - v.me], hana.viewing(v)).filter(g => took.some(c => g.cards.includes(c)));
    return after.sort((a, b) => a.missing - b.missing || b.points - a.points)[0];
  },
  // The best set these cards finish that you did not have before
  fresh(v, took) {
    const had = hana.sets(v.taken[v.me], hana.viewing(v));
    return hana.sets([...v.taken[v.me], ...took], hana.viewing(v)).filter(s => !had.some(h => h.kind === s.kind)).sort((a, b) => b.points - a.points)[0];
  },
  why(v, a) {
    const p = coach.detail(v, a), name = draw.name(p.card);
    if (!p.took.length) {
      const again = v.hands[v.me].some(c => c !== p.card && hana.month(c) === hana.month(p.card)), any = v.hands[v.me].some(c => hana.matches(v.field, c).length);
      return `${any ? 'It takes nothing, but it costs you less than spending any of your other cards.' : `Nothing you hold matches the table, so one card has to stay there, and ${name} costs you least.`}${!coach.unseen(v, p.card) ? ' You can see every other card of its month, so they cannot take it.' : again ? ' You hold another of its month, so you may be able to take it back.' : ''}`;
    }
    const rank = c => 'barp'.indexOf(hana.kind(c)), best = p.took.filter(c => c !== p.card).sort((a, b) => rank(a) - rank(b))[0], keeps = rank(p.card) < rank(best);
    const g = this.near(v, p.took), missing = g ? g.missing : 9, fresh = this.fresh(v, p.took);
    const aim = fresh ? ` That completes a set: ${aimed(fresh.kind)}.` : missing > 0 && missing <= 3 ? ` It leaves you ${missing} away from ${aimed(g.kind)}.` : '';
    return `It takes ${draw.name(best)}${keeps ? `, and you keep ${name}` : ''}.${aim}${p.blocks > .4 ? ' It also keeps a card from them that they want.' : ''}`;
  },
  whyPick(v, take) {
    const took = [v.pending.card, take], g = this.near(v, took), fresh = this.fresh(v, took);
    return fresh ? `It gives you ${aimed(fresh.kind)}.` : g && g.missing > 0 && g.missing <= 3 ? `It leaves you ${g.missing} away from ${aimed(g.kind)}.` : 'It is worth more to you, or to them, than the other one.';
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
};

if (typeof module !== 'undefined') module.exports = talk;
