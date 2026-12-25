/** Siegestanz: Liam tanzt in 3D zu eigener Musik */
import { createMusic, BPM } from './music.js';

export function dance(name, intro) {
  if (document.getElementById('party')) return;
  const box = document.createElement('dialog');
  box.id = 'party';
  box.innerHTML = `<h2>Sieg${name ? `, ${name}` : ''}! 🎉</h2>
    <canvas aria-label="Liam tanzt"></canvas>
    <p class="move">Gleich geht’s los …</p>
    <div class="row"><button type="button" id="sound">🔊 Ton an</button><form method="dialog"><button class="primary">Weiter</button></form></div>`;
  document.body.append(box);
  box.showModal();
  // Ton sofort starten, solange der Klick noch zählt (sonst blockiert ihn der Browser)
  const music = createMusic(intro);
  const sound = box.querySelector('#sound');
  // War der Ton blockiert, startet ihn jedes Antippen im Fenster (ohne ihn dabei stumm zu schalten)
  let blocked = false;
  box.addEventListener('pointerdown', () => { blocked = music ? !music.playing() : false; music?.resume(); });
  box.addEventListener('touchend', () => music?.resume());
  sound.onclick = () => {
    if (blocked) { blocked = false; sound.textContent = '🔊 Ton an'; return; }
    sound.textContent = music?.toggle() ? '🔊 Ton an' : '🔇 Ton aus';
  };
  setTimeout(() => { if (music && !music.playing() && box.isConnected) sound.textContent = '🔈 Für Ton antippen'; }, 600);
  sound.hidden = !music;

  let stage = null, frame = 0, closed = false;
  const words = { Groove: 'Groove! 🕺', Sprung: 'Sprung! 🚀', Floss: 'Floss! 🦷', Drehung: 'Drehung! 🌀', Twerk: 'Twerk! 🍑' };
  const t0 = performance.now();
  box.addEventListener('close', () => {
    closed = true;
    cancelAnimationFrame(frame);
    music?.stop();
    stage?.dispose();
    box.remove();
  });

  import('./liam3d.js').then(({ createStage }) => {
    if (closed) return;
    stage = createStage(box.querySelector('canvas'));
    box.stage = stage;                       // zum Prüfen
    const label = box.querySelector('.move');
    // Auf dem Handy reichen 30 Bilder pro Sekunde
    const gap = window.matchMedia?.('(pointer: coarse)').matches ? 30 : 0;
    let drawn = 0;
    const loop = (now = performance.now()) => {
      frame = requestAnimationFrame(loop);
      if (now - drawn < gap) return;
      drawn = now;
      const move = stage.render(music?.beat() ?? ((performance.now() - t0) / 1000) * (BPM / 60));
      if (label.textContent !== words[move]) label.textContent = words[move];
    };
    loop();
  }).catch(() => {
    box.querySelector('.move').textContent = 'Dein Gerät kann kein 3D, aber Liam freut sich trotzdem! 💃';
  });
}
