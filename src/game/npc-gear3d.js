// ============================================================================
//  PHỤ KIỆN & ĐẠO CỤ 3D CHO NPC (public/models/npc-gear-aaa.glb — 24 món Blender PBR).
//  Bám theo vị trí thế giới của xương Meshy (Head / head_end / headfront / Spine02 / neck /
//  RightHand) chuyển về không gian root (tỉ lệ 1:1) — KHÔNG gắn trực tiếp làm con của Bone
//  vì rig Meshy mang scale 0.01 và trục xoay cục bộ lệch nhau giữa các model.
//  - Dùng chung geometry & 8 biến thể vật liệu cache toàn cục (userData.hqShared = true) → 0 rò GPU.
//  - Cắt hiển thị ngoài 34 m (20 m trên máy yếu/iOS) để giữ ngân sách draw call.
// ============================================================================
import * as THREE from 'three';
import { loadModel, getModelQuality } from './assets.js';

const GEAR_MODEL_ID = 'npc-gear-aaa';

// Tông màu phủ nhẹ lên atlas NpcGear_Atlas (chỉ nhân màu sáng vừa phải, giữ chi tiết bake PBR).
const GEAR_TONE_HEX = [
  '#ffffff', // 0: tự nhiên (vàng tre, đồng, gỗ trắc, ngọc, đỏ gấm)
  '#d2ece0', // 1: thanh ngọc / lam lục dịu
  '#f2cfc6', // 2: chu sa / hổ phách ấm
  '#c6d8ee', // 3: thanh lam / huyền thiết
  '#dfd0ee', // 4: tử vân / tím trầm
  '#eedbb8', // 5: thổ hoàng / hổ phách sáng
  '#eaedf2', // 6: ngân bạch (tóc bạc / giáp bạc)
  '#bfc4cc', // 7: mặc thạch / sẫm trầm
];

// Hiệu chỉnh neo theo từng rig (đo từ inverseBindMatrices & vertex bounds thực tế của 8 GLB):
// crownFrac: vị trí đỉnh mũ dọc Head -> head_end; chinFrac/chinFwd: neo râu theo kích thước đầu;
// backZ: độ lùi sau lưng dọc -fwd từ Spine02..neck; shoulderScale: tỉ lệ bề rộng vai áo choàng.
const RIG_ANCHORS = {
  hero_m:       { crownFrac: 0.90, chinFrac: 0.21, chinFwd: 0.108, backZ: -0.088, shoulderScale: 0.98 },
  hero_f:       { crownFrac: 0.89, chinFrac: 0.20, chinFwd: 0.100, backZ: -0.072, shoulderScale: 0.88 },
  master:       { crownFrac: 0.90, chinFrac: 0.22, chinFwd: 0.122, backZ: -0.145, shoulderScale: 1.02 },
  npc_villager: { crownFrac: 1.00, chinFrac: 0.20, chinFwd: 0.102, backZ: -0.115, shoulderScale: 0.94 },
  npc_merchant: { crownFrac: 1.06, chinFrac: 0.22, chinFwd: 0.108, backZ: -0.080, shoulderScale: 1.00 },
  npc_lao:      { crownFrac: 0.88, chinFrac: 0.20, chinFwd: 0.095, backZ: -0.108, shoulderScale: 0.94 },
  npc_ba:       { crownFrac: 0.94, chinFrac: 0.20, chinFwd: 0.098, backZ: -0.096, shoulderScale: 0.88 },
  npc_nu:       { crownFrac: 0.96, chinFrac: 0.20, chinFwd: 0.098, backZ: -0.135, shoulderScale: 0.88 },
};

let libPromise = null;
let sharedAtlas = null;
let sharedGlow = null;
const TONE_MATS = new Map();
const PARTS = new Map();

function ensureLibrary() {
  if (libPromise) return libPromise;
  libPromise = loadModel(GEAR_MODEL_ID).then((g) => {
    if (!g?.scene) return null;
    g.scene.traverse((o) => {
      if (!o.isMesh || !o.name) return;
      if (o.geometry) o.geometry.userData.hqShared = true;
      for (const m of [].concat(o.material || [])) {
        if (!m) continue;
        m.userData.hqShared = true;
        if (m.name === 'NpcGear_GlowSilk') sharedGlow = m;
        else if (!sharedAtlas) sharedAtlas = m;
      }
      PARTS.set(o.name, o);
    });
    return PARTS;
  }).catch(() => null);
  return libPromise;
}

function getTintedAtlas(toneIdx = 0) {
  if (!sharedAtlas) return null;
  const idx = ((toneIdx | 0) % GEAR_TONE_HEX.length + GEAR_TONE_HEX.length) % GEAR_TONE_HEX.length;
  if (idx === 0) return sharedAtlas;
  if (TONE_MATS.has(idx)) return TONE_MATS.get(idx);
  const m = sharedAtlas.clone();
  m.color = new THREE.Color(GEAR_TONE_HEX[idx]);
  m.userData = { ...sharedAtlas.userData, hqShared: true };
  TONE_MATS.set(idx, m);
  return m;
}

function cloneGearMesh(meshName, toneIdx = 0) {
  const src = PARTS.get(meshName);
  if (!src) return null;
  const atlasMat = getTintedAtlas(toneIdx);
  const mapMat = (mm) => {
    if (!mm) return atlasMat || mm;
    if (mm.name === 'NpcGear_GlowSilk' || mm === sharedGlow) return sharedGlow || mm;
    return atlasMat || mm;
  };
  const mats = Array.isArray(src.material) ? src.material.map(mapMat) : mapMat(src.material);
  // [outfit-fix vòng 3] món có phần phải bỏ (quai cầm dính trong lưới nón lá, voan trụ đục của mũ mạng) → bảng chỉ số mới, đỉnh dùng chung
  const geo = HEAD_TRIM[meshName] ? trimmedGeometry(meshName, src.geometry) : src.geometry;
  const mesh = new THREE.Mesh(geo, mats);
  mesh.name = `gear_${meshName}`;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = true;
  return mesh;
}

const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _p3 = new THREE.Vector3();
const _up = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _rf = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _mat = new THREE.Matrix4();
const _wq = new THREE.Quaternion();
const _rq = new THREE.Quaternion();
const _rqInv = new THREE.Quaternion();
const _rootInv = new THREE.Matrix4();
const _handTilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.32, 0.0, 0.06));
const _fanTilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55, 0.25, -0.18));

// ============================================================================
// [outfit-fix vòng 2 · 26/11] MŨ / RÂU / BÚI NPC NGỒI ĐÚNG THEO TỪNG RIG — đo từ dữ liệu bind của lưới, không cần bảng tay.
// Trước: mũ đặt tại Head + (head_end − Head)·crownFrac, hướng theo (headfront − Head) → lệch theo rig (xương Head của
// vài rig nằm phía sau đầu; headfront của npc_merchant lệch sang bên) → mũ nổi 4–8 cm (master, merchant, villager, ba…),
// ô sa xoay ngang (npc_merchant), râu chìm trong mặt (hero_m, master). Nay: mỗi lưới da đo MỘT lần ở tư thế bind (T/A-pose —
// không phụ thuộc hoạt ảnh, tự đúng lại khi đổi file GLB): trục thật của đầu, đỉnh hộp sọ, trục sọ, điểm miệng, búi tóc.
// Mỗi khung lấy phép quay THẾ GIỚI của xương Head nhân vào các mốc đã đo → mũ/râu theo mọi cúi/ngẩng/ngoảnh (đo ≤ 0,2°).
// ============================================================================
// Chỗ ngồi theo món (toạ độ riêng của mô hình, trước khi nhân tỉ lệ): rim = độ cao mép mũ (âm = dưới gốc mô hình) · drop =
// mép mũ hạ bao nhiêu dưới đỉnh hộp sọ · top/topY = mũ chóp (đỉnh chóp cách đỉnh sọ / độ cao đỉnh chóp trong mô hình) ·
// back/backF = đồ tóc (dây buộc, búi ngọc) cài ở SAU đỉnh sọ — nơi có búi của rig, không chất thêm búi trên đỉnh.
// Số đo mép từng mũ: scripts/outfit-r2-probe.mjs HQ_PART=gearinfo (mặt cắt theo bán kính của từng mô hình trong glb).
const HEAD_SEAT = {
  default:          { drop: 0.055, rim: -0.015 },
  npc_hat_scholar:  { drop: 0.055, rim: -0.015 },     // mép trước y +0,007 (đo vòng 3), hạ 5,5 cm dưới đỉnh sọ
  npc_hat_official: { drop: 0.055, rim: -0.012 },
  // [vòng 3] mũ giáp: KHÔNG neo theo đỉnh sọ nữa mà theo VÀNH MẮT (mũi + 5,2 cm, rồi +1,2 cm): mép vành thật của mô hình ở
  // y −0,02 (vòng 2 lấy nhầm −0,107 = đáy 2 tai mũ → vành luôn cao hơn tóc 4–7 cm). Chóp trong cao 0,145; rig có lô túm /
  // hoa cài cao hơn chỗ trống đó thì kéo dãn mũ theo trục đầu (tối đa 1,28) và chỉ nâng vành khi cần.
  npc_hat_guard:    { brow: 0.060, browRig: { hero_f: 0.020, npc_lao: 0.022, npc_villager: 0.024 }, rim: -0.020, dome: 0.145, maxY: 1.28 },   // vành = mũi + 7,2 cm; hiệu chỉnh từng rig (soi ảnh a3e): hero_f mặt dài, npc_lao «mũi» đo trúng râu, npc_villager lông mày cao (mũi + 7,8 cm)
  npc_hat_daoist:   { drop: 0.045, rim: -0.010 },
  npc_hat_merchant: { drop: 0.050, rim: -0.020 },
  npc_hat_waiter:   { drop: 0.050, rim: -0.030 },
  // [vòng 3] mũ mạng: mũ tròn + vành của glb giữ nguyên chỗ (voan trụ đục đã bỏ — xem HEAD_TRIM), thêm bằng mã: vành quấn
  // trán ôm trán theo đo từng rig + voan bán trong suất rủ từ mép vành xuống sau gáy / hai bên, hở hoàn toàn phía trước.
  npc_hat_veiled:   { drop: 0.050, rim:  0.014, extra: 'veil', browRig: { hero_f: 0.012 } },   // hero_f mặt dài → dải quấn cao thêm 1,2 cm (ảnh a3e: đáy dải chạm lông mày)
  npc_hat_conical:  { top: 0.175, topY: 0.132 },      // vành nón cao 24 cm: đỉnh chóp +17,5 cm → vành ngang trán trên
  npc_hair_ribbon:  { back: 0.035, backF: 0.075 },
  npc_hair_jadebun: { back: 0.030, backF: 0.045 },
};
const HEAD_PROBES = new Map();                       // geometry.uuid|scale → kết quả đo (tối đa 128 mục)
const _hq = new THREE.Quaternion();                   // phép quay thế giới hiện tại của xương Head (dùng trong update)
const _bs = new THREE.Vector3();                      // biến tạm đo tỉ lệ thế giới của SkinnedMesh trong headProbeKey

/** Đo đầu một rig từ lưới da + bộ xương. sm: SkinnedMesh; headName: tên xương đầu. Trả null nếu thiếu dữ liệu (lý do ở measureHeadBind.lastFail).
 *  Kết quả là hằng số trong KHUNG CỤC BỘ của xương Head theo MÉT THẾ GIỚI (điểm tính từ gốc xương) → khi chạy chỉ cần nhân phép
 *  quay thế giới hiện tại của Head. Gọi khi ma trận thế giới của sm còn mới (updateMatrixWorld). HƯỚNG lấy từ tư thế bind
 *  (chỉ phần quay của ma trận bind), VỊ TRÍ lấy từ đỉnh đã áp xương ở khung hiện tại rồi đổi về khung Head. */
export function measureHeadBind(sm, headName = 'Head') {
  const fail = (why) => { measureHeadBind.lastFail = why; return null; };   // lý do trả null (chẩn đoán trên rig thật)
  try {
    if (!sm || !sm.isSkinnedMesh || !sm.skeleton || !sm.geometry?.attributes?.position) return fail('thiếu lưới / bộ xương');
    const bones = sm.skeleton.bones || [], inv = sm.skeleton.boneInverses || [];
    const hi = bones.findIndex((b) => b && b.name === headName);
    if (hi < 0 || !inv[hi]) return fail('không có xương ' + headName + ' trong bộ xương');
    const head = bones[hi];
    const M = new THREE.Matrix4(), T3 = new THREE.Vector3(), S3 = new THREE.Vector3(), R = new THREE.Quaternion(), V = new THREE.Vector3();
    const UP = new THREE.Vector3(0, 1, 0);                          // glTF: lên = +Y
    // (A) HƯỚNG: lấy từ tư thế bind (boneInverse⁻¹ = ma trận bind của xương) — chỉ dùng PHẦN QUAY (ma trận có scale → decompose).
    //     Đổi về khung cục bộ của Head: lên / trước là hằng số, không phụ thuộc tư thế đang đứng.
    const bindBone = (i) => { M.copy(inv[i]).invert(); M.decompose(T3, R, S3); return { p: T3.clone(), q: R.clone() }; };
    const bindPos = (name) => { const i = bones.findIndex((b) => b && b.name === name); return i >= 0 && inv[i] ? bindBone(i).p : null; };
    const HB = bindBone(hi), qi = HB.q.clone().invert();
    let fwd = null;
    const pl = bindPos('LeftHand'), pr = bindPos('RightHand');
    if (pl && pr) { fwd = new THREE.Vector3().subVectors(pl, pr); fwd.y = 0; fwd = fwd.lengthSq() > 1e-6 ? fwd.normalize().cross(UP) : null; }   // trước = (trái − phải) × lên
    // (B) VỊ TRÍ: lấy từ đỉnh ĐÃ ÁP XƯƠNG ở khung hiện tại (getVertexPosition → thế giới) rồi đổi về khung Head: p = R_now⁻¹·(thế giới −
    //     gốc xương) theo MÉT. Đỉnh bám cứng xương Head thì p là hằng số dù cúi / ngoảnh. Không dùng toạ độ thô của mô hình: rig
    //     Meshy có mắt lưới scale 0,01 + xương scale riêng, kích thước mô hình ≠ mét thế giới (đo sai cả hai lần trước).
    head.updateMatrixWorld(true); sm.updateMatrixWorld(true);
    head.matrixWorld.decompose(T3, R, S3);                          // T3 = gốc xương Head (thế giới), R = quay hiện tại
    const hPos = T3.clone(), ri = R.clone().invert();
    const E = UP.clone().applyQuaternion(qi).normalize();           // «lên» trong khung Head
    let F = fwd ? fwd.clone().applyQuaternion(qi) : null;           // «trước» trong khung Head (thiếu tay thì tìm ở bước 1)
    if (F) { F.addScaledVector(E, -F.dot(E)); if (F.lengthSq() < 1e-8) F = null; }
    const geo = sm.geometry, pos = geo.attributes.position, step = Math.max(1, Math.floor(pos.count / 9000));
    const kids = new Set(); for (const st = [head]; st.length;) { const b = st.pop(); kids.add(b); for (const ch of b.children) st.push(ch); }
    const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
    const isHead = (i) => { if (!si || !sw) return false; let w = 0; for (let k = 0; k < 4; k++) { const b = bones[si.getComponent(i, k)]; if (b && kids.has(b)) w += sw.getComponent(i, k); } return w >= 0.5; };
    const P = [];                                                   // đỉnh trong khung Head (mét)
    for (let i = 0; i < pos.count; i += step) {
      if (!isHead(i)) continue;
      sm.getVertexPosition(i, V); V.applyMatrix4(sm.matrixWorld).sub(hPos).applyQuaternion(ri);
      const dy = V.dot(E); if (dy < -0.20 || dy > 0.46) continue;
      if (V.lengthSq() > 0.30 * 0.30) continue;                     // quá xa xương Head → cổ áo / tay áo / đạo cụ
      P.push(V.x, V.y, V.z);
    }
    if (P.length < 270) return fail('ít đỉnh quanh đầu: ' + (P.length / 3));
    const at = (k) => new THREE.Vector3(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]);
    if (!F) {                                                       // không có tay: trước = hướng ngang (tính từ trục xương) tới điểm xa nhất ở tầm mũi
      let best = 0; const b = new THREE.Vector3();
      for (let k = 0; k < P.length / 3; k++) { const v = at(k), dy = v.dot(E); if (dy < -0.05 || dy > 0.09) continue; const h = v.clone().addScaledVector(E, -dy); if (h.lengthSq() > best) { best = h.lengthSq(); b.copy(h); } }
      if (best <= 1e-6) return fail('không tìm được hướng trước');
      F = b.normalize();
    }
    F.normalize();
    const Rr = new THREE.Vector3().crossVectors(E, F).normalize();   // ngang của mô hình đồ = lên × trước (giữ nguyên ước cũ)
    const N1 = P.length / 3, C = new Float32Array(N1 * 3);           // toạ độ theo (lên, trước, ngang) so với XƯƠNG
    for (let k = 0; k < N1; k++) { const v = at(k); C[k * 3] = v.dot(E); C[k * 3 + 1] = v.dot(F); C[k * 3 + 2] = v.dot(Rr); }
    // 2. mũi + tâm sọ: mũi = điểm nhô ra trước nhất quanh trục xương (± 3,5 cm) ở tầm −5…+9 cm; tâm sọ ≈ 10 cm sau mũi.
    //    KHÔNG lấy trung bình đỉnh làm tâm: tóc dài / hoa cài bám xương Head lệch một bên làm tâm lệch 7–10 cm (master, villager).
    //    [vòng 3] hai lớp chống nhầm (đo thô từng rig, 27/11):
    //    (a) đỉnh LỎNG không được làm mũi — tóc đuôi ngựa vung ra trước mặt theo khung hình: lưới gần hero_f có lúc đo «mũi» nhô
    //        26 cm → chỉ nhận điểm cách trước ≤ phân vị 90 % của cả cửa sổ + 5 cm;
    //    (b) MÁI TÓC che trán nhô ra trước ngang mũi nhưng CAO hơn mũi 7–12 cm và lệch ngang ≥ 1,2 cm (mái xẻ nghiêng), giữa hai
    //        đỉnh có hõm ≥ 2 cm (vành mắt / sống mũi), dưới đỉnh thấp tụt ≥ 1,2 cm (môi) → lấy đỉnh THẤP. Thiếu một điều kiện
    //        thì giữ nguyên luật cũ: cổ áo / cằm / râu ở dưới cũng nhô trước (npc_ba, npc_nu, master) — không được lấy làm mũi.
    const NB2 = new Map();                                           // lát 1 cm trong cửa sổ tìm mũi: [trước, lên, ngang, trước, lên, ngang, …]
    for (let k = 0; k < N1; k++) { const dy = C[k * 3], f = C[k * 3 + 1], r = C[k * 3 + 2]; if (dy > -0.05 && dy < 0.09 && Math.abs(r) < 0.035) { const b = Math.floor(dy * 100); if (!NB2.has(b)) NB2.set(b, []); NB2.get(b).push(f, dy, r); } }
    if (!NB2.size) return fail('không tìm thấy mũi');
    const flat = []; for (const a of NB2.values()) for (let i = 0; i < a.length; i += 3) flat.push(a[i]);
    flat.sort((p, q) => p - q);
    const cap = flat[Math.floor((flat.length - 1) * 0.90)] + 0.05;
    const front = (b) => { const a = NB2.get(b); if (!a) return null; let m = null; for (let i = 0; i < a.length; i += 3) if (a[i] <= cap && (!m || a[i] > m[0])) m = [a[i], a[i + 1], a[i + 2]]; return m; };   // điểm trước nhất của lát
    const order = (b) => { const src = NB2.get(b) || [], a = []; for (let i = 0; i < src.length; i += 3) if (src[i] <= cap) a.push(src[i]); if (a.length < 2) return null; a.sort((p, q) => q - p); return a.length >= 24 ? a[Math.min(a.length - 1, Math.max(1, Math.floor(a.length * 0.04)))] : a[0]; };   // độ trước của lát (bỏ ≥ 1 đỉnh nhô lẻ khi dày)
    let nose = null;
    for (const b of NB2.keys()) { const m = front(b); if (m && (!nose || m[0] > nose[0])) nose = m; }
    if (!nose) return fail('không tìm thấy mũi');
    let noseF = nose[0], noseU = nose[1], noseR = nose[2];
    const gB = Math.floor(noseU * 100);
    for (let b = gB - 1; b >= gB - 12 && (b + 1) * 0.01 > -0.05; b--) {
      if (b + 1 > gB - 7) continue;                                   // phải thấp hơn đỉnh trước nhất ít nhất 7 cm
      const m = front(b); if (!m || m[0] < noseF - 0.010 || Math.abs(m[2] - noseR) < 0.012) continue;   // nhô trước ngang đỉnh cao + lệch ngang
      let dip = 1e9, drop = 1e9, below = 0;
      for (let x = b + 1; x < gB; x++) { const ex = order(x); if (ex != null && ex < dip) dip = ex; }
      for (let x = b - 3; x < b; x++) { const ex = order(x); if (ex != null) { below++; if (ex < drop) drop = ex; } }
      if (dip <= noseF - 0.02 && below > 0 && drop <= m[0] - 0.012) { noseF = m[0]; noseU = m[1]; noseR = m[2]; break; }
    }
    if (!(noseF > -1e8)) return fail('không tìm thấy mũi');
    const cu = noseU + 0.004, cf = noseF - 0.10, cr = noseR;        // tâm sọ theo (lên, trước, ngang)
    // 3. mốc: đỉnh hộp sọ, bề rộng, cằm, miệng — tất cả so với tâm sọ. Độ rộng dùng PHÂN VỊ 8–92 % (bỏ điểm rìa). Đỉnh hộp sọ =
    //    lát cắt CAO NHẤT còn rộng ≥ 10 cm (cắt ngang 1 cm, ≥ 8 mẫu): búi / cột tóc cao hẹp nằm trên đó bị bỏ qua → mũ ôm hộp sọ.
    const NB = 66, bins = Array.from({ length: NB }, () => ({ r: [], f: [] }));
    const bandR = [];
    for (let k = 0; k < N1; k++) { const dy = C[k * 3] - cu, f = C[k * 3 + 1] - cf, r = C[k * 3 + 2] - cr;
      const bi = Math.floor((dy + 0.20) / 0.01);
      if (bi >= 0 && bi < NB) { bins[bi].r.push(r); bins[bi].f.push(f); }
      if (Math.abs(dy) < 0.05) bandR.push(r);
    }
    const pct = (arr, p) => { const a = arr.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.max(0, Math.round(p * (a.length - 1))))] : 0; };
    let uTop = -1e9;
    for (let bi = 0; bi < NB; bi++) { const b = bins[bi]; if (b.r.length >= 8 && Math.max(pct(b.r, 0.92) - pct(b.r, 0.08), pct(b.f, 0.92) - pct(b.f, 0.08)) >= 0.10) uTop = -0.20 + (bi + 1) * 0.01; }
    uTop += 0.015;                                                  // đỉnh thật tròn, cao hơn mép lát cắt rộng nhất ~1,5 cm
    const headW = bandR.length >= 8 ? pct(bandR, 0.92) - pct(bandR, 0.08) : 0;
    if (!(uTop > -1e8)) return fail('không có lát cắt rộng ≥ 10 cm (đỉnh sọ)');
    if (!(headW > 0.08 && headW < 0.40)) return fail('bề rộng đầu bất thường: ' + headW.toFixed(3));
    // 4. búi / cột tóc: phần nhô cao hơn đỉnh hộp sọ, hẹp
    let br = 0, bf = 0, bn = 0, bMin = 1e9, bMax = -1e9;
    for (let k = 0; k < N1; k++) { const dy = C[k * 3] - cu, f = C[k * 3 + 1] - cf, r = C[k * 3 + 2] - cr; if (dy <= uTop + 0.005 || Math.hypot(f, r) > 0.10) continue; br += r; bf += f; bn++; if (dy < bMin) bMin = dy; if (dy > bMax) bMax = dy; }
    // 5. cằm + miệng: miệng nằm giữa mũi và cằm (chặn trong 3–4,5 cm dưới mũi → không trôi xuống râu dài đã có sẵn trong mô hình)
    const nU = -0.004, nF = 0.10;                                  // mũi so với tâm sọ
    let chinU = 1e9;
    for (let k = 0; k < N1; k++) { const dy = C[k * 3] - cu, f = C[k * 3 + 1] - cf, r = C[k * 3 + 2] - cr; if (f > nF - 0.035 && Math.abs(r) < 0.03 && dy < nU - 0.02 && dy > nU - 0.12 && dy < chinU) chinU = dy; }
    if (chinU > 1e8) chinU = nU - 0.08;
    const mouthU = Math.min(nU - 0.03, Math.max(nU - 0.045, chinU + 0.034));
    let lipF = -1e9;
    for (let k = 0; k < N1; k++) { const dy = C[k * 3] - cu, f = C[k * 3 + 1] - cf, r = C[k * 3 + 2] - cr; if (Math.abs(dy - mouthU) < 0.012 && Math.abs(r) < 0.03 && f > lipF) lipF = f; }
    if (lipF < -1e8) lipF = nF - 0.025;
    // 6. [vòng 3] mốc cho mũ giáp + vành quấn trán: vành mắt (neo mũ giáp) = mũi + 6,0 cm (tính từ tâm sọ) · tâm dải quấn (dải cao
    //    2,4 cm) = mũi + 8,9 cm · đỉnh lô tóc / búi (cao nhất trong phần hẹp trên đỉnh sọ và đỉnh sọ) · ĐƯỜNG VIỀN đầu ở tầm quấn: 16 cung 22,5° quanh
    //    trục sọ (cung 0 = trước, tăng dần sang phải), mỗi cung lấy bán kính ngoài cùng của da / tóc (P96 khi ≥ 24 mẫu, không thì max) —
    //    phân vị theo TỔNG số đỉnh của cả lát sẽ đo hẹp mất 2–3 cm trên lưới gần vì đỉnh dồn ở mặt; elip chỉ đi qua 4 điểm cực cũng
    //    chìm vào da ở góc trán. Chặn ≤ trung vị + 3 cm (bỏ hoa cài / lông trang lệch một bên), làm mượt 2 lượt, cộng 0,8 cm (vành
    //    NẰM TRÊN da / tóc); gom 3 lát 1 cm (đủ cao của dải). Lưới thưa (ít hơn 14 cung có đỉnh) → không có viền, dùng ELIP theo biên độ
    //    (ngang / trước / sau) của đỉnh trong cửa sổ dày 10 cm quanh tâm dải (da + tóc): nửa bề rộng đầu (phân vị 8–92 %) + 0,6 cm
    //    thì dải CHÌM trong đầu, không thấy (npc_ba, npc_nu — ảnh a3c).
    //    Tâm dải = mũi + 8,9 cm (đáy dải = mũi + 7,7 cm): đáy dải nằm ngay TRÊN lông mày trên 5 rig đã soi ảnh (hero_m, hero_f, lao,
    //    villager — a3f). Thấp hơn thì chạm mi mắt (hero_f, ảnh a3c) và cung trước dải nhô ra trước mặt 2–3 cm + camera nhìn từ trên
    //    xuống làm dải «ngang mắt» (ảnh a3d).
    const browU = nU + 0.060, bandU = nU + 0.089, SEC = 16;       // browU: vành mũ giáp (mép = browU + 1,2 cm = mũi + 7,2 cm)
    const ringAt = (u) => {
      const bi = Math.floor((u + 0.20) / 0.01), sec = Array.from({ length: SEC }, () => []);
      let total = 0;
      for (let b = bi - 1; b <= bi + 1; b++) if (b >= 0 && b < NB) { const d = bins[b];
        for (let k = 0; k < d.r.length; k++) { const rad = Math.hypot(d.r[k], d.f[k]); if (!(rad > 0.02 && rad <= 0.22)) continue; total++;
          sec[Math.min(SEC - 1, Math.floor((((Math.atan2(d.r[k], d.f[k]) + Math.PI * 2 + Math.PI / SEC) % (Math.PI * 2)) / (Math.PI * 2)) * SEC))].push(rad); } }   // cung 0 = TRƯỚC (góc 0 ± 11,25°), tăng dần sang phải — cùng quy ước với bandGeometry
      if (sec.filter((x) => x.length >= 1).length >= SEC * 0.875) {
        const raw = sec.map((x) => (x.length >= 24 ? pct(x, 0.96) : Math.max(...x)));
        const ok = raw.filter((x) => x > 0).sort((p, q) => p - q), med = ok[Math.floor(ok.length / 2)] || headW / 2;
        let rho = raw.map((x) => (x > 0 ? Math.min(x, med + 0.03) : med));
        for (let pass = 0; pass < 2; pass++) rho = rho.map((x, k) => (rho[(k + SEC - 1) % SEC] + 2 * x + rho[(k + 1) % SEC]) / 4);
        rho = rho.map((x) => x + 0.008);
        return { u, rx: (rho[4] + rho[12]) / 2, front: rho[0], back: rho[8], n: total, pts: rho };
      }
      let n2 = 0, rMin = 1e9, rMax = -1e9, fMin = 1e9, fMax = -1e9;
      for (let k = 0; k < N1; k++) { const dy = C[k * 3] - cu, f = C[k * 3 + 1] - cf, r = C[k * 3 + 2] - cr; if (Math.abs(dy - u) > 0.05 || Math.hypot(f, r) > 0.22) continue; n2++; if (r < rMin) rMin = r; if (r > rMax) rMax = r; if (f < fMin) fMin = f; if (f > fMax) fMax = f; }
      const half = headW / 2 + 0.008, ok2 = n2 >= 10;
      const rx = ok2 ? Math.max((rMax - rMin) / 2 + 0.008, half) : half;
      return { u, rx, front: ok2 ? fMax + 0.008 : rx, back: ok2 ? -fMin + 0.008 : rx, n: total, n2, pts: null };
    };
    const knotTopU = bn ? Math.max(bMax, uTop) : uTop;
    // 7. ra kết quả — tất cả đã nằm trong khung cục bộ của xương Head (mét)
    const off = (u, f, r) => E.clone().multiplyScalar(cu + u).addScaledVector(F, cf + f).addScaledVector(Rr, cr + r);
    const crown = off(uTop, 0, 0);                                                            // đỉnh hộp sọ, trên trục mũi
    const mouth = off(mouthU, lipF - 0.004, 0);                                                // điểm miệng, lệch vào trong da 4 mm
    const knot = bn ? off(bMin + 0.45 * (bMax - bMin), bf / bn, br / bn) : null;
    const out = { upL: E, fwdL: F, crownL: crown, mouthL: mouth, knotL: knot, headW, verts: pos.count,
      centreL: off(0, 0, 0), browU, bandU, band: ringAt(bandU), knotTopU, knotRel: bn ? bMax : null };   // [vòng 3]
    for (const v of [out.upL, out.fwdL, out.crownL, out.mouthL, out.centreL]) if (!Number.isFinite(v.x) || !Number.isFinite(v.y) || !Number.isFinite(v.z)) return fail('mốc không phải số');
    for (const v of [out.browU, out.bandU, out.knotTopU, out.band.rx, out.band.front, out.band.back]) if (!Number.isFinite(v)) return fail('mốc vòng 3 không phải số');
    if (out.band.pts) for (const v of out.band.pts) if (!(Number.isFinite(v) && v > 0.02 && v < 0.25)) return fail('viền đầu bất thường');
    measureHeadBind.lastFail = '';
    return out;
  } catch (e) { return fail('lỗi: ' + (e && e.message)); }
}

/** Mốc đo «đứng đắn»: miệng nằm TRƯỚC tâm sọ ≥ 4 cm. Mái tóc che trán nhô ra xa hơn mũi làm «mũi» giả (lưới gần của hero_f: tâm sọ
 *  cao lệch 8 cm / trước lệch 13 cm, miệng đo ra 27 cm SAU tâm sọ) → mốc của lưới đó không dùng được. */
const mouthAhead = (p) => !!p && p.mouthL.clone().sub(p.centreL).dot(p.fwdL) > 0.04;
/** Khoá bộ đệm đo đầu: chia sẻ theo geometry.uuid + tỉ lệ thế giới làm tròn 0,01 (giảm ~90% vòng lặp skinning khi sinh NPC
 *  và chặn rò rỉ bộ nhớ theo mesh.uuid; lưới giả trong test T16 không có geometry.uuid → dùng o.uuid). */
function headProbeKey(sm) {
  if (!sm?.geometry?.uuid || !sm.skeleton?.bones) return sm?.uuid || '';
  sm.getWorldScale(_bs);
  return `${sm.geometry.uuid}|${_bs.x.toFixed(2)},${_bs.y.toFixed(2)},${_bs.z.toFixed(2)}`;
}
function cacheHeadProbe(key, val) {
  if (HEAD_PROBES.size >= 128 && !HEAD_PROBES.has(key)) HEAD_PROBES.delete(HEAD_PROBES.keys().next().value);
  HEAD_PROBES.set(key, val);
  return val;
}
/** Mốc để DÙNG của rig: của lưới best; lưới đó đo ra miệng SAU tâm sọ thì lấy trọn mốc của lưới da khác CÙNG RIG có miệng trước tâm
 *  sọ (nhiều đỉnh nhất), giữ cờ big để không quay lại đo. Các mốc của hai lưới không trộn vào nhau (bandU tính so với tâm sọ của từng
 *  lưới nên trộn là sai gốc). Chỉ đổi khi lưới chính hỏng rõ — lưới khác có «mũi» thấp hơn (râu, tóc) KHÔNG tự đổi. */
function resolveHeadProbe(root, best, headName) {
  const main = HEAD_PROBES.get(headProbeKey(best)) || null;
  if (!main || mouthAhead(main)) return main;
  let alt = null;
  root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.skeleton || !o.geometry?.attributes?.position || !o.geometry.attributes.skinIndex || o === best) return;
    const k = headProbeKey(o);
    if (!HEAD_PROBES.has(k)) cacheHeadProbe(k, measureHeadBind(o, headName));
    const q = HEAD_PROBES.get(k);
    if (mouthAhead(q) && (!alt || (q.verts || 0) > (alt.verts || 0))) alt = q;
  });
  return alt ? { ...alt, big: main.big, alt: true } : main;
}

/** Kết quả đo đã lưu của lưới da lớn nhất trong root (không đo mới lưới chính) — scripts kiểm ảnh dùng để in mốc đầu từng rig.
 *  Trả đúng mốc game DÙNG (đã qua resolveHeadProbe). */
export function getHeadProbe(root) {
  let best = null;
  root?.traverse?.((o) => { if (o.isSkinnedMesh && o.skeleton && o.geometry?.attributes?.position && (!best || o.geometry.attributes.position.count > best.geometry.attributes.position.count)) best = o; });
  return best && HEAD_PROBES.has(headProbeKey(best)) ? resolveHeadProbe(root, best, 'Head') : null;
}

// ==== [outfit-v3-pure] bắt đầu khối hàm THUẦN vòng 3 (chỉ phụ thuộc THREE) — scripts/test-game-outfits.mjs tách khối này bằng 2 dấu mốc ====
// [outfit-fix vòng 3 · 27/11] PHẦN PHẢI BỎ / PHẦN DỰNG THÊM CỦA MÓN MŨ. Số đo dưới đây lấy từ glb đã giải nén (EXT_meshopt —
// tool tạm Temp/hq-outfits-r5/v2/glbmesh2.mjs + gearbins.mjs):
//  • «npc_hat_conical» (node #15 của public/models/npc-gear-aaa.glb): 1 node · 1 primitive · 1397 đỉnh / 1072 tam giác · chung 1 atlas
//    → QUAI CẰM dính trong cùng lưới với nón: dải vải từ vành trong (y ≈ −0,01, bán kính 10 cm) buông xuống tới y −0,225 (bán kính
//    7–11 cm), ở các cung 0°, ±45°, ±75°, ±90° = một vòng XÉO chạy NGANG QUA MẶT (trước → dưới cằm → hai bên). Dịch hay co cụm
//    kiểu gì vòng cũng cắt mặt hoặc lơ lửng trước cằm → BỎ 52 tam giác quai (64 đỉnh hạt giống + 8 đỉnh nối vào vành trong).
//  • «npc_hat_veiled» (node #21): 1 node · 1 primitive · 1789 đỉnh / 1116 tam giác: mũ tròn (r ≤ 11 cm) + vành phẳng (nối thẳng từ
//    vòng trong r 11 cm ra vòng mép r 18 cm) + VOAN TRỤ ĐỤC bán kính 16–20 cm, cao 17 cm, kín 360° quanh đầu. Giữ mọi tam giác
//    chạm vòng trong của mũ (mũ + vành), bỏ 600 tam giác còn lại (voan) → dựng lại voan bằng mã (buildVeilExtra).
const HEAD_TRIM = {
  npc_hat_conical: { seed: (x, y) => y < -0.075, grow: (x, y, z, r) => r < 0.14 && y < 0.005 },
  npc_hat_veiled: { keepIf: (x, y, z, r) => y > 0.005 && r < 0.125 },
};
/** Danh sách chỉ số giữ lại sau khi bỏ phần không muốn của một món. rule: { seed, grow } = bỏ tam giác chạm cụm quai: các đỉnh
 *  «seed» + đỉnh nối thẳng vào 2 đỉnh hạt giống GỐC theo điều kiện grow (không nối dây chuyền — để không ăn lan sang vành trong
 *  của nón) · { keepIf } = chỉ giữ tam giác chạm ít nhất một đỉnh thoá keepIf. */
export function trianglesToKeep(rule, pos, idx) {
  const n = pos.count;
  const X = (i) => pos.getX(i), Y = (i) => pos.getY(i), Z = (i) => pos.getZ(i), R = (i) => Math.hypot(pos.getX(i), pos.getZ(i));
  const keep = [];
  if (rule.keepIf) {
    for (let t = 0; t < idx.length; t += 3) { let ok = false; for (let j = 0; j < 3 && !ok; j++) { const i = idx[t + j]; ok = !!rule.keepIf(X(i), Y(i), Z(i), R(i)); } if (ok) keep.push(idx[t], idx[t + 1], idx[t + 2]); }
    return keep;
  }
  const seed = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (rule.seed(X(i), Y(i), Z(i), R(i))) seed[i] = 1;
  const inS = Uint8Array.from(seed);
  for (let t = 0; t < idx.length; t += 3) {                                   // một lượt là đủ: đỉnh mới thêm không làm thêm đỉnh nào khác
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    if (seed[a] + seed[b] + seed[c] < 2) continue;
    for (const v of [a, b, c]) if (!inS[v] && rule.grow(X(v), Y(v), Z(v), R(v))) inS[v] = 1;
  }
  for (let t = 0; t < idx.length; t += 3) if (!(inS[idx[t]] || inS[idx[t + 1]] || inS[idx[t + 2]])) keep.push(idx[t], idx[t + 1], idx[t + 2]);
  return keep;
}
const TRIMMED = new Map();                                  // «tên món|uuid lưới gốc» → lưới đã bỏ phần thừa
/** Lưới mới dùng chung TOÀN BỘ thuộc tính với lưới gốc (không copy đỉnh), chỉ khác bảng chỉ số. Tính một lần rồi cache. */
export function trimmedGeometry(name, src) {
  if (!HEAD_TRIM[name] || !src?.attributes?.position || !src.index) return src;   // món không có trong bảng / lưới thiếu chỉ số → giữ nguyên
  const key = name + '|' + src.uuid;
  if (TRIMMED.has(key)) return TRIMMED.get(key);
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(src.attributes)) g.setAttribute(k, a);
  g.setIndex(trianglesToKeep(HEAD_TRIM[name], src.attributes.position, src.index.array));
  g.boundingSphere = src.boundingSphere ? src.boundingSphere.clone() : null;
  g.boundingBox = src.boundingBox ? src.boundingBox.clone() : null;
  g.userData.hqShared = true;
  TRIMMED.set(key, g);
  return g;
}

/** Chỗ ngồi mũ giáp (hàm thuần, để test được): browU / knotTopU = cao độ vành mắt / đỉnh lô tóc so với tâm sọ theo trục đầu (mét);
 *  hScale = tỉ lệ theo bề rộng đầu; seat = { dome, maxY }. Trả { ky: hệ số dãn mũ theo trục đầu, brimRel: cao độ mép vành }. */
export function helmetSeat(browU, knotTopU, hScale, seat) {
  const ky = Math.min(seat.maxY || 1.3, Math.max(1, (knotTopU - browU + 0.008) / (seat.dome * hScale)));   // đủ chỗ chứa lô tóc
  const brimRel = Math.max(browU + 0.012, knotTopU + 0.008 - seat.dome * hScale * ky);                      // lô tóc quá cao: nâng vành vừa đủ
  return { ky, brimRel };
}

// ---- mũ mạng: vành quấn trán + voan (dựng bằng mã) ----
const VEIL_CACHE = { veilGeo: null, bandGeo: new Map(), mats: {} };
function sharedMat(key, params) {
  if (!VEIL_CACHE.mats[key]) { const m = new THREE.MeshStandardMaterial(params); m.userData.hqShared = true; VEIL_CACHE.mats[key] = m; }
  return VEIL_CACHE.mats[key];
}
/** voan: mặt quay tròn 224° phía SAU, từ mép vành mũ (bán kính 17,6 cm) rủ 22,6 cm xuống sau gáy + hai bên, xòe nhẹ ra 20,7 cm;
 *  càng xuống càng thu về phía sau (±85°) để không đụng vai; mép dưới lượn sóng. Toạ độ trong khung của món mũ (chưa nhân tỉ lệ). */
function veilGeometry() {
  if (VEIL_CACHE.veilGeo) return VEIL_CACHE.veilGeo;
  const SEG = 40, ROWS = 6, half0 = 1.96;                   // ±112° quanh hướng sau (−Z)
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= SEG; i++) {
    const off = -half0 + (2 * half0 * i) / SEG;
    for (let j = 0; j <= ROWS; j++) {
      const t = j / ROWS, o = off * (1 - 0.24 * t);          // thu góc theo chiều sâu
      const r = 0.176 + 0.031 * t * t + 0.006 * Math.sin(off * 7 + 1.3) * t;
      const y = 0.006 - 0.226 * t - 0.014 * Math.sin(off * 5.5) * t * t;
      pos.push(-r * Math.sin(o), y, -r * Math.cos(o)); uv.push(i / SEG, 1 - t);
    }
  }
  for (let i = 0; i < SEG; i++) for (let j = 0; j < ROWS; j++) { const a = i * (ROWS + 1) + j, b = a + ROWS + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); g.userData.hqShared = true;
  VEIL_CACHE.veilGeo = g; return g;
}
/** dải quấn trán (hàm thuần): băng vải rộng 2,4 cm đi qua đường viền rho (≥ 8 bán kính quanh trục sọ: cung 0 = trước, tăng dần sang
 *  phải; đơn vị trước tỉ lệ) — đáy ở y 0, đỉnh xòe thêm 0,3 cm. Không có viền thì dùng elip nửa trục ngang a, trước fF / sau fB. */
export function bandGeometry(rho, a, fF, fB) {
  const N = 48, SEC = Array.isArray(rho) && rho.length >= 8 ? rho.length : 0, pos = [], uv = [], idx = [];
  const zC = (fF - fB) / 2, b = (fF + fB) / 2;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2, sn = Math.sin(t), cs = Math.cos(t);
    let x = a * sn, z = zC + b * cs;
    if (SEC) { const g = (i / N) * SEC, k = Math.floor(g), w = g - k, r = rho[k % SEC] * (1 - w) + rho[(k + 1) % SEC] * w; x = r * sn; z = r * cs; }
    pos.push(x, 0, z, x + 0.003 * sn, 0.024, z + 0.003 * cs); uv.push(i / N, 0, i / N, 1);
  }
  for (let i = 0; i < N; i++) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  g.userData.hqShared = true;
  return g;
}
/** Phần dựng thêm của mũ mạng (trả mảng Mesh, toạ độ TRONG khung của món mũ — trục Y = lên của đầu, +Z = trước, đơn vị trước khi
 *  nhân tỉ lệ). probe: kết quả measureHeadBind (centreL, upL, bandU, band.pts hoặc band.rx / front / back) · hScale: tỉ lệ món ·
 *  originRel: cao độ gốc mũ so với XƯƠNG Head theo trục đầu · browRig: hiệu chỉnh cao độ dải theo rig ({ rig: mét }). */
export function buildVeilExtra(probe, hScale, rigId = '?', originRel = -0.064, browRig = null) {
  const B = probe.band || { rx: 0.08, front: 0.08, back: 0.08 };
  const hs = hScale > 0.01 ? hScale : 1;
  // bandU tính so với TÂM SỌ, originRel so với XƯƠNG → phải cộng cao độ tâm sọ (so với xương). Quên cộng thì dải rơi xuống tầm mũi /
  // miệng (lỗi vòng 3, ảnh a3b: hero_m thấp 1,6 cm, merchant 8,4 cm).
  const cU = probe.centreL && probe.upL ? probe.centreL.dot(probe.upL) : 0;
  const yB = (cU + probe.bandU + ((browRig || {})[rigId] || 0) - originRel) / hs - 0.012;    // đáy dải quấn (khung mũ): tâm dải = bandU = vành mắt + 3,7 cm (+ hiệu chỉnh rig)
  const rho = Array.isArray(B.pts) && B.pts.length >= 8 ? B.pts.map((x) => x / hs) : null;
  const a = B.rx / hs, fF = B.front / hs, fB = B.back / hs;  // nửa trục ngang / trước / sau (khi không có viền)
  const key = (rho || [a, fF, fB]).map((x) => x.toFixed(3)).join('|'); // gom bước 1 mm → tái sử dụng BufferGeometry giữa các NPC cùng rig
  if (!VEIL_CACHE.bandGeo.has(key)) {
    if (VEIL_CACHE.bandGeo.size >= 64) VEIL_CACHE.bandGeo.delete(VEIL_CACHE.bandGeo.keys().next().value);
    VEIL_CACHE.bandGeo.set(key, bandGeometry(rho, a, fF, fB));
  }
  const band = new THREE.Mesh(VEIL_CACHE.bandGeo.get(key), sharedMat('band', { color: 0x24395c, roughness: 0.62, metalness: 0.05, side: THREE.DoubleSide }));
  band.name = 'gear_npc_hat_veiled_band'; band.castShadow = false; band.receiveShadow = true; band.position.set(0, yB, 0);
  const veil = new THREE.Mesh(veilGeometry(), sharedMat('veil', { color: 0xe6dcc4, transparent: true, opacity: 0.42, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, depthWrite: false }));
  veil.name = 'gear_npc_hat_veiled_veil'; veil.castShadow = false; veil.receiveShadow = false; veil.renderOrder = 1;
  return [band, veil];
}
const HEAD_EXTRAS = { veil: (probe, hs, rigId, originRel, seat) => buildVeilExtra(probe, hs, rigId, originRel, seat && seat.browRig) };
// ==== [outfit-v3-pure] kết thúc khối hàm THUẦN vòng 3 ====

function hasAnyGear(gear) {
  return !!(gear && (gear.head || gear.face || gear.collar || gear.back || gear.hand));
}

export function attachNpcGear(root, bone, gear, { rigId = 'hero_m', build = null } = {}) {
  if (!hasAnyGear(gear)) return { update() {}, dispose() {} };
  const grp = new THREE.Group();
  grp.name = 'hq-npc-gear';
  root.add(grp);

  const slots = { head: null, face: null, collar: null, back: null, hand: null };
  let disposed = false;
  const anc = RIG_ANCHORS[rigId] || RIG_ANCHORS.hero_m;
  const bx = Number.isFinite(build?.x) ? build.x : 1;
  const bz = Number.isFinite(build?.z) ? build.z : bx;
  const tone = gear.tone ?? 0;
  const headItem = gear.head || null;                                      // [outfit-fix vòng 2] chỗ ngồi theo từng món
  let probeMesh = null, probe = null, probeScan = 0;
  let extras = null;                                                       // [vòng 3] phần dựng bằng mã đi kèm món head (mũ mạng)

  ensureLibrary().then((lib) => {
    if (disposed || !lib) return;
    if (gear.head) {
      const m = cloneGearMesh(gear.head, tone);
      if (m) {
        if ((HEAD_SEAT[gear.head] || {}).extra) {                        // [vòng 3] nhóm chứa cả món glb lẫn phần dựng thêm
          m.name = `gear_${gear.head}_glb`;
          const holder = new THREE.Group(); holder.name = `gear_${gear.head}`; holder.add(m); grp.add(holder); slots.head = holder;
        } else { grp.add(m); slots.head = m; }
      }
    }
    if (gear.face) {
      // râu bạc hoặc râu đen giữ nguyên sắc thật trong atlas (tone 0) để không bị nhuộm xanh/đỏ
      const m = cloneGearMesh(gear.face, 0);
      if (m) { grp.add(m); slots.face = m; }
    }
    if (gear.collar) {
      const m = cloneGearMesh(gear.collar, tone);
      if (m) { grp.add(m); slots.collar = m; }
    }
    if (gear.back) {
      const m = cloneGearMesh(gear.back, gear.back === 'npc_back_gourd' ? 0 : tone);
      if (m) { grp.add(m); slots.back = m; }
    }
    if (gear.hand) {
      const m = cloneGearMesh(gear.hand, gear.hand === 'npc_hand_lantern' ? 0 : tone);
      if (m) { grp.add(m); slots.hand = m; }
    }
  });

  const setFromBasis = (obj, worldPos, right, up, fwd, scaleVec) => {
    _mat.makeBasis(right, up, fwd);
    _wq.setFromRotationMatrix(_mat);
    _pos.copy(worldPos).applyMatrix4(_rootInv);
    obj.position.copy(_pos);
    obj.quaternion.copy(_rqInv).multiply(_wq);
    if (scaleVec) obj.scale.copy(scaleVec);
  };

  function update(dist = 0, seated = false, seatMode = null) {
    if (disposed || !grp.children.length) return;
    const maxDist = getModelQuality() === 'low' ? 20 : 34;
    if (dist > maxDist) {
      grp.visible = false;
      return;
    }
    grp.visible = true;
    root.updateMatrixWorld(true);
    _rootInv.copy(root.matrixWorld).invert();
    root.getWorldQuaternion(_rq);
    _rqInv.copy(_rq).invert();

    // Hướng tiến mặc định theo trục +Z của root trong không gian thế giới
    _rf.set(0, 0, 1).applyQuaternion(_rq).normalize();

    // --- 1. Đầu & râu: theo phép quay THẾ GIỚI của xương Head + các mốc đã đo ở tư thế bind (measureHeadBind) ---
    if ((slots.head || slots.face) && bone.Head) {
      // lưới da lớn nhất hiện có; lưới gần (nhiều đỉnh hơn) về sau thì đo lại — mỗi lưới chỉ đo một lần
      if (!probe || (!probe.big && (++probeScan % 60) === 0)) {
        let best = null;
        root.traverse((o) => { if (o.isSkinnedMesh && !o.userData.qhDau && o.skeleton && o.geometry?.attributes?.position && (!best || o.geometry.attributes.position.count > best.geometry.attributes.position.count)) best = o; });
        if (best && best !== probeMesh) {
          probeMesh = best;
          const pk = headProbeKey(best);
          if (!HEAD_PROBES.has(pk)) cacheHeadProbe(pk, measureHeadBind(best, bone.Head.name));
          probe = resolveHeadProbe(root, best, bone.Head.name);          // [vòng 3] mốc của lưới đo ra miệng TRƯỚC tâm sọ
        }
      }
      // [Quang Học 24/12] đang hiện đầu dựng bằng mã (quanghoc/nguoi-do.js): món đội đầu lấy chỗ ngồi đo trên CHÍNH đầu đó, không lấy số của đầu cũ
      const doCu = probe; probe = root.userData.qhMoc || probe; if (extras && extras.cua !== probe) { for (const e of extras) e.removeFromParent(); extras = null; }
      if (probe) {
        bone.Head.getWorldQuaternion(_hq);                        // mũ/râu theo mọi cúi / ngẩng / ngoảnh của đầu
        _up.copy(probe.upL).applyQuaternion(_hq);
        _fwd.copy(probe.fwdL).applyQuaternion(_hq);
        _fwd.addScaledVector(_up, -_fwd.dot(_up));
        if (_fwd.lengthSq() < 1e-6) _fwd.copy(_rf).addScaledVector(_up, -_rf.dot(_up));
        if (_fwd.lengthSq() < 1e-6) _fwd.set(0, 0, 1);
        _fwd.normalize();
        _right.crossVectors(_up, _fwd).normalize();
        _fwd.crossVectors(_right, _up).normalize();
        bone.Head.getWorldPosition(_p0);
        const hScale = probe.mu ? probe.mu.co.x : Math.min(1.12, Math.max(0.86, probe.headW / 0.172)) * (0.65 + 0.35 * bx);   // tỉ lệ theo bề rộng đầu thật của rig (đo 11,9–18,9 cm)
        const seat = HEAD_SEAT[headItem] || HEAD_SEAT.default;
        if (slots.head) {
          const scale = _p2;                                             // (dùng lại biến tạm: setFromBasis chép ngay)
          scale.setScalar(hScale);
          _p3.copy(probe.crownL); if (probe.mu) { _p3.copy(probe.mu.goc); scale.copy(probe.mu.co); }
          else if (seat.back != null) {                                 // đồ tóc: cài ở sau đỉnh sọ (nơi có búi sẵn) — không chất búi trên đỉnh
            _p3.addScaledVector(probe.upL, -seat.back * hScale).addScaledVector(probe.fwdL, -seat.backF * hScale);
          } else if (seat.top != null) _p3.addScaledVector(probe.upL, seat.top - seat.topY * hScale);   // mũ chóp: đỉnh chóp nằm trên đỉnh sọ
          else if (seat.brow != null) {                           // [vòng 3] mũ giáp: vành mũ nằm trên vành mắt; chóp chứa lô tóc
            const s = helmetSeat(probe.browU + ((seat.browRig || {})[rigId] || 0), probe.knotTopU, hScale, seat);   // vành mắt + hiệu chỉnh từng rig
            _p3.copy(probe.centreL).addScaledVector(probe.upL, s.brimRel - seat.rim * hScale * s.ky);
            scale.set(hScale, hScale * s.ky, hScale);
          } else _p3.addScaledVector(probe.upL, -(seat.drop + seat.rim) * hScale);                      // mũ vành: mép mũ ôm dưới đỉnh sọ
          _p3.applyQuaternion(_hq).add(_p0);
          setFromBasis(slots.head, _p3, _right, _up, _fwd, scale);
          if (seat.extra && !extras) {                            // [vòng 3] phần dựng bằng mã đi kèm (một lần / nhân vật)
            const build = HEAD_EXTRAS[seat.extra];
            // lỗi dựng phần thêm không được làm ngỏng vòng lặp khung của game: bỏ qua và đánh dấu đã thử (không thử lại mỗi khung)
            extras = []; extras.cua = probe;
            // gốc món mũ nằm cách tâm sọ: (đỉnh sọ − độ hạ) theo trục đầu — phần thêm tính toạ độ theo gốc này (lần đầu truyền thiếu đỉnh sọ → vành nổi lên trên mũ)
            const originRel = probe.crownL.dot(probe.upL) - (probe.mu ? 0 : (seat.drop + seat.rim) * hScale);
            const dung = (seat) => build(probe, hScale, rigId, originRel, seat) || []; // đầu dựng bằng mã đã đo sẵn chỗ ngồi: không nhận số hiệu chỉnh của đầu cũ (seat = null)
            try { if (build) { for (const e of dung(probe.qh ? null : seat)) { extras.push(e); slots.head.add(e); } } } catch (e) { console.warn('[npc-gear3d] không dựng được phần thêm của', headItem, e && e.message); }
          }
        }
        if (slots.face) { _p3.copy(probe.mouthL).applyQuaternion(_hq).add(_p0); setFromBasis(slots.face, _p3, _right, _up, _fwd, _p2.setScalar(hScale)); }
      } else if (bone.head_end) {
        bone.Head.getWorldPosition(_p0);
        bone.head_end.getWorldPosition(_p1);
        _up.subVectors(_p1, _p0);
        const headH = Math.min(0.32, Math.max(0.14, _up.length()));
        if (headH > 1e-4) _up.divideScalar(headH);
        else _up.set(0, 1, 0);

        if (bone.headfront) {
          bone.headfront.getWorldPosition(_p2);
          _fwd.subVectors(_p2, _p0);
        } else {
          _fwd.copy(_rf);
        }
        _fwd.addScaledVector(_up, -_fwd.dot(_up));
        if (_fwd.lengthSq() < 1e-6) _fwd.copy(_rf).addScaledVector(_up, -_rf.dot(_up));
        if (_fwd.lengthSq() < 1e-6) _fwd.set(0, 0, 1);
        _fwd.normalize();
        _right.crossVectors(_up, _fwd).normalize();
        _fwd.crossVectors(_right, _up).normalize();

        const hScale = (headH / 0.22) * (0.65 + 0.35 * bx);
        if (slots.head) {
          _p3.copy(_p0).addScaledVector(_up, anc.crownFrac * headH);
          setFromBasis(slots.head, _p3, _right, _up, _fwd, _p2.setScalar(hScale));
        }
        if (slots.face) {
          _p3.copy(_p0).addScaledVector(_up, anc.chinFrac * headH).addScaledVector(_fwd, anc.chinFwd * (headH / 0.22));
          setFromBasis(slots.face, _p3, _right, _up, _fwd, _p2.setScalar(hScale));
        }
      }
      probe = doCu;
    }

    // --- 2. Cổ / vai & đồ đeo lưng (Spine02, neck) ---
    if ((slots.collar || slots.back) && bone.Spine02 && bone.neck) {
      bone.Spine02.getWorldPosition(_p0);
      bone.neck.getWorldPosition(_p1);
      _up.subVectors(_p1, _p0);
      const torLen = Math.max(0.18, _up.length());
      _up.normalize();

      // Hướng trước thân: ưu tiên góc quay mặt chiếu ngang pha với hướng gốc
      if (bone.headfront && bone.Head) {
        bone.headfront.getWorldPosition(_p2);
        bone.Head.getWorldPosition(_p3);
        _fwd.subVectors(_p2, _p3).lerp(_rf, 0.45);
      } else {
        _fwd.copy(_rf);
      }
      _fwd.addScaledVector(_up, -_fwd.dot(_up));
      if (_fwd.lengthSq() < 1e-6) _fwd.set(0, 0, 1);
      _fwd.normalize();
      _right.crossVectors(_up, _fwd).normalize();
      _fwd.crossVectors(_right, _up).normalize();

      if (slots.collar) {
        _p3.copy(_p0).lerp(_p1, 0.78).addScaledVector(_fwd, -0.022);
        setFromBasis(slots.collar, _p3, _right, _up, _fwd, _p2.set(anc.shoulderScale * bx, 1.0, anc.shoulderScale * bz));
      }
      if (slots.back) {
        const backOff = anc.backZ * (0.75 + 0.25 * bz);
        _p3.copy(_p0).lerp(_p1, 0.48).addScaledVector(_fwd, backOff);
        setFromBasis(slots.back, _p3, _right, _up, _fwd, _p2.set(0.75 + 0.25 * bx, 0.9 + 0.1 * (torLen / 0.30), 1.0));
      }
    }

    // --- 3. Đạo cụ cầm tay (RightHand) ---
    if (slots.hand) {
      if ((seated && (seatMode === 'tea' || seatMode === 'write')) || !bone.RightHand) {
        slots.hand.visible = false;
      } else {
        slots.hand.visible = true;
        bone.RightHand.getWorldPosition(_p0);
        if (bone.RightForeArm) {
          bone.RightForeArm.getWorldPosition(_p1);
          _up.subVectors(_p0, _p1);
          if (_up.lengthSq() > 1e-6) _up.normalize();
          else _up.set(0, 1, 0);
        } else {
          _up.set(0, 1, 0);
        }
        _fwd.copy(_rf).addScaledVector(_up, -_rf.dot(_up));
        if (_fwd.lengthSq() < 1e-6) _fwd.set(0, 0, 1);
        _fwd.normalize();
        _right.crossVectors(_up, _fwd).normalize();
        _fwd.crossVectors(_right, _up).normalize();
        // Xoay nhẹ quạt/đèn/phất trần hướng ra trước tự nhiên thay vì cắm thẳng theo cổ tay
        _up.set(0, 1, 0).applyQuaternion(_rq);
        _fwd.copy(_rf);
        _right.crossVectors(_up, _fwd).normalize();
        setFromBasis(slots.hand, _p0, _right, _up, _fwd, _p2.setScalar(1.0));
        slots.hand.quaternion.multiply(gear.hand === 'npc_hand_fan' ? _fanTilt : _handTilt);
      }
    }
  }

  return {
    update,
    dispose() {
      disposed = true;
      grp.removeFromParent();
      grp.clear();
    },
  };
}
