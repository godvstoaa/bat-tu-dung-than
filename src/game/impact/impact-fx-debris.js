// ============================================================================
//  ĐẠO DIỄN VA CHẠM — impact-fx-debris.js · POOL MẢNH VỠ (≤ 4 InstancedMesh, họ rỗng thì ẩn → 0 lệnh vẽ).
//  chip (đá) · clod (đất / cát / tuyết) · wood (gỗ) · leaf (cỏ): mỗi họ 1 lưới ghép 3 biến thể, bản thể chọn biến thể
//  bằng thuộc tính aVar (shader lấy position / normal / màu của biến thể đó) — 1 lệnh vẽ / họ, không texture.
//  Vật lý trên CPU (SoA Float32Array, không cấp phát): đạn đạo G = 20 → nảy MỘT lần (hồi 0,25, ma sát 0,6) → nằm
//  ngửa theo pháp tuyến mặt đất (lún 28 % — chạm đất thật) 1,2–2,5 s → co lại biến mất. Mảnh đá trên dốc > 0,35
//  lăn theo chân dốc. Rơi xuống nước thì chìm. Xa người chơi > 60 m → trả khe.
// ============================================================================
import * as THREE from 'three';
import { rnd } from './impact-core.js';
import { POOL } from './impact-recipes.js';
import { restHeightAt, impactSurfaceAt, makeSurface } from './impact-surface.js';
import { srgb2lin } from './impact-fx-decal.js';

const G = 20, SHRINK = 0.35, EMBED = 0.72, SETTLE = 0.12, FAR2 = 60 * 60, TAU = Math.PI * 2;
export const DEBRIS_FAMILIES = ['chip', 'clod', 'wood', 'leaf'];

/** Lưới họ = 3 biến thể ghép chung: position / normal / color (biến thể 0) + aPosB / aNrmB / aColB + aPosC / aNrmC / aColC + aVar. */
export function familyGeometry(variants, count) {
  const v0 = variants && variants[0], v1 = variants && variants[1], v2 = variants && variants[2];
  const vs = variants && variants.length >= 3 && v0 && v1 && v2 ? [v0, v1, v2] : [v0, v0, v0];
  const n = Math.max(vs[0].pos.length, vs[1].pos.length, vs[2].pos.length) / 3;
  const pad = (src, item) => {
    const out = new Float32Array(n * item), m = Math.min(src.length, n * item); out.set(src.subarray(0, m));
    for (let i = m; i < n * item; i += item) for (let c = 0; c < item; c++) out[i + c] = src[src.length - item + c];   // đệm tam giác suy biến
    return out;
  };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pad(vs[0].pos, 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(pad(vs[0].nrm, 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(pad(vs[0].col, 3), 3));
  g.setAttribute('aPosB', new THREE.BufferAttribute(pad(vs[1].pos, 3), 3));
  g.setAttribute('aNrmB', new THREE.BufferAttribute(pad(vs[1].nrm, 3), 3));
  g.setAttribute('aColB', new THREE.BufferAttribute(pad(vs[1].col, 3), 3));
  g.setAttribute('aPosC', new THREE.BufferAttribute(pad(vs[2].pos, 3), 3));
  g.setAttribute('aNrmC', new THREE.BufferAttribute(pad(vs[2].nrm, 3), 3));
  g.setAttribute('aColC', new THREE.BufferAttribute(pad(vs[2].col, 3), 3));
  g.setAttribute('aVar', new THREE.InstancedBufferAttribute(new Float32Array(count), 1));
  return { g, tris: Math.max(vs[0].tris, vs[1].tris, vs[2].tris) };
}

/** Vá shader Lambert (và shader bóng depth): lấy position / normal / màu của biến thể aVar của từng bản thể. */
export function patchDebrisShader(sh) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
attribute vec3 aPosB; attribute vec3 aNrmB; attribute vec3 aColB;
attribute vec3 aPosC; attribute vec3 aNrmC; attribute vec3 aColC;
attribute float aVar;`)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = aVar < 0.5 ? normal : ( aVar < 1.5 ? aNrmB : aNrmC );')
    .replace('#include <begin_vertex>', 'vec3 transformed = aVar < 0.5 ? position : ( aVar < 1.5 ? aPosB : aPosC );')
    .replace('#include <color_vertex>', `vColor = aVar < 0.5 ? color : ( aVar < 1.5 ? aColB : aColC );
#ifdef USE_INSTANCING_COLOR
	vColor *= instanceColor;
#endif`);
}

/** Toàn bộ mảnh vỡ. variants: { chip, clod, wood, leaf } × 3 (thủ tục hoặc GLB). */
export function createDebris(scene, { seg = 96, shadow = true, variants } = {}) {
  const fam = {}, SF = makeSurface();

  function writeMatrix(f, i) {
    const q = f.q, i4 = i * 4, i3 = i * 3, k = f.sk[i], M = f.mesh.instanceMatrix.array, m = i * 16;
    const x = q[i4], y = q[i4 + 1], z = q[i4 + 2], w = q[i4 + 3];
    const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
    const sx = f.sc[i3] * k, sy = f.sc[i3 + 1] * k, sz = f.sc[i3 + 2] * k;
    M[m] = (1 - (yy + zz)) * sx; M[m + 1] = (xy + wz) * sx; M[m + 2] = (xz - wy) * sx; M[m + 3] = 0;
    M[m + 4] = (xy - wz) * sy; M[m + 5] = (1 - (xx + zz)) * sy; M[m + 6] = (yz + wx) * sy; M[m + 7] = 0;
    M[m + 8] = (xz + wy) * sz; M[m + 9] = (yz - wx) * sz; M[m + 10] = (1 - (xx + yy)) * sz; M[m + 11] = 0;
    M[m + 12] = f.p[i3]; M[m + 13] = f.p[i3 + 1]; M[m + 14] = f.p[i3 + 2]; M[m + 15] = 1;
  }
  function free(f, i) { if (!f.st[i]) return; f.st[i] = 0; f.alive--; f.mesh.instanceMatrix.array.fill(0, i * 16, i * 16 + 16); f.dirty = true; }

  function build(name, vs) {
    const n = POOL[name] || 12, old = fam[name];
    const { g, tris } = familyGeometry(vs, n);
    const two = name === 'leaf' || name === 'wood';
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: two ? THREE.DoubleSide : THREE.FrontSide });
    mat.onBeforeCompile = patchDebrisShader; mat.customProgramCacheKey = () => 'impact-debris-v1';
    const mesh = new THREE.InstancedMesh(g, mat, n);
    mesh.frustumCulled = false; mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.visible = false; mesh.count = 0;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });       // bóng đổ cũng đúng biến thể
    depth.onBeforeCompile = patchDebrisShader; depth.customProgramCacheKey = () => 'impact-debris-depth-v1';
    mesh.customDepthMaterial = depth;
    scene.add(mesh);
    if (old) { scene.remove(old.mesh); old.mesh.geometry.dispose(); old.mesh.material.dispose(); old.mesh.customDepthMaterial.dispose(); }
    const f = old || {
      name, n, alive: 0, peak: 0, cur: 0, top: -1, dirty: true, warm: 4,
      st: new Uint8Array(n), bounce: new Uint8Array(n), p: new Float32Array(n * 3), v: new Float32Array(n * 3), q: new Float32Array(n * 4), w: new Float32Array(n * 3),
      rq: new Float32Array(n * 4), sc: new Float32Array(n * 3), half: new Float32Array(n), age: new Float32Array(n), life: new Float32Array(n), sk: new Float32Array(n),
      water: new Float32Array(n), dir: new Float32Array(n * 2), spd: new Float32Array(n),
    };
    f.mesh = mesh; f.geo = g; f.mat = mat; f.depth = depth; f.vs = vs; f.tris = tris; f.ext = vs.map((v) => v.ext);
    for (let i = 0; i < n; i++) if (f.st[i]) writeMatrix(f, i);
    g.attributes.aVar.needsUpdate = true; mesh.instanceColor.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true;
    fam[name] = f;
    return f;
  }
  if (variants) for (const name of DEBRIS_FAMILIES) if (variants[name]) build(name, variants[name]);

  /** Chạm đất: nằm ngửa theo pháp tuyến MẶT ĐẤT TẠI CHỖ (lún EMBED), hoặc lăn nếu dốc đứng và là mảnh đá / cục. */
  function toRest(f, i, g) {
    const i3 = i * 3, i4 = i * 4, r = f.rq;
    const sf = impactSurfaceAt(f.p[i3], f.p[i3 + 2], g, SF);
    if (sf.slope > 0.35 && (f.name === 'chip' || f.name === 'clod') && rnd() < 0.3) {
      const l = Math.hypot(sf.nx, sf.nz) || 1;                                                  // chân dốc = (nx, nz) của pháp tuyến
      f.dir[i * 2] = sf.nx / l; f.dir[i * 2 + 1] = sf.nz / l; f.spd[i] = 0.25; f.age[i] = 0; f.life[i] = 1.1 + rnd() * 1.2;
      f.p[i3 + 1] = g + f.half[i] * EMBED; f.st[i] = 5; return;
    }
    const rr = 1 + sf.ny, yaw = rnd() * TAU, hy = Math.sin(yaw * 0.5), hw = Math.cos(yaw * 0.5);
    if (rr > 1e-6) {
      const s = 1 / Math.sqrt(rr), bx = sf.nz * s, bz = -sf.nx * s, bw = rr * s;                 // qAlign = xoay (0,1,0) tới n
      r[i4] = bx * hw - bz * hy; r[i4 + 1] = bw * hy; r[i4 + 2] = bx * hy + bz * hw; r[i4 + 3] = bw * hw;   // qAlign ⊗ qYaw
    } else { r[i4] = 0; r[i4 + 1] = hy; r[i4 + 2] = 0; r[i4 + 3] = hw; }
    f.p[i3 + 1] = g + f.half[i] * (0.55 + 0.45 * sf.ny) * EMBED;
    f.st[i] = 2; f.age[i] = 0;
  }

  const api = {
    fam,
    /** Đặt (hoặc đổi) 3 biến thể của một họ — GLB Blender thay bản thủ tục. Bản thể đang sống giữ trạng thái. */
    setVariants(name, vs) { if (!DEBRIS_FAMILIES.includes(name) || !vs || !vs[0]) return false; build(name, vs); return true; },
    /**
     * Phun n mảnh tại (x, y, z). Gọi seedRng() TRƯỚC. o: { sMin, sMax (m, trục dài), speed, up, spread, color [r,g,b sRGB],
     * vx, vy, vz, waterY }. Trả số mảnh thật sự đặt được.
     */
    emit(name, x, y, z, n, o) {
      const f = fam[name];
      if (!f || !(n > 0)) return 0;
      const C = f.mesh.instanceColor.array, cr = srgb2lin(o.color[0]), cg = srgb2lin(o.color[1]), cb = srgb2lin(o.color[2]);
      for (let k = 0; k < n; k++) {
        const i = f.cur; f.cur = f.cur + 1 >= f.n ? 0 : f.cur + 1;
        if (f.st[i]) free(f, i);
        const i3 = i * 3, i4 = i * 4, a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.32 * (o.spread || 1);
        const el = 0.45 + rnd() * 0.85, sp = (o.speed || 6) * (0.55 + rnd() * 0.75), ch = Math.cos(el) * sp;
        f.p[i3] = x + Math.cos(a) * r; f.p[i3 + 1] = y + 0.03 + rnd() * 0.07; f.p[i3 + 2] = z + Math.sin(a) * r;
        f.v[i3] = Math.cos(a) * ch + (o.vx || 0); f.v[i3 + 1] = Math.sin(el) * sp * (o.up || 1) + (o.vy || 0); f.v[i3 + 2] = Math.sin(a) * ch + (o.vz || 0);
        const size = o.sMin + rnd() * (o.sMax - o.sMin), va = (rnd() * 3) | 0;
        f.sc[i3] = size * (0.8 + rnd() * 0.45); f.sc[i3 + 1] = size * (0.8 + rnd() * 0.45); f.sc[i3 + 2] = size * (0.8 + rnd() * 0.45);
        f.half[i] = f.ext[va][1] * f.sc[i3 + 1];
        f.geo.attributes.aVar.array[i] = va;
        const ax = rnd() * 2 - 1, ay = rnd() * 2 - 1, az = rnd() * 2 - 1, al = Math.hypot(ax, ay, az) || 1, ang = rnd() * Math.PI, hs = Math.sin(ang) / al;
        f.q[i4] = ax * hs; f.q[i4 + 1] = ay * hs; f.q[i4 + 2] = az * hs; f.q[i4 + 3] = Math.cos(ang);
        const wl = 6 + rnd() * 18, wa = rnd() * TAU;
        f.w[i3] = Math.cos(wa) * wl; f.w[i3 + 1] = (rnd() * 2 - 1) * wl * 0.6; f.w[i3 + 2] = Math.sin(wa) * wl;
        const j = 0.85 + rnd() * 0.27;
        C[i3] = cr * j; C[i3 + 1] = cg * j; C[i3 + 2] = cb * j;
        f.st[i] = 1; f.bounce[i] = 1; f.age[i] = 0; f.life[i] = 1.2 + rnd() * 1.3; f.sk[i] = 1; f.water[i] = o.waterY == null ? -1e9 : o.waterY;
        f.alive++; if (f.alive > f.peak) f.peak = f.alive; if (i > f.top) f.top = i;
        writeMatrix(f, i);
      }
      f.dirty = true; f.mesh.instanceColor.needsUpdate = true; f.geo.attributes.aVar.needsUpdate = true;
      return n;
    },
    get alive() { let a = 0; for (const k in fam) a += fam[k].alive; return a; },
    get peak() { let a = 0; for (const k in fam) a += fam[k].peak; return a; },
    get calls() { let c = 0; for (const k in fam) if (fam[k].alive > 0) c++; return c; },
    get tris() { let t = 0; for (const k in fam) if (fam[k].alive > 0) t += fam[k].tris * (fam[k].top + 1); return t; },
    get bytes() { let b = 0; for (const k in fam) { const f = fam[k]; for (const a in f.geo.attributes) b += f.geo.attributes[a].array.byteLength; b += f.n * 76; } return b; },
    update(dt, plx, plz) {
      api._t = (api._t || 0) + dt;
      const sweep = api._t > 0.5; if (sweep) api._t = 0;
      for (const k in fam) {
        const f = fam[k];
        if (!f.alive) { if (f.warm > 0) { f.warm--; f.mesh.visible = f.warm > 0; f.mesh.count = f.warm > 0 ? 1 : 0; } continue; }   // 3 khung đầu: 1 bản thể suy biến → ấm shader (cả lượt bóng)
        const q = f.q, w = f.w, p = f.p, v = f.v;
        for (let i = 0; i <= f.top; i++) {
          const s = f.st[i];
          if (!s) continue;
          const i3 = i * 3, i4 = i * 4;
          if (s === 1) {                                                                           // bay
            v[i3 + 1] -= G * dt;
            v[i3] *= 1 - 0.12 * dt; v[i3 + 2] *= 1 - 0.12 * dt;
            p[i3] += v[i3] * dt; p[i3 + 1] += v[i3 + 1] * dt; p[i3 + 2] += v[i3 + 2] * dt;
            const qx = q[i4], qy = q[i4 + 1], qz = q[i4 + 2], qw = q[i4 + 3], h = 0.5 * dt;       // q' = q + ½·dt·(ω ⊗ q)
            const X = w[i3] * qw + w[i3 + 1] * qz - w[i3 + 2] * qy, Y = -w[i3] * qz + w[i3 + 1] * qw + w[i3 + 2] * qx, Z = w[i3] * qy - w[i3 + 1] * qx + w[i3 + 2] * qw, W = -(w[i3] * qx + w[i3 + 1] * qy + w[i3 + 2] * qz);
            const nx = qx + X * h, ny = qy + Y * h, nz = qz + Z * h, nw = qw + W * h, nl = 1 / (Math.hypot(nx, ny, nz, nw) || 1);
            q[i4] = nx * nl; q[i4 + 1] = ny * nl; q[i4 + 2] = nz * nl; q[i4 + 3] = nw * nl;
            if (p[i3 + 1] <= f.water[i]) { free(f, i); continue; }                                 // rơi xuống nước → chìm
            if (v[i3 + 1] < 0) {
              const g = restHeightAt(p[i3], p[i3 + 2], p[i3 + 1] + f.half[i], seg);
              if (p[i3 + 1] - f.half[i] * 0.85 <= g) {
                if (f.bounce[i] > 0 && -v[i3 + 1] > 1.4) {                                         // nảy một lần
                  f.bounce[i] = 0; p[i3 + 1] = g + f.half[i] * 0.85; v[i3 + 1] = -v[i3 + 1] * 0.25; v[i3] *= 0.6; v[i3 + 2] *= 0.6;
                  w[i3] *= 0.5; w[i3 + 1] *= 0.5; w[i3 + 2] *= 0.5;
                } else toRest(f, i, g);
              }
            }
            writeMatrix(f, i); f.dirty = true;
          } else if (s === 2) {                                                                    // nằm xuống: trượt tới thế nằm ngửa
            f.age[i] += dt;
            const kk = Math.min(1, f.age[i] / SETTLE), r = f.rq, b = 1 - kk;
            let dx = r[i4] - q[i4], dy = r[i4 + 1] - q[i4 + 1], dz = r[i4 + 2] - q[i4 + 2], dw = r[i4 + 3] - q[i4 + 3];
            if (dx * q[i4] + dy * q[i4 + 1] + dz * q[i4 + 2] + dw * q[i4 + 3] < 0) { dx = -dx; dy = -dy; dz = -dz; dw = -dw; }
            const tx = q[i4] * b + (q[i4] + dx) * kk, ty = q[i4 + 1] * b + (q[i4 + 1] + dy) * kk, tz = q[i4 + 2] * b + (q[i4 + 2] + dz) * kk, tw = q[i4 + 3] * b + (q[i4 + 3] + dw) * kk;
            const nl = 1 / (Math.hypot(tx, ty, tz, tw) || 1);
            q[i4] = tx * nl; q[i4 + 1] = ty * nl; q[i4 + 2] = tz * nl; q[i4 + 3] = tw * nl;
            if (kk >= 1) { f.st[i] = 3; f.age[i] = 0; }
            writeMatrix(f, i); f.dirty = true;
          } else if (s === 3) {                                                                     // nằm
            f.age[i] += dt; if (f.age[i] >= f.life[i]) f.st[i] = 4;
          } else if (s === 4) {                                                                     // co lại biến mất
            f.sk[i] -= dt / SHRINK;
            if (f.sk[i] <= 0) { f.sk[i] = 0; free(f, i); continue; }
            writeMatrix(f, i); f.dirty = true;
          } else if (s === 5) {                                                                     // lăn xuống dốc
            f.age[i] += dt; f.spd[i] = Math.min(2.6, f.spd[i] + 3.5 * dt);
            const d = f.spd[i] * dt, dx = f.dir[i * 2], dz = f.dir[i * 2 + 1], nx = p[i3] + dx * d, nz = p[i3 + 2] + dz * d;
            const g = restHeightAt(nx, nz, p[i3 + 1] + f.half[i], seg);
            if (f.age[i] > f.life[i] || g > p[i3 + 1] + f.half[i] * 0.4) { toRest(f, i, restHeightAt(p[i3], p[i3 + 2], p[i3 + 1] + f.half[i], seg)); continue; }   // dốc ngược / hết hơi → nằm tại chỗ
            p[i3] = nx; p[i3 + 2] = nz; p[i3 + 1] = g + f.half[i] * EMBED;
            const ang = d / Math.max(0.012, f.half[i]), sh = Math.sin(ang * 0.5), ax = dz * sh, az = -dx * sh, aw = Math.cos(ang * 0.5);   // trục = lên × hướng lăn
            const qx = q[i4], qy = q[i4 + 1], qz = q[i4 + 2], qw = q[i4 + 3];
            q[i4] = aw * qx + ax * qw - az * qy; q[i4 + 1] = aw * qy - ax * qz + az * qx; q[i4 + 2] = aw * qz + ax * qy + az * qw; q[i4 + 3] = aw * qw - ax * qx - az * qz;
            writeMatrix(f, i); f.dirty = true;
          }
          if (sweep && (p[i3] - plx) ** 2 + (p[i3 + 2] - plz) ** 2 > FAR2) free(f, i);
        }
        let top = -1;
        for (let i = f.n - 1; i >= 0; i--) if (f.st[i]) { top = i; break; }
        f.top = top;
        f.mesh.visible = top >= 0 || f.warm > 0; f.mesh.count = top + 1 || (f.warm > 0 ? 1 : 0);
        if (f.warm > 0) f.warm--;
        if (f.dirty) { f.mesh.instanceMatrix.needsUpdate = true; f.dirty = false; }
      }
    },
    dispose() {
      for (const k in fam) { const f = fam[k]; scene.remove(f.mesh); f.mesh.geometry.dispose(); f.mesh.material.dispose(); f.mesh.customDepthMaterial.dispose(); delete fam[k]; }
    },
  };
  return api;
}
