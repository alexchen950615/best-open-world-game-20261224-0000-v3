// actors.js — every living thing, built from boxes/cones: hero, villagers,
// horse, boat, wildlife, five enemy kinds and the Ashen Colossus boss.
import { hexRgb, shade } from './render.js';

const C = (h) => hexRgb(h);

// A stylised person: legs, tunic, arms, head, hair/hat, optional cloak,
// sword, shield, staff, bow. `walk` is a phase; `attack` 0..1 swings the arm.
export function drawFigure(g, o) {
  const s = o.scale || 1, walk = o.walk || 0, sw = Math.sin(walk) * (o.moving ? 0.75 : 0.04);
  const bob = o.moving ? Math.abs(Math.sin(walk)) * 0.09 : Math.sin(o.time * 1.6 + (o.seed || 0)) * 0.02;
  const base = { x: o.x, y: o.y + bob * s, z: o.z, ry: o.ry };
  const legC = C(o.legs || '#4a3b2c'), skin = C(o.skin || '#e8b48c');
  const tunic = C(o.tunic || '#7d4a2b'), hair = C(o.hair || '#4a2f1d');
  const leg = (side, phase) => g.box(0.34 * s, 1.05 * s, 0.38 * s, legC,
    { ...base, x: o.x + Math.cos(o.ry) * side * 0.24 * s, z: o.z - Math.sin(o.ry) * side * 0.24 * s, rx: phase });
  leg(-1, sw); leg(1, -sw);
  g.box(0.95 * s, 1.15 * s, 0.58 * s, tunic, { ...base, y: base.y + 1.02 * s });           // torso
  g.box(0.99 * s, 0.2 * s, 0.62 * s, C('#3a2a1a'), { ...base, y: base.y + 1.5 * s });       // belt
  if (o.cloak) g.box(1.05 * s, 1.9 * s, 0.16 * s, C(o.cloak),
    { ...base, x: o.x - Math.sin(o.ry) * 0.42 * s, z: o.z - Math.cos(o.ry) * 0.42 * s, y: base.y + 0.42 * s, rx: 0.13 + (o.moving ? 0.22 : 0) });
  const armSwing = o.attack ? -2.4 * Math.sin(Math.min(1, o.attack) * Math.PI) : -sw * 0.8;
  const arm = (side, phase) => {
    const ax = o.x + Math.cos(o.ry) * side * 0.66 * s, az = o.z - Math.sin(o.ry) * side * 0.66 * s;
    g.box(0.3 * s, 1.0 * s, 0.34 * s, tunic, { x: ax, y: base.y + 1.18 * s, z: az, ry: o.ry, rx: phase });
    return [ax + Math.sin(o.ry) * Math.sin(-phase) * 0.95 * s,
      base.y + 1.18 * s + Math.cos(phase) * 0 + (phase < -1 ? 1.5 : 0.12) * s,
      az + Math.cos(o.ry) * Math.sin(-phase) * 0.95 * s];
  };
  arm(-1, sw * 0.8);
  const hand = arm(1, armSwing);
  g.box(0.62 * s, 0.68 * s, 0.62 * s, skin, { ...base, y: base.y + 2.2 * s });              // head
  g.box(0.68 * s, 0.3 * s, 0.68 * s, hair, { ...base, y: base.y + 2.72 * s });               // hair
  if (o.hat) { g.cyl(0.62 * s, 0.72 * s, 0.14 * s, 10, C(o.hat), { ...base, y: base.y + 2.86 * s });
    g.cone(0.5 * s, 0.85 * s, 10, C(o.hat), { ...base, y: base.y + 2.95 * s }); }
  if (o.sword) {
    const a = o.attack ? -2.4 * Math.sin(Math.min(1, o.attack) * Math.PI) : 0.5;
    g.box(0.09 * s, 1.7 * s, 0.2 * s, C('#dfe8f2'),
      { x: hand[0], y: hand[1], z: hand[2], ry: o.ry, rx: a + 2.15 });
    g.box(0.34 * s, 0.1 * s, 0.3 * s, C('#c9a227'), { x: hand[0], y: hand[1] + 0.1 * s, z: hand[2], ry: o.ry });
  }
  if (o.shield) {
    const sx = o.x - Math.cos(o.ry) * 0.85 * s + Math.sin(o.ry) * 0.3 * s;
    const sz = o.z + Math.sin(o.ry) * 0.85 * s + Math.cos(o.ry) * 0.3 * s;
    g.cyl(0.62 * s, 0.62 * s, 0.14 * s, 12, C('#8c3a2b'), { x: sx, y: base.y + 1.05 * s, z: sz, rx: Math.PI / 2, ry: o.ry });
    g.sphere(0.2 * s, 8, C('#c9a227'), { x: sx, y: base.y + 1.45 * s, z: sz });
  }
  if (o.staff) g.cyl(0.06 * s, 0.08 * s, 2.7 * s, 6, C('#5d4023'),
    { x: hand[0], y: base.y + 0.2 * s, z: hand[2] });
  if (o.glow) g.sphere(0.22 * s, 8, C(o.glow), { x: hand[0], y: base.y + 2.9 * s, z: hand[2] });
}

export function drawHorse(g, o) {
  const s = o.scale || 1, ph = o.walk || 0, gallop = o.moving ? Math.sin(ph) : 0;
  const bob = o.moving ? Math.abs(Math.sin(ph)) * 0.16 : 0;
  const coat = C(o.coat || '#7a4a28'), dark = C('#3d2817');
  const at = (lx, ly, lz) => [o.x + Math.cos(o.ry) * lx + Math.sin(o.ry) * lz,
    o.y + ly + bob, o.z - Math.sin(o.ry) * lx + Math.cos(o.ry) * lz];
  let p = at(0, 1.55 * s, 0);
  g.box(1.05 * s, 1.05 * s, 2.7 * s, coat, { x: p[0], y: p[1] - 0.5 * s, z: p[2], ry: o.ry, rx: gallop * 0.06 });
  p = at(0, 2.35 * s, 1.55 * s); // neck
  g.box(0.55 * s, 1.5 * s, 0.7 * s, coat, { x: p[0], y: p[1] - 0.6 * s, z: p[2], ry: o.ry, rx: -0.65 });
  p = at(0, 2.95 * s, 2.25 * s); // head
  g.box(0.48 * s, 0.55 * s, 1.25 * s, coat, { x: p[0], y: p[1] - 0.25 * s, z: p[2], ry: o.ry, rx: 0.35 });
  g.box(0.5 * s, 0.3 * s, 0.4 * s, dark, { x: p[0], y: p[1] - 0.42 * s, z: p[2] + Math.cos(o.ry) * 0.55 * s, ry: o.ry });
  for (const side of [-1, 1]) { // ears + mane
    p = at(side * 0.2 * s, 3.35 * s, 1.95 * s);
    g.cone(0.13 * s, 0.42 * s, 5, dark, { x: p[0], y: p[1], z: p[2], ry: o.ry });
  }
  p = at(0, 2.6 * s, 1.25 * s);
  g.box(0.2 * s, 1.6 * s, 0.55 * s, dark, { x: p[0], y: p[1] - 0.7 * s, z: p[2], ry: o.ry, rx: -0.65 });
  p = at(0, 2.15 * s, -1.5 * s); // tail
  g.box(0.26 * s, 1.7 * s, 0.3 * s, dark, { x: p[0], y: p[1] - 1.55 * s, z: p[2], ry: o.ry, rx: 0.35 + gallop * 0.15 });
  const legs = [[-0.38, 1.05, 0], [0.38, 1.05, Math.PI], [-0.38, -1.05, Math.PI], [0.38, -1.05, 0]];
  for (const [lx, lz, off] of legs) {
    p = at(lx * s, 0, lz * s);
    const swing = o.moving ? Math.sin(ph + off) * 0.85 : 0;
    g.box(0.3 * s, 1.6 * s, 0.34 * s, coat, { x: p[0], y: o.y + 0.05, z: p[2], ry: o.ry, rx: swing });
    g.box(0.34 * s, 0.22 * s, 0.4 * s, dark, { x: p[0] + Math.sin(o.ry) * Math.sin(swing) * 1.4 * s, y: o.y, z: p[2] + Math.cos(o.ry) * Math.sin(swing) * 1.4 * s, ry: o.ry });
  }
  p = at(0, 2.12 * s, 0.1 * s); // saddle + blanket
  g.box(1.25 * s, 0.22 * s, 1.35 * s, C('#a33b3b'), { x: p[0], y: p[1] - 0.18 * s, z: p[2], ry: o.ry });
  g.box(0.95 * s, 0.3 * s, 1.05 * s, C('#5d3a1e'), { x: p[0], y: p[1], z: p[2], ry: o.ry });
  if (o.rider) drawFigure(g, { x: o.x, y: o.y + 2.05 * s + bob, z: o.z, ry: o.ry, time: o.time,
    tunic: '#2e6b6b', cloak: '#8c2f39', hair: '#2c1c10', sword: true, shield: true, scale: 0.98 });
}

export function drawBoat(g, o) {
  const bob = Math.sin(o.time * 1.3) * 0.12, tilt = Math.sin(o.time * 0.9) * 0.03;
  const hull = C('#7d5230'), trim = C('#a97a45');
  g.box(2.4, 0.9, 6.4, hull, { x: o.x, y: o.y + bob, z: o.z, ry: o.ry, rz: tilt });
  g.box(1.7, 0.8, 1.6, hull, { x: o.x + Math.sin(o.ry) * 3.7, y: o.y + 0.25 + bob, z: o.z + Math.cos(o.ry) * 3.7, ry: o.ry, rx: -0.4 });
  g.box(2.7, 0.28, 6.7, trim, { x: o.x, y: o.y + 0.85 + bob, z: o.z, ry: o.ry, rz: tilt });
  g.cyl(0.09, 0.11, 5.2, 6, C('#5d4023'), { x: o.x, y: o.y + 0.8 + bob, z: o.z, ry: o.ry });
  // triangular sail
  const top = [o.x, o.y + 5.7 + bob, o.z];
  const a = [o.x - Math.sin(o.ry) * 2.6, o.y + 1.3 + bob, o.z - Math.cos(o.ry) * 2.6];
  const b = [o.x + Math.cos(o.ry) * 0.15, o.y + 1.3 + bob, o.z - Math.sin(o.ry) * 0.15];
  g.tri(top, a, b, C('#f3e5c3')); g.tri(top, b, a, shade('#e2cfae', 0.92));
  g.box(0.9, 0.5, 0.06, C('#a33b3b'), { x: o.x + Math.cos(o.ry) * 0.5, y: o.y + 5.45 + bob, z: o.z - Math.sin(o.ry) * 0.5, ry: o.ry });
  if (o.rider) drawFigure(g, { x: o.x - Math.sin(o.ry) * 1.4, y: o.y + 1.05 + bob, z: o.z - Math.cos(o.ry) * 1.4,
    ry: o.ry, time: o.time, tunic: '#2e6b6b', cloak: '#8c2f39', hair: '#2c1c10', scale: 0.98 });
}

export function drawDeer(g, o) {
  const s = 0.9, ph = o.walk || 0;
  const coat = C('#a97a4e');
  g.box(0.8 * s, 0.85 * s, 1.9 * s, coat, { x: o.x, y: o.y + 1.05 * s, z: o.z, ry: o.ry });
  const hx = o.x + Math.sin(o.ry) * 1.25 * s, hz = o.z + Math.cos(o.ry) * 1.25 * s;
  g.box(0.4 * s, 0.95 * s, 0.45 * s, coat, { x: hx, y: o.y + 1.7 * s, z: hz, ry: o.ry, rx: -0.5 });
  g.box(0.42 * s, 0.45 * s, 0.85 * s, coat, { x: hx + Math.sin(o.ry) * 0.4, y: o.y + 2.45 * s, z: hz + Math.cos(o.ry) * 0.4, ry: o.ry });
  for (const side of [-1, 1])
    g.cyl(0.035, 0.05, 0.95, 4, C('#e8dcc0'), { x: hx + Math.cos(o.ry) * side * 0.22, y: o.y + 2.75 * s, z: hz - Math.sin(o.ry) * side * 0.22, rz: side * 0.5 });
  for (const [lx, lz, off] of [[-0.28, 0.7, 0], [0.28, 0.7, 3.1], [-0.28, -0.7, 3.1], [0.28, -0.7, 0]]) {
    const px = o.x + Math.cos(o.ry) * lx + Math.sin(o.ry) * lz;
    const pz = o.z - Math.sin(o.ry) * lx + Math.cos(o.ry) * lz;
    g.box(0.2, 1.25, 0.22, coat, { x: px, y: o.y, z: pz, ry: o.ry, rx: o.moving ? Math.sin(ph + off) * 0.6 : 0 });
  }
  g.box(0.3, 0.5, 0.18, C('#f3e5c3'), { x: o.x - Math.sin(o.ry) * 1.05, y: o.y + 1.6, z: o.z - Math.cos(o.ry) * 1.05, ry: o.ry });
}

export function drawEnemy(g, e, time) {
  const flash = e.flash > 0;
  const tint = (hex) => flash ? C('#ffffff') : C(hex);
  if (e.kind === 'slime') {
    const sq = 1 + Math.sin(time * 6 + e.seed) * 0.16;
    g.sphere(0.95 * e.scale, 10, tint('#58c96b'), { x: e.x, y: e.y - 0.25, z: e.z, s: [sq, 2 - sq, sq] }, 0.92);
    g.sphere(0.16, 6, C('#12351a'), { x: e.x + Math.sin(e.ry) * 0.8 + Math.cos(e.ry) * 0.3, y: e.y + 0.75, z: e.z + Math.cos(e.ry) * 0.8 - Math.sin(e.ry) * 0.3 });
    g.sphere(0.16, 6, C('#12351a'), { x: e.x + Math.sin(e.ry) * 0.8 - Math.cos(e.ry) * 0.3, y: e.y + 0.75, z: e.z + Math.cos(e.ry) * 0.8 + Math.sin(e.ry) * 0.3 });
  } else if (e.kind === 'wolf') {
    const ph = e.walk || 0;
    g.box(0.75, 0.8, 1.9, tint('#5d6068'), { x: e.x, y: e.y + 0.85, z: e.z, ry: e.ry });
    const hx = e.x + Math.sin(e.ry) * 1.3, hz = e.z + Math.cos(e.ry) * 1.3;
    g.box(0.55, 0.55, 0.95, tint('#6b6f78'), { x: hx, y: e.y + 1.35, z: hz, ry: e.ry, rx: 0.25 });
    g.box(0.4, 0.3, 0.5, tint('#3c3f45'), { x: hx + Math.sin(e.ry) * 0.65, y: e.y + 1.2, z: hz + Math.cos(e.ry) * 0.65, ry: e.ry });
    for (const side of [-1, 1]) g.cone(0.14, 0.4, 4, tint('#3c3f45'),
      { x: hx + Math.cos(e.ry) * side * 0.2, y: e.y + 1.85, z: hz - Math.sin(e.ry) * side * 0.2 });
    for (const [lx, lz, off] of [[-0.26, 0.65, 0], [0.26, 0.65, 3.1], [-0.26, -0.65, 3.1], [0.26, -0.65, 0]]) {
      const px = e.x + Math.cos(e.ry) * lx + Math.sin(e.ry) * lz;
      const pz = e.z - Math.sin(e.ry) * lx + Math.cos(e.ry) * lz;
      g.box(0.2, 1.0, 0.22, tint('#4c4f56'), { x: px, y: e.y, z: pz, ry: e.ry, rx: e.moving ? Math.sin(ph + off) * 0.7 : 0 });
    }
    g.box(0.2, 1.0, 0.24, tint('#4c4f56'), { x: e.x - Math.sin(e.ry) * 1.1, y: e.y + 0.9, z: e.z - Math.cos(e.ry) * 1.1, ry: e.ry, rx: 0.7 });
    g.sphere(0.09, 5, C('#ffcf3d'), { x: hx + Math.sin(e.ry) * 0.45 + Math.cos(e.ry) * 0.2, y: e.y + 1.6, z: hz + Math.cos(e.ry) * 0.45 - Math.sin(e.ry) * 0.2 });
    g.sphere(0.09, 5, C('#ffcf3d'), { x: hx + Math.sin(e.ry) * 0.45 - Math.cos(e.ry) * 0.2, y: e.y + 1.6, z: hz + Math.cos(e.ry) * 0.45 + Math.sin(e.ry) * 0.2 });
  } else if (e.kind === 'skeleton') {
    drawFigure(g, { x: e.x, y: e.y, z: e.z, ry: e.ry, time, walk: e.walk, moving: e.moving,
      skin: flash ? '#ffffff' : '#e9e4d2', hair: '#e9e4d2', tunic: flash ? '#ffffff' : '#8f8a76',
      legs: '#cfc9b4', sword: true, shield: true, scale: e.scale, seed: e.seed, attack: e.attackAnim });
    g.sphere(0.13, 6, C('#ff4655'), { x: e.x + Math.sin(e.ry) * 0.34 + Math.cos(e.ry) * 0.16, y: e.y + 2.55 * e.scale, z: e.z + Math.cos(e.ry) * 0.34 - Math.sin(e.ry) * 0.16 });
    g.sphere(0.13, 6, C('#ff4655'), { x: e.x + Math.sin(e.ry) * 0.34 - Math.cos(e.ry) * 0.16, y: e.y + 2.55 * e.scale, z: e.z + Math.cos(e.ry) * 0.34 + Math.sin(e.ry) * 0.16 });
  } else if (e.kind === 'bandit') {
    drawFigure(g, { x: e.x, y: e.y, z: e.z, ry: e.ry, time, walk: e.walk, moving: e.moving,
      tunic: flash ? '#ffffff' : '#5d3a4a', legs: '#33261e', hair: '#1c1410', hat: '#33261e',
      cloak: '#3a2430', sword: true, scale: e.scale, seed: e.seed, attack: e.attackAnim });
  } else if (e.kind === 'golem') {
    const s = e.scale, rock = tint('#7a7268'), moss = tint('#5d7d3a');
    g.box(1.9 * s, 2.0 * s, 1.3 * s, rock, { x: e.x, y: e.y + 1.5 * s, z: e.z, ry: e.ry });
    g.box(1.1 * s, 1.0 * s, 1.1 * s, rock, { x: e.x, y: e.y + 3.55 * s, z: e.z, ry: e.ry });
    g.box(1.2 * s, 0.35 * s, 1.2 * s, moss, { x: e.x, y: e.y + 4.5 * s, z: e.z, ry: e.ry });
    for (const side of [-1, 1]) {
      const ax = e.x + Math.cos(e.ry) * side * 1.35 * s, az = e.z - Math.sin(e.ry) * side * 1.35 * s;
      const raise = e.attackAnim ? Math.sin(Math.min(1, e.attackAnim) * Math.PI) * -2.2 : Math.sin(e.walk || 0) * 0.3 * side;
      g.box(0.75 * s, 2.5 * s, 0.85 * s, rock, { x: ax, y: e.y + 1.15 * s, z: az, ry: e.ry, rx: raise });
      const lx = e.x + Math.cos(e.ry) * side * 0.55 * s, lz = e.z - Math.sin(e.ry) * side * 0.55 * s;
      g.box(0.8 * s, 1.6 * s, 0.9 * s, rock, { x: lx, y: e.y, z: lz, ry: e.ry, rx: e.moving ? Math.sin((e.walk || 0) + side) * 0.4 : 0 });
    }
    g.sphere(0.34 * s, 8, C('#ffb84d'), { x: e.x + Math.sin(e.ry) * 0.72 * s, y: e.y + 2.6 * s, z: e.z + Math.cos(e.ry) * 0.72 * s });
    g.sphere(0.14 * s, 6, C('#ff7a3d'), { x: e.x + Math.sin(e.ry) * 0.58 * s + Math.cos(e.ry) * 0.26 * s, y: e.y + 4.05 * s, z: e.z + Math.cos(e.ry) * 0.58 * s - Math.sin(e.ry) * 0.26 * s });
    g.sphere(0.14 * s, 6, C('#ff7a3d'), { x: e.x + Math.sin(e.ry) * 0.58 * s - Math.cos(e.ry) * 0.26 * s, y: e.y + 4.05 * s, z: e.z + Math.cos(e.ry) * 0.58 * s + Math.sin(e.ry) * 0.26 * s });
  }
}

// The Ashen Colossus: a winged stone titan wreathed in ember cracks.
export function drawBoss(g, e, time) {
  const s = 2.05, flash = e.flash > 0;
  const rock = flash ? C('#ffffff') : C('#756355'), dark = flash ? C('#ffffff') : C('#4c3f36');
  const breathe = Math.sin(time * 1.4) * 0.12;
  g.box(2.1 * s, 2.3 * s, 1.45 * s, rock, { x: e.x, y: e.y + 1.7 * s + breathe, z: e.z, ry: e.ry });
  g.box(1.25 * s, 1.15 * s, 1.25 * s, dark, { x: e.x, y: e.y + 4.05 * s + breathe, z: e.z, ry: e.ry });
  for (const side of [-1, 1]) { // horns
    const hx = e.x + Math.cos(e.ry) * side * 0.85 * s, hz = e.z - Math.sin(e.ry) * side * 0.85 * s;
    g.cone(0.3 * s, 1.7 * s, 6, C('#d9c9a8'), { x: hx, y: e.y + 4.9 * s + breathe, z: hz, ry: e.ry, rz: side * 0.85 });
    // great ember wings: three fanned membranes per side
    for (let w = 0; w < 3; w++) {
      const flap = Math.sin(time * 2.1 + w * 0.5) * 0.14;
      const wx = e.x + Math.cos(e.ry) * side * (1.35 + w * 1.05) * s - Math.sin(e.ry) * 0.95 * s;
      const wz = e.z - Math.sin(e.ry) * side * (1.35 + w * 1.05) * s - Math.cos(e.ry) * 0.95 * s;
      g.box(2.15 * s, 0.14 * s, (2.0 - w * 0.4) * s, w === 1 ? C('#b34a28') : C('#8c3a24'),
        { x: wx, y: e.y + (4.7 + w * 0.5) * s + breathe, z: wz, ry: e.ry + side * (0.3 + w * 0.24), rz: side * (0.48 + flap) }, 0.96);
    }
    const ax = e.x + Math.cos(e.ry) * side * 1.5 * s, az = e.z - Math.sin(e.ry) * side * 1.5 * s;
    const raise = e.attackAnim ? Math.sin(Math.min(1, e.attackAnim) * Math.PI) * -2.3 : Math.sin(time * 1.1) * 0.12 * side;
    g.box(0.85 * s, 2.9 * s, 0.95 * s, rock, { x: ax, y: e.y + 1.25 * s, z: az, ry: e.ry, rx: raise });
    g.sphere(0.55 * s, 8, dark, { x: ax + Math.sin(e.ry) * Math.sin(-raise) * 2.6 * s, y: e.y + 1.1 * s + (raise < -1 ? 3.4 * s : 0), z: az + Math.cos(e.ry) * Math.sin(-raise) * 2.6 * s });
    const lx = e.x + Math.cos(e.ry) * side * 0.62 * s, lz = e.z - Math.sin(e.ry) * side * 0.62 * s;
    g.box(0.92 * s, 1.85 * s, 1.0 * s, dark, { x: lx, y: e.y, z: lz, ry: e.ry, rx: e.moving ? Math.sin((e.walk || 0) + side) * 0.35 : 0 });
  }
  // ember core + cracks + eyes (emissive pass draws these again bright)
  g.sphere(0.52 * s, 10, C('#ff8c3d'), { x: e.x + Math.sin(e.ry) * 0.82 * s, y: e.y + 2.9 * s + breathe, z: e.z + Math.cos(e.ry) * 0.82 * s });
  g.box(0.16 * s, 1.5 * s, 0.1 * s, C('#ffb84d'), { x: e.x + Math.sin(e.ry) * 0.78 * s + Math.cos(e.ry) * 0.5 * s, y: e.y + 2.2 * s, z: e.z + Math.cos(e.ry) * 0.78 * s - Math.sin(e.ry) * 0.5 * s, ry: e.ry, rz: 0.4 });
  g.box(0.16 * s, 1.2 * s, 0.1 * s, C('#ffb84d'), { x: e.x + Math.sin(e.ry) * 0.78 * s - Math.cos(e.ry) * 0.55 * s, y: e.y + 2.5 * s, z: e.z + Math.cos(e.ry) * 0.78 * s + Math.sin(e.ry) * 0.55 * s, ry: e.ry, rz: -0.5 });
  for (const side of [-1, 1])
    g.sphere(0.17 * s, 6, C('#ffd23d'), { x: e.x + Math.sin(e.ry) * 0.66 * s + Math.cos(e.ry) * side * 0.3 * s, y: e.y + 4.65 * s + breathe, z: e.z + Math.cos(e.ry) * 0.66 * s - Math.sin(e.ry) * side * 0.3 * s });
  g.cone(0.5 * s, 2.6 * s, 6, dark, { x: e.x - Math.sin(e.ry) * 0.95 * s, y: e.y + 1.4 * s, z: e.z - Math.cos(e.ry) * 0.95 * s, ry: e.ry, rx: 1.15 }); // tail spike
}
