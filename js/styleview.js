/** Seite „Spielstil-Analyse“: wertet die letzten Partien aus und zeigt Stärken und Tipps */
import { Chess } from '../vendor/chess.js';
import { loadGames } from './chesscom.js';
import { createEngine } from './engine.js';
import { buildReview, terminalScore } from './review.js';
import { gameStats, analyseStyle, historyStats } from './playstyle.js';
import { findOpening } from './openings.js';
import { talk } from './avatar.js';

const CACHE = 'schachcoach-style';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE)) || {}; } catch { return {}; } };
const writeCache = (c) => { try { localStorage.setItem(CACHE, JSON.stringify(Object.fromEntries(Object.entries(c).slice(-150)))); } catch { /* Speicher voll */ } };

export function createStyleView({ config, practise }) {
  const $ = (id) => document.getElementById(id);
  let run = 0, engines = [];

  const stop = () => { run++; engines.forEach((e) => e.quit()); engines = []; };

  function say(text, mood = 'happy') {
    const face = document.querySelector('#style .coach .avatar');
    face.dataset.mood = mood;
    talk(face, text);
    $('ssay').textContent = text;
  }

  async function analyseGame(engine, game) {
    const chess = new Chess();
    chess.loadPgn(game.pgn);
    const moves = chess.history({ verbose: true });
    if (moves.length < 6) return null;
    const fens = [moves[0].before, ...moves.map((m) => m.after)];
    const evals = [];
    for (const fen of fens) evals.push(terminalScore(new Chess(fen)) ? { lines: [] } : await engine.analyse(fen, { depth: 10, movetime: 200 }));
    return gameStats(game, buildReview(fens, moves, evals, findOpening(moves.map((m) => m.san)).plies));
  }

  async function start(user) {
    stop();
    const token = run;
    $('sresult').innerHTML = '';
    $('sprogressBox').hidden = false;
    $('sprogress').value = 0;
    say(`${config.name ? `${config.name}, ich` : 'Ich'} schaue mir deine Partien an. Das dauert ein bisschen.`, 'think');
    try {
      const games = await loadGames(user, 200);
      if (token !== run) return;
      if (!games.length) throw new Error('Ich habe noch keine Partien von dir gefunden.');
      const wanted = games.slice(0, Number($('scount').value));
      const cache = readCache();
      const queue = wanted.filter((g) => !(g.id in cache));
      let done = wanted.length - queue.length;
      const progress = () => {
        $('sprogress').value = done / wanted.length;
        $('sstatus').textContent = `Partie ${done} von ${wanted.length} ausgewertet`;
      };
      progress();
      if (queue.length) {
        const size = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1, queue.length));
        const made = await Promise.allSettled(Array.from({ length: size }, () => createEngine({ lite: true, threads: 1 })));
        const ready = made.filter((r) => r.status === 'fulfilled').map((r) => r.value);
        if (token !== run) return ready.forEach((e) => e.quit());
        engines = ready;
        if (!engines.length) throw new Error('Die Engine konnte nicht starten.');
        await Promise.all(engines.map(async (engine) => {
          for (let game = queue.shift(); game && token === run; game = queue.shift()) {
            try { cache[game.id] = await analyseGame(engine, game); } catch { cache[game.id] = null; }
            if (token !== run) return;
            done++;
            progress();
            writeCache(cache);
          }
        }));
        if (token !== run) return;
        engines.forEach((e) => e.quit());
        engines = [];
      }
      const report = analyseStyle(wanted.map((g) => cache[g.id]).filter(Boolean), config.name);
      if (!report) throw new Error('Deine Partien sind noch zu kurz für eine Auswertung.');
      render(report, historyStats(games), games[0].myRating);
    } catch (err) {
      if (token !== run) return;
      $('sprogressBox').hidden = true;
      say(err.message || 'Das hat leider nicht geklappt.', 'sad');
    }
  }

  function render(r, history, rating) {
    $('sprogressBox').hidden = true;
    say(`${r.type.text} Ich habe ${r.games} Partien genau angeschaut, deine durchschnittliche Genauigkeit liegt bei ${r.accuracy.toFixed(1)} Prozent.`, 'wow');
    const score = (x) => (x.games ? `${x.score} % aus ${x.games} Partien` : 'keine Partien');
    $('sresult').innerHTML = `
      <section class="card center"><div class="typeIcon">${r.type.icon}</div><h2>${esc(r.type.title)}</h2></section>
      <section class="card"><h2>Deine Werte</h2>${r.skills.map((s) => `<div class="skill"><span>${s.label}</span><div><i style="width:${s.value}%"></i></div><b>${s.value}</b></div>`).join('')}</section>
      <section class="card"><h2>💪 Deine Superkräfte</h2>${r.strengths.map((s) => `<h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>`).join('')}</section>
      <section class="card"><h2>🎯 Daran kannst du wachsen</h2>${r.tips.map((t) => `<h3>${esc(t.title)}</h3><p>${esc(t.text)}</p>`).join('')}
        ${r.tips.some((t) => t.puzzles) ? '<button class="primary" id="spractise">Passende Aufgaben üben</button>' : ''}</section>
      <section class="card"><h2>📊 Bilanz deiner letzten ${history.total} Partien</h2>
        <p>Gesamt: <b>${score(history.all)}</b><br>Mit Weiß: ${score(history.colors.w)}<br>Mit Schwarz: ${score(history.colors.b)}</p>
        ${history.openings.length ? `<h3>Deine häufigsten Eröffnungen</h3><p>${history.openings.slice(0, 4).map((o) => `${esc(o.name)}: ${score(o)}`).join('<br>')}</p>` : ''}
        <p class="muted">Die Prozentzahl ist die Punkteausbeute: Sieg zählt 1, Remis ½.</p></section>`;
    const button = $('spractise');
    if (button) button.onclick = () => practise(rating);
  }

  return { start, stop };
}
