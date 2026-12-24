// scoring.js — the scoring list of full riichi: every pattern with an example, easiest first,
// and what a hand pays. It opens over the table and over the lessons, from any .sl-open button.
// Names and han come from yaku.js. mahjong/test/riichi-lessons.test.js scores every example.

const scoringList = (() => {
  // [patterns, what it is, an example as sets, and how its last tile came if that matters]
  const GROUPS = [
    { title: 'Start with these', items: [
      [['riichi'], 'Bet 1,000 points when your closed hand is one tile from winning.'],
      [['simples'], 'Only 2s to 8s.', 'm234 p345 p678 s444 s66'],
      [['dR', 'dG', 'dW'], 'Three Red, Green or White Dragons.', 'dGGG m234 p345 s678 p99'],
      [['seat', 'round'], 'Three of your own wind, or of the round’s wind. If it is both, it counts twice.', 'wEEE m234 p345 s678 p99'],
      [['tsumo'], 'Finish a hand with no calls by drawing the last tile yourself.'],
    ] },
    { title: '1 han', items: [
      [['pinfu'], 'Four sequences, and a pair that scores nothing. The last tile finishes two in a row that waited at both ends.', 'm234 p345 p678 s99 s567'],
      [['twin'], 'The same sequence twice, in one suit.', 'm234 m234 p678 s99 s555'],
    ] },
    { title: '2 han', items: [
      [['pairs'], 'Seven different pairs.', 'm22 m99 p55 p66 s11 s88 dGG'],
      [['triplets'], 'Four sets of three or four alike. The hand can have calls.', 'm333 p555 p888 s222 wNN', ['m333', 'p555']],
      [['threeClosed'], 'Three sets of three alike that you drew yourself.', 'm333 p555 s222 p678 wNN'],
      [['straight'], '1 to 9 in one suit, as three sequences.', 'm123 m456 m789 p66 s234'],
      [['three'], 'The same sequence in all three suits.', 'm234 p234 s234 p789 wNN'],
      [['outside'], 'Every set and the pair has a 1, a 9, a wind or a dragon.', 'm123 p789 s123 wWWW dRR'],
      [['threeSame'], 'The same triplet in all three suits.', 'm333 p333 s333 m678 p99', ['m333', 'p333']],
      [['littleDragons'], 'Two sets of dragons, and a pair of the third. The two sets count as well.', 'dRRR dGGG dWW m234 p678'],
      [['ends'], 'Only 1s, 9s, winds and dragons.', 'm111 p999 s999 wWWW dRR', ['m111', 'p999']],
      [['threeKans'], 'Three sets of four alike.', 'm2222 p5555 s1111 m678 p99', ['m2222', 'p5555', 's1111']],
    ] },
    { title: '3 han and more', items: [
      [['half'], 'One suit, with winds or dragons.', 'm234 m678 m111 wNN dRRR'],
      [['outsideAll'], 'Every set and the pair has a 1 or a 9.', 'm123 p789 s123 p111 m99'],
      [['twoTwins'], 'Two pairs of twin sequences.', 'm234 m234 p678 p678 s99'],
      [['full'], 'One suit and nothing else.', 'm234 m567 m789 m555 m11'],
    ] },
    { title: 'By luck', items: [
      [['ippatsu'], 'Win before your next discard after riichi, with no call in between.'],
      [['double'], 'Declare riichi with your first discard. It takes the place of ordinary riichi.'],
      [['lastDraw', 'lastDiscard'], 'Win on the very last tile, drawn or discarded.'],
      [['kanDraw'], 'Win on the tile you draw after a kan.'],
      [['rob'], 'Win on a tile that someone adds to their set of three to make a kan.'],
    ] },
    { title: 'Limit hands', text: 'Very rare, and the most a hand can pay (yakuman).', items: [
      [['orphans'], 'One of every 1, 9, wind and dragon, and a second of any of them.', 'm19 p19 s19 wESWN dRGW m1'],
      [['fourClosed'], 'Four sets of three alike, all drawn yourself.', 'm333 p555 p888 s222 wNN'],
      [['bigDragons'], 'Three sets of dragons.', 'dRRR dGGG dWWW m234 p99'],
      [['littleWinds', 'bigWinds'], 'Three sets of winds and a pair of the fourth, or four sets.', 'wEEE wSSS wWWW wNN m234'],
      [['honours'], 'Nothing but winds and dragons.', 'wEEE wSSS dRRR dGGG wNN', ['wEEE', 'wSSS']],
      [['allEnds'], 'Nothing but 1s and 9s.', 'm111 m999 p111 s999 p99', ['m111', 'm999']],
      [['green'], 'Only tiles drawn all in green: the 2, 3, 4, 6 and 8 of Bamboo, and the Green Dragon.', 's234 s234 s666 s88 dGGG'],
      [['gates'], '1112345678999 in one suit, and any one more of it.', 'm111 m234 m55 m678 m999'],
      [['fourKans'], 'Four sets of four alike.', 'm2222 p5555 s1111 s8888 p99', ['m2222', 'p5555', 's1111', 's8888']],
      [['heaven', 'earth'], 'Win with the tiles you are dealt as dealer, or on your first draw.'],
    ] },
  ];
  const tilesOf = s => s.split(' ').map(g => [...g.slice(1)].map(n => g[0] + n));

  // How much it is worth, closed and with calls
  function worth(ids) {
    const [, , shut, open] = yaku.LIST[ids[0]];
    if (shut === 13) return open ? 'limit' : 'limit, closed only';
    return !open ? `${shut} han, closed only` : open === shut ? `${shut} han` : `${shut} han, ${open} with calls`;
  }
  // Two in one line share their name where it is the same but for a word
  const NAMES = { 'dR dG dW': ['Set of dragons', 'yakuhai'], 'seat round': ['Set of a wind that counts', 'yakuhai'], 'lastDraw lastDiscard': ['Won on the last tile', 'haitei, houtei'],
    'littleWinds bigWinds': ['Four winds', 'shousuushii, daisuushii'], 'heaven earth': ['Won at once', 'tenhou, chiihou'] };
  const nameOf = ids => { const [name, ja] = NAMES[ids.join(' ')] || yaku.LIST[ids[0]]; return `${name}${name.toLowerCase() === ja ? '' : ` <i>${ja}</i>`}`; };
  const small = t => `<span class="sl-tile">${tileSVG(t)}</span>`;
  const show = s => `<div class="sl-hand" role="img" aria-label="${tilesOf(s).map(g => g.map(tileName).join(', ')).join('; ')}">${tilesOf(s).map(g => `<span>${g.map(small).join('')}</span>`).join('')}</div>`;

  // What a hand pays on a discard, worked out by the same code as in the game, with the usual 30 fu
  const pays = [1, 2, 3, 4, 5, 6, 8, 11, 13].map(han => {
    const { base } = han === 13 ? { base: 8000 } : yaku.price(han, 30), won = dealer => yaku.pay({ base, winner: 0, dealer, from: 1 })[0];
    return [{ 5: '5 (mangan)', 6: '6 or 7 (haneman)', 8: '8 to 10 (baiman)', 11: '11 or more (sanbaiman)', 13: 'Limit hand (yakuman)' }[han] || String(han), won(2), won(0)];
  });
  const num = n => n.toLocaleString('en');

  function html() {
    return `<div class="sl-top"><h2 tabindex="-1">Scoring list</h2><form method="dialog"><button class="lk-btn">Close</button></form></div>
      <div class="sl-page" tabindex="0" role="region" aria-label="Patterns"><p>A winning hand needs at least one of these. If it has several, add them up. “With calls” means you took a tile with chi, pon or kan.</p>
      ${GROUPS.map(g => `<section><h3>${g.title}</h3>${g.text ? `<p>${g.text}</p>` : ''}<ul>${g.items.map(([ids, what, hand]) => `<li><p class="sl-name"><strong>${nameOf(ids)}</strong> <span>${worth(ids)}</span></p><p>${what}</p>${hand ? show(hand) : ''}</li>`).join('')}</ul></section>`).join('')}
      <section><h3>Bonus tiles</h3><p>Each dora and each red five adds 1 han. They are not patterns, so a hand can’t win with them alone.</p></section>
      <section><h3>What a hand pays</h3><p>For a win on a discard. Below 5 han it can be more or less, because of the finer count (fu).</p>
        <table><thead><tr><th scope="col">Han</th><th scope="col">You</th><th scope="col">As dealer</th></tr></thead><tbody>${pays.map(([han, a, b]) => `<tr><th scope="row">${han}</th><td>${num(a)}</td><td>${num(b)}</td></tr>`).join('')}</tbody></table>
        <p>If you draw the last tile yourself, the other three share it. The dealer pays about half, or everyone pays the same if you are the dealer.</p></section></div>`;
  }
  function open() {
    const d = document.createElement('dialog');
    d.className = 'lk-ask lk-paper sl';
    d.setAttribute('aria-label', 'Scoring list');
    d.innerHTML = html();
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', e => { if (e.target === d) d.close(); }); // beside it
    document.body.append(d);
    d.showModal();
    d.querySelector('h2').focus({ preventScroll: true });
  }
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.sl-open')) open(); });
  return { open, GROUPS, tilesOf, pays, html };
})();
