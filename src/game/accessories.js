// ============================================================================
//  PHỤ KIỆN 3D (Tàng Y Các — cosmetics.js): mũ/trâm, sau lưng, cầm tay, ngự vật bay.
//  Dựng thủ công (không tốn credit Meshy). Phụ kiện KHÔNG gắn con vào xương (rig Meshy có tỉ lệ 0,01
//  và trục lạ) mà bám theo vị trí thế giới của xương mỗi khung hình, hướng theo hướng nhân vật:
//    đầu → xương Head · lưng → Spine02 · tay → RightHand.
//  createOutfit(scene) → { set(equipped), update(ch, heading, t, { night }), group }
//  buildMount(id) → Group (ngự vật dưới chân khi bay; effects.js dùng)
// ============================================================================
import * as THREE from 'three';
import { t as tCore, registerCanvasRedraw } from './i18n.js';
import * as TX from './textures.js';

const std = (o) => new THREE.MeshStandardMaterial(o);
const M = {};
function mats() {
  if (M.ok) return M;
  Object.assign(M, {
    gold: std({ color: '#e0b24a', metalness: 0.85, roughness: 0.28 }),
    silver: std({ color: '#dfe4ea', metalness: 0.9, roughness: 0.22 }),
    jade: std({ color: '#5fbf9a', roughness: 0.18, metalness: 0.1, emissive: '#1d5a44', emissiveIntensity: 0.25 }),
    blueJade: std({ color: '#5aa0e0', roughness: 0.18, emissive: '#1b3a66', emissiveIntensity: 0.3 }),
    wood: std({ color: '#8a4e2c', roughness: 0.7 }),
    peach: std({ color: '#b5653b', roughness: 0.6 }),
    bamboo: std({ color: '#7fae5a', roughness: 0.5 }),
    straw: std({ color: '#cdb06c', roughness: 0.85, side: THREE.DoubleSide }),
    veil: std({ color: '#f4f1ea', roughness: 0.9, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
    leaf: std({ color: '#4f9a48', roughness: 0.6, side: THREE.DoubleSide }),
    red: std({ color: '#b8261a', roughness: 0.55 }),
    paper: std({ color: '#c8402e', roughness: 0.8, side: THREE.DoubleSide }),
    purple: std({ color: '#6a2f86', roughness: 0.4, metalness: 0.2 }),
    white: std({ color: '#f6f4ee', roughness: 0.7, side: THREE.DoubleSide }),
    black: std({ color: '#1c1a1c', roughness: 0.7, side: THREE.DoubleSide }),
    lotus: std({ color: '#f7b5c8', roughness: 0.5, emissive: '#ff8fb0', emissiveIntensity: 0.25, side: THREE.DoubleSide }),
    lotusGold: std({ color: '#ffd77a', roughness: 0.3, metalness: 0.5, emissive: '#ffb030', emissiveIntensity: 0.6, side: THREE.DoubleSide }),
    fire: new THREE.MeshBasicMaterial({ color: '#ff8a2a', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    fire2: new THREE.MeshBasicMaterial({ color: '#ffd25a', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ color: '#ffe3a0', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    cloud: std({ color: '#ffffff', roughness: 1, emissive: '#cfd8ff', emissiveIntensity: 0.35 }),
    lantern: std({ color: '#d02a18', emissive: '#ff6a2a', emissiveIntensity: 1.4, roughness: 0.6 }),
    // charPlan §3.3 (GAME-AAA-MODEL-THANH-PHO.md) — 10% đai / khăn trán tiểu nhị #5C2223, túi vải #664228
    khan: std({ color: '#5C2223', roughness: 0.85 }),
    vai: std({ color: '#664228', roughness: 0.9 }),
    gourd: std({ color: '#c07a30', roughness: 0.42, metalness: 0.1 }), // bình rượu hông — vàng hổ phách
  });
  M.luopan = std({ map: TX.luopanTex(), roughness: 0.3, metalness: 0.3 });
  M.ok = true;
  return M;
}
const mesh = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; return o; };
const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

// lông vũ cong (ống mỏng dọc đường cong)
function feather(len, bend, r, mat) {
  const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector3(0, t * len, -bend * t * t)); }
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, r, 5), mat);
}
// cánh: n lông phẳng xoè từ gốc
function wing(n, len, w, matA, matB, sx) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const L = len * (0.55 + 0.45 * Math.sin(((i + 1) / (n + 1)) * Math.PI));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, L), i % 3 === 2 && matB ? matB : matA);
    p.geometry.translate(0, L / 2, 0);
    p.rotation.z = -sx * (0.25 + (i / n) * 1.25);
    p.position.set(sx * i * 0.02, 0, -i * 0.004);
    g.add(p);
  }
  return g;
}
// thanh kiếm (lưỡi + chuôi + đốc), dọc trục y
function sword(len, metal, hilt, scab = null) {
  const g = new THREE.Group();
  if (scab) g.add(mesh(new THREE.BoxGeometry(0.07, len * 0.78, 0.035), scab, 0, len * 0.39, 0));
  else g.add(mesh(new THREE.BoxGeometry(0.05, len * 0.78, 0.012), metal, 0, len * 0.39, 0));
  g.add(mesh(new THREE.BoxGeometry(0.2, 0.035, 0.05), M.gold, 0, len * 0.78 + 0.02, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.018, 0.02, len * 0.2, 8), hilt, 0, len * 0.9, 0));
  g.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), M.gold, 0, len + 0.01, 0));
  return g;
}

// ---------------------------------------------------------------------------
// Mũ · trâm (gốc = đỉnh búi tóc, +z = trước mặt)
// ---------------------------------------------------------------------------
const HEAD = {
  tram_go: () => { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.26, 6), M.peach, 0, -0.04, 0, 0, 0, Math.PI / 2 - 0.2)); g.add(mesh(new THREE.SphereGeometry(0.022, 8, 6), M.peach, 0.13, -0.015, 0)); return g; },
  dao_quan: () => { const g = new THREE.Group(); g.add(mesh(lathe([[0.001, 0], [0.06, 0], [0.065, 0.05], [0.045, 0.085], [0.001, 0.09]]), M.silver, 0, -0.03, 0)); g.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 6), M.silver, 0, 0.02, 0, 0, 0, Math.PI / 2)); return g; },
  // [outfit-fix vòng 2] vòng lá liễu: trước là 12 tấm lá dựng đứng, NGẢ VÀO TRONG, cùng độ cao → nhìn như khối hộp xanh.
  // Nay 18 lá dài 9–11 cm chùng MỎNG RA NGOÀI, xen 2 sắc xanh, vòng trúc nhỏ ôm sát búi tóc.
  quan_la: () => {
    const g = new THREE.Group(); const leafDark = std({ color: '#3c7d3a', roughness: 0.6, side: THREE.DoubleSide }); leafDark.userData.hqOwn = true;
    g.add(mesh(new THREE.TorusGeometry(0.082, 0.007, 6, 24), M.bamboo, 0, -0.03, 0, Math.PI / 2));
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + (i % 2) * 0.17, R = 0.082, droop = 0.40 + (i % 3) * 0.04, L = 0.09 + (i % 2) * 0.018;
      const p = mesh(new THREE.PlaneGeometry(0.022, L), i % 3 === 0 ? leafDark : M.leaf, Math.cos(a) * R, -0.02, Math.sin(a) * R, droop, -a + Math.PI / 2, 0);
      p.geometry.translate(0, L / 2, 0);                 // gốc lá nằm đúng trên vòng
      p.rotation.order = 'YXZ';                          // nghiêng quanh trục riêng của lá rồi mới xoay quanh vòng
      g.add(p);
    }
    // hero_f: búi + trâm hoa trắng sẵn có to hơn → vòng lá nới ra 18 % để ôm quanh búi, không cắm vào hoa
    g.userData.fit = (rig) => { const s = rig === 'hero_f' ? 1.18 : 1; if (g.scale.x !== s) g.scale.setScalar(s); };
    g.userData.fit('hero_m');
    return g;
  },
  kim_quan: () => {
    const g = new THREE.Group();
    g.add(mesh(lathe([[0.001, 0], [0.075, 0], [0.085, 0.06], [0.06, 0.1], [0.001, 0.1]]), M.gold, 0, -0.04, 0));
    g.add(mesh(new THREE.SphereGeometry(0.025, 8, 6), std({ color: '#e0302a', emissive: '#a01010', emissiveIntensity: 0.5 }), 0, 0.02, 0.07));
    const fm = std({ color: '#c49a5a', roughness: 0.6 });
    for (const sx of [-1, 1]) { const f = feather(1.25, 0.55, 0.012, fm); f.position.set(sx * 0.05, 0.03, -0.02); f.rotation.set(-0.25, 0, -sx * 0.32); f.userData.sway = sx; g.add(f); }
    g.userData.animate = (t) => g.children.forEach((c) => { if (c.userData.sway) c.rotation.x = -0.25 + Math.sin(t * 1.6 + c.userData.sway) * 0.06; });
    return g;
  },
  dau_lap: () => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.ConeGeometry(0.42, 0.16, 28, 1, true), M.straw, 0, 0.0, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.41, 0.42, 0.42, 28, 1, true), M.veil, 0, -0.29, 0));
    g.add(mesh(new THREE.TorusGeometry(0.42, 0.008, 4, 32), M.wood, 0, -0.08, 0, Math.PI / 2));
    return g;
  },
  tram_ngoc: () => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.24, 6), M.silver, 0, -0.03, 0, 0, 0, Math.PI / 2 - 0.35));
    g.add(mesh(new THREE.OctahedronGeometry(0.03, 0), M.blueJade, 0.12, 0.01, 0));
    const tas = new THREE.Group(); tas.position.set(0.12, -0.01, 0);
    for (let i = 0; i < 5; i++) tas.add(mesh(new THREE.SphereGeometry(0.011, 6, 4), i % 2 ? M.blueJade : M.silver, 0, -0.03 - i * 0.03, 0));
    g.add(tas); g.userData.animate = (t) => { tas.rotation.z = Math.sin(t * 2.2) * 0.25; };
    return g;
  },
  quan_sen: () => {
    const g = new THREE.Group();
    for (let k = 0; k < 2; k++) for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + k * 0.4;
      const p = mesh(new THREE.SphereGeometry(0.05, 10, 8, 0, Math.PI), M.lotusGold, Math.cos(a) * (0.05 - k * 0.02), -0.02 + k * 0.02, Math.sin(a) * (0.05 - k * 0.02), -0.5 - k * 0.3, -a + Math.PI / 2, 0);
      p.scale.set(0.8, 1.7, 0.5); g.add(p);
    }
    g.add(mesh(new THREE.SphereGeometry(0.025, 10, 8), M.glow, 0, 0.03, 0));
    return g;
  },
  // --- charPlan §3.1 (GAME-AAA-MODEL-THANH-PHO.md): búi tóc + trâm ngọc (M.jade), khăn trán tiểu nhị, nón lá ---
  bun_ngoc: () => {
    const g = new THREE.Group();
    const bun = mesh(new THREE.SphereGeometry(0.062, 12, 10), M.black, 0, -0.05, -0.01);                    // búi tóc (ù búi sẵn có của rig)
    const ring = mesh(new THREE.TorusGeometry(0.064, 0.007, 6, 20), M.gold, 0, -0.028, -0.01, Math.PI / 2);   // vòng vàng buộc búi
    const pin = mesh(new THREE.CylinderGeometry(0.007, 0.005, 0.27, 6), M.jade, 0, -0.045, 0, 0, 0, Math.PI / 2 - 0.18); // trâm ngọc xuyên búi
    const tip = mesh(new THREE.SphereGeometry(0.02, 8, 6), M.gold, -0.135, -0.037, 0);                       // đầu trâm vàng
    const tas = new THREE.Group(); tas.position.set(0.135, -0.02, 0);
    tas.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 4), M.red, 0, -0.045, 0));
    tas.add(mesh(new THREE.OctahedronGeometry(0.014, 0), M.jade, 0, -0.1, 0));
    g.add(bun); g.add(ring); g.add(pin); g.add(tip); g.add(tas);
    // [upgrade 27/11] HEAD_DROP.bun_ngoc = 0,085 hạ quả cầu búi ngồi khít lên đỉnh tóc/búi sẵn của hero_m (hết nổi 10–15 cm);
    // hero_f ẩn quả cầu + vòng vàng, trâm ngọc xuyên ngay tâm búi sẵn có.
    g.userData.fit = (rig) => { const f = rig === 'hero_f'; bun.visible = !f; ring.visible = !f; const dy = f ? -0.01 : 0; pin.position.y = -0.045 + dy; tip.position.y = -0.037 + dy; tas.position.y = -0.02 + dy; };
    g.userData.fit('hero_m');
    g.userData.animate = (t) => { tas.rotation.z = Math.sin(t * 2.1) * 0.22; };             // tua ngọc đung đưa
    return g;
  },
  khan_tran: () => {
    const g = new THREE.Group();
    // [outfit-fix 26/11] vòng khăn quấn quanh TRÁN theo hình dáng đầu của từng rig (bảng HEAD_BAND bên dưới — đo bằng
    // scripts/outfit-probe.mjs HQ_WHAT=band). Trước: vòng đặt ở Head + 0,175 m, tâm lệch 3 cm SAU trục xương → nổi trên đỉnh đầu.
    const ring = mesh(new THREE.TorusGeometry(0.097, 0.014, 6, 28), M.khan, 0, 0, 0, Math.PI / 2 + 0.1); // vành quấn trán #5C2223
    const back = new THREE.Group();                                  // nút thắt + hai dải buộc, đi theo vòng khăn
    back.add(mesh(new THREE.BoxGeometry(0.03, 0.05, 0.024), M.khan, 0, 0, 0));
    for (const sx of [-1, 1]) back.add(mesh(new THREE.BoxGeometry(0.02, 0.14, 0.006), M.khan, sx * 0.012, -0.08, 0.004, 0.15, 0, sx * 0.2)); // hai dải buộc
    g.add(ring); g.add(back);
    g.userData.fit = (rig) => {
      const B = HEAD_BAND[rig] || HEAD_BAND.hero_m;
      ring.position.set(0, B.y, B.z); ring.scale.set(B.sx, 1, 1);
      back.position.set(0, B.y, B.z - 0.097 - 0.004);
    };
    g.userData.fit('hero_m');
    return g;
  },
  non_la: () => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.ConeGeometry(0.5, 0.24, 26, 1, true), M.straw, 0, -0.01, 0));                 // nón lá (M.straw, DoubleSide sẵn)
    g.add(mesh(new THREE.TorusGeometry(0.49, 0.009, 4, 30), M.wood, 0, -0.1, 0, Math.PI / 2));         // vành tre vòng nón
    // [upgrade 27/11] dây quai chữ V buông thật từ hai bên vành trong xuống dưới cằm (thay vòng ngang cắt ngang mũi/má)
    const strap = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.15, -0.095, 0.02),
      new THREE.Vector3(-0.115, -0.21, 0.035),
      new THREE.Vector3(-0.065, -0.315, 0.055),
      new THREE.Vector3(0, -0.345, 0.06),
      new THREE.Vector3(0.065, -0.315, 0.055),
      new THREE.Vector3(0.115, -0.21, 0.035),
      new THREE.Vector3(0.15, -0.095, 0.02),
    ]);
    g.add(mesh(new THREE.TubeGeometry(strap, 24, 0.0045, 6, false), M.khan));
    return g;
  },
  ngoc_quan: () => {
    const g = new THREE.Group();
    g.add(mesh(lathe([[0.001, 0], [0.07, 0], [0.082, 0.05], [0.052, 0.11], [0.001, 0.13]]), M.silver, 0, -0.035, 0));
    g.add(mesh(new THREE.TorusGeometry(0.078, 0.008, 6, 22), M.gold, 0, 0.012, 0, Math.PI / 2));
    g.add(mesh(new THREE.OctahedronGeometry(0.032, 0), M.jade, 0, 0.06, 0.055));                       // ngọc bích gắn trước
    for (const sx of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.014, 8, 6), M.jade, sx * 0.06, -0.005, 0.03));
    return g;
  },
};

// ---------------------------------------------------------------------------
// Sau lưng (gốc = giữa lưng trên, +z = trước mặt → đồ nằm ở z âm)
// ---------------------------------------------------------------------------
const BACK = {
  kiem_go: () => { const s = sword(0.95, M.peach, M.red); s.position.set(-0.28, -0.42, -0.14); s.rotation.z = -0.6; const g = new THREE.Group(); g.add(s); return g; },
  kiem_moc: () => { const s = sword(1.0, M.silver, M.bamboo, M.bamboo); s.position.set(-0.3, -0.44, -0.15); s.rotation.z = -0.6; const g = new THREE.Group(); g.add(s); return g; },
  kiem_bao: () => { const g = new THREE.Group(); for (const sx of [-1, 1]) { const s = sword(1.05, M.silver, M.black, M.silver); s.position.set(sx * 0.3, -0.45, -0.15); s.rotation.z = sx * 0.55; g.add(s); } return g; },
  ho_lo: () => {
    const g = new THREE.Group();
    const h = mesh(lathe([[0.001, 0], [0.09, 0.03], [0.11, 0.1], [0.08, 0.17], [0.05, 0.2], [0.065, 0.25], [0.06, 0.31], [0.02, 0.34], [0.001, 0.35]], 22), M.purple, 0.2, -0.62, -0.16, 0, 0, 0.25);
    g.add(h); g.add(mesh(new THREE.TorusGeometry(0.052, 0.01, 6, 16), M.gold, 0.2 - 0.05, -0.62 + 0.2, -0.16, Math.PI / 2, 0, 0.25));
    g.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.6, 4), M.red, 0.05, -0.3, -0.13, 0, 0, -0.5));
    return g;
  },
  o_giay: () => {
    const g = new THREE.Group(); const u = new THREE.Group();
    u.add(mesh(new THREE.CylinderGeometry(0.05, 0.075, 0.75, 16), M.paper, 0, 0.4, 0));
    for (let i = 0; i < 4; i++) u.add(mesh(new THREE.TorusGeometry(0.06 + i * 0.004, 0.006, 4, 16), M.wood, 0, 0.12 + i * 0.18, 0, Math.PI / 2));
    u.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.35, 6), M.wood, 0, -0.1, 0));
    u.add(mesh(new THREE.ConeGeometry(0.05, 0.1, 12), M.paper, 0, 0.82, 0));
    u.position.set(0.25, -0.45, -0.16); u.rotation.z = 0.55; g.add(u);
    return g;
  },
  // --- charPlan §3.2: túi vải · bình rượu hông · ống quyển — vật CỨNG bám 1 điểm Spine02 (cấm áo vải mềm) ---
  tui_vai: () => {
    const g = new THREE.Group();
    g.add(mesh(lathe([[0.001, 0], [0.095, 0.02], [0.108, 0.12], [0.075, 0.2], [0.048, 0.24], [0.001, 0.26]], 16), M.vai, -0.24, -0.62, -0.16, 0, 0, 0.12)); // túi vải #664228
    g.add(mesh(new THREE.TorusGeometry(0.055, 0.008, 6, 14), M.khan, -0.24, -0.405, -0.16, Math.PI / 2, 0, 0.12)); // lòi tói thắt miệng túi
    g.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.34, 4), M.straw, -0.24, -0.5, -0.13, 0, 0, -0.55));       // quai dây buộc
    return g;
  },
  binh_ruou: () => {
    const g = new THREE.Group();
    g.add(mesh(lathe([[0.001, 0], [0.072, 0.02], [0.094, 0.1], [0.058, 0.18], [0.05, 0.23], [0.044, 0.27], [0.001, 0.28]], 18), M.gourd, 0.24, -0.58, -0.14, 0, 0, -0.18)); // hồ lô vàng hông phải
    g.add(mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.05, 10), M.wood, 0.24, -0.29, -0.14, 0, 0, -0.18));        // nút gỗ
    g.add(mesh(new THREE.TorusGeometry(0.056, 0.006, 6, 16), M.red, 0.288, -0.41, -0.14, Math.PI / 2, 0, -0.18));    // dây đỏ buộc eo hồ lô
    return g;
  },
  ong_quyen: () => {
    const g = new THREE.Group(); const u = new THREE.Group();
    u.add(mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.56, 14), M.wood, 0, 0.28, 0));
    u.add(mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.045, 14), M.khan, 0, 0.025, 0));            // nắp đai sẫm hai đầu ống
    u.add(mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.045, 14), M.khan, 0, 0.545, 0));
    u.add(mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.3, 4), M.red, 0.04, 0.32, 0, 0, 0, -0.4));  // dây đeo
    const tag = new THREE.Group(); tag.position.set(0.11, 0.06, 0);
    tag.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 4), M.red, 0, -0.05, 0));
    tag.add(mesh(new THREE.BoxGeometry(0.045, 0.06, 0.012), M.jade, 0, -0.13, 0));                    // ngọc ấn treo ống
    u.add(tag);
    u.position.set(-0.27, -0.72, -0.15); u.rotation.z = 0.55; g.add(u);
    g.userData.animate = (t) => { tag.rotation.z = Math.sin(t * 1.9) * 0.2; };
    return g;
  },
  canh_phuong: () => {
    const g = new THREE.Group(); const W = [];
    // clone riêng mỗi cánh: animate ghi opacity từng lông — nếu dùng M.fire/M.fire2 chung
    // thì mọi người mặc cánh phượng cùng nhấp nháy theo một người
    const fa = M.fire.clone(), fb = M.fire2.clone();
    fa.userData.hqOwn = true; fb.userData.hqOwn = true;
    for (const sx of [-1, 1]) { const w = new THREE.Group(); w.add(wing(9, 1.15, 0.16, fa, fb, sx)); w.position.set(sx * 0.08, -0.05, -0.18); w.userData.sx = sx; g.add(w); W.push(w); }
    g.userData.animate = (t) => W.forEach((w) => { w.rotation.y = w.userData.sx * (0.5 + Math.sin(t * 3.2) * 0.32); w.children[0].children.forEach((p, i) => { p.material.opacity = 0.55 + Math.sin(t * 9 + i) * 0.25; }); });
    return g;
  },
  canh_hac: () => {
    const g = new THREE.Group(); const W = [];
    for (const sx of [-1, 1]) { const w = new THREE.Group(); w.add(wing(11, 1.05, 0.13, M.white, M.black, sx)); w.position.set(sx * 0.08, -0.05, -0.17); w.userData.sx = sx; g.add(w); W.push(w); }
    g.userData.animate = (t) => W.forEach((w) => { w.rotation.y = w.userData.sx * (0.65 + Math.sin(t * 1.7) * 0.22); });
    return g;
  },
  phap_luan: () => {
    const g = new THREE.Group(); const R = new THREE.Group(); R.position.set(0, 0.05, -0.35); g.add(R);
    R.add(mesh(new THREE.TorusGeometry(0.62, 0.025, 8, 64), M.gold));
    R.add(mesh(new THREE.TorusGeometry(0.46, 0.012, 6, 48), M.gold));
    const lt = TX.luopanTex({ transparent: true }); lt.userData.hqOwn = true; // texture riêng mỗi instance
    const dm = new THREE.MeshBasicMaterial({ map: lt, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    dm.userData.hqOwn = true;
    const disc = mesh(new THREE.CircleGeometry(0.44, 48), dm);
    R.add(disc);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; R.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), M.glow, Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0)); }
    g.userData.animate = (t) => { R.rotation.z = t * 0.6; disc.rotation.z = -t * 0.9; };
    return g;
  },
};

// ---------------------------------------------------------------------------
// Cầm tay (gốc = lòng bàn tay phải)
// ---------------------------------------------------------------------------
const HAND = {
  quat_giay: () => {
    const g = new THREE.Group();
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.hqOwn = true; // canvas riêng mỗi instance
    registerCanvasRedraw(t, (lang) => {
      const txt = tCore('sign.dao', null, lang);
      x.fillStyle = '#efe3c4'; x.fillRect(0, 0, 256, 128);
      x.fillStyle = '#1b1514'; x.textAlign = 'center'; x.textBaseline = 'middle';
      // font hệ thống (serif) — không chờ webfont; chữ đặt ở dòng 52/128: sau khi kéo UV (xem dưới) dòng đó rơi vào
      // khoảng giữa lá quạt, đủ chỗ cho 3 ký tự không bị cắt ở hai mép
      x.font = `bold ${txt.length > 2 ? 48 : 72}px serif`;
      x.fillText(txt, 128, 52, 180);
    });
    const fm = std({ map: t, side: THREE.DoubleSide, roughness: 0.8 }); fm.userData.hqOwn = true;
    // [outfit-fix 26/11] quạt là HÌNH QUẠT TRÒN 108° → UV mặc định của CircleGeometry chỉ chiếm v 0,5…1,0 (nửa TRÊN canvas),
    // chữ «ĐẠO» vẽ ở giữa canvas (dòng ~76/128) gần như nằm ngoài → mặt quạt trắng phách (kết quả đo scripts/outfit-probe.mjs).
    // Kéo UV về đúng toàn canvas (0…1 × 0…1) theo hộp bao của hình quạt.
    const fg = new THREE.CircleGeometry(0.3, 24, Math.PI * 0.2, Math.PI * 0.6);
    { const uv = fg.attributes.uv; let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (let i = 0; i < uv.count; i++) { u0 = Math.min(u0, uv.getX(i)); u1 = Math.max(u1, uv.getX(i)); v0 = Math.min(v0, uv.getY(i)); v1 = Math.max(v1, uv.getY(i)); }
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - u0) / (u1 - u0), (uv.getY(i) - v0) / (v1 - v0)); }
    const f = mesh(fg, fm, 0, 0.02, 0.05, 0, Math.PI / 2, 0);
    g.add(f); g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 5), M.wood, 0, 0.1, 0.05));
    return g;
  },
  phat_tran: () => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.38, 8), M.wood, 0, 0.05, 0.04));
    g.add(mesh(new THREE.SphereGeometry(0.025, 8, 6), M.gold, 0, 0.25, 0.04));
    const tuft = new THREE.Group(); tuft.position.set(0, -0.14, 0.04); g.add(tuft);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; const s = mesh(new THREE.PlaneGeometry(0.02, 0.5), M.white, Math.cos(a) * 0.015, -0.25, Math.sin(a) * 0.015, 0, a, 0); tuft.add(s); }
    g.userData.animate = (t) => { tuft.rotation.z = Math.sin(t * 2) * 0.12; tuft.rotation.x = Math.cos(t * 1.6) * 0.08; };
    return g;
  },
  /** remote: bản người chơi khác — KHÔNG đèn điểm thật (số PointLight động khiến three.js
   *  dịch lại shader toàn cảnh mỗi lần thêm/bớt), thay bằng mesh đèn phát sáng + sprite sáng. */
  den_long_tay: (remote = false) => {
    const g = new THREE.Group();
    // [outfit-fix 26/11] cầm ĐÚNG TAY: que 40 cm chúc XUỐNG 27° từ lòng bàn tay (đầu que tại gốc = tay), đèn treo ở đầu que,
    // thân đèn ~40 cm dưới tay và 36 cm phía trước — không còn lơ lửng ngang ngực. (Trước: que ngang 0,5 m, đèn ở +0,42 m
    // trước tay và chỉ hạ 0,16 m → đứng cầm thì đèn way ~0,47 m trước ngực.)
    g.add(mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.4, 5), M.wood, 0, -0.09, 0.178, 2.037, 0, 0));
    const L = new THREE.Group(); L.position.set(0, -0.18, 0.356); g.add(L);
    L.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 4), M.black, 0, -0.06, 0));
    L.add(mesh(lathe([[0.001, -0.12], [0.06, -0.11], [0.09, -0.06], [0.095, 0], [0.09, 0.05], [0.06, 0.1], [0.001, 0.1]], 14), M.lantern, 0, -0.22, 0));
    if (!remote) {
      const pl = new THREE.PointLight('#ffa04a', 0, 7, 1.6); pl.position.set(0, -0.22, 0); L.add(pl);
      g.userData.light = pl;
    } else {
      const sm = new THREE.SpriteMaterial({ map: TX.softTex('rgba(255,190,110,1)', 'rgba(255,190,110,0)', 64), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
      sm.map.userData.hqOwn = true; sm.userData.hqOwn = true; // texture/material riêng mỗi instance
      const sp = new THREE.Sprite(sm); sp.position.set(0, -0.22, 0); sp.scale.setScalar(0.5); L.add(sp);
    }
    g.userData.animate = (t) => { L.rotation.x = Math.sin(t * 2.4) * 0.12; };
    return g;
  },
  // [outfit-fix 26/11] la bàn tay cỡ thật: đường kính 7,6 cm, dày 1,2 cm (trước: 28–30 cm, vành dày 3 cm — to như cái đĩa)
  la_ban_tay: () => { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.012, 24), M.gold, 0, 0.008, 0.04)); g.add(mesh(new THREE.CircleGeometry(0.033, 32), M.luopan, 0, 0.0145, 0.04, -Math.PI / 2)); return g; },
  quat_long: () => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), M.wood, 0, 0.02, 0.05));
    const f = new THREE.Group(); f.position.set(0, 0.14, 0.05); g.add(f);
    for (let i = 0; i < 13; i++) { const a = -0.9 + (i / 12) * 1.8; const p = mesh(new THREE.PlaneGeometry(0.07, 0.36), M.white, Math.sin(a) * 0.04, 0.17, 0, 0, Math.PI / 2, -a); p.geometry.translate(0, 0.0, 0); f.add(p); }
    g.userData.animate = (t) => { f.rotation.x = Math.sin(t * 1.4) * 0.15; };
    return g;
  },
  // --- charPlan §3.4: tràng hạt ngọc cầm tay (món của bộ Vân Du Tiên Môn — ma trận §3 cho phép người chơi) ---
  trang_hat: () => {
    const g = new THREE.Group(); const loop = new THREE.Group();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      loop.add(mesh(new THREE.SphereGeometry(0.013, 8, 6), i % 4 === 0 ? M.gold : M.jade, Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0));
    }
    loop.rotation.x = 0.35; g.add(loop);
    g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6), M.gold, 0, 0.062, 0.02)); // ngọc đầu chuỗi
    g.userData.animate = (t) => { loop.rotation.z = Math.sin(t * 1.8) * 0.18; };
    return g;
  },
};

// ---------------------------------------------------------------------------
// Dọn GPU theo instance. Quy ước quyền sở hữu:
//  - geometry thủ công trong accessories/effects là tự tạo mỗi lần dựng → được hủy;
//  - geometry/material/texture của GLB trong cache assets.js (và material dùng chung M.*,
//    texture cache của effects.js) KHÔNG được đánh dấu → không bao giờ bị hủy;
//  - texture/material tự tạo mỗi instance (canvas chữ, luopanTex mới, sprite đèn remote)
//    được đánh dấu userData.hqOwn = true để disposeObject hủy đúng chỗ.
// ---------------------------------------------------------------------------
export function disposeObject(root) {
  root.traverse((o) => {
    for (const m of [].concat(o.material || [])) {
      for (const k of Object.keys(m)) { const v = m[k]; if (v?.isTexture && v.userData?.hqOwn) v.dispose(); }
      if (m.userData?.hqOwn) m.dispose();
    }
    if (o.geometry && !o.geometry.userData.hqShared) o.geometry.dispose();
  });
}

// ---------------------------------------------------------------------------
// Ngự vật (dưới chân khi bay; gốc = lòng bàn chân, +z = hướng bay)
// ---------------------------------------------------------------------------
const MOUNT = {
  may: () => {
    const g = new THREE.Group();
    const r = TX.rng(5);
    for (let i = 0; i < 16; i++) { const s = mesh(new THREE.IcosahedronGeometry(0.22 + r() * 0.22, 1), M.cloud, (r() - 0.5) * 1.4, -0.15 - r() * 0.15, (r() - 0.5) * 2.0); s.scale.y = 0.6; g.add(s); }
    g.add(mesh(new THREE.TorusGeometry(0.75, 0.02, 4, 40), M.gold, 0, -0.12, 0, Math.PI / 2));
    g.userData.animate = (t) => g.children.forEach((c, i) => { c.position.y = (c.userData.y0 ??= c.position.y) + Math.sin(t * 2 + i) * 0.03; });
    return g;
  },
  ho_lo_bay: () => {
    const g = new THREE.Group();
    const h = mesh(lathe([[0.001, 0], [0.32, 0.1], [0.4, 0.38], [0.29, 0.62], [0.18, 0.72], [0.23, 0.9], [0.21, 1.1], [0.08, 1.22], [0.001, 1.24]], 26), M.purple, 0, -0.32, -0.6, Math.PI / 2, 0, 0);
    g.add(h);
    g.add(mesh(new THREE.TorusGeometry(0.19, 0.03, 6, 20), M.gold, 0, -0.32, 0.12, 0, 0, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 12), M.gold, 0, -0.32, 0.66, Math.PI / 2, 0, 0));
    return g;
  },
  dai_sen: () => {
    const g = new THREE.Group();
    for (let k = 0; k < 3; k++) for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + k * 0.3, R = 0.7 - k * 0.2;
      const p = mesh(new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI), k ? M.lotus : M.lotusGold, Math.cos(a) * (R + 0.15), -0.32 + k * 0.04, Math.sin(a) * (R + 0.15), -1.25 + k * 0.3, -a + Math.PI / 2, 0);
      p.scale.set(0.75, 0.95, 0.4); g.add(p);
    }
    g.add(mesh(new THREE.CylinderGeometry(0.55, 0.5, 0.1, 24), M.lotusGold, 0, -0.06, 0));
    g.userData.animate = (t) => { g.rotation.y = t * 0.4; };
    return g;
  },
  hac: () => {
    const g = new THREE.Group(); const B = new THREE.Group(); B.position.y = -0.55; g.add(B);
    const body = mesh(new THREE.SphereGeometry(0.42, 16, 12), M.white); body.scale.set(0.9, 0.7, 1.7); B.add(body);
    const neck = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.1, 0.55), new THREE.Vector3(0, 0.55, 0.85), new THREE.Vector3(0, 0.95, 1.05)]), 12, 0.07, 6), M.white); B.add(neck);
    B.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), M.white, 0, 0.98, 1.1));
    B.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), std({ color: '#d02a1a' }), 0, 1.07, 1.1));
    B.add(mesh(new THREE.ConeGeometry(0.03, 0.32, 6), M.straw, 0, 0.95, 1.3, Math.PI / 2));
    B.add(mesh(new THREE.ConeGeometry(0.2, 0.5, 8), M.black, 0, 0.05, -0.85, -Math.PI / 2));
    const W = [];
    for (const sx of [-1, 1]) { const w = new THREE.Group(); const wg = wing(12, 1.7, 0.22, M.white, M.black, sx); wg.rotation.x = -Math.PI / 2; w.add(wg); w.position.set(sx * 0.3, 0.15, 0.1); w.userData.sx = sx; B.add(w); W.push(w); }
    g.userData.animate = (t) => { W.forEach((w) => { w.rotation.z = w.userData.sx * Math.sin(t * 2.6) * 0.45; }); B.position.y = -0.55 + Math.sin(t * 2.6) * 0.06; };
    return g;
  },
};
// Ngũ Hành Dực (P15): đôi cánh năng lượng sau lưng, đập nhịp, bụi sao — màu theo hành (đặt qua userData.setColor)
MOUNT.duc = () => {
  const g = new THREE.Group(), W = [];
  const mat = new THREE.MeshBasicMaterial({ color: '#8fe3ff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  mat.userData.hqOwn = true;
  for (const sx of [-1, 1]) {
    const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.bezierCurveTo(sx * 0.6, 0.5, sx * 1.4, 0.7, sx * 1.6, 0.2); shape.bezierCurveTo(sx * 1.2, -0.1, sx * 0.9, -0.6, sx * 0.4, -0.8); shape.lineTo(0, 0);
    const w = new THREE.Mesh(new THREE.ShapeGeometry(shape, 12), mat); const pv = new THREE.Group(); pv.position.set(sx * 0.12, 1.3, -0.18); pv.add(w); pv.userData.sx = sx; g.add(pv); W.push(pv);
  }
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 90 }, (_, i) => [(Math.sin(i * 12.9) * 1.4), 0.6 + Math.cos(i * 7.3) * 0.8, -0.3 - Math.abs(Math.sin(i * 3.1)) * 1.2]).flat(), 3)), new THREE.PointsMaterial({ color: '#fff6c8', size: 0.05, transparent: true, opacity: 0.8, depthWrite: false }));
  dust.material.userData.hqOwn = true; g.add(dust);
  g.userData.setColor = (c) => mat.color.set(c);
  g.userData.animate = (t) => { const f = Math.sin(t * 3.2); W.forEach((w) => { w.rotation.y = -w.userData.sx * (0.25 + f * 0.35); w.rotation.z = w.userData.sx * f * 0.08; }); dust.rotation.y = t * 0.3; };
  return g;
};
export const buildMount = (id) => (MOUNT[id] ? (mats(), MOUNT[id]()) : null);

// ---------------------------------------------------------------------------
// Bộ trang phục bám theo một nhân vật
// ---------------------------------------------------------------------------
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _off = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
// [outfit-fix vòng 2] mũ/trâm THEO GÓC QUAY CỦA ĐẦU. Mỗi nhân vật chụp MỘT lần phép quay của xương Head (trong khung nhân vật)
// ở lần đầu được nhìn thấy → coi là tư thế gốc; mỗi khung lấy phép quay hiện tại nhân với nghịch đảo của gốc = phần đầu đã quay
// thêm (dq). dq nhân vào hướng và độ lệch của món head. Nhân vật dựng lại (đổi rig / đổi áo) → chụp lại gốc.
const headRef = new WeakMap();
const _hq = new THREE.Quaternion(), _rq = new THREE.Quaternion(), _dq = new THREE.Quaternion(), _oq = new THREE.Quaternion();
const _bm = new THREE.Matrix4(), _bp = new THREE.Vector3(), _bq = new THREE.Quaternion(), _bs = new THREE.Vector3(), _mq = new THREE.Quaternion();
function headDelta(ch, out) {
  if (!ch?.obj) return null;
  const b = ch.bone('Head'); if (!b) return null;
  b.getWorldQuaternion(_hq);
  ch.obj.getWorldQuaternion(_rq);
  _rq.invert();
  _hq.premultiply(_rq);                                  // quay của đầu TRONG KHUNG nhân vật (bỏ quay thân)
  let r = headRef.get(ch);
  if (!r || r.bone !== b) {
    // Ưu tiên lấy góc gốc tư thế bind (skeleton.boneInverses đổi về khung ch.obj) để không khoá nhầm vào khung đang cúi/chạy;
    // rig giả trong test Node thiếu skeleton → fallback góc khung đầu. Lưu sẵn nghịch đảo q0Inv để 0 cấp phát mỗi khung hình.
    let q0 = null;
    ch.obj.traverse?.((o) => {
      if (q0 || !o.isSkinnedMesh || !o.skeleton?.bones || !o.skeleton.boneInverses) return;
      const hi = o.skeleton.bones.indexOf(b);
      if (hi >= 0 && o.skeleton.boneInverses[hi]) {
        _bm.copy(o.skeleton.boneInverses[hi]).invert();
        _bm.decompose(_bp, _bq, _bs);
        o.getWorldQuaternion(_mq);
        q0 = _mq.clone().premultiply(_rq).multiply(_bq);
      }
    });
    r = { bone: b, q0Inv: (q0 || _hq).clone().invert() };
    headRef.set(ch, r);
  }
  return out.copy(_hq).multiply(r.q0Inv);
}
// điểm bám + độ lệch (theo khung nhân vật) — chỉnh theo dáng hero Meshy (cao 1,9 m, đầu to, búi tóc)
const ANCHOR = { head: ['Head', [0, 0.36, -0.03]], back: ['Spine02', [0, 0.16, -0.1]], hand: ['RightHand', [0, 0, 0]] };
// [outfit-fix 26/11 + upgrade 27/11] ĐỒ MŨ / TRÂM NỔI TRÊN ĐẦU. Rig hiện hành (HEIGHT 1,76 / 1,66 m) chỉ còn ~0,215–0,224 m
// từ xương Head tới đỉnh tóc → mọi món (kể cả bun_ngoc mặc định) phải có HEAD_DROP phù hợp để ôm khít đỉnh tóc, không lơ lửng.
const HEAD_DROP = { bun_ngoc: 0.085, tram_go: 0.12, dao_quan: 0.10, quan_la: 0.10, kim_quan: 0.10, tram_ngoc: 0.12, quan_sen: 0.05, ngoc_quan: 0.10, khan_tran: 0.105, dau_lap: 0.05, non_la: 0.08 };
// khăn trán (khan_tran) — toạ độ TRONG nhóm món (gốc món = Head + 0,36 − HEAD_DROP.khan_tran, lùi 0,03 m), đo hình dáng đầu:
//   hero_m: trán cách trục xương Head 14,3–14,8 cm, sau đầu 2,4–3,9 cm, nửa rộng ~8 cm (cao độ Head + 11…12 cm)
//   hero_f: trước 11,8–12,6 cm, sau (tính cả tóc) 9 cm, nửa rộng ~13 cm
// → tâm vòng đẩy ra trước, bán kính 9,7 cm (co ngang hero_m cho ôm thái dương), nút thắt + dải buộc đi theo sau đầu.
const HEAD_BAND = { hero_m: { y: -0.14, z: 0.087, sx: 0.88 }, hero_f: { y: -0.14, z: 0.06, sx: 1.15 } };

export function createOutfit(scene, { remoteLight = false } = {}) {
  mats();
  const group = new THREE.Group(); group.name = 'outfit'; scene.add(group);
  const parts = { head: null, back: null, hand: null };
  const ids = { head: null, back: null, hand: null };
  return {
    group,
    get light() { return parts.hand?.userData.light || null; },
    set(equipped = {}) {
      for (const slot of ['head', 'back', 'hand']) {
        const id = equipped[slot] || null;
        if (ids[slot] === id) continue;
        if (parts[slot]) { disposeObject(parts[slot]); group.remove(parts[slot]); }
        const B = slot === 'head' ? HEAD : slot === 'back' ? BACK : HAND;
        parts[slot] = id && B[id] ? B[id](slot === 'hand' && remoteLight) : null; ids[slot] = id;
        if (parts[slot]) group.add(parts[slot]);
      }
    },
    /** ch: nhân vật (characters.js), heading: hướng (rad), sitting: đổi điểm bám tay khi ngồi */
    update(ch, heading, t, { night = 0, visible = true } = {}) {
      group.visible = visible && !!ch;
      if (!group.visible) return;
      _q.setFromAxisAngle(_up, heading);
      // [outfit-fix vòng 2] mũ/trâm THEO GÓC QUAY CỦA ĐẦU: lấy phép quay của xương Head trong khung nhân vật so với tư thế
      // gốc (chụp ở lần đầu thấy nhân vật này). dq = phần đầu đã quay thêm; mũ = hướng thân × dq, độ lệch cũng quay theo dq
      // → đầu cúi / ngoảnh / nghiêng khi chạy, ngồi, bay thì mũ đi cùng (trước đây mũ luôn thẳng theo hướng thân).
      const dq = parts.head ? headDelta(ch, _dq) : null;
      for (const slot of ['head', 'back', 'hand']) {
        const o = parts[slot]; if (!o) continue;
        const [bn, off] = ANCHOR[slot];
        const b = ch.bone(bn); if (!b) { o.visible = false; continue; }
        o.visible = true;
        b.getWorldPosition(_p);
        _off.set(off[0], off[1] - (slot === 'head' ? (HEAD_DROP[ids.head] || 0) : 0), off[2]);
        if (slot === 'head' && dq) { _oq.copy(_q).multiply(dq); _off.applyQuaternion(_oq); o.position.copy(_p).add(_off); o.quaternion.copy(_oq); }
        else { _off.applyQuaternion(_q); o.position.copy(_p).add(_off); o.quaternion.copy(_q); }
        if (o.userData.fit) o.userData.fit(ch.id); // [outfit-fix 26/11] món có hình dáng theo rig (khăn trán, búi mặc định)
        o.userData.animate?.(t);
      }
      const L = parts.hand?.userData.light; if (L) L.intensity = 0.3 + night * 2.2;
    },
    // hủy geometry thủ công + material/texture riêng từng instance trước khi rời cảnh
    dispose() { disposeObject(group); scene.remove(group); },
  };
}

// ---------------------------------------------------------------------------
// [outfit-fix vòng 2 · 26/11] VỆT BƯỚC / VỆT BAY + TIA SÉT — phần hình ảnh mới của effects.js › createGiatri.
//  effects.js không được sửa trực tiếp trong đợt này → scripts/outfit-hooks.mjs (móc E1–E8) gọi 2 hàm dưới đây.
//  Vệt cũ: 40 điểm ghi theo KHUNG (60 fps: cách 7 cm; 20 fps: cách 25 cm → đứt), sprite 0,9 m của «Đằng Vân Bộ» chồng
//  nhau thành thanh trắng cứng, tắt đột ngột khi dừng, cấp phát world.clone() mỗi khung.
//  Vệt mới: pool sprite quay mặt về camera; phát hạt theo MÉT ĐI ĐƯỢC (không phụ thuộc fps); mỗi hạt có tuổi thọ riêng:
//  hòa vào 0,12 s rồi mờ dần; ngừng chạy → vệt tự tan; không cấp phát trong vòng lặp khung hình.
// ---------------------------------------------------------------------------
let petalTexC = null, boltTexC = null, softTexC = null;
function petalTex() {
  if (petalTexC) return petalTexC;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 32, 14, 26, 0.5, 0, Math.PI * 2); g.fill();
  petalTexC = new THREE.CanvasTexture(c); return petalTexC;
}
/** dải sáng dày: lõi trắng ở giữa bề dày, méc trong suốt (thay GL line 1 px — WebGL bỏ qua linewidth) */
function boltTex() {
  if (boltTexC) return boltTexC;
  const c = document.createElement('canvas'); c.width = 8; c.height = 32; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 8, 32);
  boltTexC = new THREE.CanvasTexture(c); return boltTexC;
}
const softDot = () => (softTexC || (softTexC = TX.softTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 64)));   // dùng chung, không hủy theo instance
let cloudTexC = null;
const cloudPuff = () => (cloudTexC || (cloudTexC = TX.cloudTex(23)));                                                 // cụm mây mềm (textures.js)

/** kiểu vệt theo id món Tàng Y Các (cosmetics.js ô trail) — spacing: mét đi được giữa 2 hạt (khi bay ×1,6) · size: [bán kính lúc sinh, lúc tắt] (m)
 *  y0: cao độ hạt so với chân nhân vật (giữ đúng độ cao của vệt cũ: món vệt +0,15 m · bản mệnh +0,9 m; đang bay thì −0,5 m) · n: số hạt tối đa */
const TRAIL_FX = {
  trail_may:  { tex: 'cloud', blend: 'normal', spacing: 0.36, life: 1.30, size: [0.34, 1.00], alpha: 0.34, rise: 0.05, drift: 0.07, n: 16, y0: 0.15 },
  trail_lua:  { tex: 'soft',  blend: 'add',    spacing: 0.16, life: 0.52, size: [0.36, 0.10], alpha: 0.92, rise: 0.55, drift: 0.10, n: 22, flicker: 21, y0: 0.15 },
  trail_sen:  { tex: 'petal', blend: 'normal', spacing: 0.25, life: 1.80, size: [0.20, 0.17], alpha: 0.95, rise: -0.26, drift: 0.18, n: 16, spin: 2.4, y0: 0.39 },
  trail_bang: { tex: 'soft',  blend: 'add',    spacing: 0.21, life: 0.95, size: [0.20, 0.06], alpha: 0.95, rise: 0.10, drift: 0.05, n: 14, twinkle: 11, y0: 0.15 },
  trail_sao:  { tex: 'soft',  blend: 'add',    spacing: 0.21, life: 1.15, size: [0.18, 0.05], alpha: 1.00, rise: 0.12, drift: 0.06, n: 14, twinkle: 9, y0: 0.15 },
};
const TRAIL_FX_DEFAULT = { tex: 'soft', blend: 'add', spacing: 0.22, life: 0.90, size: [0.20, 0.05], alpha: 0.90, rise: 0.10, drift: 0.05, n: 16, twinkle: 10, y0: 0.90 };

/** Vệt bước / vệt bay của một nhân vật. trailId: id món ô «trail» (null = bản mệnh). Trả Group (đặt thẳng vào scene).
 *  Mỗi khung gọi group.userData.outfitTrail(dt, t, worldPos, active) — active = đang chạy hoặc đang bay. */
export function createTrailFx(trailId = null, colorHex = '#ffffff') {
  const F = TRAIL_FX[trailId] || TRAIL_FX_DEFAULT;
  const g = new THREE.Group(); g.frustumCulled = false;
  const tex = F.tex === 'petal' ? petalTex() : F.tex === 'cloud' ? cloudPuff() : softDot();
  const col = new THREE.Color(colorHex);
  const geo = new THREE.PlaneGeometry(1, 1);          // dùng chung cho mọi hạt
  const _z = new THREE.Vector3(0, 0, 1), _qz = new THREE.Quaternion();
  const P = [];
  for (let i = 0; i < F.n; i++) {
    const m = new THREE.MeshBasicMaterial({ map: tex, color: col, transparent: true, opacity: 0, depthWrite: false, blending: F.blend === 'add' ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide });
    m.userData.hqOwn = true;                          // disposeObject (của instance này) hủy đúng chỗ
    const o = new THREE.Mesh(geo, m); o.visible = false; o.frustumCulled = false; o.renderOrder = 2;
    const p = { o, m, age: 1e9, life: F.life, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: 0, s1: 0, ph: 0, rot: 0, spin: 0 };
    o.onBeforeRender = (_r, _s, camera) => {           // billboard: quay mặt về camera (cánh sen thì xoay thêm quanh trục nhìn)
      o.quaternion.copy(camera.quaternion);
      if (p.spin) o.quaternion.multiply(_qz.setFromAxisAngle(_z, p.rot));
    };
    g.add(o); P.push(p);
  }
  function emit(x, y, z, y0) {
    let best = P[0]; for (const p of P) if (p.age > best.age) best = p;   // hạt chết lâu nhất (không cấp phát)
    const r1 = Math.random() - 0.5, r2 = Math.random() - 0.5, r3 = Math.random() - 0.5, k = 0.85 + Math.random() * 0.3;
    best.age = 0; best.life = F.life * k; best.ph = Math.random() * 6.283;
    best.x = x + r1 * F.drift; best.y = y + y0 + r2 * F.drift * 0.5; best.z = z + r3 * F.drift;
    best.vx = r1 * F.drift * 1.6; best.vy = F.rise * (0.8 + Math.random() * 0.4); best.vz = r3 * F.drift * 1.6;
    best.s0 = F.size[0] * k; best.s1 = F.size[1] * k;
    best.rot = Math.random() * 6.283; best.spin = (F.spin || 0) * (Math.random() < 0.5 ? -1 : 1);
    best.o.position.set(best.x, best.y, best.z); best.o.visible = true; best.m.opacity = 0;
  }
  let acc = 0, last = null, was = false;
  const d = new THREE.Vector3();
  // active = đang chạy / đang bay; flying = đang bay (hạt thấp hơn 0,5 m và thưa hơn vì bay nhanh)
  g.userData.outfitTrail = (dt, t, world, active, flying = false) => {
    const step = Math.min(0.1, Math.max(0, dt || 0));
    if (world) {
      if (!last) last = world.clone();
      if (active && step > 0) {
        if (!was) acc = F.spacing;                                  // vừa bắt đầu đi: sinh hạt NGAY (không hở đoạn đầu)
        d.copy(world).sub(last); const len = d.length(); acc += len;
        const sp = flying ? F.spacing * 1.6 : F.spacing, y0 = F.y0 - (flying ? 0.5 : 0);
        if (acc >= sp && len > 1e-6) {
          for (let k = 0; k < 8 && acc >= sp; k++) { acc -= sp; const back = acc / len; emit(world.x - d.x * back, world.y - d.y * back, world.z - d.z * back, y0); }
          if (acc >= sp) acc = sp - 1e-4;                            // nhảy xa hơn pool chịu được: không dồn nợ
        }
      } else acc = 0;
      was = !!active;
      last.copy(world);
    } else was = false;
    let alive = 0;
    for (const p of P) {
      if (p.age >= p.life) continue;
      p.age += step;
      if (p.age >= p.life) { p.o.visible = false; p.m.opacity = 0; continue; }
      alive++;
      const k = p.age / p.life;
      p.x += p.vx * step; p.y += p.vy * step; p.z += p.vz * step; p.rot += p.spin * step;
      p.o.position.set(p.x, p.y, p.z);
      const sz = p.s0 + (p.s1 - p.s0) * k; p.o.scale.set(sz, sz, 1);
      let a = F.alpha * Math.min(1, p.age / 0.12) * Math.pow(1 - k, 1.3);
      if (F.twinkle) a *= 0.70 + 0.30 * Math.sin(t * F.twinkle + p.ph);   // lấp lánh TỪNG HẠT (trước: cả vệt nhấp nháy đồng loạt)
      if (F.flicker) a *= 0.78 + 0.22 * Math.sin(t * F.flicker + p.ph);
      p.m.opacity = a;
    }
    g.visible = alive > 0;                               // còn hạt sống thì vẫn vẽ (tan dần sau khi dừng)
  };
  return g;
}

/** Lôi quang (Cửu Thiên Lôi Quang): 3 tia sét, mỗi tia 8 dải billboard dày ~3 cm, chớp RIÊNG (sáng 50–140 ms, nghỉ 100–550 ms).
 *  Mỗi khung gọi group.userData.outfitBolt(t, on). Group là con của createGiatri().obj (toạ độ cục bộ theo nhân vật). */
export function createBoltFx(color = '#d9c4ff') {
  const g = new THREE.Group(); g.frustumCulled = false;
  const tex = boltTex(), SEG = 8, bolts = [];
  const _a = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _m = new THREE.Vector3(), _s = new THREE.Vector3();
  const _q = new THREE.Quaternion(), _qz = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1);
  for (let b = 0; b < 3; b++) {
    const m = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    m.userData.hqOwn = true;
    const segs = [], pts = Array.from({ length: SEG + 1 }, () => new THREE.Vector3()), w = pts.map(() => new THREE.Vector3());
    const B = { m, segs, pts, w, on: false, until: b * 0.13, dirty: true, thick: 0.03 };
    for (let s = 0; s < SEG; s++) {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
      o.frustumCulled = false; o.matrixAutoUpdate = false; o.visible = false; o.renderOrder = 3;
      o.onBeforeRender = function (_rd, _sc, camera) {
        if (B.dirty) { g.updateMatrixWorld(true); for (let i = 0; i <= SEG; i++) B.w[i].copy(B.pts[i]).applyMatrix4(g.matrixWorld); B.dirty = false; }
        _a.copy(B.w[s]); _c.copy(B.w[s + 1]); _d.subVectors(_c, _a);
        _r.set(1, 0, 0).applyQuaternion(camera.quaternion); _u.set(0, 1, 0).applyQuaternion(camera.quaternion);
        const dx = _d.dot(_r), dy = _d.dot(_u), len = Math.hypot(dx, dy) || 1e-4;
        _q.copy(camera.quaternion).multiply(_qz.setFromAxisAngle(_z, Math.atan2(dy, dx)));
        _m.addVectors(_a, _c).multiplyScalar(0.5); _s.set(len, B.thick, 1);
        this.matrixWorld.compose(_m, _q, _s);           // dải quay đúng mặt về camera, dài đúng đoạn zigzag
      };
      g.add(o); segs.push(o);
    }
    bolts.push(B);
  }
  g.userData.outfitBolt = (t, on) => {
    for (const B of bolts) {
      if (t < B.until) continue;
      if (on && !B.on) {                                 // bắt đầu một nhịp chớp: vẽ lại zigzag mới
        const a0 = Math.random() * Math.PI * 2, r = 0.45 + Math.random() * 0.30;
        let x = Math.cos(a0) * r, y = 2.15, z = Math.sin(a0) * r;
        B.pts[0].set(x, y, z);
        for (let i = 1; i <= SEG; i++) { const nx = x + (Math.random() - 0.5) * 0.30, ny = y - 0.25 - Math.random() * 0.06, nz = z + (Math.random() - 0.5) * 0.30; B.pts[i].set(nx, ny, nz); x = nx; y = ny; z = nz; }
        B.dirty = true; B.thick = 0.026 + Math.random() * 0.014; B.m.opacity = 0.8 + Math.random() * 0.2;
        B.on = true; B.until = t + 0.05 + Math.random() * 0.09;
      } else { B.on = false; B.until = t + (on ? 0.10 + Math.random() * 0.45 : 9); }
      for (const o of B.segs) o.visible = B.on;
    }
  };
  return g;
}
export const HAS_3D = (id) => !!(HEAD[id] || BACK[id] || HAND[id] || MOUNT[id]);
