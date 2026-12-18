# Chân Nghề — phạm vi ĐÃ TRIỂN KHAI (19/11/2026)

> Ghi theo source + log thật trong worktree này. Khác với các tài liệu thiết kế cũ
> ([GAME-NGHE-MENH-2026-11-17](GAME-NGHE-MENH-2026-11-17.md),
> [GAME-NGHE-MENH-NHIEM-VU-2026-11-17](GAME-NGHE-MENH-NHIEM-VU-2026-11-17.md) — **vẫn còn là ĐỀ XUẤT, chưa triển khai**);
> phạm vi hợp đồng đã duyệt nằm ở [CAREER-IMPLEMENTATION-CONTRACT](CAREER-IMPLEMENTATION-CONTRACT.md)
> và bảng thực thi [CAREER-QUEST-EXECUTION](CAREER-QUEST-EXECUTION.md).
> Tài liệu này KHÔNG tuyên bố gameplay đã được kiểm chứng đầy đủ, KHÔNG tuyên bố deploy/commit.

## Phạm vi thật (đọc từ source)

- **8 nhiệm vụ · 18 tuyến**: `q01`–`q08` trong `src/game/career/content.js` (`QUESTS` frozen sâu, `CONTENT_VERSION = 1`);
  tuyến theo quest: 3+2+2+3+2+2+2+2 = 18. Thắng route bằng cách tự làm đủ khâu mới tính `mastery`;
  làm kèm hỗ trợ (assist) thì khâu đó không tính là tự làm.
- **6 họ nghề procedural** (`src/game/career/props.js`, `CAREER_FAMILIES`): kitchen, joinery, delivery, scribe, stage, ledger —
  mỗi họ một workbench dựng thủ tục có fallback chơi được.
- **8 GLB authored đã tạo, scene swap 6**: `public/models/cq_{cargo,cart,chair,documents,joinery,kitchen,prep,stage}.glb`
  tồn đủ 8, nhưng `src/game/career/props.js` chỉ tham chiếu gắn vào cảnh **6**: `cq_kitchen`, `cq_prep`, `cq_joinery`,
  `cq_chair`, `cq_cart`, `cq_cargo` (qua `assets-career-quests/manifest.json` theo `KIT_QUEST` trong `scene.js`).
  Hai họ còn lại dùng procedural 3D hoàn chỉnh: `cq_documents` (scribe) và `cq_stage` (stage) là bản export bổ sung,
  **không được gắn vào cảnh**. Thiếu art/kit thì fallback procedural giữ nguyên.
  *(Sửa so với bản trước của doc này: viết "8 GLB gắn qua manifest" là chưa đúng — chỉ 6 được swap.)*
- **Local-only, không tiền**: các module `career/*` không import econ/money; controller ghi chú tường minh
  "No economic, cloud or date-of-birth payload is written".
- **Partition lưu riêng**: `src/game/career/store.js`, key `huyenquan:career-local:v1:<profileId>` —
  không ghi xuyên qua save game/cloud/economy; mỗi identity một partition; identity hỏng bị từ chối thay vì ghép partition.
- **Checkpoint bất biến**: mỗi commit `revision + 1`, validate trước và sau serialize, so byte baseline trước khi ghi —
  lệch revision ngoài → `stale_revision`.
- **Hỏi lưu → recovery**: commit fail giữ nguyên pending action, chuyển view recovery; `retry()` không tự tạo checkpoint
  hay replay reducer, chỉ cho ghi lại đúng pending đó; corrupt bị **quarantine nguyên văn** tại key cũ và
  `exportText()` xuất nguyên bản (backup JSON `huyenquan-chan-nghe-backup.json`).
- **Profile privacy**: `src/game/career/profile.js` chỉ đọc adapter — không ghi gì; gợi ý phương pháp từ thập thần nổi bật
  chỉ để tham khảo, KHÔNG gate/mở khóa phương pháp nào; giờ sinh thiếu/không rõ hoặc lá số lỗi → không gợi ý, mọi cách làm vẫn mở.
- **Hooks trên renderer** (`src/game/render3d.js`, `src/game/main.js`): scene gắn vào `renderer.scene` qua controller lazy-import;
  `registerPickables`/raycast `careerObject`, `focusWorkbench`/`restoreWorkbench`, `playWorkAction`, spot/solid gắn qua
  `rooms.js`/`obstacles.js` theo OWNER; cập nhật qua main loop (không rAF riêng); pause/resume theo `document.hidden`;
  đơn giao hàng (q05) buộc đi bộ tới checkpoint thật, không teleport.

## Kiểm thử tự động (log bàn giao: `output/career-quests-2026-11-19/qa/`)

| Suite | Kết quả | Log |
|---|---|---|
| `scripts/test-career-core.mjs` | 45/45 đạt | `career-core-final.log` (19-11 12:10) |
| `scripts/test-career-store.mjs` | 29/29 đạt | `career-store-final.log` (19-11 12:10) |
| `scripts/test-career-integration.mjs` | 12/12 đạt, EXIT=0 | `test-career-integration.log` (11:36) |
| `scripts/test-career-locations.mjs` | 20/20 đạt | `career-locations-final.log` (19-11 12:19) |
| `npm run test:game` (legacy) | 341 đạt, EXIT=0 | `test-game.log` (11:33) |
| `scripts/test-game-collide.mjs` (collision) | 256 đạt, EXIT=0 | `test-game-collide.log` (11:35) |
| recovery (state/account/save-health) | EXIT=0 | `test-game-recovery.log` (11:34) |
| `scripts/test-career-finale.mjs` | 11/11 đạt; hiển thị/ẩn hai diễn viên, giảm chuyển động và dispose | `integrated-career-final.log` |
| `scripts/test-tienphu.mjs` | 19/19 đạt trên nền Tiên Phủ mới | `integrated-tienphu.log` |
| Build production sau hợp nhất/polish | EXIT=0; `dist-career-final`, preview 5221 | `integrated-build-final.log` |
| Tài liệu | 14/14 đạt | `docs-check-final.log` |

Tổng 5 suite career: 45+29+12+20+11 = **117/117 kiểm tra tự động đạt**. `npm run test:game:career` chạy đủ năm bộ trên.

## Runtime thủ công (BrowserUse phiên chính — locators + snapshots)

Cả 8 quest route a đã chơi trọn khâu qua BrowserUse với locator/snapshot thật; tổng nhịp khớp đúng tổng beats
route trong `content.js`; state **8/8 hoàn thành** được xác nhận sau khi chạy.

| Case | Trạng thái | Ghi chú |
|---|---|---|
| Q01 route a (15 nhịp) | HOÀN THÀNH | kitchen, beats route = 15 |
| Q02 route a (16 nhịp) | HOÀN THÀNH | kitchen, beats route = 16 |
| Q03 route a (11 nhịp) | HOÀN THÀNH | kitchen, beats route = 11 |
| Q04 route a (14 nhịp) | HOÀN THÀNH | joinery, beats route = 14 |
| Q05 route a (13 nhịp) | HOÀN THÀNH | delivery — đi bộ THẬT start → checkpoint → end sau khi sửa lazyhouses |
| Q06 route a (11 nhịp) | HOÀN THÀNH | scribe, beats route = 11 |
| Q07 route a (15 nhịp) | HOÀN THÀNH | stage — va chạm NPC cũ ở lối đầu, xử lý bằng `api.rideTo` (setup dev có sẵn); sau đó tới đúng vị trí `stage-rear` và chạy đủ chuỗi UI |
| Q08 route a (12 nhịp) | HOÀN THÀNH | ledger, beats route = 12 |

> **Phạm vi bằng chứng runtime:** chuỗi thao tác chính dùng nút thật từ locator/snapshot. Q05 đã đi bộ thật giữa hai điểm nhận sau khi sửa điểm chồng lô nhà. Riêng Q07 có một lần dùng `api.rideTo` để phục hồi hồ sơ kiểm đang đứng trên mốc cũ chồng NPC; sân tập sau đó được dời và kiểm tại `stage-rear`. Một số locator IAB timeout dù bảng hiện đúng; các bước cổng/thử lưu lại cuối dùng DOM handler và được ghi riêng. Không xem đây là nghiệm thu cảm ứng trên thiết bị thật.

Ảnh Browser Use trong `output/career-quests-2026-11-19/screenshots/`: `joinery-desktop.png`, `ledger-desktop.png`, `ledger-390.png`; ảnh bếp trước sửa được giữ để đối chiếu. Bố cục desktop và 390px qua review hình độc lập; số đo 360/375/390: không tràn ngang, nút tối thiểu 44px. Ảnh nguồn hợp nhất được lưu thêm trong báo cáo bàn giao.

## Hồi phục, đồ họa và giới hạn kiểm

- Quota giả lập trên đúng key career: commit thất bại giữ revision 108 và bảng hồi phục hiện rõ; trả bộ lưu bình thường và thử lại đưa revision lên đúng 109, không lặp action.
- Sân khấu có hai diễn viên hình học tự dựng, quạt/tay áo và chuyển động cúi/chào khi tổng duyệt/diễn; chỉ hình ảnh, không tác động thành tích.
- Q05 route B hiện là xe có bạt dọc bến, có hai chặng đi bộ và kiểm tải/bạt thật trong scene. Cảnh vượt sông bằng NPC đò trong proposal chưa được làm; không dùng chữ “qua sông” để mô tả đường bộ hiện tại. ID kỹ thuật cũ được giữ để không làm hỏng checkpoint thử nghiệm.
- Bản nạp có trần chờ ready 45 giây và warm 8 giây. Tác vụ ready nhận tín hiệu dừng phần vẽ nháp sau timeout; bóng và instance tạm được phục hồi trong `finally`. Không tuyên bố 45 giây là thời gian tải bình thường.
- Lượt root IAB có lúc dừng rAF; dùng nhịp timer tạm trong QA để tiếp tục, không ghi thành thay đổi sản phẩm, không dùng lượt này đo FPS. Một khung ledger đo trước đó: 114 draw calls / 291.334 tam giác, chỉ là một mẫu cảnh, chưa phải kiểm hiệu năng toàn game.
- Chưa nghiệm thu điện thoại thật, chưa xác nhận ngưỡng FPS trên phần cứng mục tiêu, chưa chạy 18 route bằng thao tác vật lý đầy đủ. Engine đã chạy đủ 18 route; luồng trình duyệt chơi đủ 8 route A.

## Chưa thuộc phạm vi — để dành tương lai

- **Kinh tế**: xu, XP, túi chung, vật phẩm giao dịch, server — không có trong `career/*`; hợp đồng 18/11 cấm rõ.
- **31 nghề danh mục** và chuyên môn/hợp đồng/thao tác mở rộng: chỉ tồn tại trong GAME-NGHE-MENH-* (đề xuất 17/11), chưa có mã.
- Nghiệm thu di chuyển + hình ảnh 3D: theo đúng ghi chú của CAREER-QUEST-EXECUTION — test mã không thay nghiệm thu thủ công.
