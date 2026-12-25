/** Liams echte Stimme: kurze Aufnahmen passend zum Zug (die genaue Erklärung steht als Text daneben) */
const DIR = new URL('../voice/', import.meta.url);
export const CLIPS = { start: 3, brillant: 3, gut: 4, theorie: 2, ungenau: 3, fehler: 4, sieg: 2, ende: 2 };

const KINDS = { brilliant: 'brillant', great: 'gut', best: 'gut', excellent: 'gut', good: 'gut', forced: 'gut', book: 'theorie', inaccuracy: 'ungenau', mistake: 'fehler', miss: 'fehler', blunder: 'fehler' };
/** Gruppe zur Zugbewertung; nur für eigene Züge, sonst würde er Miri für Gegnerzüge loben */
export const kindFor = (cls, mine) => (mine ? KINDS[cls] ?? null : null);

const last = {};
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
