/** Tầm nhìn theo cao độ người chơi: đang ngự kiếm thì nhà không còn che mặt đất → chợ hiện xa hơn (k), còn bậc chi tiết tính theo cự ly BA CHIỀU (alt).
 *  index.js đặt mỗi khung; citydress3d.js, cityblocks3d.js, moc.js đọc. Quang Học tắt thì giữ nguyên 1 / 0 / on = false. */
export const TAM = { k: 1, alt: 0, x: 0, z: 0, on: false, viec: 0 };
const VIEC = [];
/** Giao việc dựng nền: f() làm MỘT mẩu nhỏ, trả true khi hết. index.js cho chạy vài mili giây mỗi khung. */
export const giao = (f) => { VIEC.push(f); TAM.viec = VIEC.length; };
export function chay(ms) { if (!VIEC.length) return; const t0 = performance.now(); while (VIEC.length && performance.now() - t0 < ms) if (VIEC[0]()) VIEC.shift(); TAM.viec = VIEC.length; }
