// node test/sound.test.js — every option has its recordings, and they are
// clean, start at once and are about as loud as each other.
const fs = require('fs'), path = require('path');
const sfx = require('../js/sound.js');
const DIR = path.join(__dirname, '../sounds');
let failed = 0;
const assert = (ok, what) => { if (!ok) { failed++; console.log('FAILED:', what); } };
function measure(d, rate) {
  let peak = 0, w = 0, loud = 0, first = -1;
  const n = Math.floor(rate * .03);
  d.forEach((v, i) => { peak = Math.max(peak, Math.abs(v)); w += v * v - (i >= n ? d[i - n] ** 2 : 0); loud = Math.max(loud, w / n); });
  first = d.findIndex(v => Math.abs(v) > peak * .1);
  return { peak, loud: Math.sqrt(loud), first: first / rate, end: Math.abs(d[d.length - 1]) };
}
function wav(file) {
  const b = fs.readFileSync(file);
  assert(b.toString('latin1', 0, 4) === 'RIFF' && b.readUInt16LE(22) === 1 && b.readUInt16LE(34) === 16, `${file} is 16-bit mono`);
  const d = new Float32Array((b.length - 44) / 2);
  for (let i = 0; i < d.length; i++) d[i] = b.readInt16LE(44 + i * 2) / 32768;
  return [d, b.readUInt32LE(24)];
}
let seed = 5; // the same felt sounds every time
const random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
const used = new Set(['SOURCES.md']);
for (const [action, { options }] of Object.entries(sfx.ACTIONS)) {
  const row = [];
  for (const [id, o] of Object.entries(options)) for (let i = 0; i < (o.felt ? 3 : o.clips); i++) {
    const name = o.felt ? `${action} felt` : sfx.fileFor(action, id, i);
    if (!o.felt) { used.add(name); if (!fs.existsSync(path.join(DIR, name))) { assert(false, `${name} exists`); continue; } }
    const m = o.felt ? measure(sfx.felt(action, 44100, random), 44100) : measure(...wav(path.join(DIR, name)));
    assert(m.peak > .01 && m.peak <= .901 && m.end < .003, `${name} is clean (peak ${m.peak.toFixed(2)}, end ${m.end.toFixed(4)})`);
    assert(m.first < (action === 'shuffle' || action === 'cardshuffle' ? .12 : action === 'cardlift' ? .06 : .03), // a shuffle swells in, and so does paper
      `${name} starts at once (${m.first.toFixed(3)} s)`);
    row.push([m.loud, name]);
  }
  row.sort((a, b) => a[0] - b[0]);
  const spread = row[row.length - 1][0] / row[0][0];
  console.log(action.padEnd(6), `${row.length} sounds, loudest is ${spread.toFixed(2)} times the quietest (${row[0][1]})`);
  assert(spread < 2.4, `${action}: about as loud as each other`);
  assert(Object.hasOwn(options, sfx.SUGGESTED[action]), `${action} has a suggestion`);
}
for (const f of fs.readdirSync(DIR)) assert(used.has(f), `${f} is used`);
console.log(failed ? `${failed} FAILED` : 'ALL TESTS PASSED');
process.exit(failed ? 1 : 0);
