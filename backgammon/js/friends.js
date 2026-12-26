// friends.js — inviting a friend, sitting down together, and what the side
// panel says while you play. The game itself is in table.js; ui.js draws it.

const friends = {
  table: null,
  code: null,
  card: null,     // 'invite' | 'join' | 'wait' | null
  note: '',

  link() { return `${location.origin}${location.pathname}?room=${this.code}`; },
  myName() { return store.get('ts-name') || ''; },
  other() { const t = this.table; return t && t.t && t.me >= 0 ? t.t.seats[1 - t.me] : null; },
  name() { const s = this.other(); return s ? net.called(s.cid, s.name) : 'Your friend'; },

  // Opened by a link? Then the invitation comes first, or the table itself after a reload
  // or a look at another page.
  arrive() {
    const { code, saved } = net.table('ts-bg-table');
    if (!code) return false;
    this.code = code;
    ui.backdrop();
    const together = lasting.arriving(code); // from another game, with the friend you played there
    if (saved) this.sit(saved.name, saved.table);
    else if (together) this.sit(together.name, null, $('cube').checked, Number($('match').value), together.host);
    else if (net.joining(code)) this.sit(net.account().name);
    else net.back('ts-bg-table', code).then(old => { if (old) this.sit(old.name, old.table); else { this.linked = true; counting.invited(); this.show('join'); } });
    return true;
  },

  invite() { this.linked = false; ui.backdrop(); this.show('invite'); },

  // Take a place: a new table, the one in the link, or the one from before a reload
  // host: who will run the table, when you came here together
  sit(name, saved = null, cubed = false, match = 0, host = null) {
    if (this.table) this.table.stop();
    const keep = packed => {
      net.keep('ts-bg-table', { code: this.code, name, table: packed });
      const g = table && table.t && table.t.game;
      if (g && net.isHost() && (g.record.length || g.steps.length)) counting[g.phase === 'over' ? 'ended' : 'begun']('friend', this.code); // one of the two counts for both
    };
    const table = this.table = new Table({ net, name, saved, keep, cubed, match, view: {
      jump: () => { if (!table.playing) { this.refresh(); return; } this.show(null); ui.jump(table); },
      show: (act, mine, before) => ui.showAct(act, mine, before),
      refresh: () => this.refresh(),
    } });
    this.show('wait');
    net.join(this.code, table.handlers(), host);
    if (table.t && table.t.game) { // back after a reload: my place is known once the relay answers
      const ready = setInterval(() => {
        if (this.table !== table) clearInterval(ready);
        else if (net.id) { clearInterval(ready); if (table.playing && ui.table !== table) { this.show(null); ui.jump(table); } }
      }, 50);
    }
  },

  refresh() {
    if (this.table.playing) { if (ui.table === this.table) ui.render(); return; }
    if (ui.table === this.table) ui.backdrop(); // our place was given away
    this.show('wait');
  },

  async leave() {
    const t = this.table, playing = t && t.playing && !t.left;
    if (playing && t.t.game.phase !== 'over' && !await lake.ask({ title: 'Leave the table?', text: `This ends your game with ${this.name()}.`, yes: 'Leave the table', no: 'Keep playing' })) return;
    if (playing) await t.leave();
    if (t !== this.table) return;
    if (this.table) this.table.stop();
    net.leave();
    net.wanted = null;
    lasting.alone();
    this.table = this.code = null;
    net.keep('ts-bg-table', null);
    history.replaceState(null, '', location.pathname);
    this.show(null);
    ui.solo();
    const again = document.querySelector('.ctl-new');
    if (again && document.activeElement === document.body) again.focus({ preventScroll: true });
  },

  // ---- the card over the board ----
  show(card) {
    const el = $('invite'), t = this.table;
    this.card = card;
    const name = net.account() ? '' : `<label>Your name <input id="friend-name" maxlength="16" autocomplete="nickname" placeholder="Player"></label>`;
    const cancel = label => `<button type="button" class="lk-btn" data-do="leaveTable">${label}</button>`;
    let html = '';
    if (card === 'invite') html = `<h2>Play a friend</h2><p>Open a table, then send your friend the link or tell them its word. Your game against the computer is kept for later.</p>
      <form>${name}<label class="tick">Length <select id="friend-match">${$('match').innerHTML}</select></label><label class="tick"><input type="checkbox" id="friend-cube"> Play with the doubling cube</label><div class="bg-buttons"><button class="lk-btn primary">Open a table</button>${cancel('Cancel')}</div></form>`;
    if (card === 'join') html = `<h2>A friend has invited you</h2><p>${net.account() ? 'T' : 'Pick a name and t'}ake your place at the board.</p>
      <form>${name}<div class="bg-buttons"><button class="lk-btn primary">Join the game</button>${cancel('Play the computer')}</div></form>`;
    if (card === 'wait') html = t.full ? `<h2>This table is full</h2><p>Two people are already playing here. Ask your friend for a new link, or open a table of your own.</p><div class="bg-buttons">${cancel('Play the computer')}</div>`
      : lasting.coming && !t.left ? `<h2>Waiting for ${lasting.coming}</h2><p>They are on their way from the other game.</p><div class="bg-buttons">${cancel('Cancel')}</div>`
      : t.knocking ? `<h2>Asking to join…</h2><p>A game is under way and one player has dropped out. The other player can let you take their place.</p><div class="bg-buttons">${cancel('Cancel')}</div>`
      : t.t && !t.down && this.linked ? `<h2>Nobody else is here yet</h2><p>The game starts when your friend is back at the table. If they have closed it, ask them for a new link.</p><div class="bg-buttons">${cancel('Play the computer')}</div>`
      : t.t && !t.down ? `<h2>Waiting for your friend</h2><p>${net.account() ? 'Invite a friend who is here, or send them the link' : 'Send them the link'}. The game starts as soon as they join.</p><div data-friends></div>${bring.ways()}
        <div class="bg-buttons">${bring.buttons()}${cancel('Cancel')}</div>`
        : `<h2>Finding the table…</h2><p>This takes a moment.</p><div class="bg-buttons">${cancel('Cancel')}</div>`;
    if (!card) { net.friends('over'); bring.over(); }
    if (html === this.html) { net.friends('fill'); bring.fill(); return; } // leave it alone while someone is using it
    this.html = html;
    el.innerHTML = html && `<div class="lk-paper" role="dialog" aria-label="Play a friend">${html}</div>`;
    net.friends('fill');
    bring.fill();
    const input = $('friend-name'), form = el.querySelector('form');
    if (input) { input.value = this.myName(); input.focus({ preventScroll: true }); }
    if ($('friend-cube')) { $('friend-cube').checked = $('cube').checked; $('friend-match').value = $('match').value; ui.pair($('friend-match'), $('friend-cube')); } // as you play the computer
    if (form) form.addEventListener('submit', e => {
      e.preventDefault();
      const mine = input ? input.value.trim() || 'Player' : net.account().name;
      if (input) store.set('ts-name', mine);
      const cubed = card === 'invite' && $('friend-cube').checked, match = card === 'invite' ? Number($('friend-match').value) : 0;
      if (card === 'invite') {
        const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
        this.code = Array.from(crypto.getRandomValues(new Uint8Array(5)), b => letters[b % letters.length]).join('');
        history.replaceState(null, '', `?room=${this.code}`);
      }
      this.sit(mine, null, cubed, match);
    });
  },

  // ---- beside the board ----
  panel() {
    const t = this.table;
    if (!t || !t.playing) return '<h2>Play a friend</h2><p>You each see the same board and the same dice, from your own side.</p>';
    const them = this.name(), [mine, theirs] = [t.t.score[t.me], t.t.score[1 - t.me]];
    const place = t.down ? '<p><strong>Your connection dropped.</strong> Trying to get back to the table…</p>'
      : t.left ? `<p><strong>${them} left the table.</strong> You can open a new one to play again.</p>`
      : !t.here(1 - t.me) ? `<p><strong>${them} is away.</strong> Their place is kept. They can come back with the same link:</p><p><input readonly value="${this.link()}" aria-label="Link to this table" onfocus="this.select()"></p>` : '';
    const knock = t.knock ? `<p><strong>${t.knock.name} would like to take ${them}’s place.</strong> If ${them} opened the link again on another device, this may be them.</p>
      <div class="bg-buttons"><button type="button" class="lk-btn primary" data-do="letIn">Let them in</button><button type="button" class="lk-btn" data-do="turnAway">No</button></div>` : '';
    const g = t.t.game, asked = g.phase === 'offer' && g.turn !== t.me && !ui.hold
      ? `<p><strong>${them} offers to double.</strong> Take it, and you play on for ${coach.points(g.stake * 2)}. ${g.canTurn(t.me, g.stake * 2) ? 'The cube becomes yours, so only you can double next. ' : ''}Give up, and you lose ${coach.points(g.stake)} now.</p>` : '';
    const matches = mine + theirs ? ` Matches won: you ${mine}, ${them} ${theirs}.` : '';
    const score = g.match ? `${ui.matchText(g)} ${lasting.line() || matches}` : t.t.cubed && mine + theirs ? `Points: you ${mine}, ${them} ${theirs}.` : lasting.line() || (mine + theirs ? `Games won: you ${mine}, ${them} ${theirs}.` : 'First game.');
    const rule = t.t.cubed && !asked && !(g.match && g.match.crawford) ? ' You are playing with the doubling cube. It shows what this game is worth, and you can offer to double before you roll.' : '';
    return `<h2>Playing ${them}</h2>${net.friends('face', this.other().cid)}${knock || place}${asked}<p>${score}${rule} There is no coach when you play a friend.</p>`;
  },

  // How the two of you stand, and whether you may go on to another game (lasting.js). A match counts once
  company() {
    const t = this.table, g = t && t.playing && !ui.hold && t.t.game, over = Boolean(g) && g.phase === 'over' && (!g.match || g.matchWon());
    lasting.update(!g ? null : { cid: this.other().cid, name: this.name(), mine: t.name, key: 'ts-bg-table', over, won: over ? g.result.winner === t.me : null });
  },

  again() {
    const next = lasting.card();
    if (next && next.buttons !== null) return { next, note: '', button: next.buttons };
    const t = this.table, [mine, theirs] = [t.t.again[t.me], t.t.again[1 - t.me]], more = Boolean(t.t.game.nextMatch());
    return { next, note: next ? '' : mine ? `<p>Waiting for ${this.name()}${more ? '' : ' to say yes'}…</p>` : theirs ? `<p><strong>${this.name()} ${more ? 'is ready for the next game' : 'wants to play again'}.</strong></p>` : '',
      button: `${mine ? '' : `<button type="button" class="lk-btn primary" data-do="playAgain">${more ? 'Next game' : 'Play again'}</button>`}${lasting.button()}${net.friends('after', [this.other().cid])}${reactions.thanks()}` };
  },
};

document.addEventListener('keydown', e => { if (e.key === 'Escape' && ['invite', 'join'].includes(friends.card)) friends.leave(); });
