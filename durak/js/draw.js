// draw.js — Durak's table as HTML, used while playing and in the lessons. The cards are in ../js/cards.js

const draw = (() => {
  const { card, rank, suit, SUITS, SUIT_NAMES, hue } = faces;
  const high = c => c % 13 || 13;
  const back = (c = null) => `<span class="card back" ${c === null ? '' : `data-card="${c}"`}></span>`;
  // Trumps last, and the other suits in an order that parts the two reds
  const sorted = (hand, trump) => {
    const order = (suit(trump) === 3 ? [1, 0, 2] : [0, 1, 3, 2]).filter(s => s !== suit(trump));
    return [...hand].sort((a, b) => (suit(a) === suit(trump) ? 9 : order.indexOf(suit(a))) - (suit(b) === suit(trump) ? 9 : order.indexOf(suit(b))) || high(a) - high(b));
  };
  // Cards that move closer together when there are many. Two rows if the screen is narrow
  function hand(cards, seat, one) {
    const half = cards.length > 12 ? Math.ceil(cards.length / 2) : cards.length, row = l => `<div class="dk-row">${l.map(c => `<div class="dk-slot">${one(c)}</div>`).join('')}</div>`;
    return `<div class="dk-hand ${cards.length > 12 ? 'many' : ''}" data-place="seat${seat}" data-duck="${seat}" data-hand="${seat}">${row(cards.slice(0, half))}${half < cards.length ? row(cards.slice(half)) : ''}</div>`;
  }
  const pip = s => `<svg class="dk-suit" viewBox="-14 -14 28 28" role="img" aria-label="${SUIT_NAMES[s]}"><path d="${SUITS[s]}" fill="${hue(s * 13)}"/></svg>`;
  // The deck, with the trump card showing from under it
  function deck(left, trump, holding = true) {
    const word = left > 1 ? `${left} left` : left ? 'Last card' : 'Trumps';
    return `<div class="dk-spot"><div class="dk-deck ${left > 8 ? 'deep' : ''}" data-place="deck">${left > 1 ? back() : ''}${left ? `<div class="dk-under">${card(trump)}</div>` : pip(suit(trump))}</div><p>${word}</p></div>`;
  }
  // The attack: each card, and the one that beat it laid over it
  const attack = (table, more = () => '') => `<div class="dk-attack" data-place="attack">${table.map(p => `<div class="dk-pair ${p.by === null ? 'open' : ''}">${card(p.card, { more: more(p.card) })}${p.by === null ? '' : card(p.by)}</div>`).join('')}</div>`;
  const gone = cards => `<div class="dk-spot"><div class="dk-gone" data-place="gone">${cards.slice(-12).map(c => back(c)).join('')}</div><p>${cards.length ? 'Gone' : ''}</p></div>`;

  // The other players in a lesson, as they sit at the table
  const seats = list => `<div class="dk-top several dk-others">${list.map(s => `<div class="dk-seat ${s.cards ? '' : 'out'}"><div class="dk-them">${Array.from({ length: s.cards }, () => `<div class="dk-slot">${back()}</div>`).join('')}</div><p><b>${s.name}</b> ${s.cards ? `${s.cards} cards` : 'Out'}</p><p class="dk-does">${s.does}</p></div>`).join('')}</div>`;

  return { ...faces, back, sorted, hand, deck, attack, gone, pip, seats };
})();
