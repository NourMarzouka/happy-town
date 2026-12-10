// The town simulation: money, power, water, traffic and how people feel.
export const N = 22; // the island is N x N tiles

export const TOOLS = {
  look:     { emoji: '👆', cost: 0 },
  road:     { emoji: '🛣️', cost: 5 },
  house:    { emoji: '🏠', cost: 25 },
  shop:     { emoji: '🛒', cost: 50 },
  park:     { emoji: '🌳', cost: 30 },
  power:    { emoji: '⚡', cost: 100 },
  water:    { emoji: '💧', cost: 100 },
  bulldoze: { emoji: '🚜', cost: 0 },
};

export const POWER_RADIUS = 6, POWER_CAP = 12;
export const WATER_RADIUS = 6, WATER_CAP = 12;
const SHOP_RADIUS = 5, PARK_RADIUS = 3, TRAFFIC_RADIUS = 3;
export const RESIDENTS = [0, 4, 10, 24];

// What each problem looks like and which tool fixes it
export const PROBLEMS = {
  road:    { emoji: '🛣️', fix: 'road' },
  power:   { emoji: '💡', fix: 'power' },
  water:   { emoji: '🚰', fix: 'water' },
  traffic: { emoji: '🚗', fix: 'road' },
  shop:    { emoji: '🛒', fix: 'shop' },
  people:  { emoji: '👨‍👩‍👧', fix: 'house' },
};

export function newState() {
  const grid = [];
  for (let i = 0; i < N * N; i++) grid.push({ t: 'empty', seed: Math.floor(Math.random() * 1000) });
  const s = {
    grid, money: 400, stars: 0, goal: 0, time: 0.3, tick: 0,
    pop: 0, mood: 70, powerUse: 0, powerCap: 0, waterUse: 0, waterCap: 0,
    income: 0, trees: [],
  };
  const c = Math.floor(N / 2);
  set(s, c, c, { t: 'hall' });
  for (let x = c - 2; x <= c + 2; x++) set(s, x, c + 1, { t: 'road' });
  // scatter some trees for decoration
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(Math.random() * N), z = Math.floor(Math.random() * N);
    if (Math.abs(x - c) < 3 && Math.abs(z - c) < 3) continue;
    if (get(s, x, z).t === 'empty' && !get(s, x, z).tree) get(s, x, z).tree = 1;
  }
  return s;
}

export const idx = (x, z) => z * N + x;
export const inside = (x, z) => x >= 0 && z >= 0 && x < N && z < N;
export const get = (s, x, z) => s.grid[idx(x, z)];
export function set(s, x, z, tile) { s.grid[idx(x, z)] = { seed: Math.floor(Math.random() * 1000), ...tile }; }

export const isRoad = (s, x, z) => inside(x, z) && get(s, x, z).t === 'road';
export function roadNeighbours(s, x, z) {
  return [isRoad(s, x, z - 1), isRoad(s, x + 1, z), isRoad(s, x, z + 1), isRoad(s, x - 1, z)];
}
function touchesRoad(s, x, z) {
  return roadNeighbours(s, x, z).some(Boolean);
}

function forEachTile(s, fn) {
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) fn(get(s, x, z), x, z);
}

const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

// Recalculate who has power and water. Buildings closest to a plant get it first.
function supply(s, type, radius, cap, key) {
  const plants = [];
  const users = [];
  forEachTile(s, (t, x, z) => {
    t[key] = false;
    if (t.t === type) plants.push({ x, z, left: cap });
    else if (t.t === 'house' || t.t === 'shop') users.push({ t, x, z });
  });
  const pairs = [];
  for (const u of users) for (const p of plants) {
    const d = dist(u.x, u.z, p.x, p.z);
    if (d <= radius) pairs.push({ u, p, d });
  }
  pairs.sort((a, b) => a.d - b.d);
  let used = 0;
  for (const { u, p } of pairs) {
    if (u.t[key] || p.left <= 0) continue;
    p.left--; u.t[key] = true; used++;
  }
  return { use: users.length, cap: plants.length * cap, served: used };
}

// Runs once per game "hour". Returns events for main.js to animate.
export function step(s) {
  const events = [];
  s.tick++;
  const pw = supply(s, 'power', POWER_RADIUS, POWER_CAP, 'powered');
  const wt = supply(s, 'water', WATER_RADIUS, WATER_CAP, 'watered');
  s.powerUse = pw.use; s.powerCap = pw.cap;
  s.waterUse = wt.use; s.waterCap = wt.cap;

  // gather positions once
  const houses = [], shops = [], parks = [], roads = [];
  forEachTile(s, (t, x, z) => {
    if (t.t === 'house') houses.push({ t, x, z });
    else if (t.t === 'shop') shops.push({ t, x, z });
    else if (t.t === 'park') parks.push({ x, z });
    else if (t.t === 'road') roads.push({ x, z });
  });

  let pop = 0;
  for (const h of houses) pop += RESIDENTS[h.t.lvl || 1];

  let income = 2; // the town hall always gives a little pocket money
  let costs = 0;
  let moodSum = 0, moodW = 0;

  for (const h of houses) {
    const t = h.t;
    t.lvl = t.lvl || 1;
    const problems = [];
    let happy = 60;
    if (!touchesRoad(s, h.x, h.z)) { happy -= 40; problems.push('road'); }
    if (t.powered) happy += 12; else { happy -= 15; problems.push('power'); }
    if (t.watered) happy += 12; else { happy -= 15; problems.push('water'); }
    const nearShop = shops.some((p) => dist(p.x, p.z, h.x, h.z) <= SHOP_RADIUS);
    if (nearShop) happy += 10; else if (pop >= 20) { happy -= 12; problems.push('shop'); }
    const parksNear = parks.filter((p) => dist(p.x, p.z, h.x, h.z) <= PARK_RADIUS).length;
    happy += Math.min(2, parksNear) * 10;
    // traffic: lots of people nearby but few roads
    let ppl = 0, rd = 0;
    for (const o of houses) if (dist(o.x, o.z, h.x, h.z) <= TRAFFIC_RADIUS) ppl += RESIDENTS[o.t.lvl || 1];
    for (const r of roads) if (dist(r.x, r.z, h.x, h.z) <= TRAFFIC_RADIUS) rd++;
    t.jam = ppl > rd * 14 + 10;
    if (t.jam) { happy -= 18; problems.push('traffic'); }
    happy = Math.max(0, Math.min(100, happy));
    // feelings change slowly
    t.happy = t.happy == null ? happy : t.happy + (happy - t.happy) * 0.25;
    t.problems = problems;

    // grow or shrink
    t.grow = t.grow || 0;
    if (t.happy >= 72 && problems.length === 0 && t.lvl < 3) {
      t.grow++;
      if (t.grow >= 10 + t.lvl * 8) { t.lvl++; t.grow = 0; events.push({ type: 'grow', x: h.x, z: h.z }); }
    } else if (t.happy < 25 && t.lvl > 1) {
      t.grow--;
      if (t.grow <= -25) { t.lvl--; t.grow = 0; events.push({ type: 'shrink', x: h.x, z: h.z }); }
    } else if (t.grow > 0 && problems.length) {
      t.grow = Math.max(0, t.grow - 1);
    }
    const tax = RESIDENTS[t.lvl] * 0.25 * (t.happy >= 40 ? 1 : 0.4);
    income += tax;
    if (tax > 0 && Math.random() < 0.12) events.push({ type: 'coin', x: h.x, z: h.z });
    moodSum += t.happy * RESIDENTS[t.lvl]; moodW += RESIDENTS[t.lvl];
  }

  for (const sh of shops) {
    const t = sh.t;
    const problems = [];
    let customers = 0;
    for (const h of houses) if (dist(h.x, h.z, sh.x, sh.z) <= SHOP_RADIUS) customers += RESIDENTS[h.t.lvl || 1];
    if (!touchesRoad(s, sh.x, sh.z)) problems.push('road');
    if (!t.powered) problems.push('power');
    if (customers < 4) problems.push('people');
    t.problems = problems;
    t.happy = problems.length ? 30 : 90;
    if (!problems.length) {
      const earn = 2 + Math.min(customers, 40) * 0.12;
      income += earn;
      if (Math.random() < 0.35) events.push({ type: 'coin', x: sh.x, z: sh.z });
    }
  }

  forEachTile(s, (t) => {
    if (t.t === 'power') costs += 1;
    else if (t.t === 'water') costs += 1;
    else if (t.t === 'park') costs += 0.3;
  });

  s.pop = pop;
  s.mood = moodW ? moodSum / moodW : 70;
  s.income = income - costs;
  s.money = Math.max(0, s.money + s.income);
  s.time = (s.time + 1 / 120) % 1; // one day = 120 ticks

  // Most common problem, so the game can point to the fix
  const counts = {};
  for (const h of houses) for (const p of h.t.problems) counts[p] = (counts[p] || 0) + 1;
  for (const sh of shops) for (const p of sh.t.problems) counts[p] = (counts[p] || 0) + 0.5;
  let top = null, best = 0;
  for (const k in counts) if (counts[k] > best) { best = counts[k]; top = k; }
  s.topProblem = top;
  return events;
}

export function canPlace(s, tool, x, z) {
  if (!inside(x, z)) return false;
  const t = get(s, x, z);
  if (tool === 'bulldoze') return t.t !== 'empty' && t.t !== 'hall' || !!t.tree;
  if (tool === 'look') return true;
  return t.t === 'empty';
}

// Goals give kids something to aim for. Each one gives a star and coins.
export const GOALS = [
  { ico: '🛣️', text: 'Build 6 roads', val: (s) => count(s, 'road') - 5, need: 6 },
  { ico: '🏠', text: 'Build 3 houses', val: (s) => count(s, 'house'), need: 3 },
  { ico: '⚡', text: 'Make power', val: (s) => count(s, 'power'), need: 1 },
  { ico: '💧', text: 'Bring water', val: (s) => count(s, 'water'), need: 1 },
  { ico: '👨‍👩‍👧', text: 'Reach 25 people', val: (s) => s.pop, need: 25 },
  { ico: '🛒', text: 'Open a shop', val: (s) => count(s, 'shop'), need: 1 },
  { ico: '🌳', text: 'Make a park', val: (s) => count(s, 'park'), need: 1 },
  { ico: '🏡', text: 'Grow a big house', val: (s) => countLvl(s, 2), need: 1 },
  { ico: '😊', text: 'Happy town with 8 houses', val: (s) => (count(s, 'house') >= 8 && s.mood >= 70 ? 1 : 0), need: 1 },
  { ico: '🏢', text: 'Grow a tall apartment', val: (s) => countLvl(s, 3), need: 1 },
  { ico: '👨‍👩‍👧', text: 'Reach 150 people', val: (s) => s.pop, need: 150 },
  { ico: '🪙', text: 'Save 1500 coins', val: (s) => Math.floor(s.money), need: 1500 },
  { ico: '🏙️', text: 'Reach 400 people', val: (s) => s.pop, need: 400 },
  { ico: '🌟', text: 'Super happy city (300 people)', val: (s) => (s.pop >= 300 && s.mood >= 80 ? 1 : 0), need: 1 },
];

function count(s, type) { let n = 0; for (const t of s.grid) if (t.t === type) n++; return n; }
function countLvl(s, lvl) { let n = 0; for (const t of s.grid) if (t.t === 'house' && t.lvl >= lvl) n++; return n; }
