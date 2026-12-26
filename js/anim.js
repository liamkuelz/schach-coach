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
  // Umwandlung: der Bauer gleitet zum Zielfeld und wird dabei zur neuen Figur
  next.forEach((p, i) => {
    if (from[i] || p.code[1] === 'p') return;
    const last = p.code[0] === 'w' ? '7' : '2', end = p.code[0] === 'w' ? '8' : '1';
    if (p.sq[1] !== end) return;
    for (const [sq, code] of free) if (code === p.code[0] + 'p' && sq[1] === last && dist(sq, p.sq) < 1.5) { free.delete(sq); from[i] = sq; break; }
  });
  return { from, removed: [...free.keys()] };
}
