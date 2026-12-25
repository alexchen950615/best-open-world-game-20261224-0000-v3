// world.js — Embervale geography: terrain heightfield, regions, roads, placements.
// Everything is deterministic (seeded) so screenshots and saves agree.

export const WORLD_R = 460;
export const LAKE = { x: 168, z: 30, r: 98, waterY: 1.15 };
export const VILLAGE = { x: -52, z: 66 };
export const LIGHTHOUSE = { x: 306, z: -58 };
export const RUINS = { x: 252, z: -252 };
export const PEAK = { x: -322, z: -292 };
export const DOCK = { x: 78, z: 44 };
export const FOREST = { x: -252, z: 150 };
export const DUNES = { x: 30, z: 348 };
export const SHRINE = { x: -52, z: 96 };

export function mulberry(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export const smooth = (t) => t * t * (3 - 2 * t);

function gauss(x, z, cx, cz, r, h) {
  const d2 = ((x - cx) ** 2 + (z - cz) ** 2) / (r * r);
  return h * Math.exp(-d2);
}

// Analytic heightfield: rolling vale, snow peak NW, lighthouse hill E,
// ruins mesa NE, dune swell S, lake bowl, flattened village terrace.
export function groundHeight(x, z) {
  let h = 4.2
    + 2.6 * Math.sin(x * 0.011 + 1.7) * Math.cos(z * 0.009 - 0.6)
    + 1.5 * Math.sin(x * 0.027 - z * 0.019)
    + 0.7 * Math.sin(x * 0.061 + z * 0.043);
  h += gauss(x, z, PEAK.x, PEAK.z, 175, 74);          // snow peak
  h += gauss(x, z, -210, -190, 150, 26);              // western shoulder
  h += gauss(x, z, LIGHTHOUSE.x, LIGHTHOUSE.z, 95, 25); // lighthouse hill
  h += gauss(x, z, RUINS.x, RUINS.z, 130, 19);        // ruins mesa
  h += gauss(x, z, DUNES.x, DUNES.z, 190, 10);        // southern dunes
  h += gauss(x, z, FOREST.x, FOREST.z, 160, 8);       // forest rise
  h += gauss(x, z, -120, 300, 140, 7);
  const dl = dist2d(x, z, LAKE.x, LAKE.z);
  const lakeT = smooth(clamp((LAKE.r + 46 - dl) / 70, 0, 1));
  h = lerp(h, -3.4, lakeT);                            // lake bowl below water
  const dv = dist2d(x, z, VILLAGE.x, VILLAGE.z);
  const vilT = smooth(clamp((118 - dv) / 55, 0, 1));
  h = lerp(h, 6.4, vilT * 0.92);                       // village terrace
  const edge = dist2d(x, z, 0, 0);
  if (edge > 400) h += (edge - 400) * 0.16;            // rim mountains
  return h;
}

export const ROADS = [
  [[VILLAGE.x, VILLAGE.z], [6, 58], [DOCK.x, DOCK.z], [128, 18], [196, -16], [262, -44], [LIGHTHOUSE.x - 8, LIGHTHOUSE.z + 6]],
  [[VILLAGE.x, VILLAGE.z], [30, -6], [118, -92], [196, -176], [RUINS.x - 14, RUINS.z + 18]],
  [[VILLAGE.x, VILLAGE.z], [-70, 150], [-58, 238], [-6, 318], [DUNES.x, DUNES.z]],
  [[VILLAGE.x, VILLAGE.z], [-140, 96], [-206, 128], [FOREST.x + 16, FOREST.z]],
  [[VILLAGE.x, VILLAGE.z], [-128, -38], [-198, -132], [-268, -224], [PEAK.x + 34, PEAK.z + 40]],
  [[VILLAGE.x, VILLAGE.z], [VILLAGE.x, SHRINE.z + 22]],
];

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return dist2d(px, pz, ax + dx * t, az + dz * t);
}
export function roadDistance(x, z) {
  let m = 1e9;
  for (const road of ROADS)
    for (let i = 0; i + 1 < road.length; i++)
      m = Math.min(m, segDist(x, z, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]));
  return m;
}

export const REGIONS = [
  { name: 'Ember Village', sub: 'home of the vale folk', x: VILLAGE.x, z: VILLAGE.z, r: 105 },
  { name: 'Mirror Lake', sub: 'still water, silver fish', x: LAKE.x, z: LAKE.z, r: 120 },
  { name: 'Beacon Hill', sub: 'the lighthouse of the vale', x: LIGHTHOUSE.x, z: LIGHTHOUSE.z, r: 85 },
  { name: 'The Ashen Ruins', sub: 'something old is waking', x: RUINS.x, z: RUINS.z, r: 110 },
  { name: 'Frostspire Peak', sub: 'snow above the clouds', x: PEAK.x, z: PEAK.z, r: 150 },
  { name: 'Whisperwood', sub: 'the wardens watch here', x: FOREST.x, z: FOREST.z, r: 140 },
  { name: 'Suncrest Dunes', sub: 'warm sand, buried gold', x: DUNES.x, z: DUNES.z, r: 130 },
  { name: 'Embervale', sub: 'the open vale', x: 0, z: 0, r: 1e9 },
];
export function regionAt(x, z) {
  for (const r of REGIONS) if (dist2d(x, z, r.x, r.z) < r.r) return r;
  return REGIONS[REGIONS.length - 1];
}

export const LANDMARKS = [
  { id: 'village', name: 'Ember Village', x: VILLAGE.x, z: VILLAGE.z, icon: '⌂' },
  { id: 'dock', name: 'Mirror Lake Dock', x: DOCK.x, z: DOCK.z, icon: '⚓' },
  { id: 'lighthouse', name: 'Beacon Lighthouse', x: LIGHTHOUSE.x, z: LIGHTHOUSE.z, icon: '✦' },
  { id: 'ruins', name: 'Ashen Ruins', x: RUINS.x, z: RUINS.z, icon: '♜' },
  { id: 'peak', name: 'Frostspire Peak', x: PEAK.x, z: PEAK.z, icon: '▲' },
  { id: 'forest', name: 'Whisperwood Heart', x: FOREST.x, z: FOREST.z, icon: '♣' },
  { id: 'dunes', name: 'Suncrest Oasis', x: DUNES.x, z: DUNES.z, icon: '☀' },
  { id: 'shrine', name: 'Wayfarer Shrine', x: SHRINE.x, z: SHRINE.z, icon: '✚' },
];

// Village buildings: [x, z, w, d, h, wall, roof, label]
export const HOUSES = [
  [-88, 34, 13, 11, 7, '#e8d9b8', '#a34a2e', 'Inn'],
  [-20, 30, 12, 10, 6.4, '#e2cfae', '#8c5a2b', 'Bakery'],
  [-92, 74, 11, 10, 6, '#dcc7a2', '#7d4a63', 'House'],
  [-14, 78, 12, 10, 6.8, '#eadbbd', '#46617d', 'Smithy'],
  [-84, 108, 10, 9, 5.6, '#e0cda8', '#a34a2e', 'House'],
  [-22, 110, 11, 9, 6, '#e8d9b8', '#5d7d3a', 'Herbalist'],
  [-52, 14, 14, 11, 8.4, '#f0e2c4', '#8c3a2b', 'Guild Hall'],
  [-118, 52, 10, 9, 5.6, '#dcc7a2', '#46617d', 'House'],
  [14, 52, 10, 9, 5.8, '#e2cfae', '#a34a2e', 'Stable'],
  [-118, 96, 10, 9, 5.4, '#eadbbd', '#7d4a63', 'House'],
  [16, 92, 10, 9, 5.6, '#e0cda8', '#5d7d3a', 'House'],
];

export function scatterPlacements() {
  const rnd = mulberry(20261225);
  const trees = [], pines = [], rocks = [], flowers = [], grass = [], cacti = [], crystals = [];
  for (let i = 0; i < 2600 && trees.length + pines.length < 440; i++) {
    const x = (rnd() * 2 - 1) * 430, z = (rnd() * 2 - 1) * 430;
    const h = groundHeight(x, z);
    if (h < 2.2 || h > 34) continue;
    if (dist2d(x, z, VILLAGE.x, VILLAGE.z) < 78) continue;
    if (dist2d(x, z, -132, 160) < 30) continue; // hero's overlook clearing
    if (dist2d(x, z, LAKE.x, LAKE.z) < LAKE.r + 12) continue;
    if (roadDistance(x, z) < 7) continue;
    const forestBoost = dist2d(x, z, FOREST.x, FOREST.z) < 170 ? 0.92 : 0.42;
    if (rnd() > forestBoost) continue;
    const pine = h > 15 || z < -120 || rnd() < 0.3;
    (pine ? pines : trees).push({ x, z, h, s: 0.8 + rnd() * 0.9, rot: rnd() * 6.28, tone: rnd() });
  }
  for (let i = 0; i < 900 && rocks.length < 130; i++) {
    const x = (rnd() * 2 - 1) * 440, z = (rnd() * 2 - 1) * 440, h = groundHeight(x, z);
    if (h < 1.6 || dist2d(x, z, VILLAGE.x, VILLAGE.z) < 60 || roadDistance(x, z) < 6) continue;
    rocks.push({ x, z, h, s: 0.5 + rnd() * 1.9, rot: rnd() * 6.28 });
  }
  for (let i = 0; i < 2400 && flowers.length < 300; i++) {
    const x = (rnd() * 2 - 1) * 400, z = (rnd() * 2 - 1) * 400, h = groundHeight(x, z);
    if (h < 2.4 || h > 22 || dist2d(x, z, LAKE.x, LAKE.z) < LAKE.r + 4) continue;
    flowers.push({ x, z, h, tone: rnd() });
  }
  for (let i = 0; i < 3200 && grass.length < 520; i++) {
    const x = (rnd() * 2 - 1) * 420, z = (rnd() * 2 - 1) * 420, h = groundHeight(x, z);
    if (h < 2.2 || h > 26 || dist2d(x, z, LAKE.x, LAKE.z) < LAKE.r + 2) continue;
    grass.push({ x, z, h, tone: rnd(), rot: rnd() * 6.28 });
  }
  for (let i = 0; i < 300 && cacti.length < 46; i++) {
    const x = DUNES.x + (rnd() * 2 - 1) * 170, z = DUNES.z + (rnd() * 2 - 1) * 110, h = groundHeight(x, z);
    if (h < 3 || roadDistance(x, z) < 8) continue;
    cacti.push({ x, z, h, s: 0.7 + rnd() * 0.8 });
  }
  for (let i = 0; i < 200 && crystals.length < 38; i++) {
    const cx = rnd() < 0.5 ? RUINS.x : PEAK.x + 60, cz = rnd() < 0.5 ? RUINS.z : PEAK.z + 70;
    const x = cx + (rnd() * 2 - 1) * 120, z = cz + (rnd() * 2 - 1) * 120;
    crystals.push({ x, z, h: groundHeight(x, z), s: 0.6 + rnd() * 1.3, tone: rnd() });
  }
  return { trees, pines, rocks, flowers, grass, cacti, crystals };
}

export const CAMPFIRES = [
  { x: -40, z: 58 }, { x: DOCK.x - 8, z: DOCK.z + 12 }, { x: FOREST.x + 20, z: FOREST.z - 6 },
  { x: 196, z: -176 }, { x: -6, z: 318 }, { x: -198, z: -132 },
];
export const CHESTS = [
  { x: LIGHTHOUSE.x - 16, z: LIGHTHOUSE.z + 20, gold: 120, item: 'Star Shard' },
  { x: RUINS.x - 34, z: RUINS.z + 30, gold: 90, item: 'Ember Ore' },
  { x: FOREST.x - 26, z: FOREST.z + 34, gold: 70, item: 'Moon Herb' },
  { x: DUNES.x + 44, z: DUNES.z - 30, gold: 110, item: 'Sun Gem' },
  { x: -196, z: -150, gold: 80, item: 'Frost Crystal' },
  { x: 236, z: 96, gold: 65, item: 'Pearl' },
];
