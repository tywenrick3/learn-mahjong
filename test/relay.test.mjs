// The message relay's comings and goings. Run:  node test/relay.test.mjs
import { spawn, spawnSync } from 'node:child_process';
const port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}/api/rooms`;
const server = spawn('python3', [new URL('../server.py', import.meta.url).pathname, '--port', port], { stdio: 'ignore' });
const wait = ms => new Promise(r => setTimeout(r, ms));
let failures = 0;
const assert = (ok, msg) => { if (!ok) failures++; console.log(ok ? 'ok:' : 'FAIL:', msg); };
const key = c => c.repeat(28);
async function sit(room, k, more = '', from = '203.0.113.200', page = false) {
  const stop = new AbortController(), p = { stop, answers: true, peers: 0, got: [], since: 0 };
  const r = await fetch(`${base}/${room}/events?key=${k}${more}`, { signal: stop.signal, headers: { 'CF-Connecting-IP': from, ...(page && { Accept: 'text/event-stream' }) } });
  p.status = r.status;
  (async () => {
    let text = '';
    const d = new TextDecoder();
    for await (const part of r.body) {
      text += d.decode(part, { stream: true });
      const lines = text.split('\n\n');
      text = lines.pop();
      for (const l of lines.filter(l => l.startsWith('data: '))) {
        const m = JSON.parse(l.slice(6));
        if (m.no) p.no = m.no; else if (m.ping) { p.pings = (p.pings || 0) + 1; if (p.answers) fetch(`${base}/${room}/here?key=${k}&stream=${p.stream}`, { method: 'POST' }); } else if (m.you) { Object.assign(p, m); p.stream = m.stream; } else if (m.peers) { p.host = m.host; p.peers = m.peers.length; p.since = Date.now(); p.changes = (p.changes || 0) + 1; } else p.got.push(m.data);
      }
    }
    p.ended = true;
  })().catch(() => { p.ended = true; });
  await wait(150);
  return p;
}
const bye = (room, k, stream) => fetch(`${base}/${room}/leave?key=${k}&stream=${stream}`, { method: 'POST' });
for (let i = 0; i < 40; i++) { try { await fetch(`http://127.0.0.1:${port}/`); break; } catch { await wait(100); } }

await Promise.all([
  (async () => {
    const a = await sit('DDDDD', key('a')), b = await sit('DDDDD', key('b'));
    for (const [p, c] of [[a, 'a'], [b, 'b']]) { await bye('DDDDD', key(c), p.stream); p.stop.abort(); }
    await wait(2600);
    const b2 = await sit('DDDDD', key('b'), `&host=${a.you}`), a2 = await sit('DDDDD', key('a'));
    assert(b2.host === a.you && a2.host === a.you && b2.peers === 2, 'when everyone left, a guest back first leaves the table to its host');
    const c = await sit('EEEEE', key('c'), '&host=nonsense');
    assert(c.host === c.you, 'a host that is not an id is ignored');
    const d = await sit('DDDDD', key('d'), `&host=${'0'.repeat(16)}`);
    assert(d.host === a.you, 'nobody can change the host of a table in use');
  })(),
  (async () => {
    const a = await sit('AAAAA', key('a')), b = await sit('AAAAA', key('b')), t = Date.now();
    await bye('AAAAA', key('b'), b.stream); b.stop.abort();
    await wait(3000);
    assert(a.peers === 1 && a.since - t < 2800, 'someone who says goodbye is gone in about two seconds');
  })(),
  (async () => {
    const a = await sit('BBBBB', key('a')), b = await sit('BBBBB', key('b')), n = a.changes;
    await bye('BBBBB', key('b'), b.stream); b.stop.abort();
    const again = await sit('BBBBB', key('b'));
    await wait(3000);
    assert(a.peers === 2 && a.changes === n && !again.ended, 'a reload is not seen by the others');
    await bye('BBBBB', key('b'), b.stream);
    await wait(2600);
    assert(a.peers === 2 && !again.ended, 'a late goodbye from before the reload does nothing');
    await bye('BBBBB', key('c'), again.stream);
    await wait(2600);
    assert(a.peers === 2, 'nobody can say goodbye for someone else');
  })(),
  (async () => {
    const a = await sit('CCCCC', key('a')), b = await sit('CCCCC', key('b')), t = Date.now();
    b.stop.abort();
    while (a.peers === 2 && Date.now() - t < 20000) await wait(100);
    assert(a.peers === 1 && Date.now() - t < 12000, `a lost connection is noticed (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  })(),
  (async () => { // a word for a table that waits
    const say = (room, k, body) => fetch(`${base}/${room}/word?key=${k}`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }).then(async r => [r.status, await r.json()]);
    const look = (w, ip = '203.0.113.1') => fetch(`http://127.0.0.1:${port}/api/word/${w}`, { headers: { 'CF-Connecting-IP': ip } }).then(async r => [r.status, await r.json().catch(() => ({}))]);
    await sit('GGGGG', key('a'));
    await sit('GGGGG', key('b'));
    const [s, { word }] = await say('GGGGG', key('a'), { game: 'go' });
    assert(s === 200 && /^[A-Z]{5}$/.test(word), `the host gets a word (${word})`);
    assert((await say('GGGGG', key('a'), { game: 'go' }))[1].word === word, 'and the same one again');
    assert((await say('GGGGG', key('b'), { game: 'go' }))[0] === 409 && (await say('GGGGG', key('z'), { game: 'go' }))[0] === 409 && (await say('GGGGH', key('a'), { game: 'go' }))[0] === 409, 'nobody else does');
    for (const bad of ['', '[]', 'null', '{"game": "poker"}', '{"game": ["go"]}', '{}']) assert((await say('GGGGG', key('a'), bad))[0] === 400, `not a request for a word: ${bad}`);
    const [t, at] = await look(word.toLowerCase());
    assert(t === 200 && at.room === 'GGGGG' && at.game === 'go', 'the word leads to the table and its game');
    await say('GGGGG', key('b'), { over: true });
    assert((await look(word))[0] === 200, 'a guest cannot take it back');
    await say('GGGGG', key('a'), { over: true });
    assert((await look(word))[0] === 404, 'once the game begins it leads nowhere');
    for (let i = 0; i < 9; i++) await look('QQQQQ');
    const [, { word: next }] = await say('GGGGG', key('a'), { game: 'chess' });
    assert((await look(next))[0] === 429, 'after ten wrong words that connection has to wait, even with a right one');
    assert((await look(next, '198.51.100.7'))[0] === 200, 'and nobody else has to');
    assert((await look('TOOLONG'))[0] === 404, 'five letters only');
  })(),
  (async () => { // a locked phone: the connection stays open, but nobody answers any more
    const a = await sit('FFFFF', key('a'), '&answers=1'), b = await sit('FFFFF', key('b'), '&answers=1'), c = await sit('FFFFF', key('c'));
    b.answers = false;
    const t = Date.now();
    await fetch(`${base}/FFFFF/here?key=${key('a')}&stream=${b.stream}`, { method: 'POST' });
    while (a.peers === 3 && Date.now() - t < 40000) await wait(100);
    const s = (Date.now() - t) / 1000;
    assert(a.peers === 2 && s > 14 && s < 27, `someone who stops answering is gone (${s.toFixed(1)} s)`);
    await wait(3000);
    assert(a.peers === 2 && !a.ended && !c.ended, 'those who answer stay');
    const again = await sit('FFFFF', key('b'), '&answers=1');
    assert(again.peers === 3 && a.peers === 3, 'and they can come back');
  })(),
  (async () => { // one connection cannot take every table
    const letters = n => 'H' + [0, 1, 2, 3].map(i => String.fromCharCode(65 + (n >> (4 * i) & 15))).join(''), k = n => String(n).padStart(28, 'x');
    const open = (n, from, page) => sit(letters(n), k(n), '&answers=1', from, page);
    const mine = await Promise.all(Array.from({ length: 10 }, (_, i) => open(i, '198.51.100.1')));
    assert(mine.every(p => p.status === 200), 'ten tables from one connection');
    const more = await open(10, '198.51.100.1');
    assert(more.status === 429 && more.ended, 'and no eleventh');
    const page = await open(10, '198.51.100.1', true);
    assert(page.status === 200 && page.no === 'many', 'a page is told why');
    assert((await sit(letters(0), k(77), '', '198.51.100.1')).status === 200, 'it can still join a friend');
    assert((await open(11, '198.51.100.2')).status === 200, 'nobody else has to wait');
    mine[3].stop.abort();
    await bye(letters(3), k(3), mine[3].stream);
    await wait(2600);
    assert((await open(12, '198.51.100.1')).status === 200, 'closing one makes room for another');
    const wide = await Promise.all(Array.from({ length: 32 }, (_, i) => open(20 + i, `2001:db8:5:${i.toString(16)}::1`)));
    assert(wide.filter(p => p.status === 200).length === 30, 'thirty from one block of IPv6 connections');
    const eight = await Promise.all(Array.from({ length: 9 }, (_, i) => sit('IIIII', k(200 + i), '', `192.0.2.${i}`, true)));
    assert(eight.filter(p => p.no === 'full').length === 1, 'the ninth at one table is told that it is full');
    for (const p of [...mine, ...wide]) p.stop.abort();
  })(),
  (async () => { // somebody who joins and never reads
    const { connect } = await import('node:net'), a = await sit('JJJJJ', key('a')), lazy = connect(port, '127.0.0.1');
    lazy.write(`GET /api/rooms/JJJJJ/events?key=${key('b')} HTTP/1.1\r\nHost: x\r\nCF-Connecting-IP: 203.0.113.9\r\n\r\n`);
    lazy.pause();
    await wait(300);
    assert(a.peers === 2, 'they have a seat');
    const body = JSON.stringify({ msgs: [{ to: null, data: 'é'.repeat(30000) }] });
    let sent = 0;
    for (; sent < 200 && a.peers === 2; sent++) await fetch(`${base}/JJJJJ/send?key=${key('a')}`, { method: 'POST', body });
    await wait(300);
    assert(a.peers === 1 && sent < 60, `until too much is waiting for them (${sent} long messages)`);
    lazy.destroy();
  })(),
  (async () => {
    const status = p => fetch(`http://127.0.0.1:${port}${p}`).then(r => r.status);
    assert(await status('/js/') === 404 && await status('/test/') === 404 && await status('/chess/') === 200 && await status('/js/net.js') === 200, 'no lists of files');
    const h = (await fetch(`http://127.0.0.1:${port}/chess/`)).headers;
    assert(h.get('x-content-type-options') === 'nosniff' && h.get('content-security-policy') === "frame-ancestors 'self'", 'no other site can put ours inside its own');
    assert(await status('/a%00b') === 404 && await status('/%ed%a0%80') === 404 && await status('/js/a%00.js?h=1') === 404, 'names no file can have are simply not found');
    const py = `import sys; sys.path.insert(0, '.'); import server
s = server.Server(('127.0.0.1', 0), None)
for e in (ConnectionResetError('gone'), ValueError('really wrong')):
    try: raise e
    except Exception: s.handle_error(None, ('x', 1))`;
    const said = spawnSync('python3', ['-B', '-c', py], { cwd: new URL('..', import.meta.url).pathname, encoding: 'utf8' });
    assert(said.status === 0 && said.stderr.includes('really wrong') && !said.stderr.includes('gone'), `a browser that goes away is not written down, and a real fault is${said.status ? `: ${said.stderr}` : ''}`);
  })(),
]);
{ // last, as it leaves no table for the others
  const all = [];
  for (let n = 0; n < 200; n += 40) all.push(...await Promise.all(Array.from({ length: 40 }, (_, i) => sit(`K${[0, 1, 2, 3].map(j => String.fromCharCode(65 + ((n + i) >> (4 * j) & 15))).join('')}`, String(n + i).padStart(28, 'y'), '', `192.0.2.${100 + ((n + i) >> 3)}`))));
  const late = await sit('LLLLL', key('l'), '', '192.0.2.250', true);
  assert(all.some(p => p.status === 503) && all[0].status === 200 && late.no === 'busy', 'two hundred tables in all');
  for (const p of all) p.stop.abort();
}
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
server.kill();
process.exit(failures ? 1 : 0);
