// tutorial.js — guided lessons with tile examples and quizzes

// A quiz option is plain text, a tile id, or an array of tile ids (shown as tiles).
const LESSONS = [
  {
    title: 'Meet the tiles',
    body: [
      'A mahjong set has 136 tiles. There are 34 different tiles, and four copies of each.',
      'Three suits are numbered 1 to 9: Characters, Dots and Bamboo. The other tiles are the four Winds and the three Dragons. Every tile here has a small number or letter in its corner to help you read it.',
    ],
    groups: [
      { label: 'Characters: the top symbol is the number', tiles: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9'] },
      { label: 'Dots: count the circles', tiles: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9'] },
      { label: 'Bamboo: count the sticks', tiles: ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'] },
      { label: 'Winds: East, South, West, North', tiles: ['wE', 'wS', 'wW', 'wN'] },
      { label: 'Dragons: Red, Green, White', tiles: ['dR', 'dG', 'dW'] },
    ],
    quiz: [
      { q: 'How many copies of each tile are in a set?', options: ['2', '3', '4', '8'], answer: 2 },
      { q: 'Which of these is the East Wind?', options: ['dR', 'wE', 'wN', 'm1'], answer: 1 },
      { q: 'Which tile is the 5 of Dots?', options: ['s5', 'm5', 'p5', 'p4'], answer: 2 },
    ],
  },
  {
    title: 'Build sets',
    body: [
      'You win with four sets and one pair: 14 tiles in all.',
      'A sequence is three tiles in a row from the same suit. A triplet is three identical tiles. A pair is two identical tiles. Winds and dragons have no order, so they can only make triplets and pairs.',
    ],
    groups: [
      { label: 'Sequence', tiles: ['m4', 'm5', 'm6'] },
      { label: 'Triplet', tiles: ['p7', 'p7', 'p7'] },
      { label: 'Sequence', tiles: ['s2', 's3', 's4'] },
      { label: 'Triplet', tiles: ['dR', 'dR', 'dR'] },
      { label: 'Pair', tiles: ['wE', 'wE'] },
    ],
    quiz: [
      { q: 'Which of these is a sequence?', options: [['m3', 'm5', 'm7'], ['p2', 'p3', 'p4'], ['s1', 's1', 's2'], ['m8', 'p9', 's1']], answer: 1 },
      { q: 'How many tiles are in a winning hand?', options: ['12', '13', '14', '16'], answer: 2 },
      { q: 'Which of these can never be part of a sequence?', options: ['s9', 'wS', 'p1', 'm5'], answer: 1 },
    ],
  },
  {
    title: 'Take a turn',
    body: [
      'You hold 13 tiles. On your turn you draw one from the wall, then discard one, so you are back to 13.',
      'Keep tiles that are close together, like a 4 and 5 of the same suit, and pairs. Let go of tiles that connect to nothing: lone winds and dragons first, then lone 1s and 9s.',
      'When another player discards a tile you already hold two of, you may call pon: you take it, lay the three down as a finished set, and discard. Sequences can only be built from tiles you draw yourself in this game.',
    ],
    groups: [
      { label: 'Worth keeping: neighbours and pairs', tiles: ['m4', 'm5', 'p7', 'p7', 's2', 's4'] },
      { label: 'Usually discarded first', tiles: ['wN', 'dW', 'm9', 's1'] },
    ],
    quiz: [
      { q: 'What do you do first on your turn?', options: ['Discard a tile', 'Draw a tile', 'Call pon', 'Declare a win'], answer: 1 },
      { q: 'You hold these four tiles and must drop one. Which goes?', options: ['m4', 'm5', 'p7', 'wN'], answer: 3 },
      { q: 'When can you call pon?', options: ['Any time', 'When someone discards a tile you hold two of', 'Only on your own turn', 'Only with dragons'], answer: 1 },
    ],
  },
  {
    title: 'Win the round',
    body: [
      'When one more tile would finish your four sets and a pair, you are one tile away. The Coach panel shows which tiles you are waiting on.',
      'If you draw the winning tile yourself, that is tsumo, and all three opponents pay you. If another player discards it and you claim it, that is ron, and the discarder pays.',
      'The hand below has four finished sets and needs its pair.',
    ],
    groups: [
      { label: 'Set', tiles: ['m1', 'm2', 'm3'] },
      { label: 'Set', tiles: ['p4', 'p5', 'p6'] },
      { label: 'Set', tiles: ['s7', 's8', 's9'] },
      { label: 'Set', tiles: ['dR', 'dR', 'dR'] },
      { label: 'Needs a partner', tiles: ['p9'] },
    ],
    quiz: [
      { q: 'Which tile completes the hand above?', options: ['p7', 'p8', 'p9', 'm9'], answer: 2 },
      { q: 'Winning on another player\'s discard is called…', options: ['Tsumo', 'Ron', 'Kan', 'Pon'], answer: 1 },
      { q: 'You win by tsumo. Who pays?', options: ['Nobody', 'The player on your left', 'All three opponents', 'The dealer'], answer: 2 },
    ],
  },
];

class Tutorial {
  constructor(container, onFinish) {
    this.container = container;
    this.onFinish = onFinish;
    this.lessonIdx = 0;
    this.phase = 'read';   // read | quiz | done
    this.quizIdx = 0;
    this.answered = null;  // index chosen for the current question
    this.results = LESSONS.map(l => l.quiz.map(() => null)); // true/false per question
    this.container.addEventListener('click', e => this.onClick(e));
    this.render();
  }

  score() { return this.results.flat().filter(r => r === true).length; }
  total() { return this.results.flat().length; }
  lessonDone(i) { return this.results[i].every(r => r !== null); }

  renderOption(opt) {
    if (Array.isArray(opt)) return `<span class="opt-tiles">${opt.map(t => tileHTML(t)).join('')}</span>`;
    if (isTileId(opt)) return `<span class="opt-tiles">${tileHTML(opt)}</span>`;
    return `<span>${opt}</span>`;
  }

  renderGroups(lesson) {
    return `<div class="examples">` + lesson.groups.map(g =>
      `<figure class="group"><div class="group-tiles">${g.tiles.map(t => tileHTML(t, { tag: 'button', attrs: 'data-act="inspect"' })).join('')}</div>
        <figcaption>${g.label}</figcaption></figure>`).join('') + `</div>
      <p class="tile-detail" id="tile-detail">Click any tile to see its name.</p>`;
  }

  render() {
    const steps = LESSONS.map((l, i) =>
      `<li><button class="step ${i === this.lessonIdx && this.phase !== 'done' ? 'current' : ''} ${this.lessonDone(i) ? 'done' : ''}" data-act="goto" data-i="${i}">
        <span class="step-n">${this.lessonDone(i) ? '✓' : i + 1}</span>${l.title}</button></li>`).join('');

    let main;
    if (this.phase === 'done') {
      main = `<h1>You are ready to play</h1>
        <p class="lead">You answered ${this.score()} of ${this.total()} questions correctly. The Coach will keep suggesting moves while you play, so you can learn as you go.</p>
        <div class="lesson-actions"><button class="btn win" data-act="finish">Start a game</button>
        <button class="btn quiet" data-act="goto" data-i="0">Review the lessons</button></div>`;
    } else {
      const lesson = LESSONS[this.lessonIdx];
      main = `<h1>${lesson.title}</h1>`;
      if (this.phase === 'read') {
        main += lesson.body.map(p => `<p>${p}</p>`).join('') + this.renderGroups(lesson) +
          `<div class="lesson-actions"><button class="btn win" data-act="quiz">Check what you learned</button></div>`;
      } else {
        const q = lesson.quiz[this.quizIdx];
        const done = this.answered !== null;
        if (this.lessonIdx === 3 && this.quizIdx === 0) main += this.renderGroups(lesson);
        main += `<p class="quiz-count">Question ${this.quizIdx + 1} of ${lesson.quiz.length}</p>
          <p class="quiz-q">${q.q}</p>
          <div class="options">` + q.options.map((opt, i) => {
            const state = !done ? '' : i === q.answer ? 'right' : i === this.answered ? 'wrong' : '';
            return `<button class="option ${state}" data-act="answer" data-i="${i}" ${done ? 'disabled' : ''}>${this.renderOption(opt)}</button>`;
          }).join('') + `</div>`;
        if (done) {
          const ok = this.answered === q.answer;
          const last = this.quizIdx === lesson.quiz.length - 1;
          const nextLabel = !last ? 'Next question' : this.lessonIdx < LESSONS.length - 1 ? 'Next lesson' : 'Finish';
          main += `<p class="feedback ${ok ? 'ok' : 'no'}" role="status">${ok ? 'Correct.' : 'Not quite. The right answer is highlighted.'}</p>
            <div class="lesson-actions"><button class="btn win" data-act="next">${nextLabel}</button></div>`;
        }
      }
    }
    this.container.innerHTML = `<nav class="steps" aria-label="Lessons"><ol>${steps}</ol></nav><article class="lesson">${main}</article>`;
    if (this.answered !== null) this.container.querySelector('[data-act="next"]')?.focus();
  }

  onClick(e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const lesson = LESSONS[this.lessonIdx];
    switch (el.dataset.act) {
      case 'inspect': {
        const detail = this.container.querySelector('#tile-detail');
        if (detail) detail.textContent = tileName(el.dataset.tile);
        this.container.querySelectorAll('.tile.picked').forEach(t => t.classList.remove('picked'));
        el.classList.add('picked');
        return;
      }
      case 'goto':
        this.lessonIdx = parseInt(el.dataset.i); this.phase = 'read'; this.quizIdx = 0; this.answered = null; break;
      case 'quiz':
        this.phase = 'quiz'; this.quizIdx = 0; this.answered = null; break;
      case 'answer':
        if (this.answered !== null) return;
        this.answered = parseInt(el.dataset.i);
        this.results[this.lessonIdx][this.quizIdx] = this.answered === lesson.quiz[this.quizIdx].answer;
        break;
      case 'next':
        this.answered = null;
        if (this.quizIdx < lesson.quiz.length - 1) this.quizIdx++;
        else if (this.lessonIdx < LESSONS.length - 1) { this.lessonIdx++; this.phase = 'read'; this.quizIdx = 0; }
        else this.phase = 'done';
        break;
      case 'finish':
        this.onFinish(); return;
    }
    this.render();
    window.scrollTo({ top: 0 });
  }
}
