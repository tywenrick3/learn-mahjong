// people.js — who is signed in. Load it in <head> before anything calls lake.picker.
//
// The browser remembers your name and picture (ts-me) so that the button at the top is
// right at once; the server decides whether you are really signed in.

const people = {
  root: typeof document === 'undefined' ? '' : new URL('../', document.currentScript.src).href,
  version: typeof document === 'undefined' ? '' : new URL(document.currentScript.src).search,
  get me() { try { return JSON.parse(localStorage.getItem('ts-me')); } catch (err) { return null; } },
  set me(m) { try { if (m) localStorage.setItem('ts-me', JSON.stringify({ id: m.id, name: m.name, picture: m.picture, asked: Date.now() })); else localStorage.removeItem('ts-me'); } catch (err) { /* full or off */ } },

  say(name) { try { localStorage.setItem('ts-name', JSON.stringify(name)); } catch (err) { /* full or off */ } },
  said() { try { return JSON.parse(localStorage.getItem('ts-name')) || ''; } catch (err) { return ''; } }, // the name last used at a friend's table

  // Ask the server. Resolves to its answer; a refusal is thrown as an error with .code, and
  // .code 0 means that it could not be reached. leaving: finish it even if the page closes
  async ask(what, body, leaving = false) {
    let r;
    try {
      r = await fetch(`${this.root}api/me/${what}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: leaving });
    } catch (err) { throw Object.assign(new Error('offline'), { code: 0 }); }
    const answer = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(answer.error || 'failed'), { code: r.status, ...answer });
    return answer;
  },

  // Make sure of who is signed in. When it is nobody any more, this browser forgets them
  async check() {
    const { me } = await this.ask('');
    if (!me && this.me && typeof sync !== 'undefined') sync.left();
    this.me = me || null;
    const holder = document.getElementById('light');
    if (holder) this.button(holder);
  },

  // Your games on every device, and your friends, once you are signed in
  more() {
    for (const name of ['sync', 'company', 'invites']) {
      if (document.querySelector(`script[src*="js/${name}.js"]`)) continue;
      const s = document.createElement('script');
      s.src = `${this.root}js/${name}.js${this.version}`;
      s.async = false; // in this order
      document.head.append(s);
    }
  },

  // A dot on the button while friend requests wait for an answer
  waiting: 0,
  invites: [], // friends who want to play now, as the server last said
  mark() {
    const a = document.querySelector('.lk-you'), n = this.me ? this.waiting : 0;
    if (!a) return;
    a.classList.toggle('waiting', n > 0);
    if (this.me) a.setAttribute('aria-label', n ? `Your page, ${n} friend request${n > 1 ? 's' : ''}` : 'Your page'); else a.removeAttribute('aria-label');
  },

  // The button after the light picker
  button(holder) {
    let a = document.querySelector('.lk-you');
    if (!a) { a = document.createElement('a'); a.href = `${this.root}you/`; holder.after(a); }
    const { me } = this;
    a.className = 'lk-you';
    a.innerHTML = me ? pictures.draw(me.picture) : '<svg class="who" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="8" r="4.500"/><path d="M3.500 21.500Q4 14.500 12 14.500T20.500 21.500" stroke-linecap="round"/></svg><span class="word">Sign in</span>';
    this.mark();
    if (location.pathname.endsWith('/you/')) a.setAttribute('aria-current', 'page');
    // now and then make sure that it is still so; this also keeps you signed in
    else if (me && !(me.id && Date.now() - me.asked < 12 * 3600e3)) this.check().catch(() => {});
    if (me) this.more();
  },
};
