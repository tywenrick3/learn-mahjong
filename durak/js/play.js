// play.js — Durak at the table: what you see, tap and hear

const who = (v, seat) => game.who(v, seat);
const dealt = v => 36 - 6 * v.hands.length; // left in the deck once everyone has their cards

const game = {
  ...talk,
  id: 'durak',
  scene: lake.scene('birch'),
  rules: durak,
  coach: { choose: (v, strong) => strong && v.bouts <= 60 ? brain.rate(v).then(rated => rated[0].a) : strong ? coach.choose(v, true) : coach.choose(v, false) },
  options: () => { const n = shell.pref('players'); return { transfer: shell.pref('transfer'), swap: shell.pref('swap'), teams: n === 'teams', players: n === 'teams' ? 4 : Number(n) }; },
  friendly: 'You each see your own cards, and the attack on the table. Passing an attack on and swapping the six of trumps are chosen beside the table, before you invite them.',
  party: {
    choose: 'players',
    bots: coach.PEOPLE,
    first: o => o.teams ? [2, 1, 3] : [1, 2, 3], // the first friend to come is your partner
    side: (v, i) => v.teams && i !== v.me && i % 2 === v.me % 2 ? 'partner' : '',
    beat: (v, i) => v.fool === null || (v.teams && i % 2 === v.me % 2) ? null : v.teams ? !durak.together(v, v.fool, v.me) : v.fool === i ? true : v.fool === v.me ? false : null,
    tallied(v, tally, name) {
      if (!tally.some(Boolean)) return 'First game.';
      if (v.teams) return `Games won: your team ${tally[v.me]}, the other team ${tally[(v.me + 1) % 4]}.`;
      return `Left as the fool: ${tally.map((x, i) => `${name(i)} ${x}`).join(', ')}.`;
    },
  },
  note: v => `Attacks ${v.transfer ? 'can' : 'cannot'} be passed ${several(v) ? 'on' : 'back'}, and the six of trumps ${v.swap ? 'can' : 'cannot'} be swapped.`,
  kept: null,     // when the game that has just ended was put away for review.html
  clean: -1,      // the count of your moves when this game was new

  reset() { this.picked = []; this.kept = null; const { t } = shell.duel; this.clean = t && !t.n ? shell.acts : -1; },
  // Keep the last games for review.html
  finished(v) {
    if (!v.log) return;
    const kept = store.get('ts-durak-finished'), list = Array.isArray(kept) ? kept : [], { net } = shell.duel;
    this.kept = Date.now();
    store.set('ts-durak-finished', [...list, { when: this.kept, me: v.me, winner: v.winner, fool: v.fool, log: v.log, ...(net && (several(v) ? { names: v.hands.slice(1).map((h, i) => who(v, (v.me + i + 1) % v.hands.length)) } : { friend: shell.them() })) }].slice(-20)); // names go round from the player on your left
  },
  along: v => Math.min(1, (dealt(v) - v.left) / dealt(v) * .65 + v.gone.length / 36 * .35),
  lost: s => s.teams ? `You hold ${countOf(s.hands[0].length, 'card')} and neither team has won yet. Starting a new game ends this one.` : several(s) ? `You hold ${countOf(s.hands[0].length, 'card')} and nobody is the fool yet. Starting a new game ends this one.` : `You hold ${countOf(s.hands[0].length, 'card')} and the computer holds ${countOf(s.hands[1].length, 'card')}. Starting a new game ends this one.`,

  // When you are out first, birch leaves drift down. The house lights up too, see .dk-home
  won: v => several(v) && v.teams ? (v.fool === null ? null : !durak.together(v, v.fool, v.me)) : several(v) ? (v.fool === null ? null : v.fool !== v.me) : v.winner === null ? null : v.winner === v.me,
  finale(v) {
    const show = this.won(v) ? ending.begin() : null;
    if (!show) return null;
    ending.drift(show, document.querySelector('.dl-table'), 'dk-leaf');
    shell.sing(v);
    show.end(1700, 4200);
    return show;
  },

  // ---- several players ----
  speed: v => !several(v) ? 1 : v.phase !== 'over' && [v.attacker, v.defender].includes(v.me) ? .85 : .6,
  aside: v => `${who(v, v.waiting[0])} to play.`,
  slow: () => `${who(shell.shown, shell.shown.waiting[0])} is thinking…`,
  extra: s => durak.canSwap(s, s.six) && shell.duel.minds(s.six) ? [{ type: 'swap' }, s.six] : null,
  standing(v) {
    if (durak.canSwap(v, v.me) && !shell.wished && !this.picked.length) return [['Swap your six', () => { this.picked = []; shell.wish({ type: 'swap' }); }]];
    return v.out.includes(v.me) && !shell.rush && !shell.duel.net ? [['Skip to the end', () => shell.skipAhead()]] : [];
  },

  get gap() { return shell.shown && several(shell.shown) ? 60 : 85; },
  sample: 'card',
  dealing(v) {
    if (v.bouts || v.left !== dealt(v) || v.hands.some(h => h.length !== 6)) return null;
    const cards = seat => [...document.querySelectorAll(`#table [data-place="seat${seat}"] .card`)].map(el => seat === v.me ? { el, turn: 'last' } : { el });
    const round = v.hands.map((h, i) => cards((v.attacker + i) % v.hands.length));
    return round[0].flatMap((c, i) => round.map(l => l[i]));
  },

  // ---- the table, see talk.js ----
  person: (v, seat) => several(v) ? shell.duel.net ? shell.duel.nameOf(seat) : coach.called(v, seat) : shell.them(),
  moves(v) { return shell.ready() ? durak.moves(v) : []; },
  play(a) { this.picked = []; shell.act(a); },
  redraw: () => shell.render(),
  draw(v, ui) {
    document.body.classList.toggle('dk-home', several(v) && !v.teams ? v.out.includes(v.me) : v.phase === 'over' && Boolean(this.won(v)));
    return talk.draw.call(this, v, ui);
  },

  // ---- what happened ----
  told(e, v) { if (e.type === 'deal') this.reset(); return talk.told.call(this, e, v); },
  moved(e) { if (e.type === 'attack' || e.type === 'transfer') lake.ripple(() => document.querySelector('.dk-pair.open:last-child .card'), '#table', 270); },
  from: (card, e, v) => ['draw', 'deal', 'swap'].includes(e.type) ? 'deck' : ['attack', 'beat', 'transfer'].includes(e.type) && e.seat !== v.me ? `seat${e.seat}` : null,

  // ---- the coach ----
  intro(v) {
    if (v.phase === 'over') return { title: 'Good game', text: v.teams ? 'Your partner’s attacks are yours too. Add to them when a player is close to running out.' : several(v) ? 'With more players, watch who is nearly out of cards. Adding to an attack on them can keep them in the game.' : v.transfer ? 'With transfers, holding two of a rank is useful both ways.' : 'Once the deck is gone, every card you have not seen is in the other hand. Remembering what has gone is most of the game.' };
    if (v.phase === 'defend') return { title: 'You are defending', text: `Play a higher card of the same suit, or any trump. Trumps are ${faces.SUIT_NAMES[durak.suit(v.trump)]}. If you would rather not, take the cards.` };
    if (several(v)) {
      const pal = v.teams && who(v, (v.me + 2) % 4), pals = v.teams && durak.together(v, v.attacker, v.me);
      if (v.teams && v.out.includes(v.me)) return { title: 'You are out', text: `You have no cards left, and ${pal} plays on for both of you. Your team wins if ${pal} runs out before the others do.` };
      if (v.teams && v.table.length && v.waiting.includes(v.me)) return { title: v.attacker === v.me ? 'Keep going?' : 'You may join in', text: `${v.attacker === v.me ? 'You' : `${pal} is attacking, and you`} may add any card whose rank is already on the table.${v.attacker === v.me && !v.out.includes((v.me + 2) % 4) ? ` If you stop, ${pal} may still add to it.` : ''}` };
      if (v.teams && !pals) return { title: `${who(v, v.attacker)} attacks ${who(v, v.defender)}`, text: v.defender === v.me ? 'You are defending.' : `${pal} has to defend alone, so there is nothing you can do until it is over.` };
      if (v.teams) return v.attacker === v.me ? { title: 'You are attacking', text: `You attack ${who(v, v.defender)}. ${v.out.includes((v.me + 2) % 4) ? `${pal} is out, so you play for both of you.` : `${pal} may add cards once the first one is beaten.`} The first team with no cards left wins.` } : { title: `${pal} attacks ${who(v, v.defender)}`, text: 'Once the first card is beaten, you may add cards of a matching rank. You are asked when you have one.' };
      if (v.out.includes(v.me)) return { title: 'You are out', text: 'You have no cards left, so you cannot be the fool. The others play on until only one of them holds cards.' };
      if (v.table.length && v.waiting.includes(v.me)) return v.attacker === v.me ? { title: 'Keep going?', text: `You may add any card whose rank is already on the table. If you stop, the others may still add to the attack on ${who(v, v.defender)}.` } : { title: 'You may join in', text: `${who(v, v.defender)} is being attacked, and you may add any card whose rank is already on the table.` };
      if (v.attacker !== v.me) return { title: `${who(v, v.attacker)} attacks ${who(v, v.defender)}`, text: 'Once the first card is beaten, the others may add cards of a matching rank. You are asked when you have one.' };
      return { title: 'You are attacking', text: `You attack ${who(v, v.defender)}, who sits next to you. The others may help once the first card is beaten.` };
    }
    if (v.attacker !== v.me) return { title: 'Their attack', text: 'If you beat everything they play, it is your turn to attack.' };
    return v.table.length ? { title: 'Keep going?', text: 'You may add any card whose rank is already on the table. Both sides count.' } : { title: 'You are attacking', text: 'The aim is to run out of cards. The last player still holding some is the fool.' };
  },
  study(v) { if (!shell.duel.net) brain.rate(v); },
  asks: v => v.phase !== 'over',
  hint: (v, level) => brain.rate(v).then(rated => coach.hint(v, rated, level)),
  judge: (v, a) => brain.rate(v).then(rated => coach.judge(v, a, rated)),
  result(v, them) {
    const more = v.log && `<a class="lk-btn" href="review.html${this.kept ? `?game=${this.kept}` : ''}" ${shell.duel.net ? 'target="_blank"' : ''}>Review this game</a>`; // a game begun before games were kept has no log
    return { ...this.ended(v, them), more };
  },
  ended(v, them) {
    if (v.teams) {
      const pal = who(v, (v.me + 2) % 4), foes = `${who(v, (v.me + 1) % 4)} and ${who(v, (v.me + 3) % 4)}`, deals = seat => `${coach.upper(who(v, seat))} deal${seat === v.me ? '' : 's'} next.`;
      if (v.fool === null) return { title: 'A draw', text: 'The last players ran out of cards together, so neither team has lost.' };
      return this.won(v) ? { title: 'Your team wins', text: `You and ${pal} are out of cards, and ${foes} are left with the rest. ${deals(v.fool)}` } : { title: 'The other team wins', text: `${foes} are out of cards first. ${deals(v.fool)}` };
    }
    if (several(v)) {
      if (v.fool === null) return { title: 'Nobody is the fool', text: 'The last players ran out of cards together, so this game is a draw.' };
      const held = countOf(v.hands[v.fool].length, 'card');
      return v.fool === v.me ? { title: 'You are left with the cards', text: `You still hold ${held}, so you are the durak, or fool, and you deal next.` }
        : { title: `${who(v, v.fool)} is the fool`, text: `${who(v, v.fool)} still has ${held}. You were ${v.out[0] === v.me ? 'the first out' : v.out[1] === v.me ? 'the second out' : 'the last to get out'}, and ${who(v, v.fool)} deals next.` };
    }
    const n = v.hands[v.winner === v.me ? 1 - v.me : v.me].length;
    if (v.winner === null) return { title: 'A draw', text: 'You both ran out of cards together, so nobody is the fool.' };
    return v.winner === v.me ? { title: 'You are out of cards', text: `${them} still ${n === 1 ? 'has one card' : `has ${countOf(n, 'card')}`}, and is the fool this time.` }
      : { title: 'You are left with the cards', text: `You still hold ${countOf(n, 'card')}, so you are the durak, or fool, and you deal next.` };
  },
};
shell.start(game);
// attacks are never passed on in teams
const teamsOnly = () => { const b = document.querySelector('[data-pref="transfer"]'); b.disabled = shell.pref('players') === 'teams'; b.parentNode.classList.toggle('off', b.disabled); };
document.querySelector('[data-pref="players"]').addEventListener('change', teamsOnly);
teamsOnly();
