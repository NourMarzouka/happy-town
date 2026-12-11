import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as M from './models.js';
import * as S from './sim.js';
import { initAudio, sfx, setSfx, setMusic } from './audio.js';
import { t as tr, applyLang, toggleLang, getLang } from './i18n.js';
import { createLife } from './life.js';
import { createDrive } from './drive.js';
import './parents.js';

const { N } = S;
const SAVE_KEY = 'happy-town-save-v1'; // the single town of older versions
const CREATIVE_KEY = 'happy-town-creative-v1';
const TOWNS_KEY = 'happy-town-towns';
const townKey = (id) => 'happy-town-town-' + id;
const READ_KEY = 'happy-town-read';
let readAloud = true;
try { readAloud = localStorage.getItem(READ_KEY) !== '0'; } catch (e) { /* ignore */ }
const TICK_MS = 1400;

// ---------- renderer, scene, camera ----------
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const skyDay = new THREE.Color('#8fd3ff');
const skyDusk = new THREE.Color('#ffb38a');
const skyNight = new THREE.Color('#1d2a52');
scene.background = skyDay.clone();
scene.fog = new THREE.Fog(scene.background, 38, 75);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(14, 16, 18);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.1;
controls.minDistance = 6;
controls.maxDistance = 40;
controls.minPolarAngle = 0.35;
controls.maxPolarAngle = 1.2;
controls.screenSpacePanning = false;

const hemi = new THREE.HemisphereLight('#e8f6ff', '#6a8f4e', 1.4);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff4d6', 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera;
sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 80;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

// ---------- island and sea ----------
const ZONE_COLORS = { g: ['#8bd46e', '#82cc66'], s: ['#f3d79c', '#eccd8b'], r: ['#a7bf7f', '#9db574'] };
function grassTexture(s) {
  const c = document.createElement('canvas');
  const px = 16;
  c.width = c.height = N * px;
  const x = c.getContext('2d');
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const z = s ? S.zoneAt(s, i, j) : 'g';
    x.fillStyle = ZONE_COLORS[z][(i + j) % 2];
    x.fillRect(i * px, j * px, px, px);
  }
  // soft ripples on sand dunes
  if (s && s.zone && s.zone.includes('s')) {
    x.strokeStyle = 'rgba(190,140,70,0.18)';
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (S.zoneAt(s, i, j) === 's') {
      x.beginPath(); x.arc(i * px + 8, j * px + 14, 7, Math.PI * 1.15, Math.PI * 1.85); x.stroke();
    }
  }
  for (let k = 0; k < 900; k++) {
    x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,80,0,0.07)';
    x.fillRect(Math.random() * c.width, Math.random() * c.height, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}
const ground = new THREE.Mesh(
  new THREE.BoxGeometry(N, 0.6, N),
  [M.mat('#a0703d'), M.mat('#a0703d'), new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 0.95 }), M.mat('#a0703d'), M.mat('#a0703d'), M.mat('#a0703d')],
);
ground.position.y = -0.3;
ground.receiveShadow = true;
scene.add(ground);
const sand = new THREE.Mesh(new THREE.BoxGeometry(N + 1.6, 0.5, N + 1.6), M.mat('#f6dfa4'));
sand.position.y = -0.42;
sand.receiveShadow = true;
scene.add(sand);

const seaGeo = new THREE.PlaneGeometry(140, 140, 70, 70);
seaGeo.rotateX(-Math.PI / 2);
const seaBase = seaGeo.attributes.position.array.slice();
const sea = new THREE.Mesh(seaGeo, new THREE.MeshStandardMaterial({ color: '#3fb6e8', roughness: 0.35, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.92 }));
sea.position.y = -0.45;
sea.receiveShadow = true;
scene.add(sea);

// a few boats and clouds for life
const clouds = [];
for (let i = 0; i < 9; i++) {
  const c = M.makeCloud();
  c.position.set(Math.random() * 70 - 35, 9 + Math.random() * 5, Math.random() * 60 - 30);
  c.userData.speed = 0.3 + Math.random() * 0.4;
  scene.add(c); clouds.push(c);
}
const boats = [];
for (let i = 0; i < 3; i++) {
  const b = new THREE.Group();
  b.add(M.box(0.8, 0.18, 0.3, M.mat('#ffffff'), 0, 0, 0));
  b.add(M.box(0.3, 0.2, 0.22, M.mat(['#ff6b6b', '#4d96ff', '#ffd93d'][i]), -0.1, 0.18, 0));
  const sail = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.7, 3), M.mat('#fffaf0'));
  sail.position.set(0.15, 0.45, 0); sail.scale.z = 0.2; sail.castShadow = true;
  b.add(sail);
  b.userData = { r: N / 2 + 4 + i * 2.5, a: Math.random() * 6.28, sp: 0.04 + i * 0.015 };
  scene.add(b); boats.push(b);
}

// ---------- helpers ----------
const tilePos = (x, z) => new THREE.Vector3(x - N / 2 + 0.5, 0, z - N / 2 + 0.5);

let state = (() => { const t = listTowns()[0]; return (t && load(townKey(t.id))) || S.newState(); })();
let tool = 'look';
let speed = 1;
let paused = false;

const tileObjs = new Array(N * N).fill(null);
const bubbles = new Array(N * N).fill(null);
const pops = []; // spawn animations
const particles = [];
const floaters = [];
const world = new THREE.Group();
scene.add(world);
const life = createLife({ scene, world, getState: () => state, tilePos, emoji: (x, z, e, h) => floatEmoji(x, z, e, h), sfx: (n) => sfx(n) });
life.setEmojiAt((pos, e) => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: M.emojiTexture(e), transparent: true, depthWrite: false }));
  sp.scale.set(0.5, 0.5, 0.5);
  sp.position.copy(pos).setY(pos.y + 0.55);
  sp.renderOrder = 11;
  scene.add(sp);
  floaters.push({ s: sp, life: 1.6 });
});
const drive = createDrive({ world, camera, getState: () => state, sfx: (n) => sfx(n), onTile: visitTile });

function buildMesh(t, x, z) {
  let o = null;
  switch (t.t) {
    case 'road': {
      const [n, e, s, w] = S.roadNeighbours(state, x, z);
      o = M.makeRoad(n, e, s, w, (x * 7 + z * 3) % 4 === 0);
      break;
    }
    case 'house':
      o = M.makeHouse(t.lvl || 1, t.paint ?? t.seed);
      if (t.deco) o.add(M.makeLanterns([0, 0.45, 0.72, 1.62][t.lvl || 1]));
      o.rotation.y = faceRoad(x, z);
      break;
    case 'shop': o = M.makeShop(t.seed); o.rotation.y = faceRoad(x, z); break;
    case 'park': o = M.makePark(); break;
    case 'power': o = M.makeTurbine(); o.rotation.y = 0.6; break;
    case 'water': o = M.makeWaterTower(); break;
    case 'hall': o = M.makeTownHall(); break;
    case 'play': o = M.makePlayground(); break;
    case 'fun': o = M.makeFunFair(); break;
    case 'school': o = M.makeSchool(); o.rotation.y = faceRoad(x, z); break;
    case 'mosque': o = M.makeMosque(); o.rotation.y = faceRoad(x, z); break;
    case 'mountain': o = M.makeMountain(t.seed || 5, S.zoneAt(state, x, z) === 's'); break;
    case 'hospital': o = M.makeHospital(); o.rotation.y = faceRoad(x, z); break;
    case 'rescue': o = M.makeRescueStation(); o.rotation.y = faceRoad(x, z); break;
    default:
      if (t.tree) {
        o = new THREE.Group();
        const sd = t.seed || 7;
        const r = sd % 3;
        const sandy = S.zoneAt(state, x, z) === 's';
        for (let i = 0; i <= r; i++) {
          const sc = 0.9 + ((sd * (i + 3)) % 40) / 100;
          const tr = sandy ? ((sd + i) % 3 ? M.makePalm(sc) : M.makeCactus(sc)) : M.makeTree(S.zoneAt(state, x, z) === 'r' && i % 2 === 0 ? 'pine' : undefined, sc);
          tr.position.set(((sd * (i + 1) * 13) % 60) / 100 - 0.3, 0, ((sd * (i + 2) * 7) % 60) / 100 - 0.3);
          o.add(tr);
        }
      }
  }
  return o;
}

// Turn houses and shops so their front door faces a road
function faceRoad(x, z) {
  const [n, e, s, w] = S.roadNeighbours(state, x, z);
  if (s) return 0;
  if (e) return Math.PI / 2;
  if (n) return Math.PI;
  if (w) return -Math.PI / 2;
  return 0;
}

function refreshTile(x, z, animate = false) {
  if (!S.inside(x, z)) return;
  const i = S.idx(x, z);
  if (tileObjs[i]) { world.remove(tileObjs[i]); tileObjs[i] = null; }
  const o = buildMesh(state.grid[i], x, z);
  if (o) {
    o.position.add(tilePos(x, z));
    world.add(o);
    tileObjs[i] = o;
    if (animate) { o.scale.setScalar(0.01); pops.push({ o, t: 0 }); }
  }
}

function refreshAround(x, z) {
  for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
    const t = S.inside(x + dx, z + dz) && S.get(state, x + dx, z + dz);
    if (t && ['road', 'house', 'shop', 'school', 'hospital', 'rescue', 'mosque'].includes(t.t)) refreshTile(x + dx, z + dz);
  }
}

function rebuildAll() {
  const gm = ground.material[2];
  if (gm.map) gm.map.dispose();
  gm.map = grassTexture(state);
  gm.needsUpdate = true;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) refreshTile(x, z);
  for (let i = 0; i < N * N; i++) if (bubbles[i]) { world.remove(bubbles[i]); bubbles[i] = null; }
  cars.forEach((c) => world.remove(c.mesh));
  cars.length = 0;
  vehicles.forEach((v) => world.remove(v.mesh));
  vehicles.length = 0;
  assigned.clear();
  fires.forEach((f) => world.remove(f));
  fires.clear();
  life.clear();
}

// ---------- bubbles (thought icons above buildings) ----------
function setBubble(x, z, emoji, height) {
  const i = S.idx(x, z);
  let b = bubbles[i];
  if (!emoji) {
    if (b) { world.remove(b); bubbles[i] = null; }
    return;
  }
  if (!b) {
    b = new THREE.Sprite(new THREE.SpriteMaterial({ depthWrite: false }));
    b.scale.set(0.7, 0.7, 0.7);
    b.renderOrder = 10;
    world.add(b);
    bubbles[i] = b;
  }
  if (b.userData.emoji !== emoji) {
    b.material.map = M.emojiTexture(emoji);
    b.material.needsUpdate = true;
    b.userData.emoji = emoji;
  }
  b.userData.base = tilePos(x, z).setY(height);
  b.userData.phase = (x * 3 + z * 5) % 7;
}

function heightOf(t) {
  if (t.t === 'house') return [0, 0.95, 1.25, 1.95][t.lvl || 1];
  if (t.t === 'shop') return 1.1;
  if (t.t === 'hospital') return 1.5;
  if (t.t === 'rescue') return 1.3;
  if (t.t === 'mosque') return 1.25;
  return 1;
}

function updateBubbles() {
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const t = S.get(state, x, z);
    if (!['house', 'shop', 'school', 'hospital', 'rescue', 'mosque'].includes(t.t)) { if (bubbles[S.idx(x, z)]) setBubble(x, z, null); continue; }
    let e = null;
    if (t.wish) e = '🎁';
    else if (t.problems && t.problems.length) e = S.PROBLEMS[t.problems[0]].emoji;
    else if (state.scenario === 'eid' && t.t === 'house' && !t.deco && state.stats.lanterns < 6) e = '🏮';
    else if (t.t === 'house' && t.happy >= 85 && (state.tick + x + z) % 9 === 0) e = '😊';
    setBubble(x, z, e, heightOf(t));
  }
}

// ---------- cars ----------
const cars = [];
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
function roadTiles() {
  const r = [];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (S.isRoad(state, x, z)) r.push([x, z]);
  return r;
}
function nextRoad(c) {
  const opts = [];
  for (let d = 0; d < 4; d++) {
    const nx = c.x + DIRS[d][0], nz = c.z + DIRS[d][1];
    if (S.isRoad(state, nx, nz) && !(nx === c.px && nz === c.pz)) opts.push([nx, nz]);
  }
  if (!opts.length) return [c.px, c.pz]; // dead end: turn around
  return opts[Math.floor(Math.random() * opts.length)];
}
function laneOffset(fx, fz, tx, tz) {
  // drive on the right side of the road
  const dx = tx - fx, dz = tz - fz;
  return new THREE.Vector3(-dz * 0.17, 0, dx * 0.17);
}
function syncCars(dt) {
  const roads = roadTiles();
  const want = Math.min(Math.floor(state.pop / 5) + (roads.length > 3 ? 2 : 0), Math.floor(roads.length * 0.7), 70);
  if (cars.length < want && roads.length > 1 && Math.random() < dt * 3) {
    const [x, z] = roads[Math.floor(Math.random() * roads.length)];
    const c = { x, z, px: x, pz: z, mesh: M.makeCar(), p: Math.random() };
    const [nx, nz] = nextRoad(c);
    if (!(nx === x && nz === z)) {
      c.nx = nx; c.nz = nz;
      c.mesh.scale.setScalar(0.01);
      world.add(c.mesh); cars.push(c);
    }
  } else if (cars.length > want && Math.random() < dt) {
    const c = cars.pop(); world.remove(c.mesh);
  }
  for (let i = cars.length - 1; i >= 0; i--) {
    const c = cars[i];
    if (!S.isRoad(state, c.x, c.z) || !S.isRoad(state, c.nx, c.nz)) { world.remove(c.mesh); cars.splice(i, 1); continue; }
    const jam = jamAt(c.nx, c.nz);
    c.p += dt * (jam ? 0.45 : 1.3) * speed * (paused ? 0 : 1);
    if (c.p >= 1) {
      c.p -= 1;
      c.px = c.x; c.pz = c.z; c.x = c.nx; c.z = c.nz;
      const [nx, nz] = nextRoad(c);
      c.nx = nx; c.nz = nz;
    }
    const a = tilePos(c.x, c.z), b = tilePos(c.nx, c.nz);
    const off = laneOffset(c.x, c.z, c.nx, c.nz);
    c.mesh.position.lerpVectors(a, b, c.p).add(off).setY(0.04);
    const yaw = Math.atan2(-(c.nz - c.z), c.nx - c.x);
    let d = yaw - c.mesh.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    c.mesh.rotation.y += d * Math.min(1, dt * 10);
    if (c.mesh.scale.x < 1) c.mesh.scale.setScalar(Math.min(1, c.mesh.scale.x + dt * 3));
  }
}
function jamAt(x, z) {
  for (const [dx, dz] of DIRS) {
    if (!S.inside(x + dx, z + dz)) continue;
    const t = S.get(state, x + dx, z + dz);
    if (t.jam) return true;
  }
  return false;
}

// ---------- cursor and coverage overlay ----------
const cursor = new THREE.Mesh(new THREE.BoxGeometry(1, 0.08, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45, depthWrite: false }));
cursor.visible = false;
scene.add(cursor);

const overlay = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.96, 0.96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false }), N * N);
overlay.renderOrder = 2;
overlay.visible = false;
scene.add(overlay);
const COVER = { power: [S.POWER_RADIUS, '#ffd23f'], water: [S.WATER_RADIUS, '#3fa9ff'], school: [S.SERVICE_RADIUS.school, '#ff9f43'], hospital: [S.SERVICE_RADIUS.hospital, '#ff6b81'], rescue: [S.SERVICE_RADIUS.rescue, '#ff4d4d'] };
function showCoverage(type) {
  if (!COVER[type]) { overlay.visible = false; return; }
  const r = COVER[type][0];
  const plants = [];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (S.get(state, x, z).t === type) plants.push([x, z]);
  const m = new THREE.Matrix4();
  let n = 0;
  overlay.material.color.set(COVER[type][1]);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    if (plants.some(([px, pz]) => Math.hypot(px - x, pz - z) <= r)) {
      m.makeTranslation(x - N / 2 + 0.5, 0.06, z - N / 2 + 0.5);
      overlay.setMatrixAt(n++, m);
    }
  }
  overlay.count = n;
  overlay.instanceMatrix.needsUpdate = true;
  overlay.visible = true;
}

// ---------- effects ----------
const puffGeo = new THREE.IcosahedronGeometry(0.12, 0);
function puff(x, z, color = '#ffffff', n = 10) {
  const base = tilePos(x, z);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(puffGeo, new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.9, flatShading: true }));
    m.position.copy(base).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.1, (Math.random() - 0.5) * 0.6));
    const v = new THREE.Vector3((Math.random() - 0.5) * 1.5, 1 + Math.random(), (Math.random() - 0.5) * 1.5);
    scene.add(m);
    particles.push({ m, v, life: 0.8 });
  }
}
function floatEmoji(x, z, emoji, h = 1.1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: M.emojiTexture(emoji, false), transparent: true, depthWrite: false }));
  s.scale.set(0.45, 0.45, 0.45);
  s.position.copy(tilePos(x, z)).setY(h);
  s.renderOrder = 11;
  scene.add(s);
  floaters.push({ s, life: 1.3 });
}

// ---------- fires, rescues and snow ----------
const fires = new Map(); // tile index -> flame group
const vehicles = [];
const assigned = new Set(); // tiles a vehicle is already driving to

function syncFires() {
  for (let i = 0; i < N * N; i++) {
    const t = state.grid[i];
    const burning = t.fire > 0;
    if (burning && !fires.has(i)) {
      const f = M.makeFire();
      const x = i % N, z = Math.floor(i / N);
      f.position.copy(tilePos(x, z)).setY(heightOf(t) * 0.55);
      world.add(f); fires.set(i, f);
    } else if (!burning && fires.has(i)) {
      world.remove(fires.get(i)); fires.delete(i);
    }
  }
}

// Find a way along roads from one building to another (breadth-first search)
function roadPath(fx, fz, tx, tz) {
  const starts = [], goals = new Set();
  for (const [dx, dz] of DIRS) {
    if (S.isRoad(state, fx + dx, fz + dz)) starts.push([fx + dx, fz + dz]);
    if (S.isRoad(state, tx + dx, tz + dz)) goals.add(S.idx(tx + dx, tz + dz));
  }
  if (S.isRoad(state, tx, tz)) goals.add(S.idx(tx, tz));
  if (!starts.length || !goals.size) return null;
  const prev = new Map();
  const q = [];
  for (const st of starts) { prev.set(S.idx(st[0], st[1]), -1); q.push(st); }
  while (q.length) {
    const [x, z] = q.shift();
    const k = S.idx(x, z);
    if (goals.has(k)) {
      const path = [];
      for (let c = k; c !== -1; c = prev.get(c)) path.unshift([c % N, Math.floor(c / N)]);
      return path;
    }
    for (const [dx, dz] of DIRS) {
      const nx = x + dx, nz = z + dz;
      if (S.isRoad(state, nx, nz) && !prev.has(S.idx(nx, nz))) { prev.set(S.idx(nx, nz), k); q.push([nx, nz]); }
    }
  }
  return null;
}

function stations(type) {
  const out = [];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (S.get(state, x, z).t === type) out.push([x, z]);
  return out;
}
const busy = (sx, sz) => vehicles.some((v) => v.from[0] === sx && v.from[1] === sz);

function dispatch(kind, stationType, tx, tz) {
  const r = S.SERVICE_RADIUS[stationType];
  const list = stations(stationType)
    .filter(([x, z]) => Math.hypot(x - tx, z - tz) <= r && !busy(x, z))
    .sort((a, b) => Math.hypot(a[0] - tx, a[1] - tz) - Math.hypot(b[0] - tx, b[1] - tz));
  for (const [sx, sz] of list) {
    const path = roadPath(sx, sz, tx, tz);
    if (!path) continue;
    const mesh = M.makeVehicle(kind);
    mesh.position.copy(tilePos(path[0][0], path[0][1]));
    world.add(mesh);
    vehicles.push({ kind, mesh, path, i: 0, p: 0, from: [sx, sz], target: [tx, tz], back: false, wait: 0 });
    assigned.add(S.idx(tx, tz));
    if (kind !== 'plow') sfx('siren');
    return true;
  }
  return false;
}

function dispatchAll() {
  for (let i = 0; i < N * N; i++) {
    if (assigned.has(i)) continue;
    const t = state.grid[i];
    const x = i % N, z = Math.floor(i / N);
    if (t.fire > 0) dispatch('truck', 'rescue', x, z);
    else if (t.sick > 0) dispatch('ambulance', 'hospital', x, z);
  }
  if (state.winter || state.snowLevel > 0) {
    // each free rescue station sends a snow plow to the snowiest nearby road
    for (const [sx, sz] of stations('rescue')) {
      if (busy(sx, sz)) continue;
      let best = null, bd = 1e9;
      for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
        const t = S.get(state, x, z);
        if (t.t !== 'road' || (t.snow || 0) < 0.6 || assigned.has(S.idx(x, z))) continue;
        const d = Math.hypot(x - sx, z - sz);
        if (d <= S.SERVICE_RADIUS.rescue && d < bd) { bd = d; best = [x, z]; }
      }
      if (best) dispatch('plow', 'rescue', best[0], best[1]);
    }
  }
}

function clearSnow(x, z, byKid) {
  const t = S.get(state, x, z);
  if (t.t !== 'road' || (t.snow || 0) < 0.4) return false;
  t.snow = 0;
  state.stats.snow++;
  puff(x, z, '#ffffff', byKid ? 10 : 5);
  if (byKid) sfx('whoosh');
  return true;
}

function putOut(x, z) {
  const t = S.get(state, x, z);
  if (!t.fire) return;
  t.fire = 0; t.hits = 0;
  state.stats.fires++;
  puff(x, z, '#90caf9', 14);
  floatEmoji(x, z, '🚒', 1.4);
  sfx('splash');
  setTimeout(() => sfx('star'), 250);
  afterChange();
}

function heal(x, z) {
  const t = S.get(state, x, z);
  if (!t.sick) return;
  t.sick = 0;
  state.stats.healed++;
  floatEmoji(x, z, '💖', 1.4);
  puff(x, z, '#ff99c8', 10);
  sfx('heal');
  afterChange();
}

function updateVehicles(dt) {
  const blink = Math.floor(elapsed * 6) % 2;
  for (let n = vehicles.length - 1; n >= 0; n--) {
    const v = vehicles[n];
    const [l1, l2] = v.mesh.userData.lights;
    l1.emissiveIntensity = blink ? 1.5 : 0.1;
    l2.emissiveIntensity = blink ? 0.1 : 1.5;
    if (v.wait > 0) {
      v.wait -= dt;
      if (v.wait <= 0) {
        const [tx, tz] = v.target;
        if (v.kind === 'truck') putOut(tx, tz);
        if (v.kind === 'ambulance') heal(tx, tz);
        assigned.delete(S.idx(tx, tz));
        v.back = true; v.path.reverse(); v.i = 0; v.p = 0;
      } else if (v.kind === 'truck' && Math.random() < dt * 12) {
        // water spray
        const [tx, tz] = v.target;
        const m = new THREE.Mesh(puffGeo, new THREE.MeshStandardMaterial({ color: '#64b5f6', transparent: true, opacity: 0.9 }));
        m.position.copy(v.mesh.position).setY(0.3);
        const dir = tilePos(tx, tz).sub(v.mesh.position).setY(1.2).multiplyScalar(1.6);
        m.scale.setScalar(0.4);
        scene.add(m);
        particles.push({ m, v: dir, life: 0.6 });
      }
      continue;
    }
    // any road on the way removed? go home
    if (v.path.some(([x, z]) => !S.isRoad(state, x, z))) {
      world.remove(v.mesh); vehicles.splice(n, 1); assigned.delete(S.idx(v.target[0], v.target[1]));
      continue;
    }
    if (v.kind === 'plow') clearSnow(v.path[v.i][0], v.path[v.i][1], false);
    if (v.i >= v.path.length - 1) {
      if (v.back) { world.remove(v.mesh); vehicles.splice(n, 1); continue; }
      if (v.kind === 'plow') { assigned.delete(S.idx(v.target[0], v.target[1])); v.back = true; v.path.reverse(); v.i = 0; v.p = 0; continue; }
      v.wait = 1.6;
      continue;
    }
    v.p += dt * 2.4 * (paused ? 0 : 1) * Math.min(speed, 2);
    if (v.p >= 1) { v.p -= 1; v.i++; if (v.i >= v.path.length - 1) { v.p = 0; } }
    const a = v.path[v.i], b = v.path[Math.min(v.i + 1, v.path.length - 1)];
    const pa = tilePos(a[0], a[1]), pb = tilePos(b[0], b[1]);
    v.mesh.position.lerpVectors(pa, pb, v.p).add(laneOffset(a[0], a[1], b[0], b[1])).setY(0.04);
    if (a[0] !== b[0] || a[1] !== b[1]) {
      const yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      let d = yaw - v.mesh.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      v.mesh.rotation.y += d * Math.min(1, dt * 10);
    }
  }
}

// falling snow
const SNOW_N = 1800;
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(SNOW_N * 3);
for (let i = 0; i < SNOW_N; i++) {
  snowPos[i * 3] = (Math.random() - 0.5) * 34;
  snowPos[i * 3 + 1] = Math.random() * 16;
  snowPos[i * 3 + 2] = (Math.random() - 0.5) * 34;
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowMat = new THREE.PointsMaterial({ color: '#ffffff', size: 0.12, transparent: true, opacity: 0, depthWrite: false });
const snowfall = new THREE.Points(snowGeo, snowMat);
snowfall.frustumCulled = false;
scene.add(snowfall);

// white snow on roads
const roadSnow = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.05, 0.9), new THREE.MeshStandardMaterial({ color: '#f5f9ff', roughness: 1 }), N * N);
roadSnow.receiveShadow = true;
roadSnow.count = 0;
scene.add(roadSnow);
function syncRoadSnow() {
  const m = new THREE.Matrix4();
  let n = 0;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const t = S.get(state, x, z);
    if (t.t === 'road' && (t.snow || 0) > 0.35) {
      const h = 0.4 + t.snow * 0.8;
      m.compose(new THREE.Vector3(x - N / 2 + 0.5, 0.05, z - N / 2 + 0.5), new THREE.Quaternion(), new THREE.Vector3(t.snow, h, t.snow));
      roadSnow.setMatrixAt(n++, m);
    }
  }
  roadSnow.count = n;
  roadSnow.instanceMatrix.needsUpdate = true;
}

const grassColor = new THREE.Color('#ffffff');
const snowColor = new THREE.Color('#e6eef8');
let snowVis = 0;
function updateSnow(dt) {
  const target = state.snowLevel || 0;
  snowVis += (target - snowVis) * Math.min(1, dt * 0.8);
  snowMat.opacity = state.winter ? Math.min(0.9, snowVis * 1.2) : snowVis * 0.3;
  snowfall.visible = snowMat.opacity > 0.02;
  if (snowfall.visible) {
    for (let i = 0; i < SNOW_N; i++) {
      snowPos[i * 3 + 1] -= dt * (1.2 + (i % 5) * 0.2);
      snowPos[i * 3] += Math.sin(elapsed + i) * dt * 0.2;
      if (snowPos[i * 3 + 1] < 0) snowPos[i * 3 + 1] = 16;
    }
    snowGeo.attributes.position.needsUpdate = true;
    snowfall.position.set(controls.target.x, 0, controls.target.z);
  }
  ground.material[2].color.copy(grassColor).lerp(snowColor, snowVis * 0.85);
  // the island texture is green; multiplying by near-white tints it toward snow
  ground.material[2].emissive.set('#ffffff');
  ground.material[2].emissiveIntensity = snowVis * 0.35;
}

// ---------- day and night ----------
const tmpC = new THREE.Color();
function updateDayNight() {
  const t = state.time; // 0..1, 0.25 = sunrise-ish, 0.5 noon, 0.8 sunset
  const sunAngle = (t - 0.25) * Math.PI * 2; // 0 at sunrise
  const elev = Math.sin(sunAngle); // -1..1
  const day = THREE.MathUtils.smoothstep(elev, -0.15, 0.25);
  const dusk = Math.max(0, 1 - Math.abs(elev) * 4) * 0.8;
  tmpC.copy(skyNight).lerp(skyDay, day).lerp(skyDusk, dusk * (1 - Math.abs(day - 0.5)));
  scene.background.copy(tmpC);
  scene.fog.color.copy(tmpC);
  sun.position.set(Math.cos(sunAngle) * 25, Math.max(4, elev * 30), 12);
  sun.intensity = 0.25 + day * 2.3;
  sun.color.set(dusk > 0.3 ? '#ffc58a' : '#fff4d6');
  hemi.intensity = 0.5 + day * 0.95;
  const night = 1 - day;
  M.nightMats.window.emissiveIntensity = night * 3.2;
  M.nightMats.lamp.emissiveIntensity = night * 3;
  M.nightMats.headlight.emissiveIntensity = 0.2 + night * 3;
  M.nightMats.taillight.emissiveIntensity = 0.2 + night * 2;
  renderer.toneMappingExposure = 0.85 + day * 0.25;
}

// ---------- UI ----------
const $ = (id) => document.getElementById(id);
const toolbar = $('toolbar');
const toolBtns = {};
for (const [key, def] of Object.entries(S.TOOLS)) {
  const b = document.createElement('button');
  b.className = 'tool';
  b.innerHTML = `<span class="e">${def.emoji}</span><span class="p">${def.cost ? '🪙' + def.cost : '&nbsp;'}</span>`;
  b.onclick = () => selectTool(key);
  toolbar.appendChild(b);
  toolBtns[key] = b;
}
function selectTool(key) {
  if (S.isLocked(state, key)) {
    sfx('error');
    toast(`🔒 👨‍👩‍👧 ${S.TOOLS[key].unlock}`);
    return;
  }
  tool = key;
  sfx('click');
  for (const k in toolBtns) toolBtns[k].classList.toggle('sel', k === key);
  showCoverage(key);
  $('info').classList.add('hidden');
  // with a build tool, one finger builds and two fingers move the camera
  if (key === 'look') {
    controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
  } else {
    controls.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    controls.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_PAN };
  }
}

let lastMoney = -1;
let lastGoalKey = '';
let lastSaid = '', lastSaidAt = 0;
// say a short tip when the town's main need changes (not too often)
function sayTip(key) {
  if (!readAloud || !key || !TIPS[key] || drive.active) return;
  const now = performance.now();
  if (key === lastSaid && now - lastSaidAt < 60000) return;
  if (now - lastSaidAt < 12000) return;
  if (window.speechSynthesis && speechSynthesis.speaking) return;
  lastSaid = key; lastSaidAt = now;
  speak(tr(TIPS[key]));
}
const TIPS = {
  fire: 'A fire! Tap it to spray water, or build a rescue station.',
  sick: 'Someone is sick. Build a hospital.',
  snow: 'Snow on the road! Tap it to clear it.',
  road: 'This home needs a road.',
  power: 'People need electricity. Build a wind turbine.',
  water: 'People need water. Build a water tower.',
  traffic: 'Too many cars! Build more roads.',
  school: 'Children need a school.',
  health: 'People need a hospital nearby.',
  shop: 'People want a shop nearby.',
  people: 'The shop needs more people. Build homes near it.',
  kitten: 'Find the hidden kittens. Look for the paw prints!',
  gifts: 'Tap the homes with a gift.',
  eid: 'Tap homes to hang lanterns.',
  green: 'Plant trees with the tree button.',
};
function updateUI() {
  const money = Math.floor(state.money);
  $('money').textContent = state.creative ? '∞' : money;
  const lv = S.levelOf(state.pop);
  if (state.scenario) $('townName').textContent = S.SCENARIOS[state.scenario].ico + ' ' + tr(S.SCENARIOS[state.scenario].name);
  else $('townName').textContent = S.LEVELS[lv].ico + ' ' + (state.name || tr(S.LEVELS[lv].name));
  if (lastMoney >= 0 && money > lastMoney + 20) bump('pill-money');
  lastMoney = money;
  $('pop').textContent = state.pop;
  const mood = state.mood;
  $('moodFace').textContent = mood >= 70 ? '😊' : mood >= 40 ? '😐' : '😠';
  const mb = $('moodBar');
  mb.style.width = mood + '%';
  mb.style.background = mood >= 70 ? '#5ccf6a' : mood >= 40 ? '#ffc93c' : '#ff6b6b';
  setBar('powerBar', state.powerUse, state.powerCap);
  setBar('waterBar', state.waterUse, state.waterCap);
  $('stars').textContent = state.stars;
  for (const [k, def] of Object.entries(S.TOOLS)) {
    const locked = S.isLocked(state, k);
    const b = toolBtns[k];
    if (b.dataset.locked === 'true' && !locked && started()) { toast('🎉 ' + def.emoji); sfx('grow'); }
    b.dataset.locked = locked;
    b.classList.toggle('locked', locked);
    b.querySelector('.p').innerHTML = locked ? '🔒' + def.unlock : def.cost && !state.creative ? '🪙' + def.cost : '&nbsp;';
    b.classList.toggle('poor', !locked && cost(k) > state.money);
  }

  // goal card (read aloud when it changes, for kids who can't read yet)
  const g = S.goalList(state)[state.goal];
  const goalKey = (state.scenario || 'town') + state.goal;
  if (goalKey !== lastGoalKey && started() && !drive.active) {
    lastGoalKey = goalKey;
    if (readAloud) setTimeout(() => speak(g ? tr(g.text) : tr(state.scenario ? 'Adventure complete!' : 'You did it all! Keep building!')), 900);
  }
  if (g) {
    $('goalIco').textContent = g.ico;
    $('goalText').textContent = tr(g.text);
    $('goalBar').style.width = Math.max(0, Math.min(1, g.val(state) / g.need)) * 100 + '%';
  } else {
    $('goalIco').textContent = '🏆';
    $('goalText').textContent = tr(state.scenario ? 'Adventure complete!' : 'You did it all! Keep building!');
    $('goalBar').style.width = '100%';
  }

  // hint: show the most common problem and pulse the tool that fixes it
  const p = state.topProblem && S.PROBLEMS[state.topProblem];
  for (const k in toolBtns) toolBtns[k].classList.remove('pulse');
  const quest = adventureHint();
  if (drive.active) {
    $('hint').classList.add('hidden');
  } else if (quest && (!p || ['road', 'power', 'water'].indexOf(state.topProblem) < 0)) {
    $('hint').classList.remove('hidden');
    $('hintIco').textContent = quest[0];
    $('hintFix').textContent = S.TOOLS[quest[1]].emoji;
    toolBtns[quest[1]].classList.add('pulse');
    if (started()) sayTip(state.scenario);
  } else if (p) {
    $('hint').classList.remove('hidden');
    $('hintIco').textContent = p.emoji;
    const tapFix = (state.topProblem === 'fire' || state.topProblem === 'snow') && !state.grid.some((t) => t.t === 'rescue');
    $('hintFix').textContent = tapFix ? '👆' : S.TOOLS[p.fix].emoji;
    toolBtns[tapFix ? 'look' : p.fix].classList.add('pulse');
    if (started()) sayTip(state.topProblem);
  } else {
    $('hint').classList.add('hidden');
  }
}
// adventures that are about tapping or planting point kids at the right button
function adventureHint() {
  const sc = state.scenario, st = state.stats;
  if (sc === 'kitten' && state.kittens?.length && st.kittens < 6) return ['🐱', 'look'];
  if (sc === 'gifts' && state.grid.some((t) => t.wish)) return ['🎁', 'look'];
  if (sc === 'eid' && st.lanterns < 6) return ['🏮', 'look'];
  if (sc === 'green' && st.planted < 10) return ['🌲', 'tree'];
  return null;
}
const cost = (k) => (state.creative ? 0 : S.TOOLS[k].cost);

function setBar(id, use, cap) {
  const el = $(id);
  const v = cap ? Math.min(1, use / cap) : use ? 1 : 0;
  el.style.width = (cap ? v * 100 : use ? 100 : 0) + '%';
  el.classList.toggle('over', use > cap);
}
function bump(id) {
  const el = $(id);
  el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
}
function shake(id) {
  const el = $(id);
  el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
}
let toastTimer = 0;
function toast(text, ms = 900) {
  const t = $('toast');
  t.textContent = text;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
}

function confetti() {
  const box = $('confetti');
  const colors = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff99c8'];
  for (let i = 0; i < 80; i++) {
    const d = document.createElement('div');
    d.className = 'conf';
    d.style.left = Math.random() * 100 + 'vw';
    d.style.background = colors[i % colors.length];
    d.style.animationDuration = 1.6 + Math.random() * 1.6 + 's';
    d.style.animationDelay = Math.random() * 0.4 + 's';
    box.appendChild(d);
    setTimeout(() => d.remove(), 3800);
  }
  const s = document.createElement('div');
  s.className = 'bigstar'; s.textContent = '⭐';
  box.appendChild(s);
  setTimeout(() => s.remove(), 1700);
}

function checkGoals() {
  const list = S.goalList(state);
  const g = list[state.goal];
  if (g && g.val(state) >= g.need) {
    state.goal++;
    state.stars++;
    state.money += 100;
    sfx('star');
    confetti();
    life.balloonParty(10);
    const el = $('goal');
    el.classList.remove('done'); void el.offsetWidth; el.classList.add('done');
    save();
    if (state.scenario && state.goal >= list.length) setTimeout(showWin, 1500);
  }
}

function showWin() {
  const sc = S.SCENARIOS[state.scenario];
  $('winIco').textContent = sc.ico;
  $('winStars').textContent = '⭐'.repeat(sc.goals.length);
  $('win').classList.remove('hidden');
  confetti();
  life.celebrate();
  if (state.scenario === 'eid') life.fireworks(20);
  sfx('star');
  try {
    const done = JSON.parse(localStorage.getItem(DONE_KEY) || '{}');
    done[state.scenario] = true;
    localStorage.setItem(DONE_KEY, JSON.stringify(done));
  } catch (e) { /* ignore */ }
  markDone();
}

// info card for the look tool
function showInfo(x, z) {
  const t = S.get(state, x, z);
  const names = { house: 'Home', shop: 'Shop', park: 'Park', power: 'Wind turbine', water: 'Water tower', hall: 'Town hall', road: 'Road', play: 'Playground', fun: 'Fun fair', school: 'School', hospital: 'Hospital', rescue: 'Rescue station', mosque: 'Mosque', mountain: 'Mountain' };
  const kind = t.t === 'empty' && t.tree ? 'tree' : t.t;
  if (kind === 'tree') names.tree = 'Tree';
  if (!names[kind]) { $('info').classList.add('hidden'); return; }
  infoAt = [x, z];
  $('infoTitle').textContent = tr(names[kind]) + (t.t === 'house' ? ` · 👨‍👩‍👧 ${S.RESIDENTS[t.lvl || 1]}` : '');
  const fact = kind === 'tree' && S.zoneAt(state, x, z) === 's' ? FACTS.desert : FACTS[kind];
  $('infoFact').textContent = '💡 ' + tr(fact);
  if (readAloud) speak(tr(names[kind]) + '. ' + tr(fact));
  $('infoActions').classList.toggle('hidden', t.t !== 'house');
  $('infoDeco').classList.toggle('on', !!t.deco);
  const rows = [];
  const need = (emoji, ok) => `<div class="need ${ok ? 'good' : 'bad'}">${emoji}<small>${ok ? '✅' : '❌'}</small></div>`;
  if (t.t === 'house' || t.t === 'shop') {
    const pr = t.problems || [];
    if (t.fire) rows.push(need('🔥', false));
    if (t.sick) rows.push(need('🤒', false));
    rows.push(need('🛣️', !pr.includes('road') && !pr.includes('snow')));
    rows.push(need('💡', !pr.includes('power')));
    if (t.t === 'house') {
      rows.push(need('🚰', !pr.includes('water')));
      rows.push(need('🚗', !pr.includes('traffic')));
      if (state.pop >= 20) rows.push(need('🛒', !pr.includes('shop')));
      if (state.pop >= S.SCHOOL_POP || state.scenario === 'kids') rows.push(need('🎒', !pr.includes('school')));
      if (state.pop >= S.HOSPITAL_POP) rows.push(need('🩺', !pr.includes('health')));
    } else {
      rows.push(need('👨‍👩‍👧', !pr.includes('people')));
    }
    const h = t.happy ?? 60;
    $('infoFace').textContent = h >= 70 ? '😊' : h >= 40 ? '😐' : '😠';
  } else if (t.t === 'school' || t.t === 'hospital') {
    const pr = t.problems || [];
    $('infoFace').textContent = t.t === 'school' ? '🏫' : '🏥';
    rows.push(need('🛣️', !pr.includes('road')), need('💡', !pr.includes('power')), need('🚰', !pr.includes('water')));
  } else {
    $('infoFace').textContent = { tree: '🌲', mountain: '⛰️', mosque: '🕌', park: '⛲', power: '⚡', water: '💧', hall: '🏛️', road: '🛣️', play: '🛝', fun: '🎡', rescue: '🚒' }[t.t];
    if (t.t === 'rescue') rows.push(`<div class="need">🔥 ❄️ 🚒</div>`);
    if (t.t === 'play') rows.push(`<div class="need">😊 +</div>`);
    if (t.t === 'fun') rows.push(`<div class="need">😊 ++</div>`);
    if (t.t === 'power') rows.push(`<div class="need">💡 ${S.POWER_CAP}</div>`);
    if (t.t === 'water') rows.push(`<div class="need">🚰 ${S.WATER_CAP}</div>`);
    if (t.t === 'park') rows.push(`<div class="need">😊 +</div>`);
    if (t.t === 'hall') rows.push(`<div class="need">🪙 +2</div>`);
  }
  $('infoRows').innerHTML = rows.join('');
  $('info').classList.remove('hidden');
  sfx('pop');
}
$('infoClose').onclick = () => $('info').classList.add('hidden');
let infoAt = null;
const FACTS = {
  house: 'Families live in homes. Happy homes grow bigger!',
  shop: 'Shops sell food and toys. People walk to the shop near them.',
  park: 'Trees make fresh air and give cool shade on hot days.',
  tree: 'One big tree can be a home for birds, bees and squirrels.',
  power: 'Wind turbines turn wind into electricity, with no smoke.',
  water: 'Water towers stand up high so water can flow down to every tap.',
  hall: 'The mayor works at the town hall. That is you!',
  road: 'Cross the road with a grown-up, and look both ways.',
  play: 'Playing outside makes bodies strong and friends happy.',
  fun: 'A Ferris wheel goes round and round, slowly and safely.',
  school: 'At school children learn to read, count and share.',
  hospital: 'Doctors and nurses help sick people feel better.',
  rescue: 'Firefighters put out fires and help people who are in danger.',
  mosque: 'The mosque is a place to pray and to meet neighbours and friends.',
  mountain: 'Mountains are very tall. At the top it is cold, so there is snow.',
  desert: 'Deserts get very little rain. Camels can walk for days without drinking.',
};
// paint a home a new colour, or hang lanterns on it
$('infoPaint').onclick = () => {
  if (!infoAt) return;
  const t = S.get(state, infoAt[0], infoAt[1]);
  if (t.t !== 'house') return;
  snapshot(true);
  t.paint = ((t.paint ?? t.seed) + 1) % 63;
  refreshTile(infoAt[0], infoAt[1], true);
  life.sparkle(tilePos(infoAt[0], infoAt[1]), 16, null, 0.5, 0.8);
  sfx('pop');
  save();
};
$('infoDeco').onclick = () => {
  if (!infoAt) return;
  const t = S.get(state, infoAt[0], infoAt[1]);
  if (t.t !== 'house') return;
  t.deco = t.deco ? 0 : 1;
  $('infoDeco').classList.toggle('on', !!t.deco);
  refreshTile(infoAt[0], infoAt[1], true);
  sfx(t.deco ? 'heal' : 'click');
  afterChange();
  save();
};

// ---------- input ----------
const ray = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const ndc = new THREE.Vector2();
function tileAt(ev) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const p = new THREE.Vector3();
  if (!ray.ray.intersectPlane(groundPlane, p)) return null;
  const x = Math.floor(p.x + N / 2), z = Math.floor(p.z + N / 2);
  return S.inside(x, z) ? [x, z] : null;
}

const activePointers = new Map();
let painting = false;
let lastTile = null;
let downAt = null;

canvas.addEventListener('pointerdown', (ev) => {
  if (drive.active) return; // no building while driving
  activePointers.set(ev.pointerId, ev);
  if (activePointers.size > 1) { painting = false; return; }
  if (ev.button !== 0 && ev.pointerType === 'mouse') return;
  downAt = { x: ev.clientX, y: ev.clientY };
  if (tool === 'look') return;
  painting = true;
  strokeSaved = false;
  lastTile = null;
  const t = tileAt(ev);
  if (t) applyTool(t[0], t[1]);
});
canvas.addEventListener('pointermove', (ev) => {
  if (activePointers.has(ev.pointerId)) activePointers.set(ev.pointerId, ev);
  const t = tileAt(ev);
  updateCursor(t);
  if (painting && t && !drive.active && (tool === 'road' || tool === 'bulldoze')) {
    // fill in gaps when dragging fast so roads are continuous
    if (lastTile) {
      let [x, z] = lastTile;
      while (x !== t[0] || z !== t[1]) {
        if (x !== t[0]) x += Math.sign(t[0] - x); else z += Math.sign(t[1] - z);
        applyTool(x, z);
      }
    } else applyTool(t[0], t[1]);
  }
});
function endPointer(ev) {
  activePointers.delete(ev.pointerId);
  if (drive.active) { downAt = null; painting = false; return; }
  if (tool === 'look' && downAt && Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y) < 8) {
    const t = tileAt(ev);
    if (life.pick(ray.ray)) { /* said hello to a person or pet */ }
    else if (t && !rescueTap(t[0], t[1])) showInfo(t[0], t[1]);
  }
  downAt = null;
  painting = false;
  lastTile = null;
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', () => { cursor.visible = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function updateCursor(t) {
  if (!t || tool === 'look') { cursor.visible = false; return; }
  cursor.visible = true;
  cursor.position.copy(tilePos(t[0], t[1])).setY(0.05);
  const ok = S.canPlace(state, tool, t[0], t[1]) && cost(tool) <= state.money;
  cursor.material.color.set(tool === 'bulldoze' ? (ok ? '#ff9f43' : '#ffffff') : ok ? '#7dff8a' : '#ff6b6b');
}

let lastErr = 0;
// Tapping a fire sprays water, tapping a snowy road clears it
function rescueTap(x, z) {
  const t = S.get(state, x, z);
  if (life.takeTreasure(x, z) || life.findKitten(x, z)) { afterChange(); return true; }
  if (t.wish) {
    t.wish = 0;
    state.stats.gifts++;
    t.happy = Math.min(100, (t.happy ?? 60) + 15);
    floatEmoji(x, z, '💝', 1.4);
    life.sparkle(tilePos(x, z), 20, '#ff99c8', 0.8, 1);
    sfx('heal');
    afterChange();
    return true;
  }
  if (state.scenario === 'eid' && t.t === 'house' && !t.deco) {
    t.deco = 1;
    state.stats.lanterns++;
    refreshTile(x, z, true);
    floatEmoji(x, z, '🏮', 1.6);
    life.sparkle(tilePos(x, z), 24, null, 0.8, 1);
    sfx('heal');
    afterChange();
    return true;
  }
  if (t.fire > 0) {
    t.hits = (t.hits || 0) + 1;
    puff(x, z, '#64b5f6', 8);
    sfx('spray');
    if (t.hits >= 4) { putOut(x, z); syncFires(); }
    return true;
  }
  if (t.t === 'road' && (t.snow || 0) >= 0.4) {
    clearSnow(x, z, true);
    syncRoadSnow();
    updateBubbles();
    checkGoals();
    return true;
  }
  return false;
}

function applyTool(x, z) {
  if (lastTile && lastTile[0] === x && lastTile[1] === z) return;
  lastTile = [x, z];
  if (tool !== 'bulldoze' && rescueTap(x, z)) return;
  const def = S.TOOLS[tool];
  const t = S.get(state, x, z);
  if (tool === 'bulldoze') {
    if (!S.canPlace(state, tool, x, z)) return;
    snapshot();
    if (t.t === 'empty') { t.tree = 0; }
    else {
      if (!state.creative) state.money += Math.floor((S.TOOLS[t.t]?.cost || 0) / 2);
      S.set(state, x, z, { t: 'empty' });
    }
    sfx('bulldoze');
    puff(x, z, '#c8a27a', 12);
    refreshTile(x, z);
    refreshAround(x, z);
    setBubble(x, z, null);
    syncFires();
    afterChange();
    return;
  }
  if (!S.canPlace(state, tool, x, z)) {
    if (tool !== 'road' && performance.now() - lastErr > 400) { sfx('error'); lastErr = performance.now(); }
    return;
  }
  if (cost(tool) > state.money) {
    if (performance.now() - lastErr > 600) { sfx('error'); shake('pill-money'); toast('🪙❌'); lastErr = performance.now(); }
    return;
  }
  snapshot();
  state.money -= cost(tool);
  if (tool === 'tree') {
    t.tree = 1; t.seed = Math.floor(Math.random() * 1000);
    state.stats.planted++;
    sfx('pop');
    puff(x, z, '#74c69d', 8);
    refreshTile(x, z, true);
    afterChange();
    return;
  }
  if (tool === 'power') state.stats.turbines++;
  const hadTree = t.tree;
  S.set(state, x, z, { t: tool, lvl: tool === 'house' ? 1 : undefined });
  if (hadTree) puff(x, z, '#74c69d', 8);
  sfx(tool === 'road' ? 'road' : 'build');
  if (tool !== 'road') puff(x, z);
  refreshTile(x, z, true);
  refreshAround(x, z);
  afterChange();
}

// ---------- undo ----------
const undoStack = [];
let strokeSaved = false;
function snapshot(force = false) {
  if (strokeSaved && !force) return; // one undo step per finger stroke
  strokeSaved = true;
  undoStack.push({ grid: JSON.stringify(state.grid), money: state.money, stars: state.stars, planted: state.stats.planted, turbines: state.stats.turbines });
  if (undoStack.length > 20) undoStack.shift();
  $('btnUndo').classList.remove('off');
}
function undo() {
  const u = undoStack.pop();
  if (!u) { sfx('error'); return; }
  state.grid = JSON.parse(u.grid);
  // keep goal rewards earned since then (goals never go backwards), but undo the build counters
  state.money = u.money + Math.max(0, state.stars - u.stars) * 100;
  state.stats.planted = u.planted;
  state.stats.turbines = u.turbines;
  rebuildAll();
  afterChange();
  syncFires(); syncRoadSnow();
  sfx('undo');
  $('btnUndo').classList.toggle('off', !undoStack.length);
}

function afterChange() {
  // update power/water/happiness straight away so kids see the result
  S.step(state, true);
  updateBubbles();
  updateUI();
  showCoverage(tool);
  checkGoals();
}

// camera buttons
function orbit(angle) {
  const off = camera.position.clone().sub(controls.target);
  off.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
  camTarget = controls.target.clone().add(off);
}
let camTarget = null;
function zoom(f) {
  const off = camera.position.clone().sub(controls.target).multiplyScalar(f);
  const len = THREE.MathUtils.clamp(off.length(), controls.minDistance, controls.maxDistance);
  off.setLength(len);
  camTarget = controls.target.clone().add(off);
}
$('camL').onclick = () => { orbit(Math.PI / 4); sfx('click'); };
$('camR').onclick = () => { orbit(-Math.PI / 4); sfx('click'); };
$('camIn').onclick = () => { zoom(0.75); sfx('click'); };
$('camOut').onclick = () => { zoom(1.33); sfx('click'); };

// top buttons
let soundOn = true, musicOn = true;
$('btnSound').onclick = () => { soundOn = !soundOn; setSfx(soundOn); $('btnSound').textContent = soundOn ? '🔊' : '🔇'; sfx('click'); };
$('btnMusic').onclick = () => { musicOn = !musicOn; setMusic(musicOn); $('btnMusic').style.opacity = musicOn ? 1 : 0.4; sfx('click'); };
$('btnSpeed').onclick = () => {
  if (paused) { paused = false; speed = 1; } else if (speed === 1) speed = 3; else { paused = true; }
  $('btnSpeed').textContent = paused ? '⏸️' : speed === 3 ? '⏩' : '▶️';
  sfx('click');
};
$('btnNew').onclick = () => { $('confirm').classList.remove('hidden'); sfx('click'); };
$('confirmNo').onclick = () => { $('confirm').classList.add('hidden'); sfx('click'); };
$('confirmYes').onclick = () => {
  if (state.scenario) state = S.makeScenario(state.scenario);
  else {
    const { id, name, creative, region } = state;
    state = S.newState(region || 'green');
    Object.assign(state, { id, name, creative });
  }
  undoStack.length = 0;
  rebuildAll();
  afterChange();
  save();
  $('confirm').classList.add('hidden');
  sfx('star');
};

const DONE_KEY = 'happy-town-adventures';
const started = () => ['start', 'towns', 'newTown'].every((id) => $(id).classList.contains('hidden'));
// leave drive mode quietly when the game changes under it
function resetDrive() {
  if (!drive.active) return;
  drive.exit();
  $('drivepad').classList.add('hidden');
  controls.enabled = true;
  camera.position.set(14, 16, 18);
  controls.target.set(0, 0, 0);
}
function startGame(mode) {
  initAudio();
  resetDrive();
  sfx('star');
  save();
  if (typeof mode === 'object') state = mode; // a town picked or made on the towns screen
  else state = S.makeScenario(mode);
  lastGoalKey = '';
  undoStack.length = 0;
  $('btnUndo').classList.add('off');
  rebuildAll();
  afterChange();
  syncFires(); syncRoadSnow();
  for (const id of ['start', 'win', 'towns', 'newTown']) $(id).classList.add('hidden');
  for (const id of ['topbar', 'goal', 'cam', 'toolbar']) $(id).classList.remove('hidden');
  tool = 'look';
  selectTool(state.scenario ? 'look' : S.GOALS[state.goal] ? 'road' : 'look');
  updateUI();
  if (state.scenario) toast(S.SCENARIOS[state.scenario].ico);
}
function goMenu() {
  resetDrive();
  save();
  $('start').classList.remove('hidden');
  $('win').classList.add('hidden');
  $('info').classList.add('hidden');
  for (const id of ['topbar', 'goal', 'cam', 'toolbar', 'hint']) $(id).classList.add('hidden');
  sfx('click');
}
function markDone() {
  let done = {};
  try { done = JSON.parse(localStorage.getItem(DONE_KEY) || '{}'); } catch (e) { /* ignore */ }
  document.querySelectorAll('.adv').forEach((b) => b.classList.toggle('won', !!done[b.dataset.mode]));
}
// ---------- my towns: several towns, each saved on its own ----------
function listTowns() {
  let towns = null;
  try { towns = JSON.parse(localStorage.getItem(TOWNS_KEY)); } catch (e) { /* ignore */ }
  if (Array.isArray(towns)) return towns.sort((a, b) => (b.at || 0) - (a.at || 0));
  // first run of this version: bring the town (and creative town) from older versions
  towns = [];
  for (const [key, id] of [[SAVE_KEY, 't1'], [CREATIVE_KEY, 't2']]) {
    const old = load(key);
    if (!old) continue;
    old.id = id;
    try { localStorage.setItem(townKey(id), JSON.stringify(old)); } catch (e) { /* ignore */ }
    towns.push(townInfo(old));
  }
  try { localStorage.setItem(TOWNS_KEY, JSON.stringify(towns)); } catch (e) { /* ignore */ }
  return towns;
}
function townInfo(s) {
  return { id: s.id, name: s.name || '', region: s.region || 'green', creative: !!s.creative, pop: s.pop || 0, at: Date.now() };
}
function rememberTown() {
  const towns = listTowns().filter((t) => t.id !== state.id);
  towns.unshift(townInfo(state));
  try { localStorage.setItem(TOWNS_KEY, JSON.stringify(towns)); } catch (e) { /* ignore */ }
}
function forgetTown(id) {
  const towns = listTowns().filter((t) => t.id !== id);
  try { localStorage.setItem(TOWNS_KEY, JSON.stringify(towns)); localStorage.removeItem(townKey(id)); } catch (e) { /* ignore */ }
}
function showTowns() {
  initAudio();
  const towns = listTowns();
  if (!towns.length) { showNewTown(); return; }
  const box = $('townList');
  box.textContent = '';
  for (const t of towns) {
    const wrap = document.createElement('div');
    wrap.className = 'town-card';
    const b = document.createElement('button');
    b.className = 'town-open';
    const lv = S.LEVELS[S.levelOf(t.pop)];
    const e = document.createElement('span'); e.className = 'e'; e.textContent = (S.REGIONS[t.region] || S.REGIONS.green).ico + lv.ico + (t.creative ? '🎨' : '');
    const n = document.createElement('b'); n.textContent = t.name || tr(lv.name);
    const p = document.createElement('small'); p.textContent = '👨‍👩‍👧 ' + t.pop;
    b.append(e, n, p);
    b.onclick = () => {
      const s = load(townKey(t.id));
      if (!s) { forgetTown(t.id); showTowns(); return; }
      s.id = t.id;
      startGame(s);
    };
    const del = document.createElement('button');
    del.className = 'town-del'; del.textContent = '🗑️'; del.title = 'Delete';
    del.onclick = () => {
      if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = '❓🗑️'; sfx('error'); return; }
      forgetTown(t.id); sfx('bulldoze'); showTowns();
    };
    wrap.append(b, del);
    box.appendChild(wrap);
  }
  $('start').classList.add('hidden');
  $('newTown').classList.add('hidden');
  $('towns').classList.remove('hidden');
  sfx('click');
  if (readAloud) speak(tr('My towns'));
}
let newCreative = false;
function showNewTown() {
  initAudio();
  for (const id of ['start', 'towns']) $(id).classList.add('hidden');
  $('newTown').classList.remove('hidden');
  newCreative = false;
  $('newCreative').classList.remove('on');
  sfx('click');
  if (readAloud) speak(tr('Where do you want to build your town?'));
}
document.querySelectorAll('.region').forEach((b) => {
  b.onclick = () => {
    const r = b.dataset.region;
    const s = S.newState(r);
    s.id = 't' + Date.now().toString(36);
    s.creative = newCreative;
    if (readAloud) speak(tr(S.REGIONS[r].name));
    startGame(s);
    save();
  };
});
$('newCreative').onclick = () => {
  newCreative = !newCreative;
  $('newCreative').classList.toggle('on', newCreative);
  sfx(newCreative ? 'star' : 'click');
  if (newCreative && readAloud) speak(tr('Unlimited coins'));
};
$('btnPlay').onclick = showTowns;
$('btnNewTown').onclick = showNewTown;
$('townsBack').onclick = () => { $('towns').classList.add('hidden'); $('start').classList.remove('hidden'); sfx('click'); };
$('newBack').onclick = () => { $('newTown').classList.add('hidden'); $('start').classList.remove('hidden'); sfx('click'); };
$('btnRead').onclick = () => {
  readAloud = !readAloud;
  try { localStorage.setItem(READ_KEY, readAloud ? '1' : '0'); } catch (e) { /* ignore */ }
  $('btnRead').classList.toggle('off', !readAloud);
  if (readAloud) speak($('goalText').textContent); else window.speechSynthesis?.cancel();
  sfx('click');
};
$('btnRead').classList.toggle('off', !readAloud);
document.querySelectorAll('.adv').forEach((b) => { b.onclick = () => startGame(b.dataset.mode); });
$('btnHome').onclick = goMenu;
$('winMenu').onclick = goMenu;
$('winAgain').onclick = () => startGame(state.scenario);
markDone();
applyLang();
$('btnLang').onclick = () => { toggleLang(); sfx('click'); updateUI(); };

// ---------- drive and walk ----------
function visitTile(x, z) {
  if (life.takeTreasure(x, z) || life.findKitten(x, z)) { afterChange(); return; }
  // drive past a home that wishes for a gift to bring it one
  for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0], [0, 0]]) {
    const nx = x + dx, nz = z + dz;
    if (S.inside(nx, nz) && S.get(state, nx, nz).wish) { rescueTap(nx, nz); return; }
  }
  for (const p of life.people) if (p.mesh.position.distanceTo(drive.pos) < 0.6) p.hop = 1;
}
const PLAY_UI = ['goal', 'cam', 'toolbar', 'hint', 'info'];
function startDrive(mode) {
  initAudio();
  drive.enter(mode, controls.target.clone());
  controls.enabled = false;
  cursor.visible = false;
  overlay.visible = false;
  for (const id of PLAY_UI) $(id).classList.add('hidden');
  $('drivepad').classList.remove('hidden');
  $('dpSwap').textContent = mode === 'car' ? '🚶' : '🚗';
  sfx(mode === 'car' ? 'honk' : 'hi2');
}
function stopDrive() {
  const p = drive.pos.clone();
  drive.exit();
  $('drivepad').classList.add('hidden');
  for (const id of ['goal', 'cam', 'toolbar']) $(id).classList.remove('hidden');
  controls.enabled = true;
  controls.target.copy(p).setY(0);
  camera.position.copy(p).add(new THREE.Vector3(8, 10, 10));
  showCoverage(tool);
  updateUI();
  sfx('click');
}
$('btnDrive').onclick = () => startDrive('car');
$('dpExit').onclick = stopDrive;
$('dpHonk').onclick = () => drive.honk();
$('dpSwap').onclick = () => { const m = drive.mode === 'car' ? 'walk' : 'car'; drive.enter(m); $('dpSwap').textContent = m === 'car' ? '🚶' : '🚗'; sfx('pop'); };
drive.bindPad($('drivepad'));

// ---------- photo mode ----------
$('btnPhoto').onclick = () => {
  sfx('shutter');
  document.body.classList.add('snap');
  renderer.render(scene, camera);
  let url = '';
  try { url = canvas.toDataURL('image/png'); } catch (e) { /* ignore */ }
  setTimeout(() => document.body.classList.remove('snap'), 400);
  if (!url) return;
  $('photoImg').src = url;
  const a = $('photoSave');
  a.href = url;
  a.download = (state.name || 'happy-town').replace(/[^\w\u0600-\u06FF -]/g, '') + '.png';
  $('photo').classList.remove('hidden');
};
$('photoClose').onclick = () => { $('photo').classList.add('hidden'); sfx('click'); };

// ---------- read the goal out loud ----------
// Pick the clearest voice the device has: natural / online voices first, robotic ones last.
let voices = [];
function loadVoices() { try { voices = window.speechSynthesis?.getVoices() || []; } catch (e) { voices = []; } }
loadVoices();
window.speechSynthesis?.addEventListener?.('voiceschanged', loadVoices);
function bestVoice(ar) {
  if (!voices.length) loadVoices();
  let best = null, bestScore = -1e9;
  for (const v of voices) {
    const lang = (v.lang || '').toLowerCase().replace('_', '-');
    if (!lang.startsWith(ar ? 'ar' : 'en')) continue;
    const name = v.name || '';
    let sc = 0;
    if (/natural|neural|online|premium|enhanced|wavenet/i.test(name)) sc += 50;
    if (/google|microsoft|siri|apple/i.test(name)) sc += 15;
    if (/espeak|compact|robot/i.test(name)) sc -= 60;
    if (ar) { if (lang === 'ar-sa') sc += 8; else if (lang === 'ar-eg' || lang === 'ar-ae') sc += 5; }
    else if (lang === 'en-us' || lang === 'en-gb') sc += 5;
    if (v.localService === false) sc += 5;
    if (sc > bestScore) { bestScore = sc; best = v; }
  }
  return best;
}
function speak(text) {
  const synth = window.speechSynthesis;
  if (!synth || !text) return;
  // say words only: no emoji, arrows or symbols
  const clean = text.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}👉👈·•✓✔️❌✅]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return;
  const ar = getLang() === 'ar';
  const v = bestVoice(ar);
  if (ar && !v) return; // without an Arabic voice the device would read Arabic letters badly, so stay quiet
  synth.cancel();
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = v ? v.lang : ar ? 'ar-SA' : 'en-US';
  if (v) u.voice = v;
  u.rate = ar ? 0.85 : 0.92;
  u.pitch = ar ? 1 : 1.1; // a raised pitch makes Arabic voices sound strange
  synth.speak(u);
}
$('goal').onclick = () => { speak($('goalText').textContent); bump('goal'); };

// ---------- town name ----------
$('pill-town').onclick = () => {
  if (state.scenario) return;
  sfx('click');
  $('nameInput').value = state.name || '';
  $('nameDlg').showModal();
};
$('nameOk').onclick = (e) => {
  e.preventDefault();
  state.name = $('nameInput').value.trim().slice(0, 24);
  $('nameDlg').close();
  updateUI();
  save();
  sfx('star');
};

$('btnUndo').onclick = undo;

// ---------- save / load ----------
function save() {
  if (state.scenario || !state.id || !started()) return; // adventures start fresh each time
  try {
    const grid = state.grid.map((t) => ({ t: t.t, lvl: t.lvl, seed: t.seed, tree: t.tree, happy: t.happy && Math.round(t.happy), grow: t.grow, paint: t.paint, deco: t.deco }));
    localStorage.setItem(townKey(state.id), JSON.stringify({ ...state, grid, v: 1 }));
    rememberTown();
  } catch (e) { /* storage might be full or blocked; the game still works */ }
}
function load(key) {
  try {
    const s = JSON.parse(localStorage.getItem(key));
    if (s && s.v === 1 && s.grid && s.grid.length === N * N) {
      // version 4 added the mosque goal after the school goal: move older progress past it
      if (s.gv !== 2) { if (!s.scenario && s.goal > 7) s.goal++; s.gv = 2; }
      return s;
    }
  } catch (e) { /* ignore broken save */ }
  return null;
}
setInterval(save, 5000);
window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

// ---------- main loop ----------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

rebuildAll();
afterChange();

let lastTs = 0;
let acc = 0;
let elapsed = 0;
function frame(ts = 0) {
  const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.1) : 0.016;
  lastTs = ts;
  elapsed += dt;
  const playing = started();

  if (playing && !paused) {
    acc += dt * 1000 * speed;
    while (acc >= TICK_MS) {
      acc -= TICK_MS;
      const events = S.step(state);
      for (const e of events) {
        if (e.type === 'grow') { refreshTile(e.x, e.z, true); puff(e.x, e.z, '#ffe066', 14); sfx('grow'); floatEmoji(e.x, e.z, '🎉', 1.6); }
        else if (e.type === 'shrink') { refreshTile(e.x, e.z, true); puff(e.x, e.z, '#9e9e9e', 8); sfx('grumpy'); }
        else if (e.type === 'coin') { floatEmoji(e.x, e.z, '🪙'); }
        else if (e.type === 'fire') { sfx('alarm'); }
        else if (e.type === 'sick') { floatEmoji(e.x, e.z, '🤒', 1.3); sfx('grumpy'); }
        else if (e.type === 'burnt') { refreshTile(e.x, e.z, true); puff(e.x, e.z, '#616161', 14); }
        else if (e.type === 'better') { floatEmoji(e.x, e.z, '🙂', 1.3); }
        else if (e.type === 'winter') { toast('❄️☃️❄️'); sfx('whoosh'); }
        else if (e.type === 'spring') { toast('🌷☀️🌷'); sfx('grow'); life.showRainbow(); }
        else if (e.type === 'level') {
          const L = S.LEVELS[e.level];
          toast(L.ico + ' ' + tr(L.name) + ' 🎉', 2600);
          if (readAloud) speak(tr(L.name));
          life.celebrate();
          confetti();
          sfx('star');
        }
      }
      // a happy town has fireworks in the evening
      if (!state.scenario && state.mood >= 75 && state.pop >= 15 && Math.abs(state.time - 0.84) < 0.5 / S.DAY) life.fireworks(8);
      syncFires();
      dispatchAll();
      syncRoadSnow();
      if (events.some((e) => e.type === 'coin') && Math.random() < 0.3) sfx('coin');
      updateBubbles();
      updateUI();
      checkGoals();
    }
  }

  // animate world
  for (let i = 0; i < N * N; i++) {
    const o = tileObjs[i];
    if (!o) continue;
    if (o.userData.spin) o.userData.spin.rotation.z -= dt * 3 * (paused ? 0.2 : 1);
    if (o.userData.spray) o.userData.spray.scale.setScalar(0.05 + Math.sin(elapsed * 6 + i) * 0.015);
    if (o.userData.flag) o.userData.flag.rotation.y = Math.sin(elapsed * 3) * 0.3;
    if (o.userData.swings) o.userData.swings.forEach((w, k) => { w.rotation.x = Math.sin(elapsed * 2.6 + k * 1.3) * 0.6; });
    if (o.userData.saw) o.userData.saw.rotation.z = Math.sin(elapsed * 1.8) * 0.25;
    if (o.userData.wheel) {
      o.userData.wheel.rotation.z += dt * 0.5;
      o.userData.cabins.forEach((c) => { c.rotation.z = -o.userData.wheel.rotation.z; });
    }
    if (o.userData.blink) o.userData.blink.material.emissiveIntensity = Math.floor(elapsed * 2) % 2 ? 2 : 0.2;
    const b = bubbles[i];
    if (b) b.position.copy(b.userData.base).setY(b.userData.base.y + Math.sin(elapsed * 2.5 + b.userData.phase) * 0.06);
  }
  for (let i = pops.length - 1; i >= 0; i--) {
    const p = pops[i];
    p.t += dt * 3;
    p.o.scale.setScalar(Math.max(0.01, Math.min(1.2, easeOutBack(Math.min(1, p.t)))));
    if (p.t >= 1) { p.o.scale.setScalar(1); pops.splice(i, 1); }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.v.y -= dt * 3;
    p.m.position.addScaledVector(p.v, dt);
    p.m.material.opacity = Math.max(0, p.life / 0.8);
    p.m.scale.setScalar(0.5 + (0.8 - p.life));
    if (p.life <= 0) { scene.remove(p.m); p.m.material.dispose(); particles.splice(i, 1); }
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.life -= dt;
    f.s.position.y += dt * 0.8;
    f.s.material.opacity = Math.min(1, f.life * 2);
    if (f.life <= 0) { scene.remove(f.s); f.s.material.dispose(); floaters.splice(i, 1); }
  }
  syncCars(dt);
  updateVehicles(dt);
  life.update(dt, elapsed, paused ? 0 : Math.min(speed, 2), controls.target);
  drive.update(dt);
  updateSnow(dt);
  for (const f of fires.values()) for (const fl of f.userData.flames) {
    const k = fl.userData.base * (1 + Math.sin(elapsed * 14 + fl.userData.ph) * 0.3);
    fl.scale.set(k * 0.6, k * 1.8, k * 0.6);
    fl.position.y = k * 0.9;
  }
  if (fires.size && Math.random() < dt * 4) {
    const arr = [...fires.keys()];
    const i = arr[Math.floor(Math.random() * arr.length)];
    const m = new THREE.Mesh(puffGeo, new THREE.MeshStandardMaterial({ color: '#757575', transparent: true, opacity: 0.7 }));
    m.position.copy(fires.get(i).position).setY(fires.get(i).position.y + 0.4);
    scene.add(m);
    particles.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 0.3, 1.2, (Math.random() - 0.5) * 0.3), life: 0.8 });
  }

  // sea waves
  const pos = seaGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = seaBase[i * 3], z = seaBase[i * 3 + 2];
    pos.array[i * 3 + 1] = Math.sin(x * 0.6 + elapsed * 1.2) * 0.06 + Math.cos(z * 0.5 + elapsed) * 0.06;
  }
  pos.needsUpdate = true;
  seaGeo.computeVertexNormals();

  for (const c of clouds) {
    c.position.x += dt * c.userData.speed;
    if (c.position.x > 40) c.position.x = -40;
  }
  for (const b of boats) {
    b.userData.a += dt * b.userData.sp;
    const { r, a } = b.userData;
    b.position.set(Math.cos(a) * r, -0.35 + Math.sin(elapsed * 2 + r) * 0.05, Math.sin(a) * r);
    b.rotation.y = -a;
  }
  if (drive.active) {
    updateDayNight();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
    return;
  }
  if (!playing) { // slow turn behind the start screen
    const off = camera.position.clone().sub(controls.target);
    off.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.08);
    camera.position.copy(controls.target).add(off);
  }
  if (camTarget) {
    camera.position.lerp(camTarget, Math.min(1, dt * 6));
    if (camera.position.distanceTo(camTarget) < 0.02) camTarget = null;
  }
  // keep the camera over the island
  controls.target.x = THREE.MathUtils.clamp(controls.target.x, -N / 2, N / 2);
  controls.target.z = THREE.MathUtils.clamp(controls.target.z, -N / 2, N / 2);
  controls.target.y = 0;

  updateDayNight();
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
function easeOutBack(t) {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
requestAnimationFrame(frame);

// let the page tell us it's alive (for automated checks)
window.__town = { life, drive, undo, startDrive, stopDrive, rescueTap, get state() { return state; }, camera, controls, selectTool, startGame, get vehicles() { return vehicles.length; }, applyTool: (x, z) => { lastTile = null; applyTool(x, z); }, step: () => S.step(state), setSpeed: (v) => { speed = v; } };
