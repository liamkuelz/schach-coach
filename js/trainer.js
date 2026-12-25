/** Taktikaufgaben mit wählbarer Elo-Stärke */
import { Chess } from '../vendor/chess.js';
import { createBoard } from './board.js';
import { pickPuzzle, puzzleRating, startPuzzle, tryMove } from './puzzles.js';
import { sanDe, lineFrom } from './coach.js';
import { talk } from './avatar.js';

const THEMES = { fork: 'Gabel', pin: 'Fesselung', skewer: 'Spieß', discoveredAttack: 'Abzugsangriff', doubleCheck: 'Doppelschach', mateIn1: 'Matt in 1', mateIn2: 'Matt in 2', mateIn3: 'Matt in 3', backRankMate: 'Grundreihenmatt', smotheredMate: 'ersticktes Matt', hangingPiece: 'ungedeckte Figur', sacrifice: 'Opfer', deflection: 'Ablenkung', attraction: 'Hinlenkung', trappedPiece: 'gefangene Figur', promotion: 'Umwandlung', endgame: 'Endspiel', zugzwang: 'Zugzwang', clearance: 'Räumung', interference: 'Unterbrechung', xRayAttack: 'Röntgenangriff', quietMove: 'stiller Zug', defensiveMove: 'Verteidigung', intermezzo: 'Zwischenzug' };

export function createTrainer({ config, load, save, voice }) {
  const $ = (id) => document.getElementById(id);
  const board = createBoard($('pboard'));
  let list = null, state = null, run = 0, clean = true, streak = 0, flip = false;

  const later = (ms, fn) => { const token = run; setTimeout(() => { if (token === run) fn(); }, ms); };
  const call = (text) => (config.name ? `${config.name}, ${text[0].toLowerCase()}${text.slice(1)}` : text);

  function say(text, mood = 'happy') {
    const face = document.querySelector('#puzzles .coach .avatar');
    face.dataset.mood = mood;
    talk(face, text);
    $('psay').textContent = text;
  }

  function actions(...items) {
    $('pactions').replaceChildren(...items.map(([label, fn, primary]) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = fn;
      if (primary) b.className = 'primary';
      return b;
    }));
  }

  const stats = () => { $('pstats').textContent = `Gelöst: ${(load().solved || []).length} · Serie ohne Fehler: ${streak}`; };
  const show = (fen, uci) => board.set({ fen, flip, lastMove: uci && [uci.slice(0, 2), uci.slice(2, 4)] });

  async function next() {
    const token = ++run;
    board.onMove(null);
    actions();
    if (!list) {
      say('Ich suche dir eine Aufgabe …', 'think');
      try {
        const res = await fetch('data/puzzles.json');
        if (!res.ok) throw new Error();
        list = await res.json();
      } catch {
        say('Die Aufgaben konnten nicht geladen werden. Bist du online?', 'sad');
        actions(['Noch einmal', next, true]);
        return;
      }
      if (token !== run) return;
    }
    const puzzle = pickPuzzle(list, puzzleRating(Number($('elo').value)), load().solved);
    state = startPuzzle(puzzle);
    clean = true;
    const white = state.fen.split(' ')[1] === 'w';
    flip = !white;
    show(state.before);
    say(call(`Du spielst ${white ? 'Weiß' : 'Schwarz'}. Finde den besten Zug!`));
    $('pinfo').textContent = `Für deine Stärke ${$('elo').value} · Aufgaben-Wertung ${state.rating}`;
    later(600, () => { show(state.fen, state.first); wait(); });
  }

  function wait() {
    board.onMove(answer);
    actions(['Tipp', hint], ['Lösung', solution], ['Überspringen', next]);
  }

  function hint() {
    clean = false;
    board.set({ fen: state.fen, flip, hint: state.moves[state.at].slice(0, 2) });
    say('Schau dir diese Figur genauer an.', 'think');
  }

  function solution() {
    board.onMove(null);
    actions(['Nächste Aufgabe', next, true]);
    streak = 0;
    stats();
    const line = lineFrom(state.fen, state.moves.slice(state.at));
    say(`Die Lösung ist ${line.map((x) => x.san).join(' ')}.`, 'think');
    line.forEach((step, i) => later(800 * (i + 1), () => board.set({ fen: step.fen, flip, lastMove: [step.from, step.to] })));
  }

  function answer(move) {
    board.onMove(null);
    const uci = move.from + move.to + (move.promotion || '');
    const before = state.fen;
    const result = tryMove(state, uci);
    if (!result.ok) {
      clean = false;
      streak = 0;
      stats();
      show(move.after, uci);
      say(call(`${sanDe(move.san)} ist es noch nicht. Versuch es noch einmal.`), 'sad');
      later(900, () => { show(before); wait(); });
      return;
    }
    state = result.state;
    show(result.afterOwn, uci);
    if (!state.done) {
      say(`${sanDe(move.san)} stimmt! Und weiter …`);
      later(600, () => { show(state.fen, result.reply); wait(); });
      return;
    }
    if (result.reply) later(600, () => show(state.fen, result.reply));
    voice?.play('geloest');
    if (clean) streak++;
    save({ solved: [...new Set([...(load().solved || []), state.id])].slice(-2000) });
    stats();
    const themes = state.themes.map((t) => THEMES[t]).filter(Boolean);
    say(call(`${clean ? 'Perfekt gelöst!' : 'Geschafft!'}${themes.length ? ` Thema: ${themes.join(', ')}.` : ''}`), 'wow');
    actions(['Nächste Aufgabe', next, true]);
  }

  $('elo').value = load().elo || 1000;
  $('eloValue').textContent = $('elo').value;
  $('elo').oninput = () => { $('eloValue').textContent = $('elo').value; };
  $('elo').onchange = () => { save({ elo: Number($('elo').value) }); next(); };

  return {
    open() { stats(); if (!state) next(); else if (!$('pactions').children.length) next(); },
    stop() { run++; state = null; voice?.stop(); },
  };
}
