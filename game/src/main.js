// main.js — Embervale: a complete open-world adventure in the browser.
// Explore on foot, horseback, boat and glider; quest, fight, fish, craft,
// weather dynamic events, earn faction reputation and honours, save locally.
import { Renderer, Geo, buildTerrain, hexRgb, mixc, shade } from './render.js';
import { groundHeight, scatterPlacements, HOUSES, CAMPFIRES, CHESTS, LANDMARKS, REGIONS, regionAt,
  LAKE, VILLAGE, LIGHTHOUSE, RUINS, PEAK, DOCK, FOREST, DUNES, SHRINE, clamp, lerp, dist2d, mulberry } from './world.js';
import { drawFigure, drawHorse, drawBoat, drawDeer, drawEnemy, drawBoss } from './actors.js';
import { SoundBank } from './audio.js';

const $ = (id) => document.getElementById(id);
const C = hexRgb;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = parseInt(params.get('seed') || '1', 10);
const rnd = mulberry(SEED * 7919 + 13);
const renderer = new Renderer($('gl'));
const sound = new SoundBank();
const SAVE_KEY = 'embervale-save-v3';

// ---------------- static world geometry ----------------
function buildStaticWorld() {
  const g = new Geo(), glow = new Geo(), shadow = new Geo();
  const place = scatterPlacements();
  const blob = (x, z, r, y) => shadow.disc(r, C('#10240f'), { x: x + 1.2, y: (y ?? groundHeight(x, z)) + 0.07, z: z + 0.8 }, 0.34, 14);
  for (const t of place.trees) {
    const trunkH = 2.2 * t.s;
    g.cyl(0.32 * t.s, 0.48 * t.s, trunkH, 6, C('#6b4a2e'), { x: t.x, y: t.h - 0.2, z: t.z, ry: t.rot });
    const greens = ['#3f7d33', '#57963c', '#2f6b35', '#6fa843', '#c97b3a'];
    const col = C(greens[Math.floor(t.tone * greens.length) % greens.length]);
    g.sphere(1.85 * t.s, 7, col, { x: t.x, y: t.h + trunkH + 0.4, z: t.z, s: [1, 0.92, 1] });
    g.sphere(1.45 * t.s, 6, mixc(col, C('#a8d46b'), 0.35), { x: t.x + 1.1 * t.s, y: t.h + trunkH + 1.5, z: t.z + 0.5, s: [1, 0.9, 1] });
    blob(t.x, t.z, 2.5 * t.s, t.h);
  }
  for (const t of place.pines) {
    g.cyl(0.28 * t.s, 0.42 * t.s, 2.4 * t.s, 6, C('#5d4023'), { x: t.x, y: t.h - 0.2, z: t.z });
    const col = C(t.tone < 0.5 ? '#245c3a' : '#2f6b45');
    g.cone(2.3 * t.s, 4.6 * t.s, 8, col, { x: t.x, y: t.h + 1.6 * t.s, z: t.z, ry: t.rot });
    g.cone(1.7 * t.s, 3.8 * t.s, 8, mixc(col, C('#ffffff'), t.h > 26 ? 0.45 : 0.08), { x: t.x, y: t.h + 4.1 * t.s, z: t.z, ry: t.rot });
    g.cone(1.05 * t.s, 2.8 * t.s, 8, mixc(col, C('#ffffff'), t.h > 26 ? 0.65 : 0.14), { x: t.x, y: t.h + 6.3 * t.s, z: t.z, ry: t.rot });
    blob(t.x, t.z, 2.3 * t.s, t.h);
  }
  for (const r of place.rocks) {
    g.sphere(r.s, 7, C('#8a8478'), { x: r.x, y: r.h - r.s * 0.35, z: r.z, ry: r.rot, s: [1, 0.72, 0.85] });
    blob(r.x, r.z, r.s * 1.15, r.h);
  }
  const petal = ['#ff8fb3', '#ffd23d', '#ffffff', '#b48cff', '#ff7a5c'];
  for (const f of place.flowers) {
    g.cyl(0.03, 0.03, 0.55, 4, C('#3f7d33'), { x: f.x, y: f.h, z: f.z });
    g.sphere(0.19, 5, C(petal[Math.floor(f.tone * petal.length) % petal.length]), { x: f.x, y: f.h + 0.42, z: f.z, s: [1, 0.6, 1] });
  }
  for (const gr of place.grass) {
    const col = mixc(C('#57963c'), C('#c9d46b'), gr.tone);
    for (const a of [0, 1.57]) {
      const dx = Math.cos(gr.rot + a) * 0.42, dz = Math.sin(gr.rot + a) * 0.42;
      g.tri([gr.x - dx, gr.h, gr.z - dz], [gr.x + dx, gr.h, gr.z + dz], [gr.x, gr.h + 0.95, gr.z], col);
      g.tri([gr.x + dx, gr.h, gr.z + dz], [gr.x - dx, gr.h, gr.z - dz], [gr.x, gr.h + 0.95, gr.z], shade('#4d8f3a', 0.9));
    }
  }
  for (const c of place.cacti) {
    g.cyl(0.42 * c.s, 0.5 * c.s, 3.1 * c.s, 8, C('#3f8f57'), { x: c.x, y: c.h, z: c.z });
    g.cyl(0.3 * c.s, 0.34 * c.s, 1.5 * c.s, 7, C('#35804c'), { x: c.x + 0.75 * c.s, y: c.h + 1.5 * c.s, z: c.z });
    g.sphere(0.24 * c.s, 6, C('#ff8fb3'), { x: c.x, y: c.h + 3.15 * c.s, z: c.z });
    blob(c.x, c.z, 1.1 * c.s, c.h);
  }
  for (const c of place.crystals) {
    const col = C(c.tone < 0.5 ? '#7fd8ff' : '#c99aff');
    g.cone(0.55 * c.s, 2.6 * c.s, 6, col, { x: c.x, y: c.h - 0.2, z: c.z, rz: 0.24 });
    g.cone(0.4 * c.s, 1.8 * c.s, 6, mixc(col, C('#ffffff'), 0.35), { x: c.x + 0.7, y: c.h - 0.2, z: c.z + 0.3, rz: -0.3 });
    glow.sphere(0.3 * c.s, 6, col, { x: c.x, y: c.h + 1.1 * c.s, z: c.z });
  }
  // village houses with lit windows, chimneys, fences, market stalls, lamps
  for (const [hx, hz, w, d, h, wall, roof] of HOUSES) {
    const gy = groundHeight(hx, hz);
    g.box(w + 0.8, 0.7, d + 0.8, C('#9a8a74'), { x: hx, y: gy - 0.3, z: hz });
    g.box(w, h, d, C(wall), { x: hx, y: gy + 0.3, z: hz });
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      g.box(0.55, h, 0.55, C('#6b4a2e'), { x: hx + sx * (w / 2 - 0.2), y: gy + 0.3, z: hz + sz * (d / 2 - 0.2) });
    g.roof(w, h * 0.62, d, C(roof), { x: hx, y: gy + 0.3 + h, z: hz });
    g.box(1.1, 2.6, 1.1, C('#8a7a68'), { x: hx + w * 0.28, y: gy + h + h * 0.3, z: hz });
    g.box(1.7, 2.9, 0.24, C('#5d3a1e'), { x: hx, y: gy + 0.3, z: hz + d / 2 + 0.05 });
    for (const wx of [-w * 0.3, w * 0.3]) {
      glow.box(1.25, 1.35, 0.16, C('#ffcf7d'), { x: hx + wx, y: gy + 2.5, z: hz + d / 2 + 0.06 });
      glow.box(1.25, 1.35, 0.16, C('#ffcf7d'), { x: hx + wx, y: gy + 2.5, z: hz - d / 2 - 0.06 });
      g.box(1.45, 0.18, 0.3, C('#6b4a2e'), { x: hx + wx, y: gy + 3.9, z: hz + d / 2 + 0.08 });
    }
    blob(hx, hz, Math.max(w, d) * 0.78, gy);
  }
  // village well, stalls, fences, lamps, shrine, banners
  const wy = groundHeight(VILLAGE.x, VILLAGE.z);
  g.cyl(2.1, 2.3, 1.3, 12, C('#9a8a74'), { x: VILLAGE.x, y: wy, z: VILLAGE.z });
  g.cyl(1.8, 1.8, 0.2, 12, C('#3d7ea6'), { x: VILLAGE.x, y: wy + 1.15, z: VILLAGE.z });
  for (const sx of [-1, 1]) g.box(0.35, 3.6, 0.35, C('#6b4a2e'), { x: VILLAGE.x + sx * 2, y: wy, z: VILLAGE.z });
  g.roof(5.4, 1.7, 4.6, C('#a34a2e'), { x: VILLAGE.x, y: wy + 3.6, z: VILLAGE.z });
  const stallCols = ['#c9453d', '#3d7ea6', '#e0a83d', '#5d9c59'];
  [[-34, 44], [-70, 44], [-34, 88], [-72, 90]].forEach(([sx, sz], i) => {
    const sy = groundHeight(sx, sz);
    g.box(5.4, 1.15, 2.6, C('#8a6238'), { x: sx, y: sy + 0.5, z: sz });
    for (const px of [-2.5, 2.5]) for (const pz of [-1.2, 1.2])
      g.box(0.28, 3.4, 0.28, C('#6b4a2e'), { x: sx + px, y: sy, z: sz + pz });
    for (let sIdx = 0; sIdx < 6; sIdx++)
      g.box(1.05, 0.16, 3.6, C(sIdx % 2 ? '#f3e5c3' : stallCols[i]), { x: sx - 2.6 + sIdx * 1.05, y: sy + 3.45, z: sz, rz: 0.1 });
    for (let cr = 0; cr < 4; cr++)
      g.sphere(0.42, 7, C(['#e0483d', '#f2a03d', '#7dbb4a', '#8c5aa8'][cr]), { x: sx - 1.8 + cr * 1.2, y: sy + 1.65, z: sz });
    blob(sx, sz, 3.6, sy);
  });
  for (let i = 0; i < 12; i++) {
    const a = (i / 26) * Math.PI * 2, lx = VILLAGE.x + Math.cos(a) * 44, lz = VILLAGE.z + Math.sin(a) * 40;
    if (i % 3 === 0) {
      const ly = groundHeight(lx, lz);
      g.cyl(0.14, 0.18, 4.4, 6, C('#3c3430'), { x: lx, y: ly, z: lz });
      glow.sphere(0.52, 8, C('#ffd98c'), { x: lx, y: ly + 4.35, z: lz });
      g.cone(0.85, 0.8, 8, C('#3c3430'), { x: lx, y: ly + 4.85, z: lz });
    }
  }
  for (const [fx, fz, ry] of [[-100, 130, 0], [2, 130, 0], [-124, 66, 1.57], [22, 66, 1.57]]) {
    for (let i = 0; i < 9; i++) {
      const px = fx + Math.cos(ry) * i * 3.4, pz = fz - Math.sin(ry) * i * 3.4;
      g.box(0.3, 1.5, 0.3, C('#8a6238'), { x: px, y: groundHeight(px, pz), z: pz });
      if (i < 8) g.box(3.5, 0.22, 0.16, C('#a97a45'),
        { x: px + Math.cos(ry) * 1.7, y: groundHeight(px, pz) + 0.95, z: pz - Math.sin(ry) * 1.7, ry });
    }
  }
  // shrine: stone arch + glowing crystal (respawn point)
  const sy = groundHeight(SHRINE.x, SHRINE.z);
  for (const sx of [-1, 1]) g.box(1.1, 6.4, 1.1, C('#b8ac96'), { x: SHRINE.x + sx * 3, y: sy, z: SHRINE.z });
  g.box(8.2, 1.2, 1.5, C('#b8ac96'), { x: SHRINE.x, y: sy + 6.4, z: SHRINE.z });
  g.cone(0.9, 3.4, 6, C('#7fd8ff'), { x: SHRINE.x, y: sy + 0.6, z: SHRINE.z });
  glow.sphere(0.85, 9, C('#aee9ff'), { x: SHRINE.x, y: sy + 2.4, z: SHRINE.z });
  g.cyl(5.4, 5.9, 0.5, 18, C('#cabd9f'), { x: SHRINE.x, y: sy - 0.1, z: SHRINE.z });
  // lighthouse: striped tower, gallery, lamp room, keeper cottage
  const ly = groundHeight(LIGHTHOUSE.x, LIGHTHOUSE.z);
  for (let i = 0; i < 7; i++)
    g.cyl(3.4 - i * 0.22, 3.65 - i * 0.22, 4.6, 14, C(i % 2 ? '#c9453d' : '#f6efe0'),
      { x: LIGHTHOUSE.x, y: ly + i * 4.6, z: LIGHTHOUSE.z });
  g.cyl(3.3, 3.3, 0.7, 14, C('#3c3430'), { x: LIGHTHOUSE.x, y: ly + 32.2, z: LIGHTHOUSE.z });
  glow.cyl(1.9, 1.9, 3.1, 12, C('#ffe9a8'), { x: LIGHTHOUSE.x, y: ly + 32.9, z: LIGHTHOUSE.z });
  g.cone(2.9, 3.6, 12, C('#8c3a2b'), { x: LIGHTHOUSE.x, y: ly + 36, z: LIGHTHOUSE.z });
  g.box(2, 3.6, 0.3, C('#5d3a1e'), { x: LIGHTHOUSE.x, y: ly, z: LIGHTHOUSE.z + 3.75 });
  const cy = groundHeight(LIGHTHOUSE.x - 17, LIGHTHOUSE.z + 12);
  g.box(10, 5.6, 8.5, C('#eadbbd'), { x: LIGHTHOUSE.x - 17, y: cy, z: LIGHTHOUSE.z + 12 });
  g.roof(10, 3.4, 8.5, C('#46617d'), { x: LIGHTHOUSE.x - 17, y: cy + 5.6, z: LIGHTHOUSE.z + 12 });
  glow.box(1.3, 1.4, 0.16, C('#ffcf7d'), { x: LIGHTHOUSE.x - 19, y: cy + 2.4, z: LIGHTHOUSE.z + 16.3 });
  blob(LIGHTHOUSE.x, LIGHTHOUSE.z, 7, ly);
  // ashen ruins: broken colonnade, altar, fallen statue, braziers
  const ry0 = groundHeight(RUINS.x, RUINS.z);
  g.cyl(26, 29, 1.1, 22, C('#978a72'), { x: RUINS.x, y: ry0 - 0.4, z: RUINS.z });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, px = RUINS.x + Math.cos(a) * 24, pz = RUINS.z + Math.sin(a) * 24;
    const broken = i % 3 === 0, ph = broken ? 4.5 : 11 + (i % 4);
    g.cyl(1.5, 1.8, ph, 10, C('#b0a48c'), { x: px, y: groundHeight(px, pz), z: pz });
    if (!broken) g.box(4.2, 1, 4.2, C('#9a8f76'), { x: px, y: groundHeight(px, pz) + ph, z: pz, ry: a });
    else g.cyl(1.4, 1.6, 5.5, 9, C('#a39880'), { x: px + 4.5, y: groundHeight(px + 4.5, pz) + 0.8, z: pz, rz: 1.45 });
  }
  g.box(9, 1.6, 5, C('#7d7260'), { x: RUINS.x, y: ry0 + 0.7, z: RUINS.z });
  g.box(3.2, 2.6, 3.2, C('#8f8574'), { x: RUINS.x, y: ry0 + 2.3, z: RUINS.z, ry: 0.6 });
  glow.sphere(1.05, 10, C('#ff8c3d'), { x: RUINS.x, y: ry0 + 5.6, z: RUINS.z });
  for (const [bx, bz] of [[-13, 13], [13, 13], [-13, -13], [13, -13]]) {
    const by = groundHeight(RUINS.x + bx, RUINS.z + bz);
    g.cyl(0.5, 0.9, 2.6, 8, C('#4c423c'), { x: RUINS.x + bx, y: by, z: RUINS.z + bz });
    glow.cone(1.15, 2.3, 8, C('#ff9c46'), { x: RUINS.x + bx, y: by + 2.6, z: RUINS.z + bz });
  }
  // dock, bridge planks, watchtower, windmill, oasis palms, peak cairn
  for (let i = 0; i < 9; i++) {
    const px = DOCK.x + i * 3.1, pz = DOCK.z - i * 0.7;
    g.box(3.3, 0.4, 4.6, C('#8a6238'), { x: px, y: LAKE.waterY + 0.75, z: pz, ry: 0.22 });
    for (const sz of [-1.9, 1.9]) g.cyl(0.24, 0.28, 2.6, 6, C('#6b4a2e'), { x: px, y: LAKE.waterY - 1.4, z: pz + sz });
  }
  const ty = groundHeight(-206, -128);
  for (const [ox, oz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]])
    g.box(0.7, 15, 0.7, C('#6b4a2e'), { x: -206 + ox, y: ty, z: -128 + oz });
  g.box(9.5, 0.7, 9.5, C('#8a6238'), { x: -206, y: ty + 15, z: -128 });
  g.roof(9.5, 4.2, 9.5, C('#7d4a2b'), { x: -206, y: ty + 18.6, z: -128 });
  glow.sphere(0.6, 8, C('#ffd98c'), { x: -206, y: ty + 16.9, z: -128 });
  const my = groundHeight(36, 150);
  g.cyl(3.4, 4.6, 17, 12, C('#eadbbd'), { x: 36, y: my, z: 150 });
  g.cone(4.6, 4.6, 12, C('#a34a2e'), { x: 36, y: my + 17, z: 150 });
  glow.box(1.2, 1.4, 0.16, C('#ffcf7d'), { x: 36, y: my + 4, z: 154.2 });
  blob(36, 150, 6.5, my);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.9, px = DUNES.x + Math.cos(a) * 20, pz = DUNES.z + Math.sin(a) * 15;
    const py = groundHeight(px, pz);
    g.cyl(0.3, 0.45, 7.5, 7, C('#8a6238'), { x: px, y: py, z: pz, rz: Math.cos(a) * 0.16 });
    for (let f = 0; f < 6; f++) {
      const fa = (f / 6) * Math.PI * 2;
      g.box(4.6, 0.14, 1.1, C('#4d9c59'), { x: px + Math.cos(fa) * 2.1, y: py + 7.6, z: pz + Math.sin(fa) * 2.1, ry: -fa, rz: 0.42 });
    }
  }
  const oy = groundHeight(DUNES.x, DUNES.z);
  g.disc(15, C('#4fa8c9'), { x: DUNES.x, y: oy + 0.32, z: DUNES.z }, 0.88, 26);
  const py2 = groundHeight(PEAK.x + 26, PEAK.z + 34);
  g.cone(2.6, 5.5, 8, C('#9a8f80'), { x: PEAK.x + 26, y: py2, z: PEAK.z + 34 });
  g.box(0.24, 4.6, 0.24, C('#6b4a2e'), { x: PEAK.x + 26, y: py2 + 4.6, z: PEAK.z + 34 });
  g.box(2.6, 1.5, 0.08, C('#c9453d'), { x: PEAK.x + 27.4, y: py2 + 7.6, z: PEAK.z + 34 });
  // whisperwood heart tree
  const hy = groundHeight(FOREST.x, FOREST.z);
  g.cyl(2.6, 4.2, 15, 10, C('#5d4023'), { x: FOREST.x, y: hy, z: FOREST.z });
  g.sphere(10.5, 11, C('#2f7d45'), { x: FOREST.x, y: hy + 15.5, z: FOREST.z, s: [1, 0.82, 1] });
  g.sphere(7, 10, C('#57963c'), { x: FOREST.x + 7, y: hy + 19, z: FOREST.z + 3, s: [1, 0.85, 1] });
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785, lx = FOREST.x + Math.cos(a) * 9.5, lz = FOREST.z + Math.sin(a) * 9.5;
    glow.sphere(0.55, 7, C('#aee9a8'), { x: lx, y: hy + 11 + Math.sin(i * 2.2) * 1.6, z: lz });
  }
  blob(FOREST.x, FOREST.z, 12, hy);
  // campfire rings + logs (flames are dynamic)
  for (const f of CAMPFIRES) {
    const fy = groundHeight(f.x, f.z);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      g.sphere(0.55, 6, C('#8a8478'), { x: f.x + Math.cos(a) * 1.7, y: fy + 0.1, z: f.z + Math.sin(a) * 1.7, s: [1, 0.7, 1] });
    }
    for (let i = 0; i < 3; i++)
      g.cyl(0.24, 0.28, 2.4, 6, C('#5d3a1e'), { x: f.x, y: fy + 0.15, z: f.z, rz: 1.35, ry: i * 1.05 });
    g.box(3.4, 0.5, 0.8, C('#7d5230'), { x: f.x + 3.1, y: fy + 0.2, z: f.z + 1.4, ry: 0.5 });
  }
  // split static geometry into 160-pace chunks; the renderer culls far ones
  const splitChunks = (geo, transparent, emissive) => {
    const buckets = new Map();
    for (let i = 0; i < geo.v.length; i += 30) {
      const cx = (geo.v[i] + geo.v[i + 10] + geo.v[i + 20]) / 3;
      const cz = (geo.v[i + 2] + geo.v[i + 12] + geo.v[i + 22]) / 3;
      const key = Math.floor(cx / 160) + ',' + Math.floor(cz / 160);
      if (!buckets.has(key)) buckets.set(key, { geo: new Geo(), cx: Math.floor(cx / 160) * 160 + 80, cz: Math.floor(cz / 160) * 160 + 80 });
      const b = buckets.get(key).geo;
      for (let k = 0; k < 30; k++) b.v.push(geo.v[i + k]);
    }
    for (const b of buckets.values()) renderer.addStatic(b.geo, transparent, emissive, [b.cx, b.cz]);
  };
  splitChunks(buildTerrain(), false, 0);
  splitChunks(g, false, 0);
  renderer.addStatic(glow, false, 0.85);
  splitChunks(shadow, true, 0);
}
buildStaticWorld();

// ---------------- game state ----------------
const QUESTS = [
  { title: 'The Elder\'s Request', text: 'Speak with Elder Maren by the village well.', x: VILLAGE.x + 6, z: VILLAGE.z + 4, kind: 'talk', npc: 'maren' },
  { title: 'Silver for Supper', text: 'Catch 2 fish at the Mirror Lake dock (F to cast, F in the green).', x: DOCK.x + 16, z: DOCK.z - 4, kind: 'fish', need: 2 },
  { title: 'Wolves on the Road', text: 'Drive off 3 wolves prowling the lake road.', x: 128, z: -30, kind: 'kill', foe: 'wolf', need: 3 },
  { title: 'The Beacon Keeper', text: 'Climb Beacon Hill and hear Keeper Tomas out.', x: LIGHTHOUSE.x - 10, z: LIGHTHOUSE.z + 10, kind: 'talk', npc: 'tomas' },
  { title: 'Embers of the Ruins', text: 'Defeat 4 guardians in the Ashen Ruins.', x: RUINS.x, z: RUINS.z, kind: 'kill', need: 4 },
  { title: 'The Ashen Colossus', text: 'Face the Colossus at the ruins altar. End the waking.', x: RUINS.x, z: RUINS.z - 6, kind: 'boss' },
  { title: 'Vale at Peace', text: 'Embervale is safe. Roam, fish, craft — the vale is yours.', x: VILLAGE.x, z: VILLAGE.z, kind: 'done' },
];
const RECIPES = [
  { name: 'Ember Potion', desc: 'Restores 70 HP (hotbar 1)', cost: { herb: 2 }, give: 'potion' },
  { name: 'Trail Rations', desc: 'Restores 45 HP + stamina (hotbar 2)', cost: { fish: 1, herb: 1 }, give: 'food' },
  { name: 'Bundle of Arrows', desc: '+12 arrows for the bow (L)', cost: { wood: 2 }, give: 'arrows' },
  { name: 'Emberblade Edge', desc: 'Sword damage +6, permanently', cost: { ore: 3 }, give: 'swordUp', max: 4 },
  { name: 'Warden Cloak', desc: 'Max HP +25, permanently', cost: { herb: 3, ore: 1 }, give: 'cloakUp', max: 3 },
  { name: 'Star Lantern', desc: 'A brighter light at night (hotbar 3)', cost: { shard: 1, wood: 1 }, give: 'lantern', max: 1 },
];
const HONOURS = [
  ['firstSteps', 'First Steps', 'Leave the village and discover a new region'],
  ['angler', 'Silver Angler', 'Catch 5 fish'],
  ['rider', 'Vale Rider', 'Ride your horse 600 paces'],
  ['sailor', 'Lake Sailor', 'Sail the boat across Mirror Lake'],
  ['glider', 'Sky Dancer', 'Glide for 6 seconds in one flight'],
  ['crafter', 'Ember Crafter', 'Craft 5 items'],
  ['slayer', 'Guardian Slayer', 'Defeat 25 foes'],
  ['stargazer', 'Stargazer', 'Collect 3 meteor shards'],
  ['defender', 'Village Defender', 'Repel a raider invasion'],
  ['explorer', 'Vale Explorer', 'Discover all 7 regions'],
  ['colossus', 'Colossus Bane', 'Defeat the Ashen Colossus'],
  ['rich', 'Vale Magnate', 'Hold 600 gold'],
];
const FISH = ['Silver Minnow', 'Mirror Carp', 'Golden Perch', 'Moon Trout', 'Ember Koi'];

function freshState() {
  return {
    mode: 'title', time: 0, dayT: 0.36, weather: 'clear', weatherT: 90,
    px: -96, pz: 128, py: 0, vy: 0, ry: 2.55, walk: 0, moving: false, grounded: true,
    hp: 120, maxHp: 120, mp: 60, maxMp: 60, stamina: 100, level: 1, xp: 0, xpNext: 80, gold: 40,
    swordDmg: 16, arrows: 24, potions: 3, food: 2, lantern: false, torchOn: false,
    mats: { herb: 2, wood: 2, ore: 0, fish: 0, shard: 0 },
    quest: 0, questCount: 0, kills: 0, fishCaught: 0, crafted: 0, rideDist: 0,
    discovered: ['Ember Village'], chestsOpened: [], honours: [],
    rep: { Village: 0, Wardens: 0, Guild: 0 },
    mount: 'foot', horseX: -88, horseZ: 122, horseRy: 2.4, boatX: DOCK.x + 22, boatZ: DOCK.z - 14, boatRy: 1.2,
    camYaw: 2.55, camPitch: 0.34, camDist: 17, attackT: 0, attackCd: 0, combo: 0, hurtT: 0, dodgeT: 0,
    glideT: 0, region: 'Ember Village', event: null, eventT: 55, bossDown: false,
    photo: false, photoFilter: 0, saveT: 0, fishState: null, dialogue: null,
  };
}
let S = freshState();
S.py = groundHeight(S.px, S.pz);

const NPCS = [
  { id: 'maren', name: 'Elder Maren', tunic: '#7d4a63', hair: '#d9d3c3', hat: '#5d3a4a', staff: true,
    home: [VILLAGE.x + 6, VILLAGE.z + 4], work: [VILLAGE.x - 14, VILLAGE.z - 8], seed: 1 },
  { id: 'bram', name: 'Bram the Smith', tunic: '#6b4a2e', hair: '#2c1c10', home: [-14, 86], work: [-8, 72], seed: 2 },
  { id: 'lila', name: 'Lila the Herbalist', tunic: '#5d9c59', hair: '#8c4a2b', hat: '#3f7d33', home: [-22, 118], work: [-38, 96], seed: 3 },
  { id: 'tomas', name: 'Keeper Tomas', tunic: '#46617d', hair: '#b8ac96', home: [LIGHTHOUSE.x - 12, LIGHTHOUSE.z + 16], work: [LIGHTHOUSE.x - 4, LIGHTHOUSE.z + 6], seed: 4 },
  { id: 'wren', name: 'Wren of the Wardens', tunic: '#2f6b45', hair: '#3a2415', hat: '#245c3a', cloak: '#245c3a', home: [FOREST.x + 14, FOREST.z + 8], work: [FOREST.x - 18, FOREST.z - 14], seed: 5 },
  { id: 'pip', name: 'Pip the Fisher', tunic: '#3d7ea6', hair: '#c97b3a', hat: '#e0a83d', home: [DOCK.x - 6, DOCK.z + 14], work: [DOCK.x + 12, DOCK.z - 2], seed: 6 },
  { id: 'sable', name: 'Sable, Guild Factor', tunic: '#4a3a6b', hair: '#14100c', cloak: '#33254a', home: [-46, 24], work: [-34, 44], seed: 7 },
  { id: 'odo', name: 'Odo the Baker', tunic: '#e8d9b8', hair: '#6b4a2e', home: [-20, 38], work: [-30, 50], seed: 8 },
];
for (const n of NPCS) { n.x = n.home[0]; n.z = n.home[1]; n.ry = rnd() * 6.28; n.walk = 0; n.moving = false; n.target = null; }

const ENEMY_TYPES = {
  slime: { hp: 34, dmg: 7, speed: 3.4, xp: 14, gold: 6, scale: 1, aggro: 26 },
  wolf: { hp: 52, dmg: 11, speed: 7.2, xp: 22, gold: 9, scale: 1, aggro: 38 },
  skeleton: { hp: 78, dmg: 15, speed: 4.6, xp: 34, gold: 18, scale: 1.02, aggro: 40 },
  bandit: { hp: 88, dmg: 16, speed: 5.6, xp: 40, gold: 30, scale: 1, aggro: 44 },
  golem: { hp: 190, dmg: 24, speed: 3.1, xp: 80, gold: 55, scale: 1.05, aggro: 42 },
};
let enemies = [], projectiles = [], particles = [], pickups = [], wildlife = [], clouds = [];
function spawnEnemy(kind, x, z, opts = {}) {
  const t = ENEMY_TYPES[kind];
  const e = { kind, x, z, y: groundHeight(x, z), ry: rnd() * 6.28, hp: t.hp * (opts.hpMul || 1),
    maxHp: t.hp * (opts.hpMul || 1), dmg: t.dmg, speed: t.speed, xp: t.xp, gold: t.gold,
    scale: t.scale, aggro: t.aggro, homeX: x, homeZ: z, walk: rnd() * 6, moving: false,
    attackCd: 0, attackAnim: 0, flash: 0, seed: rnd() * 10, dead: false, event: !!opts.event, boss: false };
  enemies.push(e); return e;
}
function spawnBoss() {
  const e = { kind: 'boss', x: RUINS.x, z: RUINS.z - 16, y: groundHeight(RUINS.x, RUINS.z - 16),
    ry: Math.PI, hp: 980, maxHp: 980, dmg: 30, speed: 3.6, xp: 500, gold: 400, scale: 2.05,
    aggro: 95, homeX: RUINS.x, homeZ: RUINS.z - 16, walk: 0, moving: false, attackCd: 0,
    attackAnim: 0, flash: 0, seed: 3, dead: false, boss: true, phase: 1, breathCd: 4 };
  enemies.push(e); return e;
}
function populateWorld() {
  enemies = enemies.filter((e) => e.boss);
  const spots = [
    ['slime', 40, 110], ['slime', -150, 40], ['slime', 90, 190], ['slime', -60, 230], ['slime', 240, 140],
    ['wolf', 128, -30], ['wolf', 150, -52], ['wolf', 104, -14], ['wolf', -190, 210], ['wolf', -230, 90],
    ['wolf', 60, 300], ['skeleton', RUINS.x - 20, RUINS.z + 16], ['skeleton', RUINS.x + 18, RUINS.z + 10],
    ['skeleton', -206, -112], ['skeleton', 286, -120], ['bandit', -6, 318], ['bandit', 58, 330],
    ['bandit', 196, -176], ['bandit', -140, -60], ['golem', RUINS.x + 6, RUINS.z + 30],
    ['golem', -268, -196], ['golem', 322, 60],
  ];
  for (const [k, x, z] of spots) spawnEnemy(k, x, z);
  wildlife = [];
  for (let i = 0; i < 14; i++) {
    const x = -260 + rnd() * 420, z = -160 + rnd() * 380;
    if (groundHeight(x, z) < 3) continue;
    wildlife.push({ kind: 'deer', x, z, ry: rnd() * 6.28, walk: 0, moving: false, t: rnd() * 4, tx: x, tz: z });
  }
  for (let i = 0; i < 22; i++)
    wildlife.push({ kind: 'bird', x: (rnd() - 0.5) * 600, y: 46 + rnd() * 30, z: (rnd() - 0.5) * 600,
      ry: rnd() * 6.28, speed: 9 + rnd() * 7, flap: rnd() * 6 });
  clouds = [];
  for (let i = 0; i < 12; i++)
    clouds.push({ x: (rnd() - 0.5) * 900, y: 105 + rnd() * 45, z: (rnd() - 0.5) * 900, s: 16 + rnd() * 26, v: 1.2 + rnd() * 1.6 });
  pickups = [];
  const herbSpots = [[-38, 96], [-160, 120], [70, 96], [FOREST.x + 30, FOREST.z - 20], [-90, 200], [150, 150]];
  for (const [x, z] of herbSpots) pickups.push({ kind: 'herb', x, z, taken: false, label: 'Moon Herb' });
  const oreSpots = [[RUINS.x - 40, RUINS.z + 40], [-240, -170], [300, -110], [DUNES.x - 60, DUNES.z - 40]];
  for (const [x, z] of oreSpots) pickups.push({ kind: 'ore', x, z, taken: false, label: 'Ember Ore' });
  const woodSpots = [[-120, 150], [FOREST.x - 40, FOREST.z + 30], [60, 210], [-190, -40]];
  for (const [x, z] of woodSpots) pickups.push({ kind: 'wood', x, z, taken: false, label: 'Fallen Timber' });
}
populateWorld();
let boss = null;

// ---------------- input ----------------
const keys = {};
let dragCam = null, touchVec = { x: 0, y: 0 };
addEventListener('keydown', (ev) => {
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(ev.code)) ev.preventDefault();
  if (ev.repeat) return;
  keys[ev.code] = true;
  onKeyPress(ev.code);
});
addEventListener('keyup', (ev) => { keys[ev.code] = false; });
const canvas = $('gl');
canvas.addEventListener('pointerdown', (ev) => { dragCam = { x: ev.clientX, y: ev.clientY, moved: 0 }; });
addEventListener('pointermove', (ev) => {
  if (!dragCam || S.mode !== 'play') return;
  const dx = ev.clientX - dragCam.x, dy = ev.clientY - dragCam.y;
  dragCam.moved += Math.abs(dx) + Math.abs(dy);
  S.camYaw -= dx * 0.005; S.camPitch = clamp(S.camPitch + dy * 0.004, 0.05, 1.25);
  dragCam.x = ev.clientX; dragCam.y = ev.clientY;
});
addEventListener('pointerup', (ev) => {
  if (dragCam && dragCam.moved < 6 && S.mode === 'play' && ev.target === canvas) swordAttack();
  dragCam = null;
});
addEventListener('wheel', (ev) => { S.camDist = clamp(S.camDist + Math.sign(ev.deltaY) * 2, 8, 34); });
document.querySelectorAll('.tbtn[data-k]').forEach((b) => {
  b.addEventListener('pointerdown', (ev) => {
    ev.preventDefault(); sound.ensure();
    const k = b.dataset.k;
    if (k === 'atk') swordAttack(); else if (k === 'use') interact();
    else if (k === 'jump') jump(); else if (k === 'magic') castFireball();
  });
});
const stick = $('stick');
stick.addEventListener('pointermove', (ev) => {
  const r = stick.getBoundingClientRect();
  touchVec.x = clamp((ev.clientX - r.left - 52) / 44, -1, 1);
  touchVec.y = clamp((ev.clientY - r.top - 52) / 44, -1, 1);
  $('stickKnob').style.left = (32 + touchVec.x * 30) + 'px';
  $('stickKnob').style.top = (32 + touchVec.y * 30) + 'px';
});
stick.addEventListener('pointerup', () => { touchVec = { x: 0, y: 0 }; $('stickKnob').style.left = '32px'; $('stickKnob').style.top = '32px'; });

function onKeyPress(code) {
  sound.ensure();
  if (S.mode === 'title') { if (code === 'Enter' || code === 'Space') startGame(false); return; }
  if (code === 'Escape') {
    if (S.photo) { S.photo = false; $('hud').style.display = ''; toast('Photo mode off'); return; }
    if (openOverlay) { closeOverlays(); S.mode = 'play'; return; }
    if (S.mode === 'play') { S.mode = 'pause'; showOverlay('pause'); refreshPause(); }
    else if (S.mode === 'pause') { S.mode = 'play'; closeOverlays(); }
    return;
  }
  if (S.mode !== 'play') return;
  if (code === 'KeyE') interact();
  else if (code === 'KeyJ') swordAttack();
  else if (code === 'KeyK') castFireball();
  else if (code === 'KeyL') shootBow();
  else if (code === 'Space') jump();
  else if (code === 'KeyF') fishingAction();
  else if (code === 'KeyM') { showOverlay('mapOverlay'); drawBigMap(); }
  else if (code === 'Tab' || code === 'KeyI') { showOverlay('journal'); refreshJournal(); }
  else if (code === 'KeyC') tryCraftMenu();
  else if (code === 'KeyP') togglePhoto();
  else if (code === 'KeyH' && S.photo) $('hud').style.display = $('hud').style.display === 'none' ? '' : 'none';
  else if (code === 'Enter' && S.photo) savePhoto();
  else if (code === 'Digit1') useHotbar(0);
  else if (code === 'Digit2') useHotbar(1);
  else if (code === 'Digit3') useHotbar(2);
  else if (code === 'Digit4') useHotbar(3);
  else if (code === 'Digit5') useHotbar(4);
  else if (code === 'ControlLeft' || code === 'ControlRight') dodge();
}
let openOverlay = null;
function showOverlay(id) {
  closeOverlays();
  $(id).style.display = 'flex'; openOverlay = id;
  if (S.mode === 'play') S.mode = 'overlay';
}
function closeOverlays() {
  for (const id of ['title', 'help', 'pause', 'death', 'mapOverlay', 'journal', 'craft'])
    $(id).style.display = 'none';
  openOverlay = null;
}

// ---------------- feedback helpers ----------------
let toastTimer = 0;
function toast(msg, secs = 3.2) {
  const el = $('toast'); el.textContent = msg; el.style.opacity = 1;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.style.opacity = 0; }, secs * 1000);
}
function burst(x, y, z, col, n = 16, speed = 6, life = 0.8, size = 0.22, grav = -9) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.28, v = speed * (0.35 + rnd() * 0.85);
    particles.push({ x, y, z, vx: Math.cos(a) * v, vy: rnd() * speed * 0.9 + 2, vz: Math.sin(a) * v,
      life: life * (0.6 + rnd() * 0.8), maxLife: life, col, size: size * (0.7 + rnd() * 0.8), grav });
  }
}
function gainXp(n) {
  S.xp += n;
  while (S.xp >= S.xpNext) {
    S.xp -= S.xpNext; S.level++; S.xpNext = Math.floor(S.xpNext * 1.45);
    S.maxHp += 14; S.maxMp += 8; S.hp = S.maxHp; S.mp = S.maxMp; S.swordDmg += 2;
    sound.levelup(); toast('Level ' + S.level + '! The vale grows brighter around you.', 4);
    burst(S.px, S.py + 2, S.pz, '#ffd23d', 42, 7, 1.2, 0.26, -3);
  }
}
function gainGold(n) { S.gold += n; if (S.gold >= 600) award('rich'); }
function award(id) {
  if (S.honours.includes(id)) return;
  S.honours.push(id);
  const h = HONOURS.find((x) => x[0] === id);
  if (h) { toast('Honour earned: ' + h[1], 4); sound.quest(); }
}
function addRep(faction, n) {
  S.rep[faction] += n;
  toast(faction + ' reputation ' + (n > 0 ? '+' : '') + n + ' (now ' + S.rep[faction] + ')');
}
function currentQuest() { return QUESTS[Math.min(S.quest, QUESTS.length - 1)]; }
function advanceQuest() {
  S.quest++; S.questCount = 0;
  const q = currentQuest();
  sound.quest(); toast('Quest complete! New: ' + q.title, 4.5);
  gainXp(60); gainGold(35);
  if (q.kind === 'boss' && !boss) { boss = spawnBoss(); sound.roar(); toast('The Ashen Colossus stirs at the altar!', 5); }
  saveGame();
}

// ---------------- combat ----------------
function swordAttack() {
  if (S.mode !== 'play' || S.attackCd > 0 || S.mount !== 'foot') return;
  S.attackCd = 0.42; S.attackT = 0.34; S.combo = (S.combo + 1) % 3;
  sound.swing();
  const reach = 4.6, dmg = S.swordDmg * (S.combo === 2 ? 1.55 : 1);
  let hitAny = false;
  for (const e of enemies) {
    if (e.dead) continue;
    const d = dist2d(S.px, S.pz, e.x, e.z), rr = reach + (e.boss ? 3.4 : e.kind === 'golem' ? 1.6 : 0.6);
    if (d > rr) continue;
    const ang = Math.atan2(e.x - S.px, e.z - S.pz);
    let diff = Math.abs(((ang - S.ry) % 6.283 + 9.425) % 6.283 - 3.142);
    if (diff > 1.5) continue;
    damageEnemy(e, dmg * (0.9 + rnd() * 0.25), ang);
    hitAny = true;
  }
  if (hitAny) sound.hit();
}
function damageEnemy(e, dmg, ang) {
  e.hp -= dmg; e.flash = 0.16; e.aggroed = true;
  const kb = e.boss ? 0.4 : e.kind === 'golem' ? 1.2 : 3.2;
  if (ang !== undefined) { e.x += Math.sin(ang) * kb * 0.35; e.z += Math.cos(ang) * kb * 0.35; }
  burst(e.x, e.y + 1.8 * (e.scale || 1), e.z, e.kind === 'slime' ? '#58c96b' : '#ffb84d', 10, 5, 0.55, 0.2);
  if (e.boss && e.hp < e.maxHp * 0.5 && e.phase === 1) {
    e.phase = 2; e.speed = 4.6; sound.roar();
    toast('The Colossus cracks open — ember wings flare!', 4);
    burst(e.x, e.y + 6, e.z, '#ff7a3d', 70, 11, 1.3, 0.34, -4);
    for (let i = 0; i < 3; i++) spawnEnemy('skeleton', e.x + (rnd() - 0.5) * 26, e.z + 14 + rnd() * 10);
  }
  if (e.hp <= 0 && !e.dead) killEnemy(e);
}
function killEnemy(e) {
  e.dead = true; S.kills++;
  burst(e.x, e.y + 1.6, e.z, '#ffd23d', e.boss ? 120 : 26, e.boss ? 13 : 7, 1.1, 0.3, -5);
  gainXp(e.xp); gainGold(e.gold); sound.coin();
  toast('Defeated! +' + e.xp + ' XP · +' + e.gold + ' gold');
  if (e.kind === 'slime' && rnd() < 0.6) { S.mats.herb++; toast('Found a Moon Herb'); }
  if ((e.kind === 'golem' || e.kind === 'skeleton') && rnd() < 0.7) { S.mats.ore++; toast('Found Ember Ore'); }
  if (S.kills >= 25) award('slayer');
  const q = currentQuest();
  if (q.kind === 'kill' && (!q.foe || q.foe === e.kind)) {
    S.questCount++;
    if (S.questCount >= q.need) advanceQuest();
    else toast(q.title + ': ' + S.questCount + ' / ' + q.need);
  }
  if (e.boss) {
    S.bossDown = true; boss = null; award('colossus'); addRep('Village', 10); addRep('Guild', 10);
    if (currentQuest().kind === 'boss') advanceQuest();
    toast('THE ASHEN COLOSSUS FALLS. Embervale is free!', 7);
  }
  if (e.event && S.event && S.event.kind === 'invasion') {
    S.event.left--;
    if (S.event.left <= 0) {
      toast('The raiders are routed! The village cheers!', 5);
      gainGold(120); gainXp(90); addRep('Village', 6); award('defender'); S.event = null;
    }
  }
}
function castFireball() {
  if (S.mode !== 'play' || S.mp < 12 || S.attackCd > 0) { if (S.mp < 12) toast('Not enough mana'); return; }
  S.mp -= 12; S.attackCd = 0.5; S.attackT = 0.3; sound.fire();
  projectiles.push({ kind: 'fire', x: S.px + Math.sin(S.ry) * 1.2, y: S.py + 2.3, z: S.pz + Math.cos(S.ry) * 1.2,
    vx: Math.sin(S.ry) * 42, vy: 1.5, vz: Math.cos(S.ry) * 42, life: 2.2, dmg: 26 + S.level * 2 });
}
function shootBow() {
  if (S.mode !== 'play' || S.attackCd > 0) return;
  if (S.arrows <= 0) { toast('No arrows — craft more at a campfire (C)'); return; }
  S.arrows--; S.attackCd = 0.55; S.attackT = 0.3; sound.bow();
  projectiles.push({ kind: 'arrow', x: S.px + Math.sin(S.ry) * 1.2, y: S.py + 2.5, z: S.pz + Math.cos(S.ry) * 1.2,
    vx: Math.sin(S.ry) * 58, vy: 3.2, vz: Math.cos(S.ry) * 58, life: 2.4, dmg: 20 + S.level });
}
function dodge() {
  if (S.dodgeT > 0 || S.mount !== 'foot') return;
  S.dodgeT = 0.55; S.stamina = Math.max(0, S.stamina - 18);
  S.px += Math.sin(S.ry) * 4.2; S.pz += Math.cos(S.ry) * 4.2;
  burst(S.px, S.py + 0.6, S.pz, '#d9c9a8', 12, 4, 0.6, 0.2, -2);
}
function jump() {
  if (S.mode !== 'play') return;
  if (S.grounded && S.mount === 'foot') { S.vy = 10.5; S.grounded = false; }
}
function hurtPlayer(dmg) {
  if (S.dodgeT > 0.25 || S.mode !== 'play') return;
  S.hp -= dmg; S.hurtT = 0.35; sound.hurt();
  burst(S.px, S.py + 2, S.pz, '#ff4655', 10, 5, 0.5, 0.2);
  if (S.hp <= 0) {
    S.hp = 0; S.mode = 'dead'; showOverlay('death');
  }
}

// ---------------- interaction & dialogue ----------------
function nearestInteract() {
  const opts = [];
  for (const n of NPCS) {
    const d = dist2d(S.px, S.pz, n.x, n.z);
    if (d < 5.5) opts.push({ d, label: 'E — Talk to ' + n.name, act: () => talkTo(n) });
  }
  if (S.mount === 'foot') {
    const dh = dist2d(S.px, S.pz, S.horseX, S.horseZ);
    if (dh < 6) opts.push({ d: dh, label: 'E — Ride Ember, your horse', act: mountHorse });
    const db = dist2d(S.px, S.pz, S.boatX, S.boatZ);
    if (db < 8) opts.push({ d: db, label: 'E — Sail the boat', act: mountBoat });
  } else {
    opts.push({ d: 0, label: 'E — Dismount', act: dismount });
  }
  for (const p of pickups) {
    if (p.taken) continue;
    const d = dist2d(S.px, S.pz, p.x, p.z);
    if (d < 4.5) opts.push({ d, label: 'E — Gather ' + p.label, act: () => gather(p) });
  }
  CHESTS.forEach((c, i) => {
    if (S.chestsOpened.includes(i)) return;
    const d = dist2d(S.px, S.pz, c.x, c.z);
    if (d < 5) opts.push({ d, label: 'E — Open the treasure chest', act: () => openChest(c, i) });
  });
  for (const f of CAMPFIRES) {
    const d = dist2d(S.px, S.pz, f.x, f.z);
    if (d < 6) opts.push({ d, label: 'C — Craft at the campfire · rest heals', act: tryCraftMenu });
  }
  const dd = dist2d(S.px, S.pz, DOCK.x + 20, DOCK.z - 5);
  if (dd < 14 || (Math.hypot(S.px - LAKE.x, S.pz - LAKE.z) < LAKE.r + 10 && S.mount === 'foot'))
    opts.push({ d: 3, label: 'F — Fish in Mirror Lake', act: fishingAction });
  opts.sort((a, b) => a.d - b.d);
  return opts[0] || null;
}
function interact() {
  if (S.dialogue) { closeDialogue(); return; }
  const o = nearestInteract();
  if (o) { sound.ensure(); o.act(); }
}
function gather(p) {
  p.taken = true; S.mats[p.kind] = (S.mats[p.kind] || 0) + 1;
  sound.pickup(); toast('Gathered ' + p.label + ' (×' + S.mats[p.kind] + ')');
  burst(p.x, groundHeight(p.x, p.z) + 1.4, p.z, '#a8e6a1', 14, 4, 0.7, 0.2, -3);
  setTimeout(() => { p.taken = false; }, 120000);
}
function openChest(c, i) {
  S.chestsOpened.push(i); gainGold(c.gold); sound.coin();
  if (c.item.includes('Shard')) S.mats.shard++;
  else if (c.item.includes('Ore')) S.mats.ore += 2;
  else if (c.item.includes('Herb')) S.mats.herb += 2;
  toast('Chest opened: +' + c.gold + ' gold and a ' + c.item + '!', 4.5);
  burst(c.x, groundHeight(c.x, c.z) + 2, c.z, '#ffd23d', 36, 7, 1, 0.26, -4);
}
function mountHorse() {
  S.mount = 'horse'; sound.neigh(); toast('You ride Ember. Shift gallops, E dismounts.');
}
function mountBoat() {
  S.mount = 'boat'; sound.splash(); toast('You take the tiller. Sail with WASD, E to step ashore.');
}
function dismount() {
  if (S.mount === 'horse') { S.horseX = S.px; S.horseZ = S.pz; S.horseRy = S.ry; }
  if (S.mount === 'boat') { S.boatX = S.px; S.boatZ = S.pz; S.boatRy = S.ry; }
  S.mount = 'foot';
  const gy = groundHeight(S.px + 3, S.pz);
  S.px += 3; S.py = Math.max(gy, LAKE.waterY + 0.4);
}
const DIALOGUE = {
  maren: () => currentQuest().kind === 'talk' && currentQuest().npc === 'maren'
    ? ['Rowan, thank the embers you came. Something old wakes in the Ashen Ruins — the lake fish hide, wolves grow bold.',
       'Start small: catch two silver fish at the dock for supper, then clear the wolves off the lake road. Take my blessing (+20 max HP).']
    : ['The vale watches you with hope, Rowan. Rest by a campfire when you are hurt — crafting there mends more than wounds.'],
  bram: () => ['Mind the sparks! Bring me Ember Ore from the ruins and I will teach your blade to bite stone. Craft at my anvil — well, any campfire will do (C).'],
  lila: () => ['Moon Herbs glow faintly at dusk, dear. Two herbs make a potion that could save your life. The Wardens pay well in gratitude, too.'],
  tomas: () => currentQuest().npc === 'tomas'
    ? ['You climbed Beacon Hill! Forty years I have kept this light. Lately it flickers toward the ruins, as if something drinks the glow.',
       'The guardians there grow restless. Clear four of them, and the altar will show you what wakes. Take my old charts — your map remembers more now.']
    : ['Keep the light in sight and you will never be lost in Embervale, day or night.'],
  wren: () => ['The Wardens guard Whisperwood. Help the forest — gather, do not waste — and our reputation opens paths no road shows.'],
  pip: () => ['Fish bite best off the dock end. Cast with F, then reel when the marker crosses the green. Golden Perch fetch a fine price!'],
  sable: () => ['The Ember Guild buys ore, shards and gems. Reputation with us means better prices and, one day, a name in the Guild Hall.'],
  odo: () => ['Fresh loaves at dawn! A full belly steadies a sword arm. Rations in your pack (2) when the road runs long.'],
};
function talkTo(n) {
  n.ry = Math.atan2(S.px - n.x, S.pz - n.z);
  const lines = (DIALOGUE[n.id] || (() => ['Fine day in the vale.']))();
  let idx = 0;
  S.dialogue = n;
  const show = () => {
    $('dialogue').style.display = 'block';
    $('dlgName').textContent = n.name;
    $('dlgText').textContent = lines[idx];
    $('dlgBtns').innerHTML = '';
    const b = document.createElement('button');
    b.className = 'dlgBtn'; b.textContent = idx + 1 < lines.length ? 'Continue ▸' : 'Farewell';
    b.onclick = () => {
      sound.ui();
      if (idx + 1 < lines.length) { idx++; show(); }
      else { closeDialogue(); finishTalk(n); }
    };
    $('dlgBtns').appendChild(b);
  };
  show();
}
function closeDialogue() { $('dialogue').style.display = 'none'; S.dialogue = null; }
function finishTalk(n) {
  const q = currentQuest();
  if (q.kind === 'talk' && q.npc === n.id) {
    if (n.id === 'maren') { S.maxHp += 20; S.hp = S.maxHp; addRep('Village', 3); }
    if (n.id === 'tomas') { addRep('Guild', 3); revealMap(150); }
    advanceQuest();
  } else if (n.id === 'wren') addRep('Wardens', 1);
  else if (n.id === 'sable' && S.mats.ore > 0) {
    const nOre = S.mats.ore; S.mats.ore = 0; gainGold(nOre * 22); sound.coin();
    toast('Sable buys your ore: +' + nOre * 22 + ' gold');
  }
}

// ---------------- fishing, crafting, hotbar, photo ----------------
function fishingAction() {
  if (S.mode !== 'play') return;
  if (!S.fishState) {
    const nearWater = Math.hypot(S.px - LAKE.x, S.pz - LAKE.z) < LAKE.r + 16;
    if (!nearWater) { toast('You need water to fish — Mirror Lake lies east.'); return; }
    S.fishState = { phase: 'wait', t: 0.8 + rnd() * 1.6, pos: 0, dir: 1, zone: 0.3 + rnd() * 0.45 };
    $('fishBar').style.display = 'block';
    $('fishMsg').textContent = 'Cast! Wait for a bite…';
    $('fishZone').style.left = (S.fishState.zone * 100) + '%';
    $('fishZone').style.width = '16%';
    sound.splash();
    burst(S.px + Math.sin(S.ry) * 6, LAKE.waterY + 0.4, S.pz + Math.cos(S.ry) * 6, '#aee9ff', 14, 3.5, 0.7, 0.18, -6);
  } else if (S.fishState.phase === 'reel') {
    const f = S.fishState;
    const inZone = f.pos >= f.zone && f.pos <= f.zone + 0.16;
    $('fishBar').style.display = 'none'; S.fishState = null;
    if (inZone) {
      const fish = FISH[Math.floor(rnd() * FISH.length)];
      S.mats.fish++; S.fishCaught++; sound.pickup(); gainXp(12);
      toast('Caught a ' + fish + '! (fish ×' + S.mats.fish + ')', 4);
      burst(S.px + Math.sin(S.ry) * 5, LAKE.waterY + 1.2, S.pz + Math.cos(S.ry) * 5, '#7fd8ff', 22, 5, 0.9, 0.22, -7);
      if (S.fishCaught >= 5) award('angler');
      const q = currentQuest();
      if (q.kind === 'fish') {
        S.questCount++;
        if (S.questCount >= q.need) advanceQuest();
        else toast(q.title + ': ' + S.questCount + ' / ' + q.need);
      }
    } else { toast('It slipped away… cast again (F).'); sound.splash(); }
  }
}
function nearFire() { return CAMPFIRES.some((f) => dist2d(S.px, S.pz, f.x, f.z) < 9) || dist2d(S.px, S.pz, -8, 72) < 9; }
function tryCraftMenu() {
  if (!nearFire()) { toast('Crafting needs a campfire or the smithy anvil.'); return; }
  showOverlay('craft'); refreshCraft();
  S.hp = Math.min(S.maxHp, S.hp + 18); // resting by the fire
}
function refreshCraft() {
  $('craftMats').textContent = 'Materials — Herb ×' + S.mats.herb + ' · Timber ×' + S.mats.wood +
    ' · Ore ×' + S.mats.ore + ' · Fish ×' + S.mats.fish + ' · Shard ×' + S.mats.shard + ' · Gold ' + S.gold;
  const list = $('craftList'); list.innerHTML = '';
  for (const r of RECIPES) {
    const can = Object.entries(r.cost).every(([k, v]) => (S.mats[k] || 0) >= v);
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid rgba(255,214,140,.25)';
    const cost = Object.entries(r.cost).map(([k, v]) => v + ' ' + k).join(', ');
    row.innerHTML = '<div><b style="color:#ffcf7d">' + r.name + '</b> — ' + r.desc + '<br><small>Cost: ' + cost + '</small></div>';
    const b = document.createElement('button');
    b.className = 'dlgBtn'; b.textContent = 'Craft'; b.disabled = !can;
    if (!can) b.style.opacity = 0.4;
    b.onclick = () => craft(r);
    row.appendChild(b); list.appendChild(row);
  }
}
function craft(r) {
  if (!Object.entries(r.cost).every(([k, v]) => (S.mats[k] || 0) >= v)) return;
  for (const [k, v] of Object.entries(r.cost)) S.mats[k] -= v;
  if (r.give === 'potion') S.potions++;
  else if (r.give === 'food') S.food++;
  else if (r.give === 'arrows') S.arrows += 12;
  else if (r.give === 'swordUp') S.swordDmg += 6;
  else if (r.give === 'cloakUp') { S.maxHp += 25; S.hp += 25; }
  else if (r.give === 'lantern') S.lantern = true;
  S.crafted++; sound.craft(); toast('Crafted: ' + r.name);
  if (S.crafted >= 5) award('crafter');
  refreshCraft(); refreshHud();
}
function useHotbar(i) {
  if (i === 0) {
    if (S.potions <= 0) return toast('No potions — craft one (C at a campfire)');
    S.potions--; S.hp = Math.min(S.maxHp, S.hp + 70); sound.pickup(); toast('Ember Potion: +70 HP');
    burst(S.px, S.py + 2, S.pz, '#ff8fb3', 18, 4, 0.8, 0.2, -2);
  } else if (i === 1) {
    if (S.food <= 0) return toast('No rations left');
    S.food--; S.hp = Math.min(S.maxHp, S.hp + 45); S.stamina = 100; sound.pickup(); toast('Trail Rations: +45 HP');
  } else if (i === 2) {
    S.torchOn = !S.torchOn; toast(S.torchOn ? 'Lantern lit' : 'Lantern doused');
  } else if (i === 3) castFireball();
  else if (i === 4) shootBow();
}
function togglePhoto() {
  S.photo = !S.photo;
  toast(S.photo ? 'Photo mode: drag to frame, H hides HUD, Enter saves, P exits' : 'Photo mode off', 4);
}
function savePhoto() {
  renderer.drawSceneOnce();
  const a = document.createElement('a');
  a.download = 'embervale-photo.png';
  a.href = canvas.toDataURL('image/png');
  a.click(); toast('Photo saved');
}

// ---------------- dynamic events ----------------
function startEvent() {
  const kinds = ['meteor', 'caravan', 'invasion'];
  const kind = kinds[Math.floor(rnd() * kinds.length)];
  if (kind === 'meteor') {
    S.event = { kind, t: 75, shards: [] };
    for (let i = 0; i < 6; i++) {
      const x = S.px + (rnd() - 0.5) * 260, z = S.pz + (rnd() - 0.5) * 260;
      S.event.shards.push({ x, z, taken: false });
    }
    toast('☄ A meteor shower! Star shards fall across the vale — gather them!', 6);
  } else if (kind === 'caravan') {
    const cx = 30, cz = -6;
    S.event = { kind, t: 100, x: cx, z: cz, left: 4 };
    for (let i = 0; i < 4; i++) spawnEnemy('bandit', cx + (rnd() - 0.5) * 30, cz + (rnd() - 0.5) * 30, { event: true });
    toast('⚔ A Guild caravan is ambushed on the ruins road! Defend it!', 6);
  } else {
    S.event = { kind, t: 150, left: 6 };
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.28;
      spawnEnemy(i % 2 ? 'bandit' : 'wolf', VILLAGE.x + Math.cos(a) * 85, VILLAGE.z + Math.sin(a) * 85, { event: true });
    }
    toast('🔥 Raiders approach Ember Village! Defend your home!', 6);
    sound.roar();
  }
  sound.thunder();
}

// ---------------- save / load ----------------
function saveGame() {
  try {
    const data = { px: S.px, pz: S.pz, hp: S.hp, maxHp: S.maxHp, mp: S.mp, maxMp: S.maxMp,
      level: S.level, xp: S.xp, xpNext: S.xpNext, gold: S.gold, swordDmg: S.swordDmg,
      arrows: S.arrows, potions: S.potions, food: S.food, lantern: S.lantern, mats: S.mats,
      quest: S.quest, questCount: S.questCount, kills: S.kills, fishCaught: S.fishCaught,
      crafted: S.crafted, discovered: S.discovered, chestsOpened: S.chestsOpened,
      honours: S.honours, rep: S.rep, bossDown: S.bossDown, dayT: S.dayT, fog: [...fogCells] };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (e) { /* storage unavailable */ }
}
function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    Object.assign(S, d);
    S.py = groundHeight(S.px, S.pz);
    fogCells = new Set(d.fog || []);
    if (S.quest >= 5 && !S.bossDown && !boss) boss = spawnBoss();
    return true;
  } catch (e) { return false; }
}
let fogCells = new Set();
function revealMap(radius) {
  const cell = 26, r = Math.ceil(radius / cell);
  const cx = Math.floor(S.px / cell), cz = Math.floor(S.pz / cell);
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++)
    if (i * i + j * j <= r * r) fogCells.add((cx + i) + ',' + (cz + j));
}

// ---------------- environment: day cycle, weather, sky ----------------
function environment() {
  const t = S.dayT; // 0 midnight, 0.25 dawn, 0.5 noon, 0.75 dusk
  const sunAng = (t - 0.25) * Math.PI * 2;
  const elev = Math.sin(sunAng);
  const sunDir = [Math.cos(sunAng) * 0.85, Math.max(elev, -0.4), 0.42];
  const day = clamp(elev * 1.6 + 0.25, 0, 1);
  const dusk = clamp(1 - Math.abs(elev) * 2.6, 0, 1) * (elev > -0.25 ? 1 : 0);
  let skyTop = mixc(C('#0a1030'), C('#3d7ec9'), day);
  skyTop = mixc(skyTop, C('#6b4a7d'), dusk * 0.8);
  let skyBot = mixc(C('#1a2038'), C('#bfe3f2'), day);
  skyBot = mixc(skyBot, C('#ff9c4a'), dusk * 0.95);
  let fog = mixc(C('#141a30'), C('#cfe4ee'), day);
  fog = mixc(fog, C('#f2b183'), dusk * 0.7);
  let fogD = 0.00105 + (S.weather === 'fog' ? 0.006 : 0) + (S.weather === 'rain' ? 0.0022 : 0) + (1 - day) * 0.0012;
  const sunCol = mixc(C('#2a3350'), C('#fff2d9'), day);
  const warm = mixc(sunCol, C('#ff9c46'), dusk * 0.75);
  return {
    sunDir, day, dusk, elev,
    skyTop, skyBot, fog, fogD,
    sunCol: [warm[0] * 1.08, warm[1] * 1.02, warm[2] * 0.92],
    ambient: mixc(mixc(C('#3a4668'), C('#93a7b5'), day), C('#c9a183'), dusk * 0.45).map((v) => v * 0.84),
    sunGlow: [1.0 * (0.25 + dusk), 0.62 * (0.2 + dusk * 0.9), 0.3 * dusk],
    night: day < 0.22,
  };
}

// ---------------- simulation update ----------------
function update(dt) {
  S.time += dt;
  if (SHOT) return; // staged screenshot scenes stay composed
  if (S.mode !== 'play' && S.mode !== 'overlay') return;
  const frozen = S.mode === 'overlay' || !!S.dialogue;
  S.dayT = (S.dayT + dt / 420) % 1; // a full day in 7 minutes
  S.weatherT -= dt;
  if (S.weatherT <= 0) {
    S.weatherT = 70 + rnd() * 80;
    const roll = rnd();
    const high = S.py > 30;
    S.weather = roll < 0.55 ? 'clear' : roll < 0.72 ? 'rain' : roll < 0.86 ? 'fog' : high ? 'snow' : 'clear';
    if (S.weather !== 'clear') toast('Weather turns: ' + S.weather);
  }
  if (frozen) { updateParticles(dt); return; }

  // movement input, camera-relative
  let ix = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + touchVec.x;
  let iz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - touchVec.y;
  if (keys.KeyQ) S.camYaw += dt * 1.9;
  if (keys.KeyR) S.camYaw -= dt * 1.9;
  const mag = Math.hypot(ix, iz);
  if (mag > 1) { ix /= mag; iz /= mag; }
  const sprint = (keys.ShiftLeft || keys.ShiftRight) && S.stamina > 1;
  let speed = S.mount === 'horse' ? (sprint ? 27 : 16) : S.mount === 'boat' ? 13 : sprint ? 13.5 : 8.6;
  if (S.mount === 'foot' && sprint && mag > 0.1) S.stamina = Math.max(0, S.stamina - dt * 16);
  else S.stamina = Math.min(100, S.stamina + dt * 13);
  const sinY = Math.sin(S.camYaw), cosY = Math.cos(S.camYaw);
  const mx = (sinY * iz + cosY * ix), mz = (cosY * iz - sinY * ix);
  S.moving = mag > 0.12;
  if (S.moving) {
    const targetRy = Math.atan2(mx, mz);
    let diff = ((targetRy - S.ry) % 6.283 + 9.425) % 6.283 - 3.142;
    S.ry += clamp(diff, -dt * (S.mount === 'foot' ? 11 : 3.2), dt * (S.mount === 'foot' ? 11 : 3.2));
    const stepLen = speed * dt * Math.min(1, mag);
    let nx = S.px + Math.sin(S.ry) * stepLen, nz = S.pz + Math.cos(S.ry) * stepLen;
    if (S.mount === 'boat') {
      const dl = Math.hypot(nx - LAKE.x, nz - LAKE.z);
      if (dl > LAKE.r - 2 && groundHeight(nx, nz) > LAKE.waterY + 0.5) { nx = S.px; nz = S.pz; }
      if (dist2d(S.px, S.pz, DOCK.x, DOCK.z) > 60) award('sailor');
    }
    S.px = clamp(nx, -WORLD_EDGE, WORLD_EDGE); S.pz = clamp(nz, -WORLD_EDGE, WORLD_EDGE);
    S.walk += dt * (S.mount === 'horse' ? speed * 0.62 : speed * 1.05);
    if (S.mount === 'horse') { S.rideDist += stepLen; if (S.rideDist > 600) award('rider'); }
    if (S.mount === 'boat' && rnd() < 0.5)
      particles.push({ x: S.px - Math.sin(S.ry) * 3.4, y: LAKE.waterY + 0.3, z: S.pz - Math.cos(S.ry) * 3.4,
        vx: (rnd() - 0.5) * 2, vy: 1.2, vz: (rnd() - 0.5) * 2, life: 0.8, maxLife: 0.8, col: '#dff4ff', size: 0.24, grav: -5 });
  }
  // vertical: ground, jump, glide, swimming shallows
  const gy = S.mount === 'boat' ? LAKE.waterY + 0.55
    : Math.max(groundHeight(S.px, S.pz), LAKE.waterY - 0.55);
  const gliding = !S.grounded && keys.Space && S.vy < 2 && S.mount === 'foot';
  if (gliding) {
    S.vy = Math.max(S.vy - dt * 7, -3.4);
    S.glideT += dt;
    S.px += Math.sin(S.ry) * dt * 15; S.pz += Math.cos(S.ry) * dt * 15;
    if (S.glideT > 6) award('glider');
    if (rnd() < 0.6) particles.push({ x: S.px, y: S.py + 1.6, z: S.pz, vx: -Math.sin(S.ry) * 5, vy: -0.5,
      vz: -Math.cos(S.ry) * 5, life: 0.7, maxLife: 0.7, col: '#ffffff', size: 0.2, grav: 0 });
  } else S.vy -= dt * 26;
  S.py += S.vy * dt;
  if (S.py <= gy) {
    if (!S.grounded && S.vy < -17) hurtPlayer(Math.floor((-S.vy - 16) * 1.6));
    S.py = gy; S.vy = 0; S.grounded = true; S.glideT = 0;
  } else if (S.py > gy + 0.25) S.grounded = false;
  if (S.mount === 'horse') { S.horseX = S.px; S.horseZ = S.pz; S.horseRy = S.ry; }
  if (S.mount === 'boat') { S.boatX = S.px; S.boatZ = S.pz; S.boatRy = S.ry; }
  S.attackCd = Math.max(0, S.attackCd - dt);
  S.attackT = Math.max(0, S.attackT - dt);
  S.hurtT = Math.max(0, S.hurtT - dt);
  S.dodgeT = Math.max(0, S.dodgeT - dt);
  S.mp = Math.min(S.maxMp, S.mp + dt * 4.2);
  if (nearFire() && S.hp < S.maxHp) S.hp = Math.min(S.maxHp, S.hp + dt * 2.4);

  // region discovery + fog reveal
  const region = regionAt(S.px, S.pz);
  if (region.name !== S.region) {
    S.region = region.name;
    showRegion(region);
    if (!S.discovered.includes(region.name) && region.name !== 'Embervale') {
      S.discovered.push(region.name); gainXp(25);
      toast('Discovered: ' + region.name + ' (+25 XP)');
      award('firstSteps');
      if (S.discovered.length >= 7) award('explorer');
    }
  }
  revealMap(95);

  updateNpcs(dt); updateEnemies(dt); updateProjectiles(dt); updateParticles(dt); updateWildlife(dt);
  // fishing minigame
  if (S.fishState) {
    const f = S.fishState;
    if (f.phase === 'wait') {
      f.t -= dt;
      if (f.t <= 0) { f.phase = 'reel'; $('fishMsg').textContent = 'A bite! Press F in the green!'; sound.splash(); }
    } else {
      f.pos += f.dir * dt * 1.35;
      if (f.pos > 1) { f.pos = 1; f.dir = -1; }
      if (f.pos < 0) { f.pos = 0; f.dir = 1; }
      $('fishMark').style.left = (f.pos * 100) + '%';
    }
  }
  // dynamic events
  S.eventT -= dt;
  if (!S.event && S.eventT <= 0 && S.quest >= 1) { startEvent(); S.eventT = 130 + rnd() * 90; }
  if (S.event) {
    S.event.t -= dt;
    if (S.event.kind === 'meteor') {
      if (rnd() < 0.35) {
        const x = S.px + (rnd() - 0.5) * 320, z = S.pz + (rnd() - 0.5) * 320;
        particles.push({ x: x + 60, y: 85, z: z - 40, vx: -46, vy: -52, vz: 30, life: 1.6, maxLife: 1.6,
          col: '#aee9ff', size: 0.5, grav: 0 });
      }
      for (const sh of S.event.shards) {
        if (!sh.taken && dist2d(S.px, S.pz, sh.x, sh.z) < 4.5) {
          sh.taken = true; S.mats.shard++; sound.pickup();
          toast('Star shard gathered! (×' + S.mats.shard + ')');
          if (S.mats.shard >= 3) award('stargazer');
        }
      }
    }
    if (S.event.t <= 0) {
      if (S.event.kind === 'caravan' && S.event.left > 0) toast('The caravan was lost to the ambush…');
      S.event = null;
    }
  }
  // caravan defence counts bandit kills near the cart
  S.saveT -= dt;
  if (S.saveT <= 0) { S.saveT = 20; saveGame(); }
  S.hudT = (S.hudT || 0) - dt;
  if (S.hudT <= 0) { S.hudT = 0.14; refreshHud(); }
}
const WORLD_EDGE = 452;
let regionTimer = 0;
function showRegion(region) {
  $('regionName').textContent = region.name;
  $('regionSub').textContent = region.sub;
  $('region').style.opacity = 1;
  clearTimeout(regionTimer);
  regionTimer = setTimeout(() => { $('region').style.opacity = 0; }, 3400);
}
function updateNpcs(dt) {
  const hour = S.dayT * 24;
  const atWork = hour > 7.5 && hour < 18.5;
  for (const n of NPCS) {
    const dest = S.dialogue === n ? [n.x, n.z] : atWork ? n.work : n.home;
    const d = dist2d(n.x, n.z, dest[0], dest[1]);
    n.moving = d > 2.2;
    if (n.moving) {
      const ang = Math.atan2(dest[0] - n.x, dest[1] - n.z);
      n.ry = ang;
      n.x += Math.sin(ang) * dt * 3.1; n.z += Math.cos(ang) * dt * 3.1;
      n.walk += dt * 6.4;
    } else if (S.dialogue !== n && rnd() < dt * 0.24) n.ry += (rnd() - 0.5) * 1.6;
  }
}
function updateEnemies(dt) {
  for (const e of enemies) {
    if (e.dead) continue;
    e.flash = Math.max(0, e.flash - dt);
    e.attackCd = Math.max(0, e.attackCd - dt);
    e.attackAnim = Math.max(0, e.attackAnim - dt * 2.4);
    const d = dist2d(e.x, e.z, S.px, S.pz);
    const questBoss = e.boss && currentQuest().kind === 'boss';
    const aggro = e.aggroed || d < e.aggro || questBoss && d < 130;
    e.moving = false;
    if (aggro && S.mode === 'play') {
      const ang = Math.atan2(S.px - e.x, S.pz - e.z);
      e.ry = ang;
      const reach = e.boss ? 7.5 : e.kind === 'golem' ? 4.6 : 2.9;
      if (d > reach) {
        e.x += Math.sin(ang) * e.speed * dt; e.z += Math.cos(ang) * e.speed * dt;
        e.moving = true; e.walk += dt * e.speed * 1.15;
      } else if (e.attackCd <= 0) {
        e.attackCd = e.boss ? 1.7 : 1.25; e.attackAnim = 1;
        setTimeout(() => { if (!e.dead && dist2d(e.x, e.z, S.px, S.pz) < reach + 2.2) hurtPlayer(e.dmg); }, 260);
        if (e.boss) { burst(e.x + Math.sin(ang) * 6, e.y + 1, e.z + Math.cos(ang) * 6, '#ff7a3d', 26, 8, 0.8, 0.34, -6); sound.roar(); }
      }
      if (e.boss) {
        e.breathCd -= dt;
        if (e.breathCd <= 0 && d > 12 && d < 70) {
          e.breathCd = e.phase === 2 ? 3.2 : 5;
          for (let i = -1; i <= 1; i++)
            projectiles.push({ kind: 'ember', x: e.x, y: e.y + 9.4, z: e.z,
              vx: Math.sin(ang + i * 0.13) * 34, vy: -2, vz: Math.cos(ang + i * 0.13) * 34, life: 2.6, dmg: 17 });
          sound.fire();
        }
      }
    } else {
      const dh = dist2d(e.x, e.z, e.homeX, e.homeZ);
      if (dh > 14) {
        const ang = Math.atan2(e.homeX - e.x, e.homeZ - e.z);
        e.ry = ang; e.x += Math.sin(ang) * e.speed * 0.5 * dt; e.z += Math.cos(ang) * e.speed * 0.5 * dt;
        e.moving = true; e.walk += dt * e.speed * 0.7;
      } else if (rnd() < dt * 0.3) e.ry += (rnd() - 0.5) * 2;
    }
    e.y = Math.max(groundHeight(e.x, e.z), LAKE.waterY - 0.4);
  }
  enemies = enemies.filter((e) => !e.dead || e.boss);
}
function updateProjectiles(dt) {
  for (const p of projectiles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vy -= (p.kind === 'arrow' ? 13 : 2.5) * dt;
    if (p.kind === 'fire') particles.push({ x: p.x, y: p.y, z: p.z, vx: (rnd() - 0.5) * 2, vy: 1.4, vz: (rnd() - 0.5) * 2,
      life: 0.45, maxLife: 0.45, col: '#ff9c46', size: 0.42, grav: 1 });
    if (p.kind === 'ember') particles.push({ x: p.x, y: p.y, z: p.z, vx: 0, vy: 0.6, vz: 0,
      life: 0.4, maxLife: 0.4, col: '#ff7a3d', size: 0.5, grav: 0 });
    if (p.kind === 'ember') {
      if (dist2d(p.x, p.z, S.px, S.pz) < 2.2 && Math.abs(p.y - (S.py + 2)) < 3) { hurtPlayer(p.dmg); p.life = 0; }
    } else {
      for (const e of enemies) {
        if (e.dead) continue;
        const rr = e.boss ? 4.6 : e.kind === 'golem' ? 2.4 : 1.7;
        if (dist2d(p.x, p.z, e.x, e.z) < rr && p.y > e.y && p.y < e.y + 6 * (e.scale || 1)) {
          damageEnemy(e, p.dmg, Math.atan2(p.vx, p.vz));
          if (p.kind === 'fire') burst(p.x, p.y, p.z, '#ff9c46', 24, 7, 0.7, 0.3, -3);
          p.life = 0; break;
        }
      }
    }
    if (p.y < groundHeight(p.x, p.z) + 0.2) {
      if (p.kind === 'fire') burst(p.x, p.y + 0.4, p.z, '#ff9c46', 18, 6, 0.6, 0.3, -3);
      p.life = 0;
    }
  }
  projectiles = projectiles.filter((p) => p.life > 0);
}
function updateParticles(dt) {
  for (const p of particles) {
    p.life -= dt; p.vy += p.grav * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
  }
  particles = particles.filter((p) => p.life > 0);
  // weather particles around the camera focus
  if (S.weather === 'rain' || S.weather === 'snow') {
    const n = S.weather === 'rain' ? 7 : 4;
    for (let i = 0; i < n; i++)
      particles.push({ x: S.px + (rnd() - 0.5) * 70, y: S.py + 26, z: S.pz + (rnd() - 0.5) * 70,
        vx: S.weather === 'rain' ? -3 : (rnd() - 0.5) * 3, vy: S.weather === 'rain' ? -34 : -4.5, vz: 1,
        life: 1.1, maxLife: 1.1, col: S.weather === 'rain' ? '#a8cdea' : '#ffffff',
        size: S.weather === 'rain' ? 0.09 : 0.2, grav: 0 });
  }
  const env = environment();
  if (env.night && rnd() < 0.4) { // fireflies
    const a = rnd() * 6.28, r = 8 + rnd() * 30;
    const x = S.px + Math.cos(a) * r, z = S.pz + Math.sin(a) * r;
    particles.push({ x, y: groundHeight(x, z) + 1.2 + rnd() * 2.4, z, vx: (rnd() - 0.5) * 1.6, vy: 0.3,
      vz: (rnd() - 0.5) * 1.6, life: 2.6, maxLife: 2.6, col: '#d8ff8c', size: 0.17, grav: 0 });
  }
}
function updateWildlife(dt) {
  for (const w of wildlife) {
    if (w.kind === 'bird') {
      w.flap += dt * 9;
      w.x += Math.sin(w.ry) * w.speed * dt; w.z += Math.cos(w.ry) * w.speed * dt;
      w.y += Math.sin(S.time * 1.3 + w.flap * 0.2) * dt * 1.6;
      if (Math.abs(w.x) > 480 || Math.abs(w.z) > 480) w.ry += Math.PI;
      continue;
    }
    w.t -= dt;
    const dp = dist2d(w.x, w.z, S.px, S.pz);
    if (dp < 17) { w.tx = w.x + (w.x - S.px) * 2.4; w.tz = w.z + (w.z - S.pz) * 2.4; w.t = 1.6; }
    else if (w.t <= 0) { w.t = 2.5 + rnd() * 4; w.tx = w.x + (rnd() - 0.5) * 70; w.tz = w.z + (rnd() - 0.5) * 70; }
    const d = dist2d(w.x, w.z, w.tx, w.tz);
    w.moving = d > 3;
    if (w.moving) {
      const ang = Math.atan2(w.tx - w.x, w.tz - w.z);
      w.ry = ang;
      const sp = dp < 17 ? 11 : 4.2;
      w.x += Math.sin(ang) * sp * dt; w.z += Math.cos(ang) * sp * dt;
      w.walk += dt * sp * 1.2;
    }
  }
  for (const c of clouds) { c.x += c.v * dt; if (c.x > 560) c.x = -560; }
}

// ---------------- drawing the living world ----------------
function cameraPose() {
  const focusY = S.py + (S.mount === 'horse' ? 4.4 : S.mount === 'boat' ? 3.4 : 3.1);
  const cp = Math.cos(S.camPitch), sp = Math.sin(S.camPitch);
  const cam = [S.px - Math.sin(S.camYaw) * cp * S.camDist,
    focusY + sp * S.camDist,
    S.pz - Math.cos(S.camYaw) * cp * S.camDist];
  cam[1] = Math.max(cam[1], groundHeight(cam[0], cam[2]) + 1.6);
  const look = [S.px + Math.sin(S.camYaw) * 4.5, focusY - 0.4, S.pz + Math.cos(S.camYaw) * 4.5];
  return { cam, look };
}
function drawScene() {
  const env = environment();
  const { cam, look } = cameraPose();
  // sun screen position for the sky glow
  const sunWorld = [cam[0] + env.sunDir[0] * 600, cam[1] + env.sunDir[1] * 600, cam[2] + env.sunDir[2] * 600];
  renderer.setCamera(cam, look, env);
  const sp = renderer.project(sunWorld[0], sunWorld[1], sunWorld[2]);
  if (sp) env.sunScreen = [(sp[0] / innerWidth) * 2 - 1, 1 - (sp[1] / innerHeight) * 2];
  renderer.frame(cam, look, env);
  renderer.drawStatic();

  const dyn = new Geo(), glow = new Geo(), trans = new Geo();
  // lake water: animated rings, shore foam, sun glitter path, reflections
  const wob = Math.sin(S.time * 1.7) * 0.07;
  trans.disc(LAKE.r + 7, mixc(C('#2e7ea6'), C('#7fd0e8'), env.day * 0.55),
    { x: LAKE.x, y: LAKE.waterY + wob, z: LAKE.z }, 0.78, 44);
  trans.ring(LAKE.r + 3.4, LAKE.r + 8.6, C('#ffffff'), { x: LAKE.x, y: LAKE.waterY + 0.12 + wob, z: LAKE.z },
    0.34 + Math.sin(S.time * 2.2) * 0.14, 44);
  trans.ring(LAKE.r * 0.55, LAKE.r * 0.55 + 1.1, C('#dff4ff'), { x: LAKE.x, y: LAKE.waterY + 0.1, z: LAKE.z },
    0.16 + Math.sin(S.time * 1.4) * 0.07, 40);
  for (let i = 0; i < 12; i++) { // glitter where the sun strikes
    const t = i / 26, gx = LAKE.x - 62 + t * 118 + Math.sin(S.time * 2.6 + i * 2.4) * 3.4;
    const gz = LAKE.z - 26 + t * 34 + Math.cos(S.time * 2.1 + i) * 3;
    glow.box(3.6 - t * 1.6, 0.06, 0.7, C('#ffe2a0'), { x: gx, y: LAKE.waterY + 0.16, z: gz, ry: 0.5 });
  }
  // mirrored lighthouse + cottage silhouettes on the water
  trans.cyl(2.2, 3.1, 26, 10, C('#8c4a42'), { x: LAKE.x + 74, y: LAKE.waterY - 25.6, z: LAKE.z - 52 }, 0.3);
  trans.box(9, 5, 8, C('#6b7d8c'), { x: LAKE.x + 52, y: LAKE.waterY - 5, z: LAKE.z - 30 }, 0.26);
  // windmill sails turn
  const my = groundHeight(36, 150);
  for (let i = 0; i < 4; i++) {
    const a = S.time * 0.55 + i * Math.PI / 2;
    dyn.box(0.5, 8.6, 0.18, C('#f3e5c3'),
      { x: 36 + Math.cos(a) * 4.1, y: my + 15.4 + Math.sin(a) * 4.1 - 4.3, z: 154.6, rz: a + Math.PI / 2 });
  }
  // lighthouse beam at night / dusk
  if (env.day < 0.55) {
    const ly = groundHeight(LIGHTHOUSE.x, LIGHTHOUSE.z) + 34.4;
    const ba = S.time * 0.5;
    for (const sgn of [0, Math.PI]) {
      const ex = LIGHTHOUSE.x + Math.cos(ba + sgn) * 150, ez = LIGHTHOUSE.z + Math.sin(ba + sgn) * 150;
      trans.tri([LIGHTHOUSE.x, ly, LIGHTHOUSE.z], [ex, ly - 13, ez - 9], [ex, ly - 13, ez + 9],
        C('#ffe9a8'), 0.13);
    }
    glow.sphere(2.6, 10, C('#fff3c9'), { x: LIGHTHOUSE.x, y: ly - 1.4, z: LIGHTHOUSE.z });
  }
  // campfire flames + light pools
  for (const f of CAMPFIRES) {
    const fy = groundHeight(f.x, f.z);
    const fl = 1 + Math.sin(S.time * 9 + f.x) * 0.22;
    glow.cone(0.95, 2.3 * fl, 8, C('#ff9c46'), { x: f.x, y: fy + 0.3, z: f.z });
    glow.cone(0.55, 1.6 * fl, 7, C('#ffd23d'), { x: f.x, y: fy + 0.5, z: f.z });
    trans.disc(6.4, C('#ffb84d'), { x: f.x, y: fy + 0.14, z: f.z }, env.night ? 0.22 : 0.1, 18);
    if (rnd() < 0.3) particles.push({ x: f.x, y: fy + 2.2, z: f.z, vx: (rnd() - 0.5), vy: 2.6, vz: (rnd() - 0.5),
      life: 1.1, maxLife: 1.1, col: '#ffb84d', size: 0.16, grav: 1.2 });
  }
  // chests, pickups, quest beacon, meteor shards
  CHESTS.forEach((c, i) => {
    const cy = groundHeight(c.x, c.z), opened = S.chestsOpened.includes(i);
    dyn.box(2.1, 1.15, 1.45, C('#7d5230'), { x: c.x, y: cy, z: c.z, ry: i * 0.7 });
    dyn.box(2.25, 0.55, 1.6, C(opened ? '#5d3a1e' : '#a33b3b'), { x: c.x, y: cy + 1.15, z: c.z, ry: i * 0.7, rx: opened ? -0.7 : 0 });
    dyn.box(0.5, 0.6, 0.2, C('#c9a227'), { x: c.x + Math.sin(i * 0.7) * 0.8, y: cy + 0.8, z: c.z + Math.cos(i * 0.7) * 0.8, ry: i * 0.7 });
    if (!opened) glow.sphere(0.34 + Math.sin(S.time * 3) * 0.08, 7, C('#ffd23d'), { x: c.x, y: cy + 2.5, z: c.z });
  });
  for (const p of pickups) {
    if (p.taken) continue;
    const py = groundHeight(p.x, p.z), bob = Math.sin(S.time * 2.4 + p.x) * 0.18;
    if (p.kind === 'herb') {
      dyn.sphere(0.85, 8, C('#4d9c59'), { x: p.x, y: py + 0.35, z: p.z, s: [1, 0.75, 1] });
      glow.sphere(0.3, 6, C('#c9a8ff'), { x: p.x, y: py + 1.25 + bob, z: p.z });
    } else if (p.kind === 'ore') {
      dyn.sphere(1.15, 7, C('#6b6258'), { x: p.x, y: py + 0.1, z: p.z, s: [1, 0.8, 1] });
      glow.cone(0.42, 1.5, 6, C('#ff9c46'), { x: p.x + 0.5, y: py + 0.7, z: p.z, rz: 0.3 });
    } else {
      dyn.cyl(0.42, 0.48, 3.6, 7, C('#8a6238'), { x: p.x, y: py + 0.35, z: p.z, rz: 1.5, ry: p.x });
    }
  }
  const q = currentQuest();
  if (q.kind !== 'done') {
    const qy = groundHeight(q.x, q.z);
    trans.cyl(1.5, 2.6, 34, 12, C('#ffd23d'), { x: q.x, y: qy, z: q.z }, 0.16 + Math.sin(S.time * 2.6) * 0.05);
    glow.sphere(0.85, 9, C('#ffd23d'), { x: q.x, y: qy + 6.4 + Math.sin(S.time * 2.6) * 0.7, z: q.z });
  }
  if (S.event && S.event.kind === 'meteor') {
    for (const sh of S.event.shards) {
      if (sh.taken) continue;
      const sy = groundHeight(sh.x, sh.z);
      glow.cone(0.7, 2.2, 6, C('#aee9ff'), { x: sh.x, y: sy + 0.4 + Math.sin(S.time * 3 + sh.x) * 0.3, z: sh.z, rz: 0.35 });
      trans.cyl(0.8, 1.4, 20, 8, C('#aee9ff'), { x: sh.x, y: sy, z: sh.z }, 0.14);
    }
  }
  if (S.event && S.event.kind === 'caravan') {
    const cx = S.event.x, cz = S.event.z, cy = groundHeight(cx, cz);
    dyn.box(3.2, 2.2, 5.6, C('#8a6238'), { x: cx, y: cy + 1.1, z: cz, ry: 0.5 });
    dyn.cyl(1.9, 1.9, 4.6, 10, C('#e8d9b8'), { x: cx, y: cy + 3.2, z: cz, rx: Math.PI / 2, ry: 0.5 });
    for (const [ox, oz] of [[-1.7, -2], [1.7, -2], [-1.7, 2], [1.7, 2]])
      dyn.cyl(1.05, 1.05, 0.35, 12, C('#5d3a1e'), { x: cx + ox, y: cy, z: cz + oz, rz: Math.PI / 2 });
    drawHorse(dyn, { x: cx + 4.6, y: groundHeight(cx + 4.6, cz + 3), z: cz + 3, ry: 0.5, time: S.time, coat: '#4a3220' });
  }
  // sky bodies: sun/moon discs, stars, clouds
  if (env.elev > -0.12) {
    const sx = cam[0] + env.sunDir[0] * 820, sy = cam[1] + env.sunDir[1] * 820, sz = cam[2] + env.sunDir[2] * 820;
    glow.sphere(34, 14, mixc(C('#fff6d9'), C('#ffb066'), env.dusk), { x: sx, y: sy - 34, z: sz });
  }
  if (env.night) {
    glow.sphere(19, 12, C('#eef2ff'), { x: cam[0] - 420, y: cam[1] + 330, z: cam[2] - 560 });
    const starRnd = mulberry(4242);
    for (let i = 0; i < 170; i++) {
      const a = starRnd() * 6.28, e = 0.18 + starRnd() * 1.25, r = 880;
      const tw = 1.1 + Math.sin(S.time * 3 + i * 1.7) * 0.7;
      glow.box(tw, tw, tw, C('#ffffff'),
        { x: cam[0] + Math.cos(a) * Math.cos(e) * r, y: cam[1] + Math.sin(e) * r, z: cam[2] + Math.sin(a) * Math.cos(e) * r });
    }
    if (S.event && S.event.kind === 'meteor')
      for (let i = 0; i < 7; i++)
        glow.box(15, 0.8, 0.8, C('#cfefff'), { x: cam[0] + Math.sin(S.time * 1.3 + i * 2.1) * 420,
          y: cam[1] + 260 - ((S.time * 90 + i * 130) % 300), z: cam[2] - 380 + i * 60, rz: -0.7 });
  }
  for (const c of clouds) {
    const col = mixc(C('#2a3350'), C('#ffffff'), env.day);
    const tinted = mixc(col, C('#ffb9a0'), env.dusk * 0.65);
    trans.sphere(c.s, 7, tinted, { x: c.x, y: c.y, z: c.z, s: [1.7, 0.34, 1] }, 0.82);
    trans.sphere(c.s * 0.62, 6, tinted, { x: c.x + c.s * 0.8, y: c.y + c.s * 0.16, z: c.z + 4, s: [1.5, 0.36, 1] }, 0.8);
  }
  // wildlife
  for (const w of wildlife) {
    if (w.kind === 'deer') {
      drawDeer(dyn, { x: w.x, y: groundHeight(w.x, w.z), z: w.z, ry: w.ry, walk: w.walk, moving: w.moving });
      trans.disc(1.5, C('#10240f'), { x: w.x + 0.7, y: groundHeight(w.x, w.z) + 0.08, z: w.z + 0.5 }, 0.3, 12);
    } else {
      const flap = Math.sin(w.flap) * 0.75;
      for (const sgn of [-1, 1])
        dyn.box(1.9, 0.09, 0.62, C('#3c4a63'),
          { x: w.x + Math.cos(w.ry) * sgn * 0.95, y: w.y + Math.abs(flap) * 0.5, z: w.z - Math.sin(w.ry) * sgn * 0.95, ry: w.ry, rz: sgn * flap });
      dyn.box(0.42, 0.34, 1.15, C('#54657f'), { x: w.x, y: w.y - 0.17, z: w.z, ry: w.ry });
    }
  }
  // NPCs with name-glow markers when they matter
  for (const n of NPCS) {
    const ny = groundHeight(n.x, n.z);
    drawFigure(dyn, { x: n.x, y: ny, z: n.z, ry: n.ry, time: S.time, walk: n.walk, moving: n.moving,
      tunic: n.tunic, hair: n.hair, hat: n.hat, cloak: n.cloak, staff: n.staff, seed: n.seed,
      glow: n.id === 'maren' ? '#c9a8ff' : null });
    trans.disc(1.15, C('#10240f'), { x: n.x + 0.6, y: ny + 0.08, z: n.z + 0.4 }, 0.32, 12);
    const qn = currentQuest();
    if (qn.kind === 'talk' && qn.npc === n.id)
      glow.sphere(0.42 + Math.sin(S.time * 4) * 0.1, 8, C('#ffd23d'), { x: n.x, y: ny + 4.3, z: n.z });
  }
  // enemies + boss, health pips
  for (const e of enemies) {
    if (e.dead) continue;
    if (e.boss) drawBoss(dyn, e, S.time);
    else drawEnemy(dyn, e, S.time);
    trans.disc(e.boss ? 6.4 : 1.7, C('#0c140c'), { x: e.x + 0.8, y: e.y + 0.09, z: e.z + 0.6 }, 0.36, 14);
    if (!e.boss && e.hp < e.maxHp) {
      const wdt = 2.3, frac = clamp(e.hp / e.maxHp, 0, 1);
      const by = e.y + 3.6 * (e.scale || 1);
      dyn.box(wdt, 0.24, 0.1, C('#2a0f12'), { x: e.x, y: by, z: e.z, ry: S.camYaw });
      dyn.box(wdt * frac, 0.17, 0.12, C('#ff4655'),
        { x: e.x - Math.cos(S.camYaw) * wdt * (1 - frac) / 2, y: by + 0.03, z: e.z + Math.sin(S.camYaw) * wdt * (1 - frac) / 2, ry: S.camYaw });
    }
  }
  // horse, boat, hero (glider wings when airborne)
  if (S.mount !== 'horse')
    drawHorse(dyn, { x: S.horseX, y: Math.max(groundHeight(S.horseX, S.horseZ), LAKE.waterY - 0.4), z: S.horseZ,
      ry: S.horseRy, time: S.time, walk: 0, moving: false });
  else
    drawHorse(dyn, { x: S.px, y: S.py, z: S.pz, ry: S.ry, time: S.time, walk: S.walk, moving: S.moving, rider: true });
  if (S.mount !== 'boat')
    drawBoat(dyn, { x: S.boatX, y: LAKE.waterY - 0.25, z: S.boatZ, ry: S.boatRy, time: S.time });
  else
    drawBoat(dyn, { x: S.px, y: LAKE.waterY - 0.25, z: S.pz, ry: S.ry, time: S.time, rider: true });
  if (S.mount === 'foot') {
    const attack = S.attackT > 0 ? 1 - S.attackT / 0.34 : 0;
    drawFigure(dyn, { x: S.px, y: S.py, z: S.pz, ry: S.ry, time: S.time, walk: S.walk, moving: S.moving,
      tunic: '#2e6b6b', cloak: '#8c2f39', hair: '#2c1c10', sword: true, shield: true, attack, scale: 1.04 });
    if (!S.grounded && keys.Space && S.vy < 2) { // glider
      for (const sgn of [-1, 1])
        dyn.box(4.6, 0.14, 1.7, C('#c9453d'),
          { x: S.px + Math.cos(S.ry) * sgn * 2.5, y: S.py + 3.5, z: S.pz - Math.sin(S.ry) * sgn * 2.5, ry: S.ry, rz: sgn * 0.22 });
      dyn.box(1.7, 0.12, 1.1, C('#e0a83d'), { x: S.px - Math.sin(S.ry) * 1.5, y: S.py + 3.45, z: S.pz - Math.cos(S.ry) * 1.5, ry: S.ry });
    }
    trans.disc(1.35, C('#0c140c'), { x: S.px + 0.6, y: Math.max(groundHeight(S.px, S.pz), LAKE.waterY) + 0.09, z: S.pz + 0.45 }, 0.36, 14);
    if (S.torchOn || S.lantern) {
      glow.sphere(0.3, 8, C('#ffd98c'), { x: S.px + Math.cos(S.ry) * 0.85, y: S.py + 2.2, z: S.pz - Math.sin(S.ry) * 0.85 });
      trans.disc(S.lantern ? 8 : 6, C('#ffb84d'), { x: S.px, y: S.py + 0.16, z: S.pz }, env.night ? 0.13 : 0.05, 18);
    }
  }
  // projectiles + particles
  for (const p of projectiles) {
    if (p.kind === 'arrow')
      dyn.box(0.09, 0.09, 1.5, C('#e8d9b8'), { x: p.x, y: p.y, z: p.z, ry: Math.atan2(p.vx, p.vz), rx: -Math.atan2(p.vy, Math.hypot(p.vx, p.vz)) });
    else glow.sphere(p.kind === 'fire' ? 0.62 : 0.8, 9, C(p.kind === 'fire' ? '#ff9c46' : '#ff7a3d'), { x: p.x, y: p.y - 0.4, z: p.z });
  }
  for (const p of particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    glow.box(p.size, p.size, p.size, C(p.col), { x: p.x, y: p.y, z: p.z, ry: p.x * 1.7, rx: p.z });
    void a;
  }
  // fishing line + bobber
  if (S.fishState) {
    const bx = S.px + Math.sin(S.ry) * 7.5, bz = S.pz + Math.cos(S.ry) * 7.5;
    glow.sphere(0.3, 7, C('#ff4655'), { x: bx, y: LAKE.waterY + 0.25 + Math.sin(S.time * 5) * 0.14, z: bz });
    trans.ring(0.8, 1.05, C('#ffffff'), { x: bx, y: LAKE.waterY + 0.14, z: bz }, 0.5, 16);
  }
  renderer.drawDynamic(dyn);
  renderer.drawStaticTransparent();
  renderer.drawDynamic(trans, true);
  renderer.drawDynamic(glow, false, 0.9);
  if (S.hurtT > 0) { // red vignette flash via HUD toast border
    $('vitals').style.borderColor = 'rgba(255,70,85,.95)';
  } else $('vitals').style.borderColor = '';
}
renderer.drawSceneOnce = drawScene;

// ---------------- HUD, minimap, big map, journal ----------------
const HOTBAR = [
  ['🧪', 'Potion', () => S.potions], ['🍞', 'Rations', () => S.food],
  ['🏮', 'Lantern', () => (S.torchOn ? 'on' : 'off')], ['🔥', 'Fireball', () => Math.floor(S.mp) + 'mp'],
  ['🏹', 'Bow', () => S.arrows],
];
function buildHotbar() {
  const bar = $('hotbar'); bar.innerHTML = '';
  HOTBAR.forEach(([icon, name], i) => {
    const d = document.createElement('div');
    d.className = 'slot'; d.id = 'slot' + i;
    d.innerHTML = '<b>' + icon + '</b>' + (i + 1) + ' ' + name + '<br><span></span>';
    bar.appendChild(d);
  });
}
buildHotbar();
function refreshHud() {
  $('hpFill').style.width = clamp(S.hp / S.maxHp * 100, 0, 100) + '%';
  $('mpFill').style.width = clamp(S.mp / S.maxMp * 100, 0, 100) + '%';
  $('stFill').style.width = S.stamina + '%';
  $('xpFill').style.width = clamp(S.xp / S.xpNext * 100, 0, 100) + '%';
  $('lvl').textContent = '· Level ' + S.level;
  $('hpText').textContent = 'HP ' + Math.ceil(S.hp) + ' / ' + S.maxHp;
  $('mpText').textContent = 'Mana ' + Math.floor(S.mp) + ' · Stamina ' + Math.floor(S.stamina);
  $('goldText').textContent = '🪙 ' + S.gold + ' gold · ' + S.region + (S.mount !== 'foot' ? ' · riding' : '');
  $('xpText').textContent = 'XP ' + S.xp + ' / ' + S.xpNext + ' · Herb ' + S.mats.herb + ' Ore ' + S.mats.ore + ' Fish ' + S.mats.fish;
  const q = currentQuest();
  $('questTitle').textContent = q.title;
  $('questText').textContent = q.text + (q.need ? ' (' + S.questCount + '/' + q.need + ')' : '');
  const qd = Math.round(dist2d(S.px, S.pz, q.x, q.z));
  $('questDist').textContent = q.kind === 'done' ? '✦ Free roam' : '★ ' + qd + ' paces ' + compassWord(Math.atan2(q.x - S.px, q.z - S.pz));
  const hour = Math.floor(S.dayT * 24), min = Math.floor((S.dayT * 24 - hour) * 60);
  $('clock').textContent = '🕐 ' + String(hour).padStart(2, '0') + ':' + String(min).padStart(2, '0') +
    ' · ' + S.weather + ' · ' + S.region;
  HOTBAR.forEach((h, i) => { const el = $('slot' + i); if (el) el.querySelector('span').textContent = h[2](); });
  // compass strip
  const stripEl = $('compassStrip');
  if (!stripEl.textContent) {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    let strip = '';
    for (let r = 0; r < 3; r++) for (const d of dirs) strip += d + ' · · · ';
    stripEl.textContent = strip;
  }
  const frac = (((S.camYaw % 6.283) + 6.283) % 6.283) / 6.283;
  stripEl.style.transform = 'translateX(' + (170 - frac * 880 - 880) + 'px)';
  // boss bar
  const bossEl = $('bossBar');
  if (boss && !boss.dead && dist2d(S.px, S.pz, boss.x, boss.z) < 150) {
    bossEl.style.display = 'block';
    $('bossName').textContent = '☠ THE ASHEN COLOSSUS ☠';
    $('bossFill').style.width = clamp(boss.hp / boss.maxHp * 100, 0, 100) + '%';
  } else bossEl.style.display = 'none';
  // event banner
  const ev = $('eventBanner');
  if (S.event) {
    ev.style.display = 'block';
    $('eventKind').textContent = S.event.kind === 'meteor' ? '☄ METEOR SHOWER' :
      S.event.kind === 'caravan' ? '⚔ CARAVAN AMBUSH' : '🔥 VILLAGE INVASION';
    $('eventText').textContent = S.event.kind === 'meteor'
      ? 'Gather the fallen star shards before they cool. ' + Math.ceil(S.event.t) + 's'
      : S.event.kind === 'caravan' ? 'Defend the Guild cart on the ruins road!'
      : 'Raiders remaining: ' + S.event.left + ' — hold the village!';
  } else ev.style.display = 'none';
  // interact prompt
  const prompt = $('prompt');
  if (S.mode === 'play' && !S.dialogue) {
    const o = nearestInteract();
    if (o) { prompt.style.display = 'block'; prompt.textContent = o.label; }
    else prompt.style.display = 'none';
  } else prompt.style.display = 'none';
  drawMinimap();
}
function compassWord(ang) {
  const dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  const idx = Math.round((((Math.PI - ang) % 6.283) + 6.283) % 6.283 / 6.283 * 8) % 8;
  return dirs[idx];
}
function mapPaint(ctx, w, h, scale, cx, cz, foggy) {
  ctx.fillStyle = '#1d3a28'; ctx.fillRect(0, 0, w, h);
  const X = (x) => w / 2 + (x - cx) * scale, Y = (z) => h / 2 + (z - cz) * scale;
  // terrain tint blobs
  const blob = (x, z, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X(x), Y(z), r * scale, 0, 6.29); ctx.fill(); };
  blob(FOREST.x, FOREST.z, 165, '#1e4429'); blob(DUNES.x, DUNES.z, 180, '#c9a45e');
  blob(PEAK.x, PEAK.z, 150, '#dfe7ee'); blob(RUINS.x, RUINS.z, 105, '#7d7260');
  blob(LIGHTHOUSE.x, LIGHTHOUSE.z, 80, '#5d8f4a'); blob(VILLAGE.x, VILLAGE.z, 92, '#8fae57');
  blob(LAKE.x, LAKE.z, LAKE.r, '#3d8fc9'); blob(DUNES.x, DUNES.z, 20, '#4fa8c9');
  ctx.strokeStyle = 'rgba(176,140,90,.95)'; ctx.lineWidth = Math.max(2, scale * 5); ctx.lineCap = 'round';
  // roads (drawn from the same polylines the terrain uses)
  const roads = [
    [[VILLAGE.x, VILLAGE.z], [6, 58], [DOCK.x, DOCK.z], [128, 18], [196, -16], [262, -44], [LIGHTHOUSE.x - 8, LIGHTHOUSE.z + 6]],
    [[VILLAGE.x, VILLAGE.z], [30, -6], [118, -92], [196, -176], [RUINS.x - 14, RUINS.z + 18]],
    [[VILLAGE.x, VILLAGE.z], [-70, 150], [-58, 238], [-6, 318], [DUNES.x, DUNES.z]],
    [[VILLAGE.x, VILLAGE.z], [-140, 96], [-206, 128], [FOREST.x + 16, FOREST.z]],
    [[VILLAGE.x, VILLAGE.z], [-128, -38], [-198, -132], [-268, -224], [PEAK.x + 34, PEAK.z + 40]],
  ];
  for (const road of roads) {
    ctx.beginPath();
    road.forEach(([x, z], i) => i ? ctx.lineTo(X(x), Y(z)) : ctx.moveTo(X(x), Y(z)));
    ctx.stroke();
  }
  if (foggy) {
    const cell = 26;
    ctx.fillStyle = 'rgba(16,20,32,.88)';
    for (let gx = -480; gx < 480; gx += cell) for (let gz = -480; gz < 480; gz += cell) {
      if (fogCells.has(Math.floor(gx / cell) + ',' + Math.floor(gz / cell))) continue;
      const px = X(gx), py = Y(gz);
      if (px < -cell * scale || py < -cell * scale || px > w + cell * scale || py > h + cell * scale) continue;
      ctx.fillRect(px, py, cell * scale + 1, cell * scale + 1);
    }
  }
  ctx.textAlign = 'center';
  for (const lm of LANDMARKS) {
    const known = !foggy || fogCells.has(Math.floor(lm.x / 26) + ',' + Math.floor(lm.z / 26));
    if (!known && foggy) continue;
    ctx.font = Math.max(13, scale * 30) + 'px Georgia';
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(lm.icon, X(lm.x), Y(lm.z) + 5);
    if (scale > 0.48 && w > 500) {
      ctx.font = '13px Georgia'; ctx.fillStyle = '#ffe9b8';
      ctx.fillText(lm.name, X(lm.x), Y(lm.z) + 22);
    }
  }
  const q = currentQuest();
  if (q.kind !== 'done') {
    ctx.font = 'bold ' + Math.max(16, scale * 36) + 'px Georgia';
    ctx.fillStyle = '#ffd23d';
    ctx.fillText('★', X(q.x), Y(q.z) + 6);
  }
  if (S.event && S.event.kind === 'meteor') {
    ctx.fillStyle = '#aee9ff'; ctx.font = '15px Georgia';
    for (const sh of S.event.shards) if (!sh.taken) ctx.fillText('✦', X(sh.x), Y(sh.z));
  }
  // player arrow
  ctx.save();
  ctx.translate(X(S.px), Y(S.pz));
  ctx.rotate(Math.atan2(Math.sin(S.ry), -Math.cos(S.ry)) + Math.PI);
  ctx.fillStyle = '#ff4655';
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 15px Georgia';
  ctx.fillText('N', w - 18, 22);
}
function drawMinimap() {
  const ctx = $('minimap').getContext('2d');
  mapPaint(ctx, 308, 308, 0.62, S.px, S.pz, false);
}
function drawBigMap() {
  const ctx = $('mapCanvas').getContext('2d');
  mapPaint(ctx, 720, 500, 0.52, 0, 6, true);
}
function refreshJournal() {
  const q = currentQuest();
  const honours = HONOURS.map(([id, name, desc]) =>
    '<li class="' + (S.honours.includes(id) ? 'done' : '') + '">' +
    (S.honours.includes(id) ? '✓ ' : '○ ') + '<b>' + name + '</b> — ' + desc + '</li>').join('');
  $('journalGrid').innerHTML =
    '<div><h3>Main Quest</h3><p><b>' + q.title + '</b><br>' + q.text + '</p>' +
    '<h3>Faction Reputation</h3><ul>' +
    Object.entries(S.rep).map(([k, v]) => '<li>' + k + ': <b>' + v + '</b></li>').join('') + '</ul>' +
    '<h3>Discoveries</h3><p>' + S.discovered.join(' · ') + '</p></div>' +
    '<div><h3>Honours (' + S.honours.length + '/' + HONOURS.length + ')</h3><ul>' + honours + '</ul>' +
    '<p>Level ' + S.level + ' · ' + S.kills + ' foes defeated · ' + S.fishCaught + ' fish · ' +
    S.crafted + ' crafted · ' + S.gold + ' gold</p></div>';
}
function refreshPause() {
  $('pauseStats').textContent = 'Level ' + S.level + ' · ' + currentQuest().title + ' · ' +
    S.gold + ' gold · ' + S.discovered.length + ' regions discovered · progress saves automatically.';
}

// ---------------- start, buttons, screenshot presets ----------------
function startGame(continued) {
  sound.ensure();
  if (continued && loadGame()) toast('Welcome back to Embervale, Rowan.', 4);
  closeOverlays();
  S.mode = 'play';
  showRegion(regionAt(S.px, S.pz));
  refreshHud();
  if (!continued && S.quest === 0) toast('Follow the gold beacon — Elder Maren waits by the well.', 5);
}
$('startBtn').onclick = () => { localStorage.removeItem(SAVE_KEY); S = freshState(); S.py = groundHeight(S.px, S.pz); populateWorld(); boss = null; fogCells = new Set(); startGame(false); };
$('continueBtn').onclick = () => startGame(true);
$('helpBtn').onclick = () => { sound.ensure(); showOverlay('help'); };
$('helpClose').onclick = () => { closeOverlays(); if (S.mode !== 'play') { $('title').style.display = 'flex'; } };
$('resumeBtn').onclick = () => { S.mode = 'play'; closeOverlays(); };
$('saveBtn').onclick = () => { saveGame(); toast('Saved.'); };
$('newBtn').onclick = () => { localStorage.removeItem(SAVE_KEY); location.reload(); };
$('reviveBtn').onclick = () => {
  closeOverlays(); S.mode = 'play';
  S.hp = S.maxHp; S.mp = S.maxMp; S.mount = 'foot';
  S.px = SHRINE.x; S.pz = SHRINE.z + 10; S.py = groundHeight(S.px, S.pz);
  S.gold = Math.max(0, S.gold - 25);
  toast('You wake at the Wayfarer Shrine (-25 gold).', 4);
};
$('journalClose').onclick = () => { closeOverlays(); S.mode = 'play'; };
$('craftClose').onclick = () => { closeOverlays(); S.mode = 'play'; saveGame(); };

function applyShotPreset(name) {
  // Deterministic staged scenes for the entry screenshots (?shot=cover|map|combat|night)
  S.mode = 'play'; closeOverlays();
  S.level = 7; S.hp = 168; S.maxHp = 190; S.mp = 82; S.maxMp = 96; S.gold = 385;
  S.xp = 240; S.xpNext = 420; S.mats = { herb: 5, wood: 4, ore: 3, fish: 3, shard: 2 };
  S.discovered = ['Ember Village', 'Mirror Lake', 'Beacon Hill', 'Whisperwood', 'Suncrest Dunes', 'The Ashen Ruins', 'Frostspire Peak'];
  if (name === 'cover') {
    // Golden hour on the village rise: hero large in the foreground, horse at
    // his side, village centre-frame, lake + lighthouse beyond.
    S.dayT = 0.73; S.weather = 'clear'; S.quest = 1; S.questCount = 1;
    S.px = -132; S.pz = 160; S.py = groundHeight(S.px, S.pz);
    S.ry = 1.98; S.camYaw = 1.98; S.camPitch = 0.3; S.camDist = 12;
    S.horseX = -125; S.horseZ = 167; S.horseRy = 2.2;
    S.region = 'Ember Village';
    revealMap(260);
  } else if (name === 'map') {
    S.dayT = 0.46; S.quest = 3; S.questCount = 0;
    S.px = -40; S.pz = 58; S.py = groundHeight(S.px, S.pz);
    S.ry = 1.9; S.camYaw = 1.9; S.camPitch = 0.3; S.camDist = 16;
    S.horseX = -34; S.horseZ = 64; S.horseRy = 1.2;
    for (let gx = -480; gx < 480; gx += 26) for (let gz = -480; gz < 480; gz += 26)
      if (Math.hypot(gx, gz) < 445) fogCells.add(Math.floor(gx / 26) + ',' + Math.floor(gz / 26));
    showOverlay('mapOverlay'); drawBigMap();
    S.mode = 'play';
  } else if (name === 'combat') {
    // The Colossus fully in frame at the altar, fireball mid-flight.
    S.dayT = 0.63; S.weather = 'clear'; S.quest = 5; S.questCount = 0;
    enemies = enemies.filter((e) => e.boss);
    if (!boss) boss = spawnBoss();
    boss.x = RUINS.x - 2; boss.z = RUINS.z + 36; boss.y = groundHeight(boss.x, boss.z);
    boss.ry = -0.42; boss.hp = boss.maxHp * 0.62; boss.phase = 2;
    S.px = RUINS.x - 16; S.pz = RUINS.z + 66; S.py = groundHeight(S.px, S.pz);
    S.ry = Math.atan2(boss.x - S.px, boss.z - S.pz);
    S.camYaw = S.ry; S.camPitch = 0.22; S.camDist = 16;
    S.attackT = 0.2;
    projectiles.push({ kind: 'fire', x: S.px + Math.sin(S.ry) * 9, y: S.py + 4.6, z: S.pz + Math.cos(S.ry) * 9,
      vx: Math.sin(S.ry) * 30, vy: 1, vz: Math.cos(S.ry) * 30, life: 1.4, dmg: 30 });
    for (let i = 0; i < 12; i++)
      particles.push({ x: S.px + Math.sin(S.ry) * (3 + i * 0.24), y: S.py + 3.4 + i * 0.05, z: S.pz + Math.cos(S.ry) * (3 + i * 0.24),
        vx: 0, vy: 0.8, vz: 0, life: 0.9, maxLife: 0.9, col: i % 2 ? '#ff9c46' : '#ffd23d', size: 0.34, grav: 0 });
    S.region = 'The Ashen Ruins';
    revealMap(200);
  } else if (name === 'night') {
    // Meteor shower over the lamplit village, hero + horse by the well.
    S.dayT = 0.015; S.weather = 'clear'; S.quest = 2; S.questCount = 1;
    S.px = -66; S.pz = 84; S.py = groundHeight(S.px, S.pz);
    S.ry = 2.9; S.camYaw = 2.9; S.camPitch = 0.26; S.camDist = 15;
    S.horseX = -61; S.horseZ = 88; S.horseRy = 2.7;
    S.torchOn = true; S.lantern = true;
    S.event = { kind: 'meteor', t: 60, shards: [{ x: -30, z: 40, taken: false }, { x: -84, z: 30, taken: false }] };
    S.region = 'Ember Village';
    revealMap(240);
  }
  refreshHud();
}

// ---------------- boot + main loop ----------------
if (SHOT) applyShotPreset(SHOT);
else {
  $('title').style.display = 'flex';
  S.mode = 'title';
  // title backdrop: slow orbit over the village at golden hour
  S.dayT = 0.7; S.px = -104; S.pz = 122; S.py = groundHeight(S.px, S.pz);
  S.ry = 2.62; S.camYaw = 2.62; S.camPitch = 0.24; S.camDist = 20;
  S.horseX = -99.5; S.horseZ = 126.5; S.horseRy = 2.5;
  revealMap(200);
  refreshHud();
}
let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastT) / 1000);
  lastT = now;
  if (S.mode === 'title') {
    S.time += dt;
    S.camYaw = 2.62 + Math.sin(S.time * 0.07) * 0.22;
    updateParticles(dt);
    for (const c of clouds) { c.x += c.v * dt; if (c.x > 560) c.x = -560; }
  } else {
    update(dt);
  }
  drawScene();
}
requestAnimationFrame(frame);

// Test / automation hooks (also handy for curious players in the console).
window.EMBERVALE = {
  state: () => ({ mode: S.mode, px: S.px, pz: S.pz, hp: S.hp, quest: S.quest, questCount: S.questCount,
    mount: S.mount, horseX: S.horseX, horseZ: S.horseZ, kills: S.kills, gold: S.gold, level: S.level, region: S.region,
    dialogue: !!S.dialogue, enemies: enemies.filter((e) => !e.dead).length, boss: !!boss,
    saved: !!localStorage.getItem(SAVE_KEY) }),
  start: () => startGame(false),
  teleport: (x, z) => { S.px = x; S.pz = z; S.py = groundHeight(x, z); },
  face: (ry) => { S.ry = ry; S.camYaw = ry; },
  press: (code) => onKeyPress(code),
  hold: (code, down) => { keys[code] = down; },
  save: () => saveGame(),
  shot: (name) => applyShotPreset(name),
};
