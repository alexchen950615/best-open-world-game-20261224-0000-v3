// render.js — a small hand-written WebGL renderer: merged static world,
// dynamic box/cone/cylinder figures, gradient sky, fog, lambert sun light.
import { groundHeight, roadDistance, LAKE, VILLAGE, DUNES, FOREST, clamp, lerp } from './world.js';

export function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
export function mixc(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
export function shade(hex, f) { const c = hexRgb(hex); return [c[0] * f, c[1] * f, c[2] * f]; }

// ---- tiny mat4 (column-major) ----
export function perspective(fov, asp, near, far) {
  const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
  return [f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
}
export function lookAt(e, c, up) {
  let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
  let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
    -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1];
}
export function mul4(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
    for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}

// ---- geometry builder: positions, normals, colours, alpha ----
export class Geo {
  constructor() { this.v = []; }
  tri(a, b, c, col, alpha = 1) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const p of [a, b, c]) this.v.push(p[0], p[1], p[2], nx, ny, nz, col[0], col[1], col[2], alpha);
  }
  quad(a, b, c, d, col, alpha = 1) { this.tri(a, b, c, col, alpha); this.tri(a, c, d, col, alpha); }
  // transform helper: rotate (rx,ry,rz), scale, translate
  xf(p, t) {
    let [x, y, z] = p;
    if (t.s) { x *= t.s[0]; y *= t.s[1]; z *= t.s[2]; }
    if (t.rx) { const c = Math.cos(t.rx), s = Math.sin(t.rx); [y, z] = [y * c - z * s, y * s + z * c]; }
    if (t.rz) { const c = Math.cos(t.rz), s = Math.sin(t.rz); [x, y] = [x * c - y * s, x * s + y * c]; }
    if (t.ry) { const c = Math.cos(t.ry), s = Math.sin(t.ry); [x, z] = [x * c + z * s, -x * s + z * c]; }
    return [x + (t.x || 0), y + (t.y || 0), z + (t.z || 0)];
  }
  box(w, h, d, col, t = {}, alpha = 1) {
    const x = w / 2, z = d / 2;
    const c = [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [-x, h, -z], [x, h, -z], [x, h, z], [-x, h, z]]
      .map((p) => this.xf(p, t));
    const f = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]];
    const tones = [0.92, 0.8, 0.86, 0.74, 1.06, 0.5];
    f.forEach((q, i) => this.quad(c[q[0]], c[q[1]], c[q[2]], c[q[3]],
      [col[0] * tones[i], col[1] * tones[i], col[2] * tones[i]], alpha));
  }
  cone(r, h, seg, col, t = {}, alpha = 1) {
    const apex = this.xf([0, h, 0], t), base = this.xf([0, 0, 0], t);
    for (let i = 0; i < seg; i++) {
      const a1 = (i / seg) * 6.2832, a2 = ((i + 1) / seg) * 6.2832;
      const p1 = this.xf([Math.cos(a1) * r, 0, Math.sin(a1) * r], t);
      const p2 = this.xf([Math.cos(a2) * r, 0, Math.sin(a2) * r], t);
      const tone = 0.82 + 0.3 * ((i % 2) ? 1 : 0.35);
      this.tri(p1, p2, apex, [col[0] * tone, col[1] * tone, col[2] * tone], alpha);
      this.tri(p2, p1, base, shade('#000000', 1), alpha);
    }
  }
  cyl(rt, rb, h, seg, col, t = {}, alpha = 1, capTop = true) {
    for (let i = 0; i < seg; i++) {
      const a1 = (i / seg) * 6.2832, a2 = ((i + 1) / seg) * 6.2832;
      const b1 = this.xf([Math.cos(a1) * rb, 0, Math.sin(a1) * rb], t);
      const b2 = this.xf([Math.cos(a2) * rb, 0, Math.sin(a2) * rb], t);
      const t1 = this.xf([Math.cos(a1) * rt, h, Math.sin(a1) * rt], t);
      const t2 = this.xf([Math.cos(a2) * rt, h, Math.sin(a2) * rt], t);
      const tone = 0.8 + 0.35 * Math.abs(Math.sin(a1 * 1.5));
      const cc = [col[0] * tone, col[1] * tone, col[2] * tone];
      this.quad(b1, b2, t2, t1, cc, alpha);
      if (capTop) this.tri(t1, t2, this.xf([0, h, 0], t), [col[0] * 1.05, col[1] * 1.05, col[2] * 1.05], alpha);
    }
  }
  sphere(r, seg, col, t = {}, alpha = 1) {
    const rings = Math.max(3, seg >> 1);
    for (let j = 0; j < rings; j++) {
      const p1 = (j / rings) * Math.PI, p2 = ((j + 1) / rings) * Math.PI;
      for (let i = 0; i < seg; i++) {
        const a1 = (i / seg) * 6.2832, a2 = ((i + 1) / seg) * 6.2832;
        const pt = (p, a) => this.xf([Math.sin(p) * Math.cos(a) * r, Math.cos(p) * r + r, Math.sin(p) * Math.sin(a) * r], t);
        const tone = 0.85 + 0.25 * Math.sin(a1 * 2 + j);
        this.quad(pt(p1, a1), pt(p1, a2), pt(p2, a2), pt(p2, a1),
          [col[0] * tone, col[1] * tone, col[2] * tone], alpha);
      }
    }
  }
  roof(w, h, d, col, t = {}) { // gable roof, ridge along x, overhang
    const x = w / 2 + 0.7, z = d / 2 + 0.7;
    const A = this.xf([-x, 0, -z], t), B = this.xf([x, 0, -z], t), C = this.xf([x, 0, z], t), D = this.xf([-x, 0, z], t);
    const E = this.xf([-x, h, 0], t), F = this.xf([x, h, 0], t);
    this.quad(A, B, F, E, shade2(col, 0.95)); this.quad(C, D, E, F, shade2(col, 0.78));
    this.tri(B, C, F, shade2(col, 0.85)); this.tri(D, A, E, shade2(col, 0.85));
  }
  disc(r, col, t = {}, alpha = 1, seg = 20) {
    const c = this.xf([0, 0, 0], t);
    for (let i = 0; i < seg; i++) {
      const a1 = (i / seg) * 6.2832, a2 = ((i + 1) / seg) * 6.2832;
      this.tri(c, this.xf([Math.cos(a1) * r, 0, Math.sin(a1) * r], t),
        this.xf([Math.cos(a2) * r, 0, Math.sin(a2) * r], t), col, alpha);
    }
  }
  ring(r1, r2, col, t = {}, alpha = 1, seg = 36) {
    for (let i = 0; i < seg; i++) {
      const a1 = (i / seg) * 6.2832, a2 = ((i + 1) / seg) * 6.2832;
      this.quad(this.xf([Math.cos(a1) * r1, 0, Math.sin(a1) * r1], t),
        this.xf([Math.cos(a2) * r1, 0, Math.sin(a2) * r1], t),
        this.xf([Math.cos(a2) * r2, 0, Math.sin(a2) * r2], t),
        this.xf([Math.cos(a1) * r2, 0, Math.sin(a1) * r2], t), col, alpha);
    }
  }
}
function shade2(c, f) { return [c[0] * f, c[1] * f, c[2] * f]; }

const VS = `attribute vec3 aPos;attribute vec3 aNor;attribute vec3 aCol;attribute float aA;
uniform mat4 uMVP;varying vec3 vCol;varying vec3 vNor;varying vec3 vPos;varying float vA;
void main(){gl_Position=uMVP*vec4(aPos,1.0);vCol=aCol;vNor=aNor;vPos=aPos;vA=aA;}`;
const FS = `precision mediump float;varying vec3 vCol;varying vec3 vNor;varying vec3 vPos;varying float vA;
uniform vec3 uSun;uniform vec3 uSunCol;uniform vec3 uAmb;uniform vec3 uFog;uniform vec3 uCam;uniform float uFogD;uniform float uEmissive;
void main(){vec3 n=normalize(vNor);float d=max(dot(n,normalize(uSun)),0.0);
vec3 col=vCol*(uAmb+uSunCol*d+vec3(0.08,0.09,0.10)*max(n.y,0.0))+vCol*uEmissive;
float dist=distance(uCam,vPos);float f=1.0-exp(-dist*uFogD);
col=mix(col,uFog,clamp(f,0.0,1.0));gl_FragColor=vec4(col,vA);}`;
const SKY_VS = `attribute vec2 aP;varying vec2 vP;void main(){vP=aP;gl_Position=vec4(aP,0.999,1.0);}`;
const SKY_FS = `precision mediump float;varying vec2 vP;uniform vec3 uTop;uniform vec3 uBot;uniform vec3 uSunCol;uniform vec2 uSunP;
void main(){float t=clamp(vP.y*0.5+0.5,0.0,1.0);vec3 c=mix(uBot,uTop,pow(t,0.75));
float d=distance(vP,uSunP);c+=uSunCol*exp(-d*3.2)*0.85;gl_FragColor=vec4(c,1.0);}`;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl;
    this.prog = this.makeProg(VS, FS);
    this.skyProg = this.makeProg(SKY_VS, SKY_FS);
    this.skyBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.dynBuf = gl.createBuffer();
    this.staticBufs = [];
    gl.enable(gl.DEPTH_TEST);
  }
  makeProg(vs, fs) {
    const gl = this.gl;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    const loc = {};
    const nA = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
    for (let i = 0; i < nA; i++) { const a = gl.getActiveAttrib(p, i); loc[a.name] = gl.getAttribLocation(p, a.name); }
    const nU = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < nU; i++) { const u = gl.getActiveUniform(p, i); loc[u.name] = gl.getUniformLocation(p, u.name); }
    return { p, loc };
  }
  upload(geo, dynamic = false) {
    const gl = this.gl, buf = dynamic ? this.dynBuf : gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.v), dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    return { buf, count: geo.v.length / 10 };
  }
  addStatic(geo, transparent = false, emissive = 0, center = null) {
    const m = this.upload(geo); m.transparent = transparent; m.emissive = emissive;
    m.center = center;
    this.staticBufs.push(m); return m;
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    const w = Math.floor(innerWidth * dpr), h = Math.floor(innerHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.aspect = this.canvas.width / this.canvas.height;
  }
  setCamera(cam, look, env) {
    this.resize();
    this.mvp = mul4(perspective(1.02, this.aspect, 0.3, 1400), lookAt(cam, look, [0, 1, 0]));
    this.cam = cam; this.env = env;
  }
  frame(cam, look, env) {
    this.setCamera(cam, look, env);
    const gl = this.gl;
    gl.clearColor(env.fog[0], env.fog[1], env.fog[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // sky gradient + sun glow
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.useProgram(this.skyProg.p);
    const sl = this.skyProg.loc;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.enableVertexAttribArray(sl.aP); gl.vertexAttribPointer(sl.aP, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(sl.uTop, env.skyTop); gl.uniform3fv(sl.uBot, env.skyBot);
    gl.uniform3fv(sl.uSunCol, env.sunGlow); gl.uniform2fv(sl.uSunP, env.sunScreen || [0, 2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(sl.aP);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    gl.useProgram(this.prog.p);
    const l = this.prog.loc;
    gl.uniformMatrix4fv(l.uMVP, false, this.mvp);
    gl.uniform3fv(l.uSun, env.sunDir); gl.uniform3fv(l.uSunCol, env.sunCol);
    gl.uniform3fv(l.uAmb, env.ambient); gl.uniform3fv(l.uFog, env.fog);
    gl.uniform3fv(l.uCam, cam); gl.uniform1f(l.uFogD, env.fogD);
  }
  drawMesh(m) {
    const gl = this.gl, l = this.prog.loc;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.buf);
    const stride = 40;
    gl.enableVertexAttribArray(l.aPos); gl.vertexAttribPointer(l.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(l.aNor); gl.vertexAttribPointer(l.aNor, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(l.aCol); gl.vertexAttribPointer(l.aCol, 3, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(l.aA); gl.vertexAttribPointer(l.aA, 1, gl.FLOAT, false, stride, 36);
    gl.uniform1f(l.uEmissive, m.emissive || 0);
    if (m.transparent) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
    gl.drawArrays(gl.TRIANGLES, 0, m.count);
    if (m.transparent) { gl.disable(gl.BLEND); gl.depthMask(true); }
  }
  drawStatic() {
    for (const m of this.staticBufs) {
      if (m.transparent) continue;
      if (m.center && Math.hypot(this.cam[0] - m.center[0], this.cam[2] - m.center[1]) > 560) continue;
      this.drawMesh(m);
    }
  }
  drawStaticTransparent() {
    for (const m of this.staticBufs) {
      if (!m.transparent) continue;
      if (m.center && Math.hypot(this.cam[0] - m.center[0], this.cam[2] - m.center[1]) > 560) continue;
      this.drawMesh(m);
    }
  }
  drawDynamic(geo, transparent = false, emissive = 0) {
    if (!geo.v.length) return;
    const m = this.upload(geo, true); m.transparent = transparent; m.emissive = emissive;
    this.drawMesh(m);
  }
  project(x, y, z) {
    const m = this.mvp;
    const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
    const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
    const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (cw <= 0.1) return null;
    return [(cx / cw * 0.5 + 0.5) * innerWidth, (0.5 - cy / cw * 0.5) * innerHeight, cw];
  }
}

// Terrain colour by biome: grass, meadow gold, sand, snow, rock, lake bed, road.
export function terrainColor(x, z, h, slope) {
  const n = 0.5 + 0.5 * Math.sin(x * 0.045 + z * 0.03) * Math.sin(x * 0.013 - z * 0.017);
  let c = mixc(hexRgb('#3e7d31'), hexRgb('#5f9c40'), n);
  c = mixc(c, hexRgb('#c9b458'), clamp((Math.sin(x * 0.008 + 2) * Math.cos(z * 0.01) - 0.42), 0, 0.34)); // golden meadow
  const dForest = Math.hypot(x - FOREST.x, z - FOREST.z);
  c = mixc(c, hexRgb('#2f6b35'), clamp((170 - dForest) / 170, 0, 0.75));
  const dDune = Math.hypot(x - DUNES.x, z - DUNES.z);
  c = mixc(c, hexRgb('#e3c07e'), clamp((190 - dDune) / 140, 0, 0.95));
  const dLake = Math.hypot(x - LAKE.x, z - LAKE.z);
  c = mixc(c, hexRgb('#e8d29a'), clamp((LAKE.r + 26 - dLake) / 30, 0, 0.95)); // sandy shore
  if (h < LAKE.waterY + 0.4) c = mixc(hexRgb('#cbb27a'), hexRgb('#5d7d6b'), clamp((LAKE.waterY - h) / 4, 0, 1));
  c = mixc(c, hexRgb('#8a7a68'), clamp((slope - 0.55) * 1.6, 0, 0.9));        // rock faces
  c = mixc(c, hexRgb('#f4f7fb'), clamp((h - 34) / 16, 0, 1));                  // snow
  const rd = roadDistance(x, z);
  if (h > LAKE.waterY + 0.3) c = mixc(c, hexRgb('#b08c5a'), clamp((4.6 - rd) / 2.6, 0, 0.92));
  const dVil = Math.hypot(x - VILLAGE.x, z - VILLAGE.z);
  c = mixc(c, hexRgb('#a9a06b'), clamp((64 - dVil) / 50, 0, 0.35));
  return c;
}

export function buildTerrain() {
  const g = new Geo(), N = 112, R = 478, step = (R * 2) / N;
  const H = [];
  for (let j = 0; j <= N; j++) { H.push([]); for (let i = 0; i <= N; i++) H[j].push(groundHeight(-R + i * step, -R + j * step)); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -R + i * step, z = -R + j * step;
    const p = [[x, H[j][i], z], [x + step, H[j][i + 1], z], [x + step, H[j + 1][i + 1], z + step], [x, H[j + 1][i], z + step]];
    const slope = Math.max(Math.abs(H[j][i + 1] - H[j][i]), Math.abs(H[j + 1][i] - H[j][i])) / step;
    const c = terrainColor(x + step / 2, z + step / 2, (H[j][i] + H[j + 1][i + 1]) / 2, slope);
    const jitter = 0.99 + 0.02 * ((i * 7 + j * 13) % 5) / 4;
    g.quad(p[0], p[3], p[2], p[1], shade2(c, jitter));
  }
  return g;
}
