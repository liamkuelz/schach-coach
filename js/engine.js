const DIR = new URL('../vendor/stockfish/', import.meta.url);

async function preload(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Engine-Datei fehlt (${res.status})`);
  const total = Number(res.headers.get('content-length')) || 0;
  const reader = res.body.getReader();
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    got += value.length;
    if (total) onProgress(Math.min(1, got / total));
  }
}

export async function createEngine({ lite = false, onProgress = () => {}, threads: wanted } = {}) {
  const threads = wanted || (self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1);
  const file = `stockfish-19${lite ? '-lite' : ''}${threads > 1 ? '' : '-single'}`;
  await preload(new URL(`${file}.wasm`, DIR), onProgress);
  const worker = new Worker(new URL(`${file}.js`, DIR));
  let listener = () => {}, fail = () => {};
  worker.onmessage = (e) => listener(String(e.data));
  worker.onerror = (e) => { e.preventDefault(); fail(new Error('Die Engine ist abgestürzt (vermutlich zu wenig Speicher). Wähle „Schnell“.')); };

  const until = (cmd, test, onLine) => new Promise((resolve, reject) => {
    fail = reject;
    listener = (line) => { onLine?.(line); if (test(line)) resolve(line); };
    if (cmd) worker.postMessage(cmd);
  });

  await until('uci', (l) => l === 'uciok');
  if (threads > 1) worker.postMessage(`setoption name Threads value ${threads}`);
  worker.postMessage('setoption name Hash value 64');
  worker.postMessage('setoption name MultiPV value 2');
  await until('isready', (l) => l === 'readyok');

  let queue = Promise.resolve();
  return {
    name: `Stockfish 19${lite ? ' Lite' : ''}`,
    analyse(fen, { depth = 16, movetime = 6000 } = {}) {
      const job = queue.then(async () => {
        const lines = [];
        const sign = fen.split(' ')[1] === 'w' ? 1 : -1;
        let reached = 0;
        worker.postMessage(`position fen ${fen}`);
        await until(`go depth ${depth} movetime ${movetime}`, (l) => l.startsWith('bestmove'), (l) => {
          const m = l.match(/^info .*?\bdepth (\d+) .*?multipv (\d+) .*?score (cp|mate) (-?\d+)(?!.*bound).*? pv (.+)$/);
          if (!m) return;
          reached = Math.max(reached, +m[1]);
          lines[+m[2] - 1] = { score: { [m[3]]: sign * +m[4] }, pv: m[5].split(' ') };
        });
        return { depth: reached, lines: lines.filter(Boolean) };
      });
      queue = job.catch(() => {});
      return job;
    },
    quit() { worker.terminate(); },
  };
}
