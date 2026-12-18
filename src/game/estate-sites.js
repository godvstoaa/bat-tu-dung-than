// Bản quy hoạch kiến trúc & phong thủy riêng cho toàn bộ 256 khuôn viên nội thành
// (16 Biệt Phủ mở rộng 9.984–16.128 m² + 240 Biệt Thự 418 m²).
// Mọi tọa độ tính theo mét trong hệ trục cục bộ lô (+z = hướng cổng mặt tiền, +x = Tả Thanh Long, −x = Hữu Bạch Hổ).
const Q = Math.PI / 2;
const PHU_COUNT = 16;
const LOTS_PER_DISTRICT = 30;

const rect = (x, z, w, d) => ({ x, z, w, d });
const basin = (kind, x, z, w, d) => ({ kind, ...rect(x, z, w, d) });
const ground = (kind, x, z, w, d) => ({ kind, ...rect(x, z, w, d) });
const path = (surface, width, ...points) => ({ surface, width, points });
const tree = (kind, x, z, scale = 1) => ({ kind, x, z, scale });
const grove = (kind, ...points) => points.map(([x, z, scale]) => tree(kind, x, z, scale));
const pt2 = (x, z, tag = '') => ({ x, z, tag });

// Phù điêu mặt tiền (hành lang, lô gia, lam che nắng, cửa lồi, mái hắt) ghép thêm lên khung kiến trúc từng phong cách.
const feature = (kind, x, w, h, d) => ({ kind, x, w, h, d });
const mainFlanks = (kind, x, w, h, d) => [feature(kind, -x, w, h, d), feature(kind, x, w, h, d)];

// 16 Biệt Phủ: 16 bản vẽ kiến trúc độc bản — 100% chuẩn Tứ Tượng Phong Thủy:
//   · Tọa Sơn Hậu Chẩm (−z sau Chính Đường)
//   · Minh Đường Tụ Thủy (+z trước Chính Đường, đủ 16/16 phủ)
//   · Tả Thanh Long (+x): Nhà Khách / Đông Sương + Vọng Lâu / Tháp đa tầng vào được
//   · Hữu Bạch Hổ (−x): Đình / Thủy Tạ / Sala / Qubba thấp thoáng
//   · Khúc Thủy tránh Lộ Xung: cầu bắc qua hồ, vòng móng ngựa hoặc lối bẻ mềm quanh nước.
const PHU_SITES = {
  cungdinh: {
    site: {
      title: 'Hai Viện Ngự Giai Kim Thủy',
      cachCuc: 'Ngự Giai Kim Thủy · Tọa Sơn Hướng Thủy · Tả Long Hữu Hổ Cân Xứng',
      precedent: 'Cố Cung Bắc Kinh · sân Ngọ Môn và cầu Nội Kim Thủy',
      concept: 'Hai lớp sân chầu lễ nghi trên lô đại phủ 144 × 112 m. Cầu đá bắc qua hồ sen Minh Đường nối tiếp cặp hồ Kim Thủy đôi, hai sương điện ôm trọn sân trong, Vọng Tiên Lâu 6 tầng tọa cao bên góc Thanh Long.',
      fengShui: 'Gò đá tùng bách trấn hậu chẩm; hồ sen có cầu vòm hóa giải trực xung; Đông Sương và Vọng Tiên Lâu cao bên Tả Thanh Long, Thủy Tạ thấp bên Hữu Bạch Hổ.',
      materials: ['gạch nung son', 'đá xanh chạm rồng', 'bạch thạch lan can', 'ngói lưu ly xanh lục'],
      rooms: ['Đại sảnh nghi lễ', 'Yến sảnh tầng 2', 'Tàng thư các tầng 3', 'Thưởng nguyệt đài tầng 4', 'Đông–Tây Sương 3 tầng', 'Vọng Tiên Lâu 6 tầng'],
      facade: 'Hàng cột son hai cánh, hiên ngang trùng diêm nhiều tầng và nhịp giữa mở cao trên bệ đá Tam Cấp.',
      view: 'Qua Tam Quan nhìn ngang hồ sen cầu vòm, xuyên qua cặp thủy biên vào Đại Điện mái lưu ly, Vọng Tiên Lâu vút cao phía Đông Bắc.',
      signature: 'tam-thuy-kim-thuy | doi-suong-3-tang | vong-tien-lau-6-tang',
      waterPlan: { front: true, rear: false },
    },
    poses: [[0, -27], [50, 4, -Q], [-50, 4, Q]],
    fronts: [mainFlanks('gallery', 14, 14, 1.9, 0.88), mainFlanks('lattice', 5.8, 4.2, 2.2, 0.28), mainFlanks('screen', 5.8, 4.2, 2.1, 0.26)],
    pav: [-28, 13, 'Thủy Tạ Ngự Hồ'],
    tower: [52, -32],
    mound: ground('rock', -26, -49, 32, 8),
    water: [
      basin('lotus', 0, 17, 18, 8),
      basin('pond', -16, 1, 18, 12),
      basin('pond', 16, 1, 18, 12),
    ],
    yards: {
      front: rect(0, 38, 96, 24),
      side: rect(-48, -28, 30, 26),
    },
    routes: [
      path('stone', 4.2, 'gate', [0, 25], [0, 17], [0, 9], [0, -10], 'main'),
      path('brick', 2.8, 'wing', [-34, 4], [-28, 4], [-28, 9], [-28, 13]),
      path('brick', 2.6, [0, 9.5], [34, 9.5], [34, 4], 'guest'),
      path('stone', 2.4, [0, -9.5], [34, -9.5], [34, -17], [52, -17], 'tower'),
      path('gravel', 2.2, 'rearGate', [0, -45], 'mainBack'),
    ],
    accents: {
      urnStyle: 0,
      urns: [pt2(-10, -14, 'Đỉnh đồng Chính Điện'), pt2(10, -14, 'Đỉnh đồng Chính Điện'), pt2(-11, 22, 'Đỉnh hương cầu vòm'), pt2(11, 22, 'Đỉnh hương cầu vòm')],
      lanterns: [pt2(-5, 24, 'Đèn cầu Minh Đường'), pt2(5, 24, 'Đèn cầu Minh Đường'), pt2(-6, -12, 'Đèn thềm Chính Điện'), pt2(6, -12, 'Đèn thềm Chính Điện'), pt2(-28, 18, 'Đèn Thủy Tạ'), pt2(48, -21, 'Đèn Vọng Tiên Lâu')],
    },
    trees: [
      ...grove('pine', [-54, -49], [-40, -50, 1.25], [-26, -49], [-12, -48], [14, -49, 1.2], [28, -48], [44, -49]),
      ...grove('ginkgo', [-62, 28, 1.28], [62, 28, 1.28], [-62, 46], [62, 46]),
      ...grove('peach', [-34, 22], [34, 22], [-34, -10], [34, -10]),
      ...grove('willow', [-6, -7], [6, -7], [-12, 17], [12, 17]),
      ...grove('osmanthus', [-60, -34], [64, -14]),
    ],
  },
  moorish: {
    site: {
      title: 'Viện Song Thủy Tây Ban Nha',
      cachCuc: 'Song Mương Tụ Thủy · Khúc Kính Đón Khí · Tả Tháp Cao Hữu Vòm Đình',
      precedent: 'Vườn mương nước cổ và sân cung vòm đá Tây Ban Nha',
      concept: 'Hai dải mương nước song song dẫn khí mát dọc sân lát đất nung, nhánh thủy phụ hướng sang Vòm Đình vườn cam bên tây, Tháp Vọng Nguyệt 5 tầng vươn cao bên góc Thanh Long.',
      fengShui: 'Hàng bách xanh dựng bình phong sau lưng. Đường vào uốn sang một nhịp ở tiền sân trước khi tiến giữa song mương để tránh trực xung cửa sảnh.',
      materials: ['gạch men hoa lam', 'vữa vôi chạm nổi', 'đất nung già', 'đá cẩm thạch mài'],
      rooms: ['Sảnh vòm cổ', 'Phòng trà vườn cam tầng 2', 'Nhạc phòng tầng 3', 'Hành lang ngắm mương tầng 4', 'Nhà Khách 2 tầng', 'Tháp Vọng Nguyệt 5 tầng'],
      facade: 'Khung cửa vòm móng ngựa chạm nổi, hành lang vòm mảnh cao hai tầng trên nền gạch men xanh lục lam.',
      view: 'Đứng từ góc Vòm Đình nhìn ngang nhánh nước qua hàng cột vòm tới Đại Sảnh và đỉnh Tháp Vọng Nguyệt lấp lánh dưới trời quang.',
      signature: 'song-muong-nhanh-ngang | qubba-bach-ho | minaret-thanh-long',
      waterPlan: { front: true, rear: false },
    },
    poses: [[3, -24], [42, 4, -Q]],
    fronts: [mainFlanks('loggia', 12, 10, 3.0, 0.95), mainFlanks('lattice', 5.2, 3.8, 2.1, 0.28)],
    pav: [-38, 6, 'Vòm Đình Vườn Cam'],
    tower: [42, -29],
    mound: ground('trees', -16, -45, 44, 7),
    water: [
      basin('canal', -7, 3, 4.2, 18),
      basin('canal', 13, 3, 4.2, 18),
      basin('canal', -22, 3, 9, 4.2),
    ],
    yards: {
      front: rect(0, 34, 84, 24),
      side: rect(-39, -24, 26, 26),
    },
    routes: [
      path('brick', 3.2, 'gate', [0, 22], [3, 16], [3, -10], 'main'),
      path('stone', 2.3, [3, 15], [30, 15], [30, 4], 'guest'),
      path('brick', 2.2, [3, 15], [-31, 15], [-38, 11]),
      path('stone', 2.2, [3, -10], [28, -10], [28, -16], [42, -16], 'tower'),
      path('gravel', 2.0, 'rearGate', [0, -40], [3, -38], 'mainBack'),
    ],
    accents: {
      urnStyle: 1,
      urns: [pt2(-8, -12, 'Chậu đất nung vườn cam'), pt2(14, -12, 'Chậu đất nung vườn cam'), pt2(-32, 11, 'Bình sứ Vòm Đình'), pt2(34, -17, 'Bình gốm chân tháp')],
      lanterns: [pt2(-2, 15, 'Đèn đồng Song Mương'), pt2(8, 15, 'Đèn đồng Song Mương'), pt2(-2, -9, 'Đèn vòm Đại Sảnh'), pt2(8, -9, 'Đèn vòm Đại Sảnh'), pt2(-33, 6, 'Đèn Vòm Đình'), pt2(38, -20, 'Đèn Tháp Vọng Nguyệt')],
    },
    trees: [
      ...grove('cypress', [-46, -45], [-34, -46, 1.2], [-22, -45], [-10, -46], [12, -46], [24, -45, 1.2], [36, -45], [48, -44]),
      ...grove('palm', [-48, 22, 1.22], [48, 22, 1.22], [-48, 40], [48, 40]),
      ...grove('olive', [-14, 10], [22, 10], [-14, -4], [22, -4]),
      ...grove('frangi', [-44, 15], [-32, 17]),
      ...grove('jacaranda', [24, 18], [-22, -10]),
    ],
  },
  hue: {
    site: {
      title: 'Phủ Sen Bình Phong Kim Long',
      cachCuc: 'Bình Phong Khúc Kính · Liên Trì Tụ Lộc · Tả Đông Sương Hữu Thủy Tạ',
      precedent: 'Phủ Tuy Lý Vương, Vỹ Dạ và Trường Du Tạ, Huế',
      concept: 'Từ Tam Quan gạch nung, lối đi bẻ mềm bên vai hồ sen rộng lệch về Thanh Long rồi mới mở ra sân gạch nhà rường kép. Đông–Tây Sương bố trí lệch hàng tạo chiều sâu mượn cảnh đặc trưng Huế.',
      fengShui: 'Hồ sen tụ thủy phía Đông Nam sân trước, dải đá lũy tre sau lưng chắn gió bấc; Trường Du Lầu 5 tầng tọa vững góc Thanh Long, Thủy Tạ Sen nhẹ nhàng bên Bạch Hổ.',
      materials: ['ngói liệt men rêu', 'gỗ mít chạm nổi', 'gạch Bát Tràng đỏ', 'đá Thanh đẽo tay'],
      rooms: ['Chính đường bàn khoa', 'Gian thờ gỗ rường tầng 2', 'Thư phòng ngắm sen tầng 3', 'Đông–Tây Sương 2 tầng', 'Trường Du Lầu 5 tầng'],
      facade: 'Nhà rường trùng thiềm điệp ốc, cửa bàn khoa thượng song hạ bản, mái hắt chái hiên sâu thoáng.',
      view: 'Dừng chân ở vai hồ ngắm Thủy Tạ Sen nghiêng bóng nước, rẽ sang sân gạch nhìn trọn mái ngói liệt và tháp chuông cổ.',
      signature: 'lien-tri-lech-dong | song-suong-lech-hang | truong-du-lau',
      waterPlan: { front: true, rear: false },
    },
    poses: [[0, -25], [46, 2, -Q], [-46, 8, Q]],
    fronts: [mainFlanks('canopy', 14, 12, 0.72, 1.1), mainFlanks('screen', 5.5, 5.0, 1.9, 0.28), mainFlanks('lattice', 5.5, 5.0, 2.0, 0.26)],
    pav: [-22, 6, 'Thủy Tạ Sen'],
    tower: [46, -29],
    mound: ground('rock', -24, -46, 28, 7),
    water: [basin('lotus', 8, 5, 22, 16)],
    yards: {
      front: rect(0, 35, 86, 22),
      side: rect(-44, -25, 28, 24),
    },
    routes: [
      path('brick', 3.0, 'gate', [0, 22], [-9, 17], [-9, -8], [0, -8], 'main'),
      path('stone', 2.3, [-9, 17], [-32, 17], [-32, 8], 'wing'),
      path('stone', 2.2, [-9, 6], [-17, 6]),
      path('brick', 2.4, [0, 22], [28, 19], [32, 2], 'guest'),
      path('stone', 2.3, [0, -8], [30, -8], [30, -16], [46, -16], 'tower'),
      path('gravel', 2.0, 'rearGate', [0, -42], 'mainBack'),
    ],
    accents: {
      urnStyle: 0,
      urns: [pt2(-9, -12, 'Chậu sứ pháp lam Huế'), pt2(9, -12, 'Chậu sứ pháp lam Huế'), pt2(-16, 12, 'Đôn sen Thủy Tạ'), pt2(38, -19, 'Chậu đá Trường Du Lầu')],
      lanterns: [pt2(-5, 21, 'Đèn đá Tam Quan'), pt2(5, 21, 'Đèn đá Tam Quan'), pt2(-11, -6, 'Đèn sân gạch'), pt2(11, -6, 'Đèn sân gạch'), pt2(-17, 2, 'Đèn Thủy Tạ Sen'), pt2(42, -20, 'Đèn Trường Du Lầu')],
    },
    trees: [
      ...grove('bamboo', [-52, -46], [-44, -47], [-36, -46], [14, -45], [22, -46], [30, -45]),
      ...grove('banyan', [-55, 26, 1.22], [54, -42, 1.22]),
      ...grove('frangi', [-30, 14], [-30, -2], [25, 8], [25, -4]),
      ...grove('plum', [-54, 38], [54, 38], [-34, -42]),
      ...grove('palm', [-56, 46], [56, 46]),
    ],
  },
  tuscan: {
    site: {
      title: 'Biệt Viện Bậc Vườn Ô Liu',
      cachCuc: 'Đồi Bách Hậu Chẩm · Bồn Phun Minh Đường · Lối Sỏi Chéo Tránh Xung',
      precedent: 'Biệt viện đồi Ý cổ và hành lang vòm đá vùng miền Trung Ý',
      concept: 'Lối sỏi trắng chéo qua tán ô liu dẫn vòng bồn phun đá xám trước mặt tiền vàng đất. Nhà Khách xoay ngang đón nắng nam, Tháp Chuông Đá 5 tầng vươn sau vườn bách.',
      fengShui: 'Rừng bách tựa sơn phía bắc giữ khí ấm; lối vào bẻ chéo tránh xộc thẳng đại sảnh; bồn phun tụ khí trước hiên; Tháp Chuông bên Tả, Hành Lang Vườn thấp bên Hữu.',
      materials: ['đá xám mịn cổ điển', 'ngói ống đất nung', 'vữa vàng đất ấm', 'sỏi vôi sáng'],
      rooms: ['Sảnh hành lang vòm', 'Phòng yến rượu vang tầng 2', 'Thư viện nhìn đồi tầng 3', 'Nhà Khách Ô Liu 2 tầng', 'Tháp Chuông Đá 5 tầng'],
      facade: 'Hành lang vòm ba nhịp đá xám, tường vữa đất nung ấm, viền cửa chạm nổi và mái ngói ống rộng vành.',
      view: 'Men theo dải sỏi chéo xuyên vườn ô liu sẽ thấy bóng Hành Lang Vườn bên trái, bồn phun giữa sân và Tháp Chuông Đá cao vút góc phải.',
      signature: 'loi-soi-cheo-oliu | nha-khach-xoay-nam | campanile-5-tang',
      waterPlan: { front: true, rear: false },
    },
    poses: [[-2, -23], [35, 6, 0]],
    fronts: [mainFlanks('loggia', 11, 9.5, 2.9, 0.85), mainFlanks('pergola', 4.8, 4.4, 0.72, 0.78)],
    pav: [-39, 8, 'Hành Lang Vườn Ô Liu'],
    tower: [39, -26],
    mound: ground('trees', 12, -43, 48, 7),
    water: [basin('parterre', 2, 4, 14, 13)],
    yards: {
      front: rect(0, 33, 82, 22),
      side: rect(-39, -22, 22, 24),
    },
    routes: [
      path('gravel', 3.0, 'gate', [0, 20], [-12, 15], [-12, -6], [-2, -9], 'main'),
      path('stone', 2.3, [-12, 15], [-32, 15], [-39, 13]),
      path('gravel', 2.4, [0, 20], [18, 19], [35, 19], 'guest'),
      path('stone', 2.2, [-2, -9], [22, -9], [22, -13], [39, -13], 'tower'),
      path('gravel', 2.0, 'rearGate', [0, -39], [-2, -36], 'mainBack'),
    ],
    accents: {
      urnStyle: 1,
      urns: [pt2(-10, -11, 'Chậu đất nung vườn Ý'), pt2(6, -11, 'Chậu đất nung vườn Ý'), pt2(-33, 12, 'Chậu ô liu hành lang'), pt2(34, -15, 'Chậu đá chân tháp')],
      lanterns: [pt2(-8, 17, 'Đèn đá lối sỏi'), pt2(10, 17, 'Đèn đá lối sỏi'), pt2(-7, -10, 'Đèn hiên vòm đá'), pt2(3, -10, 'Đèn hiên vòm đá'), pt2(-34, 8, 'Đèn Hành Lang Vườn'), pt2(35, -17, 'Đèn Tháp Chuông Đá')],
    },
    trees: [
      ...grove('olive', [16, -4, 1.25], [22, -2], [16, 10], [-22, 2], [-22, 10], [-28, 6]),
      ...grove('cypress', [-42, -43], [-30, -44], [-18, -43], [10, -44, 1.25], [22, -43], [34, -42], [46, -40]),
      ...grove('magnolia', [-45, 26, 1.22], [45, 28, 1.2]),
      ...grove('jacaranda', [-44, -4], [46, 18]),
    ],
  },
  nhatban: {
    site: {
      title: 'Trà Viên Đá Rửa Cổ Đô',
      cachCuc: 'Khô Sơn Thủy Đôi · Lối Đá Khúc Triết · Tả Thiên Thủ Hữu Trà Đình',
      precedent: 'Biệt cung vườn trà cổ và thư viện truyền thống Nhật Bản',
      concept: 'Vườn trà đá rửa uốn nhiều khúc quanh khu vườn đá khô sỏi cào và hồ cá chép gấm phía đông, ghé đình chờ trà trước khi đặt chân lên hiên gỗ tuyết tùng. Thiên Thủ Các 6 tầng sừng sững góc Thanh Long.',
      fengShui: 'Đồi đá thông đen che chắn hậu chẩm; vườn sỏi khô phối hợp hồ nước tĩnh tạo thế âm dương minh đường; lối đá vườn trà khúc chiết giữ khí thanh tĩnh.',
      materials: ['gỗ tuyết tùng thơm', 'ngói xám hai tầng dốc', 'đá kê tự nhiên', 'sỏi xám cào sóng'],
      rooms: ['Sảnh thư viện trải chiếu cói', 'Phòng trà nhìn phong tầng 2', 'Thưởng nguyệt các tầng 3', 'Khách Quán Trà 2 tầng', 'Thiên Thủ Các 6 tầng'],
      facade: 'Dải hành lang gỗ chạy suốt, cửa trượt giấy trắng và ô chấn song chạm tinh xảo dưới mái ngói xám trầm mặc.',
      view: 'Từ khúc rẽ lối đá nhìn xuyên tán phong đỏ qua vườn đá khô tới mái ngói xám, phía xa Thiên Thủ Các nổi bật trên nền trời.',
      signature: 'karesansui-va-ho-koi | roji-khuc-triet | thien-thu-cac-6-tang',
      waterPlan: { front: true, rear: false },
    },
    poses: [[-2, -26], [48, 2, -Q]],
    fronts: [mainFlanks('lattice', 14, 13, 1.75, 0.28), mainFlanks('canopy', 6.2, 5.5, 0.58, 0.85)],
    pav: [-44, 10, 'Đình Đợi Trà'],
    tower: [48, -31],
    mound: ground('rock', 22, -47, 26, 7),
    water: [
      basin('zen', -15, 2, 20, 14),
      basin('pond', 18, 9, 14, 10),
    ],
    yards: {
      front: rect(0, 35, 94, 22),
      side: rect(-46, -24, 26, 24),
    },
    routes: [
      path('stone', 2.6, 'gate', [0, 22], [-28, 19], [-32, 12], [-32, -9], [-12, -9], [-2, -9], 'main'),
      path('gravel', 2.0, [-32, 13], [-39, 13], [-44, 13]),
      path('stone', 2.2, [0, 22], [14, 20], [34, 20], [34, 2], 'guest'),
      path('stone', 2.2, [-2, -9], [32, -9], [32, -17], [48, -17], 'tower'),
      path('gravel', 2.0, 'rearGate', [0, -43], [-2, -40], 'mainBack'),
    ],
    accents: {
      urnStyle: 0,
      urns: [pt2(-12, -13, 'Chậu đá rửa tay'), pt2(8, -13, 'Đôn gốm trà đạo'), pt2(-39, 15, 'Chậu đá Đình Đợi Trà'), pt2(42, -20, 'Đôn thông cảnh')],
      lanterns: [pt2(-6, 21, 'Đèn đá cổng vườn'), pt2(6, 21, 'Đèn đá cổng vườn'), pt2(-28, 4, 'Đèn đá vườn sỏi'), pt2(6, 9, 'Đèn đá hồ cá'), pt2(-39, 10, 'Đèn Đình Đợi Trà'), pt2(44, -22, 'Đèn Thiên Thủ Các')],
    },
    trees: [
      ...grove('pine', [-42, -46, 1.25], [-26, -47], [-12, -46], [14, -47, 1.22], [28, -47], [42, -46]),
      ...grove('maple', [-44, -2, 1.25], [-34, 14], [-4, 14], [10, -2]),
      ...grove('sakura', [-56, 32, 1.2], [56, 32, 1.2], [36, 24], [56, -42]),
      ...grove('bamboo', [-56, -42], [-58, -36], [56, -38]),
      ...grove('wisteria', [-50, 14]),
    ],
  },
  kinh: {
    site: {
      title: 'Nhà Kính Bờ Ngang Hiện Đại',
      cachCuc: 'Bạch Dương Hậu Chẩm · Kính Thủy Hoành Ba · Tả Tháp Kính Hữu Thủy Đình',
      precedent: 'Kiến trúc nhà kính tối giản và bể phản chiếu mặt ngang hiện đại',
      concept: 'Mặt bể phản chiếu kéo dài theo phương ngang cắt ánh sáng trên nền đá vân mây. Khối kính chính 5 tầng vươn thanh thoát cùng Tháp Kính Vọng Nguyệt 7 tầng đặt đúng cung Thanh Long.',
      fengShui: 'Hàng bạch dương kết hợp tường cây hậu chẩm chắn gió; bể nước ngang gom thủy khí trước tiền sảnh, đường dạo rẽ vòng đầu đông để không phạm trực xung.',
      materials: ['đá tự nhiên vân mây', 'kính siêu trong cách nhiệt', 'thép phay đen mờ', 'đá ngọc xuyên sáng'],
      rooms: ['Sảnh xuyên sáng', 'Phòng khách kính tầng 2', 'Phòng triển lãm tầng 3', 'Thư viện tầng 4', 'Sảnh ngắm trời tầng 5', 'Tháp Kính 7 tầng'],
      facade: 'Khung thép thanh mảnh, hai băng ban công đua sâu và khối tầng trên lùi nhịp sau vách kính toàn phần.',
      view: 'Đứng sát mép nước phía nam thu trọn hình phản chiếu của khối kính 5 tầng và tháp kính 7 tầng lồng vào bóng bạch dương.',
      signature: 'be-ngang-travertine | khoi-kinh-5-tang | thap-kinh-7-tang-dong',
      waterPlan: { front: true, rear: false },
    },
    poses: [[-3, -22], [38, 6, -Q]],
    fronts: [mainFlanks('terrace', 11, 11, 0.72, 1.1), mainFlanks('bay', 5.0, 4.2, 2.2, 0.68)],
    pav: [-37, 10, 'Đình Kính'],
    tower: [38, -26],
    mound: ground('hedge', -22, -42, 28, 3),
    water: [basin('pool', -6, 2, 32, 6.5)],
    yards: {
      front: rect(0, 32, 80, 20),
      side: rect(-39, -20, 22, 22),
    },
    routes: [
      path('stone', 3.0, 'gate', [0, 19], [16, 17], [16, -7], [-3, -7], 'main'),
      path('stone', 2.2, [16, 12], [28, 12], [28, 6], 'guest'),
      path('stone', 2.1, [0, 19], [-26, 16], [-37, 15]),
      path('stone', 2.2, [16, -7], [26, -7], [26, -13], [38, -13], 'tower'),
      path('gravel', 2.0, 'rearGate', [0, -38], [-3, -35], 'mainBack'),
    ],
    accents: {
      urnStyle: 2,
      urns: [pt2(-12, -10, 'Chậu đá vân mây'), pt2(6, -10, 'Chậu đá vân mây'), pt2(-32, 14, 'Bồn đá Đình Kính'), pt2(32, -16, 'Chậu thép chân tháp')],
      lanterns: [pt2(-16, 7, 'Cột đèn thép bờ hồ'), pt2(8, 7, 'Cột đèn thép bờ hồ'), pt2(-8, -9, 'Đèn sàn sảnh kính'), pt2(4, -9, 'Đèn sàn sảnh kính'), pt2(-32, 10, 'Đèn Đình Kính'), pt2(34, -18, 'Đèn Tháp Kính')],
    },
    trees: [
      ...grove('birch', [-44, -42], [-34, -43, 1.2], [-22, -43], [-10, -42], [10, -43], [22, -42, 1.2], [34, -43], [44, -41]),
      ...grove('ginkgo', [-46, 24, 1.3], [46, 26, 1.2]),
      ...grove('olive', [22, 14], [22, -2], [-28, 2]),
      ...grove('maple', [-46, 38], [46, 38]),
    ],
  },
  palladian: {
    site: {
      title: 'Biệt Viện Tứ Vọng Cổ Điển',
      cachCuc: 'Tứ Vọng Vòm Tròn · Song Hoa Viên Tụ Khí · Tả Tháp Hữu Vọng Đài',
      precedent: 'Biệt viện đối xứng bốn mặt và vườn cổ điển thời Phục Hưng Ý',
      concept: 'Bố cục chữ thập đối xứng nghiêm cẩn trên nền phủ 138 × 110 m. Đôi vườn hoa phun nước ôm lấy trục lễ nghi, hành lang sau mở tầm nhìn thứ tư ra vườn bách, Vọng Lâu Vòm Tròn 5 tầng đứng uy nghi góc Thanh Long.',
      fengShui: 'Hàng bách cao chắn gió hậu phương; song vườn hoa tụ thủy cân bằng đôi bên; Đài Vọng Bách ngắm cảnh bên Hữu Bạch Hổ đối ứng Tháp Vòm Tròn bên Tả Thanh Long.',
      materials: ['đá vôi chạm cổ điển', 'vữa màu ngà cổ điển', 'đá xanh bậc hiên', 'sỏi kem sàng mịn'],
      rooms: ['Tiền sảnh cột đá cổ', 'Đại sảnh vòm tròn', 'Phòng khách tây tầng 2', 'Phòng yến đông tầng 3', 'Phòng vòm tầng 4', 'Vọng Lâu Vòm Tròn 5 tầng'],
      facade: 'Hiên cột đá cân xứng, lan can con tiện đá chạm và vòm tròn cổ điển nâng cao giữa mái.',
      view: 'Đứng trên bậc thềm nhìn xuyên qua hai vườn hoa xanh mướt ra cổng sắt rèn, rồi dạo dọc trục ngang sang Đài Vọng Bách.',
      signature: 'truc-chu-thap-palladio | song-parterre-can | rotunda-5-tang',
      waterPlan: { front: true, rear: false },
    },
    poses: [[0, -22], [44, 7, Math.PI]],
    fronts: [mainFlanks('terrace', 15, 11, 0.82, 0.92), mainFlanks('loggia', 5.8, 4.6, 2.7, 0.72)],
    pav: [-46, 7, 'Đài Vọng Bách'],
    tower: [49, -27],
    mound: ground('trees', 0, -47, 74, 7),
    water: [
      basin('parterre', -17, 6, 16, 14),
      basin('parterre', 17, 6, 16, 14),
    ],
    yards: {
      front: rect(0, 35, 96, 24),
      side: rect(-46, -22, 28, 26),
    },
    routes: [
      path('gravel', 3.8, 'gate', [0, 20], [0, -7], 'main'),
      path('stone', 2.6, [30, 19], [-46, 19], [-46, 12]),
      path('gravel', 2.3, [0, -7], [44, -7], 'guest'),
      path('stone', 2.4, [30, -7], [36, -7], [36, -15], [49, -15], 'tower'),
      path('gravel', 2.2, 'rearGate', [0, -40], 'mainBack'),
      path('gravel', 2.2, [-28, -40], [28, -40]),
    ],
    accents: {
      urnStyle: 1,
      urns: [pt2(-12, -9, 'Đỉnh đá cẩm thạch cổ điển'), pt2(12, -9, 'Đỉnh đá cẩm thạch cổ điển'), pt2(-10, 17, 'Chậu hoa vườn trước'), pt2(10, 17, 'Chậu hoa vườn trước')],
      lanterns: [pt2(-5, 20, 'Đèn đá cổ điển'), pt2(5, 20, 'Đèn đá cổ điển'), pt2(-7, -8, 'Đèn bậc hiên cột'), pt2(7, -8, 'Đèn bậc hiên cột'), pt2(-41, 7, 'Đèn Đài Vọng Bách'), pt2(45, -18, 'Đèn Vọng Lâu Vòm Tròn')],
    },
    trees: [
      ...grove('cypress', [-56, -47], [-42, -48], [-28, -47], [-14, -48], [14, -48], [28, -47, 1.25], [42, -48], [56, -46]),
      ...grove('magnolia', [-56, 18, 1.25], [56, 20, 1.22], [-34, 21], [34, 21]),
      ...grove('olive', [-30, -2], [30, -2]),
      ...grove('birch', [-58, 38], [58, 38]),
    ],
  },
  chateau: {
    site: {
      title: 'Lâu Đài Sân Móng Ngựa Hoàng Gia',
      cachCuc: 'Móng Ngựa Minh Đường · Song Thêu Hậu Viên · Tả Vọng Lâu Hữu Vọng Đình',
      precedent: 'Lâu đài cổ điển Pháp cùng vườn hoa thêu đối xứng và sân đón móng ngựa',
      concept: 'Khối lâu đài Pháp 5 tầng tiến gần sân đón hình móng ngựa ôm trọn đài phun trung tâm, mở ra vườn hoa thêu song đôi phía hậu. Tháp Canh Đá 6 tầng uy vệ góc Thanh Long.',
      fengShui: 'Đài phun trung tâm trong vòng xe ngựa vừa tụ thủy Minh Đường vừa hóa giải trực xung; vườn thêu song đôi phía sau cùng hàng bách cao nâng đỡ thế tọa sơn.',
      materials: ['đá vôi trắng cổ điển', 'đá phiến xanh đen', 'sỏi xám Pháp', 'sắt rèn mạ vàng'],
      rooms: ['Sảnh lớn Danh Dự', 'Phòng nhạc tầng 2', 'Phòng tranh tầng 3', 'Thư viện quý tộc tầng 4', 'Gác mái đá phiến tầng 5', 'Tháp Canh Đá 6 tầng'],
      facade: 'Cặp vịnh cửa kính vòm cao có gờ tầng đá sáng, lan can sắt rèn và mái đá phiến xen cửa sổ mái.',
      view: 'Qua cổng sắt rèn nhìn vòng sỏi móng ngựa ôm đài phun hướng lên mái đá phiến đồ sộ; bước xuyên sảnh ra sau là cặp vườn thêu nối thẳng cổng hậu.',
      signature: 'san-mong-ngua-dai-phun | lau-dai-5-tang | song-theu-hau-vien',
      waterPlan: { front: true, rear: true },
    },
    poses: [[0, -6], [46, 5, -Q]],
    fronts: [mainFlanks('bay', 14, 9.5, 3.2, 0.72), mainFlanks('terrace', 6.0, 5.2, 0.72, 0.80)],
    pav: [-45, 5, 'Vọng Đình Sân Xe'],
    tower: [46, -30],
    mound: ground('trees', 0, -49, 72, 6),
    water: [
      basin('parterre', 0, 18, 16, 9),
      basin('parterre', -16, -32, 18, 16),
      basin('parterre', 16, -32, 18, 16),
    ],
    yards: {
      front: rect(0, 38, 92, 22),
      side: rect(-45, -28, 28, 26),
    },
    routes: [
      path('gravel', 3.0, 'gate', [0, 26], [-14, 24], [-18, 18], [-14, 11], [0, 9.5], 'main'),
      path('gravel', 3.0, [0, 26], [14, 24], [18, 18], [14, 11], [0, 9.5]),
      path('stone', 2.2, [18, 18], [34, 15], [34, 5], 'guest'),
      path('stone', 2.2, [-18, 18], [-36, 14], [-45, 10]),
      path('stone', 2.2, [34, -8], [34, -17], [46, -17], 'tower'),
      path('gravel', 3.0, 'rearGate', [0, -44], [0, -21], 'mainBack'),
      path('gravel', 2.2, [-32, -44], [32, -44]),
    ],
    accents: {
      urnStyle: 1,
      urns: [pt2(-12, 8, 'Đỉnh đá hoàng gia'), pt2(12, 8, 'Đỉnh đá hoàng gia'), pt2(-11, 24, 'Bình hoa móng ngựa'), pt2(11, 24, 'Bình hoa móng ngựa')],
      lanterns: [pt2(-15, 22, 'Đèn sắt Pháp sân xe'), pt2(15, 22, 'Đèn sắt Pháp sân xe'), pt2(-7, 8, 'Đèn thềm Lâu Đài'), pt2(7, 8, 'Đèn thềm Lâu Đài'), pt2(-40, 5, 'Đèn Vọng Đình'), pt2(42, -20, 'Đèn Tháp Canh Đá')],
    },
    trees: [
      ...grove('cypress', [-52, -49], [-38, -50], [-24, -49], [-10, -49], [10, -49], [24, -49], [38, -50], [52, -48]),
      ...grove('magnolia', [-50, 22, 1.24], [50, 22, 1.24], [-30, 25], [30, 25]),
      ...grove('maple', [-54, 40], [54, 40], [-32, -42], [32, -42]),
      ...grove('wisteria', [-52, 12], [6, -42]),
    ],
  },
  giangnam: {
    site: {
      title: 'Thủy Viện Khúc Giang Tô Châu',
      cachCuc: 'Nhị Hồ Khúc Giang · Mượn Cảnh Tháp Đông · Tả Long Sương Hữu Thủy Tạ',
      precedent: 'Chuyết Chính Viên và Lưu Viên, Tô Châu · nghệ thuật mượn cảnh hành lang quanh hồ',
      concept: 'Hồ lớn lệch phía đông và hồ nhỏ phía tây tạo eo đi bộ ngoằn ngoèo mượn cảnh tới Chính Đường 4 tầng. Thất Tầng Giang Nam Tháp 6 tầng vươn cao chuẩn cung Thanh Long phản chiếu xuống mặt hồ liễu rủ.',
      fengShui: 'Gò đá Thái Hồ và rừng trúc hậu chẩm giữ thế tựa sơn; đôi hồ bất đối xứng đón nước uốn lượn quanh Thủy Tạ Bạch Hổ; Tháp và Đông Sương nâng cao vai Thanh Long.',
      materials: ['đá Thái Hồ đục lỗ', 'gạch hoa thủng Tô Châu', 'tường vôi trắng ngà', 'ngói tiểu thanh xám'],
      rooms: ['Tiền viện mượn cảnh', 'Đại sảnh ngắm hồ', 'Thư phòng tầng 2', 'Họa đường tầng 3', 'Vọng hồ các tầng 4', 'Giang Nam Tháp 6 tầng'],
      facade: 'Tường trắng mái cong thanh thoát, cửa sổ hoa thủng khung cảnh và hành lang gỗ sẫm kết nối hai sương điện 3 tầng.',
      view: 'Vừa qua cổng chỉ thoáng thấy mặt hồ tây; bước tới eo cầu liễu rủ, cả hồ lớn cùng bóng Thất Tầng Tháp chợt mở bừng trước mắt.',
      signature: 'nhi-ho-to-chau | eo-dao-muon-canh | giang-nam-thap-dong',
      waterPlan: { front: true, rear: false },
    },
    poses: [[-2, -26], [50, 2, -Q], [-50, 8, Q]],
    fronts: [mainFlanks('gallery', 14, 13, 1.85, 0.80), mainFlanks('lattice', 5.8, 4.8, 2.2, 0.26), mainFlanks('screen', 5.8, 4.8, 2.1, 0.26)],
    pav: [-10, 4, 'Thủy Tạ Hai Hồ'],
    tower: [50, -31],
    mound: ground('rock', -24, -47, 30, 7),
    water: [
      basin('pond', 16, 4, 24, 18),
      basin('pond', -25, 5, 14, 12),
    ],
    yards: {
      front: rect(0, 35, 92, 22),
      side: rect(-47, -25, 28, 24),
    },
    routes: [
      path('stone', 2.4, 'gate', [0, 22], [-3, 16], [-1, 4], [-2, -9], 'main'),
      path('wood', 2.3, [0, 22], [33, 19], [36, 10], [36, 2], 'guest'),
      path('stone', 2.2, [-3, 16], [-37, 16], [-37, 8], 'wing'),
      path('stone', 2.1, [-1, 4], [-5, 4]),
      path('stone', 2.2, [-2, -9], [34, -9], [34, -17], [50, -17], 'tower'),
      path('gravel', 2.0, 'rearGate', [0, -43], [-2, -40], 'mainBack'),
    ],
    accents: {
      urnStyle: 0,
      urns: [pt2(-12, -13, 'Đôn đá Thái Hồ'), pt2(8, -13, 'Đôn đá Thái Hồ'), pt2(-10, 10, 'Chậu sen Thủy Tạ'), pt2(44, -20, 'Chậu trúc chân tháp')],
      lanterns: [pt2(-5, 21, 'Đèn đá hoa thủng'), pt2(5, 21, 'Đèn đá hoa thủng'), pt2(-4, -8, 'Đèn bờ hồ liễu'), pt2(4, -8, 'Đèn bờ hồ liễu'), pt2(-5, 2, 'Đèn Thủy Tạ Hai Hồ'), pt2(46, -22, 'Đèn Giang Nam Tháp')],
    },
    trees: [
      ...grove('willow', [30, -4, 1.25], [31, 6, 1.28], [16, 16], [-34, 13]),
      ...grove('bamboo', [-46, -47], [-38, -48], [14, -46], [24, -47], [34, -46], [58, -42]),
      ...grove('plum', [-14, 16], [-36, -4], [24, -10]),
      ...grove('ginkgo', [-36, -44, 1.22], [58, 30], [-58, 30]),
      ...grove('osmanthus', [54, 18], [-54, 22]),
    ],
  },
  toigian: {
    site: {
      title: 'Nhà Hai Khe Sáng Tối Giản',
      cachCuc: 'Nhị Khe Ánh Sáng · Thủy Tiền Hậu Hô Ứng · Tả Lập Phương Hữu Tĩnh Hiên',
      precedent: 'Kiến trúc bê tông ánh sáng và khối trắng tối giản hiện đại',
      concept: 'Một khe nước dọc dẫn hướng ánh sáng sân trước và một bể ngang thu bầu trời phía sau nhà. Hình khối bê tông trắng tối giản tách rõ sân tĩnh bên tây và khối khách 2 tầng bên đông.',
      fengShui: 'Hàng bạch dương và dải tường cây phía bắc bảo vệ bể hậu; khe nước trước đặt lệch trục cửa chính giữ sân khô thoáng đãng; Tháp Khối Lập Phương 5 tầng trấn cung Thanh Long.',
      materials: ['bê tông trần đánh bóng', 'đá vôi mài nhám', 'sỏi trắng hạt đều', 'nhôm xước bạc'],
      rooms: ['Sảnh xuyên sáng', 'Phòng trưng bày tầng 2', 'Thiền phòng kính tầng 3', 'Khối Khách 2 tầng', 'Tháp Lập Phương 5 tầng'],
      facade: 'Hai mảng tường trượt hình học thuần khiết, mái bản mỏng đua dài và băng kính lõm sâu giảm nắng gắt.',
      view: 'Đi dọc mép khe nước đứng soi bóng tường bê tông, bước qua sảnh xuyên sáng sẽ thấy bầu trời thu gọn trong bể ngang phía hậu.',
      signature: 'khe-nuoc-doc-be-hau-ngang | toi-gian-andou | thap-lap-phuong-5-tang',
      waterPlan: { front: true, rear: true },
    },
    poses: [[-2, -16], [34, 7, 0]],
    fronts: [mainFlanks('screen', 10, 9.2, 2.55, 0.36), mainFlanks('canopy', 4.8, 4.4, 0.52, 0.88)],
    pav: [-34, 8, 'Hiên Sân Tĩnh'],
    tower: [36, -24],
    mound: ground('hedge', 22, -41, 24, 3),
    water: [
      basin('pool', 9, 6, 4.5, 14),
      basin('pool', -14, -34, 16, 4),
    ],
    yards: {
      front: rect(0, 31, 76, 20),
      side: rect(-35, -16, 20, 22),
    },
    routes: [
      path('stone', 2.8, 'gate', [0, 19], [-5, 14], [-5, -2], [-2, -2], 'main'),
      path('stone', 2.2, [0, 19], [18, 17], [34, 17], 'guest'),
      path('gravel', 2.0, [-5, 14], [-24, 14], [-34, 13]),
      path('stone', 2.2, [-2, -2], [22, -2], [22, -10], [36, -10], 'tower'),
      path('stone', 2.0, 'rearGate', [0, -34], [-2, -29], 'mainBack'),
    ],
    accents: {
      urnStyle: 2,
      urns: [pt2(-10, -5, 'Chậu bê tông điêu khắc'), pt2(6, -5, 'Chậu bê tông điêu khắc'), pt2(-29, 12, 'Chậu đá Hiên Tĩnh'), pt2(30, -14, 'Khối đá chân tháp')],
      lanterns: [pt2(-6, 16, 'Cột sáng tối giản'), pt2(14, 16, 'Cột sáng tối giản'), pt2(-6, -4, 'Đèn bậc sảnh trắng'), pt2(2, -4, 'Đèn bậc sảnh trắng'), pt2(-29, 8, 'Đèn Hiên Sân Tĩnh'), pt2(32, -16, 'Đèn Tháp Lập Phương')],
    },
    trees: [
      ...grove('olive', [-42, 20, 1.3], [-24, 6], [22, -8], [42, 20]),
      ...grove('birch', [-38, -41], [-26, -42, 1.2], [-14, -41], [6, -42], [18, -42], [38, -41]),
      ...grove('maple', [-44, 34], [44, 34]),
      ...grove('jacaranda', [-34, -36], [42, -34]),
    ],
  },
  hanok: {
    site: {
      title: 'Tùng Viện Sân Giữa Cổ Hàn',
      cachCuc: 'Tùng Sơn Sân Giữa · Liên Trì Đông Diện · Tả Chung Lâu Hữu Thư Đình',
      precedent: 'Nhà cổ truyền thống Hàn Quốc với khoảng sân giữa và hiên gỗ thoáng',
      concept: 'Hai dãy Đông Sương và Tây Sương quay mặt ôm lấy khoảng sân đất nện thoáng nắng. Liên trì đặt ở rìa đông sân, Thư Đình Hiên Gỗ đặt chuẩn bên Hữu Bạch Hổ, Chung Lâu 5 tầng sừng sững góc Thanh Long.',
      fengShui: 'Rừng thông đỏ tựa sơn phía bắc giữ nhiệt cho nền sưởi cổ; hồ sen lệch phía đông hứng dương khí mà giữ trung cung sân giữa khô ráo; Tả Chung Lâu cao, Hữu Thư Đình thanh thoát.',
      materials: ['ngói âm dương xám than', 'đá kê chân cột hoa cương', 'sân đất nện sáng', 'gỗ thông đỏ Hàn Quốc'],
      rooms: ['Hiên gỗ thoáng', 'Đại sảnh sưởi nền', 'Thư phòng cửa giấy tầng 2', 'Lầu ngắm tùng tầng 3', 'Đông – Tây Sương', 'Chung Lâu 5 tầng'],
      facade: 'Mái ngói xám liền dải mềm mại, hàng trụ gỗ thông trên đá kê và hệ cửa giấy truyền thống.',
      view: 'Từ cổng vào thấy khoảng sân giữa thoáng mở nối hai sương điện, bên phải bóng nước liên trì phản chiếu Chung Lâu, bên trái Thư Đình nép dưới tán phong.',
      signature: 'madang-chu-u-thoang | thu-dinh-bach-ho | chung-lau-hanok-dong',
      waterPlan: { front: true, rear: false },
    },
    poses: [[0, -24], [44, 5, -Q], [-44, 5, Q]],
    fronts: [mainFlanks('lattice', 13, 12, 1.85, 0.28), mainFlanks('canopy', 5.4, 4.6, 0.60, 0.80), mainFlanks('screen', 5.4, 4.6, 2.0, 0.30)],
    pav: [-24, 9, 'Thư Đình Hiên Gỗ'],
    tower: [44, -29],
    mound: ground('trees', 0, -45, 64, 7),
    water: [basin('pond', 12, 4, 15, 10)],
    yards: {
      front: rect(0, 34, 86, 22),
      side: rect(-44, -24, 24, 24),
    },
    routes: [
      path('gravel', 2.9, 'gate', [0, 21], [-5, 15], [-5, -6], [0, -7], 'main'),
      path('stone', 2.3, 'wing', [-32, 5], [-30, 15], [26, 15], [32, 5], 'guest'),
      path('gravel', 2.0, [-12, 15], [-24, 15], [-24, 13]),
      path('stone', 2.2, [0, -7], [28, -7], [28, -16], [44, -16], 'tower'),
      path('gravel', 2.0, 'rearGate', [0, -41], 'mainBack'),
    ],
    accents: {
      urnStyle: 0,
      urns: [pt2(-10, -11, 'Chum gốm cổ Hàn'), pt2(10, -11, 'Chum gốm cổ Hàn'), pt2(-19, 13, 'Đôn đá Thư Đình'), pt2(38, -19, 'Chậu tùng Chung Lâu')],
      lanterns: [pt2(-5, 20, 'Đèn đá cổng cổ'), pt2(5, 20, 'Đèn đá cổng cổ'), pt2(-7, -7, 'Đèn hiên gỗ'), pt2(7, -7, 'Đèn hiên gỗ'), pt2(-19, 9, 'Đèn Thư Đình Hiên Gỗ'), pt2(40, -20, 'Đèn Chung Lâu')],
    },
    trees: [
      ...grove('pine', [-48, -45], [-34, -46, 1.24], [-18, -45], [0, -46], [18, -45, 1.25], [34, -46], [48, -44]),
      ...grove('maple', [-32, -2, 1.2], [24, 9], [52, 24]),
      ...grove('ginkgo', [-54, 24], [54, 28], [-54, 40]),
      ...grove('camellia', [2, 8], [10, -5]),
      ...grove('sakura', [52, -40], [-52, -40]),
    ],
  },
  tudor: {
    site: {
      title: 'Trang Viên Sồi & Vườn Dệt Anh Cổ',
      cachCuc: 'Sồi Viên Hậu Chẩm · Đài Phun Vườn Dệt Minh Đường · Tả Tháp Đồng Hồ Hữu Nhà Sồi',
      precedent: 'Trang viên khung gỗ sồi và sân đồng hồ cổ điển nước Anh',
      concept: 'Thảm cỏ xanh ôm lấy vườn cây cắt tỉa đan dệt đối xứng cùng đài phun nước đá giữa trục, hóa giải trực xung vào Đại Sảnh 4 tầng khung gỗ sồi hun. Tháp Đồng Hồ 6 tầng đặt chuẩn cung Thanh Long, Nhà Vườn Sồi thư thả bên Bạch Hổ.',
      fengShui: 'Rừng thông phong sau lưng làm hậu chẩm; đài phun vườn hoa tụ thủy Minh Đường giữa hai dải đường dạo vòng; Tả Tháp Đồng Hồ cao, Hữu Nhà Vườn Sồi thấp.',
      materials: ['gỗ sồi hun đen', 'gạch đỏ nung Anh', 'vữa vôi kem', 'sỏi nâu vườn Anh'],
      rooms: ['Đại Sảnh khung sồi', 'Hành lang dài tầng 2', 'Thư phòng gia huy tầng 3', 'Vọng đài tầng 4', 'Cánh Khách 3 tầng', 'Tháp Đồng Hồ 6 tầng'],
      facade: 'Khung gỗ nửa dầm đen trắng, cửa sổ lồi vươn rộng, trụ ốp đá và đầu hồi tầng trên nhô bậc.',
      view: 'Từ cổng đi vòng mép vườn cây đan dệt, ngắm bóng Đài Phun và Đại Sảnh, ngước lên Tháp Đồng Hồ nhô cao phía Đông Bắc.',
      signature: 'knot-garden-dai-phun | long-gallery-tudor | thap-dong-ho-dong',
      waterPlan: { front: true, rear: false },
    },
    poses: [[-2, -23], [38, 4, Q]],
    fronts: [mainFlanks('bay', 11.5, 8.2, 3.2, 0.85), mainFlanks('buttress', 5.0, 1.35, 2.8, 0.55)],
    pav: [-39, 5, 'Nhà Vườn Sồi'],
    tower: [41, -28],
    mound: ground('trees', 0, -44, 62, 7),
    water: [basin('parterre', 0, 5, 14, 10)],
    yards: {
      front: rect(0, 33, 86, 22),
      side: rect(-41, -22, 24, 24),
    },
    routes: [
      path('gravel', 2.8, 'gate', [0, 20], [-19, 17], [-19, -7], [-2, -8], 'main'),
      path('gravel', 2.6, [0, 20], [19, 17], [19, -7], [-2, -8]),
      path('brick', 2.1, [19, 17], [51, 17], [51, 4], 'guest'),
      path('gravel', 2.1, [-19, 10], [-33, 10], [-39, 10]),
      path('stone', 2.2, [19, -7], [28, -7], [28, -15], [41, -15], 'tower'),
      path('gravel', 2.0, 'rearGate', [0, -39], [-2, -36], 'mainBack'),
    ],
    accents: {
      urnStyle: 1,
      urns: [pt2(-10, -11, 'Chậu đá sa thạch cổ'), pt2(6, -11, 'Chậu đá sa thạch cổ'), pt2(-11, 13, 'Đỉnh đá vườn hoa'), pt2(11, 13, 'Đỉnh đá vườn hoa')],
      lanterns: [pt2(-14, 17, 'Đèn xe ngựa cổ'), pt2(14, 17, 'Đèn xe ngựa cổ'), pt2(-7, -9, 'Đèn cổng Đại Sảnh'), pt2(3, -9, 'Đèn cổng Đại Sảnh'), pt2(-34, 5, 'Đèn Nhà Vườn Sồi'), pt2(37, -19, 'Đèn Tháp Đồng Hồ')],
    },
    trees: [
      ...grove('hedge', [-25, -1], [-25, 4], [-25, 9], [25, -1], [25, 4], [25, 9]),
      ...grove('pine', [-42, -44], [-24, -44, 1.2], [18, -44, 1.22], [36, -43]),
      ...grove('maple', [-48, 24, 1.28], [48, 28], [-48, 40]),
      ...grove('birch', [26, -45], [46, -40], [-36, -45]),
      ...grove('magnolia', [-48, 12], [50, -12]),
    ],
  },
  thai: {
    site: {
      title: 'Cung Điện Đình Sen Nhị Thềm',
      cachCuc: 'Nhị Thềm Liên Hoa · Bảo Tháp Thanh Long · Đình Sen Bạch Hổ Khí Hòa',
      precedent: 'Đại cung điện và bảo tháp chóp vàng cổ điển Thái Lan',
      concept: 'Hai hồ sen so le như bậc thềm gương dẫn khí mát vào Chính Điện mái chóp vàng 4 tầng. Lối đón phân nhánh uyển chuyển sang Cung Khách phương Đông và Đình Vườn Sen phương Tây, Bảo Tháp Vàng 6 tầng tỏa sáng góc Thanh Long.',
      fengShui: 'Gò đá và rặng đa cổ thụ bọc hậu chẩm; hai hồ sen đặt so le giữ minh đường rộng thoáng và làm dịu trục vào; Tả Bảo Tháp cao vút, Hữu Đình Sen thấp thanh nhã.',
      materials: ['ngói men đỏ xanh hoàng gia', 'đá nền sáng', 'gỗ tếch thếp vàng', 'gạch son thủ công'],
      rooms: ['Sảnh đón khách', 'Chính điện Hoàng gia', 'Phòng trà sen tầng 2', 'Tàng kinh các tầng 3', 'Vọng tháp đài tầng 4', 'Bảo Tháp Vàng 6 tầng'],
      facade: 'Ba nhịp mái giật cấp chóp cao, diềm mái thếp vàng và dải hành lang hắt bóng sâu mát.',
      view: 'Đứng tại thềm sen thứ nhất thấy Đình Sen nghiêng bóng; bước qua khúc lượn thứ hai là toàn cảnh Chính Điện và Bảo Tháp Vàng óng ánh.',
      signature: 'nhi-them-sen-so-le | chinh-dien-chofa-4-tang | bao-thap-chedi-6-tang',
      waterPlan: { front: true, rear: false },
    },
    poses: [[0, -25], [42, 4, 0]],
    fronts: [mainFlanks('canopy', 13, 10.5, 0.65, 1.12), mainFlanks('gallery', 5.8, 4.8, 1.9, 0.65)],
    pav: [-39, 9, 'Đình Vườn Sen'],
    tower: [45, -29],
    mound: ground('rock', -22, -46, 28, 7),
    water: [
      basin('lotus', -16, 9, 16, 10),
      basin('lotus', 11, -1, 14, 9),
    ],
    yards: {
      front: rect(0, 35, 92, 22),
      side: rect(-44, -24, 26, 24),
    },
    routes: [
      path('stone', 3.0, 'gate', [0, 22], [-3, 16], [-3, 3], [-2, -8], [0, -8], 'main'),
      path('brick', 2.3, [-3, 16], [-28, 16], [-39, 14]),
      path('stone', 2.4, [0, 22], [24, 19], [42, 19], 'guest'),
      path('stone', 2.3, [0, -8], [28, -8], [28, -16], [45, -16], 'tower'),
      path('gravel', 2.0, 'rearGate', [0, -42], 'mainBack'),
    ],
    accents: {
      urnStyle: 0,
      urns: [pt2(-10, -12, 'Chậu sen men vàng'), pt2(10, -12, 'Chậu sen men vàng'), pt2(-33, 13, 'Đôn sen Đình Sen'), pt2(39, -19, 'Bình hương Bảo Tháp')],
      lanterns: [pt2(-5, 21, 'Đèn trụ vàng cổng'), pt2(5, 21, 'Đèn trụ vàng cổng'), pt2(-6, -7, 'Đèn thềm Chính Điện'), pt2(6, -7, 'Đèn thềm Chính Điện'), pt2(-34, 9, 'Đèn Đình Vườn Sen'), pt2(41, -20, 'Đèn Bảo Tháp Vàng')],
    },
    trees: [
      ...grove('palm', [-48, 22, 1.24], [48, 22, 1.2], [-54, 38], [54, 38], [22, -45]),
      ...grove('banyan', [-46, -44, 1.28], [46, -44, 1.26]),
      ...grove('frangi', [-28, 10], [-22, 17], [24, 3], [22, -7]),
      ...grove('jacaranda', [-10, -46], [12, -46]),
      ...grove('camellia', [-54, 28], [54, 28]),
    ],
  },
  nhietdoi: {
    site: {
      title: 'Hiên Mưa Bờ Lá Nhiệt Đới',
      cachCuc: 'Đa Thụ Hậu Chẩm · Song Trì Hạ Nhiệt · Lối Gỗ Xuyên Tán Thanh Khí',
      precedent: 'Kiến trúc nhà vườn nhiệt đới hiện đại với lam gỗ và vườn treo',
      concept: 'Cầu gỗ tự nhiên đi xuyên giữa hai mặt hồ hạ nhiệt trước khi dẫn vào khối nhà 4 tầng bọc lam gỗ và vườn treo xanh mướt. Tháp Lam Gỗ 5 tầng vươn cao bên Thanh Long, Chòi Bờ Lá thư thái bên Bạch Hổ.',
      fengShui: 'Tán đa và tre nhiệt đới dày đặc phía sau giữ sinh khí; đôi bể nước đặt hai bên cầu gỗ giúp luồng gió mát thổi xuyên hiên đón nắng.',
      materials: ['đá bazan chẻ', 'gỗ dầu nan đứng', 'gạch bông gió', 'sàn gỗ chịu mưa'],
      rooms: ['Hiên mưa đón gió', 'Phòng khách mở tầng 2', 'Vườn treo đọc sách tầng 3', 'Hiên thượng tầng 4', 'Khối Khách Lam Gỗ 2 tầng', 'Tháp Lam Gỗ 5 tầng'],
      facade: 'Hai lớp lam gỗ đứng che nắng Tây, ban công trồng cây xanh rủ trên chân đế đá bazan tối màu.',
      view: 'Bước trên cầu gỗ giữa hai mặt nước gương soi bóng lam đứng, phía trái là Chòi Bờ Lá, phía phải Tháp Lam Gỗ vươn qua tán cọ.',
      signature: 'cau-go-song-tri | lam-go-vuon-treo | thap-lam-go-5-tang',
      waterPlan: { front: true, rear: false },
    },
    poses: [[-2, -22], [40, 3, -Q]],
    fronts: [mainFlanks('screen', 11, 10.5, 3.7, 0.58), mainFlanks('pergola', 5.4, 4.6, 0.70, 1.05)],
    pav: [-27, 11, 'Chòi Bờ Lá'],
    tower: [40, -27],
    mound: ground('trees', 10, -43, 52, 7),
    water: [
      basin('pool', 13, 6, 12, 16),
      basin('pool', -12, 1, 14, 6),
    ],
    yards: {
      front: rect(0, 33, 84, 20),
      side: rect(-40, -21, 24, 24),
    },
    routes: [
      path('wood', 2.9, 'gate', [0, 20], [1, 16], [1, -7], [-2, -8], 'main'),
      path('wood', 2.2, [1, 16], [28, 16], [28, 3], 'guest'),
      path('gravel', 2.0, [1, 16], [-18, 16], [-27, 15]),
      path('wood', 2.2, [1, -7], [26, -7], [26, -14], [40, -14], 'tower'),
      path('gravel', 2.0, 'rearGate', [0, -39], [-2, -35], 'mainBack'),
    ],
    accents: {
      urnStyle: 2,
      urns: [pt2(-10, -10, 'Chậu bazan nhiệt đới'), pt2(6, -10, 'Chậu bazan nhiệt đới'), pt2(-22, 14, 'Chậu cây Chòi Bờ Lá'), pt2(34, -17, 'Bồn bazan chân tháp')],
      lanterns: [pt2(-3, 18, 'Đèn đá bazan cầu gỗ'), pt2(5, 18, 'Đèn đá bazan cầu gỗ'), pt2(-6, -8, 'Đèn hiên mưa'), pt2(4, -8, 'Đèn hiên mưa'), pt2(-22, 11, 'Đèn Chòi Bờ Lá'), pt2(36, -19, 'Đèn Tháp Lam Gỗ')],
    },
    trees: [
      ...grove('banyan', [-44, 16, 1.28], [46, 16, 1.25], [44, -42, 1.22]),
      ...grove('palm', [16, -42], [24, -43], [-34, -42], [-48, 32], [48, 34]),
      ...grove('frangi', [-36, 4], [-22, 17], [26, 12], [-24, -4]),
      ...grove('bamboo', [-46, -40], [-48, -34], [48, 24], [50, 28]),
      ...grove('jacaranda', [-16, -44]),
    ],
  },
  mughal: {
    site: {
      title: 'Viện Tứ Cừ Vườn Cẩm Thạch',
      cachCuc: 'Tứ Phân Vườn Nước · Lục Cừ Tụ Thủy · Tả Tháp Cao Hữu Lầu Vòm',
      precedent: 'Vườn nước bốn phần và cung điện cẩm thạch cổ điển Ấn Độ – Ba Tư',
      concept: 'Sáu đoạn kênh nước lát cẩm thạch chia sân rộng 140 × 110 m thành Tứ Phân Thiên Đường. Chính Điện vòm củ hành 4 tầng khảm đá quý đứng trên bệ sa thạch cao, Tháp Vọng Nguyệt 7 tầng vươn trời góc Thanh Long đối ứng Lầu Vòm Cẩm Thạch bên Bạch Hổ.',
      fengShui: 'Hàng bách thẳng tắp sau lưng làm hậu chẩm vững chãi; hệ lục cừ đối xứng dẫn thủy khí hội tụ quanh trục chính mà không chắn cửa vòm lớn; Tả Tháp Vọng Nguyệt cao vút, Hữu Lầu Vòm thanh nhã.',
      materials: ['sa thạch đỏ cổ', 'cẩm thạch trắng mịn', 'đá quý khảm hoa', 'sỏi vàng óng'],
      rooms: ['Sân tứ phân vườn nước', 'Hiên vòm lớn', 'Đại sảnh khảm đá', 'Hậu cung tầng 2', 'Phòng châu báu tầng 3', 'Vọng nguyệt vòm tầng 4', 'Tháp Vọng Nguyệt 7 tầng'],
      facade: 'Cổng vòm lớn trung tâm, hai tầng lưới đá chạm thủng ở cánh bên và hàng chòi vòm trên diềm mái đua.',
      view: 'Đứng tại giao điểm tứ cừ ngắm sáu làn nước soi bóng vòm trắng khổng lồ, nhìn sang trái thấy Lầu Vòm Cẩm Thạch, nhìn sang phải thấy Tháp Vọng Nguyệt 7 tầng.',
      signature: 'tu-phan-charbagh-6-cu | vom-cam-thach-4-tang | minaret-7-tang',
      waterPlan: { front: true, rear: false },
    },
    poses: [[0, -25], [48, 2, 0]],
    fronts: [mainFlanks('lattice', 14, 13, 3.0, 0.40), mainFlanks('loggia', 6.2, 5.4, 2.7, 0.68)],
    pav: [-48, 4, 'Lầu Vòm Cẩm Thạch'],
    tower: [51, -30],
    mound: ground('trees', 0, -48, 74, 7),
    water: [
      basin('canal', -11, -1, 3.6, 12),
      basin('canal', 11, -1, 3.6, 12),
      basin('canal', -11, 16, 3.6, 10),
      basin('canal', 11, 16, 3.6, 10),
      basin('canal', -26, 2, 20, 3.2),
      basin('canal', 24, 2, 16, 3.2),
    ],
    yards: {
      front: rect(0, 38, 100, 22),
      side: rect(-48, -24, 30, 26),
    },
    routes: [
      path('stone', 4.0, 'gate', [0, 24], [0, 8], [0, -7], 'main'),
      path('brick', 2.8, [-42, 8], [0, 8], [36, 8], [36, 14], [48, 14], 'guest'),
      path('stone', 2.4, [0, -7], [36, -7], [36, -16], [51, -16], 'tower'),
      path('gravel', 2.2, 'rearGate', [0, -43], 'mainBack'),
    ],
    accents: {
      urnStyle: 1,
      urns: [pt2(-13, -10, 'Đỉnh cẩm thạch cung điện'), pt2(13, -10, 'Đỉnh cẩm thạch cung điện'), pt2(-7, 23, 'Bình sa thạch cổng'), pt2(7, 23, 'Bình sa thạch cổng')],
      lanterns: [pt2(-5, 22, 'Đèn sa thạch vườn nước'), pt2(5, 22, 'Đèn sa thạch vườn nước'), pt2(-6, -8, 'Đèn hiên vòm lớn'), pt2(6, -8, 'Đèn hiên vòm lớn'), pt2(-43, 4, 'Đèn Lầu Vòm Cẩm Thạch'), pt2(47, -21, 'Đèn Tháp Vọng Nguyệt')],
    },
    trees: [
      ...grove('cypress', [-56, -48], [-42, -49], [-28, -48], [-14, -48, 1.24], [14, -48], [28, -48, 1.24], [42, -49], [56, -47]),
      ...grove('palm', [-58, 18, 1.2], [58, 18, 1.2], [-60, 36], [60, 36]),
      ...grove('osmanthus', [-24, 16], [-34, 16], [24, 16], [34, 16]),
      ...grove('jacaranda', [-40, -10], [58, 42]),
      ...grove('camellia', [-22, -6], [22, -6]),
    ],
  },
  bali: {
    site: {
      title: 'Tam Sân Biệt Viện Đảo Nam',
      cachCuc: 'Tam Sân Liên Hoàn · Khúc Lộ Bình Phong · Tả Bảo Tháp Nhiều Tầng Hữu Đình Mát',
      precedent: 'Cung điện sân liên hoàn và đình hồ cổ truyền vùng đảo Đông Nam Á',
      concept: 'Qua cổng chẻ đôi chạm đá, lối gạch đỏ bẻ khúc qua bức bình phong bước vào ba lớp sân nối tiếp. Hai hồ nước gương tĩnh lặng làm mát Chính Điện mái tranh 3 tầng, Bảo Tháp Nhiều Tầng 6 tầng trang nghiêm góc Thanh Long.',
      fengShui: 'Rừng tre và đa cổ thụ ôm trọn lưng phủ; đường gãy khúc qua bình phong cản tà khí xộc thẳng điện; hồ nước nằm so le trước hiên; Tả Bảo Tháp cao vút, Hữu Đình Nghỉ Mát thanh nhã.',
      materials: ['gạch đỏ thủ công', 'đá núi lửa chạm hoa', 'mái tranh truyền thống', 'gỗ son chạm vàng'],
      rooms: ['Sân lễ liên hoàn', 'Chính Điện mái tranh 3 tầng', 'Gian thiền tầng 2', 'Lầu ngắm vườn tầng 3', 'Nhà Khách 2 tầng', 'Bảo Tháp Nhiều Tầng 6 tầng'],
      facade: 'Hàng cột gỗ son, khe thoát gió hai mái tranh tầng, diềm đen mây đan và bình phong gỗ chạm truyền thống.',
      view: 'Qua khe cổng chẻ đôi rẽ hai nhịp sẽ thấy bóng mái tranh rủ xuống hồ nước gương cùng đỉnh Bảo Tháp đa tầng vươn trên tán dừa.',
      signature: 'tam-san-natah-aling | mai-tranh-saka-3-tang | bao-thap-meru-6-tang',
      waterPlan: { front: true, rear: false },
    },
    poses: [[-2, -24], [40, 7, Math.PI]],
    fronts: [mainFlanks('pergola', 12, 11, 0.72, 1.08), mainFlanks('screen', 5.2, 4.6, 2.1, 0.36)],
    pav: [-40, 8, 'Đình Nghỉ Mát'],
    tower: [43, -27],
    mound: ground('trees', 0, -44, 62, 7),
    water: [
      basin('pool', -12, 3, 15, 10),
      basin('pool', 16, -1, 10, 8),
    ],
    yards: {
      front: rect(0, 34, 86, 22),
      side: rect(-42, -22, 24, 24),
    },
    routes: [
      path('brick', 2.8, 'gate', [0, 20], [-6, 15], [4, 11], [4, -7], [-2, -8], 'main'),
      path('stone', 2.2, [-6, 15], [-26, 15], [-40, 13]),
      path('brick', 2.2, [4, -7], [28, -7], [40, -5], 'guest'),
      path('stone', 2.2, [28, -7], [30, -15], [43, -15], 'tower'),
      path('gravel', 2.0, 'rearGate', [0, -40], [-2, -37], 'mainBack'),
    ],
    accents: {
      urnStyle: 0,
      urns: [pt2(-10, -11, 'Chậu đá núi lửa'), pt2(6, -11, 'Chậu đá núi lửa'), pt2(-34, 12, 'Đôn hoa sứ Đình Mát'), pt2(37, -18, 'Bình đá Bảo Tháp')],
      lanterns: [pt2(-5, 19, 'Đèn đá cổng chẻ đôi'), pt2(5, 19, 'Đèn đá cổng chẻ đôi'), pt2(-6, -8, 'Đèn thềm Chính Điện'), pt2(4, -8, 'Đèn thềm Chính Điện'), pt2(-35, 8, 'Đèn Đình Nghỉ Mát'), pt2(39, -19, 'Đèn Bảo Tháp Nhiều Tầng')],
    },
    trees: [
      ...grove('bamboo', [-48, -44], [-40, -45], [-32, -44], [14, -44], [22, -45], [30, -44]),
      ...grove('banyan', [-48, 20, 1.28], [50, 20, 1.22], [46, -42, 1.26]),
      ...grove('frangi', [-26, -2], [-25, 9], [-16, 12], [10, 9], [24, 14]),
      ...grove('palm', [-52, 32], [52, 34], [-14, -43]),
      ...grove('camellia', [26, -6], [50, -12]),
    ],
  },
};

// 240 Biệt Thự nội thành (8 khu × 30 căn): tổ hợp 6 bản vẽ lối đón × 5 tiết diện vườn,
// mỗi căn có chữ ký bố cục, tiểu cảnh phong thủy và mặt tiền riêng biệt.
const VILLA_ARRIVALS = [
  { name: 'Thềm giữa', view: 'Từ cổng nhìn qua thềm giữa thẳng vào gian đón.', x: 0.10, z: -3.40, detail: [0, 2], widths: [3.1, 2.7] },
  { name: 'Lối nép hiên', view: 'Lối đi ôm mép hiên rồi bẻ góc trước cửa.', x: 0.76, z: -3.32, detail: [1, 0], widths: [2.1, 4.2] },
  { name: 'Sân chéo', view: 'Ở đầu lối chéo thấy cả cửa chính lẫn vườn bên.', x: 0.58, z: -3.45, detail: [2, 1], widths: [3.5, 2.6] },
  { name: 'Sân hai cửa nhìn', view: 'Chỗ nghỉ bên hông dải lát mở một góc nhìn thứ hai về cổng.', x: 0.53, z: -3.36, detail: [0, 3], widths: [4.15, 1.95] },
  { name: 'Hiên dạo', view: 'Từ thềm có thể đi tiếp men hông nhà tới dải cây sau.', x: -0.72, z: -3.29, detail: [3, 1], widths: [2.9, 3.75] },
  { name: 'Sân đón đôi', view: 'Hai nhánh trước nhà gặp lại ở chân thềm.', x: 0.29, z: -3.50, detail: [2, 0], widths: [3.9, 2.15] },
];
const VILLA_GARDENS = [
  { name: 'Sân nước', view: 'Một dải minh đường nằm trong ô sân phía trước.', shift: [0.12, -0.04], inset: [0.12, 0.08], accent: 0 },
  { name: 'Giếng trời hông', view: 'Vườn dài hẹp bên hông dẫn ánh sáng và nước mưa về nhà.', shift: [0.05, 0.02], inset: [-0.10, 0.06], accent: 1 },
  { name: 'Hai lòng vườn', view: 'Hai ô cảnh thấp trước hiên chia sân theo nhịp đôi.', shift: [0.06, -0.07], inset: [0.05, -0.10], accent: 2 },
  { name: 'Vườn sau', view: 'Mặt trước để khô, điểm dừng nằm ở cuối vườn hông.', shift: [-0.02, -0.07], inset: [0.18, 0.12], accent: 3 },
  { name: 'Sân trước vườn sau', view: 'Hai ô cảnh trước sau giúp nhận ra chiều sâu của lô nhà.', shift: [-0.10, 0.07], inset: [-0.12, -0.07], accent: 1 },
];

const VILLA_DISTRICTS = {
  diatrunghai: {
    name: 'Hải Vân Uyển', precedent: 'Biệt thự ven biển Địa Trung Hải với sân nắng và hành lang vòm đá',
    cachCuc: 'Tựa Bách Hậu Chẩm · Sân Nắng Minh Đường Địa Trung Hải', urnStyle: 1,
    facade: 'Mái ngói đất nung, vòm thạch cao, song sắt lam và hiên nghỉ.',
    materials: ['vữa vôi', 'ngói ống', 'đá sáng', 'sắt lam'],
    rooms: ['Hiên vòm', 'Phòng khách', 'Phòng ăn nắng'],
    features: ['pergola', 'loggia', 'terrace', 'bay'],
    trees: ['olive', 'cypress', 'palm'], surface: 'stone', secondary: 'gravel',
    order: [0, 3, 1, 4, 2, 5], garden: [0, 2, 4, 3, 1], hand: [1, 1, -1, 1, -1, -1], shift: [0.04, 0],
  },
  nhavuon: {
    name: 'Hương Giang Viên', precedent: 'Nhà vườn An Hiên và các phủ đệ Kim Long, Huế',
    cachCuc: 'Bình Phong Hậu Viên · Hiền Hòa Nhà Vườn Cố Đô', urnStyle: 0,
    facade: 'Cửa bàn khoa, mái hắt, chái gỗ với ô song và dải hiên gạch.',
    materials: ['gỗ mít', 'ngói liệt', 'gạch nung', 'đá Thanh'],
    rooms: ['Sân gạch', 'Hiên nhà rường', 'Gian giữa', 'Gian trà'],
    features: ['lattice', 'canopy', 'gallery', 'screen'],
    trees: ['frangi', 'palm', 'peach'], surface: 'brick', secondary: 'stone',
    order: [1, 4, 2, 0, 5, 3], garden: [2, 0, 3, 1, 4], hand: [-1, 1, 1, -1, -1, 1], shift: [0.06, -0.12],
  },
  nhatban: {
    name: 'Anh Hoa Lý', precedent: 'Nhà phố cổ Nhật Bản và vườn đá rửa truyền thống',
    cachCuc: 'Thông Đen Hậu Chẩm · Vườn Đá Khúc Chiết Thanh Tĩnh', urnStyle: 0,
    facade: 'Cửa trượt giấy, song gỗ mảnh và lớp hiên gỗ dưới mái thấp.',
    materials: ['gỗ tuyết tùng', 'ngói xám', 'đá rửa', 'sỏi cào'],
    rooms: ['Lối đá vườn trà', 'Hiên gỗ', 'Gian chiếu cói'],
    features: ['lattice', 'screen', 'gallery', 'canopy'],
    trees: ['maple', 'pine', 'sakura', 'bamboo'], surface: 'stone', secondary: 'gravel',
    order: [2, 1, 5, 3, 0, 4], garden: [1, 3, 0, 4, 2], hand: [-1, -1, 1, 1, 1, -1], shift: [-0.08, -0.03],
  },
  phap: {
    name: 'Lục Hoa Trang', precedent: 'Cung vườn nhỏ và dinh thự cổ điển nước Pháp',
    cachCuc: 'Bách Viên Bảo Hộ · Tiền Sân Hoa Thêu Kiểu Pháp', urnStyle: 1,
    facade: 'Nhịp cửa cao, lan can sắt và cửa sổ mái trên chân tường đá khía.',
    materials: ['đá vôi sáng', 'sắt rèn', 'đá phiến', 'sỏi trắng'],
    rooms: ['Sân thêu', 'Tiền sảnh', 'Phòng khách', 'Phòng đọc'],
    features: ['bay', 'terrace', 'buttress', 'loggia'],
    trees: ['cypress', 'maple', 'hedge'], surface: 'gravel', secondary: 'stone',
    order: [3, 0, 4, 2, 1, 5], garden: [3, 1, 4, 0, 2], hand: [1, -1, 1, -1, 1, -1], shift: [0.1, -0.16],
  },
  toigian: {
    name: 'Bạch Thạch Khu', precedent: 'Kiến trúc nhà ở tối giản hiện đại với khối trắng và khe sáng',
    cachCuc: 'Hàng Xanh Giữ Khí · Sân Khô Tối Giản Thông Thoáng', urnStyle: 2,
    facade: 'Khối trắng lùi bậc, kính băng và tấm bê tông đúc mỏng bên cửa.',
    materials: ['bê tông trắng', 'nhôm', 'kính', 'đá mài'],
    rooms: ['Sân khô', 'Sảnh sáng', 'Phòng sinh hoạt'],
    features: ['screen', 'terrace', 'canopy', 'bay'],
    trees: ['birch', 'olive', 'maple'], surface: 'stone', secondary: 'gravel',
    order: [4, 2, 0, 5, 3, 1], garden: [4, 1, 3, 2, 0], hand: [1, 1, -1, -1, 1, -1], shift: [-0.12, 0.04],
  },
  hanok: {
    name: 'Tùng Vân Thôn', precedent: 'Nhà cổ truyền thống Hàn Quốc với sân giữa và dải cửa giấy',
    cachCuc: 'Tùng Sơn Tựa Lưng · Sân Giữa Đón Dương Khí', urnStyle: 0,
    facade: 'Mái ngói xám, đá kê chân cột và dải cửa giấy dưới hiên gỗ.',
    materials: ['gỗ thông', 'ngói âm dương', 'vữa đất', 'đá xám'],
    rooms: ['Sân giữa', 'Hiên gỗ', 'Gian sưởi nền', 'Gian khách'],
    features: ['canopy', 'lattice', 'screen', 'gallery'],
    trees: ['pine', 'maple', 'camellia'], surface: 'gravel', secondary: 'stone',
    order: [5, 1, 3, 4, 0, 2], garden: [2, 4, 0, 3, 1], hand: [-1, 1, -1, -1, 1, 1], shift: [0.09, -0.08],
  },
  nhietdoi: {
    name: 'Lục Diệp Uyển', precedent: 'Nhà vườn nhiệt đới hiện đại với mặt tiền cây xanh và lam gỗ',
    cachCuc: 'Tán Xanh Chắn Gió · Bể Hạ Nhiệt Lối Gỗ Xuyên Hiên', urnStyle: 2,
    facade: 'Hai lớp lam gỗ và băng hiên hắt bóng trên chân đá tối.',
    materials: ['bazan', 'gỗ dầu', 'gạch rỗng', 'sàn gỗ'],
    rooms: ['Sân dưới lá', 'Hiên mưa', 'Phòng khách gió lùa'],
    features: ['screen', 'pergola', 'terrace', 'canopy'],
    trees: ['frangi', 'palm', 'bamboo', 'banyan'], surface: 'wood', secondary: 'stone',
    order: [3, 5, 1, 4, 2, 0], garden: [1, 4, 2, 0, 3], hand: [1, -1, -1, 1, -1, 1], shift: [-0.05, -0.10],
  },
  giangnam: {
    name: 'Thủy Hương Phường', precedent: 'Sư Tử Lâm và Vọng Sư Viên, Tô Châu · khung cửa mượn cảnh và ao nhỏ',
    cachCuc: 'Trúc Mai Hậu Cảnh · Thủy Hương Mượn Cảnh Nhỏ Mà Sâu', urnStyle: 0,
    facade: 'Vách vôi trắng, mái ngói xám, ô hoa thủng và dải hiên gỗ.',
    materials: ['vôi trắng', 'ngói xám', 'gỗ sẫm', 'đá vườn'],
    rooms: ['Sân khuất', 'Hiên mượn cảnh', 'Phòng trà', 'Gian vườn'],
    features: ['lattice', 'gallery', 'screen', 'canopy'],
    trees: ['plum', 'bamboo', 'willow', 'ginkgo'], surface: 'brick', secondary: 'wood',
    order: [1, 3, 5, 2, 4, 0], garden: [0, 3, 1, 4, 2], hand: [-1, -1, 1, -1, 1, 1], shift: [0.02, -0.09],
  },
};

// Đường dẫn tâm đoạn → các dải đường lát đi được (+z là trục dọc đoạn).
function routeStrips(routes, anchors) {
  const strips = [];
  for (const { surface, width, points } of routes) {
    const coords = points.map((point) => typeof point === 'string' ? anchors[point] : point);
    for (let i = 1; i < coords.length; i++) {
      const [x0, z0] = coords[i - 1], [x1, z1] = coords[i];
      const dx = x1 - x0, dz = z1 - z0, length = Math.hypot(dx, dz);
      if (length < 0.05) continue;
      strips.push({ ...rect((x0 + x1) / 2, (z0 + z1) / 2, width, length), ry: Math.atan2(dx, dz), surface });
    }
  }
  return strips;
}

function approach(b, clearance, back = false) {
  const run = (b.d / 2 + clearance) * (back ? -1 : 1);
  return [b.x + Math.sin(b.ry) * run, b.z + Math.cos(b.ry) * run];
}

function cloneSite(site) {
  return {
    ...site,
    materials: [...site.materials],
    rooms: [...site.rooms],
    ...(site.waterPlan ? { waterPlan: { ...site.waterPlan } } : {}),
  };
}

function cloneAccents(accents) {
  if (!accents) return { urnStyle: 0, urns: [], lanterns: [] };
  return {
    urnStyle: accents.urnStyle ?? 0,
    urns: (accents.urns || []).map((p) => ({ ...p })),
    lanterns: (accents.lanterns || []).map((p) => ({ ...p })),
  };
}

function buildingDetail(building, pose, composition, features) {
  return {
    ...building, x: pose[0], z: pose[1], ry: pose[2] || 0,
    detail: { composition, features: features.map((part) => ({ ...part })) },
  };
}

function withComposedZones(zones, buildings, yards = null) {
  const byId = new Map(buildings.map((b) => [b.id, b]));
  return zones.map((zone) => {
    const building = zone.kind === 'hall' && byId.get(zone.id);
    if (building) return { ...zone, x: building.x, z: building.z, ry: building.ry };
    if (zone.kind === 'yard' && yards && yards[zone.id]) {
      const y = yards[zone.id];
      const keep = zone.id === 'front'
        ? [{ x: 0, z: 0, w: 5, d: y.d }]
        : (zone.keep ? zone.keep.map((item) => ({ ...item })) : []);
      return { ...zone, x: y.x, z: y.z, w: y.w, d: y.d, keep };
    }
    return zone.keep ? { ...zone, keep: zone.keep.map((item) => ({ ...item })) } : { ...zone };
  });
}

function composePhu(base, design) {
  const { site, poses, fronts, routes, tower, pav, yards, accents } = design;
  const buildings = base.buildings.map((b, i) => buildingDetail(b, poses[i], `${base.style}-${b.id}`, fronts[i]));
  const towers = base.towers.map((item) => ({ ...item, x: tower[0], z: tower[1] }));
  const anchors = Object.fromEntries(buildings.map((b) => [b.id, approach(b, 1.38)]));
  anchors.gate = [0, base.D / 2];
  anchors.rearGate = [0, -base.D / 2];
  anchors.mainBack = approach(buildings[0], 1.38, true);
  if (towers[0]) anchors.tower = [towers[0].x, towers[0].z + towers[0].d / 2 + 1.4];
  return {
    ...base,
    buildings,
    zones: withComposedZones(base.zones, buildings, yards),
    water: design.water.map((item) => ({ ...item })),
    pavs: base.pavs.map((item) => ({ ...item, x: pav[0], z: pav[1], name: pav[2], ...(pav[3] || {}) })),
    towers,
    paths: routeStrips(routes, anchors),
    trees: design.trees.map((item) => ({ ...item })),
    mound: { ...design.mound },
    gate: { ...base.gate, x: 0 },
    site: cloneSite(site),
    accents: cloneAccents(accents),
  };
}

// Lối đón & tiểu cảnh riêng từng lô trong 240 biệt thự.
function villaRoutes(D, b, drawing, side, surface, secondary, garden, section, toe) {
  const lane = 1.42;
  const joinZ = Math.min(4.21, Math.max(3.62, toe + 0.27));
  const join = [0, joinZ];
  const cross = [side * (1.7 + garden.inset[0]), joinZ];
  const margin = [side * (5.35 + garden.inset[1]), joinZ];
  const terrace = [side * (5.55 + garden.inset[1]), joinZ + 0.04];
  const front = (x, inset = 0) => [x, b.z + b.d / 2 + 1.20 + inset];
  const step = front(b.x);
  const routes = [path(surface, lane, [0, D / 2], join)];
  switch (drawing) {
    case 0:
      routes.push(path(surface, lane, join, [b.x, joinZ - 0.08], step));
      routes.push(path(secondary, 1.25, join, [side * 3.15, joinZ]));
      break;
    case 1:
      routes.push(path(surface, lane, join, cross, front(b.x, 0.84), step));
      break;
    case 2:
      routes.push(path(surface, 1.35, join, front(b.x + side * 0.5, 1.02), front(b.x, 0.55), step));
      routes.push(path(secondary, 1.18, join, [-side * 2.65, joinZ + 0.04]));
      break;
    case 3:
      routes.push(path(surface, lane, join, [b.x, joinZ - 0.08], step));
      routes.push(path(secondary, 1.17, [-side * 2.05, joinZ], join, terrace));
      break;
    case 4: {
      const walkX = side * 8.48;
      const stop = section === 3 || section === 4 ? -3.75 : -4.3 - garden.inset[0];
      routes.push(path(surface, lane, join, [b.x, joinZ - 0.08], step));
      routes.push(path(secondary, 1.30, join, margin, [walkX, joinZ], [walkX, stop]));
      break;
    }
    case 5:
      routes.push(path(surface, 1.25, join, [side * 1.52, joinZ - 0.02], front(b.x, 0.70), step));
      routes.push(path(secondary, 1.17, join, [-side * 1.42, joinZ - 0.03], front(b.x, 0.70)));
      break;
  }
  return routeStrips(routes, {});
}

function widerFlank(main, fallback) {
  return Math.abs(main.x) >= 0.14 ? -Math.sign(main.x) : -fallback;
}

function villaWater(kind, section, side, garden, main) {
  const [du, dv] = garden.inset;
  const flank = (direction, z, d) => kind === 'zen'
    ? basin(kind, direction * 8.20 + 0.03, z, 1.08, d)
    : basin(kind, direction * 8.35, z, 1.16, d);
  const front = basin(kind, 4.65 + du * 0.45, 7.12 + dv * 0.55, 4.2, 2.05);
  const wide = widerFlank(main, side);
  const rear = flank(wide, -6.55 + dv, 3.8);
  switch (section) {
    case 0:
      return [front];
    case 1:
      return [flank(-side, -0.30 + dv, 4.55)];
    case 2:
      return [basin(kind, 3.40, 7.30, 1.80, 1.72), basin(kind, 6.03, 6.96, 1.80, 1.83)];
    case 3:
      return [rear];
    case 4:
      return [basin(kind, 4.80 + du, 7.15 + dv, 3.2, 2.12), rear];
  }
  return [];
}

const FEATURE_HEIGHT = { screen: 2.1, canopy: 0.52, bay: 2.55, terrace: 0.65, loggia: 2.6, buttress: 2.8, pergola: 0.6, gallery: 1.7, lattice: 1.65 };
const FEATURE_DEPTH = { screen: 0.38, canopy: 0.95, bay: 0.66, terrace: 1.02, loggia: 0.72, buttress: 0.48, pergola: 0.92, gallery: 0.62, lattice: 0.28 };

function villaFront(district, arrival, side, section, garden, w) {
  return arrival.detail.map((index, i) => {
    const kind = district.features[(index + garden.accent) % district.features.length];
    const edge = 1.65 + section * (i ? 0.09 : 0.06);
    const width = kind === 'buttress' ? 0.78 + 0.10 * section : Math.min(w / 2 - edge - 0.16, arrival.widths[i] + garden.inset[i]);
    const center = side * (i ? 1 : -1) * (edge + width / 2);
    return feature(kind, center, width, FEATURE_HEIGHT[kind], FEATURE_DEPTH[kind]);
  });
}

function villaPlanting(district, side, garden, section, main) {
  const [du, dv] = garden.inset;
  const primary = district.trees[section % district.trees.length];
  const secondary = district.trees[(section + 1) % district.trees.length];
  const accent = district.trees[(section + 2) % district.trees.length];
  const wide = Math.abs(main.x) >= 0.2 ? -Math.sign(main.x) : -side;
  return [
    tree(primary, wide * 8.4, -9.87 + dv, 1.09),
    tree(secondary, -side * (8.40 + du), 6.62 + dv, 1.06),
    tree(accent, side * (8.36 - du), 9.04 - dv, 0.91),
    tree(secondary, side * 1.75 + main.x, -10.22 + du * 0.3, 0.87),
  ];
}

function composeVilla(base, district, index) {
  const column = index % VILLA_ARRIVALS.length;
  const row = Math.floor(index / VILLA_ARRIVALS.length);
  const drawing = district.order[column];
  const section = district.garden[(row + column) % VILLA_GARDENS.length];
  const arrival = VILLA_ARRIVALS[drawing];
  const garden = VILLA_GARDENS[section];
  const side = district.hand[column];
  const [dx, dz] = district.shift;
  const template = base.buildings[0];
  const approachDepth = template.d / 2 + 1.20 + Math.ceil(template.plinth / 0.175) * 0.30;
  const shift = arrival.x + garden.shift[0];
  const x = section === 1 ? side * Math.max(0.18, shift + side * dx) : side * shift + dx;
  const pose = [x, arrival.z + garden.shift[1] + dz * 0.15];
  const toe = pose[1] + approachDepth;
  const composition = `${base.style}-${drawing + 1}-${section + 1}`;
  const features = villaFront(district, arrival, side, section, garden, template.w);
  const main = buildingDetail(template, pose, composition, features);
  const buildings = [main];
  const site = {
    title: `${district.name} số ${index + 1} · ${arrival.name} / ${garden.name}`,
    cachCuc: district.cachCuc,
    precedent: district.precedent,
    concept: `${arrival.name} kết hợp ${garden.name.toLowerCase()}. ${garden.view}`,
    fengShui: 'Tán cây ở phía hậu giữ nền nhà. Sân đón chừa khoảng sáng, các ô cảnh thấp tách khỏi lối vào.',
    materials: [...district.materials], rooms: [...district.rooms], facade: district.facade,
    view: `${arrival.view} ${garden.view}`,
    perLot: index + 1, signature: composition,
  };
  const accents = {
    urnStyle: district.urnStyle ?? 0,
    urns: [pt2(main.x - 2.3, main.z + main.d / 2 + 0.9, 'Chậu hiên'), pt2(main.x + 2.3, main.z + main.d / 2 + 0.9, 'Chậu hiên')],
    lanterns: [pt2(-2.2, base.D / 2 - 1.3, 'Đèn sân cổng'), pt2(2.2, base.D / 2 - 1.3, 'Đèn sân cổng')],
  };
  return {
    ...base, buildings, zones: withComposedZones(base.zones, buildings),
    water: villaWater(base.S.water, section, side, garden, main), pavs: [], towers: [],
    paths: villaRoutes(base.D, main, drawing, side, district.surface, district.secondary, garden, section, toe),
    trees: villaPlanting(district, side, garden, section, main),
    mound: ground('hedge', side * 3.75, -10.35, 2.65, 0.39), gate: { ...base.gate, x: 0 }, site, accents,
  };
}

/** Tạo bản quy hoạch khuôn viên ổn định theo mã rao bán h. */
export function composeEstateSite(base, { h, kind } = {}) {
  if (kind === 'phu' && Object.hasOwn(PHU_SITES, base.style) && Number.isInteger(h) && h >= 0 && h < PHU_COUNT) {
    return composePhu(base, PHU_SITES[base.style]);
  }
  if (kind === 'villa' && Object.hasOwn(VILLA_DISTRICTS, base.style) && Number.isInteger(h)) {
    const index = h - PHU_COUNT;
    if (index >= 0 && index < Object.keys(VILLA_DISTRICTS).length * LOTS_PER_DISTRICT) {
      return composeVilla(base, VILLA_DISTRICTS[base.style], index % LOTS_PER_DISTRICT);
    }
  }
  return {
    ...base, zones: withComposedZones(base.zones, []),
    buildings: base.buildings.map((entry) => ({ ...entry })), water: base.water.map((entry) => ({ ...entry })),
    pavs: base.pavs.map((entry) => ({ ...entry })), towers: base.towers.map((entry) => ({ ...entry })),
    paths: base.paths.map((entry) => ({ ...entry })), trees: base.trees.map((entry) => ({ ...entry })),
    mound: base.mound && { ...base.mound }, gate: { ...base.gate },
    accents: { urnStyle: 0, urns: [], lanterns: [] },
  };
}
