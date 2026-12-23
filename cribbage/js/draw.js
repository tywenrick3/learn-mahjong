// draw.js — the peg board, as SVG. The cards are in ../js/cards.js

const draw = (() => {
  // The board is a pier: three planks of forty holes, there and back and there
  // again. Each side walks its own lane with two pegs, the back one marking where
  // the last points started. Every plank across the pier holds five holes.
  const hole = (n, lane) => { // n: 0 to 121
    if (n === 0) return [16, 24 + lane * 27];
    if (n >= 121) return [1002, 24 + 2 * 60 + lane * 27];
    const row = Math.floor((n - 1) / 40), i = (n - 1) % 40, x = 46 + i * 21.4 + Math.floor(i / 5) * 13.4;
    return [row === 1 ? 1020.4 - x : x, 24 + row * 60 + lane * 27];
  };
  function board(scores, back, names) {
    const dots = [0, 1].map(l => Array.from({ length: 122 }, (_, n) => { const [x, y] = hole(n, l); return `<circle class="hole" cx="${x.toFixed(1)}" cy="${y}"/>`; }).join('')).join('');
    const peg = (n, l, front) => { const [x, y] = hole(n, l); return `<circle class="peg p${l} ${front ? 'front' : ''}" style="transform:translate(${x.toFixed(1)}px,${y}px)"/>`; };
    const planks = Array.from({ length: 7 }, (_, i) => `M${(46 + (i + 1) * 120.4 - 17.4).toFixed(1)} 3V192`).join(''); // between the fives
    const posts = [70, 363, 656, 950].map(x => `<rect x="${x - 9}" y="186" width="18" height="24" class="post"/>`).join('');
    return `<div class="cb-board"><svg viewBox="0 0 1020 210" role="img" aria-label="Peg board: you ${scores[0]}, ${names[1]} ${scores[1]}">${posts}<rect x="1.5" y="1.5" width="1017" height="192" rx="6" class="plank"/><path class="across" d="${planks}"/><path class="seam" d="M0 67.5H968M52 127.5H1020"/>${dots}
      ${[0, 1].map(l => peg(back[l], l, false) + peg(scores[l], l, true)).join('')}</svg></div>`;
  }
  return { ...faces, board, hole };
})();
