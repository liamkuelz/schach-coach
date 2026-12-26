/** Übersicht der Chess.com-Partien: Bilanz, Filter und Karten mit Endstellung */
import { Chess } from '../vendor/chess.js';
import { findOpening } from './openings.js';
import { mountAvatars } from './avatar.js';
import config from './config.js';

const SPEED = { bullet: ['🚀', 'Bullet'], blitz: ['⚡', 'Blitz'], rapid: ['⏱️', 'Rapid'], daily: ['📅', 'Daily'] };
const RESULT = { win: 'Sieg', loss: 'Niederlage', draw: 'Remis' };
const ENDS = {
  win: { checkmated: 'durch Schachmatt', resigned: 'durch Aufgabe', timeout: 'auf Zeit', abandoned: 'Gegner ist gegangen' },
  loss: { checkmated: 'durch Schachmatt', resigned: 'durch Aufgabe', timeout: 'auf Zeit', abandoned: 'Partie verlassen' },
  draw: { agreed: 'vereinbart', repetition: 'Stellungswiederholung', stalemate: 'Patt', insufficient: 'zu wenig Material', '50move': '50-Züge-Regel', timevsinsufficient: 'Zeit gegen zu wenig Material' },
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Alles, was die Karte aus der Partie selbst abliest */
export function describe(game) {
  let history = [], board = null;
  try { const c = new Chess(); c.loadPgn(game.pgn); history = c.history(); board = c.board(); } catch { /* unlesbare Partie */ }
  return {
    board,
    moves: Math.ceil(history.length / 2),
    opening: findOpening(history).name,
    result: RESULT[game.result] || 'Partie',
    end: ENDS[game.result]?.[game.end] || '',
  };
}

export function tally(games) {
  const count = (r) => games.filter((g) => g.result === r).length;
  return { win: count('win'), draw: count('draw'), loss: count('loss') };
}

export function dayLabel(date, now = Date.now()) {
  const day = (t) => new Date(t).setHours(0, 0, 0, 0);
  const ago = Math.round((day(now) - day(date)) / 864e5);
  if (ago === 0) return 'Heute';
  if (ago === 1) return 'Gestern';
  return new Date(date).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
}

const MOOD = { win: 'wow', loss: 'sad', draw: 'think' };
const LINES = {
  checkmated: { win: ['Matt! Verneigt euch 👑', 'König erlegt 🏹', 'Schachmatt, Baby 💅'], loss: ['Autsch, voll erwischt 🙈', 'Der König braucht Trost 🫂', 'Revanche ist Pflicht 😤'] },
  resigned: { win: ['Gegner wirft das Handtuch 🏳️', 'Zu stark für diese Welt 💪', 'Die weiße Fahne weht 🏳️', 'Aufgegeben. Verständlich 😌', 'Kurzer Prozess ⚖️', 'Angst vor deiner Dame 👸', 'Standing Ovations 👏', 'Eiskalt abgeräumt 🧊'], loss: ['Taktischer Rückzug 🐢', 'Heute nicht, morgen wieder 💜'] },
  timeout: { win: ['Die Uhr ist dein Freund ⏰', 'Gegner die Zeit geklaut ⌛'], loss: ['Die Uhr war gemein ⏰', 'Zu schön gegrübelt, Zeit weg ⌛'] },
  abandoned: { win: ['Fluchtartig verschwunden 🏃', 'Gegner spurlos verschwunden 👻'], loss: ['Kurz mal weg gewesen? 👀'] },
};
const OTHER = {
  win: ['Sauber gewonnen 🌟', 'Queen-Verhalten 👑'],
  loss: ['Lehrgeld bezahlt 📚', 'Kopf hoch 🌷'],
  draw: ['Gerechte Teilung 🤝', 'Friedensvertrag unterzeichnet 🕊️'],
};
const DRAWS = { stalemate: 'Patt! Nichts geht mehr 🧊', repetition: 'Und täglich grüßt der Zug 🔁', agreed: 'Waffenstillstand 🕊️', insufficient: 'Keine Munition mehr 🪶', timevsinsufficient: 'Von der Uhr gerettet ⏳' };

/** Freche Kartenüberschrift; dieselbe Partie bekommt immer dieselbe */
export function headline(game, moves, name = config.name) {
  const pick = (list) => list[[...String(game.id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % list.length];
  // Miri bekommt ein paar eigene Sprüche
  const own = name && { win: `${name} macht kurzen Prozess ⚖️`, loss: `Kopf hoch, ${name} 🌷` }[game.result];
  if (own && pick([0, 1, 2, 3]) === 0 && moves < 60 && !(game.result === 'win' && (game.oppRating - game.myRating >= 80 || (game.end === 'checkmated' && moves <= 25)))) return own;
  if (game.result === 'draw') return DRAWS[game.end] || pick(OTHER.draw);
  if (game.result === 'win') {
    const giant = game.oppRating - game.myRating;
    if (giant >= 80) return `Riesen gestürzt: +${giant} Elo 🗡️`;
    if (game.end === 'checkmated' && moves <= 25) return `Blitzschlag in ${moves} Zügen ⚡`;
  }
  if (moves >= 60) return game.result === 'win' ? `Marathon gewonnen: ${moves} Züge 🏅` : `${moves} Züge gekämpft, Respekt 🥵`;
  return pick(LINES[game.end]?.[game.result] || OTHER[game.result] || OTHER.draw);
}

/** Siege in Folge; die Liste beginnt mit der neuesten Partie */
export function streak(games) {
  let run = 0, best = 0, current = null;
  for (const g of games) {
    if (g.result === 'win') best = Math.max(best, ++run);
    else { current ??= run; run = 0; }
  }
  return { current: current ?? run, best };
}

function banner({ current, best }) {
  if (current >= 2) return ['🔥'.repeat(Math.min(current, 3)), `${current} Siege in Folge`, 'Nicht aufhören, du bist on fire!'];
  if (best >= 2) return ['🏆', `Beste Serie: ${best} Siege`, 'Die knackst du, ich glaub an dich.'];
  return ['🌱', 'Neue Serie wartet', 'Zwei Siege hintereinander und es brennt hier.'];
}

/** Kleines Brett mit der Endstellung, aus Miris Sicht */
function thumb(board, black) {
  if (!board) return '';
  let svg = '';
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const x = (black ? 7 - f : f) * 40, y = (black ? 7 - r : r) * 40, p = board[r][f];
    svg += `<rect x="${x}" y="${y}" width="40" height="40" class="${(r + f) % 2 ? 'dark' : 'light'}"/>`;
    if (p) svg += `<g transform="translate(${x} ${y})"><use href="#${p.color}${p.type}"/></g>`;
  }
  return `<svg class="thumb" viewBox="0 0 320 320" aria-hidden="true">${svg}</svg>`;
}

function card(game, done, onClick) {
  const d = describe(game), [icon, speed] = SPEED[game.speed] || ['♟️', game.speed || ''];
  const li = document.createElement('li');
  li.className = `game ${game.result}`;
  li.tabIndex = 0;
  li.setAttribute('role', 'button');
  li.innerHTML = `
    <div class="top">
      <div class="avatar face" data-mood="${MOOD[game.result] || 'happy'}"></div>
      <div><span class="pill">${d.result}${d.end ? ` · ${esc(d.end)}` : ''}</span><div class="title">${headline(game, d.moves)}</div></div>
    </div>
    <div class="fight">${thumb(d.board, game.color === 'b')}
      <div class="info">
        <div class="opp">⚔️ ${esc(game.opp)} <span>${esc(game.oppRating || '')}</span></div>
        <div>${icon} ${esc(speed)} · ${game.color === 'w' ? '⚪ Weiß' : '⚫ Schwarz'} · ${d.moves} Züge</div>
        ${d.opening ? `<div>📖 ${esc(d.opening)}</div>` : ''}
        <div class="done">${done ? `✓ ${done.accuracy.toFixed(0)} % genau` : `Antippen und mit ${config.personal ? config.coachName : 'dem Coach'} ansehen ▶`}</div>
      </div>
    </div>`;
  li.onclick = onClick;
  li.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } };
  return li;
}

export function renderGames(root, games, { analysed, onPick }) {
  root.replaceChildren();
  if (!games.length) return;
  const t = tally(games), ratings = {};
  for (const g of games) if (g.speed && g.myRating) ratings[g.speed] ??= g.myRating;   // neueste zuerst
  const head = document.createElement('div');
  head.innerHTML = `<div class="ratings">${Object.entries(ratings).map(([s, r]) => `<span>${SPEED[s]?.[0] || '♟️'} ${esc(SPEED[s]?.[1] || s)} <b>${esc(r)}</b></span>`).join('')}</div>
    <p class="muted">Deine letzten ${games.length} Partien</p>
    <div class="balance" aria-hidden="true">${['win', 'draw', 'loss'].map((k) => `<i class="${k}" style="flex:${t[k]}"></i>`).join('')}</div>
    <div class="filters">${[['all', `Alle ${games.length}`], ['win', `Siege ${t.win}`], ['draw', `Remis ${t.draw}`], ['loss', `Niederlagen ${t.loss}`]].map(([k, l]) => `<button type="button" data-filter="${k}">${l}</button>`).join('')}</div>`;
  const [flames, title, text] = banner(streak(games));
  head.insertAdjacentHTML('afterbegin', `<div class="streak"><span>${flames}</span><div><b>${title}</b><small>${text}</small></div></div>`);
  const list = document.createElement('ul');
  list.className = 'cards';
  const show = (filter) => {
    for (const b of head.querySelectorAll('[data-filter]')) b.classList.toggle('on', b.dataset.filter === filter);
    let day = '';
    const items = [];
    for (const g of games.filter((x) => filter === 'all' || x.result === filter)) {
      const label = dayLabel(g.date);
      if (label !== day) {
        const h = document.createElement('li');
        h.className = 'day';
        h.textContent = day = label;
        items.push(h);
      }
      items.push(card(g, analysed.get(g.id), () => onPick(g)));
    }
    list.replaceChildren(...items);
    mountAvatars(list);
  };
  head.querySelector('.filters').onclick = (e) => { const b = e.target.closest('button'); if (b) show(b.dataset.filter); };
  root.append(head, list);
  show('all');
}
