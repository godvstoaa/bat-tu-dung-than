// ============================================================================
//  BẢN ĐỒ THEO VỊ TRÍ — chuỗi (THUẦN: không DOM, không three; chạy được trong node).
//  Nguồn là tiếng Việt. en / zh lấy ở MỤC EXACT của i18n/en-ui.js · zh-ui.js — không dựa vào dịch
//  ghép chữ (scripts/test-game-maps.mjs kiểm tra từng khoá ở đủ 3 ngôn ngữ). Tên dữ liệu (nhà, tầng,
//  đình, phòng, đồ…) đi qua T() như toàn game. Số động (tầng, kích thước, la bàn) dùng bảng nội tuyến
//  {vi,en,zh} qua L(). Thiết kế: output/flora-char-2026-11-25/design/maps-design.md §3.7.
// ============================================================================
import { L, tx, getLang } from '../i18n.js';

/** dịch một chuỗi nguồn tiếng Việt sang `lang` (mặc định: ngôn ngữ hiện tại) */
export const T = (vi, lang = getLang()) => tx(vi, lang);

/** Mọi chuỗi GIÁO DIỆN mà module tự viết (không kể tên dữ liệu). Khoá = tiếng Việt. */
export const K = Object.freeze({
  // tiêu đề / cấp bản đồ
  mapLot: 'Bản đồ khuôn viên',
  mapFloor: 'Bản đồ tầng',
  mapRoom: 'Bản đồ phòng',
  city: 'Thành phố',
  estate: 'Khuôn viên',
  close: 'Đóng',
  legend: 'Chú giải',
  youAreHere: 'Bạn đang ở đây',
  floorUnknown: 'Chưa rõ tầng',
  // nút
  zoomIn: 'Phóng to',
  zoomOut: 'Thu nhỏ',
  locateMe: 'Về vị trí của tôi',
  viewEstate: 'Xem khuôn viên',
  backToMyFloor: 'Về tầng đang đứng',
  preview: 'Đang xem trước',
  floorBelow: 'Tầng dưới',
  floorAbove: 'Tầng trên',
  pickFloor: 'Chọn tầng xem mặt bằng',
  pickBuilding: 'Chọn công trình',
  // danh sách
  buildings: 'Công trình',
  // cấp 1 — khuôn viên
  fence: 'Tường rào',
  gate: 'Cổng',
  mainGate: 'CỔNG CHÍNH',
  sideGate: 'Cổng phụ',
  path: 'Lối đi',
  water: 'Nước',
  tree: 'Cây',
  mound: 'Gò',
  pavilion: 'Đình',
  tower: 'Tháp',
  lou: 'Lầu',
  house: 'Nhà',
  courtyard: 'Sân',
  garden: 'Vườn',
  bridge: 'Cầu',
  fountain: 'Đài phun',
  rockery: 'Giả sơn',
  podium: 'Thềm',
  island: 'Đảo',
  // cấp 2 — mặt bằng tầng
  wall: 'Vách tường',
  door: 'CỬA VÀO',
  backDoor: 'CỬA SAU',
  stairUp: 'Thang lên',
  stairDown: 'Thang xuống',
  stairMagic: 'Thang phép',
  portal: 'Cổng dịch chuyển',
  keepClear: 'Vùng để trống',
  furniture: 'Nội thất',
  placed: 'Đồ đã bày',
  railing: 'Lan can',
  gallery: 'Hành lang',
  schematic: 'Sơ đồ',
  // cấp 3 — phòng lưới
  exit: 'Lối ra',
  spots: 'Điểm tương tác',
  spotOwner: 'Chủ tiệm',
  spotWare: 'Hàng bày bán',
  spotSvc: 'Dịch vụ',
  spotJob: 'Bàn chiếu công',
  spotUse: 'Đồ dùng',
  spotPray: 'Bàn thờ',
  spotHome: 'Nhà ở',
  // dạng khuôn viên / phòng
  tien: 'Tiên phủ',
  mansion: 'Biệt phủ',
  villa: 'Biệt thự',
  shop: 'Cửa hàng',
  home: 'Nhà riêng',
  temple: 'Miếu',
  // phím tắt (chỉ hiện trên máy có bàn phím)
  keyClose: 'M · Esc đóng bản đồ',
  keyFloor: '[ · ] đổi tầng',
  keyZoom: '+ · − phóng to / thu nhỏ',
  keyUp: 'Backspace lên cấp trên',
  // la bàn / chú giải vẽ trên canvas
  up: 'LÊN',
  down: 'XUỐNG',
  ground: 'Tầng trệt',
  deck: 'Vọng Đài',
});

/** Bảng nội tuyến cho số động (qua L()) — không cần mục trong gói ngôn ngữ. */
export const TPL = Object.freeze({
  floorN: { vi: 'Tầng {n}', en: 'Floor {n}', zh: '第{n}层' },
  floors: { vi: '{n} tầng', en: '{n} floors', zh: '{n} 层' },
  floorOne: { vi: '{n} tầng', en: '{n} floor', zh: '{n} 层' },
  size: { vi: '{a} × {b} m', en: '{a} × {b} m', zh: '{a} × {b} 米' },
  north: { vi: 'B', en: 'N', zh: '北' },
  metres: { vi: '{n} m', en: '{n} m', zh: '{n} 米' },
  labelValue: { vi: '{a}: {b}', en: '{a}: {b}', zh: '{a}：{b}' },
  upMeters: { vi: '+{y} m', en: '+{y} m', zh: '+{y} 米' },
});

const num = (v) => (Number.isFinite(Number(v)) ? String(Math.round(Number(v) * 10) / 10) : '—');

/** điền số vào bảng nội tuyến: fill(TPL.floorN, {n: 3}, 'en') → 'Floor 3' */
export const fill = (tpl, vars, lang = getLang()) => L(tpl, lang).replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

/**
 * Nhãn tầng. Nhà trong thành theo hồ sơ kiến trúc (estate-walk-ui.js:332): trệt = «Tầng trệt», trên = «Tầng 2»…
 * Lầu tiên phủ theo bảng «Thang phép» (main.js › tienLift): «Tầng 1»… «Tầng 10», nóc = «Vọng Đài».
 */
export const floorLabel = (i, lang = getLang()) => (i > 0 ? fill(TPL.floorN, { n: i + 1 }, lang) : T(K.ground, lang));
export const towerFloorLabel = (k, lang = getLang()) => (k >= 10 ? T(K.deck, lang) : fill(TPL.floorN, { n: k + 1 }, lang));
export const floorsText = (n, lang = getLang()) => fill(n === 1 ? TPL.floorOne : TPL.floors, { n }, lang);
export const sizeText = (w, d, lang = getLang()) => fill(TPL.size, { a: num(w), b: num(d) }, lang);
export const heightText = (y, lang = getLang()) => fill(TPL.upMeters, { y: num(y) }, lang);
export const northText = (lang = getLang()) => L(TPL.north, lang);

/** nhãn loại điểm tương tác theo `spot.kind` (rooms.js / interior-build.js) */
export const SPOT_LABEL = Object.freeze({ owner: K.spotOwner, ware: K.spotWare, svc: K.spotSvc, job: K.spotJob, use: K.spotUse, pray: K.spotPray, home: K.spotHome });
/** nhãn loại phòng lưới theo `room.kind` */
export const ROOM_LABEL = Object.freeze({ shop: K.shop, home: K.home, temple: K.temple });

/** Tên lầu tiên phủ bỏ đuôi «(10 tầng)» — số tầng hiển thị riêng (tienphu/plan.js:69). */
export const towerBaseName = (name) => String(name || '').replace(/\s*\(10 tầng\)\s*$/, '');
