// kata-worker.js — runs KataGo. The first message starts it, { threads, size };
// after that, every message is a question in KataGo's own analysis format.
let kata, detail = '';
onmessage = async ({ data }) => {
  if (typeof data === 'string') { kata.ccall('katago_input', null, ['string'], [data]); return; }
  try {
    // h is the start of the file's SHA-256: browsers keep the file for as long as that stays the same
    const at = file => new URL(`../engine/${file}`, self.location.href).href;
    const get = async file => { const r = await fetch(at(file)); if (!r.ok) throw new Error(`${file}: ${r.status}`); return r; };
    const [factory, wasm, model, script] = await Promise.all([
      import(at('katago.mjs')),
      get('katago.wasm?h=09e1271835').then(async r => WebAssembly.compile(await r.arrayBuffer())),
      get('katago-small.bin.gz?h=f5d32604e3').then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()).then(b => new Uint8Array(b)),
      get('katago.mjs').then(r => r.blob()),
    ]);
    const config = ['logToStderr = true', 'reportAnalysisWinratesAs = BLACK', `numSearchThreads = ${data.threads}`, `nnMaxBatchSize = ${data.threads}`, 'nnMutexPoolSizePowerOfTwo = 10',
      'nodeTableShardsPowerOfTwo = 11', 'nnCacheSizePowerOfTwo = 14', 'nnRandomize = false', `maxBoardSizeForNNBuffer = ${data.size}`, 'numAnalysisThreads = 1', 'preventCleanupPhase = true', ''].join('\n');
    kata = await factory.default({
      // its helper threads load from memory, because some browsers block a worker from loading another
      mainScriptUrlOrBlob: new Blob([script], { type: 'text/javascript' }),
      arguments: ['analysis', '-config', '/engine.cfg', '-model', '/model.bin', '-quit-without-waiting'],
      instantiateWasm: (imports, done) => { WebAssembly.instantiate(wasm, imports).then(i => done(i, wasm)); },
      preRun: [m => { m.FS.writeFile('/engine.cfg', config); m.FS.writeFile('/model.bin', model); }],
      print: line => postMessage({ line }),
      printErr: line => { detail = line; },
      onAbort: e => postMessage({ fail: `${e} ${detail}` }),
      onExit: c => postMessage({ fail: `exit ${c} ${detail}` }),
    });
    postMessage({ up: true });
  } catch (err) { postMessage({ fail: String(err) }); }
};
