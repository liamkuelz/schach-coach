import { Chess } from '../vendor/chess.js';
import { matchPieces } from './anim.js';
import { soundFor, playSound } from './sound.js';

const NS = 'http://www.w3.org/2000/svg';

// Figuren einmal fest ins Dokument laden, damit beim Ziehen nichts nachgeladen wird (kein Flackern).
fetch('vendor/pieces.svg').then((res) => res.text()).then((text) => {
  const sprite = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
  sprite.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
  document.body.append(document.adoptNode(sprite));
});

export const BADGE = {
  brilliant: { sym: '!!', color: '#17a9a0', label: 'Brillant' },
  great: { sym: '!', color: '#4b7fd1', label: 'Großartig' },
  best: { sym: '★', color: '#5a9e3f', label: 'Bester Zug' },
  excellent: { sym: '✓', color: '#6fb04a', label: 'Ausgezeichnet' },
  good: { sym: '✓', color: '#8aa878', label: 'Gut' },
  book: { sym: '≡', color: '#a2805c', label: 'Theorie' },
  forced: { sym: '→', color: '#8a8f98', label: 'Erzwungen' },
  inaccuracy: { sym: '?!', color: '#d9a520', label: 'Ungenau' },
  mistake: { sym: '?', color: '#e07b2a', label: 'Fehler' },
  miss: { sym: '✗', color: '#e0605a', label: 'Verpasst' },
  blunder: { sym: '??', color: '#c9332d', label: 'Patzer' },
};

const FILES = 'abcdefgh';

/** Zeichnet das Brett als SVG; Züge per Antippen oder Ziehen. */
export function createBoard(el) {
  let state = { fen: new Chess().fen() };
  let selected = null, handler = null;
  let shown = new Map(), flipped = false;   // Feld -> { code, node }

  el.innerHTML = '<svg viewBox="0 0 320 320" role="img" aria-label="Schachbrett"><g></g><g pointer-events="none"></g><g pointer-events="none"></g></svg>';
  const [back, layer, front] = el.firstElementChild.children;

  function place(node, sq) {
    const [x, y] = xy(sq);
    node.style.transform = `translate(${x}px, ${y}px)`;
  }

  function movePieces(chess) {
    const next = chess.board().flat().filter(Boolean).map((p) => ({ sq: p.square, code: p.color + p.type }));
    const { from, removed } = matchPieces([...shown].map(([sq, v]) => ({ sq, code: v.code })), next);
    const turned = flipped !== !!state.flip;
    flipped = !!state.flip;
    for (const sq of removed) {
      const { node } = shown.get(sq);
      node.classList.add('gone');
      setTimeout(() => node.remove(), 250);
    }
    const now = new Map();
    const moved = from.filter((sq, i) => sq && sq !== next[i].sq).length;
    if (shown.size && !turned) playSound(soundFor(moved, removed.length, chess.inCheck()));
    next.forEach((p, i) => {
      let node = from[i] && shown.get(from[i]).node;
      if (!node) {
        node = document.createElementNS(NS, 'g');
        node.setAttribute('class', 'piece new');
        node.innerHTML = `<use href="#${p.code}"/>`;
        layer.append(node);
      }
      node.classList.toggle('instant', turned);
      if (from[i]) {
        node.classList.remove('new');
        const use = node.firstElementChild;
        if (use.getAttribute('href') !== `#${p.code}`) use.setAttribute('href', `#${p.code}`);   // Umwandlung
        if (from[i] !== p.sq) { layer.append(node); node.getBoundingClientRect(); }              // gleitet über die anderen
      }
      place(node, p.sq);
      now.set(p.sq, { code: p.code, node });
    });
    shown = now;
  }

  const xy = (sq) => {
    const f = FILES.indexOf(sq[0]), r = Number(sq[1]) - 1;
    return state.flip ? [(7 - f) * 40, r * 40] : [f * 40, (7 - r) * 40];
  };

  function draw() {
    const chess = new Chess(state.fen);
    let squares = '', labels = '', marks = '', top = '';
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const sq = FILES[f] + (r + 1), [x, y] = xy(sq);
      const light = (f + r) % 2 === 1;
      squares += `<rect data-sq="${sq}" x="${x}" y="${y}" width="40" height="40" class="${light ? 'light' : 'dark'}"/>`;
      if (x === 0) labels += `<text x="2" y="${y + 9}" class="coord ${light ? 'on-light' : 'on-dark'}">${r + 1}</text>`;
      if (y === 280) labels += `<text x="${x + 33}" y="318" class="coord ${light ? 'on-light' : 'on-dark'}">${FILES[f]}</text>`;
    }
    const tint = state.badge ? BADGE[state.badge].color : '#f5e04a';
    for (const sq of state.lastMove || []) { const [x, y] = xy(sq); marks += `<rect x="${x}" y="${y}" width="40" height="40" fill="${tint}" opacity=".45"/>`; }
    if (selected || state.hint) {
      const sq = selected || state.hint, [x, y] = xy(sq);
      marks += `<rect x="${x + 1.5}" y="${y + 1.5}" width="37" height="37" fill="none" stroke="#1b6ef3" stroke-width="3"/>`;
      if (selected) for (const m of chess.moves({ square: selected, verbose: true })) { const [a, b] = xy(m.to); top += `<circle cx="${a + 20}" cy="${b + 20}" r="6" fill="#000" opacity=".25"/>`; }
    }
    if (state.arrow) {
      const [x1, y1] = xy(state.arrow[0]).map((v) => v + 20), [x2, y2] = xy(state.arrow[1]).map((v) => v + 20);
      const a = Math.atan2(y2 - y1, x2 - x1), ex = x2 - Math.cos(a) * 12, ey = y2 - Math.sin(a) * 12;
      const tip = (d, w) => `${ex + Math.cos(a) * d - Math.sin(a) * w},${ey + Math.sin(a) * d + Math.cos(a) * w}`;
      top += `<g opacity=".8" fill="#3f8f2e"><line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="#3f8f2e" stroke-width="7"/><polygon points="${tip(12, 0)} ${tip(0, 9)} ${tip(0, -9)}"/></g>`;
    }
    if (state.badge && state.lastMove) {
      const [x, y] = xy(state.lastMove[1]), b = BADGE[state.badge];
      const cx = Math.min(x + 36, 311), cy = Math.max(y + 4, 9);
      top += `<circle cx="${cx}" cy="${cy}" r="9" fill="${b.color}" stroke="#fff" stroke-width="1.2"/><text x="${cx}" y="${cy + 3.8}" class="badge-sym">${b.sym}</text>`;
    }
    back.innerHTML = squares + marks + labels;
    movePieces(chess);
    front.innerHTML = top;
  }

  /* Antippen (Start, dann Ziel) und Ziehen mit Finger oder Maus */
  let drag = null;   // { sq, id, node, x, y, moved, again }

  // Feld aus der Position berechnen, so zählt auch ein Tipp auf die Randbeschriftung
  function spot(e) {
    const box = el.firstElementChild.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 320, y = ((e.clientY - box.top) / box.height) * 320;
    if (x < 0 || y < 0 || x >= 320 || y >= 320) return { x, y, sq: null };
    const col = Math.floor(x / 40), row = Math.floor(y / 40);
    return { x, y, sq: FILES[state.flip ? 7 - col : col] + (state.flip ? row + 1 : 8 - row) };
  }
  const legal = (from, to) => new Chess(state.fen).moves({ square: from, verbose: true })
    .find((m) => m.to === to && (!m.promotion || m.promotion === 'q'));

  function play(move) {
    selected = null;
    const node = shown.get(move.from)?.node;
    if (node) { node.classList.remove('instant'); place(node, move.to); }
    front.innerHTML = '';
    handler(move);
  }

  el.addEventListener('pointerdown', (e) => {
    const { x, y, sq } = spot(e);
    if (!handler || !sq || drag || e.button > 0) return;
    e.preventDefault();
    const move = selected && legal(selected, sq);
    if (move) { play(move); return; }
    const chess = new Chess(state.fen);
    const own = chess.get(sq)?.color === chess.turn();
    const again = own && selected === sq;
    selected = own ? sq : null;
    if (own) {
      el.setPointerCapture?.(e.pointerId);
      drag = { sq, id: e.pointerId, node: shown.get(sq)?.node, x, y, moved: false, again };
    }
    draw();
  });

  el.addEventListener('pointermove', (e) => {
    if (!drag?.node || e.pointerId !== drag.id) return;
    const { x, y } = spot(e);
    if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 6) return;
    if (!drag.moved) { drag.moved = true; drag.node.classList.add('instant'); layer.append(drag.node); }
    drag.node.style.transform = `translate(${x - 20}px, ${y - 20}px)`;
  });

  function drop(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    const { sq: from, node, moved, again } = drag;
    drag = null;
    const to = cancelled ? null : spot(e).sq;
    const move = handler && to && to !== from && legal(from, to);
    if (move) { play(move); return; }
    if (moved) { node.classList.remove('instant'); place(node, from); }
    else if (again) { selected = null; draw(); }
  }
  el.addEventListener('pointerup', (e) => drop(e, false));
  el.addEventListener('pointercancel', (e) => drop(e, true));

  return {
    set(next) { state = next; selected = null; drag = null; draw(); },
    onMove(cb) { handler = cb; selected = null; },
  };
}
