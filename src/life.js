// Town life: people walking, pets, ducks, birds, butterflies, hidden treasures and kittens,
// rain with rainbows, balloons and fireworks. Everything is made in code, so it costs almost no download size.
import * as THREE from 'three';
import * as M from './models.js';
import * as S from './sim.js';

const { N } = S;
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const HAPPY = ['😊', '❤️', '🎈', '🍦', '⚽', '🎵', '🌞', '👋'];

export function createLife({ scene, world, getState, tilePos, emoji, sfx }) {
  const people = [];
  const pets = new Map(); // park tile index -> pet
  const birds = [];
  const flies = [];
  const ducks = [];
  let elapsed = 0;

  // ---------- people on the pavements ----------
  function roads() {
    const s = getState(), r = [];
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (S.isRoad(s, x, z)) r.push([x, z]);
    return r;
  }
  function nextTile(p) {
    const s = getState(), opts = [];
    for (const [dx, dz] of DIRS) {
      const nx = p.x + dx, nz = p.z + dz;
      if (S.isRoad(s, nx, nz) && !(nx === p.px && nz === p.pz)) opts.push([nx, nz]);
    }
    if (!opts.length) return [p.px, p.pz];
    return opts[Math.floor(Math.random() * opts.length)];
  }
  function syncPeople(dt, speed) {
    const s = getState();
    const rs = roads();
    const want = Math.min(Math.floor(s.pop / 4) + (rs.length > 3 ? 2 : 0), Math.floor(rs.length * 0.8), 45);
    if (people.length < want && rs.length > 1 && Math.random() < dt * 5) {
      const [x, z] = rs[Math.floor(Math.random() * rs.length)];
      const child = Math.random() < 0.4;
      const p = { x, z, px: x, pz: z, p: Math.random(), side: Math.random() < 0.5 ? 1 : -1, mesh: M.makePerson(child), sp: child ? 0.42 : 0.32, child, hop: 0 };
      const [nx, nz] = nextTile(p);
      p.nx = nx; p.nz = nz;
      if (Math.random() < 0.15) { p.dog = M.makePet('dog'); p.dog.scale.setScalar(0.8); world.add(p.dog); }
      p.mesh.scale.setScalar(1.3);
      world.add(p.mesh); people.push(p);
    } else if (people.length > want && Math.random() < dt) {
      removePerson(people.length - 1);
    }
    for (let i = people.length - 1; i >= 0; i--) {
      const p = people[i];
      if (!S.isRoad(s, p.x, p.z) || !S.isRoad(s, p.nx, p.nz)) { removePerson(i); continue; }
      p.p += dt * p.sp * speed;
      if (p.p >= 1) {
        p.p -= 1; p.px = p.x; p.pz = p.z; p.x = p.nx; p.z = p.nz;
        [p.nx, p.nz] = nextTile(p);
      }
      const a = tilePos(p.x, p.z), b = tilePos(p.nx, p.nz);
      const dx = p.nx - p.x, dz = p.nz - p.z;
      const off = new THREE.Vector3(-dz * 0.38 * p.side, 0, dx * 0.38 * p.side);
      p.mesh.position.lerpVectors(a, b, p.p).add(off);
      p.hop = Math.max(0, p.hop - dt);
      p.mesh.position.y = Math.abs(Math.sin(elapsed * 10 + i)) * 0.015 + Math.sin(p.hop * Math.PI) * 0.15;
      if (dx || dz) p.mesh.rotation.y = Math.atan2(-dz, dx) - Math.PI / 2 + Math.PI / 2;
      if (p.dog) {
        p.dog.position.copy(p.mesh.position).addScaledVector(new THREE.Vector3(dx, 0, dz), -0.14);
        p.dog.position.y = Math.abs(Math.sin(elapsed * 14 + i)) * 0.02;
        p.dog.rotation.y = Math.atan2(-dz, dx);
        p.dog.userData.body.userData.tail.rotation.y = Math.sin(elapsed * 20) * 0.6;
      }
    }
  }
  function removePerson(i) {
    const p = people[i];
    world.remove(p.mesh);
    if (p.dog) world.remove(p.dog);
    people.splice(i, 1);
  }

  // ---------- pets in parks and playgrounds ----------
  function syncPets() {
    const s = getState();
    const seen = new Set();
    for (let i = 0; i < N * N; i++) {
      const t = s.grid[i];
      if ((t.t === 'park' || t.t === 'play') && t.seed % 3 !== 2) {
        seen.add(i);
        if (!pets.has(i)) {
          const kind = t.seed % 2 ? 'cat' : 'dog';
          const m = M.makePet(kind);
          const x = i % N, z = Math.floor(i / N);
          const pet = { mesh: m, kind, base: tilePos(x, z), a: Math.random() * 6, hop: 0 };
          world.add(m); pets.set(i, pet);
        }
      }
    }
    for (const [i, pet] of pets) if (!seen.has(i)) { world.remove(pet.mesh); pets.delete(i); }
  }

  // ---------- camels in the desert ----------
  const camels = [];
  const walkable = (x, z) => {
    const s = getState();
    if (!S.inside(x, z) || S.zoneAt(s, x, z) !== 's') return false;
    const t = S.get(s, x, z).t;
    return t === 'empty' || t === 'road' || t === 'park';
  };
  function syncCamels() {
    const s = getState();
    const sand = [];
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (walkable(x, z)) sand.push([x, z]);
    const want = sand.length > 120 ? 4 : sand.length > 20 ? 2 : 0;
    while (camels.length < want) {
      const [x, z] = sand[Math.floor(Math.random() * sand.length)];
      const m = M.makeCamel();
      world.add(m);
      camels.push({ mesh: m, x, z, nx: x, nz: z, p: 1, hop: 0, kind: 'camel' });
    }
    while (camels.length > want) world.remove(camels.pop().mesh);
  }
  function moveCamels(dt, el) {
    for (const c of camels) {
      if (!walkable(c.x, c.z)) { // the ground changed under it: find new sand
        c.p = 1;
      }
      c.p += dt * 0.25;
      if (c.p >= 1) {
        c.x = c.nx; c.z = c.nz; c.p = 0;
        const opts = DIRS.map(([dx, dz]) => [c.x + dx, c.z + dz]).filter(([x, z]) => walkable(x, z));
        if (opts.length && Math.random() < 0.85) [c.nx, c.nz] = opts[Math.floor(Math.random() * opts.length)];
        else { c.nx = c.x; c.nz = c.z; }
      }
      const a = tilePos(c.x, c.z), b = tilePos(c.nx, c.nz);
      c.mesh.position.lerpVectors(a, b, c.p).add(new THREE.Vector3(0.18, 0, -0.12));
      c.hop = Math.max(0, c.hop - dt * 1.5);
      c.mesh.position.y = Math.sin(c.hop * Math.PI) * 0.25;
      if (c.nx !== c.x || c.nz !== c.z) c.mesh.rotation.y = Math.atan2(-(c.nz - c.z), c.nx - c.x);
      c.mesh.userData.body.rotation.z = Math.sin(el * 4 + c.x) * 0.03;
    }
  }

  // ---------- ducks, birds and butterflies ----------
  for (let i = 0; i < 5; i++) {
    const d = M.makePet('duck');
    d.scale.setScalar(i === 0 ? 1.4 : 0.9);
    scene.add(d);
    ducks.push({ mesh: d, k: i });
  }
  for (let i = 0; i < 6; i++) {
    const b = M.makeBird();
    b.userData.r = 6 + Math.random() * 8;
    b.userData.h = 5 + Math.random() * 3;
    b.userData.sp = (0.15 + Math.random() * 0.15) * (Math.random() < 0.5 ? 1 : -1);
    b.userData.a = Math.random() * 6.28;
    scene.add(b); birds.push(b);
  }
  function syncFlies() {
    const s = getState();
    const spots = [];
    for (let i = 0; i < N * N; i++) if (s.grid[i].t === 'park' || (s.grid[i].tree && i % 4 === 0)) spots.push(i);
    const want = Math.min(10, spots.length);
    while (flies.length < want) {
      const f = M.makeButterfly();
      const i = spots[Math.floor(Math.random() * spots.length)];
      f.userData = { ...f.userData, home: tilePos(i % N, Math.floor(i / N)), ph: Math.random() * 6 };
      world.add(f); flies.push(f);
    }
    while (flies.length > want) world.remove(flies.pop());
    // move to new homes now and then so they follow the parks
    if (spots.length && Math.random() < 0.2) {
      const f = flies[Math.floor(Math.random() * flies.length)];
      const i = spots[Math.floor(Math.random() * spots.length)];
      if (f) f.userData.home = tilePos(i % N, Math.floor(i / N));
    }
  }

  // ---------- hidden treasure and lost kittens ----------
  let chest = null, chestAt = null;
  const kittenMeshes = new Map();
  let nextTreasure = 25;
  function syncTreasure(dt) {
    const s = getState();
    if (!s.scenario) {
      nextTreasure -= dt;
      if (!s.treasure && nextTreasure <= 0 && s.pop >= 4) {
        for (let k = 0; k < 60; k++) {
          const x = 1 + Math.floor(Math.random() * (N - 2)), z = 1 + Math.floor(Math.random() * (N - 2));
          const t = S.get(s, x, z);
          if (t.t === 'empty' && !t.tree) { s.treasure = [x, z]; break; }
        }
      }
    }
    const key = s.treasure ? s.treasure.join(',') : null;
    if (key !== chestAt) {
      if (chest) { world.remove(chest); chest = null; }
      if (s.treasure) { chest = M.makeChest(); chest.scale.setScalar(1.5); chest.position.copy(tilePos(...s.treasure)); world.add(chest); }
      chestAt = key;
    }
    if (chest) {
      chest.rotation.y = Math.sin(elapsed) * 0.3;
      const g = chest.userData.glow;
      g.position.y = 0.32 + Math.sin(elapsed * 3) * 0.04;
      g.rotation.y += dt * 3;
      g.scale.setScalar(0.04 + Math.abs(Math.sin(elapsed * 4)) * 0.03);
    }
    // kittens
    const want = new Set((s.kittens || []).map((k) => k.join(',')));
    for (const [k, m] of kittenMeshes) if (!want.has(k)) { world.remove(m); kittenMeshes.delete(k); }
    for (const k of want) if (!kittenMeshes.has(k)) {
      const [x, z] = k.split(',').map(Number);
      const m = M.makePet('kitten');
      m.scale.setScalar(1.8);
      m.position.copy(tilePos(x, z)).add(new THREE.Vector3(0.15, 0, 0.15));
      m.userData.ph = Math.random() * 6;
      // a paw print floats up now and then so young kids can spot the kitten
      const paw = new THREE.Sprite(new THREE.SpriteMaterial({ map: M.emojiTexture('🐾', false), transparent: true, depthWrite: false }));
      paw.scale.setScalar(0.22);
      m.add(paw);
      m.userData.paw = paw;
      world.add(m); kittenMeshes.set(k, m);
    }
    let n = 0;
    for (const m of kittenMeshes.values()) {
      n++;
      const peek = Math.max(0, Math.sin(elapsed * 1.3 + m.userData.ph));
      m.position.y = -0.1 + peek * 0.12;
      m.rotation.y = elapsed * 0.6 + m.userData.ph;
      m.userData.body.userData.tail.rotation.x = Math.sin(elapsed * 6 + n) * 0.5;
      const pp = (elapsed * 0.5 + m.userData.ph) % 1;
      m.userData.paw.position.set(0, (0.25 + pp * 0.35) / 1.8, 0);
      m.userData.paw.material.opacity = Math.sin(pp * Math.PI);
    }
    if (kittenMeshes.size && Math.random() < dt * 0.15) sfx('meow');
  }
  function takeTreasure(x, z) {
    const s = getState();
    if (!s.treasure || s.treasure[0] !== x || s.treasure[1] !== z) return false;
    s.treasure = null;
    s.stats.treasure++;
    s.money += 60;
    nextTreasure = 40 + Math.random() * 50;
    emoji(x, z, '💎', 0.8);
    sparkle(tilePos(x, z), 18);
    sfx('treasure');
    return true;
  }
  function findKitten(x, z) {
    const s = getState();
    const k = (s.kittens || []).findIndex(([a, b]) => a === x && b === z);
    if (k < 0) return false;
    s.kittens.splice(k, 1);
    s.stats.kittens++;
    emoji(x, z, '😻', 0.8);
    sparkle(tilePos(x, z), 14, '#ff99c8');
    sfx('meow');
    setTimeout(() => sfx('heal'), 300);
    if (s.stats.kittens + s.kittens.length < 8) S.hideKitten(s);
    return true;
  }

  // ---------- sparkles, balloons and fireworks ----------
  const bursts = [];
  const sparkGeo = new THREE.BufferGeometry();
  const dot = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  })();
  function sparkle(pos, n = 40, color = null, height = 0.4, power = 1.2, size = 0.1) {
    const geo = sparkGeo.clone();
    const p = new Float32Array(n * 3), v = [], c = new Float32Array(n * 3);
    const base = new THREE.Color(color || '#ffe066');
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      p[i * 3] = pos.x; p[i * 3 + 1] = pos.y + height; p[i * 3 + 2] = pos.z;
      const d = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize().multiplyScalar(power * (0.6 + Math.random() * 0.6));
      v.push(d);
      col.copy(base).offsetHSL(color ? 0 : Math.random(), 0, 0);
      c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.PointsMaterial({ size, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(geo, m);
    pts.frustumCulled = false;
    scene.add(pts);
    bursts.push({ pts, v, life: 1.4, max: 1.4 });
  }
  const rockets = [];
  function fireworks(n = 12) {
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        const x = (Math.random() - 0.5) * N * 0.8, z = (Math.random() - 0.5) * N * 0.8;
        rockets.push({ pos: new THREE.Vector3(x, 0, z), top: 3.5 + Math.random() * 2.5, trail: 0 });
        sfx('launch');
      }, i * 380 + Math.random() * 300);
    }
  }
  const balloons = [];
  function balloonParty(n = 24) {
    const s = getState();
    const homes = [];
    for (let i = 0; i < N * N; i++) if (['house', 'hall', 'play', 'park', 'fun'].includes(s.grid[i].t)) homes.push(i);
    for (let k = 0; k < n; k++) {
      const i = homes.length ? homes[Math.floor(Math.random() * homes.length)] : Math.floor(N * N / 2);
      const b = M.makeBalloon();
      b.position.copy(tilePos(i % N, Math.floor(i / N))).add(new THREE.Vector3(Math.random() - 0.5, 0.3 + Math.random() * 0.5, Math.random() - 0.5));
      b.userData = { sp: 0.6 + Math.random() * 0.6, ph: Math.random() * 6, delay: Math.random() * 1.5 };
      scene.add(b); balloons.push(b);
    }
  }
  function celebrate() {
    balloonParty();
    fireworks(10);
    for (const p of people) p.hop = 1;
  }

  // ---------- rain and rainbows ----------
  const RAIN_N = 1400;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(RAIN_N * 3);
  for (let i = 0; i < RAIN_N; i++) { rainPos[i * 3] = (Math.random() - 0.5) * 34; rainPos[i * 3 + 1] = Math.random() * 14; rainPos[i * 3 + 2] = (Math.random() - 0.5) * 34; }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({ color: '#b3e0ff', size: 0.07, transparent: true, opacity: 0, depthWrite: false });
  const rain = new THREE.Points(rainGeo, rainMat);
  rain.frustumCulled = false;
  rain.visible = false;
  scene.add(rain);
  let raining = 0, nextRain = 90 + Math.random() * 60;

  const rainbow = new THREE.Group();
  ['#ff4d4d', '#ff9f1c', '#ffe066', '#5ccf6a', '#4fb3ff', '#5e60ce', '#b5179e'].forEach((c, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(14 - i * 0.45, 0.24, 6, 60, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    rainbow.add(m);
  });
  rainbow.position.set(0, -1, -N * 0.9);
  rainbow.visible = false;
  scene.add(rainbow);
  let rainbowLife = 0;
  function showRainbow() { rainbowLife = 16; rainbow.visible = true; }

  function updateWeather(dt, target) {
    const s = getState();
    if (!s.winter && !s.scenario) {
      nextRain -= dt;
      if (nextRain <= 0 && !raining) { raining = 20 + Math.random() * 10; nextRain = 150 + Math.random() * 120; }
    }
    if (raining > 0) {
      raining -= dt;
      if (raining <= 0 || s.winter) { raining = 0; if (!s.winter) showRainbow(); }
    }
    rainMat.opacity += ((raining > 0 ? 0.75 : 0) - rainMat.opacity) * Math.min(1, dt * 1.5);
    rain.visible = rainMat.opacity > 0.02;
    if (rain.visible) {
      for (let i = 0; i < RAIN_N; i++) {
        rainPos[i * 3 + 1] -= dt * 9;
        if (rainPos[i * 3 + 1] < 0) rainPos[i * 3 + 1] = 14;
      }
      rainGeo.attributes.position.needsUpdate = true;
      rain.position.set(target.x, 0, target.z);
    }
    if (rainbowLife > 0) {
      rainbowLife -= dt;
      const o = Math.min(1, rainbowLife / 3, (16 - rainbowLife) / 3) * 0.55;
      rainbow.children.forEach((m) => { m.material.opacity = o; });
      if (rainbowLife <= 0) rainbow.visible = false;
    }
  }

  // ---------- tapping on living things ----------
  function pick(ray) {
    let best = null, bd = 0.09;
    const test = (obj, kind, ref, r = 0.3) => {
      const c = obj.getWorldPosition(new THREE.Vector3()); c.y += 0.08;
      const d = ray.distanceSqToPoint(c);
      if (d < r * r && d < bd) { bd = d; best = { obj, kind, ref }; }
    };
    people.forEach((p) => test(p.mesh, 'person', p));
    for (const pet of pets.values()) test(pet.mesh, 'pet', pet);
    ducks.forEach((d) => test(d.mesh, 'duck', d, 0.35));
    camels.forEach((c) => test(c.mesh, 'pet', c, 0.4));
    if (!best) return false;
    const pos = best.obj.getWorldPosition(new THREE.Vector3());
    if (best.kind === 'person') {
      const s = getState();
      const pr = s.topProblem && S.PROBLEMS[s.topProblem];
      const say = pr && Math.random() < 0.6 ? pr.emoji : HAPPY[Math.floor(Math.random() * HAPPY.length)];
      best.ref.hop = 1;
      emojiAt(pos, say);
      sfx(best.ref.child ? 'hi2' : 'hi');
    } else {
      best.ref.hop = 1;
      emojiAt(pos, '💕');
      sparkle(pos, 12, '#ff99c8', 0.2, 0.6);
      sfx(best.ref.kind === 'dog' ? 'woof' : best.ref.kind === 'cat' ? 'meow' : best.ref.kind === 'camel' ? 'grumpy' : 'quack');
    }
    return true;
  }
  let emojiAt = () => {};

  // ---------- each frame ----------
  let syncT = 0;
  function update(dt, el, speed, target) {
    elapsed = el;
    syncT -= dt;
    if (syncT <= 0) { syncT = 1; syncPets(); syncFlies(); syncCamels(); }
    moveCamels(dt, el);
    syncPeople(dt, speed);
    syncTreasure(dt);
    for (const pet of pets.values()) {
      pet.a += dt * (pet.kind === 'dog' ? 0.9 : 0.4);
      const r = 0.28;
      pet.mesh.position.set(pet.base.x + Math.cos(pet.a) * r, 0.03, pet.base.z + Math.sin(pet.a) * r);
      pet.mesh.rotation.y = -pet.a - Math.PI;
      pet.hop = Math.max(0, pet.hop - dt * 1.5);
      pet.mesh.position.y += Math.sin(pet.hop * Math.PI) * 0.2 + (pet.kind === 'dog' ? Math.abs(Math.sin(el * 12)) * 0.015 : 0);
      const tail = pet.mesh.userData.body.userData.tail;
      if (tail) tail.rotation.y = Math.sin(el * (pet.kind === 'dog' ? 18 : 4)) * 0.5;
    }
    ducks.forEach((d, i) => {
      const a = el * 0.05 - i * 0.09;
      const R = N / 2 + 1.6;
      d.mesh.position.set(Math.cos(a) * R, -0.42 + Math.sin(el * 2 + i) * 0.02, Math.sin(a) * R);
      d.mesh.rotation.y = -a - Math.PI;
      d.hop = Math.max(0, (d.hop || 0) - dt * 1.5);
      d.mesh.position.y += Math.sin(d.hop * Math.PI) * 0.2;
    });
    for (const b of birds) {
      const u = b.userData;
      u.a += dt * u.sp;
      b.position.set(Math.cos(u.a) * u.r, u.h + Math.sin(el + u.r) * 0.4, Math.sin(u.a) * u.r);
      b.rotation.y = -u.a + (u.sp > 0 ? -Math.PI / 2 : Math.PI / 2) + Math.PI / 2;
      const f = Math.sin(el * 12 + u.r) * 0.7;
      u.wings[0].rotation.x = f; u.wings[1].rotation.x = -f;
    }
    flies.forEach((f, i) => {
      const u = f.userData;
      const t = el * 0.8 + u.ph;
      f.position.set(u.home.x + Math.sin(t) * 0.5, 0.35 + Math.sin(t * 2.3) * 0.12, u.home.z + Math.cos(t * 1.3) * 0.5);
      f.rotation.y = t;
      const w = Math.sin(el * 25 + i) * 0.9;
      u.wings[0].rotation.x = w; u.wings[1].rotation.x = -w;
    });
    // effects
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life -= dt;
      const pos = b.pts.geometry.attributes.position;
      for (let k = 0; k < b.v.length; k++) {
        b.v[k].y -= dt * 1.2;
        pos.array[k * 3] += b.v[k].x * dt; pos.array[k * 3 + 1] += b.v[k].y * dt; pos.array[k * 3 + 2] += b.v[k].z * dt;
      }
      pos.needsUpdate = true;
      b.pts.material.opacity = Math.max(0, b.life / b.max);
      if (b.life <= 0) { scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); bursts.splice(i, 1); }
    }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.pos.y += dt * 9;
      r.trail -= dt;
      if (r.trail <= 0) { r.trail = 0.05; sparkle(r.pos, 2, '#ffd6a5', 0, 0.2, 0.2); }
      if (r.pos.y >= r.top) {
        const hue = ['#ff4d6d', '#ffd23f', '#3fa9ff', '#7cff6b', '#c77dff', '#ff9f1c'][Math.floor(Math.random() * 6)];
        sparkle(r.pos, 120, Math.random() < 0.3 ? null : hue, 0, 3.6, 0.5);
        sfx('boom');
        rockets.splice(i, 1);
      }
    }
    for (let i = balloons.length - 1; i >= 0; i--) {
      const b = balloons[i], u = b.userData;
      if (u.delay > 0) { u.delay -= dt; continue; }
      b.position.y += dt * u.sp;
      b.position.x += Math.sin(el * 1.5 + u.ph) * dt * 0.3;
      if (b.position.y > 14) { scene.remove(b); balloons.splice(i, 1); }
    }
    updateWeather(dt, target);
  }

  function clear() {
    while (people.length) removePerson(0);
    for (const pet of pets.values()) world.remove(pet.mesh);
    pets.clear();
    while (flies.length) world.remove(flies.pop());
    while (camels.length) world.remove(camels.pop().mesh);
    for (const m of kittenMeshes.values()) world.remove(m);
    kittenMeshes.clear();
    if (chest) world.remove(chest);
    chest = null; chestAt = null;
  }

  return {
    update, pick, celebrate, fireworks, balloonParty, sparkle, showRainbow, takeTreasure, findKitten, clear,
    people, pets,
    setEmojiAt(fn) { emojiAt = fn; },
    get raining() { return raining > 0; },
  };
}
