const dist = (a, b) => Math.hypot(a.charCodeAt(0) - b.charCodeAt(0), a[1] - b[1]);

/** Ordnet Figuren der neuen Stellung den alten zu, damit sie gleiten können. */
export function matchPieces(prev, next) {
  const free = new Map(prev.map((p) => [p.sq, p.code]));
  const from = next.map((p) => (free.get(p.sq) === p.code && free.delete(p.sq) ? p.sq : null));
  next.forEach((p, i) => {
    if (from[i]) return;
    let best = null;
    for (const [sq, code] of free) if (code === p.code && (!best || dist(sq, p.sq) < dist(best, p.sq))) best = sq;
    if (best) { free.delete(best); from[i] = best; }
  });
  return { from, removed: [...free.keys()] };
}
