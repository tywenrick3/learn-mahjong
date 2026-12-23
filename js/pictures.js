// pictures.js — the round pictures people choose for themselves, drawn like the site's
// icons. The key is what is stored; never change one that is in use.

const pictures = (() => {
  const DARK = '#22304a', PAPER = '#fbf5e6', SUN = '#f0835a', GOLD = '#ffe0a0';
  const p = (d, c) => `<path d="${d}" fill="${c}"/>`, dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const line = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const turned = (n, each, at = '') => Array.from({ length: n }, (_, i) => `<g transform="${at} rotate(${i * 360 / n})">${each}</g>`).join('');
  const ALL = {
    boat: ['A junk', '#4f8f98', p('M0 46H64V64H0Z', '#a9d2d2') + p('M33 11Q53 21 50 41L33 43Z', PAPER) + p('M29 16Q14 28 15 40L29 42Z', PAPER) + line('M33 22L46 30M33 32L49 36M29 26L19 33', '#4f8f98', 2.4) + p('M9 45H55L48 54H16Z', DARK)],
    peak: ['A mountain', '#8fc0cf', dot(47, 17, 6, PAPER) + p('M4 47L30 14L60 47Z', '#3f6f70') + p('M30 14L41 26L35 25L30 31L25 25L20.500 26Z', PAPER) + p('M0 46H64V64H0Z', '#5f9ba2') + p('M14 47H48L30 60Z', '#4a8389')],
    light: ['A lighthouse', '#f3cfae', p('M0 48H64V64H0Z', '#6f9fae') + p('M12 50Q22 40 34 40T58 50Z', '#5e7590') + p('M27 42L29 18H37L39 42Z', PAPER) + p('M28.300 26H37.700L38.200 32H27.800ZM28 13H38V18H28Z', DARK) + p('M27 13L33 7L39 13Z', DARK) + p('M28 14L4 8V20ZM38 14L60 8V20Z', GOLD)],
    moon: ['The moon', '#2b3a63', dot(36, 25, 13, GOLD) + p('M-2 44Q14 30 32 40T66 38V52H-2Z', '#4b6190') + p('M0 48H64V64H0Z', '#1b2747') + line('M28 53H44M31 58H41', GOLD, 2) + dot(12, 16, 1.4, PAPER) + dot(19, 27, 1.1, PAPER) + dot(55, 12, 1.2, PAPER)],
    pavilion: ['A pavilion', '#f3d3b3', p('M0 50H64V64H0Z', '#7fa9b3') + dot(49, 17, 6, SUN) + p('M32 10L35 17H29Z', DARK) + p('M8 32Q24 29 28 16H36Q40 29 56 32L53 36H11Z', DARK) + p('M17 36H47V49H17Z', PAPER) + p('M17 36H21V49H17ZM43 36H47V49H43ZM28 40H36V49H28ZM10 48H54V53H10Z', DARK)],
    castle: ['A castle', '#6d6a94', dot(48, 18, 6, GOLD) + p('M14 30H18V33H22V30H26V24L32 14L38 24V34H40L45 27L50 34V50H14Z', PAPER) + p('M29 40H35V50H29Z', '#6d6a94') + p('M-2 64V50Q30 45 66 50V64Z', '#454369')],
    birch: ['Birches', '#5f8f86', p('M0 48Q30 42 64 48V64H0Z', '#38605c') + p('M18 6H24L25 52H17ZM39 10H44L45 52H38Z', PAPER) + line('M18 16H21M22 25H24.500M18 36H21M39 20H41M42 30H44.500M39 41H41.500', DARK, 2) + p('M24 12Q34 8 36 16Q28 20 24 12ZM39 15Q30 18 30 27Q38 25 39 15ZM45 13Q55 10 56 18Q48 22 45 13ZM18 20Q8 20 8 29Q17 29 18 20Z', '#e2b04a')],
    blossom: ['Plum blossom', '#a9d2cb', line('M-2 58Q22 46 32 32Q42 20 66 14', DARK, 4) + turned(5, `<ellipse cy="-10" rx="7" ry="8.500" fill="${SUN}"/>`, 'translate(32 32)') + dot(32, 32, 5, GOLD) + turned(5, line('M0-5V-9', DARK, 1.3), 'translate(32 32)') + dot(53, 19, 4, SUN) + dot(12, 52, 3.400, SUN)],
    maple: ['A maple leaf', '#f0cf9c', p('M32 8L37 19L45 14L44 25L56 24L49 33L55 39L43 41L42 47L33 42.500V56H31V42.500L22 47L21 41L9 39L15 33L8 24L20 25L19 14L27 19Z', '#d2562f') + line('M32 42V20M32 40L18 28M32 40L46 28', '#f0cf9c', 1.500)],
    crane: ['A crane', '#a9c4cf', dot(44, 20, 9, SUN) + p('M0 52H64V64H0Z', '#6f9fae') + line('M30 40V56M35 40V56', DARK, 2) + p('M16 38Q24 24 40 30Q46 34 40 40Q28 46 16 38Z', PAPER) + p('M18 32Q8 34 7 43Q17 45 25 40Z', DARK) + line('M39 33Q48 28 43 20Q41 15 45 13', PAPER, 4) + p('M45 11L55 14L45 15.500Z', DARK) + dot(44.500, 11.500, 2.200, '#d2562f')],
    lantern: ['A lantern', '#22304a', line('M32 0V12', PAPER, 1.6) + p('M25 11H39V15H25ZM25 45H39V49H25Z', PAPER) + p('M25 15H39Q49 22 49 30T39 45H25Q15 38 15 30T25 15Z', '#f3c26b') + line('M17 24H47M15 31H49M17 38H47', '#d99a45', 1.6) + line('M32 49V57', SUN, 2.6)],
    fish: ['A carp', '#4a8389', line('M6 18Q14 13 22 18T38 18M34 52Q42 47 50 52T64 51', '#79aeb1', 2) + p('M12 34Q24 20 42 28Q50 31 52 36Q40 46 26 43Q17 41 12 34Z', PAPER) + p('M15 35L4 26Q3 34 6 43Z', PAPER) + p('M24 26Q32 22 38 26.500Q34 34 27 33ZM17 32Q22 30 22 36Q20 40 15 36Z', SUN) + p('M30 43Q30 50 24 51Q24 46 26 42.500Z', PAPER) + dot(46, 34, 1.6, DARK)],
  };
  const has = key => Object.hasOwn(ALL, key);
  // A round picture; someone without one gets the boat
  const draw = key => { const [, back, inner] = ALL[has(key) ? key : 'boat']; return `<svg class="pic" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="${back}"/>${inner}</svg>`; };
  return { draw, has, keys: Object.keys(ALL), name: key => ALL[key][0] };
})();

if (typeof module !== 'undefined') module.exports = pictures;
