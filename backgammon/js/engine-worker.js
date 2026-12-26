// engine-worker.js — runs wildbg away from the page so the board never freezes.
// Start it with: new Worker('js/engine-worker.js', { type: 'module' })
//
// Send    { id, type: 'analyze', position, dice: [a, b] }  every legal turn, best first
//         { id, type: 'evaluate', position }               chances for the player to roll
// Receive { id, result } or { id, error }
import init, { Wildbg } from '../engine/wildbg_wasm.js';

// h is the start of the file's SHA-256: browsers keep the file for as long as that stays the same
// If it did not arrive, the next question fetches it again
let ready = null;
const load = () => ready ||= init({ module_or_path: new URL('../engine/wildbg_wasm_bg.wasm?h=d12298b30f', import.meta.url) }).then(() => new Wildbg()).catch(err => { ready = null; throw err; });
load().catch(() => {});

self.onmessage = async ({ data }) => {
  const { id, type, position, dice } = data;
  try {
    const engine = await load();
    let result;
    if (type === 'analyze') result = engine.analyze(position, dice[0], dice[1], false);
    else if (type === 'evaluate') result = engine.evaluate(position);
    else throw new Error(`unknown request: ${type}`);
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, error: String((err && err.message) || err) });
  }
};
