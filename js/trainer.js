/** Taktikaufgaben mit wählbarer Elo-Stärke */
import { Chess } from '../vendor/chess.js';
import { createBoard } from './board.js';
import { pickPuzzle, puzzleRating, startPuzzle, tryMove } from './puzzles.js';
import { sanDe, lineFrom } from './coach.js';
import { talk } from './avatar.js';
import { winPct } from './review.js';

const THEMES = { fork: 'Gabel', pin: 'Fesselung', skewer: 'Spieß', discoveredAttack: 'Abzugsangriff', doubleCheck: 'Doppelschach', mateIn1: 'Matt in 1', mateIn2: 'Matt in 2', mateIn3: 'Matt in 3', backRankMate: 'Grundreihenmatt', smotheredMate: 'ersticktes Matt', hangingPiece: 'ungedeckte Figur', sacrifice: 'Opfer', deflection: 'Ablenkung', attraction: 'Hinlenkung', trappedPiece: 'gefangene Figur', promotion: 'Umwandlung', endgame: 'Endspiel', zugzwang: 'Zugzwang', clearance: 'Räumung', interference: 'Unterbrechung', xRayAttack: 'Röntgenangriff', quietMove: 'stiller Zug', defensiveMove: 'Verteidigung', intermezzo: 'Zwischenzug' };

export function createTrainer({ config, load, save, voice, mistakes, evaluate }) {
  const $ = (id) => document.getElementById(id);
  const board = createBoard($('pboard'));
  let list = null, state = null, run = 0, clean = true, streak = 0, flip = false;
  let mine = false, current = null, skipped = new Set();   // Modus „Deine Fehler“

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

  /* ---------- Deine Fehler ---------- */

  const openMistakes = () => { const fixed = new Set(load().fixed || []); const all = mistakes(); return { all, open: all.filter((m) => !fixed.has(m.key)) }; };

  function mineStats() {
    const { all, open } = openMistakes();
    $('modeMine').textContent = `Deine Fehler (${open.length})`;
    $('mineStats').textContent = `Verbessert: ${all.length - open.length} von ${all.length}. Die Stellungen stammen aus deinen zuletzt analysierten Partien.`;
  }

  function nextMistake() {
    const { all, open } = openMistakes();
    mineStats();
    let rest = open.filter((m) => !skipped.has(m.key));
    if (!rest.length) { skipped = new Set(); rest = open; }
    current = rest[0] || null;
    if (!current) {
      board.set({ fen: new Chess().fen() });
      $('pinfo').textContent = '';
      if (!all.length) return say(call('Hier gibt es noch nichts. Analysiere zuerst eine Partie, dann üben wir deine Fehler.'), 'think');
      say(call('Alle Fehler verbessert. Stark!'), 'wow');
      return actions(['Alle noch einmal', () => { save({ fixed: [] }); nextMistake(); }, true]);
    }
    flip = current.color === 'b';
    askMistake();
    say(call(`Hier hast du ${sanDe(current.playedSan)} gespielt. Findest du etwas Besseres?`), 'think');
    $('pinfo').textContent = `Partie gegen ${current.opp}, Zug ${current.moveNo} · du spielst ${current.color === 'w' ? 'Weiß' : 'Schwarz'}`;
  }

  function askMistake() {
    board.set({ fen: current.fen, flip });
    board.onMove(answerMistake);
    const m = current;
    actions(['Tipp', () => { board.set({ fen: m.fen, flip, hint: m.bestUci.slice(0, 2) }); say('Schau dir diese Figur genauer an.', 'think'); }],
      ['Lösung', () => {
        board.onMove(null);
        board.set({ fen: m.fen, flip, arrow: [m.bestUci.slice(0, 2), m.bestUci.slice(2, 4)] });
        say(`Besser war ${sanDe(m.bestSan)}.`, 'think');
        actions(['Nächster Fehler', skip, true]);
      }],
      ['Überspringen', skip]);
  }

  function skip() { run++; skipped.add(current.key); nextMistake(); }

  async function answerMistake(move) {
    const token = run, m = current;
    board.onMove(null);
    const uci = move.from + move.to + (move.promotion || '');
    show(move.after, uci);
    const again = (text) => { say(text, 'sad'); actions(['Noch einmal', askMistake, true], ['Überspringen', skip]); };
    const solved = (text) => {
      save({ fixed: [...new Set([...(load().fixed || []), m.key])].slice(-500) });
      voice?.play('geloest');
      mineStats();
      say(call(text), 'wow');
      actions(['Nächster Fehler', nextMistake, true]);
    };
    const after = new Chess(move.after);
    if (uci === m.bestUci || after.isCheckmate()) return solved(`Genau so! ${sanDe(move.san)} war der Zug.`);
    if (uci === m.playedUci) return again('Das war der Zug aus der Partie. Finde etwas Besseres!');
    say('Mal sehen …', 'think');
    actions();
    try {
      const score = after.isDraw() ? { cp: 0 } : (await evaluate(move.after)).lines[0].score;
      if (token !== run || current !== m) return;
      const pov = (s) => (m.color === 'w' ? winPct(s) : 100 - winPct(s));
      if (pov(m.scoreBefore) - pov(score) <= 5) solved(`${sanDe(move.san)} ist auch gut! Noch etwas stärker wäre ${sanDe(m.bestSan)}.`);
      else again(`${sanDe(move.san)} löst es noch nicht.`);
    } catch {
      if (token === run && current === m) again('Ich konnte den Zug nicht prüfen. Probier es noch einmal.');
    }
  }

  function setMode(value) {
    mine = value;
    $('modeNew').classList.toggle('on', !mine);
    $('modeMine').classList.toggle('on', mine);
    $('newBox').hidden = mine;
    $('mineStats').hidden = !mine;
    state = null;
    voice?.stop();
    next();
  }
  $('modeNew').onclick = () => setMode(false);
  $('modeMine').onclick = () => setMode(true);

  async function next() {
    const token = ++run;
    board.onMove(null);
    actions();
    if (mine) return nextMistake();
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
    open() { stats(); mineStats(); if (mine || !state || !$('pactions').children.length) next(); },
    stop() { run++; state = null; voice?.stop(); },
  };
}
