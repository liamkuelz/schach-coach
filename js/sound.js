/** Zuggeräusche: kurze, selbst erzeugte Holzklicks, abgespielt über Audio-Elemente (läuft auch auf iPhones) */
import { toWav } from './music.js';

const RATE = 22050;                              // wie in music.js
const KINDS = { move: [[0, 190, 0.5]], capture: [[0, 130, 0.9], [0.045, 260, 0.6]], check: [[0, 520, 0.5], [0.09, 780, 0.5]] };

/** Welches Geräusch passt? `moved` = Figuren, die gleiten, `removed` = Figuren, die verschwinden */
export function soundFor(moved, removed, check) {
  if (moved < 1 || moved > 2 || removed > 1) return null;
  return check ? 'check' : removed ? 'capture' : 'move';
}

function render(hits) {
  const data = new Float32Array(Math.round(0.22 * RATE));
  let seed = 7;
  for (const [at, freq, volume] of hits) {
    const from = Math.round(at * RATE);
    for (let i = 0; from + i < data.length; i++) {
      const t = i / RATE;
      seed = (seed * 16807) % 2147483647;
      const noise = (seed / 2147483647) * 2 - 1;
      data[from + i] += volume * (Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 45) + noise * 0.6 * Math.exp(-t * 220));
    }
  }
  return data;
}

const players = {};
let on = () => true;

function player(kind) {
  players[kind] ||= new Audio(URL.createObjectURL(new Blob([toWav(render(KINDS[kind]))], { type: 'audio/wav' })));
  return players[kind];
}

export function playSound(kind) {
  if (!kind || typeof Audio === 'undefined' || !on()) return;
  const audio = player(kind);
  audio.currentTime = 0;
  audio.play()?.catch(() => {});
}

export function initSound(enabled) {
  on = enabled;
  // Beim ersten Antippen freischalten, damit auch zeitversetzte Züge auf dem Handy klingen
  document.addEventListener('pointerdown', () => {
    for (const kind of Object.keys(KINDS)) {
      const audio = player(kind);
      audio.muted = true;
      audio.play()?.then(() => { audio.pause(); audio.currentTime = 0; audio.muted = false; }).catch(() => { audio.muted = false; });
    }
  }, { once: true, capture: true });
}
