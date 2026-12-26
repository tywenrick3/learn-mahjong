// newgame.js — the New game button beside every table. It opens one card: play the computer
// or a friend, and what has to be settled before the first move.
//
// What can be chosen are the page's own labels marked data-setup, so there is one of each:
// they move into the card while it is open and go back after. data-setup="computer" marks one
// that only matters against the computer. Closing the card puts every choice back as it was.
const newgame = {
  open: false,
  shut: 0, // when the last card closed
  // many: friends, not one friend. lost: what you would lose, if a game is under way.
  // name: what you called yourself last time. named: you are signed in, so nobody has to ask.
  // lost can also be a function, asked again after every choice; it may answer { text, yes }, where yes is
  // what the button says. withFriends(): something to add about playing friends
  // Resolves to null, or to { friend, name } once you have chosen
  ask({ many, lost, name: known, named, withFriends }) {
    // A second press while the card is up or still closing, or the second half of a double press on Start
    if (this.open || Date.now() - this.shut < 400) return Promise.resolve(null);
    this.open = true;
    return new Promise(done => {
      const d = document.createElement('dialog'), labels = [...document.querySelectorAll('[data-setup]')].sort((a, b) => (b.dataset.setup > '') - (a.dataset.setup > '')); // the computer first
      const inputs = labels.map(l => l.querySelector('select, input')), read = i => i.type === 'checkbox' ? i.checked : i.value, before = inputs.map(read);
      d.className = 'lk-ask lk-paper ctl-card';
      d.setAttribute('aria-label', 'New game');
      d.innerHTML = `<h2>New game</h2><form method="dialog">
        <fieldset class="ctl-who"><legend class="sr">Who you play</legend><label><input type="radio" name="who" value="computer" checked> The computer</label><label><input type="radio" name="who" value="friend"> ${many ? 'Friends' : 'A friend'}</label></fieldset>
        <p></p><div class="ctl-rows"></div>
        <label class="ctl-name">Your name <input maxlength="16" autocomplete="nickname" placeholder="Player"></label>
        <div class="ctl-two"><button class="lk-btn primary" value="yes"></button><button class="lk-btn" value="">${(typeof lost === 'function' ? lost().text : lost) ? 'Keep playing' : 'Cancel'}</button></div></form>`;
      const form = d.querySelector('form'), name = d.querySelector('.ctl-name'), rows = d.querySelector('.ctl-rows'), homes = labels.map(l => { const mark = document.createComment(''); l.before(mark); return mark; });
      rows.append(...labels);
      name.querySelector('input').value = known || '';
      const friend = () => form.elements.who.value === 'friend';
      const show = () => {
        const now = typeof lost === 'function' ? lost() : { text: lost };
        d.querySelector('p').textContent = friend() ? `Open a table, then send your ${many ? 'friends' : 'friend'} the link or tell them its word. Your game against the computer is kept for later.${withFriends ? withFriends() : ''}` : now.text || '';
        for (const l of labels) l.classList.toggle('away', friend() && l.dataset.setup === 'computer');
        name.hidden = !friend() || named;
        d.querySelector('[value="yes"]').textContent = friend() ? 'Open a table' : now.yes || 'Start';
      };
      form.addEventListener('change', show);
      d.addEventListener('close', () => {
        const yes = d.returnValue === 'yes', answer = yes ? { friend: friend(), name: name.querySelector('input').value } : null;
        labels.forEach((l, i) => {
          l.classList.remove('away');
          homes[i].replaceWith(l);
          if (yes || read(inputs[i]) === before[i]) return;
          inputs[i][inputs[i].type === 'checkbox' ? 'checked' : 'value'] = before[i];
          inputs[i].dispatchEvent(new Event('change', { bubbles: true }));
        });
        d.remove();
        this.open = false;
        this.shut = Date.now();
        done(answer);
      });
      document.body.append(d); // before show(), which may look the choices up on the page
      show();
      d.showModal();
    });
  },
};
