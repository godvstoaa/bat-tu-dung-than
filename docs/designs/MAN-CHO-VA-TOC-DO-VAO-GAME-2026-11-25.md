# Màn chờ + tốc độ vào game — thiết kế & nhật ký nghiệm thu

Ngày 2026-11-25 · phiên «Cỏ giống thật + nhân vật Blender» (ZCode), phiên chính tự làm · dòng §1 `WORK_RULES.md`.
Lời chê gốc: `FEEDBACK_LOG.md` mục 2026-11-25 («load game vẫn lâu đợi chờ không có vui, màn loading cũng quá cứng nhắc và xấu»).
Bằng chứng: `output/flora-char-2026-11-25/loading/` (số đo `base-*.json`, `ab4-*.json`; profile `profile*.cpuprofile`; ảnh `shots/`).

## 1. Chẩn đoán (đo thật)

Bản nền = bản build production tương đương dựng ra thư mục tạm, máy này (RTX 4070), cache trống.

| | Desktop | Điện thoại mô phỏng (CPU chậm 4×, LTE) |
|---|---|---|
| Chờ sau khi bấm «Bước qua cổng» | **15,3 s** (14,8–18,1) | **80 s** (78–93) |
| Luồng chính bị chặn (tổng) | 9–11 s | 60–78 s |
| Cú chặn dài nhất | 3,2 s | 27–29 s |
| Tải trước khi mở màn | 45,4 MB / 206 yêu cầu | 30–47 MB |
| Chương trình shader lúc mở màn | 261 | 261 |

Màn nạp cũ: một ô đặc `#14111c` + một dòng chữ vàng, không chuyển động, không biết còn bao lâu. Trong lúc luồng chính bị chặn 3–29 s một cú, không animation nào chạy được — đó là lý do màn chờ «cứng».

Profile CPU (`scripts/loading-profile.mjs`, phân tích `loading-tasks.mjs`, `loading-window.mjs`): thời gian không nằm ở một chỗ mà rải ra:

| Nhóm việc | Nơi |
|---|---|
| Kiểm tra liên kết ~260 chương trình shader lúc dùng lần đầu (`onFirstUse`) | cuối màn nạp; ~15 s trên mobile |
| Dựng cảnh `create3D`: đăng ký va chạm (`addSolidOBB`…), nhà phố, | đầu màn nạp; 25–36 s trên mobile |
| `landmarks.place` + bộ dựng kiến trúc Trung Hoa biến hình học GLB bằng `applyMatrix4` từng đỉnh | «trồng rừng», «địa hình quanh bạn», «Sơn Môn» |
| Phân tích / đánh giá module (`(program)`) | 9–33 s trên mobile |
| Các khung nháp lúc «chuẩn bị ánh sáng» | cuối màn nạp |

Đã loại bỏ một giả thuyết sai: `mergeGeometries` KHÔNG phải thủ phạm — three r170 đã chép khối mảng ở `mergeAttributes` (bản gộp nhanh có viết, test cho thấy chỉ nhanh ở phần index → đã xoá, không nối vào game).

## 2. Đã làm

| # | Việc | File | Vì sao |
|---|---|---|---|
| 1 | Màn chờ «La bàn Bát Quái»: 8 quẻ quay, âm dương quay ngược, 8 nấc tiến trình sáng theo chữ của `#hq-loading`, lời nhẫn thay đổi, đếm `n / 8` | `src/game/loading/index.js`, `loading.css`; gắn ở `mount.js` | Chỉ dùng `transform` / `opacity` (lớp compositor) nên vẫn chạy khi luồng chính bị chặn. `#hq-loading` vẫn là nguồn sự thật: game tự ghi chữ, tự ẩn; có nút trong đó (lỗi 3D, thử lại) thì màn mới tự né ra. |
| 2 | Chặn cú bấm «bước qua cổng» đúng 2 khung hình rồi phát lại | `loading/index.js` | Kịp VẼ màn chờ trước khi `create3D` chặn luồng chính (không thì màn trống tới hết cú đầu). |
| 3 | Tải trước nhóm mô-đun 3D lúc người chơi còn ở cổng | `mount.js` | Trước đây bấm mới bắt đầu tải + phân tích 1,5 MB. |
| 4 | Mở màn sớm cho điện thoại / máy yếu: xong địa hình + Sơn Môn + va chạm là vào; bỏ biên dịch sẵn shader, đẩy texture, vẽ nháp; công trình mốc chỉ dựng trước trong 170 m | `render3d.js` (`earlyReveal`, `ready()`), `main.js` (bỏ lượt hâm nóng, trần 20 s) | Phần đánh bóng trước màn là phần dài nhất trên CPU chậm. Desktop giữ nguyên luồng cũ («vào là mượt»). |
| 5 | Biến đổi đỉnh theo khối: vá `applyMatrix4` / `applyNormalMatrix` / `transformDirection` của `THREE.BufferAttribute` thành tính thẳng trên mảng | `src/game/fast-geometry.js` (import đầu tiên của `mount.js`), test `scripts/test-game-fast-geometry.mjs` | Hàm gốc đọc từng toạ độ qua 3 lời gọi mỗi đỉnh. Bản mới khớp **từng giá trị** với hàm gốc (10/10 test), nhanh 3–6×; profile mobile: đường này 16,5 s → 7,9 s. |
| 6 | Bitset va chạm bỏ cấp phát mảng mỗi ô | `obstacles.js` | Đăng ký va chạm gọi hàng triệu lần lúc vào game; kết quả bit y hệt (`test-game-motion` 15/15). |

Công tắc an toàn: `?loadfx=off` hoặc `localStorage.huyenquan:loadfx = 'off'` tắt màn chờ mới (màn cũ trở lại nguyên vẹn).

## 3. Kết quả đo (xen kẽ cũ – mới trên cùng máy đang ồn, cả hai bản đều production)

| | Bản cũ (5308) | Bản mới (5312) | Khác biệt |
|---|---|---|---|
| Desktop — chờ sau bấm (trung vị 6 lượt) | 19,9 s | 16,7 s | **−16 %** |
| Desktop — cú chặn dài nhất (trung vị) | 4,33 s | 3,32 s | **−23 %** |
| Mobile — chờ sau bấm (2 lượt) | 94,6 · 121,2 s | 85,6 · 96,6 s | ≈ −16 % |
| Mobile — cú chặn dài nhất | 29,0 · 46,1 s | 24,4 · 26,1 s | ≈ −33 % |
| Tải trước khi mở màn | 45,3 MB / 205–206 yêu cầu | 45,3 MB / 205–206 yêu cầu | không đổi (không mất asset) |

Số tuyệt đối cao hơn bản nền vì máy đang bị các tiến trình khác chiếm 50–70 % CPU; chỉ phần **khác biệt tương đối** là đáng tin.

Màn chờ mới: 0 lỗi trang, đủ 8 nấc, tự ẩn đúng lúc vào game — ảnh `loading/shots/{desktop,mobile}-{0-gate,1-loading,2-loading,3-ingame}.png`.

## 4. Chưa đạt / chưa làm

- **Chưa đạt mục tiêu** desktop ≤ 6 s, điện thoại ≤ 25 s (đặt ở đầu việc). Mới giảm ~16 %.
- Chưa làm: tái cấu trúc `create3D` (25–36 s trên mobile — đăng ký va chạm + dựng nhà phố chạy một khối đồng bộ); giảm số chương trình shader (261); đổi 6 ảnh `.imp.png` (3,2 MB) sang WebP; hoãn `sky_palace.glb` 2,6 MB (LOD đo khoảng cách 2D dù đảo ở cao 460 m — sửa ở `assets.js`, file của dòng iOS); nền trống trước cổng (2 dòng ở `game.html`); bản đồ tài nguyên riêng cho điện thoại (muốn tới 10 MB).
- Chưa đo trên điện thoại thật; chưa đo thời gian vào game sau khi máy hết tải.
- Bản đo là build từ cây nguồn đang có việc dở của các đợt khác (theo §5.2 `WORK_RULES.md`) — chỉ để so sánh, không phải bản deploy.

## 5. Đợt 2 (26/11) — vùng thành dựng theo giai đoạn

Báo cáo đầy đủ + số liệu thô: `output/flora-char-2026-11-25/loading/REPORT-2026-11-27.md`, `output/flora-char-2026-11-25/load2/`.

### 5.1 Chẩn đoán lại (profile bản nền 26/11)

Profile bản nền mới (máy đang bị chiếm 60–70 % CPU): desktop chờ 23–29 s, trong đó vùng thành ≈ 4–5 s (`cityHouses` 2,6 s · tường Ngoại Thành 1,5 s), biên dịch cả cảnh 2,4–3,1 s, vẽ nháp 1,4 s, 10 khung + hâm nóng lại 2,3 s; **~8 s một lượt là luồng chính đang rảnh** (chờ Worker / GLB). Điện thoại (CPU chậm 4×) một lượt 96–135 s: create3D một khối 17–29 s; vùng thành 25–26 s; rồi **khung đầu 24 s = shader dùng lần đầu** (nằm trong màn chờ); 40–48 MB ở 9 Mbps là trần mạng (~36–43 s chỉ riêng tải).

### 5.2 Đã làm (mặc định BẬT trên máy tính, TẮT trên máy cảm ứng — công tắc ở cuối 5.3)

| # | Việc | File |
|---|---|---|
| 1 | **Vùng thành theo giai đoạn**: trước màn chỉ 480 nhà phố gần chỗ xuất hiện nhất + 3 ô đồ phố + biển nhà; tường Ngoại Thành, 8 cổng, ~17.000 nhà còn lại (gần → xa), đồ phố ven vành dựng tiếp sau màn, mỗi khung một khối ≤ một nửa thời gian rảnh thật (tối đa 7 ms máy tính / 10 ms máy cảm ứng; máy không rảnh tối thiểu 40 ms/s). Không bỏ vật, không đổi bậc; xong hết thì bộ đệm / cảnh y hệt. Va chạm nhà xa: đủ trước khi chạm tới (nhà «dở» không có; người chơi rời chỗ xuất hiện ≥ 150 m và còn < 400 m tới vùng chưa dựng → dựng nốt ngay; mọi lối dịch chuyển qua `prefetchAt` → chốt ngay). | mới `src/game/loading/staged.js`; `cityblocks3d.js` (`cityHouses({spawn, near})`, `buildRange`, `rest`, `fill()` ở `farInstances` / `instancedSet`, `outerWall` async có điểm nhường); `landmarks.js` (vùng thành, `CITY_NEAR = 480`, `DRESS_NEAR = 3`, đo `load:hs-near`…); `render3d.js` (`frame()` gọi `stagedTick`, `prefetchAt` chốt); `main.js` (`stagedReveal()` trước khi màn mờ) |
| 2 | **Lượt hâm nóng shader thứ hai** (`warmScene` sau 10 khung) chỉ đi qua vật chưa biên dịch / vừa đổi; có chữ ký cảnh (đèn / bóng / sương / môi trường) — đổi là biên dịch lại cả cảnh. Trước đây mỗi vật đã biên dịch vẫn tốn ~1 ms → 2–3 s trên máy tính. | `render3d.js` (`compileLike(…, freshOnly)`, `depthProxies(list)`) |
| 3 | Công cụ đo: so sánh xen kẽ N bản, khung p95 sau màn, đặt tên hàm rút gọn trong profile, ảnh 1/3/10 s; sửa 2 lỗi script (`loading-profile` bỏ qua tiền tố trần, `loading-window` sai đơn vị). | `scripts/loading-{ab,frames,name,shots3}.mjs` (mới), `loading-{shot,profile,window}.mjs`, test `scripts/test-game-load-stage.mjs` 5/5 |

### 5.3 Kết quả (build production tương đương, xen kẽ cũ – mới 3 vòng, cùng máy đang ồn)

| | Bản nền | Bản mới | Khác biệt |
|---|---|---|---|
| Desktop — chờ sau khi bấm | 23,5 s [23,2 · 23,8 · 23,5] | 21,5 s [21,2 · 21,5 · 22,8] | **−8,6 %** (lượt khác −9,8 %, −16,0 %) |
| Desktop — luồng chính bận / cú chặn dài nhất | 15,3 s / 4,40 s | 12,3 s / 2,20 s | **−19,5 % / −50 %** |
| Điện thoại mô phỏng — chờ sau khi bấm, **khi bật tay** `?loadstage=on` (mã cuối) | 142,2 s [161,5 · 110,5 · 142,2] | 108,9 s [108,9 · 104,7 · 141,2] | **−23,4 %** (từng vòng −32,6 · −5,2 · −0,7 — máy ồn rất mạnh; lượt trước −12,7 %). **Mặc định trên điện thoại là TẮT** → không đổi so với nền |
| Điện thoại — luồng chính bận / cú chặn dài nhất (khi bật tay) | 127,6 s / 40,3 s | 95,5 s / 30,1 s | −25 % / −25 % |
| Byte tải trước khi mở màn (desktop) | 53,9 MB / 213 yêu cầu | 53,8 MB / 208 yêu cầu | ≈ 0 |
| Khung 10 s sau màn (desktop, 5 vòng xen kẽ) | p95 66,7 ms · tối đa 683 ms | p95 66,7 ms · tối đa 200 ms (không khung > 250 ms) | không tệ hơn |

Ảnh: `load2/shots/{base,new}-desktop-{1s,3s,10s}.png`, `{base,new}-mobile-{1s,3s,10s}.png` (390×844) — cảnh trước mắt y hệt, không màn trống, không nhà bật lên trước mặt; `city-base.png` ↔ `city-new.png` (nhìn ra thành phố sau khi dựng xong) — như nhau. `?loadstage=off` cho cùng số hình / chương trình với bản nền (2156 hình · 265 chương trình). 0 lỗi trang trong mọi lượt. Phần xa dựng xong sau +8…10 s trên máy tính.

**Công tắc** (tham số URL, `src/game/loading/staged.js`): mặc định BẬT trên máy tính, **TẮT trên máy cảm ứng** — trên điện thoại mô phỏng 10 s sau màn không đo được là không tệ hơn nền (2 lượt rất ồn: p50 233 → 300 / 500 → 583 ms; p95 650 → 567 / 733 → 1317 ms) vì «dựng tiếp» còn phần không cắt nhỏ được (nạp + giải mã GLB nhà, hâm nóng, cổng thành) dồn vào lúc vừa vào game. `?loadstage=on` bật thử trên điện thoại; `?loadstage=off` tắt hoàn toàn; `?loadstage=early` = bật + máy tính mở màn sớm (không đạt). Việc 2 (hâm nóng lượt hai) không có công tắc riêng.

### 5.4 Thử — sai — sửa

- Lượt hai bỏ qua vật đã biên dịch ngay cả trong lượt đầu → ~260 chương trình biên dịch đồng bộ ở khung nháp, **một cú 7,3 s** (desktop 22 → 29 s). Sửa: chỉ áp cho lượt hai và chỉ khi chữ ký cảnh không đổi.
- Điều kiện «dựng nốt khi tới gần vùng chưa dựng» thiếu «đã rời chỗ xuất hiện» → chốt ngay lúc mở màn, 17.000 nhà một khối 9–13 s trước khi màn kịp mờ (điện thoại 99 → 102,5 s). Vá xong mới có số ở 5.3.
- Ngân sách khối cố định 7 ms mỗi khung → p95 66,7 → 83,4 ms. Sửa: ngân sách theo thời gian rảnh thật + tích lũy tối thiểu.
- **«Máy tính mở màn sớm như điện thoại» (`?loadstage=early`) KHÔNG đạt, mặc định tắt**: chờ 25,5 → 41,7 s, cú chặn dài nhất 4,5 → **29,1 s** (bỏ `compileAsync` trước màn thì ~260 chương trình liên kết đồng bộ ở lần vẽ đầu). Trên máy tính bắt buộc biên dịch trước màn.
- Hoãn `init:mansions` (0,43 s / 4,4 s điện thoại): không làm — một khối đồng bộ không có điểm nhường, dời sau màn là đứng hình đúng lúc vào game.

### 5.5 Sự cố

Tôi đã **đè** `output/flora-char-2026-11-25/loading/profile.cpuprofile` + `profile.txt` (profile desktop 25/11 của đợt 1, không nằm trong git — không khôi phục được): gọi `loading-profile.mjs` bằng tiền tố trần, script bỏ qua tham số và ghi về đường dẫn mặc định. Đã sửa script (nhận tiền tố trần, từ chối ghi đè trừ `FORCE=1`). Số đợt 1 trong file này vẫn đúng như đã ghi.

### 5.6 Chưa đạt / chưa làm

- **Chưa đạt** ≤ 6 s desktop (còn 21,5 s) và ≤ 25 s điện thoại (mặc định không đổi so với đợt 1; bật tay `?loadstage=on` còn ~109 s). Còn lại: desktop ~8 s luồng chính rảnh chờ Worker / GLB + ~6,5 s vùng gần (Hậu Sơn 2 s một khối không cắt nhỏ được) + ~4,3 s biên dịch / vẽ nháp; điện thoại create3D 17–29 s một khối, tải 40–48 MB, **khung đầu 24 s shader**.
- Bước kế cần việc riêng: (0) điện thoại: cắt nhỏ phần không nhường được của «dựng tiếp» (GLB nhà mẫu xuống Worker hoặc nhường trước + sau mỗi mẫu, hâm nóng từng mẫu, cổng thành từng cổng) rồi đo lại p95 trên máy thật trước khi bật mặc định; (1) điện thoại «shader gần trước» — khung đầu chỉ vẽ vật trong ~150 m, phần xa bật lên sau khi `compileAsync` xong từng nhóm (ước −12…−15 s, không sinh khung 29 s); (2) bản tài sản điện thoại ≤ 10 MB; (3) điểm nhường trong `roads.js` (`roadField` 3,8 s) và `mansions.js` (4,4 s).
- **Việc ở file không thuộc phạm vi này** (đề xuất có trong báo cáo): `assets.js:214/338/353` — khoảng cách bậc lười tính cả độ cao để `sky_palace.glb` (2,7 MB) không nạp trước màn — **CHƯA nối** (file thuộc dòng iOS, đã ghi §3 `WORK_RULES.md`); `tienphu/bigtrees.js` — `.imp.png` → `.imp.webp` (21 file, 10,7 MB → 0,87 MB) — **ĐÃ nối 27/11 01:35 bởi phiên chính** (thiếu / lỗi WebP → PNG như cũ; iPhone vẫn dùng `.imp.ktx2`). Kiểm: kênh trong suốt của WebP giống hệt PNG (lệch 0 ở mọi điểm), màu lệch trung bình 1,3/255 (`round2/imp-compare-lib_tp_sakura.png`); trong game ở 3 tiên phủ có 15 yêu cầu `.imp.webp` (695 KB), 0 lỗi, không yêu cầu PNG nào (`engine/tools/imp-check.mjs`).
