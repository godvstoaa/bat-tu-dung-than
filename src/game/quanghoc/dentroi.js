// QUANG HỌC › ĐÈN TRỜI — đèn Khổng Minh giấy dó: tám múi có nẹp tre, miệng vành tre, giấy ám khói về đỉnh, sáng từ lửa ở đáy.
// Trước: khối trơn một màu cam không nhận nắng, ban ngày nhìn như bong bóng nhựa. 0 byte tải, một lệnh vẽ như cũ.
import * as THREE from 'three';
import { addGlow } from '../lights.js';

function giay() {
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); let s = 71; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const d = g.createLinearGradient(0, H, 0, 0); for (const [t, k] of [[0, '#fff4da'], [0.16, '#fdeac0'], [0.42, '#f2d9ab'], [0.72, '#dfb987'], [1, '#b98a5e']]) d.addColorStop(t, k); g.fillStyle = d; g.fillRect(0, 0, W, H); // đáy sáng (lửa), đỉnh ám khói
  for (let i = 0; i < 260; i++) { g.globalAlpha = 0.05 + r() * 0.06; g.strokeStyle = r() < 0.5 ? '#fff6dd' : '#7a4a26'; g.lineWidth = 0.6 + r() * 1.2; const x = r() * W, y = r() * H, a = r() * 6.28, l = 8 + r() * 26; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 6, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } // thớ giấy dó
  for (let i = 0; i < 8; i++) { const x = i * W / 8; for (const [w, a, k] of [[W / 16, 0.10, '#5a2c12'], [7, 0.34, '#6a3516'], [2.4, 0.8, '#4a2410']]) { g.globalAlpha = a; g.fillStyle = k; g.fillRect(x - w / 2, 0, w, H); if (!i) g.fillRect(W - w / 2, 0, w, H); } } // nẹp múi + nếp tối hai bên
  g.globalAlpha = 1; g.fillStyle = '#3a2212'; g.fillRect(0, H - 9, W, 9); g.fillStyle = '#7a5228'; g.fillRect(0, H - 11, W, 3); // vành tre
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; t.name = 'den-troi'; return t;
}
/** n chiếc đèn trời; người gọi đặt ma trận từng khung như lưới cũ (gốc giữa thân, cao ~1,06). */
export function denTroi(n) {
  const pf = [[0.265, -0.50], [0.285, -0.47], [0.345, -0.32], [0.405, -0.10], [0.436, 0.12], [0.425, 0.28], [0.368, 0.42], [0.255, 0.515], [0.11, 0.555], [0.002, 0.562]], geo = new THREE.LatheGeometry(pf.map(([r, y]) => new THREE.Vector2(r, y)), 24);
  const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.atan2(x, z), k = 1 - 0.055 * Math.abs(Math.cos(a * 4)) ** 6 * Math.min(1, (0.56 - P.getY(i)) * 4); P.setX(i, x * k); P.setZ(i, z * k); } geo.computeVertexNormals(); // tám múi phồng giữa các nẹp
  const mat = new THREE.MeshStandardMaterial({ map: giay(), roughness: 0.9, metalness: 0, side: THREE.DoubleSide }); mat.name = 'den-troi'; mat.defines = { ...mat.defines, QH_GIAY: '' }; addGlow(mat, { base: 0.10, night: 2.5, color: '#ff9d48' });
  const im = new THREE.InstancedMesh(geo, mat, n), C = ['#ffffff', '#fff0dc', '#f0a48c', '#ffe6c6', '#fff6ea', '#e88a72'], k = new THREE.Color(); for (let i = 0; i < n; i++) im.setColorAt(i, k.set(C[(i * 7) % C.length])); im.name = 'den-troi'; im.frustumCulled = false; im.userData.noCollide = true; return im;
}
