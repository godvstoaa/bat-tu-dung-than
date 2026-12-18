# Đạo Diễn Va Chạm — phản hồi vật lý khi đáp đất, rơi, đâm, ngã

Ngày 2026-11-25 → 26/11 · phiên «Cỏ giống thật + nhân vật Blender» (ZCode) · dòng §1 `WORK_RULES.md`.
Lời chê gốc: `FEEDBACK_LOG.md` mục 2026-11-25 («hiệu ứng vật lý khi va phải, nhảy vào, ngã vào, rơi từ trên cao xuống có gia tốc làm vỡ địa hình … tư duy rộng mở lên nào»).
Thiết kế gốc: `output/flora-char-2026-11-25/design/impact/impact-design.md` (kiểm kê hiện trạng, công thức theo chất nền, ngân sách, điểm móc).

## 1. Trước đây

Chỉ có MỘT hiệu ứng đáp đất cho mọi cú (`fx-juice.js › land()`): rơi 1 m hay 400 m đều 6 hạt bụi; đâm tường im lặng; đáp xuống nước vẫn bụi đất + tiếng thump đất; không có vết trên đất.

## 2. Đã làm (`src/game/impact/`, 13 module)

| Nhóm | File | Việc |
|---|---|---|
| Lõi | `impact.js`, `impact-core.js`, `impact-recipes.js` | quan sát viên nhìn mỗi bước vật lý của người chơi: đáp đất (độ cao rơi → cấp T0–T3 × chất nền 8 loại), trượt dốc, đâm (đi / nhảy / đâm trần), chạm đầu, vào nước, cất chân, dấu chân; công thức hạt bụi / mảnh vỡ / decal / âm thanh theo chất nền × cấp |
| Chất nền | `impact-surface.js` | nhận nền tại điểm chạm: cỏ, đất, cát, đá, đá lát, gỗ, tuyết, nước, nhân vật |
| Hình | `impact-fx.js`, `impact-fx-particle.js`, `impact-fx-debris.js`, `impact-fx-decal.js` | pool hạt bụi, pool mảnh vỡ (họ: dăm đá · cục đất · mảnh gỗ · lá), pool decal bám lưới địa hình thật (không z-fight, không nổi, không chìm) |
| Asset thủ tục | `impact-standin.js`, `impact-debris-mesh.js`, `impact-assets.js` | atlas decal vẽ bằng code (vết nứt đất, nứt đá lát, hố, vòng cỏ dập, xước, dấu chân, bụi), lưới mảnh vỡ có ≥ 3 biến thể; đường chuyển sang asset Blender khi có |
| Khác | `impact-audio.js`, `impact-poses.js` | âm thanh theo nền; thế phản ứng (nén trục Y) |

Điểm nối: `node scripts/impact-hooks.mjs --check` → «đủ móc» — 13 điểm: `fx-juice.js` (F1–F8: Đạo Diễn nhận cú đáp trước, lò xo camera có hướng, tạo pool, chạy mỗi khung, nhả khi dispose, đèn lồng giật khi có cú sập gần), `main.js` (M1–M3: quan sát viên trong `freeStep`, rung máy theo cấp, bỏ «hạ từ bay» nổ giữa không trung), `render3d.js` (R1), `audio.js` (A1). Công tắc: `?impact=off`.

## 3. Nghiệm thu (ảnh thật, GPU thật)

Ảnh: `output/flora-char-2026-11-25/impact/shots/desktop-1600x900-high/` (18 kịch bản), `impact/shots/phone-390x844-mid/` (7 kịch bản), `impact/shots-bump2/` (đâm tường gọi qua API), bảng soi `impact/review/s*.jpg`.
Script: `node scripts/impact-shots.mjs <url> --q=high [--mobile] [--only=…]`, `node scripts/impact-bump-shots.mjs <url> <thư mục>`.

| Tình huống | Kết quả nhìn thấy |
|---|---|
| Nhảy thường 1,2 m | 3–4 hạt bụi nhỏ, không để lại vết (đúng: T0) |
| Rơi 8 m trên đất / đá lát | vết nứt + hố nhỏ, ít mảnh |
| Rơi 30 m trên đất | hố tròn có viền sáng phía đón nắng, vết nứt tỏa sang cả đá lát cạnh đó, 16 cục đất văng lên rồi rơi, nhân vật ở thế tiếp đất |
| Rơi 30 m trên đá lát | vết nứt toả kẻ mảnh chạy qua nhiều tấm đá, mảnh đá văng |
| Đáp xuống nước | vòng sóng trắng lan + bọt + giọt bắn — không bụi đất, không vết |
| Đáp xuống tuyết / cát / gỗ / đá | hố lõm xanh xám / vành nứt nâu / xước / dăm đá |
| Đi đâm tường · nhảy đâm tường | thế chống tay (0,27 s sau cú), mảnh đá văng khỏi điểm chạm |
| Vết để lại | giữ 15 / 25 / 40 s theo cấp rồi mờ dần 3 s — đo: còn 2 vết ở giây 40, về 0 ở giây 45 |

Số đo (desktop, bậc high, trình duyệt không đầu):
- Cấp phát trong khung va chạm sau khi pool ấm: **0 byte / cú** (đo 100 cú; một lần đo thấy 41 byte/cú từ bộ sinh ngẫu nhiên).
- Thời gian khung 2,6 s sau cú rơi 30 m: p50 33,3 ms · p95 50 ms (đứng yên: p50 33,3 · p95 50); một khung 83 ms ở cú nặng đầu tiên.
- Đỉnh: 24 hạt bụi, 16 mảnh vỡ, ≤ 4 decal, ≤ 3 lệnh vẽ, ≤ 1 880 tam giác, ~5,9 MB GPU.

Test: `scripts/test-game-impact.mjs` 36/36 (tất định, pool không rò, ngưỡng theo độ cao, chất nền, hết hạn tái chế, dispose), `scripts/test-game-impact-hooks.mjs` 36/36.

## 4. Sửa sau khi nối vào game (phiên chính, 26/11 02:00–03:00)

- **Decal đen kịt:** ở mức nặng hai lớp decal nhân nhau (khe nứt + lớp «xém») cho hệ số ≈ 0,1–0,2; trên đất tối thành đen (pixel 10/5/2), trên đá lát thành vệt muội + 5 bầu dục đen. Bỏ lớp «xém» (một cú rơi không cháy), nới độ tối của lòng hố, tâm ô nứt đất, đốm vụn và mảng đá bong. Kết quả: đá lát tâm vết 14 → 80 (xám tối), chỉ còn vết nứt kẻ mảnh; đất có hố tròn với viền sáng, lòng hố tối (đọc là chiều sâu).
- **Đâm tường gần như vô hình:** công thức đâm chỉ cho 2–3 hạt nhỏ, xám trên tường xây xám. Tăng bụi ×3 (6–14 hạt) và mảnh vỡ (3–7 mảnh), bụi đá sáng hơn.
- **Test điểm nối** báo «móc M2 không khớp» vì so chuỗi nhiều dòng trong file CRLF — chuẩn hoá xuống dòng như dòng phía trên.
- Harness «tự bước vật lý» của script chụp chưa đưa được người chơi chạm tường (NPC đứng cạnh chặn) → ảnh đâm tường lấy bằng cách gọi thẳng `window.__impact.bump(...)`.

## 5. Asset Blender (26/11, agent «impact-blender» — báo cáo `output/flora-char-2026-11-25/impact-blender/REPORT.md`)

Decal (đất nứt, đá lát gãy, hố, dấu giày, xước, vòng cỏ dập) và 12 mảnh vỡ (dăm đá, cục đất, mảnh gỗ, lá — 16–56 tam giác/mảnh) dựng và nướng thật trong Blender 5.2.4 (Cycles), gộp một GLB. Engine tự nạp khi có file (`src/game/impact/impact-assets.js › tryUpgradeAssets`), thiếu file thì chạy bản thủ tục như cũ.

| File | Byte |
|---|---|
| `public/models/impact-debris.glb` (atlas WebP 1024² = 124 KB) | 0 → 164 948 |
| `public/models/impact-debris.k2.glb` (iPhone, KTX2) | 0 → 475 460 |
| `src/game/impact/impact-assets.js` | 5 839 → 9 946 |

Đo trong game (so với bản thủ tục): lệnh vẽ của Đạo Diễn lúc đỉnh 3 → 3; chương trình shader 272 → 271; khung 2,6 s sau cú rơi 30 m p50/p95 16,7/33,4 → 16,7/33,4 ms; bộ nhớ GPU 5,61 → 5,62 MB; tam giác đỉnh cú đất 30 m 756 → 1 396, đá lát 1 616 → 1 328 (dưới 2 000). Test: `test-game-impact.mjs` 40/40 (thêm 4 cho đường nạp asset), `test-game-impact-hooks.mjs` 36/36; thiếu file → không gửi yêu cầu GLB, 0 lỗi. ảnh `impact-blender/compare-final/cmp-*.png` (trái thủ tục | phải Blender) — phiên chính tự xem `cmp-d-stone-30m-f4.png`: vết nứt từ nét mực đen thành đường gãy góc có mảnh vụn.

Quyết định: giữ bản `.k2` 464 KB cho iPhone (chỉ iOS mới tải); KHÔNG đầu tư chế độ albedo (phải đo màu 7 nền) ở đợt này; `scripts/blender/gen_impact_decals.py` (bản dở 135 KB của agent cũ) để nguyên, không dùng — thay bằng `gen_impact_fields.py` + `gen_impact_assets.py`.

Bẫi đã gặp: script chụp in đè hai lớp decal ở các kịch bản đo thời gian thật (làm vết tối gấp đôi) — đã sửa trong `scripts/impact-shots.mjs`.

## 6. Chưa đạt / chưa làm (cập nhật 27/11 01:30)

- **Thế người** (rơi / gập gối / kiễu chống tay / chống tường / ô đầu — `impact-poses.js`, móc R1 ở `render3d.js`): **đã có và đã chụp kiểm 27/11** (`node scripts/impact-shots.mjs <url> --only=p --q=mid --out=output/flora-char-2026-11-25/impact/poses --tag=pose`; ảnh `impact/poses/sheet-land8-v1.jpg`, `sheet-land30-v1.jpg`, `sheet-air12-v1.jpg`). Rơi 8 m: gập gối sâu ở 17–50 ms, đứng dậy trong ~0,4 s rồi về thế thường; rơi 30 m: kiễu sâu, tay chống, ~0,6 s; giữa không: hai tay giơ lên đập. Dòng «chưa có animation thế rơi» viết ở đây trước ngày 27/11 là cũ. **Chưa có ảnh:** thế ô đầu khi đụng trần (chưa tìm được chỗ trần thấp để chụp trong game).
- Bản iPhone (`.k2`) đã đóng nhưng chưa chạy thử ở chế độ iOS hay máy thật.
- Dấu chân mới soi bằng 4 dấu đặt thủ công; vòng cỏ dập trên nền cỏ còn nhẹ.
- Bụi đâm tường vẫn nhạt (xám trên nền xám); chưa đo cảm giác rung máy bằng tay người.
- Chưa nghe được âm thanh trong trình duyệt không đầu — móc âm thanh chỉ có test Node.
- Đo thời gian khung trên điện thoại thật chưa làm; p95 trong trình duyệt không đầu bị khoá nhịp nên không nhạy.
- Chưa deploy, chưa commit.
