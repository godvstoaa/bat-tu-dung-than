// ============================================================================
//  APPLY-FACE — áp bộ tham số mặt (facegen.js) lên nhân vật ĐANG SỐNG. 0 Three.js / 0 DOM.
//  Spec facegen §4 · §5 · §6. Chạy được cả trong Node (test dùng lưới giả).
//  · morph: mọi lưới dưới gốc nhân vật → morphTargetInfluences[i] theo morphTargetDictionary, đúng TÊN.
//    three r170: GLTFLoader gắn dictionary lên MESH (extras.targetNames), KHÔNG phải geometry → lưới gần dựng
//    mới ở characters.loadNear phải chép lại từ lưới nguồn (mất ở đó = mặt «biến mất» sau khi đổi bậc LOD).
//    influences là mảng RIÊNG TỪNG BẢN SAO (không phải uniform) → 20 bản sao một rig không tốn thêm GPU.
//  · da: KHÔNG có đường thứ hai — skinShift đi đúng đường cũ tint.skinShift → charMaterial → uVar.x
//    (characters.js). Đổi da nhân vật đang sống = tạo lại vật liệu qua charMaterial (cùng cache MATS).
//  · lưới chưa có morph mq_* → KHÔNG làm gì, không ném lỗi; console.warn MỘT lần mỗi (rig, geometry).
//    (GLB có shape key do agent khác sản xuất — chưa có thì đây là no-op an toàn.)
//  · KHÔNG làm ở pha này: uniform uFace (browDark / lipWarm), nốt ruồi.
// ============================================================================
import { FACE_MORPHS, faceMorphVector, faceKey } from './facegen.js';

// Số liệu gỡ lỗi / kiểm thử: window.__faceStats (đối tượng này, cập nhật tại chỗ)
//   characters = nhân vật ĐÃ nhận bộ tham số mặt · players = số lần tạo nhân vật người chơi · meshes = lưới đã duyệt
//   dicts      = lưới CÓ morph dictionary (GLB chưa có shape key → 0) · withFace = lưới đã ghi được morph mq_*
//   unnamed    = lưới CÓ morph target nhưng THIẾU tên mq_* (GLB sai hợp đồng extras.targetNames — mặt không hiện)
//   missing    = số cảnh báo «chưa có morph» đã phát (tối đa 1 lần mỗi (rig, lưới))
const stats = { calls: 0, characters: 0, players: 0, meshes: 0, dicts: 0, withFace: 0, unnamed: 0, values: 0, missing: 0, geomsWithFace: 0, geomsMissing: 0 };
if (typeof globalThis !== 'undefined' && globalThis.__faceStats === undefined) globalThis.__faceStats = stats;
export function faceStats() { return { ...stats }; }

const seenRoots = new WeakSet(), seenGeomOk = new WeakSet(), seenGeomMiss = new WeakSet(), warned = new Set();
const geomKey = (o) => o.geometry || o; // geometry dùng chung giữa các bản sao → cảnh báo + đếm theo geometry

function miss(o, tag, why) {
  const g = geomKey(o);
  if (g && typeof g === 'object' && !seenGeomMiss.has(g)) { seenGeomMiss.add(g); stats.geomsMissing++; }
  const key = `${tag}|${(g && g.uuid) || o.uuid || o.name || '?'}|${why}`;
  if (warned.has(key)) return;
  warned.add(key); stats.missing++;
  if (typeof console !== 'undefined' && console.warn) console.warn(`[facegen] ${tag || 'nhân vật'}: lưới ${why} (cần 12 tên mq_*) — giữ mặt gốc, không lỗi`);
}

/**
 * Ghi morph lên mọi lưới dưới `root`. Trả { meshes, dicts, withFace, values }. Không bao giờ ném lỗi.
 * @param root   Object3D gốc nhân vật (cần .traverse) · có thể là chính một lưới
 * @param params { morphs:{mq_*}, … } từ faceFromChart / faceForPlayer
 * @param tag    tên rig / nhân vật để cảnh báo không lặp
 */
export function applyFace(root, params, tag = '') {
  const res = { meshes: 0, dicts: 0, withFace: 0, unnamed: 0, values: 0 };
  if (!params || typeof params !== 'object' || !params.morphs || !root) return res;
  const vec = faceMorphVector(params);
  stats.calls++;
  if (typeof root === 'object') {
    if (!seenRoots.has(root)) { seenRoots.add(root); stats.characters++; }
    if (root.userData && typeof root.userData === 'object') root.userData.hqFaceSig = faceKey(params);
  }
  const visit = (o) => {
    if (!o || !o.isMesh) return;
    res.meshes++;
    const dict = o.morphTargetDictionary, inf = o.morphTargetInfluences;
    if (!dict || typeof dict !== 'object' || !Object.keys(dict).length) { miss(o, tag, 'không có morph target'); return; }
    if (!inf || !inf.length) { miss(o, tag, 'không có morph target influence'); return; }
    res.dicts++;
    let n = 0;
    for (let k = 0; k < FACE_MORPHS.length; k++) {
      const raw = dict[FACE_MORPHS[k]];
      if (raw === undefined || raw === null) continue;
      const i = Number(raw);
      if (!Number.isInteger(i) || i < 0 || i >= inf.length) continue; // kẹp theo số lớp morph CÓ THẬT trên lưới
      inf[i] = vec[k]; n++;
    }
    if (!n) { res.unnamed++; miss(o, tag, 'có morph target nhưng không có tên mq_*'); return; }
    res.withFace++; res.values += n;
    const g = geomKey(o);
    if (g && typeof g === 'object' && !seenGeomOk.has(g)) { seenGeomOk.add(g); stats.geomsWithFace++; }
  };
  try {
    if (typeof root.traverse === 'function') root.traverse(visit); else visit(root);
  } catch (e) {
    if (typeof console !== 'undefined' && console.warn) console.warn('[facegen] không duyệt được nhân vật:', (e && e.message) || e);
  }
  stats.meshes += res.meshes; stats.dicts += res.dicts; stats.withFace += res.withFace; stats.unnamed += res.unnamed; stats.values += res.values;
  return res;
}

/**
 * Áp mặt lên nhân vật đang sống. `char` = đối tượng createCharacter (có setFace → đổi cả morph lẫn sắc da)
 * hoặc gốc Object3D (chỉ morph). Không ném lỗi; trả true nếu đã xử lý (kể cả no-op vì lưới chưa có morph).
 */
export function applyFaceToLive(char, params) {
  try {
    if (!char || !params) return false;
    if (typeof char.setFace === 'function') { char.setFace(params); return true; }
    const root = char.obj && typeof char.obj.traverse === 'function' ? char.obj : char;
    applyFace(root, params, char.id || '');
    return true;
  } catch (e) {
    if (typeof console !== 'undefined' && console.warn) console.warn('[facegen] không áp được mặt:', (e && e.message) || e);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Nhân vật NGƯỜI CHƠI — main.js › applyIncarnation (đầu thai đổi lá số) không với tới được biến `hero` trong
// render3d → nhân vật người chơi tự đăng ký ở đây lúc tạo xong (characters.js, tuỳ chọn `player: true`).
// Nhánh đua: đầu thai xảy ra trong lúc nhân vật còn đang tải → mặt mới nhất (refacePlayer gọi sau) thắng.
// ---------------------------------------------------------------------------
let playerChar = null, playerFace = null, refaced = 0;
export function faceVersion() { return refaced; }
export function playerCharacter() { return playerChar; }
export function setPlayerCharacter(char, seenVersion = refaced) {
  if (!char) { playerChar = null; return null; }
  playerChar = char; stats.players++;
  if (playerFace && seenVersion < refaced) applyFaceToLive(char, playerFace); // mặt tính trước lần đầu thai gần nhất → thay bằng mặt mới
  return playerChar;
}
/** main.js › applyIncarnation: áp lại mặt theo lá số mới lên nhân vật người chơi đang đứng trong cảnh. */
export function refacePlayer(params) {
  if (!params) return false;
  playerFace = params; refaced++;
  return playerChar ? applyFaceToLive(playerChar, params) : false;
}
