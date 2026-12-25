const API = 'https://api.chess.com/pub/player/';

async function getJson(url) {
  let res;
  try { res = await fetch(url); } catch { throw new Error('Keine Verbindung zu Chess.com. Bist du online?'); }
  if (res.status === 404) throw new Error('Diesen Benutzernamen gibt es auf Chess.com nicht.');
  if (res.status === 429) throw new Error('Chess.com bremst gerade. Versuch es in einer Minute noch einmal.');
  if (!res.ok) throw new Error(`Chess.com antwortet mit Fehler ${res.status}.`);
  return res.json();
}

export async function loadGames(username, limit = 30) {
  const user = username.trim().toLowerCase();
  const { archives } = await getJson(`${API}${encodeURIComponent(user)}/games/archives`);
  const games = [];
  for (let i = archives.length - 1; i >= 0 && games.length < limit; i--) {
    const month = await getJson(archives[i]);
    games.push(...month.games.filter((g) => g.rules === 'chess' && g.pgn).sort((a, b) => b.end_time - a.end_time));
  }
  return games.slice(0, limit).map((g) => {
    const color = g.white.username.toLowerCase() === user ? 'w' : 'b';
    const me = color === 'w' ? g.white : g.black;
    const opp = color === 'w' ? g.black : g.white;
    const result = me.result === 'win' ? 'win' : ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(me.result) ? 'draw' : 'loss';
    return { end: me.result === 'win' ? opp.result : me.result, id: g.url, pgn: g.pgn, color, result, me: me.username, myRating: me.rating, opp: opp.username, oppRating: opp.rating, speed: g.time_class, date: g.end_time * 1000 };
  });
}
