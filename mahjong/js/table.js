// table.js — what full riichi adds to the mahjong table (js/ui.js draws the rest): the round and
// the dora in the middle, riichi sticks, tiles lying sideways, the calls you can make, why a
// finished hand can't win, and how a win was counted.

const table = {
  on: v => v.rules === 'riichi',
  aiming: false, // you pressed Declare riichi and are choosing the discard

  round: v => `${WINDS[v.wind].name} ${Number(v.dealer) + 1}`,
  // How far into the game, for the light on the lake
  along: v => (v.wind * 4 + v.dealer + 1 - (v.roundOver ? 0 : v.wallLeft / 70)) / v.rounds,
  dora: (v, t) => t && v.dora.includes(plain(t)) ? ['dora'] : [],

  // ---- with friends ----
  // What one seat may see of the table: v is a copy, made to be sent. Nothing may be left in it that
  // tells what the others hold: not their tiles, what they wait for, nor who could take a discard
  shown(v, seat) {
    const open = q => q === seat || (v.roundOver && (v.winners.some(w => w.idx === q) || Boolean(v.drawn && v.drawn.near.includes(q))));
    v.players.forEach((p, q) => {
      if (!open(q)) p.hand = p.hand.map(() => null);
      if (q !== seat) Object.assign(p, { waits: [], furiten: false, missed: '' });
    });
    if (v.current !== seat) { v.options = { tsumo: false, noPattern: false, riichi: [], kan: [], barred: [] }; v.drawnTile = null; }
    if (v.claim) {
      const { tile, from, rob, offers, answers } = v.claim;
      v.claim = { tile, from, rob, offers: seat in offers ? { [seat]: offers[seat] } : {}, answers: seat in answers ? { [seat]: answers[seat] } : {} };
    }
    return v;
  },
  // The table came from another browser, and most of it is written into the page: is every part of it what
  // it should be? The parts the simple game has too are checked in js/lobby.js
  sound(v, me) {
    const whole = (n, from = 0, to = 1e7) => Number.isInteger(n) && n >= from && n <= to, seat = i => whole(i, 0, 3), flag = b => typeof b === 'boolean', word = s => typeof s === 'string' && s.length < 80;
    const list = (l, ok, most) => Array.isArray(l) && l.length <= most && l.every(ok), tiles = (l, most = 14) => list(l, isTileId, most), four = (l, ok) => list(l, ok, 4) && l.length === 4;
    const pattern = y => word(y.name) && word(y.ja) && whole(y.han, 0, 60), offer = o => flag(o.ron) && flag(o.pon) && flag(o.kan) && list(o.chi, c => tiles(c, 2) && c.length === 2, 6);
    const win = w => seat(w.idx) && isTileId(w.tile) && (w.type === 'tsumo' ? w.from === null : w.type === 'ron' && seat(w.from)) && list(w.yaku, pattern, 20) && list(w.bonus, pattern, 3) && tiles(w.under, 5)
      && list(w.fuList, f => word(f[0]) && whole(f[1], 0, 99), 12) && whole(w.han, 0, 99) && whole(w.fu, 0, 200) && whole(w.points) && whole(w.sticks, 0, 999) && word(w.limit) && (w.fed === null || seat(w.fed)) && tiles(v.players[w.idx].hand);
    const meld = m => ['chi', 'pon', 'kan'].includes(m.type) && tiles(m.tiles, 4) && m.tiles.length === (m.type === 'kan' ? 4 : 3) && whole(m.taken, -1, 3) && flag(m.closed);
    return four(v.players, p => list(p.melds, meld, 4) && list(p.hand, () => true, 14) && whole(p.riichi, 0, 2) && whole(p.turned, -1, 60) && flag(p.furiten) && ['', 'pass', 'pattern'].includes(p.missed) && tiles(p.waits, 13) && tiles(p.thrown, 60) && list(p.passed, isTileId, 200))
      && [1, 2].includes(v.winds) && v.rounds === v.winds * 4 && whole(v.wind, 0, v.winds - 1) && seat(v.dealer) && whole(v.repeats, 0, 9999) && whole(v.sticks, 0, 9999) && whole(v.wallLeft, 0, 136) && whole(v.roundNum, 1, 1e5)
      && ['draw', 'discard', 'claim', 'over'].includes(v.phase) && flag(v.roundOver) && (v.phase === 'over') === v.roundOver && flag(v.gameOver)
      && tiles(v.dora, 5) && v.dora.length > 0 && tiles(v.signs, 5) && four(v.bet, flag) && four(v.changes, n => whole(n, -1e7))
      && flag(v.options.tsumo) && flag(v.options.noPattern) && tiles(v.options.riichi) && tiles(v.options.kan) && tiles(v.options.barred)
      && (!v.claim || !(me in v.claim.offers) || offer(v.claim.offers[me])) && (!v.claim || [null, 'added', 'closed'].includes(v.claim.rob))
      && list(v.winners, win, 3) && (!v.winner || win(v.winner)) && Boolean(v.winner) === v.winners.length > 0
      && (!v.drawn || list(v.drawn.near, i => seat(i) && tiles(v.players[i].hand), 4)) && (!v.roundOver || v.winners.length > 0 || Boolean(v.drawn))
      && (!v.next || (seat(v.next[0]) && seat(v.next[1]) && whole(v.next[2], 0, 9999))) && (!v.spare || (whole(v.spare.n, 1, 9999) && list(v.spare.to, seat, 4) && v.spare.to.length > 0));
  },

  // ---- the middle ----
  compass(v) {
    const sticks = v.players.map((p, i) => v.bet[i] ? `<i class="stick stick-${ui.posOf(i)}"></i>` : '').join('');
    const more = [v.repeats && `Repeat ${Number(v.repeats)}`, v.sticks && `${Number(v.sticks)} ${v.sticks > 1 ? 'bets' : 'bet'}`].filter(Boolean).join(', ');
    return `<div class="compass rich">${sticks}<strong>${this.round(v)}</strong>
      <span class="r-dora n${v.dora.length}">Dora ${v.dora.map(t => tileHTML(t)).join('')}</span>
      <span>${Number(v.wallLeft)} left</span>${more ? `<span class="r-more">${more}</span>` : ''}</div>`;
  },

  meld(v, m) {
    const shut = m.type === 'kan' && m.closed, what = { chi: 'Chi: three in a row', pon: 'Pon: three of a kind', kan: shut ? 'Closed kan: four of a kind' : 'Kan: four of a kind' }[m.type];
    return `<span class="meld" title="${what}">${m.tiles.map((t, k) => shut && (k === 0 || k === 3) ? tileBackHTML() : tileHTML(t, { cls: [...(!shut && k === m.taken ? ['lay'] : []), ...this.dora(v, t)] })).join('')}</span>`;
  },

  // ---- why a finished hand can't win. It is a rule, so it shows with the coach off too ----
  whyNot(v) {
    const p = v.players[ui.seat];
    if (v.roundOver || !p.furiten || !p.waits || !p.waits.length) return '';
    if (p.waits.some(t => p.thrown.some(x => plain(x) === t))) return 'You threw one of your winning tiles, so you can only win by drawing (furiten).';
    if (p.missed === 'pattern') return 'That tile finished your hand, but you had no scoring pattern.';
    return p.riichi ? 'You let a winning tile go after riichi, so you can only win by drawing (furiten).' : 'You let a winning tile go, so you can’t win on a discard until you draw again (furiten).';
  },

  // ---- your buttons ----
  // Which tiles of your hand can be thrown now
  free(v) {
    const { barred, riichi } = v.options;
    return this.aiming ? t => riichi.includes(t) : t => !barred.includes(t);
  },
  prompt(v, claim, mine) {
    const b = (act, label, cls = 'call', more = '') => `<button class="lk-btn ${cls}" data-act="${act}" ${more}>${label}</button>`, wrap = (text, buttons = '', cls = '') => `<div class="prompt ${cls}"><span class="prompt-text">${text}</span>${buttons}</div>`;
    const pair = l => `<span class="r-pair">${l.map(t => tileHTML(t, { cls: this.dora(v, t) })).join('')}</span>`;
    if (claim) {
      const o = claim.options, from = v.players[claim.from].name, rob = v.claim.rob;
      return wrap(`${from} ${rob ? 'is making a kan with' : 'discarded'} ${tileHTML(claim.tile, { cls: this.dora(v, claim.tile) })}${o.ron ? ' and it completes your hand.' : ''}`,
        (o.ron ? b('ron', 'Win (ron)', 'primary') : '') + o.chi.map(l => b('chi', `Chi ${pair(l)}`, 'call r-chi', `data-tiles="${l.join()}" aria-label="Chi with ${l.map(tileName).join(' and ')}"`)).join('') + (o.pon ? b('pon', 'Pon') : '') + (o.kan ? b('kan', 'Kan') : '') + b('pass', 'Pass', ''), 'rich');
    }
    if (mine) {
      const o = v.options, kans = o.kan.map(t => b('ownkan', `Kan ${o.kan.length > 1 || o.tsumo ? tileHTML(t) : ''}`, 'call', `data-tile="${t}" aria-label="Kan with ${tileName(t)}"`)).join('');
      if (this.aiming) return wrap('Riichi: which tile will you discard?', b('notyet', 'Not yet', ''), 'rich');
      if (o.tsumo) return wrap('The tile you drew completes your hand.', b('tsumo', 'Win (tsumo)', 'primary') + kans, 'rich');
      const me = v.players[ui.seat], stay = me.riichi ? 'You can make a kan, or discard the tile you drew.' : o.riichi.length ? 'You can be one tile from winning.' : o.noPattern ? 'Your hand is finished, but it has no scoring pattern, so it can’t win yet.' : '';
      const buttons = (o.riichi.length ? b('riichi', 'Declare riichi', 'primary') : '') + kans;
      if (me.riichi && !kans) return wrap('Riichi: the tile you draw is discarded for you.', '', 'waiting');
      return wrap(stay || (o.barred.length ? 'Discard a tile, but not one that would undo the call.' : `Your turn. <span class="also">Tap a tile to discard it, or flick it away.</span><span class="brief">Discard a tile.</span>`), buttons, buttons ? 'rich' : '');
    }
    const why = this.whyNot(v);
    return why ? wrap(why, '', 'waiting') : '';
  },

  // ---- the result ----
  // A finished hand in sets, with its red fives where they were
  sets(hand) {
    const reds = hand.filter(isRedFive), bare = hand.map(plain), back = t => { const i = reds.findIndex(r => plain(r) === t); return i < 0 ? t : reds.splice(i, 1)[0]; };
    const count = countTiles(bare), pairs = Object.keys(count).length === 7 && Object.values(count).every(n => n === 2);
    return (pairs ? sortHand(Object.keys(count)).map(t => [t, t]) : splitHand(bare) || [sortHand(bare)]).map(s => s.map(back));
  },
  hand(v, i, win) {
    const p = v.players[i]; let marked = !win;
    return `<div class="result-hand">${(win ? this.sets(p.hand) : [sortHand(p.hand)]).map(set => `<span class="group">${set.map(t => {
      const last = !marked && t === win.tile;
      if (last) marked = true;
      return tileHTML(t, { cls: [...(last ? ['last'] : []), ...this.dora(v, t)] });
    }).join('')}</span>`).join('')}${p.melds.map(m => this.meld(v, m)).join('')}</div>`;
  },
  win(v, w) {
    const mine = w.idx === ui.seat, name = mine ? 'You' : v.players[w.idx].name, num = n => Number(n).toLocaleString('en'), both = y => `${esc(y.name)}${y.name.toLowerCase() === y.ja ? '' : ` <i>${esc(y.ja)}</i>`}`;
    const how = w.type === 'tsumo' ? `${name} drew the winning tile (tsumo).` : `${name} won on ${w.from === ui.seat ? 'your' : `${v.players[w.from].name}’s`} discard (ron).`;
    const under = w.under.length ? `<p class="r-under">Hidden dora, for a win after riichi: ${w.under.map(t => tileHTML(yaku.doraOf(t))).join('')}</p>` : '';
    const fu = w.fuList.length ? `<details class="r-how"><summary>How this was counted</summary><table class="yaku">${w.fuList.map(([what, n]) => `<tr><td>${esc(what)}</td><td>${Number(n)} fu</td></tr>`).join('')}</table>
      <p>${w.fuList.reduce((n, f) => n + f[1], 0) === w.fu ? 'That makes' : 'Rounded up, that is'} ${Number(w.fu)} fu. ${w.limit ? `From ${Number(w.han)} han${w.han < 5 ? ` and ${Number(w.fu)} fu` : ''} the hand pays a fixed amount, called ${esc(w.limit)}.` : 'Fu are the finer count. More fu means a few more points for the same han.'}</p></details>` : '';
    return `<h2>${mine ? 'You win the round' : `${name} wins the round`}</h2><p>${how}</p>${this.hand(v, w.idx, w)}${under}
      <table class="yaku">${w.yaku.map(y => `<tr><td>${both(y)}</td><td>${w.limit === 'yakuman' ? 'limit' : `${Number(y.han)} han`}</td></tr>`).join('')}${w.bonus.map(y => `<tr><td>${both(y)}</td><td>${Number(y.han)} han</td></tr>`).join('')}
        <tr class="total"><td>${w.limit === 'yakuman' ? 'A limit hand (yakuman)' : `${Number(w.han)} han, ${Number(w.fu)} fu${w.limit ? ` (${esc(w.limit)})` : ''}`}</td><td>${num(w.points)}</td></tr></table>${fu}
      ${w.fed !== null && w.fed !== undefined ? `<p>${w.fed === ui.seat ? 'You' : v.players[w.fed].name} gave the last set of this limit hand, so ${w.fed === ui.seat ? 'you pay' : 'they pay'} for it.</p>` : ''}`;
  },
  // Who gained and lost, which includes the bets
  paid(v) {
    if (v.changes.every(n => !n)) return '';
    const sticks = v.winners.reduce((n, w) => n + w.sticks, 0);
    return `<ul class="r-paid">${[0, 1, 2, 3].map(d => { const i = ui.seatAt(d), n = v.changes[i]; return `<li class="${n > 0 ? 'up' : ''}"><span>${ui.nameOf(v, i)}</span><span>${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(Number(n)).toLocaleString('en')}</span></li>`; }).join('')}</ul>
      ${sticks ? `<p>This includes ${Number(sticks)} riichi ${sticks > 1 ? 'bets' : 'bet'} of 1,000.</p>` : ''}${v.spare ? `<p>${v.spare.n > 1 ? `The ${Number(v.spare.n)} riichi bets` : 'The riichi bet'} left on the table ${v.spare.n > 1 ? 'go' : 'goes'} to ${v.spare.to.map(i => i === ui.seat ? 'you' : v.players[i].name).join(' and ')}, for coming first.</p>` : ''}`;
  },
  coming(v) {
    if (v.gameOver || !v.next) return '';
    const [dealer, wind, repeats] = v.next, who = dealer === ui.seat ? 'you are' : `${v.players[dealer].name} is`;
    return `<p>Next is ${WINDS[wind].name} ${Number(dealer) + 1}${repeats ? `, repeat ${Number(repeats)}` : ''}, and ${who} ${dealer === v.dealer ? 'still ' : ''}the dealer.${repeats ? ` A repeat makes the next win worth ${(300 * repeats).toLocaleString('en')} more.` : ''}</p>`;
  },
  result(v) {
    if (v.winners.length) return v.winners.map(w => this.win(v, w)).join('<hr>') + this.paid(v) + this.coming(v);
    const near = v.drawn.near, names = near.map(i => i === ui.seat ? 'You' : v.players[i].name), list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
    const say = !near.length ? 'Nobody was one tile from winning, so nobody pays.' : near.length === 4 ? 'Everyone was one tile from winning, so nobody pays.' : `${list} ${near.length > 1 || near[0] === ui.seat ? 'were' : 'was'} one tile from winning, and the others pay for that.`;
    return `<h2>Round drawn</h2><p>The wall ran out. ${say}</p>${near.length ? near.map(i => `<div class="r-near"><strong>${ui.nameOf(v, i)}</strong>${this.hand(v, i)}</div>`).join('') : ''}${this.paid(v)}${this.coming(v)}`;
  },

  // ---- the coach (its words are in riichi-coach.js) ----
  // Your choices this turn, best first, or null when there is nothing to choose. Worked out once a turn
  choices(v) {
    const you = v.players[ui.seat], key = [v.roundNum, v.wallLeft, you.discards.length, you.melds.length, ...you.hand].join();
    if (!ui.engine || ui.shared || you.riichi || v.options.tsumo) return null;
    if (ui.asked.key !== key) { const seen = players.sight(ui.engine, ui.seat); ui.asked = { key, step: 0, seen, list: guide.judge(seen, v.options.barred) }; }
    return ui.asked.list.length > 1 ? ui.asked.list : null;
  },
  // The coach on the move you are making, before it is made: { kind, text } or null
  review(v, action) {
    if (!ui.engine) return null;
    const p = v.players[ui.seat], offer = v.claim && v.claim.offers[ui.seat], seen = players.sight(ui.engine, ui.seat);
    if (action.type === 'discard') { const l = this.choices(v); return l ? guide.review(seen, l, action.tile, Boolean(action.riichi), v.options) : null; }
    const call = action.type === 'chi' ? action : ['pon', 'kan'].includes(action) ? action : null;
    return call && offer && !p.riichi ? guide.reviewCall(seen, offer, v.claim.tile, call) : null;
  },
  coach(v, { list, step, claim, button, comment }) {
    const p = v.players[ui.seat], wall = v.options, say = s => `<p>${s}</p>`;
    const waits = l => `<div class="waits">${l.map(t => `<span class="wait">${tileHTML(t, { cls: this.dora(v, t) })}<small>${ui.unseen(v, t)} left</small></span>`).join('')}</div>`;
    if (v.roundOver) return say(v.winners.length ? 'Look at the patterns the hand scored. Each one adds han, and each han makes the hand worth more.' : 'When the wall runs out, players who are one tile from winning are paid by those who are not.');
    if (wall.tsumo || (claim && claim.options.ron)) return say('<strong>Your hand is finished, and it has a scoring pattern.</strong>');
    if (claim) {
      const key = `claim ${v.roundNum} ${v.wallLeft} ${claim.from} ${claim.tile}`;
      if (ui.asked.key !== key) ui.asked = { key, step: 0 };
      const seen = players.sight(ui.engine, ui.seat);
      return (comment && ui.asked.step ? '' : say(guide.price(seen))) + (ui.asked.step ? say(`<strong>${guide.advise(seen, claim.options, claim.tile)}</strong>`) : button('Should I take it?'));
    }
    if (list) {
      const best = list[0], { seen } = ui.asked, kan = wall.kan.length ? 'You can make a kan. It gives you another tile, and turns over another dora that counts for everyone.' : '';
      const move = kan && step > 2 && players.turn(ui.engine, ui.seat);
      if (move && move.type === 'kan') return say(`Make the kan with <strong>${tileName(move.tile)}</strong> first. You get another tile, and your hand is as close to winning as before.`);
      if (step > 2) return say(`Try ${best.away === 0 && wall.riichi.includes(best.tile) && best.count ? 'declaring riichi and discarding' : 'discarding'} <span class="inline-tile">${tileHTML(best.tile, { cls: this.dora(v, best.tile) })}</span> <strong>${tileName(best.tile)}</strong>. ${guide.reason(seen, list, wall)}`)
        + (best.away === 0 && best.count ? `<p>These would finish your hand:</p>${waits(best.helps.map(t => yaku.IDS[t]))}` : '');
      if (step === 2) return say(`It’s one of the ${this.few(list).length === 3 ? 'three' : 'two'} marked tiles. Which does your hand need least?`) + button('Show me');
      if (step === 1) return say(guide.nudge(seen, list, wall)) + button('Narrow it down');
      return say(`${guide.describe(seen, wall)}${kan ? ` ${kan}` : ''}`) + button('Give me a hint');
    }
    if (p.waits && p.waits.length) return p.waits.some(t => ui.unseen(v, t)) ? say('<strong>You are one tile away.</strong> These would finish your hand:') + waits(p.waits) + this.lacking(p) : say('<strong>You are one tile away,</strong> but every tile that would finish your hand is already showing.');
    if (p.riichi) return say('You have declared riichi, so your hand can’t change now.');
    return comment ? '' : say(p.melds.some(m => !m.closed) ? 'Watch what the others throw away. A tile they have thrown is one they can’t win on.' : 'While you call nothing, you can declare riichi once you are one tile from winning.');
  },
  // Tiles that finish your hand without giving it a pattern
  lacking(p) {
    if (!ui.engine || p.riichi || p.furiten) return ''; // furiten has its own words, beside your hand
    const bad = p.waits.filter(t => !ui.engine.worth(ui.seat, t, (ui.seat + 1) % 4)), names = bad.map(tileName), closed = p.melds.every(m => m.closed);
    if (!bad.length) return '';
    return `<p>${bad.length === p.waits.length ? 'The hand has no pattern' : `With ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]} there is no pattern`}, so ${closed ? 'you can only win by drawing the tile yourself' : 'you can’t win that way yet'}.</p>`;
  },
  // The tiles marked at the second step: different kinds, best first
  few(list) { return list.filter((m, i) => list.findIndex(x => x.t === m.t) === i).slice(0, 3); },
};
