// ============================================================================
//  QUANG HỌC › NHÀ XA — cả thành nhìn từ trên kiếm (68 m → chân tường thành, ~18 nghìn căn)
//
//  Trước: ngoài 220 m mỗi nhà là một hộp trơn đội mái đen, ngoài 1.200 m không còn nhà nào — bay lên là thấy ruộng.
//  Nay mỗi căn ~56 tam giác, dựng ĐÚNG thông số của mẫu nhà gần (archcity/houses.js VARIANTS: số tầng, số gian, kiểu mái, vật liệu tường,
//  ban công), nên đổi bậc ở 68 m không đổi dáng. Mặt tiền (cột, xà, cửa bức bàn, cửa sổ song), hồi tường gạch, chân đá, gân ngói, bờ nóc
//  tính trong shader theo mét, hẹp hơn điểm ảnh thì tan về màu trung bình. Đêm: từng ô cửa có đèn riêng.
//  Hai lưới nhân bản cho cả thành (mái đầu hồi · mái hai tầng 歇山), hai lệnh vẽ như cũ.
// ============================================================================
import * as THREE from 'three';
import { I, isInstalled } from './chunks.js';

export const nhaXaStats = { nha: 0, ve: 0, ghi: 0, ms: 0, ep: false }; // ep: vẽ mọi căn bằng nhà xa (chỉ để đo khớp màu với mẫu gần)
// phần: 0 tường · 1 mái · 2 bờ nóc, diềm · 3 tam giác hồi · 4 mái hiên lưng tầng · 5 lan can
function khuon(xieshan) {
  const pos = [], K = [];
  const tri = (p, ...v) => { for (const q of v) { pos.push(q[0], q[1], q[2]); K.push(q[3], p); } }, quad = (p, a, b, c, d) => { tri(p, a, b, c); tri(p, a, c, d); };
  const w = (x, z, k) => [x, 0, z, k], r = (x, t, z) => [x, t, z, 1 - t]; // y = t + k · (tường / cao)
  quad(0, w(-0.5, 0.5, 0), w(0.5, 0.5, 0), w(0.5, 0.5, 1), w(-0.5, 0.5, 1)); quad(0, w(0.5, -0.5, 0), w(-0.5, -0.5, 0), w(-0.5, -0.5, 1), w(0.5, -0.5, 1));
  quad(0, w(0.5, 0.5, 0), w(0.5, -0.5, 0), w(0.5, -0.5, 1), w(0.5, 0.5, 1)); quad(0, w(-0.5, -0.5, 0), w(-0.5, 0.5, 0), w(-0.5, 0.5, 1), w(-0.5, -0.5, 1));
  const noc = (X) => { // bờ nóc: hộp thấp, hai đầu hếch
    for (const s of [1, -1]) quad(2, r(-X * s, 0.86, 0.030 * s), r(X * s, 0.86, 0.030 * s), r(X * s, 1, 0.022 * s), r(-X * s, 1, 0.022 * s));
    quad(2, r(-X, 1, 0.022), r(X, 1, 0.022), r(X, 1, -0.022), r(-X, 1, -0.022)); for (const s of [1, -1]) quad(2, r(X * s, 0.86, 0.03 * s), r(X * s, 0.86, -0.03 * s), r(X * s, 1.05, -0.022 * s), r(X * s, 1.05, 0.022 * s));
  };
  if (!xieshan) {
    const P = [[0.61, -0.11], [0.40, 0.16], [0.19, 0.52], [0.030, 0.90]], X = 0.515; // võng: dốc dần về nóc
    for (const s of [1, -1]) {
      for (let i = 0; i < 3; i++) { const [z0, t0] = P[i], [z1, t1] = P[i + 1]; quad(1, r(-X * s, t0, z0 * s), r(X * s, t0, z0 * s), r(X * s, t1, z1 * s), r(-X * s, t1, z1 * s)); }
      quad(2, r(-X * s, -0.17, 0.605 * s), r(X * s, -0.17, 0.605 * s), r(X * s, -0.11, 0.61 * s), r(-X * s, -0.11, 0.61 * s));
      const H = [[0.5, 0], [0.38, 0.17], [0.18, 0.50], [0, 0.88], [-0.18, 0.50], [-0.38, 0.17], [-0.5, 0]].map(([z, t]) => r(0.5 * s, t, z * s)); for (let i = 1; i < 6; i++) tri(3, H[0], H[i + 1], H[i]);
    }
    noc(X);
  } else {
    const c = (sx, sz) => r(0.628 * sx, 0.075, 0.635 * sz), g = (sx, sz) => r(0.36 * sx, 0.42, 0.25 * sz); // góc mái hếch (vươn 0,9 + 0,25 m, nâng 0,35) · khung chân mái trên
    for (const sx of [1, -1]) for (const sz of [1, -1]) { // bờ dải: lằn ngói đậm từ góc mái lên chân hồi
      const A = c(sx, sz), B = g(sx, sz), dx = B[0] - A[0], dz = B[2] - A[2], l = Math.hypot(dx, dz), nx = -dz / l * 0.013, nz = dx / l * 0.013, q = (P, s, u) => [P[0] + nx * s, P[1] + u, P[2] + nz * s, P[3]];
      quad(2, q(A, 1, 0.005), q(B, 1, 0.005), q(B, 0, 0.045), q(A, 0, 0.055)); quad(2, q(A, 0, 0.055), q(B, 0, 0.045), q(B, -1, 0.005), q(A, -1, 0.005));
    }
    for (const s of [1, -1]) {
      { const m1 = r(-0.34 * s, -0.11, 0.625 * s), m2 = r(0.34 * s, -0.11, 0.625 * s), a = c(-s, s), b = c(s, s), i1 = g(-s, s), i2 = g(s, s); tri(1, a, m1, i1); tri(1, m1, m2, i2); tri(1, m1, i2, i1); tri(1, m2, b, i2); }
      { const m1 = r(0.605 * s, -0.11, 0.34 * s), m2 = r(0.605 * s, -0.11, -0.34 * s), a = c(s, s), b = c(s, -s), i1 = g(s, s), i2 = g(s, -s); tri(1, a, m1, i1); tri(1, m1, m2, i2); tri(1, m1, i2, i1); tri(1, m2, b, i2); }
      quad(1, r(-0.385 * s, 0.40, 0.27 * s), r(0.385 * s, 0.40, 0.27 * s), r(0.385 * s, 0.66, 0.12 * s), r(-0.385 * s, 0.66, 0.12 * s)); quad(1, r(-0.385 * s, 0.66, 0.12 * s), r(0.385 * s, 0.66, 0.12 * s), r(0.385 * s, 0.92, 0.02 * s), r(-0.385 * s, 0.92, 0.02 * s));
      tri(3, r(0.36 * s, 0.42, 0.25 * s), r(0.36 * s, 0.42, -0.25 * s), r(0.36 * s, 0.90, 0));
    }
    noc(0.39);
  }
  for (const f of [1, 2]) { // lưng tầng: K.x = số tầng, z > 1 = mép ngoài (đổi ra mét trong shader)
    quad(4, [-0.5, -0.10, 1.5, f], [0.5, -0.10, 1.5, f], [0.5, 0.32, 0.5, f], [-0.5, 0.32, 0.5, f]);
    quad(5, [-0.5, -0.16, 1.5, f], [0.5, -0.16, 1.5, f], [0.5, 0.92, 1.5, f], [-0.5, 0.92, 1.5, f]);
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2));
  const ref = new THREE.BufferGeometry(), q = pos.slice(); for (let i = 0; i < q.length / 3; i++) q[i * 3 + 1] = K[i * 2 + 1] > 3.5 ? q[i * 3 + 1] * 0.1 + 0.5 : q[i * 3 + 1] + K[i * 2] * 0.55; // pháp tuyến cục bộ để biết mặt nào là mặt tiền
  ref.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); ref.computeVertexNormals(); G.setAttribute('normal', ref.attributes.normal); return G;
}

const VERT = /* glsl */`
  vec3 transformed = position; vP = aK.y;
  { float yT = vP > 3.5 ? 0.0 : position.y + aK.x * aA.w;
    if ( vP > 3.5 ) { // mái hiên / lan can của tầng f: chỉ có ở nhà đủ tầng, đúng kiểu
      float f = aK.x, fl = mod( aN.w, 4.0 ), bc = mod( floor( aN.w / 64.0 ), 2.0 ), co = step( f + 0.5, fl ) * ( vP < 4.5 ? 1.0 - bc : bc );
      yT = ( ( f < 1.5 ? 3.85 : 6.75 ) + position.y ) / aA.y; if ( position.z > 1.0 ) transformed.z = 0.5 + 0.82 / aA.z; if ( co < 0.5 ) { transformed = vec3( 0.0 ); yT = 0.0; }
    }
    transformed.y = yT; }
  vL = transformed * aA.xyz; vNl = normal; vA = aA; vT = aT; vN = aN;`;
const FRAG = (I) => /* glsl */`
  vec3 qEm = vec3( 0.0 ); float qNh = 0.86;
  {
    #define AAS( a, x ) smoothstep( ( a ) - px, ( a ) + px, x )
    float px = length( vViewPosition ) * 0.00085 + 0.002, W = vA.x, yW = vA.w * vA.y, sd = vT.w, ma = vN.w; vec3 c;
    float ba = mod( floor( ma / 4.0 ), 8.0 ), shop = mod( floor( ma / 32.0 ), 2.0 ), bc = mod( floor( ma / 64.0 ), 2.0 ), vl = mod( floor( ma / 128.0 ), 8.0 ), moc = mod( floor( ma / 1024.0 ), 2.0 ), fl = mod( ma, 4.0 ), hip = floor( ma / 2048.0 );
    vec3 son = moc > 0.5 ? vec3( 0.105, 0.056, 0.028 ) : vec3( 0.300, 0.030, 0.018 ); vec4 n = qhN4( vec3( vL.x * 0.40, vL.y * 0.40 + vL.z * 0.40, sd * 37.0 ) );
    if ( ( vP > 0.5 && vP < 1.5 ) || ( vP > 3.5 && vP < 4.5 ) ) { // ngói ống: gân 27 cm, hàng 32 cm, loang và rêu theo mảng, bờ chảy vữa hai đầu
      bool cx = abs( vNl.x ) > abs( vNl.z ); float s = cx ? vL.z : vL.x, u = cx ? vL.x : vL.z, kr = clamp( 1.0 - px / 0.12, 0.0, 1.0 ), kh = clamp( 1.0 - px / 0.16, 0.0, 1.0 );
      float gan = cos( s * 23.27 ) * kr, hang = smoothstep( 0.30, 0.0, abs( fract( u / 0.32 ) - 0.5 ) * 2.0 ) * kh;
      c = vN.rgb * ( 0.76 + 0.48 * n.b ) * ( 1.0 + gan * 0.30 ) * ( 1.0 - hang * 0.16 ); c = mix( c, vec3( 0.082, 0.092, 0.044 ), smoothstep( 0.60, 0.84, n.r ) * 0.42 );
      float bo = vP < 1.5 ? AAS( W * ( hip > 0.5 ? 0.385 : 0.515 ) - 0.30, abs( vL.x ) ) * float( ! cx ) * ( hip > 0.5 ? step( vA.y * 0.42, vL.y - yW * 0.58 ) : 1.0 ) : 0.0; c = mix( c, vN.rgb * 0.62, bo ); qNh = 0.80;
    } else if ( vP > 1.5 && vP < 2.5 ) c = vN.rgb * ( 0.58 + 0.3 * n.b ); // bờ nóc, bờ dải: gạch ngói đậm
    else if ( vP > 4.5 ) { float t = abs( fract( vL.x / 0.46 ) - 0.5 ) * 0.46, y = vL.y - ( vL.y > 6.4 ? 6.75 : 3.85 ), tay = max( AAS( 0.80, y ), 1.0 - AAS( 0.02, y ) ); c = mix( son * 0.35, son, max( tay, 0.35 + 0.65 * ( 1.0 - AAS( 0.05, t ) ) ) ); }
    else {
      vec3 gach = vec3( 0.118, 0.122, 0.124 ), da = vec3( 0.330, 0.320, 0.290 ), van = vec3( 0.170, 0.100, 0.055 ), tg = vl < 0.5 ? vec3( 0.560, 0.530, 0.470 ) : vl < 1.5 ? vec3( 0.250, 0.055, 0.034 ) : vl < 2.5 ? van : vl < 3.5 ? da : gach; float y = vL.y; bool hoi = abs( vNl.x ) > 0.5 || vP > 2.5;
      if ( hoi && ( vl < 1.5 || vl > 3.5 ) ) tg = gach; // tường hồi ngạnh sơn: gạch xanh
      if ( hip > 0.5 && vP > 2.5 ) tg = vec3( 0.255, 0.022, 0.014 ); // hồi mái 歇山: ván bạc phong sơn son
      float hg = clamp( 1.0 - px / 0.05, 0.0, 1.0 ) * smoothstep( 0.18, 0.0, abs( fract( y / 0.13 ) - 0.5 ) * 2.0 ) * ( hoi || vl > 3.5 ? 1.0 : 0.0 ); c = tg * ( 0.84 + 0.32 * n.b ) * ( 1.0 - hg * 0.25 );
      if ( vNl.z < -0.5 && vP < 0.5 ) c = mix( gach * ( 0.84 + 0.32 * n.b ), c, AAS( 1.35, y ) ); // tường sau: chân gạch xanh 0,9 m
      if ( vNl.z > 0.5 && vP < 0.5 ) { // mặt tiền
        float f = y < 3.85 ? 0.0 : y < 6.75 ? 1.0 : 2.0, h = f < 0.5 ? 3.4 : f < 1.5 ? 2.9 : 2.8, yy = y - ( f < 0.5 ? 0.45 : f < 1.5 ? 3.85 : 6.75 ), bw = W / ba, gx = vL.x / bw + ba * 0.5, id = floor( gx ), xx = ( fract( gx ) - 0.5 ) * bw;
        bool giua = abs( id - ( ba - 1.0 ) * 0.5 ) < 0.5; vec2 hb, o;
        if ( f < 0.5 && shop > 0.5 ) { hb = vec2( bw * 0.5 - 0.17, 1.55 ); o = vec2( xx, yy - 1.55 ); } else if ( f < 0.5 && giua ) { hb = vec2( 0.85, 1.20 ); o = vec2( xx, yy - 1.20 ); } else { hb = vec2( min( 0.95, bw * 0.29 ), 0.68 ); o = vec2( xx, yy - ( f < 0.5 ? 1.70 : 1.38 ) ); }
        vec2 q = hb - abs( o ); float m = min( q.x, q.y ), cua = AAS( 0.0, m ), kh = cua * ( 1.0 - AAS( 0.09, m ) ), cot = max( AAS( bw * 0.5 - 0.16, abs( xx ) ), AAS( h - 0.32, yy ) ), nan = 1.0 - AAS( 0.045, abs( fract( o.x / 0.55 + 0.5 ) - 0.5 ) * 0.55 );
        vec3 hs = fract( sin( vec3( dot( vec3( id, f, sd * 91.0 ), vec3( 12.9898, 78.233, 37.719 ) ), dot( vec3( id, f, sd * 57.0 ), vec3( 39.346, 11.135, 83.155 ) ), dot( vec3( id, f, sd * 23.0 ), vec3( 73.156, 52.235, 9.151 ) ) ) ) * 43758.5453 );
        c = mix( c, mix( vec3( 0.165, 0.120, 0.070 ), son * 0.8, nan * 0.8 ), cua ); c = mix( c, son, max( kh * 0.85, cot ) );
        c *= 1.0 - 0.50 * ( 1.0 - smoothstep( 0.0, 0.9, h - yy ) ) * step( f + 1.5, fl ); // bóng ban công / hiên tầng trên
        qEm = mix( vec3( 1.0, 0.40, 0.10 ), vec3( 1.0, 0.63, 0.29 ), hs.y ) * ( cua * ( 1.0 - kh * 0.8 ) * ( 1.0 - nan * 0.7 ) * step( hs.x, shop > 0.5 ? 0.70 : 0.46 ) * ( 0.35 + 1.25 * hs.z ) * clamp( qhU[${I.lamp}].x * 0.5, 0.0, 1.0 ) * qhU[${I.chr}].w * 1.5 );
      }
      c = mix( da * 0.72, c, AAS( 0.47, y ) ); c *= 1.0 - ( hoi ? 0.22 : 0.52 ) * ( 1.0 - smoothstep( 0.0, 1.5, yW - y ) ) * step( vP, 0.5 ); c *= 0.80 + 0.20 * smoothstep( 0.0, 1.6, y );
    }
    diffuseColor.rgb = c * vT.rgb;
  }`;

let MAT = null;
function vatLieu() {
  if (MAT) return MAT; const m = MAT = new THREE.MeshStandardMaterial({ roughness: 0.86, flatShading: true, side: THREE.DoubleSide }); m.name = 'qh-nha-xa'; m.defines.QH_VE = ''; m.defines.QH_XA = '';
  m.onBeforeCompile = (sh) => {
    const pars = 'varying vec3 vL, vNl; varying float vP; flat varying vec4 vA, vT, vN;\n';
    sh.vertexShader = 'attribute vec2 aK; attribute vec4 aA, aT, aN;\n' + pars + sh.vertexShader.replace('#include <begin_vertex>', VERT).replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_FOG\n  vQhLoc = vL;\n#endif');
    sh.fragmentShader = pars + sh.fragmentShader.replace('#include <color_fragment>', FRAG(I)).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = qNh;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance = qEm;');
  };
  m.customProgramCacheKey = () => 'qh-nha-xa-1|qh1'; return m;
}

const LT = { plasterWhite: 0, plasterRed: 1, plank: 2, stone: 3, brick: 4 }, NGOI = { Gray: [0.058, 0.057, 0.056], Green: [0.026, 0.085, 0.045], Yellow: [0.33, 0.18, 0.030] };
/**
 * Bộ nhân bản nhà xa. dang(h, i) → { W, H, D (mét, đã co giãn), wallK, dz (lệch tâm theo mặt tiền), v: thông số mẫu nhà }.
 * Cùng giao diện farInstances của cityblocks3d.js: { wall, roof, fill(from, to), write(tierOf) }; toan: vẽ được cả thành, moi(i): căn này thay luôn bậc 68–220 m.
 */
export function nhaXa(houses, dang) {
  if (!isInstalled()) return null; const n = houses.length, mat = vatLieu(), kinds = [0, 1].map((k) => ({ g: khuon(!!k), im: null })), HOI = new Uint8Array(n);
  const M = new Float32Array(n * 16), A = new Float32Array(n * 4), T = new Float32Array(n * 4), N = new Float32Array(n * 4), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
  for (const k of kinds) { // bộ đệm riêng từng kiểu, chỉ nạp lên GPU phần đang dùng
    k.im = new THREE.InstancedMesh(k.g, mat, n); k.im.count = 0; k.im.frustumCulled = false; k.im.receiveShadow = true; k.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (const a of ['aA', 'aT', 'aN']) { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); b.setUsage(THREE.DynamicDrawUsage); k.g.setAttribute(a, b); }
  }
  const fill = (from, to = from + 1) => {
    for (let i = from; i < to; i++) {
      const h = houses[i], d = dang(h, i), v = d.v, sd = Math.abs(Math.sin(h.x * 12.9898 + h.z * 78.233) * 43758.5453) % 1, vl = LT[v.wall] ?? 0, ng = NGOI[v.tile || 'Gray'] || NGOI.Gray, a = 0.94 + sd * 0.12, am = (sd * 7.31) % 1;
      m4.compose(P.set(h.x + Math.sin(h.ry) * d.dz, h.y, h.z + Math.cos(h.ry) * d.dz), q.setFromAxisAngle(up, h.ry), S.set(d.W, d.H, d.D)).toArray(M, i * 16);
      A.set([d.W, d.H, d.D, d.wallK], i * 4); T.set([a * (h.tint?.[0] ?? 1), a * (h.tint?.[1] ?? 1), a * (h.tint?.[2] ?? 1), sd], i * 4);
      N.set([ng[0] * (0.88 + am * 0.34), ng[1] * (0.88 + am * 0.26), ng[2] * (0.94 + am * 0.12), (v.floors || 1) + 4 * (v.bays || 3) + 32 * (v.kind === 'shop') + 64 * !!v.balcony + 128 * vl + 1024 * (v.colKey === 'wood') + 2048 * !!(v.roof && v.roof !== 'gable')], i * 4);
      HOI[i] = v.roof && v.roof !== 'gable' ? 1 : 0;
    }
  };
  return {
    wall: kinds[0].im, roof: kinds[1].im, fill, toan: true, stats: nhaXaStats,
    write(tierOf) {
      const t0 = performance.now(), c = [0, 0], D = kinds.map((k) => [k.im.instanceMatrix.array, k.g.attributes.aA.array, k.g.attributes.aT.array, k.g.attributes.aN.array]);
      for (let i = 0; i < n; i++) if (tierOf[i] === 2 || nhaXaStats.ep) { const k = HOI[i], j = c[k]++, d = D[k], o = j * 4, s = i * 4; d[0].set(M.subarray(i * 16, i * 16 + 16), j * 16); for (let e = 0; e < 4; e++) { d[1][o + e] = A[s + e]; d[2][o + e] = T[s + e]; d[3][o + e] = N[s + e]; } }
      kinds.forEach((k, e) => { k.im.count = c[e]; k.im.visible = c[e] > 0; for (const [a, w] of [[k.im.instanceMatrix, 16], [k.g.attributes.aA, 4], [k.g.attributes.aT, 4], [k.g.attributes.aN, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, c[e] * w); a.needsUpdate = true; } });
      nhaXaStats.nha = n; nhaXaStats.ve = c[0] + c[1]; nhaXaStats.ghi++; nhaXaStats.ms = Math.max(nhaXaStats.ms * 0.98, performance.now() - t0);
    },
  };
}
