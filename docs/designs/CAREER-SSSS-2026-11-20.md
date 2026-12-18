---
name: CAREER-SSSS-2026-11-21-FINAL

description: Trạng thái cổng phần mềm Chân Nghề SSSS sau phiên acceptance 21–22/11/2026 — build/test/browser evidence thật và 3 bằng chứng native còn mở.
metadata:
  type: project
---
# Chân Nghề — cổng phần mềm SSSS (cập nhật 22/11/2026)

## Tóm tắt quyết định

**Cổng phần mềm PASS; SSSS tổng thể vẫn OPEN, không đóng dấu.** Logic/code/build/test đạt: career **380/380 (10 suites)** và **9/9** kiểm tra CSS hẹp, cả hai chạy lại sau compat patch. Browser thật trên bundle production isolate đã chứng minh: raycast đạo cụ (B-01, có provenance build trước compat), hoàn thành Q13 hai lượt (mixed 32→59 và keyboard thuần 60→80, `assisted=false`, 14/16 beats), khôi phục lỗi quota inject đúng 1 lần, result modal và evidence panel fresh PASS ở desktop + 360/375/390. Ba bằng chứng native còn thiếu nên overall OPEN: reduced-motion native, focus-visible foreground, quota tự nhiên. Không commit, không deploy.

## Phạm vi và môi trường acceptance

- Artifact directory: `output/career-ssss-2026-11-21` (giữ nguyên, không rename). Origin acceptance isolate: `http://127.0.0.1:5201/game.html`, bundle production trong IAB. Chi tiết profile/backend xem [RUNTIME.json](../../output/career-ssss-2026-11-21/RUNTIME.json).
- Origin cũ **5196 là lịch sử phiên 21/11** (bundle `game-YD83TrrR.js`): không bị đụng trong phiên này; **không lẫn** với build isolate 5201 đang là acceptance hiện hành.
- Render nền trong IAB dùng timer/requestAnimationFrame shim áp runtime (không sửa source). Shim này chỉ phục vụ QA: **không có claim FPS/performance nào từ nó**.
- Production không có DEV hook: `__hq` undefined. Prop viewer local `qa/prop-view.html` chỉ gắn `__propQA` khi chạy Vite DEV — **không phải backdoor production**.
- Full game DEV tại 5202 không boot được world dùng được; chỉ viewer isolate dùng được. Auth proxy 8788 không khả dụng. Đừng claim "đã sửa full game DEV".
- `dist/` có thể đã bị selftest build nội bộ ghi đè trước đó — không phải bundle acceptance; chỉ build isolate trong `output/career-ssss-2026-11-21/build` là bằng chứng.
- Không commit/deploy. Workspace còn nhiều thay đổi cũ không liên quan có từ trước phiên này (đọc qua `git status`, không đụng tới).

## Code & test

- Catalog: 13 quests / 30 routes / 30 outcomes; CONTENT_VERSION 1; fingerprint Q01–Q10 `5ef2e5b61c99e577a6945dbf717ae3afa8050af6acdaad3543e4c5fbedbdf421`.
- Career: **PASS 380/380, 10 suites** — core 71, store 29, integration 12, locations 20, finale 11, world 91, expansion 35, practice 53, chapter 24, controller 34. Log [qa/career-compat.log](../../output/career-ssss-2026-11-21/qa/career-compat.log).
- CSS hẹp: **9/9** — [qa/css-compat.log](../../output/career-ssss-2026-11-21/qa/css-compat.log).
- Career 380 + CSS 9 được **chạy lại sau compat patch** (389 kiểm tra trong 2 log này).
- Các đợt rộng hơn chạy **trước** compat patch, báo 0 fail, **không chạy lại sau patch**: recovery **122** (đối chiếu log: 112 dòng ✓ + 10 test Node test runner ✔, summary `tests 10/pass 10/fail 0` tại recovery.log L118–131), game 341, selftest **5057 dòng chứa dấu thành công** (selftest đếm dòng marker, không phải tổng assertion in ra) — [qa/recovery.log](../../output/career-ssss-2026-11-21/qa/recovery.log), [qa/game.log](../../output/career-ssss-2026-11-21/qa/game.log), [qa/selftest.log](../../output/career-ssss-2026-11-21/qa/selftest.log).
- CSS 9 đã nằm sẵn trong recovery 122 nên **không cộng đôi**: 5900 là tổng marker kiểm tra gộp theo RUNTIME, **không phải** bộ assertion duy nhất, cũng không tự thân là bằng chứng SSSS chính xác.

## Build cuối (isolate 5201)

- Vite 7.3.5, `vite build --outDir output/career-ssss-2026-11-21/build --base=/`, PASS (built in 47.13s theo tool). Log [qa/build-compat.log](../../output/career-ssss-2026-11-21/qa/build-compat.log).
- 4 hash bundle (đã đối chiếu khớp manifest; xem danh mục bằng chứng bên dưới):
  - `assets/game-CR_j-1DU.js` = `ba65e9090fd91f14bc1aacd9a097adc118fabea9dc79c8ef3c2c16365319bbcf`
  - `assets/controller-DMFLSMeG.js` = `914a956cabf79d281c448ed149977e7366bd9281ad009fd44be9b5654275466a`
  - `assets/controller-CNJbjL8N.css` = `859d3314e1736f1bd1e3d4c92457046cd855a2a056a661ab48da630ebb2f0ace`
  - `assets/game-IpsqcZtR.css` = `e9e39d7ce34bfb1c7ed32b19c21a5732f83688d20dddb4528ff813a0bb4e8a46`
- Sau build không có thay đổi source trong phiên acceptance này; file mới chỉ là QA artifacts và báo cáo này.

## Chạy browser thật (bằng chứng chính)

Prerequisite chung là **shared fixture-derived**: fixture reducer `q13-a-start` sinh sẵn Q11/Q12 hoàn thành — **không phải bằng chứng chơi Q11/Q12 trên browser**. Lượt mixed nạp fixture ở rev 32; lượt keyboard **không inject fixture mới**, mở lại từ checkpoint rev 59 đã lưu và thao tác UI replay đầu tiên đưa rev lên 60. Từ đó trở đi mọi thao tác Q13 là qua UI browser thật.

### Lượt mixed (rev 32 → 59)

- Route a, `assisted=false`, 14/16 beats, plan `[q13a-back-path, q13a-turn-board, q13a-front-left]`; reload giữa chừng (rev 39) giữ đúng checkpoint; sau hoàn thành `active=null`.
- Reload sau hoàn thành giữ **đúng byte** checkpoint rev 59 — [qa/checkpoint-completed-59.json](../../output/career-ssss-2026-11-21/qa/checkpoint-completed-59.json); SHA-256 UTF-8 lưu trữ `f1791ebc8529af2e83cb8db2ffe76bab2c51501b4cd7a15e7df17437eb29040d`.
- Trace có cấu trúc: [qa/browser-trace-final.json](../../output/career-ssss-2026-11-21/qa/browser-trace-final.json) — gồm reload final-build rev 39, chuỗi 5 cảnh keyboard rev 40–44, preview canonical rev 45–47 và alternate rev 48–50, **bản layout invalid bị từ chối ở rev 51 (visibility 6 < 7 minimum, selection giữ nguyên — không phải plan thứ hai được chấp nhận)**, hiệu chỉnh + confirm rev 52–53, diễn rev 54–56, diễn chính rev 57–59, reload giữ đúng byte với `devHook` undefined.

### Lượt keyboard thuần (rev 60 → 80)

- Hoàn thành 6 bước Q13 route a sau khi chọn route bằng UI: 14/16 beats, `assisted=false`, `active=null`, plan `[q13a-front-left, q13a-side-path, q13a-cloth-labels]`; checkpoint [qa/checkpoint-final-80.json](../../output/career-ssss-2026-11-21/qa/checkpoint-final-80.json), SHA-256 `a5f4f7a13aa8cdbf40e2161aa8679b1337990afdd0edcf68e6a3b33f2c005e48`.
- **133 keydown trusted, 0 untrusted, 0 pointerdown.** Export raw 146 events (133 key + 13 checkpoint) — [qa/keyboard-run-raw.json](../../output/career-ssss-2026-11-21/qa/keyboard-run-raw.json). Quy ước hash cho file này có HAI giá trị, khác nhau là đúng: `62e2c8137e336f10b68398adb103551a773533421632a8eb0e0e9644f9484a19` là SHA-256 UTF-8 của chuỗi browser trừ duy nhất LF cuối (khối `browserExports` trong manifest, khớp browser storage); `cb346e4e01e4eda714ff37e431acdf7ee3c8417858f22899c9093db1e06ff2eb` là SHA-256 toàn bộ byte file (17.641 bytes) theo `files[]` trong manifest.
- Method: tới từng target bằng Tab trusted rồi `locator.press(Enter)` trên phần tử đang active; **không dùng JS/page focus, không pointer** ở các bước nhiệm vụ. CUA Enter đầu tiên sinh keydown trusted nhưng **không ghi nhận activation native của nút khi trang chạy nền**; các activation sau dùng press. Nút jump do game focus theo thiết kế (không tính là bằng chứng focus ring).
- Quan sát: Tab wrap tới–lùi trong dialog; wrap ngược ở result; jump-to-choice hoạt động; ở 390 jump focus target nằm trọn viewport (x 33.14, y 504.46, w 313.71, h 93.74, trong dialog).
- Giới hạn: `document.hasFocus()` = false trong IAB nền → **focus ring foreground chưa xác minh bằng mắt**; đây là hoàn thành 6 bước Q13, không phải keyboard test toàn game hay của Q11/Q12.

### B-01 — raycast đạo cụ 3D (PASS trong phạm vi, có provenance)

- Được chứng minh trên **`game-B5ZiLWo7.js` trước compat patch cuối** — trace [qa/browser-trace-precompat.json](../../output/career-ssss-2026-11-21/qa/browser-trace-precompat.json), pointer down/up trusted trên canvas.
- Quan sát: canvas đèn (298,227) rev 34→35 tắt, 35→36 bật; canvas bục (462,423) là **đạo cụ tương tác chọn được** nhưng suy đoán `q13a-small-stage-guess` bị **từ chối** với toast, rev giữ 36 (không gọi là decor); canvas khách (48,355) rev 36→37 thêm `q13a-rear-view`; thẻ chuyện đánh số (395,305) và biển decor (460,473) mới là **decor inert**, rev giữ 37; canvas bàn (683,332) trượt tài liệu → **không tính là bằng chứng raycast tài liệu**; tài liệu chọn qua panel Enter → rev 38, confirm → rev 39.
- Provenance: compat patch cuối chỉ đổi nhãn/comment/hành vi cuộn `ui.js` và fallback vh trong CSS; **đường picking renderer, controller, props, store không đổi** ở build final `game-CR_j-1DU.js`. Tuy vậy **không có rerun raycast trực tiếp trên build final**.
- Phạm vi: 2 target canvas hợp lệ khác nhau + 1 lần từ chối suy đoán + decor inert; không phải mọi đạo cụ đều được raycast; nhập tài liệu qua panel không phải raycast.

### B-02 — bàn phím + responsive + reduced motion (PARTIAL)

- PASS: board/evidence/result trên final build ở 360×800, 375×812, 390×844 — không tràn ngang, control tương tác ≥44px, audit ảnh không P0/P1 ([screenshots](../../output/career-ssss-2026-11-21/screenshots/board-390.png), [result-390](../../output/career-ssss-2026-11-21/screenshots/result-390.png), [evidence-390](../../output/career-ssss-2026-11-21/screenshots/evidence-390.png)); 6 bước Q13 bằng keyboard thuần như trên.
- Còn thiếu: reduced-motion **native** (môi trường đọc `prefers-reduced-motion` = false; CSS rules có load nhưng chưa chứng minh runtime native; engine không advertise khả năng emulate → "NOT VERIFIED"); focus-visible **foreground** (chưa có bằng chứng mắt; viền vàng trên thẻ chọn là **selected state, không phải focus ring** — claim cũ về focus ring đã bị auditor rút).

### B-03 — quota failure/recovery/reload (PARTIAL)

- PASS (fault inject): `Storage.prototype.setItem` bị ném QuotaExceededError **chỉ với career key QA**, fail đúng 1 lần, rev 33 không đổi byte, dialog "Lưu nhiệm vụ nghề" xuất hiện; khôi phục native writer trước khi Retry; tăng đúng **1 revision 33→34**, lưu lựa chọn `q13a-light-sockets`, nút Retry biến mất. Ảnh [recovery-injected.png](../../output/career-ssss-2026-11-21/screenshots/recovery-injected.png). Reload giữ đúng byte rev 59 (mục lượt mixed).
- Probe native: 10.485.760 ký tự được chấp nhận với 0 quota exception. Sau đó browser tool lỗi nội bộ trước khi vòng tìm giới hạn kết thúc → quan sát thấy **33.553.728 ký tự filler** trong storage; filler đã được dọn sạch. Sự kiện này **không phải bằng chứng cạn quota**. Quota tự nhiên **chưa xảy ra** → không được gọi natural quota PASS.

### B-04 — phân biệt đạo cụ chương (PASS trong phạm vi viewer/fixtures)

- Viewer isolate [qa/prop-view.html](../../output/career-ssss-2026-11-21/qa/prop-view.html) trên 5202 import **source production qua Vite DEV**, dùng mesh `buildCareerWorkbench` + `projectProgress` thật, không ghi localStorage/controller. **Không phải playthrough full-game, không phải chạy bundle final.**
- Pin/slat: Q12 (joinery, route a/b) và Q13 (stage repair pin/slat) mỗi cặp khác biệt rõ bằng mắt — audit PASS ([joinery pin](../../output/career-ssss-2026-11-21/screenshots/joinery-repair-pin.png) / [slat](../../output/career-ssss-2026-11-21/screenshots/joinery-repair-slat.png); [stage pin](../../output/career-ssss-2026-11-21/screenshots/stage-repair-pin.png) / [slat](../../output/career-ssss-2026-11-21/screenshots/stage-repair-slat.png)). Ghi chú P2: slat dài nhìn yếu từ camera stage box; nhãn hộp bị che một phần.
- Stage plans Q13 route a: replay `chooseAction` thật in-memory tới `q13a-perform` tại cùng checkpoint trước-result; **cue khác nhau thấy được ở cùng camera whole-stage (PASS)** ([plan canonical](../../output/career-ssss-2026-11-21/screenshots/stage-plan-canonical.png) / [alternative](../../output/career-ssss-2026-11-21/screenshots/stage-plan-alternative.png)).
- Lane: closeups auto-fit từng target chứng minh mesh thấy được + hướng + ngữ cảnh ([lane canonical](../../output/career-ssss-2026-11-21/screenshots/stage-lane-canonical.png) / [alternative](../../output/career-ssss-2026-11-21/screenshots/stage-lane-alternative.png)); framing khác nhau **không tự chứng minh world displacement** — vị trí world chính xác lấy từ diagnostics [qa/props-diagnostics.json](../../output/career-ssss-2026-11-21/qa/props-diagnostics.json) (vd canonical lane [1.8, 0.362, −0.7] vs alternative [0, 0.362, −2.14]), không từ ảnh. Whole-stage lane quá nhỏ để định danh chắc chắn nếu đứng riêng.
- Cặp preview light whole-game trước đó (ảnh chụp toàn game, **không phải prop viewer**): [stage-plan-left-side-cloth](../../output/career-ssss-2026-11-21/screenshots/stage-plan-left-side-cloth.png) là preview hợp lệ có đáp ứng ánh sáng; [stage-plan-right-back-board](../../output/career-ssss-2026-11-21/screenshots/stage-plan-right-back-board.png) dùng layout invalid sau đó **bị reducer từ chối (rev 51, visibility 6 < 7)** → **không được gọi là "2 accepted plans"**.
- Fixture Q11/Q12 (kể cả `q13-b-*` là prerequisite Q12 route b/slat) chỉ là điều kiện thị giác/replay — **không rút ra bằng chứng hoàn thành browser Q11/Q12**.

### Result modal + evidence panel (PASS fresh)

- Result modal fresh trên final build: desktop + 360/375/390, không tràn ngang, nút ≥44px, không P0/P1 ([result-desktop](../../output/career-ssss-2026-11-21/screenshots/result-desktop.png), [result-360](../../output/career-ssss-2026-11-21/screenshots/result-360.png), [result-375](../../output/career-ssss-2026-11-21/screenshots/result-375.png), [result-390](../../output/career-ssss-2026-11-21/screenshots/result-390.png)). Action cuối ở 360 tới được bằng Shift+Tab từ nút đóng và nằm trọn viewport (body scroll 86.29px; rect x 143.07, y 725.28, w 153.25, h 44) — [result-360-last-action](../../output/career-ssss-2026-11-21/screenshots/result-360-last-action.png). Ảnh kết quả cũ trước fix chỉ còn giá trị lịch sử, không dùng cho pass này.
- Evidence panel: footer jump + scroll hint persistent; audit desktop + 360/375/390 không P0/P1 ([evidence-desktop](../../output/career-ssss-2026-11-21/screenshots/evidence-desktop.png), [evidence-360](../../output/career-ssss-2026-11-21/screenshots/evidence-360.png), [evidence-375](../../output/career-ssss-2026-11-21/screenshots/evidence-375.png), [evidence-390](../../output/career-ssss-2026-11-21/screenshots/evidence-390.png), [evidence-390-jump](../../output/career-ssss-2026-11-21/screenshots/evidence-390-jump.png)); jump focus ở 390 nằm trọn viewport (số liệu ở mục keyboard). Vấn đề "cards dưới fold" của bản 21/11 đã được giải bằng jump hint; không claim thêm redesign nào khác.

## Gate matrix (22/11)

| Gate | Trạng thái | Bằng chứng / khoảng cách |
|---|---|---|
| C3-01..10 content/reducer/store/world/journal | **PASS** | Career 380/380 + review logic/store/projection độc lập trước đó. |
| B-01 raycast đạo cụ 3D thật, chặn decor | **PASS (scoped, provenance)** | Trace [precompat](../../output/career-ssss-2026-11-21/qa/browser-trace-precompat.json) trên `game-B5ZiLWo7`; picking không đổi ở final `game-CR_j-1DU`; **chưa rerun trực tiếp trên final**. |
| B-02 keyboard + 360/375/390 + reduced motion | **PARTIAL** | Fresh 3 viewport PASS; keyboard Q13 6 bước PASS; thiếu reduced-motion native + focus-visible foreground. |
| B-03 quota failure/recovery/reload | **PARTIAL** | Inject recovery 33→34 đúng 1 lần + reload rev 59 đúng byte PASS; natural quota chưa xảy ra. |
| B-04 phân biệt đạo cụ chương | **PASS (scoped)** | Production props/projector thật trong viewer DEV + fixtures + reducer thật in-memory; không phải browser playthrough. |
| Result modal usability | **PASS** | Fresh desktop+360/375/390, không P0/P1; action cuối 360 in-view. |
| Evidence panel discoverability | **PASS** | Footer jump + hint; desktop+mobile không P0/P1; 390 jump in-view. |
| Human 3D movement / art rating | **OUT OF SCOPE / NOT CLAIMED** | Không thay thế bằng test pass. |

## Danh mục bằng chứng

- Manifest tổng: [qa/artifact-manifest.json](../../output/career-ssss-2026-11-21/qa/artifact-manifest.json) — 60 file (25 screenshots, 11 fixtures, 4 bundle + QA artifacts). Đã recompute toàn bộ SHA/file bytes: PASS; 4 build hash khớp RUNTIME. SHA đầy đủ của từng screenshot tra manifest, không chép lại tại đây.
- Traces/diagnostics: [browser-trace-final.json](../../output/career-ssss-2026-11-21/qa/browser-trace-final.json), [browser-trace-precompat.json](../../output/career-ssss-2026-11-21/qa/browser-trace-precompat.json), [props-diagnostics.json](../../output/career-ssss-2026-11-21/qa/props-diagnostics.json), raw [keyboard-run-raw.json](../../output/career-ssss-2026-11-21/qa/keyboard-run-raw.json).
- Checkpoints: [checkpoint-completed-59.json](../../output/career-ssss-2026-11-21/qa/checkpoint-completed-59.json), [checkpoint-final-80.json](../../output/career-ssss-2026-11-21/qa/checkpoint-final-80.json); SHA UTF-8 (mục trên) khớp browser storage.
- Logs: [build-compat.log](../../output/career-ssss-2026-11-21/qa/build-compat.log), [career-compat.log](../../output/career-ssss-2026-11-21/qa/career-compat.log), [css-compat.log](../../output/career-ssss-2026-11-21/qa/css-compat.log), [recovery.log](../../output/career-ssss-2026-11-21/qa/recovery.log), [game.log](../../output/career-ssss-2026-11-21/qa/game.log), [selftest.log](../../output/career-ssss-2026-11-21/qa/selftest.log). Riêng [qa/dev5202.log](../../output/career-ssss-2026-11-21/qa/dev5202.log) là live log **cố ý nằm ngoài manifest** (không hash).
- Screenshots: thư mục [screenshots/](../../output/career-ssss-2026-11-21/screenshots) — board/evidence/result ở 3 viewport, evidence-390-jump, result-360-last-action, recovery-injected, stage-arrival-desktop. Nhóm đạo cụ/plan gộp 10 ảnh nhưng **tách bạch 8+2**: **8 ảnh isolated prop viewer** (4 repair pin/slat Q12/Q13 + 2 whole-stage canonical/alternative + 2 lane canonical/alternative) và **2 ảnh earlier whole-game light preview** (`stage-plan-left-side-cloth` hợp lệ, `stage-plan-right-back-board` invalid bị từ chối rev 51); **không gọi cả 10 là ảnh prop-viewer**.

## Chưa đạt / chưa làm

Ba bằng chứng native còn thiếu và tiêu chí đóng từng mục:

1. **Reduced-motion native runtime**: đóng khi có một phiên browser foreground với reduce motion bật ở cấp OS, ghi được `prefers-reduced-motion: reduce` = true được game đọc lúc startGame VÀ CSS media query áp dụng thật lên rendering (không chỉ đếm "CSS rules loaded"). Emulation engine-level chỉ được tính nếu tool **thực sự advertise** khả năng emulate — hiện chưa advertise. Hiện trạng: `nativeMatch=false`, chưa có proof cho cả đường OS lẫn engine → NOT VERIFIED.
2. **Focus-visible foreground**: đóng khi có một phiên foreground (`document.hasFocus()=true`) chụp được outline focus-visible trên control đang focus bằng ảnh/số đo. Viền vàng selected-state không được tính làm focus ring. Hiện trạng: phiên nền, `focusVisibleObserved=false` → NOT VERIFIED.
3. **Quota tự nhiên (natural exhaustion)**: đóng khi localStorage thật đầy tới mức `setItem` career key **tự ném QuotaExceededError** (không inject), byte dữ liệu cũ được giữ nguyên, filler QA được dọn riêng, rồi Retry một lần lưu thành công đúng **1 revision increment**. Giới hạn môi trường chỉ giải thích vì sao gate đang OPEN, **không thay thế native proof hay hạ tiêu chí**. Hiện trạng: chỉ có fault inject PASS; probe native không chạm giới hạn → chưa xảy ra; **không chạy thêm disk filling**.

Không được claim (non-claims): playthrough browser Q11/Q12; FPS/performance từ rAF shim; backdoor production (`__hq` undefined; `__propQA` chỉ tồn tại trong viewer DEV); commit/deploy; dấu SSSS tổng thể (vẫn OPEN); "2 accepted plans" cho whole-game light preview (1 plan invalid bị từ chối rev 51); 5900 như tổng assertion duy nhất; rerun raycast trên build final.

## Lịch sử phiên trước (nhãn rõ)

Bản báo cáo 21/11/2026 trên origin 5196 (bundle `game-YD83TrrR.js`, CSS `controller-DidgFzdg.css`, preview không restart) chỉ còn giá trị lịch sử: các mục PENDING/FAIL thời đó (ảnh result cũ fail 2 P1, evidence cards dưới fold, thiếu capture 390) đã được giải quyết trong phiên 22/11 trên build isolate 5201 như trình bày trên. Không dùng 5196 làm bằng chứng acceptance hiện hành; 5196 không bị đụng trong phiên này.
