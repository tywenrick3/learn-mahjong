// scenes.js — the drawn scenes in the history pages: places and things from the stories,
// in the colours of the light. <div class="hs-pic" data-scene="wheat"> is filled by history.js.
// Every scene is 320 by 200 and fills its box to the edges.

const scenes = (() => {
  const p = (d, c, more = '') => `<path d="${d}" style="fill:var(--${c})"${more}/>`;
  const l = (d, c, w = 2) => `<path d="${d}" fill="none" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--${c})"/>`;
  const box = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" style="fill:var(--${c})"/>`;
  const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" style="fill:var(--${c})"/>`;
  const at = (x, y, k, drawn, turn = 0) => `<g transform="translate(${x} ${y}) scale(${k})${turn ? ` rotate(${turn})` : ''}">${drawn}</g>`;
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const n1 = v => +v.toFixed(1);
  let drawn = 0;
  const sky = () => { const id = `hs-sky-${++drawn}`; return `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop style="stop-color:var(--sky1)"/><stop offset="1" style="stop-color:var(--sky2)"/></linearGradient></defs><rect width="320" height="170" fill="url(#${id})"/>${lake.stars(26, 320, 6, 84)}`; };
  const room = () => box(0, 0, 320, 200, 'near');

  const ALL = {
    // ---- chess ----
    // the arch of the palace at Ctesiphon, with rows of blind arches on its walls
    ctesiphon: () => {
      const arches = (x, y, n, w, h) => many(n, i => `M${x + i * w} ${y}V${y - h + w * .3}Q${x + i * w + w * .32} ${y - h - w * .1} ${x + i * w + w * .64} ${y - h + w * .3}V${y}Z`);
      return `${sky()}${dot(262, 46, 15, 'sun')}${p('M0 150Q70 126 150 138T320 128V170H0Z', 'far')}
        ${p('M36 172V66L42 62H278L284 66V172Z', 'snow')}${p('M126 172V126Q128 74 160 72T194 126V172Z', 'near')}
        ${p(arches(46, 168, 4, 20, 34) + arches(204, 168, 4, 20, 34) + arches(46, 124, 5, 15, 20) + arches(204, 124, 5, 15, 20) + arches(46, 94, 5, 15, 18) + arches(204, 94, 5, 15, 18), 'far')}
        ${l('M36 129H118M202 129H284M36 99H120M200 99H284', 'far', 2)}${p('M0 170H320V200H0Z', 'near')}${p('M136 200L150 172H170L184 200Z', 'far')}`;
    },
    // a queen with her hand to her cheek, and a rook who bites his shield
    lewis: () => `${sky()}${dot(70, 58, 15, 'sun')}${p('M0 112Q60 98 130 106T320 94V124H0Z', 'far')}${box(0, 118, 320, 40, 'water')}${l('M30 128H58M96 134H120M250 127H282M214 135H232', 'p2', 2)}
      ${p('M0 158Q90 136 190 148T320 140V200H0Z', 'near')}
      ${at(116, 176, 1.14, `${p('M-25 0V-46Q-25-54-18-54H18Q25-54 25-46V0Z', 'snow')}${p('M-15-54Q-18-86 0-88T15-54Z', 'snow')}${p('M-14-82L-15-94L-8-88L-4-97L0-89L4-97L8-88L15-94L14-82Z', 'snow')}
        ${l('M-14-81H14', 'near', 2)}${l('M-6-71V-70M6-71V-70', 'near', 3)}${l('M-3-59H3M0-68V-64', 'near', 1.8)}${['near', 'snow'].map((c, i) => l('M-22-34Q-20-18 4-18', c, i ? 6 : 10) + l('M23-34Q25-14 15-18Q9-36 10-59', c, i ? 6 : 10)).join('')}${l('M-25-8H25', 'near', 2)}`)}
      ${at(204, 178, 1.14, `${p('M-20 0V-50Q-20-62-10-62H10Q20-62 20-50V0Z', 'snow')}${p('M-12-58V-80L0-100L12-80V-58Z', 'snow')}${l('M-13-80H13', 'near', 2)}${l('M-5-73V-72M5-73V-72', 'near', 3)}
        ${p('M-19-56Q0-66 19-56Q20-22 0-2Q-20-22-19-56Z', 'far')}${l('M-19-56Q0-66 19-56Q20-22 0-2Q-20-22-19-56ZM0-60V-4M-17-38H17', 'near', 2)}${p('M-6-65H6V-58H-6Z', 'snow')}${l('M-6-65H6M-3-65V-59M0-65V-59M3-65V-59', 'near', 1.3)}${l('M24-2V-72', 'near', 3)}${p('M24-88L28-72H20Z', 'near')}`)}
      ${p('M0 190Q80 168 160 180T320 172V200H0Z', 'far')}`,
    // the first eight squares, with every grain drawn: 1, 2, 4 … 128
    wheat: () => {
      const heap = (x, n) => { // rows of grains, each a little shorter than the one below
        let out = '', left = n, y = 162, row = 0;
        const base = n < 64 ? Math.ceil((Math.sqrt(8 * n + 1) - 1) / 2) : 11, each = n > 100 ? 2 : 1;
        while (left > 0) { const k = Math.min(left, Math.max(1, base - Math.floor(row / each))); out += many(k, i => `<ellipse cx="${n1(x + (i - (k - 1) / 2) * 3.3)}" cy="${n1(y)}" rx="1.9" ry="1.5"/>`); left -= k; row++; y -= 3; }
        return out;
      };
      const ear = (x, y, k, turn) => at(x, y, k, `${l('M0 0Q3-50 0-92', 'far', 2)}${p(many(6, i => `M0 ${-60 - i * 8}Q-9 ${-66 - i * 8}-7 ${-76 - i * 8}Q1 ${-72 - i * 8} 0 ${-60 - i * 8}ZM0 ${-60 - i * 8}Q9 ${-66 - i * 8} 7 ${-76 - i * 8}Q-1 ${-72 - i * 8} 0 ${-60 - i * 8}Z`) + 'M0-108Q-5-116 0-124Q5-116 0-108Z', 'far')}`, turn);
      return `${room()}${ear(40, 164, 1, -9)}${ear(76, 164, 1.12, 3)}${ear(112, 164, .92, 10)}${many(8, i => box(8 + i * 38, 164, 38, 26, i % 2 ? 'p1' : 'p2'))}<g style="fill:var(--sun)">${many(8, i => heap(27 + i * 38, 2 ** i))}</g>`;
    },
    // the cabinet with a figure seated behind it, one door open on the wheels inside
    turk: () => {
      const wheel = (x, y, r, n) => `${l(many(n, i => { const a = i * 2 * Math.PI / n; return `M${n1(x + Math.cos(a) * r)} ${n1(y + Math.sin(a) * r)}L${n1(x + Math.cos(a) * (r + 3))} ${n1(y + Math.sin(a) * (r + 3))}`; }), 'snow', 2.6)}<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke-width="2.6" style="stroke:var(--snow)"/>${dot(x, y, 2.4, 'snow')}`;
      return `${room()}${p('M0 0H40Q34 70 14 128Q22 150 18 176H0ZM320 0H280Q286 70 306 128Q298 150 302 176H320Z', 'far')}${box(0, 176, 320, 24, 'far')}
        ${p('M112 104Q114 66 146 62H174Q206 66 208 104Z', 'far')}${p('M148 62H172L160 82Z', 'snow')}${p('M148 38H172V52Q172 64 160 66T148 52Z', 'snow')}${p('M150 54Q160 50 170 54Q168 66 160 68T150 54Z', 'near')}
        ${p('M142 40Q140 20 160 18T178 40Q160 32 142 40Z', 'snow')}${p('M156 20Q164 6 166 20Z', 'sun')}${l('M145 34Q160 24 175 34M150 25Q160 20 170 26', 'far', 1.6)}
        ${l('M198 80Q212 90 188 98', 'far', 13)}${l('M182 98H174', 'snow', 6)}${l('M124 80Q112 92 128 98', 'far', 12)}
        ${box(74, 108, 172, 66, 'p1')}${box(68, 102, 184, 8, 'snow')}${box(134, 98, 52, 4, 'p2')}${[138, 147, 158, 166, 178].map((x, i) => p(`M${x - 2.500} 98L${x - 1.500} ${i % 2 ? 90 : 87}H${x + 1.500}L${x + 2.500} 98Z`, i % 2 ? 'sun' : 'snow')).join('')}
        ${box(80, 116, 48, 50, 'near')}${wheel(97, 133, 10, 12)}${wheel(114, 151, 8, 10)}${wheel(92, 156, 4, 7)}${p('M80 114L62 122V174L80 168Z', 'p2')}
        ${l('M136 116H184V166H136ZM192 116H240V166H192Z', 'near', 2)}${dot(178, 141, 2, 'near')}${dot(198, 141, 2, 'near')}${many(4, i => box([80, 124, 188, 236][i], 174, 6, 6, 'snow'))}
        ${[[42, 176], [278, 176]].map(([x, y]) => `${l(`M${x} ${y}V122M${x - 9} ${y}H${x + 9}`, 'snow', 3)}${box(x - 3, 104, 6, 18, 'snow')}<path d="M${x} 88Q${x + 7} 98 ${x} 103Q${x - 7} 98 ${x} 88Z" style="fill:var(--lamp)"/>`).join('')}`;
    },
    // White's 20 first moves, and Black's 20 answers to each: 400 lights
    moves: () => {
      const ray = (a, r) => [n1(160 + Math.cos(a) * r), n1(188 + Math.sin(a) * r)], A = i => Math.PI * (1.035 + .93 * i / 19);
      return `${room()}${l(many(20, i => `M160 188L${ray(A(i), 82).join(' ')}`), 'far', 1.6)}
        <g style="fill:var(--sun)">${many(400, k => { const i = Math.floor(k / 20), j = k % 20, a = A(i) + (j % 4 - 1.5) * .0335, [x, y] = ray(a, 104 + Math.floor(j / 4) * 14); return `<circle cx="${x}" cy="${y}" r="${n1(1.2 + Math.floor(j / 4) * .16)}"/>`; })}</g>
        ${many(20, i => dot(...ray(A(i), 86), 3.400, 'snow'))}${dot(160, 188, 6, 'snow')}`;
    },
    // New York across the water
    newyork: () => {
      const tall = (x, w, h, c) => box(x, 152 - h, w, h, c), lit = (x, y, m, n, dx, dy) => many(m * n, k => (k * 7 + m) % 5 < 2 ? '' : `<rect class="lk-lamp" x="${x + k % m * dx}" y="${y + Math.floor(k / m) * dy}" width="3" height="4.500" style="fill:var(--far)"/>`);
      return `${sky()}${dot(56, 62, 16, 'sun')}${[[0, 26, 40], [22, 18, 58], [44, 24, 46], [76, 18, 74], [98, 24, 54], [166, 20, 66], [190, 26, 50], [246, 22, 70], [272, 20, 48], [296, 24, 60]].map(a => tall(...a, 'far')).join('')}
        ${tall(128, 34, 78, 'near')}${tall(133, 24, 98, 'near')}${tall(138, 14, 112, 'near')}${p('M140 40L145 26L150 40ZM144 28V8H146V28Z', 'near')}
        ${tall(208, 26, 76, 'near')}${tall(212, 18, 90, 'near')}${p('M212 62Q213 44 221 34Q229 44 230 62ZM220 38V18H222V38Z', 'near')}${l('M215 60Q216 50 221 44Q226 50 227 60M218 60L221 53L224 60', 'snow', 1.5)}
        ${tall(0, 34, 26, 'near')}${tall(36, 26, 42, 'near')}${tall(64, 30, 32, 'near')}${tall(96, 28, 48, 'near')}${tall(164, 30, 40, 'near')}${tall(196, 10, 28, 'near')}${tall(236, 28, 44, 'near')}${tall(266, 24, 58, 'near')}${tall(292, 28, 36, 'near')}
        ${lit(40, 116, 3, 4, 7, 9)}${lit(100, 110, 3, 5, 8, 9)}${lit(136, 62, 3, 10, 7, 9)}${lit(168, 118, 4, 4, 7, 9)}${lit(214, 70, 3, 9, 6, 9)}${lit(240, 114, 3, 4, 8, 9)}${lit(270, 100, 3, 6, 7, 9)}${lit(296, 122, 3, 3, 8, 9)}
        ${box(0, 150, 320, 50, 'water')}${l('M24 164H60M100 172H150M196 162H232M252 178H292M52 186H84M168 188H206', 'p2', 2)}`;
    },

    // ---- mahjong ----
    // junks on the river, and houses with turned-up roofs along the bank
    ningbo: () => {
      const house = (x, w, h) => `${box(x, 122 - h, w, h, 'snow')}${p(`M${x - 9} ${124 - h}Q${x + 2} ${121 - h} ${x + 7} ${108 - h}H${x + w - 7}Q${x + w - 2} ${121 - h} ${x + w + 9} ${124 - h}L${x + w + 7} ${128 - h}H${x - 7}Z`, 'near')}${many(Math.floor(w / 13), i => `<rect class="lk-lamp" x="${x + 6 + i * 13}" y="${134 - h}" width="6" height="8" style="fill:var(--far)"/>`)}`;
      return `${sky()}${dot(66, 44, 15, 'sun')}${p('M0 118Q50 72 110 98T220 80T320 104V126H0Z', 'far')}${house(148, 40, 34)}${house(196, 46, 24)}${house(250, 38, 40)}${house(296, 40, 26)}
        ${box(0, 128, 320, 72, 'water')}${p('M130 120H320V134H138Z', 'near')}${l('M150 142H186M232 146H280M24 150H44M196 188H250M18 190H58', 'p2', 2)}${lake.sail(96, 166, .98)}${lake.sail(218, 172, .5)}`;
    },
    // sparrows on a branch
    sparrows: () => {
      const bird = (x, y, k, open, turn = 0) => at(x, y, `${k} ${Math.abs(k)}`, `${l('M-4 0V9M4 0V9', 'near', 2)}${p('M-15-8L-40 4L-36-4L-14-20Z', 'near')}${p('M-20-6Q-22-28 0-32Q18-30 18-14Q14 2-2 3Q-16 3-20-6Z', 'snow')}${p('M-4-26Q-24-24-26-4Q-8 0 2-14Z', 'near')}
        ${dot(12, -32, 13, 'snow')}${p('M-1-33Q0-47 13-46Q25-44 25-33Q12-39-1-33Z', 'near')}${open ? p('M23-36L35-41L26-32ZM24-31L33-25L22-27Z', 'near') : p('M24-36L35-31L23-28Z', 'near')}${dot(16, -33, 1.8, 'near')}${p('M12-22Q18-25 22-22Q18-14 12-17Z', 'near')}`, turn);
      return `${sky()}${dot(258, 44, 16, 'sun')}${p('M0 164Q90 138 180 156T320 146V200H0Z', 'far')}${p('M0 184Q110 168 320 180V200H0Z', 'near')}
        ${l('M-6 142Q60 128 132 132T326 108', 'near', 7)}${l('M206 126Q232 142 262 144M64 133Q82 114 78 96', 'near', 4)}
        ${[[262, 144, 20], [246, 143, 70], [78, 96, -30], [80, 110, 60], [300, 113, -20], [22, 137, -40]].map(([x, y, r]) => `<path d="M0 0Q9-8 22 0Q9 8 0 0Z" transform="translate(${x} ${y}) rotate(${r})" style="fill:var(--near)"/>`).join('')}
        ${bird(116, 122, 1, true)}${bird(186, 119, -1, true)}${bird(244, 111, -.86, false)}`;
    },
    // a steamer at sea with crates on deck
    steamer: () => `${sky()}${dot(262, 52, 16, 'sun')}${p('M0 122Q60 104 120 120V130H0Z', 'far')}${box(0, 126, 320, 74, 'water')}
      ${p('M116 48Q92 40 98 26Q76 32 72 16Q48 24 34 12Q40 34 66 36Q78 50 110 56Z', 'far')}${p('M162 48Q140 40 144 28Q124 34 118 22Q128 48 156 56Z', 'far')}
      ${p('M108 46H124L122 96H110ZM154 46H170L168 96H156Z', 'near')}${p('M108.500 58H123.600L123.300 66H108.700ZM154.500 58H169.600L169.300 66H154.700Z', 'sun')}
      ${box(88, 88, 118, 28, 'snow')}${box(98, 78, 88, 11, 'snow')}${l('M88 102H206', 'near', 1.5)}${many(8, i => dot(97 + i * 14, 95, 2.600, 'near'))}${many(8, i => dot(97 + i * 14, 109, 2.600, 'near'))}
      ${l('M62 116V52M236 116V50M62 60L108 82M236 58L190 82', 'near', 2.5)}${[[216, 102], [230, 102], [223, 89], [244, 102], [50, 102], [64, 102]].map(([x, y]) => `${box(x, y, 13, 13, 'p2')}${l(`M${x + 1} ${y + 1}L${x + 12} ${y + 12}M${x + 1} ${y + 1}H${x + 12}V${y + 12}H${x + 1}Z`, 'near', 1.2)}`).join('')}
      ${p('M26 114H288L268 154H48Z', 'near')}${l('M32 122H284', 'snow', 2)}${p('M0 152Q20 144 40 152T80 152T120 152T160 152T200 152T240 152T280 152T320 152V200H0Z', 'water')}${l('M20 168H66M104 176H168M212 166H264M44 188H88M236 186H292', 'p2', 2)}`,
    // a table for four by the window, in a tall building
    league: () => {
      const chair = (x, k) => at(x, 178, `${k} 1`, `${l('M-10-58L-6-18V0M-6-18H16V0', 'snow', 4)}${p('M-14-60H-4L0-28H-9Z', 'snow')}`);
      return `${room()}<svg x="66" y="14" width="188" height="92" viewBox="0 0 188 92">${sky()}${dot(150, 24, 9, 'sun')}${[[0, 24, 34], [22, 20, 50], [44, 26, 28], [68, 18, 62], [88, 26, 40], [118, 20, 54], [140, 24, 30], [166, 24, 46]].map(([x, w, h], i) => `${box(x, 92 - h, w, h, i % 2 ? 'near' : 'far')}${many(6, k => (k * 5 + i) % 3 ? `<rect class="lk-lamp" x="${x + 4 + k % 2 * 8}" y="${98 - h + Math.floor(k / 2) * 9}" width="3" height="4.5" style="fill:var(--${i % 2 ? 'far' : 'near'})"/>` : '')}`).join('')}</svg>
        ${l('M66 14H254V106H66ZM160 14V106', 'snow', 4)}${l('M58 109H262', 'snow', 6)}${p('M40 6H76Q72 60 48 104L52 122H40ZM280 6H244Q248 60 272 104L268 122H280Z', 'far')}
        ${box(0, 176, 320, 24, 'far')}${l('M160 0V36', 'snow', 2)}<path d="M136 56Q138 36 160 36T184 56Z" style="fill:var(--lamp)"/>${chair(82, 1)}${chair(238, -1)}
        ${p('M96 134H224V142H96ZM104 142H112L110 178H105ZM208 142H216L215 178H210Z', 'snow')}${many(11, i => box(116 + i * 8, 122, 7, 12, i % 4 === 1 ? 'p1' : 'p2'))}${many(9, i => box(124 + i * 8, 112, 7, 10, i % 3 ? 'p2' : 'p1'))}`;
    },

    // ---- backgammon ----
    // the stepped temple at Ur, and one of the boards found in the graves nearby
    ur: () => {
      const cell = (x, y, s, i) => { const m = s / 2; return `<g transform="translate(${x} ${y})">${box(1, 1, s - 2, s - 2, i % 3 === 1 ? 'p1' : 'snow')}${i % 3 === 0 ? many(8, k => `<ellipse cx="${m}" cy="${m - 4.500}" rx="1.700" ry="4" transform="rotate(${k * 45} ${m} ${m})" style="fill:var(--near)"/>`) : i % 3 === 1 ? [[.3, .3], [.7, .3], [.5, .5], [.3, .7], [.7, .7]].map(([a, b]) => dot(s * a, s * b, 1.9, 'snow')).join('') : l(`M4 4H${s - 4}V${s - 4}H4ZM8.5 8.5H${s - 8.5}V${s - 8.5}H8.500Z`, 'near', 1.4)}</g>`; };
      const cells = [...many(12, i => ` ${i % 4},${Math.floor(i / 4)}`).trim().split(' '), '4,1', '5,1', ...many(6, i => ` ${6 + i % 2},${Math.floor(i / 2)}`).trim().split(' ')].map(c => c.split(',').map(Number));
      return `${sky()}${dot(60, 48, 16, 'sun')}${p('M0 116Q80 102 160 110T320 104V130H0Z', 'far')}
        ${p('M66 118L78 82H252L264 118ZM98 82L106 56H222L230 82ZM130 56L135 38H193L198 56Z', 'snow')}${p('M156 118L161 56H171L176 118Z', 'near')}${l('M158 108H174M159 98H173M160 88H172M160.500 78H171.500M161 68H171', 'snow', 1.6)}${p('M100 118L152 82H158L116 118ZM232 118L180 82H174L216 118Z', 'far')}${p('M158 38V28Q164 20 170 28V38Z', 'near')}
        ${p('M0 116H320V200H0Z', 'near')}${p('M74 122H166V142H194V122H246V194H194V174H166V194H74Z', 'far')}${cells.map(([x, y], i) => cell(80 + x * 20, 128 + y * 20, 20, x * 2 + y * 3 + (i > 13 ? 1 : 0))).join('')}`;
    },
    // the warship Vasa under sail
    vasa: () => {
      const sail = (x, y, w, h) => p(`M${x - w * .44} ${y}H${x + w * .44}Q${x + w * .66} ${y + h * .55} ${x + w * .5} ${y + h}Q${x} ${y + h * .84} ${x - w * .5} ${y + h}Q${x - w * .3} ${y + h * .5} ${x - w * .44} ${y}Z`, 'snow');
      return `${sky()}${dot(48, 58, 16, 'sun')}${p('M0 134Q70 112 140 126T320 116V146H0Z', 'far')}${box(0, 142, 320, 58, 'water')}
        ${l('M104 132V34M164 132V18M222 126V44M250 118L292 92', 'near', 3)}${sail(166, 26, 38, 26)}${sail(166, 56, 58, 44)}${sail(224, 50, 30, 20)}${sail(224, 74, 46, 34)}${p('M74 104L128 46Q134 76 112 104Q94 98 74 104Z', 'snow')}
        ${p('M104 34L120 38L104 43ZM164 18L184 23L164 29ZM222 44L238 48L222 53Z', 'sun')}
        ${p('M58 82L88 86L92 112H238L268 104Q264 146 244 158H92Q70 148 66 120Z', 'near')}${l('M66 96L90 98M68 108L92 112M72 122H254M78 140H250', 'far', 2)}${many(9, i => box(98 + i * 16, 127, 7, 7, 'snow'))}${many(8, i => box(106 + i * 16, 145, 7, 7, 'snow'))}${[66, 73, 80].map(x => box(x, 88, 4, 5, 'lamp')).join('')}
        ${p('M0 158Q20 151 40 158T80 158T120 158T160 158T200 158T240 158T280 158T320 158V200H0Z', 'water')}${l('M28 174H74M128 182H190M232 172H288', 'p2', 2)}`;
    },
    // Monte Carlo: the bay, the casino and its two towers
    montecarlo: () => {
      const palm = (x, y, h, k) => `${l(`M${x} ${y}Q${x + 7 * k} ${y - h * .5} ${x + 3 * k} ${y - h}`, 'near', 4)}${[-160, -125, -55, -20, 15, 165].map(a => `<path d="M0 0Q14-12 32 2Q16-2 0 0Z" transform="translate(${x + 3 * k} ${y - h}) rotate(${a + 10}) scale(1 ${Math.abs(a) > 90 ? -1 : 1})" style="fill:var(--near)"/>`).join('')}`;
      const tower = x => `${box(x, 62, 22, 50, 'snow')}${p(`M${x - 3} 62H${x + 25}V58H${x - 3}ZM${x} 58Q${x + 1} 42 ${x + 11} 38Q${x + 21} 42 ${x + 22} 58Z`, 'near')}${l(`M${x + 11} 38V28`, 'near', 2)}<path class="lk-lamp" d="M${x + 7} 82V73Q${x + 11} 67 ${x + 15} 73V82Z" style="fill:var(--far)"/>`;
      return `${sky()}${dot(48, 46, 15, 'sun')}${p('M0 128L40 104L88 112L132 62L178 80L226 36L272 66L320 48V140H0Z', 'far')}
        ${box(118, 88, 138, 30, 'snow')}${tower(136)}${tower(216)}${p('M112 88H262V84H112Z', 'near')}${many(9, i => `<path class="lk-lamp" d="M${125 + i * 14.500} 112V102Q${129 + i * 14.500} 96 ${133 + i * 14.500} 102V112Z" style="fill:var(--far)"/>`)}
        ${p('M70 146Q92 118 130 117H320V146Z', 'near')}${box(0, 142, 320, 58, 'water')}${palm(92, 142, 48, 1)}${palm(288, 130, 56, -1)}
        ${[[58, 172, 1], [176, 166, .7], [240, 182, .9]].map(([x, y, k]) => at(x, y, k, `${p('M-2-6V-58Q22-30 24-6ZM-6-10V-46Q-22-22-22-10Z', 'snow')}${p('M-26-4H30Q24 8 14 8H-18Z', 'near')}`)).join('')}${l('M20 188H52M100 178H138M198 192H224M272 170H304', 'p2', 2)}`;
    },

    // ---- cribbage ----
    // a great house at the end of its avenue, and a coach on the way there
    house: () => {
      const gable = x => `${p(`M${x} 118V74L${x + 6} 74V68H${x + 12}V60Q${x + 20} 50 ${x + 28} 60V68H${x + 34}V74H${x + 40}V118Z`, 'snow')}${[80, 98].map(y => [8, 25].map(d => `<rect class="lk-lamp" x="${x + d}" y="${y}" width="8" height="11" style="fill:var(--far)"/>`).join('')).join('')}`;
      return `${sky()}${dot(268, 44, 15, 'sun')}${p('M0 124Q90 96 180 112T320 100V130H0Z', 'far')}${p('M112 78L118 62H202L208 78ZM126 64V46H134V64ZM186 64V46H194V64Z', 'near')}${box(112, 78, 96, 40, 'snow')}${gable(84)}${gable(196)}${gable(140)}${box(153, 98, 14, 20, 'near')}
        ${p('M0 122Q80 114 160 117T320 118V200H0Z', 'near')}${p('M154 118H166Q168 146 214 164T284 200H150Q196 180 168 160T154 118Z', 'far')}
        ${[[22, 156, 1.250], [58, 138, .9], [292, 146, 1.1], [256, 134, .8]].map(([x, y, k]) => at(x, y, k, `${box(-3, -14, 6, 16, 'near')}${p('M0-72Q24-66 22-40Q22-12 0-12T-22-40Q-24-66 0-72Z', 'near')}${p('M-4-64Q-18-58-16-40Q-15-26-6-20Q-12-42-4-64Z', 'far')}`)).join('')}
        ${at(104, 178, .9, `${p('M-26-40H26Q32-22 20-10H-20Q-32-22-26-40Z', 'snow')}${p('M-29-44H29V-39H-29Z', 'far')}${box(-8, -34, 16, 12, 'far')}${l('M-28-6H30L58-14', 'snow', 3)}${[[-20, 11], [20, 9]].map(([x, r]) => `<circle cx="${x}" cy="${2 - r}" r="${r}" fill="none" stroke-width="2.6" style="stroke:var(--snow)"/>${l(`M${x - r} ${2 - r}H${x + r}M${x} ${2 - 2 * r}V2`, 'snow', 1.3)}`).join('')}
          ${p('M52-26Q66-32 82-26L91-38L103-32L100-26L91-27L86-12L84 2H81L80-10H62L58 2H55L56-12Q50-18 52-26Z', 'snow')}`)}`;
    },
    // a pub in the evening, with its sign
    pub: () => `${sky()}${dot(34, 48, 13, 'sun')}${p('M0 150Q60 128 130 140T320 130V174H0Z', 'far')}
      ${p('M84 92L102 40H268L286 92Z', 'near')}${p('M120 46V20H138V46ZM232 46V20H250V46Z', 'near')}${l('M117 20H141M229 20H253', 'near', 4)}${box(94, 92, 182, 82, 'snow')}${l('M96 116H274M130 92V116M168 92V116M204 92V116M240 92V116M130 92L112 116M240 92L258 116', 'near', 4)}
      ${[106, 210].map(x => `<rect x="${x}" y="126" width="54" height="28" style="fill:var(--near)"/><rect class="lk-lamp" x="${x + 3}" y="129" width="48" height="22" style="fill:var(--lamp)"/>${l(`M${x + 14} 128V152M${x + 27} 128V152M${x + 40} 128V152M${x + 2} 140H${x + 52}`, 'near', 1.6)}`).join('')}
      ${p('M172 174V136Q186 124 200 136V174Z', 'near')}${dot(195, 156, 1.8, 'snow')}${box(170, 120, 32, 5, 'near')}${box(0, 172, 320, 28, 'near')}${p('M176 174H196L216 200H146Z', 'far')}
      ${l('M52 176V66H84M58 66V74M80 66V74', 'near', 4)}${box(48, 74, 42, 34, 'near')}${box(51, 77, 36, 28, 'snow')}${many(7, i => dot(56 + i * 4.400, 86, 1.1, 'near') + dot(56 + i * 4.400, 95, 1.1, 'near'))}${l('M69.200 86V79M64.800 95V88', 'sun', 2.4)}
      ${at(292, 176, 1, `${box(-20, -14, 34, 3, 'snow')}${l('M-15-12V0M9-12V0', 'snow', 3)}`)}`,
    // a submarine on the surface at night
    submarine: () => `${sky()}${dot(66, 44, 16, 'sun')}${p('M0 112Q70 96 150 108T320 100V124H0Z', 'far')}${box(0, 118, 320, 82, 'water')}${l('M52 128H84M58 136H78M190 126H222M264 134H300', 'p2', 2)}
      ${p('M20 146Q40 134 78 133H262Q292 134 306 124L300 148Q296 158 280 160H52Q28 158 20 146Z', 'near')}${p('M132 134L138 108H150V98H178V110H196L202 134Z', 'near')}${l('M160 98V70M168 98V78M154 98V82M160 74H166', 'near', 2.5)}${l('M140 110H196M206 133V124M218 133V124M230 133V124M242 133V124M254 133V124M206 124H266L296 130M120 133V125M108 133V125M96 133V125M84 133V125M120 125H72', 'near', 1.5)}
      ${l('M84 118H112L122 116', 'near', 3)}${box(92, 118, 12, 15, 'near')}${dot(156, 118, 1.8, 'lamp')}${dot(164, 118, 1.8, 'lamp')}
      ${p('M0 158Q20 150 40 158T80 158T120 158T160 158T200 158T240 158T280 158T320 158V200H0Z', 'water')}${l('M36 172H86M132 182H196M226 170H282', 'p2', 2)}`,

    // ---- hanafuda ----
    // a Portuguese ship, seen from the shore of Japan
    carrack: () => {
      const s = (x, y, w, h) => p(`M${x - w * .45} ${y}H${x + w * .45}Q${x + w * .8} ${y + h * .55} ${x + w * .52} ${y + h}H${x - w * .52}Q${x - w * .22} ${y + h * .5} ${x - w * .45} ${y}Z`, 'snow', ` transform="translate(${2 * x} 0) scale(-1 1)"`);
      return `${sky()}${dot(270, 52, 17, 'sun')}${p('M0 116L40 98L84 110L136 96L190 112L240 104L320 118V136H0Z', 'far')}${box(0, 130, 320, 70, 'water')}
        ${l('M154 130V34M196 128V48M232 126V66M126 122L98 98', 'near', 3)}${s(152, 40, 40, 24)}${s(152, 68, 62, 44)}${s(196, 56, 34, 46)}${p('M222 104L252 70Q258 90 248 106Z', 'snow')}${l('M143 90H163M153 80V104', 'sun', 4)}${p('M154 34L136 39L154 44ZM196 48L182 52L196 56Z', 'sun')}
        ${p('M112 114L142 118L148 130H206L214 116L254 108Q256 140 238 154H140Q118 146 112 114Z', 'near')}${l('M122 130H248M130 142H242', 'far', 2)}${many(4, i => box(220 + i * 7, 117, 4, 5, 'snow'))}
        ${p('M0 156Q20 149 40 156T80 156T120 156T160 156T200 156T240 156T280 156T320 156V200H0Z', 'water')}${l('M150 172H196M226 184H280', 'p2', 2)}${p('M-4 200V150Q44 150 74 176L108 200Z', 'near')}${at(38, 160, 1.35, lake.river.pine(0, 0, 1))}`;
    },
    // a shop front in Kyoto, with a split curtain over the door
    kyoto: () => {
      const flower = (x, y) => `${many(5, i => `<ellipse cx="${x}" cy="${y - 4.500}" rx="3" ry="4" transform="rotate(${i * 72} ${x} ${y})" style="fill:var(--snow)"/>`)}${dot(x, y, 1.8, 'near')}`;
      return `${sky()}${dot(282, 32, 12, 'sun')}${p('M0 90L24 58H60V200H0ZM320 96L300 64H262V200H320Z', 'far')}${p('M34 66L56 34H264L286 66Z', 'near')}${l('M30 67H290', 'near', 6)}${many(16, i => l(`M${66 + i * 12.500} 38L${58 + i * 13.600} 62`, 'far', 1.2))}
        ${box(48, 70, 224, 34, 'snow')}${many(20, i => box(58 + i * 10.400, 76, 5, 22, 'near'))}${p('M36 118L48 102H272L284 118Z', 'near')}${box(48, 118, 224, 64, 'snow')}${box(122, 118, 76, 64, 'near')}
        ${many(4, i => p(`M${124 + i * 18.500} 119H${140.500 + i * 18.500}V${150 + i % 2 * 2}H${124 + i * 18.500}Z`, 'sun'))}${[132, 150.700, 169.200, 187.700].map(x => flower(x, 134).replace(/--snow/g, '--near').replace(/--near\)"\/>$/, '--sun)"/>')).join('')}
        ${[56, 206].map(x => `${box(x, 126, 58, 44, 'near')}${many(9, i => box(x + 4 + i * 6, 129, 2.500, 38, 'snow'))}`).join('')}${box(48, 172, 74, 4, 'near')}${box(198, 172, 74, 4, 'near')}${box(0, 182, 320, 18, 'far')}
        ${[110, 210].map(x => `${l(`M${x} 116V122`, 'near', 2)}<path d="M${x - 5} 122H${x + 5}Q${x + 11} 128 ${x + 11} 134T${x + 5} 146H${x - 5}Q${x - 11} 140 ${x - 11} 134T${x - 5} 122Z" style="fill:var(--lamp)"/>${l(`M${x - 5} 122H${x + 5}M${x - 5} 146H${x + 5}M${x - 9} 130H${x + 9}M${x - 9} 138H${x + 9}`, 'near', 1.5)}`).join('')}`;
    },
    // Diamond Head over the sea, with palms
    hawaii: () => {
      const palm = (x, y, h, k) => `${l(`M${x} ${y}Q${x + 22 * k} ${y - h * .45} ${x + 14 * k} ${y - h}`, 'near', 6)}${[-170, -135, -100, -50, -15, 20, 160].map(a => `<path d="M0 0Q22-20 52 4Q26-4 0 0Z" transform="translate(${x + 14 * k} ${y - h}) rotate(${a + 8}) scale(1 ${Math.abs(a) > 90 ? -1 : 1})" style="fill:var(--near)"/>`).join('')}${dot(x + 14 * k - 4, y - h + 4, 3.500, 'near')}${dot(x + 14 * k + 4, y - h + 5, 3.500, 'near')}`;
      return `${sky()}${dot(74, 62, 18, 'sun')}${p('M118 128Q150 110 172 92L186 82Q206 88 226 84L252 74L276 56L290 60Q306 88 330 104V130H118Z', 'far')}${l('M196 92L186 116M220 92L214 118M246 84L244 114M270 70L272 108M286 74L296 106', 'near', 1.5)}${box(0, 126, 320, 74, 'water')}
        ${l('M54 136H94M62 144H86M150 138H190M226 148H272M116 156H150', 'p2', 2)}${p('M120 164Q170 158 214 166T320 158V170Q250 182 196 176T120 164Z', 'snow')}${p('M0 200V176Q90 156 180 172T320 166V200Z', 'near')}${palm(104, 178, 62, 1)}${palm(34, 182, 122, 1)}`;
    },

    // ---- go ----
    // a book of the time: slips of bamboo tied side by side
    slips: () => {
      const marks = (x, seed) => l(many(9, i => { const y = 48 + i * 11, k = (i * 5 + seed * 3) % 4; return k === 0 ? `M${x - 3} ${y}H${x + 3}M${x} ${y - 3}V${y + 3}` : k === 1 ? `M${x - 3} ${y - 2}H${x + 3}M${x - 2} ${y + 2}H${x + 3}` : k === 2 ? `M${x} ${y - 3}L${x - 3} ${y + 3}M${x} ${y - 1}L${x + 3} ${y + 3}` : `M${x - 3} ${y - 3}V${y + 2}H${x + 3}V${y - 3}`; }), 'near', 1.4);
      return `${room()}${box(0, 164, 320, 36, 'far')}${many(17, i => { const x = 40 + i * 13; return `<rect x="${x}" y="${32 + (i % 3) * .8}" width="11.500" height="122" rx="1.500" style="fill:var(--snow)"/>${i % 5 === 4 ? '' : marks(x + 5.700, i)}`; })}
        ${[56, 130].map(y => many(17, i => l(`M${39 + i * 13} ${y - 3}L${53 + i * 13} ${y + 3}M${39 + i * 13} ${y + 3}L${53 + i * 13} ${y - 3}`, 'sun', 1.4))).join('')}${many(3, i => `<rect x="${264 + i * 4}" y="${30 - i}" width="13" height="126" rx="6" style="fill:var(--${i % 2 ? 'p2' : 'snow'})"/>`)}${l('M262 56H288M262 130H288', 'sun', 3)}
        ${[[60, 180, 'snow'], [84, 184, 'near'], [106, 178, 'snow'], [214, 182, 'near'], [238, 178, 'snow']].map(([x, y, c]) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="5.500" style="fill:var(--${c})"/>`).join('')}`;
    },
    // the axe left against a pine, its handle broken with age, and the board on a rock
    axe: () => `${sky()}${dot(236, 48, 17, 'sun')}${lake.river.peak(150, 60, 62, 96, 'far')}${lake.river.peak(150, 150, 56, 66, 'far')}${lake.river.peak(150, 290, 60, 88, 'far')}${p('M0 144Q80 132 170 140T320 130V200H0Z', 'near')}
      ${p('M150 176L164 146Q170 138 186 138H262Q278 140 284 152L294 180Z', 'far')}${p('M182 128H266L278 140H170Z', 'snow')}${p('M170 140H278V146H170Z', 'p1')}${l('M194 128L186 140M208 128L203 140M224 128V140M240 128L245 140M254 128L262 140M178 132H270M174 136H274', 'near', 1.1)}${[[203, 131, 'near'], [224, 134, 'near'], [243, 131, 'near'], [210, 135.500, 'near'], [254, 135, 'near']].map(([x, y, c]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="2.4" style="fill:var(--${c})"/>`).join('')}${[[214, 131], [234, 135.500], [250, 131.500]].map(([x, y]) => `<ellipse cx="${x}" cy="${y - .6}" rx="5" ry="2.400" stroke-width="1" style="fill:var(--snow);stroke:var(--near)"/>`).join('')}
      ${p('M20 190Q36 120 24 60Q16 24 30-4H56Q46 30 54 70Q64 130 70 190Z', 'near')}${p('M46 62Q84 40 104 46T140 34Q138 50 112 52T50 78ZM30 34Q8 20-6 26V38Q12 34 28 50Z', 'near')}${[[116, 34, 34], [92, 22, 30], [140, 24, 26], [6, 18, 24]].map(([x, y, w]) => p(`M${x - w} ${y}Q${x - w * .8} ${y - 18} ${x - w * .2} ${y - 16}Q${x + w * .3} ${y - 26} ${x + w * .7} ${y - 12}Q${x + w} ${y - 10} ${x + w} ${y}Z`, 'near')).join('')}
      ${at(112, 184, 1, `${l('M-10 0L-2-22', 'snow', 5)}${l('M2-32L16-74', 'snow', 5)}${p('M-5-20L-3-28L0-21L4-26L2-18ZM-2-30L2-38L6-29L3-34Z', 'snow')}${l('M-22 2L-16-2M-2 3L6 0M14-4L20-3', 'snow', 3)}`)}${at(130, 106, 1, p('M-10-8L6-3L22-14Q34 0 28 18L4 8L-13 3Z', 'snow'))}${p('M0 200V188Q80 178 160 186T320 180V200Z', 'far')}`,
    // the castle at Edo, above its moat
    edo: () => {
      const roof = (y, w, h) => p(`M${160 - w - 12} ${y}Q${160 - w + 2} ${y - 3} ${160 - w + 8} ${y - h}H${160 + w - 8}Q${160 + w - 2} ${y - 3} ${160 + w + 12} ${y}L${160 + w + 9} ${y + 4}H${160 - w - 9}Z`, 'near');
      const floor = (y, w, h, n) => `${box(160 - w, y, w * 2, h, 'snow')}${many(n, i => `<rect class="lk-lamp" x="${n1(160 - w + (i + .5) * 2 * w / n - 3)}" y="${y + h * .35}" width="6" height="${h * .4}" style="fill:var(--far)"/>`)}`;
      return `${sky()}${dot(262, 48, 17, 'sun')}${p('M0 132L40 110L88 122L120 104L200 120L252 98L320 118V146H0Z', 'far')}
        ${floor(94, 48, 26, 6)}${floor(68, 38, 22, 5)}${floor(46, 28, 18, 4)}${floor(28, 18, 14, 3)}${roof(94, 48, 12)}${roof(70, 38, 11)}${roof(48, 28, 10)}${roof(28, 20, 12)}${p('M146 94L160 80L174 94ZM150 48L160 38L170 48Z', 'near')}${l('M142 16Q138 12 140 8M178 16Q182 12 180 8', 'near', 3)}
        ${p('M86 162Q104 146 106 120H214Q216 146 234 162Z', 'far')}${l('M108 132H138M150 130H178M190 134H212M104 144H124M136 142H166M178 146H214M96 154H132M146 154H186M200 156H224M138 132V142M166 142V154M190 134V146M124 144V154', 'near', 1.4)}
        ${box(0, 160, 320, 40, 'water')}${p('M0 164V146Q40 140 92 158V164ZM320 164V142Q276 140 230 158V164Z', 'near')}${at(48, 150, .9, lake.river.pine(0, 0, 1))}${at(282, 150, 1, lake.river.pine(0, 0, 1))}${l('M112 174H154M176 182H226M40 180H82M254 176H294', 'p2', 2)}`;
    },

    // ---- durak ----
    // the table by the window, with birches outside
    window: () => `${room()}<svg x="84" y="12" width="152" height="112" viewBox="0 0 152 112">${sky()}${dot(112, 34, 12, 'sun')}${p('M0 84Q40 68 84 78T152 70V112H0Z', 'far')}${p('M0 100Q60 86 152 96V112H0Z', 'snow')}${[[24, 104, 104, 6, 9], [44, 100, 100, -4, 7], [136, 102, 104, -5, 8]].map(a => lake.grove.birch(...a)).join('')}</svg>
      ${l('M84 12H236V124H84ZM160 12V124M84 62H236', 'snow', 5)}${l('M74 127H246', 'snow', 7)}${p('M52 4H100Q98 60 66 98Q60 124 64 158H50ZM268 4H220Q222 60 254 98Q260 124 256 158H270Z', 'far')}${l('M64 100L76 92M256 100L244 92', 'sun', 4)}
      ${box(0, 180, 320, 20, 'far')}${[1, -1].map(k => at(k > 0 ? 62 : 258, 182, `${k} 1`, `${l('M-12-76Q-8-40-8-30V0M-8-30H20V0', 'snow', 5)}${p('M-18-76Q-10-86-2-76L-3-36H-13Z', 'snow')}`)).join('')}
      ${p('M88 146H232V153H88ZM150 153H170L166 174L182 182H138L154 174Z', 'snow')}
      ${[[122, -16], [130, -4], [138, 8]].map(([x, r]) => `<rect x="${x - 7}" y="124" width="14" height="21" rx="1.500" stroke-width="1.2" transform="rotate(${r} ${x} 146)" style="fill:var(--p2);stroke:var(--near)"/>`).join('')}${box(156, 139, 22, 7, 'p1')}${l('M156 141.500H178M156 144H178', 'near', 1)}
      ${`<circle cx="198" cy="140" r="5" fill="none" stroke-width="2" style="stroke:var(--sun)"/><circle cx="212" cy="140" r="5" fill="none" stroke-width="2" style="stroke:var(--sun)"/>`}${l('M203 139Q205 137 207 139M193 139L188 143M217 139L222 143', 'sun', 1.8)}`,
    // a table under the trees between the blocks
    yard: () => {
      const block = (x, y, w, h, c, o) => `${box(x, y, w, h, c)}${many(Math.floor(w / 13) * Math.floor(h / 15), i => { const m = Math.floor(w / 13), a = x + 5 + i % m * 13, b = y + 7 + Math.floor(i / m) * 15; return `<rect ${(i * 7 + x) % 5 < 2 ? 'class="lk-lamp"' : ''} x="${a}" y="${b}" width="6" height="7" style="fill:var(--${o})"/>`; })}`;
      return `${sky()}${dot(170, 42, 15, 'sun')}${block(0, 46, 96, 106, 'far', 'near')}${block(214, 30, 106, 122, 'far', 'near')}${block(118, 86, 78, 66, 'far', 'near')}${p('M0 150Q80 142 160 146T320 142V200H0Z', 'near')}${p('M40 200Q120 172 160 172T290 200Z', 'far')}
        ${[[34, 182, 172, 10, 13], [62, 176, 168, -6, 10], [290, 180, 176, -12, 13]].map(a => lake.grove.birch(...a)).join('')}${[[44, 14, 66, 34, 9, 12], [56, 10, -56, 40, 8, 11], [280, 10, -70, 36, 9, 12], [280, 22, 44, 44, 7, 11]].map(a => lake.grove.leaves(...a)).join('')}
        ${l('M104 176H146M174 176H222M112 176V188M140 176V188M182 176V188M214 176V188', 'snow', 4)}${p('M112 150H212L218 157H106Z', 'snow')}${l('M126 158L120 182M198 158L204 182', 'snow', 4)}
        ${[[136, -14], [143, -2], [150, 10]].map(([x, r]) => `<rect x="${x - 5}" y="134" width="10" height="15" rx="1" stroke-width="1" transform="rotate(${r} ${x} 150)" style="fill:var(--p2);stroke:var(--near)"/>`).join('')}${l('M172 152H182M174 154.500H185M190 151.500H199', 'near', 1.8)}`;
    },
  };
  // each is of one place at one time, whatever the season is now
  const draw = name => { const { snowy, sides } = lake; Object.assign(lake, { snowy: false, sides: false }); try { return `<svg class="lk-scene" viewBox="0 0 320 200" aria-hidden="true">${ALL[name]()}</svg>`; } finally { Object.assign(lake, { snowy, sides }); } };
  return { draw, names: Object.keys(ALL) };
})();

if (typeof module !== 'undefined') module.exports = scenes;
