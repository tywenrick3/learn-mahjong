// net.js — talks to the relay on the server so browsers at one table can
// exchange messages. It knows nothing about the games.

// The relay sits next to this script's folder, whichever page is asking.
const NET_ROOT = typeof document === 'undefined' ? '' : new URL('../', document.currentScript.src).href;

const net = {
  code: null,
  key: null,      // secret, proves to the server which browser this is
  id: null,       // public id the server derives from the key; others see this
  host: null,     // id of the browser running the game
  peers: [],      // ids of everyone connected, including us
  who: Object.create(null),        // id -> { name, picture, how, username }: the others who are signed in, as the server says
  wanted: null,   // username of the friend this table is for, if you chose one before opening it
  es: null,
  stream: null,   // names our current connection, for saying goodbye to that one only
  handlers: null,
  was: null,
  outbox: [],
  sending: false,
  slot: null,     // where the game keeps what it knows about the table
  heard: 0,       // when the server last said something
  pinged: false,  // does this server ask whether we are still here?

  myKey() {
    // per tab, and kept across a reload so you get your seat back
    let key = this.key;
    try { key = sessionStorage.getItem('mj-key') || key; } catch (err) { /* blocked: the key lasts as long as the page */ }
    if (!key) {
      const bytes = crypto.getRandomValues(new Uint8Array(28));
      key = Array.from(bytes, b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
      try { sessionStorage.setItem('mj-key', key); } catch (err) { /* same */ }
    }
    return key;
  },

  url(what) { return `${NET_ROOT}api/rooms/${this.code}/${what}?key=${this.key}`; },

  // The table this tab is at: the one in the link, or else the one you stepped away
  // from to read a lesson. saved is what the game kept about it in this tab, if anything.
  table(key) {
    let saved = null;
    this.slot = key;
    try { saved = JSON.parse(sessionStorage.getItem(key)); } catch (err) { /* nothing kept */ }
    const ok = c => typeof c === 'string' && /^[A-Z]{5}$/.test(c), linked = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
    if (!saved || !ok(saved.code)) saved = null;
    if (ok(linked)) return { code: linked, saved: saved && saved.code === linked ? saved : null };
    if (saved) history.replaceState(null, '', `?room=${saved.code}`);
    return { code: saved && saved.code, saved };
  },

  // ---- people with an account. All of this does nothing for those without ----
  // Who is signed in here
  account() { return typeof people === 'undefined' ? null : people.me; },
  // The name to show for somebody: that of their account, so that nobody can pose as your friend
  called(id, name) {
    const f = this.who[id];
    return f && name !== f.name && !String(name).startsWith(`${f.name} `) ? f.name : name; // a second Ana is called Ana 2
  },
  friends(what, ...args) { return typeof invites === 'undefined' ? '' : invites[what](...args); },
  // What you pressed on the page before this one, { join: code }, { meet: username } or { move: … } (lasting.js). Kept in this
  // tab and used once: an address alone, from anywhere, must not seat you or invite anybody
  pressed: null,
  // Came from an invitation on the site: take your place at once
  joining(code) { return Boolean(this.account() && this.pressed && this.pressed.join === code); },
  // Came from the You page to play one friend
  meeting() {
    if (!this.account() || !this.pressed || !this.pressed.meet) return false;
    this.wanted = this.pressed.meet;
    return true;
  },

  // What the game keeps about the table, or null to forget it. The browser has a copy too,
  // so that the same link still leads back to your place after the tab was closed.
  keep(key, data) {
    const mine = this.myKey();
    this.slot = key;
    try { if (data) sessionStorage.setItem(key, JSON.stringify(data)); else sessionStorage.removeItem(key); } catch (err) { /* full or off */ }
    try {
      if (data) localStorage.setItem(`${key}-last`, JSON.stringify({ key: mine, data }));
      else if ((JSON.parse(localStorage.getItem(`${key}-last`)) || {}).key === mine) localStorage.removeItem(`${key}-last`);
    } catch (err) { /* full or off */ }
  },
  // Your old place at this table, if you had one and no open tab is using it
  async back(key, code) {
    let last = null;
    try { last = JSON.parse(localStorage.getItem(`${key}-last`)); } catch (err) { /* nothing kept */ }
    if (!last || !last.data || last.data.code !== code || !/^[a-z0-9]{28}$/.test(last.key)) return null;
    try { if (!await navigator.locks.request(`ts-seat-${last.key}`, { ifAvailable: true }, lock => Boolean(lock))) return null; } catch (err) { return null; }
    sessionStorage.setItem('mj-key', last.key);
    return last.data;
  },

  // handlers: { onOpen(), onRoster(), onMessage(from, data), onDown(), onWho() }
  // was: who ran the game when we were last here. If everyone left, the table waits for them.
  join(code, handlers, was = null) {
    this.leave();
    this.code = code;
    this.key = this.myKey();
    this.id = null;
    this.handlers = handlers;
    this.was = was;
    if (typeof navigator === 'undefined' || !navigator.locks) { this.connect(); return; }
    this.hold(handlers).then(got => { if (this.handlers !== handlers) return; if (got) this.connect(); else this.elsewhere(); });
  },

  // One tab at a time has your seat. A tab you duplicated brings the same key, and the two would push
  // each other out for ever. A page that has only just been left may still have it for a moment
  async hold(handlers) {
    for (let tries = 0; tries < 12 && this.handlers === handlers; tries++) {
      if (tries) await new Promise(r => setTimeout(r, 150));
      const got = await new Promise(ok => navigator.locks.request(`ts-seat-${this.key}`, { ifAvailable: true }, lock => {
        ok(Boolean(lock));
        return lock && this.handlers === handlers ? new Promise(done => { this.letGo = done; }) : undefined;
      }).catch(() => ok(true))); // no locks to be had here: play on without
      if (got) return true;
    }
    return false;
  },
  elsewhere() { return this.stuck({ title: 'Open in another tab', text: 'You are at this table in another tab. Carry on there, or close that tab and try again here.', no: 'Leave it there' }, true); },

  // The server has no place for us
  refused(why) {
    this.es.close();
    this.es = null;
    if (this.handlers.onDown) this.handlers.onDown();
    return this.stuck({ no: 'Play the computer', ...{
      busy: { title: 'All tables are taken', text: 'Too many people are playing with friends right now. Try again in a few minutes.' },
      many: { title: 'Too many tables', text: 'Too many tables are open from your internet connection. Close one that you no longer need, then try again.' },
      full: { title: 'This table is full', text: 'There is no free place here. Ask your friend for a new link, or open a table of your own.' },
    }[why] });
  },
  async stuck(says, moved = false) {
    const { handlers } = this, again = await lake.ask({ yes: 'Try again', ...says });
    if (this.handlers !== handlers) return; // they left meanwhile
    try {
      if (again) {
        if (!moved) { this.connect(); return; }
        // the other tab may have played on since this one was made
        const last = JSON.parse(localStorage.getItem(`${this.slot}-last`));
        if (last && last.key === this.key && last.data) sessionStorage.setItem(this.slot, JSON.stringify(last.data));
      } else for (const k of ['mj-key', this.slot]) sessionStorage.removeItem(k); // only this tab's copy
    } catch (err) { /* off */ }
    if (again) location.reload(); else location.replace(location.pathname);
  },

  connect() {
    const handlers = this.handlers;
    this.heard = Date.now();
    const es = this.es = new EventSource(`${this.url('events')}&answers=1` + (this.was ? `&host=${encodeURIComponent(this.was)}` : ''));
    es.onopen = () => handlers.onOpen && handlers.onOpen();
    es.onerror = () => {
      handlers.onDown && handlers.onDown();
      // The browser retries a dropped stream by itself, but gives up if the
      // server refused it (for example "slow down"). Then we try again shortly.
      if (es.readyState === EventSource.CLOSED && this.es === es) {
        setTimeout(() => { if (this.es === es) this.connect(); }, 3000);
      }
    };
    es.onmessage = e => {
      let m;
      this.heard = Date.now();
      try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.no) this.refused(m.no);
      else if (m.ping) {
        this.pinged = true;
        fetch(`${this.url('here')}&stream=${this.stream}`, { method: 'POST' }).catch(() => {});
      } else if (m.you) {
        this.id = m.you;
        this.stream = m.stream;
      } else if (Array.isArray(m.peers)) {
        this.peers = m.peers;
        this.host = m.host;
        handlers.onRoster && handlers.onRoster();
      } else if (m.who) {
        this.who = Object.assign(Object.create(null), m.who); // looked up by ids that other browsers send
        if (handlers.onWho) handlers.onWho();
      } else if (m.from && m.data && m.data.type === 'react') { // a duck: the same in every game (react.js)
        if (typeof reactions !== 'undefined') reactions.hear(m.from, m.data.n);
      } else if (m.from && m.data && m.data.type === 'lasting') { // another game together (lasting.js)
        if (typeof lasting !== 'undefined') lasting.hear(m.from, m.data);
      } else if (m.from) {
        handlers.onMessage && handlers.onMessage(m.from, m.data);
      }
    };
  },

  // Nothing heard for three pings: the phone was locked or lost its signal, and the browser
  // may take minutes to see that the connection is dead. Make a new one now
  check() {
    if (!this.es || !this.pinged || Date.now() - this.heard < 15000) return;
    this.es.close();
    if (this.handlers.onDown) this.handlers.onDown();
    this.connect();
  },

  // Tell the relay we are going, so the others need not wait for it to notice.
  // It allows a moment for a reload before it tells them.
  bye() {
    if (this.es && this.stream) navigator.sendBeacon(`${this.url('leave')}&stream=${this.stream}`);
    this.stream = null;
  },

  // Wait a moment for what we just said to go out
  async sent() { for (let i = 0; i < 20 && this.es && (this.sending || this.outbox.length); i++) await new Promise(r => setTimeout(r, 50)); },

  leave() {
    this.bye();
    if (this.letGo) this.letGo();
    this.letGo = null;
    if (this.es) this.es.close();
    this.es = null;
    this.outbox = [];
    this.peers = [];
    this.who = Object.create(null);
    this.host = null;
    this.handlers = null;
  },

  isHost() { return !!this.id && this.host === this.id; },

  // to: a browser id, or null for everyone else at the table
  send(to, data) {
    if (data && data.type === 'state') {
      // only the newest picture of the table matters
      this.outbox = this.outbox.filter(m => !(m.to === to && m.data.type === 'state'));
    }
    this.outbox.push({ to, data });
    this.flush();
  },

  // One request at a time, so messages arrive in the order they were sent.
  async flush() {
    if (this.sending || !this.outbox.length || !this.es) return;
    this.sending = true;
    const msgs = this.outbox.splice(0, 20);
    let ok = false;
    try {
      const res = await fetch(this.url('send'), { method: 'POST', body: JSON.stringify({ msgs }) });
      ok = res.ok || res.status === 400 || res.status === 413; // do not retry a message the server refuses
    } catch (err) { /* offline for a moment */ }
    if (!ok && this.es) this.outbox.unshift(...msgs);
    this.sending = false;
    if (this.outbox.length) setTimeout(() => this.flush(), ok ? 0 : 1000);
  },
};

if (typeof window !== 'undefined') {
  try { net.pressed = JSON.parse(sessionStorage.getItem('ts-pressed')); sessionStorage.removeItem('ts-pressed'); } catch (err) { /* off */ }
  // A browser may keep the page for the back button. It must not keep the seat too
  window.addEventListener('pagehide', () => { net.bye(); if (net.letGo) net.letGo(); });
  window.addEventListener('pageshow', e => { if (e.persisted && net.es) net.hold(net.handlers); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) net.check(); });
  setInterval(() => net.check(), 4000);
}
