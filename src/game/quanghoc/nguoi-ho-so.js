// ============================================================================
//  QUANG HỌC › HỒ SƠ GƯƠNG MẶT của 22 nhân vật: hình dáng (nguoi-khuon.js › THAM), màu da, môi, tóc, kiểu tóc, nét mặt lúc nghỉ.
//  Giữ đúng căn cước của mô hình gốc (tuổi, nước da, kiểu tóc, râu, mũ); số đo gốc: docs/QUANG-HOC-MANIFEST.md §11.
//  khoi: khối mặt đo từ lưới gốc (nguoi-khoi.js); tám mô hình đời đầu mặt vỡ nát nên mượn, pha khối của người khác. mayY, mayN: lông mày cao / xếch (mm).
//  bang: đội băng / khăn màu sáng trên tóc đen (mép băng soát cả màu tóc cũ).
//  mep: màu tóc, râu cũ phải soát ở mép áo, ghi rõ khi không suy được từ màu tóc (1 bạc, −1 đen).
//  Màu là albedo tuyến tính. bong: độ bóng môi · dau: da dầu · rau: chân râu cạo · dayMay: mật độ và bề dày mày · trang: trang điểm 0 … 1 (viền mi, phấn mắt, da mịn) · cuoi: khoé miệng lúc nghỉ (−1 … 1)
// ============================================================================
const DEN = [0.0095, 0.0072, 0.0062], NAU = [0.026, 0.0125, 0.0088], TIEU = [0.17, 0.163, 0.155], BAC = [0.44, 0.425, 0.40], TRANG = [0.60, 0.58, 0.55];
const MN = [0.400, 0.180, 0.135], MNU = [0.46, 0.145, 0.115];
export const HO_SO = {
  hero_m: { khoi: [['npc_thusinh', 0.5], ['npc_phu', 0.3], ['npc_linh', 0.2]], q: { mayY: -1.6, mayN: 6.5, dai: 0.25, rong: -0.6, tran: -0.45, tuoi: 0.03, ham: 0.2, songMui: 0.5, cam: 0.3, may: 0.3, matXech: 0.7, matTo: 0.55, muiTo: -0.6 }, da: [0.60, 0.405, 0.275], toc: DEN, moi: MN, rau: 0.22, dayMay: 1.3 },
  hero_f: { khoi: [['npc_hautra', 0.6], ['npc_phunhan', 0.4]], q: { mayY: 0, dai: -0.2, rong: -0.7, tran: -0.4, nu: 1, ham: -1.1, cam: -0.2, matTo: 1.35, matXech: 0.3, songMui: 0.1, muiTo: -1.0, moiDay: 0.2, beo: -0.1, mayN: 3, mi: 0.8 }, da: [0.755, 0.555, 0.440], toc: DEN, moi: [0.52, 0.150, 0.125], bong: 0.8, mau: 1.1, trang: 0.8, dayMay: 1.05 },
  master: { khoi: [['npc_thay', 0.6], ['npc_ngu', 0.4]], q: { mayY: 0.5, dai: 0.7, rong: -0.3, tran: 0.5, tuoi: 0.92, songMui: 0.5, goMa: 0.5, beo: -0.3, may: 0.6 }, da: [0.52, 0.335, 0.230], toc: TRANG, moi: [0.36, 0.17, 0.13], dayMay: 1.2, mau: 1.05, rau: 0.8 },
  npc_villager: { khoi: [['npc_dan', 0.5], ['npc_daosi', 0.5]], q: { mayY: 0, dai: 0.5, rong: -0.2, tuoi: 0.72, goMa: 0.5, beo: -0.25, muiTo: 0.3, mayN: 1 }, da: [0.42, 0.245, 0.145], toc: TIEU, moi: [0.33, 0.15, 0.11], rau: 0.3, cuoi: 0.25 },
  npc_merchant: { khoi: [['npc_thuong', 0.35], ['npc_phu', 0.35], ['npc_dan', 0.3]], q: { mayY: 1.5, dai: -0.5, rong: 0.8, tran: -0.4, tuoi: 0.30, beo: 0.35, muiTo: 0.4, moiDay: 0.2, matTo: -0.3, mayN: 2, rang: 2.4 }, mo: 0.042, da: [0.50, 0.320, 0.205], toc: DEN, moi: MN, rau: 0.3, dau: 1, cuoi: 1.15, dayMay: 1.25 },
  npc_lao: { khoi: [['npc_ngu', 0.6], ['npc_thay', 0.4]], q: { mayY: 0, dai: 0.1, rong: 0.4, tran: 0.5, tuoi: 0.95, beo: -0.1, muiTo: 0.4 }, da: [0.44, 0.270, 0.170], toc: [0.15, 0.143, 0.137], moi: [0.33, 0.16, 0.12], loang: 1.2, rau: 0.7 },
  npc_ba: { khoi: [['npc_lang', 0.9]], q: { mayY: 1, dai: -0.4, rong: 0.1, nu: 1, tuoi: 0.95, beo: -0.15, goMa: 0.3 }, da: [0.52, 0.350, 0.235], toc: BAC, moi: [0.36, 0.17, 0.13], bong: 0.2, loang: 1.1, cuoi: 0.2 },
  npc_nu: { khoi: [['npc_phunhan', 0.55], ['npc_hautra', 0.45]], q: { mayY: -0.8, dai: -0.5, rong: -0.6, tran: -0.5, nu: 1, ham: -1.1, cam: -0.3, matTo: 1.5, muiTo: -1.0, mayN: 2.5, mi: 0.8 }, da: [0.74, 0.540, 0.425], toc: NAU, moi: [0.50, 0.175, 0.145], bong: 0.8, iris: [0.052, 0.025, 0.012], trang: 0.65, dayMay: 1.0 },
  npc_thay: { mep: 1, khoi: 'npc_thay', q: { mayY: 0.3, dai: 0.2, rong: 0.5, tuoi: 0.75, beo: 0.1, muiTo: 0.2 }, da: [0.50, 0.315, 0.205], toc: [0.56, 0.54, 0.51], moi: [0.37, 0.17, 0.13], mau: 1.1, rau: 0.9 },
  npc_dan: { mep: 1, khoi: 'npc_dan', q: { mayY: -0.4, dai: 0.3, rong: 0.6, tran: -0.6, tuoi: 0.48, goMa: 0.5, ham: 0.4, muiTo: 0.5, may: 0.5, beo: -0.1, mayN: 2, matTo: 0.2 }, da: [0.36, 0.205, 0.120], toc: DEN, moi: [0.31, 0.14, 0.105], dau: 1, dayMay: 1.4, rau: 0.8 },
  npc_thuong: { khoi: 'npc_thuong', q: { mayY: 2.6, mayN: 2, dai: -0.8, rong: 1.6, tran: -0.6, tuoi: 0.45, beo: 0.95, muiTo: 0.6, moiDay: 0.3, matTo: -0.4 }, da: [0.55, 0.355, 0.235], toc: [0.030, 0.027, 0.025], moi: MN, dau: 1, cuoi: 0.5, mau: 1.2, dayMay: 1.15, rau: 0.6 },
  npc_linh: { khoi: 'npc_linh', q: { mayY: 0, mayN: 3, dai: 0.5, rong: -0.1, tran: -0.4, tuoi: 0.10, ham: 0.5, cam: 0.3, songMui: 0.2, matXech: 0.5, matTo: 0.25 }, da: [0.47, 0.295, 0.185], toc: DEN, moi: MN, rau: 0.4, dau: 0.9, dayMay: 1.2 },
  npc_daosi: { khoi: 'npc_daosi', q: { mayY: 0, dai: 0.9, rong: -0.6, tuoi: 0.30, songMui: 0.3, goMa: 0.3, beo: -0.2, matXech: 0.5, matTo: 0.3, mayN: 3.5 }, da: [0.50, 0.325, 0.210], toc: DEN, moi: MN, rau: 0.8, dayMay: 1.35 },
  npc_be: { q: { mayY: 2, rong: 0.1, be: 1, nu: 0.4, beo: 0.45, ham: -0.5, cam: -0.5, matTo: 1.2, muiTo: -1.2 }, da: [0.70, 0.490, 0.360], toc: DEN, moi: [0.50, 0.19, 0.155], mau: 1.3, rau: 0, cuoi: 0.5, dayMay: 0.8 },
  npc_begai: { q: { mayY: 2, rong: 0.0, be: 1, nu: 0.9, beo: 0.40, ham: -0.6, cam: -0.6, matTo: 1.35, muiTo: -1.3 }, da: [0.725, 0.515, 0.385], toc: DEN, moi: [0.52, 0.19, 0.16], mau: 1.4, rau: 0, cuoi: 0.6, dayMay: 0.7, trang: 0.2 },
  npc_thusinh: { bang: 1, khoi: 'npc_thusinh', q: { mayY: -2.4, mayN: 5, dai: 0.1, rong: -0.9, tran: -0.2, nu: 0.2, ham: -0.4, cam: -0.1, songMui: 0.2, matTo: 0.7, beo: -0.2 }, da: [0.65, 0.455, 0.325], toc: [0.014, 0.009, 0.0072], moi: [0.43, 0.185, 0.145], rau: 0.08, dayMay: 1.3 },
  npc_phunhan: { khoi: 'npc_phunhan', q: { mayY: -2, dai: 0.2, rong: -0.6, nu: 1, tuoi: 0.08, ham: -1.0, songMui: 0.3, matTo: 1.2, matXech: 0.5, muiTo: -1.0, moiDay: 0.1, mayN: 3.5, mi: 0.85 }, da: [0.79, 0.595, 0.480], toc: DEN, moi: [0.52, 0.090, 0.078], bong: 0.7, mau: 0.85, trang: 1, dayMay: 1.05 },
  npc_phu: { bang: 1, khoi: 'npc_phu', q: { mayY: 1.2, mayN: 3, dai: 0.4, rong: 0.5, tran: -0.8, tuoi: 0.18, ham: 0.7, goMa: 0.5, muiTo: 0.6, cam: 0.4, may: 0.5, moiDay: 0.4, matTo: 0.25 }, da: [0.34, 0.190, 0.110], toc: DEN, moi: [0.30, 0.135, 0.10], rau: 0.5, dau: 1.1, dayMay: 1.35},
  npc_hautra: { khoi: 'npc_hautra', q: { mayY: 0.8, dai: -0.5, rong: 0, tran: -0.4, nu: 1, tuoi: 0.03, ham: -0.9, matTo: 1.3, beo: 0.15, moiDay: 0.2, muiTo: -0.8, mayN: 3, mi: 0.8 }, da: [0.725, 0.520, 0.400], toc: DEN, moi: [0.53, 0.105, 0.088], bong: 0.8, mau: 1.2, cuoi: 0.2, trang: 0.8, dayMay: 1.05 },
  npc_ngu: { mep: 1, khoi: 'npc_ngu', q: { mayY: 0, dai: 0.8, rong: -0.2, tuoi: 0.82, goMa: 0.5, beo: -0.3, songMui: 0.2, may: 0.4 }, da: [0.38, 0.215, 0.125], toc: TRANG, moi: [0.31, 0.14, 0.105], loang: 1.3, mau: 1.3, rau: 0.8 },
  npc_lang: { khoi: 'npc_lang', q: { mayY: 3, dai: -0.3, rong: 0.6, tran: -0.3, nu: 1, tuoi: 0.50, beo: 0.2, goMa: 0.3, muiTo: 0.2, matTo: 0.4, mayN: 2 }, da: [0.42, 0.260, 0.160], toc: DEN, moi: [0.36, 0.15, 0.115], bong: 0.3, trang: 0.35 },
  npc_quan: { khoi: 'npc_quan', q: { mayY: -1, mayN: 9, dai: 0.2, rong: 0.9, tran: -0.3, tuoi: 0.42, ham: 0.5, may: 0.7, songMui: 0.2, beo: 0.2, matXech: 0.6 }, da: [0.50, 0.320, 0.205], toc: DEN, moi: MN, rau: 0.9, dayMay: 1.45, cuoi: -0.3 },
};
/** Hai ma trận số của một đầu (nguoi-da.js đọc qua ảnh xương). M: mốc của khuôn, q: tham số đầy đủ, hat: số ngẫu nhiên riêng */
export function soDau(h, M, q, hat = 1.3, mau = null) {
  const da = mau || h.da; return [[...da, h.loang ?? 0.8, h.mau ?? 1, q.tuoi, h.dau ?? 0.75, h.rau ?? (q.nu > 0.5 || q.be ? 0 : 0.25), ...h.moi, h.bong ?? 0.5, hat, h.dayMay ?? 1, 0, 0],
    [M.xi, M.W, M.yo - M.yi, M.H, 0, 0, 0.30, 0, ...h.toc, 0, ...(h.iris || [0.034, 0.0165, 0.0088]), h.trang ?? 0]];
}
