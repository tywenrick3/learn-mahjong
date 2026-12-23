// home.js — the games as places in one landscape. The horizon runs across all
// the panels; what stands on it, and what floats in front, belongs to the game.

(() => {
  const p = (d, c) => `<path d="${d}" style="fill:var(--${c})"/>`;
  const line = (d, c, w = 3) => `<path d="${d}" fill="none" style="stroke:var(--${c})" stroke-width="${w}" stroke-linecap="round"/>`;
  const at = (x, y, inner, more = '') => `<g transform="translate(${x} ${y})${more}">${inner}</g>`;
  const pine = (x, y, h) => p(`M${x} ${y - h}L${x + h * .26} ${y}H${x - h * .26}Z`, 'near');
  const disc = (x, y, dark) => `<circle cx="${x}" cy="${y}" r="19" style="fill:var(--${dark ? 'ink' : 'paper'});stroke:var(--${dark ? 'paper' : 'ink'})" stroke-width="2.5"/>`;
  const paper = (w, h, inner) => `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="4" style="fill:var(--paper);stroke:var(--ink)" stroke-width="2.5"/>${inner}`;
  const dot = (x, y, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" style="fill:var(--ink)"/>`;

  // Each scene is 320 by 620 with the waterline at 380
  const SCENES = {
    mahjong: () => {
      const sail = (x, y, k) => at(x, y, `${p('M0-112Q48-82 42-22L0-16Z', 'snow')}${p('M-6-96Q-40-66-36-20L-6-16Z', 'snow')}${p('M-46-8H52L38 14H-32Z', 'near')}${line('M0-90L43-58M0-52L46-36M-6-74L-32-54M-6-42L-37-34', 'near', 2.5)}`, ` scale(${k})`);
      const tile = (x, inner) => at(x, 458, paper(46, 62, inner));
      return `${p('M0 318Q90 276 190 306T320 300V380H0Z', 'far')}${p('M0 382V318Q34 306 70 326T150 382Z', 'near')}
        ${sail(202, 372, 1.35)}${sail(96, 378, .5)}${sail(286, 376, .34)}
        <g class="hm-float">${tile(88, dot(0, -16) + dot(0, 0) + dot(0, 16))}${tile(136, [-9, 9].map(x => line(`M${x}-19V-4M${x} 4V19`, 'ink', 5)).join(''))}${tile(184, [-10, 10].flatMap(x => [-16, 0, 16].map(y => dot(x, y))).join(''))}${tile(232, line('M-12-18H12M0-18V20M-12 1H12', 'ink', 4))}</g>`;
    },
    backgammon: () => {
      // the peaks are mirrored in the water as the points of the board
      const points = [0, 1, 2, 3, 4, 5].map(i => p(`M${10 + i * 50} 382H${60 + i * 50}L${35 + i * 50} 508Z`, i % 2 ? 'p2' : 'p1')).join('');
      return `${p('M0 300L60 262L130 296L214 236L320 304V380H0Z', 'far')}${p('M-30 382L92 214L128 240L176 142L262 268L290 256L350 382Z', 'near')}
        ${p('M176 142L214 198L201 194L190 218L177 190L162 212L152 192Z', 'snow')}
        ${pine(28, 381, 44)}${pine(48, 381, 32)}${pine(290, 381, 38)}
        ${points}<g class="hm-float">${disc(85, 404, 1)}${disc(85, 441, 1)}${disc(185, 404, 0)}${disc(185, 441, 0)}${disc(185, 478, 0)}${disc(235, 404, 1)}</g>`;
    },
    cribbage: () => {
      // a pier is a cribbage board: planks, holes, and pegs for mooring posts
      const holes = Array.from({ length: 8 }, (_, i) => [0, 1].map(r => `<circle cx="${44 + i * 33}" cy="${441 + r * 24}" r="4" style="fill:var(--ink)"/>`).join('')).join('');
      const peg = (x, y, c, rim) => `<path d="M${x - 5} ${y + 5}L${x - 8} ${y - 42}H${x + 8}L${x + 5} ${y + 5}Z" style="fill:var(--${c});stroke:var(--${rim})" stroke-width="2.5" stroke-linejoin="round"/>`;
      return `${p('M0 304Q80 330 170 316T320 334V380H0Z', 'far')}${p('M126 382Q176 318 244 316T340 340V382Z', 'near')}
        ${p('M216 318L223 200H255L262 318Z', 'snow')}${p('M221 238H257L259 268H219Z', 'near')}${p('M218 200V188H260V200ZM226 188V164H252V188ZM222 164L239 146L256 164Z', 'near')}<rect x="231" y="168" width="16" height="16" style="fill:var(--sun)"/>
        ${[34, 122, 210, 298].map(x => `<rect x="${x - 7}" y="478" width="14" height="40" style="fill:var(--near)"/>`).join('')}
        <rect x="-10" y="420" width="318" height="66" rx="4" style="fill:var(--paper);stroke:var(--ink)" stroke-width="2.5"/>${holes}
        <g class="hm-float">${peg(110, 441, 'ink', 'paper')}${peg(209, 441, 'ink', 'paper')}${peg(77, 465, 'paper', 'ink')}${peg(143, 465, 'paper', 'ink')}</g>`;
    },
    hanafuda: () => {
      const grass = [[70, 70, -16], [84, 92, -4], [98, 78, 12], [226, 60, -10], [240, 84, 6], [254, 64, 18]].map(([x, h, lean]) =>
        `${line(`M${x} 382Q${x + lean * .2} ${382 - h * .6} ${x + lean} ${382 - h}`, 'snow', 2.5)}${line(`M${x + lean} ${382 - h}q${lean > 0 ? 9 : -9} 3 ${lean > 0 ? 13 : -13} 15`, 'snow', 5)}`).join('');
      const flower = (x, y, k) => at(x, y, [0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-9" rx="6" ry="8.5" transform="rotate(${a})" style="fill:var(--snow)"/>`).join('') + `<circle r="3.4" style="fill:var(--sun)"/>`, ` scale(${k})`);
      const card = (x, turn, inner) => at(x, 452, paper(52, 82, inner), ` rotate(${turn})`);
      return `<circle cx="164" cy="244" r="74" style="fill:var(--sun)"/>${p('M0 334Q60 320 110 330T320 318V380H0Z', 'far')}${p('M-30 382Q70 268 166 268T350 382Z', 'near')}${grass}
        <g class="hm-blossom">${line('M330 60Q270 74 236 116', 'near', 9)}${line('M286 76Q262 60 238 62', 'near', 5)}${flower(236, 118, 1.35)}${flower(262, 92, 1.1)}${flower(238, 62, 1.25)}${flower(296, 66, 1.2)}</g>
        <g class="hm-float">${card(100, -7, `<g transform="translate(0 -6)">${line('M0 34V-4', 'ink', 3)}${p('M0-24Q20-18 14 4Q0 10-14 4Q-20-18 0-24Z', 'near')}</g>`)}${card(162, 2, `<circle cy="-12" r="15" style="fill:var(--sun);stroke:var(--ink)" stroke-width="2.5"/>${p('M-24 39Q-24 8 0 8T24 39Z', 'near')}`)}${card(224, 8, [[-8, -18], [9, -2], [-6, 16]].map(([x, y]) => at(x, y, [0, 72, 144, 216, 288].map(a => `<ellipse cy="-6" rx="4.4" ry="6" transform="rotate(${a})" style="fill:var(--near)"/>`).join(''))).join(''))}</g>`;
    },
    go: () => {
      // the still water below the peaks is the board
      const grid = [28, 76, 124, 172, 220, 268].map(x => `M${x} 412V508`).join('') + [412, 460, 508].map(y => `M28 ${y}H268`).join('');
      const stone = (x, y, dark) => `<circle cx="${28 + x * 48}" cy="${412 + y * 48}" r="21" style="fill:var(--${dark ? 'ink' : 'paper'});stroke:var(--${dark ? 'paper' : 'ink'})" stroke-width="2.5"/>`;
      const { peak, pavilion, pine: leaning } = lake.river;
      return `<circle cx="226" cy="196" r="34" style="fill:var(--sun)"/>${[[20, 90, 96], [160, 84, 122], [300, 84, 92]].map(a => peak(382, ...a, 'far')).join('')}
        ${peak(382, 18, 62, 124, 'near')}${peak(382, 78, 56, 194, 'near')}${p('M84 382Q112 360 146 360H222Q262 362 300 382Z', 'near')}${pavilion(160, 361, 1.36)}${leaning(214, 363, .92)}
        ${line(grid, 'p2', 2.5)}<g class="hm-float">${stone(1, 0, 1)}${stone(2, 0, 0)}${stone(2, 1, 1)}${stone(3, 1, 0)}${stone(4, 0, 1)}${stone(4, 1, 0)}</g>`;
    },
  };

  SCENES.chess = () => {
    // the lake is the board: only every other square is drawn on it. The knight has the king in check
    const S = 56, squares = [0, 1].flatMap(y => [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7].filter(x => (x + y) % 2).map(x => `<rect x="${76 + x * S}" y="${382 + y * S}" width="${S}" height="${S}" style="fill:var(--p1)"/>`)).join('');
    const foot = w => `M${50 - w} 90V84Q${50 - w} 78 ${56 - w} 78H${44 + w}Q${50 + w} 78 ${50 + w} 84V90Z`, PAWN = 'M50 20.5A13.5 13.5 0 0 1 58 45H61.5Q65 45 65 48.5T61.5 52H57.5Q58.5 66 67 78H33Q41.5 66 42.5 52H38.5Q35 52 35 48.5T38.5 45H42A13.5 13.5 0 0 1 50 20.5Z',
      KNIGHT = 'M30 78Q31 65 41 57Q47 52 46.5 46Q41 51 33 52L27 58Q19 57 17 49L31 29Q33 19 43 16L46 9L54 17Q75 24 76 54Q76.5 68 72 78Z', KING = 'M46.5 6.5H53.5V12.5H59.5V19.5H53.5V24.5Q61 26 62.5 32Q75.5 29 75.5 38.5Q74 48 65 56H67Q70.5 56 70.5 59.5T67 63H63.5Q64.5 71 71 78H29Q35.5 71 36.5 63H33Q29.5 63 29.5 59.5T33 56H35Q26 48 24.5 38.5Q24.5 29 37.5 32Q39 26 46.5 24.5V19.5H40.5V12.5H46.5Z';
    const man = (x, y, body, dark) => at(76 + x * S, 381 + y * S, `<g style="fill:var(--${dark ? 'ink' : 'paper'});stroke:var(--${dark ? 'paper' : 'ink'})" stroke-width="5" stroke-linejoin="round"><path d="${foot(body === PAWN ? 22 : body === KNIGHT ? 26 : 28)}"/><path d="${body}"/></g>${body === KNIGHT ? `<circle cx="39" cy="32" r="3.4" style="fill:var(--${dark ? 'paper' : 'ink'})"/>` : ''}`, ' scale(.56)');
    return `${p('M0 300L52 272L104 306L176 312L262 268L320 298V380H0Z', 'far')}
      ${lake.castle(166, 296, 1.12)}${p('M22 382L62 334L88 322L104 300L138 304L164 290L198 296L226 292L244 318L272 334L306 382Z', 'near')}
      ${squares}<g class="hm-float">${man(2, 0, KING, 1)}${man(1, 0, PAWN, 1)}${man(2, 1, PAWN, 1)}${man(0, 1, KNIGHT)}</g>`;
  };

  SCENES.durak = () => {
    // one card has been beaten by a higher one, and the next is waiting for its answer
    const { birch, leaves, house } = lake.grove, spade = (x, y, k) => at(x, y, p('M0-16C4-8 16-2 16 6C16 13 7 14 3 9L6 17H-6L-3 9C-7 14-16 13-16 6C-16-2-4-8 0-16Z', 'ink'), ` scale(${k})`);
    const card = (x, y, turn, inner) => at(x, y, paper(60, 84, inner), ` rotate(${turn})`);
    return `<circle cx="206" cy="212" r="38" style="fill:var(--sun)"/>${p('M0 322Q70 286 150 306T320 296V380H0Z', 'far')}${p('M-30 382V348Q60 330 150 346T300 372L330 382Z', 'near')}
      ${house(176, 352, 1.5)}${[[38, 366, 780, 40, 22, 26], [92, 372, 780, -44, 17, 26], [284, 376, 780, -50, 21, 26]].map(a => birch(...a)).join('')}
      ${leaves(44, 74, 92, 74, 10, 17)}${leaves(42, 118, -70, 54, 8, 15)}${leaves(276, 90, -84, 66, 10, 16)}${leaves(278, 70, 70, 60, 8, 15)}
      <g class="hm-float">${card(106, 446, -4, spade(-17, -27, .42))}${card(126, 460, 3, spade(17, -28, .42) + p('M-24 30L-5-8L5 6L12-1L25 30Z', 'ink'))}${card(214, 452, -2, spade(0, -20, .8) + spade(0, 20, .8))}</g>`;
  };

  const GAMES = [
    { id: 'mahjong', name: 'Mahjong', about: 'Build a hand of sets, tile by tile.', players: 'For one to four', learn: 'mahjong/learn.html', play: 'mahjong/' },
    { id: 'backgammon', name: 'Backgammon', about: 'Race your checkers home past theirs.', players: 'For two', learn: 'backgammon/learn.html', play: 'backgammon/' },
    { id: 'cribbage', name: 'Cribbage', about: 'Count your cards and peg to 121.', players: 'For two', learn: 'cribbage/learn.html', play: 'cribbage/' },
    { id: 'hanafuda', name: 'Hanafuda', about: 'Match flower cards by their month.', players: 'For two', learn: 'hanafuda/learn.html', play: 'hanafuda/' },
    { id: 'go', name: 'Go', about: 'Surround the most of the board.', players: 'For two', learn: 'go/learn.html', play: 'go/' },
    { id: 'chess', name: 'Chess', about: 'Trap their king and guard yours.', players: 'For two', learn: 'chess/learn.html', play: 'chess/' },
    { id: 'durak', name: 'Durak', about: 'Beat every card, or pick them all up.', players: 'For two', learn: 'durak/learn.html', play: 'durak/' },
  ];

  lake.picker(document.getElementById('light'));
  document.getElementById('games').innerHTML = GAMES.map(g => `<article class="hm-panel">
    <svg viewBox="0 48 320 620" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id="sky-${g.id}" x1="0" x2="0" y1="0" y2="1"><stop style="stop-color:var(--sky1)"/><stop offset="1" style="stop-color:var(--sky2)"/></linearGradient></defs>
      <rect x="-200" width="720" height="382" fill="url(#sky-${g.id})"/><rect x="-200" y="-900" width="720" height="901" style="fill:var(--sky1)"/><rect x="-200" y="380" width="720" height="900" style="fill:var(--water)"/>${SCENES[g.id]()}</svg>
    <div class="hm-words"><h2>${g.name}</h2><p>${g.about}</p><p class="hm-players">${g.players}</p>
      <div class="hm-go"><a class="lk-btn primary" href="${g.play}" aria-label="Play ${g.name}">Play</a><a class="lk-btn" href="${g.learn}" aria-label="Learn ${g.name}">Learn</a></div></div>
  </article>`).join('');
})();
