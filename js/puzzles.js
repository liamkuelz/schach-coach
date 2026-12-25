import { Chess } from '../vendor/chess.js';

const play = (fen, uci) => {
  const c = new Chess(fen);
  try { c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch { return null; }
  return c;
};

/** Zufällige Aufgabe nahe der Wunsch-Elo */
export function pickPuzzle(list, elo, seen = [], random = Math.random) {
  const skip = new Set(seen);
  for (const width of [60, 150, 400, 4000]) {
    const near = list.filter((p) => Math.abs(p[3] - elo) <= width && !skip.has(p[0]));
    if (near.length) return near[Math.floor(random() * near.length)];
  }
  const all = list.filter((p) => Math.abs(p[3] - elo) <= 150);
  return (all.length ? all : list)[0];
}

/** Lichess-Format: Der erste Zug ist der des Gegners, danach ist man selbst dran. */
export function startPuzzle([id, fen, moves, rating, themes]) {
  const list = moves.split(' ');
  return { id, rating, themes: themes.split(' '), moves: list, at: 1, before: fen, first: list[0], fen: play(fen, list[0]).fen(), done: false };
}

export function tryMove(state, uci) {
  const c = play(state.fen, uci);
  if (!c || (uci !== state.moves[state.at] && !c.isCheckmate())) return { ok: false, state };
  let at = state.at + 1, fen = c.fen(), reply = null;
  const done = c.isCheckmate() || at >= state.moves.length;
  if (!done) {
    reply = state.moves[at++];
    fen = play(fen, reply).fen();
  }
  return { ok: true, reply, afterOwn: c.fen(), state: { ...state, at, fen, done } };
}
