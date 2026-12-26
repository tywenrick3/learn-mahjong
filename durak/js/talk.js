// talk.js — what Durak looks like and what it says, the same at the table (play.js) and when a
// finished game is looked back at (review.js). Whoever uses it adds person(view, seat), the name of
// another player; moves(view), what may be done now; play(action); and redraw().

const { name: nameOf, names: namesOf, count: countOf, several } = coach;
const talk = {
  picked: [],     // cards you have lifted, when a tap could mean more than one thing
  who(v, seat) { return seat === v.me ? 'you' : this.person(v, seat); },

  // ---- drawing ----
  draw(v, ui) {
    const me = v.me, n = v.hands.length, all = this.moves(v), can = new Set(all.flatMap(a => a.cards || (a.card === undefined ? [] : [a.card])));
    if (this.picked.some(c => !can.has(c))) this.picked = [];
    const theirs = seat => {
      const cards = v.hands[seat], known = v.known[seat];
      return (v.phase === 'over' ? draw.sorted(cards, v.trump).map(c => draw.card(c)) : [...known.map(c => draw.back(c)), ...Array.from({ length: Math.max(0, cards.length - known.length) }, () => draw.back())]).map(c => `<div class="dk-slot">${c}</div>`).join('');
    };
    const others = v.hands.map((h, i) => (me + i) % n).slice(1).map(seat => {
      const many = v.hands[seat].length, out = v.out.includes(seat), side = v.teams && durak.together(v, seat, me) ? 'partner' : '', does = v.phase === 'over' ? (v.fool === seat && !v.teams ? 'the fool' : '') : out ? '' : seat === v.attacker ? 'attacks' : seat === v.defender ? (v.phase === 'taking' ? 'takes' : 'defends') : '';
      return `<div data-duck="${seat}" class="dk-seat ${out ? 'out' : ''}"><div class="dk-them" data-place="seat${seat}" data-hand="${seat}">${theirs(seat)}</div><p><b>${n > 2 ? this.who(v, seat) : ui.label()}</b> ${out && n > 2 ? 'Out' : many === 1 ? '1 card' : `${many} cards`}</p>${n > 2 ? `<p class="dk-does">${[side, does].filter(Boolean).join(', ')}</p>` : ''}</div>`;
    });
    return `<div class="dk-top ${n > 2 ? 'several' : ''}">${others.join('')}</div>
      <div class="dk-mid">${draw.deck(v.left, v.trump)}${draw.attack(v.table)}${draw.gone(v.gone)}</div>
      ${draw.hand(draw.sorted(v.hands[me], v.trump), me, c => draw.card(c, { tap: true, off: ui.ready() && !can.has(c), more: `${this.picked.includes(c) ? 'up' : ''} ${ui.told.includes(c) ? 'told' : ''} ${ui.ready() && !can.has(c) ? 'dim' : ''}` }))}`;
  },

  // ---- tapping: a card is played at once, unless it could mean two things ----
  tap(what, v) {
    const c = Number(what), all = this.moves(v), mine = all.filter(a => a.card === c || (a.cards && a.cards.includes(c)));
    if (!mine.length) return;
    if (mine.length === 1) { this.play(mine[0]); return; }
    const lead = !v.table.length && this.picked.length && durak.rank(this.picked[0]) === durak.rank(c);
    this.picked = this.picked.includes(c) ? this.picked.filter(x => x !== c) : lead ? [...this.picked, c] : [c];
    sfx.play('cardlift');
    this.redraw();
  },

  status(v) {
    if (v.phase === 'over') return '';
    if (this.picked.length) return v.table.length ? 'What should it do?' : 'You can lift others of the same rank and play them together.';
    if (v.phase === 'defend') { const open = v.table.filter(p => p.by === null).length; return `Beat ${open > 1 ? 'them' : 'it'}${durak.canPass(v) && this.moves(v).some(a => a.type === 'transfer') ? `, pass it ${several(v) ? 'on' : 'back'} or take.` : ' or take the cards.'}`; }
    if (v.phase === 'taking') return `You can add a card that matches before ${several(v) ? `${this.who(v, v.defender)} picks` : 'they pick'} up.`;
    if (several(v) && !v.table.length) return `You attack ${this.who(v, v.defender)}: play a card.`;
    if (v.attacker !== v.me) return `Add a card that matches to ${this.who(v, v.attacker)}’s attack, or leave it.`;
    return v.table.length ? 'Add a card that matches, or stop there.' : 'You attack: play a card.';
  },
  actions(v) {
    const all = this.moves(v), [c] = this.picked;
    if (c !== undefined && !v.table.length) {
      const a = all.find(a => a.type === 'attack' && a.cards.length === this.picked.length && a.cards.every(x => this.picked.includes(x)));
      return a ? [[a.cards.length > 1 ? `Attack with these ${countOf(a.cards.length, 'card').split(' ')[0]}` : 'Attack with this one', () => this.play(a), true]] : [];
    }
    if (c !== undefined) return all.filter(a => a.card === c).map((a, i, l) => [a.type === 'transfer' ? `Pass it ${several(v) ? 'on' : 'back'}` : l.filter(x => x.type === 'beat').length > 1 ? `Beat ${nameOf(a.on)}` : 'Beat it', () => this.play(a)]);
    if (all.some(a => a.type === 'take')) return [['Take the cards', () => this.play({ type: 'take' })]];
    return all.some(a => a.type === 'done') ? [[v.phase === 'taking' ? 'Add nothing more' : v.attacker === v.me ? 'Stop there' : 'Add nothing', () => this.play({ type: 'done' })]] : [];
  },

  // ---- what happened ----
  told(e, v) {
    if (!Number.isInteger(e.seat) || !(e.seat in v.hands)) return null;
    const many = several(v), mine = e.seat === v.me, them = this.who(v, e.seat), name = coach.upper(them), s = mine ? '' : 's', then = this.who(v, v.attacker);
    const cards = (e.cards || [e.card]).filter(c => Number.isInteger(c) && durak.PACK.includes(c));
    switch (e.type) {
      case 'attack': return { say: `${name} ${e.lead ? 'attack' : 'add'}${s}${e.lead ? `${many ? ` ${this.who(v, v.defender)}` : ''} with` : ''} ${namesOf(cards)}.`, sound: 'card', pace: mine ? 420 : 520 };
      case 'beat': return { say: `${name} beat${s} it with ${namesOf(cards)}.`, sound: 'card', pace: 620 };
      case 'transfer': return { say: `${name} pass${mine ? '' : 'es'} the attack ${many ? `on to ${this.who(v, v.defender)}` : 'back'} with ${namesOf(cards)}.`, sound: 'card', pace: 750 };
      case 'take': return { say: `${name} take${s} the cards.`, pace: 500 };
      case 'beaten': return { say: v.phase === 'over' ? '' : `${mine ? 'You have' : `${name} has`} beaten the attack.`, sound: 'cardtake', pace: 750 };
      case 'taken': return { say: v.phase === 'over' ? '' : `${name} pick${s} up ${countOf(Number(e.n) || 0, 'card')}${many ? `, so ${then} attack${v.attacker === v.me ? '' : 's'} next` : mine ? '' : ', so you attack again'}.`, sound: 'cardtake', pace: 750 };
      case 'draw': return { say: v.left ? undefined : 'The deck has run out. From now on nobody draws.', sound: 'card', pace: v.left ? 350 : 1300 };
      case 'out': return { say: v.phase === 'over' ? '' : v.teams ? `${mine ? 'You are' : `${name} is`} out of cards, so ${this.who(v, (e.seat + 2) % 4)} take${durak.together(v, e.seat, v.me) && !mine ? '' : 's'} ${mine ? 'your' : `${name}’s`} turns too.` : mine ? 'You are out of cards, so you cannot be the fool.' : `${name} is out of cards.`, sound: mine ? 'turn' : undefined, pace: v.phase === 'over' ? 0 : 1100 };
      case 'swap': return Number.isInteger(e.card) && durak.PACK.includes(e.card) && durak.PACK.includes(e.six) ? { say: `${name} swap${s} ${nameOf(e.six)} for ${nameOf(e.card)}.`, sound: 'card', pace: 1300 } : null;
      case 'deal': return { say: `${name} deal${s}, so ${then === 'The computer' ? 'the computer' : then} attack${v.attacker === v.me ? '' : 's'} first.`, sound: 'cardshuffle', pace: 300 };
    }
    return null;
  },
};
