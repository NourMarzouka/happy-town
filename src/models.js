// Every 3D model is built from simple shapes in code, so the game downloads no art files.
import * as THREE from 'three';

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.02, flatShading: true, ...opts }));
  }
  return matCache.get(key);
}

// Shared "glowing" materials: brightened at night by main.js
export const nightMats = {
  window: new THREE.MeshStandardMaterial({ color: '#bfe3ff', emissive: '#ffc94d', emissiveIntensity: 0, roughness: 0.3 }),
  lamp: new THREE.MeshStandardMaterial({ color: '#fff6d0', emissive: '#ffd56b', emissiveIntensity: 0, roughness: 0.3 }),
  headlight: new THREE.MeshStandardMaterial({ color: '#fffbe0', emissive: '#fff2a8', emissiveIntensity: 0.2 }),
  taillight: new THREE.MeshStandardMaterial({ color: '#ff5a5a', emissive: '#ff2a2a', emissiveIntensity: 0.2 }),
};

const geo = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 6),
  sphere: new THREE.IcosahedronGeometry(1, 1),
  sphere0: new THREE.IcosahedronGeometry(1, 0),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  cone8: new THREE.ConeGeometry(1, 1, 8),
};

function mesh(g, m, sx, sy, sz, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.scale.set(sx, sy, sz);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  return o;
}
export const box = (w, h, d, m, x, y, z, s) => mesh(geo.box, m, w, h, d, x, y, z, s);
const cyl = (r, h, m, x, y, z, seg) => mesh(seg === 6 ? geo.cyl6 : geo.cyl, m, r, h, r, x, y, z);

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const WALLS = ['#ffd6a5', '#fdffb6', '#caffbf', '#9bf6ff', '#a0c4ff', '#ffc6ff', '#ffadad', '#fff1e6', '#e2ece9'];
const ROOFS = ['#e76f51', '#d1495b', '#6d597a', '#3a86ff', '#2a9d8f', '#f4a261', '#8d5a3b'];

// A triangular prism for gable roofs
const gableGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 0.5); s.lineTo(-0.5, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  return g;
})();

function windowsOn(group, w, h, d, y0, rows, cols, faceZ = true, faceX = true) {
  for (let r = 0; r < rows; r++) {
    const y = y0 + (r + 0.5) * (h / rows);
    for (let c = 0; c < cols; c++) {
      const off = -w / 2 + (c + 0.5) * (w / cols);
      if (faceZ) {
        group.add(box(w / cols * 0.5, h / rows * 0.45, 0.02, nightMats.window, off, y, d / 2 + 0.005, false));
        group.add(box(w / cols * 0.5, h / rows * 0.45, 0.02, nightMats.window, off, y, -d / 2 - 0.005, false));
      }
      if (faceX) {
        const offz = -d / 2 + (c + 0.5) * (d / cols);
        group.add(box(0.02, h / rows * 0.45, d / cols * 0.5, nightMats.window, w / 2 + 0.005, y, offz, false));
        group.add(box(0.02, h / rows * 0.45, d / cols * 0.5, nightMats.window, -w / 2 - 0.005, y, offz, false));
      }
    }
  }
}

export function makeHouse(level, colorSeed) {
  const g = new THREE.Group();
  const wall = mat(WALLS[colorSeed % WALLS.length]);
  const roof = mat(ROOFS[colorSeed % ROOFS.length]);
  // little garden patch
  g.add(box(0.92, 0.03, 0.92, mat('#8fd16a'), 0, 0.015, 0, false));
  if (level === 1) {
    g.add(box(0.5, 0.38, 0.48, wall, 0, 0.19 + 0.03, 0));
    const r = mesh(geo.cone4, roof, 0.45, 0.32, 0.45, 0, 0.41 + 0.16, 0);
    r.rotation.y = Math.PI / 4; g.add(r);
    g.add(box(0.12, 0.2, 0.02, mat('#8d5a3b'), 0, 0.13, 0.245, false));
    windowsOn(g, 0.5, 0.2, 0.48, 0.15, 1, 2, false, true);
    g.add(box(0.07, 0.18, 0.07, mat('#b5838d'), 0.13, 0.62, -0.08)); // chimney
    // fence
    for (let i = -2; i <= 2; i++) g.add(box(0.03, 0.08, 0.03, mat('#ffffff'), i * 0.2, 0.07, 0.42, false));
    g.add(box(0.84, 0.02, 0.02, mat('#ffffff'), 0, 0.09, 0.42, false));
  } else if (level === 2) {
    g.add(box(0.7, 0.62, 0.56, wall, 0, 0.34, 0));
    const r = mesh(gableGeo, roof, 0.82, 0.6, 0.66, 0, 0.65, 0);
    g.add(r);
    g.add(box(0.14, 0.24, 0.02, mat('#8d5a3b'), 0, 0.15, 0.285, false));
    windowsOn(g, 0.7, 0.55, 0.56, 0.08, 2, 3, true, false);
    g.add(box(0.3, 0.04, 0.12, mat('#ffffff'), 0, 0.3, 0.34, false)); // porch roof
  } else {
    const h = 1.5;
    g.add(box(0.8, h, 0.8, wall, 0, h / 2 + 0.03, 0));
    windowsOn(g, 0.8, h - 0.25, 0.8, 0.2, 5, 3);
    g.add(box(0.84, 0.06, 0.84, roof, 0, h + 0.06, 0));
    g.add(box(0.2, 0.12, 0.2, mat('#cfd8dc'), 0.2, h + 0.15, 0.15));
    g.add(box(0.2, 0.18, 0.02, mat('#5d4037'), 0, 0.12, 0.405, false));
    // rooftop garden
    g.add(mesh(geo.sphere, mat('#52b788'), 0.1, 0.1, 0.1, -0.22, h + 0.15, -0.2));
  }
  return g;
}

export function makeShop(colorSeed) {
  const g = new THREE.Group();
  const colors = [['#ff6b6b', '#ffffff'], ['#4d96ff', '#ffffff'], ['#6bcb77', '#fff7d6'], ['#ffd93d', '#ff6b6b']];
  const [c1, c2] = colors[colorSeed % colors.length];
  g.add(box(0.96, 0.03, 0.96, mat('#d9d9d9'), 0, 0.015, 0, false));
  g.add(box(0.82, 0.55, 0.66, mat(c2 === '#ffffff' ? '#fff3e0' : c2), 0, 0.3, -0.05));
  g.add(box(0.86, 0.06, 0.7, mat(c1), 0, 0.6, -0.05));
  g.add(box(0.7, 0.25, 0.02, nightMats.window, 0, 0.22, 0.285, false)); // shop window
  // striped awning
  for (let i = 0; i < 6; i++) {
    const s = box(0.14, 0.02, 0.22, mat(i % 2 ? c2 : c1), -0.35 + i * 0.14, 0.45, 0.38, true);
    s.rotation.x = 0.4; g.add(s);
  }
  // sign on top
  g.add(box(0.6, 0.2, 0.05, mat(c1), 0, 0.68, 0.1));
  g.add(mesh(geo.sphere, mat('#ffd166', { emissive: '#ffb703', emissiveIntensity: 0.3 }), 0.07, 0.07, 0.07, 0, 0.68, 0.14));
  // crates of fruit
  g.add(box(0.14, 0.08, 0.1, mat('#a47148'), -0.3, 0.07, 0.38));
  g.add(mesh(geo.sphere, mat('#ff595e'), 0.035, 0.035, 0.035, -0.32, 0.13, 0.38));
  g.add(mesh(geo.sphere, mat('#8ac926'), 0.035, 0.035, 0.035, -0.27, 0.13, 0.39));
  g.add(box(0.14, 0.08, 0.1, mat('#a47148'), 0.3, 0.07, 0.38));
  g.add(mesh(geo.sphere, mat('#ffca3a'), 0.035, 0.035, 0.035, 0.3, 0.13, 0.38));
  return g;
}

export function makeTurbine() {
  const g = new THREE.Group();
  g.add(box(0.5, 0.06, 0.5, mat('#cfd8dc'), 0, 0.03, 0));
  const tower = mesh(new THREE.CylinderGeometry(0.04, 0.08, 1.6, 8), mat('#ffffff'), 1, 1, 1, 0, 0.86, 0);
  g.add(tower);
  g.add(box(0.12, 0.1, 0.22, mat('#f1f1f1'), 0, 1.68, 0));
  const hub = new THREE.Group();
  hub.position.set(0, 1.68, 0.13);
  hub.add(mesh(geo.sphere, mat('#ffcb47'), 0.05, 0.05, 0.05));
  for (let i = 0; i < 3; i++) {
    const blade = box(0.06, 0.62, 0.015, mat('#ffffff'), 0, 0.32, 0);
    const arm = new THREE.Group(); arm.rotation.z = (i * Math.PI * 2) / 3; arm.add(blade);
    blade.add(box(1.02, 0.12, 1.2, mat('#ff7b7b'), 0, 0.44, 0, false)); // red tip
    hub.add(arm);
  }
  g.add(hub);
  g.userData.spin = hub;
  return g;
}

export function makeWaterTower() {
  const g = new THREE.Group();
  g.add(box(0.6, 0.04, 0.6, mat('#cfd8dc'), 0, 0.02, 0));
  const legM = mat('#90a4ae');
  for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
    g.add(box(0.05, 0.8, 0.05, legM, x, 0.42, z));
  }
  g.add(box(0.4, 0.03, 0.03, legM, 0, 0.45, 0.18));
  g.add(box(0.4, 0.03, 0.03, legM, 0, 0.45, -0.18));
  g.add(cyl(0.3, 0.42, mat('#4fc3f7'), 0, 1.02, 0));
  g.add(mesh(geo.cone8, mat('#0288d1'), 0.33, 0.2, 0.33, 0, 1.33, 0));
  g.add(cyl(0.305, 0.06, mat('#ffffff'), 0, 1.0, 0));
  // water drop sign
  g.add(mesh(geo.sphere, mat('#ffffff'), 0.07, 0.07, 0.03, 0, 1.08, 0.3));
  return g;
}

export function makeTree(kind = Math.random() < 0.35 ? 'pine' : 'round', scale = 1) {
  const g = new THREE.Group();
  g.add(cyl(0.04 * scale, 0.2 * scale, mat('#8d5a3b'), 0, 0.1 * scale, 0, 6));
  if (kind === 'pine') {
    const c = mat(pick(['#2d6a4f', '#40916c', '#1b4332']));
    g.add(mesh(geo.cone8, c, 0.2 * scale, 0.32 * scale, 0.2 * scale, 0, 0.32 * scale, 0));
    g.add(mesh(geo.cone8, c, 0.15 * scale, 0.26 * scale, 0.15 * scale, 0, 0.48 * scale, 0));
  } else {
    const c = mat(pick(['#52b788', '#74c69d', '#40916c', '#95d5b2', '#80b918']));
    g.add(mesh(geo.sphere, c, 0.19 * scale, 0.19 * scale, 0.19 * scale, 0, 0.36 * scale, 0));
    if (Math.random() < 0.3) {
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * 6.28;
        g.add(mesh(geo.sphere, mat('#ff595e'), 0.025, 0.025, 0.025, Math.cos(a) * 0.16 * scale, 0.36 * scale + rand(-0.06, 0.06), Math.sin(a) * 0.16 * scale, false));
      }
    }
  }
  g.rotation.y = Math.random() * 6.28;
  return g;
}

export function makePark() {
  const g = new THREE.Group();
  g.add(box(0.96, 0.04, 0.96, mat('#7ddc6a'), 0, 0.02, 0, false));
  // path
  g.add(box(0.96, 0.045, 0.16, mat('#f3dfb4'), 0, 0.022, 0, false));
  g.add(box(0.16, 0.045, 0.96, mat('#f3dfb4'), 0, 0.022, 0, false));
  // fountain
  g.add(cyl(0.17, 0.08, mat('#cfd8dc'), 0, 0.08, 0));
  g.add(cyl(0.14, 0.02, mat('#4fc3f7', { emissive: '#1e88e5', emissiveIntensity: 0.15 }), 0, 0.12, 0));
  g.add(cyl(0.025, 0.16, mat('#cfd8dc'), 0, 0.18, 0));
  const spray = mesh(geo.sphere, mat('#b3e5fc', { transparent: true, opacity: 0.8 }), 0.05, 0.05, 0.05, 0, 0.3, 0);
  g.add(spray);
  g.userData.spray = spray;
  // trees
  for (const [x, z] of [[-0.3, -0.3], [0.3, 0.3], [0.3, -0.3]]) {
    const t = makeTree('round', 1.1); t.position.set(x, 0.03, z); g.add(t);
  }
  // bench
  g.add(box(0.2, 0.03, 0.07, mat('#a0522d'), -0.3, 0.1, 0.3));
  g.add(box(0.2, 0.07, 0.02, mat('#a0522d'), -0.3, 0.14, 0.34));
  // flowers
  const fc = ['#ff595e', '#ffca3a', '#ff99c8', '#ffffff', '#c77dff'];
  for (let i = 0; i < 14; i++) {
    const x = rand(-0.44, 0.44), z = rand(-0.44, 0.44);
    if (Math.abs(x) < 0.12 || Math.abs(z) < 0.12) continue;
    g.add(mesh(geo.sphere0, mat(pick(fc)), 0.025, 0.025, 0.025, x, 0.06, z, false));
  }
  return g;
}

export function makeTownHall() {
  const g = new THREE.Group();
  g.add(box(0.98, 0.05, 0.98, mat('#e9e4d4'), 0, 0.025, 0, false));
  g.add(box(0.8, 0.08, 0.7, mat('#f5f5f5'), 0, 0.09, -0.02));
  g.add(box(0.7, 0.5, 0.5, mat('#fdf6e3'), 0, 0.38, -0.08));
  windowsOn(g, 0.7, 0.35, 0.5, 0.2, 1, 3, false, true);
  for (let i = 0; i < 4; i++) g.add(cyl(0.03, 0.45, mat('#ffffff'), -0.24 + i * 0.16, 0.36, 0.22));
  const pediment = mesh(gableGeo, mat('#f0e6d2'), 0.78, 0.35, 0.12, 0, 0.62, 0.22);
  g.add(pediment);
  g.add(box(0.76, 0.05, 0.58, mat('#ffffff'), 0, 0.65, -0.05));
  g.add(cyl(0.16, 0.18, mat('#fdf6e3'), 0, 0.76, -0.08));
  g.add(mesh(new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#4cc9f0'), 1, 1, 1, 0, 0.85, -0.08));
  // flag
  g.add(cyl(0.012, 0.4, mat('#9e9e9e'), 0, 1.2, -0.08));
  const flag = box(0.2, 0.12, 0.01, mat('#ff6b6b'), 0.1, 1.33, -0.08);
  g.add(flag);
  g.userData.flag = flag;
  g.add(box(0.12, 0.2, 0.02, mat('#8d5a3b'), 0, 0.23, 0.175, false));
  return g;
}

// Road tile: asphalt with sidewalks and white dashes towards each connected neighbour
export function makeRoad(n, e, s, w, withLamp) {
  const g = new THREE.Group();
  g.add(box(1, 0.04, 1, mat('#5f6b78'), 0, 0.02, 0, false));
  const side = mat('#d6dde4');
  const sw = 0.1;
  // sidewalk corners always
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    g.add(box(sw, 0.06, sw, side, x * (0.5 - sw / 2), 0.03, z * (0.5 - sw / 2), false));
  }
  // sidewalk edges where there is no neighbour
  if (!n) g.add(box(1, 0.06, sw, side, 0, 0.03, -0.5 + sw / 2, false));
  if (!s) g.add(box(1, 0.06, sw, side, 0, 0.03, 0.5 - sw / 2, false));
  if (!w) g.add(box(sw, 0.06, 1, side, -0.5 + sw / 2, 0.03, 0, false));
  if (!e) g.add(box(sw, 0.06, 1, side, 0.5 - sw / 2, 0.03, 0, false));
  const dash = mat('#fff3b0');
  const count = n + e + s + w;
  if (count === 0) {
    g.add(box(0.3, 0.045, 0.3, mat('#6c7a89'), 0, 0.023, 0, false));
  }
  const dirs = [[n, 0, -1], [e, 1, 0], [s, 0, 1], [w, -1, 0]];
  for (const [on, dx, dz] of dirs) {
    if (!on) continue;
    for (const t of [0.15, 0.38]) {
      g.add(box(dx ? 0.12 : 0.04, 0.045, dz ? 0.12 : 0.04, dash, dx * t, 0.023, dz * t, false));
    }
  }
  if (withLamp) {
    const lp = new THREE.Group();
    lp.add(cyl(0.015, 0.4, mat('#455a64'), 0, 0.2, 0, 6));
    lp.add(mesh(geo.sphere, nightMats.lamp, 0.045, 0.045, 0.045, 0, 0.42, 0, false));
    lp.position.set(0.44, 0, 0.44);
    g.add(lp);
  }
  return g;
}

const CAR_COLORS = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff924c', '#ffffff', '#f15bb5'];
export function makeCar() {
  const g = new THREE.Group();
  const kind = Math.random();
  const body = mat(pick(CAR_COLORS));
  if (kind < 0.12) {
    // little bus
    g.add(box(0.36, 0.14, 0.14, mat('#ffbe0b'), 0, 0.1, 0));
    g.add(box(0.3, 0.05, 0.145, nightMats.window, 0.01, 0.13, 0, false));
  } else {
    g.add(box(0.26, 0.07, 0.13, body, 0, 0.075, 0));
    g.add(box(0.14, 0.06, 0.11, body, -0.02, 0.135, 0));
    g.add(box(0.145, 0.04, 0.115, nightMats.window, -0.02, 0.135, 0, false));
  }
  const wm = mat('#263238');
  for (const [x, z] of [[-0.08, 0.065], [0.08, 0.065], [-0.08, -0.065], [0.08, -0.065]]) {
    g.add(box(0.06, 0.06, 0.02, wm, x, 0.04, z, false));
  }
  const front = kind < 0.12 ? 0.18 : 0.13;
  g.add(box(0.01, 0.025, 0.03, nightMats.headlight, front, 0.08, 0.04, false));
  g.add(box(0.01, 0.025, 0.03, nightMats.headlight, front, 0.08, -0.04, false));
  g.add(box(0.01, 0.025, 0.03, nightMats.taillight, -front, 0.08, 0.04, false));
  g.add(box(0.01, 0.025, 0.03, nightMats.taillight, -front, 0.08, -0.04, false));
  return g;
}

export function makeCloud() {
  const g = new THREE.Group();
  const m = mat('#ffffff', { roughness: 1 });
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const r = rand(0.5, 0.9);
    g.add(mesh(geo.sphere, m, r, r * 0.8, r, i * 0.7 - n * 0.35, rand(-0.1, 0.2), rand(-0.3, 0.3), false));
  }
  return g;
}

// Emoji drawn into a texture for the thought bubbles above buildings
const emojiTex = new Map();
export function emojiTexture(emoji, bubble = true) {
  const key = emoji + bubble;
  if (emojiTex.has(key)) return emojiTex.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  if (bubble) {
    x.fillStyle = 'rgba(255,255,255,0.95)';
    x.beginPath(); x.arc(64, 58, 50, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.moveTo(50, 100); x.lineTo(64, 124); x.lineTo(78, 100); x.fill();
  }
  x.font = '64px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(emoji, 64, 62);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  emojiTex.set(key, t);
  return t;
}

// ---------- play places and services ----------
function kid(color) {
  const g = new THREE.Group();
  g.add(mesh(geo.cyl, mat(color), 0.03, 0.08, 0.03, 0, 0.06, 0));
  g.add(mesh(geo.sphere, mat('#f1c27d'), 0.03, 0.03, 0.03, 0, 0.13, 0));
  return g;
}

export function makePlayground() {
  const g = new THREE.Group();
  g.add(box(0.96, 0.04, 0.96, mat('#8fdc6a'), 0, 0.02, 0, false));
  g.add(box(0.5, 0.045, 0.5, mat('#f6dfa4'), 0.18, 0.023, 0.18, false)); // sand pit
  // slide
  const slide = new THREE.Group();
  slide.add(box(0.03, 0.32, 0.03, mat('#ff595e'), -0.08, 0.16, -0.05));
  slide.add(box(0.03, 0.32, 0.03, mat('#ff595e'), -0.08, 0.16, 0.05));
  slide.add(box(0.14, 0.03, 0.14, mat('#ffca3a'), -0.08, 0.32, 0));
  const chute = box(0.4, 0.02, 0.1, mat('#1982c4'), 0.08, 0.18, 0);
  chute.rotation.z = -0.75; slide.add(chute);
  slide.position.set(-0.22, 0, -0.22);
  g.add(slide);
  // swings
  const frame = mat('#6a4c93');
  g.add(box(0.03, 0.34, 0.03, frame, 0.05, 0.17, -0.38));
  g.add(box(0.03, 0.34, 0.03, frame, 0.42, 0.17, -0.38));
  g.add(box(0.4, 0.03, 0.03, frame, 0.235, 0.34, -0.38));
  const swings = [];
  for (const x of [0.15, 0.32]) {
    const sw = new THREE.Group();
    sw.position.set(x, 0.33, -0.38);
    sw.add(box(0.005, 0.22, 0.005, mat('#555555'), -0.03, -0.11, 0, false));
    sw.add(box(0.005, 0.22, 0.005, mat('#555555'), 0.03, -0.11, 0, false));
    sw.add(box(0.08, 0.015, 0.05, mat('#ff924c'), 0, -0.22, 0));
    const k = kid(x < 0.2 ? '#ff99c8' : '#8ac926'); k.position.y = -0.24; sw.add(k);
    g.add(sw); swings.push(sw);
  }
  // see-saw
  const saw = new THREE.Group();
  saw.position.set(0.2, 0.07, 0.25);
  g.add(box(0.04, 0.07, 0.04, mat('#555555'), 0.2, 0.035, 0.25));
  saw.add(box(0.44, 0.02, 0.05, mat('#ff595e'), 0, 0.01, 0));
  const k1 = kid('#1982c4'); k1.position.set(-0.18, 0.0, 0); saw.add(k1);
  const k2 = kid('#ffca3a'); k2.position.set(0.18, 0.0, 0); saw.add(k2);
  g.add(saw);
  // ball
  g.add(mesh(geo.sphere, mat('#ff595e'), 0.04, 0.04, 0.04, -0.3, 0.06, 0.3));
  g.userData.swings = swings;
  g.userData.saw = saw;
  return g;
}

export function makeFunFair() {
  const g = new THREE.Group();
  g.add(box(0.98, 0.04, 0.98, mat('#ffe0f0'), 0, 0.02, 0, false));
  const leg = mat('#ffffff');
  for (const s of [-1, 1]) {
    const a = box(0.03, 0.75, 0.03, leg, s * 0.16, 0.37, -0.12); a.rotation.z = s * 0.35; g.add(a);
    const b = box(0.03, 0.75, 0.03, leg, s * 0.16, 0.37, 0.12); b.rotation.z = s * 0.35; g.add(b);
  }
  const wheel = new THREE.Group();
  wheel.position.set(0, 0.72, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.015, 6, 24), mat('#ff4fa3'));
  ring.position.z = 0.1; wheel.add(ring);
  const ring2 = ring.clone(); ring2.position.z = -0.1; wheel.add(ring2);
  const cabins = [];
  const cc = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff924c', '#00bbf9', '#f15bb5'];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spoke = box(0.01, 0.4, 0.01, mat('#ffffff'), Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0, false);
    spoke.rotation.z = a - Math.PI / 2; wheel.add(spoke);
    const cab = new THREE.Group();
    cab.position.set(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0);
    cab.add(box(0.1, 0.08, 0.14, mat(cc[i]), 0, -0.06, 0));
    wheel.add(cab); cabins.push(cab);
  }
  wheel.add(mesh(geo.sphere, mat('#ffd166', { emissive: '#ffb703', emissiveIntensity: 0.5 }), 0.05, 0.05, 0.05));
  g.add(wheel);
  // ticket booth and balloons
  g.add(box(0.16, 0.18, 0.14, mat('#ffffff'), -0.36, 0.11, 0.36));
  g.add(mesh(geo.cone4, mat('#ff4fa3'), 0.14, 0.1, 0.14, -0.36, 0.25, 0.36));
  for (const [x, c] of [[0.3, '#ff595e'], [0.36, '#ffca3a'], [0.42, '#1982c4']]) {
    g.add(box(0.004, 0.25, 0.004, mat('#999999'), x, 0.16, 0.38, false));
    g.add(mesh(geo.sphere, mat(c), 0.04, 0.05, 0.04, x, 0.31, 0.38));
  }
  g.userData.wheel = wheel;
  g.userData.cabins = cabins;
  return g;
}

export function makeSchool() {
  const g = new THREE.Group();
  g.add(box(0.98, 0.03, 0.98, mat('#9ad77a'), 0, 0.015, 0, false));
  g.add(box(0.98, 0.035, 0.35, mat('#e07a5f'), 0, 0.018, 0.3, false)); // running track
  const brick = mat('#f4a261');
  g.add(box(0.86, 0.5, 0.45, brick, 0, 0.28, -0.2));
  g.add(box(0.3, 0.7, 0.45, brick, 0, 0.38, -0.2));
  windowsOn(g, 0.86, 0.4, 0.45, 0.08, 2, 4, true, false);
  g.add(box(0.9, 0.04, 0.5, mat('#264653'), 0, 0.55, -0.2));
  g.add(mesh(gableGeo, mat('#264653'), 0.34, 0.3, 0.5, 0, 0.74, -0.2));
  // clock
  g.add(cyl(0.07, 0.02, mat('#ffffff'), 0, 0.62, 0.03).rotateX(Math.PI / 2));
  g.add(box(0.12, 0.2, 0.02, mat('#8d5a3b'), 0, 0.12, 0.035, false));
  // flag
  g.add(cyl(0.01, 0.5, mat('#9e9e9e'), 0.4, 0.27, 0.1, 6));
  const flag = box(0.14, 0.09, 0.01, mat('#2a9d8f'), 0.47, 0.47, 0.1);
  g.add(flag);
  g.userData.flag = flag;
  // yellow school bus
  const bus = new THREE.Group();
  bus.add(box(0.36, 0.13, 0.14, mat('#ffbe0b'), 0, 0.1, 0));
  bus.add(box(0.3, 0.05, 0.145, nightMats.window, 0.01, 0.13, 0, false));
  bus.add(box(0.36, 0.015, 0.145, mat('#222222'), 0, 0.08, 0, false));
  bus.position.set(-0.2, 0, 0.3);
  g.add(bus);
  return g;
}

export function makeHospital() {
  const g = new THREE.Group();
  g.add(box(0.98, 0.03, 0.98, mat('#d8e2dc'), 0, 0.015, 0, false));
  const white = mat('#f8f9fa');
  g.add(box(0.8, 1.1, 0.55, white, 0, 0.58, -0.15));
  g.add(box(0.5, 0.35, 0.3, white, 0, 0.2, 0.25));
  windowsOn(g, 0.8, 0.95, 0.55, 0.15, 4, 4, false, true);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    g.add(box(0.1, 0.1, 0.02, nightMats.window, -0.3 + c * 0.2, 0.25 + r * 0.22, 0.13, false));
  }
  // red cross signs
  const red = mat('#e63946', { emissive: '#e63946', emissiveIntensity: 0.4 });
  g.add(box(0.2, 0.06, 0.02, red, 0, 0.95, 0.135, false));
  g.add(box(0.06, 0.2, 0.02, red, 0, 0.95, 0.135, false));
  // helipad
  g.add(cyl(0.2, 0.02, mat('#2b2d42'), 0, 1.14, -0.15));
  g.add(box(0.02, 0.012, 0.16, mat('#ffffff'), -0.05, 1.155, -0.15, false));
  g.add(box(0.02, 0.012, 0.16, mat('#ffffff'), 0.05, 1.155, -0.15, false));
  g.add(box(0.1, 0.012, 0.02, mat('#ffffff'), 0, 1.155, -0.15, false));
  g.add(box(0.5, 0.03, 0.12, mat('#e63946'), 0, 0.38, 0.42));
  return g;
}

export function makeRescueStation() {
  const g = new THREE.Group();
  g.add(box(0.98, 0.03, 0.98, mat('#cfd8dc'), 0, 0.015, 0, false));
  const red = mat('#d62828');
  g.add(box(0.8, 0.5, 0.6, red, 0, 0.28, -0.1));
  g.add(box(0.84, 0.05, 0.64, mat('#ffffff'), 0, 0.55, -0.1));
  for (const x of [-0.2, 0.2]) {
    g.add(box(0.3, 0.32, 0.02, mat('#eeeeee'), x, 0.19, 0.205, false));
    for (let i = 0; i < 4; i++) g.add(box(0.3, 0.01, 0.025, mat('#bbbbbb'), x, 0.07 + i * 0.08, 0.21, false));
  }
  // tower with flashing light
  g.add(box(0.2, 0.9, 0.2, red, 0.3, 0.45, -0.3));
  g.add(box(0.24, 0.05, 0.24, mat('#ffffff'), 0.3, 0.92, -0.3));
  const light = mesh(geo.sphere, new THREE.MeshStandardMaterial({ color: '#ff3b3b', emissive: '#ff0000', emissiveIntensity: 0.5 }), 0.06, 0.06, 0.06, 0.3, 1.0, -0.3, false);
  g.add(light);
  g.userData.blink = light;
  return g;
}

// rescue vehicles drive out to help
export function makeVehicle(kind) {
  const g = new THREE.Group();
  const wm = mat('#263238');
  const wheels = (len) => { for (const [x, z] of [[-len, 0.07], [len, 0.07], [-len, -0.07], [len, -0.07]]) g.add(box(0.07, 0.07, 0.02, wm, x, 0.04, z, false)); };
  let lights = [];
  if (kind === 'truck') {
    g.add(box(0.4, 0.12, 0.15, mat('#d62828'), 0, 0.1, 0));
    g.add(box(0.12, 0.09, 0.15, mat('#d62828'), 0.15, 0.2, 0));
    g.add(box(0.06, 0.05, 0.155, nightMats.window, 0.17, 0.21, 0, false));
    g.add(box(0.3, 0.02, 0.06, mat('#cccccc'), -0.05, 0.18, 0)); // ladder
    wheels(0.12);
  } else if (kind === 'ambulance') {
    g.add(box(0.34, 0.16, 0.15, mat('#ffffff'), 0, 0.12, 0));
    g.add(box(0.34, 0.03, 0.152, mat('#e63946'), 0, 0.12, 0, false));
    g.add(box(0.06, 0.05, 0.155, nightMats.window, 0.14, 0.16, 0, false));
    wheels(0.1);
  } else {
    g.add(box(0.3, 0.12, 0.15, mat('#f77f00'), 0, 0.1, 0));
    g.add(box(0.12, 0.08, 0.14, mat('#f77f00'), -0.02, 0.2, 0));
    const blade = box(0.03, 0.08, 0.24, mat('#adb5bd'), 0.19, 0.06, 0); blade.rotation.y = 0.3; g.add(blade);
    wheels(0.09);
  }
  const red = new THREE.MeshStandardMaterial({ color: '#ff3b3b', emissive: '#ff0000', emissiveIntensity: 1 });
  const blue = new THREE.MeshStandardMaterial({ color: kind === 'plow' ? '#ffd166' : '#3b82ff', emissive: kind === 'plow' ? '#ffb703' : '#1e5bff', emissiveIntensity: 0 });
  const top = kind === 'ambulance' ? 0.21 : kind === 'truck' ? 0.255 : 0.25;
  g.add(box(0.03, 0.025, 0.04, red, 0.05, top, 0.035, false));
  g.add(box(0.03, 0.025, 0.04, blue, 0.05, top, -0.035, false));
  lights = [red, blue];
  g.userData.lights = lights;
  return g;
}

// flames for a building on fire
export function makeFire() {
  const g = new THREE.Group();
  const flames = [];
  const cols = ['#ff6d00', '#ffab00', '#ff3d00'];
  for (let i = 0; i < 5; i++) {
    const f = new THREE.Mesh(geo.cone8, new THREE.MeshStandardMaterial({ color: cols[i % 3], emissive: cols[i % 3], emissiveIntensity: 1.2, transparent: true, opacity: 0.9, flatShading: true }));
    f.position.set((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4);
    f.userData.base = 0.15 + Math.random() * 0.15;
    f.userData.ph = Math.random() * 6;
    g.add(f); flames.push(f);
  }
  g.userData.flames = flames;
  return g;
}

// ---------- town life: people, pets and surprises ----------
const SKIN = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
const CLOTHES = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff924c', '#f15bb5', '#00bbf9', '#ffffff'];
export function makePerson(child = false) {
  const g = new THREE.Group();
  const s = child ? 0.7 : 1;
  const body = new THREE.Group();
  body.add(mesh(geo.cyl, mat(pick(['#264653', '#3d5a80', '#6d6875', '#283618'])), 0.022 * s, 0.07 * s, 0.022 * s, 0, 0.035 * s, 0, false));
  body.add(mesh(geo.cyl6, mat(pick(CLOTHES)), 0.035 * s, 0.09 * s, 0.035 * s, 0, 0.11 * s, 0));
  body.add(mesh(geo.sphere, mat(pick(SKIN)), 0.032 * s, 0.032 * s, 0.032 * s, 0, 0.18 * s, 0, false));
  if (Math.random() < 0.5) body.add(mesh(geo.sphere, mat(pick(['#3b2a20', '#1d1d1d', '#a0522d', '#f4d35e'])), 0.034 * s, 0.018 * s, 0.034 * s, 0, 0.2 * s, -0.004, false));
  else if (child && Math.random() < 0.5) body.add(mesh(geo.cone8, mat(pick(CLOTHES)), 0.03, 0.05, 0.03, 0, 0.225 * s, 0, false));
  g.add(body);
  g.userData.body = body;
  return g;
}

export function makePet(kind) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  if (kind === 'dog') {
    const c = mat(pick(['#c68642', '#ffffff', '#3b2a20', '#e9c46a']));
    body.add(box(0.12, 0.06, 0.06, c, 0, 0.07, 0));
    body.add(box(0.06, 0.06, 0.05, c, 0.07, 0.11, 0));
    body.add(box(0.02, 0.035, 0.015, mat('#3b2a20'), 0.06, 0.15, 0.022, false));
    body.add(box(0.02, 0.035, 0.015, mat('#3b2a20'), 0.06, 0.15, -0.022, false));
    body.add(box(0.025, 0.02, 0.03, mat('#222222'), 0.105, 0.11, 0, false));
    const tail = box(0.05, 0.012, 0.012, c, -0.08, 0.1, 0, false); tail.rotation.z = 0.7; body.add(tail);
    body.userData.tail = tail;
    for (const [x, z] of [[-0.04, 0.02], [0.04, 0.02], [-0.04, -0.02], [0.04, -0.02]]) body.add(box(0.018, 0.05, 0.018, c, x, 0.025, z, false));
  } else if (kind === 'cat' || kind === 'kitten') {
    const s = kind === 'kitten' ? 0.8 : 1;
    const c = mat(pick(['#f4a261', '#adb5bd', '#2b2d42', '#fefae0', '#e76f51']));
    body.add(box(0.1 * s, 0.05 * s, 0.05 * s, c, 0, 0.06 * s, 0));
    body.add(mesh(geo.sphere, c, 0.037 * s, 0.035 * s, 0.037 * s, 0.065 * s, 0.1 * s, 0));
    for (const z of [0.018, -0.018]) { const e = mesh(geo.cone4, c, 0.014 * s, 0.03 * s, 0.014 * s, 0.065 * s, 0.14 * s, z * s, false); body.add(e); }
    const tail = box(0.012 * s, 0.08 * s, 0.012 * s, c, -0.06 * s, 0.1 * s, 0, false); tail.rotation.z = 0.3; body.add(tail);
    body.userData.tail = tail;
    for (const [x, z] of [[-0.035, 0.015], [0.035, 0.015], [-0.035, -0.015], [0.035, -0.015]]) body.add(box(0.014 * s, 0.04 * s, 0.014 * s, c, x * s, 0.02 * s, z * s, false));
  } else if (kind === 'duck') {
    body.add(mesh(geo.sphere, mat('#fff3b0'), 0.07, 0.05, 0.05, 0, 0.03, 0));
    body.add(mesh(geo.sphere, mat('#fff3b0'), 0.035, 0.035, 0.035, 0.05, 0.09, 0));
    body.add(box(0.035, 0.012, 0.025, mat('#ff9f1c'), 0.09, 0.085, 0, false));
  }
  g.add(body);
  g.userData.body = body;
  return g;
}

export function makeBird() {
  const g = new THREE.Group();
  const m = mat(pick(['#ffffff', '#2b2d42', '#ffca3a', '#90e0ef']));
  g.add(box(0.14, 0.05, 0.05, m, 0, 0, 0, false));
  const wings = [];
  for (const sgn of [1, -1]) {
    const pivot = new THREE.Group();
    pivot.add(box(0.07, 0.01, 0.14, m, 0, 0, sgn * 0.07, false));
    g.add(pivot); wings.push(pivot);
  }
  g.add(box(0.03, 0.015, 0.02, mat('#ff9f1c'), 0.085, 0, 0, false));
  g.userData.wings = wings;
  return g;
}

export function makeButterfly() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: pick(['#ff99c8', '#fcf6bd', '#a9def9', '#e4c1f9', '#ffb703']), side: THREE.DoubleSide, flatShading: true });
  const wings = [];
  for (const sgn of [1, -1]) {
    const pivot = new THREE.Group();
    const w = new THREE.Mesh(geo.box, m); w.scale.set(0.05, 0.004, 0.06); w.position.z = sgn * 0.03;
    pivot.add(w); g.add(pivot); wings.push(pivot);
  }
  g.userData.wings = wings;
  return g;
}

// a treasure chest that sparkles
export function makeChest() {
  const g = new THREE.Group();
  g.add(box(0.24, 0.14, 0.16, mat('#a0522d'), 0, 0.07, 0));
  const lid = box(0.25, 0.06, 0.17, mat('#cd853f'), 0, 0.17, 0);
  g.add(lid);
  g.add(box(0.26, 0.03, 0.03, mat('#ffd700', { metalness: 0.6, roughness: 0.3 }), 0, 0.1, 0.075, false));
  g.add(box(0.04, 0.05, 0.02, mat('#ffd700', { metalness: 0.6, roughness: 0.3 }), 0, 0.12, 0.085, false));
  const glow = new THREE.Mesh(geo.sphere0, new THREE.MeshStandardMaterial({ color: '#fff6a0', emissive: '#ffe066', emissiveIntensity: 2, transparent: true, opacity: 0.85 }));
  glow.scale.setScalar(0.05); glow.position.y = 0.3;
  g.add(glow);
  g.userData.glow = glow;
  return g;
}

// a string of lanterns and a crescent moon for a decorated home
export function makeLanterns(h) {
  const g = new THREE.Group();
  const cols = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#f15bb5'];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.MeshStandardMaterial({ color: cols[i], emissive: cols[i], emissiveIntensity: 0.9, flatShading: true });
    const l = mesh(geo.sphere0, m, 0.035, 0.05, 0.035, -0.32 + i * 0.16, h - 0.04 - Math.sin((i / 4) * Math.PI) * 0.06, 0.36, false);
    g.add(l);
  }
  g.add(box(0.66, 0.008, 0.008, mat('#5d4037'), 0, h, 0.36, false));
  const moon = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 14, Math.PI * 1.3), new THREE.MeshStandardMaterial({ color: '#ffe066', emissive: '#ffd23f', emissiveIntensity: 1 }));
  moon.position.set(0, h + 0.18, 0.3);
  moon.rotation.z = 0.9;
  g.add(moon);
  return g;
}

export function makeBalloon() {
  const g = new THREE.Group();
  const c = pick(CLOTHES.slice(0, 8));
  g.add(mesh(geo.sphere, new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, flatShading: false }), 0.12, 0.15, 0.12, 0, 0.3, 0, false));
  g.add(box(0.005, 0.25, 0.005, mat('#ffffff'), 0, 0.1, 0, false));
  return g;
}

// ---------- regions: mountains and desert ----------
export function makeMosque() {
  const g = new THREE.Group();
  g.add(box(0.98, 0.03, 0.98, mat('#e9dcc0'), 0, 0.015, 0, false)); // courtyard
  const wall = mat('#fbf6ec');
  const trim = mat('#2a9d8f');
  const gold = mat('#f2c14e', { metalness: 0.4, roughness: 0.35 });
  g.add(box(0.62, 0.36, 0.5, wall, -0.08, 0.21, -0.12));
  g.add(box(0.64, 0.035, 0.52, trim, -0.08, 0.4, -0.12, false));
  // big dome on a drum
  g.add(cyl(0.18, 0.08, wall, -0.08, 0.45, -0.12));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#2a9d8f', { flatShading: false, roughness: 0.4 }));
  dome.position.set(-0.08, 0.49, -0.12); dome.castShadow = true; g.add(dome);
  g.add(cyl(0.008, 0.08, gold, -0.08, 0.72, -0.12, 6));
  // little crescent on top
  const moon = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.01, 6, 12, Math.PI * 1.3), new THREE.MeshStandardMaterial({ color: '#f2c14e', emissive: '#f2c14e', emissiveIntensity: 0.4 }));
  moon.position.set(-0.08, 0.79, -0.12); moon.rotation.z = 0.9; g.add(moon);
  // arched door and windows
  g.add(box(0.12, 0.2, 0.02, mat('#8d5a3b'), -0.08, 0.13, 0.135, false));
  g.add(mesh(geo.sphere, mat('#8d5a3b'), 0.06, 0.06, 0.01, -0.08, 0.23, 0.135, false));
  for (const x of [-0.28, 0.12]) {
    g.add(box(0.07, 0.12, 0.02, nightMats.window, x, 0.22, 0.135, false));
    g.add(mesh(geo.sphere, nightMats.window, 0.035, 0.035, 0.01, x, 0.28, 0.135, false));
  }
  // minaret
  const mx = 0.33, mz = 0.22;
  g.add(cyl(0.07, 0.06, wall, mx, 0.06, mz));
  g.add(cyl(0.05, 0.85, wall, mx, 0.45, mz));
  g.add(cyl(0.075, 0.03, trim, mx, 0.62, mz));
  g.add(cyl(0.065, 0.025, trim, mx, 0.8, mz));
  g.add(box(0.03, 0.05, 0.01, nightMats.window, mx, 0.72, mz + 0.05, false));
  g.add(mesh(geo.cone8, mat('#2a9d8f'), 0.06, 0.14, 0.06, mx, 0.94, mz));
  g.add(cyl(0.006, 0.05, gold, mx, 1.03, mz, 6));
  // a small garden
  g.add(mesh(geo.sphere, mat('#52b788'), 0.07, 0.07, 0.07, -0.36, 0.08, 0.3));
  g.add(mesh(geo.sphere, mat('#74c69d'), 0.06, 0.06, 0.06, 0.05, 0.07, 0.36));
  return g;
}

const ROCK = ['#8d8a86', '#a39e93', '#7d7a74', '#9a8f80'];
const SANDSTONE = ['#d08c5b', '#c97b4a', '#dba06e', '#b8744a'];
export function makeMountain(seed, sandy = false) {
  const g = new THREE.Group();
  const n = 1 + (seed % 3);
  for (let i = 0; i < n; i++) {
    const h = 0.7 + ((seed * (i + 3)) % 90) / 100;
    const r = 0.32 + ((seed * (i + 7)) % 15) / 100;
    const x = n === 1 ? 0 : ((seed * (i + 1) * 13) % 40) / 100 - 0.2;
    const z = n === 1 ? 0 : ((seed * (i + 2) * 7) % 40) / 100 - 0.2;
    const rock = mesh(geo.cone8, mat((sandy ? SANDSTONE : ROCK)[(seed + i) % 4]), r, sandy ? h * 0.7 : h, r, x, (sandy ? h * 0.7 : h) / 2, z);
    rock.rotation.y = seed + i;
    g.add(rock);
    if (sandy) continue;
    // snowy top
    const cap = mesh(geo.cone8, mat('#ffffff', { roughness: 1 }), r * 0.36, h * 0.36, r * 0.36, x, h * 0.82, z, false);
    cap.rotation.y = seed + i;
    g.add(cap);
  }
  // a few stones and a little pine at the foot
  g.add(mesh(geo.sphere0, mat('#9e9e9e'), 0.07, 0.05, 0.07, 0.35, 0.03, 0.3));
  if (seed % 2 && !sandy) { const t = makeTree('pine', 0.8); t.position.set(-0.36, 0, 0.32); g.add(t); }
  return g;
}

export function makePalm(scale = 1) {
  const g = new THREE.Group();
  const trunk = mat('#a47148');
  for (let i = 0; i < 4; i++) g.add(cyl(0.035 * scale, 0.12 * scale, trunk, i * 0.012 * scale, (0.06 + i * 0.11) * scale, 0, 6));
  const leaf = mat(pick(['#2d6a4f', '#40916c', '#52b788']));
  for (let i = 0; i < 6; i++) {
    const l = box(0.28 * scale, 0.015, 0.06 * scale, leaf, 0, 0, 0, false);
    const p = new THREE.Group();
    p.position.set(0.04 * scale, 0.47 * scale, 0);
    p.rotation.y = (i / 6) * Math.PI * 2;
    l.position.x = 0.13 * scale; l.rotation.z = -0.35;
    p.add(l); g.add(p);
  }
  g.add(mesh(geo.sphere, mat('#8d5a3b'), 0.03 * scale, 0.03 * scale, 0.03 * scale, 0.05 * scale, 0.44 * scale, 0.02, false));
  g.rotation.y = Math.random() * 6.28;
  return g;
}

export function makeCactus(scale = 1) {
  const g = new THREE.Group();
  const c = mat('#5a9e4b');
  g.add(cyl(0.045 * scale, 0.32 * scale, c, 0, 0.16 * scale, 0));
  g.add(cyl(0.028 * scale, 0.1 * scale, c, 0.07 * scale, 0.16 * scale, 0).rotateZ(Math.PI / 2));
  g.add(cyl(0.025 * scale, 0.12 * scale, c, 0.11 * scale, 0.22 * scale, 0));
  if (Math.random() < 0.5) g.add(mesh(geo.sphere, mat('#ff99c8'), 0.025, 0.025, 0.025, 0, 0.33 * scale, 0, false));
  g.rotation.y = Math.random() * 6.28;
  return g;
}

export function makeCamel() {
  const g = new THREE.Group();
  const body = new THREE.Group();
  const c = mat('#d4a373');
  body.add(box(0.26, 0.1, 0.1, c, 0, 0.2, 0));
  body.add(mesh(geo.sphere, c, 0.07, 0.07, 0.05, 0, 0.27, 0));
  body.add(box(0.04, 0.16, 0.04, c, 0.15, 0.3, 0));
  body.add(box(0.09, 0.05, 0.05, c, 0.18, 0.38, 0));
  for (const [x, z] of [[-0.09, 0.03], [0.09, 0.03], [-0.09, -0.03], [0.09, -0.03]]) body.add(box(0.025, 0.16, 0.025, c, x, 0.08, z, false));
  body.add(box(0.12, 0.02, 0.105, mat('#e63946'), 0, 0.255, 0, false)); // colourful blanket
  g.add(body);
  g.userData.body = body;
  return g;
}
