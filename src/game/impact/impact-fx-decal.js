// ============================================================================
//  ĐẠO DIỄN VA CHẠM — impact-fx-decal.js · POOL DECAL (1 InstancedMesh ≤ 64 bản thể = 1 lệnh vẽ).
//  · khe 0..nImpact−1: vết nứt / hố / vòng cỏ / xước (trần theo mức đồ hoạ 16 / 12 / 6) · khe sau: dấu chân (48 / 32 / 0).
//  · mỗi bản thể chọn ô atlas bằng thuộc tính aCell (u0, v0, du, dv) — một atlas chung.
//  · CHẾ ĐỘ NHÂN MÀU: decal thủ tục chỉ LÀM TỐI thứ bên dưới (kết quả = màu nền × hệ số) nên khớp mọi nền
//    đất / cỏ / đá / tuyết mà không cần biết màu nền; atlas albedo của Blender (khi có) vẽ đè như thường.
//  · BÁM LƯỚI ĐỊA HÌNH THẬT: 9 cao độ nút lưới quanh decal (aH0..aH2) + gốc ô (aInfo) → shader tính đúng cao độ
//    hai tam giác của ô đang vẽ, theo TỪNG ĐỈNH và TỪNG ĐIỂM ẢNH (gl_FragDepth) → không z-fight, không nổi lên,
//    không chìm dù đất cong. Nền phẳng (sân, sàn, cầu) thì nằm phẳng, nâng 0,03 m.
//  · hết hạn → mờ dần → trả khe; decal xa người chơi > 80 m → trả khe. Không cấp phát trong update().
// ============================================================================
import * as THREE from 'three';
import { createDecalAtlasJob, ATLAS_FILL } from './impact-standin.js';
import { PROC_CELLS, atlasCells, MAX_CRATER, MAX_FOOT, ATLAS_COLS, ATLAS_ROWS, CELL_KIND } from './impact-recipes.js';
import { decalNodes } from './impact-surface.js';

const GRID = 8, LIFT = 0.03, FAR2 = 80 * 80, CHUNK_M = 256;
const NODES = new Float32Array(12);

/** sRGB (0–1) → tuyến tính: màu nhuộm decal / hạt nhân vào màu vật liệu sau khi texture giải mã. */
export const srgb2lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

// cao độ lưới tại p: 3 hàng nút r0..r2 (trừ cao độ tâm), tâm c, gốc nút (0,0) lệch o, cỡ ô s.
// ô (i, j): a=(i,j) · b=(i+1,j) · c=(i,j+1) · d=(i+1,j+1) → tam giác (a, c, b) và (b, c, d) — terrain-mesh.chunkData
const IMP_H = `
float impHeight(vec2 p, vec3 r0, vec3 r1, vec3 r2, vec2 c, vec2 o, float s) {
	vec2 g = clamp((p - c - o) / s, 0.0, 2.0);
	vec2 gi = step(1.0, g);
	vec2 f = g - gi;
	vec3 ra = mix(r0, r1, gi.y), rb = mix(r1, r2, gi.y);
	float h00 = mix(ra.x, ra.y, gi.x), h10 = mix(ra.y, ra.z, gi.x);
	float h01 = mix(rb.x, rb.y, gi.x), h11 = mix(rb.y, rb.z, gi.x);
	float h1 = h00 + (h10 - h00) * f.x + (h01 - h00) * f.y;
	float h2 = (h11 - h10 - h01) + (2.0 * h10 + h01 - h11) * f.x + (2.0 * h01 + h10 - h11) * f.y;
	return mix(h1, h2, step(1.0, f.x + f.y));
}`;
const D_ATTR = 'attribute vec4 aCell;\nattribute vec4 aInfo;\nattribute float aFade;\nattribute vec3 aH0;\nattribute vec3 aH1;\nattribute vec3 aH2;\nuniform float uLift;\nuniform mat4 uVP;\nvarying float vDFade;\nvarying vec3 vDC;\nvarying vec3 vDW;\nvarying vec3 vDH0;\nvarying vec3 vDH1;\nvarying vec3 vDH2;\nvarying vec4 vDInfo;\n';
const D_VARY = 'uniform float uMul;\nuniform vec3 uLit;\nuniform float uLift;\nuniform mat4 uVP;\nvarying float vDFade;\nvarying vec3 vDC;\nvarying vec3 vDW;\nvarying vec3 vDH0;\nvarying vec3 vDH1;\nvarying vec3 vDH2;\nvarying vec4 vDInfo;\n';

/** Vá shader Lambert cho decal: ô atlas theo bản thể + bám lưới theo đỉnh (project_vertex) và theo điểm ảnh. */
export function patchDecalShader(sh, uniforms, chunks = THREE.ShaderChunk) {
  Object.assign(sh.uniforms, uniforms);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\n' + D_ATTR + IMP_H)
    .replace('#include <uv_vertex>', chunks.uv_vertex.replace('vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;', 'vMapUv = uv * aCell.zw + aCell.xy;'))
    .replace('#include <project_vertex>', `
	vec4 impW = modelMatrix * instanceMatrix * vec4( transformed, 1.0 );
	vDC = impW.xyz;
	impW.y += impHeight( impW.xz, aH0, aH1, aH2, impW.xz, aInfo.xy, aInfo.z ) + uLift;
	impW.y = mix( vDC.y, impW.y, aInfo.w );
	vDW = impW.xyz; vDH0 = aH0; vDH1 = aH1; vDH2 = aH2; vDInfo = aInfo; vDFade = aFade;
	vec4 mvPosition = modelViewMatrix * impW;
	gl_Position = projectionMatrix * mvPosition;`)
    .replace('#include <worldpos_vertex>', `#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( vDW, 1.0 );
#endif`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\n' + D_VARY + IMP_H)
    .replace('#include <map_fragment>', `#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	diffuseColor *= sampledDiffuseColor;
#endif
	if ( uMul > 0.5 ) {
		float aD = diffuseColor.a * vDFade;          // atlas THỦ TỤC = hệ số tối: kết quả = màu nền × mix(1, hệ số, alpha)
		if ( aD < 0.004 ) discard;
		diffuseColor.rgb = mix( vec3( 1.0 ), diffuseColor.rgb, aD );
		diffuseColor.a = 1.0;
	} else {
		diffuseColor.a *= vDFade;                  // atlas BLENDER (albedo): vẽ đè như thường, nhân sáng cảnh ước lượng
		diffuseColor.rgb *= uLit;
	}`)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
	{
		float hF = impHeight( vDW.xz, vDH0, vDH1, vDH2, vDC.xz, vDInfo.xy, vDInfo.z );
		vec4 clipD = uVP * vec4( vDW.x, mix( vDC.y, vDC.y + hF + uLift, vDInfo.w ), vDW.z, 1.0 );
		gl_FragDepth = ( clipD.z / clipD.w ) * 0.5 + 0.5;
	}`);
}

function gridGeometry() {
  const n = GRID + 1, pos = new Float32Array(n * n * 3), nrm = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), idx = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, x = (i / GRID) * 2 - 1, z = (j / GRID) * 2 - 1;       // ảnh «lên» (v = 1) = −z địa phương
    pos[k * 3] = x; pos[k * 3 + 1] = 0; pos[k * 3 + 2] = z; nrm[k * 3 + 1] = 1; uv[k * 2] = (x + 1) / 2; uv[k * 2 + 1] = (1 - z) / 2;
    if (i < GRID && j < GRID) idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/**
 * Pool decal. quality: low | mid | high · seg: số ô chunk near (impact-surface.SEG_NEAR) ·
 * scheduler(fn): hẹn chạy fn khi rảnh (trình duyệt) — không có thì atlas chỉ vẽ khi gọi flush().
 */
export function createDecalPool(scene, { quality = 'high', seg = 96, scheduler = null } = {}) {
  const cell = quality === 'high' ? 256 : quality === 'mid' ? 128 : 64;
  const nImpact = MAX_CRATER[quality] || 6, nFoot = MAX_FOOT[quality] || 0, N = nImpact + nFoot;
  const geo = gridGeometry();
  const A = {
    aCell: new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), aInfo: new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4),
    aFade: new THREE.InstancedBufferAttribute(new Float32Array(N), 1), aH0: new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3),
    aH1: new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3), aH2: new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3),
  };
  for (const k in A) geo.setAttribute(k, A[k]);
  // texture RỖNG sẵn từ đầu (shader biên dịch một lần); atlas vẽ từng ô khi rảnh rồi mới đổ dữ liệu vào
  const size = cell * 4, tex = new THREE.DataTexture(new Uint8Array(size * size * 4), size, size, THREE.RGBAFormat);
  tex.flipY = true; tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 4; tex.needsUpdate = true;
  const U = { uLift: { value: LIFT }, uVP: { value: new THREE.Matrix4() }, uMul: { value: 1 }, uLit: { value: new THREE.Vector3(1, 1, 1) } };
  // chế độ NHÂN MÀU: decal chỉ LÀM TỐI thứ bên dưới (màu nền × hệ số) → khớp mọi nền đất / cỏ / đá / tuyết, không phải đoán màu nền;
  // không nhận sáng (hệ số phải nguyên vẹn), không đi qua tone mapping, không sương (decal chỉ sống trong 80 m)
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.MultiplyBlending });
  mat.onBeforeCompile = (sh) => patchDecalShader(sh, { uLift: U.uLift, uVP: U.uVP, uMul: U.uMul, uLit: U.uLit });
  mat.customProgramCacheKey = () => 'impact-decal-v2';
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.frustumCulled = false; mesh.receiveShadow = false; mesh.castShadow = false; mesh.renderOrder = 1; mesh.count = 0; mesh.visible = false;
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3);
  scene.add(mesh);

  const st = new Uint8Array(N), age = new Float32Array(N), life = new Float32Array(N), fade = new Float32Array(N), baseA = new Float32Array(N), px = new Float32Array(N), pz = new Float32Array(N);
  const M = mesh.instanceMatrix.array, C = mesh.instanceColor.array;
  let curI = 0, curF = nImpact, aliveI = 0, aliveF = 0, peak = 0, top = -1, ready = false, cells = atlasCells(PROC_CELLS), neutral = true, fill = ATLAS_FILL;
  let sweepT = 0, dirtyFade = false, dirtyMat = false, sched = scheduler, warm = 4;      // warm: số khung giữ mesh hiện để ấm shader
  const chunk = createDecalAtlasJob(cell);

  function step() {
    if (ready) return;
    try {
      if (chunk.step()) schedule();
      else applyAtlas(chunk.finish(), null);
    } catch (e) { sched = null; }                 // vẽ lỗi → game chạy tiếp, chỉ không có decal
  }
  function schedule() { if (!sched) return; try { sched(() => step()); } catch (e) { sched = null; } }
  function applyAtlas(a, doc) {
    tex.image = { data: a.data, width: a.w, height: a.h };
    tex.dispose(); tex.needsUpdate = true;
    ready = true; cells = atlasCells(PROC_CELLS); neutral = true; fill = ATLAS_FILL;
    void doc;
  }
  schedule();

  function free(i) { st[i] = 0; M.fill(0, i * 16, i * 16 + 16); dirtyMat = true; if (i < nImpact) aliveI--; else aliveF--; }
  function alloc(impact) {
    let i;
    if (impact) { i = curI; curI = (curI + 1) % nImpact; } else { i = curF; curF = curF + 1 >= N ? nImpact : curF + 1; }
    if (st[i]) free(i);
    st[i] = impact ? 1 : 2; if (impact) aliveI++; else aliveF++;
    if (aliveI + aliveF > peak) peak = aliveI + aliveF;
    if (i > top) top = i;
    return i;
  }
  /** Ô atlas theo loại + mức nặng (thứ tự trong loại). Trả −1 nếu atlas không có. */
  const cellOf = (kind, nth = 2) => { const l = cells[kind]; return l && l.length ? l[Math.max(0, Math.min(l.length - 1, nth))] : -1; };

  /**
   * Đặt một decal. cellI: ô atlas · size: cỡ VẾT (m) · r,g,b: hệ số nhuộm sRGB (0–1) · a: alpha nền · life / fade: giây.
   * flat: nền phẳng — false thì bám lưới địa hình. Trả false nếu atlas chưa vẽ xong.
   */
  function add(cellI, x, y, z, size, yaw, r, g, b, a, lifeS, fadeS, flat, impact) {
    if (!ready || cellI < 0 || (!impact && !nFoot)) return false;             // mức thấp không có ô dấu chân (MAX_FOOT.low = 0): thiếu chặn này thì ghi quá cuối mảng và đứng luôn vòng lặp game
    const i = alloc(impact), q0 = size / (4 * (fill[CELL_KIND[cellI]] || 0.4));
    age[i] = 0; life[i] = lifeS; fade[i] = fadeS; baseA[i] = a; px[i] = x; pz[i] = z;
    const ay = Math.abs(Math.sin(yaw)) + Math.abs(Math.cos(yaw));              // nửa bề rộng của hình vuông đã xoay
    let half = q0 * ay, k = 1;
    const s = CHUNK_M / seg, kMax = 0.98 * s;                                    // decal phải gọn trong 2 ô lưới mỗi trục
    if (!flat && half > kMax) { k = kMax / half; half = kMax; }
    const q = q0 * k, c = Math.cos(yaw) * q, sn = Math.sin(yaw) * q, m = i * 16;
    M[m] = c; M[m + 1] = 0; M[m + 2] = sn; M[m + 3] = 0; M[m + 4] = 0; M[m + 5] = 1; M[m + 6] = 0; M[m + 7] = 0;
    M[m + 8] = -sn; M[m + 9] = 0; M[m + 10] = c; M[m + 11] = 0; M[m + 12] = x; M[m + 13] = y; M[m + 14] = z; M[m + 15] = 1;
    const o = i * 4;
    A.aCell.array[o] = (cellI % ATLAS_COLS) / ATLAS_COLS; A.aCell.array[o + 1] = 1 - (((cellI / ATLAS_COLS) | 0) + 1) / ATLAS_ROWS; A.aCell.array[o + 2] = 1 / ATLAS_COLS; A.aCell.array[o + 3] = 1 / ATLAS_ROWS;
    if (flat) { A.aInfo.array[o] = 0; A.aInfo.array[o + 1] = 0; A.aInfo.array[o + 2] = 1; A.aInfo.array[o + 3] = 0; }
    else {
      decalNodes(x, z, half, seg, y, NODES);
      A.aH0.array.set(NODES.subarray(0, 3), i * 3); A.aH1.array.set(NODES.subarray(3, 6), i * 3); A.aH2.array.set(NODES.subarray(6, 9), i * 3);
      A.aInfo.array[o] = NODES[9]; A.aInfo.array[o + 1] = NODES[10]; A.aInfo.array[o + 2] = NODES[11]; A.aInfo.array[o + 3] = 1;
    }
    C[i * 3] = srgb2lin(r); C[i * 3 + 1] = srgb2lin(g); C[i * 3 + 2] = srgb2lin(b);
    A.aFade.array[i] = a;
    dirtyMat = true; dirtyFade = true;
    A.aCell.needsUpdate = true; A.aInfo.needsUpdate = true; A.aH0.needsUpdate = true; A.aH1.needsUpdate = true; A.aH2.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    return true;
  }

  const api = {
    mesh, get ready() { return ready; }, get alive() { return aliveI + aliveF; }, get aliveImpact() { return aliveI; }, get aliveFoot() { return aliveF; },
    get peak() { return peak; }, get capacity() { return N; },
    setLight(r, g, b) { U.uLit.value.set(r, g, b); }, get nImpact() { return nImpact; }, cellOf, get neutral() { return neutral; },
    get bytes() { return size * size * 4 * 1.34 + (N * 31 * 4 + N * 64) + (geo.attributes.position.array.byteLength + geo.attributes.normal.array.byteLength + geo.attributes.uv.array.byteLength + geo.index.array.byteLength); },
    /** Vẽ nốt atlas đồng bộ (Node test / đo): gọi ngay sau khi tạo. */
    flush() { if (ready) return; sched = null; applyAtlas(chunk.finish(), null); },
    /** Đổi sang atlas Blender: texture đã nạp + tài liệu cells (impact-decals-cells.json). */
    setAtlas(texture, doc) {
      if (!texture || !doc || !Array.isArray(doc.cells)) return false;
      const by = {};
      for (const c of doc.cells) if (Number.isInteger(c.index)) (by[c.kind] = by[c.kind] || []).push(c.index);
      if (!Object.keys(by).length) return false;
      for (const k in by) by[k].sort((a, b) => a - b);
      sched = null; cells = atlasCells(by); neutral = false;
      fill = {}; for (const c of doc.cells) fill[c.kind] = fill[c.kind] || 0.42;       // giả định hình chiếm ~84 % ô — kiểm khi atlas có
      mat.map = texture; mat.blending = THREE.NormalBlending; mat.toneMapped = true; mat.fog = true; mat.needsUpdate = true; U.uMul.value = 0;   // atlas albedo của Blender: vẽ đè + nhận sáng ước lượng
      tex.dispose(); ready = true;
      return true;
    },
    /** Vết đáp đất / va chạm (khe vết). */
    mark(x, y, z, kind, size, yaw, r, g, b, a, lifeS, fadeS, flat, nth) { return add(cellOf(kind, nth), x, y, z, size, yaw, r, g, b, a, lifeS, fadeS, flat, true); },
    /** Đặt trực tiếp theo Ô atlas (khe vết) — kế hoạch đã tự chọn ô. */
    put(cellI, x, y, z, size, yaw, r, g, b, a, lifeS, fadeS, flat) { return add(cellI, x, y, z, size, yaw, r, g, b, a, lifeS, fadeS, flat, true); },
    get cells() { return cells; },
    /** Dấu chân (khe dấu chân). heading: hướng đi (tiến = (sin, cos)) — mũi giày chỉ theo hướng đi. */
    foot(x, y, z, heading, left, r, g, b, a, lifeS, fadeS, flat, snow) {
      const kind = snow && cells.snow_boot ? 'snow_boot' : 'boot';
      return add(cellOf(kind, left ? 0 : (kind === 'boot' ? 1 : 0)), x, y, z, 0.32, heading + Math.PI, r, g, b, a, lifeS, fadeS, flat, false);
    },
    update(dt, plx, plz) {
      if (top < 0) { if (warm > 0) { warm--; mesh.visible = warm > 0; mesh.count = warm > 0 ? 1 : 0; } return; }   // 3 khung đầu: vẽ 1 bản thể suy biến (ma trận 0) → ấm shader
      let hi = -1;
      for (let i = 0; i <= top; i++) {
        if (!st[i]) continue;
        age[i] += dt;
        if (age[i] >= life[i] + fade[i]) { free(i); continue; }
        hi = i;
        if (age[i] > life[i]) { A.aFade.array[i] = baseA[i] * (1 - (age[i] - life[i]) / fade[i]); dirtyFade = true; }
      }
      top = hi;
      if ((sweepT -= dt) <= 0) {                                 // decal xa người chơi → trả khe (không giữ bộ nhớ GPU vô ích)
        sweepT = 0.5;
        for (let i = 0; i <= top; i++) if (st[i] && (px[i] - plx) ** 2 + (pz[i] - plz) ** 2 > FAR2) free(i);
        if (top >= 0 && !st[top]) { while (top >= 0 && !st[top]) top--; }
      }
      if (dirtyMat) { mesh.instanceMatrix.needsUpdate = true; dirtyMat = false; }
      if (dirtyFade) { A.aFade.needsUpdate = true; dirtyFade = false; }
      mesh.count = warm > 0 ? Math.max(1, top + 1) : top + 1; mesh.visible = top >= 0 || warm > 0;
      if (warm > 0) warm--;
    },
    dispose() {
      scene.remove(mesh); geo.dispose(); mat.dispose();
      if (mat.map && mat.map !== tex) mat.map.dispose();
      tex.dispose();
    },
  };
  return api;
}
