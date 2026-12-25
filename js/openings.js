const LINES = `
Königsbauernspiel|e4
Damenbauernspiel|d4
Englische Eröffnung|c4
Réti-Eröffnung|Nf3 d5 c4
Zukertort-Eröffnung|Nf3
Larsen-Eröffnung|b3
Bird-Eröffnung|f4
Offene Spiele|e4 e5
Königsspringerspiel|e4 e5 Nf3 Nc6
Italienische Partie|e4 e5 Nf3 Nc6 Bc4
Italienisch: Giuoco Piano|e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O
Italienisch: Evans-Gambit|e4 e5 Nf3 Nc6 Bc4 Bc5 b4
Zweispringerspiel|e4 e5 Nf3 Nc6 Bc4 Nf6
Zweispringerspiel: Fegatello-Vorbereitung|e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5
Spanische Partie|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O
Spanisch: Berliner Verteidigung|e4 e5 Nf3 Nc6 Bb5 Nf6
Spanisch: Abtauschvariante|e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6
Schottische Partie|e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6
Vierspringerspiel|e4 e5 Nf3 Nc6 Nc3 Nf6
Russische Verteidigung|e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4
Philidor-Verteidigung|e4 e5 Nf3 d6 d4
Wiener Partie|e4 e5 Nc3 Nf6
Läuferspiel|e4 e5 Bc4 Nf6 d3
Königsgambit|e4 e5 f4 exf4
Damenangriff (frühe Dame)|e4 e5 Qh5 Nc6 Bc4
Sizilianische Verteidigung|e4 c5
Sizilianisch: Najdorf|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6
Sizilianisch: Drachenvariante|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6
Sizilianisch: Klassisch|e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 d6
Sizilianisch: Taimanow|e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6
Sizilianisch: Alapin|e4 c5 c3 Nf6 e5 Nd5 d4
Sizilianisch: Geschlossen|e4 c5 Nc3 Nc6 g3
Französische Verteidigung|e4 e6 d4 d5
Französisch: Vorstoßvariante|e4 e6 d4 d5 e5 c5 c3 Nc6
Französisch: Winawer|e4 e6 d4 d5 Nc3 Bb4
Französisch: Abtauschvariante|e4 e6 d4 d5 exd5 exd5
Caro-Kann-Verteidigung|e4 c6 d4 d5
Caro-Kann: Vorstoßvariante|e4 c6 d4 d5 e5 Bf5
Caro-Kann: Klassisch|e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5
Skandinavische Verteidigung|e4 d5 exd5 Qxd5 Nc3 Qa5
Skandinavisch: Moderne Variante|e4 d5 exd5 Nf6
Pirc-Verteidigung|e4 d6 d4 Nf6 Nc3 g6
Moderne Verteidigung|e4 g6 d4 Bg7
Aljechin-Verteidigung|e4 Nf6 e5 Nd5 d4 d6
Geschlossene Spiele|d4 d5
Damengambit|d4 d5 c4
Abgelehntes Damengambit|d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7
Angenommenes Damengambit|d4 d5 c4 dxc4 Nf3 Nf6 e3 e6
Slawische Verteidigung|d4 d5 c4 c6 Nf3 Nf6 Nc3
Londoner System|d4 d5 Bf4 Nf6 e3 c5 c3 Nc6
Londoner System|d4 d5 Nf3 Nf6 Bf4 e6 e3
Londoner System|d4 Nf6 Bf4
Colle-System|d4 d5 Nf3 Nf6 e3 e6 Bd3
Indische Verteidigung|d4 Nf6 c4
Königsindische Verteidigung|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5
Grünfeld-Verteidigung|d4 Nf6 c4 g6 Nc3 d5
Nimzoindische Verteidigung|d4 Nf6 c4 e6 Nc3 Bb4
Damenindische Verteidigung|d4 Nf6 c4 e6 Nf3 b6
Katalanische Eröffnung|d4 Nf6 c4 e6 g3 d5
Benoni-Verteidigung|d4 Nf6 c4 c5 d5 e6
Holländische Verteidigung|d4 f5
Englisch: Symmetrie|c4 c5 Nc3 Nc6
Englisch: Umgekehrtes Sizilianisch|c4 e5 Nc3 Nf6
`.trim().split('\n').map((l) => { const [name, moves] = l.split('|'); return { name, moves: moves.split(' ') }; });

const clean = (s) => s.replace(/[+#!?]/g, '');

export function findOpening(sans) {
  let plies = 0, name = null, nameLen = 0;
  for (const line of LINES) {
    let n = 0;
    while (n < line.moves.length && n < sans.length && clean(sans[n]) === line.moves[n]) n++;
    plies = Math.max(plies, n);
    if (n === line.moves.length && n > nameLen) { name = line.name; nameLen = n; }
  }
  return { name, plies };
}
