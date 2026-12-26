/** „Deine Fehler üben“: aus den analysierten Partien die Stellungen, in denen es schiefging */
import { Chess } from '../vendor/chess.js';
import { buildReview } from './review.js';
import { findOpening } from './openings.js';

const BAD = ['mistake', 'blunder', 'miss'];

/** `archive`: gespeicherte Analysen, neueste zuerst. Je Partie die schwersten Fehler zuerst. */
export function collectMistakes(archive) {
  return archive.flatMap(({ game, evals }) => {
    try {
      const c = new Chess();
      c.loadPgn(game.pgn);
      const moves = c.history({ verbose: true });
      const fens = [moves[0].before, ...moves.map((m) => m.after)];
      const opening = findOpening(moves.map((m) => m.san));
      return buildReview(fens, moves, evals, opening.plies).moves
        .map((m, i) => ({ m, ply: i + 1 }))
        .filter(({ m }) => m.color === game.color && BAD.includes(m.cls) && m.bestUci && m.bestUci !== m.uci)
        .sort((a, b) => (b.m.winBefore - b.m.winAfter) - (a.m.winBefore - a.m.winAfter))
        .map(({ m, ply }) => ({
          key: `${game.id}:${ply}`, fen: m.fenBefore, color: m.color, cls: m.cls, opp: game.opp, moveNo: Math.ceil(ply / 2),
          playedUci: m.uci, playedSan: m.san, bestUci: m.bestUci, bestSan: m.bestSan, scoreBefore: m.scoreBefore,
        }));
    } catch {
      return [];
    }
  });
}
