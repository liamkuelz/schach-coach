/** Übersicht der Chess.com-Partien: Bilanz, Filter und Karten mit Endstellung */
import { Chess } from '../vendor/chess.js';
import { findOpening } from './openings.js';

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
  li.innerHTML = `${thumb(d.board, game.color === 'b')}
    <div class="info">
      <div><span class="pill ${esc(game.result)}">${d.result}</span> <span class="how">${esc(d.end)}</span></div>
      <div class="opp">${esc(game.opp)} <span class="muted">${esc(game.oppRating || '')}</span></div>
      <div class="muted">${icon} ${esc(speed)} · ${game.color === 'w' ? '⚪ Weiß' : '⚫ Schwarz'} · ${d.moves} Züge</div>
      ${d.opening ? `<div class="muted">${esc(d.opening)}</div>` : ''}
      ${done ? `<div class="done">✓ analysiert · ${done.accuracy.toFixed(0)} % genau</div>` : ''}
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
  };
  head.querySelector('.filters').onclick = (e) => { const b = e.target.closest('button'); if (b) show(b.dataset.filter); };
  root.append(head, list);
  show('all');
}
