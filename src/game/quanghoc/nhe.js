// QUANG HỌC — nhẹ khung hình: việc thừa trên luồng chính (docs/QUANG-HOC-MANIFEST.md §10)
//
// Đo 23/12 ở đại lộ, mỗi khung: 2.134 lượt vẽ, 274 lần three tra lại chương trình, 10.526 vật tính lại ma trận (5.703 vật đang ẩn).
//   · Vỏ nhà lớn mang cờ «trong suốt» vĩnh viễn chỉ để có lúc làm mờ khi che người chơi → mỗi mảng vẽ HAI lượt (mặt sau rồi mặt trước),
//     mỗi lượt three đánh dấu vật liệu «vừa đổi» và tra lại chương trình: 84 lượt vẽ + 186 lần tra thừa mỗi khung.
//   · Danh sách vật đặc chỉ xếp theo vật liệu: vật xa tô trước rồi bị vật gần đè lên; một vật liệu dùng chung cho vật thường và vật nhân bản thì lật chương trình qua lại.
//   · Vật ẩn vẫn đi hết cây con để tính ma trận.
import * as THREE from 'three';
import { isInstalled } from './chunks.js';

export const nheStats = { vo: 0, mo: 0, motLuot: 0, bo: 0, xet: 0, matCho: 0, matTen: '' }; // vo: vật liệu vỏ nhà đã đổi · mo: số lần chuyển đặc↔mờ · bo: nhánh ẩn được bỏ qua (cộng dồn) · xet: vật đã xét

/**
 * Vật liệu vỏ nhà làm mờ được: ĐẶC khi độ mờ = 1, trong suốt một lượt khi đang mờ.
 * `blending` khác NormalBlending lúc đặc nên khoá chương trình của three («opaque») giống hệt nhau ở hai trạng thái: đổi qua lại không biên dịch gì.
 */
export function voMo(c) {
  if (!isInstalled()) return c;
  let o = 1; nheStats.vo++;
  const dat = (m, v) => { const mo = v < 0.995; if (m.transparent !== mo) { m.transparent = mo; nheStats.mo++; } m.blending = mo ? THREE.NormalBlending : THREE.NoBlending; };
  c.forceSinglePass = true; c.userData.voMo = true; dat(c, 1);
  Object.defineProperty(c, 'opacity', { configurable: true, enumerable: true, get: () => o, set(v) { o = v; dat(this, v); } });
  return c;
}

/** Tấm phẳng hai mặt không ghi độ sâu (cá, vòng la bàn trời, tia cộng sáng): vẽ hai lượt không khác gì một lượt. */
export function motLuot(m) {
  if (m.isMeshBasicMaterial && m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass && (!m.depthWrite || m.blending === THREE.AdditiveBlending)) { m.forceSinglePass = true; nheStats.motLuot++; }
}

const loai = (o) => { let k = o._qhK; if (k === undefined) { const c = o.geometry?.attributes.color; k = o._qhK = (o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : o.isSkinnedMesh ? 3 : 0) + (c && c.itemSize === 4 ? 4 : 0); } return k; };
const GAN = 30;
/**
 * compileAsync bền. Bản của three hỏi currentProgram.isReady() của từng vật liệu đang chờ; vật liệu nào bị huỷ giữa chừng thì currentProgram mất, hàm văng lỗi
 * trong setTimeout và lời hứa KHÔNG BAO GIỜ xong → màn nạp đứng tới hết giờ chờ (đo 23/12: 57 s thay vì 15–20 s, khoảng một lần trong sáu lần vào).
 * Kẻ huỷ có sẵn trong game: fx-creatures.js thay vật liệu đàn chim khi mô hình chim tải xong. Ở đây vật liệu đã huỷ thì thôi chờ, đếm vào nheStats.matCho.
 */
export function bienDichBen(renderer) {
  const PR = renderer.properties;
  renderer.compileAsync = (scene, camera, dich = null) => {
    const M = renderer.compile(scene, camera, dich);
    return new Promise((xong) => {
      const xem = () => { for (const m of M) { const p = PR.get(m).currentProgram; if (!p) { nheStats.matCho++; nheStats.matTen = (m.type + ' ' + (m.name || m.customProgramCacheKey?.() || '')).slice(0, 90); } if (!p || p.isReady()) M.delete(m); } if (M.size) setTimeout(xem, 10); else xong(scene); };
      if (renderer.extensions.get('KHR_parallel_shader_compile') !== null) xem(); else setTimeout(xem, 10);
    });
  };
}
/**
 * SỔ «ĐÃ VẼ ĐƯỢC CHƯA»: chương trình cho đúng bộ (vật liệu, hình, loại vật) đã biên dịch xong chưa? Chưa thì ghi vào hàng gửi biên dịch song song (index.js › guiHoan).
 * Cùng một vật liệu nhưng vật có xương · nhân bản · màu đỉnh bốn kênh · số khuôn hình khác nhau thì three dùng chương trình KHÁC → mỗi biến thể một dòng, một đồng hồ riêng.
 * `xet` hỏi cho một vật liệu · `san` hỏi cho cả vật (nguoi.js hỏi TRƯỚC khi đổi lưới thân) · `lui` vật liệu lần trước còn dùng vẽ tạm được không (cùng hình, chưa huỷ, chưa đổi).
 * Vật mang ba dấu qhVe · qhVb · qhVg = vật liệu, số hiệu, hình đã được xét là vẽ được lần gần nhất. `hang`: [vật, vật liệu, biến thể, sổ của vật liệu].
 */
export function soVe(renderer, st, { han = 10000, gio = () => performance.now() } = {}) {
  const PR = renderer.properties, hang = []; st.hoan = st.boVe = st.boVeTo = st.veLui = st.veHinhCu = st.quaHan = 0;
  function xet(mat, geo, obj) {
    const q = PR.get(mat), va = mat.vertexColors === true && geo.attributes.color?.itemSize === 4, mt = geo.morphAttributes, mo = mt.position || mt.normal || mt.color, nm = mo ? mo.length : 0;
    const b = (obj.isSkinnedMesh ? 1 : 0) | (obj.isInstancedMesh ? (obj.instanceColor ? 6 : 2) : 0) | (va ? 8 : 0) | (nm << 4), doi = !mat.transparent && q.__version !== undefined && q.__version !== mat.version;
    const S = q.qhS && !(doi && q.qhS.ver !== mat.version) ? q.qhS : (q.qhS = { ver: mat.version, duoc: new Set(), cho: new Map(), t: new Map() }); // vật liệu vừa đổi (needsUpdate): chương trình cũ không dùng được nữa
    if (S.duoc.has(b)) return true;
    const c = S.cho.get(b), p = q.currentProgram, t = S.t.get(b), xong = c?.isReady ? c.isReady() : c === undefined && !doi && !!p && q.skinning === !!obj.isSkinnedMesh && q.instancing === !!obj.isInstancedMesh && q.vertexAlphas === va && q.morphTargetsCount === nm && p.isReady();
    if (xong || (t !== undefined && gio() - t > han)) { if (!xong) st.quaHan++; S.duoc.add(b); return true; } // quá hạn thì thôi hoãn, vẽ như cũ (luồng chính đứng chờ tới khi biên dịch xong)
    if (c === undefined) { S.cho.set(b, null); S.t.set(b, gio()); hang.push([geo === obj.geometry && mat === obj.material ? obj : Object.create(obj, { geometry: { value: geo }, material: { value: mat } }), mat, b, S]); st.hoan++; }
    return false;
  }
  const lui = (obj, geo = obj.geometry) => { const c = obj.qhVe; return c && c !== obj.material && obj.qhVg === geo && c.version === obj.qhVb && !Array.isArray(obj.material) && PR.has(c) && PR.get(c).currentProgram?.isReady() ? c : null; };
  /** Lưới có xương vừa ĐỔI HÌNH sang loại cần chương trình khác (Sư Phụ ngồi xuống: váy thêm 6 dáng) mà chương trình chưa xong → vẽ tiếp hình cũ, khỏi biến mất. Đo 24/12: ông mất tích 2 giây ngay sau khi mở màn. Trả vật thay để vẽ, null nếu không có. */
  const luiHinh = (obj, mat, geo) => { const g = obj.qhVg; if (!g || g === geo || !obj.isSkinnedMesh || obj.qhVe !== mat || obj.qhVb !== mat.version) return null; if (obj.qhCu?.geometry !== g) Object.defineProperty(obj, 'qhCu', { value: Object.create(obj, { geometry: { value: g } }), configurable: true, writable: true }); return obj.qhCu; };
  const san = (obj, geo = obj.geometry) => { let ok = true; for (const m of [].concat(obj.material)) if (m?.isMeshStandardMaterial && !(obj.qhVe === m && obj.qhVb === m.version && obj.qhVg === geo) && !xet(m, geo, obj)) ok = false; return ok; };
  return { hang, xet, lui, luiHinh, san };
}
/** three duyệt cả cảnh ở MỖI lần compile chỉ để tìm đèn. Gửi 5 chương trình một đợt thì thành hàng trăm lượt duyệt vài nghìn vật (đo 24/12: 0,5–0,8 giây của luồng chính trong màn nạp).
 *  Tìm một lần rồi, trong lúc chạy `viec`, cho cảnh chỉ đi qua đúng các đèn đó. Giữ nguyên đối tượng cảnh (không dùng cảnh thế): three ghi trạng thái đèn theo cảnh, đổi cảnh là mọi vật liệu phải nối lại ở lần vẽ đầu. */
export function chiDen(canh) {
  const den = []; canh.traverseVisible((o) => { if (o.isLight) den.push(o); }); const di = (fn) => { for (const d of den) fn(d); };
  return (viec) => { canh.traverseVisible = di; try { return viec(); } finally { delete canh.traverseVisible; } };
}
/** Lưới mồi cho THÚ: tệp glb có xương, bốn ảnh PBR, hai mặt, không khuôn hình. Chúng chỉ nạp khi vòng lặp game đã chạy, tức phút chót của màn nạp, nhưng mọi loài dùng CHUNG một chương trình
 *  → gửi từ đầu bằng một tam giác có đúng các đặc điểm đó (render3d.js › napDau). Đo 24/12: ba con đứng cách 25 m hiện muộn 0,3–1,4 giây sau khi mở màn. */
export function moiThu() {
  const g = new THREE.BufferGeometry(); for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2], ['skinIndex', 4], ['skinWeight', 4]]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * k), k));
  const t = new THREE.Texture(), o = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ map: t, normalMap: t, roughnessMap: t, metalnessMap: t, side: THREE.DoubleSide })); o.castShadow = o.receiveShadow = true; return new THREE.Group().add(o);
}
/** Vật bị bỏ qua khung này có đáng để giữ màn nạp không: cây cỏ gom chung, vật trong 35 m, hoặc vật to trên màn hình (bán kính trên 1/20 cự ly). Cái bàn trong nhà cách 50 m thì không. */
export const dangKe = (obj, geo, cam) => {
  if (obj.isInstancedMesh) return true; const e = obj.matrixWorld.elements, c = cam.matrixWorld.elements, d = Math.hypot(e[12] - c[12], e[13] - c[13], e[14] - c[14]); if (d < 35) return true;
  const r = geo.boundingSphere?.radius || 0; return r * Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])) > d * 0.05;
};
const CO_CONG = /^Mesh(Standard|Physical)Material$/; // loại vật liệu mà cổng trên biết hoãn
/**
 * Lượt hâm nóng CUỐI màn nạp («Sắp xong…») đợi bao lâu. render3d.js đã gửi sớm từ các khung trước đó nên thường chỉ còn vài trăm ms. Vật liệu chuẩn chưa xong đã có cổng ở trên lo (vật đó hiện sau một nhịp), nên chỉ đợi tối đa `ms`:
 * đợi được thì nên đợi, vì lần vẽ đầu của một chương trình vừa xong vẫn làm khựng 50–300 ms, để dưới màn che thì hơn.
 * `thieu()` trả [số khung đã vẽ, số vật ĐÁNG KỂ khung gần nhất phải bỏ qua]: hai khung liền không thiếu gì thì mở màn luôn. Phần lớn chương trình muộn là lưới GẦN của người đứng cách 25 m, chỉ hiện khi máy quay vào dưới 15 m.
 * Loại khác (bóng đổ, hạt, nét, shader riêng) vẽ lúc chưa xong là luồng chính đứng chờ: đợi cho đủ. Vật liệu bị bỏ giữa chừng cũng không treo được lượt này: chương trình của nó rời danh sách.
 * Đo 24/12: trước đây đợi trọn 1,9–3,8 giây cho 8–14 chương trình của người và đồ tới muộn. st.nong: đã đợi bao lâu, mở màn khi còn dở những chương trình nào.
 */
export const hamVua = (renderer, st, { ms = 1200, thieu = () => [0, 1], gio = () => performance.now() } = {}) => new Promise((ok) => {
  const t0 = gio(); let cu = thieu()[0], du = 0; const xet = () => {
    const L = renderer.info.programs.filter((p) => !p.isReady()), t = gio() - t0, [k, n] = thieu(); if (k !== cu) { cu = k; du = n ? 0 : du + 1; }
    if (L.length && ((t < ms && du < 2) || L.some((p) => !CO_CONG.test(p.type)))) { setTimeout(xet, 12); return; }
    st.nong = { cho: Math.round(t), du, con: L.map((p) => p.name || p.type) }; ok(L.length);
  }; xet();
});
/**
 * Thứ tự vẽ vật đặc: nhóm, renderOrder, rồi vật có tâm trong 30 m vẽ TRƯỚC (che được phần lớn màn hình, vật xa khỏi tô những điểm ảnh bị khuất); trong mỗi quãng gom theo vật liệu,
 * loại vật, gần trước xa sau. Đo 23/12: 4K bờ sông 22,3 → 17,5 ms, đại lộ 33,9 → 30,3 ms; 1600×900 không đổi. Bốn quãng hay gần trước hẳn thì tốn thêm lần đổi vật liệu, không lợi hơn.
 * `z` của three ở đây là z trước khi chia w: gần đúng bằng cự ly mét.
 */
export function xepDac(a, b) {
  if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
  if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
  const x = a.z < GAN; if (x !== b.z < GAN) return x ? -1 : 1;
  const d = a.material.id - b.material.id; if (d !== 0) return d;
  const k = loai(a.object) - loai(b.object); if (k !== 0) return k;
  return a.z !== b.z ? a.z - b.z : a.id - b.id;
}

/**
 * Tính ma trận thế giới cho cả cảnh nhưng KHÔNG đi vào cây con của vật ẩn khi vật ẩn đó đứng yên.
 * Vật ẩn vẫn tính ma trận của chính nó; khác lần trước (hoặc số con đổi) thì đi hết cây con như three → lúc hiện lại, tia chọn vật và chỗ gắn đồ luôn đúng.
 */
export function ganMaTran(scene) {
  const goc = THREE.Object3D.prototype.updateMatrixWorld;
  const di = (o, ep) => {
    if (o.updateMatrixWorld !== goc) { o.updateMatrixWorld(ep); return; } // lưới có xương, camera, vật tự viết hàm riêng
    if (o.matrixAutoUpdate) o.updateMatrix();
    if (o.matrixWorldNeedsUpdate || ep) { if (o.matrixWorldAutoUpdate === true) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); o.matrixWorldNeedsUpdate = false; ep = true; }
    const C = o.children, n = C.length; if (n === 0) return;
    if (o.visible === false) {
      const e = o.matrixWorld.elements; let w = o._qhW, giong = !!w && w[12] === n;
      if (giong) for (let i = 0; i < 12; i++) if (w[i] !== e[i < 3 ? i : i < 6 ? i + 1 : i < 9 ? i + 2 : i + 3]) { giong = false; break; }
      if (giong) { nheStats.bo++; return; }
      w ||= o._qhW = new Float64Array(13); w[12] = n; for (let i = 0; i < 12; i++) w[i] = e[i < 3 ? i : i < 6 ? i + 1 : i < 9 ? i + 2 : i + 3];
    } else if (o._qhW) o._qhW = null; // đã hiện: lần ẩn sau đi hết một lượt rồi mới nghỉ
    for (let i = 0; i < n; i++) di(C[i], ep);
  };
  scene.updateMatrixWorld = function (ep) {
    if (ep) return goc.call(this, true);
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (this.matrixWorldNeedsUpdate) { this.matrixWorld.copy(this.matrix); this.matrixWorldNeedsUpdate = false; ep = true; }
    const C = this.children; for (let i = 0; i < C.length; i++) di(C[i], ep);
  };
}
