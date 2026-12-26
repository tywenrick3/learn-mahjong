// The engine files: their fingerprints, their smaller copies, and how the server sends them.
// Run:  node test/engines.test.mjs
import fs from 'node:fs';
import http from 'node:http';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
const root = new URL('../', import.meta.url).pathname, port = 20000 + Math.floor(Math.random() * 20000);
let failures = 0;
const assert = (ok, msg) => { if (!ok) failures++; console.log(ok ? 'ok:' : 'FAIL:', msg); };
const print = b => createHash('sha256').update(b).digest('hex').slice(0, 10);

const wanted = {};
for (const file of execFileSync('grep', ['-rlE', '[?]h=[0-9a-f]{10}', 'backgammon', 'go', 'js', '--include=*.js'], { cwd: root }).toString().trim().split('\n'))
  for (const [, name, h] of fs.readFileSync(root + file, 'utf8').matchAll(/([\w.-]+)\?h=([0-9a-f]{10})/g)) (wanted[name] ||= []).push([h, file]);
const at = { 'wildbg_wasm_bg.wasm': 'backgammon/engine/', 'katago.wasm': 'go/engine/', 'katago-small.bin.gz': 'go/engine/' };
assert(Object.keys(wanted).sort().join() === Object.keys(at).sort().join(), 'every engine file is asked for by its fingerprint');
for (const [name, uses] of Object.entries(wanted)) {
  const whole = fs.readFileSync(root + at[name] + name), h = print(whole);
  for (const [is, file] of uses) assert(is === h, `${file} has the fingerprint of ${name}: ${h}`);
  if (name.endsWith('.wasm')) assert(zlib.brotliDecompressSync(fs.readFileSync(`${root}${at[name]}${name}.${h}.br`)).equals(whole), `the small copy of ${name} is the same file`);
}

const server = spawn('python3', [root + 'server.py', '--port', port, '--dir', root], { stdio: 'ignore' });
const get = (path, headers = {}, method = 'GET') => new Promise((done, fail) => http.request({ port, path, method, headers }, r => { const l = []; r.on('data', c => l.push(c)); r.on('end', () => done({ code: r.statusCode, h: r.headers, body: Buffer.concat(l) })); }).on('error', fail).end());
for (let i = 0; i < 50; i++) { try { await get('/'); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
const wasm = '/go/engine/katago.wasm', whole = fs.readFileSync(root + wasm.slice(1)), h = print(whole), br = { 'Accept-Encoding': 'gzip, br' };
let r = await get(`${wasm}?h=${h}`, br);
assert(r.code === 200 && r.h['content-encoding'] === 'br' && r.h['content-type'] === 'application/wasm' && /immutable/.test(r.h['cache-control']) && zlib.brotliDecompressSync(r.body).equals(whole), 'the small copy is sent, to be kept');
assert(r.h['cross-origin-embedder-policy'] === 'require-corp', 'and still counts as our own file');
r = await get(`${wasm}?h=${h}`, br, 'HEAD');
assert(r.code === 200 && !r.body.length && r.h['content-encoding'] === 'br', 'HEAD answers the same, without the file');
r = await get(`${wasm}?h=${h}`, { 'Accept-Encoding': 'gzip' });
assert(!r.h['content-encoding'] && r.body.equals(whole) && /immutable/.test(r.h['cache-control']), 'a browser that cannot unpack it gets the whole file');
r = await get(`${wasm}?h=0123456789`, br);
assert(r.body.equals(whole) && r.h['cache-control'] === 'no-cache', 'with another fingerprint nobody keeps it');
r = await get(wasm, br);
assert(r.body.equals(whole) && r.h['cache-control'] === 'no-cache', 'nor without one');
r = await get(`/go/engine/none.wasm?h=${h}`, br);
assert(r.code === 404 && r.h['cache-control'] === 'no-cache', 'a missing file is not kept');
r = await get(`/js/lake.js?h=${print(fs.readFileSync(root + 'js/lake.js'))}`, br);
assert(r.h['cache-control'] === 'no-cache', 'and only engines and fonts are kept');
const font = 'fonts/mincho-700-latin.woff2';
r = await get(`/${font}?h=${print(fs.readFileSync(root + font))}`);
assert(r.code === 200 && r.h['content-type'] === 'font/woff2' && /immutable/.test(r.h['cache-control']), 'a font is kept too');
server.kill();
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
