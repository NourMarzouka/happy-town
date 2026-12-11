// Drive or walk around your own town with big arrow buttons (or the keyboard arrows / WASD).
import * as THREE from 'three';
import * as M from './models.js';
import * as S from './sim.js';

const { N } = S;
const OPEN = new Set(['empty', 'road', 'park', 'play']);

export function createDrive({ world, camera, getState, sfx, onTile }) {
  const keys = { up: false, down: false, left: false, right: false };
  let mode = null; // 'car' | 'walk'
  let mesh = null;
  const pos = new THREE.Vector3();
  let heading = 0, vel = 0, lastTile = '';
  const camPos = new THREE.Vector3();
  const look = new THREE.Vector3();

  const keyMap = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  window.addEventListener('keydown', (e) => { if (mode && keyMap[e.code]) { keys[keyMap[e.code]] = true; e.preventDefault(); } if (mode && e.code === 'Space') honk(); });
  window.addEventListener('keyup', (e) => { if (keyMap[e.code]) keys[keyMap[e.code]] = false; });

  function bindPad(root) {
    root.querySelectorAll('[data-k]').forEach((b) => {
      const k = b.dataset.k;
      const on = (e) => { e.preventDefault(); keys[k] = true; b.classList.add('down'); };
      const off = () => { keys[k] = false; b.classList.remove('down'); };
      b.addEventListener('pointerdown', on);
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('pointerleave', off);
    });
  }

  function tileOf(p) { return [Math.floor(p.x + N / 2), Math.floor(p.z + N / 2)]; }
  function free(p) {
    const lim = N / 2 - 0.12;
    if (Math.abs(p.x) > lim || Math.abs(p.z) > lim) return false;
    const [x, z] = tileOf(p);
    const t = S.get(getState(), x, z);
    if (!OPEN.has(t.t)) return false;
    if (mode === 'car' && t.tree && t.t === 'empty') return false;
    return true;
  }

  function enter(m, start) {
    exitMesh();
    mode = m;
    mesh = m === 'car' ? M.makeCar() : M.makePerson(true);
    mesh.scale.setScalar(m === 'car' ? 1.5 : 1.7);
    world.add(mesh);
    if (start) {
      pos.copy(start);
      // find a free spot near the start (a road next to the town hall)
      if (!free(pos)) {
        const s = getState();
        outer: for (let r = 1; r < N; r++) for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
          if (Math.abs(x - N / 2) + Math.abs(z - N / 2) > r) continue;
          if (S.isRoad(s, x, z)) { pos.set(x - N / 2 + 0.5, 0, z - N / 2 + 0.5); break outer; }
        }
      }
      heading = 0; vel = 0;
      camPos.copy(pos).add(new THREE.Vector3(-3, 2.5, 0));
    }
    keys.up = keys.down = keys.left = keys.right = false;
  }
  function exitMesh() { if (mesh) world.remove(mesh); mesh = null; }
  function exit() { exitMesh(); mode = null; }
  function honk() { sfx(mode === 'car' ? 'honk' : 'hi2'); }

  function update(dt) {
    if (!mode) return;
    const car = mode === 'car';
    const [tx, tz] = tileOf(pos);
    const onRoad = S.isRoad(getState(), tx, tz);
    const max = car ? (onRoad ? 2.8 : 1.4) : 1.1;
    const acc = car ? 3 : 6;
    if (keys.up) vel = Math.min(max, vel + acc * dt);
    else if (keys.down) vel = Math.max(car ? -1.2 : -0.7, vel - acc * dt);
    else vel *= Math.pow(car ? 0.25 : 0.02, dt);
    if (vel > max) vel = Math.max(max, vel - acc * 2 * dt);
    const turn = car ? 2.4 * Math.min(1, Math.abs(vel) / 0.8) * Math.sign(vel || 1) : 3;
    if (keys.left) heading += turn * dt;
    if (keys.right) heading -= turn * dt;
    const fwd = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));
    const step = fwd.clone().multiplyScalar(vel * dt);
    // move one axis at a time so we slide along walls
    const nx = pos.clone(); nx.x += step.x;
    if (free(nx)) pos.x = nx.x; else vel *= 0.5;
    const nz = pos.clone(); nz.z += step.z;
    if (free(nz)) pos.z = nz.z; else vel *= 0.5;
    mesh.position.copy(pos);
    mesh.position.y = car ? 0.03 : Math.abs(Math.sin(performance.now() / 90)) * 0.03 * Math.min(1, Math.abs(vel) * 2);
    mesh.rotation.y = heading;
    const key = tileOf(pos).join(',');
    if (key !== lastTile) { lastTile = key; onTile(...tileOf(pos), pos); }
    // chase camera
    const back = car ? 2.2 : 1.5, up = car ? 1.5 : 1.0;
    const want = pos.clone().addScaledVector(fwd, -back).setY(up);
    camPos.lerp(want, Math.min(1, dt * 4));
    camera.position.copy(camPos);
    look.lerp(pos.clone().addScaledVector(fwd, 0.8).setY(0.25), Math.min(1, dt * 8));
    camera.lookAt(look);
  }

  return {
    enter, exit, update, bindPad, honk,
    get active() { return !!mode; },
    get mode() { return mode; },
    get pos() { return pos; },
  };
}
