/** Liams echte Stimme: kurze Aufnahmen passend zum Zug (die genaue Erklärung steht als Text daneben) */
const DIR = new URL('../voice/', import.meta.url);
export const CLIPS = { start: 10, brillant: 10, gut: 13, theorie: 6, ungenau: 9, fehler: 13, sieg: 7, ende: 5, verloren: 1, remis: 1, gegner: 7, geloest: 2 };

const KINDS = { brilliant: 'brillant', great: 'gut', best: 'gut', excellent: 'gut', good: 'gut', forced: 'gut', book: 'theorie', inaccuracy: 'ungenau', mistake: 'fehler', miss: 'fehler', blunder: 'fehler' };
/** Gruppe zur Zugbewertung. Beim Gegner nur dessen Fehler, sonst würde er Miri für Gegnerzüge loben */
export const kindFor = (cls, mine) => (mine ? KINDS[cls] ?? null : KINDS[cls] === 'fehler' ? 'gegner' : null);

const last = {};
/** Schlusswort einer nicht gewonnenen Partie: meist allgemein, manchmal passend zu Niederlage oder Remis */
export const endKind = (result, random = Math.random) => (random() < 0.3 ? (result === 'draw' ? 'remis' : 'verloren') : 'ende');

/** Zufällige Aufnahme der Gruppe, nie zweimal dieselbe hintereinander */
export function clipUrl(kind, random = Math.random) {
  let n = 1 + Math.floor(random() * CLIPS[kind]);
  if (n === last[kind]) n = (n % CLIPS[kind]) + 1;
  last[kind] = n;
  return new URL(`${kind}${n}.wav`, DIR).href;
}

export function createVoice({ enabled, onStart = () => {}, onEnd = () => {} }) {
  let audio = null;                              // ein Element wiederverwenden: einmal angetippt, bleibt es freigeschaltet
  return {
    play(kind) {
      if (!kind || !enabled() || typeof Audio === 'undefined') return;
      if (!audio) { audio = new Audio(); audio.onplaying = () => onStart(); audio.onended = audio.onpause = () => onEnd(); }
      audio.src = clipUrl(kind);
      audio.play()?.catch(() => {});
    },
    stop() { audio?.pause(); },
  };
}
