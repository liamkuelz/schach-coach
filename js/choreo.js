/** Tanzschritte als Gelenkwinkel, abhängig vom Takt (reine Berechnung) */
export const BEATS_PER_MOVE = 8;
export const MOVES = ['Groove', 'Sprung', 'Floss', 'Drehung', 'Twerk'];

const PI = Math.PI;

/** Winkel in Radiant. Arme: [vor/zurück, seitlich, Ellbogen] */
export function pose(beat) {
  const index = Math.floor(beat / BEATS_PER_MOVE) % MOVES.length;
  const move = MOVES[index];
  const t = beat % BEATS_PER_MOVE;
  const s = Math.sin(beat * PI), bounce = Math.abs(s);
  const p = { move, turn: 0, jump: 0, sway: s * 0.12, knees: 0.15 + bounce * 0.25, lean: 0.05, twist: 0, hipBack: 0, headTurn: 0, headTilt: Math.sin(beat * PI / 2) * 0.12,
    armL: [-0.4, -0.5 - s * 0.3, -1.5 - s * 0.4], armR: [-0.4, 0.5 - s * 0.3, -1.5 + s * 0.4] };

  if (move === 'Sprung') {
    p.jump = Math.max(0, Math.sin((beat % 2) * PI)) * 0.55;
    p.knees = 0.1 + (1 - Math.min(1, p.jump * 3)) * 0.4;
    p.armL = [0, -2.6 - s * 0.2, -0.3];
    p.armR = [0, 2.6 + s * 0.2, -0.3];
    p.sway = 0;
  } else if (move === 'Floss') {
    const side = Math.sin(beat * PI * 2 / 2);
    p.sway = -side * 0.3;
    p.armL = [Math.cos(beat * PI / 2) > 0 ? -0.5 : 0.5, side * 0.9, -0.05];
    p.armR = [Math.cos(beat * PI / 2) > 0 ? -0.5 : 0.5, side * 0.9, -0.05];
  } else if (move === 'Drehung') {
    p.turn = (t / 4) * PI * 2;
    p.armL = [0, -1.5, -0.2];
    p.armR = [0, 1.5, -0.2];
  } else if (move === 'Twerk') {
    const shake = Math.sin(beat * PI * 4);
    const back = PI - 0.75; // schräg von hinten, damit man das Vorbeugen sieht
    p.turn = t < 1 ? back * t : t > 7 ? back + (2 * PI - back) * (t - 7) : back;
    p.knees = 0.75 + shake * 0.08;
    p.lean = 1.0 - shake * 0.08;
    p.hipBack = shake * 0.45;
    p.sway = Math.sin(beat * PI / 2) * 0.1;
    p.headTurn = t > 1 && t < 7 ? 1.35 : 0;
    p.headTilt = -0.5;
    p.armL = [-0.55, -0.25, -0.35];
    p.armR = [-0.55, 0.25, -0.35];
  }
  return p;
}
