<!-- TỆP SINH TỰ ĐỘNG bởi scripts/docs-game-gen.mjs — KHÔNG SỬA TAY. Sinh lại: node scripts/docs-game-gen.mjs -->
# A2 · Kiểm thử: danh sách bộ test

> Sinh từ mã nguồn. Khi một con số ở chương khác lệch với tệp này thì **tệp này (tức là mã đang chạy) thắng** và chương kia phải sửa.

Tổng **132** bộ test. **50** bộ không nằm trong lệnh npm nào. Lệnh npm trỏ tệp không tồn tại: **0**.

## A2.2 Bộ test

| tệp | dòng | trong lệnh npm | cần máy chủ dev | phạm vi (đầu tệp) | mô-đun được nhắc |
|---|---|---|---|---|---|
| `scripts/test-accounts-corrupt.mjs` | 86 | `test:hardening` |  |  | accounts |
| `scripts/test-achievements-long.mjs` | 138 | `test:game:recovery` |  |  | state, realm, progress |
| `scripts/test-admin-events-recent.mjs` | 146 | **không** |  |  | admin |
| `scripts/test-admin-kv-uncatch.mjs` | 179 | `test:hardening` |  |  | admin |
| `scripts/test-ai-admin-log.mjs` | 352 | **không** |  | TEST — WP4 (fix/ai-sai-2026-12-30): hai lỗi telemetry admin.js làm AI-log im lặng / mất history (+ round-2 soát ngược): T1 [ai-admin-log-throttle] /api/event, /api/feedba… | index, admin-ui |
| `scripts/test-ai-chart-facts.mjs` | 617 | **không** |  | [GÓI 2 — PHASE 2] TEST buildChartFacts — node thuần, qua analyze() THẬT của engine Corpus ≥ 300 lá (quét ngày/giờ/giới) — mỗi trường của facts khớp engine: · dung.primary… |  |
| `scripts/test-ai-chat-ux.mjs` | 433 | **không** | có |  |  |
| `scripts/test-ai-dayun-label.mjs` | 438 | **không** |  | language: Node ESM ¦ file: scripts/test-ai-dayun-label.mjs ¦ target: src/engine/ai.js — vùng dựng brief đại vận (dayunStr/gejuDayunBrief) [GÓI 1 PHASE 2] Cấu trúc trả lời… |  |
| `scripts/test-ai-facts-box.mjs` | 473 | **không** |  | language: Node ESM (mjs) ¦ file: scripts/test-ai-facts-box.mjs target: src/engine/chart-facts.js (parseFactsBox/validateDeclaredFacts) + src/engine/ai.js (askAI/streamRou… |  |
| `scripts/test-ai-log-error.mjs` | 309 | **không** | có | WP3 — TOOL log_error NÓI THẬT + PROMPT KHÔNG ÉP MODEL TỰ VIẾT «ĐÃ LOG». Bối cảnh (sự cố prod 28/12/2026): tool log_error cũ fetch fire-and-forget .catch(()=>{}) rồi trả l… | admin |
| `scripts/test-ai-main-flow.mjs` | 933 | **không** | có | WP5 — TEST LUỒNG CHÍNH AI TRANG CHỦ (trình duyệt thật, Playwright) Phủ 3 lỗi động đã xác nhận (C2: repro-a/repro-b, log-a/log-b) + 2 việc UI: H3 — đổi lá số giữa stream: … |  |
| `scripts/test-ai-neo-checker.mjs` | 714 | **không** |  | TEST NEO-CHECKER — chấm độ chuẩn neo-data của câu trả lời AI vs brief (src/engine/neo-checker.js). Vòng 1 (T1-T9): lỗi đo trên bản ghi 28/12/2026 — bắt oan trích điều kiệ… |  |
| `scripts/test-ai-repair.mjs` | 465 | **không** |  | language: Node ESM (mjs) ¦ file: scripts/test-ai-repair.mjs ¦ target: src/engine/ai.js (askAI — vòng tự sửa đúng 1 lần, kích hoạt bằng lệch két JSON deterministic) + src/… |  |
| `scripts/test-ai-stream-guard.mjs` | 345 | **không** |  | language: Node ESM (mjs) ¦ file: scripts/test-ai-stream-guard.mjs ¦ target: src/engine/ai.js — askAI/streamRound [WP6] GUARD TEST 5 lỗi (H1/H2/H6/H7/H9) qua askAI THẬT + … | index |
| `scripts/test-ai-strength-3fa.mjs` | 279 | **không** |  | scripts/test-ai-strength-3fa.mjs — WP1 kiểm thử HOÀ GIẢI verdict 3 pháp ↔ tổng hợp Lỗi: strength3Fa (3 pháp cổ) và analyzeStrength (tổng hợp, quyết Dụng Thần) từng mâu th… |  |
| `scripts/test-auth-rpc-retry.mjs` | 133 | `test:hardening` |  |  | auth, index |
| `scripts/test-auth-timeout.mjs` | 117 | `test:hardening` |  |  | auth |
| `scripts/test-bark-pool.mjs` | 96 | `test:npcai` |  |  | bark-pool, persona-data |
| `scripts/test-battu-gfx.mjs` | 485 | **không** | có |  |  |
| `scripts/test-career-chapter.mjs` | 759 | `test:game:career` |  |  | career/content, career/core, career/layout, career/interactions, career/story, career/store |
| `scripts/test-career-controller.mjs` | 1193 | `test:game:career` |  |  | career/content, career/layout, career/interactions, career/controller |
| `scripts/test-career-core.mjs` | 1419 | `test:game:career` |  |  | career/content, career/core, career/layout, career/interactions |
| `scripts/test-career-expansion.mjs` | 836 | `test:game:career` |  |  | career/content, career/layout, career/core, career/store |
| `scripts/test-career-finale.mjs` | 45 | `test:game:career` |  |  | career/content, career/core, career/finale |
| `scripts/test-career-integration.mjs` | 255 | `test:game:career` |  |  | rooms, obstacles |
| `scripts/test-career-locations.mjs` | 309 | `test:game:career` |  |  | career/locations, city4, rooms, boats, terrain, obstacles, batquai, court, … |
| `scripts/test-career-practice.mjs` | 1174 | `test:game:career` |  |  | career/content, career/interactions, career/core, career/store |
| `scripts/test-career-store.mjs` | 546 | `test:game:career` |  |  | career/store, career/profile, career/core, career/content |
| `scripts/test-career-world.mjs` | 718 | `test:game:career` |  |  | career/content, career/props |
| `scripts/test-crisis.mjs` | 97 | `test:npcai` |  |  | npc-chat |
| `scripts/test-css-hud-overlap.mjs` | 143 | **không** | có |  | saga-ui |
| `scripts/test-css-narrow.mjs` | 454 | `test:game:recovery` |  |  | markup, main, mount |
| `scripts/test-econ-accounts.mjs` | 103 | `test:game:server` | có |  | divination |
| `scripts/test-estate-aaa-full.mjs` | 507 | **không** |  |  | mansions, estate-layout, estate-levels, estate-level-physics, estate-decor, estate-core, protocol, motion, … |
| `scripts/test-game-ai-model.mjs` | 54 | `test:npcai` |  |  | ai-model, llm, features |
| `scripts/test-game-ai-persona.mjs` | 168 | `test:npcai` |  |  | features, npc-personas, persona-data |
| `scripts/test-game-amduc.mjs` | 59 | `test:game` |  |  | amduc, life, illness, jobs, guild-core, state |
| `scripts/test-game-auth.mjs` | 84 | `test:game` |  |  | auth-core, protocol, state |
| `scripts/test-game-batquai.mjs` | 196 | `test:game` |  |  | batquai, court, innerfill |
| `scripts/test-game-cases.mjs` | 122 | **không** |  |  | cases, state |
| `scripts/test-game-charfix.mjs` | 143 | **không** | có |  | characters, facegen/apply-face |
| `scripts/test-game-chat-contract.mjs` | 743 | **không** |  |  | llm, chat-store, i18n, i18n/pack-en, i18n/pack-zh, state, ai-model, fortune-ui, … |
| `scripts/test-game-chat-history.mjs` | 2938 | **không** |  |  | npc-chat, chat-store, llm, npc-chat-core, fortune-ui, master-ui, npc-chat-ui, i18n, … |
| `scripts/test-game-city-v4.mjs` | 354 | `test:game` |  |  | citylayout, terrain, waterways, items, batquai, protocol |
| `scripts/test-game-collide.mjs` | 145 | **không** |  |  | obstacles, batquai, collide |
| `scripts/test-game-cosmetics.mjs` | 123 | `test:game` |  |  | cosmetics, state, protocol, life, coins |
| `scripts/test-game-dz.mjs` | 68 | `test:game` |  |  | dz-case |
| `scripts/test-game-econ.mjs` | 337 | `test:game` |  |  | econ-data, inventory, production, market, cuisine, venue, civil, divination, … |
| `scripts/test-game-estate-upgrade.mjs` | 573 | **không** |  |  | mansions, estate-layout, estate-core, motion, obstacles, protocol, estate-levels, estate-level-physics, … |
| `scripts/test-game-estate.mjs` | 151 | `test:game` |  |  | estate, estate-core, homefs, state, protocol |
| `scripts/test-game-facegen.mjs` | 776 | `test:game:facegen` |  |  | facegen/facegen, facegen/apply-face, npc-variety, stations, characters, main, render3d |
| `scripts/test-game-fast-geometry.mjs` | 83 | **không** |  |  | fast-geometry |
| `scripts/test-game-fate.mjs` | 64 | `test:game` |  |  | fatequest, life, illness, vehicles, state |
| `scripts/test-game-fauna.mjs` | 80 | **không** |  |  | fauna/brain |
| `scripts/test-game-flight.mjs` | 46 | `test:game` |  |  | flight, flight-poses |
| `scripts/test-game-flora-hooks.mjs` | 47 | **không** |  |  | world3d |
| `scripts/test-game-flora-turf.mjs` | 389 | **không** |  |  | ground-tile, ground-tex |
| `scripts/test-game-flora-turf1k.mjs` | 70 | **không** |  |  | tienphu/lawn-turf |
| `scripts/test-game-flora.mjs` | 278 | **không** |  |  | flora/flora-core, flora/flora-shaders, flora/flora-zones, flora/flora, flora/flora-standin, world3d |
| `scripts/test-game-fortune.mjs` | 47 | **không** |  |  | fortune-npc, npc-personas |
| `scripts/test-game-goals-upgrade.mjs` | 128 | `test:game:recovery` |  |  | goals, progress |
| `scripts/test-game-halls.mjs` | 95 | `test:game` |  |  | halls, terrain, world |
| `scripts/test-game-heaven.mjs` | 75 | `test:game` |  |  | estate-core, estate, mansions, heaven, places-ui, obstacles, prison, guild-core, … |
| `scripts/test-game-homes-interaction.mjs` | 151 | **không** |  |  | homes, city4 |
| `scripts/test-game-homes.mjs` | 118 | `test:game` |  |  | homes, cityblocks, city4, citylayout, rooms, world, protocol |
| `scripts/test-game-huyenhoc.mjs` | 96 | `test:game` |  |  | huyenhoc, realm, luanhoi, amduc, life, state |
| `scripts/test-game-i18n.mjs` | 256 | `test:game`, `test:game:i18n` |  |  | i18n, i18n/pack-en, i18n/pack-zh |
| `scripts/test-game-illness.mjs` | 82 | `test:game` |  |  | illness, life, law, state |
| `scripts/test-game-impact-hooks.mjs` | 87 | **không** |  |  | fx-juice, main, motion |
| `scripts/test-game-impact.mjs` | 820 | **không** |  |  | motion, obstacles, bridges, waterways, terrain, terrain-mesh, impact/impact-core, impact/impact-recipes, … |
| `scripts/test-game-interior-map-hooks.mjs` | 97 | **không** |  |  | interior-map/index, interior-map/controller, map-ui, main, world3d |
| `scripts/test-game-items.mjs` | 114 | `test:game` |  |  | items, life, coins, shops, estate, state, batquai, city4, … |
| `scripts/test-game-jobs.mjs` | 243 | `test:game` |  |  | jobs, protocol, jobzones, guild-core |
| `scripts/test-game-law.mjs` | 137 | `test:game` |  |  | law, life, coins, state, collide, obstacles, protocol, terrain, … |
| `scripts/test-game-life.mjs` | 153 | `test:game` |  |  | life, jobs, lifeplaces, state, items, estate-core, coins |
| `scripts/test-game-load-stage.mjs` | 90 | **không** |  |  | loading/staged |
| `scripts/test-game-mansion.mjs` | 191 | `test:game` |  |  | mansions, cityblocks, citylayout, city4, batquai, estate-layout, terrain |
| `scripts/test-game-map.mjs` | 33 | **không** |  |  | map-ui |
| `scripts/test-game-maps.mjs` | 485 | **không** |  |  | mansions, estate-levels, rooms, estate-decor, tienphu/tower, tienphu/styles, items, i18n, … |
| `scripts/test-game-motion.mjs` | 217 | `test:game` |  |  | motion, obstacles, world, canals, terrain, movement, waterways, bridges |
| `scripts/test-game-npc-deep.mjs` | 111 | **không** |  |  | npc-deep, npc, halls |
| `scripts/test-game-npc-navigation.mjs` | 258 | **không** |  |  | npc-navigation, npc-nav, npcnav |
| `scripts/test-game-npc-variety.mjs` | 315 | `test:game` | có |  | npc-variety, batquai, cityblocks, city4, mansions, shops, npc, saga-world, … |
| `scripts/test-game-outfit-hooks.mjs` | 125 | **không** |  |  | accessories, effects, render3d |
| `scripts/test-game-outfits.mjs` | 558 | **không** |  |  | accessories, cosmetics, characters, render3d, npc-gear3d, wardrobe-ui |
| `scripts/test-game-progress.mjs` | 48 | `test:game` |  |  | progress, state |
| `scripts/test-game-quanghoc.mjs` | 510 | `test:game` |  |  | quanghoc/chunks, quanghoc/nhuom, quanghoc/moc-gen, quanghoc/nen, quanghoc/phuxa, mansions, quanghoc/nguoi-tho, quanghoc/nguoi-dau, … |
| `scripts/test-game-recovery-account.mjs` | 207 | `test:game:recovery` |  |  | account, state, auth-core |
| `scripts/test-game-recovery-state.mjs` | 182 | `test:game:recovery` |  |  | state, realm, luanhoi |
| `scripts/test-game-save-health.mjs` | 120 | `test:game:recovery` |  |  | save-health |
| `scripts/test-game-seating.mjs` | 525 | `test:game`, `test:game:seating` |  |  | quan-room, seating, protocol, net |
| `scripts/test-game-shops-aaa.mjs` | 355 | **không** | có |  | batquai, items, life, coins, shops, shop-catalog, shop-interiors, npc-variety, … |
| `scripts/test-game-sky.mjs` | 135 | **không** |  |  | terrain, obstacles, motion |
| `scripts/test-game-spawn.mjs` | 57 | **không** |  |  | spawn, tutorial, protocol |
| `scripts/test-game-state.mjs` | 241 | `test:game` |  |  | state, world, obstacles, court, protocol, quan-room |
| `scripts/test-game-terrain-skirt.mjs` | 76 | **không** |  |  | terrain-mesh, terrain |
| `scripts/test-game-thay-mo-rong.mjs` | 187 | **không** |  |  | gu-gongan, namhan, kinh-tu, que-ui |
| `scripts/test-game-titles.mjs` | 959 | `test:game` |  |  | titles-state, titles-data, titles-core, titles-ui, state, protocol, net, auth-core, … |
| `scripts/test-game-transfer-server.mjs` | 289 | `test:game:server` | có |  | transfer, economy, econ-core, auth-core, net |
| `scripts/test-game-transfer.mjs` | 464 | `test:game:recovery` |  |  | transfer, state |
| `scripts/test-game-upgrade-gates.mjs` | 259 | **không** | có |  | cityblocks3d, loading/staged, landmarks, assets, render3d, flora/flora, tienphu/lawn-turf, npc-gear3d, … |
| `scripts/test-game-vanmenh.mjs` | 112 | `test:game` |  |  | vanmenh, thaitue, state |
| `scripts/test-game-vehicles.mjs` | 71 | `test:game` |  |  | vehicles, life, illness, coins, state |
| `scripts/test-game-water.mjs` | 112 | `test:game` |  |  | terrain, canals, waterways, water, city4, citylayout, innerfill, batquai, … |
| `scripts/test-game-zheri.mjs` | 77 | `test:game` |  |  | zheri-case |
| `scripts/test-goals-path.mjs` | 148 | `test:game:recovery` |  |  | goals, state, realm, progress |
| `scripts/test-hydrate-roundtrip.mjs` | 134 | `test:game:recovery` |  |  | state, realm |
| `scripts/test-interactive-clean.mjs` | 438 | **không** | có |  |  |
| `scripts/test-kv-safe.mjs` | 155 | `test:hardening` |  |  | kv-safe, index, admin |
| `scripts/test-logevent-throttle.mjs` | 138 | `test:hardening` |  |  | llm, admin |
| `scripts/test-map-rating.mjs` | 107 | `test:npcai` |  |  | map-rating |
| `scripts/test-money-recovery.mjs` | 285 | `test:game:recovery` |  |  | econ-client, econ-core, state |
| `scripts/test-npc-chat-kv-guard.mjs` | 198 | `test:hardening` |  |  | index, npc-chat, npc-chat-core |
| `scripts/test-persona-schema.mjs` | 175 | `test:npcai` |  |  | persona-data, npc-personas |
| `scripts/test-quan-auth.mjs` | 121 | `test:game:server` | có |  |  |
| `scripts/test-quan-mmo.mjs` | 328 | `test:mmo`, `test:game:server` | có |  | quan-room, protocol, estate-core, guild-core |
| `scripts/test-quan-protocol.mjs` | 187 | `test:mmo` |  |  | protocol, net |
| `scripts/test-quan-room-harden.mjs` | 156 | `test:hardening` |  |  | quan-room |
| `scripts/test-saga-core.mjs` | 1494 | `test:game:saga` |  |  | state, life, coins, huyenhoc, auth-core, account, obstacles, terrain, … |
| `scripts/test-saga-waypoint.mjs` | 457 | `test:game:saga` |  |  | world, terrain, homes, rooms, heaven, mansions, saga-data, saga-world, … |
| `scripts/test-saga-world-ui.mjs` | 988 | `test:game:saga` |  |  | state, saga-state, saga-core, saga-world, saga-ui, characters |
| `scripts/test-save-conflict.mjs` | 248 | `test:game:recovery` |  |  | account, auth-core |
| `scripts/test-save-feedback.mjs` | 100 | `test:game:recovery` |  |  | state, save-health, main, account-ui |
| `scripts/test-story-gen.mjs` | 173 | `test:npcai` |  |  | story-gen, npc, map-rating |
| `scripts/test-studio-overhaul.mjs` | 572 | **không** | có |  | admin, admin-ui |
| `scripts/test-terrain.mjs` | 39 | **không** |  |  | terrain |
| `scripts/test-tienphu.mjs` | 160 | **không** |  |  | tienphu/styles, tienphu/plan, tienphu/tower, heaven, mansions, tienphu/register, protocol, motion, … |
| `scripts/test-timeout-retry.mjs` | 223 | `test:hardening` |  |  | llm, auth, index |
| `scripts/test-visual-wow.mjs` | 354 | **không** | có |  |  |
| `scripts/test-worker-fetch-catch.mjs` | 121 | `test:hardening` |  |  | index, kv-safe |
| `scripts/test-worker-frontdoor-kv.mjs` | 168 | `test:hardening` |  |  | index, admin |
| `scripts/test-worker-log.mjs` | 187 | `test:hardening` |  |  | log, x, index, npc-chat, quan-room, llm, admin |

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

