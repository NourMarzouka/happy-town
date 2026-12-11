// The town simulation: money, power, water, traffic, services, weather, rescues and how people feel.
export const N = 22; // the island is N x N tiles

// unlock = people needed before the tool can be used in free play
export const TOOLS = {
  look:     { emoji: '👆', cost: 0 },
  road:     { emoji: '🛣️', cost: 5 },
  house:    { emoji: '🏠', cost: 25 },
  shop:     { emoji: '🛒', cost: 50 },
  park:     { emoji: '⛲', cost: 30 },
  play:     { emoji: '🛝', cost: 40 },
  power:    { emoji: '⚡', cost: 100 },
  water:    { emoji: '💧', cost: 100 },
  school:   { emoji: '🏫', cost: 150, unlock: 20 },
  mosque:   { emoji: '🕌', cost: 120, unlock: 15 },
  rescue:   { emoji: '🚒', cost: 150, unlock: 30 },
  hospital: { emoji: '🏥', cost: 200, unlock: 50 },
  fun:      { emoji: '🎡', cost: 250, unlock: 80 },
  tree:     { emoji: '🌲', cost: 5 },
  bulldoze: { emoji: '🚜', cost: 0 },
};

export const POWER_RADIUS = 6, POWER_CAP = 12;
export const WATER_RADIUS = 6, WATER_CAP = 12;
export const SERVICE_RADIUS = { school: 7, hospital: 8, rescue: 9 };
const MOSQUE_RADIUS = 6;
const SHOP_RADIUS = 5, PARK_RADIUS = 3, PLAY_RADIUS = 3, FUN_RADIUS = 7, TRAFFIC_RADIUS = 3;
export const SCHOOL_POP = 40, HOSPITAL_POP = 80;
export const RESIDENTS = [0, 4, 10, 24];

// What each problem looks like and which tool fixes it (in order of importance)
export const PROBLEMS = {
  fire:    { emoji: '🔥', fix: 'rescue' },
  sick:    { emoji: '🤒', fix: 'hospital' },
  snow:    { emoji: '❄️', fix: 'rescue' },
  road:    { emoji: '🛣️', fix: 'road' },
  power:   { emoji: '💡', fix: 'power' },
  water:   { emoji: '🚰', fix: 'water' },
  traffic: { emoji: '🚗', fix: 'road' },
  school:  { emoji: '🎒', fix: 'school' },
  health:  { emoji: '🩺', fix: 'hospital' },
  shop:    { emoji: '🛒', fix: 'shop' },
  people:  { emoji: '👨‍👩‍👧', fix: 'house' },
};
const ORDER = Object.keys(PROBLEMS);

export const DAY = 120; // ticks per day

// Town grows from a tiny village to a future city as people move in
export const LEVELS = [
  { pop: 0, ico: '⛺', name: 'Tiny village' },
  { pop: 25, ico: '🏡', name: 'Small town' },
  { pop: 80, ico: '🏘️', name: 'Growing town' },
  { pop: 180, ico: '🏙️', name: 'Big city' },
  { pop: 320, ico: '🌇', name: 'Happy city' },
  { pop: 500, ico: '🚀', name: 'Future city' },
];
export function levelOf(pop) { let l = 0; LEVELS.forEach((v, i) => { if (pop >= v.pop) l = i; }); return l; }

// The land a town is built on. The child picks one before a new town starts.
export const REGIONS = {
  green: { ico: '🌳', name: 'Green land' },
  mountain: { ico: '⛰️', name: 'Mountains' },
  desert: { ico: '🏜️', name: 'Desert' },
  mixed: { ico: '🗺️', name: 'A bit of everything' },
};
// g = grass, s = sand, r = rocky meadow. Kept as a string so it survives tiles being replaced.
export function zoneAt(s, x, z) { return s.zone ? s.zone[idx(x, z)] : 'g'; }

function makeLand(s, region) {
  const c = Math.floor(N / 2);
  const k = rnd(4); // which way the land is turned
  const turn = (x, z) => [[x, z], [N - 1 - z, x], [N - 1 - x, N - 1 - z], [z, N - 1 - x]][k];
  const wob = (x, z) => Math.sin(x * 1.3 + k) * 0.8 + Math.cos(z * 1.1 - k) * 0.8;
  let zone = '';
  const peaks = [];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const [u, v] = turn(x, z);
    const fromMid = Math.max(Math.abs(x - c), Math.abs(z - c));
    let ch = 'g';
    if (region === 'desert') ch = 's';
    else if (region === 'mountain') {
      ch = 'r';
      const d = fromMid + wob(x, z) * 0.6;
      if (d > 7.5 && Math.random() < 0.55) peaks.push([x, z]);
      else if (d > 6 && Math.random() < 0.12) peaks.push([x, z]);
    } else if (region === 'mixed') {
      const dd = Math.hypot(u - (N - 3), v - 3) + wob(x, z);
      const dm = Math.hypot(u - 3, v - (N - 3)) + wob(x, z);
      if (dd < 8) ch = 's';
      else if (dm < 8) { ch = 'r'; if (dm < 5.5 && Math.random() < 0.6) peaks.push([x, z]); }
    }
    if (region === 'desert' && fromMid > 6 && Math.random() < 0.07) peaks.push([x, z]);
    zone += ch;
  }
  s.zone = zone;
  s.region = region;
  for (const [x, z] of peaks) {
    if (Math.abs(x - c) < 3 && Math.abs(z - c) < 3) continue;
    if (get(s, x, z).t === 'empty') set(s, x, z, { t: 'mountain' });
  }
  // desert has fewer plants: palms and cacti instead of a forest
  if (region === 'desert') for (const t of s.grid) if (t.tree && Math.random() < 0.6) t.tree = 0;
}

export function newState(region = 'green') {
  const grid = [];
  for (let i = 0; i < N * N; i++) grid.push({ t: 'empty', seed: rnd(1000) });
  const s = {
    grid, money: 400, stars: 0, goal: 0, time: 0.3, tick: 0,
    pop: 0, mood: 70, powerUse: 0, powerCap: 0, waterUse: 0, waterCap: 0,
    income: 0, winter: false, snowLevel: 0,
    stats: { fires: 0, healed: 0, snow: 0, kittens: 0, gifts: 0, lanterns: 0, planted: 0, turbines: 0, treasure: 0 },
    level: 0, gv: 2, // gv = version of the goal list
    scenario: null,
  };
  const c = Math.floor(N / 2);
  set(s, c, c, { t: 'hall' });
  for (let x = c - 2; x <= c + 2; x++) set(s, x, c + 1, { t: 'road' });
  for (let i = 0; i < 70; i++) {
    const x = rnd(N), z = rnd(N);
    if (Math.abs(x - c) < 3 && Math.abs(z - c) < 3) continue;
    if (get(s, x, z).t === 'empty') get(s, x, z).tree = 1;
  }
  makeLand(s, region);
  return s;
}

const rnd = (n) => Math.floor(Math.random() * n);
export const idx = (x, z) => z * N + x;
export const inside = (x, z) => x >= 0 && z >= 0 && x < N && z < N;
export const get = (s, x, z) => s.grid[idx(x, z)];
export function set(s, x, z, tile) { s.grid[idx(x, z)] = { seed: rnd(1000), ...tile }; }

export const isRoad = (s, x, z) => inside(x, z) && get(s, x, z).t === 'road';
export function roadNeighbours(s, x, z) {
  return [isRoad(s, x, z - 1), isRoad(s, x + 1, z), isRoad(s, x, z + 1), isRoad(s, x - 1, z)];
}
const NB = [[0, -1], [1, 0], [0, 1], [-1, 0]];
function touchesRoad(s, x, z) { return roadNeighbours(s, x, z).some(Boolean); }
function roadsClear(s, x, z) {
  // true if at least one neighbouring road is not snowed in
  for (const [dx, dz] of NB) if (isRoad(s, x + dx, z + dz) && (get(s, x + dx, z + dz).snow || 0) < 0.8) return true;
  return false;
}

function forEachTile(s, fn) {
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) fn(get(s, x, z), x, z);
}
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

function supply(s, type, radius, cap, key) {
  const plants = [], users = [];
  forEachTile(s, (t, x, z) => {
    t[key] = false;
    if (t.t === type) plants.push({ x, z, left: cap });
    else if (t.t === 'house' || t.t === 'shop' || t.t === 'school' || t.t === 'hospital') users.push({ t, x, z });
  });
  const pairs = [];
  for (const u of users) for (const p of plants) {
    const d = dist(u.x, u.z, p.x, p.z);
    if (d <= radius) pairs.push({ u, p, d });
  }
  pairs.sort((a, b) => a.d - b.d);
  for (const { u, p } of pairs) {
    if (u.t[key] || p.left <= 0) continue;
    p.left--; u.t[key] = true;
  }
  return { use: users.length, cap: plants.length * cap };
}

export function isWinter(s) {
  if (s.scenario === 'snow') return s.stormLeft > 0;
  const day = Math.floor(s.tick / DAY);
  return s.pop >= 20 && day % 4 === 3;
}

// Runs once per game "hour". Returns events for main.js to animate.
// quiet = only refresh needs and feelings (used right after building), no time passes.
export function step(s, quiet = false) {
  const events = [];
  if (!quiet) s.tick++;
  s.stats = { fires: 0, healed: 0, snow: 0, kittens: 0, gifts: 0, lanterns: 0, planted: 0, turbines: 0, treasure: 0, ...s.stats };
  const pw = supply(s, 'power', POWER_RADIUS, POWER_CAP, 'powered');
  const wt = supply(s, 'water', WATER_RADIUS, WATER_CAP, 'watered');
  s.powerUse = pw.use; s.powerCap = pw.cap;
  s.waterUse = wt.use; s.waterCap = wt.cap;

  const by = { house: [], shop: [], park: [], road: [], play: [], fun: [], school: [], hospital: [], rescue: [], mosque: [] };
  forEachTile(s, (t, x, z) => { if (by[t.t]) by[t.t].push({ t, x, z }); });
  const houses = by.house;
  const near = (list, x, z, r) => list.some((p) => dist(p.x, p.z, x, z) <= r);

  let pop = 0;
  for (const h of houses) pop += RESIDENTS[h.t.lvl || 1];
  const scen = s.scenario;

  // ---- weather ----
  const winter = isWinter(s);
  if (!quiet) {
    if (winter && !s.winter) events.push({ type: 'winter' });
    if (!winter && s.winter) events.push({ type: 'spring' });
    s.winter = winter;
    if (scen === 'snow' && s.stormLeft > 0 && s.goal >= 2) s.stormLeft--;
    for (const r of by.road) {
      const t = r.t;
      if (winter) t.snow = Math.min(1, (t.snow || 0) + Math.random() * (scen === 'snow' ? 0.09 : 0.05));
      else if (t.snow) t.snow = Math.max(0, t.snow - 0.06);
    }
    s.snowLevel = winter ? Math.min(1, (s.snowLevel || 0) + 0.08) : Math.max(0, (s.snowLevel || 0) - 0.05);
  }

  // ---- surprises: fires and sickness ----
  if (!quiet) {
    const fireRate = scen === 'fire' ? 1 / 9 : pop >= 30 ? 1 / 90 : 0;
    const sickRate = scen === 'sick' ? 1 / 7 : pop >= 50 ? 1 / 70 : 0;
    const targets = houses.concat(by.shop);
    if (targets.length && Math.random() < fireRate) {
      const v = targets[rnd(targets.length)];
      if (!v.t.fire && !v.t.sick) { v.t.fire = 1; v.t.hits = 0; events.push({ type: 'fire', x: v.x, z: v.z }); }
    }
    if (houses.length && Math.random() < sickRate) {
      const v = houses[rnd(houses.length)];
      if (!v.t.fire && !v.t.sick) { v.t.sick = 1; events.push({ type: 'sick', x: v.x, z: v.z }); }
    }
    if (scen === 'gifts' && houses.length && Math.random() < 1 / 4) {
      const v = houses[rnd(houses.length)];
      if (!v.t.wish && !v.t.fire) v.t.wish = 1;
    }
    for (const v of targets) {
      const t = v.t;
      if (t.fire) {
        t.fire++;
        if (t.fire > 50) { // burned too long: the home gets smaller, but nobody is hurt
          t.fire = 0;
          if (t.lvl > 1) t.lvl--;
          events.push({ type: 'burnt', x: v.x, z: v.z });
        }
      }
      if (t.sick) {
        t.sick++;
        if (t.sick > 45) { t.sick = 0; events.push({ type: 'better', x: v.x, z: v.z }); }
      }
    }
  }

  let income = 2; // the town hall always gives a little pocket money
  let costs = 0;
  let moodSum = 0, moodW = 0;
  // in adventures only the adventure's own service is needed, so kids can focus on it
  const needSchool = scen ? scen === 'kids' : pop >= SCHOOL_POP;
  const needHospital = scen ? scen === 'sick' : pop >= HOSPITAL_POP;

  for (const h of houses) {
    const t = h.t;
    t.lvl = t.lvl || 1;
    const problems = [];
    let happy = 60;
    if (t.fire) { happy -= 30; problems.push('fire'); }
    if (t.sick) { happy -= 15; problems.push('sick'); }
    if (!touchesRoad(s, h.x, h.z)) { happy -= 40; problems.push('road'); }
    else if (winter && !roadsClear(s, h.x, h.z)) { happy -= 15; problems.push('snow'); }
    if (t.powered) happy += 12; else { happy -= winter ? 25 : 15; problems.push('power'); }
    if (t.watered) happy += 12; else { happy -= 15; problems.push('water'); }
    if (near(by.shop, h.x, h.z, SHOP_RADIUS)) happy += 10; else if (pop >= 20) { happy -= 12; problems.push('shop'); }
    const hasSchool = near(by.school, h.x, h.z, SERVICE_RADIUS.school);
    if (hasSchool) happy += 8; else if (needSchool) { happy -= 12; problems.push('school'); }
    const hasHosp = near(by.hospital, h.x, h.z, SERVICE_RADIUS.hospital);
    if (hasHosp) happy += 8; else if (needHospital) { happy -= 12; problems.push('health'); }
    const parksNear = by.park.filter((p) => dist(p.x, p.z, h.x, h.z) <= PARK_RADIUS).length;
    happy += Math.min(2, parksNear) * 10;
    if (near(by.play, h.x, h.z, PLAY_RADIUS)) happy += 12;
    let treesNear = 0;
    for (let dz = -2; dz <= 2 && treesNear < 3; dz++) for (let dx = -2; dx <= 2; dx++) if (inside(h.x + dx, h.z + dz) && get(s, h.x + dx, h.z + dz).tree) treesNear++;
    happy += Math.min(3, treesNear) * 2;
    if (t.deco) happy += 4;
    if (near(by.fun, h.x, h.z, FUN_RADIUS)) happy += 15;
    if (near(by.mosque, h.x, h.z, MOSQUE_RADIUS)) happy += 8;
    let ppl = 0, rd = 0;
    for (const o of houses) if (dist(o.x, o.z, h.x, h.z) <= TRAFFIC_RADIUS) ppl += RESIDENTS[o.t.lvl || 1];
    for (const r of by.road) if (dist(r.x, r.z, h.x, h.z) <= TRAFFIC_RADIUS) rd++;
    t.jam = ppl > rd * 14 + 10;
    if (t.jam) { happy -= 18; problems.push('traffic'); }
    happy = Math.max(0, Math.min(100, happy));
    t.happy = t.happy == null ? happy : t.happy + (happy - t.happy) * 0.25;
    problems.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    t.problems = problems;

    if (!quiet) {
      t.grow = t.grow || 0;
      const blocking = problems.filter((p) => p !== 'sick');
      if (t.happy >= 72 && blocking.length === 0 && t.lvl < 3) {
        t.grow++;
        if (t.grow >= 10 + t.lvl * 8) { t.lvl++; t.grow = 0; events.push({ type: 'grow', x: h.x, z: h.z }); }
      } else if (t.happy < 25 && t.lvl > 1) {
        t.grow--;
        if (t.grow <= -25) { t.lvl--; t.grow = 0; events.push({ type: 'shrink', x: h.x, z: h.z }); }
      } else if (t.grow > 0 && blocking.length) {
        t.grow = Math.max(0, t.grow - 1);
      }
      const tax = RESIDENTS[t.lvl] * 0.25 * (t.happy >= 40 ? 1 : 0.4);
      income += tax;
      if (tax > 0 && Math.random() < 0.1) events.push({ type: 'coin', x: h.x, z: h.z });
    }
    moodSum += t.happy * RESIDENTS[t.lvl]; moodW += RESIDENTS[t.lvl];
  }

  for (const sh of by.shop) {
    const t = sh.t;
    const problems = [];
    let customers = 0;
    for (const h of houses) if (dist(h.x, h.z, sh.x, sh.z) <= SHOP_RADIUS) customers += RESIDENTS[h.t.lvl || 1];
    if (t.fire) problems.push('fire');
    if (!touchesRoad(s, sh.x, sh.z)) problems.push('road');
    else if (winter && !roadsClear(s, sh.x, sh.z)) problems.push('snow');
    if (!t.powered) problems.push('power');
    if (customers < 4) problems.push('people');
    t.problems = problems;
    t.happy = problems.length ? 30 : 90;
    if (!problems.length && !quiet) {
      income += 2 + Math.min(customers, 40) * 0.12;
      if (Math.random() < 0.3) events.push({ type: 'coin', x: sh.x, z: sh.z });
    }
  }
  // services need a road, power and water too
  for (const k of ['school', 'hospital']) for (const b of by[k]) {
    const p = [];
    if (!touchesRoad(s, b.x, b.z)) p.push('road');
    if (!b.t.powered) p.push('power');
    if (!b.t.watered) p.push('water');
    b.t.problems = p;
  }
  for (const b of [...by.rescue, ...by.mosque]) b.t.problems = touchesRoad(s, b.x, b.z) ? [] : ['road'];

  forEachTile(s, (t) => {
    if (t.t === 'power' || t.t === 'water') costs += 1;
    else if (t.t === 'park' || t.t === 'play') costs += 0.3;
    else if (t.t === 'school' || t.t === 'hospital' || t.t === 'rescue') costs += 1.5;
    else if (t.t === 'fun') costs += 1;
  });
  if (!quiet) for (const f of by.fun) { income += 1 + Math.min(pop, 200) * 0.03; if (Math.random() < 0.3) events.push({ type: 'coin', x: f.x, z: f.z }); }

  s.pop = pop;
  s.mood = moodW ? moodSum / moodW : 70;
  if (!scen && !quiet) {
    const lv = levelOf(pop);
    if (lv > (s.level || 0)) { s.level = lv; events.push({ type: 'level', level: lv }); }
  }
  if (!quiet) {
    s.income = income - costs;
    s.money = Math.max(0, s.money + s.income);
    s.time = (s.time + 1 / DAY) % 1;
  }

  const counts = {};
  for (const h of houses) for (const p of h.t.problems) counts[p] = (counts[p] || 0) + 1;
  for (const b of [...by.shop, ...by.school, ...by.hospital]) for (const p of b.t.problems || []) counts[p] = (counts[p] || 0) + 0.5;
  let top = null, best = 0;
  for (const k of ORDER) if ((counts[k] || 0) > best) { best = counts[k]; top = k; }
  if (counts.fire) top = 'fire';
  s.topProblem = top;
  return events;
}

export function canPlace(s, tool, x, z) {
  if (!inside(x, z)) return false;
  const t = get(s, x, z);
  if (tool === 'bulldoze') return (t.t !== 'empty' && t.t !== 'hall') || !!t.tree; // mountains can be flattened too
  if (tool === 'look') return true;
  if (tool === 'tree') return t.t === 'empty' && !t.tree;
  return t.t === 'empty';
}

export function isLocked(s, tool) {
  const u = TOOLS[tool].unlock;
  if (!u || s.scenario || s.creative) return false;
  if (s.pop >= u) { s.unlocked = s.unlocked || {}; s.unlocked[tool] = true; }
  return !s.unlocked?.[tool];
}

// ---------- goals ----------
const count = (s, type) => { let n = 0; for (const t of s.grid) if (t.t === type) n++; return n; };
const countLvl = (s, lvl) => { let n = 0; for (const t of s.grid) if (t.t === 'house' && t.lvl >= lvl) n++; return n; };
const clearRoads = (s) => { let n = 0, c = 0; for (const t of s.grid) if (t.t === 'road') { n++; if ((t.snow || 0) < 0.5) c++; } return n ? c / n : 1; };

export const GOALS = [
  { ico: '🛣️', text: 'Build 6 roads', val: (s) => count(s, 'road') - 5, need: 6 },
  { ico: '🏠', text: 'Build 3 houses', val: (s) => count(s, 'house'), need: 3 },
  { ico: '⚡', text: 'Make power', val: (s) => count(s, 'power'), need: 1 },
  { ico: '💧', text: 'Bring water', val: (s) => count(s, 'water'), need: 1 },
  { ico: '🛝', text: 'Build a playground', val: (s) => count(s, 'play'), need: 1 },
  { ico: '👨‍👩‍👧', text: 'Reach 25 people', val: (s) => s.pop, need: 25 },
  { ico: '🛒', text: 'Open a shop', val: (s) => count(s, 'shop'), need: 1 },
  { ico: '🏫', text: 'Build a school', val: (s) => count(s, 'school'), need: 1 },
  { ico: '🕌', text: 'Build a mosque', val: (s) => count(s, 'mosque'), need: 1 },
  { ico: '🚒', text: 'Build a rescue station', val: (s) => count(s, 'rescue'), need: 1 },
  { ico: '⛲', text: 'Make a park', val: (s) => count(s, 'park'), need: 1 },
  { ico: '🏡', text: 'Grow a big house', val: (s) => countLvl(s, 2), need: 1 },
  { ico: '🔥', text: 'Put out a fire', val: (s) => s.stats.fires, need: 1 },
  { ico: '🏥', text: 'Build a hospital', val: (s) => count(s, 'hospital'), need: 1 },
  { ico: '😊', text: 'Happy town with 8 houses', val: (s) => (count(s, 'house') >= 8 && s.mood >= 70 ? 1 : 0), need: 1 },
  { ico: '🏢', text: 'Grow a tall apartment', val: (s) => countLvl(s, 3), need: 1 },
  { ico: '🎡', text: 'Build a fun fair', val: (s) => count(s, 'fun'), need: 1 },
  { ico: '👨‍👩‍👧', text: 'Reach 150 people', val: (s) => s.pop, need: 150 },
  { ico: '💖', text: 'Help 5 sick people', val: (s) => s.stats.healed, need: 5 },
  { ico: '🪙', text: 'Save 1500 coins', val: (s) => Math.floor(s.money), need: 1500 },
  { ico: '🏙️', text: 'Reach 400 people', val: (s) => s.pop, need: 400 },
  { ico: '🌟', text: 'Super happy city (300 people)', val: (s) => (s.pop >= 300 && s.mood >= 80 ? 1 : 0), need: 1 },
];

// ---------- adventures ----------
export const SCENARIOS = {
  snow: {
    ico: '❄️', name: 'Snow storm', money: 500,
    goals: [
      { ico: '👆', text: 'Tap 10 snowy roads to clear them', val: (s) => s.stats.snow, need: 10 },
      { ico: '🚒', text: 'Build a rescue station to send snow plows', val: (s) => count(s, 'rescue'), need: 1 },
      { ico: '⛄', text: 'Make a park to build snowmen', val: (s) => count(s, 'park'), need: 2 },
      { ico: '☀️', text: 'Keep roads clear until the storm ends', val: (s) => (s.stormLeft <= 0 && clearRoads(s) > 0.8 ? 1 : 0), need: 1 },
    ],
  },
  fire: {
    ico: '🔥', name: 'Fire rescue', money: 400,
    goals: [
      { ico: '👆', text: 'Tap a fire to spray water on it', val: (s) => s.stats.fires, need: 1 },
      { ico: '🚒', text: 'Build a fire station', val: (s) => count(s, 'rescue'), need: 1 },
      { ico: '🔥', text: 'Put out 8 fires', val: (s) => s.stats.fires, need: 8 },
      { ico: '😊', text: 'Make the town happy again', val: (s) => (s.mood >= 65 ? 1 : 0), need: 1 },
    ],
  },
  sick: {
    ico: '🤒', name: 'Get well soon', money: 450,
    goals: [
      { ico: '🏥', text: 'Build a hospital', val: (s) => count(s, 'hospital'), need: 1 },
      { ico: '🚑', text: 'Help 8 sick people', val: (s) => s.stats.healed, need: 8 },
      { ico: '⛲', text: 'Make 2 parks so people stay healthy', val: (s) => count(s, 'park'), need: 2 },
      { ico: '😊', text: 'Make the town happy', val: (s) => (s.mood >= 70 ? 1 : 0), need: 1 },
    ],
  },
  kids: {
    ico: '🛝', name: "Kids' town", money: 800,
    goals: [
      { ico: '🏫', text: 'Build a school', val: (s) => count(s, 'school'), need: 1 },
      { ico: '🛝', text: 'Build 3 playgrounds', val: (s) => count(s, 'play'), need: 3 },
      { ico: '🎡', text: 'Build a fun fair', val: (s) => count(s, 'fun'), need: 1 },
      { ico: '🌟', text: 'Make the town super happy', val: (s) => (s.mood >= 80 ? 1 : 0), need: 1 },
    ],
  },
};

Object.assign(SCENARIOS, {
  kitten: {
    ico: '🐱', name: 'Lost kittens', money: 500,
    goals: [
      { ico: '🐱', text: 'Find the lost kitten', val: (s) => s.stats.kittens, need: 1 },
      { ico: '⛲', text: 'Make 2 parks for the kittens to play', val: (s) => count(s, 'park'), need: 2 },
      { ico: '🐾', text: 'Find 6 kittens', val: (s) => s.stats.kittens, need: 6 },
      { ico: '😊', text: 'Make the town happy', val: (s) => (s.mood >= 70 ? 1 : 0), need: 1 },
    ],
  },
  green: {
    ico: '🌱', name: 'Green town', money: 500,
    goals: [
      { ico: '🌲', text: 'Plant 10 trees', val: (s) => s.stats.planted, need: 10 },
      { ico: '⚡', text: 'Build a new wind turbine', val: (s) => s.stats.turbines, need: 1 },
      { ico: '⛲', text: 'Make 3 parks', val: (s) => count(s, 'park'), need: 3 },
      { ico: '🌟', text: 'Make the town super happy', val: (s) => (s.mood >= 78 ? 1 : 0), need: 1 },
    ],
  },
  gifts: {
    ico: '🎁', name: 'Gift day', money: 500,
    goals: [
      { ico: '🎁', text: 'Tap a home with a gift bubble', val: (s) => s.stats.gifts, need: 1 },
      { ico: '🛝', text: 'Build a playground', val: (s) => count(s, 'play'), need: 1 },
      { ico: '💝', text: 'Give 12 gifts', val: (s) => s.stats.gifts, need: 12 },
      { ico: '🌟', text: 'Make the town super happy', val: (s) => (s.mood >= 78 ? 1 : 0), need: 1 },
    ],
  },
  eid: {
    ico: '🌙', name: 'Eid joy', money: 700,
    goals: [
      { ico: '🏮', text: 'Tap homes to hang 6 lanterns', val: (s) => s.stats.lanterns, need: 6 },
      { ico: '🕌', text: 'Build a mosque', val: (s) => count(s, 'mosque'), need: 1 },
      { ico: '🎡', text: 'Build a fun fair', val: (s) => count(s, 'fun'), need: 1 },
      { ico: '🎆', text: 'Make the town super happy', val: (s) => (s.mood >= 80 ? 1 : 0), need: 1 },
    ],
  },
});

export function goalList(s) { return s.scenario ? SCENARIOS[s.scenario].goals : GOALS; }

// A ready-made town for the adventures
export function makeScenario(id) {
  const s = newState();
  for (const t of s.grid) { if (t.t === 'road') t.t = 'empty'; t.tree = 0; }
  s.scenario = id;
  s.money = SCENARIOS[id].money;
  s.time = 0.32;
  const rows = [6, 12, 16], cols = [5, 10, 15];
  for (const z of rows) for (let x = 4; x <= 17; x++) set(s, x, z, { t: 'road' });
  for (const x of cols) for (let z = 6; z <= 16; z++) set(s, x, z, { t: 'road' });
  const place = (x, z, t, extra = {}) => { if (inside(x, z) && get(s, x, z).t === 'empty') set(s, x, z, { t, ...extra }); };
  for (const z of rows) for (let x = 4; x <= 17; x++) {
    if (cols.includes(x)) continue;
    for (const dz of [-1, 1]) if (Math.random() < 0.7) place(x, z + dz, 'house', { lvl: Math.random() < 0.35 && id !== 'kids' ? 2 : 1 });
  }
  const swap = (x, z, t) => { if (inside(x, z) && get(s, x, z).t !== 'road' && get(s, x, z).t !== 'hall') set(s, x, z, { t }); };
  swap(7, 5, 'power'); swap(13, 11, 'power'); swap(8, 17, 'power');
  swap(12, 7, 'water'); swap(6, 13, 'water'); swap(16, 17, 'water');
  swap(9, 11, 'shop'); swap(16, 5, 'shop'); swap(11, 15, 'shop');
  if (id !== 'kids') swap(14, 13, 'school');
  if (!['kids', 'kitten', 'green'].includes(id)) swap(4, 7, 'park');
  if (id === 'eid') s.time = 0.72;
  if (id === 'snow') { s.stormLeft = 140; swap(8, 13, 'play'); }
  // add enough power and water so the adventure is about its own problem
  for (const [type, key] of [['power', 'powered'], ['water', 'watered']]) {
    for (let tries = 0; tries < 12; tries++) {
      step(s, true);
      let miss = null;
      forEachTile(s, (t, x, z) => { if (!miss && (t.t === 'house' || t.t === 'shop' || t.t === 'school') && !t[key]) miss = [x, z]; });
      if (!miss) break;
      let best = null, bd = 1e9;
      forEachTile(s, (t, x, z) => {
        const d = dist(x, z, miss[0], miss[1]);
        if (t.t === 'empty' && d < bd) { bd = d; best = [x, z]; }
      });
      if (!best) break;
      set(s, best[0], best[1], { t: type });
    }
  }
  for (let i = 0; i < 60; i++) {
    const x = rnd(N), z = rnd(N);
    if (get(s, x, z).t === 'empty' && (x < 3 || z < 4 || x > 18 || z > 18)) get(s, x, z).tree = 1;
  }
  step(s, true);
  for (const t of s.grid) if (t.t === 'house') t.happy = 65;
  if (id === 'kitten') for (let i = 0; i < 3; i++) hideKitten(s);
  return s;
}

// A kitten hides on a quiet tile: under trees, in parks or on the grass
export function hideKitten(s) {
  s.kittens = s.kittens || [];
  for (let tries = 0; tries < 200; tries++) {
    const x = rnd(N), z = rnd(N);
    const t = get(s, x, z);
    if (!(t.t === 'empty' || t.t === 'park') || s.kittens.some(([a, b]) => a === x && b === z)) continue;
    if (x < 2 || z < 2 || x > N - 3 || z > N - 3) continue;
    s.kittens.push([x, z]);
    return;
  }
}
