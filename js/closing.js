// closing.js — the picture beside the result when a game is over: the game's own place, on a good day
// for a win and on a quieter one for a loss. Same light and season as the strip above the table.
// closing.draw(game, how): how is 'win', 'lose' or 'draw'. Load after seasons.js.

const closing = (() => {
  const { p, line, at, tree, fir, far, grown, cloud, gulls, flower, maple, ground, tower, capped, by } = seasons;
  const oval = (x, y, a, b, c, o = 1) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" style="fill:var(--${c})"${o < 1 ? ` fill-opacity="${o}"` : ''}/>`;
  const band = (x, y, w, h, o) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" style="fill:var(--snow)" fill-opacity="${o}"/>`;
  const ripples = l => l.map(([x, y, w]) => line(`M${x} ${y}h${w}`, 'p2', 1.4)).join('');
  // a paper lantern hanging from (x, y)
  const lamp = (x, y, k = 1) => at(x, y, k, `${line('M0 0V3', 'near', 1)}${oval(0, 8, 4.4, 5.2, 'sun')}${line('M-2.5 3H2.5M-2.5 13H2.5', 'near', 1.6)}`);
  const flag = (x, y, h, c, k = 1) => `<g transform="translate(${x} ${y - h})"><g class="lk-flag"><path d="M0-1Q${8 * k}-4 ${13 * k} 0T${24 * k} 0L${20 * k} ${5 * k}L${23 * k} ${10 * k}Q${17 * k} ${12 * k} ${12 * k} ${10 * k}T0 ${10 * k}Z" style="fill:var(--${c})"/>${line(`M0 ${h}V-2`, 'near', 2)}</g></g>`;
  const birch = lake.grove.birch;

  // What stands in each place. What matters is between x 40 and 200, y 8 and 90; the water starts at 72
  const PLACES = {
    mahjong: {
      sun: [178, 9, 26],
      far: 'M-300 74V58Q-160 44-40 56T120 52T300 48T560 58V74Z',
      draw: how => how === 'win' ? `${ripples([[36, 82, 26], [58, 88, 40]])}${lake.sail(100, 86, .64)}
          ${p('M150 76H560V160H150Z', 'near')}${p('M150 74H560V78H150Z', by({ winter: 'snow' }) || 'straw')}${line('M158 92V80M172 92V80', 'p1', 2)}
          ${line('M156 74V44M196 74V44', 'near', 2.4)}${line('M156 46Q176 56 196 46', 'near', 1)}${lamp(166, 50, .8)}${lamp(176, 51, .8)}${lamp(186, 50, .8)}
          ${p('M206 52H262V74H206Z', 'snow')}${p('M246 52H262V74H246Z', 'shade')}${p('M198 54Q208 52 212 42H256Q260 52 270 54Z', 'near')}${p('M218 60H228V74H218Z', 'lamp')}`
        : `${lake.sail(how === 'draw' ? 104 : 84, 78, how === 'draw' ? .46 : .32)}${how === 'draw' ? lake.sail(166, 80, .4) : ''}${ripples([[74, 86, 24], [112, 82, 16]])}
          ${how === 'draw' ? '' : `${p('M150 78H560V160H150Z', 'near')}${p('M150 76H560V80H150Z', by({ winter: 'snow' }) || 'straw')}${line('M162 76V66M186 76V66', 'near', 4)}${line('M162 69Q174 77 186 69', 'straw', 1.6)}${line('M206 76V46Q206 42 202 42H198V44', 'near', 2)}${lamp(198, 44, .8)}`}`,
    },
    backgammon: {
      sun: [190, 9, 22],
      far: 'M-300 74L-190 48L-90 60L20 40L90 62L190 44L300 60L420 42L560 62V74Z',
      draw: how => `${p('M20 78L64 44L82 52L120 20L158 52L174 46L220 78Z', 'near')}${p('M120 20L143 39L136 38L130 47L122 38L114 50L107 40L96 42Z', 'snow')}${p('M120 20L143 39L136 38L130 47L126 42L129 33Z', 'shade')}
          ${how === 'win' ? flag(120, 22, 13, 'rust') : how === 'lose' ? cloud(108, 36, .72, .95) + cloud(146, 30, .5, .85, 'shade') : ''}
          ${ground('M-300 160V80Q-120 66 60 76T300 74T560 80V160Z', 'M-300 160V94Q-60 82 120 90T560 90V160Z')}${fir(44, 80, 24)}${fir(58, 79, 17)}${fir(188, 80, 26)}${fir(202, 80, 18)}
          ${how === 'lose' ? `${p('M92 86L108 64L124 86Z', 'rust')}${p('M108 64L124 86H116Z', 'near')}${p('M102 86L108 72L114 86Z', 'lamp')}${line('M138 87L150 83M138 83L150 87', 'near', 2.6)}${p('M144 85Q137 78 143 69Q145 75 149 74Q152 81 144 85Z', 'gold')}${p('M144 85Q141 81 144 76Q148 80 144 85Z', 'lamp')}` : ''}`,
    },
    cribbage: {
      sun: [198, 8, 24],
      far: 'M-300 74V60Q-120 50 40 60T240 54T560 60V74Z',
      draw: how => `${how === 'win' ? `<path d="M77 25L-260 -12V46Z M95 25L500 -14V62Z" style="fill:var(--lamp)" fill-opacity=".55"/>` : how === 'lose' ? cloud(122, 26, .62, .9) + cloud(168, 38, .8, .8, 'shade') : cloud(160, 26, .6, .8)}
          ${ground('M-300 160V84Q-120 70 20 72Q90 68 128 80L140 88Q60 100-40 160Z', 'M-300 160V96Q-60 82 60 84Q104 82 128 90Q60 100-40 160Z')}${tower(86, 74, .58)}${how === 'win' ? '<rect x="82" y="22.500" width="8" height="7" style="fill:var(--lamp)"/>' : ''}
          ${grown(52, 77, 18)}${grown(36, 78, 14, 1)}${how === 'win' ? lake.sail(168, 86, .42) + ripples([[140, 92, 20], [196, 84, 22]]) : how === 'lose' ? lake.sail(188, 78, .18) + gulls([[142, 58, .6], [156, 52, .45]]) + ripples([[150, 86, 30], [184, 91, 24]]) : lake.sail(176, 82, .3) + ripples([[150, 88, 26]])}`,
    },
    hanafuda: {
      sun: [126, 27, 40, true],
      far: 'M-300 74V62Q-120 52 40 62T300 58T560 62V74Z',
      draw: how => {
        const bloom = (x, y, k, i) => by({ autumn: maple(x, y, k, i * 23 - 30, i % 2 ? 'gold' : 'rust') }) || flower(x, y, k, i % 2 ? 'petal' : 'bloom');
        return `${how === 'lose' ? cloud(112, 40, .9, .95) + cloud(150, 54, .7, .9, 'shade') : ''}${ground('M-300 160V92Q-60 78 60 70Q126 56 192 70Q300 82 560 92V160Z', 'M-300 160V104Q0 88 90 80Q150 74 200 82Q320 94 560 104V160Z')}
          ${[[58, 36, -7], [66, 44, 3], [75, 34, 8], [184, 32, -6], [193, 38, 6]].map(([x, h, l]) => line(`M${x} 82Q${x + l * .2} ${82 - h * .6} ${x + l} ${82 - h}q${l > 0 ? 5 : -5} 2 ${l > 0 ? 7 : -7} 8`, lake.snowy ? 'near' : 'snow', 1.8)).join('')}
          ${how === 'win' ? `${line('M-40-6Q30 6 88 28M44 11Q58 8 72 10', 'near', 3)}${[[88, 28, .72], [72, 22, .62], [74, 10, .66], [54, 14, .68], [58, 4, .5], [36, 8, .62], [18, 4, .6]].map((f, i) => bloom(...f, i)).join('')}
            ${p('M98 82H158L168 92H88Z', 'rust')}${p('M112 84H122L120.500 89H113.500Z', 'snow')}${p('M136 84H146L144.500 89H137.500Z', 'snow')}${p('M125 88Q123 80 127 79V76H131V79Q135 80 133 88Z', 'snow')}` : ''}`;
      },
    },
    go: {
      sun: [184, 9, 24],
      far: 'M-300 74V60C-220 60-230 30-190 30S-140 60-100 60C-40 60-50 26-10 26S30 60 60 60H190C220 60 215 24 246 24S290 60 330 60S400 34 440 34S500 60 560 60V74Z',
      draw: how => {
        const peaks = [[40, 24, 50], [66, 18, 32], [206, 22, 40]].map(a => lake.river.peak(76, ...a, 'near') + capped(76, ...a)).join('');
        if (how === 'lose') return `${peaks}${band(6, 56, 90, 7, .7)}${band(160, 60, 100, 6, .65)}${ground('M92 82Q110 74 130 74T176 82Z')}${lake.river.pavilion(126, 76, .5)}${lake.river.pine(150, 77, .42)}${band(66, 77, 74, 6, .8)}${band(130, 84, 90, 5, .55)}${ripples([[70, 90, 34], [150, 92, 20]])}`;
        return `${peaks}${ground('M50 160V90Q70 78 116 78T196 90V160Z', 'M50 160V98Q90 88 130 90T196 98V160Z')}${lake.river.pavilion(110, 81, 1.02)}${lake.river.pine(150, 83, .82)}${how === 'win' ? lamp(80, 55, .85) + lamp(140, 55, .85) + line('M44 92H30M210 88H226', 'p2', 1.4) : ''}`;
      },
    },
    chess: {
      sun: [186, 10, 26],
      far: 'M-300 74L-170 50L-60 62L40 46L120 60L210 44L330 60L440 48L560 60V74Z',
      draw: how => `${how === 'lose' ? cloud(64, 30, .6, .85) + cloud(176, 44, .7, .85, 'shade') : ''}${lake.castle(116, 74, how === 'draw' ? .4 : .37).replace(how === 'draw' ? '' : /<g class="lk-flag">.*?<\/g>/s, '')}
          ${how === 'win' ? flag(116, 25, 14, 'rust') + flag(133, 44, 9, 'gold', .6) + `<g>${p('M98 60H103V71L100.500 68.500L98 71Z', 'rust')}${p('M130.500 61H135V70L132.700 68L130.500 70Z', 'rust')}</g>` : how === 'lose' ? flag(116, 25, 14, 'snow') : ''}
          ${p('M40 160L52 88L74 80L92 78L100 74H138L148 79L168 82L190 160Z', 'near')}${lake.snow('M52 88L74 80L92 78L100 74L96 82L84 82L76 88L64 86Z')}${ground('M-300 160V86Q-60 78 60 88T200 90T560 84V160Z')}${grown(56, 90, 20)}${grown(40, 88, 15, 1)}${grown(180, 91, 21, 1)}${fir(196, 90, 18)}`,
    },
    durak: {
      sun: [186, 9, 24],
      far: 'M-300 74V58Q-140 46 0 58T220 52T560 58V74Z',
      draw: how => {
        const trees = [[34, 86, 130, 6, 8], [54, 88, 126, -5, 6], [212, 88, 130, 5, 8], [228, 86, 120, 6, 6]].map(a => birch(...a)).join(''), land = ground('M-300 160V82Q-60 70 90 76T320 76T560 82V160Z', 'M-300 160V98Q-20 86 120 92T560 96V160Z');
        if (how !== 'lose') return `${how === 'win' ? [[136, 16, 5], [145, 7, 7], [158, -3, 9]].map(([x, y, r]) => oval(x, y, r, r * .8, 'snow', .8)).join('') : ''}${land}${lake.grove.house(120, 84, .8)}${how === 'win' ? p('M112 89H128L142 160H98Z', by({ winter: 'shade' }) || 'pale') : ''}${grown(82, 86, 20)}${grown(170, 86, 22, 1)}${trees}`;
        // the durak is the fool: his cap, left on the fence
        return `${land}${lake.grove.house(176, 79, .3)}${trees}${line('M60 74H188M60 86H188', 'near', 3.4)}${[72, 118, 164].map(x => p(`M${x - 3.500} 98V66L${x} 62L${x + 3.500} 66V98Z`, 'near')).join('')}${lake.snow('M58 73Q80 70 118 72T190 72V74H58Z')}
          ${p('M100 66Q96 46 80 44Q74 44 72 52Q84 52 90 66Z', 'rust')}${p('M136 66Q140 46 156 44Q162 44 164 52Q152 52 146 66Z', 'iris')}${p('M98 66Q100 36 118 24Q136 36 138 66Z', 'gold')}${p('M118 24Q136 36 138 66H118Z', 'rust')}${p('M90 62Q118 70 146 62V70Q118 78 90 70Z', 'snow')}${[[72, 54], [118, 23], [164, 54]].map(([x, y]) => oval(x, y, 3.600, 3.600, 'lamp') + oval(x, y + 1, 1, 1, 'near')).join('')}`;
      },
    },
  };

  const kept = {}; // the same picture each time, so that a result drawn again is left as it is
  const draw = (game, how) => {
    const key = `${game}-${how}`, place = PLACES[game], [x, r, y, moon] = place.sun;
    return kept[key] = kept[key] || `<div class="lk-end lk-${how}"><svg class="lk-scene${lake.calm.matches ? '' : ' lk-stir'}" viewBox="40 5 160 87" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <defs><linearGradient id="lk-end-${key}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="-20" y2="74"><stop style="stop-color:var(--sky1)"/><stop offset="1" style="stop-color:var(--sky2)"/></linearGradient></defs>
      <rect x="-300" y="-300" width="860" height="376" fill="url(#lk-end-${key})"/><g transform="translate(-200 -20)">${lake.stars(70, 640, 0, 84)}</g><circle class="lk-far-sun" cx="${x}" r="${r}" style="fill:var(--sun);cy:${moon ? `${y}px` : `calc(var(--sun-y) * .2 + ${y - 14}px)`}"/>
      ${far(place.far)}<path d="M-300 74H560V300H-300Z" style="fill:var(--water)"/>${place.draw(how)}</svg></div>`.replace(/(\.\d)00/g, '$1');
  };
  return { draw, games: Object.keys(PLACES) };
})();
if (typeof module !== 'undefined') module.exports = closing;
