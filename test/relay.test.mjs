// The message relay's comings and goings. Run:  node test/relay.test.mjs
import { spawn } from 'node:child_process';
const port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}/api/rooms`;
const server = spawn('python3', [new URL('../server.py', import.meta.url).pathname, '--port', port], { stdio: 'ignore' });
const wait = ms => new Promise(r => setTimeout(r, ms));
let failures = 0;
const assert = (ok, msg) => { if (!ok) failures++; console.log(ok ? 'ok:' : 'FAIL:', msg); };
const key = c => c.repeat(28);
async function sit(room, k) {
  const stop = new AbortController(), p = { stop, peers: 0, got: [], since: 0 };
  const r = await fetch(`${base}/${room}/events?key=${k}`, { signal: stop.signal });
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
        if (m.you) Object.assign(p, m); else if (m.peers) { p.peers = m.peers.length; p.since = Date.now(); p.changes = (p.changes || 0) + 1; } else p.got.push(m.data);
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
]);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
server.kill();
process.exit(failures ? 1 : 0);
