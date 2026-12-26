/** Fortschritt: Genauigkeit und geschätzte Elo über die analysierten Partien */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const day = (t) => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });

/** Eigene, schlanke Liste: hält mehr Partien fest als das Archiv der Analysen */
export function mergeProgress(history, archive) {
  const byId = new Map((history || []).map((p) => [p.id, p]));
  for (const { game, accuracy, elo } of archive || []) byId.set(game.id, { id: game.id, date: game.date, opp: game.opp, accuracy, elo });
  return [...byId.values()].sort((a, b) => a.date - b.date).slice(-200);
}

/** Achsenbereich in runden Schritten, nie ohne Höhe */
export function domain(values, step, max = Infinity) {
  let lo = Math.floor(Math.min(...values) / step) * step;
  let hi = Math.min(max, Math.ceil(Math.max(...values) / step) * step);
  if (lo === hi) { lo -= step; hi = Math.min(max, hi + step); }
  return [lo, hi];
}

/** Ein Diagramm je Maß (zwei Skalen gehören nicht in ein Bild) */
function chart(points, key, title, unit, step, max) {
  const values = points.map((p) => p[key]);
  const [lo, hi] = domain(values, step, max);
  const x = (i) => (points.length === 1 ? 180 : 40 + (i / (points.length - 1)) * 270);
  const y = (v) => 100 - ((v - lo) / (hi - lo)) * 88;
  const show = (v) => `${Math.round(v)}${unit}`;
  const grid = [lo, (lo + hi) / 2, hi].map((v) => `<line class="grid" x1="36" x2="314" y1="${y(v)}" y2="${y(v)}"/><text x="32" y="${y(v) + 3}" text-anchor="end">${Math.round(v)}</text>`).join('');
  const width = 270 / Math.max(1, points.length - 1);
  const marks = points.map((p, i) => {
    const info = `${day(p.date)} gegen ${p.opp}: ${show(p[key])}`;
    return `<g class="point" tabindex="0" data-info="${esc(info)}"><rect x="${x(i) - width / 2}" y="0" width="${width}" height="106" fill="transparent"/>${points.length <= 40 || i === points.length - 1 ? `<circle cx="${x(i)}" cy="${y(p[key])}" r="4"/>` : ''}<title>${esc(info)}</title></g>`;
  }).join('');
  const last = points.at(-1);
  return `<figure class="trend">
    <figcaption><b>${title}</b> <span>zuletzt ${show(last[key])} · Schnitt ${show(values.reduce((a, b) => a + b, 0) / values.length)}</span></figcaption>
    <svg viewBox="0 0 320 122" role="img" aria-label="${title} über ${points.length} Partien">${grid}
      <polyline points="${points.map((p, i) => `${x(i)},${y(p[key])}`).join(' ')}"/>${marks}
      <text x="40" y="118">${day(points[0].date)}</text><text x="314" y="118" text-anchor="end">${day(last.date)}</text>
    </svg>
    <p class="muted readout">Tipp auf einen Punkt für die Partie.</p>
  </figure>`;
}

export function renderProgress(root, points) {
  root.hidden = !points.length;
  if (!points.length) return;
  const rated = points.filter((p) => p.elo != null);
  const rows = [...points].reverse().map((p) => `<tr><td>${day(p.date)} · ${esc(p.opp)}</td><td>${Math.round(p.accuracy)} %</td><td>${p.elo ?? '–'}</td></tr>`).join('');
  const body = root.querySelector('.body');
  body.innerHTML = `${points.length < 2 ? '<p class="muted">Ab der zweiten analysierten Partie wird daraus eine Kurve.</p>' : ''}
    ${chart(points, 'accuracy', 'Genauigkeit', ' %', 10, 100)}
    ${rated.length ? chart(rated, 'elo', 'Spielstärke (Elo, geschätzt)', '', 100) : ''}
    <details><summary>Als Tabelle</summary><table><tr><th>Partie</th><th>Genauigkeit</th><th>Elo</th></tr>${rows}</table></details>`;
  const read = (e) => {
    const point = e.target.closest?.('.point');
    if (point) point.closest('.trend').querySelector('.readout').textContent = point.dataset.info;
  };
  body.onclick = body.onpointerover = body.onfocusin = read;
}
