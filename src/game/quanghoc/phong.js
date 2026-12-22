// ============================================================================
//  QUANG HỌC › CĂN PHÒNG — nắng và trăng xiên qua cửa sổ song gỗ
//
//  Mọi phòng (8.608 tiệm, nhà, miếu + 10 điện) nằm ngoài bản đồ, trần kín: trước đây ngày và đêm y hệt nhau, cửa sổ là tấm trắng phẳng.
//  Nay, khi người chơi bước vào phòng:
//    1. dò các ô cửa sổ hai vách bên (đều nhau, cùng cao) → 3 vec4 trong qhU;
//    2. đèn hướng của three xoay về phía cửa (giữ đúng phía đông / tây của mặt trời thật, hạ cao độ để vệt nắng vào sâu);
//    3. vỏ phòng thôi đổ bóng, còn mặt nạ cửa sổ tính bằng GIẢI TÍCH (trongnha.js › cuaSo): tia từ điểm đang vẽ về mặt trời cắt mặt
//       phẳng cửa ở ô trống hay ở song gỗ, nhoè dần theo cự ly như nửa bóng thật. Bóng người và đồ đạc vẫn lấy từ bản đồ bóng;
//    4. cùng mặt nạ ấy dùng cho bụi trong không khí (screen.js) nên luồng sáng khớp vệt nắng trên sàn;
//    5. trời hắt qua mỗi ô cửa (lạnh) và nắng dội từ sàn (ấm) thành hai nhóm đèn giả trong trường đèn (field.js).
// ============================================================================
import * as THREE from 'three';
import { I, setU } from './chunks.js';

const KIND = { f3e7c8: 0, '3a4f7a': 3 }; // màu gốc → kiểu song (3: tam giao lục uyển của điện lớn)
export const phongStats = { room: null, cua: 0, vo: 0, lan: 0, doi: 0 };
let villaMat = null; // bốn sảnh biệt phủ: «ô cửa sổ» cũ là tấm gỗ trần → thay bằng cửa song
const songMat = () => villaMat ||= new THREE.MeshStandardMaterial({ color: '#f3e7c8', emissive: '#ffcf8a', emissiveIntensity: 0.25, roughness: 0.9, name: 'qh-song' });
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

export function createPhong({ scene, sun }) {
  const dir = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), bx = new THREE.Box3(), cam = sun.shadow.camera, keep = { l: cam.left, r: cam.right, t: cam.top, b: cam.bottom };
  let room = null, info = null, tries = 0, wait = 0, tight = false; const lamps = [];
  const fit = (h) => { cam.left = h ? -h : keep.l; cam.right = h || keep.r; cam.top = h || keep.t; cam.bottom = h ? -h : keep.b; cam.updateProjectionMatrix(); tight = !!h; };
  /** Dò cửa và vỏ phòng; model nạp trễ nên gọi lại vài lần. */
  function scan(key) {
    const g = scene.getObjectByName(`room:${key}`) || scene.getObjectByName(`room-${key}`); phongStats.lan++; if (!g) return null;
    g.updateMatrixWorld(true); const cx = g.position.x, side = [[], []]; let kind = 0, yc = 0, hw = 0.9, hh = 0.75;
    g.traverse((m) => {
      if (!m.isMesh || m.isInstancedMesh) return; const p = m.geometry.parameters;
      if (p && p.width === 0.1 && p.height === 2.4 && p.depth === 2 && m.material !== villaMat) { m.material = songMat(); phongStats.doi++; }
      const k = m.material?.color && !m.material.map ? KIND[m.material.color.getHexString()] : undefined; if (k === undefined || !p || !(p.width <= 0.12)) return;
      v.setFromMatrixPosition(m.matrixWorld); m.castShadow = false; kind = k; yc = v.y; hw = p.depth / 2; hh = p.height / 2; side[v.x > cx ? 1 : 0].push([v.x, v.z]);
    });
    if (!side[0].length || !side[1].length) return { n: 0, g };
    const zs = side[1].map((a) => a[1]).sort((a, b) => a - b), xl = side[0][0][0], xr = side[1][0][0], dz = zs.length > 1 ? Math.min(...zs.slice(1).map((z, i) => z - zs[i]).filter((d) => d > 0.5)) : 50;
    // vỏ phòng: vật mỏng, dài, nằm đúng mặt phẳng có cửa thì thôi đổ bóng (nếu không cả phòng tối đen)
    g.traverse((m) => {
      if (!m.isMesh || !m.castShadow || m.isSkinnedMesh) return; const G = m.geometry; if (!G.boundingBox) G.computeBoundingBox(); bx.copy(G.boundingBox).applyMatrix4(m.matrixWorld);
      const cz = bx.max.z - bx.min.z, near = Math.min(Math.abs(bx.min.x - xl), Math.abs(bx.max.x - xl), Math.abs(bx.min.x - xr), Math.abs(bx.max.x - xr)) < 0.9;
      if ((near && cz > 2.4 && bx.max.y > yc - hh) || bx.min.y > yc + hh - 0.1) { m.castShadow = false; phongStats.vo++; }
    });
    if (kind === 3) { yc += 0.44; hw = 1.2; hh = 1.06; } else kind = hash(key) % 3; // ba kiểu song cho tiệm / nhà / miếu
    phongStats.cua = zs.length * 2;
    return { g, n: zs.length, xl, xr, z0: zs[0], dz, yc, hw, hh, kind, R: Math.min(26, Math.max(9, Math.hypot(xr - xl, zs[zs.length - 1] - zs[0] + 6) / 2 + 1)) };
  }
  /** Nguồn sáng phụ: trời hắt qua ô cửa + nắng dội từ sàn. c: màu tuyến tính đã chia cho hệ số trường đèn. */
  function fill(o, floor, sky, warm) {
    lamps.length = 0; if (!o?.n) return lamps; const s = dir.x > 0 ? 1 : 0, xs = s ? o.xr : o.xl, t = (o.yc - floor) / dir.y;
    for (let k = 0; k < o.n; k++) {
      const z = o.z0 + k * o.dz; for (const x of [o.xl + 0.5, o.xr - 0.5]) lamps.push([x, z, o.yc - floor, ...sky]);
      if (warm[0] > 0.004) lamps.push([THREE.MathUtils.clamp(xs - dir.x * t, o.xl + 1, o.xr - 1), z - dir.z * t, 0.4, ...warm]);
    }
    return lamps;
  }
  return {
    stats: phongStats, dir,
    /** mỗi khung khi ở trong nhà. light: hướng thật của mặt trời / trăng; trả { dir, k, info } hoặc null nếu phòng không có cửa sổ */
    update({ key, light, dt, floor }) {
      if (key !== room) { room = key; info = null; tries = 0; wait = 0; phongStats.room = key; phongStats.cua = phongStats.vo = 0; setU(I.winS, 0, 1, 0, 0); if (tight) fit(0); }
      if (!key) return null;
      if (tries < 6 && (wait -= dt) <= 0) { tries++; wait = tries < 3 ? 0.4 : 1.5; const n = scan(key); if (n) { const first = !info; info = n; if (n.n && first) fit(n.R); } }
      if (!info?.n) return null;
      const sx = light.x >= 0 ? 1 : -1, el = THREE.MathUtils.clamp(Math.asin(Math.min(1, Math.max(0, light.y))), info.kind === 3 ? 0.62 : 0.44, info.kind === 3 ? 0.80 : 0.66), az = THREE.MathUtils.clamp(Math.atan2(light.z, Math.abs(light.x)), -0.5, 0.5);
      dir.set(sx * Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
      const k = THREE.MathUtils.smoothstep(Math.abs(light.x), 0.02, 0.14); // giữa trưa nắng đổi phía: tắt dần rồi sáng lại bên kia
      setU(I.win, info.xl, info.xr, info.z0, info.dz); setU(I.win2, info.n + 32 * info.kind, info.yc, info.hw, info.hh); setU(I.winS, dir.x, dir.y, dir.z, k);
      return { dir, k, info, fill: (sky, warm) => fill(info, floor, sky, warm) };
    },
    leave() { if (room === null && !tight) return; room = null; info = null; phongStats.room = null; setU(I.winS, 0, 1, 0, 0); if (tight) fit(0); },
  };
}
