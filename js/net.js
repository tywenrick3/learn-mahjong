// net.js — talks to the relay on the server so browsers at one table can
// exchange messages. It knows nothing about mahjong.

const net = {
  code: null,
  id: null,
  host: null,     // id of the browser running the game
  peers: [],      // ids of everyone connected, including us
  es: null,
  handlers: null,
  outbox: [],
  sending: false,

  myId() {
    // per tab, and kept across a reload so you get your seat back
    let id = sessionStorage.getItem('mj-id');
    if (!id) {
      const bytes = crypto.getRandomValues(new Uint8Array(12));
      id = Array.from(bytes, b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
      sessionStorage.setItem('mj-id', id);
    }
    return id;
  },

  url(what) { return `api/rooms/${this.code}/${what}?id=${this.id}`; },

  // handlers: { onOpen(), onRoster(), onMessage(from, data), onDown() }
  join(code, handlers) {
    this.leave();
    this.code = code;
    this.id = this.myId();
    this.handlers = handlers;
    this.es = new EventSource(this.url('events'));
    this.es.onopen = () => handlers.onOpen && handlers.onOpen();
    this.es.onerror = () => handlers.onDown && handlers.onDown(); // the browser retries by itself
    this.es.onmessage = e => {
      let m;
      try { m = JSON.parse(e.data); } catch (err) { return; }
      if (Array.isArray(m.peers)) {
        this.peers = m.peers;
        this.host = m.host;
        handlers.onRoster && handlers.onRoster();
      } else if (m.from) {
        handlers.onMessage && handlers.onMessage(m.from, m.data);
      }
    };
  },

  leave() {
    if (this.es) this.es.close();
    this.es = null;
    this.outbox = [];
    this.peers = [];
    this.host = null;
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
