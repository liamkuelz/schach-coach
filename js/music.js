/** Eigener kleiner Dance-Track (keine fremden Songs).
    Wird als WAV erzeugt und über ein normales Audio-Element gespielt: Das läuft auf Handys am zuverlässigsten,
    auch bei iPhones im Lautlos-Modus. */
export const BPM = 124;
const RATE = 22050;
const step = 60 / BPM / 4;                       // Sechzehntel
const BARS = 16;
const note = (n) => 440 * 2 ** ((n - 69) / 12);
const BASS = [45, 45, 41, 43];                   // A, A, F, G
const CHORDS = [[69, 72, 76], [69, 72, 76], [65, 69, 72], [67, 71, 74]];
const LEAD = [81, 0, 84, 81, 0, 88, 0, 86, 84, 0, 81, 0, 79, 81, 0, 0];
const WAVES = {
  sine: (p) => Math.sin(p * 2 * Math.PI),
  square: (p) => (p % 1 < 0.5 ? 1 : -1),
  sawtooth: (p) => 2 * (p % 1) - 1,
  triangle: (p) => 1 - 4 * Math.abs((p % 1) - 0.5),
};

export function renderTrack() {
  const data = new Float32Array(Math.round(BARS * 16 * step * RATE));
  // Töne, die über das Ende ragen, landen am Anfang: so läuft die Schleife nahtlos
  const add = (time, length, sample) => {
    const from = Math.round(time * RATE), n = Math.round(length * RATE);
    for (let i = 0; i < n; i++) data[(from + i) % data.length] += sample(i / RATE, i / n);
  };
  const tone = (time, freq, length, type, volume, to = freq) => {
    let phase = 0;
    add(time, length, (t, x) => {
      phase += (freq * (to / freq) ** x) / RATE;
      return WAVES[type](phase) * volume * 0.001 ** x * Math.min(1, t * 400);
    });
  };
  let seed = 1;
  const hiss = (time, length, volume) => {
    let last = 0;
    add(time, length, (t, x) => {
      seed = (seed * 16807) % 2147483647;
      const white = (seed / 2147483647) * 2 - 1, high = white - last;   // Differenz = Hochpass
      last = white;
      return high * 0.5 * volume * 0.001 ** x;
    });
  };
  for (let n = 0; n < BARS * 16; n++) {
    const time = n * step, i = n % 16, bar = Math.floor(n / 16) % 4;
    if (i % 4 === 0) tone(time, 150, 0.18, 'sine', 1, 45);
    if (i % 8 === 4) hiss(time, 0.16, 0.5);
    if (i % 4 === 2) hiss(time, 0.05, 0.25);
    if (i % 4 === 2 || i % 8 === 7) tone(time, note(BASS[bar]), step * 1.6, 'sawtooth', 0.28);
    if (i === 2 || i === 6 || i === 11) CHORDS[bar].forEach((c) => tone(time, note(c), step * 1.5, 'square', 0.05));
    if (Math.floor(n / 64) % 2 && LEAD[i]) tone(time, note(LEAD[i] - (bar === 2 ? 4 : bar === 3 ? 2 : 0)), step * 1.8, 'triangle', 0.22);
  }
  return data;
}

export function toWav(data) {
  const view = new DataView(new ArrayBuffer(44 + data.length * 2));
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + data.length * 2, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, data.length * 2, true);
  data.forEach((v, i) => view.setInt16(44 + i * 2, Math.tanh(v * 1.8) * 18000, true));       // etwas leiser als Liams Ansage   // tanh: laut ohne Knacken
  return view.buffer;
}

let url = null;

/** `intro`: Liams Ansage, danach läuft die Musik im selben (schon freigeschalteten) Element */
export function createMusic(intro) {
  if (typeof Audio === 'undefined') return null;
  url ||= URL.createObjectURL(new Blob([toWav(renderTrack())], { type: 'audio/wav' }));
  const audio = new Audio(intro || url);
  audio.loop = !intro;
  const resume = () => { if (audio.paused) audio.play()?.catch(() => {}); };
  resume();                                      // noch im selben Klick, sonst blockiert das Handy
  let loops = 0, last = 0;
  const music = () => { audio.onended = audio.onerror = null; audio.src = url; audio.loop = true; last = 0; audio.play()?.catch(() => {}); };
  if (intro) audio.onended = audio.onerror = music;

  return {
    /** Aktueller Takt, oder null, solange der Ton blockiert ist */
    beat() {
      const t = audio.currentTime;
      if (audio.paused && !t) return null;
      if (t < last - 1) loops++;
      last = t;
      return (loops * BARS * 16 * step + t) / (step * 4);
    },
    resume,
    playing: () => !audio.paused,
    toggle() { audio.muted = !audio.muted; return !audio.muted; },
    stop() { audio.onended = audio.onerror = null; audio.pause(); audio.removeAttribute('src'); audio.load(); },
  };
}
