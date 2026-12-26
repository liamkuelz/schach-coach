/** Spielstil-Auswertung über viele Partien (reine Berechnung) */
import { Chess } from '../vendor/chess.js';
import { see } from './review.js';
import { findOpening } from './openings.js';

const clamp = (x) => Math.round(Math.min(100, Math.max(0, x)));
const avg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const PIECE = { p: 'Bauern', n: 'Springer', b: 'Läufer', r: 'Türme', q: 'die Dame', k: 'den König' };

export function gameStats(game, review) {
  const c = game.color;
  const mine = review.moves.filter((m) => m.color === c);
  const hung = [];
  for (const m of mine) {
    if (!['mistake', 'blunder'].includes(m.cls) || !m.replyUci) continue;
    const to = m.replyUci.slice(2, 4);
    const after = new Chess(m.fenAfter);
    const victim = after.get(to);
    if (victim && victim.color === c && see(after, to) >= 2) hung.push(victim.type);
  }
  const count = (cls) => mine.filter((m) => m.cls === cls).length;
  return {
    result: game.result, color: c, moves: mine.length,
    accuracy: review.accuracy[c], phases: review.phases[c],
    blunders: count('blunder'), misses: count('miss'), brilliant: count('brilliant') + count('great'),
    captures: mine.filter((m) => m.san.includes('x')).length,
    checks: mine.filter((m) => /[+#]/.test(m.san)).length,
    castled: mine.some((m) => m.san.startsWith('O-O')),
    earlyQueen: mine.slice(0, 6).some((m) => m.san.startsWith('Q')),
    mated: mine.some((m) => m.san.endsWith('#')),
    comeback: game.result === 'win' && mine.some((m) => m.winAfter < 30),
    thrown: game.result !== 'win' && mine.some((m) => m.winBefore > 75),
    hung,
  };
}

export function historyStats(games) {
  const points = { win: 1, draw: 0.5, loss: 0 };
  const rate = (list) => ({ games: list.length, score: list.length ? Math.round((100 * list.reduce((a, g) => a + (points[g.result] ?? 0.5), 0)) / list.length) : null });
  const byOpening = new Map();
  for (const g of games) {
    let name = null;
    try { const c = new Chess(); c.loadPgn(g.pgn); name = findOpening(c.history()).name; } catch { /* unlesbare Partie */ }
    if (name) byOpening.set(name, [...(byOpening.get(name) || []), g]);
  }
  const openings = [...byOpening].map(([name, list]) => ({ name, ...rate(list) })).sort((a, b) => b.games - a.games);
  return { total: games.length, all: rate(games), colors: { w: rate(games.filter((g) => g.color === 'w')), b: rate(games.filter((g) => g.color === 'b')) }, openings };
}

export function analyseStyle(stats, name) {
  if (!stats.length) return null;
  const n = stats.length;
  const sum = (key) => stats.reduce((a, s) => a + Number(s[key]), 0);
  const moves = Math.max(1, sum('moves'));
  const phase = (p) => avg(stats.map((s) => s.phases[p]).filter((v) => v != null));
  const opening = phase('opening'), middle = phase('middlegame'), end = phase('endgame');
  const attack = clamp((sum('captures') / moves) * 180 + (sum('checks') / moves) * 350);
  const safety = clamp(100 - ((sum('blunders') + sum('misses')) / n) * 28);
  const lost = stats.filter((s) => s.result !== 'win').length;
  const fight = clamp(45 + (sum('comeback') / n) * 250 - (sum('thrown') / Math.max(1, lost)) * 25);
  const length = moves / n;
  const castled = sum('castled') / n;
  const who = name || 'Du';

  const skills = [
    { label: 'Eröffnung', value: opening }, { label: 'Mittelspiel', value: middle }, { label: 'Endspiel', value: end },
    { label: 'Angriffslust', value: attack }, { label: 'Übersicht', value: safety }, { label: 'Kampfgeist', value: fight },
  ].filter((s) => s.value != null).map((s) => ({ ...s, value: clamp(s.value) }));

  const type = attack >= 60 ? { icon: '🔥', title: name ? 'Die Angreiferin' : 'Angriffslustig', text: `${who}, du suchst den Kampf: viele Schlagzüge, viele Schachs. Bei dir wird es selten langweilig.` }
    : fight >= 65 ? { icon: '🦁', title: name ? 'Die Löwin' : 'Löwenherz', text: `${who}, du gibst nicht auf. Auch aus schlechten Stellungen holst du noch Punkte.` }
    : safety >= 70 ? { icon: '🏰', title: 'Die Festung', text: `${who}, du spielst umsichtig und machst deinem Gegner nur wenige Geschenke.` }
    : length >= 38 ? { icon: '🦉', title: name ? 'Die Ausdauernde' : 'Ausdauerprofi', text: `${who}, deine Partien gehen lang. Du hast Geduld und bleibst dran.` }
    : { icon: '🎨', title: name ? 'Die Kreative' : 'Freigeist', text: `${who}, du probierst gern aus und spielst nach Gefühl. Daraus lässt sich viel machen.` };

  // Stärken: die besten Eigenschaften zuerst
  const praise = {
    Eröffnung: 'Du kommst gut aus den Startlöchern: Deine ersten Züge sind solide.',
    Mittelspiel: 'Im Getümmel behältst du den Faden: Das Mittelspiel liegt dir.',
    Endspiel: 'Wenn das Brett leerer wird, spielst du konzentriert zu Ende.',
    Angriffslust: 'Du setzt deinen Gegner unter Druck und wartest nicht nur ab.',
    Übersicht: 'Du übersiehst wenig: Grobe Patzer sind bei dir nicht die Regel.',
    Kampfgeist: 'Du kämpfst weiter, auch wenn es schlecht aussieht.',
  };
  const strengths = [...skills].sort((a, b) => b.value - a.value).slice(0, 3).map((s) => ({ title: s.label, text: praise[s.label] }));
  if (sum('brilliant') >= 3) strengths[2] = { title: 'Geistesblitze', text: `${sum('brilliant')} großartige oder brillante Züge in ${n} Partien. Du siehst Dinge, die andere übersehen.` };

  const hung = stats.flatMap((s) => s.hung);
  const worst = Object.entries(hung.reduce((a, t) => ({ ...a, [t]: (a[t] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])[0];
  const tips = [];
  const add = (weight, title, text, puzzles = false) => tips.push({ weight, title, text, puzzles });
  if (hung.length) add(hung.length / n + 0.5, 'Figuren decken', `${hung.length}-mal stand etwas ungedeckt, am häufigsten ${PIECE[worst[0]]}. Frag dich vor jedem Zug: Wer greift mein Zielfeld an, und wer deckt es?`, true);
  if (sum('misses') + sum('blunders') > 0) add((sum('misses') + sum('blunders')) / n, 'Schachs, Schlagzüge, Drohungen', 'Geh vor deinem Zug diese drei Dinge durch, erst für dich, dann für deinen Gegner. Zehn Taktikaufgaben am Tag trainieren genau das.', true);
  if (sum('thrown') > 0) add((sum('thrown') / n) * 2, 'Gewinne nach Hause bringen', `In ${sum('thrown')} Partien standest du klar besser und hast nicht gewonnen. Wenn du vorne liegst: Figuren tauschen, König sichern, nichts überstürzen.`);
  if (castled < 0.7) add(1 - castled, 'Früher rochieren', `Du hast nur in ${Math.round(castled * 100)} % der Partien rochiert. Bring den König möglichst vor Zug 10 in Sicherheit.`);
  if (sum('earlyQueen') / n > 0.35) add(sum('earlyQueen') / n, 'Die Dame nicht zu früh', 'Deine Dame geht oft früh spazieren und wird dann gejagt. Entwickle erst Springer und Läufer.');
  if (end != null && end < 70) add((70 - end) / 40, 'Endspiele üben', 'Im Endspiel gehört der König in die Mitte, und Freibauern wollen laufen.', true);
  if (opening != null && opening < 80) add((80 - opening) / 40, 'Eröffnungsprinzipien', 'Zentrum besetzen, Leichtfiguren entwickeln, rochieren. Jede Figur möglichst nur einmal ziehen.');
  add(0.03, 'Nachschauen lohnt sich', 'Geh nach verlorenen Partien die Schlüsselmomente durch und probier selbst einen besseren Zug.');
  add(0.02, 'Zeit einteilen', 'Nimm dir in kritischen Stellungen bewusst ein paar Sekunden mehr.');
  add(0.01, 'Dranbleiben', 'Lieber jeden Tag eine Partie in Ruhe als zehn nebenbei.', true);
  tips.sort((a, b) => b.weight - a.weight);

  return { games: n, accuracy: avg(stats.map((s) => s.accuracy)), type, skills, strengths, tips: tips.slice(0, 3) };
}
