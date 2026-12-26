// learn.js — plays the lessons of any game: short steps beside something you can
// touch. The game brings the words and draws the stage; this keeps your place.
//
// learn.start({
//   key,        where to remember progress
//   lessons,    [{ title, steps: [{ title, text, ... }] }]. Those marked later: true come
//               last: a first game does not need them, so ready is shown before them too
//               a step with `options` and `answer` is a question (`why` follows);
//               a step with `task` waits until the stage says it was done;
//               any other step is only read
//               a lesson with link: [label, address] offers that beside its last step
//   draw(step, say),  shows the step on the stage. say.right(text), say.wrong(text)
//               (offers another try) and say.hint(text) answer what was done there
//   ready,      { title, text, links: [[label, address]] } after the last lesson
//   further     { heading, count, ready } for the later lessons, where a game has its own words for them.
//               A later lesson with begins: { heading, count, ready } starts another group of its own
// learn.html#more opens the first of the later lessons not done yet, and #lesson-16 opens that one,
// without losing your place. ?back=GAME.MOVE adds the way back to a review (js/card.js)
// })

const learn = {
  start(game) {
    const $ = id => document.getElementById(id);
    let kept = {};
    try { kept = JSON.parse(localStorage.getItem(game.key)) || {}; } catch (err) { /* start afresh */ }
    const total = game.lessons.length, extra = game.lessons.findIndex(l => l.later), basics = extra < 0 ? total : extra;
    // The later lessons in their groups, and the one a lesson belongs to
    const groups = game.lessons.flatMap((l, i) => i === basics || l.begins ? [{ from: i, ...(i === basics ? game.further : l.begins) }] : []).map((g, k, all) => ({ ...g, to: all[k + 1] ? all[k + 1].from : total }));
    const groupOf = i => groups.find(g => i >= g.from && i < g.to), finished = i => { const g = groupOf(i - 1); return g && g.ready || game.ready; }; // what is said once lesson i is all that is left
    const done = new Set((Array.isArray(kept.done) ? kept.done : []).filter(i => i >= 0 && i < total));
    let at = Number.isInteger(kept.at) && kept.at >= 0 && kept.at <= total ? kept.at : 0, step = 0, state = {}, rest = kept.rest === true && groups.some(g => g.from === at); // rest: a group is finished, and the next has not been started
    if (location.hash === '#more' && groups.length) { rest = false; at = basics; while (at < groups[0].to && done.has(at)) at++; if (at === groups[0].to) at = basics; }
    const asked = /^#lesson-(\d+)$/.exec(location.hash);
    let home = null; // your place, while you visit a lesson from a link
    if (asked && game.lessons[asked[1] - 1]) {
      home = { at, rest };
      rest = false;
      at = asked[1] - 1;
      const back = /^(\d+)(?:\.(\d+))?$/.exec(new URLSearchParams(location.search).get('back') || '');
      if (back) game.lessons[at].link = ['Back to your game', `review.html?game=${back[1]}${back[2] ? `&at=${back[2]}` : ''}`, true]; // offered even if the last step is skipped
    }
    // another tab may have finished lessons since this page was opened
    const save = () => { try { const l = JSON.parse(localStorage.getItem(game.key)); for (const i of l && Array.isArray(l.done) ? l.done : []) if (i >= 0 && i < total) done.add(i); } catch (err) { /* nothing kept yet */ } try { localStorage.setItem(game.key, JSON.stringify({ at, rest, ...home, done: [...done] })); } catch (err) { /* off */ } };

    const now = () => at < total && !rest && game.lessons[at].steps[step];
    const waiting = () => { const s = now(); return s && (s.options || s.task) && !state.right; };

    function show() {
      state = {};
      const turn = state;
      const say = kind => text => { if (turn !== state) return; Object.assign(state, { right: kind === 'right' || state.right, text, kind }); panel(); answer(); };
      game.draw(now() || null, { right: say('right'), wrong: say('wrong'), hint: say('hint') });
      panel();
      list();
      save();
    }

    // What is said about your answer may be below the edge of a small screen, or behind the buttons there
    function answer() {
      const p = $('panel');
      if (state.text && p.getBoundingClientRect().bottom > innerHeight) p.scrollIntoView({ block: 'end', behavior: lake.calm.matches ? 'auto' : 'smooth' });
    }

    function panel() {
      const s = now();
      if (!s) {
        const { title, text, links } = finished(at);
        $('panel').innerHTML = `<h2>${title}</h2><p>${text}</p><div class="ln-buttons">${links.map(([label, to], i) => `<a class="lk-btn ${i ? '' : 'primary'}" href="${to}">${label}</a>`).join('')}${rest ? '<button type="button" class="lk-btn" data-go="on">More lessons</button>' : ''}<a class="lk-btn" href="../">Choose another game</a></div>`;
        return;
      }
      const n = game.lessons[at].steps.length, answered = s.options && state.pick !== undefined;
      const options = !s.options ? '' : `<div class="ln-options">${s.options.map((o, i) => {
        const mark = !answered ? '' : i === s.answer ? '✓' : i === state.pick ? '✕' : '';
        return `<button type="button" data-pick="${i}" ${answered ? 'disabled' : ''} class="${mark === '✓' ? 'right' : ''}"><span>${o}</span>${mark ? `<b role="img" aria-label="${mark === '✓' ? 'Right answer' : 'Your answer'}">${mark}</b>` : ''}</button>`;
      }).join('')}</div>`;
      const word = { right: 'Yes. ', wrong: 'Not quite. ', hint: '' }[state.kind];
      const last = step === n - 1, group = groupOf(at);
      $('panel').innerHTML = `<p class="ln-count">${group ? `${group.count || 'Extra lesson'} ${at - group.from + 1} of ${group.to - group.from}` : `Lesson ${at + 1} of ${basics}`}, step ${step + 1} of ${n}</p><h2>${s.title}</h2><p>${s.text}</p>${options}
        <p class="ln-say" role="status">${state.text !== undefined ? `<strong>${word}</strong>${state.text}` : ''}</p>
        <div class="ln-buttons">${state.kind === 'wrong' && s.task ? '<button type="button" class="lk-btn primary" data-go="again">Try again</button>' : ''}
          ${at || step ? '<button type="button" class="lk-btn" data-go="back">Back</button>' : ''}
          <button type="button" class="lk-btn ${waiting() ? '' : 'primary'}" data-go="next">${waiting() ? 'Skip' : last ? (at === total - 1 || groups.some(g => g.from === at + 1) ? 'Finish' : 'Next lesson') : 'Next'}</button>${last && game.lessons[at].link && (!waiting() || game.lessons[at].link[2]) ? `<button type="button" class="lk-btn" data-go="link">${game.lessons[at].link[0]}</button>` : ''}</div>`;
    }

    // The number of a lesson, or a tick, and its picture where it has one (js/lesson-art.js)
    const drawing = i => typeof lessonArt === 'undefined' ? '' : lessonArt.draw(game.key.replace('ts-learn-', ''), i);
    const number = i => {
      const n = `<span class="n">${done.has(i) ? '✓' : i + 1}</span>`, art = drawing(i);
      return art ? `${n}<span class="ln-pic${done.has(i) && i !== fresh ? ' done' : ''}">${art}</span>` : n;
    };
    let fresh = null; // the lesson just finished: its picture fills with colour while you look

    function list() {
      $('lessons').innerHTML = game.lessons.map((l, i) => { const g = groups.find(x => x.from === i); return `${g ? `<li class="ln-later">${g.heading || 'When you have played a few games'}</li>` : ''}<li><button type="button" data-lesson="${i}" ${i === at && !rest ? 'aria-current="step"' : ''}>${number(i)}<span>${l.title}</span></button></li>`; }).join('');
      if (fresh === null) return;
      const pic = $('lessons').querySelector(`[data-lesson="${fresh}"] .ln-pic`);
      fresh = null;
      if (pic) { pic.getBoundingClientRect(); pic.classList.add('done'); }
    }

    const go = {
      again: show,
      next() {
        const last = step === game.lessons[at].steps.length - 1;
        if (typeof counting !== 'undefined') counting.lesson(at + 1, game.lessons[at].title, last);
        if (!last) step++;
        else { if (!done.has(at)) fresh = at; done.add(at); if (home && home.at === at) home = null; at++; step = 0; rest = groups.some(g => g.from === at); }
        show();
      },
      link() { const to = game.lessons[at].link[1]; go.next(); location.href = to; }, // this lesson is done
      on() { rest = false; show(); },
      back() {
        if (step) step--; else { at--; step = game.lessons[at].steps.length - 1; }
        show();
      },
    };
    $('panel').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.go) {
        go[b.dataset.go]();
        const next = $('panel').querySelector('h2');
        next.tabIndex = -1;
        next.focus({ preventScroll: true });
        // on a phone the stage is above the words
        if ($('stage').getBoundingClientRect().top < 0) $('stage').scrollIntoView();
        // and on one held sideways it stays put, while the words may have been scrolled away
        else if (next.getBoundingClientRect().top < 0) $('panel').scrollIntoView();
      } else if (b.dataset.pick !== undefined && state.pick === undefined) {
        const s = now();
        state.pick = Number(b.dataset.pick);
        Object.assign(state, { right: true, kind: state.pick === s.answer ? 'right' : 'wrong', text: s.why || '' });
        panel();
        answer();
        $('panel').querySelector('[data-go="next"]').focus({ preventScroll: true });
      }
    });
    $('lessons').addEventListener('click', e => {
      const b = e.target.closest('[data-lesson]');
      if (b) { at = Number(b.dataset.lesson); step = 0; rest = false; home = null; show(); $('stage').scrollIntoView({ block: 'nearest' }); const h = $('panel').querySelector('h2'); h.tabIndex = -1; h.focus({ preventScroll: true }); if (h.getBoundingClientRect().top < 0) $('panel').scrollIntoView(); }
    });
    // On a phone the buttons wait at the edge of the screen while there is more to read under them, and only then does the last line fade
    const fade = () => { const b = $('panel').querySelector('.ln-buttons'); if (b) b.classList.toggle('more', $('panel').getBoundingClientRect().bottom - b.getBoundingClientRect().bottom > 4); };
    addEventListener('scroll', fade, { passive: true });
    addEventListener('resize', fade);
    new MutationObserver(fade).observe($('panel'), { childList: true });
    if (document.fonts) document.fonts.ready.then(fade);
    show();
    fade();
  },
};
