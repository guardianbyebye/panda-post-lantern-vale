// Lantern Vale: the world data. One big valley, 4800 x 3400, crossed on foot,
// by bamboo raft and by hot-air balloon. Everything is placed by a seeded
// generator so the vale is the same every visit (and in every screenshot).

export const WORLD = { w: 4800, h: 3400 };

// Deterministic RNG (mulberry32) so scenery never reshuffles between loads.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The eight stops of the lantern route, in delivery order. The player starts
// at the post office in Bamboo Hollow and carries one parcel at a time; each
// delivery hands over the next parcel, so the route tours the whole vale.
export const STOPS = [
  { id: 'post', name: 'Bamboo Hollow Post Office', short: 'Post Office', x: 660, y: 2680, kind: 'post',
    npc: 'Postmaster Bao', color: '#e4572e',
    line: 'Eight lanterns, one panda, one dusk. Follow the gold route, little courier!' },
  { id: 'tea', name: 'Willow Ford Tea House', short: 'Tea House', x: 1480, y: 2220, kind: 'tea',
    npc: 'Auntie Willow', color: '#2a9d8f',
    line: 'A lantern for the ford! Now the ferryman can see his own tea.' },
  { id: 'shrine', name: 'Cherry Shrine', short: 'Cherry Shrine', x: 2320, y: 2720, kind: 'shrine',
    npc: 'Miko the Fox', color: '#ef7aa5',
    line: 'Pink petals, gold light. The shrine fox approves of your scarf.' },
  { id: 'windmill', name: 'Windmill Farm', short: 'Windmill Farm', x: 3320, y: 2520, kind: 'windmill',
    npc: 'Farmer Millet', color: '#e9c46a',
    line: 'Mind the sails, mind the geese. Lantern received, courier!' },
  { id: 'dock', name: 'Mirror Lake Dock', short: 'Mirror Lake', x: 4180, y: 2120, kind: 'dock',
    npc: 'Captain Carp', color: '#457b9d',
    line: 'Take my bamboo raft up the river if your paws get tired.' },
  { id: 'observatory', name: 'Snow Peak Observatory', short: 'Observatory', x: 4120, y: 720, kind: 'observatory',
    npc: 'Dr. Comet', color: '#8ecae6',
    line: 'A lantern to rival the stars. The telescope is jealous.' },
  { id: 'tower', name: 'Stone Tower Balloon Dock', short: 'Balloon Tower', x: 2480, y: 860, kind: 'tower',
    npc: 'Pilot Plum', color: '#9b5de5',
    line: 'Hop in the balloon, courier — the vale looks best from above.' },
  { id: 'caravan', name: 'Dune Caravan Camp', short: 'Caravan Camp', x: 860, y: 760, kind: 'caravan',
    npc: 'Sahara Sue', color: '#f4a261',
    line: 'Desert nights are cold; your lantern is warm. Fair trade.' },
  { id: 'festival', name: 'Lantern Festival Plaza', short: 'Festival Plaza', x: 2420, y: 1720, kind: 'festival',
    npc: 'Mayor Lantern', color: '#ffb703',
    line: 'The last lantern! Light the great tree and let the festival begin!' },
];

// The river winds west to east across the south, then feeds Mirror Lake.
export const RIVER = [
  [-100, 1850], [500, 2080], [1050, 1980], [1500, 2160], [2050, 2020],
  [2600, 2220], [3150, 2030], [3650, 2210], [4100, 2080], [4450, 2260], [4900, 2180],
];
export const LAKE = { x: 4300, y: 2420, rx: 470, ry: 310 };

// Dirt roads link the stops in route order (with a couple of scenic bends).
export const ROADS = [
  [660, 2680], [1050, 2480], [1480, 2220], [1900, 2520], [2320, 2720],
  [2850, 2620], [3320, 2520], [3750, 2380], [4180, 2120], [4250, 1500],
  [4120, 720], [3350, 700], [2480, 860], [1650, 780], [860, 760],
  [1300, 1250], [1900, 1550], [2420, 1720],
];

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t, cy = ay + dy * t;
  return Math.hypot(px - cx, py - cy);
}

export function distToPolyline(px, py, line) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const d = distToSegment(px, py, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

export function inWater(x, y) {
  const lakeD = ((x - LAKE.x) / LAKE.rx) ** 2 + ((y - LAKE.y) / LAKE.ry) ** 2;
  if (lakeD < 1) return true;
  return distToPolyline(x, y, RIVER) < 78;
}

// Which biome paints the ground at a point. Regions blend by distance so the
// vale reads as one place: bamboo south-west, dunes north-west, pine north,
// cherry hills centre-south, golden fields south-east, snow north-east.
export function biomeAt(x, y) {
  if (x < 1500 && y < 1350) return 'dunes';
  if (x > 3450 && y < 1250) return 'snow';
  if (y < 1250) return 'pine';
  if (x < 1350 && y > 2050) return 'bamboo';
  if (x > 2900 && y > 2050) return 'fields';
  if (x > 1750 && x < 2950 && y > 2150) return 'cherry';
  return 'meadow';
}

const TREE_KIND = {
  bamboo: 'bamboo', dunes: 'palm', snow: 'snowpine', pine: 'pine',
  cherry: 'cherry', fields: 'oak', meadow: 'oak',
};

// Scatter scenery, keeping roads, water and the stops clear. Returns trees,
// rocks, flowers, houses and colliders in one pass.
export function buildScenery() {
  const rand = rng(20261224);
  const trees = [], rocks = [], flowers = [], houses = [], colliders = [];
  const clearOf = (x, y, pad) => {
    if (inWater(x, y)) return false;
    if (distToPolyline(x, y, ROADS) < pad) return false;
    if (distToPolyline(x, y, RIVER) < 105) return false;
    for (const s of STOPS) if (Math.hypot(x - s.x, y - s.y) < 210) return false;
    return true;
  };

  for (let i = 0; i < 1500 && trees.length < 620; i++) {
    const x = 60 + rand() * (WORLD.w - 120);
    const y = 60 + rand() * (WORLD.h - 120);
    const biome = biomeAt(x, y);
    // Forest biomes are dense; dunes and fields stay open.
    const density = { bamboo: 0.95, pine: 0.9, cherry: 0.8, snow: 0.55, meadow: 0.5, fields: 0.22, dunes: 0.16 }[biome];
    if (rand() > density) continue;
    if (!clearOf(x, y, 58)) continue;
    const kind = TREE_KIND[biome];
    const s = 0.8 + rand() * 0.7;
    trees.push({ x, y, kind, s, sway: rand() * Math.PI * 2 });
    colliders.push({ x, y: y + 6, r: 16 * s });
  }

  for (let i = 0; i < 420 && rocks.length < 150; i++) {
    const x = 60 + rand() * (WORLD.w - 120);
    const y = 60 + rand() * (WORLD.h - 120);
    if (!clearOf(x, y, 46)) continue;
    const s = 0.6 + rand() * 1.3;
    rocks.push({ x, y, s, rot: rand() * Math.PI, snow: biomeAt(x, y) === 'snow' });
    if (s > 0.9) colliders.push({ x, y, r: 22 * s });
  }

  const petal = ['#ffd6e0', '#fff3b0', '#cdb4db', '#ffffff', '#ffb4a2'];
  for (let i = 0; i < 2600 && flowers.length < 900; i++) {
    const x = 40 + rand() * (WORLD.w - 80);
    const y = 40 + rand() * (WORLD.h - 80);
    if (inWater(x, y) || biomeAt(x, y) === 'dunes' || biomeAt(x, y) === 'snow') continue;
    flowers.push({ x, y, c: petal[(rand() * petal.length) | 0], s: 2 + rand() * 3 });
  }

  // Little villages huddle near each stop: 3-5 roofed houses with lit windows.
  const roofColors = ['#c75146', '#38618c', '#2a9d8f', '#7f5539', '#9b5de5', '#e07a5f'];
  for (const stop of STOPS) {
    const n = stop.kind === 'festival' ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + rand() * 0.7;
      const rad = stop.kind === 'festival' ? 300 + rand() * 90 : 190 + rand() * 110;
      const x = stop.x + Math.cos(ang) * rad;
      const y = stop.y + Math.sin(ang) * rad * 0.78;
      if (x < 90 || y < 90 || x > WORLD.w - 90 || y > WORLD.h - 90) continue;
      if (inWater(x, y) || distToPolyline(x, y, ROADS) < 80) continue;
      const w = 74 + rand() * 42, h = 56 + rand() * 30;
      houses.push({ x, y, w, h, roof: roofColors[(rand() * roofColors.length) | 0], seed: rand() });
      colliders.push({ x, y: y + 8, r: Math.max(w, h) * 0.52 });
    }
    colliders.push({ x: stop.x, y: stop.y + 10, r: 58 });
  }

  // Fireflies / glow-orbs to collect along the way: rings around landmarks
  // plus a trail beside the roads, so exploring off-route still pays.
  const orbs = [];
  for (const stop of STOPS) {
    for (let i = 0; i < 3; i++) {
      const ang = rand() * Math.PI * 2, rad = 150 + rand() * 190;
      const x = stop.x + Math.cos(ang) * rad, y = stop.y + Math.sin(ang) * rad * 0.8;
      if (!inWater(x, y)) orbs.push({ x, y, taken: false, phase: rand() * 9 });
    }
  }
  for (let i = 0; i < ROADS.length - 1; i++) {
    const [ax, ay] = ROADS[i], [bx, by] = ROADS[i + 1];
    for (let t = 0.25; t < 1; t += 0.25) {
      const x = ax + (bx - ax) * t + (rand() - 0.5) * 220;
      const y = ay + (by - ay) * t + (rand() - 0.5) * 220;
      if (!inWater(x, y)) orbs.push({ x, y, taken: false, phase: rand() * 9 });
    }
  }

  // Villagers wander their home stop; cranes and deer graze the meadows.
  const villagers = [];
  const coats = ['#e4572e', '#2a9d8f', '#457b9d', '#e9c46a', '#9b5de5', '#ef7aa5'];
  for (const stop of STOPS) {
    for (let i = 0; i < 3; i++) {
      villagers.push({
        home: stop, x: stop.x + (rand() - 0.5) * 320, y: stop.y + 90 + (rand() - 0.5) * 200,
        tx: 0, ty: 0, wait: rand() * 4, coat: coats[(rand() * coats.length) | 0],
        skin: ['#f2c79b', '#c98d64', '#8d5a3b'][(rand() * 3) | 0], phase: rand() * 9,
      });
    }
  }
  const animals = [];
  for (let i = 0; i < 26; i++) {
    const x = 300 + rand() * (WORLD.w - 600), y = 400 + rand() * (WORLD.h - 800);
    if (inWater(x, y)) continue;
    animals.push({
      kind: biomeAt(x, y) === 'snow' ? 'fox' : (rand() < 0.5 ? 'deer' : 'crane'),
      x, y, tx: x, ty: y, wait: rand() * 5, phase: rand() * 9, flip: rand() < 0.5 ? 1 : -1,
    });
  }

  return { trees, rocks, flowers, houses, colliders, orbs, villagers, animals };
}
