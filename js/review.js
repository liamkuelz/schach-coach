import { Chess } from '../vendor/chess.js';

export const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const uciOf = (m) => m.from + m.to + (m.promotion || '');

/** score aus Sicht von Weiß -> Gewinnchance für Weiß in Prozent */
export function winPct(score) {
  if (score.winner) return score.winner === 'w' ? 100 : score.winner === 'b' ? 0 : 50;
  if (score.mate !== undefined) return score.mate > 0 ? 100 : 0;
  return 100 / (1 + Math.exp(-0.00368208 * clamp(score.cp, -1500, 1500)));
}

export function classify(i) {
  if (i.isBook) return 'book';
  if (i.legalCount === 1) return 'forced';
  const top = i.isBest || i.loss <= 2;
  if (top && i.sacrifice && i.winAfter >= 50 && i.winBefore <= 97) return 'brilliant';
  if (i.isBest && i.secondGap >= 10 && !i.recapture) return 'great';
  if (i.isBest) return 'best';
  if (i.loss >= 10 && (i.missedMate || i.oppLoss >= 10) && i.winAfter >= 40) return 'miss';
  if (i.loss <= 2) return 'excellent';
  if (i.loss <= 5) return 'good';
  if (i.loss <= 10) return 'inaccuracy';
  if (i.loss <= 20) return 'mistake';
  return 'blunder';
}

export function moveAccuracy(loss) {
  return clamp(103.1668 * Math.exp(-0.04354 * Math.max(0, loss)) - 3.1669, 0, 100);
}

export function gameAccuracy(list) {
  if (!list.length) return null;
  const mean = list.reduce((a, b) => a + b, 0) / list.length;
  const harm = list.length / list.reduce((a, b) => a + 1 / Math.max(b, 10), 0);
  return (mean + harm) / 2;
}

/** Wie viel Material der Spieler am Zug durch Schlagen auf `square` gewinnen kann */
export function see(chess, square) {
  const caps = chess.moves({ verbose: true }).filter((m) => m.to === square && m.captured);
  if (!caps.length) return 0;
  caps.sort((a, b) => (VALUE[a.piece] || 100) - (VALUE[b.piece] || 100));
  const m = caps[0];
  chess.move(m);
  const gain = VALUE[m.captured] - see(chess, square);
  chess.undo();
  return Math.max(0, gain);
}

export function terminalScore(chess) {
  if (chess.isCheckmate()) return { mate: 0, winner: chess.turn() === 'w' ? 'b' : 'w' };
  if (chess.isDraw() || chess.isStalemate()) return { cp: 0, winner: 'd' };
  return null;
}

export function sanFrom(fen, uci) {
  if (!uci) return null;
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
  } catch { return null; }
}

function phaseOf(fen, ply) {
  let material = 0;
  for (const ch of fen.split(' ')[0].toLowerCase()) if ('nbrq'.includes(ch)) material += VALUE[ch];
  if (material <= 26) return 'endgame';
  return ply < 20 ? 'opening' : 'middlegame';
}

export function buildReview(fens, moves, evals, bookPlies = 0) {
  const scores = fens.map((fen, i) => terminalScore(new Chess(fen)) || evals[i].lines[0].score);
  const out = [];
  moves.forEach((m, i) => {
    const color = m.color;
    const pov = (s) => (color === 'w' ? winPct(s) : 100 - winPct(s));
    const before = new Chess(fens[i]);
    const after = new Chess(fens[i + 1]);
    const lines = evals[i].lines;
    const uci = uciOf(m);
    const bestUci = lines[0]?.pv[0] || uci;
    const mates = after.isCheckmate();
    const isBest = mates || uci === bestUci;
    const winBefore = pov(scores[i]);
    const winAfter = pov(scores[i + 1]);
    const loss = isBest ? 0 : Math.max(0, winBefore - winAfter);
    const gave = m.piece === 'p' ? 0 : see(after, m.to) - (m.captured ? VALUE[m.captured] : 0);
    const bestSc = scores[i];
    const mateFor = (s) => s.mate !== undefined && !s.winner && (color === 'w' ? s.mate > 0 : s.mate < 0);
    const info = {
      loss, isBest, winBefore, winAfter,
      legalCount: before.moves().length,
      isBook: i < bookPlies,
      secondGap: !mates && lines[1] ? Math.max(0, pov(lines[0].score) - pov(lines[1].score)) : 0,
      sacrifice: !mates && gave >= 2,
      recapture: !!(i && moves[i - 1].captured && moves[i - 1].to === m.to),
      oppLoss: out[i - 1]?.loss ?? 0,
      missedMate: !mates && mateFor(bestSc) && !mateFor(scores[i + 1]) && !isBest,
    };
    const replyUci = evals[i + 1].lines[0]?.pv[0] || null;
    out.push({
      ...info, ply: i, color, san: m.san, uci, from: m.from, to: m.to, piece: m.piece, captured: m.captured || null,
      cls: classify(info), acc: moveAccuracy(loss), phase: phaseOf(fens[i], i),
      bestUci, bestSan: sanFrom(fens[i], bestUci), bestPv: lines[0]?.pv || [],
      replyUci, replySan: sanFrom(fens[i + 1], replyUci), replyPv: evals[i + 1].lines[0]?.pv || [],
      scoreBefore: scores[i], scoreAfter: scores[i + 1], fenBefore: fens[i], fenAfter: fens[i + 1],
    });
  });
  const accuracy = {}, counts = { w: {}, b: {} }, phases = { w: {}, b: {} };
  for (const c of ['w', 'b']) {
    const mine = out.filter((m) => m.color === c);
    accuracy[c] = gameAccuracy(mine.map((m) => m.acc));
    for (const m of mine) counts[c][m.cls] = (counts[c][m.cls] || 0) + 1;
    for (const p of ['opening', 'middlegame', 'endgame']) phases[c][p] = gameAccuracy(mine.filter((m) => m.phase === p).map((m) => m.acc));
  }
  return { moves: out, scores, accuracy, counts, phases };
}

// Genauigkeit -> Elo (Näherung; Chess.com veröffentlicht seine Formel nicht)
const ELO = [[0, 100], [45, 150], [55, 350], [62, 600], [68, 850], [73, 1100], [78, 1350], [82, 1600], [86, 1850], [90, 2150], [94, 2500], [98, 2800], [100, 2900]];

/** `moves` = eigene Züge; bei wenigen Zügen bleibt die Schätzung nah am Ausgangswert */
export function estimateElo(accuracy, rating, moves = 40) {
  if (accuracy == null) return null;
  const i = Math.max(1, ELO.findIndex(([acc]) => acc >= accuracy));
  const [a0, e0] = ELO[i - 1], [a1, e1] = ELO[i];
  let elo = e0 + ((accuracy - a0) / (a1 - a0)) * (e1 - e0);
  if (rating) elo = (elo + rating) / 2;
  const base = rating || 1000;
  elo = base + (elo - base) * Math.min(1, moves / 25);
  return Math.round(elo / 50) * 50;
}
