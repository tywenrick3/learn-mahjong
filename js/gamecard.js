// gamecard.js — what a review says about a whole game: the marks beside the names of the
// moves, how many of each there were, and the bird the game was like, over a path with one
// stone for every move. Every game with a review can use it, with js/card.js.

const gamecard = (() => {
  const INK = '#22304a', PAPER = '#f5eedf', GREEN = '#2f6b57', RED = '#a8482b', AMBER = '#8a5a12';
  // ---- the marks: round for a move that held, square for one that gave something away ----
  const sign = (t, c) => `<text x="10" y="14.7" text-anchor="middle" font-family="'Zen Kaku Gothic New', sans-serif" font-size="13.5" font-weight="700" fill="${c}">${t}</text>`;
  const tick = (c, w) => `<path d="M5.8 10.400L8.9 13.500L14.4 7" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const box = (t, c, full) => `<rect x="1.2" y="1.2" width="17.6" height="17.6" rx="3" fill="${full ? c : PAPER}" stroke="${c}" stroke-width="1.8"/>${sign(t, full ? PAPER : c)}`;
  const MARKS = {
    brilliant: `<path d="${Array.from({ length: 16 }, (_, i) => { const r = i % 2 ? 6.3 : 10, a = i * Math.PI / 8; return `${i ? 'L' : 'M'}${(10 + r * Math.sin(a)).toFixed(2)} ${(10 - r * Math.cos(a)).toFixed(2)}`; }).join('')}Z" fill="#e0ab4a" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/><circle cx="10" cy="10" r="3" fill="${PAPER}" stroke="${INK}" stroke-width="1.2"/>`,
    great: `<g transform="translate(10 10.4)" stroke="${INK}">${[0, 72, 144, 216, 288].map(a => `<ellipse cy="-5.4" rx="3.8" ry="4.2" transform="rotate(${a})" fill="#eeaaa6" stroke-width="1.3"/>`).join('')}<circle r="2.9" fill="#dfa63f" stroke-width="1.2"/></g>`,
    best: `<circle cx="10" cy="10" r="9.4" fill="${GREEN}"/>${tick(PAPER, 2.4)}`,
    good: `<circle cx="10" cy="10" r="8.5" fill="${PAPER}" stroke="${GREEN}" stroke-width="1.8"/>${tick(GREEN, 2)}`,
    slip: box('?!', AMBER), mistake: box('?', RED), blunder: box('??', RED, true),
  };
  const NAMES = { brilliant: 'Brilliant', great: 'Great', best: 'Best', good: 'Good', slip: 'Slip', mistake: 'Mistake', blunder: 'Blunder' };
  const mark = (name, cls = '') => `<svg class="gc-mark ${cls}" viewBox="-1 -1 22 22" aria-hidden="true">${MARKS[name]}</svg>`;

  // How many of each, for both players: mine and theirs are { name: number }, others [mine, theirs] is moves without a name.
  // A name that is left out of mine is one the game does not use, and thing is what it calls a move
  // theirs is left out when only your own were looked at
  function table(mine, theirs, them, others, thing = 'move') {
    const row = (head, a, b, m = '') => `<tr><th scope="row">${m}${head}</th><td>${a}</td>${theirs ? `<td>${b}</td>` : ''}</tr>`;
    return `<details class="gc-count"><summary>Count every ${thing}</summary><table><thead><tr><td></td><th scope="col">You</th>${theirs ? `<th scope="col">${them}</th>` : ''}</tr></thead><tbody>${
      Object.keys(NAMES).filter(n => n in mine && (n !== 'brilliant' || mine[n] || (theirs && theirs[n]))).map(n => row(NAMES[n], mine[n], theirs && theirs[n], mark(n))).join('')}${others[0] || others[1] ? row('Others', ...others) : ''}</tbody></table></details>`;
  }

  // How many of each name a player has. names is a name, or null, for each move, and whose(i) is whether it was theirs
  const tally = (names, whose = () => true) => Object.fromEntries(Object.keys(NAMES).map(n => [n, names.filter((x, i) => x === n && whose(i)).length]));

  // The bird a game was like: the first that fits. names is one player's moves; low is the worst their
  // chances were, 0 to 1. The rest is what each game calls nearly beaten, quick, long and a lot of blunders
  const ENOUGH = 10; // moves of your own, before a game says anything about how you played
  function bird(names, { won, low, beaten = .2, quick, long, many = 3 }) {
    const n = tally(names);
    if (names.length < ENOUGH) return null;
    return won && low < beaten ? 'swan'
      : n.blunder && n.brilliant + n.great ? 'kingfisher'
      : won && names.length <= quick ? 'swallow'
      : names.length >= long ? 'owl'
      : !n.blunder ? (n.mistake ? 'sandpiper' : 'crane')
      : n.blunder < many ? 'cormorant' : 'goose';
  }

  // ---- the birds: the bird itself is in a box 120 by 90, and what is behind and before it in one 360 by 160 ----
  const BIRDS = {
    swan: { sky: '#c9dae0', far: '#adc6cf', hills: '#8fb0b8', water: ['#7fb0b8', '#6fa3ab', '#d3e6e4'],
      back: '<path d="M28 34Q30.2 26.299999999999997 40.1 27.4Q45.6 18.599999999999998 56.6 24.1Q67.6 21.9 69.80000000000001 29.6Q79.7 28.5 80.80000000000001 34Z" fill="#dbe7ea"/><path d="M286 26Q287.8 19.7 295.9 20.6Q300.4 13.4 309.4 17.9Q318.4 16.1 320.2 22.4Q328.3 21.5 329.2 26Z" fill="#dbe7ea"/><path d="M334 112Q334 84 329 66M329 112Q329 92 319 78M340 112Q340 89 348 74M324 112Q324 98 311 88M345 112Q345 99 357 90" fill="none" stroke="#5d8a72" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M329 65L328.4 57" fill="none" stroke="#8a5a3a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M348 73L349.0 65" fill="none" stroke="#8a5a3a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
      bird: '<path d="M10 58Q14 30 40 30Q34 40 46 42Q66 34 82 50Q88 66 68 70H34Q14 70 10 58Z" fill="#fbf5e6"/><path d="M14 62Q22 40 50 46Q68 46 74 58Q60 66 40 62Q26 60 14 62Z" fill="#d5dfe3"/><path d="M12 56Q20 30 42 30Q36 40 47 43Q34 54 12 56Z" fill="#fbf5e6"/><path d="M76 56Q92 44 84 32Q76 20 86 14" fill="none" stroke="#fbf5e6" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="88" cy="14" rx="7" ry="5.5" fill="#fbf5e6" transform="rotate(12 88 14)"/><path d="M92 11L106 19L92 20Z" fill="#d9793a"/><path d="M91 9L96 12L92 18L89 14Z" fill="#22304a"/><circle cx="88.5" cy="12.5" r="1.3" fill="#22304a"/><path d="M8 71Q46 66 92 71" fill="none" stroke="#fbf5e6" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 54Q32 46 42 46M27 59Q38 51 52 52M36 63Q48 57 62 57" fill="none" stroke="#b7c6cd" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
      front: '<path d="M106 107H198M120 112H177M138 117H166" fill="none" stroke="#e6eceb" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M39 120Q39 115.8 52 115.8T65 120Q65 124.2 52 124.2L54.6 120L47.5 123.9Q39 122.9 39 120Z" fill="#5d8f76"/><path d="M68 113Q68 110.4 76 110.4T84 113Q84 115.6 76 115.6L77.6 113L73.2 115.4Q68 114.8 68 113Z" fill="#6fa384"/><path d="M46 117Q44 110 50 111Q53 106 56 111Q62 110 59 117Q52 120 46 117Z" fill="#eeaaa6"/><path d="M282 122Q282 118.8 292 118.8T302 122Q302 125.2 292 125.2L294.0 122L288.5 125.0Q282 124.2 282 122Z" fill="#5d8f76"/>' },
    kingfisher: { sky: '#f3d3b3', far: '#ecc3a4', hills: '#dcae9a', water: ['#7fb0b8', '#6fa3ab', '#d3e6e4'],
      back: '<circle cx="70" cy="38" r="15" fill="#f8e3c4"/><path d="M28 112Q28 87 33 71M33 112Q33 94 43 81M22 112Q22 91 14 78M38 112Q38 99 51 90M17 112Q17 100 5 92" fill="none" stroke="#6f9478" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M33 70L33.6 62" fill="none" stroke="#8a5a3a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 77L13.0 69" fill="none" stroke="#8a5a3a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
      bird: '<path d="M-70 92C-20 76 30 74 72 79S112 80 130 72" fill="none" stroke="#5a4636" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M96 77Q104 64 116 66Q112 78 96 77Z" fill="#6fa384"/><path d="M40 60L30 92L38 90L42 94L50 72Z" fill="#1f5f7c"/><path d="M50 36Q78 34 76 56Q72 74 56 79Q42 72 44 52Z" fill="#d97a43"/><path d="M76 56Q72 74 56 79Q50 76 47 70Q66 70 76 56Z" fill="#b8602f"/><path d="M58 34Q38 36 35 56Q35 70 42 82Q52 78 57 64Q62 50 58 34Z" fill="#2b7f9e"/><path d="M40 46Q36 58 42 82Q52 78 55 68Q43 64 40 46Z" fill="#1f5f7c"/><path d="M42 30Q42 12 60 11Q76 12 79 27Q74 40 58 41Q45 41 42 30Z" fill="#2b7f9e"/><path d="M60 27Q72 23 79 28Q72 38 61 35Z" fill="#d97a43"/><path d="M46 33Q54 31 60 38Q56 44 47 41Z" fill="#fbf5e6"/><path d="M62 36Q72 37 76 32Q76 42 64 43Z" fill="#fbf5e6"/><path d="M77 21L110 28L78 31Z" fill="#22304a"/><path d="M78 28L110 28L78 31Z" fill="#c98a3c"/><circle cx="69" cy="22" r="3.6" fill="#22304a"/><circle cx="70.2" cy="20.8" r="1.2" fill="#fbf5e6"/><circle cx="50" cy="20" r="1.3" fill="#9fd4dc"/><circle cx="55" cy="15.5" r="1.3" fill="#9fd4dc"/><circle cx="61" cy="14" r="1.3" fill="#9fd4dc"/><circle cx="53" cy="25" r="1.3" fill="#9fd4dc"/><circle cx="58" cy="20" r="1.3" fill="#9fd4dc"/><path d="M56 78V83M62 76V82" fill="none" stroke="#b8452a" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 62Q46 62 52 58M40 68Q46 69 52 65M41 74Q46 75 50 72" fill="none" stroke="#17495f" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="44" cy="45" r="1.2" fill="#9fd4dc"/><circle cx="48" cy="49" r="1.2" fill="#9fd4dc"/><circle cx="43" cy="52" r="1.2" fill="#9fd4dc"/><circle cx="49" cy="42" r="1.2" fill="#9fd4dc"/>',
      front: '<path d="M20 128Q12 118 0 116V134Q12 134 20 128Z" fill="#5a4636"/><path d="M56 122Q58 110 70 110Q70 121 56 122ZM30 127Q24 116 32 109Q38 118 30 127Z" fill="#6fa384"/><path d="M58 121L68 112M31 125L32 112" fill="none" stroke="#4d7f63" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>' },
    sandpiper: { sky: '#cfe0dc', far: '#b3cbd0', hills: '#8fb0b8', water: ['#7fb0b8', '#6fa3ab', '#d3e6e4'],
      back: '<path d="M44 36q6-6 11 0q5-6 11 0M74 24q4-4 8 0q4-4 8 0M298 34q5-5 9 0q5-5 9 0" fill="none" stroke="#f5eedf" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M330 112Q330 90 325 75M325 112Q325 96 315 85M336 112Q336 94 344 82M320 112Q320 100 307 93M341 112Q341 101 353 94" fill="none" stroke="#7d9c74" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
      bird: '<path d="M-6 82Q34 66 74 74T122 82Q60 92-6 82Z" fill="#e3cf9f"/><path d="M-6 82Q50 76 122 82Q60 92-6 82Z" fill="#cbb27c"/><path d="M52 58L50 76L56 77M62 58L66 75L72 75" fill="none" stroke="#5a4636" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 44Q30 40 42 34Q60 28 76 36Q80 52 62 60Q44 62 32 52Z" fill="#fbf5e6"/><path d="M14 44Q30 36 44 31Q62 26 74 34Q66 48 46 50Q32 52 14 44Z" fill="#8d6a48"/><path d="M34 43L42 39M44 45L52 40M54 44L62 38" fill="none" stroke="#e3cf9f" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M72 40Q80 34 80 27" fill="none" stroke="#8d6a48" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M76 41Q84 38 83 28L80 40Z" fill="#fbf5e6"/><ellipse cx="82" cy="24" rx="8" ry="6.5" fill="#8d6a48"/><path d="M80 29Q88 32 89 25Q85 27 80 26Z" fill="#fbf5e6"/><path d="M88 21L114 32L88 27Z" fill="#22304a"/><circle cx="84.5" cy="22" r="1.6" fill="#22304a"/><path d="M77 20Q82 17 88 20" fill="none" stroke="#fbf5e6" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M30 48L38 46M48 38L56 35M60 47L66 43M64 54L66 56" fill="none" stroke="#6d4f35" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
      front: '<path d="M78 125Q120 133 176 130T282 124" fill="none" stroke="#eaf3f0" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M118 115Q122 108 128 111Q132 114 128 118Z" fill="#e8b9a0"/><path d="M121 114L127 113M122 116L127 116" fill="none" stroke="#b97f66" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="244" cy="116" rx="4" ry="2.2" fill="#a99263"/><ellipse cx="252" cy="118" rx="2.6" ry="1.5" fill="#a99263"/>' },
    cormorant: { sky: '#f0cf9c', far: '#e3b38a', hills: '#b98d78', water: ['#86a9a8', '#7a9c9f', '#f6dfb4'],
      back: '<circle cx="296" cy="44" r="19" fill="#d9793a"/><path d="M270 44H322" fill="none" stroke="#f0cf9c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M276 52H316" fill="none" stroke="#f0cf9c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M42 34q6-6 11 0q5-6 11 0M70 46q4-4 8 0q4-4 8 0" fill="none" stroke="#8a5a4a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
      bird: '<path d="M54 74H68V92H54Z" fill="#5a4636"/><path d="M62 74H68V92H62Z" fill="#453526"/><path d="M56 38Q36 22 12 26Q6 40 9 58L16 50L19 62L26 52L31 63L37 53L43 62L56 56Z" fill="#22304a"/><path d="M64 38Q84 22 108 26Q114 40 111 58L104 50L101 62L94 52L89 63L83 53L77 62L64 56Z" fill="#22304a"/><path d="M14 32Q34 30 52 44M106 32Q86 30 68 44" fill="none" stroke="#5f8ba3" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M50 38Q60 32 70 38Q74 58 66 76H54Q46 58 50 38Z" fill="#34466a"/><path d="M60 40Q50 28 62 18" fill="none" stroke="#34466a" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="64" cy="15" rx="7.5" ry="5.6" fill="#34466a" transform="rotate(-8 64 15)"/><path d="M69 11.5L85 13Q89.5 14 87.5 18.5Q86 16.2 83 16.2L69 17.5Z" fill="#dfa63f"/><path d="M66 18Q74 16 72 20Q68 24 63 22Z" fill="#fbf5e6"/><circle cx="66" cy="13.5" r="1.7" fill="#6fd0b0"/><path d="M56 77L52 79M64 77L69 79" fill="none" stroke="#22304a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 36L22 50M30 36L33 50M41 40L44 52M100 36L98 50M90 36L87 50M79 40L76 52" fill="none" stroke="#3b5170" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M54 48q3 3 6 0q3 3 6 0M54 56q3 3 6 0q3 3 6 0M56 64q2 3 4 0q3 3 5 0" fill="none" stroke="#5a6f92" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
      front: '<path d="M168 127H196M174 131H190" fill="none" stroke="#5f8386" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M280 107H312M286 112H306M291 117H301" fill="none" stroke="#eaa56a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M60 104H67V126H60ZM42 108H48V128H42Z" fill="#5a4636"/><path d="M64 104H67V126H64ZM46 108H48V128H46Z" fill="#453526"/><path d="M57 126H70M39 128H51" fill="none" stroke="#cfe0dc" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' },
    swallow: { sky: '#f3cfae', far: '#e4bba5', hills: '#c9a3a0', water: ['#7fb0b8', '#6fa3ab', '#d3e6e4'],
      back: '<path d="M30 44Q32.4 35.6 43.2 36.8Q49.2 27.2 61.2 33.2Q73.19999999999999 30.8 75.6 39.2Q86.4 38.0 87.6 44Z" fill="#fae6cd"/><path d="M276 30Q278.2 22.299999999999997 288.1 23.4Q293.6 14.599999999999998 304.6 20.1Q315.6 17.9 317.8 25.6Q327.7 24.5 328.8 30Z" fill="#fae6cd"/><path d="M300 62Q301.4 57.1 307.7 57.8Q311.2 52.2 318.2 55.7Q325.2 54.3 326.6 59.2Q332.9 58.5 333.6 62Z" fill="#fae6cd"/><path d="M360 4Q338 20 334 78M360 -2Q318 18 314 58M360 14Q350 30 350 92" fill="none" stroke="#6f8f63" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M335 46q-6 3 -7.2 11q6 -2 7.2 -11Z" fill="#7fa36f"/><path d="M334 58q6 3 7.2 11q-6 -2 -7.2 -11Z" fill="#7fa36f"/><path d="M335 70q-6 3 -7.2 11q6 -2 7.2 -11Z" fill="#7fa36f"/><path d="M316 40q-6 3 -7.2 11q6 -2 7.2 -11Z" fill="#7fa36f"/><path d="M314 52q6 3 7.2 11q-6 -2 -7.2 -11Z" fill="#7fa36f"/><path d="M350 50q-6 3 -7.2 11q6 -2 7.2 -11Z" fill="#7fa36f"/><path d="M350 64q-6 3 -7.2 11q6 -2 7.2 -11Z" fill="#7fa36f"/><path d="M350 80q-6 3 -7.2 11q6 -2 7.2 -11Z" fill="#7fa36f"/><path d="M328 24q-6 3 -7.2 11q6 -2 7.2 -11Z" fill="#7fa36f"/><path d="M342 16q-5 3 -6.0 11q5 -2 6.0 -11Z" fill="#7fa36f"/>',
      bird: '<path d="M58 44Q40 50 16 72Q30 56 34 50Q22 56 6 58Q30 48 50 36Z" fill="#22304a"/><path d="M64 40Q56 22 28 8Q58 10 76 32Q80 38 74 44Z" fill="#2f4f7a"/><path d="M64 40Q58 24 40 14Q60 18 72 34Z" fill="#22304a"/><path d="M70 46Q82 58 84 80Q66 66 56 48Z" fill="#2f4f7a"/><path d="M66 48Q76 58 80 72Q66 62 58 49Z" fill="#22304a"/><path d="M46 42Q62 28 84 28Q96 28 99 35Q92 44 76 48Q58 52 46 42Z" fill="#2f4f7a"/><path d="M52 44Q70 46 92 40Q80 50 66 50Q56 49 52 44Z" fill="#fbf5e6"/><path d="M86 38Q94 40 99 35Q97 31 92 31Q88 33 86 38Z" fill="#a8482b"/><path d="M98 32L107 35L98 37Z" fill="#22304a"/><circle cx="92" cy="32" r="1.6" fill="#fbf5e6"/><circle cx="92.3" cy="32" r="0.9" fill="#16223a"/><path d="M34 12Q52 18 64 34M46 14Q58 20 68 33" fill="none" stroke="#5a7fae" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M74 56L79 72" fill="none" stroke="#5a7fae" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M58 37Q70 31 84 31" fill="none" stroke="#5a7fae" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
      front: '<path d="M196 116H214M200 120H210" fill="none" stroke="#d3e6e4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' },
    owl: { sky: '#3c5273', far: '#33486a', hills: '#2c3f5e', water: ['#36526f', '#2c4562', '#6f8fae'],
      back: '<circle cx="30" cy="24" r="1.6" fill="#f5e6b8"/><circle cx="58" cy="44" r="1.2" fill="#f5e6b8"/><circle cx="84" cy="18" r="1.3" fill="#f5e6b8"/><circle cx="112" cy="40" r="1" fill="#f5e6b8"/><circle cx="20" cy="58" r="1.1" fill="#f5e6b8"/><circle cx="268" cy="46" r="1.2" fill="#f5e6b8"/><circle cx="300" cy="20" r="1.6" fill="#f5e6b8"/><circle cx="326" cy="50" r="1.2" fill="#f5e6b8"/><circle cx="344" cy="28" r="1.1" fill="#f5e6b8"/><path d="M322 100L334 62L346 100ZM336 100L350 50L364 100ZM-6 100L8 56L22 100ZM14 100L26 70L38 100Z" fill="#22344f"/>',
      bird: '<circle cx="96" cy="20" r="9" fill="#f5e6b8"/><path d="M-70 88C-20 74 30 72 72 76S112 77 130 69" fill="none" stroke="#4a3a2e" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M38 34Q36 10 60 10Q84 10 82 34Q88 62 72 76H48Q32 62 38 34Z" fill="#8d6a48"/><path d="M38 34Q34 60 48 76H54Q42 56 44 36Z" fill="#6d4f35"/><path d="M82 34Q86 60 72 76H66Q78 56 76 36Z" fill="#6d4f35"/><path d="M50 46Q60 40 70 46Q74 64 66 75H54Q46 64 50 46Z" fill="#efe0bf"/><path d="M55 54l3 3 3-3M61 62l3 3 3-3M52 63l3 3 3-3M58 70l3 3 3-3" fill="none" stroke="#a9825a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 18L38 6L52 13ZM80 18L82 6L68 13Z" fill="#6d4f35"/><path d="M60 22Q52 14 44 20Q38 30 45 38Q54 42 60 34Q66 42 75 38Q82 30 76 20Q68 14 60 22Z" fill="#efe0bf"/><circle cx="50.5" cy="28" r="6.6" fill="#e0ab4a"/><circle cx="69.5" cy="28" r="6.6" fill="#e0ab4a"/><circle cx="51" cy="28" r="3.7" fill="#22304a"/><circle cx="69" cy="28" r="3.7" fill="#22304a"/><circle cx="52.4" cy="26.6" r="1.2" fill="#fbf5e6"/><circle cx="70.4" cy="26.6" r="1.2" fill="#fbf5e6"/><path d="M60 31L64 36L60 42L56 36Z" fill="#c98a3c"/><path d="M51 76v4M56 76v4M64 75v4M69 75v4" fill="none" stroke="#dfa63f" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M41 42l2 3M40 50l2 3M42 58l3 3M79 42l-2 3M80 50l-2 3M78 58l-3 3" fill="none" stroke="#b98d62" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M54 17Q60 20 66 17" fill="none" stroke="#efe0bf" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="98" cy="17" r="1.8" fill="#e6d29a"/><circle cx="94" cy="23" r="1.3" fill="#e6d29a"/>',
      front: '<path d="M218 108H248M224 113H242M229 118H237" fill="none" stroke="#f5e6b8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M66 118L50 108M66 118L46 120M66 118L58 104M250 107L268 96M250 107L272 106M250 107L262 116M84 113L72 102M84 113L92 102" fill="none" stroke="#3f6b5a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' },
    crane: { sky: '#f1d9c4', far: '#d9cdb6', hills: '#b7bfae', water: ['#7fb0b8', '#6fa3ab', '#d3e6e4'],
      back: '<circle cx="82" cy="46" r="21" fill="#d9793a"/><path d="M56 56Q58 49 67 50Q72 42 82 47Q92 45 94 52Q103 51 104 56Z" fill="#f8ead6"/><path d="M268 34Q269.8 27.7 277.9 28.6Q282.4 21.4 291.4 25.9Q300.4 24.1 302.2 30.4Q310.3 29.5 311.2 34Z" fill="#f8ead6"/><path d="M320 114Q320 82 315 61M315 114Q315 91 305 75M326 114Q326 88 334 70M310 114Q310 97 297 86M331 114Q331 99 343 89" fill="none" stroke="#8a9a5e" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M315 60L314.4 52" fill="none" stroke="#8a5a3a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M334 69L335.0 61" fill="none" stroke="#8a5a3a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M34 112Q34 90 39 75M39 112Q39 96 49 85M28 112Q28 94 20 82M44 112Q44 100 57 93M23 112Q23 101 11 94" fill="none" stroke="#8a9a5e" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M39 74L39.6 66" fill="none" stroke="#8a5a3a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 81L19.0 73" fill="none" stroke="#8a5a3a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
      bird: '<path d="M56 58L54 74L55 88M64 58L67 72L65 88" fill="none" stroke="#3a3f4a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 62Q22 38 48 34Q70 30 78 42Q80 56 62 60Q46 64 36 58Q28 58 20 62Z" fill="#fbf5e6"/><path d="M34 54Q52 58 72 50Q66 60 52 61Q42 61 34 54Z" fill="#d5dfe3"/><path d="M12 72Q14 52 34 46Q40 52 34 58Q26 58 24 66Q20 62 12 72Z" fill="#22304a"/><path d="M26 68Q28 58 38 54Q42 58 36 62Q30 62 26 68Z" fill="#34466a"/><path d="M74 44Q88 38 82 26Q78 18 86 12" fill="none" stroke="#fbf5e6" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M79 41Q88 35 82.5 25Q79.5 19 83 15" fill="none" stroke="#22304a" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="88" cy="11" rx="6.6" ry="5" fill="#fbf5e6"/><path d="M82.5 9Q86 3.5 92 7Q88 10 82.5 9Z" fill="#c23a2b"/><path d="M93 9L112 14L93 14Z" fill="#8a7a55"/><circle cx="89.5" cy="11" r="1.3" fill="#22304a"/><path d="M40 40Q52 38 64 42M42 46Q54 45 68 47" fill="none" stroke="#d5dfe3" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 67Q19 56 30 50M31 61L37 57" fill="none" stroke="#5f7093" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
      front: '<path d="M160 129Q172 125 184 129M176 129Q188 125 200 129" fill="none" stroke="#d3e6e4" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M261 120Q261 117.1 270 117.1T279 120Q279 122.9 270 122.9L271.8 120L266.9 122.7Q261 122.0 261 120Z" fill="#6fa384"/>' },
    goose: { sky: '#cfe0dc', far: '#b5cdbd', hills: '#8fb098', water: ['#7fb0b8', '#6fa3ab', '#d3e6e4'],
      back: '<path d="M284 34Q286 27 295 28Q300 20 310 25Q320 23 322 30Q331 29 332 34Z" fill="#e4eeea"/><path d="M88 34l-7 -4M88 34l-8 3M68 25l-7 -4M68 25l-8 3M68 45l-7 -4M68 45l-8 3M48 17l-7 -4M48 17l-8 3M48 55l-7 -4M48 55l-8 3" fill="none" stroke="#6b7f86" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M328 114Q328 89 323 73M323 114Q323 96 313 83M334 114Q334 93 342 80M318 114Q318 101 305 92M339 114Q339 102 351 94" fill="none" stroke="#5d8a72" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
      bird: '<path d="M14 83Q36 74 62 78T106 83Q60 91 14 83Z" fill="#6fa384"/><path d="M50 66L48 80L42 82M48 80L54 82M62 66L64 80L58 82M64 80L70 82" fill="none" stroke="#d9793a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 46Q24 48 38 40Q60 32 78 46Q84 62 66 68Q40 74 26 60Q18 56 12 46Z" fill="#a08c74"/><path d="M28 60Q50 66 78 54Q76 66 62 69Q40 72 28 60Z" fill="#efe4cb"/><path d="M28 50Q44 38 64 46Q58 60 42 60Q32 58 28 50Z" fill="#7b6a56"/><path d="M36 52Q46 56 56 51M40 47Q50 51 59 47" fill="none" stroke="#efe4cb" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 46Q20 48 27 46Q24 54 20 54Q14 51 12 46Z" fill="#efe4cb"/><path d="M72 52Q84 40 80 26Q79 20 84 16" fill="none" stroke="#a08c74" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M80 40Q82 34 80.5 28" fill="none" stroke="#7b6a56" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="87" cy="15" rx="8.6" ry="7.2" fill="#a08c74"/><path d="M93 9.500L110 5L108 9L95 14Z" fill="#d9793a"/><path d="M94 15L108 17L106 20.500L93 19.500Z" fill="#c0612a"/><path d="M94 13.500L103 12.500L94 16Z" fill="#a8332a"/><circle cx="89" cy="13" r="2.6" fill="#fbf5e6"/><circle cx="89.6" cy="13" r="1.4" fill="#22304a"/><path d="M114 3l5-2M115 11h5M113 18l5 2" fill="none" stroke="#a8482b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M31 54Q36 48 44 46M46 57Q54 56 60 50" fill="none" stroke="#a08c74" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="83.5" cy="18" rx="2.6" ry="2" fill="#c2ad92"/>',
      front: '<path d="M116 116l-3 -8M122 114l1 -8M128 115l4 -7M236 115l-3 -8M242 116l2 -8M247 117l5 -6" fill="none" stroke="#4d8067" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="126" cy="119" r="2" fill="#fbf5e6"/><circle cx="238" cy="120" r="2" fill="#fbf5e6"/>' },
  };
  const LIKE = { swan: 'a swan', kingfisher: 'a kingfisher', swallow: 'a swallow', owl: 'an owl', crane: 'a crane', sandpiper: 'a sandpiper', cormorant: 'a cormorant', goose: 'a goose' };
  const title = bird => `You played like ${LIKE[bird]}`;

  // One stone for every move of yours: pale ones are the longest run without a mistake,
  // a ring in the water is a mistake and a double ring is a blunder
  function longest(list) {
    let best = [0, -1], from = 0;
    list.forEach((n, i) => { if (n === 'mistake' || n === 'blunder') from = i + 1; else if (i - from > best[1] - best[0]) best = [from, i]; });
    return best;
  }
  function scene(bird, list) {
    const b = BIRDS[bird] || BIRDS.goose, [a, z] = longest(list), n = list.length, gap = 336 / Math.max(1, n - 1), r = Math.min(5.5, gap * .43);
    const stones = list.map((name, i) => {
      const x = (12 + i * gap).toFixed(1), y = 143 + 3.5 * Math.sin(i * gap / 34), ring = (w, s) => `<ellipse cx="${x}" cy="${y.toFixed(1)}" rx="${w.toFixed(1)}" ry="${(w * .42).toFixed(1)}" fill="none" stroke="#f5eedf" stroke-width="${s}"/>`;
      if (name === 'mistake') return ring(r * .9, 1.2);
      if (name === 'blunder') return ring(r * 1.1, 1.2) + ring(r * .5, 1);
      const [top, side] = i >= a && i <= z ? ['#fbf5e6', '#cda25c'] : ['#60789a', '#3f5574'], rock = (dy, c) => `<ellipse cx="${x}" cy="${(y + dy).toFixed(1)}" rx="${r.toFixed(1)}" ry="${(r * .45).toFixed(1)}" fill="${c}"/>`;
      return rock(r * .4, side) + rock(0, top);
    }).join('');
    const [near, deep, light] = b.water;
    return `<svg class="gc-scene" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 160" aria-hidden="true"><rect width="360" height="160" fill="${b.sky}"/><path d="M0 104V70Q34 52 78 70T168 72T262 60T360 76V104Z" fill="${b.far}"/><path d="M0 104V86Q48 58 104 84T214 78T360 72V104Z" fill="${b.hills}"/><path d="M0 100H360V160H0Z" fill="${near}"/><path d="M0 126Q90 121 180 126T360 126V160H0Z" fill="${deep}"/>
      <path d="M22 110H50M34 116H48M300 108H336M312 114H330" fill="none" stroke="${light}" stroke-width="2" stroke-linecap="round"/>${b.back}<g transform="translate(92 .5) scale(1.467)">${b.bird}</g>${b.front}${stones}</svg>`;
  }

  // What the word means, beside the first blunder anyone sees. id is that move
  function blunder(id, thing = 'move') {
    try {
      if ((localStorage.getItem('ts-blunder') || id) !== id) return '';
      localStorage.setItem('ts-blunder', id);
    } catch (err) { /* storage is off: say it again */ }
    return `<p>A blunder is a ${thing} that gives away a lot at once.</p>`;
  }

  // Everything the card says, from: game, its name; bird; list, the names of your moves; accuracy; before,
  // the accuracy of the games before; won, or null for a draw; moves, how many in all, and word what they are; thing, what this game calls a move; them, the other player; ended, how it ended in words, where nobody simply won
  function facts({ game, bird, list, accuracy, before, won, moves, word = 'move', thing = 'move', them, ended }) {
    const all = tally(list), count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    const said = ['brilliant', 'great', 'mistake', 'blunder'].filter(x => all[x]).map(x => count(all[x], x === 'mistake' || x === 'blunder' ? x : `${x} move`)), words = said.length < 2 ? said.join('') : `${said.slice(0, -1).join(', ')} and ${said[said.length - 1]}`;
    const line = who => `${words ? `${words}. ` : ''}${ended ? ended : won === null ? `A draw after ${count(moves, word)}` : `${won ? 'You' : who} won in ${count(moves, word)}`}.`;
    return { game, bird: accuracy === null ? null : bird, list, accuracy, before, thing, line: line(them), sent: line('The other player') }; // a picture that is sent does not name a friend
  }

  // A whole review before any move is opened. right and hardest are rows for card.list, or nothing; more is a
  // list of them. mine and theirs are tallies, others the moves without a name, as in table().
  // about comes under the headline and also after the moves to try, for what only one game has
  function summary({ facts, headline, about = '', right, hardest, none = 'You made no mistakes in this game.', more, also = '', mine, theirs, them, others }) {
    return `${top(facts)}<h2>${headline}</h2>${facts.bird ? '' : '<p>This game was too short to give you an accuracy or a bird.</p>'}${about}
      ${right ? `<h3>A ${facts.thing} you got right</h3>${card.list([right])}` : ''}
      ${hardest ? `<h3>A ${facts.thing} to try again</h3>${card.list([hardest])}<div class="dl-buttons"><button type="button" class="lk-btn primary" data-do="open_turn" data-turn="${hardest.turn}" data-key="hardest">Try it again</button></div>` : `<p>${none}</p>`}
      ${more.length ? `<details class="gc-more"><summary>${more.length} more to try</summary>${card.list(more)}</details>` : ''}${also}
      ${table(mine, theirs, them, others, facts.thing)}`;
  }

  const between = l => l.length < 3 ? '' : `Your last ${l.length === 10 ? 'ten' : l.length} reviewed games: ${Math.min(...l)} to ${Math.max(...l)}.`;
  function top({ bird, list, line, accuracy, before, thing }) {
    if (!bird) return '';
    const [a, z] = longest(list), run = z - a + 1;
    return `<figure class="gc-card">${scene(bird, list)}<figcaption><h2>${title(bird)}</h2><p>${line}</p><p><b>Accuracy ${accuracy}.</b> ${between(before)}</p>
      <details class="gc-how"><summary>What this means</summary><p>${WHY[bird]} Accuracy is how close your ${thing}s were to the best ones, out of 100. One game is too short to give you a rating.</p><p>Each stone is one of your ${thing}s. ${run > 1 ? `The pale ones are your longest run without a mistake, ${run} ${thing}s.` : ''} A ring is a mistake, and a double ring is a blunder.</p></details>
      <button type="button" class="lk-btn" data-do="share">Save picture</button></figcaption></figure>`;
  }
  const WHY = {
    swan: 'A swan was nearly beaten and still won.', kingfisher: 'A kingfisher plays a great or brilliant move and a blunder in the same game.', swallow: 'A swallow wins quickly.', owl: 'An owl plays a very long game.',
    crane: 'A crane makes no mistakes and no blunders.', sandpiper: 'A sandpiper makes mistakes but no blunders.', cormorant: 'A cormorant blunders, but not often.', goose: 'A goose blunders a lot.' };

  // The same card as a picture to send or keep. Only your own game is on it
  async function picture({ bird, list, sent, accuracy, game }) {
    const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 860 }), x = c.getContext('2d'), img = new Image();
    await Promise.all(['700 60px "Zen Old Mincho"', '700 34px "Zen Kaku Gothic New"', '400 34px "Zen Kaku Gothic New"'].map(f => document.fonts.load(f))).catch(() => {});
    img.src = `data:image/svg+xml,${encodeURIComponent(scene(bird, list).replace('<svg class="gc-scene"', '<svg width="1080" height="480"'))}`;
    await img.decode();
    x.fillStyle = PAPER; x.fillRect(0, 0, 1080, 860); x.drawImage(img, 0, 0, 1080, 480); x.fillStyle = INK;
    const text = (t, y, font) => { x.font = font; x.fillText(t, 60, y, 960); };
    text(title(bird), 580, '700 60px "Zen Old Mincho", serif'); text(sent, 650, '400 34px "Zen Kaku Gothic New", sans-serif'); text(`Accuracy ${accuracy}`, 705, '700 34px "Zen Kaku Gothic New", sans-serif');
    x.globalAlpha = .7; text(`${game} at Table Sense, tablesense.twenrick.com`, 800, '400 28px "Zen Kaku Gothic New", sans-serif');
    const blob = await new Promise(done => c.toBlob(done, 'image/png')), file = new File([blob], `${game.toLowerCase()}-${bird}.png`, { type: 'image/png' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {}); // closed without sending
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  return { ENOUGH, NAMES, tally, bird, BIRDS, WHY, mark, table, scene, facts, summary, blunder, picture, longest, title };
})();

if (typeof module !== 'undefined') module.exports = gamecard;
