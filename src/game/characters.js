// ============================================================================
//  Nhân vật Meshy có xương + động tác (scripts/meshy-gen.mjs rig/animate).
//  Mỗi GLB gộp nhiều clip theo đúng thứ tự action_ids trong assets-meshy/manifest.json.
//  createCharacter(id) → { obj, play(name), update(dt) }; thiếu file → null (dùng avatar procedural).
// ============================================================================
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadModel, warmObject, getModelQuality, modelAvailable } from './assets.js';
import { ganNguoi } from './quanghoc/nguoi.js';
import { attachNpcGear } from './npc-gear3d.js';
import { applyFace, faceVersion, setPlayerCharacter, playerCharacter } from './facegen/apply-face.js';
const NOFACE = typeof location !== 'undefined' && /[?&]noface=1(&|$)/.test(location.search); // [facegen] ảnh so sánh A/B: tắt khuôn mặt theo lá số

// tên động tác theo thứ tự action_ids đã gửi Meshy
// (GLB đóng gói bằng scripts/nhanvat-pack.mjs đã đặt tên clip theo tên game — tên clip được ưu tiên; bảng này cho GLB cũ)
export const CHAR_ANIMS = {
  hero_m: ['idle', 'walk', 'run', 'sit', 'bow', 'wave'],
  hero_f: ['idle', 'walk', 'run', 'sit', 'bow', 'wave'],
  master: ['idle', 'sit', 'bow'],
  npc_villager: ['idle', 'wave', 'walk'],
  npc_merchant: ['idle', 'bow', 'walk'],
};
// cử chỉ thêm (preset Meshy đợt 2, file <id>.anim.glb tải sau khi vào game — manifest §11)
// [Meshy 12/2026] rig mới (npc_thay … npc_begai) thêm: chào ôm quyền, vái, phe phẩy quạt, rao hàng, thở dốc, ngơ ngác, cúi xem
const GEST_X = ['agree', 'scratch', 'hip', 'listen', 'shrug', 'pickup', 'rub', 'salute', 'vai', 'fan', 'hawk', 'pant', 'gawk', 'inspect', 'taichi'];
const ONCE = new Set(['bow', 'wave', 'hello', 'pick', ...GEST_X]);
const SIT_V = ['sit2', 'sit3', 'sit4', 'doze'];
const DESK_V = ['deskdoze']; // ngủ gục bàn (Sleep_on_Desk) — chỉ khi dò thấy mặt bàn trước ghế (characters.js › hasDesk) // kiểu ngồi ghế thư viện Meshy 12/2026 (.anim / .anim2) — chairSit tự căn theo dáng

// ---------------------------------------------------------------------------
// [Meshy 12/2026 — manifest MESHY-CREDIT §7.5] Não chọn dáng đứng của NPC (luật §3.4): utility × tính cách × phạt lặp (trí nhớ 5)
// × phạt trùng bảng đen chung (bao nhiêu người đang đứng kiểu đó, ai vừa chọn nó < 1,2 s) → softmax nhiệt độ; RNG riêng mỗi người
// (mulberry32, hạt = FNV(id) + số thứ tự); thời gian giữ log-normal. globalThis.__npcBrainOff = true → cách cũ (chỉ để đo A/B).
const NB = { use: new Map(), last: new Map(), seq: 0, game: [], gseq: 0, react: [], pt: -1, pPrev: null, pSpeed: 0 };
// thân người chơi (đợt 5b): nhân vật người chơi nếu có, không thì camera (setViewer); mô phỏng đặt globalThis.__nbPlayer.
// Tốc độ ngang tính một lần mỗi nhịp đồng hồ não (nbNow), mọi NPC dùng chung → sự kiện «chạy vụt qua».
const _pb = new THREE.Vector3();
function playerBody(now) {
  const pc = playerCharacter?.(); if (globalThis.__nbPlayer) _pb.copy(globalThis.__nbPlayer); else if (pc?.obj) pc.obj.getWorldPosition(_pb); else _pb.copy(VIEWER);
  if (now !== NB.pt) { if (NB.pPrev && now > NB.pt) NB.pSpeed = Math.hypot(_pb.x - NB.pPrev.x, _pb.z - NB.pPrev.z) / (now - NB.pt); NB.pPrev = (NB.pPrev || new THREE.Vector3()).copy(_pb); NB.pt = now; }
  return _pb;
}
const nbNow = () => globalThis.__nbClock ?? performance.now() / 1000; // __nbClock: đồng hồ mô phỏng khi đo
function nbRng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function nbSeed(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; }
const nbLogn = (r, m, s) => { const u = Math.max(1e-9, r()), v = r(); return m * Math.exp(s * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)); };
// tính cách gốc theo rig (E = hướng ngoại → hay cử chỉ, đổi dáng nhiều; calm = điềm tĩnh → hay về dáng gốc, giữ lâu); mỗi người lệch ±0,15
const NPC_TRAIT = { npc_lao: { E: 0.35, calm: 0.8 }, npc_ba: { E: 0.45, calm: 0.75 }, master: { E: 0.3, calm: 0.85 }, npc_thay: { E: 0.3, calm: 0.85 },
  npc_daosi: { E: 0.3, calm: 0.85 }, npc_quan: { E: 0.4, calm: 0.75 }, npc_thusinh: { E: 0.4, calm: 0.6 }, npc_linh: { E: 0.35, calm: 0.7 },
  npc_merchant: { E: 0.75, calm: 0.4 }, npc_thuong: { E: 0.75, calm: 0.4 }, npc_hautra: { E: 0.7, calm: 0.45 }, npc_be: { E: 0.85, calm: 0.2 },
  npc_begai: { E: 0.8, calm: 0.25 }, npc_phu: { E: 0.55, calm: 0.45 }, npc_ngu: { E: 0.5, calm: 0.6 } };
export const npcBrainStats = { decisions: 0, gestures: 0, taichi: 0, taichiHeld: 0, syncAvoided: 0, sitDecisions: 0, sitRejected: 0, deskProbes: 0, deskFound: 0, deskDoze: 0, deskFit: 0, deskFitRad: 0, deskHits: [], perceived: 0, reacted: 0, ignored: 0, delays: [], evP: {}, evR: {}, gameEv: {} };
// sự kiện LUẬT CHƠI (đợt 5d): items.js (mua / bán), jobs.js › settle (xong việc / gặp sự cố), que-ui.js (xin xăm cát / hung / bình)
// gọi globalThis.__hqGameEvent?.(kind, data) — một dòng, không import. Ghi lại vị trí người chơi lúc đó; mỗi NPC trong 8 m tự nhận
// thức (trễ, xác suất theo tính cách) ở perceive(). Bộ đếm npcBrainStats.gameEv.
const GAME_KINDS = new Set(['trade', 'luck', 'misfortune', 'curious']);
globalThis.__hqGameEvent = (kind, data = {}) => {
  if (!GAME_KINDS.has(kind)) return;
  const now = nbNow(), p = playerBody(now);
  NB.game.push({ kind, x: p.x, z: p.z, t: now, seq: ++NB.gseq, data });
  while (NB.game.length > 16) NB.game.shift();
  npcBrainStats.gameEv[kind] = (npcBrainStats.gameEv[kind] || 0) + 1;
};
// tâm trạng (luật §3.2, PAD rút gọn: P = vui–buồn, A = hưng phấn) — nền theo tính cách, sự kiện đẩy, bán rã 40 s về nền
const MOOD_HALF = 40;
// mức sôi nổi của dáng đứng (0 tĩnh — 1 động): người hướng ngoại / hưng phấn ưa dáng nói, đung đưa; người điềm tĩnh ưa dáng thở, chắp tay
const ENERGY = { idle: 0.2, breathe: 0, breathe2: 0, behind: 0, look: 0.45, drink: 0.55, sway: 0.75, chat: 0.95, talk: 1, talk2: 1, talk3: 1, talk4: 1 };
const energyOf = (n) => ENERGY[n] ?? (/^idle\d+$/.test(n) ? 0.25 : 0.4); // biến thể đứng yên idleN = dáng tĩnh (đợt 5b: gán 0,4 làm người điềm tĩnh dồn vào 3 clip năng lượng 0 → entropy master −0,17) // bộ đếm cổng (luật §4.6)
// Thư viện động tác ghép từ model Meshy cộng đồng (docs/NHAN-VAT-MESHY-MANIFEST.md §4): mỗi bản sao bốc kiểu đi riêng,
// đứng yên thì đổi kiểu đứng ngẫu nhiên 6–14 s một lần (thở thường / lắc vai / vươn vai / trò chuyện / uống trà / nói / nhìn quanh)
const IDLE_V = ['idle', 'idle2', 'idle3', 'chat', 'drink', 'talk', 'look', 'idle4', 'idle5', 'idle6', 'idle7', 'breathe', 'breathe2', 'sway',
  'idle8', 'idle9', 'idle10', 'idle11', 'idle12', 'idle13', 'idle14', 'talk2', 'talk3', 'talk4', 'behind']; // dòng 2: thư viện Meshy 12/2026 (+ chắp tay sau lưng)
const WALK_V = ['walk', 'walk2', 'walk3', 'walk4', 'walk5', 'walk6', 'walk7', 'walk8'];
const KNOWN = new Set(['idle', 'walk', 'run', 'sit', 'bow', 'wave', ...IDLE_V, ...WALK_V, 'hello', 'pick', ...GEST_X, ...SIT_V, ...DESK_V]);
// động tác thêm: tải một lần mỗi mô hình, chỉ sau khi đã vào game (enableHd) — không làm chậm màn nạp
const ANIMX = new Map(); const lateQueue = [];
let started = false;
function afterStart(fn) { if (started) fn(); else lateQueue.push(fn); }
// [Meshy 12/2026] + <id>.anim2.glb: động tác thư viện mới cho 8 rig cũ (file riêng để .anim.glb giữ md5 cổng charfix); rig không có file → bỏ qua
function loadAnims(id) {
  if (!ANIMX.has(id)) ANIMX.set(id, Promise.all([`${id}.anim`, `${id}.anim2`].map((f) => loadModel(f).catch(() => null)))
    .then((gs) => { if (gs[1]) for (const c of gs[1].animations) c.userData = { ...c.userData, anim2: true };
      const ok = gs.filter(Boolean); return ok.length ? { animations: ok.flatMap((g) => g.animations) } : null; }));
  return ANIMX.get(id);
}

// ---------------------------------------------------------------------------
// Ngồi xếp bằng trên bồ đoàn (động tác «sit» của Meshy là ngồi ghế — trên sàn trông lơ lửng).
// Chạy trên nền «idle» (thân trên vẫn thở), rồi bẻ từng xương cho xương chĩa đúng hướng đích
// trong khung của nhân vật (+z = trước mặt, +y = lên). Cách «ngắm xương» này không phụ thuộc trục
// cục bộ của rig. Hông hạ xuống sát bồ đoàn.
// ---------------------------------------------------------------------------
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _t = new THREE.Vector3();
const _q = new THREE.Quaternion(), _wq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _rq = new THREE.Quaternion(), _rqInv = new THREE.Quaternion();
const _v = new THREE.Vector3(), _u = new THREE.Vector3();
function aim(bone, child, dir, rootQ) {
  if (!bone || !child) return;
  _t.copy(dir).normalize().applyQuaternion(rootQ);
  bone.getWorldPosition(_a); child.getWorldPosition(_b); _d.subVectors(_b, _a);
  if (_d.lengthSq() < 1e-10) return;
  _q.setFromUnitVectors(_d.normalize(), _t);
  bone.getWorldQuaternion(_wq); _wq.premultiply(_q);
  bone.parent.getWorldQuaternion(_pq).invert();
  bone.quaternion.copy(_pq.multiply(_wq));
  bone.updateMatrixWorld(true);
}
// ---------------------------------------------------------------------------
// [tỉ lệ tay 27/11] Rig có xương tay KÉO DÀI k lần bản gốc (npc_nu, npc_villager, npc_ba, hero_f — 4 rig còn lại giữ xương gốc).
// Tư thế thủ tục «tiếp xúc» = bàn tay phải ở một điểm CỐ ĐỊNH theo thân hoặc thế giới (chén tới miệng, tay trên gối, tay giữ đồ
// trước ngực, che mắt, ô đầu, đẩy tường, chống xuống). Cùng hướng ngắm mà xương dài gấp k thì bàn tay với xa gấp k (chén vươn qua
// đầu, tay chui trong hông, xuyên tường) → reach(): lấy hướng cánh tay trên uU và cẳng tay uF do aim() vừa đặt, giải IK 2 khớp với
// chiều dài MỚI L1, L2 (đo từ chính xương) tới điểm cổ tay CỦA RIG GỐC cùng hướng ngắm
//     W* = S + (L1/k)·uU + (L2/k)·uF,  cột khuỷu theo khuỷu cũ E0* = S + (L1/k)·uU   (S = gốc xương Arm),
// đặt lại hướng bằng chính aim(), giữ hướng thế giới của bàn tay (gập cổ tay > 75° thì kẹp về 75°).
// Tư thế «tự do» (chỉ cần hướng: vẫy, giơ cao, dang khi bay, hất lên khi rơi, xoè giữ thăng bằng) KHÔNG gọi reach().
// Rig không có trong bảng → reach() không bao giờ được gọi (đường chạy cũ, bất biến từng bit).
// Phân loại tư thế + số đo + ảnh: output/flora-char-2026-11-25/charfix/arms/engine-poses.md.
// ---------------------------------------------------------------------------
const ARM_K = Object.freeze({ npc_nu: 1.571636, npc_villager: 1.375718, npc_ba: 1.20697, hero_f: 1.188526 });
// độ dài GỐC của xương tay (tịnh tiến nghỉ, đơn vị khung xương) [cánh tay trên, cẳng tay] × [phải, trái] — để đo xem MÔ HÌNH ĐANG
// NẠP đã kéo dài chưa: mã này vào cây TRƯỚC khi public/models đổi (file thật chỉ đổi sau khi duyệt ảnh) → mô hình còn xương gốc thì
// tỉ lệ đo được = 1 → KHÔNG sửa tư thế (nếu cứ theo bảng mà sửa, tay sẽ bị rút về 1/k).
const ARM_L0 = Object.freeze({ npc_nu: [[16.213062, 15.785586], [16.212547, 15.785594]], npc_villager: [[17.154694, 19.570173], [16.932068, 19.571447]], npc_ba: [[18.276684, 21.284643], [19.618961, 21.292635]], hero_f: [[0.184874, 0.2265], [0.199549, 0.224334]] });
const WRIST_MAX = THREE.MathUtils.degToRad(75); // gập cổ tay nhiều nhất (tư thế tiếp xúc trên rig tay dài)
const ctW = (ct, L) => (!ct ? 0 : ct === true ? 1 : typeof ct === 'string' ? (ct === L ? 1 : 0) : Array.isArray(ct) ? (ct.indexOf(L) >= 0 ? 1 : 0) : +(ct[L] || 0)); // P.contact → trọng số 0..1 của bên tay L
let armKWarned = null;
/** tỉ lệ kéo dài THẬT của từng bên tay trong mô hình đang nạp (> 1 = đã kéo dài; 0 = còn xương gốc hoặc khác bảng → tư thế giữ như mã cũ); null = rig không trong bảng. */
function armStretch(id, bone) {
  const kn = ARM_K[id]; if (!kn || !bone) return null;
  const out = { Right: 0, Left: 0 }, l0 = ARM_L0[id];
  for (let i = 0; i < 2; i++) {
    const L = i ? 'Left' : 'Right', a = bone[`${L}ForeArm`], b = bone[`${L}Hand`];
    if (!a || !b || !l0?.[i]) continue;
    const k = 0.5 * (a.position.length() / l0[i][0] + b.position.length() / l0[i][1]);
    if (Math.abs(k / kn - 1) < 0.02) out[L] = k;
    else if (armKWarned !== id) { armKWarned = id; console.warn(`[characters] ${id}: xương tay đo ${k.toFixed(3)}× gốc ≠ bảng tỉ lệ tay ${kn} (mô hình chưa kéo dài?) — tư thế tiếp xúc giữ như mã cũ`); }
  }
  return out;
}
const _kS = new THREE.Vector3(), _kE = new THREE.Vector3(), _kW = new THREE.Vector3(), _kT = new THREE.Vector3(), _kP = new THREE.Vector3(), _kD = new THREE.Vector3();
const _kA = new THREE.Vector3(), _kB = new THREE.Vector3(), _kX = new THREE.Vector3(), _kY = new THREE.Vector3(), _ks = new THREE.Vector3();
const _km = new THREE.Matrix4(), _kq0 = new THREE.Quaternion(), _kqP = new THREE.Quaternion(), _kqS = new THREE.Quaternion(), _kqC = new THREE.Quaternion();
const _QI = new THREE.Quaternion();
/** Gọi NGAY SAU cặp aim() (cánh tay trên → cẳng tay) của một tay ở tư thế tiếp xúc: cổ tay về điểm của rig gốc. w = 1 tiếp xúc, 0 tự do (nội suy lúc chuyển thế). */
function reach(obj, arm, fore, hand, k, w = 1) {
  if (!(k > 1) || !(w > 0) || !arm || !fore || !hand) return;
  hand.getWorldQuaternion(_kq0);                                   // hướng thế giới của bàn tay ở tư thế ngắm — giữ nguyên
  _km.copy(obj.matrixWorld).invert();                              // khung cục bộ của obj: chiều dài xương ở đây là hằng số dù tỉ lệ thân không đều
  arm.getWorldPosition(_kS).applyMatrix4(_km);
  fore.getWorldPosition(_kE).applyMatrix4(_km);
  hand.getWorldPosition(_kW).applyMatrix4(_km);
  _kP.subVectors(_kE, _kS); const L1 = _kP.length(); if (L1 < 1e-12) return;
  _kD.subVectors(_kW, _kE); const L2 = _kD.length(); if (L2 < 1e-12) return;
  _kP.divideScalar(L1); _kD.divideScalar(L2);                      // uU, uF
  obj.getWorldQuaternion(_kqS); obj.getWorldScale(_ks);
  _kY.set(0, 1, 0).applyQuaternion(_kq0);
  const bend0 = _kB.subVectors(_kW, _kE).multiply(_ks).applyQuaternion(_kqS).normalize().angleTo(_kY);   // gập cổ tay TRƯỚC (tư thế ngắm)
  _kX.copy(_kS).addScaledVector(_kP, L1 / k);                      // E0* — khuỷu của rig gốc
  _kT.copy(_kX).addScaledVector(_kD, L2 / k);                      // W*  — cổ tay của rig gốc
  if (w < 1) { _kT.sub(_kW).multiplyScalar(w).add(_kW); _kX.sub(_kE).multiplyScalar(w).add(_kE); }
  _kE.subVectors(_kT, _kS); let d = _kE.length(); if (d < 1e-12) return; _kE.divideScalar(d);   // û
  obj.getWorldScale(_ks);
  const eps = 0.02 / (_ks.y || 1);                                 // đệm 2 cm (m) sang đơn vị khung cục bộ
  const dMax = L1 + L2 - eps, dMin = Math.abs(L1 - L2) + eps; let clamp = 0;
  if (d > dMax) { d = dMax; clamp = 1; } else if (d < dMin) { d = dMin; clamp = -1; }
  if (clamp) _kT.copy(_kS).addScaledVector(_kE, d);                // ngoài tầm với → kẹp về biên, không văng
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  _kP.subVectors(_kX, _kS); _kP.addScaledVector(_kE, -_kP.dot(_kE));   // cột: thành phần (E0* − S) vuông góc trục S→W*
  if (_kP.lengthSq() < 1e-10 * L1 * L1) { _kP.set(Math.sign(_kS.x) || 1, -1, -0.2); _kP.addScaledVector(_kE, -_kP.dot(_kE)); }   // tay gần thẳng → cột dự phòng xuống + ra ngoài
  _kP.normalize();
  _kX.copy(_kS).addScaledVector(_kE, a).addScaledVector(_kP, h);   // E* — khuỷu mới
  // hướng mới trong khung cục bộ → thế giới (nhân tỉ lệ thế giới của obj rồi quay) → aim() đặt lại hướng
  _kA.subVectors(_kX, _kS).multiply(_ks).applyQuaternion(_kqS).normalize();
  _kB.subVectors(_kT, _kX).multiply(_ks).applyQuaternion(_kqS).normalize();
  for (let pass = 0; pass < 3; pass++) {
    aim(arm, fore, _kA, _QI);
    aim(fore, hand, _kB, _QI);
    fore.getWorldQuaternion(_kqC).invert();
    hand.quaternion.copy(_kqC).multiply(_kq0);                     // bàn tay giữ đúng hướng thế giới cũ
    hand.updateMatrixWorld(true);
    // tỉ lệ thân không đều (dáng bè / hẹp, đệm bồ đoàn) làm aim() lệch chút → còn lệch > 0,1 mm thì ngắm lại từ hướng hiện tại
    hand.getWorldPosition(_kY).applyMatrix4(_km);
    if (pass === 2 || _kY.distanceToSquared(_kT) < 1e-8) break;
  }
  // gập cổ tay SAU: giữa hướng cẳng tay mới và trục +Y (hướng ngón) của bàn tay
  fore.getWorldPosition(_kX); hand.getWorldPosition(_kY); _kX.subVectors(_kY, _kX).normalize();
  _kY.set(0, 1, 0).applyQuaternion(_kq0);
  let bend = _kX.angleTo(_kY), capped = 0;
  if (bend > WRIST_MAX) {                                          // > 75° → quay trục bàn tay về phía cẳng tay tới 75°
    _kD.crossVectors(_kY, _kX).normalize();
    _kqC.setFromAxisAngle(_kD, bend - WRIST_MAX).multiply(_kq0);
    hand.quaternion.copy(fore.getWorldQuaternion(_kqP).invert()).multiply(_kqC);
    hand.updateMatrixWorld(true);
    bend = WRIST_MAX; capped = 1;
  }
  const dbg = globalThis.__armPoseDbg;                              // chỉ script đo mới mở (engine/lab) — game không tốn gì
  if (Array.isArray(dbg)) dbg.push({ bone: hand.name, w, bend0: bend0 * 57.29578, bend: bend * 57.29578, capped, clamp, over: _kW.distanceTo(_kT) * _ks.y });
}
const ease = (x) => x * x * (3 - 2 * x);
const lerpDir = (out, a, b, k) => out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
const SEAT_HIP = 0.27; // độ cao hông khi ngồi bồ đoàn (m, so với chân)

// Phẩm phục theo ngũ hành (HSV đích): áo ngoài = Dụng thần, đai = Hỷ thần (docs/GAME-V2-THIET-KE.md §S2)
export const WX_HSV = {
  木: [0.36, 0.62, 0.62],  // xanh lục tùng
  火: [0.99, 0.80, 0.82],  // đỏ son
  土: [0.10, 0.70, 0.80],  // vàng thổ hoàng
  金: [0.12, 0.10, 0.95],  // trắng bạc ánh kim
  水: [0.62, 0.62, 0.42],  // lam huyền (đen ánh xanh)
};

// NPC dân phân hoá theo 8 cung Bát Quái (charPlan docs/GAME-AAA-MODEL-THANH-PHO.md §3.3): mỗi cung một
// bộ màu nhuộm bám 60-30-10 — 60% áo ngoài chủ đạo (primary, sắc pha nhuộm thực, không neon) · 30% áo
// trong giữ màu ngà #F5F2E9 tự nhiên của texture (không nhuộm — không có vùng khoá riêng cho lớp trong)
// · 10% đai nâu sẫm (accent so le #5C2223 / #664228 theo cung). render3d dùng cho npc_villager /
// npc_merchant đứng ở sân; tint là mảng HSV nên vào đúng khuôn charMaterial (primary→robe, accent→sash).
export const NPC_TINT = {
  kham: { primary: [0.592, 0.437, 0.439], accent: [0.997, 0.63, 0.361] },  // Khảm · Bắc — lam thẫm, đai nâu đỏ
  gen: { primary: [0.099, 0.515, 0.639], accent: [0.07, 0.608, 0.4] },     // Cấn · Đông Bắc — vàng đất, đai nâu gỗ
  chan: { primary: [0.271, 0.393, 0.478], accent: [0.997, 0.63, 0.361] },  // Chấn · Đông — xanh rêu, đai nâu đỏ
  xun: { primary: [0.269, 0.337, 0.627], accent: [0.07, 0.608, 0.4] },     // Tốn · Đông Nam — mộc non nhạt, đai nâu gỗ
  li: { primary: [0.016, 0.65, 0.561], accent: [0.07, 0.608, 0.4] },       // Ly · Nam — đỏ nâu trầm, đai nâu gỗ
  kun: { primary: [0.091, 0.483, 0.592], accent: [0.997, 0.63, 0.361] },   // Khôn · Tây Nam — nâu vàng, đai nâu đỏ
  dui: { primary: [0.565, 0.223, 0.722], accent: [0.997, 0.63, 0.361] },   // Đoài · Tây — ánh bạc xanh, đai nâu đỏ
  qian: { primary: [0.111, 0.104, 0.788], accent: [0.07, 0.608, 0.4] },    // Càn · Tây Bắc — trắng ngà sẫm, đai nâu gỗ
};

// Vùng nhuộm theo từng mô hình (đo histogram texture WebP gốc trên cả 8 rig):
//  - robe/sash: (h, w, s, v, ref, full) cho mảng màu gốc
//  - nRobe/nSash: (maxS, minV, maxV, full) cho mảng vải trắng / xám trung tính (tách riêng bằng mask da người)
// Mở khoá nhuộm 2 vùng cho CẢ 8 rig (gồm npc_lao, npc_ba, npc_nu, hero_f.upper, npc_villager.sash) để NPC không lặp 1 màu.
const KEYS = {
  hero_m: { robe: { h: 0.6, w: 0.07, s: 0.15, v: 0.03, ref: 0.4 }, sash: { h: 0.115, w: 0.035, s: 0.5, v: 0.4, ref: 0.82 } },
  hero_f: { robe: { h: 0.58, w: 0.08, s: 0.08, v: 0.08, ref: 0.4, full: 1 }, sash: null, upperWhite: { maxS: 0.135, minV: 0.48, maxV: 1.0, ref: 0.78, full: 0.74 } },
  npc_lao: { robe: { h: 0.132, w: 0.038, s: 0.10, v: 0.16, ref: 0.44, full: 0.80 }, sash: null, nSash: { maxS: 0.125, minV: 0.18, maxV: 0.58, ref: 0.42, full: 0.78 } },
  npc_ba: { robe: { h: 0.126, w: 0.036, s: 0.12, v: 0.20, ref: 0.50, full: 0.84 }, sash: { h: 0.015, w: 0.025, s: 0.22, v: 0.22, ref: 0.50, full: 0.85 }, nSash: { maxS: 0.125, minV: 0.18, maxV: 0.64, ref: 0.45, full: 0.80 } },
  npc_nu: { robe: null, nRobe: { maxS: 0.135, minV: 0.52, maxV: 1.0, ref: 0.78, full: 0.82 }, sash: { h: 0.012, w: 0.036, s: 0.16, v: 0.18, ref: 0.42, full: 0.88 } },
  master: { robe: { h: 0.6, w: 0.045, s: 0.35, v: 0.06, ref: 0.27 }, sash: { h: 0.87, w: 0.06, s: 0.28, v: 0.08, ref: 0.3 } },
  npc_villager: { robe: { h: 0.0, w: 0.034, s: 0.58, v: 0.18, ref: 0.6 }, sash: null, nSash: { maxS: 0.15, minV: 0.34, maxV: 1.0, ref: 0.68, full: 0.76 } },
  npc_merchant: { robe: { h: 0.115, w: 0.03, s: 0.55, v: 0.3, ref: 0.7 }, sash: { h: 0.0, w: 0.03, s: 0.6, v: 0.2, ref: 0.6 } },
  // [Meshy 12/2026] 14 rig mới: KHÔNG nhuộm (áo đã mang màu nghề — lính đỏ giáp sẫm, thương nhân vàng, phu nhân hồng…); đa dạng đến từ 14 lưới riêng
  ...Object.fromEntries(['npc_thay', 'npc_dan', 'npc_thuong', 'npc_linh', 'npc_daosi', 'npc_be', 'npc_begai', 'npc_thusinh', 'npc_phunhan', 'npc_phu', 'npc_hautra', 'npc_ngu', 'npc_lang', 'npc_quan'].map((id) => [id, { robe: null, sash: null }])),
};
const keyVec = (k) => (k ? new THREE.Vector4(k.h, k.w, k.s, k.v) : new THREE.Vector4(0, -1, 2, 2));
const neutVec = (k) => (k ? new THREE.Vector4(k.maxS, k.minV, k.maxV, 1) : new THREE.Vector4(-1, 2, 2, 0));

// Vật liệu nhân vật (mọi nhân vật, có hoặc không nhuộm):
//  · nhuộm áo / đai theo KEYS · da: tán xạ ấm nhẹ (giả SSS) + mịn hơn · bỏ bản đồ kim loại Meshy (da, vải xám như bạc)
//  · viền sáng (rim) theo góc nhìn: dáng người tách khỏi nền, mặt dễ đọc ở khoảng cách camera thường
// Chớp mắt (docs/NHAN-VAT-MESHY-MANIFEST.md §10): model Meshy không có mí rời → shader phủ màu da mí (lấy texture ngay trên mắt)
// xuống vùng mắt theo UV. Đo bằng scripts/nhanvat-eyes.mjs: c = tâm mắt (UV), a = tới góc ngoài, b = tới mí trên.
const EYES_RAW = {
  hero_m: [[0.4359, 0.55654, 0.00327, -0.00606, 0.00166, 0.00088], [0.50752, 0.423, 0.00299, 0.00697, 0.00181, -0.00072]],
  hero_f: [[0.40042, 0.64151, -0.00657, -0.00094, 0.00077, -0.0022, 0.3, 1.2], [0.42748, 0.65014, 0.00591, 0.00268, 0.00059, -0.00174, 0.3, 1.2]],
  master: [[0.98384, 0.21472, 0.0042, 0.00194, -0.00069, 0.00092], [0.4856, 0.21085, -0.00147, 0.0051, 0.00113, 0.00002]],
  npc_villager: [[0.69948, 0.75958, 0.00578, 0.00435, -0.00079, 0.00142], [0.7704, 0.35589, 0.0098, -0.01104, -0.00183, -0.002]],
  npc_merchant: [[0.78218, 0.53464, 0.00445, -0.00778, 0.00165, 0.0009], [0.28489, 0.60899, -0.00914, 0.00398, 0.0007, 0.00218]],
  npc_lao: [[0.17217, 0.38112, -0.00337, 0.00391, -0.00112, -0.00067], [0.39426, 0.08917, 0.00298, -0.0046, -0.00096, -0.00085]],
  npc_ba: [[0.25871, 0.50498, -0.00145, 0.0047, -0.0013, -0.00018, 0.4], [0.23111, 0.23193, -0.0014, 0.00513, 0.00184, 0.00062, 0.4]],
  npc_nu: [[0.75891, 0.483, 0.0036, 0.00428, -0.0013, 0.00116, 0.8, 1.15], [0.74126, 0.46533, -0.00434, -0.0038, -0.00115, 0.00119, 0.8, 1.15]],
  // [Meshy 12/2026] scripts/nhanvat-eyes.mjs (ảnh đo output/meshy-integrate-2026-12-18/eyes/) — npc_be / npc_begai KHÔNG có:
  // mắt hoạt hình to vắt qua mép mảnh UV, mí phủ làm vỡ mắt phải (ảnh blink/sheet-a.jpg) → không chớp, còn hơn mắt vỡ
  npc_linh: [[0.94256, 0.68388, 0.00612, 0.00077, -0.00074, 0.00206], [0.83296, 0.5038, -0.00248, 0.00584, 0.00211, 0.00032]],
  npc_thay: [[0.93888, 0.66821, 0.00645, 0.00093, -0.00036, 0.00143], [0.35781, 0.29214, -0.00454, -0.00179, -0.00031, 0.00166]],
  npc_dan: [[0.20794, 0.08902, 0.00252, 0.00455, -0.00168, 0.00109], [0.78942, 0.23796, 0.00195, 0.00735, 0.00229, -0.00058]],
  npc_thuong: [[0.94782, 0.86968, 0.00441, 0.00138, -0.00058, 0.00162], [0.8503, 0.46186, -0.00178, 0.00528, 0.00181, 0.00032]],
  npc_daosi: [[0.3787, 0.13122, -0.00387, 0.0061, -0.00243, -0.001], [0.82641, 0.64858, 0.00441, -0.004, -0.00157, -0.00192]],
  npc_thusinh: [[0.98608, 0.04948, 0.0078, 0.00195, -0.00098, 0.00265], [0.55658, 0.97347, -0.00307, -0.00641, -0.00208, 0.00112]],
  npc_phunhan: [[0.29385, 0.75582, -0.0014, 0.00745, -0.00254, -0.00083], [0.48775, 0.95187, 0.00866, -0.00084, -0.00035, -0.0027]],
  npc_phu: [[0.95784, 0.32386, 0.00744, 0.00383, -0.00096, 0.00171], [0.86694, 0.61349, -0.00844, -0.00026, -4e-05, 0.00202]],
  npc_hautra: [[0.91661, 0.40635, 0.00838, -0.00266, 0.00079, 0.00256], [0.95884, 0.93737, 0.00818, -0.0053, -0.00145, -0.00222]],
  npc_ngu: [[0.4908, 0.16673, -0.0037, 0.00328, -0.00088, -0.00103], [0.92386, 0.20696, -0.00641, 0.00196, 0.00043, 0.00133]],
  // npc_lang: chuyển sang EYES3D (mí UV để lại vệt sẫm ở mắt trái khi khép hẳn — manifest MESHY-CREDIT §6 goal 2)
  npc_quan: [[0.04924, 0.26859, -0.0006, 0.00618, -0.00171, -0.00017], [0.42586, 0.52711, 0.00155, 0.00716, 0.00169, -0.00031]],
};
// [Meshy 12/2026] Mắt vắt qua nhiều mảnh UV (trẻ em mắt hoạt hình to): mí tính theo VỊ TRÍ GỐC của đỉnh (thuộc tính position, trước
// skin) thay vì UV — đo bằng nv.pickRest (output/meshy-integrate-2026-12-18/eyes3d.mjs). Mỗi mắt: tâm, góc ngoài, mí trên (toạ độ lưới);
// skin = UV một điểm da trán (màu mí). Shader riêng (khoá chương trình 'hq-char-v2-e3') — rig khác không đổi một bit.
const EYES3D = {
  npc_be: { L: [[-0.05816, 0.77833, 0.10243], [-0.08224, 0.77838, 0.08807], [-0.05743, 0.79326, 0.10675]], R: [[0.05891, 0.77834, 0.10236], [0.08497, 0.77893, 0.08298], [0.05811, 0.79321, 0.10706]], skin: [0.9509, 0.0671] },
  npc_lang: { L: [[-0.0333, 0.84318, 0.09458], [-0.05119, 0.84419, 0.09273], [-0.03292, 0.84772, 0.09882]], R: [[0.03532, 0.84326, 0.09394], [0.05315, 0.84418, 0.0928], [0.03483, 0.84768, 0.09907]], skin: [0.8898, 0.5269] },
  npc_begai: { L: [[-0.05143, 0.7968, 0.09637], [-0.07753, 0.79818, 0.08092], [-0.05064, 0.81308, 0.10174]], R: [[0.05161, 0.79691, 0.09514], [0.07477, 0.79817, 0.08105], [0.05064, 0.81308, 0.10171]], skin: [0.9136, 0.1982] },
};
const e3Vecs = (E) => [E.L, E.R].flatMap(([c, o, t]) => [new THREE.Vector3(...c), new THREE.Vector3(o[0] - c[0], o[1] - c[1], o[2] - c[2]), new THREE.Vector3(t[0] - c[0], t[1] - c[1], t[2] - c[2])]);
// [lift, sc] tuỳ chọn: lấy màu da cao thêm lift × b (mắt kẻ viền đậm), phóng vùng mắt × sc
// mỗi mắt → 3 vec4: (tâm, lift, sc) · nghịch đảo [a b] (uv → toạ độ mắt: x dọc góc mắt, y lên mí) · (a, b) để lấy màu da phía trên
function eyeVecs(id) {
  const E = EYES_RAW[id]; const out = [];
  for (let i = 0; i < 2; i++) {
    const [cx, cy, ax, ay, bx, by, lift = 0, sc = 1] = E ? E[i] : [0, 0, 1, 0, 0, 1];
    const det = ax * by - bx * ay || 1;
    out.push(new THREE.Vector4(cx, cy, lift, sc), new THREE.Vector4(by / det, -bx / det, -ay / det, ax / det), new THREE.Vector4(ax, ay, bx, by));
  }
  return out;
}
// bản sao vật liệu theo nhân vật (chỉ lưới gần, chỉ id có EYES): cùng chương trình shader, riêng uBlink
function instMat(shared, uB) {
  const m = shared.clone();
  m.userData = { ...shared.userData };
  m.onBeforeCompile = (sh, r) => { shared.onBeforeCompile(sh, r); sh.uniforms.uBlink = uB; };
  m.customProgramCacheKey = shared.customProgramCacheKey;
  return m;
}

const MATS = new Map(); // dùng chung theo (vật liệu gốc, mô hình, màu, biến thể) — TẤT CẢ dùng chung 1 WebGL shader program (hq-char-v2)
function charMaterial(mat, id, tint) {
  const P = tint?.primary ? (Array.isArray(tint.primary) ? tint.primary : WX_HSV[tint.primary] || WX_HSV.火) : null;
  const A = tint?.accent ? (Array.isArray(tint.accent) ? tint.accent : WX_HSV[tint.accent] || null) : null;
  // [outfit-fix 26/11] áo trên của hero_f (vùng vải trắng KEYS.hero_f.upperWhite) khi mặc PHỤC TÀNG Y CÁC: robeTint
  // (render3d.js) chỉ truyền primary + accent là MẢNG HSV, không có tint.upper → áo trên luôn trắng, 11 món chỉ khác màu váy.
  // Thiếu tint.upper mà tint là của món phẩm phục (primary + accent đều là mảng) và rig có vùng áo trên → áo trên nhận màu primary.
  // [outfit-fix vòng 2] bản mệnh y_menh (primary là CHUỖI hành — dạng robeTint truyền cho món mặc định) cũng nhận màu hành
  // của Dụng thần cho áo trên: áo theo Dụng thần phải đổi cả áo, không chỉ váy. Người chơi còn có khoá skinShift (facegen,
  // dòng ~307) nên không đếm số khoá được; nhận theo dạng accent (mảng = món phẩm phục) hoặc primary chuỗi (bản mệnh).
  // Tint của NPC (npc-variety.js: có khoá upper → nhánh trên) không đổi.
  const U = tint?.upper ? (Array.isArray(tint.upper) ? tint.upper : WX_HSV[tint.upper] || null)
    : ((KEYS[id] || KEYS.hero_m).upperWhite && P && (Array.isArray(tint?.accent) || typeof tint?.primary === 'string') ? P : null);
  const sk = Number.isFinite(tint?.skinShift) ? +(Math.max(-0.1, Math.min(0.1, tint.skinShift)).toFixed(2)) : 0;
  const wv = Number.isFinite(tint?.weave) ? (tint.weave | 0) : 0;
  const hm = Number.isFinite(tint?.hem) ? +(Math.max(-0.15, Math.min(0.15, tint.hem)).toFixed(2)) : 0;
  const pq = (v) => (v ? v.map((x) => +x.toFixed(3)).join(',') : '');
  const ck = `${mat.uuid}|${id}|${pq(P)}|${pq(A)}|${pq(U)}|${sk}|${wv}|${hm}`;
  if (MATS.has(ck)) return MATS.get(ck);
  const K = KEYS[id] || KEYS.hero_m;
  const E3 = EYES3D[id] || null;
  const m = mat.clone();
  m.metalness = 0; m.metalnessMap = null;
  // Meshy cộng đồng (hero_m, npc_lao, npc_ba, npc_nu) xuất kèm emissive = chính texture màu × 1 → nhân vật tự sáng:
  // phẳng bệt, đêm vẫn sáng như ngày, áo nhuộm lộ màu gốc, mắt cũ hiện xuyên mí khi chớp. Nhân vật không tự phát sáng.
  if (!globalThis.__charEmissive) { m.emissiveMap = null; if (m.emissive) m.emissive.setRGB(0, 0, 0); } // __charEmissive: ảnh so sánh (scripts/nhanvat-light.mjs)
  if (m.roughnessMap) m.roughness = Math.max(m.roughness, 0.75);
  if (m.map) m.map.anisotropy = 8;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPri = { value: new THREE.Vector3(...(P || [0, 0, 0])) };
    sh.uniforms.uAcc = { value: new THREE.Vector3(...(A || [0, 0, 0])) };
    sh.uniforms.uUpp = { value: new THREE.Vector3(...(U || P || [0, 0, 0])) };
    sh.uniforms.uTint = { value: new THREE.Vector3(P ? 1 : 0, A ? 1 : 0, U ? 1 : 0) };
    sh.uniforms.uKR = { value: keyVec(K.robe) }; sh.uniforms.uKS = { value: keyVec(K.sash) };
    sh.uniforms.uNR = { value: neutVec(K.nRobe) };
    sh.uniforms.uNS = { value: neutVec(K.nSash || (U && K.upperWhite ? K.upperWhite : null)) };
    const sRef = (U && K.upperWhite ? K.upperWhite.ref : K.nSash?.ref) || K.sash?.ref || 0.6;
    const rRef = K.nRobe?.ref || K.robe?.ref || 0.7;
    const sFull = (U && K.upperWhite ? K.upperWhite.full : K.nSash?.full) || K.sash?.full || 0;
    const rFull = K.nRobe?.full || K.robe?.full || 0;
    sh.uniforms.uRef = { value: new THREE.Vector2(rRef, sRef) };
    sh.uniforms.uFull = { value: new THREE.Vector2(rFull, sFull) };
    sh.uniforms.uVar = { value: new THREE.Vector4(sk, wv, hm, U ? 1 : 0) };
    sh.uniforms.uBlink = { value: 0 }; sh.uniforms.uEye = { value: eyeVecs(id) };
    if (E3) {
      sh.uniforms.uE3 = { value: e3Vecs(E3) }; sh.uniforms.uSkinUV = { value: new THREE.Vector2(...E3.skin) };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRestP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRestP = position;');
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uPri; uniform vec3 uAcc; uniform vec3 uUpp; uniform vec3 uTint;
uniform vec4 uKR; uniform vec4 uKS; uniform vec4 uNR; uniform vec4 uNS;
uniform vec2 uRef; uniform vec2 uFull; uniform vec4 uVar;
float hqSkin = 0.0; float hqLid = 0.0; float hqCloth = 0.0;
vec3 hq_rgb2hsv(vec3 c){ vec4 K=vec4(0.,-1./3.,2./3.,-1.); vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)); vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r)); float d=q.x-min(q.w,q.y); float e=1.0e-10; return vec3(abs(q.z+(q.w-q.y)/(6.*d+e)),d/(q.x+e),q.x); }
vec3 hq_hsv2rgb(vec3 c){ vec4 K=vec4(1.,2./3.,1./3.,3.); vec3 p=abs(fract(c.xxx+K.xyz)*6.-K.www); return c.z*mix(K.xxx,clamp(p-K.xxx,0.,1.),c.y); }
float hq_hd(float a, float b){ float d = abs(a - b); return min(d, 1.0 - d); }
float hq_skin_hue(vec3 hsv){ return step(0.025, hsv.x) * step(hsv.x, 0.096) * step(0.135, hsv.y) * step(hsv.y, 0.68) * step(0.36, hsv.z); }
float hq_key(vec3 hsv, vec4 k){ return step(hq_hd(hsv.x, k.x), k.y) * step(k.z, hsv.y) * step(k.w, hsv.z) * (1.0 - hq_skin_hue(hsv)); }
float hq_neut(vec3 hsv, vec4 kn){ return kn.w * step(hsv.y, kn.x) * step(kn.y, hsv.z) * step(hsv.z, kn.z) * (1.0 - hq_skin_hue(hsv)); }
vec3 hq_recolor(vec3 hsv, vec3 t, float ref, float full){
  float sat = max(full, smoothstep(0.14, 0.55, hsv.y + 0.1));
  float val = clamp(mix(hsv.z * t.z / max(ref, 0.12), t.z * (0.62 + 0.46 * hsv.z), step(0.65, full)), 0.04, 0.98);
  return hq_hsv2rgb(vec3(t.x, t.y * sat, val));
}`)
      .replace('void main() {', `uniform float uBlink; uniform vec4 uEye[6];${E3 ? `
varying vec3 vRestP; uniform vec3 uE3[6]; uniform vec2 uSkinUV;
#ifdef USE_MAP
// mí theo vị trí gốc: q = toạ độ trong khung (góc ngoài a, mí trên b); bỏ điểm xa mặt phẳng mắt (sau gáy, tai)
vec3 hq_lid3(vec3 col, vec3 p, vec3 c, vec3 a, vec3 b){
  vec3 d = p - c; vec3 n = normalize(cross(a, b));
  if (abs(dot(d, n)) > length(b) * 1.6) return col;
  vec2 q = vec2(dot(d, a) / dot(a, a), dot(d, b) / dot(b, b));
  float r = q.x * q.x / 1.69 + q.y * q.y / 2.9;
  if (r > 1.0) return col;
  float edge = mix(1.7, -1.35, uBlink) + 0.45 * uBlink * q.x * q.x;
  float cov = smoothstep(edge - 0.1, edge + 0.1, q.y) * (1.0 - smoothstep(0.8, 1.0, r));
  vec3 skin = texture2D(map, uSkinUV).rgb;
  float lash = (1.0 - smoothstep(0.0, 0.32, abs(q.y - edge - 0.08))) * smoothstep(0.2, 0.6, uBlink);
  hqLid = max(hqLid, cov);
  return mix(col, mix(skin, skin * 0.28, lash), cov);
}
#endif` : ''}
#ifdef USE_MAP
// mí trên khép xuống: y > mép mí → màu da lấy ngay trên mắt (cùng cột x), mép mí sẫm như hàng mi
vec3 hq_lid(vec3 col, vec2 uv, vec4 k0, vec4 k1, vec4 k2){
  vec2 d = uv - k0.xy; vec2 q = vec2(dot(k1.xy, d), dot(k1.zw, d));
  q /= max(k0.w, 0.5);
  float r = q.x * q.x / 1.69 + q.y * q.y / 2.9;
  if (r > 1.0) return col;
  float edge = mix(1.7, -1.35, uBlink) + 0.45 * uBlink * q.x * q.x;
  float cov = smoothstep(edge - 0.1, edge + 0.1, q.y) * (1.0 - smoothstep(0.8, 1.0, r));
  vec2 s0 = k0.xy + k2.xy * q.x * 0.8 - k2.zw * (1.8 + k0.z), sx = k2.xy * 0.3, sy = k2.zw * 0.55;
  vec3 skin = (texture2D(map, s0 - sx).rgb + texture2D(map, s0 + sx).rgb + texture2D(map, s0 - sx - sy).rgb + texture2D(map, s0 + sx - sy).rgb) * 0.2325;
  float lash = (1.0 - smoothstep(0.0, 0.32, abs(q.y - edge - 0.08))) * smoothstep(0.2, 0.6, uBlink);
  hqLid = max(hqLid, cov);
  return mix(col, mix(skin, skin * 0.28, lash), cov);
}
#endif
void main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
#ifdef USE_MAP
${E3 ? 'if (uBlink > 0.002) { diffuseColor.rgb = hq_lid3(diffuseColor.rgb, vRestP, uE3[0], uE3[1], uE3[2]); diffuseColor.rgb = hq_lid3(diffuseColor.rgb, vRestP, uE3[3], uE3[4], uE3[5]); }' : 'if (uBlink > 0.002) { diffuseColor.rgb = hq_lid(diffuseColor.rgb, vMapUv, uEye[0], uEye[1], uEye[2]); diffuseColor.rgb = hq_lid(diffuseColor.rgb, vMapUv, uEye[3], uEye[4], uEye[5]); }'}
#endif
{ vec3 hsv = hq_rgb2hsv(diffuseColor.rgb);
  float robe = uTint.x * max(hq_key(hsv, uKR), hq_neut(hsv, uNR));
  float nSashHit = hq_neut(hsv, uNS);
  float sashKeyHit = hq_key(hsv, uKS);
  float hasUpp = uVar.w * step(0.5, uTint.z);
  float sash = (1.0 - robe) * max(uTint.y * sashKeyHit, mix(uTint.y, uTint.z, hasUpp) * nSashHit);
  if (robe > 0.5) {
    diffuseColor.rgb = hq_recolor(hsv, uPri, uRef.x, uFull.x);
    hqCloth = 1.0;
  } else if (sash > 0.5) {
    vec3 targetCol = mix(uAcc, uUpp, hasUpp * nSashHit);
    diffuseColor.rgb = hq_recolor(hsv, targetCol, uRef.y, uFull.y);
    hqCloth = 1.0;
  }
  if (hqCloth > 0.5) {
    float wm = uVar.y;
#ifdef USE_MAP
    float weavePat = (wm > 1.5)
      ? sin(vMapUv.x * 165.0 + vMapUv.y * 165.0) * sin(vMapUv.x * 165.0 - vMapUv.y * 165.0)
      : (wm > 0.5 ? sin(vMapUv.y * 210.0) : sin((vMapUv.x + vMapUv.y) * 140.0) * 0.6);
    diffuseColor.rgb *= (1.0 + weavePat * (wm > 1.5 ? 0.045 : 0.032) + uVar.z * 0.18);
#else
    diffuseColor.rgb *= (1.0 + uVar.z * 0.18);
#endif
  }
  hqSkin = (1.0 - max(robe, sash)) * smoothstep(0.0, 0.02, hsv.x) * (1.0 - smoothstep(0.075, 0.095, hsv.x)) * smoothstep(0.13, 0.2, hsv.y) * (1.0 - smoothstep(0.5, 0.6, hsv.y)) * smoothstep(0.45, 0.65, hsv.z);
  if (hqSkin > 0.1 && abs(uVar.x) > 0.002) {
    vec3 skinWarm = mix(vec3(0.92, 0.88, 0.85), vec3(1.06, 0.98, 0.90), clamp(uVar.x * 5.0 + 0.5, 0.0, 1.0));
    diffuseColor.rgb = clamp(diffuseColor.rgb * mix(vec3(1.0), skinWarm * (1.0 + uVar.x * 0.45), hqSkin), 0.0, 1.0);
  }
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, mix(0.82, 0.52, step(1.5, uVar.y)), hqCloth);
roughnessFactor = mix(roughnessFactor, 0.52, hqSkin);
roughnessFactor = mix(roughnessFactor, 0.6, hqLid);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal = normalize(mix(normal, nonPerturbedNormal, hqLid)); // mí khép: bỏ khối nhãn cầu của normal map`)
      .replace('#include <opaque_fragment>', `{ float ndv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
  float rim = pow(1.0 - ndv, 3.0);
  outgoingLight += diffuseColor.rgb * vec3(1.0, 0.55, 0.42) * hqSkin * 0.16;   // tán xạ dưới da (ấm, không gắt)
  outgoingLight += vec3(1.0, 0.94, 0.84) * rim * (0.12 + 0.1 * hqSkin); }      // viền sáng
#include <opaque_fragment>`);
  };
  // QUAN TRỌNG (iOS Safari + desktop): mọi biến thể màu/da/vải dùng CHUNG 1 shader program → không bao giờ phình bộ nhớ compile!
  m.customProgramCacheKey = E3 ? () => 'hq-char-v2-e3' : () => 'hq-char-v2'; // rig mí theo vị trí gốc: chương trình riêng (1 bản cho mọi rig EYES3D)
  MATS.set(ck, m);
  return m;
}

const HD = new Map();
// ảnh 2048 chỉ nạp SAU khi đã vào game (main.js gọi enableHd khi màn nạp mở) — không làm chậm màn nạp (+6 MB)
let hdOn = false; const hdQueue = [];
// máy yếu / điện thoại (chất lượng low): giữ ảnh 1024 (đỡ 6 MB tải + VRAM)
export function enableHd() {
  if (!started) { started = true; for (const f of lateQueue.splice(0)) f(); } // động tác thêm: mọi máy (file nhỏ ~0,25 MB / mô hình)
  if (hdOn || getModelQuality() === 'low') return; hdOn = true; for (const a of hdQueue.splice(0)) upgradeHd(...a);
}
function upgradeHd(id, meshes, tint, uB = null, owned = null) {
  if (!hdOn) { hdQueue.push([id, meshes, tint, uB, owned]); return; }
  if (!HD.has(id)) HD.set(id, loadModel(`${id}.hd`).catch(() => null));
  HD.get(id).then((g) => {
    if (!g) return;
    let src = null; g.scene.traverse((o) => { if (!src && o.isMesh) src = [].concat(o.material)[0]; });
    if (!src?.map) return;
    for (const o of meshes) {
      const mm = [].concat(o.material)[0]; if (!mm || mm.userData.hd) continue;
      let hd = charMaterial(src, id, tint);
      if (uB) { hd = instMat(hd, uB); owned?.push(hd); }
      hd.userData.hd = true; o.material = hd;
    }
  });
}
// [vạt áo trước — MESHY-CREDIT §7.12] áo dài rig master bám thẳng ngực (Spine02) + đùi (UpLeg), không qua chậu → khi ngồi / cúi
// mảng vạt trước (cao 0,45–0,82 thân, nửa trước) giãn > 2× (ngồi gốc 344 cạnh). Sửa trọng số LÚC NẠP (không ghi master*.glb —
// file chứa việc chưa commit của dòng «Cỏ giống thật»): dải chuyển dọc ngực → Spine01 → Hips → đùi cùng bên theo độ cao,
// trộn k = 0,85 với trọng số gốc, chỉ đỉnh mà thân / đùi chiếm ≥ 80 % ảnh hưởng (không chạm tay áo). Đo bài meshy-robe-check.
// Trọng số lượng tử Uint8 (meshopt) → ghi qua setComponent (tự chuẩn hoá); ghi thẳng .array = trọng số 0, lưới sập.
const ROBE = { master: { k: 0.85, y0: 0.45, dy: 0.32, lo: 0.42, hi: 0.82, xw: 0.25, k2: 0, s0: 0.2, s1: 0.5 } }; // k2: vùng «váy» quanh hông — đợt 5g thử 0,8: số đo đẹp (giãn 492 → 14) nhưng ẢNH xấu hơn (váy xuyên đùi, vỡ mảnh) → TẮT
export const robeFixStats = { meshes: 0, verts: 0, on: true, swaps: 0 };
// Một bộ trọng số không đúng cho cả ngồi lẫn đi (buộc vạt theo chậu: ngồi −22…−32 %, đi ×1,8–2,1 — hai đùi vung ngược nhau)
// → bản geometry THỨ HAI dùng chung vị trí / pháp tuyến / UV / morph (GPU không nạp lại), chỉ khác skinIndex / skinWeight;
// nhân vật dùng bản vá KHI ĐANG NGỒI (đổi ở lúc ngồi xuống / đứng dậy), còn lại bản gốc → dáng đi giữ nguyên tuyệt đối.
function robeGeo(id, o) {
  const R = ROBE[id] && { ...ROBE[id], ...(globalThis.__robeP || {}) }, g = o?.geometry; // __robeP: chỉ bài đo dò tham số
  if (!R || !o.isSkinnedMesh || !g?.attributes.skinWeight) return null;
  if (g.userData.robeGeo !== undefined) return g.userData.robeGeo;
  g.userData.robeGeo = null;
  const P = g.attributes.position, SI0 = g.attributes.skinIndex, SW0 = g.attributes.skinWeight, bn = o.skeleton.bones.map((x) => x.name);
  const iH = bn.indexOf('Hips'), iS1 = bn.indexOf('Spine01'), iS2 = bn.indexOf('Spine02'), iLU = bn.indexOf('LeftUpLeg'), iRU = bn.indexOf('RightUpLeg'), iLL = bn.indexOf('LeftLeg'), iRL = bn.indexOf('RightLeg');
  if ([iH, iS1, iS2, iLU, iRU].some((x) => x < 0)) return null;
  if (!g.boundingBox) g.computeBoundingBox();
  const legs = new Set([iH, iLU, iRU, iLL, iRL].filter((x) => x >= 0));
  const bb = g.boundingBox, H = bb.max.y - bb.min.y || 1, xHalf = (bb.max.x - bb.min.x) / 2 || 1, xMid = (bb.min.x + bb.max.x) / 2, zMid = (bb.min.z + bb.max.z) / 2, body = new Set([iH, iS1, iS2, iLU, iRU]);
  const SI = SI0.clone(), SW = SW0.clone(); let n = 0;
  for (let i = 0; i < P.count; i++) {
    const y = (P.getY(i) - bb.min.y) / H;
    if (R.k2 > 0 && y > R.s0 && y < R.s1 && !(y > R.lo && P.getZ(i) > zMid)) { // vùng váy: chậu ở trên → hai đùi ở dưới, chuyển trái / phải mượt
      const m = new Map(); let lw = 0; for (let c = 0; c < 4; c++) { const w = SW0.getComponent(i, c), bi = SI0.getComponent(i, c); if (w > 0) { m.set(bi, (m.get(bi) || 0) + w); if (legs.has(bi)) lw += w; } }
      if (lw < 0.8) continue;
      const t2 = (y - R.s0) / (R.s1 - R.s0), wl2 = Math.max(0, Math.min(1, 0.5 + (P.getX(i) - xMid) / (2 * 0.5 * xHalf))), hw = 0.25 + 0.6 * t2;
      const mm = new Map(); for (const [bi, w] of m) mm.set(bi, w * (1 - R.k2)); mm.set(iH, (mm.get(iH) || 0) + hw * R.k2); mm.set(iLU, (mm.get(iLU) || 0) + (1 - hw) * wl2 * R.k2); mm.set(iRU, (mm.get(iRU) || 0) + (1 - hw) * (1 - wl2) * R.k2);
      const top = [...mm].filter((x) => x[1] > 1e-4).sort((x, y2) => y2[1] - x[1]).slice(0, 4), sum = top.reduce((x, q) => x + q[1], 0) || 1;
      for (let c = 0; c < 4; c++) { SI.setComponent(i, c, top[c] ? top[c][0] : 0); SW.setComponent(i, c, top[c] ? top[c][1] / sum : 0); }
      n++; continue;
    }
    if (y <= R.lo || y >= R.hi || P.getZ(i) <= zMid) continue;
    const m = new Map(); let bw = 0; for (let c = 0; c < 4; c++) { const w = SW0.getComponent(i, c), bi = SI0.getComponent(i, c); if (w > 0) { m.set(bi, (m.get(bi) || 0) + w); if (body.has(bi)) bw += w; } }
    if (bw < 0.8) continue;
    const t = Math.max(0, Math.min(1, (y - R.y0) / R.dy)), wl = Math.max(0, Math.min(1, 0.5 + (P.getX(i) - xMid) / (2 * R.xw * xHalf))), tg = new Map();
    if (t > 0.6) { tg.set(iS2, (t - 0.6) / 0.4); tg.set(iS1, 1 - (t - 0.6) / 0.4); } else if (t > 0.25) { const u = (t - 0.25) / 0.35; tg.set(iS1, u); tg.set(iH, 1 - u); } else { const u = t / 0.25; tg.set(iH, 0.4 + 0.6 * u); tg.set(iLU, 0.6 * (1 - u) * wl); tg.set(iRU, 0.6 * (1 - u) * (1 - wl)); }
    const mm = new Map(); for (const [bi, w] of m) mm.set(bi, w * (1 - R.k)); for (const [bi, w] of tg) mm.set(bi, (mm.get(bi) || 0) + w * R.k);
    const top = [...mm].filter((x) => x[1] > 1e-4).sort((x, y2) => y2[1] - x[1]).slice(0, 4), sum = top.reduce((x, q) => x + q[1], 0) || 1;
    // trọng số lượng tử Uint8 (meshopt) → setComponent tự chuẩn hoá; ghi thẳng .array = trọng số 0, lưới sập
    for (let c = 0; c < 4; c++) { SI.setComponent(i, c, top[c] ? top[c][0] : 0); SW.setComponent(i, c, top[c] ? top[c][1] / sum : 0); }
    n++;
  }
  if (!n) return null;
  const g2 = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) g2.setAttribute(k, k === 'skinIndex' ? SI : k === 'skinWeight' ? SW : a);
  g2.setIndex(g.index); g2.morphAttributes = g.morphAttributes; g2.morphTargetsRelative = g.morphTargetsRelative;
  for (const gr of g.groups) g2.addGroup(gr.start, gr.count, gr.materialIndex);
  g2.boundingBox = g.boundingBox; if (g.boundingSphere) g2.boundingSphere = g.boundingSphere; g2.userData = { ...g.userData, robeGeo: g2, robeSrc: g };
  g.userData.robeGeo = g2; robeFixStats.meshes++; robeFixStats.verts += n;
  return g2;
}
/** bật / tắt bản vá vạt áo toàn cục (A/B ảnh và số đo — scripts/meshy-robe-check.mjs); nhân vật đổi bản ở khung update kế tiếp */
export function setRobeFix(on) { robeFixStats.on = !!on; }
// [vạt dưới — MESHY-CREDIT §7.15] 5 cách lúc chạy trên TRỌNG SỐ đều không hơn gốc (§7.13–7.14): vẻ gãy khúc là nếp gấp của lưới
// váy ít đa giác khi đùi gập 90°, không do xuyên lưới. Lưới master đã chạm trần 15 494 / 15 500 tam giác → không chia thêm vòng.
// Kỹ thuật mới (dự án chưa dùng): MORPH SỬA THEO DÁNG tính lúc chạy — ở dáng ngồi đã ổn định, lấy vị trí đỉnh SAU skin trên CPU,
// THẢ RỦ VẢI PBD (trọng lực + độ dài cạnh lúc nghỉ + va chạm trụ đùi / cẳng / thân, biên ghim bằng dải mờ) rồi Taubin nhẹ, đổi độ dời về không gian nghỉ bằng nghịch đảo ma trận
// skin trộn của từng đỉnh (kèm pháp tuyến), gắn thành morph thứ N+1 trên bản geometry riêng cho (lưới, clip ngồi). Không thêm
// tam giác, không ghi master*.glb; đứng / đi vẫn bản gốc. Bộ đếm robeCorrStats.{built, verts, ms, apply}.
const CORR = { master: { mode: 'pbd', y0: 0.1, y1: 0.56, fall: 0.07, it: 4, lam: 0.5, mu: -0.53, k: 1, fy: 1, fz: 0.15, steps: 28, iters: 3, g: 0.008, damp: 0.9, comp: 0.4, rT: 0.085, rS: 0.06, rH: 0.13, hp: 0.2, K: 6 } }; // K pha / clip // fy/fz: khoá mảng vạt trên lòng (trước, cao > fy) — chỗ hai tay đặt
export const robeCorrStats = { on: true, pinned: 0, built: 0, verts: 0, ms: 0, apply: 0, t: { weld: 0, pose: 0, sim: 0, out: 0 } };
export function setRobeCorr(on) { robeCorrStats.on = !!on; }
let corrLast = -1e9; // giãn việc dựng: tối đa một lưới mỗi 150 ms (mỗi lần dựng là một tác vụ dài ~0,1–0,2 s)
function buildCorr(id, m, src) {
  const R = CORR[id] && { ...CORR[id], ...(globalThis.__corrP || {}) }; if (!R) return null;
  const t0 = performance.now(), g = src, P = g.attributes.position, n = P.count, ix = g.index;
  if (!ix || !g.attributes.skinWeight) return null;
  if (!g.boundingBox) g.computeBoundingBox();
  const bb = g.boundingBox, H = bb.max.y - bb.min.y || 1;
  // hàn theo vị trí (đường may UV tách đỉnh) → mỗi điểm hàn một đại diện
  const key = new Map(), rep = new Int32Array(n); let nr = 0; const rv = [];
  for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`; let r = key.get(k); if (r === undefined) { r = nr++; key.set(k, r); rv.push(i); } rep[i] = r; }
  const f = new Float32Array(nr); let any = 0;
  const zMid = (bb.min.z + bb.max.z) / 2, zH = (bb.max.z - bb.min.z) / 2 || 1, ss = (a) => (a <= 0 ? 0 : a >= 1 ? 1 : a * a * (3 - 2 * a));
  for (let r = 0; r < nr; r++) {
    const y = (P.getY(rv[r]) - bb.min.y) / H, z = (P.getZ(rv[r]) - zMid) / zH;
    f[r] = ss(Math.min((y - R.y0) / R.fall, (R.y1 - y) / R.fall));
    if (R.fy < 1) f[r] *= 1 - ss((y - R.fy) / R.fall + 0.5) * ss((z - R.fz) / 0.2 + 0.5); // vạt trên lòng giữ nguyên
    if (f[r] > 0) any++;
  }
  if (!any) return null;
  const nb = Array.from({ length: nr }, () => new Set());
  for (let t = 0; t < ix.count; t += 3) { const a = rep[ix.getX(t)], b = rep[ix.getX(t + 1)], c = rep[ix.getX(t + 2)]; if (!(f[a] || f[b] || f[c])) continue; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
  const tw = performance.now(); robeCorrStats.t.weld += tw - t0;
  // vị trí sau skin (dáng hiện tại) cho vùng + vòng lân cận
  m.skeleton.update();
  const need = new Uint8Array(nr); for (let r = 0; r < nr; r++) if (f[r] > 0) { need[r] = 1; for (const q of nb[r]) need[q] = 1; }
  const X = new Float32Array(nr * 3), v = new THREE.Vector3();
  for (let r = 0; r < nr; r++) if (need[r]) { m.getVertexPosition(rv[r], v); X[r * 3] = v.x; X[r * 3 + 1] = v.y; X[r * 3 + 2] = v.z; }
  const tp = performance.now(); robeCorrStats.t.pose += tp - tw;
  const pw = new Float32Array(nr).fill(1); // trọng số ghim: nhân vào độ dời CUỐI (va chạm đẩy đủ 100 % nên không ghim qua f được)
  if (R.hp > 0) { // ghim vải dưới bàn tay Ở PHA NÀY (mỗi pha một morph → vải đi theo tay khi trộn pha)
    const inv = new THREE.Matrix4().copy(m.matrixWorld).invert(), hp = R.hp / (m.matrixWorld.getMaxScaleOnAxis() || 1);
    const H2 = ['LeftHand', 'RightHand'].map((nm) => m.skeleton.bones.find((b) => b.name === nm)).filter(Boolean).map((b) => b.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv));
    for (let r = 0; r < nr; r++) { if (!f[r]) continue; let d = 1e9; for (const h of H2) d = Math.min(d, Math.hypot(X[r * 3] - h.x, X[r * 3 + 1] - h.y, X[r * 3 + 2] - h.z)); if (d < hp) { pw[r] = ss(d / hp); robeCorrStats.pinned++; } }
  }
  const S = X.slice(), T = new Float32Array(nr * 3);
  const step = (w) => { T.set(S); for (let r = 0; r < nr; r++) { if (!f[r] || !nb[r].size) continue; let x = 0, y = 0, z = 0; for (const q of nb[r]) { x += S[q * 3]; y += S[q * 3 + 1]; z += S[q * 3 + 2]; } const c = nb[r].size, k = w * f[r]; T[r * 3] += k * (x / c - S[r * 3]); T[r * 3 + 1] += k * (y / c - S[r * 3 + 1]); T[r * 3 + 2] += k * (z / c - S[r * 3 + 2]); } S.set(T); };
  if (R.mode === 'pbd') { // thả rủ vải: trọng lực + giữ độ dài cạnh lúc nghỉ + va chạm trụ đùi / cẳng chân / hông; khối lượng nghịch = f (biên ghim)
    m.updateMatrixWorld(true);
    const sc = m.matrixWorld.getMaxScaleOnAxis() || 1, inv = new THREE.Matrix4().copy(m.matrixWorld).invert(), gv = new THREE.Vector3(0, -1, 0).transformDirection(inv);
    const bones = m.skeleton.bones, bp = (nm) => { const b = bones.find((x) => x.name === nm); return b ? b.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv) : null; };
    const caps = []; const cap = (a, b, rw) => { const A = bp(a), B = bp(b); if (A && B) caps.push([A, B, rw / sc]); };
    cap('LeftUpLeg', 'LeftLeg', R.rT); cap('RightUpLeg', 'RightLeg', R.rT); cap('LeftLeg', 'LeftFoot', R.rS); cap('RightLeg', 'RightFoot', R.rS); cap('Hips', 'Spine02', R.rH);
    const E0 = []; const seen = new Set();
    for (let t = 0; t < ix.count; t += 3) { const tr = [rep[ix.getX(t)], rep[ix.getX(t + 1)], rep[ix.getX(t + 2)]]; for (let e = 0; e < 3; e++) { const a = tr[e], b = tr[(e + 1) % 3]; if (!(need[a] && need[b]) || !(f[a] || f[b])) continue; const k = a < b ? a * nr + b : b * nr + a; if (seen.has(k)) continue; seen.add(k); E0.push(a, b, Math.hypot(P.getX(rv[a]) - P.getX(rv[b]), P.getY(rv[a]) - P.getY(rv[b]), P.getZ(rv[a]) - P.getZ(rv[b]))); } }
    const E = Float64Array.from(E0), Q = S.slice(), gg = R.g / sc, CP = new Float64Array(caps.length * 8);
    caps.forEach(([A, B, rr], k) => { const u = B.clone().sub(A); CP.set([A.x, A.y, A.z, u.x, u.y, u.z, u.lengthSq() || 1e-9, rr], k * 8); });
    for (let st = 0; st < R.steps; st++) {
      for (let r = 0; r < nr; r++) { if (!f[r]) continue; for (let c = 0; c < 3; c++) { const x = S[r * 3 + c], vv = (x - Q[r * 3 + c]) * R.damp; Q[r * 3 + c] = x; S[r * 3 + c] = x + vv + gv.getComponent(c) * gg * f[r]; } }
      for (let it = 0; it < R.iters; it++) for (let e = 0; e < E.length; e += 3) {
        const a = E[e], b = E[e + 1], L = E[e + 2], wa = f[a], wb = f[b], ws = wa + wb; if (!ws) continue;
        const dx = S[b * 3] - S[a * 3], dy = S[b * 3 + 1] - S[a * 3 + 1], dz = S[b * 3 + 2] - S[a * 3 + 2], d = Math.hypot(dx, dy, dz) || 1e-9;
        let c = (d - L) / d; if (c < 0) c *= R.comp; c /= ws;
        S[a * 3] += wa * c * dx; S[a * 3 + 1] += wa * c * dy; S[a * 3 + 2] += wa * c * dz; S[b * 3] -= wb * c * dx; S[b * 3 + 1] -= wb * c * dy; S[b * 3 + 2] -= wb * c * dz;
      }
      for (let r = 0; r < nr; r++) { if (!f[r]) continue; let x = S[r * 3], y = S[r * 3 + 1], z = S[r * 3 + 2];
        for (let c = 0; c < CP.length; c += 8) { const ax = CP[c], ay = CP[c + 1], az = CP[c + 2], ux = CP[c + 3], uy = CP[c + 4], uz = CP[c + 5], ll = CP[c + 6], rr = CP[c + 7];
          let t = ((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / ll; t = t < 0 ? 0 : t > 1 ? 1 : t; const cx = ax + ux * t, cy = ay + uy * t, cz = az + uz * t, dx = x - cx, dy = y - cy, dz = z - cz, d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < rr * rr) { const k = rr / (Math.sqrt(d2) || 1e-6); x = cx + dx * k; y = cy + dy * k; z = cz + dz * k; } }
        S[r * 3] = x; S[r * 3 + 1] = y; S[r * 3 + 2] = z; }
    }
    for (let it = 0; it < R.it; it++) { step(R.lam); step(R.mu); }
  } else for (let it = 0; it < R.it; it++) { step(R.lam); step(R.mu); }
  const ts = performance.now(); robeCorrStats.t.sim += ts - tp;
  // pháp tuyến dáng cũ / mới (theo mặt, trọng số diện tích) trên lưới hàn
  const nrm = (A) => { const N = new Float32Array(nr * 3); for (let t = 0; t < ix.count; t += 3) { const a = rep[ix.getX(t)], b = rep[ix.getX(t + 1)], c = rep[ix.getX(t + 2)]; if (!(need[a] && need[b] && need[c])) continue; const ux = A[b * 3] - A[a * 3], uy = A[b * 3 + 1] - A[a * 3 + 1], uz = A[b * 3 + 2] - A[a * 3 + 2], wx = A[c * 3] - A[a * 3], wy = A[c * 3 + 1] - A[a * 3 + 1], wz = A[c * 3 + 2] - A[a * 3 + 2]; const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; for (const q of [a, b, c]) { N[q * 3] += nx; N[q * 3 + 1] += ny; N[q * 3 + 2] += nz; } } return N; };
  const N0 = nrm(X), N1 = nrm(S);
  // đổi về không gian nghỉ: M_i = bindInv · Σ w·boneMatrix · bind → Δnghỉ = M_i⁻¹(3×3)·Δdáng; pháp tuyến nghỉ ∝ M_iᵀ·n_dáng
  const SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, bm = m.skeleton.boneMatrices, Bi = m.bindMatrixInverse.elements, Bb = m.bindMatrix.elements;
  const mul3 = (A, B, O) => { for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) O[c * 3 + r] = A[r] * B[c * 3] + A[3 + r] * B[c * 3 + 1] + A[6 + r] * B[c * 3 + 2]; }; // cột-chính 3×3
  const bi3 = [Bi[0], Bi[1], Bi[2], Bi[4], Bi[5], Bi[6], Bi[8], Bi[9], Bi[10]], bb3 = [Bb[0], Bb[1], Bb[2], Bb[4], Bb[5], Bb[6], Bb[8], Bb[9], Bb[10]];
  const Sm = new Float64Array(9), T1 = new Float64Array(9), L = new Float64Array(9);
  const dP = new Float32Array(n * 3), NA = g.attributes.normal, hasN = !!(NA && g.morphAttributes.normal), dN = hasN ? new Float32Array(n * 3) : null; let nv = 0;
  for (let i = 0; i < n; i++) {
    const r = rep[i]; if (!f[r]) continue;
    Sm.fill(0);
    for (let c = 0; c < 4; c++) { const w = SW.getComponent(i, c); if (!w) continue; const o = SI.getComponent(i, c) * 16; Sm[0] += w * bm[o]; Sm[1] += w * bm[o + 1]; Sm[2] += w * bm[o + 2]; Sm[3] += w * bm[o + 4]; Sm[4] += w * bm[o + 5]; Sm[5] += w * bm[o + 6]; Sm[6] += w * bm[o + 8]; Sm[7] += w * bm[o + 9]; Sm[8] += w * bm[o + 10]; }
    mul3(Sm, bb3, T1); mul3(bi3, T1, L); // L = bindInv · Σw·B · bind (phần tuyến tính, cột-chính)
    const a0 = L[0], a1 = L[1], a2 = L[2], b0 = L[3], b1 = L[4], b2 = L[5], c0 = L[6], c1 = L[7], c2 = L[8];
    const det = a0 * (b1 * c2 - b2 * c1) - b0 * (a1 * c2 - a2 * c1) + c0 * (a1 * b2 - a2 * b1) || 1e-12;
    const kk = R.k * pw[r], dx = (S[r * 3] - X[r * 3]) * kk, dy = (S[r * 3 + 1] - X[r * 3 + 1]) * kk, dz = (S[r * 3 + 2] - X[r * 3 + 2]) * kk;
    // L⁻¹·d qua quy tắc Cramer (cột của L là a, b, c)
    dP[i * 3] = (dx * (b1 * c2 - b2 * c1) - b0 * (dy * c2 - dz * c1) + c0 * (dy * b2 - dz * b1)) / det;
    dP[i * 3 + 1] = (a0 * (dy * c2 - dz * c1) - dx * (a1 * c2 - a2 * c1) + c0 * (a1 * dz - a2 * dy)) / det;
    dP[i * 3 + 2] = (a0 * (b1 * dz - b2 * dy) - b0 * (a1 * dz - a2 * dy) + dx * (a1 * b2 - a2 * b1)) / det;
    nv++;
    if (hasN) { // pháp tuyến nghỉ ∝ Lᵀ·n_dáng
      const tr = (N, o) => { const x = N[o], y = N[o + 1], z = N[o + 2], u = a0 * x + a1 * y + a2 * z, v2 = b0 * x + b1 * y + b2 * z, w2 = c0 * x + c1 * y + c2 * z, l = Math.hypot(u, v2, w2) || 1; return [u / l, v2 / l, w2 / l]; };
      const p0 = tr(N0, r * 3), p1 = tr(N1, r * 3); dN[i * 3] = (p1[0] - p0[0]) * f[r]; dN[i * 3 + 1] = (p1[1] - p0[1]) * f[r]; dN[i * 3 + 2] = (p1[2] - p0[2]) * f[r];
    }
  }
  robeCorrStats.t.out += performance.now() - ts; robeCorrStats.built++; robeCorrStats.verts += nv; robeCorrStats.ms += performance.now() - t0;
  return { dP, dN };
}
// gắn K pha (mỗi pha một morph) vào bản geometry riêng (lưới, clip); influence nội suy theo thời gian clip (robeCorrTick)
function corrGeo(g, ph) {
  const g2 = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) g2.setAttribute(k, a);
  g2.setIndex(g.index); for (const gr of g.groups) g2.addGroup(gr.start, gr.count, gr.materialIndex);
  const base = (g.morphAttributes.position || []).length;
  g2.morphAttributes = { ...g.morphAttributes, position: [...(g.morphAttributes.position || []), ...ph.map((x, k) => { const a = new THREE.BufferAttribute(x.dP, 3); a.name = `robeCorr${k}`; return a; })] };
  if (g.morphAttributes.normal) g2.morphAttributes.normal = [...g.morphAttributes.normal, ...ph.map((x) => new THREE.BufferAttribute(x.dN || new Float32Array(x.dP.length), 3))];
  g2.morphTargetsRelative = true; g2.boundingBox = g.boundingBox; if (g.boundingSphere) g2.boundingSphere = g.boundingSphere;
  g2.userData = { ...g.userData, corrSrc: g, corrIdx: base, corrK: ph.length };
  return g2;
  return g2;
}
const FIT = new Map();
const VIEWER = new THREE.Vector3(), _wp = new THREE.Vector3();
/** render3d gọi mỗi khung: vị trí camera (giãn nhịp hoạt ảnh nhân vật ở xa) */
export function setViewer(v) { VIEWER.copy(v); }
// chiều cao thật (m, tính cả búi tóc): nam 1,76, nữ 1,66 — trước đây mọi người chơi 1,9 m nên nhà cửa trông thấp bé
export const HEIGHT = { hero_m: 1.76, hero_f: 1.66, master: 1.74, npc_villager: 1.6, npc_merchant: 1.72, npc_lao: 1.66, npc_ba: 1.54, npc_nu: 1.63,
  npc_thay: 1.71, npc_dan: 1.68, npc_thuong: 1.70, npc_linh: 1.76, npc_daosi: 1.74, npc_be: 1.25, npc_begai: 1.22, npc_thusinh: 1.74, npc_phunhan: 1.62, npc_phu: 1.70, npc_hautra: 1.60, npc_ngu: 1.66, npc_lang: 1.60, npc_quan: 1.74 };
// LOD nhân vật (docs/NHAN-VAT-MESHY-MANIFEST.md §9): <id>.lod.glb (≤ 4–9k tam giác, texture 512) mang xương + mọi clip, là gốc;
// lưới gần <id>.glb (không clip) chỉ tải khi nhân vật lần đầu vào vòng NEAR_LOAD m, gắn vào CÙNG bộ xương (khớp tên xương).
// Hiện lưới gần khi camera < NEAR_IN m, về lưới xa khi > NEAR_OUT m (giữa hai mốc giữ bậc đang có — không nhấp nháy).
const NEAR_LOAD = 25, NEAR_IN = 15, NEAR_OUT = 18;
export async function createCharacter(id, { height = HEIGHT[id] || 1.72, tint = null, build = null, gear = null, walkClip = null, rate = null, face = null, player = false } = {}) {
  // [facegen] bộ tham số mặt (facegen/facegen.js): tuỳ chọn `face` hoặc tint.face (npc-variety gắn kèm tint). Sắc da vẫn đi
  // đường cũ tint.skinShift → charMaterial → uVar.x: giá trị người gọi đưa vào được ưu tiên, không có thì lấy theo mặt.
  // player: nhân vật người chơi → đăng ký để main.js › applyIncarnation tìm lại được khi đầu thai đổi lá số.
  const seenVer = player ? faceVersion() : 0;
  let faceP = (!NOFACE && face?.morphs) ? face : (!NOFACE && tint?.face?.morphs ? tint.face : null);
  const tint0 = tint, skin0 = Number.isFinite(tint?.skinShift) ? tint.skinShift : null;
  if (faceP && skin0 == null && Number.isFinite(faceP.skinShift)) tint = { ...(tint || {}), skinShift: faceP.skinShift };
  const srcMat = new Map(); // lưới → vật liệu gốc của GLB (đổi sắc da phải đi lại charMaterial từ bản gốc, không clone từ bản đã xử lý)
  const lod = await modelAvailable(`${id}.lod`);
  const g = (lod && (await loadModel(`${id}.lod`))) || (await loadModel(id));
  if (!g) return null;
  const tiered = !!(lod && g);
  const obj = cloneSkinned(g.scene);
  const owned = []; // (giữ cho dispose cũ — vật liệu nhân vật nay dùng chung theo MATS, không hủy theo bản sao)
  const skinned = [];
  obj.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    srcMat.set(o, o.material);
    o.material = Array.isArray(o.material) ? o.material.map((mm) => charMaterial(mm, id, tint)) : charMaterial(o.material, id, tint);
    if (ROBE[id]) { o.userData.geo0 = o.geometry; o.userData.geo1 = robeGeo(id, o); }
    skinned.push(o);
  });
  // texture 2048 (bản .hd: cùng lưới, cùng UV) nạp sau khi nhân vật đã hiện — mặt, tóc, hoa văn áo rõ gấp đôi
  // (có LOD: chỉ lưới gần được nâng, xem loadNear)
  if (!tiered) upgradeHd(id, skinned, tint);
  // Meshy rig dùng cm + khung xương thu 0.01 → khung bao thường sai ×100; đo chính xác theo da (skinning)
  // đo theo da (skinning, chính xác) rất tốn với rig nặng (hàng trăm nghìn đỉnh) → đo MỘT lần mỗi mô hình,
  // các bản sao sau dùng lại tỉ lệ (khách hỏi việc / người chơi khác xuất hiện không còn khựng)
  let fit = FIT.get(id);
  if (!fit) {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj, true);
    // khối cầu cắt khung nhìn: đo một lần theo da (tư thế gốc), nới ×1,7 cho động tác (vung tay, ngồi, cúi chào)
    const spheres = skinned.map((o) => { if (!o.isSkinnedMesh) return null; o.computeBoundingSphere(); const b = o.boundingSphere.clone(); b.radius *= 1.7; return b; });
    fit = { h: box.getSize(new THREE.Vector3()).y || 1, minY: box.min.y, spheres };
    FIT.set(id, fit);
  }
  // trước đây frustumCulled = false: nhân vật sau lưng camera vẫn vẽ cả lượt màu lẫn lượt bóng
  skinned.forEach((o, i) => { const b = fit.spheres?.[i]; if (b) { o.boundingSphere = b.clone(); o.frustumCulled = true; } else o.frustumCulled = false; });
  const k = height / fit.h;
  const bx = Number.isFinite(build?.x) ? Math.max(0.84, Math.min(1.22, build.x)) : 1;
  const bz = Number.isFinite(build?.z) ? Math.max(0.84, Math.min(1.22, build.z)) : bx;
  obj.scale.set(obj.scale.x * k * bx, obj.scale.y * k, obj.scale.z * k * bz);
  obj.position.y -= fit.minY * k; // chân chạm đất
  obj.updateMatrixWorld(true);
  const root = new THREE.Group(); root.add(obj); root.userData.hqChar = true; // dò bàn bỏ qua mọi lưới thuộc nhân vật (kể cả đồ đeo)
  if (faceP) applyFace(root, faceP, id); // [facegen] morph mq_* lên mọi lưới theo TÊN (GLB chưa có shape key → no-op, cảnh báo 1 lần mỗi rig)
  const mixer = new THREE.AnimationMixer(obj);
  const names = CHAR_ANIMS[id] || [];
  const actions = {};
  g.animations.forEach((clip, i) => {
    const name = KNOWN.has(clip.name) ? clip.name : names[i] || clip.name;
    const a = mixer.clipAction(clip);
    if (ONCE.has(name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = false; }
    actions[name] = a;
  });
  let current = null, base = 'idle', acc = 0, tickN = Math.floor(Math.random() * 4);
  const myRate = Number.isFinite(rate) ? rate : (0.88 + Math.random() * 0.24);
  // biến thể: kiểu đi cố định theo bản sao, kiểu đứng đổi dần; ghi đè xương (ngồi / cầm / bay) → giữ idle gốc
  let idles, walks, myWalk, gestures;
  // người già (lão nông, bà lão) đi run run 60 % — nếu đã có clip walk4
  const pools = () => {
    idles = IDLE_V.filter((n) => actions[n]); walks = WALK_V.filter((n) => actions[n]);
    myWalk = walkClip && actions[walkClip] ? walkClip
      : actions.walk4 && /npc_lao|npc_ba/.test(id) && Math.random() < 0.6 ? 'walk4'
        : walks.length ? walks[Math.floor(Math.random() * walks.length)] : 'walk';
    gestures = /^npc_|^master$/.test(id) ? ['hello', 'pick', 'bow', ...GEST_X].filter((n) => actions[n]) : [];
  };
  pools();
  let curSit = 'sit', sitT = 0, nextSit = 0, desk = null, deskTop = null, deskPitch = 0, deskRoll = 0; // desk: null = chưa dò, true / false = kết quả cho lần ngồi này
  let curIdle = 'idle', varyT = 0, nextVary = 4 + Math.random() * 8, overrideT = 9;
  const bR = nbRng(nbSeed(id) + (NB.seq++) * 2654435761), bT0 = NPC_TRAIT[id] || { E: 0.55, calm: 0.55 };
  const bT = { E: Math.min(1, Math.max(0, bT0.E + (bR() - 0.5) * 0.3)), calm: Math.min(1, Math.max(0, bT0.calm + (bR() - 0.5) * 0.3)) };
  const mood = { P0: 0.05 + 0.3 * bT.E - 0.1 * (1 - bT.calm), A0: 0.2 + 0.4 * bT.E - 0.2 * bT.calm };
  mood.P = mood.P0; mood.A = mood.A0;
  // nhận thức (luật §3.3): người chơi (camera, setViewer mỗi khung) lại gần < 6 m / đứng lì < 4 m > 8 s → mỗi người TỰ trễ log-normal
  // + tự quyết có phản ứng hay không (xác suất theo E); không cả dàn phản ứng cùng khung
  const pc = { near: false, nearT: 0, lingerT: 0, lastD: 99, pend: null, gLast: NB.gseq, touchCool: 0, rushCool: 0, socialCool: 0, seen: new Set() };
  const bMem = []; NB.use.set('idle', (NB.use.get('idle') || 0) + 1);
  const seenAt = new Map(); // trí nhớ riêng: lần cuối người này diễn từng dáng (nbNow)
  const setIdle = (n) => { seenAt.set(n, nbNow()); NB.use.set(curIdle, Math.max(0, (NB.use.get(curIdle) || 1) - 1)); curIdle = n; NB.use.set(n, (NB.use.get(n) || 0) + 1); };
  const resolve = (n) => (n === 'walk' ? myWalk : n === 'idle' ? curIdle : n === 'sit' && actions[curSit] ? curSit : n);
  function fadeTo(name, d = 0.25) {
    const next = actions[resolve(name)] || actions[name] || actions.idle;
    if (!next) return;
    if (next === current) {
      if (d <= 0) {
        next.stopFading();
        next.setEffectiveWeight(1);
        if (!next.isRunning()) next.play();
      }
      return;
    }
    const nextKey = Object.keys(actions).find((k) => actions[k] === next);
    next.reset().setEffectiveWeight(1);
    if (d > 0) next.fadeIn(d);
    else next.stopFading();
    next.play();
    // nhịp riêng mỗi người ở kiểu đứng (0,88–1,12×): hai người lỡ trùng pha sẽ trôi lệch nhau, không cử động khớp nhau cả lượt
    next.setEffectiveTimeScale(IDLE_V.includes(nextKey) ? myRate : 1);
    // lệch pha mỗi lần vào clip lặp (không chỉ lúc tạo): trước đây ai đổi về «idle» cũng bắt đầu từ giây 0 → 1,7 cặp / khung
    // cùng clip cùng pha trong vòng 12 người (scripts/nhanvat-dongtac.mjs); cử chỉ một lần vẫn chạy từ đầu;
    // riêng clip «sit» bắt đầu ở đoạn giữa tư thế ngồi thẳng [0,35–0,65] để khung đầu luôn gọn gàng, không rơi vào nhịp cúi/chuyển tư thế.
    if (!ONCE.has(nextKey)) next.time = (nextKey === 'sit' || SIT_V.includes(nextKey) || DESK_V.includes(nextKey) ? 0.35 + Math.random() * 0.3 : Math.random()) * next.getClip().duration;
    if (current) {
      if (d > 0) current.fadeOut(d);
      else { current.stopFading(); current.setEffectiveWeight(0); current.stop(); }
    }
    current = next;
  }
  // sự kiện nhận thức (luật §3.3, đợt 5b — 6 loại, chưa cần bus main.js):
  //  greet (lại gần < 6 m) · linger (đứng lì < 4 m > 8 s) · touch (va vào < 0,75 m) · rush (chạy vụt > 3,5 m/s trong 5 m)
  //  leave (bỏ đi sau khi gần ≥ 6 s) · social (người bên cạnh < 5 m vừa phản ứng — lây cảm xúc, chỉ từ sự kiện gốc, không dây chuyền)
  // Mỗi loại: xác suất theo tính cách, trễ log-normal riêng, tác động P/A riêng, bể cử chỉ riêng; đếm npcBrainStats.evP / evR.
  const EVK = {
    greet: { p: () => 0.3 + 0.55 * bT.E, dl: () => 0.55 + 0.9 * bT.calm, dA: 0.3, dP: () => 0.15 * bT.E - 0.05, pool: ['hello', 'bow', 'vai', 'salute', 'wave'] },
    linger: { p: () => 1, dl: () => 1.2, dA: 0.15, dP: () => -0.12 * (1 - bT.E), pool: ['gawk', 'scratch', 'shrug', 'listen', 'agree'] },
    touch: { p: () => 0.8 + 0.15 * (1 - bT.calm), dl: () => 0.25 + 0.3 * bT.calm, dA: 0.4, dP: () => -0.12 - 0.15 * (1 - bT.E), pool: ['shrug', 'scratch', 'gawk'] },
    rush: { p: () => 0.35 + 0.45 * (1 - bT.calm), dl: () => 0.35 + 0.5 * bT.calm, dA: 0.25, dP: () => -0.06, pool: ['gawk', 'shrug', 'listen'] },
    leave: { p: () => 0.2 + 0.55 * bT.E, dl: () => 0.6 + 0.8 * bT.calm, dA: -0.1, dP: () => -0.08 * bT.E, pool: ['wave', 'bow', 'hello'] },
    trade: { p: () => 0.25 + 0.5 * bT.E, dl: () => 0.6 + 0.8 * bT.calm, dA: 0.15, dP: () => 0.1, pool: ['agree', 'hello', 'listen', 'gawk'] },
    luck: { p: () => 0.2 + 0.55 * bT.E, dl: () => 0.5 + 0.7 * bT.calm, dA: 0.22, dP: () => 0.18, pool: ['agree', 'salute', 'bow', 'wave', 'hello'] },
    misfortune: { p: () => 0.2 + 0.35 * bT.E + 0.2 * (1 - bT.calm), dl: () => 0.7 + 0.9 * bT.calm, dA: 0.1, dP: () => -0.15, pool: ['shrug', 'scratch', 'listen'] },
    curious: { p: () => 0.15 + 0.4 * bT.E, dl: () => 0.8 + 0.8 * bT.calm, dA: 0.08, dP: () => 0.02, pool: ['gawk', 'listen', 'scratch'] },
    social: { p: () => 0.05 + 0.5 * bT.E * bT.E * (0.5 + mood.A), dl: () => 0.8 + 1.0 * bT.calm, dA: 0.12, dP: () => 0.05, pool: ['agree', 'listen', 'gawk', 'scratch'] },
  };
  function sched(k, now, force = false) {
    npcBrainStats.perceived++; npcBrainStats.evP[k] = (npcBrainStats.evP[k] || 0) + 1;
    if (pc.pend && !force) return;
    if (bR() < EVK[k].p()) { const dl = nbLogn(bR, EVK[k].dl(), 0.5); pc.pend = { k, at: now + dl, dl }; } else npcBrainStats.ignored++;
  }
  function perceive(dt, d) {
    const k = Math.pow(0.5, dt / MOOD_HALF); mood.P = mood.P0 + (mood.P - mood.P0) * k; mood.A = mood.A0 + (mood.A - mood.A0) * k;
    if (globalThis.__npcBrainOff || player) return;
    const now = nbNow(), pb = playerBody(now); root.getWorldPosition(_wp); d = Math.hypot(pb.x - _wp.x, pb.z - _wp.z);
    const slow = Math.abs(d - pc.lastD) < 0.05 * dt * 10; pc.lastD = d;
    if (d < 0.75 && now >= pc.touchCool) { pc.touchCool = now + 6; sched('touch', now, true); }
    if (NB.pSpeed > 3.5 && NB.pSpeed < 12 && d < 5 && now >= pc.rushCool) { pc.rushCool = now + 15; sched('rush', now); }
    if (d < 6 && !pc.near) { pc.near = true; pc.nearT = 0; sched('greet', now); }
    else if (d > 9 && pc.near) { pc.near = false; pc.lingerT = 0; if (pc.nearT >= 6) sched('leave', now); }
    if (pc.near) pc.nearT += dt;
    if (pc.near && d < 4 && slow) { pc.lingerT += dt; if (pc.lingerT > 8 && !pc.pend) { pc.lingerT = -20; sched('linger', now); } }
    if (now >= pc.socialCool) for (const r of NB.react) { if (r.src === root.uuid || pc.seen.has(r.key) || now - r.t > 3) continue; if (Math.hypot(r.x - _wp.x, r.z - _wp.z) < 5) { pc.seen.add(r.key); pc.socialCool = now + 20; sched('social', now); break; } }
    for (const g of NB.game) { if (g.seq <= pc.gLast || now - g.t > 4) continue; pc.gLast = g.seq; // số thứ tự tăng dần: không nhận lại khi pc.seen bị dọn
      if (Math.hypot(g.x - _wp.x, g.z - _wp.z) < 8) sched(g.kind, now, g.kind === 'misfortune'); }
    if (pc.seen.size > 64) pc.seen.clear();
    // người khác vừa phản ứng < 0,15 s → tự lùi thêm (luật §3.3: không cả dàn phản ứng cùng khung)
    if (pc.pend && now >= pc.pend.at && now - (NB.lastReact ?? -9) < 0.15) { const x = nbLogn(bR, 0.3, 0.4); pc.pend.at = now + x; pc.pend.dl += x; npcBrainStats.syncAvoided++; }
    if (pc.pend && now >= pc.pend.at) {
      const e = pc.pend, E = EVK[e.k]; NB.lastReact = now; pc.pend = null; npcBrainStats.reacted++; npcBrainStats.evR[e.k] = (npcBrainStats.evR[e.k] || 0) + 1; if (npcBrainStats.delays.length < 400) npcBrainStats.delays.push(+e.dl.toFixed(3));
      const rx = 1.2 - 0.8 * bT.calm; mood.A = Math.max(0, Math.min(1, mood.A + E.dA * rx)); mood.P = Math.max(-1, Math.min(1, mood.P + E.dP() * rx)); // người điềm tĩnh dao động ít hơn
      if (e.k !== 'social') { NB.react.push({ x: _wp.x, z: _wp.z, t: now, src: root.uuid, key: root.uuid + ':' + now.toFixed(2) }); while (NB.react.length > 32 || (NB.react.length && now - NB.react[0].t > 5)) NB.react.shift(); }
      if (base === 'idle' && !seated && gestures.length && (!current || !ONCE.has(Object.keys(actions).find((q) => actions[q] === current)))) {
        const pool = E.pool.filter((n) => actions[n] && now - (NB.last.get(n) ?? -9) >= 2);
        if (pool.length && bR() < (e.k === 'touch' ? 0.75 : 0.35 + 0.5 * mood.A)) { const g = pool[Math.floor(bR() * pool.length)]; NB.last.set(g, now); bMem.push(g); if (bMem.length > 5) bMem.shift(); npcBrainStats.gestures++; fadeTo(g, 0.3); varyT = 0; }
      }
    }
  }
  // dò bàn: tia thẳng xuống từ 0,55 m trước mặt, cao 1,3 m trên sàn; trúng mặt cao 0,6–0,95 m so với sàn → có bàn.
  // Chỉ chạy lúc chọn kiểu ngồi, nhớ kết quả tới khi đứng dậy (không sửa interior.js — dòng «Biệt phủ AAA» đang giữ).
  const _dr = new THREE.Raycaster(), _do = new THREE.Vector3(), _dd = new THREE.Vector3(0, -1, 0), _df = new THREE.Vector3();
  function hasDesk() {
    if (desk !== null) return desk;
    npcBrainStats.deskProbes++; desk = false;
    let top = root; while (top.parent) top = top.parent;
    root.getWorldPosition(_t); root.getWorldQuaternion(_rq); _df.set(0, 0, 1).applyQuaternion(_rq); _df.y = 0; _df.normalize();
    const floor = _t.y;
    _do.copy(_t).addScaledVector(_df, 0.8); _do.y = floor + 1.3;
    const near = []; top.traverse((o) => { if (o.isMesh && o.visible && !o.isSkinnedMesh && o.geometry) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const bs = o.geometry.boundingSphere; o.getWorldPosition(_a); if (_a.distanceTo(_do) < bs.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) + 3) near.push(o); } });
    // hai tia (0,55 m và 1,0 m trước mặt): cả hai trúng mặt NẰM NGANG cao 0,66–0,92 m (bàn game 0,75; bờ kè sông 0,60 bị dò nhầm ở dải cũ 0,6), chênh < 5 cm → mặt bàn sâu thật
    // (lan can / gờ tường / bờ ruộng mỏng chỉ trúng một tia — bài meshy-desk-check bắt được dò nhầm khi chỉ dùng 1 tia)
    const hit = (dist) => { _do.copy(_t).addScaledVector(_df, dist); _do.y = floor + 1.3; _dr.set(_do, _dd); _dr.far = 0.75;
      for (const h of _dr.intersectObjects(near, false)) { let own = false; for (let q = h.object; q; q = q.parent) if (q.userData?.hqChar) { own = true; break; } if (own) continue;
        const n = h.face ? _b.copy(h.face.normal).transformDirection(h.object.matrixWorld) : null; if (npcBrainStats.deskHits.length < 40) npcBrainStats.deskHits.push(`${h.object.name || h.object.type}|${h.object.parent?.name || ''}|${(h.point.y - floor).toFixed(2)}|n${n ? n.y.toFixed(2) : '-'}`); return n && n.y > 0.9 ? h.point.y - floor : null; } return null; };
    const h1 = hit(0.55), h2 = hit(1.0);
    if (h1 != null && h2 != null && h1 > 0.66 && h1 < 0.92 && h2 > 0.66 && h2 < 0.92 && Math.abs(h1 - h2) < 0.05) { desk = true; deskTop = floor + (h1 + h2) / 2; npcBrainStats.deskFound++; }
    return desk;
  }
  // khớp clip gục bàn với mặt bàn THẬT (đợt 5b): clip Meshy nhắm một chiều cao vai cố định → rig vai cao (master) tay lơ lửng
  // +0,21 m trên bàn, chỏm tóc chạm mép. Sau mixer mỗi khung: gập xương sống dưới cùng quanh trục ngang của nhân vật tới khi
  // trung bình hai bàn tay cao +0,06 m (tay cao hơn ≤ +0,10 m) trên mặt bàn (cẳng tay đặt lên bàn), đầu không thấp hơn +0,07 m (không xuyên bàn);
  // góc làm mượt, kẹp −0,15…0,5 rad. Bộ đếm npcBrainStats.deskFit / deskFitRad.
  const _fx = new THREE.Vector3(), _fq = new THREE.Quaternion(), _fw = new THREE.Quaternion(), _fp = new THREE.Quaternion();
  let robeNow = null; // bản trọng số đang dùng (true = vạt áo ngồi)
  function robeSwap() {
    // gục bàn: fitDesk gập sâu thêm, bản vá làm lưới gần xấu đi +10 % → giữ bản gốc
    const want = robeFixStats.on && seated && !(actions.deskdoze && current === actions.deskdoze); if (want === robeNow) return; robeNow = want; robeFixStats.swaps++;
    for (const m of [...skinned, ...(near || [])]) { const g = want ? m.userData.geo1 : m.userData.geo0; if (g && m.geometry !== g) m.geometry = g; }
  }
  // morph sửa váy theo dáng (§7.15): khi clip ngồi đã trộn xong (trọng số ≥ 0,98) → dựng một lần cho (lưới, clip), dùng chung mọi bản sao
  function robeCorrTick() {
    const clip = robeNow && robeCorrStats.on && current && current.getEffectiveWeight() >= 0.98 ? current.getClip().name : null;
    const K = (CORR[id] && (globalThis.__corrP?.K ?? CORR[id].K)) || 1, dur = current ? current.getClip().duration || 1 : 1;
    for (const m of [...skinned, ...(near || [])]) {
      const g1 = m.userData.geo1; if (!g1) continue;
      let want = robeNow ? g1 : m.userData.geo0;
      if (!clip && robeNow && robeCorrStats.on && m.geometry.userData.corrSrc === g1) want = m.geometry; // đang trộn clip ngồi khác → giữ bản sửa cũ, không giật
      if (clip) {
        const c = g1.userData.corr || (g1.userData.corr = {}), st = c[clip] || (c[clip] = { ph: [], geo: undefined });
        // dựng TỪNG pha, mỗi lần một (lưới, pha), cách ≥ 150 ms: đặt clip về mốc pha, mixer.update(0), dựng, trả thời gian cũ
        if (st.geo === undefined && performance.now() - corrLast > 150) {
          const t0 = current.time, k = st.ph.length;
          current.time = (dur * k) / K; mixer.update(0); obj.updateMatrixWorld(true);
          if (m.geometry !== g1) m.geometry = g1;
          const d = buildCorr(id, m, g1);
          current.time = t0; mixer.update(0); obj.updateMatrixWorld(true); corrLast = performance.now();
          if (!d) st.geo = null; else { st.ph.push(d); if (st.ph.length >= K) st.geo = corrGeo(g1, st.ph); }
        }
        if (st.geo) want = st.geo;
      }
      if (m.geometry !== want) m.geometry = want;
      const mi = m.morphTargetInfluences, ci = want.userData.corrIdx;
      if (mi && ci !== undefined) {
        const k2 = want.userData.corrK; while (mi.length < ci + k2) mi.push(0);
        // pha theo thời gian clip đang chạy (clip ngồi lặp): trộn tuyến tính hai mốc kề
        const ac = current && current.getClip().name === Object.keys(g1.userData.corr || {}).find((nm) => g1.userData.corr[nm].geo === want) ? current : null;
        const u = ac ? (((ac.time / (ac.getClip().duration || 1)) % 1) + 1) % 1 * k2 : 0, k0 = Math.floor(u) % k2, k1 = (k0 + 1) % k2, w = u - Math.floor(u);
        for (let q = 0; q < k2; q++) mi[ci + q] = q === k0 ? (k2 === 1 ? 1 : 1 - w) : q === k1 ? w : 0;
        robeCorrStats.apply++;
      } else if (mi) { const nm = want.morphAttributes.position?.length || 0; if (mi.length > nm) mi.length = nm; } // về bản không sửa: bỏ ô ảnh hưởng thừa
    }
  }
  function fitDesk() {
    if (globalThis.__deskFitOff) return; // A/B ảnh kiểm (scripts/meshy-desk-check.mjs)
    if (desk === null) hasDesk();
    const sp = bone.Spine || bone.Spine01 || bone.Spine1, hd = bone.Head || bone.head, hL = bone.LeftHand, hR = bone.RightHand;
    if (deskTop == null || !sp || !hL || !hR) return;
    root.updateMatrixWorld(true); root.getWorldQuaternion(_rq);
    _fx.set(1, 0, 0).applyQuaternion(_rq);
    const rot = (a) => { _fq.setFromAxisAngle(_fx, a); sp.getWorldQuaternion(_fw); _fw.premultiply(_fq); sp.parent.getWorldQuaternion(_fp).invert(); sp.quaternion.copy(_fp.multiply(_fw)); sp.updateMatrixWorld(true); };
    // sai số = max(trung bình hai tay − 0,06; tay cao hơn − 0,10): clip có tay lệch (master) vẫn đặt được cả hai tay lên bàn
    const err = () => { const l = hL.getWorldPosition(_a).y - deskTop, r = hR.getWorldPosition(_b).y - deskTop; return Math.max((l + r) / 2 - 0.06, Math.max(l, r) - 0.10); };
    let th = 0;
    for (let i = 0; i < 5; i++) {
      const e = err(); if (Math.abs(e) < 0.008) break;
      sp.getWorldPosition(_u); hL.getWorldPosition(_a); hR.getWorldPosition(_b); _a.add(_b).multiplyScalar(0.5);
      const r = Math.max(0.25, Math.hypot(_a.x - _u.x, _a.z - _u.z)); const d = Math.max(-0.15 - th, Math.min(0.5 - th, e / r));
      rot(d); th += d;
    }
    if (hd) { const lo = hd.getWorldPosition(_a).y - deskTop - 0.07; if (lo < 0) { const d = Math.max(-th - 0.15, lo / 0.3); rot(d); th += d; } }
    rot(-th); deskPitch += (th - deskPitch) * (deskPitch === 0 ? 1 : 0.3); rot(deskPitch);
    // trục thứ hai: nghiêng thân sang ngang quanh trục trước của nhân vật để hai tay ngang nhau (pha clip có tay lệch —
    // hậu trà +0,089 / +0,012 m ở meshy-desk-check). Chiều quay chọn bằng đo thử, kẹp ±0,25 rad, làm mượt như góc gập.
    _fx.set(0, 0, 1).applyQuaternion(_rq);
    const dif = () => hL.getWorldPosition(_a).y - hR.getWorldPosition(_b).y;
    let ro = 0; const d0 = dif(); hL.getWorldPosition(_a); hR.getWorldPosition(_b); const sep = Math.max(0.15, Math.hypot(_a.x - _b.x, _a.z - _b.z));
    if (Math.abs(d0) > 0.02) { let a = Math.max(-0.25, Math.min(0.25, d0 / sep)); rot(a); if (Math.abs(dif()) > Math.abs(d0)) { rot(-2 * a); a = -a; } ro = a; rot(-ro); }
    deskRoll += (ro - deskRoll) * (deskRoll === 0 ? 1 : 0.3); rot(deskRoll);
    // gập lại theo tay sau khi nghiêng (giữ trung bình + 0,06 m)
    _fx.set(1, 0, 0).applyQuaternion(_rq); { const e = err(); if (Math.abs(e) > 0.008) { sp.getWorldPosition(_u); hL.getWorldPosition(_a); hR.getWorldPosition(_b); _a.add(_b).multiplyScalar(0.5); rot(Math.max(-0.15, Math.min(0.2, e / Math.max(0.25, Math.hypot(_a.x - _u.x, _a.z - _u.z))))); } }
    npcBrainStats.deskFit++; npcBrainStats.deskFitRad = +deskPitch.toFixed(3);
  }
  // người đang ngồi ghế: não chọn kiểu ngồi (gốc / khoanh tay / vừa ngồi vừa nói / vỗ tay / ngủ gật), giữ log-normal lâu hơn đứng;
  // ngủ gật chỉ khi người điềm tĩnh và đã ngồi lâu (mệt), phạt lặp + bảng đen như dáng đứng
  function sitVary(dt) {
    if (globalThis.__npcBrainOff) return;
    const opts = ['sit', ...SIT_V, ...(actions.deskdoze && hasDesk() ? DESK_V : [])].filter((n) => actions[n]); if (opts.length < 2) return;
    sitT += dt; if (!nextSit) nextSit = nbLogn(bR, 9 + 8 * bT.calm, 0.5);
    if (sitT < nextSit) return;
    const now = nbNow(); let tot = 0; const cand = [];
    for (const n of opts) {
      if (n === curSit) continue;
      let u = n === 'sit' ? 1.4 : n === 'deskdoze' ? 0.3 + 1.1 * bT.calm * Math.min(1, sitT / 45) : n === 'doze' ? 0.25 + 0.9 * bT.calm * Math.min(1, sitT / 60) : n === 'sit4' ? 0.3 + 0.8 * bT.E : n === 'sit3' ? 0.4 + 0.9 * bT.E : 0.9;
      u *= Math.pow(0.4, bMem.filter((m) => m === n).length);
      if (now - (NB.last.get(n) ?? -9) < 2) u *= 0.08;
      cand.push([n, (tot += u)]);
    }
    const x = bR() * tot, pick = cand.find((c) => c[1] >= x)[0];
    bMem.push(pick); if (bMem.length > 5) bMem.shift(); NB.last.set(pick, now); npcBrainStats.sitDecisions++;
    if (pick === 'deskdoze') npcBrainStats.deskDoze++;
    curSit = pick; sitT = 0; nextSit = nbLogn(bR, pick === 'doze' || pick === 'deskdoze' ? 20 : 9 + 8 * bT.calm, 0.5);
    fadeTo('sit', 0.8);
  }
  function vary(dt) {
    overrideT += dt;
    if (base === 'sit' && seated) { sitVary(dt); return; }
    if (base !== 'idle' || idles.length < 2 || (current && ONCE.has(Object.keys(actions).find((k) => actions[k] === current)))) return;
    if (overrideT < 1) { if (curIdle !== 'idle') { setIdle('idle'); fadeTo('idle', 0.4); } return; }
    if ((varyT += dt) < nextVary) return;
    varyT = 0;
    if (globalThis.__npcBrainOff) { // cách cũ (đo A/B)
      nextVary = 6 + Math.random() * 8;
      if (gestures.length && Math.random() < 0.12) { const gname = gestures[Math.floor(Math.random() * gestures.length)]; fadeTo(gname, 0.3); return; }
      const pool = idles.filter((n) => n !== curIdle);
      setIdle(Math.random() < 0.25 ? 'idle' : pool[Math.floor(Math.random() * pool.length)]);
      fadeTo('idle', 0.6); return;
    }
    nextVary = nbLogn(bR, (6 + 5 * bT.calm) * (1.3 - 0.6 * mood.A), 0.45); // giữ dáng log-normal: điềm tĩnh giữ lâu, hưng phấn đổi nhanh
    const now = nbNow(), cand = [];
    let W = 0;
    for (const n of idles) {
      if (n === curIdle) continue;
      let u = n === 'idle' ? (0.4 + 1.1 * bT.calm) * (1.2 - 0.5 * mood.A) : 1; // đợt 5d: 0,5 + 1,6·calm làm lao dồn về dáng gốc (entropy −0,27) // dáng gốc: điềm tĩnh hay quay về, hưng phấn ít về
      u *= Math.exp(5 * (energyOf(n) - 0.5) * Math.max(-0.3, bT.E - bT.calm + 0.6 * (mood.A - mood.A0))); // hệ số 5, phía điềm tĩnh kẹp −0,3 (đợt 5b: 4 không kẹp → JSD 0,297–0,334; 5 không kẹp → entropy master/lao −0,17/−0,21) — tính cách + tâm trạng chọn dáng tĩnh / động
      u *= Math.pow(0.45, bMem.filter((m) => m === n).length);            // phạt lặp (trí nhớ 5)
      u *= 1 + 0.6 * Math.min(1, (now - (seenAt.get(n) ?? now - 120)) / 120); // chán / mới lạ (đợt 5c): dáng lâu chưa diễn (≤ 120 s) ×1…1,6 — giữ entropy cho người điềm tĩnh
      u /= 1 + 0.2 * (NB.use.get(n) || 0);                                // bảng đen: đông người đang đứng kiểu này
      if (now - (NB.last.get(n) ?? -9) < 2) { u *= 0.08; npcBrainStats.syncAvoided++; } // ai vừa chọn kiểu này → tránh cùng khung
      cand.push([n, u]); W += u;
    }
    if (gestures.length) { const gw = (W * 0.14 * (0.4 + 1.2 * bT.E) * (0.6 + 1.2 * mood.A) * (0.8 + 0.4 * mood.P)) / gestures.length; for (const gname of gestures) { let u = gw * Math.pow(0.3, bMem.filter((m) => m === gname).length); if (now - (NB.last.get(gname) ?? -9) < 2) u *= 0.08;
      if (gname === 'taichi') { if (pc.lastD < 6) { npcBrainStats.taichiHeld++; continue; } u = W * 0.1 * bT.calm * (1.2 - mood.A) * Math.pow(0.3, bMem.filter((m) => m === gname).length); } // bài thái cực 10 s (22/12): người điềm tĩnh, lúc vắng khách (> 6 m) — không múa trước mặt người đang tới hỏi
      cand.push([gname, u]); } }
    if (!cand.length) return;
    const temp = 0.75 + 0.35 * (1 - bT.calm);                             // softmax trên log-utility = lấy mẫu ∝ u^(1/T)
    let tot = 0; const w = cand.map(([, u]) => (tot += Math.pow(Math.max(u, 1e-6), 1 / temp)));
    const x = bR() * tot; const pick = cand[w.findIndex((c) => c >= x)][0];
    bMem.push(pick); if (bMem.length > 5) bMem.shift(); NB.last.set(pick, now); npcBrainStats.decisions++;
    if (ONCE.has(pick)) { npcBrainStats.gestures++; if (pick === 'taichi') npcBrainStats.taichi++; fadeTo(pick, 0.3); return; }
    setIdle(pick); fadeTo('idle', 0.6);
  }
  // động tác thêm (<id>.anim.glb): gắn vào CÙNG mixer — rãnh khớp theo tên xương
  afterStart(() => loadAnims(id).then((ga) => {
    if (!ga || gone) return;
    for (const clip of ga.animations) {
      if (!KNOWN.has(clip.name) || actions[clip.name]) continue;
      if (clip.userData?.anim2 && globalThis.__noAnim2) continue; // công tắc đo A/B (scripts/meshy-idle-entropy.mjs) — mặc định tắt
      const a = mixer.clipAction(clip);
      if (ONCE.has(clip.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = false; }
      actions[clip.name] = a;
    }
    const wasWalk = myWalk; pools();
    if (base === 'walk' && current === actions[wasWalk] && myWalk !== wasWalk) fadeTo('walk', 0.4);
  }));
  mixer.addEventListener('finished', (e) => { if (ONCE.has(Object.keys(actions).find((k) => actions[k] === e.action))) fadeTo(base, 0.3); });
  fadeTo('idle', 0);
  // xương cho tư thế ngồi
  const bone = {};
  obj.traverse((o) => { if (o.isBone) bone[o.name] = o; });
  const gearCtrl = attachNpcGear(root, bone, gear, { rigId: id, build });
  // [tỉ lệ tay] armK[L] > 1 = mô hình ĐANG NẠP có bên tay đó kéo dài (đo từ xương) → tư thế tiếp xúc gọi touch(L) ngay sau aim().
  // Rig không trong bảng: armK = null → touch() không làm gì. __armPoseFix = false: tắt để chụp ảnh «chưa sửa» (script đo).
  const armK = armStretch(id, bone);
  const touch = (L, w = 1) => { if (armK && armK[L] > 1 && globalThis.__armPoseFix !== false) reach(obj, bone[`${L}Arm`], bone[`${L}ForeArm`], bone[`${L}Hand`], armK[L], w); };
  let curSeatMode = null;
  const baseX = obj.position.x, baseY = obj.position.y, baseZ = obj.position.z;
  let hipRest = null, footRest = 0.11, side = 1, seated = false, chairOffsetX = 0, chairOffsetY = 0, chairOffsetZ = 0;
  // đo trước cao độ hông / cổ chân ở tư thế đứng gốc ngay sau fadeTo('idle', 0) (tránh đo nhầm khi lần đầu gọi là tư thế ngồi)
  if (bone.Hips && bone.LeftUpLeg) {
    mixer.update(0);
    root.updateMatrixWorld(true);
    root.getWorldPosition(_u);
    root.getWorldQuaternion(_rq);
    _rqInv.copy(_rq).invert();
    bone.Hips.getWorldPosition(_v);
    hipRest = _v.y - _u.y;
    bone.LeftUpLeg.getWorldPosition(_a);
    _a.sub(_v).applyQuaternion(_rqInv);
    side = _a.x >= 0 ? 1 : -1;
    if (bone.LeftFoot && bone.RightFoot) {
      bone.LeftFoot.getWorldPosition(_a);
      bone.RightFoot.getWorldPosition(_b);
      footRest = Math.max(0.06, Math.min(0.16, Math.min(_a.y - _u.y, _b.y - _u.y)));
    } else if (bone.LeftFoot) {
      bone.LeftFoot.getWorldPosition(_a);
      footRest = Math.max(0.06, Math.min(0.16, _a.y - _u.y));
    }
  }
  // rig thiếu xương thì cảnh báo MỘT lần mỗi nhân vật (không im lặng, cũng không spam mỗi khung)
  let rigWarned = false;
  const warnRig = (missing) => { if (rigWarned) return; rigWarned = true; console.warn(`[characters] rig thiếu xương (${missing.join(', ')}) — bỏ qua tư thế ngồi/cầm (id=${id})`); };
  function ensureRestMetrics() {
    if (hipRest != null) return;
    root.getWorldPosition(_u); bone.Hips.getWorldPosition(_v); hipRest = _v.y - _u.y;
    bone.LeftUpLeg.getWorldPosition(_a); _a.sub(_v).applyQuaternion(_rqInv.copy(_rq).invert()); side = _a.x >= 0 ? 1 : -1;
  }
  // Ngồi ghế / băng ghế (Meshy clip 'sit' = Chair_Sit_Idle_M/F, vào tư thế ngay từ khung đầu tiên, giữ nhịp thở & chớp mắt;
  // căn cả 3 trục X/Y/Z về tâm mặt ghế để không lệch ngang sang khe bên, không lùi xuyên tựa lưng/mép đá, giữ giày chạm sàn).
  function chairSit(seatY = 0.45, t = 0) {
    overrideT = 0;
    const sy = Number.isFinite(seatY) ? seatY : 0.45;
    if (!bone.Hips || !bone.LeftUpLeg) { warnRig(['Hips', 'LeftUpLeg'].filter((n) => !bone[n])); return 0; }
    const wasSeated = seated;
    seated = true;
    const curKey = current ? Object.keys(actions).find((k) => actions[k] === current) : null;
    const inOnce = !!(curKey && ONCE.has(curKey));
    if (actions.sit) {
      if (!wasSeated || base !== 'sit' || (!inOnce && current !== actions[resolve('sit')] && current !== actions.sit)) {
        base = 'sit';
        if (!inOnce) {
          fadeTo('sit', 0);
          mixer.update(0);
        }
      }
      // Đo tọa độ cục bộ của hông, khớp đùi, đầu gối & cổ chân tại gốc (baseX, baseY, baseZ) trong khung root
      obj.position.set(baseX, baseY, baseZ);
      root.updateMatrixWorld(true);
      root.getWorldPosition(_u);
      root.getWorldQuaternion(_rq);
      _rqInv.copy(_rq).invert();
      const rootSY = root.scale.y || 1;
      const toLocal = (b, out) => b.getWorldPosition(out).sub(_u).applyQuaternion(_rqInv);

      toLocal(bone.Hips, _v);
      const clipHipX = _v.x, clipHipY = _v.y / rootSY, clipHipZ = _v.z;

      // Xác minh clip 'sit' thực sự gập gối ra trước (+Z) — nếu clip lỗi/đứng thẳng thì rơi về nhánh gập xương thủ công
      let thighFwd = 0.35;
      if (bone.LeftLeg && bone.RightLeg) {
        toLocal(bone.LeftLeg, _a);
        toLocal(bone.RightLeg, _b);
        thighFwd = (_a.z + _b.z) * 0.5 - clipHipZ;
      } else if (bone.LeftLeg) {
        toLocal(bone.LeftLeg, _a);
        thighFwd = _a.z - clipHipZ;
      }
      if (thighFwd < 0.16 && curSit !== 'sit') { npcBrainStats.sitRejected++; curSit = 'sit'; fadeTo('sit', 0); mixer.update(0); return 0; } // kiểu ngồi mới không gập gối đúng → về ngồi gốc
      if (thighFwd >= 0.16) {
        let clipThighY = clipHipY - 0.10;
        if (bone.LeftUpLeg && bone.RightUpLeg) {
          toLocal(bone.LeftUpLeg, _a);
          toLocal(bone.RightUpLeg, _b);
          clipThighY = Math.min(_a.y, _b.y) / rootSY;
        } else if (bone.LeftUpLeg) {
          toLocal(bone.LeftUpLeg, _a);
          clipThighY = _a.y / rootSY;
        }
        let minFootY = footRest;
        if (bone.LeftFoot && bone.RightFoot) {
          toLocal(bone.LeftFoot, _a);
          toLocal(bone.RightFoot, _b);
          minFootY = Math.min(_a.y, _b.y) / rootSY;
        } else if (bone.LeftFoot) {
          toLocal(bone.LeftFoot, _a);
          minFootY = _a.y / rootSY;
        }
        // Căn tâm hông về x = 0 (đúng giữa khe ghế) và z = +0,02 m (mông đặt gọn giữa mặt ghế, lưng tránh tựa lưng gỗ, đầu gối vượt qua mép trước ghế +0,28 m)
        const desX = Math.max(-0.95, Math.min(0.95, -clipHipX));
        const desZ = Math.max(-0.95, Math.min(0.95, 0.02 - clipHipZ));
        // Đặt tâm khớp đùi cao hơn mặt ghế ~6,2 cm → mặt dưới đùi áp phẳng trên mặt đá/gỗ, kẹp theo cổ chân để giày chạm đất gọn
        const targetThighY = sy + 0.062;
        const rawY = targetThighY - clipThighY;
        const floorMin = Math.max(0.05, footRest - 0.03) - minFootY;
        const floorMax = (footRest + 0.03) - minFootY;
        const clampedY = Math.max(floorMin, Math.min(Math.max(floorMin, floorMax), Math.min(0.28, Math.max(-0.28, rawY))));
        if (!wasSeated) {
          chairOffsetX = desX;
          chairOffsetY = clampedY;
          chairOffsetZ = desZ;
        } else {
          chairOffsetX += (desX - chairOffsetX) * 0.45;
          chairOffsetY += (clampedY - chairOffsetY) * 0.45;
          chairOffsetZ += (desZ - chairOffsetZ) * 0.45;
        }
        obj.position.set(baseX + chairOffsetX, baseY + chairOffsetY, baseZ + chairOffsetZ);
        obj.updateMatrixWorld(true);
        return 0;
      }
      if (base !== 'idle' && !inOnce) {
        base = 'idle';
        fadeTo('idle', 0);
        mixer.update(0);
      }
    }
    // Fallback thủ công khi model không có clip 'sit' (hoặc clip lỗi): giữ nhịp thở từ 'idle', gập đùi ra trước & thả cẳng chân chạm sàn
    obj.position.set(baseX, baseY, baseZ);
    root.updateMatrixWorld(true);
    root.getWorldQuaternion(_rq);
    ensureRestMetrics();
    const targetHipY = sy + 0.16;
    obj.position.set(baseX, baseY - (hipRest - targetHipY), baseZ + 0.06);
    obj.updateMatrixWorld(true);
    for (const [L, s] of [['Left', side], ['Right', -side]]) {
      aim(bone[`${L}UpLeg`], bone[`${L}Leg`], _v.set(s * 0.1, -0.05, 0.99), _rq);
      aim(bone[`${L}Leg`], bone[`${L}Foot`], _v.set(0, -0.99, 0.08), _rq);
      aim(bone[`${L}Foot`], bone[`${L}ToeBase`], _v.set(0, -0.15, 0.98), _rq);
    }
    const sR = -side, sL = side;
    const breath = Math.sin(t * 1.6) * 0.02;
    for (const [L, s] of [['Left', sL], ['Right', sR]]) {
      aim(bone[`${L}Arm`], bone[`${L}ForeArm`], _v.set(s * 0.2, -0.82 + breath, 0.46), _rq);
      aim(bone[`${L}ForeArm`], bone[`${L}Hand`], _v.set(s * 0.12, -0.34, 0.93), _rq);
      touch(L); // [tỉ lệ tay] tay đặt lên đùi — tiếp xúc
    }
    return 0;
  }
  // skip(L) (tuỳ chọn, do pose() truyền): bên tay đó đã được P.bones ngắm riêng (tự do) → seat() không kéo nó về điểm cũ
  function seat(mode, t = 0, seatY = null, skip = null) {
    curSeatMode = mode;
    if (mode === 'chair' || mode === 'bench') return chairSit(Number.isFinite(seatY) ? seatY : 0.45, t);
    overrideT = 0;
    if (!bone.Hips || !bone.LeftUpLeg) { warnRig(['Hips', 'LeftUpLeg'].filter((n) => !bone[n])); return 0; }
    root.updateMatrixWorld(true);
    root.getWorldQuaternion(_rq);
    ensureRestMetrics();
    seated = true;
    chairOffsetX = chairOffsetY = chairOffsetZ = 0;
    const hipTarget = Number.isFinite(seatY) ? Math.max(0.14, seatY + 0.13) : SEAT_HIP;
    obj.position.set(baseX, baseY - (hipRest - hipTarget), baseZ);
    obj.updateMatrixWorld(true);
    // chân xếp bằng: đùi chĩa ra trước-ngoài, cẳng chân bắt chéo vào giữa
    for (const [L, s] of [['Left', side], ['Right', -side]]) {
      aim(bone[`${L}UpLeg`], bone[`${L}Leg`], _v.set(s * 0.64, -0.1, 0.76), _rq);
      aim(bone[`${L}Leg`], bone[`${L}Foot`], _v.set(-s * 0.95, -0.04, -0.12), _rq);
      aim(bone[`${L}Foot`], bone[`${L}ToeBase`], _v.set(-s * 0.3, -0.2, 0.9), _rq);
    }
    // tay: «tea» — tay phải cầm chén, thỉnh thoảng nâng lên nhấp; tay trái đặt lên gối
    //      «write» — hai tay đặt trên án, tay phải đưa bút; «calm» — hai tay đặt lên gối
    const sR = -side, sL = side;
    let sip = 0;
    if (mode === 'tea') {
      const ph = (t % 7.5) / 7.5; // mỗi 7,5 s nhấp một ngụm: nâng 0,55→0,66, giữ, hạ 0,8→0,9
      sip = ph < 0.55 ? 0 : ph < 0.66 ? ease((ph - 0.55) / 0.11) : ph < 0.8 ? 1 : ph < 0.9 ? 1 - ease((ph - 0.8) / 0.1) : 0;
      aim(bone.RightArm, bone.RightForeArm, lerpDir(_v, [sR * 0.2, -0.8, 0.56], [sR * 0.26, -0.1, 0.96], sip), _rq);
      aim(bone.RightForeArm, bone.RightHand, lerpDir(_v, [-sR * 0.42, 0.5, 0.76], [-sR * 0.38, 0.9, -0.2], sip), _rq);
      if (!skip || !skip('Right')) touch('Right'); // [tỉ lệ tay] chén trước lòng → tới miệng — tiếp xúc cả quỹ đạo
      aim(bone.LeftArm, bone.LeftForeArm, _v.set(sL * 0.22, -0.9, 0.32), _rq);
      aim(bone.LeftForeArm, bone.LeftHand, _v.set(sL * 0.3, -0.38, 0.88), _rq);
      if (!skip || !skip('Left')) touch('Left');  // [tỉ lệ tay] tay trái trên gối — tiếp xúc
    } else if (mode === 'write') {
      const w = Math.sin(t * 2.4) * 0.08;
      aim(bone.RightArm, bone.RightForeArm, _v.set(sR * 0.2, -0.62, 0.72), _rq);
      aim(bone.RightForeArm, bone.RightHand, _v.set(-sR * (0.3 + w), -0.38, 0.9), _rq);
      aim(bone.LeftArm, bone.LeftForeArm, _v.set(sL * 0.24, -0.64, 0.7), _rq);
      aim(bone.LeftForeArm, bone.LeftHand, _v.set(-sL * 0.42, -0.36, 0.84), _rq);
      if (!skip || !skip('Right')) touch('Right'); // [tỉ lệ tay] hai tay đặt trên án — tiếp xúc
      if (!skip || !skip('Left')) touch('Left');
    } else {
      for (const [L, s] of [['Left', sL], ['Right', sR]]) {
        aim(bone[`${L}Arm`], bone[`${L}ForeArm`], _v.set(s * 0.22, -0.9, 0.3), _rq);
        aim(bone[`${L}ForeArm`], bone[`${L}Hand`], _v.set(s * 0.3, -0.36, 0.88), _rq);
        if (!skip || !skip(L)) touch(L);           // [tỉ lệ tay] hai tay đặt lên gối — tiếp xúc
      }
    }
    return sip;
  }
  // --- bậc gần: tải muộn, gắn vào bộ xương của bậc xa ---
  let near = null, nearState = tiered ? 'none' : 'ready', showNear = !tiered, gone = false;
  // chớp mắt: 2,5–6,5 s / lần, 15 % chớp đôi; khép 70 ms · giữ 40 ms · mở 150 ms (chỉ khi lưới gần đang hiện)
  const uB = (EYES_RAW[id] || EYES3D[id]) && tiered ? { value: 0 } : null;
  let blinkT = Math.random() * 3, blinkAt = 1 + Math.random() * 4;
  let blinkFix = null;
  function blink(dt) {
    if (!uB) return;
    if (blinkFix != null) { uB.value = blinkFix; return; }
    if (!showNear) { uB.value = 0; return; }
    const p = (blinkT += dt) - blinkAt;
    if (p < 0) { uB.value = 0; return; }
    uB.value = p < 0.07 ? p / 0.07 : p < 0.11 ? 1 : p < 0.26 ? 1 - (p - 0.11) / 0.15 : 0;
    if (p >= 0.26) { blinkT = 0; blinkAt = Math.random() < 0.15 ? 0.12 : 2.5 + Math.random() * 4; }
  }
  function loadNear() {
    nearState = 'loading';
    loadModel(id).then(async (gn) => {
      if (!gn || gone) { nearState = 'none'; return; }
      const byName = {}; obj.traverse((o) => { if (o.isBone) byName[o.name] = o; });
      const list = [];
      gn.scene.traverse((src) => {
        if (!src.isSkinnedMesh) return;
        const bones = src.skeleton.bones.map((b) => byName[b.name]);
        if (bones.some((b) => !b)) return;
        const parent = (src.parent?.name && obj.getObjectByName(src.parent.name)) || skinned[0]?.parent || obj;
        const wrap = (mm) => { const sm = charMaterial(mm, id, tint); if (!uB) return sm; const im = instMat(sm, uB); owned.push(im); return im; };
        const mats = Array.isArray(src.material) ? src.material.map(wrap) : wrap(src.material);
        const m = new THREE.SkinnedMesh(src.geometry, mats);
        m.position.copy(src.position); m.quaternion.copy(src.quaternion); m.scale.copy(src.scale);
        m.bind(new THREE.Skeleton(bones, src.skeleton.boneInverses), src.bindMatrix);
        if (src.morphTargetDictionary) m.morphTargetDictionary = src.morphTargetDictionary; // [facegen] three r170 gắn TÊN morph lên MESH (extras.targetNames), không phải geometry → lưới gần dựng mới phải chép lại
        srcMat.set(m, src.material);
        m.castShadow = true; m.receiveShadow = true;
        const b = fit.spheres?.[0]; if (b) { m.boundingSphere = b.clone(); m.frustumCulled = true; } else m.frustumCulled = false;
        if (ROBE[id]) { m.userData.geo0 = m.geometry; m.userData.geo1 = robeGeo(id, m); robeNow = null; }
        m.visible = false; parent.add(m); list.push(m);
      });
      if (!list.length) { nearState = 'none'; console.warn(`[characters] lưới gần ${id} không khớp xương bậc xa — giữ bậc xa`); return; }
      await warmObject(root).catch(() => {}); // biên dịch shader lưới gần trước khi hiện (không khựng lúc đổi bậc)
      if (gone) return;
      near = list; nearState = 'ready'; upgradeHd(id, near, tint, uB, owned);
    }).catch(() => { nearState = 'none'; });
  }
  function tier(d) {
    if (!tiered) return;
    if (nearState === 'none' && (d < NEAR_LOAD || globalThis.__charLod === false)) loadNear();
    if (nearState !== 'ready') return;
    if (globalThis.__charLod === false) d = 0; // đo so sánh (scripts/perf-nhanvat.mjs): ép bậc gần mọi khoảng cách
    const want = showNear ? d < NEAR_OUT : d < NEAR_IN;
    if (want === showNear) return;
    showNear = want;
    if (faceP) applyFace(root, faceP, id); // [facegen] hai bậc cùng influences TRƯỚC khi đổi lưới hiện — mặt không «nhảy» khi đổi LOD
    for (const m of near) m.visible = want;
    for (const m of skinned) m.visible = !want;
  }
  function unseat() { curSeatMode = null; curSit = 'sit'; sitT = 0; nextSit = 0; desk = null; deskTop = null; deskPitch = 0; deskRoll = 0; if (seated) { seated = false; chairOffsetX = chairOffsetY = chairOffsetZ = 0; obj.position.set(baseX, baseY, baseZ); } }
  // cầm đồ (quạt, phất trần, la bàn…) khi đứng: tay phải đưa lên trước ngực
  function hold(t = 0) {
    overrideT = 0;
    if (!bone.RightArm || !bone.Hips) { warnRig(['RightArm', 'Hips'].filter((n) => !bone[n])); return; }
    root.updateMatrixWorld(true);
    root.getWorldQuaternion(_rq);
    if (hipRest == null) {
      root.getWorldPosition(_u); bone.Hips.getWorldPosition(_v); hipRest = _v.y - _u.y;
      bone.LeftUpLeg.getWorldPosition(_a); _a.sub(_v).applyQuaternion(_rq.clone().invert()); side = _a.x >= 0 ? 1 : -1;
    }
    const sR = -side, sway = Math.sin(t * 1.3) * 0.05;
    aim(bone.RightArm, bone.RightForeArm, _v.set(sR * 0.22, -0.82, 0.42), _rq);
    aim(bone.RightForeArm, bone.RightHand, _v.set(-sR * (0.3 + sway), 0.5, 0.8), _rq);
    touch('Right'); // [tỉ lệ tay] tay giữ đồ trước ngực — vị trí theo thân: tiếp xúc
  }
  // tư thế bay độc bản (P15 — flight-poses.js): ngồi xếp bằng nếu cần, nghiêng thân, ngắm từng xương theo bảng
  // [tỉ lệ tay] P.contact (tuỳ chọn) = tay TIẾP XÚC của thế: true | 'Right' | ['Right','Left'] | { Right, Left } (0..1, bộ nội suy
  // va chạm trả) — chỉ tay đó được kéo về điểm của rig gốc; tay có mục trong P.bones mà không được đánh dấu = tự do.
  function pose(P, t = 0) {
    overrideT = 0;
    if (!P || !bone.Hips) return;
    root.updateMatrixWorld(true); root.getWorldQuaternion(_rq);
    if (hipRest == null) {
      root.getWorldPosition(_u); bone.Hips.getWorldPosition(_v); hipRest = _v.y - _u.y;
      bone.LeftUpLeg.getWorldPosition(_a); _a.sub(_v).applyQuaternion(_rq.clone().invert()); side = _a.x >= 0 ? 1 : -1;
    }
    const ov = armK ? { Left: false, Right: false } : null;        // bên tay đã được P.bones ngắm riêng (rig có tay kéo dài mới cần biết)
    if (ov) for (const [b] of P.bones) { if (b === 'LeftArm' || b === 'LeftForeArm') ov.Left = true; else if (b === 'RightArm' || b === 'RightForeArm') ov.Right = true; }
    if (P.seat) seat(P.seat, t, null, ov ? (L) => ov[L] || ctW(P.contact, L) > 0 : null); else unseat();
    const spine = bone.Spine02 || bone.Spine01 || bone.Spine;
    if (P.lean && spine && bone.neck) aim(spine, bone.neck, _v.set(0, Math.cos(P.lean), Math.sin(P.lean)), _rq);
    for (const [b, c, v] of P.bones) { const s = b.startsWith('Left') ? side : -side; aim(bone[b], bone[c], _v.set(v[0] * s, v[1], v[2]), _rq); }
    if (ov && P.contact) for (const L of ['Right', 'Left']) { const w = ctW(P.contact, L); if (w > 0) touch(L, w); }
  }
  // [facegen] đổi mặt nhân vật ĐANG SỐNG (main.js › applyIncarnation: đầu thai đổi lá số): morph + sắc da. Da = tạo lại vật
  // liệu qua charMaterial với tint mới (cùng cache MATS → không compile thêm program); ảnh 2048 (nếu đang bật) mặc lại theo tint mới.
  const skinNow = () => (Number.isFinite(tint?.skinShift) ? +Math.max(-0.1, Math.min(0.1, tint.skinShift)).toFixed(2) : 0);
  let skinCur = skinNow();
  function setFace(p) {
    faceP = (p && p.morphs) ? p : null;
    tint = (faceP && skin0 == null && Number.isFinite(faceP.skinShift)) ? { ...tint0, skinShift: faceP.skinShift } : tint0;
    if (skinNow() !== skinCur) {
      skinCur = skinNow();
      for (const o of skinned) { const s = srcMat.get(o); if (s) o.material = Array.isArray(s) ? s.map((mm) => charMaterial(mm, id, tint)) : charMaterial(s, id, tint); }
      if (near) for (const m of near) {
        const s = srcMat.get(m); if (!s) continue;
        for (const x of [].concat(m.material)) { const k = owned.indexOf(x); if (k >= 0) { owned.splice(k, 1); x.dispose(); } }
        const im = [].concat(s).map((mm) => { const sm = charMaterial(mm, id, tint); if (!uB) return sm; const x = instMat(sm, uB); owned.push(x); return x; });
        m.material = Array.isArray(s) ? im : im[0];
      }
      if (hdOn) { if (!tiered || near) upgradeHd(id, tiered ? near : skinned, tint, uB, owned); }
      else for (const q of hdQueue) if (q[1] === skinned || q[1] === near) q[2] = tint; // chưa bật ảnh 2048: mục đang chờ lấy tint mới
    }
    if (faceP) applyFace(root, faceP, id);
    return faceP;
  }
  await warmObject(root); // shader + texture sẵn trước khi nhân vật hiện ra
  const ch = {
    seat, chairSit, unseat, hold, pose,
    setFace, face: () => faceP, // [facegen] đổi / đọc bộ tham số mặt — callers không với vào mesh
    hand: (right = true) => bone[right ? 'RightHand' : 'LeftHand'] || null,
    bone: (name) => bone[name] || null,
    id, obj: root, actions,
    // trạng thái nền (idle/walk/run/sit) — ngồi ghế vào tư thế ngay không trễ; động tác một lần (bow/wave) chen vào rồi trả về nền
    setBase(name) { if (name !== base) { base = name; if (!current || !ONCE.has(Object.keys(actions).find((k) => actions[k] === current))) fadeTo(name, name === 'sit' ? 0 : 0.22); } },
    play(name) { if (actions[name]) fadeTo(name, 0.15); },
    // hoạt ảnh thưa dần theo khoảng cách tới camera (> 18 m: nửa nhịp, > 35 m: 1/4 nhịp) — dồn dt, không chậm đi
    update(dt) {
      acc += dt; tickN++;
      root.getWorldPosition(_wp);
      const d = VIEWER.distanceTo(_wp), every = d > 35 ? 4 : d > 18 ? 2 : 1;
      tier(d); blink(dt); gearCtrl.update(d, seated, curSeatMode);
      if (ROBE[id]) { robeSwap(); if (CORR[id]) robeCorrTick(); } // trước nhịp thưa: nhân vật xa (1/4 nhịp) cũng đổi bản ngay khi ngồi / đứng
      if (tickN % every !== 0) return;
      perceive(acc, d);
      vary(acc);
      mixer.update(acc); acc = 0;
      if (seated && current && current === actions.deskdoze) fitDesk();
    },
    has: (name) => !!actions[name],
    // dọn GPU theo instance: dừng mixer + hủy material đã clone ở trên.
    // (geometry dùng chung với GLB trong cache assets.js — cache sở hữu, KHÔNG hủy.)
    lodState: () => ({ tiered, near: showNear, nearState }),
    sitStyle: (n) => { if (n && (n === 'sit' || actions[n])) { curSit = n; sitT = 0; nextSit = 1e9; if (base === 'sit') fadeTo('sit', 0); } return curSit; }, // ảnh kiểm (scripts/meshy-sit-check.mjs)
    mood: () => ({ P: +mood.P.toFixed(3), A: +mood.A.toFixed(3), E: +bT.E.toFixed(2), calm: +bT.calm.toFixed(2) }),
    clipNow: () => { const n = Object.keys(actions).find((k) => actions[k] === current); return n ? [n, current.time] : null; },
    blinkState: () => (uB ? uB.value : null),
    _blinkSet: (v) => { blinkFix = v; }, // ảnh kiểm (scripts/nhanvat-blink.mjs)
    dispose() {
      gone = true; NB.use.set(curIdle, Math.max(0, (NB.use.get(curIdle) || 1) - 1));
      gearCtrl.dispose();
      mixer.stopAllAction();
      mixer.uncacheRoot(mixer.getRoot());
      for (const m of owned) m.dispose();
      owned.length = 0;
    },
  };
  if (player) setPlayerCharacter(ch, seenVer); // [facegen] nhân vật người chơi: applyIncarnation (đầu thai) tìm lại được để sinh lại mặt
  ganNguoi(ch, { tint, player }); // [quang học] đầu, mặt, tóc dựng bằng mã (quanghoc/nguoi.js)
  return ch;
}
