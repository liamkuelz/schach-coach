/** Liam als 3D-Cartoonfigur auf einer Tanzfläche */
import * as THREE from '../vendor/three.module.js';
import { pose } from './choreo.js';

// Handys: weniger Auflösung, Details und Effekte, sonst stürzt der Browser ab
const small = window.matchMedia?.('(pointer: coarse)').matches ?? false;
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });

function mesh(parent, geometry, material, [x, y, z] = [0, 0, 0], scale) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  if (scale) m.scale.set(...scale);
  m.castShadow = true;
  parent.add(m);
  return m;
}
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const ball = (r) => new THREE.SphereGeometry(r, small ? 14 : 24, small ? 10 : 18);
const tube = (r, len) => new THREE.CapsuleGeometry(r, len, small ? 4 : 8, small ? 10 : 16);

function buildHead(neck) {
  const head = group(neck, 0, 0.3, 0);
  const skin = mat('#efbc9b'), hair = mat('#5f422c', { roughness: 0.9 }), light = mat('#7d5a3d', { roughness: 0.9 });
  mesh(head, ball(0.3), skin, [0, 0.05, 0], [0.95, 1.12, 0.95]);
  mesh(head, ball(0.2), skin, [0, -0.13, 0.05], [1.05, 0.85, 1.02]);             // Kiefer
  for (const x of [-0.29, 0.29]) mesh(head, ball(0.07), skin, [x, 0.03, 0], [0.6, 1, 0.8]);
  for (const x of [-0.105, 0.105]) {
    mesh(head, ball(0.052), mat('#fbf8f5'), [x, 0.07, 0.25], [1.2, 0.8, 0.7]);
    mesh(head, ball(0.028), mat('#5f8a7d'), [x, 0.07, 0.29]);
    mesh(head, ball(0.013), mat('#15110f'), [x, 0.07, 0.314]);
    const brow = mesh(head, tube(0.017, 0.11), mat('#432c1d'), [x, 0.15, 0.285]);
    brow.rotation.z = Math.PI / 2 + (x < 0 ? 0.06 : -0.06);
  }
  mesh(head, ball(0.045), skin, [0, -0.015, 0.3], [0.85, 1.2, 0.9]);
  const mouth = mesh(head, new THREE.TorusGeometry(0.085, 0.017, 8, 24, Math.PI), mat('#a4453f'), [0, -0.085, 0.27]);
  mouth.rotation.z = Math.PI;
  mesh(head, ball(0.06), mat('#fdfaf6'), [0, -0.108, 0.237], [1.25, 0.45, 0.55]); // Zähne
  // Haare: Kappe, Volumen oben, Pony
  const cap = mesh(head, new THREE.SphereGeometry(0.325, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), hair, [0, 0.09, -0.02], [1, 1.1, 1.02]);
  cap.rotation.x = -0.5;
  const tufts = [[0, 0.4, 0.02, 0.17], [-0.15, 0.36, 0.05, 0.14], [0.16, 0.36, 0.03, 0.145], [-0.25, 0.23, -0.03, 0.11], [0.26, 0.23, -0.03, 0.11], [0, 0.33, -0.18, 0.18], [-0.16, 0.24, -0.2, 0.15], [0.16, 0.24, -0.2, 0.15], [0, 0.1, -0.24, 0.17]];
  for (const [x, y, z, r] of tufts) mesh(head, ball(r), hair, [x, y, z]);
  [[-0.2, 0.25, 0.2, -0.5], [-0.09, 0.27, 0.25, -0.8], [0.03, 0.285, 0.26, -0.9], [0.14, 0.27, 0.23, -0.7], [0.22, 0.24, 0.17, -0.4]].forEach(([x, y, z, rz], i) => {
    const lock = mesh(head, ball(0.085), i % 2 ? light : hair, [x, y, z], [1.45, 0.62, 0.75]);
    lock.rotation.z = rz * 0.7;
  });
  return head;
}

function buildLiam(scene) {
  const skin = mat('#efbc9b'), shirt = mat('#232228'), jeans = mat('#465a80'), shoe = mat('#f1f1f1'), stitch = mat('#8fa3c8');
  const root = group(scene);
  const hips = group(root, 0, 1.12, 0);
  const pelvis = group(hips);
  mesh(pelvis, tube(0.19, 0.16), jeans, [0, 0, 0], [1, 0.9, 0.85]).rotation.z = Math.PI / 2;
  for (const x of [-0.12, 0.12]) {
    mesh(pelvis, ball(0.17), jeans, [x, -0.05, -0.09], [1, 1, 0.9]);              // Jeans-Po
    mesh(pelvis, new THREE.BoxGeometry(0.11, 0.1, 0.015), stitch, [x, -0.03, -0.243]);
  }
  const legs = [-0.15, 0.15].map((x) => {
    const thigh = group(hips, x, -0.05, 0);
    mesh(thigh, tube(0.115, 0.3), jeans, [0, -0.26, 0]);
    const shin = group(thigh, 0, -0.52, 0);
    mesh(shin, tube(0.095, 0.32), jeans, [0, -0.25, 0]);
    const foot = group(shin, 0, -0.5, 0);
    mesh(foot, ball(0.12), shoe, [0, -0.02, 0.07], [0.95, 0.65, 1.5]);
    return { thigh, shin, foot };
  });
  const spine = group(hips, 0, 0.08, 0);
  mesh(spine, tube(0.21, 0.28), shirt, [0, 0.25, 0], [1.05, 1, 0.75]);
  mesh(spine, ball(0.27), shirt, [0, 0.48, 0], [1.25, 0.75, 0.75]);
  const neck = group(spine, 0, 0.64, 0);
  mesh(neck, tube(0.085, 0.08), skin, [0, 0.05, 0]);
  const head = buildHead(neck);
  const arms = [-1, 1].map((side) => {
    const shoulder = group(spine, side * 0.33, 0.52, 0);
    mesh(shoulder, ball(0.11), shirt);
    mesh(shoulder, tube(0.082, 0.2), shirt, [0, -0.17, 0]);
    const elbow = group(shoulder, 0, -0.34, 0);
    mesh(elbow, tube(0.065, 0.22), skin, [0, -0.16, 0]);
    mesh(elbow, ball(0.085), skin, [0, -0.35, 0]);
    return { shoulder, elbow };
  });
  return { root, hips, pelvis, spine, head, legs, arms };
}

function apply(liam, p) {
  const { root, hips, pelvis, spine, head, legs, arms } = liam;
  root.rotation.y = p.turn;
  root.position.y = p.jump;
  hips.position.set(p.sway, 0.15 + 1.02 * Math.cos(p.knees), -Math.sin(p.lean) * 0.18);
  pelvis.rotation.x = p.lean * 0.4 + p.hipBack;
  pelvis.position.y = Math.max(0, p.hipBack) * 0.12;
  spine.rotation.set(p.lean, p.twist, -p.sway * 0.8);
  head.rotation.set(p.headTilt - p.lean * 0.4, p.headTurn, -p.sway * 0.4);
  for (const leg of legs) {
    leg.thigh.rotation.x = -p.knees;
    leg.shin.rotation.x = p.knees * 2;
    leg.foot.rotation.x = -p.knees;
  }
  [p.armL, p.armR].forEach(([front, side, bend], i) => {
    arms[i].shoulder.rotation.set(front, 0, side);
    arms[i].elbow.rotation.x = bend;
  });
}

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(small ? 1.25 : 2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = !small;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#171226');
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);

  scene.add(new THREE.HemisphereLight('#ffffff', '#40305a', 1.5));
  const key = new THREE.DirectionalLight('#fff2e0', 1.8);
  key.position.set(2, 5, 4);
  key.castShadow = true;
  scene.add(key);
  const lamps = ['#ff4fa0', '#4fb7ff'].map((color) => { const l = new THREE.PointLight(color, 8); scene.add(l); return l; });

  const tiles = [];
  const tile = new THREE.BoxGeometry(0.58, 0.06, 0.58);
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) {
    const m = mesh(scene, tile, mat('#333333', { roughness: 0.4 }), [x * 0.6, -0.08, z * 0.6]);
    m.receiveShadow = true;
    tiles.push({ m, x, z });
  }
  const colors = ['#ff4fa0', '#ffd23f', '#4fb7ff', '#8be04e', '#b48ad8'];
  const confetti = Array.from({ length: small ? 50 : 140 }, (_, i) => {
    const m = mesh(scene, new THREE.PlaneGeometry(0.06, 0.09), new THREE.MeshBasicMaterial({ color: colors[i % 5], side: THREE.DoubleSide }),
      [(Math.random() - 0.5) * 4.5, Math.random() * 4, (Math.random() - 0.5) * 3]);
    m.userData.speed = 0.4 + Math.random() * 0.7;
    return m;
  });
  const liam = buildLiam(scene);
  let last = 0;

  return {
    /** Zeichnet das Bild zum Takt `beat` */
    render(beat) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
        renderer.setSize(w, h, false);
        camera.aspect = w / Math.max(1, h);
        camera.updateProjectionMatrix();
      }
      const p = pose(beat);
      apply(liam, p);
      const step = Math.floor(beat);
      for (const t of tiles) {
        const color = colors[Math.abs(t.x * 2 + t.z * 3 + step) % 5];
        t.m.material.color.set(color);
        t.m.material.emissive.set(color);
        t.m.material.emissiveIntensity = (t.x + t.z + step) % 2 ? 0.1 : 0.55 * (1 - (beat % 1));
      }
      lamps.forEach((l, i) => l.position.set(Math.sin(beat / 3 + i * Math.PI) * 2.5, 2.4, Math.cos(beat / 3 + i * Math.PI) * 1.5 + 0.5));
      const dt = Math.min(0.1, Math.max(0, beat - last));
      last = beat;
      for (const c of confetti) {
        c.position.y -= c.userData.speed * dt;
        c.rotation.x += dt * 3;
        c.rotation.y += dt * 2;
        if (c.position.y < 0) c.position.y = 4;
      }
      camera.position.set(Math.sin(beat / 9) * 1.1, 2.1, 5.8);
      camera.lookAt(0, 1.45, 0);
      renderer.render(scene, camera);
      return p.move;
    },
    dispose() { renderer.dispose(); renderer.forceContextLoss(); },
  };
}
