// card.js — the card beside a game under review. It always has the same parts in the
// same places: where you are, arrows to the mistake before and after, your move next to
// the better one, and what the coach says. Used by chess and Go.

const card = {
  // The most costly moves, in the order they were played: the ones the arrows go through
  around(list, at) { return { n: list.indexOf(at) + 1, prev: [...list].reverse().find(i => i < at), next: list.find(i => i > at) }; },

  // prev and next are { do, turn, label }, or nothing when there is nowhere to go
  top(title, small, prev, next) {
    const arrow = (to, word, d, primary) => `<button type="button" class="lk-btn rv-step ${primary ? 'primary' : ''}" ${to ? `data-do="${to.do}" ${to.turn === undefined ? '' : `data-turn="${to.turn}"`}` : 'disabled'} data-key="${word}" aria-label="${to && to.label || `${word} mistake`}"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="${d}"/></svg></button>`;
    return `<div class="rv-top"><h2>${title}<small>${small}</small></h2>${arrow(prev, 'Previous', 'M11.5 3L5.5 9l6 6')}${arrow(next, 'Next', 'M6.5 3l6 6-6 6', true)}</div>`;
  },
  // Each is { do, name, what, stand, key, on, ask }
  two(...tiles) {
    return `<div class="rv-two">${tiles.map(t => `<button type="button" data-do="${t.do}" class="${t.ask ? 'ask' : ''}" ${t.ask ? '' : `aria-pressed="${Boolean(t.on)}"`}><b>${t.key || ''}${t.name}</b><em>${t.what}</em>${t.stand ? `<span>${t.stand}</span>` : ''}</button>`).join('')}</div>`;
  },
  list(rows) {
    return `<ul class="rv-worst">${rows.map(r => `<li><button type="button" data-do="${r.do || 'open_turn'}" data-turn="${r.turn}"><span class="rv-verdict" aria-hidden="true">${r.symbol}</span>${r.text}<span class="cost">${r.cost}</span></button></li>`).join('')}</ul>`;
  },
};
