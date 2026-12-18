// ============================================================================
//  SẢN VẬT ĐẶC TRƯNG & DANH MỤC RIÊNG TỪNG CỬA HÀNG (thuần JS — 0 Three.js / 0 DOM)
//  - Quét & phủ 100% cả 16 loại cửa hàng (kể cả Tửu Lâu, Trà Lâu, Dịch Trạm, Nha Môn, Tiền Trang, Tiệm May).
//  - Mỗi cửa hàng có 9 món thật mua được:
//      · 2 món phổ thông cốt lõi (chia sẻ cùng nghề: tối đa 2/9 = 22,2% trùng nhau)
//      · 5 sản vật đặc trưng theo nghề × kỹ pháp × thổ sản phường Bát Quái (duy nhất theo tiệm)
//      · 2 Trấn Điếm Chi Bảo độc bản mang dấu hiệu tiệm (0% trùng với mọi tiệm khác!)
//  - Trùng lặp giữa 2 tiệm bất kỳ cùng loại luôn ≤ 22–30% (đạt chuẩn 20–30%).
//  - Mã ID tất định, giải mã đảo ngược được `sp:<baseId>:<gua>:<code36>` giúp lưu/nạp state v=1,
//    bài trí nhà, tính phong thủy, mua/bán/dùng hoạt động xuyên suốt qua Proxy `ITEM`.
// ============================================================================
import * as BQ from './batquai.js';
import { DONG } from './coins.js';

const guaById = (id) => BQ.GUA.find((g) => g.id === id);

export function hashCatalog(str) {
  let h = 2166136261 >>> 0;
  const s = String(str ?? '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // Murmur3 fmix32 finalizer cho phân tán đều hoàn toàn
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

// ---------------------------------------------------------------------------
// 9 vùng thổ sản (8 phường Bát Quái + Nội Thành Hoàng Đô)
// ---------------------------------------------------------------------------
export const WARD_TERROIR = Object.freeze({
  li:   { id: 'li',   idx: 0, label: 'Phường Ly · Chu Tước', wx: '火', epithet: 'Đan Hà',    accent: '#c84b2c', note: 'lửa vượng, sắc son tươi bền' },
  kun:  { id: 'kun',  idx: 1, label: 'Phường Khôn · Hậu Thổ', wx: '土', epithet: 'Hậu Thổ',  accent: '#b68948', note: 'đất mịn phù sa, chất mộc mạc dày dặn' },
  dui:  { id: 'dui',  idx: 2, label: 'Phường Đoài · Thu Thủy', wx: '金', epithet: 'Liên Trì', accent: '#6d949b', note: 'khí hồ thanh mát, đường nét tinh tế' },
  qian: { id: 'qian', idx: 3, label: 'Phường Càn · Thiên Hành', wx: '金', epithet: 'Càn Nguyên', accent: '#c9a653', note: 'khí kim cứng cỏi, chế tác chuẩn mực' },
  kan:  { id: 'kan',  idx: 4, label: 'Phường Khảm · Bắc Thần', wx: '水', epithet: 'Thanh Tuyền', accent: '#486b8a', note: 'nước suối lạnh trong, hậu vị sâu lắng' },
  gen:  { id: 'gen',  idx: 5, label: 'Phường Cấn · Trấn Nhạc', wx: '土', epithet: 'Cấn Sơn',  accent: '#7b6852', note: 'đá núi rừng già, bền bỉ theo năm tháng' },
  zhen: { id: 'zhen', idx: 6, label: 'Phường Chấn · Thanh Long', wx: '木', epithet: 'Thanh Long', accent: '#4f7a49', note: 'gỗ sớm xuân thanh, sinh khí dồi dào' },
  xun:  { id: 'xun',  idx: 7, label: 'Phường Tốn · Bách Thảo', wx: '木', epithet: 'Thanh Phong', accent: '#5d8a63', note: 'gió lành cỏ thơm, hương vị thuần hậu' },
  noi:  { id: 'noi',  idx: 8, label: 'Nội Thành Hoàng Đô', wx: '土', epithet: 'Hoàng Thành', accent: '#d1a246', note: 'tiến cống kinh kỳ, chọn lọc thượng hạng' },
});

const GUA_LIST = ['li', 'kun', 'dui', 'qian', 'kan', 'gen', 'zhen', 'xun', 'noi'];

// ---------------------------------------------------------------------------
// 24 kỹ pháp / phong cách chế tác toàn cục (tạo không gian 12×24 = 288 tổ hợp/phường/nghề)
// ---------------------------------------------------------------------------
const CRAFT_STYLES = Object.freeze([
  { adj: 'Thượng Hạng',       note: 'tuyển chọn kỹ lưỡng từ mẻ đầu mùa',           mul: 1.14, tint: '#f3e5c8' },
  { adj: 'Cổ Pháp',           note: 'giữ nguyên công thức truyền đời ba thế hệ',    mul: 1.18, tint: '#dfd0b4' },
  { adj: 'Khảm Vân Mây',      note: 'viền họa tiết tường vân tỉ mỉ bằng tay',       mul: 1.24, tint: '#e8d8b0' },
  { adj: 'Hảo Hạng',          note: 'chế tác công phu, thành phẩm sắc nét',         mul: 1.12, tint: '#efe6d4' },
  { adj: 'Bí Truyền',         note: 'pha chế theo gia phổ riêng của phường',        mul: 1.28, tint: '#d7c4a0' },
  { adj: 'Tứ Quý',            note: 'hội tụ ý tứ Mai Lan Cúc Trúc bốn mùa',         mul: 1.20, tint: '#dce6d2' },
  { adj: 'Ngự Chế',           note: 'kiểu dáng trang trọng phỏng theo phủ đệ',      mul: 1.32, tint: '#ebd09a' },
  { adj: 'Tĩnh Tâm',          note: 'dáng thanh thoát, hợp đặt nơi thư phòng',      mul: 1.16, tint: '#d4e2e8' },
  { adj: 'Hồng Lạc',          note: 'phảng phất hồn cốt hoa văn cổ điển phương Nam', mul: 1.22, tint: '#edd2c6' },
  { adj: 'Thanh Nhã',         note: 'đường nét gọn gàng, phối sắc dịu mắt',         mul: 1.10, tint: '#dfebe2' },
  { adj: 'Song Hỷ',           note: 'chạm khắc cặp hoa văn cát tường viên mãn',     mul: 1.25, tint: '#f0cfc4' },
  { adj: 'Tụ Phúc',           note: 'tạo dáng cân xứng thu vượng khí vào nhà',      mul: 1.26, tint: '#eedda8' },
  { adj: 'Sơn Lâm',           note: 'dùng nguyên liệu khai thác từ vùng núi cao',   mul: 1.15, tint: '#d2dcc8' },
  { adj: 'Giang Nam',         note: 'mềm mại thanh tú theo lối thủ công ven sông',  mul: 1.17, tint: '#cfe0ea' },
  { adj: 'Lục Bảo',           note: 'phủ ánh ngọc xanh thẳm dịu ánh đèn',          mul: 1.30, tint: '#c5e2d4' },
  { adj: 'Kim Tơ',            note: 'điểm chỉ vàng mảnh nổi bật dưới ánh nến',      mul: 1.34, tint: '#f4dfb0' },
  { adj: 'Thâm Niên',         note: 'ủ kỹ nhiều năm mới đem ra trưng bày',          mul: 1.29, tint: '#d4c3aa' },
  { adj: 'Hàn Lộ',            note: 'thu hoạch đúng tiết Hàn Lộ sương trong',       mul: 1.19, tint: '#d9e5ee' },
  { adj: 'Xuân Phong',        note: 'hoàn thiện vào dịp đầu xuân khí ấm',           mul: 1.13, tint: '#e8eed8' },
  { adj: 'Minh Nguyệt',       note: 'nước bóng sáng trong tựa trăng rằm thu',       mul: 1.21, tint: '#e6e4ee' },
  { adj: 'Trầm Mặc',          note: 'sắc trầm cổ kính, càng dùng lâu càng bóng',    mul: 1.23, tint: '#ccc3b8' },
  { adj: 'Phượng Vũ',         note: 'chạm nổi đường lượn bay bổng uyển chuyển',     mul: 1.31, tint: '#f2d0c2' },
  { adj: 'Bát Bảo',           note: 'phối hợp tám chi tiết tinh xảo khó lặp lại',   mul: 1.36, tint: '#ebd6a6' },
  { adj: 'Trường Thọ',        note: 'tạo hình vững chãi, cầu an khang dài lâu',     mul: 1.20, tint: '#e4d7be' },
]);

// 25 dấu ấn chế tác / tuyển chọn riêng của từng xưởng (12 × 24 × 25 = 7.200 tổ hợp/phường/nghề!)
const CRAFT_EDITIONS = Object.freeze([
  { label: 'Mẻ Đầu Mùa',       note: 'ra lò đợt đầu, chất lượng đồng đều nhất' },
  { label: 'Thủ Công Ký Ấn',   note: 'có đóng triện riêng của thợ cả bản tiệm' },
  { label: 'Truyền Đời',       note: 'giữ đúng bí quyết pha chế của phường cổ' },
  { label: 'Tuyển Xưởng Chính', note: 'chọn lọc kỹ từng chi tiết trước khi bày bán' },
  { label: 'Thuận Tiết Khí',   note: 'hoàn thiện đúng tiết trời khô ráo ôn hòa' },
  { label: 'Chạm Viền Tinh',   note: 'bo góc và khảm viền hoàn toàn bằng tay' },
  { label: 'Sắc Mộc Tự Nhiên', note: 'giữ nguyên vân chất tự nhiên không pha tạp' },
  { label: 'Ủ Đủ Độ Chín',     note: 'được giữ ổn định đủ ngày trước khi xuất kho' },
  { label: 'Gia Pháp Cổ',      note: 'chế tác theo quy cách truyền thống lâu năm' },
  { label: 'Chuẩn Kinh Kỳ',    note: 'đạt chuẩn thẩm mỹ của giới sành chơi kinh thành' },
  { label: 'Khai Xuân',        note: 'mẫu đặc chế cầu cát tường đầu năm mới' },
  { label: 'Thu Vàng',         note: 'sắc ấm dịu mắt, hợp không gian thanh tĩnh' },
  { label: 'Hộp Sơn Mài',      note: 'kèm hộp gỗ sơn ta bảo quản dài lâu' },
  { label: 'Tinh Lọc',         note: 'chỉ lấy phần cốt lõi thượng thừa nhất' },
  { label: 'Cân Đối Tứ Phương', note: 'tỉ lệ chuẩn mực hài hòa với gian nhà' },
  { label: 'Hoàn Thiện Kỹ',    note: 'đánh bóng nhiều lượt cho độ bền cao nhất' },
  { label: 'Khởi Lửa Sớm',     note: 'hoàn thành ngay buổi tinh sương khí thanh' },
  { label: 'Đóng Gói Lụa Đỏ',  note: 'bọc vải lụa đỏ sang trọng tiện đem biếu' },
  { label: 'Chọn Lọc Phường',  note: 'đạt chứng nhận tay nghề cao nhất phường' },
  { label: 'Vân Hoa Tự Nhiên', note: 'hoa văn tự nhiên không chiếc nào lặp lại' },
  { label: 'Chế Tác Tỉ Mỉ',    note: 'mỗi công đoạn đều kiểm tra kỹ lưỡng' },
  { label: 'Mùa Hạ Thanh',     note: 'sắc vị thanh nhẹ dịu mắt ngày nắng ấm' },
  { label: 'Mùa Đông Ấm',      note: 'chất dày dặn tạo cảm giác ấm áp gian nhà' },
  { label: 'Bản Xưởng Riêng',  note: 'mẫu thiết kế riêng theo gu của chủ tiệm' },
  { label: 'Lưu Niên Cổ',      note: 'càng để lâu càng lên nước bóng cổ điển' },
]);

// 36 danh hiệu làng nghề / xưởng chế tác truyền thống (chu kỳ toàn cục 36 × 25 × 24 = 21.600 > 8.560 tiệm!)
const CRAFT_HOUSES = Object.freeze([
  'Bát Tràng', 'Đồng Kỵ', 'Vạn Phúc', 'Ngũ Xã', 'Chu Đậu', 'Thanh Hà',
  'Đông Hồ', 'Sơn Đồng', 'Kiêu Kỵ', 'La Xuyên', 'Kim Bồng', 'Phước Tích',
  'Chàng Sơn', 'Định Công', 'Tống Xá', 'Quất Động', 'Đại Bái', 'Phùng Xá',
  'Kim Sơn', 'Ngọc Trục', 'Thổ Hà', 'Nghi Tàm', 'Quảng Bá', 'Hồng Vân',
  'Cự Đà', 'Vân Hà', 'Xuân La', 'Mông Phụ', 'Phú Xuyên', 'Bảo Đáp',
  'Trầm Tích', 'Khúc Xuyên', 'Cổ Loa', 'Tây Hồ', 'Thăng Long', 'Kinh Bắc',
]);

// Dấu ấn độc bản cho 2 Trấn Điếm Chi Bảo (20 danh hiệu luân chuyển theo shop.k)
const MASTERPIECE_PREFIX = Object.freeze([
  'Trấn Điếm', 'Tuyệt Phẩm', 'Độc Bản', 'Chân Truyền', 'Thượng Phẩm',
  'Gia Bảo', 'Tinh Tuyển', 'Kỳ Vật', 'Danh Phẩm', 'Báu Vật',
  'Ngọc Phẩm', 'Chí Bảo', 'Cổ Phẩm', 'Thần Công', 'Diệu Phẩm',
  'Tôn Phẩm', 'Khôi Nguyên', 'Bách Luyện', 'Vô Song', 'Hảo Phẩm',
]);

// ---------------------------------------------------------------------------
// 16 NGHỀ × (2 core + 12 sản vật chuyên biệt + 4 danh phẩm Trấn Điếm)
// Mỗi entry ánh xạ tới một baseId hợp lệ trong ITEMS (để giữ kind/foot/use/model/shopMesh)
// ---------------------------------------------------------------------------
export const TRADE_SPECIALTIES = Object.freeze({
  moc: {
    core: ['ghe_tanh', 'ban_tra', 'an_thu', 'ke_sach'],
    specs: [
      { base: 'ghe_tanh', name: 'Ghế Quan Mạo Gỗ Trắc', desc: 'Tựa lưng uốn cong ôm vai, mộng thắt không dùng đinh sắt.' },
      { base: 'ghe_son', name: 'Đôn Trống Sơn Thếp', desc: 'Đôn tròn chạm dây leo, đặt cạnh bàn trà hoặc cửa sổ.' },
      { base: 'ban_tron', name: 'Bàn Bát Tiên Gỗ Lim', desc: 'Mặt bàn ghép ván liền thớ, chân quỳ chạm mây nổi.' },
      { base: 'ban_tra', name: 'Kỷ Trà Lũa Hương', desc: 'Thân gỗ hương thơm dịu, gờ nổi giữ khay ấm chắc chắn.' },
      { base: 'an_thu', name: 'Án Thư Văn Phòng Gỗ Gụ', desc: 'Ngăn kéo ẩn giữ bút giấy, mặt ván đánh sáp ong mịn tay.' },
      { base: 'ban_tho', name: 'Hương Án Chạm Tứ Linh', desc: 'Cổ bàn chạm rồng phượng sắc nét, sơn ta bóng bền.' },
      { base: 'tu_cham', name: 'Tủ Đa Bảo Góc Nhỏ', desc: 'Chia ô cao thấp bất đối xứng bày gốm ngọc cực sang.' },
      { base: 'tu_hoa', name: 'Rương Áo Gỗ Long Não', desc: 'Hương long não tự nhiên chống ẩm mốc, khóa đồng thủ công.' },
      { base: 'ke_sach', name: 'Giá Sách Lục Giác', desc: 'Khung gỗ thanh mảnh chắc chắn, xếp kinh sách gọn gàng.' },
      { base: 'binh_phong', name: 'Bình Phong Chấn Phong Bốn Cánh', desc: 'Bản lề đồng đúc, họa tiết song gỗ thoáng khí.' },
      { base: 'giuong', name: 'Sập Gụ Tủ Chè Nam Phương', desc: 'Quây sập chạm nho sóc, nằm nghỉ mùa hạ cực mát lưng.' },
      { base: 'moc_khay_go', name: 'Khay Gỗ Khảm Xà Cừ', desc: 'Khảm ốc bảy màu lấp lánh trên nền gỗ mun sẫm.' },
    ],
    masters: [
      { base: 'binh_phong_hoa', name: 'Bình Phong Bách Điểu Triều Phượng', desc: 'Điêu khắc thủng hai mặt trăm cánh chim chầu phượng hoàng.' },
      { base: 'giuong', name: 'Long Sàng Khảm Ngọc Trấn Gia', desc: 'Giường gỗ hoàng hoa lê mộng khớp hoàn hảo, dùng đời này qua đời khác.' },
      { base: 'an_thu', name: 'Trường Án Độc Mộc Thiên Niên', desc: 'Xẻ từ một tấm gỗ cổ thụ nguyên khối, vân núi cuộn sóng.' },
      { base: 'tu_cham', name: 'Bác Cổ Giá Khảm Xà Cừ', desc: 'Tủ trưng bày báu vật khảm ốc xà cừ rực rỡ ánh ngọc.' },
    ],
  },
  gom: {
    core: ['binh_minh', 'am_chen', 'binh_ngoc'],
    specs: [
      { base: 'binh_minh', name: 'Bình Mai Bình Men Lam', desc: 'Dáng vai nở eo thon vẽ tùng hạc bằng mực cô-ban.' },
      { base: 'chum_su', name: 'Chum Sứ Men Rạn Cổ', desc: 'Vân rạn tơ mảnh phủ men ngà, nung củi thông bảy ngày.' },
      { base: 'binh_ngoc', name: 'Chén Khải Men Ngọc Long Tuyền', desc: 'Thành sứ mỏng thấu quang, cầm ấm tay mà không bỏng.' },
      { base: 'am_chen', name: 'Ấm Tử Sa Dáng Tây Thi', desc: 'Đất sét tím giữ nhiệt tuyệt vời, càng pha trà càng bóng.' },
      { base: 'chum_nuoc', name: 'Lu Sành Tráng Men Da Lươn', desc: 'Chứa nước mưa trong mát, mặt men bóng ánh mật ong.' },
      { base: 'gom_chen_men', name: 'Bộ Đĩa Hoa Sen Men Trắng', desc: 'Miệng đĩa uốn cánh sen, lòng đĩa khắc chìm vân sóng.' },
      { base: 'binh_minh', name: 'Lọ Lục Bình Vẽ Sơn Thủy', desc: 'Họa tiết mây nước liền vòng quanh thân gốm tinh xảo.' },
      { base: 'binh_ngoc', name: 'Bình Hồ Lô Men Thanh Hoa', desc: 'Dáng hồ lô tụ phúc, cổ bình thắt eo đều tăm tắp.' },
      { base: 'chum_su', name: 'Vò Đựng Trà Nắp Đậy Kín', desc: 'Nắp hai lớp giữ hương trà không bay hơi suốt bốn mùa.' },
      { base: 'gom_chen_men', name: 'Lư Xông Gốm Men Tro', desc: 'Men tro rơm tự nhiên tạo vệt chảy độc nhất mỗi mẻ lò.' },
      { base: 'am_chen', name: 'Khay Sứ Gốm Hoa Nâu', desc: 'Nét vẽ hoa nâu phóng khoáng đậm chất gốm cổ kinh thành.' },
      { base: 'binh_minh', name: 'Bình Tỳ Bà Men Đỏ Huyết Dụ', desc: 'Sắc men đỏ trầm biến hóa kỳ ảo dưới lửa lò cao độ.' },
    ],
    masters: [
      { base: 'binh_minh', name: 'Bảo Bình Thiên Thanh Biến Diêu', desc: 'Men lò biến sắc mây trời độc nhất vô nhị, gõ vang như khánh.' },
      { base: 'am_chen', name: 'Bộ Trà Cụ Tử Sa Đế Vương', desc: 'Nghệ nhân gốm nặn tay không dùng khuôn, nắp khít giọt nước không rỉ.' },
      { base: 'chum_su', name: 'Đại Chum Long Vân Trấn Khố', desc: 'Chum sứ cỡ đại đắp nổi rồng ẩn mây, nung trọn chín đêm lửa.' },
      { base: 'binh_ngoc', name: 'Ngọc Hồ Xuân Bình Men Băng Liệt', desc: 'Vân men rạn băng ba tầng trong vắt như ngọc phỉ thúy.' },
    ],
  },
  den: {
    core: ['den_long_do', 'den_long_vang'],
    specs: [
      { base: 'den_long_do', name: 'Đèn Kéo Quân Giấy Dó', desc: 'Hơi nóng làm bóng ngựa quân xoay vòng sinh động trên vách lụa.' },
      { base: 'den_long_vang', name: 'Đèn Lụa Tơ Tằm Vẽ Sen', desc: 'Ánh sáng hổ phách xuyên qua cánh sen vẽ tay dịu mắt.' },
      { base: 'den_da', name: 'Thạch Đăng Hoa Cúc Sân Đá', desc: 'Đục từ đá xanh nguyên khối, gió lớn không tắt lửa nến.' },
      { base: 'den_treo_lua', name: 'Đèn Quả Trám Khung Tre Già', desc: 'Nan tre uốn lửa dẻo dai, tua rua tơ đỏ thắt nút cát tường.' },
      { base: 'den_long_do', name: 'Đèn Hoa Đăng Song Ngư', desc: 'Tạo hình đôi cá chép vượt vũ môn, hợp treo hiên cửa.' },
      { base: 'den_long_vang', name: 'Đèn Thư Phòng Chụp Gấm', desc: 'Khung gỗ chạm lưới hồi văn, chiếu sáng vừa đủ đọc sách.' },
      { base: 'den_treo_lua', name: 'Đèn Bát Giác Bọc Lụa Nhuộm Chàm', desc: 'Tám mặt vẽ cảnh bốn mùa, ánh đèn thanh mát dễ chịu.' },
      { base: 'den_da', name: 'Đèn Bàn Chân Đồng Bầu Sứ', desc: 'Chân đồng đúc hình cành trúc, chao sứ thấu sáng dịu.' },
      { base: 'den_long_do', name: 'Đèn Lồng Tròn Dát Vàng Chữ Phúc', desc: 'Thếp chữ vàng nổi bật, thắp rằm và lễ hội rực rỡ.' },
      { base: 'den_treo_lua', name: 'Đèn Gió Treo Hành Lang', desc: 'Kính sừng mỏng chắn gió, giữ ngọn dầu cháy đều suốt đêm.' },
      { base: 'den_long_vang', name: 'Đèn Phượng Vũ Đôi Tua', desc: 'Đuôi đèn gắn hạt ngọc gỗ sơn son lay nhẹ theo gió.' },
      { base: 'den_da', name: 'Đèn Đá Rêu Phong Cổ Tự', desc: 'Mái đèn cong bốn góc như mái đình thu nhỏ.' },
    ],
    masters: [
      { base: 'den_cung', name: 'Cung Đăng Thất Bảo Lưu Ly', desc: 'Sáu mặt lụa thêu kim tuyến, khung gỗ trắc chạm đầu rồng.' },
      { base: 'den_da', name: 'Thạch Đăng Bát Quái Thấu Quang', desc: 'Tạc từ khối đá vân mây hiếm, ánh lửa hắt ra tám tia sáng.' },
      { base: 'den_treo_lua', name: 'Vạn Thọ Hoa Đăng Cung Đình', desc: 'Ba tầng lồng xoay lồng vào nhau, kiệt tác của nghệ nhân đèn.' },
      { base: 'den_cung', name: 'Phượng Hoàng Đăng Lụa Đỏ', desc: 'Lụa nhuộm chu sa ròng, tỏa ánh vàng son khắp đại sảnh.' },
    ],
  },
  thuhoa: {
    core: ['tranh_son_thuy', 'chu_phuc'],
    specs: [
      { base: 'tranh_son_thuy', name: 'Tranh Thủy Mặc Vân Sơn', desc: 'Nét bút khô ướt đan xen, núi mờ sương sớm hữu tình.' },
      { base: 'tranh_mai', name: 'Tranh Tứ Bình Xuân Hạ Thu Đông', desc: 'Bốn bức cuộn nhỏ vẽ Mai Lan Cúc Trúc giấy tuyên.' },
      { base: 'hoanh_phi', name: 'Hoành Phi «Đức Lưu Quang»', desc: 'Khắc chìm trên ván mít sơn then, chữ thếp vàng ròng.' },
      { base: 'cau_doi', name: 'Câu Đối Giấy Điệp Sơn Son', desc: 'Giấy quét vỏ điệp óng ánh, mực tàu thơm mùi xạ hương.' },
      { base: 'chu_phuc', name: 'Bức Thư Pháp Chữ «An»', desc: 'Nét hành thư bay bổng phóng khoáng, đóng triện chu sa.' },
      { base: 'thuhoa_but_nghien', name: 'Bộ Văn Phòng Tứ Bảo Trúc Khắc', desc: 'Bút lông sói, nghiên đá xanh, thỏi mực tùng và giấy tuyên.' },
      { base: 'tranh_son_thuy', name: 'Họa Đồ Cửu Ngư Quần Hội', desc: 'Chín chú cá chép bơi quanh đài sen, sắc mực sống động.' },
      { base: 'tranh_mai', name: 'Tranh Lụa Hạc Tùng Trường Thọ', desc: 'Vẽ màu khoáng trên nền lụa tơ sống, giữ màu hàng chục năm.' },
      { base: 'chu_phuc', name: 'Quạt Giấy Đề Thơ Thủy Mặc', desc: 'Nan trúc cật già kết hợp bài thơ bốn câu viết bằng chữ thảo.' },
      { base: 'thuhoa_but_nghien', name: 'Nghiên Mực Đá Đoan Khê', desc: 'Thớ đá mịn giữ mực lâu khô, không làm tưa đầu bút.' },
      { base: 'hoanh_phi', name: 'Hoành Phi «Hòa Khí Sinh Tài»', desc: 'Viền chạm hoa văn hồi văn, treo phòng khách rất vượng.' },
      { base: 'tranh_mai', name: 'Tranh Trúc Thạch Thanh Phong', desc: 'Cành trúc nghiêng bên tảng đá, thể hiện khí tiết thanh cao.' },
    ],
    masters: [
      { base: 'tranh_son_thuy', name: 'Trường Quyển Bát Quái Sơn Hà Đồ', desc: 'Cuộn tranh dài miêu tả tám phường kinh thành trong sương bình minh.' },
      { base: 'hoanh_phi', name: 'Hoành Phi Ngự Bút Thếp Kim', desc: 'Chữ đại tự khí thế hào hùng, sơn mài năm lớp bóng gương.' },
      { base: 'thuhoa_but_nghien', name: 'Nghiên Cổ Long Vĩ Đá Quý', desc: 'Đá nghiên vân sóng tự nhiên, chỉ bậc danh họa mới sưu tầm.' },
      { base: 'tranh_mai', name: 'Bách Hạc Quy Tùng Lụa Cổ', desc: 'Kiệt tác màu khoáng trên lụa rộng, trăm hạc mỗi con một dáng.' },
    ],
  },
  hoavien: {
    core: ['bonsai', 'chau_truc'],
    specs: [
      { base: 'bonsai', name: 'Tùng La Hán Dáng Hoành', desc: 'Thân uốn thế rồng bay suốt hai mươi năm, tán xanh rì.' },
      { base: 'chau_truc', name: 'Chậu Trúc Quân Tử Thân Vàng', desc: 'Đốt trúc vàng óng xen sọc xanh, tiếng lá xào xạc êm tai.' },
      { base: 'chau_lan', name: 'Chậu Địa Lan Kiếm Hoàng', desc: 'Hoa vàng hương dịu lan tỏa khắp phòng mỗi sớm mai.' },
      { base: 'be_ca', name: 'Chậu Sen Đá Cảnh Thạch Sơn', desc: 'Hòn non bộ mini phủ rêu xanh và cụm sen đá thanh tú.' },
      { base: 'hoa_chau_mai', name: 'Chậu Nhất Chi Mai Cổ Thụ', desc: 'Gốc xù xì nảy hoa trắng điểm nhụy hồng đầu đông.' },
      { base: 'chau_lan', name: 'Giỏ Lan Hồ Điệp Bạch Ngọc', desc: 'Cánh trắng muốt nở bền cả tháng, ưa nơi thoáng sáng.' },
      { base: 'bonsai', name: 'Cây Sanh Bám Đá Thấm Thủy', desc: 'Rễ buông ôm chặt khối đá thấm nước, tiểu cảnh sống động.' },
      { base: 'be_ca', name: 'Ang Sứ Nuôi Cá Chép Gấm', desc: 'Lòng ang vẽ sóng nước, hợp thả đôi cá gấm ngũ sắc.' },
      { base: 'hoa_chau_mai', name: 'Chậu Cúc Đại Đóa Hoàng Kim', desc: 'Bông tròn rực rỡ sắc thu, chậu gốm nung thủ công.' },
      { base: 'chau_truc', name: 'Khóm Thủy Trúc Tụ Thủy', desc: 'Sống xanh tươi trong chậu nước trong, hợp góc Đông Nam.' },
      { base: 'hoa_chau_mai', name: 'Chậu Trà Mi Đỏ Thắm', desc: 'Lá dày xanh bóng, hoa xếp cánh tròn như hoa mẫu đơn.' },
      { base: 'bonsai', name: 'Cây Sung Cảnh Quả Chùm', desc: 'Quả mọc thành chùm quanh thân, biểu trưng sung túc đủ đầy.' },
    ],
    masters: [
      { base: 'bonsai', name: 'Cổ Tùng Ngũ Phúc Trăm Năm', desc: 'Năm tán mây tầng lớp cân xứng, kiệt tác vườn cảnh lâu đời.' },
      { base: 'be_ca', name: 'Liên Trì Ngũ Sắc Ngọc Bồn', desc: 'Chậu đá tạc cánh sen nuôi cá gấm và sen mini nở bốn mùa.' },
      { base: 'chau_lan', name: 'Bạch Ngọc Địa Lan Vương', desc: 'Giống địa lan quý hiếm hương ngọt thanh, cả năm chỉ ra một giò.' },
      { base: 'hoa_chau_mai', name: 'Lão Mai Hóa Long Thế Đứng', desc: 'Gốc mai cổ uốn khúc mạnh mẽ, nụ dày chật cành đón xuân.' },
    ],
  },
  phongthuy: {
    core: ['ty_huu', 'la_ban'],
    specs: [
      { base: 'ty_huu', name: 'Tỳ Hưu Ngọc Phỉ Thúy', desc: 'Tạc từ ngọc xanh vân mây, miệng rộng hút tài lộc vào nhà.' },
      { base: 'thiem_thu', name: 'Thiềm Thừ Đồng Giả Cổ', desc: 'Cóc ba chân ngậm đồng tiền cổ, đúc đặc nặng tay.' },
      { base: 'la_ban', name: 'La Bàn Tam Hợp Hai Mươi Tầng', desc: 'Mặt đồng khắc tinh xảo, kim từ nhạy xoay chuẩn từng phân.' },
      { base: 'chuong_gio', name: 'Chuông Gió Lục Ống Đồng Thanh', desc: 'Sáu ống đồng ngân vang hóa sát, tiếng thanh trong trẻo.' },
      { base: 'cau_thach_anh', name: 'Tháp Văn Xương Thạch Anh Tím', desc: 'Bảy tầng mài góc sắc, đặt bàn học trợ minh mẫn học hành.' },
      { base: 'pt_ngoc_boi', name: 'Gương Bát Quái Gỗ Đào Khắc Tay', desc: 'Gỗ đào rừng già khắc đủ tám quẻ hậu thiên trấn cửa.' },
      { base: 'cau_thach_anh', name: 'Quả Cầu Đá Hoàng Long', desc: 'Sắc vàng mật ong ấm áp, đặt trung cung tụ khí thổ.' },
      { base: 'pt_ngoc_boi', name: 'Hồ Lô Đồng Khắc Ngũ Phúc', desc: 'Mở nắp được, đặt đầu giường hoặc kệ phòng khách cầu bình an.' },
      { base: 'ty_huu', name: 'Long Quy Cõng Bát Quái', desc: 'Đầu rồng thân rùa vững chãi, trợ công danh bền vững.' },
      { base: 'thiem_thu', name: 'Cây Tài Lộc Đá Ngũ Hành', desc: 'Năm sắc đá tự nhiên tượng trưng Kim Mộc Thủy Hỏa Thổ tương sinh.' },
      { base: 'chuong_gio', name: 'Khánh Ngọc Treo Cửa Khắc Mây', desc: 'Chạm rỗng hai mặt, đón gió cửa nhẹ ngân vui tai.' },
      { base: 'pt_ngoc_boi', name: 'Ấn Rồng Đá Thọ Sơn', desc: 'Tạc đá vân đỏ tự nhiên, đặt trên án thư tăng uy tín.' },
    ],
    masters: [
      { base: 'ky_lan', name: 'Song Kỳ Lân Ngọc Thạch Trấn Trạch', desc: 'Cặp linh thú tạc tay đối xứng từ một khối đá nguyên, khí thế uy nghiêm.' },
      { base: 'la_ban', name: 'Thiên Địa Tổng La Kinh Đồng Cổ', desc: 'La bàn cỡ đại 36 tầng sao, báu vật của bậc thầy địa lý.' },
      { base: 'cau_thach_anh', name: 'Tụ Bảo Bồn Thạch Anh Vàng', desc: 'Hốc đá tự nhiên lấp lánh tinh thể vàng ròng, hiếm có khó tìm.' },
      { base: 'ty_huu', name: 'Bạch Ngọc Tỳ Hưu Song Đôi', desc: 'Cặp Tỳ Hưu ngọc trắng trong suốt, bảo vật giữ phúc tài.' },
    ],
  },
  huong: {
    core: ['huong_thuong', 'lu_dong'],
    specs: [
      { base: 'huong_thuong', name: 'Hương Quế Rừng Già (Bó)', desc: 'Vỏ quế thơm nồng trộn keo bời lời tự nhiên, cháy đều không tắt.' },
      { base: 'huong_tram', name: 'Trầm Nụ Thác Khói', desc: 'Khói trầm chảy ngược xuống như thác mây, hương ngọt sâu lắng.' },
      { base: 'huong_tram', name: 'Hương Vòng Bách Thảo (Hộp)', desc: 'Cháy bền suốt canh dài, thanh lọc không khí trong phòng.' },
      { base: 'lu_dong', name: 'Đỉnh Xông Trầm Nắp Lân', desc: 'Nắp đồng đúc rỗng hình kỳ lân, khói luồn qua mây tinh tế.' },
      { base: 'huong_thuong', name: 'Hương Bài Cúng Rằm', desc: 'Rễ hương bài thơm cổ điển ấm cúng như mùi tết xưa.' },
      { base: 'huong_tram', name: 'Hương Đàn Hương Ấn Độ', desc: 'Gỗ đàn hương vàng tán mịn, giúp định thần lúc đọc sách.' },
      { base: 'lu_dong', name: 'Thuyền Xông Hương Gỗ Trắc', desc: 'Khe giữ que hương gọn gàng, hứng trọn tàn không vương bàn.' },
      { base: 'huong_thuong', name: 'Bột Thảo Mộc Xông Nhà', desc: 'Hồi hương, thảo quả, ngải cứu phơi khô giúp ấm nhà ngày mưa.' },
      { base: 'huong_tram', name: 'Trầm Miếng Tốc Kiến', desc: 'Đặt trên than hoa tỏa mùi ngọt thanh nhẹ như mật rừng.' },
      { base: 'lu_dong', name: 'Lư Đồng Tai Mây Tam Túc', desc: 'Ba chân vững vàng, nước đồng hun nâu trầm cổ kính.' },
      { base: 'huong_thuong', name: 'Nến Sáp Ong Hương Sen', desc: 'Sáp ong nguyên chất không khói đen, ánh lửa ấm vàng.' },
      { base: 'huong_tram', name: 'Hương Tuyến Tĩnh Tâm (Ống)', desc: 'Hương không tăm tre, thuần mộc cho không gian trà đạo.' },
    ],
    masters: [
      { base: 'huong_kynam', name: 'Bạch Kỳ Nam Tuyệt Phẩm (Hộp)', desc: 'Kỳ Nam dầu dày sậm màu, một nén thơm lan ba gian nhà.' },
      { base: 'tuong_lao_quan', name: 'Bảo Tượng Gỗ Trầm Điêu Khắc', desc: 'Tạc từ khối gỗ trầm hương nguyên bản, tỏa hương dịu quanh năm.' },
      { base: 'lu_dong', name: 'Bác Sơn Lư Đồng Mạ Vàng', desc: 'Nắp lư tạo hình dãy núi tiên cảnh, khói trầm bay tựa mây ngàn.' },
      { base: 'huong_kynam', name: 'Hương Ngự Phẩm Cửu Chuyển', desc: 'Phối chín vị danh hương ủ trong bình sứ suốt ba mùa thu đông.' },
    ],
  },
  tratrang: {
    core: ['tra_longtinh', 'tra_thietquanam'],
    specs: [
      { base: 'tra_longtinh', name: 'Trà Shan Tuyết Cổ Thụ', desc: 'Búp trà phủ lông tuyết trắng, nước vàng mật, hậu ngọt sâu.' },
      { base: 'tra_thietquanam', name: 'Trà Ướp Sen Hồ Tây', desc: 'Gạo sen tươi ướp bảy lượt trong lá trà móc câu, hương ngào ngạt.' },
      { base: 'tra_phonhi', name: 'Bánh Phổ Nhĩ Chín Mười Năm', desc: 'Ép bánh tròn cổ điển, nước đỏ hổ phách êm dịu dạ dày.' },
      { base: 'tra_bach', name: 'Bạch Hào Ngân Châm', desc: 'Tuyển độc một búp non đầu xuân, vị thanh mát như sương sớm.' },
      { base: 'tra_longtinh', name: 'Trà Bích Loa Xuân', desc: 'Cánh trà xoắn mảnh, pha lên dậy hương hoa quả dịu nhẹ.' },
      { base: 'tra_thietquanam', name: 'Ô Long Cao Sơn Sương Mù', desc: 'Sao nhẹ tay giữ trọn hương lan núi cao, pha năm nước vẫn ngọt.' },
      { base: 'tra_phonhi', name: 'Hồng Trà Kim Tuấn Mi', desc: 'Búp đen điểm sợi vàng, hương mật ong nướng ấm áp.' },
      { base: 'tra_bach', name: 'Trà Hoa Nhài Cổ Điển', desc: 'Hoa nhài nở đêm ướp tươi cùng trà xanh, thơm thanh tao.' },
      { base: 'tra_hop_su', name: 'Hũ Thiếc Đựng Trà Khắc Trúc', desc: 'Nắp kép kín khí bảo quản hương trà quanh năm.' },
      { base: 'tra_longtinh', name: 'Trà Cúc Tiến Vua Phơi Sương', desc: 'Hoa cúc vàng nhỏ sấy lạnh, uống sáng mắt mát gan.' },
      { base: 'tra_thietquanam', name: 'Trà Nõn Tôm Tân Cương', desc: 'Cánh nhỏ đều như móc câu, chát dịu ban đầu ngọt lịm cổ họng.' },
      { base: 'tra_phonhi', name: 'Trà Đá Đại Hồng Bào', desc: 'Nham trà nướng than củi, mang hương khoáng đá và gỗ trầm.' },
    ],
    masters: [
      { base: 'tra_bach', name: 'Minh Tiền Long Tỉnh Đầu Vụ', desc: 'Hái trước tiết Thanh Minh duy nhất một tuần, mỗi tiệm chỉ vài lạng.' },
      { base: 'tra_phonhi', name: 'Phổ Nhĩ Cổ Thụ Trấn Điếm (Bánh)', desc: 'Ép từ lá cây trà cổ ba trăm năm tuổi, càng cất càng tăng giá.' },
      { base: 'tra_hop_su', name: 'Bộ Hộp Trà Độc Bản Bách Hoa', desc: 'Ba hũ sứ thanh hoa đựng ba danh trà nhất phẩm của tiệm.' },
      { base: 'tra_thietquanam', name: 'Trà Sen Bách Diệp Ngự Trà', desc: 'Mỗi lạng trà ướp từ trăm bông sen hồng hái lúc tảng sáng.' },
    ],
  },
  duoc: {
    core: ['tochanh', 'thucan_ca'],
    specs: [
      { base: 'tochanh', name: 'Khinh Thân Hoàn', desc: 'Thảo mộc hoạt huyết giúp bước chân dẻo dai suốt đường xa.' },
      { base: 'thanhtam', name: 'An Thần Dưỡng Tâm Tán', desc: 'Liên tử, táo nhân giúp đầu óc tỉnh táo, luận giải thấu đáo.' },
      { base: 'duoc_bo_khi', name: 'Nhân Sâm Bổ Khí Hoàn', desc: 'Viên tẩm mật ong rừng phục hồi sinh lực tức thì.' },
      { base: 'duoc_bo_khi', name: 'Hoàng Kỳ Ích Nguyên Thang', desc: 'Gói thuốc sắc bổ khí huyết, xua tan mệt mỏi sau việc nặng.' },
      { base: 'tochanh', name: 'Đương Quy Hành Phong Cao', desc: 'Cao thảo dược làm ấm gân cốt, đi bộ đường dài không mỏi.' },
      { base: 'thanhtam', name: 'Thiên Ma Minh Mục Đan', desc: 'Bổ não sáng mắt, hỗ trợ suy luận nhanh nhạy cả ngày.' },
      { base: 'duoc_bo_khi', name: 'Linh Chi Dưỡng Sinh Trà', desc: 'Lát linh chi đỏ phơi nắng tự nhiên, bồi bổ ngũ tạng.' },
      { base: 'thucan_ca', name: 'Cám Thảo Dược Dưỡng Cá Gấm', desc: 'Bổ sung tảo lục giúp cá cảnh lên màu rực rỡ khỏe mạnh.' },
      { base: 'duoc_ho_lo', name: 'Bầu Dược Đồng Đựng Đan Dược', desc: 'Hồ lô nhỏ trưng bày kệ tủ, giữ viên đan không ẩm mốc.' },
      { base: 'duoc_bo_khi', name: 'Kỷ Tử Mật Ong Nhuận Phế', desc: 'Lọ thủy tinh ngâm kỷ tử đỏ mọng, uống ấm họng bổ mắt.' },
      { base: 'tochanh', name: 'Bạc Hà Tỉnh Thần Lộ', desc: 'Tinh dầu chưng cất mát lạnh, xoa thái dương tỉnh táo ngay.' },
      { base: 'thanhtam', name: 'Bạch Phục Linh Định Trí Hoàn', desc: 'Dược liệu thượng hạng giúp tâm tĩnh trước vụ án khó.' },
    ],
    masters: [
      { base: 'thanhtam', name: 'Cửu Chuyển Thanh Tâm Tiên Đan', desc: 'Luyện chín lần lửa nhỏ từ sâm rừng và sen tuyết, cực kỳ công hiệu.' },
      { base: 'duoc_bo_khi', name: 'Bách Thảo Hồi Xuân Cao', desc: 'Bài cao bí truyền của lang trung bản tiệm, phục hồi tinh khí vượt trội.' },
      { base: 'duoc_ho_lo', name: 'Hồ Lô Ngọc Đựng Bảo Đan', desc: 'Chạm từ ngọc ôn nhuận, trưng trong nhà tượng trưng trường thọ.' },
      { base: 'tochanh', name: 'Thần Hành Bát Bộ Tán', desc: 'Bí phương hành giả chạy đường trường nhanh nhẹn như gió.' },
    ],
  },
  loren: {
    core: ['kiem_treo', 'gia_binh_khi'],
    specs: [
      { base: 'kiem_treo', name: 'Trường Kiếm Thép Gấp Bách Luyện', desc: 'Lưỡi thép nổi vân sóng nước, chuôi quấn dây lụa đen.' },
      { base: 'gia_binh_khi', name: 'Giá Đao Kiếm Gỗ Lim Khảm Đồng', desc: 'Hai tầng chắc chắn, đỡ vững binh khí dài trưng phòng khách.' },
      { base: 'loren_dao_bep', name: 'Đao Thái Phủ Đầu Bếp Rèn Tay', desc: 'Lưỡi mỏng sắc ngọt, sống đao dày chắc tay không mẻ.' },
      { base: 'loren_chuong_dong', name: 'Chuông Đồng Bát Quái Đúc Nguyên', desc: 'Tiếng ngân trầm hùng, hoa văn nổi tinh xảo trên thân chuông.' },
      { base: 'kiem_treo', name: 'Đoản Kiếm Trấn Trạch Vỏ Đồng', desc: 'Vỏ chạm rồng chầu nguyệt, nhỏ gọn treo thư phòng cực đẹp.' },
      { base: 'loren_chuong_dong', name: 'Khóa Đồng Chạm Khắc Song Long', desc: 'Khóa rương cổ điển kèm chìa đồng đúc thủ công bền chắc.' },
      { base: 'loren_dao_bep', name: 'Dao Gọt Trà & Chẻ Trầm Thép Xanh', desc: 'Nhỏ gọn tinh xảo, cán gỗ trắc khảm khoen đồng.' },
      { base: 'kiem_treo', name: 'Nhuyễn Kiếm Khảm Bảy Sao', desc: 'Trên sống lưỡi nạm bảy chấm đồng thau hình chòm Bắc Đẩu.' },
      { base: 'gia_binh_khi', name: 'Giá Treo Trường Thương Tròn', desc: 'Giữ binh khí dựng đứng uy phong nơi sảnh đường.' },
      { base: 'loren_chuong_dong', name: 'Cồng Đồng Nhỏ Gõ Canh', desc: 'Rèn thủ công hàng trăm nhịp búa, tiếng vang ấm áp.' },
      { base: 'loren_dao_bep', name: 'Bộ Dụng Cụ Làm Vườn Thép Tôi', desc: 'Kéo tỉa bonsai và bay sắt rèn cứng, không gỉ sét.' },
      { base: 'kiem_treo', name: 'Thanh Long Yển Nguyệt Đao Cảnh', desc: 'Đao trưng bày chạm nổi rồng xanh cuộn quanh sống đao.' },
    ],
    masters: [
      { base: 'kiem_treo', name: 'Long Tuyền Bảo Kiếm Bách Luyện', desc: 'Tôi bằng nước suối lạnh trăm lần gấp thép, kiếm khí sáng lạnh.' },
      { base: 'gia_binh_khi', name: 'Thập Bát Ban Võ Nghệ Giá Trưng', desc: 'Bộ giá đại sảnh bằng gỗ mun chạm hổ phù đồng thau.' },
      { base: 'loren_chuong_dong', name: 'Hồng Chung Ngũ Hành Đúc Cổ', desc: 'Chuông đồng đỏ đúc khuôn đất sét, tiếng ngân dài suốt một nén hương.' },
      { base: 'kiem_treo', name: 'Hàn Quang Trấn Ma Kiếm', desc: 'Lưỡi sáng như băng thu, bảo vật tự hào nhất của lò rèn.' },
    ],
  },
  tuu: {
    core: ['ruou_nu_nhi', 'ruou_vo_su'],
    specs: [
      { base: 'ruou_nu_nhi', name: 'Vò Rượu Hoa Đào Xuân ủ Đất', desc: 'Cánh hoa đào phai ngâm nếp cái hoa vàng, ngọt dịu thơm lừng.' },
      { base: 'ruou_nu_nhi', name: 'Rượu Trúc Diệp Thanh', desc: 'Sắc xanh ngọc trong vắt, hương lá trúc mát rượi cổ họng.' },
      { base: 'ruou_nu_nhi', name: 'Rượu Hạnh Hoa Thôn Mười Năm', desc: 'Hạ thổ mười mùa thu, khui nắp hương thơm bay khắp sân.' },
      { base: 'ruou_vo_su', name: 'Hũ Rượu Sứ Nắp Đỏ Trưng Bày', desc: 'Vò gốm nung đậy giấy điều buộc lạt, bày phòng ăn rất ấm.' },
      { base: 'ruou_nu_nhi', name: 'Rượu Quế Hoa Mật Ong', desc: 'Hương hoa quế mùa thu thanh ngọt, uống ấm bụng ngày đông.' },
      { base: 'ruou_nu_nhi', name: 'Rượu Nếp Cẩm Đỏ Đậm', desc: 'Ủ men lá rừng tự nhiên, vị nồng nàn mềm môi.' },
      { base: 'ruou_nu_nhi', name: 'Rượu Mai Tử Thanh Mai', desc: 'Chua nhẹ thanh mát, giải ngấy thức ăn cực tốt.' },
      { base: 'ruou_vo_su', name: 'Bộ Chén Bầu Rượu Sứ Lam', desc: 'Bầu rượu cổ cao cùng bốn chén nhỏ vẽ tích túy tiên.' },
      { base: 'ruou_nu_nhi', name: 'Rượu Cúc Hoa Trùng Cửu', desc: 'Chưng cất tiết Trùng Cửu, uống vào thư thái gân cốt.' },
      { base: 'ruou_nu_nhi', name: 'Rượu Thiệu Hưng Hoa Điêu', desc: 'Vò khắc hoa nổi, sắc hổ phách sóng sánh thơm nồng.' },
      { base: 'ruou_vo_su', name: 'Giá Đựng Vò Rượu Gỗ Sồi', desc: 'Kê vò rượu quý trong nhà gọn gàng chắc chắn.' },
      { base: 'ruou_nu_nhi', name: 'Rượu Gạo Nếp Làng Cổ', desc: 'Cất hai lửa trong vò sành, êm say mà sớm mai tỉnh táo.' },
    ],
    masters: [
      { base: 'ruou_nu_nhi', name: 'Nữ Nhi Hồng Hạ Thổ Hai Mươi Năm', desc: 'Mỗi năm chỉ khui vài vò cổ, sắc như hổ phách, hương lưu ba khắc.' },
      { base: 'ruou_vo_su', name: 'Tửu Đỉnh Sứ Long Phụng Độc Bản', desc: 'Vò rượu mỹ nghệ vẽ tay rồng phượng mừng tiệc đại lễ.' },
      { base: 'ruou_nu_nhi', name: 'Túy Tiên Bách Hoa Tửu', desc: 'Ủ từ trăm loài hoa bốn mùa trên núi, kiệt tác hầm rượu của quán.' },
      { base: 'ruou_vo_su', name: 'Kệ Rượu Quý Trấn Tửu Lâu', desc: 'Bộ bình hồ lô và sáu chén ngọc sứ độc quyền bản lâu.' },
    ],
  },
  tralau: {
    core: ['banh_que_hoa', 'tra_lau_hop'],
    specs: [
      { base: 'banh_que_hoa', name: 'Bánh Quế Hoa Mật Ong (Hộp)', desc: 'Bánh mềm thơm hoa quế tươi, nhâm nhi cùng trà nóng tuyệt hảo.' },
      { base: 'banh_que_hoa', name: 'Bánh Đậu Xanh Nhân Sen', desc: 'Tan ngay đầu lưỡi, ngọt thanh không gắt, gói giấy dầu cổ.' },
      { base: 'tra_lau_hop', name: 'Hộp Trà Quán Tự Ướp Nhài', desc: 'Trà sư của lâu tự sao và ướp hương theo lối riêng.' },
      { base: 'banh_que_hoa', name: 'Mứt Sen Trần Đường Phèn', desc: 'Hạt sen bùi bở áo đường phèn trong suốt, tiếp khách cực quý.' },
      { base: 'tra_lau_hop', name: 'Hộp Trà Phối Bát Bảo Dưỡng Sinh', desc: 'Gồm táo đỏ, kỷ tử, hoa cúc, long nhãn, pha một ấm thơm lừng.' },
      { base: 'tralau_binh_tra', name: 'Bộ Ấm Chén Kỷ Niệm Trà Lâu', desc: 'Men trắng vẽ cảnh trà quán thanh nhã, bày bàn trà tại nhà.' },
      { base: 'banh_que_hoa', name: 'Bánh Hoa Đào Ngàn Lớp', desc: 'Vỏ bánh ngàn lớp giòn rụm, nhân đậu đỏ bùi thơm.' },
      { base: 'tra_lau_hop', name: 'Trà Thảo Mộc Thanh Nhiệt Quán', desc: 'Cam thảo, cúc trắng, lá sen khô giải mỏi rất nhanh.' },
      { base: 'banh_que_hoa', name: 'Kẹo Mè Xửng Gừng Ấm', desc: 'Dẻo bùi vị vừng rang hòa cùng chút cay nhẹ gừng tươi.' },
      { base: 'tralau_binh_tra', name: 'Khay Trà Tre Khắc Thơ Cổ', desc: 'Bề mặt tre ghép thoát nước tiện lợi, khắc câu thơ uống trà.' },
      { base: 'banh_que_hoa', name: 'Bánh Chè Lam Nếp Hương', desc: 'Dẻo thơm vị mạch nha, lạc rang giòn rụm.' },
      { base: 'tra_lau_hop', name: 'Trà Hoa Hồng Bạch Sấy Khô', desc: 'Nụ hoa hồng trắng nguyên bông, pha trà tỏa hương dịu nhẹ.' },
    ],
    masters: [
      { base: 'tra_lau_hop', name: 'Trà Sư Tuyệt Phẩm Độc Quyền', desc: 'Mẻ trà thủ công do chính trà sư của lâu tự tay sao lửa nhỏ.' },
      { base: 'tralau_binh_tra', name: 'Bộ Trà Cụ Thuyết Thư Trấn Lâu', desc: 'Ấm sứ vẽ tích cổ đi kèm thước gõ gỗ trắc thu nhỏ.' },
      { base: 'banh_que_hoa', name: 'Hộp Điểm Tâm Ngự Thiện Tám Vị', desc: 'Tám loại bánh trà tinh hoa đặt trong hộp sơn mài đỏ.' },
      { base: 'tra_lau_hop', name: 'Ngọc Lộ Thanh Trà Bản Lâu', desc: 'Lá trà hái sau mưa xuân, ướp sương hoa sen đêm rằm.' },
    ],
  },
  dichtram: {
    core: ['tram_luong_kho', 'tram_den_bao'],
    specs: [
      { base: 'tram_luong_kho', name: 'Lương Khô Hạnh Nhân Đường Xa', desc: 'Giòn thơm giàu năng lượng, giúp bước đi nhẹ nhàng nhanh hơn.' },
      { base: 'tram_den_bao', name: 'Đèn Bão Đồng Treo Yên Ngựa', desc: 'Chắn gió mưa bốn phía, trang trí sảnh nhà đậm chất hành hiệp.' },
      { base: 'tram_ban_do', name: 'Bản Đồ Bát Quái Thành Cuộn Lụa', desc: 'Vẽ rõ tám cửa thành, bến sông và đường quan đạo.' },
      { base: 'tram_luong_kho', name: 'Bình Nước Da Bò Ướp Thảo Dược', desc: 'Uống một ngụm xua tan cơn khát dọc đường trường.' },
      { base: 'tram_den_bao', name: 'Yên Cương Da Thuộc Nạm Đồng', desc: 'Đồ da thuộc khâu tay chắc chắn, bày góc phòng đầy khí phách.' },
      { base: 'tram_luong_kho', name: 'Cao Xoa Chân Ngựa & Bộ Hành', desc: 'Thảo dược giảm mỏi chân tức thì cho khách đường xa.' },
      { base: 'tram_ban_do', name: 'Ống Đựng Công Văn Khảm Đồng', desc: 'Ống tre sơn bóng giữ giấy tờ khô ráo dưới mưa gió.' },
      { base: 'tram_den_bao', name: 'Chuông Cổ Ngựa Đồng Vàng', desc: 'Tiếng leng keng thanh thúy báo hiệu đoàn xe về bến.' },
      { base: 'tram_luong_kho', name: 'Bánh Nướng Đường Phên Hành Trình', desc: 'Để được nhiều ngày không hỏng, cứu đói giữa quan đạo.' },
      { base: 'tram_ban_do', name: 'La Bàn Bỏ Túi Khách Bộ Hành', desc: 'Nhỏ bằng lòng bàn tay, xác định tám hướng chính xác.' },
      { base: 'tram_den_bao', name: 'Móng Ngựa Bạc Cầu May', desc: 'Rèn bóng treo cạnh cửa nhà cầu bình an thượng lộ.' },
      { base: 'tram_luong_kho', name: 'Trà Gừng Khô Giải Cảm Gió', desc: 'Pha nhanh uống ấm bụng khi đi đường sớm sương lạnh.' },
    ],
    masters: [
      { base: 'tram_ban_do', name: 'Toàn Đồ Quan Đạo Bát Quái Thếp Vàng', desc: 'Bản đồ lớn vẽ màu trên lụa gấm, báu vật của Trạm Trưởng.' },
      { base: 'tram_den_bao', name: 'Thiên Lý Mã Đăng Đồng Cổ', desc: 'Đèn hiệu trạm dịch khắc ấn Bát Quái, tỏa ánh sáng ấm xa.' },
      { base: 'tram_luong_kho', name: 'Bát Bửu Hành Quân Lương', desc: 'Khẩu phần thượng hạng của kỵ sĩ tốc hành, tăng tốc vượt trội.' },
      { base: 'tram_ban_do', name: 'Bình Phong Lộ Trình Nam Bắc', desc: 'Tranh lộ đồ sơn mài ghi dấu mọi danh thắng thành Bát Quái.' },
    ],
  },
  namon: {
    core: ['namon_hop_an', 'namon_so_gia'],
    specs: [
      { base: 'namon_hop_an', name: 'Hộp Mực Chu Sa Ấn Triện', desc: 'Mực son đỏ thắm không phai, dùng đóng dấu khế ước và tranh chữ.' },
      { base: 'namon_so_gia', name: 'Sổ Gia Phả Đóng Chỉ Xanh', desc: 'Giấy dó thượng hạng ghi chép chuyện nhà và ruộng đất.' },
      { base: 'namon_khanh_da', name: 'Thẻ Gỗ Trấn Trạch Đóng Dấu Phường', desc: 'Thẻ bài gỗ hương chạm dấu phường bình an.' },
      { base: 'namon_hop_an', name: 'Triện Gỗ Hoàng Dương Chạm Lân', desc: 'Tay cầm chạm kỳ lân nhỏ, bày trên án thư rất uy nghiêm.' },
      { base: 'namon_so_gia', name: 'Cuộn Quy Chế Kiến Trúc Tám Phường', desc: 'Chép tinh hoa chọn đất dựng nhà hợp ngũ hành.' },
      { base: 'namon_khanh_da', name: 'Biển Gỗ «Gia Hòa Vạn Sự Hưng»', desc: 'Treo hành lang nhà mới cầu gia đạo êm ấm.' },
      { base: 'namon_hop_an', name: 'Trấn Chỉ Đồng Khắc Rồng Mây', desc: 'Cặp thanh chặn giấy đúc nặng, giữ thẳng sổ sách khế ước.' },
      { base: 'namon_so_gia', name: 'Sách Địa Lý Bát Quái Thành', desc: 'Ghi chép long mạch tám cung, đọc mở mang kiến thức.' },
      { base: 'namon_khanh_da', name: 'Tượng Sư Tử Đá Mini Để Bàn', desc: 'Cặp sư tử đá xanh nhỏ đặt hai bên kệ sách giữ khí.' },
      { base: 'namon_hop_an', name: 'Hộp Gỗ Sơn Đựng Khế Ước', desc: 'Lót lụa vàng bên trong, bảo quản giấy tờ nhà an toàn.' },
      { base: 'namon_so_gia', name: 'Lịch Vạn Niên Bìa Gấm', desc: 'Tra cứu tiết khí, ngày lành tháng tốt động thổ nhập trạch.' },
      { base: 'namon_khanh_da', name: 'Bình Đựng Thẻ Quẻ Gỗ Trắc', desc: 'Chạm chữ cổ quanh thân, bày phòng khách trang trọng.' },
    ],
    masters: [
      { base: 'namon_hop_an', name: 'Bảo Ấn Đá Thọ Sơn Trấn Địa', desc: 'Ấn đá khắc chữ triện cổ, kỷ vật danh giá của Nha Môn.' },
      { base: 'namon_khanh_da', name: 'Thạch Bi Khai Cơ Bát Quái', desc: 'Bia đá thu nhỏ chạm bản đồ tám cung, trấn trạch cực mạnh.' },
      { base: 'namon_so_gia', name: 'Bộ Kinh Điển Địa Ốc Kinh Thành', desc: 'Đóng hộp gỗ sơn son thếp vàng, truyền đời cho con cháu.' },
      { base: 'namon_hop_an', name: 'Hộp Khế Ước Khảm Ngọc Trấn Gia', desc: 'Rương gỗ mun khảm ngọc bích cất giữ gia sản quý.' },
    ],
  },
  tientrang: {
    core: ['tien_ban_tinh', 'tien_ruong_dong'],
    specs: [
      { base: 'tien_ban_tinh', name: 'Bàn Tính Gỗ Trắc Bảy Hàng', desc: 'Hạt gỗ bóng mượt gẩy kêu lách tách vui tai, biểu trưng tính toán giỏi.' },
      { base: 'tien_ruong_dong', name: 'Rương Sắt Bọc Gỗ Trấn Khố', desc: 'Khóa đồng chắc chắn, đặt góc thư phòng tụ tài giữ của.' },
      { base: 'tien_thoi_bac', name: 'Thỏi Bạc Kỷ Niệm Đúc Nổi Hoa Mai', desc: 'Vật phẩm trưng bày cầu năm mới phát tài thịnh vượng.' },
      { base: 'tien_ban_tinh', name: 'Cân Tiểu Ly Đồng Thau', desc: 'Đo chính xác từng phân bạc, hộp gỗ đàn hương gọn gàng.' },
      { base: 'tien_ruong_dong', name: 'Hộp Đựng Ngân Phiếu Sơn Mài', desc: 'Sơn son thếp chữ Tài, giữ gọn giấy tờ giao dịch.' },
      { base: 'tien_thoi_bac', name: 'Chuỗi Ngũ Đế Tiền Đồng Cổ', desc: 'Năm đồng tiền cổ xâu dây tơ đỏ, treo cửa chiêu tài.' },
      { base: 'tien_ban_tinh', name: 'Bàn Tính Ngọc Bích Bỏ Túi', desc: 'Hạt mài từ đá xanh mát tay, món quà tặng thương nhân.' },
      { base: 'tien_ruong_dong', name: 'Tủ Két Mini Đóng Đinh Đồng', desc: 'Kiểu dáng cổ kính vững chãi, vừa đẹp vừa ý nghĩa.' },
      { base: 'tien_thoi_bac', name: 'Tượng Thần Tài Đúc Đồng Mạ Vàng', desc: 'Nét mặt hoan hỉ tay nâng nguyên bảo, đặt kệ khách.' },
      { base: 'tien_ban_tinh', name: 'Bộ Khuôn Đúc Tiền Cổ Mỹ Nghệ', desc: 'Khuôn mẫu trưng bày kể chuyện nghề đúc tiền kinh thành.' },
      { base: 'tien_thoi_bac', name: 'Khay Nguyên Bảo Năm Thỏi', desc: 'Năm thỏi đồng mạ sáng đặt trên đế gỗ đỏ cát tường.' },
      { base: 'tien_ruong_dong', name: 'Hũ Tiết Kiệm Sứ Vẽ Cá Chép', desc: 'Dáng bầu tròn đầy đặn, giữ đồng lẻ tích tiểu thành đại.' },
    ],
    masters: [
      { base: 'tien_ban_tinh', name: 'Kim Toán Bàn Bách Niên Tiền Trang', desc: 'Bàn tính khung gỗ mun hạt đồng vàng ròng, bảo vật thương hội.' },
      { base: 'tien_ruong_dong', name: 'Tụ Bảo Rương Khóa Long Phụng', desc: 'Rương kho báu đúc khóa đồng cổ điển, giữ lộc trăm năm.' },
      { base: 'tien_thoi_bac', name: 'Đại Nguyên Bảo Mạ Vàng Khắc Chữ Lộc', desc: 'Kiệt tác kim hoàn của Chưởng Quỹ, tỏa ánh vàng rực rỡ.' },
      { base: 'tien_ban_tinh', name: 'Thiên Bình Đồng Cổ Cân Kim Ngọc', desc: 'Cân đĩa hai bên chạm phượng hoàng, tuyệt phẩm Tiền Trang.' },
    ],
  },
  may: {
    core: ['may_tam_lua', 'may_goi_gam'],
    specs: [
      { base: 'may_tam_lua', name: 'Tấm Lụa Tơ Tằm Nhuộm Sen', desc: 'Sợi tơ dệt mịn nhẹ như mây, ánh sắc hồng phấn dịu dàng.' },
      { base: 'may_goi_gam', name: 'Gối Tựa Gấm Thêu Phượng', desc: 'Chỉ tơ ngũ sắc thêu tay tinh xảo, đặt ghế Thái Sư cực êm.' },
      { base: 'may_tranh_theu', name: 'Tranh Thêu Tay Mẫu Đơn Phú Quý', desc: 'Hàng nghìn mũi thêu lụa chuyển màu mềm mại sống động.' },
      { base: 'may_tam_lua', name: 'Cuộn Gấm Vân Mây Xanh Ngọc', desc: 'Hoa văn mây chìm óng ánh khi nghiêng dưới ánh đèn.' },
      { base: 'may_goi_gam', name: 'Khăn Trải Án Thư Thêu Trúc', desc: 'Vải đũi mộc thêu cành trúc xanh thanh nhã.' },
      { base: 'may_tranh_theu', name: 'Quạt Lụa Tròn Thêu Uyên Ương', desc: 'Khung gỗ chạm hoa, mặt lụa thêu hai mặt đều đẹp.' },
      { base: 'may_tam_lua', name: 'Vải The Mỏng Dệt Lưới Mùa Hạ', desc: 'Thoáng mát mềm rủ, sắc ngà cổ điển.' },
      { base: 'may_goi_gam', name: 'Túi Thơm Gấm Đựng Thảo Mộc', desc: 'Đính tua rua tơ vàng, treo màn giường thơm dịu cả tháng.' },
      { base: 'may_tranh_theu', name: 'Rèm Cửa Lụa Vẽ Hoa Mai', desc: 'Mềm mại đón gió hiên, tạo bóng hoa dịu mắt trong phòng.' },
      { base: 'may_tam_lua', name: 'Cuộn Vải Đũi Nhuộm Chàm Tự Nhiên', desc: 'Nhuộm bảy nước lá chàm, bền màu càng giặt càng mềm.' },
      { base: 'may_goi_gam', name: 'Đệm Bồ Đoàn Bọc Gấm Vàng', desc: 'Lõi bông gạo êm ái, vỏ gấm thêu đài sen ngồi thiền đọc sách.' },
      { base: 'may_tranh_theu', name: 'Khăn Lụa Vuông Thêu Bát Quái', desc: 'Viền khâu tay cầu kỳ, dùng bọc bảo vật hoặc trang trí.' },
    ],
    masters: [
      { base: 'may_tranh_theu', name: 'Bức Thêu Bách Hoa Trường Xuân', desc: 'Tác phẩm thêu tay suốt ba tháng của bậc nghệ nhân Tàng Y.' },
      { base: 'may_tam_lua', name: 'Gấm Kim Tuyến Long Vân Độc Bản', desc: 'Dệt xen sợi chỉ vàng thật trên khung cửi cổ, óng ánh hoàng gia.' },
      { base: 'may_goi_gam', name: 'Bộ Gấm Thêu Phủ Án Ngự Chế', desc: 'Đủ khăn án, cặp gối tựa và rèm che cùng một bộ hoa văn.' },
      { base: 'may_tranh_theu', name: 'Tranh Thêu Hai Mặt Hạc Mây', desc: 'Kỹ thuật thêu xuyên hai mặt tinh diệu không lộ đầu chỉ.' },
    ],
  },
});

// Biểu tượng & lưới trưng bày 3D đa dạng cho 16 nghề (để 10 món trong 1 tiệm không trùng 1 hình dáng/icon!)
const TRADE_DISPLAY_POOL = Object.freeze({
  moc:       { icons: ['🪑', '🪵', '🪟', '🗄️', '🛏️', '📚'], meshes: ['sp_item_wood_carving', 'sh_goods_jade_tray', 'sp_item_jade_seal'] },
  gom:       { icons: ['🏺', '🫖', '🍵', '⚱️', '🍶', '🪷'], meshes: ['sp_item_ceramic_set', 'sh_goods_pottery_set', 'sp_gom_dragon_urn'] },
  den:       { icons: ['🏮', '🪔', '✨', '🕯️', '🪨', '🔥'], meshes: ['sh_lantern_pendant', 'sp_item_travel_kit', 'sp_den_chandelier'] },
  thuhoa:    { icons: ['🖼️', '🏞️', '🖌️', '🖋️', '📜', '🪧'], meshes: ['sh_goods_scroll_barrel', 'sp_item_jade_seal', 'sp_item_wood_carving'] },
  hoavien:   { icons: ['🌲', '🎋', '🌺', '🌸', '🐠', '🪴'], meshes: ['sh_goods_flower_tier', 'sp_hoavien_rockery', 'sp_item_ceramic_set'] },
  phongthuy: { icons: ['🧭', '🔮', '🦁', '🐸', '🎐', '🗿'], meshes: ['sh_goods_jade_tray', 'sp_item_jade_seal', 'sp_item_bronze_bell'] },
  huong:     { icons: ['🪔', '🪵', '🕯️', '✨', '🔥', '⚱️'], meshes: ['sh_goods_incense_bundle', 'sp_item_elixir_gourd', 'sp_item_wood_carving'] },
  tratrang:  { icons: ['🍵', '🍃', '🫖', '🌸', '🏺', '✨'], meshes: ['sp_item_tea_box', 'sh_goods_tea_caddies', 'sp_item_ceramic_set'] },
  duoc:      { icons: ['🌿', '🧪', '💊', '🍃', '🏺', '💨'], meshes: ['sp_item_elixir_gourd', 'sh_goods_herb_jars', 'sp_item_tea_box'] },
  loren:     { icons: ['⚔️', '🛡️', '🔪', '🔔', '🗡️', '⚒️'], meshes: ['sh_goods_weapon_stand', 'sp_item_bronze_bell', 'sp_item_jade_seal'] },
  tuu:       { icons: ['🍶', '🏺', '🍷', '🥂', '⚱️', '🔥'], meshes: ['sp_item_wine_jar_set', 'sh_goods_wine_rack', 'sp_item_ceramic_set'] },
  tralau:    { icons: ['🫖', '🥮', '🍵', '🍡', '🌸', '📜'], meshes: ['sp_item_tea_box', 'sp_item_ceramic_set', 'sh_goods_tea_caddies'] },
  dichtram:  { icons: ['🐎', '🗺️', '🪔', '🎒', '🧭', '🔔'], meshes: ['sp_item_travel_kit', 'sh_goods_scroll_barrel', 'sp_item_bronze_bell'] },
  namon:     { icons: ['🔏', '📜', '🏛️', '🪧', '⚖️', '🗿'], meshes: ['sp_item_jade_seal', 'sh_goods_scroll_barrel', 'sp_gom_dragon_urn'] },
  tientrang: { icons: ['🧮', '🪙', '⚖️', '🧰', '💰', '🏅'], meshes: ['sp_item_abacus_scale', 'sh_bank_vault', 'sp_item_jade_seal'] },
  may:       { icons: ['👘', '🧵', '🛋️', '🌸', '🧣', '✨'], meshes: ['sp_item_silk_cushion', 'sh_goods_silk_bolts', 'sp_item_wood_carving'] },
});

// ---------------------------------------------------------------------------
// Mã hóa / giải mã đảo ngược ID sản vật: `sp:<baseId>:<gua>:<tag>`
//   · specialty:   `sp:<baseId>:<gua>:s<tradeIdx36>_<specIdx36>_<styleIdx36>`
//   · masterpiece: `sp:<baseId>:<gua>:m<tradeIdx36>_<mIdx36>_<pfxIdx36>_<k36>`
// ---------------------------------------------------------------------------
const TRADE_KEYS = Object.freeze(Object.keys(TRADE_SPECIALTIES));
const TRADE_IDX = Object.freeze(Object.fromEntries(TRADE_KEYS.map((k, i) => [k, i])));
const SPECIALTY_CACHE = new Map();

function roundXu(xu) {
  return Math.max(DONG, Math.round(xu / DONG) * DONG);
}

/** Giải mã một ID `sp:...` thành vật phẩm đầy đủ dựa trên `baseLookup(baseId)` */
export function resolveSpecialtyFromBase(id, baseLookup) {
  if (typeof id !== 'string' || !id.startsWith('sp:')) return null;
  if (SPECIALTY_CACHE.has(id)) return SPECIALTY_CACHE.get(id);
  const parts = id.split(':');
  if (parts.length !== 4) return null;
  const [, baseId, gua, tag] = parts;
  const base = baseLookup(baseId);
  if (!base) return null;
  const terroir = WARD_TERROIR[gua] || WARD_TERROIR.li;
  const mode = tag[0];
  const nums = tag.slice(1).split('_');

  let out = null;
  if (mode === 's' && nums.length >= 3 && nums.length <= 5) {
    const tIdx = parseInt(nums[0], 36);
    const sIdx = parseInt(nums[1], 36);
    const stIdx = parseInt(nums[2], 36);
    const edIdx = nums.length >= 4 ? parseInt(nums[3], 36) : 0;
    const hIdx = nums.length >= 5 ? parseInt(nums[4], 36) : 0;
    const tradeKey = TRADE_KEYS[tIdx];
    const trade = TRADE_SPECIALTIES[tradeKey];
    const spec = trade?.specs?.[sIdx];
    const style = CRAFT_STYLES[stIdx % CRAFT_STYLES.length];
    const edition = CRAFT_EDITIONS[edIdx % CRAFT_EDITIONS.length];
    const house = CRAFT_HOUSES[hIdx % CRAFT_HOUSES.length];
    if (!spec || !style || !edition || !house) return null;
    const pool = TRADE_DISPLAY_POOL[tradeKey] || TRADE_DISPLAY_POOL.moc;
    const mul = style.mul * (1 + (edIdx % 5) * 0.02);
    const price = base.price?.ngoc
      ? { ngoc: Math.max(2, Math.round(base.price.ngoc * mul)) }
      : { xu: roundXu((base.price?.xu || 400) * mul) };
    out = {
      ...base,
      id,
      baseId,
      name: `${spec.name} ${style.adj} · ${house}`,
      desc: `${spec.desc} Dòng ${house} (${edition.label} — ${edition.note}), ${style.note}; tuyển chọn tại ${terroir.label} (${terroir.note}).`,
      price,
      icon: spec.icon || pool.icons[sIdx % pool.icons.length] || base.icon,
      shopMesh: spec.mesh || base.shopMesh || pool.meshes[sIdx % pool.meshes.length],
      displayMesh: spec.mesh || pool.meshes[sIdx % pool.meshes.length],
      wx: base.kind === 'decor' ? (base.wx || terroir.wx) : base.wx,
      tierTag: 'specialty',
      craftHouse: house,
      editionLabel: edition.label,
      origin: `${terroir.label} · ${house}`,
      originGua: terroir.id,
      styleLabel: `${style.adj} · ${edition.label}`,
      tintHex: style.tint,
      rare: false,
    };
  } else if (mode === 'm' && nums.length === 4) {
    const tIdx = parseInt(nums[0], 36);
    const mIdx = parseInt(nums[1], 36);
    const pIdx = parseInt(nums[2], 36);
    const shopK = parseInt(nums[3], 36);
    const tradeKey = TRADE_KEYS[tIdx];
    const trade = TRADE_SPECIALTIES[tradeKey];
    const master = trade?.masters?.[mIdx];
    const pfx = MASTERPIECE_PREFIX[pIdx % MASTERPIECE_PREFIX.length];
    if (!master || !Number.isFinite(shopK)) return null;
    const pool = TRADE_DISPLAY_POOL[tradeKey] || TRADE_DISPLAY_POOL.moc;
    const price = base.price?.ngoc
      ? { ngoc: Math.max(3, Math.round(base.price.ngoc * 1.15)) }
      : { xu: roundXu((base.price?.xu || 800) * 1.55) };
    const style = CRAFT_STYLES[(shopK + mIdx * 7) % CRAFT_STYLES.length];
    out = {
      ...base,
      id,
      baseId,
      name: `${pfx} ${master.name} · ${terroir.epithet}`,
      desc: `${master.desc} Độc bản chỉ có tại tiệm thuộc ${terroir.label} — ${terroir.note}.`,
      price,
      icon: master.icon || pool.icons[(mIdx + 2) % pool.icons.length] || base.icon,
      shopMesh: master.mesh || base.shopMesh || pool.meshes[mIdx % pool.meshes.length],
      displayMesh: master.mesh || pool.meshes[mIdx % pool.meshes.length],
      wx: base.kind === 'decor' ? (base.wx || terroir.wx) : base.wx,
      tierTag: 'signature',
      origin: terroir.label,
      originGua: terroir.id,
      shopExclusiveK: shopK,
      styleLabel: pfx,
      tintHex: style.tint,
      rare: true,
    };
  }
  if (out) SPECIALTY_CACHE.set(id, out);
  return out;
}

/**
 * Trả danh mục 10 món ĐỘC LẬP cho đúng 1 cửa hàng cụ thể:
 *   - 2 món phổ thông cốt lõi (tierTag: 'common', chiếm 20% — đúng ngưỡng 20–30%)
 *   - 6 sản vật đặc trưng (tierTag: 'specialty', ánh xạ song ánh trên 12×24×16 = 4.608 mẫu/phường/nghề,
 *     đảm bảo tỉ lệ trùng giữa 2 tiệm bất kỳ cùng loại LUÔN ≤ 30%, trung bình ~20%!)
 *   - 2 Trấn Điếm Chi Bảo độc bản (tierTag: 'signature', mang khóa `shop.k` → 0% trùng lặp toàn thành!)
 */
export function buildShopCatalog(shop, baseLookup) {
  const type = shop?.type || 'moc';
  const trade = TRADE_SPECIALTIES[type] || TRADE_SPECIALTIES.moc;
  const tIdx = TRADE_IDX[type] ?? 0;
  const k = Number.isFinite(shop?.k) ? shop.k : hashCatalog(shop?.name || type) % 9999;
  const gua = shop?.innerCity ? 'noi' : (guaById(shop?.g)?.id || 'li');
  const h0 = hashCatalog(`cat|${type}|${k}|${gua}`);

  // 1. Hai món phổ thông cốt lõi (2 / 10 = 20%)
  const corePool = trade.core.filter((id) => baseLookup(id));
  const coreIds = [];
  if (corePool.length) {
    const i0 = h0 % corePool.length;
    coreIds.push(corePool[i0]);
    if (corePool.length > 1) {
      const i1 = (i0 + 1 + ((h0 >>> 8) % (corePool.length - 1))) % corePool.length;
      coreIds.push(corePool[i1]);
    }
  }
  const commons = coreIds.map((id) => ({ ...baseLookup(id), tierTag: 'common', origin: 'Chuẩn Thành Bát Quái' }));

  // 2. Sáu sản vật đặc trưng theo phép ánh xạ song ánh chu kỳ 36×25×24 = 21.600 (> 8.560 tiệm)
  //    Định lý: với mọi k1 ≠ k2 trong [0..21599], bộ (hIdx, edIdx, stIdx) LUÔN khác nhau tại mọi sIdx
  //    ⇒ 0% trùng lặp sản vật đặc trưng giữa 2 tiệm bất kỳ toàn thành; tổng trùng lặp toàn tiệm LUÔN ≤ 20%!
  const nSpec = trade.specs.length;
  const nStyle = CRAFT_STYLES.length;   // 24
  const nEd = CRAFT_EDITIONS.length;    // 25
  const nHouse = CRAFT_HOUSES.length;   // 36
  const strideSpec = [5, 7, 11][h0 % 3]; // nguyên tố cùng nhau với 12
  const startSpec = (h0 >>> 3) % nSpec;
  const kMod = ((k % (nHouse * nEd * nStyle)) + (nHouse * nEd * nStyle)) % (nHouse * nEd * nStyle);
  const q0 = kMod % nHouse;
  const q1 = Math.floor(kMod / nHouse) % nEd;
  const q2 = Math.floor(kMod / (nHouse * nEd)) % nStyle;
  const specialties = [];
  const usedSpecIds = new Set();
  for (let i = 0; i < 6; i++) {
    const sIdx = (startSpec + i * strideSpec) % nSpec;
    const hIdx = (q0 + sIdx * 7 + tIdx * 5) % nHouse;
    const edIdx = (q1 + sIdx * 5 + tIdx * 3) % nEd;
    const stIdx = (q2 + sIdx * 5 + tIdx * 7) % nStyle;
    const spec = trade.specs[sIdx];
    const spId = `sp:${spec.base}:${gua}:s${tIdx.toString(36)}_${sIdx.toString(36)}_${stIdx.toString(36)}_${edIdx.toString(36)}_${hIdx.toString(36)}`;
    if (usedSpecIds.has(spId)) continue;
    usedSpecIds.add(spId);
    const resolved = resolveSpecialtyFromBase(spId, baseLookup);
    if (resolved) specialties.push(resolved);
  }

  // 3. Hai Trấn Điếm Chi Bảo độc quyền mang dấu `shop.k` (0% trùng với mọi tiệm khác!)
  const nMaster = trade.masters.length;
  const m0 = h0 % nMaster;
  const m1 = (m0 + 1 + ((h0 >>> 13) % Math.max(1, nMaster - 1))) % nMaster;
  const signatures = [m0, m1].map((mIdx, slot) => {
    const master = trade.masters[mIdx];
    const pIdx = (h0 + slot * 7 + k * 3) % MASTERPIECE_PREFIX.length;
    const spId = `sp:${master.base}:${gua}:m${tIdx.toString(36)}_${mIdx.toString(36)}_${pIdx.toString(36)}_${k.toString(36)}`;
    return resolveSpecialtyFromBase(spId, baseLookup);
  }).filter(Boolean);

  return {
    shopK: k,
    type,
    gua,
    terroir: WARD_TERROIR[gua] || WARD_TERROIR.li,
    commons,
    specialties,
    signatures,
    all: [...signatures, ...specialties, ...commons],
  };
}

/** Tính tỉ lệ trùng lặp [0..1] giữa danh mục hai cửa hàng */
export function catalogOverlapRatio(catA, catB) {
  const a = new Set((catA?.all || catA || []).map((x) => x.id));
  const b = new Set((catB?.all || catB || []).map((x) => x.id));
  if (!a.size || !b.size) return 0;
  let shared = 0;
  for (const id of a) if (b.has(id)) shared++;
  return shared / Math.min(a.size, b.size);
}
