import { Chess } from '../vendor/chess.js';
import config from './config.js';
import { loadGames } from './chesscom.js';
import { createEngine } from './engine.js';
import { createBoard, BADGE } from './board.js';
import { buildReview, terminalScore, winPct, uciOf, estimateElo } from './review.js';
import { dance } from './party.js';
import { createVoice, kindFor, endKind, clipUrl } from './voice.js';
import { createTrainer } from './trainer.js';
import { initSound } from './sound.js';
import { collectMistakes } from './mistakes.js';
import { mergeProgress, renderProgress } from './progress.js';
import { createStyleView } from './styleview.js';
import { explain, summary, sanDe, why, lineFrom } from './coach.js';
import { findOpening } from './openings.js';
import { renderGames } from './gamelist.js';
import { mountAvatars, moodFor, talk, hush } from './avatar.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const LEVELS = { fast: { lite: true, depth: 12, movetime: 400 }, deep: { lite: false, depth: 16, movetime: 1000 }, max: { lite: false, depth: 22, movetime: 10000 } };
const STORE = 'schachcoach';
const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
const save = (patch) => { try { localStorage.setItem(STORE, JSON.stringify({ ...load(), ...patch })); } catch { /* Speicher voll oder gesperrt */ } };

const board = createBoard($('board'));
let engine = null, engineLevel = null, starting = null;
const coachFace = () => document.querySelector('#review .coach .avatar');
const voice = createVoice({
  enabled: () => config.personal && $('voice').checked,
  onStart: () => coachFace().classList.add('talking'),
  onEnd: () => hush(coachFace()),
});
let trainer = null, styleView = null, styleUser = '';
let run = 0;          // erhöht sich, um eine laufende Analyse abzubrechen
let cur = null;       // { game, review, opening, ply, flip, retry }

function show(view) {
  for (const v of ['start', 'loading', 'review', 'puzzles', 'style']) $(v).hidden = v !== view;
  if (view !== 'style') styleView?.stop();
  $('tabPuzzles').classList.toggle('on', view === 'puzzles');
  $('tabGames').classList.toggle('on', view !== 'puzzles');
  if (view !== 'puzzles') trainer?.stop();
}

async function getEngine(level) {
  const lite = LEVELS[level].lite;
  if (engine && engineLevel === lite) return engine;
  engine?.quit();
  engine = null;
  $('loadText').textContent = 'Stockfish wird geladen …';
  engine = await createEngine({ lite, onProgress: (p) => { $('progress').value = p; } });
  engineLevel = lite;
  return engine;
}

/* ---------- Startseite ---------- */

let loaded = [];
// Schon analysierte Partien öffnen sofort; in der Liste bekommen sie ein Häkchen
function showProgress() {
  renderProgress($('progressBox'), mergeProgress(load().progress, load().archive));
}

function renderList() {
  showProgress();
  const analysed = new Map((load().archive || []).map((x) => [x.game.id, x]));
  renderGames($('games'), loaded, { analysed, onPick: analyse });
}

$('userForm').onsubmit = async (e) => {
  e.preventDefault();
  const user = $('user').value.trim();
  if (!user) return;
  $('status').textContent = 'Lade Partien …';
  $('games').replaceChildren();
  $('styleRow').hidden = true;
  try {
    const games = await loadGames(user);
    save({ user });
    styleUser = user;
    $('styleRow').hidden = !games.length;
    $('status').textContent = games.length ? 'Tippe eine Partie an.' : 'Noch keine Partien gefunden.';
    loaded = games;
    renderList();
  } catch (err) {
    $('status').textContent = err.message;
  }
};

const known = (name) => (name && name !== '?' ? name : '');
$('pgnFile').onchange = async (e) => { const f = e.target.files[0]; if (f) $('pgn').value = await f.text(); };
$('pgnGo').onclick = () => {
  const pgn = $('pgn').value.trim();
  const color = $('pgnColor').value;
  try {
    const c = new Chess();
    c.loadPgn(pgn);
    if (!c.history().length) throw new Error('leer');
    const h = c.header();
    const result = h.Result === '1/2-1/2' ? 'draw' : h.Result === '1-0' ? (color === 'w' ? 'win' : 'loss') : h.Result === '0-1' ? (color === 'b' ? 'win' : 'loss') : null;
    analyse({ id: pgn, pgn, color, result, me: known(color === 'w' ? h.White : h.Black) || config.name || 'Du', opp: known(color === 'w' ? h.Black : h.White) || 'Gegner', date: Date.now() });
  } catch {
    alert('Diese PGN kann ich nicht lesen. Kopiere bitte die komplette Partie.');
  }
};

/* ---------- Spielstil ---------- */

function openStyle() {
  run++;
  cur = null;
  voice.stop();
  show('style');
  styleView.start(styleUser);
}
$('styleBtn').onclick = openStyle;
$('sagain').onclick = openStyle;
$('scancel').onclick = () => goHome();

/* ---------- Analyse ---------- */

function parse(pgn) {
  const c = new Chess();
  c.loadPgn(pgn);
  const moves = c.history({ verbose: true });
  return { moves, fens: moves.length ? [moves[0].before, ...moves.map((m) => m.after)] : [] };
}

async function analyse(game) {
  const known = (load().archive || []).find((a) => a.game.id === game.id);
  const level = $('strength').value;
  if (known && known.level === level) return openReview(known.game, known.evals);
  const mine = ++run;
  show('loading');
  $('progress').value = 0;
  try {
    const { moves, fens } = parse(game.pgn);
    if (!moves.length) throw new Error('In dieser Partie wurde noch kein Zug gespielt.');
    const eng = await getEngine(level);
    const evals = [];
    for (let i = 0; i < fens.length; i++) {
      if (mine !== run) return;
      $('loadText').textContent = `${config.coachName} denkt nach … Stellung ${i + 1} von ${fens.length}`;
      $('progress').value = i / fens.length;
      evals.push(terminalScore(new Chess(fens[i])) ? { lines: [] } : await eng.analyse(fens[i], LEVELS[level]));
    }
    if (mine !== run) return;
    openReview(game, evals);
    const entry = { game, evals: cur.evals, level, accuracy: cur.review.accuracy[game.color] ?? 0, elo: cur.elo[game.color] };
    save({ progress: mergeProgress(mergeProgress(load().progress, load().archive), [entry]) });
    save({ archive: [entry, ...(load().archive || []).filter((a) => a.game.id !== game.id)].slice(0, 20) });
  } catch (err) {
    if (mine !== run) return;
    engine?.quit();
    engine = null;
    show('start');
    $('status').textContent = err.message || 'Die Analyse hat nicht geklappt.';
  }
}

$('cancel').onclick = () => { run++; engine?.quit(); engine = null; show('start'); };

function openReview(game, evals) {
  const { moves, fens } = parse(game.pgn);
  const opening = findOpening(moves.map((m) => m.san));
  // nur behalten, was die Auswertung braucht
  const slim = evals.map((e) => ({ lines: e.lines.map((l) => ({ score: l.score, pv: l.pv.slice(0, 6) })) }));
  cur = { game, evals: slim, fens, opening, review: buildReview(fens, moves, slim, opening.plies), ply: 0, flip: game.color === 'b', retry: null, playing: 0, danced: false };
  const end = terminalScore(new Chess(fens.at(-1)));
  if (!game.result && end) cur.game = { ...game, result: end.winner === 'd' ? 'draw' : end.winner === game.color ? 'win' : 'loss' };
  const { accuracy, moves: done } = cur.review;
  const count = (c) => done.filter((m) => m.color === c).length;
  cur.elo = { [game.color]: estimateElo(accuracy[game.color], game.myRating, count(game.color)), [game.color === 'w' ? 'b' : 'w']: estimateElo(accuracy[game.color === 'w' ? 'b' : 'w'], game.oppRating, count(game.color === 'w' ? 'b' : 'w')) };
  $('opening').textContent = opening.name || 'Eröffnung';
  $('engineInfo').textContent = engine ? `Analysiert mit ${engine.name}` : 'Gespeicherte Analyse';
  renderCounts();
  renderMoves();
  show('review');
  goto(0);
}

/* ---------- Auswertung ---------- */

function renderCounts() {
  const { review, game } = cur;
  const me = game.color, op = me === 'w' ? 'b' : 'w';
  const pct = (v) => (v == null ? '–' : v.toFixed(1));
  const rows = [`<tr><th></th><th>${esc(game.me)}</th><th>${esc(game.opp)}</th></tr>`,
    `<tr><td><b>Spielstärke (Elo, geschätzt)</b></td><td><b>${cur.elo[me] ?? '–'}</b></td><td>${cur.elo[op] ?? '–'}</td></tr>`,
    `<tr><td><b>Genauigkeit</b></td><td><b>${pct(review.accuracy[me])}</b></td><td>${pct(review.accuracy[op])}</td></tr>`];
  for (const [key, label] of [['opening', 'Eröffnung'], ['middlegame', 'Mittelspiel'], ['endgame', 'Endspiel']]) {
    rows.push(`<tr><td>${label}</td><td>${pct(review.phases[me][key])}</td><td>${pct(review.phases[op][key])}</td></tr>`);
  }
  for (const [key, b] of Object.entries(BADGE)) {
    rows.push(`<tr><td><span class="dot" style="color:${b.color}">${b.sym}</span> ${b.label}</td><td>${review.counts[me][key] || 0}</td><td>${review.counts[op][key] || 0}</td></tr>`);
  }
  $('counts').innerHTML = rows.join('');
}

function renderMoves() {
  const items = [];
  cur.review.moves.forEach((m, i) => {
    if (m.color === 'w' || i === 0) {
      items.push(`<li class="num">${Number(m.fenBefore.split(' ')[5])}.</li>`);
      if (m.color === 'b') items.push('<li></li>');
    }
    const b = BADGE[m.cls];
    items.push(`<li><button data-ply="${i + 1}"><span class="dot" style="color:${b.color}">${b.sym}</span>${sanDe(m.san)}</button></li>`);
  });
  $('moves').innerHTML = items.join('');
}

const scoreText = (s) => {
  if (s.winner) return s.winner === 'd' ? '½' : s.winner === 'w' ? '1-0' : '0-1';
  if (s.mate !== undefined) return `M${Math.abs(s.mate)}`;
  return `${s.cp >= 0 ? '+' : ''}${(s.cp / 100).toFixed(1)}`;
};

function renderEval(score) {
  $('evalBar').firstElementChild.style.height = `${winPct(score)}%`;
  $('evalBar').lastElementChild.textContent = scoreText(score).replace('+', '');
  $('evalBar').classList.toggle('flipped', cur.flip);
}

function renderGraph() {
  const { scores, moves } = cur.review;
  const x = (i) => (i / Math.max(1, scores.length - 1)) * 300;
  const y = (s) => 80 - winPct(s) * 0.8;
  const pts = scores.map((s, i) => `${x(i)},${y(s)}`).join(' ');
  const dots = moves.map((m, i) => (['brilliant', 'great', 'mistake', 'blunder', 'miss'].includes(m.cls)
    ? `<circle cx="${x(i + 1)}" cy="${y(scores[i + 1])}" r="2.5" fill="${BADGE[m.cls].color}"/>` : '')).join('');
  $('graph').innerHTML = `<polygon points="0,80 ${pts} 300,80" fill="#f6f4f8"/><line x1="0" y1="40" x2="300" y2="40" stroke="#888" stroke-width=".5"/>${dots}<line x1="${x(cur.ply)}" y1="0" x2="${x(cur.ply)}" y2="80" stroke="#b48ad8" stroke-width="1.5"/>`;
}

function players() {
  const { game, flip } = cur;
  const mine = `<span>${esc(game.me)}</span><span class="muted">${esc(game.myRating || '')}</span>`;
  const theirs = `<span>${esc(game.opp)}</span><span class="muted">${esc(game.oppRating || '')}</span>`;
  const myBottom = flip === (game.color === 'b');
  $('bottomPlayer').innerHTML = myBottom ? mine : theirs;
  $('topPlayer').innerHTML = myBottom ? theirs : mine;
}

function say(text, cls, mood = 'happy') {
  const face = document.querySelector('#review .coach .avatar');
  face.dataset.mood = mood;
  talk(face, text);
  $('coachName').textContent = config.coachName;
  $('say').textContent = text;
  $('verdict').textContent = cls ? BADGE[cls].label : '';
  $('verdict').style.background = cls ? BADGE[cls].color : '';
}

function actions(...list) {
  $('actions').replaceChildren(...list.filter(Boolean).map(([label, fn, primary]) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = fn;
    if (primary) b.className = 'primary';
    return b;
  }));
}

const isKey = (m) => m.color === cur.game.color && ['brilliant', 'great', 'mistake', 'blunder', 'miss'].includes(m.cls);

function nextKey() {
  const i = cur.review.moves.findIndex((m, idx) => idx >= cur.ply && isKey(m));
  if (i >= 0) return goto(i + 1);
  goto(cur.review.moves.length);
  say('Das waren alle Schlüsselmomente. Such dir gern die nächste Partie aus!');
  actions(['Neue Partie', goHome, true]);
  cur.danced = false;
  celebrate();
}

function goto(ply) {
  const { review, fens, game } = cur;
  cur.ply = Math.max(0, Math.min(review.moves.length, ply));
  cur.retry = null;
  cur.playing++;
  cur.explore = [];
  board.onMove(freeMove);
  const m = review.moves[cur.ply - 1];
  const bad = m && ['inaccuracy', 'mistake', 'blunder', 'miss'].includes(m.cls);
  board.set({ fen: fens[cur.ply], flip: cur.flip, lastMove: m && [m.from, m.to], badge: m?.cls });
  renderEval(review.scores[cur.ply]);
  renderGraph();
  players();
  for (const b of $('moves').querySelectorAll('button')) b.classList.toggle('on', Number(b.dataset.ply) === cur.ply);
  const on = $('moves').querySelector('.on');
  if (on) $('moves').scrollTop = on.parentElement.offsetTop - 80;
  if (!m) {
    voice.play('start');
    const elo = cur.elo[game.color];
    say(summary(review, game.color, config.name, game.result) + (elo ? ` In dieser Partie hast du ungefähr auf dem Niveau von ${elo} Elo gespielt${review.moves.length < 20 ? ', bei so wenigen Zügen ist das aber sehr grob' : ''}.` : ''));
    actions(['Schlüsselmomente ansehen', nextKey, true], ['Von vorne durchgehen', () => goto(1)]);
    return;
  }
  const mine = m.color === game.color;
  say(explain(m, { mine, opening: cur.opening.name, name: config.name }), m.cls, moodFor(m.cls, mine));
  actions(
    bad && mine && ['Nochmal versuchen', () => startRetry(cur.ply), true],
    !m.isBest && m.bestUci && ['Besten Zug zeigen', () => showBest(m)],
    m.replyUci && ['Was passiert jetzt?', () => { board.set({ fen: m.fenAfter, flip: cur.flip }); engineMove(m.fenAfter, m.replyUci); }],
    ['Warum?', () => explainWhy(cur.ply), true],
    ['Nächster Schlüsselmoment', nextKey],
  );
  if (cur.ply === review.moves.length && game.result === 'win' && !cur.danced) { voice.stop(); celebrate(); return; }
  const over = cur.ply === review.moves.length && (game.result === 'loss' || game.result === 'draw');
  voice.play(over ? endKind(game.result) : kindFor(m.cls, mine));
}

function celebrate() {
  if (!config.personal || cur.game.result !== 'win' || cur.danced) return;
  cur.danced = true;
  // Engine vorher beenden: zusammen mit der 3D-Grafik wird Handys sonst der Speicher knapp (Seite stürzt ab).
  // Sie startet beim nächsten selbst gezogenen Zug von allein neu.
  engine?.quit();
  engine = null;
  dance(config.name, $('voice').checked ? clipUrl('sieg') : null);
}

function explainWhy(ply) {
  const m = cur.review.moves[ply - 1];
  const mine = m.color === cur.game.color;
  say(why(m, { mine }), m.cls, moodFor(m.cls, mine));
  actions(
    ['Folge abspielen', () => playLine(m, [m.uci, ...m.replyPv.slice(0, 4)]), true],
    !m.isBest && m.bestUci && ['Bessere Folge abspielen', () => playLine(m, m.bestPv.slice(0, 5))],
    ['Zurück zum Zug', () => goto(ply)],
  );
}

/** Spielt eine Zugfolge Schritt für Schritt auf dem Brett vor */
function playLine(m, ucis) {
  const game = cur, run = ++cur.playing;
  const line = lineFrom(m.fenBefore, ucis);
  board.set({ fen: m.fenBefore, flip: cur.flip });
  line.forEach((step, i) => setTimeout(() => {
    if (cur === game && cur.playing === run) board.set({ fen: step.fen, flip: cur.flip, lastMove: [step.from, step.to] });
  }, 700 * (i + 1)));
}

function showBest(m) {
  board.set({ fen: m.fenBefore, flip: cur.flip, arrow: [m.bestUci.slice(0, 2), m.bestUci.slice(2, 4)] });
}

function startRetry(ply) {
  cur.playing++;
  const m = cur.review.moves[ply - 1];
  cur.retry = m;
  const base = { fen: m.fenBefore, flip: cur.flip };
  const ask = () => {
    board.set(base);
    renderEval(m.scoreBefore);
    board.onMove(answer);
    actions(['Tipp', () => { board.set({ ...base, hint: m.bestUci.slice(0, 2) }); say(`${config.name ? `${config.name}, schau` : 'Schau'} dir diese Figur genauer an.`); }],
      ['Lösung', () => { showBest(m); say(`Der beste Zug war ${sanDe(m.bestSan)}.`); }],
      ['Zurück zur Partie', () => goto(ply)]);
  };
  const answer = async (move) => {
    board.onMove(null);
    const c = new Chess(m.fenBefore);
    c.move({ from: move.from, to: move.to, promotion: move.promotion });
    board.set({ fen: c.fen(), flip: cur.flip, lastMove: [move.from, move.to] });
    const done = (text, cls) => { board.set({ fen: c.fen(), flip: cur.flip, lastMove: [move.from, move.to], badge: cls }); say(text, cls, moodFor(cls, true)); voice.play(kindFor(cls, true)); actions(['Weiter', nextKey, true], ['Zurück zur Partie', () => goto(ply)]); };
    const again = (text) => { say(text, undefined, 'think'); actions(['Noch einmal', () => { ask(); say('Neuer Versuch: Du bist am Zug.'); }, true], ['Zurück zur Partie', () => goto(ply)]); };
    if (uciOf(move) === m.bestUci || c.isCheckmate()) return done(`Ja${config.name ? `, ${config.name}` : ''}! ${sanDe(move.san)} ist genau der Zug. Richtig gut gesehen.`, 'best');
    if (uciOf(move) === m.uci) return again('Das war der Zug aus der Partie. Finde etwas Besseres!');
    say('Mal sehen …', undefined, 'think');
    actions();
    try {
      const eng = engine || await createEngine({ lite: true });
      if (!engine) { engine = eng; engineLevel = true; }
      const score = terminalScore(c) || (await eng.analyse(c.fen(), { depth: 14, movetime: 2000 })).lines[0].score;
      if (cur.retry !== m) return;
      const pov = (s) => (m.color === 'w' ? winPct(s) : 100 - winPct(s));
      if (pov(m.scoreBefore) - pov(score) <= 5) done(`${sanDe(move.san)} ist auch gut! Noch etwas stärker wäre ${sanDe(m.bestSan)}.`, 'excellent');
      else again(`${sanDe(move.san)} löst es noch nicht.`);
    } catch {
      if (cur.retry === m) again('Ich konnte den Zug nicht prüfen. Probier es noch einmal.');
    }
  };
  ask();
  say(`${config.name ? `${config.name}, du` : 'Du'} bist am Zug (${m.color === 'w' ? 'Weiß' : 'Schwarz'}). Findest du etwas Besseres als ${sanDe(m.san)}? Tippe die Figur an, dann das Zielfeld.`);
}

/* ---------- Selbst ausprobieren ---------- */

async function quickEval(fen) {
  if (terminalScore(new Chess(fen))) return { lines: [] };
  if (!engine) {
    starting ||= createEngine({ lite: true }).finally(() => { starting = null; });
    engine = await starting;
    engineLevel = true;
  }
  return engine.analyse(fen, { depth: 14, movetime: 700 });
}

function engineMove(fen, known) {
  const run = ++cur.playing, game = cur;
  const go = (uci) => {
    if (cur !== game || cur.playing !== run || !uci) return;
    const move = new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    freeMove(move);
  };
  if (known) return go(known);
  say('Mal sehen …', undefined, 'think');
  actions();
  quickEval(fen).then((e) => go(e.lines[0]?.pv[0])).catch(() => say('Die Engine will gerade nicht. Versuch es noch einmal.'));
}

/** Zug abseits der Partie: auf dem Brett zeigen und vom Coach bewerten lassen */
async function freeMove(move) {
  const game = cur, run = ++cur.playing;
  const { before, after } = move;
  const lastMove = [move.from, move.to];
  cur.retry = null;
  cur.explore.push(move);
  board.onMove(null);
  board.set({ fen: after, flip: cur.flip, lastMove });
  say('Mal sehen …', undefined, 'think');
  actions();
  try {
    const evals = [await quickEval(before), await quickEval(after)];
    if (cur !== game || cur.playing !== run) return;
    const m = buildReview([before, after], [move], evals).moves[0];
    showFree(m);
  } catch {
    if (cur !== game || cur.playing !== run) return;
    say('Ich konnte den Zug nicht prüfen.');
    actions(['Zurück zur Partie', () => goto(cur.ply), true]);
  }
}

function showFree(m) {
  const mine = m.color === cur.game.color;
  const position = { fen: m.fenAfter, flip: cur.flip, lastMove: [m.from, m.to], badge: m.cls };
  const over = new Chess(m.fenAfter).isGameOver();
  board.set(position);
  board.onMove(freeMove);
  renderEval(m.scoreAfter);
  say(explain(m, { mine, name: config.name }), m.cls, moodFor(m.cls, mine));
  voice.play(kindFor(m.cls, mine));
  actions(
    !over && ['Was passiert jetzt?', () => engineMove(m.fenAfter, m.replyUci), true],
    ['Warum?', () => {
      say(why(m, { mine }), m.cls, moodFor(m.cls, mine));
      actions(!over && ['Was passiert jetzt?', () => engineMove(m.fenAfter, m.replyUci), true], ['Zurück', () => showFree(m)], ['Zurück zur Partie', () => goto(cur.ply)]);
    }],
    ['Zug zurück', takeBack],
    ['Zurück zur Partie', () => goto(cur.ply)],
  );
}

function takeBack() {
  const last = cur.explore.pop();
  const previous = cur.explore.pop();
  if (previous) return freeMove(previous);
  if (!last) return goto(cur.ply);
  cur.playing++;
  board.set({ fen: last.before, flip: cur.flip });
  board.onMove(freeMove);
  say('Zurückgenommen. Probier etwas anderes!');
  actions(['Zurück zur Partie', () => goto(cur.ply), true]);
}

/* ---------- Bedienung ---------- */

function goHome() {
  run++;
  voice.stop();
  cur = null;
  renderList();
  show('start');
}

$('home').onclick = goHome;
$('tabGames').onclick = goHome;
$('tabPuzzles').onclick = () => {
  run++;
  voice.stop();
  cur = null;
  show('puzzles');
  trainer.open();
};
document.querySelector('.controls').onclick = (e) => {
  const go = e.target.dataset.go;
  if (go) goto({ first: 0, prev: cur.ply - 1, next: cur.ply + 1, last: cur.review.moves.length }[go]);
};
$('flip').onclick = () => { cur.flip = !cur.flip; goto(cur.ply); };
$('moves').onclick = (e) => { const b = e.target.closest('button'); if (b) goto(Number(b.dataset.ply)); };
$('graph').onclick = (e) => {
  const r = $('graph').getBoundingClientRect();
  goto(Math.round(((e.clientX - r.left) / r.width) * cur.review.moves.length));
};
document.addEventListener('keydown', (e) => {
  if (!cur || $('review').hidden) return;
  if (e.key === 'ArrowLeft') goto(cur.ply - 1);
  if (e.key === 'ArrowRight') goto(cur.ply + 1);
});
$('voice').checked = load().voice !== false;
$('voice').onchange = () => { save({ voice: $('voice').checked }); if (!$('voice').checked) voice.stop(); };
let moveSound = load().sound !== false;
const soundLabel = () => { $('soundToggle').textContent = moveSound ? '🔊' : '🔇'; $('soundToggle').setAttribute('aria-pressed', String(moveSound)); };
$('soundToggle').onclick = () => { moveSound = !moveSound; save({ sound: moveSound }); soundLabel(); };
soundLabel();
initSound(() => moveSound);
$('strength').onchange = () => save({ speed: $('strength').value });

/* ---------- Start ---------- */

mountAvatars();
showProgress();
document.querySelector('#loading .avatar').dataset.mood = 'think';
// Das Nachrechnen aller Partien dauert am Handy spürbar, darum merken, bis sich das Archiv ändert
let mistakeKey = null, mistakeList = [];
function cachedMistakes() {
  const archive = load().archive || [];
  const key = archive.map((a) => `${a.game.id}${a.level}`).join();
  if (key !== mistakeKey) { mistakeKey = key; mistakeList = collectMistakes(archive); }
  return mistakeList;
}
trainer = createTrainer({ config, load, save, voice, mistakes: cachedMistakes, evaluate: quickEval });
styleView = createStyleView({
  config,
  practise: (rating) => {
    if (rating) {
      $('elo').value = Math.min(2800, Math.max(400, Math.round(rating / 100) * 100));
      save({ elo: Number($('elo').value) });
      $('eloValue').textContent = $('elo').value;
    }
    trainer.stop();
    $('tabPuzzles').click();
  },
});
$('scoach').textContent = config.coachName;
$('pcoach').textContent = config.coachName;
const stored = load();
$('user').value = stored.user || config.chesscomUser;
$('strength').value = stored.speed || 'fast';
if (config.name) { $('brand').textContent = `${config.name}s Schach-Coach`; document.title = `${config.name}s Schach-Coach`; }
// Bei jedem Öffnen fragen; die Antwort lädt die Seite neu, damit überall der passende Modus gilt
const answer = (miri) => {
  try { sessionStorage.setItem('miri', miri ? '1' : '0'); location.reload(); } catch { $('who').close(); }
};
$('isMiri').onclick = () => answer(true);
$('notMiri').onclick = () => answer(false);
$('switchMode').textContent = config.personal ? `Nicht ${config.name}?` : 'Ich bin Miri';
$('switchMode').onclick = () => answer(!config.personal);
$('voice').closest('label').hidden = !config.personal;
if (!config.answered) $('who').showModal();
else if (config.personal && !stored.welcomed) {
  $('giftTitle').textContent = config.name ? `Für dich, ${config.name}!` : 'Ein Geschenk für dich!';
  $('giftText').textContent = config.dedication;
  $('giftFrom').textContent = config.from ? `Alles Liebe, ${config.from}` : '';
  $('gift').showModal();
  $('gift').onclose = () => save({ welcomed: true });
}
