// ducks.js — the drawings of the reactions (react.js). A duck is made of parts with a class
// each, so that every one can move in its own way (css/controls.css, under .rx-big).
//   ducks.tile(i)  in a small window of sky and water, for the buttons
//   ducks.big(i)   on its own, cut off at the water, to come up beside a player
const ducks = (() => {
  const p = (d, c) => `<path d="${d}" fill="${c}"/>`, dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const line = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, at = (t, s) => `<g transform="${t}">${s}</g>`, part = (name, s) => `<g class="dk-${name}">${s}</g>`;
  const INK = '#22304a', PAPER = '#fbf5e6', BEAK = '#dfa63f', RUST = '#a8482b', RIPPLE = '#d3e6e4', WATER = '#7fb0b8', SKY = '#cfe3e0', DUSK = '#f3cfae', NOTE = 'currentColor'; // a note is drawn beside the duck: on the lake it has the color of the words there
  const eye = dot(3, -2, 3.3, PAPER) + dot(4, -2, 1.8, INK), round = (c = '#2f6b57', dark = '#235344') => dot(0, 0, 10, c) + p('M-3 -9.5A10 10 0 1 0 3 9.5Q-9 6 -3 -9.5Z', dark);
  const above = p('M8 -4L20 -7Q20 -3 9 1Z', BEAK), below = p('M8 1L17 6Q15 10 7 5Z', '#b9803a'), open = above + below, shut = p('M8 -3L20 1Q20 5 15 5L8 4Z', BEAK);
  const body = (breast = RUST) => p('M6 30Q12 36 19 34Q28 28 40 31Q50 35 49 44Q47 54 37 54H22Q9 51 6 30Z', '#efe4cb') + p('M39 31Q50 35 49 44Q47 54 38 54Q34 42 39 31Z', breast) + p('M6 30Q12 36 19 34L16 42Q8 40 6 30Z', INK);
  const wing = p('M18 41Q28 33 38 40Q33 50 24 48Q19 46 18 41Z', '#8d7a62') + p('M22 47Q29 47 35 44Q31 51 24 48Z', '#4d7f99'), neck = (d, c = '#2f6b57') => line(d, c, 10);
  const raised = p('M34 45Q20 43 16 30Q12 20 15 8Q19 10 20 14Q23 9 26 13Q28 12 29 17Q38 30 34 45Z', '#8d7a62') + p('M34 45Q26 38 25 24L29 17Q38 30 34 45Z', '#6f5f4b');
  const band = line('M37.5 34.5L46.5 33.5', PAPER, 3.2), calmly = (breast, c, dark) => body(breast) + wing + neck('M42 38L43 26', c) + band + at('translate(43 19)', shut + round(c, dark) + eye);
  const petals = [0, 72, 144, 216, 288].map(a => at(`translate(32 12) rotate(${a})`, '<ellipse cy="-4.5" rx="3.2" ry="4.2" fill="#d2562f"/>')).join('');
  const drop = (x, y) => p(`M${x} ${y}q-3 4 0 7q3 -3 0 -7Z`, '#4d8fa3');

  // Each: its word, the name of its sound (sound.js), the sky, how high the water is, the duck,
  // and what is on the water. The numbers are what is sent, so new ones go at the end
  const ALL = [
    ['Hello', 'hello', SKY, 47, part('body', body() + part('head', neck('M42 38L43 26') + band + at('translate(43 19) rotate(-6)', open + round() + eye)) + part('wing', raised)) + part('lines', line('M8 22Q5 15 8 9', NOTE, 2.2))],
    ['Ouch', 'ouch', DUSK, 49, part('body', at('translate(-3 3)', body() + wing + part('head', neck('M42 38L36 22') + line('M37 36L46 32', PAPER, 3.2) + at('translate(35 20) rotate(-34)', open + round() + at('rotate(34 3 -2)', line('M0 -5L6 -2L0 1', PAPER, 2.4))))))
      + part('lines', line('M55 28L61 25M54 35H62M52 21L56 15', RUST, 2.8)) + part('feather', at('translate(13 14) rotate(-30)', p('M-7 0Q0 -6 8 0Q0 5 -7 0Z', PAPER) + line('M-9 0H5', INK, 1.2))) + part('feather two', at('translate(9 27) rotate(25)', p('M-5 0Q0 -4 6 0Q0 4 -5 0Z', '#8d7a62')))],
    ['Oops', 'oops', SKY, 48, part('body', part('foot', line('M20 38L10 29', BEAK, 3.2) + p('M12 32L2 28L7 25L6 19L13 25Z', BEAK)) + part('foot two', line('M46 36L55 26', BEAK, 3.2) + p('M53 29L62 26L58 22L60 16L52 21Z', BEAK))
      + p('M17 50Q15 28 27 16L31 6L35 15L41 9L41 19Q50 32 47 50V60H17Z', '#efe4cb') + p('M41 19Q50 32 47 50V60H36V50Q42 34 35 15L41 9Z', '#d8c8a4') + p('M27 16L31 6L35 15L41 9L41 19Q34 25 27 16Z', INK)) + part('drops', p('M9 45Q6 41 10 37Q13 42 9 45ZM55 44Q52 40 55 36Q59 41 55 44Z', '#4d8fa3')),
      line('M12 50Q32 43 52 50M7 56Q32 65 57 56', PAPER, 2.2)],
    ['Thinking', 'think', '#a9c4cf', 46, part('head', at('translate(24 35) scale(1.35) rotate(-14)', shut + round() + dot(3, -2, 3.3, PAPER) + dot(4.5, -3.6, 1.8, INK))) + part('dot', dot(42, 18, 2.6, NOTE)) + part('dot two', dot(49, 12.5, 3.3, NOTE)) + part('dot three', dot(57, 6.5, 4, NOTE)),
      line('M7 47Q24 51 43 47', PAPER, 2.2) + line('M42 53H58M24 56H34', RIPPLE, 1.8)],
    ['Good game', 'game', DUSK, 50, part('left', at('translate(-2 20) scale(.6)', calmly())) + part('right', at('translate(66 20) scale(-.6 .6)', calmly('#b99468', '#9a7650', '#775a3c'))) + part('flower', petals + dot(32, 12, 2.2, BEAK))],
    ['Wow', 'wow', DUSK, 49, part('body', body() + wing + part('head', neck('M42 38L42 24') + band + at('translate(42 17)', p('M7 -3L17 -10Q20 -5 9 2Z', BEAK) + p('M8 1L16 9Q11 13 5 7Z', '#b9803a') + round() + dot(3, -2, 4.6, PAPER) + dot(4, -2, 1.7, INK)))) + part('lines', line('M29 9L24 5M27 17H20M36 5L34 1', RUST, 2.6))],
    ['Haha', 'haha', SKY, 48, part('body', body() + wing + part('head', neck('M42 38L38 25') + line('M37 35.5L45.5 32.5', PAPER, 3.2) + at('translate(37 20) rotate(-20)', p('M7 -3L15 1L8 5Z', RUST) + above + part('jaw', below) + round() + line('M0 -1Q3 -6.5 6.5 -1.5', PAPER, 2.4)))) + part('tear', drop(24, 17)) + part('lines', line('M57 25Q61 29 59 34M51 34Q54 36 53 40', NOTE, 2.2))],
  ];
  const ripples = high => line(`M6 ${high + 6}H20M42 ${high + 9}H58M24 ${high + 12}H34`, RIPPLE, 1.8);
  return {
    count: ALL.length, word: i => ALL[i][0], sound: i => ALL[i][1], high: i => ALL[i][3],
    // The duck has a window of its own that ends at the water
    tile(i) {
      const [, , sky, high, duck, on = ripples(high)] = ALL[i];
      return `<svg class="duck" color="${INK}" viewBox="0 0 64 64" aria-hidden="true"><path d="M0 0H64V64H0Z" fill="${sky}"/><path d="M0 ${high}H64V64H0Z" fill="${WATER}"/><svg width="64" height="${high}">${duck}</svg>${on}</svg>`;
    },
    big: i => `<svg class="dk" viewBox="0 0 64 ${ALL[i][3]}" aria-hidden="true">${ALL[i][4]}</svg>`,
    rings: `<svg class="dk-rings" viewBox="0 0 64 14" aria-hidden="true"><ellipse cx="32" cy="5" rx="25" ry="4"/><ellipse class="two" cx="32" cy="5" rx="25" ry="4"/></svg>`,
  };
})();
