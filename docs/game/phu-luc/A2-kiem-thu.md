<!-- TỆP SINH TỰ ĐỘNG bởi scripts/docs-game-gen.mjs — KHÔNG SỬA TAY. Sinh lại: node scripts/docs-game-gen.mjs -->
# A2 · Kiểm thử: danh sách bộ test

> Sinh từ mã nguồn. Khi một con số ở chương khác lệch với tệp này thì **tệp này (tức là mã đang chạy) thắng** và chương kia phải sửa.

Tổng **132** bộ test. **50** bộ không nằm trong lệnh npm nào. Lệnh npm trỏ tệp không tồn tại: **0**.

## A2.2 Bộ test

| tệp | dòng | trong lệnh npm | cần máy chủ dev | phạm vi (đầu tệp) | mô-đun được nhắc |
|---|---|---|---|---|---|
| `scripts/test-accounts-corrupt.mjs` | 86 | `test:hardening` |  | TEST [GUARD CORRUPT] Accounts DO (worker/accounts.js) — chạy OFFLINE node thuần, mock 'cloudflare:workers' qua cùng hook test-quan-room-harden. Chứng minh: · getSave: mản… | accounts |
| `scripts/test-achievements-long.mjs` | 138 | `test:game:recovery` |  | Kiểm H6-C (IMPLEMENTATION-HANDOFF) — ≥8 (thiết kế: 12) thành tựu trung/hậu kỳ mở rộng evaluator state.js: grant đúng 1 lần, 0 thưởng trong evaluator, không mutate ngoài s… | state, realm, progress |
| `scripts/test-admin-events-recent.mjs` | 146 | **không** |  | Test [admin-events-recent] — endpoint NHẸ mới GET /&lt;ap>/api/events/recent?limit=N phục vụ poll realtime 3s bảng «Sự kiện gần đây» trên dashboard admin (worker/admin.js): … | admin |
| `scripts/test-admin-kv-uncatch.mjs` | 179 | `test:hardening` |  | Test vá [admin-public-kv-uncatch] — 5 surface public của worker/admin.js phải trả JSON có kiểm soát khi ADMIN_KV NÉM LỖI (KV outage / limit 429), không còn exception thoá… | admin |
| `scripts/test-ai-admin-log.mjs` | 352 | **không** |  |  | index, admin-ui |
| `scripts/test-ai-chart-facts.mjs` | 617 | **không** |  |  |  |
| `scripts/test-ai-chat-ux.mjs` | 433 | **không** | có | PLAYWRIGHT RTX 4070 D3D11 AUDIT — AI Giải Mệnh UI/UX (Desktop & Mobile) Serves production dist/ on 127.0.0.1:5343 with clean API stubs, verifies unit formatting/XSS, onbo… |  |
| `scripts/test-ai-dayun-label.mjs` | 438 | **không** |  |  |  |
| `scripts/test-ai-facts-box.mjs` | 473 | **không** |  |  |  |
| `scripts/test-ai-log-error.mjs` | 309 | **không** | có |  | admin |
| `scripts/test-ai-main-flow.mjs` | 933 | **không** | có |  |  |
| `scripts/test-ai-neo-checker.mjs` | 1201 | **không** |  |  | i18n/terms, features, i18n |
| `scripts/test-ai-repair.mjs` | 465 | **không** |  |  |  |
| `scripts/test-ai-stream-guard.mjs` | 345 | **không** |  |  | index |
| `scripts/test-ai-strength-3fa.mjs` | 279 | **không** |  |  |  |
| `scripts/test-auth-rpc-retry.mjs` | 133 | `test:hardening` |  | TEST VÁ auth-session-rpc-uncatch (thuần Node, không mạng, không deploy): RPC Durable Object hỏng nhất thời (sessionUid throw) phải: 1. được worker/auth.js › sessionOf thử… | auth, index |
| `scripts/test-auth-timeout.mjs` | 117 | `test:hardening` |  | TEST TIMEOUT UPSTREAM của worker/auth.js (chặn tái phát lỗi «treo vô hạn khi upstream không trả lời»): sendEmail (Resend) + google/callback (Google token endpoint) phải c… | auth |
| `scripts/test-bark-pool.mjs` | 96 | `test:npcai` |  | Test NPC-AI G0 · BARK POOL (mục 15 §15.5f; đặc tả mục 16 §16.3.3). Node thuần, không DOM — import thẳng module game. Chạy: node scripts/test-bark-pool.mjs | bark-pool, persona-data |
| `scripts/test-battu-gfx.mjs` | 485 | **không** | có | BÁT TỰ CORE APP — GRAPHICS, LAYOUT, THEME & PERFORMANCE VERIFICATION SUITE Serves production `dist/` on port 5341, runs Playwright Chromium on D3D11 GPU (RTX 4070 — NEVER… |  |
| `scripts/test-career-chapter.mjs` | 759 | `test:game:career` |  | TEST CAREER-CHAPTER — chương "mưa mùa" Q11/Q12/Q13 (content + core + story). Phạm vi (test-writer, CHỈ sửa file test này — KHÔNG vá code production): · content: 13 quest … | career/content, career/core, career/layout, career/interactions, career/story, career/store |
| `scripts/test-career-controller.mjs` | 1193 | `test:game:career` |  | TEST CAREER-CONTROLLER — tích hợp Controller + UI + Scene + Store THẬT ("Chân Nghề"). Spec: docs/designs/CAREER-IMPLEMENTATION-CONTRACT.md (UI contract + world projection… | career/content, career/layout, career/interactions, career/controller |
| `scripts/test-career-core.mjs` | 1419 | `test:game:career` |  | TEST CAREER-CORE — hợp đồng Content + Core "Chân Nghề" (Q01–Q13). Spec: docs/designs/CAREER-IMPLEMENTATION-CONTRACT.md — mục "Content/core contract". Phạm vi (test-writer… | career/content, career/core, career/layout, career/interactions |
| `scripts/test-career-expansion.mjs` | 836 | `test:game:career` |  | TEST CAREER-EXPANSION — Q09/Q10 + routeAccess + layout (bàn thử hộp). Phạm vi (test-writer, chỉ sửa file test này): · content mở rộng LỊCH SỬ: q09 (2 route a/b → outcome … | career/content, career/layout, career/core, career/store |
| `scripts/test-career-finale.mjs` | 45 | `test:game:career` |  |  | career/content, career/core, career/finale |
| `scripts/test-career-integration.mjs` | 255 | `test:game:career` |  | TEST CAREER-INTEGRATION — cầu nối career ↔ rooms/obstacles (phần main sở hữu). Spec: docs/designs/CAREER-IMPLEMENTATION-CONTRACT.md — mục Scene contract ("Scene register … | rooms, obstacles |
| `scripts/test-career-locations.mjs` | 309 | `test:game:career` |  | TEST CAREER-LOCATIONS — toạ độ 6 bàn nghề + trạm giao hàng, an toàn trước khi world3D dựng. Spec: docs/designs/CAREER-IMPLEMENTATION-CONTRACT.md (Scene/Main bridge: "Cont… | career/locations, city4, rooms, boats, terrain, obstacles, batquai, court, … |
| `scripts/test-career-practice.mjs` | 1174 | `test:game:career` |  | TEST CAREER-PRACTICE — Luyện riêng khâu thiếu + kind 'evidence' + bước vô thứ tự. Phạm vi (test-writer, CHỈ sửa file test này): · interactions.js: EVIDENCE_CONFIRM='confi… | career/content, career/interactions, career/core, career/store |
| `scripts/test-career-store.mjs` | 546 | `test:game:career` |  | TEST CAREER-STORE — store lưu cục bộ + profile mapper "Chân Nghề". Spec: docs/designs/CAREER-IMPLEMENTATION-CONTRACT.md (Store/profile) + docs/designs/CAREER-QUEST-EXECUT… | career/store, career/profile, career/core, career/content |
| `scripts/test-career-world.mjs` | 718 | `test:game:career` |  | TDD — world projection nghề nghiệp (Tier SSS): lựa chọn bền vững xuyên quest, thế giới phản ánh có hệ quả. Hợp đồng mong đợi từ src/game/career/content.js: - export const… | career/content, career/props |
| `scripts/test-crisis.mjs` | 97 | `test:npcai` |  | Test cổng khủng hoảng (VC-035) — docs/GAME-SUA-LOI-MANIFEST.md §3 K1; luật: docs/npc-ai/11, docs/game/40 §40.4. ① bộ phân loại: mức A, C, câu thường, câu phóng đại đời th… | npc-chat |
| `scripts/test-css-hud-overlap.mjs` | 143 | **không** | có | TEST · HUD Ở MÀN HẸP (thẻ hướng dẫn tân thủ × thẻ theo dõi × thanh HUD × bố cục điện thoại) — thuần Node, đọc nguồn. Việc WORK_RULES.md §1 «HUD ở màn hẹp…» (25/11). Bắt n… | saga-ui |
| `scripts/test-css-narrow.mjs` | 454 | `test:game:recovery` |  | Kiểm H5 (IMPLEMENTATION-HANDOFF) — dock hẹp 360/375/390 trên pointer:fine + thẻ tân thủ không đè minimap, vùng chạm ≥38px. Thiết kế: docs/designs/UI-GOALS-DESIGN.md §A (A… | markup, main, mount |
| `scripts/test-econ-accounts.mjs` | 103 | `test:game:server` | có | Test tích hợp hai TÀI KHOẢN THỬ (localhost, OTP dev — không dùng dịch vụ thật) qua máy chủ cục bộ: ví chợ có trần, chợ ký gửi giữa hai tài khoản, hôn nhân một vợ một chồn… | divination |
| `scripts/test-estate-aaa-full.mjs` | 507 | **không** |  | TEST TOÀN DIỆN — Biệt Phủ & Biệt Thự Trong Thành (AAA Upgrade 2026-11-23) Kiểm tra: 1. Mở rộng diện tích 16/16 Biệt Phủ (chỉ tăng, không giảm; không chồng đường/thành/biệ… | mansions, estate-layout, estate-levels, estate-level-physics, estate-decor, estate-core, protocol, motion, … |
| `scripts/test-game-ai-model.mjs` | 54 | `test:npcai` |  |  | ai-model, llm, features |
| `scripts/test-game-ai-persona.mjs` | 168 | `test:npcai` |  | Test G1 — nạp persona vào chuỗi AI của Thầy (docs/npc-ai/15-lo-trinh-tich-hop.md §15.6): ① flag FEATURES.personaAi TẮT mặc định → KHÔNG có system message persona (hành vi… | features, npc-personas, persona-data |
| `scripts/test-game-amduc.mjs` | 59 | `test:game` |  |  | amduc, life, illness, jobs, guild-core, state |
| `scripts/test-game-auth.mjs` | 84 | `test:game` |  |  | auth-core, protocol, state |
| `scripts/test-game-batquai.mjs` | 196 | `test:game` |  |  | batquai, court, innerfill |
| `scripts/test-game-cases.mjs` | 122 | **không** |  |  | cases, state |
| `scripts/test-game-charfix.mjs` | 143 | **không** | có | test-game-charfix.mjs — CỔNG KIỂM SAU KHI ĐỔI GLB nhân vật (pipeline sửa lưới Blender, docs/designs/NHAN-VAT-SUA-BLENDER-2026-11-25.md). · Node: rig / clip / IBM / node b… | characters, facegen/apply-face |
| `scripts/test-game-chat-contract.mjs` | 743 | **không** |  | TEST HỢP ĐỒNG · AI CHAT TRONG GAME — 10 kịch bản §9 «TEST CẦN BỔ SUNG» của output/ai-chat-2026-11-25/DESIGN.md mà test-game-chat-history.mjs CHƯA phủ. node scripts/test-g… | llm, chat-store, i18n, i18n/pack-en, i18n/pack-zh, state, ai-model, fortune-ui, … |
| `scripts/test-game-chat-history.mjs` | 2938 | **không** |  | TEST · AI TRONG GAME — LỊCH SỬ HỎI ĐÁP, LƯỢT LUẬN CHẠY NỀN, MÁY CHỦ NPC (T1–T31) Việc «AI trong game: trả lời chậm + mất lịch sử khi đóng bảng hỏi» — WORK_RULES.md §1; th… | npc-chat, chat-store, llm, npc-chat-core, fortune-ui, master-ui, npc-chat-ui, i18n, … |
| `scripts/test-game-city-v4.mjs` | 354 | `test:game` |  | TEST BÁT QUÁI THÀNH v4 (src/game/citylayout.js + terrain.js v4 + waterways.js) — thuần Node, không 3D. node scripts/test-game-city-v4.mjs Kiểm: thế giới 8.192 m · ≥ 18.00… | citylayout, terrain, waterways, items, batquai, protocol |
| `scripts/test-game-collide.mjs` | 145 | **không** |  |  | obstacles, batquai, collide |
| `scripts/test-game-cosmetics.mjs` | 123 | `test:game` |  |  | cosmetics, state, protocol, life, coins |
| `scripts/test-game-dz.mjs` | 68 | `test:game` |  | Test Án Dương Trạch (src/game/dz-case.js) — đáp án khớp engine Bát Trạch / la bàn / phi tinh của app. | dz-case |
| `scripts/test-game-econ.mjs` | 337 | `test:game` |  | Test kinh tế Phần II (P6–P13): kho & độ tươi, sản xuất, chợ, Thương hội, bếp, nhà hàng, hộ tịch, thầy mệnh lý, NPC chat. Chạy: node scripts/test-game-econ.mjs | econ-data, inventory, production, market, cuisine, venue, civil, divination, … |
| `scripts/test-game-estate-upgrade.mjs` | 573 | **không** |  |  | mansions, estate-layout, estate-core, motion, obstacles, protocol, estate-levels, estate-level-physics, … |
| `scripts/test-game-estate.mjs` | 151 | `test:game` |  | TEST NHÀ RIÊNG (estate.js, estate-core.js, homefs.js, state.grantHome, protocol est_* — thuần Node): · danh sách rao bán tất định, đủ 4 hạng, khớp LISTING_TIERS (máy chủ … | estate, estate-core, homefs, state, protocol |
| `scripts/test-game-facegen.mjs` | 776 | `test:game:facegen` |  | TEST FACEGEN — khuôn mặt sinh từ Bát Tự + giới tính (spec: output/flora-char-2026-11-25/design/facegen-spec.md §8). Chạy: node scripts/test-game-facegen.mjs (hoặc: npm ru… | facegen/facegen, facegen/apply-face, npc-variety, stations, characters, main, render3d |
| `scripts/test-game-fast-geometry.mjs` | 83 | **không** |  | KIỂM BIẾN ĐỔI ĐỈNH THEO KHỐI (src/game/fast-geometry.js) với hàm gốc của three: cùng GIÁ TRỊ từng phần tử (so tuyệt đối, không sai số) cho mọi ma trận affine; trường hợp … | fast-geometry |
| `scripts/test-game-fate.mjs` | 64 | `test:game` |  |  | fatequest, life, illness, vehicles, state |
| `scripts/test-game-fauna.mjs` | 80 | **không** |  | Đo bộ não thú (src/game/fauna/brain.js) — luật §3 mục 7: mô phỏng 10 phút, không cần trình duyệt. node scripts/test-game-fauna.mjs → in số đo + ĐẠT/KHÔNG ĐẠT từng ngưỡng … | fauna/brain |
| `scripts/test-game-flight.mjs` | 46 | `test:game` |  |  | flight, flight-poses |
| `scripts/test-game-flora-hooks.mjs` | 47 | **không** |  | KIỂM ĐIỂM MÓC của hệ cỏ mới (scripts/flora-hooks.mjs): áp đúng một lần, không đoán khi dòng gốc đã trôi, và từ chối --apply khi không có cờ xác nhận đang giữ dòng file. n… | world3d |
| `scripts/test-game-flora-turf.mjs` | 389 | **không** |  | KIỂM TILE CỎ BAKE + ĐƯỜNG ĐI FALLBACK CỦA NỀN ĐẤT (việc «nền đất», FEEDBACK_LOG 25/11) — node thường. node scripts/test-game-flora-turf.mjs Mỗi mục in ✅ / ❌; trượt mục nà… | ground-tile, ground-tex |
| `scripts/test-game-flora-turf1k.mjs` | 70 | **không** |  | KIỂM TILE CỎ 1024² + CHỌN CỠ TILE THEO BẬC ĐỒ HOẠ (việc «Cỏ giống thật» đợt 2 — 26/11/2026). node scripts/test-game-flora-turf1k.mjs · src/game/tienphu/lawn-turf.js nạp đ… | tienphu/lawn-turf |
| `scripts/test-game-flora.mjs` | 278 | **không** |  | KIỂM HỆ CỎ MỚI (src/game/flora/*) — Node thuần, không DOM: node scripts/test-game-flora.mjs · ngân sách vòng nằm trong trần tam giác từng bậc · trường mật độ nướng tất đị… | flora/flora-core, flora/flora-shaders, flora/flora-zones, flora/flora, flora/flora-standin, world3d |
| `scripts/test-game-fortune.mjs` | 47 | **không** |  |  | fortune-npc, npc-personas |
| `scripts/test-game-goals-upgrade.mjs` | 128 | `test:game:recovery` |  | Hợp đồng mục tiêu theo tiến trình; chạy riêng: node scripts/test-game-goals-upgrade.mjs | goals, progress |
| `scripts/test-game-halls.mjs` | 95 | `test:game` |  |  | halls, terrain, world |
| `scripts/test-game-heaven.mjs` | 75 | `test:game` |  | CỬU TRỌNG THIÊN + MENU ĐỊA ĐIỂM (NHA-DIADIEM-MANIFEST §4) — node scripts/test-game-heaven.mjs | estate-core, estate, mansions, heaven, places-ui, obstacles, prison, guild-core, … |
| `scripts/test-game-homes-interaction.mjs` | 151 | **không** |  | TEST TƯƠNG TÁC NHÀ (homes.js — thuần Node): BẤM VÀO NHÀ PHẢI TRÚNG ĐÚNG NHÀ ĐÓ. · mọi cửa tương tác có OBB (17.400): bấm TRUNG TÂM + 4 GÓC (hơi chui vào, 0,9·nửa cạnh) ph… | homes, city4 |
| `scripts/test-game-homes.mjs` | 118 | `test:game` |  | TEST CỬA TRONG THÀNH + PHÒNG LƯỚI (homes.js + rooms.js + world.js — thuần Node): · mọi nhà phố có cửa; cửa phân loại: cửa hàng / nhà rao bán / điện / gõ cửa; mọi phòng có… | homes, cityblocks, city4, citylayout, rooms, world, protocol |
| `scripts/test-game-huyenhoc.mjs` | 96 | `test:game` |  |  | huyenhoc, realm, luanhoi, amduc, life, state |
| `scripts/test-game-i18n.mjs` | 256 | `test:game`, `test:game:i18n` |  | TEST SUITE: Hệ thống Việt hóa 100% & Đa ngôn ngữ 3 thứ tiếng (vi · en · zh) Chạy: node scripts/test-game-i18n.mjs | i18n, i18n/pack-en, i18n/pack-zh |
| `scripts/test-game-illness.mjs` | 82 | `test:game` |  |  | illness, life, law, state |
| `scripts/test-game-impact-hooks.mjs` | 87 | **không** |  | KIỂM ĐIỂM MÓC của «Đạo Diễn Va Chạm» (scripts/impact-hooks.mjs): mỗi móc khớp ĐÚNG MỘT dòng gốc của file thật (hoặc đã áp sẵn), áp đúng một lần, không đoán khi dòng gốc t… | fx-juice, main, motion |
| `scripts/test-game-impact.mjs` | 820 | **không** |  |  | motion, obstacles, bridges, waterways, terrain, terrain-mesh, impact/impact-core, impact/impact-recipes, … |
| `scripts/test-game-interior-map-hooks.mjs` | 97 | **không** |  | KIỂM ĐIỂM MÓC của bản đồ theo vị trí (scripts/interior-map-hooks.mjs): áp đúng một lần, không đoán khi dòng gốc đã trôi, file CRLF giữ CRLF, từ chối --apply khi không có … | interior-map/index, interior-map/controller, map-ui, main, world3d |
| `scripts/test-game-items.mjs` | 114 | `test:game` |  | TEST VẬT PHẨM + CỬA HÀNG (items.js, shops.js — thuần Node): · danh mục hợp lệ (id duy nhất, giá, hành, khung, model / thủ tục), mọi loại tiệm có hàng / dịch vụ; · mua / b… | items, life, coins, shops, estate, state, batquai, city4, … |
| `scripts/test-game-jobs.mjs` | 243 | `test:game` |  |  | jobs, protocol, jobzones, guild-core |
| `scripts/test-game-law.mjs` | 137 | `test:game` |  |  | law, life, coins, state, collide, obstacles, protocol, terrain, … |
| `scripts/test-game-life.mjs` | 153 | `test:game` |  |  | life, jobs, lifeplaces, state, items, estate-core, coins |
| `scripts/test-game-load-stage.mjs` | 90 | **không** |  | TEST — dựng tiếp sau khi mở màn (src/game/loading/staged.js; đợt 2 tốc độ vào game, 26/11). Chạy: node scripts/test-game-load-stage.mjs (thuần Node, không DOM / THREE) | loading/staged |
| `scripts/test-game-mansion.mjs` | 191 | `test:game` |  | TEST KHUÔN VIÊN (mansions.js, estate-layout.js, cityblocks.mansionPlots / villaLots — thuần Node): · 16 biệt phủ 4.000–10.000 m², mỗi phủ một phong cách; 240 biệt thự 300… | mansions, cityblocks, citylayout, city4, batquai, estate-layout, terrain |
| `scripts/test-game-map.mjs` | 33 | **không** |  | v4 — bản đồ chi tiết (map-ui.js): dữ liệu, tìm kiếm theo tên / loại tiệm / thần miếu, chạm trúng icon / nhà, tên khu. | map-ui |
| `scripts/test-game-maps.mjs` | 485 | **không** |  | BẢN ĐỒ THEO VỊ TRÍ (src/game/interior-map) — test node THUẦN (không three, không trình duyệt): node scripts/test-game-maps.mjs A. nhận diện cấp: 265 khuôn viên · 836/836 … | mansions, estate-levels, rooms, estate-decor, tienphu/tower, tienphu/styles, items, i18n, … |
| `scripts/test-game-motion.mjs` | 217 | `test:game` |  |  | motion, obstacles, world, canals, terrain, movement, waterways, bridges |
| `scripts/test-game-npc-deep.mjs` | 111 | **không** |  | Test bước «Năm nay» cho 4 sảnh nghề (src/game/npc-deep.js) — hàm thuần npcDeep(R, nowYear). Luật map rating 6 mức của engine (liunian-pro.js:304-309) → 3 lựa chọn; nhãn m… | npc-deep, npc, halls |
| `scripts/test-game-npc-navigation.mjs` | 258 | **không** |  | TEST ĐIỀU HƯỚNG NPC THUẦN (src/game/npc-navigation.js — TDD: test viết TRƯỚC, đỏ rõ ràng khi chưa có mô-đun). Hợp đồng (bên hiện thực xác nhận 22/11): · planNpcPath(from,… | npc-navigation, npc-nav, npcnav |
| `scripts/test-game-npc-variety.mjs` | 315 | `test:game` | có | TEST TOÀN DIỆN HỆ THỐNG ĐA DẠNG HOÁ NPC (NPC Độc Bản AAA) Kiểm: npc-gear-aaa.glb, 64 bảng màu, 0 trùng tên / 0 lệch giới tính-rig, 0 trùng chữ ký thị giác, 0 nhân bản khô… | npc-variety, batquai, cityblocks, city4, mansions, shops, npc, saga-world, … |
| `scripts/test-game-outfit-hooks.mjs` | 125 | **không** |  | test-game-outfit-hooks.mjs — CỔNG KIỂM cho các móc «outfit-fix vòng 2» (scripts/outfit-hooks.mjs). Chạy bằng Node. T1 mỗi móc còn thấy ĐÚNG MỘT lần dòng gốc trong file (h… | accessories, effects, render3d |
| `scripts/test-game-outfits.mjs` | 558 | **không** |  | test-game-outfits.mjs — CỔNG KIỂM cho các sửa trang phục Tàng Y Các (outfit-fix 26/11/2026). Chạy bằng Node, không cần trình duyệt, không cần server: dựng phụ kiện bằng c… | accessories, cosmetics, characters, render3d, npc-gear3d, wardrobe-ui |
| `scripts/test-game-progress.mjs` | 48 | `test:game` |  | Test tiến trình: cấp, gia trì nguyên tố, VIP (src/game/progress.js) + state.xp | progress, state |
| `scripts/test-game-quanghoc.mjs` | 510 | `test:game` |  |  | quanghoc/chunks, quanghoc/nhuom, quanghoc/moc-gen, quanghoc/nen, quanghoc/phuxa, mansions, quanghoc/nguoi-tho, quanghoc/nguoi-dau, … |
| `scripts/test-game-recovery-account.mjs` | 207 | `test:game:recovery` |  | TEST KHÔI PHỤC TÀI KHOẢN (H2 — xung đột bản mây: backup trước thay, không tự thay âm thầm, keepLocal không claim rev khi push hỏng, touch trong lúc push không bị mất; H3 … | account, state, auth-core |
| `scripts/test-game-recovery-state.mjs` | 182 | `test:game:recovery` |  | TEST KHÔI PHỤC STATE (H1 — hydrate 5 khóa realm/phap/incarnation/ascended/lifeXpStart). Thuần Node, không DB, không DOM — theo khuôn scripts/test-game-state.mjs. Chạy: no… | state, realm, luanhoi |
| `scripts/test-game-save-health.mjs` | 120 | `test:game:recovery` |  | TEST SAVE-HEALTH — theo dõi ghi bản lưu: cờ failed, cooldown thông báo, onChange chuyển trạng thái. Thuần Node, không DOM, không storage thật — module thuần: src/game/sav… | save-health |
| `scripts/test-game-seating.mjs` | 525 | `test:game`, `test:game:seating` |  | TEST toàn diện Hệ thống chỗ ngồi & khoá chiếm chỗ MMO (seating.js + protocol.js + worker/quan-room.js + net.js). Chạy: node scripts/test-game-seating.mjs | quan-room, seating, protocol, net |
| `scripts/test-game-shops-aaa.mjs` | 355 | **không** | có | TEST TOÀN DIỆN NỘI THẤT CỬA HÀNG, NPC ĐỘC BẢN & SẢN VẬT RIÊNG (AAA) Kiểm chứng 100% 8.560 cửa hàng + 16 nghề + Nội Thành + Cụm Nghề + GLB/KTX2: 1. Gói Blender shop-interi… | batquai, items, life, coins, shops, shop-catalog, shop-interiors, npc-variety, … |
| `scripts/test-game-sky.mjs` | 135 | **không** |  | TEST QUẬN ĐẢO BAY «THIÊN BÀN» (docs/GAME-TROI-THIET-KE.md — thuần Node, không three.js/DOM). 1) Nền bát giác mỗi đảo: đứng trên đảo KHÔNG rơi (moveFree giữ y 460), rời mé… | terrain, obstacles, motion |
| `scripts/test-game-spawn.mjs` | 57 | **không** |  |  | spawn, tutorial, protocol |
| `scripts/test-game-state.mjs` | 241 | `test:game` |  |  | state, world, obstacles, court, protocol, quan-room |
| `scripts/test-game-terrain-skirt.mjs` | 76 | **không** |  | KIỂM VIỀN CHỐNG NỨT THEO ĐỘ LỆCH LOD (src/game/terrain-mesh.js › skirtDepths + chunkData) — 27/11/2026. Lỗ hở nhìn xuyên ra nền xa ở vách núi Sơn Loa Đằng: viền thả cứng … | terrain-mesh, terrain |
| `scripts/test-game-thay-mo-rong.mjs` | 187 | **không** |  | Test «Đường Thầy» — 3 tab mới của Thầy Giải Quẻ (docs/GAME-THIET-KE-CHOT.md P0-1): gu-gongan.js (Án cổ) · namhan.js (Năm hạn của bạn) · kinh-tu.js (Chọn kinh). Node thuần… | gu-gongan, namhan, kinh-tu, que-ui |
| `scripts/test-game-titles.mjs` | 959 | `test:game` |  | TEST SUITE: Hệ Thống Danh Hiệu Đa Nhiệm Vụ (54 danh hiệu · 8 nhóm · VC-037) Kiểm phủ: game/titles-state.js, game/titles-data.js, game/titles-core.js, game/titles-ui.js, g… | titles-state, titles-data, titles-core, titles-ui, state, protocol, net, auth-core, … |
| `scripts/test-game-transfer-server.mjs` | 289 | `test:game:server` | có | TEST MÁY CHỦ THẬT — chuyển xu ảo an toàn (transfer.js × Economy DO qua WS). Phạm vi người dùng: hoàn tất phục hồi tiền — XU ẢO trong game (không phải tiền thật). DEPENDEN… | transfer, economy, econ-core, auth-core, net |
| `scripts/test-game-transfer.mjs` | 464 | `test:game:recovery` |  | TEST CHUYỂN XU (transfer.js — XU ẢO trong game, không phải tiền thật; thuần Node, KHÔNG browser/KHÔNG package). Chạy: node scripts/test-game-transfer.mjs API thật: applyT… | transfer, state |
| `scripts/test-game-upgrade-gates.mjs` | 259 | **không** | có | test-game-upgrade-gates.mjs — CỔNG KIỂM HỒI QUY cho đợt sửa lỗi P0/P1, tối ưu & nâng cấp (27/11/2026). Chạy bằng Node (không cần trình duyệt): node scripts/test-game-upgr… | cityblocks3d, loading/staged, landmarks, assets, render3d, flora/flora, tienphu/lawn-turf, npc-gear3d, … |
| `scripts/test-game-vanmenh.mjs` | 112 | `test:game` |  | Test Vận Mệnh Các (src/game/vanmenh.js) + Thái Tuế Điện (src/game/thaitue.js, state.js › lightLamp) | vanmenh, thaitue, state |
| `scripts/test-game-vehicles.mjs` | 71 | `test:game` |  |  | vehicles, life, illness, coins, state |
| `scripts/test-game-water.mjs` | 112 | `test:game` |  | TEST THỦY HỆ (thuần Node): sông Huyền Hà ~150 m có lạch sâu, hào / kênh thành đủ cho thuyền lớn, không công trình nào đè lên mặt nước, tuyến thuyền liền từ hào qua thủy m… | terrain, canals, waterways, water, city4, citylayout, innerfill, batquai, … |
| `scripts/test-game-zheri.mjs` | 77 | `test:game` |  | Test Án Trạch Nhật (src/game/zheri-case.js) — đáp án khớp engine zheri của app. | zheri-case |
| `scripts/test-goals-path.mjs` | 148 | `test:game:recovery` |  | Kiểm H6-B — «Con đường của bạn»: src/game/goals.js THUẦN ĐỌC, tối đa 3 gợi ý CÓ THỂ HÀNH ĐỘNG. Thiết kế hiện hành (goals.js — nguồn chính): các nhánh là ĐỘT PHÁ cảnh giới… | goals, state, realm, progress |
| `scripts/test-hydrate-roundtrip.mjs` | 134 | `test:game:recovery` |  | TEST H1 — HYDRATE 5 KHÓA (realm/phap/incarnation/ascended/lifeXpStart). Spec: docs/designs/HYDRATE-CLOUD-DESIGN.md §1 + §4 mục 1–3. 1. Roundtrip 5 khóa giá trị hợp lệ (re… | state, realm |
| `scripts/test-interactive-clean.mjs` | 438 | **không** | có | scripts/test-interactive-clean.mjs Playwright RTX 4070 D3D11 Audit (port 5346): 1. Zero Grok / batch / catalog-driven / web-search / 道藏 null in dist/ & live DOM 2. 100% p… |  |
| `scripts/test-kv-safe.mjs` | 155 | `test:hardening` |  | TEST — harden-kv-best-effort-guard (worker/kv-safe.js + 4 guard trong worker/index.js + isAiEnabled/isFreeAiEnabled//api/inbox/api/ai-config trong worker/admin.js). Hợp đ… | kv-safe, index, admin |
| `scripts/test-logevent-throttle.mjs` | 138 | `test:hardening` |  | TEST — telemetry public chịu KV throttle (FIX «logevent-hotkey-throttle»): Khi ADMIN_KV trả lỗi 429 (hết read/write quota), các đường public telemetry /api/event + /api/f… | llm, admin |
| `scripts/test-map-rating.mjs` | 107 | `test:npcai` |  | Test map-rating.js — 6 mức engine (liunian-pro.js:304-309) → 3 cụm từ mềm (docs/npc-ai/06-bo-loc-hau-xu-ly-v1-v8.md §6.2 «mẫu bắt buộc» + docs/npc-ai/16-chien-luoc-test.m… | map-rating |
| `scripts/test-money-recovery.mjs` | 285 | `test:game:recovery` |  | TEST H4 — TIỀN & HỒI PHỤC (tích hợp createEcon — tầng người dùng thực sự gọi). Runtime tiền hiện hành: ec.tx(dir, xu) → createTransfer (transfer.js) → applyTransfer trên … | econ-client, econ-core, state |
| `scripts/test-npc-chat-kv-guard.mjs` | 198 | `test:hardening` |  | Test vá lỗi npc-chat-unguarded-kv-do — ADMIN_KV / Economy DO ném lỗi phải KHÔNG chết lượt chat. ① KV get throw ở hạn mức (npc-chat.js :36 cũ) → 200 ok, hạn mức mặc định {… | index, npc-chat, npc-chat-core |
| `scripts/test-persona-schema.mjs` | 175 | `test:npcai` |  | Test NPC-AI G0 · SCHEMA 20 PERSONA (mục 15 §15.5f; đặc tả mục 16 §16.3.2). Node thuần, không DOM — import thẳng module game. Chạy: node scripts/test-persona-schema.mjs | persona-data, npc-personas |
| `scripts/test-quan-auth.mjs` | 121 | `test:game:server` | có |  |  |
| `scripts/test-quan-mmo.mjs` | 328 | `test:mmo`, `test:game:server` | có |  | quan-room, protocol, estate-core, guild-core |
| `scripts/test-quan-protocol.mjs` | 187 | `test:mmo` |  |  | protocol, net |
| `scripts/test-quan-room-harden.mjs` | 156 | `test:hardening` |  | TEST gia cố error-handling TownShard (worker/quan-room.js) — chạy OFFLINE bằng node thuần, không mạng / không wrangler: mock 'cloudflare:workers' qua node:module › regist… | quan-room |
| `scripts/test-saga-core.mjs` | 1494 | `test:game:saga` |  | TEST SUITE: HÀNH TRÌNH LIÊN HOÀN — LÕI ĐÁNH GIÁ, CỔNG S+, MA TRẬN 360 ĐƯỜNG ĐI Chạy: node scripts/test-saga-core.mjs | state, life, coins, huyenhoc, auth-core, account, obstacles, terrain, … |
| `scripts/test-saga-waypoint.mjs` | 457 | `test:game:saga` |  | TEST SUITE: HÀNH TRÌNH LIÊN HOÀN — ĐỊNH TUYẾN ĐA TẦNG & CÔ LẬP TIÊN PHỦ T_NEAR Chạy: node scripts/test-saga-waypoint.mjs | world, terrain, homes, rooms, heaven, mansions, saga-data, saga-world, … |
| `scripts/test-saga-world-ui.mjs` | 988 | `test:game:saga` |  | TEST SUITE: HÀNH TRÌNH LIÊN HOÀN — VÒNG ĐỜI 3D/GPU, WAI-ARIA, CRISIS & ARIA-LIVE Chạy: node scripts/test-saga-world-ui.mjs | state, saga-state, saga-core, saga-world, saga-ui, characters |
| `scripts/test-save-conflict.mjs` | 248 | `test:game:recovery` |  | TEST H2 — CLOUD CONFLICT (account.js — nguồn chính hiện hành): · useCloud: backup CHUỖI GỐC sang khóa dẫn xuất từ storageKey («storageKey:cloudbak», MỘT khóa) TRƯỚC khi t… | account, auth-core |
| `scripts/test-save-feedback.mjs` | 100 | `test:game:recovery` |  | TEST H3 — SAVE-FAIL FEEDBACK: setItem ném lỗi ⇒ tín hiệu fail PHẢI lên UI. main.js cần DOM/three.js nên không import được trong Node — phần hành vi chạy trên module thuần… | state, save-health, main, account-ui |
| `scripts/test-story-gen.mjs` | 173 | `test:npcai` |  | Test story-gen.js — story generator cho khách procedural (docs/npc-ai/08 §8.7 khung + docs/npc-ai/16-chien-luoc-test.md §16.3.4): same-seed deterministic nguyên văn, tách… | story-gen, npc, map-rating |
| `scripts/test-studio-overhaul.mjs` | 572 | **không** | có | scripts/test-studio-overhaul.mjs — E2E Verification Suite (/goal) Verifies: A. Han-Viet dictionary coverage (>= 98% core verses, zero ASCII leaks) & Triple-Layer Citation… | admin, admin-ui |
| `scripts/test-terrain.mjs` | 39 | **không** |  |  | terrain |
| `scripts/test-tienphu.mjs` | 160 | **không** |  | Test tiên phủ Cửu Trọng Thiên (docs/TIEN-PHU-MANIFEST.md §9) — Node thuần: node scripts/test-tienphu.mjs · diện tích 4–5 × phủ Cung Vương · đảo không chồng, trong biên má… | tienphu/styles, tienphu/plan, tienphu/tower, heaven, mansions, tienphu/register, protocol, motion, … |
| `scripts/test-timeout-retry.mjs` | 223 | `test:hardening` |  | TEST GIỐC CHỜ UPSTREAM (thuần Node, KHÔNG mạng): helper fetchWithTimeout (worker/llm.js, functions/_proxy.js) cắt đúng hạn + hủy timer đủ cả nhánh thành/lỗi; sendEmail OT… | llm, auth, index |
| `scripts/test-visual-wow.mjs` | 354 | **không** | có | scripts/test-visual-wow.mjs Playwright RTX 4070 D3D11 Visual & Quantitative Audit (port 5348): 1. All 10 Day Master Spirit Archetype SVG Illustrations (甲..癸) valid & uniq… |  |
| `scripts/test-worker-fetch-catch.mjs` | 121 | `test:hardening` |  | Test offline cho lưới an toàn CUỐI của worker (harden-fetch-top-catch — worker/index.js): một throw không ai bắt trong fetch phải → 503 JSON {ok:false, err:'retry'} + Ret… | index, kv-safe |
| `scripts/test-worker-frontdoor-kv.mjs` | 168 | `test:hardening` |  | Test front-door worker/index.js + worker/admin.js: lỗi ADMIN_KV (get/put NÉM exception) phải hành xử Y NHƯ KV miss — mọi route (/, SPA route, /api/auth, /api/npc/chat, /z… | index, admin |
| `scripts/test-worker-log.mjs` | 187 | `test:hardening` |  | Test log có cấu trúc worker (harden-worker-structured-log) — chạy: node scripts/test-worker-log.mjs ① logErr/logInfo: MỘT dòng vật lý JSON {lvl,scope,msg,stack≤500,...ext… | log, x, index, npc-chat, quan-room, llm, admin |

## A2.3 Lệnh npm

| lệnh | chạy gì |
|---|---|
| `npm run dev` | vite --host :: |
| `npm run build` | vite build |
| `npm run preview` | vite preview |
| `npm run test` | node selftest.mjs && npm run test:hardening |
| `npm run test:hardening` | node --import ./scripts/cf-mock-register.mjs scripts/test-npc-chat-kv-guard.mjs && node scripts/test-kv-safe.mjs && node scripts/test-quan-room-harden.mjs && node scripts/test-auth-rpc-retry.mjs && node scripts/test-worker-fetch-catch.mjs && node scripts/test-… |
| `npm run test:game` | node scripts/test-game-state.mjs && node scripts/test-game-zheri.mjs && node scripts/test-game-dz.mjs && node scripts/test-game-halls.mjs && node scripts/test-game-progress.mjs && node scripts/test-game-vanmenh.mjs && node scripts/test-game-cosmetics.mjs && no… |
| `npm run test:game:i18n` | node scripts/test-game-i18n.mjs |
| `npm run test:game:seating` | node scripts/test-game-seating.mjs |
| `npm run test:game:facegen` | node scripts/test-game-facegen.mjs |
| `npm run test:game:saga` | node scripts/test-saga-core.mjs && node scripts/test-saga-waypoint.mjs && node scripts/test-saga-world-ui.mjs |
| `npm run test:game:career` | node scripts/test-career-core.mjs && node scripts/test-career-store.mjs && node scripts/test-career-integration.mjs && node scripts/test-career-locations.mjs && node scripts/test-career-finale.mjs && node scripts/test-career-world.mjs && node scripts/test-care… |
| `npm run test:game:recovery` | node scripts/test-hydrate-roundtrip.mjs && node scripts/test-game-recovery-state.mjs && node scripts/test-save-conflict.mjs && node scripts/test-game-recovery-account.mjs && node scripts/test-game-save-health.mjs && node scripts/test-save-feedback.mjs && node … |
| `npm run test:npcai` | node scripts/test-crisis.mjs && node scripts/test-persona-schema.mjs && node scripts/test-bark-pool.mjs && node scripts/test-story-gen.mjs && node scripts/test-map-rating.mjs && node scripts/test-game-ai-persona.mjs && node scripts/test-game-ai-model.mjs |
| `npm run docs:check` | node scripts/docs-game-lint.mjs |
| `npm run test:mmo` | node scripts/test-quan-protocol.mjs && node scripts/test-quan-mmo.mjs |
| `npm run test:game:server` | node scripts/test-quan-auth.mjs && node scripts/test-quan-mmo.mjs && node scripts/test-econ-accounts.mjs && node scripts/test-game-transfer-server.mjs |
| `npm run dev:mmo` | node scripts/dev-mmo.mjs |
| `npm run accuracy` | node scripts/classical-accuracy.mjs |
| `npm run deploy` | rm -rf dist && node scripts/build-seo-pages.mjs && vite build && npx wrangler deploy |
| `npm run deploy:worker` | npx wrangler deploy |
| `npm run build:corpus` | node scripts/build-corpus.mjs |
| `npm run build:ios` | node scripts/build-corpus.mjs && node scripts/ios-clean-outdir.mjs && vite build --mode ios && node scripts/ios-postbuild.mjs |
| `npm run verify:ios` | node scripts/verify-ios-build.mjs |
| `npm run verify:ios-path` | node scripts/verify-ios-review-path.mjs |
| `npm run cap:ios` | npm run build:ios && npx cap sync ios |
| `npm run preview:ios` | vite preview --outDir dist-ios --host 127.0.0.1 --port 5174 |
| `npm run build:edu` | node scripts/build-seo-pages.mjs && vite build --mode edu |

