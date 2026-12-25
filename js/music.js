/** Eigener kleiner Dance-Track, live im Browser erzeugt (keine fremden Songs) */
export const BPM = 124;
const step = 60 / BPM / 4;                       // Sechzehntel
const note = (n) => 440 * 2 ** ((n - 69) / 12);
const BASS = [45, 45, 41, 43];                   // A, A, F, G
const CHORDS = [[69, 72, 76], [69, 72, 76], [65, 69, 72], [67, 71, 74]];
const LEAD = [81, 0, 84, 81, 0, 88, 0, 86, 84, 0, 81, 0, 79, 81, 0, 0];

/** iPhones stellen Browser-Töne im Lautlos-Modus stumm; als „Wiedergabe“ angemeldet spielt die Musik trotzdem */
function ignoreSilentSwitch() {
  if (navigator.audioSession) {                  // Safari ab iOS 16.4
    navigator.audioSession.type = 'playback';
    return () => { navigator.audioSession.type = 'auto'; };
  }
  if (!/iP(hone|ad|od)/.test(navigator.userAgent)) return () => {};
  // ältere iPhones: ein stilles Audio-Element schaltet ebenfalls auf Wiedergabe
  const rate = 8000, wav = new Uint8Array(44 + rate).fill(128, 44), v = new DataView(wav.buffer);
  const text = (at, s) => [...s].forEach((c, i) => { wav[at + i] = c.charCodeAt(0); });
  text(0, 'RIFF'); v.setUint32(4, 36 + rate, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate, true);
  v.setUint16(32, 1, true); v.setUint16(34, 8, true); text(36, 'data'); v.setUint32(40, rate, true);
  const url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
  const silent = new Audio(url);
  silent.loop = true;
  silent.play().catch(() => {});
  return () => { silent.pause(); URL.revokeObjectURL(url); };
}

export function createMusic() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const release = ignoreSilentSwitch();
  const ctx = new Ctx();
  const out = ctx.createGain();
  out.gain.value = 0.35;
  out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate);
  noise.getChannelData(0).forEach((_, i, d) => { d[i] = Math.random() * 2 - 1; });

  function tone(time, freq, length, type, volume, to) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, time);
    if (to) o.frequency.exponentialRampToValueAtTime(to, time + length);
    g.gain.setValueAtTime(volume, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + length);
    o.connect(g).connect(out);
    o.start(time);
    o.stop(time + length);
  }
  function hiss(time, length, volume, highpass) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    f.type = 'highpass';
    f.frequency.value = highpass;
    g.gain.setValueAtTime(volume, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + length);
    s.connect(f).connect(g).connect(out);
    s.start(time);
    s.stop(time + length);
  }

  const start = ctx.currentTime + 0.08;
  let n = 0;
  function schedule() {
    while (start + n * step < ctx.currentTime + 0.25) {
      const time = start + n * step, i = n % 16, bar = Math.floor(n / 16) % 4;
      if (i % 4 === 0) tone(time, 150, 0.18, 'sine', 1, 45);
      if (i % 8 === 4) hiss(time, 0.16, 0.5, 1200);
      if (i % 4 === 2) hiss(time, 0.05, 0.25, 7000);
      if (i % 4 === 2 || i % 8 === 7) tone(time, note(BASS[bar]), step * 1.6, 'sawtooth', 0.28);
      if (i === 2 || i === 6 || i === 11) CHORDS[bar].forEach((c) => tone(time, note(c), step * 1.5, 'square', 0.05));
      if (Math.floor(n / 64) % 2 && LEAD[i]) tone(time, note(LEAD[i] - (bar === 2 ? 4 : bar === 3 ? 2 : 0)), step * 1.8, 'triangle', 0.22);
      n++;
    }
  }
  schedule();
  const timer = setInterval(schedule, 60);
  const resume = () => { if (ctx.state !== 'running') ctx.resume?.()?.catch(() => {}); };
  resume();

  return {
    /** Aktueller Takt, oder null, solange der Ton blockiert ist */
    beat: () => (ctx.state === 'running' ? Math.max(0, ctx.currentTime - start) / (step * 4) : null),
    /** Holt blockierten Ton bei einem Antippen nach */
    resume,
    playing: () => ctx.state === 'running',
    toggle() { out.gain.value = out.gain.value ? 0 : 0.35; return out.gain.value > 0; },
    stop() { clearInterval(timer); ctx.close(); release(); },
  };
}
