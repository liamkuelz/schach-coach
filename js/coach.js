import { Chess } from '../vendor/chess.js';
import { see, VALUE } from './review.js';

const NAME = { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' };
const AKK = { p: 'den Bauern', n: 'den Springer', b: 'den Läufer', r: 'den Turm', q: 'die Dame', k: 'den König' };
const POSS = { p: 'Dein Bauer', n: 'Dein Springer', b: 'Dein Läufer', r: 'Dein Turm', q: 'Deine Dame', k: 'Dein König' };
const THEIR = { p: 'Der Bauer', n: 'Der Springer', b: 'Der Läufer', r: 'Der Turm', q: 'Die Dame', k: 'Der König' };

export const sanDe = (san) => (san || '').replace(/^O-O-O/, '0-0-0').replace(/^O-O/, '0-0')
  .replace(/[KQRBN]/g, (c) => ({ K: 'K', Q: 'D', R: 'T', B: 'L', N: 'S' })[c]);

const pick = (list, n) => list[n % list.length];
const move = (fen, uci) => {
  if (!uci) return null;
  try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch { return null; }
};

/** Figuren (ab Springer, oder König), die nach `uci` von der gezogenen Figur gleichzeitig angegriffen werden */
function forked(fen, uci) {
  const c = new Chess(fen);
  const m = move(fen, uci);
  if (!m) return [];
  c.move({ from: m.from, to: m.to, promotion: m.promotion });
  const by = m.color, hit = [];
  for (const row of c.board()) for (const p of row) {
    if (!p || p.color === by || p.type === 'p') continue;
    if (c.attackers(p.square, by).includes(m.to) && (p.type === 'k' || VALUE[p.type] > VALUE[m.piece] || !c.isAttacked(p.square, p.color))) hit.push(p.type);
  }
  return hit.length >= 2 ? hit : [];
}

/** Was der Zug sichtbar leistet, als Halbsatz ohne Subjekt */
function ideas(fen, uci) {
  const m = move(fen, uci);
  if (!m) return [];
  const after = new Chess(fen);
  after.move({ from: m.from, to: m.to, promotion: m.promotion });
  const out = [];
  if (after.isCheckmate()) return ['setzt matt'];
  if (m.san.startsWith('O-O')) out.push('bringt den König in Sicherheit und aktiviert den Turm');
  if (m.promotion) out.push('verwandelt den Bauern');
  if (m.captured) out.push(`schlägt ${AKK[m.captured]}`);
  const fork = forked(fen, uci);
  if (fork.length) out.push(`greift gleichzeitig ${fork.slice(0, 2).map((t) => AKK[t]).join(' und ')} an`);
  if (after.isCheck()) out.push('gibt Schach');
  const home = m.color === 'w' ? '1' : '8';
  if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === home) out.push(`entwickelt den ${NAME[m.piece]}`);
  if (m.piece === 'p' && ['d4', 'e4', 'd5', 'e5'].includes(m.to)) out.push('besetzt das Zentrum');
  if (!out.length) {
    for (const row of after.board()) for (const p of row) {
      if (out.length || !p || p.color === m.color || p.type === 'p' || p.type === 'k') continue;
      if (after.attackers(p.square, m.color).includes(m.to) && VALUE[p.type] > VALUE[m.piece]) out.push(`greift ${AKK[p.type]} an`);
    }
  }
  return out;
}

const mateIn = (s, color) => (s && !s.winner && s.mate !== undefined && (color === 'w' ? s.mate > 0 : s.mate < 0) ? Math.abs(s.mate) : 0);

/** Spricht die Spielerin mit Namen an: immer bei Höhen und Tiefen, sonst bei jedem dritten Zug */
export function explain(m, opts = {}) {
  const text = describe(m, opts);
  const { mine, name } = opts;
  if (!mine || !name) return text;
  if (!['brilliant', 'great', 'mistake', 'blunder', 'miss'].includes(m.cls) && Math.floor(m.ply / 2) % 3) return text;
  // gewöhnliche Satzanfänge nach dem Komma klein schreiben, Zugnamen bleiben unverändert
  const lower = /^(Der|Das|Ein|Genau|Besser|Sehr|Solide|Stark|Ausgezeichnet|Brillant|Großartig)\b/.test(text);
  return `${name}, ${lower ? text[0].toLowerCase() + text.slice(1) : text}`;
}

function describe(m, { mine, opening } = {}) {
  const other = m.color === 'w' ? 'b' : 'w';
  const who = mine ? 'du' : 'dein Gegner';
  const san = sanDe(m.san);
  const after = new Chess(m.fenAfter);
  const does = ideas(m.fenBefore, m.from + m.to + (m.san.includes('=') ? m.san.split('=')[1][0].toLowerCase() : ''));

  if (after.isCheckmate()) return mine ? `Schachmatt! ${san} beendet die Partie. Stark gemacht!` : `${san} ist Schachmatt. Schau dir an, ab wann der König nicht mehr zu retten war.`;
  if (m.cls === 'book') return `${san} ist ein bekannter Eröffnungszug${opening ? ` (${opening})` : ''}.${does.length ? ` Er ${does[0]}.` : ''}`;
  if (m.cls === 'forced') return `${san} war der einzige erlaubte Zug.`;
  if (m.cls === 'brilliant') return mine ? `Brillant! ${san} gibt Material her, und trotzdem stehst du prima. So etwas sieht nicht jede!` : `Ein brillantes Opfer deines Gegners: ${san}.`;
  if (m.cls === 'great') return `${mine ? 'Großartig!' : 'Stark vom Gegner.'} ${san} war der einzige wirklich gute Zug.${does.length ? ` Er ${does[0]}.` : ''}`;

  const bad = ['inaccuracy', 'mistake', 'blunder', 'miss'].includes(m.cls);
  if (!bad) {
    const praise = m.cls === 'best' ? pick(['Der beste Zug!', 'Genau richtig.', 'Besser geht es nicht.'], m.ply)
      : m.cls === 'excellent' ? pick(['Ausgezeichnet.', 'Sehr stark.'], m.ply) : pick(['Ein guter Zug.', 'Solide gespielt.'], m.ply);
    const why = does.length ? ` ${san} ${does.slice(0, 2).join(' und ')}.` : '';
    const better = m.cls === 'good' && m.bestSan ? ` Noch etwas genauer war ${sanDe(m.bestSan)}.` : '';
    return (mine ? praise : `Dein Gegner spielt ${san}. ${praise}`) + why + better;
  }

  const parts = [{ inaccuracy: `${san} ist ungenau.`, mistake: `${san} ist ein Fehler.`, blunder: `${san} ist ein Patzer.`, miss: `${san} lässt eine Chance liegen.` }[m.cls]];
  const allows = mateIn(m.scoreAfter, other), had = mateIn(m.scoreBefore, m.color);
  const reply = move(m.fenAfter, m.replyUci);
  if (allows && !mateIn(m.scoreBefore, other)) {
    parts.push(`Damit erlaubt ${who === 'du' ? 'du' : 'dein Gegner'} Matt in ${allows}${m.replySan ? `, beginnend mit ${sanDe(m.replySan)}` : ''}.`.replace('erlaubt du', 'erlaubst du'));
  } else if (had && !mateIn(m.scoreAfter, m.color)) {
    parts.push(`Es gab ein Matt in ${had}, beginnend mit ${sanDe(m.bestSan)}.`);
  } else if (reply) {
    const gain = reply.captured ? see(after, reply.to) : 0;
    const fork = forked(m.fenAfter, m.replyUci);
    if (gain >= 2) {
      const subject = (mine ? POSS : THEIR)[reply.captured];
      parts.push(`${subject} auf ${reply.to} ist nicht ausreichend gedeckt: ${sanDe(reply.san)} gewinnt Material.`);
    } else if (fork.length) {
      parts.push(`Jetzt droht ${sanDe(reply.san)} mit einer Gabel gegen ${fork.slice(0, 2).map((t) => AKK[t]).join(' und ')}.`);
    } else if (m.cls !== 'miss') {
      const r = ideas(m.fenAfter, m.replyUci);
      parts.push(`Die beste Antwort ist ${sanDe(reply.san)}${r.length ? `, das ${r[0]}` : ''}.`);
    }
  }
  if (!had && m.bestSan) {
    const best = ideas(m.fenBefore, m.bestUci);
    const lead = mine ? 'Besser war' : 'Besser für den Gegner war';
    parts.push(`${lead} ${sanDe(m.bestSan)}${best.length ? `: Der Zug ${best.slice(0, 2).join(' und ')}` : ''}.`);
  }
  if (!mine) parts.push(pick(['Das ist deine Chance!', 'Nutze das aus.'], m.ply));
  return parts.join(' ');
}

const PHASE = { opening: 'die Eröffnung', middlegame: 'das Mittelspiel', endgame: 'das Endspiel' };

export function summary(review, color, name, result) {
  const acc = review.accuracy[color] ?? 0;
  const hi = name ? `${name}, ` : '';
  let start = result === 'win' ? `${hi}Glückwunsch zum Sieg!` : result === 'loss' ? `${hi}diese Partie ging verloren, aber daraus kannst du viel mitnehmen.` : result === 'draw' ? `${hi}ein Remis mit Lehrstoff.` : `${hi}schauen wir uns die Partie an.`;
  start = start[0].toUpperCase() + start.slice(1);
  const level = acc >= 90 ? 'Das war überragend gespielt.' : acc >= 80 ? 'Du hast sehr sauber gespielt.' : acc >= 70 ? 'Eine ordentliche Leistung.' : acc >= 55 ? 'Da waren gute Ideen dabei, aber auch einige Wackler.' : 'Heute lief es holprig, das passiert jedem.';
  const ph = Object.entries(review.phases[color]).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]);
  const phases = ph.length > 1 ? ` Am stärksten war ${PHASE[ph[0][0]]}, am meisten Luft nach oben hat ${PHASE[ph.at(-1)[0]]}.` : '';
  const blunders = review.counts[color].blunder || 0;
  const tip = blunders ? ` Tipp: Prüfe vor jedem Zug, welche Schachs und Schlagzüge dein Gegner danach hat. ${blunders === 1 ? 'Ein Patzer wäre' : `${blunders} Patzer wären`} so vielleicht vermeidbar gewesen.` : ' Kein einziger Patzer, das ist richtig gut!';
  return `${start} ${level}${phases}${tip}`;
}
