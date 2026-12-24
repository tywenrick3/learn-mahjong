// card.js — the card beside a game under review. It always has the same parts in the
// same places: where you are, arrows to the mistake before and after, your move next to
// the better one, and what the coach says. The list of past games and the buttons that
// step through one are made here too, so that every review has the same ones.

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
  // The past games to choose from. how(game) is 'won', 'lost' or 'drew'. The time is given when a day has more than one
  games(all, how) {
    const day = g => new Date(g.when).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), safe = text => String(text).replace(/[<>&"]/g, '');
    const alone = { won: 'you won', lost: 'you lost', drew: 'a draw' }, friend = { won: 'beat', lost: 'lost to', drew: 'drew with' };
    return all.map((g, i) => {
      const time = all.some(x => x !== g && day(x) === day(g)) ? `, ${new Date(g.when).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : '';
      return `<option value="${i}">${day(g)}${time}, ${g.friend ? `${friend[how(g)]} ${safe(g.friend)}` : alone[how(g)]}</option>`;
    }).join('');
  },
  // The buttons that go through a whole game, a word at a time ('move', 'card', 'turn'). Small screens leave the word out.
  // back and next are whether there is anywhere to go, or what to call it
  steps(at, word, back, next) {
    document.body.classList.toggle('rv-moving', at !== null); // small screens then put the list of games away
    const b = (what, to, short, long) => `<button type="button" class="lk-btn" data-do="${what}" aria-label="${long}" ${to ? '' : 'disabled'}><span class="rv-long">${long}</span><span class="rv-short">${short}</span></button>`;
    if (at === null) return b('next', true, `Step through every ${word}`, `Step through every ${word}`);
    return b('back', back, 'Previous', typeof back === 'string' ? back : `Previous ${word}`) + b('next', next, 'Next', typeof next === 'string' ? next : `Next ${word}`) + b('overview', true, 'Summary', 'Summary');
  },
  list(rows) {
    return `<ul class="rv-worst">${rows.map(r => `<li><button type="button" data-do="${r.do || 'open_turn'}" data-turn="${r.turn}">${r.mark || `<span class="rv-verdict" aria-hidden="true">${r.symbol}</span>`}${r.text}<span class="cost">${r.cost}</span></button></li>`).join('')}</ul>`;
  },
};
