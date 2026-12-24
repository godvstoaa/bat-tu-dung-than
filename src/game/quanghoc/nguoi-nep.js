// ============================================================================
//  QUANG HỌC › NẾP VẢI: mặc cho áo của 22 mô hình bộ nếp đã mô phỏng sẵn (docs/QUANG-HOC-MANIFEST.md §11.13).
//  Tệp nep/<mô hình>.webp do scripts/quanghoc-nep.mjs nướng một lần (vải mô phỏng kiểu PBD trên chính lưới áo, dáng đứng thật); ở đây chỉ nạp và gắn.
//   · Ảnh pháp tuyến gốc (1024, bản HD 2048) được thay NGAY lúc lưới vừa nạp, trước lần vẽ đầu; ảnh độ nhám bản HD cũng bỏ, dùng tiếp bản 1024. Một mô hình ở gần: 64 MB ảnh trên card → 32 MB.
//   · Ảnh nếp chưa giải xong thì mang tạm ảnh phẳng 1 × 1: vẫn là vật liệu CÓ ảnh pháp tuyến nên không phải biên dịch lại; giải xong đổi ảnh, nếp hiện dần trong 0,7 giây.
//   · Lưới xa của 14 mô hình trải UV y như lưới gần → dùng cùng bộ nếp cỡ 512, lại gần không nhảy hình. Tám mô hình đời đầu có lưới xa rách UV hoặc không có UV → nếp của lưới gần mờ dần từ 9,5 tới 14,5 m, đúng lúc đổi lưới (15 m) thì đã phẳng.
//   · Độ nhám: ảnh gốc cho vải 0,45–0,72, dưới nắng loá như nhựa → nhân lên theo từng bộ áo, chỉ ở chỗ mang nhãn vải.
//  Uniform qhNv (vec4, mỗi vật liệu một đối tượng, chung véc-tơ theo mô hình): x độ rõ nếp 0…1 · y hệ số độ nhám · z 1 = mờ dần theo khoảng cách · w 1 = ảnh pháp tuyến là ảnh nếp.
//  Tắt: ?qhoff=nep. Đếm: qh.report().nguoi.nep
// ============================================================================
import * as THREE from 'three';
import { gocCua } from './nguoi-cat.js';
import { luoiRach } from './nguoi-xa.js';
import { lamDang } from './nguoi-phap.js';

let TEP = {}; try { TEP = import.meta.glob('./nep/*.webp', { query: '?url', import: 'default', eager: true }); } catch (e) { /* chạy trong Node (bài kiểm) */ }
export const tepNep = (id) => TEP[`./nep/${id}.webp`];

/** Hệ số nhân độ nhám của vải = độ nhám đích / trung vị đo trên ảnh gốc của bộ áo đó (chỉ mô hình có ảnh độ nhám). Đích: lụa 0,70–0,74 · bông 0,80–0,86 · đay, vải thô 0,88–0,90 · giáp lính 0,50 */
export const NHAM = { npc_merchant: 1.23, npc_phunhan: 1.15, hero_f: 1.3, npc_quan: 1.15, npc_thay: 1.2, npc_villager: 1.18, npc_daosi: 1.24, npc_thusinh: 1.28, npc_lang: 1.19, npc_hautra: 1.32, npc_be: 1.17, npc_begai: 1.31, npc_thuong: 1.31, npc_phu: 1.38, npc_dan: 1.43, npc_ngu: 1.22, npc_linh: 1.12, master: 1.35 };

export const nepStats = { bat: 0, gan: 0, xa: 0, phang: 0, themPhap: 0, anh: 0, giai: 0, ms: 0, msMax: 0, loi: 0, boCu: 0, nham1k: 0, mb: 0, cho: 0 };

let phang = null; // ảnh 1 × 1: pháp tuyến thẳng, nếp hở hết
const KHONG = new THREE.Vector4(0, 0, 0, 0); // Vector4() của three mặc định w = 1
const anhPhang = () => { if (!phang) { phang = new THREE.DataTexture(new Uint8Array([128, 128, 160, 0]), 1, 1, THREE.RGBAFormat); phang.name = 'qh-nep-phang'; phang.needsUpdate = true; } return phang; };

/** tier: 1 thấp, điện thoại (một cỡ 512 cho cả gần lẫn xa) · 2 vừa · 3 cao (gần 1024) */
export function taoNep({ tier = 3, tep = tepNep } = {}) {
  const XA = 512, GAN = tier >= 2 ? 1024 : 512, st = nepStats; st.bat = 1;
  const kho = new Map(), da = new WeakMap(), laXa = new WeakSet(), xaLanh = new Map(), nhamRieng = new Map(), boDi = new Map(), hien = new Set(), nhamGan = new Map(); // `mô hình#cỡ` → ảnh · lưới → vật liệu đã gắn · lưới xa · mô hình có lưới xa mang nếp không · … · mô hình → ảnh độ nhám 1024 của lưới gần
  let tho = null, thoHong = false, dangLam = null, tick = 0, t0 = 0, nghi = 0, soViec = 0; const hang = [], viec = new Map(); // viec: số → [việc, hàm nhận] đang nhờ thợ (nguoi-dang.js)
  const lamLay = ([tin, f]) => { let o; try { o = lamDang(tin); } catch (x) { o = { loi: String(x?.message || x) }; } f(o); };
  function moTho() {
    if (!tho && !thoHong) try {
      tho = new Worker(new URL('./nguoi-nep-tho.js', import.meta.url), { type: 'module' }); tho.onmessage = (m) => { const d = m.data; if (!d.dang) { xong(d); return; } const v = viec.get(d.dang); viec.delete(d.dang); v?.[1](d); };
      tho.onerror = (x) => { console.warn('[quanghoc] Worker giải ảnh nếp không chạy, làm ở luồng chính:', x?.message); thoHong = true; tho?.terminate(); tho = null; if (dangLam) { hang.unshift(dangLam); dangLam = null; } const l = [...viec.values()]; viec.clear(); l.forEach(lamLay); };
    } catch (x) { thoHong = true; }
    return tho;
  }

  const lay = (id, co) => { const k = `${id}#${co}`; let e = kho.get(k); if (!e) kho.set(k, e = { k, id, co, vec: new THREE.Vector4(0, NHAM[id] || 1, co > XA || GAN === XA ? (xaLanh.get(id) === false ? 1 : 0) : 0, 1), tex: null, cho: new Set(), xin: 0 }); return e; };
  const chiNham = (id) => { let v = nhamRieng.get(id); if (!v) nhamRieng.set(id, v = new THREE.Vector4(0, NHAM[id] || 1, 0, 0)); return v; };
  const o4 = (v) => { let o = v.userData.qhNv; if (!o?.value?.isVector4) o = v.userData.qhNv = { value: KHONG }; return o; }; // chương trình đã biên dịch giữ đúng đối tượng này: chỉ đổi value

  // ----- xưởng giải ảnh: từng tệp một, lưới gần trước
  function xin(e) { if (e.xin) return; e.xin = 1; if (e.co > XA) hang.unshift(e); else hang.push(e); st.cho = hang.length; }
  function xong(o) {
    dangLam = null; const e = kho.get(o.k); if (!e) return; if (o.loi) { st.loi++; e.cho.clear(); console.warn('[quanghoc] ảnh nếp vải:', o.k, o.loi); return; }
    const t = new THREE.DataTexture(o.data, o.co, o.co, THREE.RGBAFormat); t.name = `qh-nep-${o.k}`; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = tier >= 2 ? 4 : 2; t.needsUpdate = true;
    t.onUpdate = () => { t.source.data = null; t.onUpdate = null; }; // đã nằm trên card: trả lại 1–4 MB bộ nhớ chính. Mất ngữ cảnh đồ hoạ thì game tự tải lại trang (render3d.js)
    e.tex = t; for (const v of e.cho) v.normalMap = t; e.cho.clear(); hien.add(e); st.anh++; st.giai++; st.ms += o.ms; st.msMax = Math.max(st.msMax, o.ms); st.mb += o.co * o.co * 4 * 1.3333 / 1048576;
  }
  function giao() {
    if (dangLam) return; const i = hang.findIndex((e) => e.co > XA || GAN === XA || tick > 90 && performance.now() - t0 > 5000); /* lưới xa đợi mở màn xong mới tải */ if (i < 0) { if (tho && !viec.size && ++nghi > 1200) { tho.terminate(); tho = null; } return; }
    nghi = 0; const e = dangLam = hang.splice(i, 1)[0], tin = { k: e.k, url: new URL(tep(e.id), document.baseURI).href, co: e.co }; st.cho = hang.length;
    if (moTho()) tho.postMessage(tin); else import('./nguoi-nep-tho.js').then((m) => m.giai(tin)).then(xong, (x) => xong({ k: e.k, loi: String(x?.message || x) }));
  }

  return {
    /** Lưới này đã thay vật liệu kể từ lần gắn trước (nhuộm áo khác, ảnh 2048 vừa về)? */
    cu: (m) => da.get(m) !== m.material,
    /** Gắn nếp cho mọi vật liệu của một lưới thân. xa: lưới bậc xa (có sẵn lúc nhân vật vừa tạo). Gọi lại bao nhiêu lần cũng được. */
    vao(id, m, xa = laXa.has(m)) {
      da.set(m, m.material); if (xa) laXa.add(m); const g = gocCua(m.geometry) || m.geometry, lanh = !!tep(id) && !!g.attributes.uv && !luoiRach(g); if (xa && !xaLanh.has(id)) { xaLanh.set(id, lanh); for (const e of kho.values()) if (e.id === id && !lanh) e.vec.z = 1; }
      for (const v of [].concat(m.material)) {
        if (!v?.isMeshStandardMaterial) continue; const o = o4(v), rn = v.roughnessMap, rr = rn?.image?.width || 0; if (!xa && rr) { const c = nhamGan.get(id); if (!c) { if (rr <= 1024) nhamGan.set(id, rn); } else if (rn !== c && rr > 1024) { v.roughnessMap = c; boDi.set(rn, tick); st.nham1k++; } } /* bản HD: độ nhám 2048 không cho thêm nét nào thấy được → dùng tiếp bản 1024 đã nằm trên card (−21 MB một mô hình) */
        if (!lanh) { o.value = v.roughnessMap ? chiNham(id) : KHONG; st.phang++; continue; }
        const e = lay(id, xa ? XA : GAN), n = v.normalMap; o.value = e.vec; if (n && (n === e.tex || (n === phang && e.cho.has(v)))) continue;
        v.normalMap = e.tex || anhPhang(); if (!n) { v.normalScale.set(1, g.attributes.tangent ? 1 : -1); v.needsUpdate = true; st.themPhap++; } else if (n !== phang) boDi.set(n, tick); /* không có tangent: hệ trục theo đạo hàm UV, trục dọc lật như GLTFLoader vẫn làm */
        if (!e.tex) { e.cho.add(v); xin(e); } if (xa) st.xa++; else st.gan++;
      }
    },
    khung(dt) {
      if (!tick++) t0 = performance.now(); giao(); for (const e of hien) { e.vec.x = Math.min(1, e.vec.x + Math.min(dt, 0.1) / 0.7); if (e.vec.x >= 1) hien.delete(e); }
      if (tick % 97 === 0) for (const [t, k] of boDi) if (tick - k > 480) { t.dispose(); boDi.delete(t); st.boCu++; } // ảnh pháp tuyến gốc không ai dùng nữa: trả bộ nhớ đồ hoạ (ai còn dùng thì three tự nạp lại)
    },
    /** Nhờ thợ tính độ đổi trọng số xương (nguoi-dang.js); thợ hỏng thì làm ngay tại đây */
    nho(tin, f) { const v = [tin, f]; if (!moTho()) { lamLay(v); return; } nghi = 0; viec.set(++soViec, v); tho.postMessage({ dang: soViec, ...tin }); },
    kho, dispose() { tho?.terminate(); tho = null; for (const e of kho.values()) e.tex?.dispose(); },
  };
}
