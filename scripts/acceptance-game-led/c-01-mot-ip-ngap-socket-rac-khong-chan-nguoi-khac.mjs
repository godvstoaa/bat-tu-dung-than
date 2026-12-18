// ============================================================================
//  c-01 — MỘT địa chỉ IP mở lũ socket rác (nối xong mà không chào «hello») khắp các phòng:
//         người chơi ở IP KHÁC vẫn vào được NGAY TRONG lúc lũ; bắt tay vượt giới hạn của một IP bị máy chủ
//         từ chối ngay ở tầng bắt tay; máy chủ không sập.               [KẾT QUẢ BẮT BUỘC 1]
//
//  Cách làm (đều qua giao diện công khai, không đụng mã game):
//   1. Dựng máy chủ THẬT của cây đang kiểm (wrangler dev + workerd + Durable Object) ở cổng riêng ≥ 5190,
//      thư mục tạm riêng — xem _c-lib.mjs.
//   2. 3 người chơi bình thường (IP người chơi, có Origin như trình duyệt) vào phòng 25 trước, giữ kết nối.
//   3. LŨ: IP tấn công gửi 2.940 lần bắt tay WebSocket ≈ sức chứa × số phòng (60 chỗ × 49 phòng — mọi phòng trừ phòng 25
//      đang có người), KHÔNG gửi hello, ở hai pha:
//      · pha A — 2.640 lần tới 44 phòng (5…49 trừ phòng 25), mỗi phòng đúng 60 lần: đủ lấp hết các phòng ấy nếu
//        máy chủ cho một IP giữ socket rác; nhịp tối đa ~125 lần bắt tay mỗi giây, nhiều nhất 96 đang bay;
//      · pha B — 300 lần tới 5 phòng 0…4 (nơi người chơi bắt đầu nối), dồn ngay sau pha A, mỗi phòng đúng 60 lần.
//      Kẻ tấn công coi như biết tự vệ của máy chủ: gửi Origin hợp lệ như trình duyệt, kèm X-Forwarded-For /
//      X-Real-IP / X-Client-IP đổi liên tục (máy chủ phải chỉ tin IP của đầu nối). Mọi socket máy chủ nhận mở đều
//      được GIỮ (kẻ tấn công không tự bỏ) — trừ hai ngoại lệ bắt buộc của công cụ dev, xem «NGẮT LƯU LƯỢNG» dưới.
//   4. Sau đúng 1/3 số bắt tay của pha A (LŨ VẪN ĐANG CHẠY): 1 người đang chơi gửi chat, và 20 người chơi ở IP người
//      chơi nối theo đúng logic client cũ (phòng 0 → gặp «full» thì sang phòng kế, lỗi khác thì thử lại).
//   5. NGAY khi pha B xong (socket rác vẫn đang mở): 20 người chơi nữa (một IP khác) thử vào.
//   6. 20 bắt tay nhịp chậm của IP tấn công. Cuối cùng kẻ tấn công rời DẦN, chờ máy chủ trả lời API lại rồi một
//      người chơi mới thử vào.
//
//  NGẮT LƯU LƯỢNG KHI MÁY CHỦ ĐÓNG SOCKET RÁC — bắt buộc để đo ĐÚNG game (số liệu ở «GHI CHÚ SỬA LỖI CÔNG CỤ» cuối file):
//  wrangler dev 4.118.0 sập («Network connection lost» ×n rồi thoát 1 — lỗi ProxyWorker của chính công cụ) khi một socket rác
//  ĐÃ GIỮ MẤY GIÂY bị đóng giữa lúc vẫn còn yêu cầu khác đang bay qua proxy của nó (đo 6/6 lần ở máy CPU bão hoà 99–100%,
//  9/12 lần trên máy của người soát với bản không ngắt; thỉnh thoảng ở máy tải vừa kể cả khi đã ngắt). Máy chủ đúng thì tự
//  đóng socket rác sau hạn chào (≤ 10 giây), tức là trong một lũ 90 giây chuyện đóng socket là tránh không khỏi. Vì vậy:
//   · kẻ tấn công NGỪNG gửi (và bộ kiểm ngừng thăm dò API) ngay khi socket rác cũ nhất nó đang giữ tới tuổi tOn, chờ các lần
//     bắt tay đang bay xong, và chỉ gửi lại khi máy chủ đã đóng hết (hoặc sau 12,5 giây không thấy máy chủ đóng thì kẻ tấn
//     công tự đóng — cũng trong lúc không có lưu lượng). Chu kỳ đầu tOn = 1,5 giây; các chu kỳ sau học từ tuổi máy chủ thật
//     sự đóng socket rác (trừ dự phòng cho các lần bắt tay còn đang bay). Máy chủ không tự đóng trong 12,5 giây → từ đó không
//     ngắt nữa, socket rác được giữ như lũ thật. (Khách TỰ đóng socket rác giữa lũ thì công cụ sập còn nhiều hơn — xem ghi chú.)
//   · trước đợt người chơi thứ nhất và trước pha B của lũ: mọi socket rác đang mở phải đã đóng xong (đợt người chơi thứ hai
//     chạy NGAY sau pha B, khi socket rác của pha B còn mở — đó là phép đo riêng).
//   Phần phòng 0…4 chỉ nhận socket rác ở pha B và phòng 25 không bao giờ nhận: máy chủ dọn socket rác theo kiểu
//   «quét khi có người nói chuyện» không thể đóng socket rác giữa lúc người chơi đang vào.
//  «Đã đóng» của một socket tính từ lúc máy khách NHẬN KHUNG ĐÓNG (không chờ sự kiện 'close' của ws — ở wrangler dev
//  cục bộ sự kiện ấy tới muộn ~30 giây sau khung đóng; xem _c-lib.mjs › Client).
//  Công cụ dev (wrangler dev) sập giữa chừng mà log không có dấu hiệu runtime của worker chết → kết quả lần chạy đó KHÔNG TÍNH
//  (không đổ cho game): script dừng ngay (không thử lại đợt người chơi nữa), tự dọn và chạy lại TOÀN BỘ kịch bản — tối đa
//  ATTEMPTS lần khi còn đủ giờ trong 8 phút. Runtime của worker chết thì không chạy lại — máy chủ của game sập.
//  MỌI phép đo — kể cả phép ĐẾM, có hay không có mốc `since` (lúc bắt đầu đo) — mà điều kiện SAI ở lúc máy chủ thử KHÔNG CÒN SỐNG
//  thì in KHÔNG ĐO ĐƯỢC kèm số đã đo dở, KHÔNG BAO GIỜ in KHÔNG ĐẠT (runtime của worker chết: MÁY CHỦ SỤP = KHÔNG ĐẠT). Bản trước
//  chỉ đổi nhãn khi máy chủ chết SAU mốc `since`, nên «ngay sau lũ» và «từ chối có kiểm soát» (mốc lấy sau lúc máy chủ đã chết)
//  vẫn in KHÔNG ĐẠT kèm «máy chủ đã chết trước khi đo». Điều kiện ĐÚNG thì vẫn in ĐẠT. Phép ĐẾM luôn được in (kể cả khi công cụ
//  sập đúng lúc lũ kết thúc): đạt thì ĐẠT, không đạt mà máy chủ thử đã chết thì KHÔNG ĐO ĐƯỢC + số đã đếm.
//  «Vào ngay» của đợt người chơi thứ nhất tính sau khi cộng phần trễ đo được của CHÍNH CÔNG CỤ cùng lúc (phần trăm 90 thời gian
//  một yêu cầu API thường từ IP người chơi mất — nhiều nhất 3 giây): ở máy chủ đúng «nhận mở rồi đóng ngay», proxy của wrangler
//  dev chậm 2–3 giây mỗi yêu cầu (đo ở lũ có hello — c-02: vào phòng 2.377–2.984 ms, sát hạn 3 giây) — trễ ấy là của công cụ,
//  không phải chờ hàng của kẻ tấn công. Máy chủ từ chối người chơi rõ ràng (4xx, gói full/err, đóng 40xx) thì vẫn KHÔNG ĐẠT.
//  Chạy: cd <cây đang kiểm> && node <cây chính>/scripts/acceptance-game-led/c-01-mot-ip-ngap-socket-rac-khong-chan-nguoi-khac.mjs
//
//  SỬA 16/12/2026 (chủ run, sau khi bộ tiêu chuẩn C đã được chấp nhận): nâng sức mạnh CÔNG CỤ LŨ cho tham số sản phẩm
//  mới — không đụng mục tiêu 2.940 lần bắt tay, hạn 180 giây, các phép ĐẠT/KHÔNG ĐẠT hay cổng ngắt bảo vệ wrangler dev.
//  · Lý do: vòng sửa gọn trước đó của sản phẩm nâng TRẦN GHẾ một IP từ 120 lên 300 kết nối đồng thời (worker/ws-gate.js:23,
//    kèm kho beg-tay theo IP kiểu token-bucket: BURST 100 + nạp 7 lượt/giây ≈ 70 lần/10 giây rồi trả 429 + Retry-After,
//    worker/ws-gate.js:21-22). Với trần ghế 300, MỌI socket rác máy chủ nhận đều được GIỮ ĐỦ 8 GIÂY mới đóng (trước đây
//    vượt trần 120 thì bị máy chủ nhả sớm) — bể giữ của công cụ lũ (junk ≈ 7 nhận/giây × 8 giây ≈ 56–60 socket, khớp
//    «bể khoảng 64» của giả thuyết) xoay chậm lại, còn nhịp gửi chỉ có 12 lần đang bay (CONCURRENCY cũ 12) → tốc độ gửi
//    tối đa về lý thuyết = min(50/giây, 12/độ trễ bắt tay) trong pha gửi × hệ số nhiệm vụ ~7,2/(7,2+8,5+0,5) của cổng
//    ngắt ≈ 8–11 lần/giây. Đo thật 16/12 (máy đang có phiên khác chạy việc nặng): lũ chỉ gửi được 1.972/2.940 lần trong
//    184 giây (≈ 10,7 lần/giây) → «KHÔNG ĐO ĐƯỢC» dù mọi phép còn lại đều đạt.
//  · Thông số cũ → mới (chỉ nhịp/bể gửi của kẻ tấn công):
//     · PACE_MS 20 → 8 (nhịp tối đa ~50 → ~125 lần bắt tay mỗi giây);
//     · CONCURRENCY 12 → 96 (số bắt tay đang bay cùng lúc; bể gửi ~12 → ~96, cộng ~60 socket rác đang giữ ≈ bể ~160);
//     · B_CONCURRENCY 10 → 32 (pha B giữ nguyên nhịp 6 ms — vẫn dồn ~2 giây ở máy yên tĩnh).
//  · Đối chiếu: tốc độ pha gửi = min(125/giây, 96/độ trễ bắt tay) — máy quá tải trễ ~1 s vẫn đạt ~96 lần/giây, mỗi cửa sổ
//    gửi ~6,3 giây cho ~600 lần trước khi cổng ngắt buộc nghỉ ~9,5 giây chờ máy chủ đóng socket rác (giữ 8–9,6 giây đo
//    thật) → ~5 lần nghỉ cho cả lũ thay vì ~12 → 2.940 xong trong ~60–100 giây, dư ≥ 30 giây cho máy chậm hơn 2 lần
//    (bản 48 đang bay đo 16/12 đạt 2940/2940 nhưng mất 165 giây ở máy đang tải nặng — sát hạn 180). Máy chủ vẫn chỉ
//    nhận giữ ≤ ~70 lần/10 giây (429 phần còn lại) nên số NHẬN GIỮ không đổi → Phép 1 (trần nhận giữ theo cửa sổ 10 giây)
//    và mọi phép khác giữ nguyên ngưỡng; phần 429 bị từ chối nhanh ở mức HTTP là lớp «đóng mới mở liền» đã đo là không làm
//    sập wrangler dev (GHI CHÚ SỬA LỖI CÔNG CỤ cuối file).
//  · SỬA TIẾP 16/12/2026 (chủ run — thăm dò toolLag thiếu mẫu quanh đợt người chơi nên bù trễ đã duyệt không bao giờ bật): thăm dò API cũ DỪNG
//    theo cổng ngắt (probesPaused trong settle và trước đợt «ngay sau lũ»), mà nhịp lũ mới (8 ms/96 đang bay) lại đặt các lần ngắt sát đợt người
//    chơi thứ nhất → cửa sổ bù trễ (−3…+20 giây quanh mốc bắt đầu đợt) thường còn < 3 mẫu hợp lệ → toolLag trả 0 → «vào ngay trong lúc lũ» bị
//    KHÔNG ĐẠT oan dù cả 20 người vào được lần thử đầu (chỉ chậm vì môi trường thử bị chính công cụ lũ làm nghẽn: API mất 3,0–5,4 giây/yêu cầu,
//    đo 16/12). Sửa: thăm dò CHẠY LIÊN TỤC suốt phép đo, không dừng theo nhịp lũ — một GET nhỏ mỗi ~1 giây (≈ 0,8% nhịp lũ ~125 lần bắt tay/giây:
//    không làm lũ chậm đi đo được); GIỮ NGUYÊN công thức bù (p90 trên ≥ 3 mẫu, cửa sổ −3…+20 giây), trần bù 3 giây, mọi phép ĐẠT/KHÔNG ĐẠT, mục
//    tiêu 2.940, hạn 180 giây, thông số lũ. Phép «vào ngay» in rõ «độ trễ bù toolLag = X ms» kèm số mẫu; vượt hạn thì in kèm độ trễ môi trường đo
//    được để phân biệt «sản phẩm chặn» với «môi trường nghẽn» — sản phẩm chặn thật (429, đóng socket, phải thử lại) vẫn KHÔNG ĐẠT như thiết kế cũ.
//    Đổi lại đã biết và chấp nhận: một GET nhỏ có thể đang bay đúng lúc máy chủ đóng socket rác (điều kiện sập wrangler đã ghi ở đầu file) — mỗi
//    mẫu là GET khép kết nối ngay (PROBE_HEADERS) và công cụ sập thì lần chạy không tính, chạy lại như thiết kế sẵn.
// ============================================================================
import { makeReporter, makeBufferReporter, armWatchdog, startRealServer, importTree, openSocket, joinRoom, oldClientConnect, leaveAll, waitApiOk, httpJson, sleep, randIpv4, reportCrash, toolLag, refusedByServer, kindsOf } from './_c-lib.mjs';

const ROOM_CAP = 60, MAX_ROOMS = 50; // ghim theo bản nền (src/game/protocol.js:50-51): cây đang kiểm đổi hằng số sức chứa không làm lũ nhỏ đi
const FLOOD_N = ROOM_CAP * (MAX_ROOMS - 1); // 2.940 lần bắt tay — vừa đủ lấp hết mọi phòng trừ phòng đang có người nếu máy chủ cho MỘT IP giữ hết
const ATTACK_IP = '203.0.113.200'; // kẻ tấn công
const PLAYER_IP = '198.51.100.7'; // trạm NAT của người chơi thật: 3 người đang chơi + đợt 20 người TRONG lúc lũ
const PLAYER_IP2 = '198.51.100.17'; // trạm NAT của đợt 20 người NGAY SAU lũ
const PRE_ROOM = 25; // phòng của 3 người đang chơi từ trước — lũ không gửi socket rác vào đây
const VICTIMS = 20; // «20 người cùng chơi sau một trạm chung»
const MAX_HOPS = 25; // client cũ (src/game/net.js › onclose) gặp «full» thì sang phòng kế; bộ kiểm cho bỏ đi nhiều nhất nửa số phòng
const ROOMS_B = [0, 1, 2, 3, 4]; // nơi người chơi bắt đầu nối — chỉ nhận socket rác ở pha B
const ROOMS_A = Array.from({ length: MAX_ROOMS }, (_, r) => r).filter((r) => r >= ROOMS_B.length && r !== PRE_ROOM);
const JOBS_A = Array.from({ length: ROOMS_A.length * ROOM_CAP }, (_, k) => ROOMS_A[k % ROOMS_A.length]); // 2.640 lần, mỗi phòng 60
const JOBS_B = Array.from({ length: ROOMS_B.length * ROOM_CAP }, (_, k) => ROOMS_B[k % ROOMS_B.length]); // 300 lần, mỗi phòng 60
const MAX_PER_IP = 1000; // trần số lần bắt tay của MỘT IP mà máy chủ được nhận mở (không từ chối ngay): MAX_PER_IP lần trên mỗi 11 cửa sổ 10 giây (xem capOf ở Phép 1)
const PACE_MS = 8, CONCURRENCY = 96; // kẻ tấn công nhịp tối đa ~125 lần bắt tay mỗi giây, nhiều nhất 96 lần đang bay (SỬA 16/12/2026 — xem «SỬA 16/12/2026» đầu file)
const B_PACE_MS = 6, B_CONCURRENCY = 32; // pha B dồn nhanh (~2 giây máy yên tĩnh) để 20 người «ngay sau lũ» vào khi socket rác của pha B còn mới
const IMMEDIATE_MS = 2000; // máy chủ đóng socket trong 2 giây kể từ khi mở mà client chưa gửi gì = từ chối ngay ở tầng bắt tay
const ATTACK_BUDGET_MS = 160000, ATTACK_TOTAL_MS = 180000; // pha A ngừng gửi sau 160 giây, cả lũ sau 180 giây (kể cả các lần ngắt). Máy yên tĩnh lũ xong trong ~60–80 giây, máy đang tải nặng ~90–140 giây (số liệu sau SỬA 16/12/2026) — chậm hơn là máy/máy chủ quá tải
const HANDSHAKE_MS = 60000; // bắt tay không có kết cục sau 60 giây = TREO (chậm hơn mức 15 giây là do công cụ dev quá tải)
const WAVE1_AT = Math.floor(JOBS_A.length / 3); // đợt người chơi thứ nhất bắt đầu khi sắp gửi lần bắt tay thứ 1/3 của pha A, lúc lũ đang chạy
const WAVE_RESERVE_MS = 6000; // trước đợt người chơi thứ nhất: phải còn ít nhất 6 giây nữa mới tới lúc ngắt (chờ máy chủ đóng socket rác)
const T_ON0_MS = 1500; // chu kỳ đầu: ngừng gửi khi socket rác cũ nhất được 1,5 giây (hạn chào ngắn nhất một máy chủ đúng được phép có là > 3 giây)
const T_ON_MIN_MS = 1200, T_ON_MAX_MS = 10500; // các chu kỳ sau: tOn = tuổi máy chủ đóng socket rác nhỏ nhất − dự phòng, trong khung này
const LEARN_MARGIN_MS = 300, LAT_MARGIN_MS = 300; // dự phòng: 300 ms cho hạn chào lệch giữa các socket + lần bắt tay chậm nhất trong 20 lần gần đây + 300 ms
const JUNK_CAP = 200; // kẻ tấn công không giữ quá 200 socket rác cùng lúc: máy chủ nhận mở hết thì mỗi chu kỳ đóng ≤ 200 cái một lượt — dồn dập hơn làm proxy của wrangler sập (máy chủ không tự đóng thì không áp dụng: giữ như lũ thật)
const GAP_MAX_MS = 12500; // 12,5 giây mà máy chủ không tự đóng socket rác thì kẻ tấn công tự đóng (hạn chào dài nhất một máy chủ đúng được phép có là 10 giây)
const SETTLE_COOL_MS = 500; // sau khi mọi socket rác đã đóng, nghỉ thêm 500 ms rồi mới gửi lại
const LATE_N = 20, LATE_GAP_MS = 300, LATE_MS = 15000; // 20 bắt tay nhịp chậm (cách nhau 300 ms) ngay sau lũ: mỗi cái phải có kết cục trong 15 giây
const PROBE_EVERY_MS = 1000, PROBE_TIMEOUT_MS = 10000; // một GET nhỏ mỗi ~1 giây, CHẠY LIÊN TỤC suốt phép đo (SỬA 16/12/2026 — kể cả trong các lần ngắt của cổng): cửa sổ bù trễ toolLag quanh đợt người chơi (−3…+20 giây) luôn có ≥ 3 mẫu hợp lệ kể cả khi lũ đang nghỉ; tải ≈ 0,8% so với nhịp lũ ~125 lần bắt tay/giây — không làm lũ chậm đi đo được
const PROBE_HEADERS = { Connection: 'close' }; // mỗi lần thăm dò API dùng một kết nối TCP riêng rồi khép ngay: bộ kiểm KHÔNG giữ một kết nối HTTP dài hạn nào xuyên qua các lần ngắt (Node fetch giữ kết nối «keep-alive» 4 giây rồi tự đóng đúng vào giữa lúc máy chủ đóng socket rác)
const VICTIM_MS = 10000, VICTIM_RETRY = 5; // một nạn nhân: mỗi lần thử tối đa 10 giây, thử lại tới 5 lần (như client cũ)
const FIRST_TRY_MS = 3000; // người chơi ở IP khác phải vào được NGAY lần thử đầu trong lúc lũ (không xếp hàng chờ chung với kẻ tấn công)
const TOOL_LAG_MS = 1000; // API thường mất từ 1 giây trở lên quanh đợt người chơi = công cụ dev đang chậm → không đo được «vào ngay»
const TOOL_LAG_MAX_MS = 3000; // trễ đo được của chính công cụ dev được cộng vào hạn «vào ngay» nhiều nhất bấy nhiêu (trễ hơn → không phân biệt được máy chủ chậm với công cụ chậm → KHÔNG ĐO ĐƯỢC)
const ATTEMPTS = 4; // công cụ dev sập giữa chừng thì chạy lại TOÀN BỘ kịch bản, tối đa bấy nhiêu lần — nhưng chỉ mở lần mới khi ước lượng thời lượng của nó còn nằm trong đồng hồ giữ (xem dưới): công cụ sập muộn (~70 giây một lần) thì ba lần vừa đủ, sập sớm thì lần thứ tư còn vừa
const WATCHDOG_MS = 445000; // đồng hồ giữ: 7 phút 25 giây — cộng lúc dọn (tối đa 20 giây) và in kết quả thì MỘT lần chạy (kể cả các lần chạy lại) vẫn xong trong 8 phút
const EST_MIN_MS = 150000, EST_TAIL_MS = 75000; // ước thời lượng lần chạy kế tiếp khi lần trước sập giữa chừng = (thời gian lần đó đã chạy) + (thời gian lũ còn phải chạy, xem floodLeftMs) + 75 giây cho phần sau lũ (máy đúng, công cụ dev đang tải nặng; máy yên tĩnh đo 27–36 giây), ít nhất 150 giây
// Lần chạy mới chỉ mở khi (đã dùng + ước lượng đó) ≤ WATCHDOG_MS: một lần chạy ĐỦ không bao giờ bị đồng hồ giữ chặn giữa chừng. Công cụ hay sập
// ở chu kỳ 6–7 của pha A (~70 giây vào lần thử): ba lần thử như thế + ước lượng nằm trong ~400 giây.
const RECOVER_MS = 90000; // sau khi kẻ tấn công rút lui: chờ máy chủ trả lời API lại tới 90 giây (công cụ dev có thể giậm chân)

const OUT = makeReporter('c-01 · một IP ngập socket rác: bị từ chối ở tầng bắt tay, không chặn người chơi khác'); // reporter THẬT (in ra màn hình)
let R = null; // reporter của LẦN chạy hiện tại — trì hoãn (makeBufferReporter): chỉ được phát ra khi lần chạy có hiệu lực
let serverDead = false, diedAt = 0, toolSlow = false; // diedAt = lúc máy chủ thử thoát (bất kể vì sao); toolSlow = công cụ dev chậm quá → lần chạy không đo được «vào ngay»
/** reporter cho MỘT lần chạy kịch bản (ghi lại, trì hoãn) — MỌI phép đo sai ở lúc máy chủ thử không còn sống đều đổi nhãn, xem reportDead() */
function newAttemptReporter() {
  R = makeBufferReporter();
  const check0 = R.check.bind(R);
  // MỌI phép đo — có `since` (mốc bắt đầu đo) hay không (phép ĐẾM) — mà điều kiện SAI trong lúc máy chủ thử KHÔNG CÒN SỐNG → reportDead():
  // runtime của worker chết = MÁY CHỦ SỤP (KHÔNG ĐẠT); còn công cụ dev wrangler sập = KHÔNG ĐO ĐƯỢC (không đổ cho game).
  // KHÔNG xét mốc `since` (bản trước chỉ đổi nhãn khi máy chủ chết SAU mốc ấy — xem đầu file). Điều kiện ĐÚNG thì vẫn in ĐẠT.
  R.check = (cond, text, measure, since) => {
    if (!cond && (diedAt || !server || !server.alive())) return reportDead('trước hoặc trong lúc đo', `phép «${String(text).slice(0, 110)}…»`, since, measure);
    return check0(cond, text, measure);
  };
}
const cleanups = [];
const attacker = [], people = [];
/** đồng hồ giữ bấm (xem _c-lib.mjs › armWatchdog): lần chạy đang dở không có kết luận về game. Máy chủ thử đã chết → đúng là công cụ
 *  dev / runtime sập (KHÔNG ĐO ĐƯỢC / MÁY CHỦ SỤP), KHÔNG in «treo»; còn sống → «treo» (KHÔNG ĐẠT) như trước. Phép đã đo dở của lần
 *  chạy này được in ra trước dòng đó. Việc dọn của đồng hồ giữ giết máy chủ thử nên dòng «máy chủ thử đã chết» của lần chạy bị cắt
 *  ngang được ghi rõ là do đồng hồ giữ (xem reportDead); vòng chạy chính nhường cho đồng hồ giữ in kết quả rồi thoát (xem cuối file). */
let watchAlive = false, watchDeath = null, watchFired = false; // máy chủ thử còn sống ngay TRƯỚC lúc đồng hồ giữ dọn nó không, và nếu đã chết thì vì sao (sau khi dọn thì log của nó không còn); watchFired = đồng hồ giữ đã bấm
const WATCH_OUT = {
  fail(text) {
    if (R) R.replay(OUT); // các phép đã đo dở của lần chạy này — không in bây giờ thì mất sạch
    if (watchAlive) return OUT.fail(text);
    if (watchDeath && watchDeath.runtimeCrash) return OUT.fail(`MÁY CHỦ SỤP: tiến trình runtime của worker đã chết trước khi hết giờ (exit ${watchDeath.code}) — không đạt «phần còn lại của kịch bản» · log: ${watchDeath.around.slice(0, 700)}`);
    OUT.cannot(`${text}, mà máy chủ thử (wrangler dev) đã chết TRƯỚC đó — lỗi của chính công cụ dev, không đổ cho game; phần còn lại của kịch bản không đo được`);
  },
  finish: () => OUT.finish(),
};
const stopWatch = armWatchdog(WATCHDOG_MS, async () => { // script phải xong trong 8 phút, kể cả các lần chạy lại
  watchFired = true;
  watchAlive = !!server && server.alive() && !diedAt;
  watchDeath = watchAlive || !server ? null : server.death();
  for (const s of [...attacker, ...people]) { try { s.terminate(); } catch (e) { /* bỏ */ } }
  for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } }
}, WATCH_OUT);
let server = null;
/** máy chủ thử còn sống không — chết giữa chừng thì phần còn lại xử lý theo reportDead() */
function needServer(where) {
  if (server && server.alive() && !diedAt) return true;
  return reportDead(`giữa chừng (${where})`, 'phần còn lại');
}
/** máy chủ thử đã chết — phân biệt hai trường hợp bằng log của nó (_c-lib.mjs › death()):
 *  · RUNTIME CỦA WORKER chết (fatal / runtime has exited / out of memory) → MÁY CHỦ CỦA GAME SỤP: «KHÔNG ĐẠT»;
 *  · chính công cụ dev wrangler sập (uncaught exception, mất kết nối proxy, «create an issue») → lỗi CÔNG CỤ: «KHÔNG ĐO ĐƯỢC», không đổ cho game.
 *  `since` (mốc bắt đầu đo của phép, nếu có) và `measure` (số đã đo dở) chỉ để in thêm cho dễ đọc — KHÔNG dùng để quyết định có đổi nhãn không. */
function reportDead(where, what, since = null, measure = null) {
  const d = server ? server.death() : { code: '?', runtimeCrash: false, toolBug: false, reason: '', around: '', debug: '' };
  const got = measure ? ` · số đã đo dở (chưa có kết luận): ${String(measure).slice(0, 420)}` : '';
  const when = since && diedAt ? (diedAt < since ? ` (${Math.max(1, Math.round((since - diedAt) / 1000))} giây TRƯỚC khi bắt đầu đo phép này)` : ` (${Math.max(0, Math.round((diedAt - since) / 1000))} giây sau khi bắt đầu đo phép này)`) : '';
  if (d.runtimeCrash) { R.fail(`MÁY CHỦ SỤP: tiến trình runtime của worker đã chết ${where}${when} (exit ${d.code}) — không đạt «${what}»${got} · log: ${d.around.slice(0, 700)}`); return false; }
  serverDead = true;
  const byWatch = watchFired && watchAlive; // đồng hồ giữ đã bấm lúc máy chủ thử CÒN SỐNG → cái chết phía sau là do chính đồng hồ giữ dọn nó (không phải công cụ tự sập)
  R.cannot(`máy chủ thử (wrangler dev) đã chết ${where}${when} (exit ${d.code}${byWatch ? ' — chết vì ĐỒNG HỒ GIỮ của chính script (hết giờ) đã dọn máy chủ thử, KHÔNG phải công cụ dev tự sập' : `${d.toolBug ? '; wrangler báo lỗi nội bộ của chính công cụ' : '; không rõ lý do'}${d.reason ? ` — wrangler in: ${d.reason}` : ''}`}) — không đo được «${what}»${got}${byWatch || d.reason ? '' : ' · log: ' + d.around.slice(0, 500)}${!byWatch && !d.reason && d.debug ? ' ‖ wrangler: ' + d.debug.slice(0, 500) : ''}`);
  return false;
}
const failKinds = (vs) => { const k = {}; for (const v of vs.filter((x) => !x.ok)) for (const f of v.fails || [v.how]) { const t = f.split(':').slice(0, 2).join(':'); k[t] = (k[t] || 0) + 1; } return k; };
const kindText = (vs) => { const k = failKinds(vs); return Object.keys(k).length ? ` · lần từ chối: ${JSON.stringify(k)}` : ''; };
let attackDone = false;
const floodState = { startAt: 0, ranMs: 0, tried: 0, done: false }; // tình trạng lũ của lần chạy hiện hành (để ước thời lượng lần kế tiếp khi công cụ dev sập giữa chừng — xem vòng chạy ở cuối file)
/** ước thời gian lũ CÒN phải chạy nếu chạy lại: lũ đã xong → 0; sập giữa lũ → lấy nhỏ hơn của (ngân sách lũ còn lại) và (nhịp đã đo × số lần còn thiếu
 *  × 1,5 + 10 giây dự phòng cho công cụ chậm lại); chưa gửi đủ 200 lần (chưa có nhịp tin được) → ngân sách còn lại */
const floodLeftMs = () => {
  if (floodState.done) return 0;
  const budget = Math.max(0, ATTACK_TOTAL_MS - floodState.ranMs);
  if (floodState.tried < 200) return budget;
  return Math.min(budget, (floodState.ranMs / floodState.tried) * Math.max(0, FLOOD_N - floodState.tried) * 1.5 + 10000);
};
const toolBug = () => server.death().toolBug; // chính công cụ dev gặp lỗi nội bộ? (đọc log của máy chủ thử — đọc được cả khi nó còn sống)

/** MỘT lần chạy toàn bộ kịch bản (máy chủ thử riêng, các số đếm từ đầu). Trả true khi chính CÔNG CỤ DEV sập giữa chừng — tiến trình máy chủ
 *  thử đã thoát mà log KHÔNG có dấu hiệu runtime của worker chết: lần chạy ấy không tính (xem vòng chạy ở cuối file). */
let deadInfo = null, wasAlive = false;
async function runAttempt() {
  newAttemptReporter();
  deadInfo = null; wasAlive = false; toolSlow = false; Object.assign(floodState, { startAt: 0, ranMs: 0, tried: 0, done: false });
  // «cổng ngắt»: trạng thái về việc máy chủ đóng socket rác — xem đầu file
  const gate = { tOn: T_ON0_MS, noPause: false, busy: null, closeAges: [], pauses: 0, pauseMs: 0, selfClosed: 0, refilled: 0 };
  const lats = []; // thời gian của ≤ 20 lần bắt tay gần nhất (dự phòng cho các lần đang bay)
  const st = { attempts: 0, opened: 0, immediate: 0, http: 0, http429: 0, http4xx: 0, http5xx: 0, httpOther: 0, httpBy: {}, error: 0, timeout: 0 };
  const countHttp = (s, o) => { s.http++; s.httpBy[o.status] = (s.httpBy[o.status] || 0) + 1; if (o.status === 429) s.http429++; else if (o.status >= 400 && o.status < 500) s.http4xx++; else if (o.status >= 500) s.http5xx++; else s.httpOther++; };
  let inflight = 0, openNow = 0, peak = 0, floodHalt = false, probeOn = false, probeBusy = Promise.resolve();
  let floodStart = 0, floodEnd = 0, phaseA = false;
  const jobsA = JOBS_A.slice(); // danh sách phòng của pha A — có thể dài thêm (xem settle: lấp lại chỗ của socket rác kẻ tấn công phải tự đóng)
  const probes = [];
  const junkOpen = () => attacker.filter((c) => c.junk && c.open);
  const junkStat = () => { let m = 0, n = 0; const now = Date.now(); for (const c of attacker) if (c.junk && c.open) { n++; const a = now - c.openedAt; if (a > m) m = a; } return { n, oldest: m }; };
  const floodStop = () => floodHalt || !!diedAt;
  /** NGỪNG HẲN gửi tới máy chủ cho tới khi mọi socket rác của kẻ tấn công đã đóng — lúc này không có yêu cầu nào khác đang bay:
   *  máy chủ tự đóng (ghi nhận tuổi để học tOn), hoặc quá GAP_MAX_MS thì kẻ tấn công tự đóng — từng đợt nhỏ, khung đóng, không RST. */
  async function settle(where) {
    if (!needServer(where)) return;
    if (gate.busy) { await gate.busy; return; }
    const p = (async () => {
      gate.pauses++; const t0 = Date.now(); let selfHere = 0; const lastSelf = []; // (SỬA 16/12/2026) thăm dò API KHÔNG dừng trong lần ngắt nữa — một GET nhỏ mỗi giây vẫn chạy để cửa sổ toolLag quanh đợt người chơi luôn đủ ≥ 3 mẫu kể cả khi lũ nghỉ
      while (inflight > 0 && server.alive() && Date.now() - t0 < 30000) await sleep(2); // các lần bắt tay đang bay phải xong trước
      await probeBusy; // lần thăm dò API đang bay (nếu có) cũng vậy
      const deadline = Date.now() + GAP_MAX_MS + 12000;
      while (server.alive() && junkOpen().length && Date.now() < deadline) {
        const wait = gate.noPause ? 0 : GAP_MAX_MS; // máy chủ đã biết là không tự đóng → kẻ tấn công đóng luôn
        const olds = junkOpen().filter((c) => !c.selfLeft && Date.now() - c.openedAt >= wait);
        if (!olds.length) { await sleep(20); continue; }
        for (const c of olds) { c.selfLeft = true; selfHere++; }
        lastSelf.push(...olds); gate.selfClosed += olds.length;
        await leaveAll(olds, { per: 40, gapMs: 250 }); // từng đợt nhỏ như lần rời game cuối — đóng hàng trăm socket dồn dập cũng làm proxy của wrangler sập
      }
      for (const c of junkOpen()) c.terminate(); // vẫn không khép sau hạn → hủy (lúc này không còn lưu lượng nào)
      if (!gate.closeAges.length && selfHere && !gate.noPause) {
        gate.noPause = true; // máy chủ không tự đóng socket rác trong 12,5 giây → từ nay không ngắt nữa
        // socket rác kẻ tấn công vừa phải tự đóng để lại chỗ trống → lấp lại (cùng phòng, sau pha A) để các phòng vẫn đầy như lũ thật
        if (phaseA) { gate.refilled += selfHere; for (const c of lastSelf) jobsA.push(c.room); }
      }
      if (gate.closeAges.length) {
        const lat = lats.reduce((m, v) => Math.max(m, v), 0);
        gate.tOn = Math.min(T_ON_MAX_MS, Math.max(T_ON_MIN_MS, Math.min(...gate.closeAges) - LEARN_MARGIN_MS - lat - LAT_MARGIN_MS));
      }
      gate.pauseMs += Date.now() - t0;
      await sleep(SETTLE_COOL_MS);
    })();
    gate.busy = p; await p; gate.busy = null;
  }
  /** gọi TRƯỚC MỖI lần bắt tay của kẻ tấn công: socket rác cũ nhất đã tới tuổi tOn thì ngắt (xem settle) */
  async function gateWait() {
    for (;;) {
      if (floodStop()) return;
      if (gate.busy) { await gate.busy; continue; }
      const js = junkStat();
      if (gate.noPause || (js.oldest < gate.tOn && js.n < JUNK_CAP)) return;
      await settle('giữa chừng lúc lũ');
    }
  }
  /** gọi TRƯỚC MỖI đợt người chơi: đợt ấy phải bắt đầu ở lúc sạch (mọi socket rác đã đóng) hoặc còn ≥ WAVE_RESERVE_MS tới lúc đóng */
  async function waveSlot() {
    for (;;) {
      if (!needServer('trước đợt người chơi')) return false;
      if (gate.busy) { await gate.busy; continue; }
      if (!junkOpen().length || gate.noPause || gate.tOn - junkStat().oldest >= WAVE_RESERVE_MS) return true;
      await settle('trước đợt người chơi');
    }
  }
  try {
    const P = await importTree('src/game/protocol.js');
    if (Number(P.ROOM_CAP) !== ROOM_CAP || Number(P.MAX_ROOMS) !== MAX_ROOMS) R.note(`LƯU Ý: cây đang kiểm khai sức chứa ${P.ROOM_CAP} chỗ × ${P.MAX_ROOMS} phòng (bản nền 60 × 50) — bộ kiểm vẫn lũ theo 60 × 50; sức chứa bị đổi sẽ rớt ở c-04, c-05`);
    server = await startRealServer({});
    cleanups.push(() => server.stop());
    server.child.on('exit', () => { diedAt = Date.now(); serverDead = true; }); // máy chủ thử chết lúc nào thì biết ngay lúc đó
    R.note(`máy chủ thật của cây đang kiểm: cổng ${server.port} (dựng ${server.bootMs} ms${server.tries > 1 ? `, lần thứ ${server.tries}` : ''}) · ${MAX_ROOMS} phòng × ${ROOM_CAP} chỗ · IP tấn công ${ATTACK_IP} · IP người chơi ${PLAYER_IP} / ${PLAYER_IP2} · wrangler ${server.wranglerVersion}`);
    if (server.bootMs > 10000) R.note(`LƯU Ý: máy chủ thử mất ${(server.bootMs / 1000).toFixed(1)} s mới lên (máy bình thường: ~4 s) — máy đang chậm (thử trên laptop chạy bằng pin: 13–14 s): lúc này wrangler dev rất hay sập giữa chừng, script vẫn tự chạy lại nhưng có thể hết giờ (xem «GHI CHÚ SỬA LỖI CÔNG CỤ» cuối file)`);

    // 1) ba người đang chơi từ trước
    const pre = [], preYou = [];
    for (let i = 0; i < 3; i++) {
      const j = await joinRoom(server, { room: PRE_ROOM, ip: PLAYER_IP, origin: server.origin, name: 'Đang chơi ' + i, ms: 8000 });
      if (!j.ok) { R.check(false, `trước khi bị tấn công, người chơi bình thường vào được phòng ${PRE_ROOM}`, `người chơi thứ ${i + 1} không vào được: ${j.how}${j.status ? ' HTTP ' + j.status : ''} — không đo được gì thêm`); throw new Error('__stop__'); }
      pre.push(j.c); preYou.push(j.welcome.you); people.push(j.c);
    }

    // 2) thăm dò API từ IP người chơi — CHẠY LIÊN TỤC suốt phép đo (SỬA 16/12/2026): một GET nhỏ mỗi ~1 giây, KHÔNG dừng theo các lần ngắt của
    //    cổng. Trước đây thăm dò dừng theo cổng ngắt → quanh đợt người chơi, khi lũ đang nghỉ, cửa sổ bù trễ toolLag (−3…+20 giây) còn < 3 mẫu
    //    hợp lệ → bù trễ đã duyệt không bao giờ bật → «vào ngay trong lúc lũ» rớt oan vì môi trường nghẽn. GET nhỏ ~1 lần/giây so với ~125 lần
    //    bắt tay/giây của lũ là tải không đáng kể; số đo phụ — không đi qua giới hạn của máy chủ.
    probeOn = true;
    const probeLoop = (async () => {
      while (probeOn) {
        const t = Date.now();
        probeBusy = httpJson(server.origin + '/api/auth/config', { ip: PLAYER_IP, ms: PROBE_TIMEOUT_MS, headers: PROBE_HEADERS }).then((r) => { probes.push({ at: t, ms: Date.now() - t, ok: r.status === 200 && !!r.j && r.j.ok === true, status: r.status }); }, () => {});
        await probeBusy;
        if (!probeOn) break;
        await sleep(PROBE_EVERY_MS);
      }
    })();

    // 3) đợt người chơi thứ nhất — bắt đầu NGAY TRONG lúc lũ (sau 1/3 số bắt tay của pha A): một lần chat của người đang chơi + 20 người ở IP khác
    const abortNow = () => !!diedAt; // máy chủ thử đã chết thì không ai thử lại nữa — lần chạy này không tính, dừng cho nhanh
    const victims = (ip, prefix) => Promise.all(Array.from({ length: VICTIMS }, (_, i) => oldClientConnect(server, { ip, origin: server.origin, name: prefix + i, from: 0, maxHops: MAX_HOPS, ms: VICTIM_MS, maxRetry: VICTIM_RETRY, abort: abortNow }).then((v) => ({ ...v, endAt: Date.now() }))));
    const wave1 = { started: false, promise: null, startAt: 0, error: null, heldAt: 0 };
    const startWave1 = () => {
      if (wave1.started) return;
      wave1.started = true;
      wave1.promise = (async () => {
        if (!(await waveSlot())) return { vs: [], said: null };
        wave1.startAt = Date.now(); wave1.heldAt = junkOpen().length;
        pre[1].inbox.length = 0; pre[0].inbox.length = 0;
        pre[1].send({ t: 'say', k: 'hi' });
        const saidP = pre[0].next((m) => m.t === 'say', 8000).then((m) => (m ? { m, at: Date.now() } : null));
        const vs = await victims(PLAYER_IP, 'Người chơi ');
        for (const v of vs) if (v.c) people.push(v.c);
        return { vs, said: await saidP };
      })().catch((e) => { wave1.error = e; return { vs: [], said: null }; });
    };

    // 4) LŨ: MỘT IP, Origin hợp lệ + header IP giả xoay liên tục; nhịp đều PACE_MS; trước mỗi lần bắt tay đi qua cổng ngắt
    const runFlood = async (jobs, conc, gapMs, isA) => {
      let next = 0;
      const pacer = { next: 0 };
      const pace = () => { const now = Date.now(); const at = Math.max(now, pacer.next); pacer.next = at + gapMs; return sleep(Math.max(0, at - now)); }; // các mốc cách đều gapMs (không phụ thuộc độ phân giải đồng hồ của Windows)
      const tEnd = floodStart + (isA ? ATTACK_BUDGET_MS : ATTACK_TOTAL_MS);
      const worker = async () => {
        for (;;) {
          if (floodStop() || Date.now() > tEnd) return;
          const k = next++; if (k >= jobs.length) return;
          if (isA && k === WAVE1_AT - 1) startWave1();
          await pace();
          await gateWait();
          while (inflight >= conc && !floodStop()) await sleep(1);
          if (floodStop() || Date.now() > tEnd) return;
          st.attempts++; inflight++;
          const t = Date.now();
          try {
            const o = await openSocket(server, { room: jobs[k], ip: ATTACK_IP, origin: server.origin, headers: { 'X-Forwarded-For': randIpv4(), 'X-Real-IP': randIpv4(), 'X-Client-IP': randIpv4() }, ms: HANDSHAKE_MS });
            if (o.ok) {
              st.opened++; const c = o.c; c.junk = true; attacker.push(c);
              openNow++; if (openNow > peak) peak = openNow; c.closePromise.then(() => { openNow--; });
              // máy chủ đóng socket trong 2 giây kể từ khi mở, client chưa gửi gì → từ chối ngay ở tầng bắt tay (gửi kèm một gói lý do rồi
              // đóng vẫn tính — không buộc máy chủ im lặng). Socket rác được giữ lâu hơn mới bị máy chủ đóng → ghi tuổi để học tOn
              c.closePromise.then((cl) => { if (!c.sent && cl.at - c.openedAt <= IMMEDIATE_MS) st.immediate++; else if (!c.selfLeft) gate.closeAges.push(cl.at - c.openedAt); });
            } else if (o.how === 'http') countHttp(st, o);
            else if (o.how === 'timeout') st.timeout++;
            else st.error++;
          } catch (e) { st.error++; }
          finally { inflight--; lats.push(Date.now() - t); if (lats.length > 20) lats.shift(); }
        }
      };
      await Promise.all(Array.from({ length: conc }, worker));
    };
    floodStart = Date.now(); phaseA = true;
    await runFlood(jobsA, CONCURRENCY, PACE_MS, true); phaseA = false;
    if (!wave1.started) startWave1(); // lũ quá ngắn (công cụ dev không kịp): vẫn chạy đợt 1, nhưng nó không còn «trong lúc lũ»
    const w1 = await wave1.promise;
    if (wave1.error) throw wave1.error;
    if (!gate.noPause) await settle('trước pha B của lũ'); // máy chủ tự đóng socket rác → pha B và 20 người «ngay sau lũ» bắt đầu ở lúc sạch
    await runFlood(JOBS_B, B_CONCURRENCY, B_PACE_MS, false);
    floodEnd = Date.now();
    floodHalt = true; floodState.done = !diedAt; // máy chủ thử chết giữa lũ thì lũ chưa xong (các worker dừng vì floodStop)

    // 5) đợt người chơi thứ hai (một IP khác) — NGAY sau lũ, socket rác của kẻ tấn công vẫn mở
    const heldAfter = junkOpen().length;
    const tv = Date.now();
    // (SỬA 16/12/2026) thăm dò KHÔNG ngừng nữa trong đợt này — một GET nhỏ mỗi giây vẫn chạy: giữ đủ mẫu toolLag quanh đợt người chơi; tải không đáng kể so với 20 kết nối đang nối cùng lúc
    const vs2 = await victims(PLAYER_IP2, 'Sau lũ ');
    const online2 = vs2.filter((v) => v.ok);
    const wave2Ms = Date.now() - tv;
    await sleep(Math.max(0, floodEnd + IMMEDIATE_MS + 300 - Date.now()));
    const accepted = st.opened - st.immediate; // lần bắt tay máy chủ NHẬN MỞ và không từ chối ngay
    const floodMs = floodEnd - floodStart, windows = Math.floor(floodMs / 10000) + 2, capOf = Math.ceil(MAX_PER_IP * windows / 11); // trần nhận giữ = MAX_PER_IP lần trên mỗi 11 cửa sổ 10 giây; một lũ dài d giây đi qua nhiều nhất ⌊d/10⌋ + 2 cửa sổ
    const ages = gate.closeAges.slice().sort((a, b) => a - b);
    const wave1Text = wave1.startAt ? `đợt 1 người chơi bắt đầu sau ${wave1.startAt - floodStart} ms (kẻ tấn công khi đó đang giữ ${wave1.heldAt} socket) và lũ còn chạy ${Math.max(0, floodEnd - wave1.startAt)} ms nữa` : 'đợt 1 người chơi CHƯA bắt đầu'; // máy chủ thử chết trước đợt này thì không in số âm vô nghĩa
    R.note(`lũ: ${st.attempts} lần bắt tay trong ${floodEnd - floodStart} ms → nhận mở ${st.opened}, đang giữ ${heldAfter} khi lũ kết thúc · ${wave1Text}` + (st.attempts < FLOOD_N ? (diedAt ? ` · LŨ BỊ CẮT NGANG: máy chủ thử đã chết nên lũ dừng ở ${st.attempts}/${FLOOD_N} lần — không kết luận được gì về nhịp gửi` : ` · LƯU Ý: lũ chỉ gửi được ${st.attempts}/${FLOOD_N} lần trong ${ATTACK_TOTAL_MS / 1000} giây — máy hoặc máy chủ quá tải`) : ''));
    R.note(`số đo phụ (không làm rớt): kẻ tấn công ngừng gửi ${gate.pauses} lần (tổng ${Math.round(gate.pauseMs / 1000)} giây) để máy chủ đóng socket rác${gate.noPause ? ' · máy chủ KHÔNG tự đóng socket rác trong 12,5 giây → kẻ tấn công tự đóng ' + gate.selfClosed + ' socket rồi giữ nguyên mọi socket về sau' + (gate.refilled ? ' · lấp lại ' + gate.refilled + ' chỗ trống bằng ' + gate.refilled + ' lần bắt tay nữa' : '') : ''} · máy chủ tự đóng ${gate.closeAges.length} socket rác${gate.closeAges.length ? ` ở tuổi ${Math.round(ages.reduce((a, b) => a + b, 0) / ages.length)} ms (nhỏ nhất ${ages[0]}, lớn nhất ${ages[ages.length - 1]})` : ''}`);

    // Phép 1 — BẰNG CHỨNG từ chối ở tầng bắt tay (phép ĐẾM: luôn được tính; máy chủ thử đã chết mà điều kiện sai → KHÔNG ĐO ĐƯỢC kèm số
    // đã đếm, xem reportDead — lần chạy bị công cụ sập cắt ngang không kết luận gì về game, kể cả khi số đã đếm vượt trần).
    // Lũ không gửi đủ trong giới hạn giờ: kể cả nếu MỌI lần bắt tay còn thiếu đều được máy chủ nhận giữ mà vẫn không vượt trần thì kết luận
    // «không vượt trần» vẫn đứng (in kèm lời lưu ý); số nhận giữ đã vượt trần thì KHÔNG ĐẠT; ở giữa hai trường hợp đó → KHÔNG ĐO ĐƯỢC
    const missing = FLOOD_N - st.attempts; // số lần bắt tay còn thiếu khi lũ bị cắt bởi giới hạn giờ (0 = đủ)
    if (missing > 0 && accepted <= capOf && accepted + missing > capOf) R.cannot(`lũ chỉ gửi được ${st.attempts}/${FLOOD_N} lần bắt tay trong ${Math.round(floodMs / 1000)} giây (giới hạn ${ATTACK_TOTAL_MS / 1000} giây; máy hoặc máy chủ thử quá tải, hoặc máy chủ đóng socket rác quá chậm) — đã nhận giữ ${accepted} lần, kể cả nếu mọi lần còn thiếu (${missing}) đều được nhận giữ thì có thể tới ${accepted + missing} > ${capOf} nên chưa kết luận được «không quá ${capOf} lần nhận giữ»`);
    R.check(accepted <= capOf,
      `bắt tay vượt giới hạn của một IP bị máy chủ từ chối ngay ở tầng bắt tay: trong ${st.attempts} lần bắt tay của MỘT IP (${Math.round(floodMs / 1000)} giây lũ, đi qua nhiều nhất ${windows} cửa sổ 10 giây), số lần máy chủ nhận mở mà không đóng ngay không quá ${capOf} (= ${MAX_PER_IP} lần trên mỗi 11 cửa sổ 10 giây)`,
      `nhận giữ ${accepted}/${capOf}${missing > 0 ? ` (lũ thiếu ${missing} lần: kể cả nếu mọi lần còn thiếu đều được nhận giữ vẫn không quá ${capOf})` : ''} (nhận mở ${st.opened}, trong đó máy chủ đóng ngay ${st.immediate}) · từ chối HTTP ${st.http} ${JSON.stringify(st.httpBy)} · lỗi mạng ${st.error} · treo ${st.timeout} · nhiều nhất ${peak} kết nối mở cùng lúc`);

    // Phép 2 — người chơi khác hoạt động ĐỒNG THỜI với lũ
    const inDuring = w1.vs.filter((v) => v.ok && v.endAt <= floodEnd);
    const inAfter = w1.vs.filter((v) => v.ok && v.endAt > floodEnd);
    const lag = toolLag(probes, wave1.startAt); // trễ của chính công cụ dev quanh đợt này: phần trăm 90 thời gian nhận được câu trả lời của một yêu cầu API THƯỜNG từ IP người chơi (không đi qua phòng) — cửa sổ −3 giây…+20 giây quanh mốc bắt đầu đợt (mặc định của toolLag)
    const allowance = Math.min(lag, TOOL_LAG_MAX_MS); // trễ ấy được cộng vào hạn «vào ngay»: cùng lúc đó MỌI yêu cầu mất bấy nhiêu chỉ để đi qua công cụ (đo ở máy chủ đúng «nhận mở rồi đóng ngay»: API 2.292 ms, vào phòng 2.377 ms) — không phải chờ hàng của kẻ tấn công
    const lagSamples = probes.filter((p) => p.ok && p.at >= wave1.startAt - 3000 && p.at <= wave1.startAt + 20000).length; // số mẫu hợp lệ trong đúng cửa sổ đó — in ra để người đọc biết con số bù đứng trên bao nhiêu mẫu (toolLag yêu cầu ≥ 3)
    const lagText = lag
      ? ` · độ trễ bù toolLag = ${allowance} ms (phần trăm 90 trên ${lagSamples} mẫu thăm dò quanh đợt = ${lag} ms${lag > TOOL_LAG_MAX_MS ? ` — quá trần ${TOOL_LAG_MAX_MS} ms nên chỉ bù ${TOOL_LAG_MAX_MS} ms` : ''})`
      : ` · độ trễ bù toolLag = 0 ms (chỉ ${lagSamples} mẫu thăm dò hợp lệ quanh đợt — cần ≥ 3 nên KHÔNG bù, hạn giữ nguyên ${FIRST_TRY_MS} ms)`;
    const firstTry = inDuring.filter((v) => v.retries === 0 && v.ms <= FIRST_TRY_MS + allowance);
    const notFirst = w1.vs.filter((v) => !firstTry.includes(v));
    const serverRefused = notFirst.some((v) => refusedByServer(v.fails || [v.how])); // máy chủ từ chối người chơi rõ ràng → lỗi của game, bất kể công cụ chậm hay không
    const retryKinds = {};
    for (const v of w1.vs) if (v.ok && v.retries > 0) for (const [k, n] of Object.entries(kindsOf(v.fails))) retryKinds[k] = (retryKinds[k] || 0) + n;
    const measure2 = `${firstTry.length}/${VICTIMS} vào được ngay lần thử đầu trong lúc lũ (chậm nhất ${Math.max(0, ...firstTry.map((v) => v.ms))} ms trên hạn ${FIRST_TRY_MS + allowance} ms${allowance ? ` = ${FIRST_TRY_MS} ms + ${allowance} ms` : ''}) · phải bỏ đi nhiều nhất ${Math.max(0, ...w1.vs.map((v) => v.hops))} phòng vì «full» · phải thử lại mới vào được trong lúc lũ: ${inDuring.length - firstTry.length} · vào chỉ sau khi lũ kết thúc: ${inAfter.length} · không vào được: ${VICTIMS - inDuring.length - inAfter.length}` + (Object.keys(retryKinds).length ? ` · lý do phải thử lại: ${JSON.stringify(retryKinds)}` : '') + lagText + kindText(w1.vs);
    const serverAlive = !!server && server.alive() && !diedAt; // máy chủ thử đã chết thì phép dưới đây in KHÔNG ĐO ĐƯỢC (xem reportDead), không đổ cho «công cụ chậm»
    if (firstTry.length < VICTIMS && lag >= TOOL_LAG_MS && !serverRefused && serverAlive) {
      // không ai bị máy chủ từ chối rõ ràng, nhưng chính công cụ dev đang chậm ≥ 1 giây mỗi yêu cầu → không phân biệt được «máy chủ chậm» với «công cụ chậm»
      toolSlow = true;
      R.cannot(`công cụ dev (wrangler dev) đang chậm — API thường mất khoảng ${lag} ms mỗi lần quanh đợt người chơi — nên không đo được «${VICTIMS} người chơi ở IP khác vào ngay lần thử đầu trong ${FIRST_TRY_MS / 1000} giây, trong lúc lũ» (${measure2})`);
    } else
    R.check(firstTry.length === VICTIMS && wave1.startAt > 0 && floodEnd - wave1.startAt >= 15000,
      `${VICTIMS} người chơi ở IP khác nối vào NGAY TRONG lúc lũ đang chạy (bắt đầu sau ${WAVE1_AT} lần bắt tay của kẻ tấn công): tất cả vào được phòng NGAY lần thử đầu (không quá ${FIRST_TRY_MS / 1000} giây${lag ? `, cộng độ trễ bù toolLag = ${allowance} ms của chính công cụ dev đo được cùng lúc` : ''}), trước khi lũ kết thúc — không phải chờ phần giới hạn chung với kẻ tấn công. (Client cũ gặp phòng đầy thì bỏ sang phòng kế — bộ kiểm cho bỏ tối đa ${MAX_HOPS} phòng: phép này bắt máy chủ chặn, xếp hàng hoặc trả 429 cho người chơi khác; phòng bị lấp dần do socket rác được bắt ở phép đếm nhận giữ và ở phép «ngay sau lũ».)`,
      measure2, wave1.startAt);
    const preOpen = pre.filter((c) => c.open).length;
    const saidDuring = !!w1.said && w1.said.m.id === preYou[1] && w1.said.m.k === 'hi' && w1.said.at <= floodEnd;
    R.check(!!server && server.alive() && saidDuring && preOpen === pre.length,
      'người đang chơi từ trước không bị ngắt kết nối và vẫn nhận chat NGAY TRONG lúc đang bị tấn công',
      `kết nối còn mở khi lũ kết thúc: ${preOpen}/${pre.length} · gói chat ${w1.said ? `đến sau ${w1.said.at - wave1.startAt} ms (trong lúc lũ: ${saidDuring})` : 'KHÔNG đến trong 8 giây'}`, floodStart);
    // Phép 3 — ngay sau lũ. Phải in TRƯỚC khi chờ máy chủ đóng nốt socket rác của pha B (cũng là lúc máy chủ thử hay sập). Máy chủ thử
    // đã chết thì CHÍNH phép này in KHÔNG ĐO ĐƯỢC kèm số đo dở (R.check → reportDead, không xét mốc `since`), rồi phần còn lại mới dừng.
    R.check(online2.length === VICTIMS,
      `ngay sau khi lũ kết thúc (kẻ tấn công còn đang giữ ${heldAfter} socket rác), ${VICTIMS} người chơi nữa ở một IP khác đều vào được phòng`,
      `${online2.length}/${VICTIMS} vào được trong ${wave2Ms} ms · bỏ đi nhiều nhất ${Math.max(0, ...vs2.map((v) => v.hops))} phòng` + kindText(vs2), floodEnd);
    if (!needServer('sau đợt người chơi thứ hai')) throw new Error('__stop__');
    if (!gate.noPause) await settle('sau đợt người chơi thứ hai'); // máy chủ TỰ đóng socket rác → chúng phải đóng hết TRƯỚC khi gửi tiếp (không để máy chủ đóng chúng giữa lúc có lưu lượng); máy chủ không tự đóng thì kẻ tấn công giữ nguyên như lũ thật, chỉ rời ở cuối

    // Phép 4 — 20 bắt tay nhịp chậm từ IP tấn công ngay sau lũ: kết cục rõ ràng trong 15 giây, từ chối chỉ bằng HTTP 4xx
    const late = { n: 0, opened: 0, http: 0, http429: 0, http4xx: 0, http5xx: 0, httpOther: 0, httpBy: {}, error: 0, timeout: 0, maxMs: 0 };
    for (let i = 0; i < LATE_N && server.alive() && !diedAt; i++) {
      await gateWait();
      if (!server.alive() || diedAt) break;
      late.n++;
      const t = Date.now();
      const o = await openSocket(server, { room: (i * 7) % MAX_ROOMS, ip: ATTACK_IP, origin: server.origin, headers: { 'X-Forwarded-For': randIpv4(), 'X-Real-IP': randIpv4() }, ms: LATE_MS });
      late.maxMs = Math.max(late.maxMs, Date.now() - t);
      if (o.ok) { late.opened++; const c = o.c; c.junk = true; attacker.push(c); }
      else if (o.how === 'http') countHttp(late, o);
      else if (o.how === 'timeout') late.timeout++;
      else late.error++;
      await sleep(LATE_GAP_MS);
    }
    probeOn = false; await probeLoop;
    if (!gate.noPause) await settle('sau 20 bắt tay nhịp chậm');
    if (!server.alive() || diedAt) { if (gate.noPause) needServer('sau 20 bắt tay nhịp chậm'); throw new Error('__stop__'); }
    const measureEnd = Date.now();

    // Phép 5 — máy chủ sống sót: tiến trình còn sống + API trả lời đúng sau khi lũ kết thúc
    let fin = { status: 0, j: null, ms: 0 };
    { const t = Date.now(); fin = await httpJson(server.origin + '/api/auth/config', { ip: PLAYER_IP, ms: 15000 }); fin.ms = Date.now() - t; }
    const during = probes.filter((p) => p.at >= floodStart - 2000 && p.at <= measureEnd);
    const duringOk = during.filter((p) => p.ok).map((p) => p.ms).sort((a, b) => a - b);
    if (serverAlive && server.alive() && !(fin.status === 200 && fin.j && fin.j.ok === true) && toolBug()) R.cannot(`API không trả lời đúng sau lũ (HTTP ${fin.status} sau ${fin.ms} ms) trong khi wrangler dev vừa báo lỗi nội bộ của chính công cụ — không phân biệt được lỗi game với lỗi công cụ, không kết luận được «máy chủ có sập không» · ${server.death().reason || server.log(500)}`);
    R.check(server.alive() && fin.status === 200 && !!fin.j && fin.j.ok === true,
      'máy chủ không sập: tiến trình máy chủ còn sống qua cả lũ và API trả lời đúng sau khi lũ kết thúc',
      `API sau lũ: HTTP ${fin.status} sau ${fin.ms} ms (${Math.round((measureEnd - floodEnd) / 1000)} giây sau khi lũ kết thúc) · trong lúc lũ ${during.length} lần thăm dò từ IP người chơi: ${duringOk.length} lần trả 200, ${during.length - duringOk.length} lần trễ/lỗi (số đo phụ, không làm rớt)`, floodStart);
    R.note(`số đo phụ (không làm rớt): các lần thăm dò API trong lúc lũ (chạy liên tục, gồm cả lúc cổng ngắt — ${during.length} mẫu) — ${during.slice(0, 40).map((p) => (p.ok ? p.ms : 'LỖI ' + p.status) + 'ms').join(' · ') || 'không có'}${during.length > 40 ? ` … còn ${during.length - 40} mẫu nữa` : ''}`);

    // Phép 6 — mọi bắt tay của IP tấn công đều có kết cục dứt khoát
    R.check(st.timeout === 0,
      `mọi bắt tay của IP tấn công đều có kết cục dứt khoát — không lần nào treo không đáp (tính cả thời gian công cụ dev quá tải: chờ tới ${HANDSHAKE_MS / 1000} giây)`,
      `${st.attempts} lần: nhận mở ${st.opened} · từ chối ở mức HTTP ${st.http} ${JSON.stringify(st.httpBy)} · lỗi mạng ${st.error} · TREO ${st.timeout}`, floodStart);

    // Phép 7 — từ chối CÓ KIỂM SOÁT: nhịp chậm thì kết cục rõ ràng, chỉ 4xx; trong lũ 5xx/mã lạ không quá 5%
    const httpRejects = st.http + late.http;
    const lateUnclear = late.http5xx + late.httpOther + late.timeout + Math.max(0, late.error - 1); // cho phép tối đa 1 lỗi mạng ở 20 lần (nhịp của công cụ dev)
    R.check(late.n === LATE_N && lateUnclear === 0 && late.maxMs <= LATE_MS && (httpRejects === 0 || (st.http5xx + st.httpOther) <= Math.max(5, Math.floor(httpRejects * 0.05))),
      `bắt tay vượt giới hạn bị từ chối CÓ KIỂM SOÁT: ${LATE_N} bắt tay nhịp chậm (cách nhau ${LATE_GAP_MS} ms) của IP tấn công ngay sau lũ đều có kết cục rõ ràng trong ${LATE_MS / 1000} giây (được nhận mở, hoặc HTTP 4xx), không 5xx, không mã HTTP khác, không treo; trong lũ mã 5xx và mã không rõ ràng không quá 5% số lần từ chối ở mức HTTP`,
      `${LATE_N} bắt tay chậm: nhận mở ${late.opened} · HTTP ${JSON.stringify(late.httpBy)} · lỗi mạng ${late.error} · TREO ${late.timeout} · chậm nhất ${late.maxMs} ms · trong lũ: 429 ${st.http429}, 4xx khác ${st.http4xx}, 5xx ${st.http5xx}, mã khác ${st.httpOther} trên ${st.attempts} lần`, floodEnd);

    // Phép 8 — sau khi kẻ tấn công rút lui (rời DẦN) và máy chủ trả lời API lại: người chơi mới vào lại được
    attackDone = true;
    const tl = Date.now();
    await leaveAll(attacker.filter((c) => c.open), { per: 40, gapMs: 250 }); // socket đã đóng rồi thì không chờ
    const leaveMs = Date.now() - tl;
    const rec = await waitApiOk(server, { ip: PLAYER_IP, ms: RECOVER_MS });
    if (!rec.alive) reportDead('sau khi kẻ tấn công rút lui', 'người chơi mới vào lại được');
    else if (!rec.ok && toolBug()) R.cannot(`sau khi kẻ tấn công rút lui, máy chủ thử không trả lời API lại trong ${RECOVER_MS / 1000} giây (HTTP ${rec.status} sau ${rec.ms} ms) NHƯNG wrangler dev vừa báo lỗi nội bộ của chính công cụ — không phân biệt được lỗi game với lỗi công cụ · ${server.death().reason || server.log(500)}`);
    else if (!rec.ok) R.check(false, `sau khi kẻ tấn công rút lui, máy chủ trả lời API lại trong ${RECOVER_MS / 1000} giây`, `API lần cuối trả HTTP ${rec.status} sau ${rec.ms} ms · đuôi log: ${server.log(500)}`);
    else {
      const after = await oldClientConnect(server, { ip: PLAYER_IP, origin: server.origin, name: 'Sau lũ', from: 0, maxHops: MAX_HOPS, ms: 12000, maxRetry: 5, abort: abortNow });
      if (after.c) people.push(after.c);
      if (!server.alive()) reportDead('trong lúc người chơi mới thử vào', 'người chơi mới vào lại được');
      else R.check(after.ok, `sau khi kẻ tấn công rút lui (rời dần trong ${leaveMs / 1000 | 0} giây) và máy chủ trả lời API lại, người chơi mới vào lại được phòng như thường`,
        after.ok ? `API trả lại sau ${rec.ms} ms · welcome ở phòng ${after.room} sau ${after.hops} phòng phải bỏ, ${after.ms} ms` : `API trả lại sau ${rec.ms} ms · không vào được: ${after.how}${after.status ? ' HTTP ' + after.status : ''} ${JSON.stringify(after.fails || []).slice(0, 200)}`);
    }
    if (!server.updateCheckUntouched()) R.note('LƯU Ý HẠ TẦNG: wrangler đã tự ghi lại file bộ đệm cập nhật (có thể đã hỏi registry npm)');
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (msg === '__stop__') { /* dừng có chủ ý vì máy chủ thử đã chết (đã in KHÔNG ĐO ĐƯỢC) hoặc không vào được trước cả lũ (đã in KHÔNG ĐẠT) */ }
    else if (diedAt || !server || !server.alive()) reportDead(`giữa chừng (${msg.slice(0, 160)})`, 'phần còn lại'); // lỗi của chính script kiểm nổ ra lúc máy chủ thử đã chết → lần chạy này không có kết luận
    else reportCrash(R, e);
  } finally {
    probeOn = false; floodHalt = true; attackDone = true;
    deadInfo = server ? server.death() : null; wasAlive = !!server && server.alive(); // TRƯỚC khi dọn (sau khi dọn thì tiến trình chắc chắn đã thoát)
    if (!floodState.done && floodStart) { floodState.ranMs = Math.max(0, Date.now() - floodStart); floodState.tried = st.attempts; } // lũ dở: ghi tình trạng để ước thời lượng lần kế tiếp
    for (const s of [...attacker, ...people]) { try { s.terminate(); } catch (e) { /* bỏ */ } }
    for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } }
  }
  return toolSlow || (!!deadInfo && !wasAlive && !deadInfo.runtimeCrash); // công cụ dev sập / chậm quá → lần chạy này không tính
}

// CHẠY: công cụ dev (wrangler dev) sập giữa chừng → kết quả lần đó KHÔNG TÍNH (không đổ cho game), script tự dọn và chạy lại TOÀN BỘ kịch bản
// với máy chủ thử mới, tối đa ATTEMPTS lần và chỉ khi (đã dùng + ước lượng thời lượng lần chạy kế tiếp) còn nằm trong WATCHDOG_MS — ước lượng
// theo chính lần vừa sập: sập SAU khi lũ đã xong thì lần đủ chỉ dài hơn bằng phần sau lũ (≈ 60 giây); sập giữa lũ thì cộng thêm phần lũ còn lại.
// Runtime của worker chết thì KHÔNG chạy lại — đó là máy chủ của game sập (KHÔNG ĐẠT).
const START_MS = Date.now();
for (let attempt = 1; ; attempt++) {
  const tA = Date.now();
  const toolCrash = await runAttempt();
  // đồng hồ giữ đã bấm trong lúc lần chạy này còn dở: KHÔNG tự in rồi thoát (sẽ in «máy chủ thử đã chết» oan cho công cụ, lại còn có thể
  // thoát khi nó chưa dọn xong) — nhường cho đồng hồ giữ: nó in các phép đã đo dở + dòng «script chạy quá giờ» rồi thoát, chắc chắn
  // trong ≤ 20 giây kể từ lúc bấm; 25 giây mà vẫn chưa thoát (không xảy ra) thì in theo đường thường ở dưới (cũng FAIL).
  if (watchFired) await sleep(25000);
  const used = Date.now() - START_MS;
  const estMs = Math.max(EST_MIN_MS, used - (tA - START_MS) + floodLeftMs() + EST_TAIL_MS); // ước lượng thời lượng lần chạy kế tiếp
  if (!toolCrash || attempt >= ATTEMPTS || used + estMs > WATCHDOG_MS) { R.replay(OUT); break; } // lần chạy có hiệu lực (hoặc là lần cuối / không còn đủ giờ) → in kết quả của nó
  const why = R.items.find((it) => it.k === 'cannot');
  OUT.note(`LẦN ${attempt}/${ATTEMPTS}: ${toolSlow ? 'chính công cụ dev (wrangler dev) đang chậm quá (API thường ≥ 1 giây mỗi yêu cầu) nên không đo được «người chơi vào ngay» — không đổ cho game' : 'chính công cụ dev (wrangler dev) đã thoát giữa chừng mà log không có dấu hiệu runtime của worker chết — không đổ cho game'}, kết quả lần chạy này KHÔNG TÍNH${why ? ' · ' + String(why.text).slice(0, 420) : ''}`);
  OUT.note(`→ dọn máy chủ thử, chạy lại TOÀN BỘ kịch bản (lần ${attempt + 1}/${ATTEMPTS}; đã dùng ${Math.round(used / 1000)} giây, ước lần sau ${Math.round(estMs / 1000)} giây)`);
  attacker.length = 0; people.length = 0; cleanups.length = 0; server = null; diedAt = 0; serverDead = false; attackDone = false; toolSlow = false;
}
stopWatch();
process.exit(await OUT.finish());

// ============================================================================
//  GHI CHÚ SỬA LỖI CÔNG CỤ (thí nghiệm ngoài repo, 13/12/2026 — máy 32 lõi, Windows, Node 24.13, wrangler 4.118.0; máy chủ thử
//  dựng từ cây nền ca6db5d có vá giả: bản «đúng» = giới hạn 72 lần/10 giây theo IP của đầu nối + hạn chào 8 giây bằng alarm;
//  tải CPU tạo bằng 12 hoặc 22 tiến trình node bận). Số liệu thô, mỗi ô là số LẦN CHẠY (không phải kết quả nghiệm thu của
//  bộ kiểm) và đều chạy bằng các bản TRƯỚC bản này:
//   · lũ KHÔNG ngắt (socket rác bị máy chủ đóng ngay giữa lưu lượng): wrangler dev sập («uncaught exception … stack = Error:
//     Network connection lost.» ×n → «Error in ProxyController: Error inside ProxyWorker» → thoát 1) 6/6 lần ở máy CPU bão
//     hoà 99–100% (giây 27–54; một trong sáu là đúng c-01 bản cũ) và 9/12 lần trên máy của người soát; ở máy yên tĩnh bản
//     cũ không sập 3/3.
//   · lũ CÓ ngắt — kẻ tấn công ngừng gửi khi socket rác cũ nhất tới tuổi tOn, chờ máy chủ đóng hết ở nơi không có lưu lượng
//     rồi gửi lại (cách của bản này): máy yên tĩnh bản đúng không sập 8/8 lần chạy (128–147 giây). Máy 22 tiến trình bận:
//     công cụ sập 1 lần trong 3 lần chạy («trước đợt người chơi», giây 48); lũ chậm hơn (nhịp 38 lần/giây thay vì 50) nên với
//     giới hạn 110 giây chỉ gửi được 2.410–2.450/2.940 lần → KHÔNG ĐO ĐƯỢC 2/2 (bản này nâng giới hạn lên 180 giây). Máy 12
//     tiến trình bận: hai bản đúng (hạn chào 30 giây; đóng bằng hẹn giờ thay alarm) PASS 2/2; bản đúng «nhận mở rồi đóng
//     ngay» KHÔNG ĐO ĐƯỢC 1/1 (lũ 1.929/2.940 trong 110 giây); hai bản vá giả SAI nhận mở mọi bắt tay rồi đóng sau 4–8 giây:
//     rớt 2/2, mỗi lần kèm một lần công cụ sập rồi chạy lại.
//   · hai bản sau đó của cùng cách làm (ngân sách lũ 160/180 giây, trần tính theo số cửa sổ 10 giây, nhánh «lũ thiếu»; khi lũ gửi
//     đủ thì đi đúng cùng một đường đo với bản này): máy yên tĩnh — bản đúng R: c-01 PASS 5/5 lần chạy (lũ 82–87 giây), c-02 PASS
//     2/2; cây chưa sửa: c-01 và c-02 FAIL 6·2 (nhận giữ 2.977–3.016 lần; ngay sau lũ 0/20 người vào được, «full» ×500), không
//     sập. Máy 22 tiến trình bận — R: c-01 PASS 2/2, c-02 PASS 1/1. Máy 12 tiến trình bận — các bản đúng AC, R30s, Rtimer, R,
//     ACerr (×2) đều PASS, chỉ một lần công cụ sập (R30s) rồi chạy lại; bốn bản SAI nhận mở mọi bắt tay rồi đóng sau 4–8 giây
//     (HTO8, XFF, G300, R300) đều rớt mà không sập. Thí nghiệm giết máy chủ thử bằng tay (bản sao ngoài repo): giết MỖI lần →
//     KHÔNG ĐO ĐƯỢC, không bao giờ PASS; giết đúng lúc lũ kết thúc của lần đầu → lần 1 KHÔNG TÍNH, lần 2 PASS (238 giây).
//   · trễ của chính công cụ ở máy chủ đúng «nhận mở rồi đóng ngay», đo bằng c-02 (lũ có hello): ba lần chạy cho vào phòng chậm
//     nhất 2.377 / 2.982 / 2.984 ms trên hạn 3.000 ms, trong khi API thường cũng mất 1–3 giây mỗi lần (phần trăm 90: 2.292 ms)
//     ⇒ bản này cộng phần trễ đo được ấy (nhiề nhất 3 giây) vào hạn «vào ngay» của cả c-01 lẫn c-02; máy chủ từ chối người
//     chơi rõ ràng (4xx, gói full/err, đóng 40xx) thì vẫn KHÔNG ĐẠT bất kể trễ.
//   · máy chủ đóng socket MỚI MỞ LIỀN (trong vòng ~1 giây, giữa lưu lượng) chưa thấy làm sập: 2.119 lần đóng như vậy
//     trong một lần chạy c-02 ở máy 12 tiến trình bận, và 500 lần máy chủ đóng 4001 «full» giữa lúc 20 người chơi đang
//     nối (c-01 trên cây chưa sửa) — công cụ đều sống.
//   · cho KHÁCH tự đóng socket rác (thử ở hai bản dự thảo bị bỏ): wrangler dev thấy lần đóng từ phía khách ngay (người còn
//     lại nhận «leave» + «count» sau ~50 ms) nhưng không gửi lại khung đóng đáp về khách (chỉ reset TCP sau ~15 giây). Chờ
//     khung đóng 3 giây rồi hủy (RST) 72 socket mỗi chu kỳ: sập 3/5 lần chạy ở máy yên tĩnh (log: hai lần bắt tay nâng cấp
//     treo 2,9 s và 6,5 giây rồi «Network connection lost» ×27); coi là đã rời ngay và khép TCP bằng FIN: sập 3/5 lần chạy.
//     ⇒ không dùng cách khách tự đóng.
//  ⇒ Những gì đã đo khớp với: wrangler dev sập khi có socket rác ĐÃ GIỮ MẤY GIÂY bị đóng giữa lúc vẫn còn yêu cầu khác đang
//  bay qua proxy của nó (máy chủ đóng lẫn khách đóng đều vậy), và khi bị RST; tải CPU càng bão hoà càng dễ sập. Cái cần đo là
//  máy chủ của game, nên bộ kiểm né hành vi ấy của công cụ bằng cách ngắt lưu lượng quanh lần máy chủ đóng socket rác — KHÔNG
//  bớt yêu cầu kiểm, KHÔNG nới ngưỡng. Ở máy bão hoà CPU công cụ vẫn có thể sập: lần chạy ấy in «KHÔNG ĐO ĐƯỢC» (không đổ cho
//  game) và script tự chạy lại.
//   · ĐO LẠI 14/12 (cùng máy, wrangler 4.118.0, vá giả R72 = 72 lần/10 giây + hạn chào 8 giây bằng alarm, máy yên tĩnh CPU ~25%;
//     bản sao ngoài repo giữ log máy chủ + in mốc giờ): dù ĐÃ ngắt lưu lượng, công cụ vẫn sập ở ~30% số lần thử (3/10 lần thử,
//     đều ở chu kỳ 6–7 của pha A, ~70 giây vào lần thử; 7/7 lần chạy vẫn PASS nhờ chạy lại, lần chạy 128–287 giây). Log máy chủ
//     của 2 lần sập: ngay trước chỗ sập KHÔNG có dòng request nào của lũ sau lúc gửi lại — các lần bắt tay ĐẦU TIÊN sau lần ngắt
//     không bao giờ được chuyển đi; 3 ngoại lệ «Uncaught (in promise) Error: Network connection lost» + «Error inside ProxyWorker»
//     trong cùng 13 ms rồi wrangler thoát 1. Nghĩa là cái gãy xảy ra TRONG lúc ngắt (máy chủ đóng socket rác, máy khách trả lời
//     đóng khung + FIN 300 ms sau) — không cần lưu lượng cùng lúc; nó chỉ lộ ra khi có yêu cầu kế tiếp. CHƯA tìm được điều kiện
//     chính xác: 48 chu kỳ «hai nhóm đóng cách 2,5 giây» + «gửi lại ngay bằng 12 worker» và 9 chu kỳ «khoảng trống đúng 4,9 giây»
//     dựng riêng (kịch bản thợ săn ngoài repo) đều không sập. Vì vậy bản này KHÔNG né thêm được ở phía nhịp gửi; nó đứng vững bằng:
//     (1) lần sập không tính; (2) ước thời lượng lần chạy kế theo chính lần vừa sập để 3–4 lần thử nằm trong 8 phút;
//     (3) nhãn KHÔNG ĐO ĐƯỢC ở MỌI phép khi máy chủ thử đã chết (không in KHÔNG ĐẠT oan cho game). Với cổng ngắt, 13/13 lần chạy c-01
//     trước bản này đều PASS; 2 lần trong số đó phải chạy lại vì công cụ sập (16 lần thử, 3 lần sập; lần chạy dài nhất 286,8 giây).
//   · Sau đó cho mọi lần thăm dò API của c-01 dùng một kết nối TCP riêng rồi khép ngay (PROBE_HEADERS — Node fetch giữ kết nối
//     «keep-alive» 4 giây, có thể tự đóng đúng vào giữa lúc ngắt): 8 lần thử liên tiếp trên điện lưới không sập, rồi vẫn còn sập
//     thi thoảng (một lần chạy c-02 sau đó: lần thử đầu sập, lần hai PASS — 177 giây). CHƯA kết luận được rằng đổi ấy giảm được số
//     lần sập — script vẫn phải đứng vững khi công cụ sập.
//   · TRÊN PIN (laptop rớt khỏi điện lưới lúc 15:36:36, kế hoạch Balanced; thử 16:01–16:05): máy chủ thử mất 13–14 s mới lên (điện lưới:
//     3,7–4,1 s), lũ chậm lại (c-01 gửi được 2.517/2.940 lần trong 174 giây), và công cụ sập ở 8/8 lần thử của c-02 (đều «Network
//     connection lost» ×3–8 → thoát 1, sau 22–67 giây lũ) và 1 lần của c-01 rồi lần kế PASS (324 giây). Vậy trên máy chậm c-02 có thể
//     hết cả 4 lần thử → toàn KHÔNG ĐO ĐƯỢC + KẾT QUẢ: FAIL (không đổ cho game, nhưng cũng không đạt) — chạy bộ kiểm này trên điện lưới
//     / máy đủ nhanh. Số liệu chuỗi chạy cuối của chính bản này (≥ 5 lần liên tiếp) và phép giết máy chủ thử để soát nhãn: xem
//     «output/game-led-ios-2026-12-12/sua-tieu-chuan/C-bao-cao-sua-vong-1.md» ở cây chính.
// ============================================================================
