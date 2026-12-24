// yaku.js — what a full riichi hand scores: its patterns (yaku), han, fu, and who pays.
// The rules are the European rule book's (2025), plus red fives. It knows nothing about the
// table or the screen. Tiles are numbers in here: 0-8 Characters, 9-17 Dots, 18-26 Bamboo,
// 27-30 winds E S W N, 31-33 dragons R G W. Ids (m1, wE, and m0 for a red five) go in and out.

const yaku = (() => {
  const IDS = [...'mps'].flatMap(s => [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => s + n)).concat(['wE', 'wS', 'wW', 'wN', 'dR', 'dG', 'dW']);
  const AT = Object.fromEntries(IDS.map((t, i) => [t, i]));
  AT.m0 = AT.m5; AT.p0 = AT.p5; AT.s0 = AT.s5;
  const at = id => AT[id], isRed = id => id[1] === '0';
  const counts = tiles => { const c = new Array(34).fill(0); for (const t of tiles) c[at(t)]++; return c; };
  const honour = t => t > 26, end = t => t > 26 || t % 9 === 0 || t % 9 === 8, suit = t => Math.floor(t / 9);
  const GREEN = [19, 20, 21, 23, 25, 32];

  // Patterns: name, the Japanese, and the han for a closed hand and an open one (0: closed hands only)
  const LIST = {
    riichi: ['Riichi', 'riichi', 1, 0],
    double: ['Riichi on your first turn', 'double riichi', 2, 0],
    ippatsu: ['Won within a turn of riichi', 'ippatsu', 1, 0],
    tsumo: ['Closed hand, own draw', 'menzen tsumo', 1, 0],
    simples: ['All simples', 'tanyao', 1, 1],
    pinfu: ['All sequences', 'pinfu', 1, 0],
    twin: ['Twin sequences', 'iipeikou', 1, 0],
    dR: ['Set of Red Dragons', 'yakuhai', 1, 1],
    dG: ['Set of Green Dragons', 'yakuhai', 1, 1],
    dW: ['Set of White Dragons', 'yakuhai', 1, 1],
    seat: ['Set of your own wind', 'yakuhai', 1, 1],
    round: ['Set of the round’s wind', 'yakuhai', 1, 1],
    kanDraw: ['Won on the tile after a kan', 'rinshan kaihou', 1, 1],
    rob: ['Robbed a kan', 'chankan', 1, 1],
    lastDraw: ['Won on the last tile', 'haitei', 1, 1],
    lastDiscard: ['Won on the last discard', 'houtei', 1, 1],
    pairs: ['Seven pairs', 'chiitoitsu', 2, 0],
    three: ['Same sequence in three suits', 'sanshoku doujun', 2, 1],
    straight: ['1 to 9 in one suit', 'ittsuu', 2, 1],
    outside: ['A 1, 9, wind or dragon in every set', 'chanta', 2, 1],
    threeSame: ['Same triplet in three suits', 'sanshoku doukou', 2, 2],
    threeClosed: ['Three closed triplets', 'sanankou', 2, 2],
    threeKans: ['Three kans', 'sankantsu', 2, 2],
    triplets: ['All triplets', 'toitoi', 2, 2],
    littleDragons: ['Little three dragons', 'shousangen', 2, 2],
    ends: ['Only 1s, 9s, winds and dragons', 'honroutou', 2, 2],
    twoTwins: ['Two pairs of twin sequences', 'ryanpeikou', 3, 0],
    half: ['One suit with winds and dragons', 'honitsu', 3, 2],
    outsideAll: ['A 1 or 9 in every set', 'junchan', 3, 2],
    full: ['One suit only', 'chinitsu', 6, 5],
    // the limit hands (yakuman)
    orphans: ['Thirteen orphans', 'kokushi musou', 13, 0],
    gates: ['Nine gates', 'chuuren poutou', 13, 0],
    heaven: ['Won with the tiles dealt', 'tenhou', 13, 0],
    earth: ['Won on your first draw', 'chiihou', 13, 0],
    fourClosed: ['Four closed triplets', 'suuankou', 13, 0],
    fourKans: ['Four kans', 'suukantsu', 13, 13],
    green: ['All green', 'ryuuiisou', 13, 13],
    allEnds: ['Only 1s and 9s', 'chinroutou', 13, 13],
    honours: ['Only winds and dragons', 'tsuuiisou', 13, 13],
    bigDragons: ['Big three dragons', 'daisangen', 13, 13],
    littleWinds: ['Little four winds', 'shousuushii', 13, 13],
    bigWinds: ['Big four winds', 'daisuushii', 13, 13],
  };

  // ---- shapes ----
  // Every way of splitting tiles into `need` sets and a pair: [{ pair, sets: [{ t, run }] }]
  function splits(c, need) {
    const out = [], sets = [];
    const walk = (i, pair) => {
      while (i < 34 && !c[i]) i++;
      if (i === 34) { if (pair >= 0 && sets.length === need) out.push({ pair, sets: sets.slice() }); return; }
      if (c[i] > 2) { c[i] -= 3; sets.push({ t: i, run: false }); walk(i, pair); sets.pop(); c[i] += 3; }
      if (c[i] > 1 && pair < 0) { c[i] -= 2; walk(i, i); c[i] += 2; }
      if (i < 27 && i % 9 < 7 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; sets.push({ t: i, run: true }); walk(i, pair); sets.pop(); c[i]++; c[i + 1]++; c[i + 2]++; }
    };
    walk(0, -1);
    return out;
  }
  const sevenPairs = c => { let n = 0; for (const x of c) if (x === 2) n++; else if (x) return false; return n === 7; };
  const orphans = c => { let n = 0; for (let t = 0; t < 34; t++) { if (end(t) ? !c[t] : c[t]) return false; n += c[t]; } return n === 14; };
  const total = c => { let n = 0; for (let t = 0; t < 34; t++) n += c[t]; return n; };
  // Four sets and a pair, or one of the two special shapes
  function whole(c) {
    const n = total(c);
    if (n % 3 !== 2) return false;
    const walk = (i, pair) => {
      while (i < 34 && !c[i]) i++;
      if (i === 34) return pair;
      let ok = false;
      if (c[i] > 2) { c[i] -= 3; ok = walk(i, pair); c[i] += 3; }
      if (!ok && c[i] > 1 && !pair) { c[i] -= 2; ok = walk(i, true); c[i] += 2; }
      if (!ok && i < 27 && i % 9 < 7 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; ok = walk(i, pair); c[i]++; c[i + 1]++; c[i + 2]++; }
      return ok;
    };
    return walk(0, false) || (n === 14 && (sevenPairs(c) || orphans(c)));
  }

  // The tiles (numbers) that would complete these. A fifth copy of a tile you hold four of doesn't count
  function waits(hand, melds = []) {
    const c = counts(hand), held = counts(hand.concat(...melds.map(m => m.tiles))), out = [];
    if (hand.length % 3 !== 1) return out;
    for (let t = 0; t < 34; t++) {
      if (held[t] > 3) continue;
      if (hand.length < 13 && !near(c, t)) continue;
      c[t]++;
      if (whole(c)) out.push(t);
      c[t]--;
    }
    return out;
  }
  // some tile beside it, or a match: the only draws worth trying
  const near = (c, t) => c[t] || (t < 27 && ((t % 9 > 0 && c[t - 1]) || (t % 9 < 8 && c[t + 1])));

  // ---- one way of reading a finished hand ----
  // sets: [{ t, run, kan, open }], of which at most one was finished by the winning tile. wait: how
  function read(w, pair, sets, wait) {
    const got = new Set(), closed = w.closed, runs = sets.filter(s => s.run), same = sets.filter(s => !s.run);
    const tiles = [pair, ...sets.flatMap(s => s.run ? [s.t, s.t + 1, s.t + 2] : [s.t])], has = t => same.some(s => s.t === t);
    const shut = same.filter(s => !s.open).length, kans = same.filter(s => s.kan).length;
    const suits = new Set(tiles.filter(t => !honour(t)).map(suit)), honours = tiles.some(honour);

    const dragons = [31, 32, 33].filter(has).length, winds = [27, 28, 29, 30].filter(has).length;
    if (dragons === 3) got.add('bigDragons');
    if (winds === 4) got.add('bigWinds');
    if (winds === 3 && pair > 26 && pair < 31) got.add('littleWinds');
    if (shut === 4) got.add('fourClosed');
    if (kans === 4) got.add('fourKans');
    if (!suits.size) got.add('honours');
    if (tiles.every(t => GREEN.includes(t))) got.add('green');
    if (!runs.length && !honours && tiles.every(end)) got.add('allEnds');
    if (closed && !w.melds && suits.size === 1 && !honours) { // 1112345678999 and one more
      const base = Math.min(...tiles) - Math.min(...tiles) % 9;
      if (w.c.slice(base, base + 9).every((n, i) => n >= (i % 8 ? 1 : 3))) got.add('gates');
    }
    if (w.first && !w.melds) got.add(w.seat === 27 ? 'heaven' : 'earth');
    if (got.size) return result(w, got, null);

    if (runs.length === 4 && closed && pair < 31 && pair !== w.seat && pair !== w.round && wait === 'open') got.add('pinfu');
    const kinds = {};
    for (const s of runs) kinds[s.t] = (kinds[s.t] || 0) + 1;
    const twins = Object.values(kinds).reduce((n, k) => n + Math.floor(k / 2), 0);
    if (closed && twins) got.add(twins > 1 ? 'twoTwins' : 'twin');
    if (!tiles.some(end)) got.add('simples');
    for (const [t, id] of [[31, 'dR'], [32, 'dG'], [33, 'dW'], [w.seat, 'seat'], [w.round, 'round']]) if (has(t)) got.add(id);
    const run = t => runs.some(s => s.t === t);
    for (let n = 0; n < 9; n++) {
      if (n < 7 && run(n) && run(n + 9) && run(n + 18)) got.add('three');
      if (has(n) && has(n + 9) && has(n + 18)) got.add('threeSame');
    }
    for (const s of [0, 9, 18]) if (run(s) && run(s + 3) && run(s + 6)) got.add('straight');
    if (shut === 3) got.add('threeClosed');
    if (kans === 3) got.add('threeKans');
    if (same.length === 4) got.add('triplets');
    if (dragons === 2 && pair > 30) got.add('littleDragons');
    if (tiles.every(end) && !runs.length) got.add('ends');
    else if (end(pair) && sets.every(s => s.run ? s.t % 9 === 0 || s.t % 9 === 6 : end(s.t))) got.add(honours ? 'outside' : 'outsideAll');
    if (suits.size === 1) got.add(honours ? 'half' : 'full');

    const fu = [];
    const flat = got.has('pinfu');
    if (closed && !w.tsumo) fu.push(['Closed hand, won on a discard', 10]);
    if (w.tsumo && !flat) fu.push(['Drew the winning tile', 2]);
    for (const s of same) fu.push([`${s.open ? 'Open' : 'Closed'} ${s.kan ? 'kan' : 'triplet'} of ${end(s.t) ? '1s, 9s, winds or dragons' : '2s to 8s'}`, (s.open ? 2 : 4) * (s.kan ? 4 : 1) * (end(s.t) ? 2 : 1)]);
    if (pair > 30 || pair === w.seat || pair === w.round) fu.push([pair > 30 ? 'Pair of dragons' : 'Pair of a scoring wind', 2]);
    if (wait !== 'open' && wait !== 'triplet') fu.push([{ pair: 'Waited for the pair', middle: 'Waited for the middle of a sequence', edge: 'Waited for the end of a sequence' }[wait], 2]);
    if (!fu.length && !closed) fu.push(['Open hand with nothing else to count', 2]);
    return result(w, got, [['Any finished hand', 20], ...fu]);
  }

  // Add what doesn't depend on the shape, then the dora, and price it. Null if there is no pattern
  function result(w, got, fuList) {
    const top = [...got].some(id => LIST[id][2] === 13);
    if (!top) {
      if (w.riichi) got.add(w.riichi > 1 ? 'double' : 'riichi');
      if (w.riichi && w.ippatsu) got.add('ippatsu');
      if (w.closed && w.tsumo) got.add('tsumo');
      if (w.afterKan && w.tsumo) got.add('kanDraw');
      else if (w.last) got.add(w.tsumo ? 'lastDraw' : 'lastDiscard');
      if (w.robbed) got.add('rob');
    }
    const list = Object.keys(LIST).filter(id => got.has(id)).map(id => ({ id, name: LIST[id][0], ja: LIST[id][1], han: LIST[id][w.closed ? 2 : 3] })).filter(y => y.han);
    if (!list.length) return null;
    if (top) return { yaku: list, bonus: [], han: 0, fu: 0, fuList: [], limit: 'yakuman', base: 8000 };
    const bonus = [['Dora', 'dora', w.dora], ['Hidden dora', 'ura dora', w.riichi ? w.ura : 0], ['Red fives', 'aka dora', w.reds]].filter(b => b[2]).map(([name, ja, han]) => ({ name, ja, han }));
    const han = [...list, ...bonus].reduce((n, y) => n + y.han, 0), sum = fuList.reduce((n, f) => n + f[1], 0), fu = sum === 25 ? 25 : Math.ceil(sum / 10) * 10;
    return { yaku: list, bonus, han, fu, fuList, ...price(han, fu) };
  }

  const LIMITS = [[11, 'sanbaiman', 6000], [8, 'baiman', 4000], [6, 'haneman', 3000], [5, 'mangan', 2000]];
  function price(han, fu) {
    const over = LIMITS.find(l => han >= l[0]);
    if (over) return { limit: over[1], base: over[2] };
    const base = fu * 2 ** (han + 2);
    return base > 1900 ? { limit: 'mangan', base: 2000 } : { limit: '', base };
  }

  // ---- the whole hand ----
  // win: { hand: your own tiles with the winning one, melds: [{ type: 'chi'|'pon'|'kan', tiles, closed }], tile,
  //   tsumo, seat: 'E', round: 'E', riichi: 0 | 1 | 2 (double), ippatsu, afterKan, robbed, last (no tiles left),
  //   first (an untouched first turn), dora: [bonus tiles], ura: [bonus tiles] }
  // Returns the best way to count it: { yaku, bonus, han, fu, fuList, limit, base }, or null if it can't win
  function score(win) {
    const melds = win.melds || [], c = counts(win.hand), tile = at(win.tile), all = win.hand.concat(...melds.map(m => m.tiles)), every = counts(all);
    const w = { ...win, c, melds: melds.length, closed: melds.every(m => m.closed), seat: at(`w${win.seat}`), round: at(`w${win.round}`),
      dora: (win.dora || []).reduce((n, t) => n + every[at(t)], 0), ura: (win.ura || []).reduce((n, t) => n + every[at(t)], 0), reds: all.filter(isRed).length };
    const found = [];
    const called = melds.map(m => ({ t: Math.min(...m.tiles.map(at)), run: m.type === 'chi', kan: m.type === 'kan', open: !m.closed }));
    if (!melds.length && orphans(c)) found.push(result(w, new Set(w.first ? ['orphans', w.seat === 27 ? 'heaven' : 'earth'] : ['orphans']), null));
    if (!melds.length && sevenPairs(c)) found.push(pairsOf(w, c));
    for (const { pair, sets } of splits(c, 4 - melds.length)) {
      if (pair === tile) found.push(read(w, pair, [...sets, ...called], 'pair'));
      sets.forEach((s, i) => {
        if (s.run ? tile < s.t || tile > s.t + 2 || honour(tile) : tile !== s.t) return;
        const wait = !s.run ? 'triplet' : tile === s.t + 1 ? 'middle' : (tile === s.t && s.t % 9 === 6) || (tile === s.t + 2 && s.t % 9 === 0) ? 'edge' : 'open';
        // a triplet finished by somebody's discard counts as an open one
        found.push(read(w, pair, [...sets.map((x, j) => j === i && !s.run && !w.tsumo ? { ...x, open: true } : x), ...called], wait));
      });
    }
    return found.filter(Boolean).reduce((a, b) => !a || b.base > a.base || (b.base === a.base && (b.han > a.han || (b.han === a.han && b.fu > a.fu))) ? b : a, null);
  }
  function pairsOf(w, c) {
    const tiles = IDS.map((_, t) => t).filter(t => c[t]), suits = new Set(tiles.filter(t => !honour(t)).map(suit)), honours = tiles.some(honour);
    if (!suits.size) return result(w, new Set(['honours']), null);
    if (w.first) return result(w, new Set([w.seat === 27 ? 'heaven' : 'earth']), null);
    const got = new Set(['pairs']);
    if (!tiles.some(end)) got.add('simples');
    if (tiles.every(end)) got.add('ends');
    if (suits.size === 1) got.add(honours ? 'half' : 'full');
    return result(w, got, [['Seven pairs always count', 25]]);
  }

  // ---- who pays ----
  const up = n => Math.ceil(n / 100) * 100;
  // What each seat gains or loses, without riichi sticks: [n, n, n, n]. from: who discarded, or null for an own draw.
  // liable: who must pay for a limit hand because they fed its last set, or null
  function pay({ base, winner, dealer, from = null, repeats = 0, liable = null }) {
    const out = [0, 0, 0, 0], big = winner === dealer, whole = up(base * (big ? 6 : 4));
    const take = (i, n) => { out[i] -= n; out[winner] += n; };
    if (from !== null) {
      if (liable !== null && liable !== from) { take(liable, whole / 2); take(from, whole / 2 + 300 * repeats); }
      else take(from, whole + 300 * repeats);
    } else if (liable !== null) take(liable, whole + 300 * repeats);
    else for (let i = 0; i < 4; i++) if (i !== winner) take(i, up(base * (big || i === dealer ? 2 : 1)) + 100 * repeats);
    return out;
  }

  // The tile that is worth a han when this one is turned over: the next one round
  function doraOf(id) {
    const t = at(id);
    if (t < 27) return IDS[t - t % 9 + (t % 9 + 1) % 9];
    return IDS[t < 31 ? 27 + (t - 26) % 4 : 31 + (id === 'dW' ? 1 : id === 'dG' ? 0 : 2)]; // White, Green, Red, and back to White
  }

  return { IDS, at, isRed, counts, splits, whole, orphans, waits, score, price, pay, doraOf, LIST, end };
})();

if (typeof module !== 'undefined') module.exports = yaku;
