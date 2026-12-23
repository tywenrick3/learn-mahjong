// play.js — Durak at the table: what you see, tap and hear

const { name: nameOf, names: namesOf, count: countOf } = coach;

const game = {
  id: 'durak',
  scene: lake.scene('birch'),
  rules: durak,
  coach: { choose: (v, strong) => strong ? brain.rate(v).then(rated => rated[0].a) : coach.choose(v, false) },
  options: () => ({ transfer: shell.pref('transfer') }),
  friendly: 'You each see your own cards, and the attack between you. If you want to allow passing an attack back, choose that beside the table before you invite them.',
  note: v => v.transfer ? 'Attacks can be passed back.' : 'Attacks cannot be passed back.',
  picked: [],     // cards you have lifted, when a tap could mean more than one thing

  reset() { this.picked = []; },
  along: v => Math.min(1, (24 - v.left) / 24 * .65 + v.gone.length / 36 * .35),
  lost: s => `You hold ${countOf(s.hands[0].length, 'card')} and the computer holds ${countOf(s.hands[1].length, 'card')}. Starting a new game ends this one.`,

  // When you are out first, birch leaves drift down. The house lights up too, see .dk-home
  finale(v) {
    const show = v.winner === v.me ? ending.begin() : null;
    if (!show) return null;
    ending.drift(show, document.querySelector('.dl-table'), 'dk-leaf');
    shell.sing(v);
    show.end(1700, 4200);
    return show;
  },

  gap: 85,
  sample: 'card',
  dealing(v) {
    if (v.bouts || v.left !== 24) return null;
    const of = q => [...document.querySelectorAll(`#table ${q} .card`)], mine = of('.dk-hand').map(el => ({ el, turn: 'last' })), theirs = of('.dk-them').map(el => ({ el }));
    const [a, b] = v.attacker === v.me ? [mine, theirs] : [theirs, mine];
    return a.flatMap((c, i) => [c, b[i]]);
  },

  // ---- drawing ----
  moves(v) { return shell.ready() ? durak.moves({ ...v, deck: [] }) : []; },
  draw(v, ui) {
    document.body.classList.toggle('dk-home', v.phase === 'over' && v.winner === v.me);
    const me = v.me, them = 1 - me, all = this.moves(v), can = new Set(all.flatMap(a => a.cards || (a.card === undefined ? [] : [a.card])));
    if (this.picked.some(c => !can.has(c))) this.picked = [];
    const open = v.phase === 'over', known = [...v.known[them]], hidden = v.hands[them].length - known.length;
    const theirs = open ? draw.sorted(v.hands[them], v.trump).map(c => draw.card(c)) : [...known.map(c => draw.back(c)), ...Array.from({ length: Math.max(0, hidden) }, () => draw.back())];
    const side = v.phase === 'over' ? '' : v.attacker === me ? 'You attack' : 'You defend', n = v.hands[them].length;
    return `<div class="dk-top"><div class="dk-them" data-place="them">${theirs.map(c => `<div class="dk-slot">${c}</div>`).join('')}</div><p><b>${ui.label()}</b> ${n === 1 ? '1 card' : `${n} cards`}</p></div>
      <div class="dk-mid">${draw.deck(v.left, v.trump)}${draw.attack(v.table)}${draw.gone(v.gone)}</div>
      ${draw.hand(draw.sorted(v.hands[me], v.trump), c => draw.card(c, { tap: true, off: ui.ready() && !can.has(c), more: `${this.picked.includes(c) ? 'up' : ''} ${ui.told.includes(c) ? 'told' : ''} ${ui.ready() && !can.has(c) ? 'dim' : ''}` }))}`;
  },

  // ---- tapping: a card is played at once, unless it could mean two things ----
  tap(what, v) {
    const c = Number(what), all = this.moves(v), mine = all.filter(a => a.card === c || (a.cards && a.cards.includes(c)));
    if (!mine.length) return;
    if (mine.length === 1) { this.play(mine[0]); return; }
    const lead = !v.table.length && this.picked.length && durak.rank(this.picked[0]) === durak.rank(c);
    this.picked = this.picked.includes(c) ? this.picked.filter(x => x !== c) : lead ? [...this.picked, c] : [c];
    sfx.play('cardlift');
    shell.render();
  },
  play(a) { this.picked = []; shell.act(a); },

  status(v) {
    if (v.phase === 'over') return '';
    if (this.picked.length) return v.table.length ? 'What should it do?' : 'You can lift others of the same rank and play them together.';
    if (v.phase === 'defend') { const open = v.table.filter(p => p.by === null).length; return `Beat ${open > 1 ? 'them' : 'it'}${durak.canPass(v) && this.moves(v).some(a => a.type === 'transfer') ? ', pass it back or take.' : ' or take the cards.'}`; }
    if (v.phase === 'taking') return 'You can add a card that matches before they pick up.';
    return v.table.length ? 'Add a card that matches, or stop there.' : 'You attack: play a card.';
  },
  actions(v) {
    const all = this.moves(v), [c] = this.picked;
    if (c !== undefined && !v.table.length) {
      const a = all.find(a => a.type === 'attack' && a.cards.length === this.picked.length && a.cards.every(x => this.picked.includes(x)));
      return a ? [[a.cards.length > 1 ? `Attack with these ${countOf(a.cards.length, 'card').split(' ')[0]}` : 'Attack with this one', () => this.play(a), true]] : [];
    }
    if (c !== undefined) return all.filter(a => a.card === c).map((a, i, l) => [a.type === 'transfer' ? 'Pass it back' : l.filter(x => x.type === 'beat').length > 1 ? `Beat ${nameOf(a.on)}` : 'Beat it', () => this.play(a)]);
    if (all.some(a => a.type === 'take')) return [['Take the cards', () => this.play({ type: 'take' })]];
    return all.some(a => a.type === 'done') ? [[v.phase === 'taking' ? 'Add nothing more' : 'Stop there', () => this.play({ type: 'done' })]] : [];
  },

  // ---- what happened ----
  told(e, v) {
    const mine = e.seat === v.me, who = mine ? 'You' : shell.them(), s = mine ? '' : 's';
    const cards = (e.cards || [e.card]).filter(c => Number.isInteger(c) && durak.PACK.includes(c));
    switch (e.type) {
      case 'attack': return { say: `${who} ${e.lead ? 'attack' : 'add'}${s}${e.lead ? ' with' : ''} ${namesOf(cards)}.`, sound: 'card', pace: mine ? 420 : 520 };
      case 'beat': return { say: `${who} beat${s} it with ${namesOf(cards)}.`, sound: 'card', pace: 620 };
      case 'transfer': return { say: `${who} pass${mine ? '' : 'es'} the attack back with ${namesOf(cards)}.`, sound: 'card', pace: 750 };
      case 'take': return { say: `${who} take${s} the cards.`, pace: 500 };
      case 'beaten': return { say: v.phase === 'over' ? '' : `${mine ? 'You have' : `${who} has`} beaten the attack.`, sound: 'cardtake', pace: 750 };
      case 'taken': return { say: v.phase === 'over' ? '' : `${who} pick${s} up ${countOf(Number(e.n) || 0, 'card')}${mine ? '' : ', so you attack again'}.`, sound: 'cardtake', pace: 750 };
      case 'draw': return { say: v.left ? undefined : 'The deck has run out. From now on nobody draws.', sound: 'card', pace: v.left ? 350 : 1300 };
      case 'deal': this.reset(); return { say: `${mine ? 'You deal' : `${who} deals`}, so ${mine ? `${shell.them() === 'The computer' ? 'the computer' : shell.them()} attacks` : 'you attack'} first.`, sound: 'cardshuffle', pace: 300 };
    }
    return null;
  },
  moved(e) { if (e.type === 'attack' || e.type === 'transfer') lake.ripple(() => document.querySelector('.dk-pair.open:last-child .card'), '#table', 270); },
  from: (card, e, v) => e.type === 'draw' || e.type === 'deal' ? 'deck' : ['attack', 'beat', 'transfer'].includes(e.type) && e.seat !== v.me ? 'them' : null,

  // ---- the coach ----
  intro(v) {
    if (v.phase === 'over') return { title: 'Good game', text: v.transfer ? 'With transfers, holding two of a rank is useful both ways.' : 'Once the deck is gone, every card you have not seen is in the other hand. Remembering what has gone is most of the game.' };
    if (v.phase === 'defend') return { title: 'You are defending', text: `Play a higher card of the same suit, or any trump. Trumps are ${faces.SUIT_NAMES[durak.suit(v.trump)]}. If you would rather not, take the cards.` };
    if (v.attacker !== v.me) return { title: 'Their attack', text: 'If you beat everything they play, it is your turn to attack.' };
    return v.table.length ? { title: 'Keep going?', text: 'You may add any card whose rank is already on the table. Both sides count.' } : { title: 'You are attacking', text: 'The aim is to run out of cards. The last player still holding some is the fool.' };
  },
  study(v) { if (!shell.duel.net) brain.rate(v); },
  asks: v => v.phase !== 'over',
  hint: (v, level) => brain.rate(v).then(rated => coach.hint(v, rated, level)),
  judge: (v, a) => brain.rate(v).then(rated => coach.judge(v, a, rated)),
  result(v, them) {
    const n = v.hands[v.winner === v.me ? 1 - v.me : v.me].length;
    if (v.winner === null) return { title: 'A draw', text: 'You both ran out of cards together, so nobody is the fool.' };
    return v.winner === v.me ? { title: 'You are out of cards', text: `${them} still ${n === 1 ? 'has one card' : `has ${countOf(n, 'card')}`}, and is the fool this time.` }
      : { title: 'You are left with the cards', text: `You still hold ${countOf(n, 'card')}, so you are the durak, or fool, and you deal next.` };
  },
};
shell.start(game);
// a new choice of version counts at once if nobody has played yet
document.querySelector('[data-pref="transfer"]').addEventListener('change', () => { if (shell.duel.net) return; if (!shell.duel.t.n) return shell.solo(true); shell.said = 'That counts from the next game.'; shell.render(); });
