// ============================================================================
//  DANH SÁCH ĐIỂM CHỤP CỎ / LỚP PHỦ MẶT ĐẤT cho scripts/shot-flora.mjs (ảnh trước / sau cùng chỗ).
//  Mỗi điểm: id · name · at { start | x,z | estate:h + local:[lx,lz], y: gợi ý cao độ nền } · dir [dx,dz]
//  hướng nhìn của hai góc low / macro · waitMs (đợi dựng vùng). Toạ độ tính từ các module thật của game;
//  điểm ngoài thành lấy từ scripts/flora-probe.mjs (ô có mật độ cỏ 1.00 theo công thức world3d.js › grassSample).
// ============================================================================
export const SHOTS = [
  // --- thế giới mở ngoài thành (nơi duy nhất hiện có cỏ 3D) ---
  { id: 'mo-thap', name: 'Đồng bằng sát tường thành đông', at: { x: 2180, z: 0 }, dir: [0, 1] },
  { id: 'doi-gan', name: 'Đồi sát thành (h 30 m)', at: { x: 2360, z: 0 }, dir: [0, 1] },
  { id: 'dong-bang', name: 'Đồng bằng xa (h 29 m)', at: { x: 3600, z: 0 }, dir: [0, 1] },
  { id: 'nui-cao', name: 'Núi cao (h 163 m)', at: { x: -2006.5, z: -1806.7 }, dir: [0, 1] },
  { id: 'nui', name: 'Núi (h 282 m)', at: { x: 1739.8, z: -2394.7 }, dir: [0, 1] },
  // --- biệt phủ / biệt thự trong thành (vườn) ---
  { id: 'phu-0', name: 'Chu Tước Phủ (cung đình)', at: { estate: 0, local: [25, 30] }, dir: [0, -1], waitMs: 14000 },
  { id: 'phu-6', name: 'Càn Nguyên Phủ (Palladio)', at: { estate: 6, local: [-25, 25] }, dir: [0, -1], waitMs: 14000 },
  { id: 'phu-12', name: 'Phong Lôi Phủ (Thái)', at: { estate: 12, local: [0, 35] }, dir: [0, -1], waitMs: 14000 },
  { id: 'villa-16', name: 'Hải Vân Uyển số 1 (biệt thự)', at: { estate: 16, local: [0, 6] }, dir: [0, -1], waitMs: 14000 },
  // --- Cửu Trọng Thiên (9 tiên phủ, cao độ nền 460 m) ---
  { id: 'tien-283', name: 'Quân Thiên Phủ', at: { estate: 283, local: [-120, 100], y: 460 }, dir: [0, 1], waitMs: 26000 },
  { id: 'tien-286', name: 'Huyền Thiên Phủ', at: { estate: 286, local: [0, 120], y: 460 }, dir: [0, 1], waitMs: 26000 },
  { id: 'tien-290', name: 'Viêm Thiên Phủ', at: { estate: 290, local: [120, -60], y: 460 }, dir: [0, 1], waitMs: 26000 },
];
