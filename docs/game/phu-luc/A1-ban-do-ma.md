<!-- TỆP SINH TỰ ĐỘNG bởi scripts/docs-game-gen.mjs — KHÔNG SỬA TAY. Sinh lại: node scripts/docs-game-gen.mjs -->
# A1 · Bản đồ mã: mô-đun → chương → bộ phận → test

> Sinh từ mã nguồn. Khi một con số ở chương khác lệch với tệp này thì **tệp này (tức là mã đang chạy) thắng** và chương kia phải sửa.

Tổng: **218 tệp game, 80032 dòng**; **14 tệp máy chủ**. Chưa gán chương: **0**.

## A1.1 Theo chương

| chương | tên | số tệp | số dòng |
|---|---|---|---|
| 10 | Thế giới | 41 | 13671 |
| 11 | Mệnh và nhân vật | 18 | 10708 |
| 12 | Bói toán và nội dung | 20 | 4152 |
| 13 | Đời sống | 4 | 663 |
| 14 | Việc làm | 23 | 6959 |
| 15 | Nhà ở và phương tiện | 15 | 5185 |
| 16 | Di chuyển | 8 | 1002 |
| 17 | Sản xuất, ẩm thực, kinh doanh | 10 | 1841 |
| 18 | Huyền học, tu luyện, luân hồi | 4 | 346 |
| 19 | Luật và hình phạt | 5 | 500 |
| 20 | Xã hội | 1 | 82 |
| 21 | NPC và AI | 16 | 7454 |
| 22 | Giao diện, điều khiển | 13 | 8519 |
| 30 | Kỹ thuật client | 34 | 17889 |
| 31 | Máy chủ, mạng, dữ liệu | 6 | 1061 |

## A1.2 Mô-đun game `src/game/`

Cột «test» lấy tự động: bộ test nào có nhắc tới tệp đó. Ô trống nghĩa là chưa có bộ test thuần nào đụng tới mô-đun.

| tệp | dòng | chương | bộ phận | vai trò (đầu tệp) | export | engine app | test |
|---|---|---|---|---|---|---|---|
| `accessories.js` | 696 | 11 | Client/3D |  | 6: disposeObject, buildMount, createOutfit, createTrailFx, createBoltFx, HAS_3D |  | game-outfit-hooks, game-outfits, game-upgrade-gates |
| `account-ui.js` | 118 | 31 | Backend + Client |  | 2: accountBody, chooseBody |  | save-feedback |
| `account.js` | 160 | 31 | Backend + Client |  | 1: createAccount |  | game-chat-history, game-recovery-account, saga-core, save-conflict |
| `ai-model.js` | 38 | 21 | AI/NPC + Nội dung |  | 8: GAME_AI_MODEL, ZAI_MODELS, ZAI_DEFAULT_MODEL, pickZaiModel, gameModelOnly, gameAiConfig, … |  | game-ai-model, game-chat-contract |
| `amduc.js` | 94 | 18 | Thiết kế game |  | 13: TIERS, NEED, PENALTY, tierOfStreak, adState, tier, … |  | game-amduc, game-huyenhoc |
| `archkit-style.js` | 342 | 30 | Client/3D |  | 9: styleMats, styledBuilding, styledPavilion, styledFence, styledGate, waterFeature, … |  |  |
| `archkit.js` | 296 | 30 | Client/3D |  | 11: roofMatOf, kit, plinth, hall, gateHouse, walls, … |  |  |
| `assets.js` | 596 | 30 | Client/3D | Nạp mô hình GLB (tạo bằng Meshy, nén bằng scripts/meshy-pack.mjs) — public/models/&lt;id>.glb - loadModel(id): tải 1 lần, cache; lỗi / thiếu file → null (game dùng mô hình procedural). - placeM | 26: enableKtx2, useKtx2, HD_IDS, hasLod, getModelQuality, setModelQuality, … |  | game-upgrade-gates |
| `audio.js` | 183 | 22 | Client/UI |  | 12: setSound, bell, knock, rattle, splash, paddle, … |  |  |
| `auth-core.js` | 124 | 31 | Backend + Client |  | 24: OTP_TTL_MS, OTP_TRIES, SESSION_DAYS, WS_TOKEN_MS, SAVE_MAX, SAVE_CHUNK, … |  | game-auth, game-recovery-account, game-titles, game-transfer-server, saga-core, save-conflict |
| `bark-pool.js` | 162 | 21 | AI/NPC + Nội dung | NPC-AI G0 · BARK-POOL — MỘT NGUỒN dữ liệu bark của quán (docs/npc-ai/ 15-lo-trinh-tich-hop.md §15.5b; khuôn hàm mục 05 §05.3; nguyên tắc một nguồn mục 04). Thuần JS, không DOM, không state,  | 3: pickBark, BARK_POOLS, DYNAMIC_STATION_POOLS |  | bark-pool |
| `batquai.js` | 284 | 10 | Thiết kế game + Client/3D |  | 33: OCT_A, TAN8, OCT_SIDE, OCT_V, WALL_T, RING_A, … |  | career-locations, game-batquai, game-city-v4, game-collide, game-items, game-mansion, game-npc-variety, game-shops-aaa, game-water |
| `batquai3d.js` | 443 | 10 | Thiết kế game + Client/3D |  | 12: BQ_AVAILABLE, place, baguaTexture, mats, octWall, cityGates, … |  |  |
| `boat-ui.js` | 135 | 16 | Thiết kế game + Client/3D |  | 3: DOCK_KEY, registerDocks, createBoatControl |  |  |
| `boats.js` | 156 | 16 | Thiết kế game + Client/3D |  | 14: BOAT_TYPES, TYPE_BY_IDX, typeId, RENT_MS, createBoat, hullPoints, … |  | career-locations, game-water |
| `boats3d.js` | 157 | 16 | Thiết kế game + Client/3D |  | 4: makeBoat, floatBoat, createFleet, makeBoatByIdx |  |  |
| `bridges.js` | 245 | 10 | Thiết kế game + Client/3D |  | 21: DECK_T, ARCH_R, ARCH_W, deckTop, localOf, cityBridges, … |  | game-impact, game-motion, game-water |
| `canals.js` | 107 | 10 | Thiết kế game + Client/3D |  | 19: MOAT, MOAT_LANE, AVE_CANAL, OUTLET, CANAL_BED, CANAL_CLEAR, … |  | game-motion, game-water |
| `case-ui.js` | 530 | 12 | Thiết kế game + Nội dung |  | 9: npcCaseBody, openMaster, classicalBody, classicalListBody, masteryHtml, zheriCaseBody, … | constants |  |
| `cases.js` | 233 | 12 | Thiết kế game + Nội dung | GIẢI ÁN — lõi chiều sâu của Huyền Quán (docs/GAME-MMO-PROMPT-PLAN.md §B2, P2). Khách NPC mang ngày sinh thật + câu hỏi đời thường; người chơi đi 6 bước luận, ĐÁP ÁN do engine cổ pháp tính (a | 26: WX, ADVICE_CARDS, tiaohouQuote, buildCase, STEP_WEIGHTS, STEP_ORDER, … | chart, constants, kb, classical-cases | game-cases |
| `characters.js` | 868 | 11 | Client/3D |  | 7: CHAR_ANIMS, WX_HSV, NPC_TINT, enableHd, setViewer, HEIGHT, … |  | game-charfix, game-facegen, game-outfits, saga-world-ui |
| `chat-store.js` | 482 | 21 | AI/NPC + Nội dung | CHAT-STORE — kho lịch sử hội thoại + sổ lượt trả lời chạy nền (game Huyền Quán). Hợp đồng: output/ai-chat-2026-11-25/DESIGN.md §1 · test: scripts/test-game-chat-history.mjs (T0–T16). · MỘT k | 13: PREFIX, PROBE_KEY, LIMITS, uidOf, ownerOf, chartKeyOf, … |  | game-chat-contract, game-chat-history |
| `citizens.js` | 188 | 21 | AI/NPC + Nội dung | DÂN THÀNH BÁT QUÁI — NPC từng khu (batquai.js › CITIZENS): đứng việc của mình hoặc đi lại trên đại lộ, quay nhìn + chào khi khách tới gần, nói câu theo vai (bark cục bộ, không qua mạng). Nhâ | 3: setCitizenCap, setHint, createCitizens |  |  |
| `city4.js` | 282 | 10 | Thiết kế game + Client/3D |  | 12: allHouses, phuPlots, isRemoved, villaPlots, streetListings, inPhuPlot, … |  | career-locations, game-homes-interaction, game-homes, game-items, game-mansion, game-npc-variety, game-water |
| `cityblocks.js` | 439 | 10 | Thiết kế game + Client/3D |  | 20: TRUNG_A, OUTER_GATE_W, BELT, VILLA_STREETS, GRAND_W, RINGS, … |  | game-homes, game-items, game-mansion, game-npc-variety |
| `cityblocks3d.js` | 985 | 10 | Thiết kế game + Client/3D |  | 13: outerWall, outerGates, WATER_GATE, houseScale, houseHeight, instancedSet, … |  | game-upgrade-gates |
| `citydress3d.js` | 1829 | 10 | Thiết kế game + Client/3D | ĐỒ PHỐ HUYỀN THÀNH v6 AAA (docs/THANH-MANIFEST.md §3.3, §3.7–3.10) — phố phường PBR bảo tàng: · bộ street-aaa.glb (Blender 5.2.4 PBR: ghế dài 3 mẫu, đôn 3 mẫu, đèn cột/đèn đá 3 mẫu, chậu/trụ | 5: TREE_SP, treeGeo, applySeason, cityDress, _test |  |  |
| `cityident3d.js` | 332 | 10 | Thiết kế game + Client/3D |  | 9: wardGates, wardPaving, shopSigns, setEstateLookup, estateSigns, setEstateOwner, … |  |  |
| `citylayout.js` | 618 | 10 | Thiết kế game + Client/3D |  | 26: CITY, FRONT_KINDS, STREET_TYPES, NGOAI, deckTop, lotCorners, … |  | game-city-v4, game-homes, game-mansion, game-water |
| `citylook.js` | 84 | 10 | Thiết kế game + Client/3D |  | 3: WARDS, wardName, houseLooks |  |  |
| `civil.js` | 82 | 20 | Thiết kế game + Backend |  | 15: H, TIERS, PHRASES, WAIT_REMARRY, civOf, cost, … |  | game-econ |
| `coins.js` | 78 | 13 | Thiết kế game |  | 11: XU, UNITS, fromDong, toDong, split, fmt, … |  | game-cosmetics, game-items, game-law, game-life, game-shops-aaa, game-vehicles, saga-core |
| `collide.js` | 318 | 30 | Client/3D |  | 8: footprintIdle, flushFootprints, solidifyCells, addFootprint, onFootprint, footprints, … |  | game-collide, game-law |
| `cosmetics.js` | 274 | 11 | Thiết kế game + Client/UI | TÀNG Y CÁC — trang phục, phụ kiện, hiệu ứng (docs/GAME-V2-THIET-KE.md §S13). Ô trang bị: phẩm phục · mũ/trâm · sau lưng · cầm tay · hào quang · vệt bước · ngự vật · khung tên. Bậc hiếm: Phàm | 24: SLOTS, RARITY, ITEMS, ITEM, DEFAULT_EQUIP, SETS, … |  | game-cosmetics, game-outfits |
| `court.js` | 215 | 10 | Thiết kế game + Client/3D |  | 18: U, toTile, COURT, inCourt, TERRACES, STAIRS, … |  | career-locations, game-batquai, game-state |
| `crashlog.js` | 118 | 30 | Client/3D |  | 8: crumb, hotCrumb, hotCount, setStatsProvider, frameTick, posTick, … |  |  |
| `crisis-ui.js` | 53 | 21 | AI/NPC + Nội dung | Khung khủng hoảng trong game — dùng chung cho khung hỏi thầy bói và khung trò chuyện NPC. Luật hiển thị: docs/npc-ai/11-khung-hoang-crisis.md §11.2–11.4 — giữ khung thoại, chữ đổi sang phông | 2: guardCrisis, crisisStrip | crisis |  |
| `cuisine.js` | 149 | 17 | Thiết kế game + Backend |  | 15: SKILL_STEPS, skillNorm, thucCan, cookWx, isCopy, quality, … |  | game-econ |
| `divination.js` | 125 | 12 | Thiết kế game + Nội dung |  | 16: D, RANKS, MIN_FEE, LEN, rankOf, EXAM, … |  | econ-accounts, game-econ |
| `dz-case.js` | 121 | 12 | Thiết kế game + Nội dung |  | 12: DZ_STEPS, DZ_TITLE, PALACES, PAN_NAME, STARS, GUAS, … | chart, zhai, fengshui-compass, xuankong | game-dz |
| `econ-client.js` | 85 | 17 | Thiết kế game + Backend |  | 3: LocalStore, TRANSFER_MESSAGES, createEcon |  | money-recovery |
| `econ-core.js` | 559 | 17 | Thiết kế game + Backend |  | 3: vnDay, AGE, EconEngine |  | game-econ, game-transfer-server, money-recovery |
| `econ-data.js` | 164 | 17 | Thiết kế game + Backend |  | 18: COLD, REGIONS, REGION_IDS, RECIPES, RECIPE_BY, CHEFS, … |  | game-econ |
| `econ-ui.js` | 377 | 17 | Thiết kế game + Backend |  | 3: TABS, TAB_OF_AT, econBody |  |  |
| `effects.js` | 218 | 11 | Client/3D |  | 1: createGiatri |  | game-outfit-hooks |
| `estate-core.js` | 173 | 15 | Thiết kế game + Backend |  | 28: TIERS, MAX_ITEMS, MAX_ITEMS_PHU, PHU_COUNT, estatePlanOfH, zonesOfH, … |  | estate-aaa-full, game-estate-upgrade, game-estate, game-heaven, game-life, quan-mmo, tienphu |
| `estate-decor.js` | 122 | 15 | Thiết kế game + Backend | City estate furniture overrides: - `est_save.o` (≤ 64 chars): base-25 digits packing two five-state slots (default, 3 designs, or stored away). - `est_save.k` (≤ 512 chars): sparse furniture | 13: ESTATE_STYLE_LABELS, ESTATE_DEFAULT, validEstateOptions, estateSlotChoice, changeEstateSlot, ESTATE_PROP_KINDS, … |  | estate-aaa-full, game-estate-upgrade, game-maps |
| `estate-layout.js` | 168 | 10 | Thiết kế game + Client/3D |  | 9: STYLES, TIEN_PLAN, PHU_PLAN, VILLA_STYLES, VILLA_DISTRICT_NAME, VILLAS_PER_DISTRICT, … |  | estate-aaa-full, game-estate-upgrade, game-mansion |
| `estate-level-physics.js` | 166 | 15 | Thiết kế game + Backend | Ground-floor exact3 wall boxes for a building or tower (shared with static boot colliders). Bounded strictly to Floor 0 [0, f0.y + f0.h - ESTATE_SLAB] so walls NEVER bleed vertically to Floo | 5: estateFloor0Walls, computeSlotCollider, registerEstatePropsPhysics, clearEstatePropsPhysics, registerEstateFloors |  | estate-aaa-full, game-estate-upgrade |
| `estate-levels.js` | 331 | 15 | Thiết kế game + Backend | Mặt cắt chơi được cho phủ/biệt thự trong thành (Chính Đường, Đông/Tây Sương, Nhà Khách, Vọng Lâu / Tháp đa tầng và 240 Biệt Thự). Cùng số đo cho sàn render, vật cản, bảng bản vẽ kiến trúc và | 10: ESTATE_SLAB, levelPoint, levelLocal, intersectsEstateRect, palladianPorticoSpec, westGroundLoggiaSpec, … |  | estate-aaa-full, game-estate-upgrade, game-maps |
| `estate-sites.js` | 1119 | 15 | Thiết kế game + Backend | Bản quy hoạch kiến trúc & phong thủy riêng cho toàn bộ 256 khuôn viên nội thành (16 Biệt Phủ mở rộng 9.984–16.128 m² + 240 Biệt Thự 418 m²). Mọi tọa độ tính theo mét trong hệ trục cục bộ lô  | 1: composeEstateSite |  |  |
| `estate-tower-levels.js` | 220 | 15 | Thiết kế game + Backend | Playable secondary towers (all 16 Biệt Phủ). All rectangles are building-local metres, +z faces the 2.4 m entrance and y is the exact walking surface. Independent of estate-levels.js, which  | 2: TOWER_FOOTPRINT, estateTowerLevels |  |  |
| `estate-walk-ui.js` | 990 | 15 | Thiết kế game + Backend | Estate walkthrough panels. The drawings are explanatory; gameplay remains 3D. estateLiftBody({ floors, cur, go }) estateObjectBody({ name, location, description, actionLabel, action, variant | 3: estateLiftBody, estateObjectBody, estatePlanBody |  |  |
| `estate.js` | 59 | 15 | Thiết kế game + Backend | NHÀ RIÊNG — danh sách nhà rao bán, giá, hợp mệnh, mã hoá bố cục đồ đạc, kiểm tra bài trí. Thuần JS, tất định (máy chủ worker/estate.js và test Node dùng chung). Chủ sở hữu do máy chủ giữ (Es | 8: listings, listing, fitStars, FIT_TEXT, roomOf, isPhu, … |  | game-estate, game-heaven, game-items |
| `fast-geometry.js` | 61 | 30 | Client/3D | BIẾN ĐỔI ĐỈNH THEO KHỐI — thay 3 hàm của THREE.BufferAttribute (applyMatrix4, applyNormalMatrix, transformDirection) bằng bản tính thẳng trên mảng. Kết quả phải Y HỆT hàm gốc (test so từng g | 1: installFastGeometry |  | game-fast-geometry |
| `fatequest.js` | 103 | 14 | Thiết kế game + Backend |  | 13: HOURS, HOUR_TEXT, inHours, QUESTS, PERK, DAY_MIN, … |  | game-fate |
| `features.js` | 58 | 11 | Thiết kế game + Client/UI |  | 4: IOS, FEATURES, TEXT, hasStation |  | game-ai-model, game-ai-persona |
| `flight-poses.js` | 63 | 16 | Thiết kế game + Client/3D |  | 2: POSES, poseOf |  | game-flight |
| `flight.js` | 40 | 16 | Thiết kế game + Client/3D |  | 9: FS, FS_NAME, TAKEOFF_S, rarityBonus, SPEED_CAP, newFlight, … |  | game-flight |
| `forest.js` | 151 | 30 | Client/3D |  | 2: FOREST_Q, createForest |  |  |
| `fortune-npc.js` | 118 | 12 | Thiết kế game + Nội dung |  | 7: GUEST_DAILY, MASTERS, MASTER_OF_STATION, chartSource, framedQuestion, useGuestQuota, … |  | game-fortune |
| `fortune-ui.js` | 71 | 12 | Thiết kế game + Nội dung |  | 3: playerChart, fortuneBody, openFortune |  | game-chat-contract, game-chat-history |
| `fx-creatures.js` | 414 | 30 | Client/3D | HUYỀN QUÁN — SINH VẬT AMBIENT (thợ sinh vật & juice; docs/GAME-SIEU-THUC-THIET-KE.md §sinh vật) Không physics engine — CPU chỉ compose ma trận instance (pattern skyLanterns render3d.js:1261- | 3: flapMaterial, craneGeometry, createCreatures |  |  |
| `fx-foliage.js` | 157 | 30 | Client/3D | HUYỀN GIỚI — GIÓ LÁ THỐNG NHẤT WIND-V2 (docs/GAME-SIEU-THUC-THIET-KE.md §2.1–2.2, §4.3). • WIND: một bộ uniform dùng chung { uT, uDir, uGust } — hướng LẤY ĐÚNG water.wind(t) (cùng nguồn với  | 6: WIND, tickWind, applyWindV2, windDepthMat, windifyForest, sweepCityWind |  |  |
| `fx-juice.js` | 325 | 30 | Client/3D | HUYỀN QUÁN — JUICE NGƯỜI CHƠI (thợ sinh vật & juice; docs/GAME-SIEU-THUC-THIET-KE.md §juice) Không physics engine — hiệu ứng rẻ, tắt được bằng lowQuality (ctx.cheap): • land(v): đáp đất — 6  | 5: land, applyCamFx, sitKick, sitDip, createJuice |  | game-impact-hooks |
| `game.css` | 717 | 22 | Client/UI |  | 0 |  | css-narrow |
| `gen.js` | 80 | 30 | Client/3D |  | 2: gen, genBusy |  |  |
| `gen.worker.js` | 36 | 30 | Client/3D |  | 0 |  |  |
| `goals-ui.js` | 62 | 11 | Thiết kế game + Client/UI | Thân tab «Con đường của bạn» — DOM thuần, không phụ thuộc stations.js hay state.js. Nút chỉ điều hướng qua api.openProgressGoal(action), không sửa state/cấp thưởng. | 1: goalsBody |  |  |
| `goals.js` | 168 | 11 | Thiết kế game + Client/UI | Con đường của bạn: tối đa ba gợi ý cá nhân, không ghi state hay cấp thưởng. Không gọi realmState/phapState/adLevel/homeState hoặc import state.js/stations.js. | 4: realmIdxMirror, LONG_ACHIEVEMENTS, progressMilestones, goalsFor |  | game-goals-upgrade, goals-path |
| `grass.js` | 175 | 30 | Client/3D | HUYỀN GIỚI — cỏ thật quanh người chơi (thay «thảm xanh» phẳng). • Hàng chục nghìn khóm cỏ, mỗi khóm 3–5 ngọn cong, vuốt nhọn, gốc tối ngọn sáng. • Vị trí xoay vòng (toroidal) theo người chơi | 2: GRASS_Q, createGrass |  |  |
| `ground-tex.js` | 428 | 30 | Client/3D |  | 10: GROUND_LAYERS, groundLayersData, paveData, waterNormalData, layersTexture, placeholderArray, … |  | game-flora-turf |
| `ground-tile.js` | 239 | 30 | Client/3D | HUYỀN GIỚI — tile cỏ bake Blender thay lớp cỏ vẽ tay (public/models/flora-turf-alb.webp + flora-turf-h.png, 512², liền mạch đúng 3,2 m — docs/designs/CO-THAT-VA-NHAN-VAT-BLENDER-2026-11-25.m | 11: TURF, validGroundTile, resampleArea, heightTargets, fitHeightRemap, tileToLayer, … |  | game-flora-turf |
| `gu-gongan.js` | 143 | 12 | Thiết kế game + Nội dung | ĐƯỜNG THẦY · TAB «ÁN CỔ» (docs/GAME-THIET-KE-CHOT.md P0-1) — đọc án cổ 命例, tự đoán 2–3 bước rồi ĐỐI CHIẾU HAI PHÁN: cổ pháp nguyên văn vs engine tự tiêu (analyzeSummary — classical-runner.js | 3: gradeGongan, compareCase, buildGongan | classical-cases, classical-runner, anti-manipulation-data, constants | game-thay-mo-rong |
| `guild-core.js` | 368 | 14 | Thiết kế game + Backend | SỔ VIỆC LÀM (thuần JS, chạy được cả trong worker) — chỗ làm có hạn, ca làm, chấm lương, sổ tiền công. worker/guild.js bọc lớp này trong Durable Object `Guild` (một bản toàn cục, như Estate); | 15: CMINE, ORE, ORE_NODES, cmineSpawn, inCMine, workplaces, … |  | game-amduc, game-econ, game-heaven, game-jobs, quan-mmo |
| `halls.js` | 333 | 12 | Thiết kế game + Nội dung |  | 13: gradeStep, totalOf, buildDieuHau, quoteBank, buildThuVien, hehunTags, … | chart, han-nuan, hehun, ziwei, mangpai, constants, kb | game-halls, game-npc-deep |
| `haptics.js` | 30 | 22 | Client/UI |  | 2: buzz, lockPortrait |  |  |
| `heaven.js` | 138 | 10 | Thiết kế game + Client/3D | CỬU TRỌNG THIÊN (thuần JS, tất định — docs/TIEN-PHU-MANIFEST.md §2; trước đó NHA-DIADIEM-MANIFEST §2): chín đảo trời ở dải không gian phía Đông, mỗi đảo một TIÊN PHỦ 520 × 520 m (gấp 4,42 ph | 7: HEAVEN, THIEN_THE, inHeaven, heavenLayout, tienPlot, plazaLanterns, … |  | game-heaven, saga-waypoint, tienphu |
| `heaven3d.js` | 308 | 10 | Thiết kế game + Client/3D |  | 1: createHeaven |  |  |
| `home-edit.js` | 215 | 15 | Thiết kế game + Backend |  | 1: homeEditBody |  |  |
| `homefs.js` | 79 | 15 | Thiết kế game + Backend |  | 3: sectorOf, scoreHome, warmReward |  | game-estate, game-shops-aaa |
| `homes.js` | 145 | 10 | Thiết kế game + Client/3D |  | 7: FORTUNE_ROTA, enterables, doorOfRoom, doorNear, houseAt, knockReply, … |  | game-homes-interaction, game-homes, saga-waypoint |
| `hud-narrow.css` | 127 | 22 | Client/UI |  | 0 |  | css-hud-overlap |
| `huyenhoc.js` | 71 | 18 | Thiết kế game |  | 16: AD_LEVELS, NG_LEVELS, adLevel, ngLevel, ngWords, addNghiep, … |  | game-huyenhoc, saga-core |
| `i18n.js` | 642 | 22 | Client/UI | HUYỀN QUÁN — Hệ thống đa ngôn ngữ 3 thứ tiếng (Tiếng Việt · English · 中文) - Mặc định: `vi` (thuần Việt 100%, không sót ký tự ngoại ngữ). - Hỗ trợ chuyển đổi tức thì giữa `vi` / `en` / `zh` k | 21: LANGS, LANG_STORAGE_KEY, LANG_INFO, getLang, getLocale, L, … |  | game-chat-contract, game-chat-history, game-i18n, game-maps, game-npc-variety, game-titles |
| `illness.js` | 183 | 13 | Thiết kế game |  | 23: ILLS, EXAM, CURE_MS, SELF_HEAL_H, DEBT_RATE, illState, … |  | game-amduc, game-fate, game-illness, game-vehicles |
| `incense3d.js` | 100 | 10 | Thiết kế game + Client/3D |  | 1: createIncense |  |  |
| `innerfill.js` | 114 | 10 | Thiết kế game + Client/3D |  | 2: occupancy, innerHouses |  | game-batquai, game-items, game-water |
| `interior-build.js` | 934 | 30 | Client/3D |  | 3: furnishZone, makeZoneCtx, createRoomBuilder |  | game-npc-variety, game-shops-aaa |
| `interior.js` | 679 | 10 | Thiết kế game + Client/3D |  | 2: VILLA_ROOMS, createInteriors | taisui-general | saga-waypoint |
| `inventory.js` | 140 | 17 | Thiết kế game + Backend |  | 17: BAG_MAX, freshness, checkpoint, newStack, rot, merge, … |  | game-econ |
| `items.js` | 275 | 15 | Thiết kế game + Backend |  | 22: WX_NAME, SHOP_TYPES, ITEMS, resolveSpecialtyItem, ITEM, itemsOfShop, … |  | game-chat-history, game-city-v4, game-items, game-life, game-maps, game-shops-aaa |
| `jobplaces.js` | 42 | 10 | Thiết kế game + Client/3D |  | 3: CART, BOSS, registerJobPlaces |  |  |
| `jobplaces3d.js` | 83 | 10 | Thiết kế game + Client/3D |  | 2: createJobPlaces, makeParcel |  |  |
| `jobs.js` | 173 | 14 | Thiết kế game + Backend |  | 22: relation, REL, HOUR_LUCK, JOBS, riskOf, settle, … |  | game-amduc, game-jobs, game-life |
| `jobzones.js` | 65 | 14 | Thiết kế game + Backend |  | 5: zones, inZone, moonAge, isRam, open |  | game-jobs |
| `kinh-tu.js` | 43 | 12 | Thiết kế game + Nội dung | ĐƯỜNG THẦY · TAB «CHỌN KINH» (docs/GAME-THIET-KE-CHOT.md P0-1) — Đạo Tạng gợi kinh theo Dụng Thần + cách cục + việc đang hỏi. Module thuần logic, không DOM. Engine: suggestDaozangChartAware  | 1: kinhTu | daozang-data | game-thay-mo-rong |
| `landmarks.js` | 750 | 10 | Thiết kế game + Client/3D |  | 1: createLandmarks |  | game-upgrade-gates |
| `law-ui.js` | 77 | 19 | Thiết kế game |  | 5: sentenceLine, lawBookBody, verdictBody, wardenBody, overseerBody |  |  |
| `law.js` | 134 | 19 | Thiết kế game |  | 22: FINE_XU, GATE_FACTOR, PERMA_AT, RESPAWN_MS, ARTICLES, lawState, … |  | game-illness, game-law |
| `lean.js` | 81 | 30 | Client/3D |  | 7: IOS, LEAN, leanGeometry, leanTree, capBitmaps, GPUFREE, … |  |  |
| `life-ui.js` | 168 | 13 | Thiết kế game |  | 5: fmtVan, vitalsBody, menuBody, dormBody, sleepOverlay |  |  |
| `life.js` | 234 | 13 | Thiết kế game |  | 37: START_VAN, LUONG, RATE, NIGHT_WAKE, OFFLINE, ACT, … |  | game-amduc, game-chat-history, game-cosmetics, game-fate, game-huyenhoc, game-illness, game-items, game-law, game-life, game-shops-aaa, game-vehicles, saga-core |
| `lifeplaces.js` | 39 | 10 | Thiết kế game + Client/3D |  | 9: KEY, STALL, DORM, WELL, TAVERN_DOOR, SPOTS, … |  | game-life |
| `lifeplaces3d.js` | 66 | 10 | Thiết kế game + Client/3D |  | 2: createLifePlaces, makeYoke |  |  |
| `lights.js` | 40 | 30 | Client/3D |  | 6: LIGHTS, GLOW_MATS, addLight, removeRoomLights, addGlow, glowAll |  |  |
| `lotus.js` | 166 | 30 | Client/3D |  | 4: waterSurface, lotusLife, updateLotus, disposeLotus |  |  |
| `luanhoi.js` | 90 | 18 | Thiết kế game |  | 12: PATHS, STARVE_LOW, causeOf, dying, weigh, pathFor, … |  | game-huyenhoc, game-recovery-state |
| `main.js` | 3259 | 30 | Client/3D |  | 1: startGame | daily | css-narrow, game-facegen, game-impact-hooks, game-interior-map-hooks, save-feedback |
| `mansion3d.js` | 787 | 10 | Thiết kế game + Client/3D |  | 1: createMansions |  |  |
| `mansions.js` | 916 | 10 | Thiết kế game + Client/3D |  | 13: DOOR_W, estates, mansions, estateByH, mansion, toLocal, … |  | estate-aaa-full, game-estate-upgrade, game-heaven, game-mansion, game-maps, game-npc-variety, game-water, saga-waypoint, tienphu |
| `map-rating.js` | 91 | 12 | Thiết kế game + Nội dung | MAP RATING 6 MỨC → TỪ MỀM (docs/npc-ai/06-bo-loc-hau-xu-ly-v1-v8.md §6.2 — pseudo-code «mẫu bắt buộc»; docs/GAME-NPC-AI-THIET-KE-DAY-DU.md G0 mục 15.5d) — helper thuần: 6 mức rating lưu niên | 8: FORBIDDEN, RATING_LEVELS, TONE_OF, SOFT_LABELS, TONE_ORDER, softenRatings, … |  | map-rating, story-gen |
| `map-ui.js` | 485 | 22 | Client/UI | BẢN ĐỒ HUYỀN THÀNH (v4) — bản đồ chi tiết kiểu game nhập vai lớn (Genshin / WoW / GTA): · toàn màn hình, KÉO để di, LĂN chuột / chụm 2 ngón để phóng (từ cả thành 4,25 km tới từng căn nhà) ·  | 9: LAYERS, mapData, resolveMapQuestPin, drawMap, searchMap, hitMap, … |  | game-interior-map-hooks, game-map, game-maps |
| `market.js` | 44 | 17 | Thiết kế game + Backend |  | 14: DAY, BAND, baseXu, refPrice, band, saleFee, … |  | game-econ |
| `markup.js` | 67 | 22 | Client/UI | Khung HTML của game — chèn vào bất kỳ host nào (game.html trên web, overlay trong vỏ iOS). | 1: gameMarkup |  | css-narrow |
| `master-ui.js` | 287 | 12 | Thiết kế game + Nội dung | THẦY LUẬN (AI) — dùng nguyên bộ AI của app (../engine/ai.js: askAI stream + tool tra cứu, tóm tắt lá số đã tính, «não» suy luận) + tự chấm Neo (../engine/neo-checker.js). Trong game: thầy tr | 4: loadEngine, preloadEngine, optionalImport, masterChatBody |  | game-chat-contract, game-chat-history |
| `models.js` | 780 | 30 | Client/3D |  | 33: U, toWorld, toTile, materials, mesh, mergeStatic, … |  |  |
| `motion.js` | 294 | 16 | Thiết kế game + Client/3D |  | 11: G, SPRINT, WADE, SWIM_V, FLOAT, SWIM, … |  | estate-aaa-full, game-estate-upgrade, game-impact-hooks, game-impact, game-motion, game-sky, tienphu |
| `mount.js` | 125 | 30 | Client/3D | Điểm gắn game dùng chung; mỗi origin chỉ một thẻ chơi để không ghi đè bản lưu. | 2: installMobileFrameZoomLock, mountGame |  | css-narrow |
| `movement.js` | 34 | 16 | Thiết kế game + Client/3D |  | 5: WATER_WALK, DROWN_HP, waterWalkOf, spendWaterWalk, FX_CODE |  | game-motion |
| `names.js` | 39 | 21 | AI/NPC + Nội dung | Tên khách ngẫu nhiên kiểu Sansa ("Mây Thong Thả") + câu tĩnh tâm cho Lư Hương. | 2: randomName, CALM_LINES |  |  |
| `namhan.js` | 70 | 12 | Thiết kế game + Nội dung | ĐƯỜNG THẦY · TAB «NĂM HẠN CỦA BẠN» (docs/GAME-THIET-KE-CHOT.md P0-1) — đại vận đang đi + chủ đề thập niên + 5 năm tới, luận từ lá số CỦA NGƯỜI CHƠI (R do stations.js:709-713 truyền sẵn qua c | 3: SOFT_RATING, softRating, buildNamHan | liunian-pro, dayun-god, remedy-fate | game-thay-mo-rong |
| `net.js` | 352 | 31 | Backend + Client |  | 2: pid, createNet |  | game-seating, game-titles, game-transfer-server, quan-protocol |
| `npc-chat-core.js` | 194 | 21 | AI/NPC + Nội dung | NPC HỘI THOẠI BẰNG LLM — phần THUẦN (P6, test Node). Đặc tả §8. · Lọc đầu vào (≤ 300 ký tự, bỏ ký tự điều khiển, chặn thô tục) → định tuyến ý định: xã giao (cache theo NPC × ý định × bậc thi | 16: MAX_IN, cleanInput, route, cacheable, affTier, cacheKey, … |  | game-chat-history, game-econ, npc-chat-kv-guard |
| `npc-chat-ui.js` | 267 | 21 | AI/NPC + Nội dung | KHUNG TRÒ CHUYỆN VỚI NPC (P6) — gõ tự do (≤ 300 ký tự), NPC trả lời bằng LLM qua /api/npc/chat. Thẻ hành động do máy chủ đã duyệt (báo giá trong khung 80–110%, mời làm công, cho chịu, gợi ý  | 1: chatBody |  | game-chat-history |
| `npc-deep.js` | 54 | 12 | Thiết kế game + Nội dung | BƯỚC «NĂM NAY» CHO 4 SẢNH NGHỀ (docs/GAME-THIET-KE-CHOT.md P0-2) — hàm thuần npcDeep(R, nowYear): nhận LÁ SỐ KHÁCH đã có sẵn ở builder (R = npcR(npc, year), halls.js:26) và luận lưu niên năm | 2: TONE_OF, npcDeep | liunian-pro, remedy-fate | game-npc-deep |
| `npc-gear3d.js` | 712 | 11 | Client/3D | PHỤ KIỆN & ĐẠO CỤ 3D CHO NPC (public/models/npc-gear-aaa.glb — 24 món Blender PBR). Bám theo vị trí thế giới của xương Meshy (Head / head_end / headfront / Spine02 / neck / RightHand) chuyển | 8: measureHeadBind, getHeadProbe, trianglesToKeep, trimmedGeometry, helmetSeat, bandGeometry, … |  | game-outfits, game-upgrade-gates |
| `npc-navigation.js` | 205 | 21 | AI/NPC + Nội dung | Local NPC navigation: no renderer, world, or obstacle-registry dependency. blocked(x, z, y) must test the NPC BODY (true = obstructed); ground(x, z) returns the foot height. Optional segment | 4: npcSegmentClear, planNpcPath, settleNpc, advanceNpc |  | game-npc-navigation |
| `npc-personas.js` | 156 | 21 | AI/NPC + Nội dung | NPC-AI G0 · NPC-PERSONAS — module THUẦN (không DOM, không state, không mạng) của chuỗi persona Huyền Quán (docs/npc-ai/04-kien-truc-persona-object.md §4.4.1; lộ trình docs/npc-ai/15-lo-trinh | 4: personaAiAllowed, getPersona, personaSystemPrompt, personaBark |  | game-ai-persona, game-fortune, persona-schema |
| `npc-variety.js` | 875 | 21 | AI/NPC + Nội dung | ĐỊNH DANH & ĐA DẠNG HOÁ NPC TOÀN CẦU (thuần JS — 0 Three.js / 0 DOM). - 64 bảng màu 8 họ hài hoà (60-30-10, 0 neon, 0 đen thuần). - Kho > 20.000 tên thuần Việt phân giới/tuổi + khớp tuyệt đố | 26: hashStr, seededRng, RIG_META, MALE_RIGS, FEMALE_RIGS, ALL_RIGS, … |  | game-facegen, game-npc-variety, game-shops-aaa |
| `npc.js` | 71 | 21 | AI/NPC + Nội dung |  | 3: hashSeed, rng, makeNpc |  | game-npc-deep, game-npc-variety, story-gen |
| `obstacles.js` | 520 | 30 | Client/3D |  | 53: CELL, addBlock, markSolidCell, unmarkSolidCell, staticSolidCell, cellOf, … |  | career-integration, career-locations, game-collide, game-estate-upgrade, game-heaven, game-impact, game-law, game-motion, game-sky, game-state, saga-core, tienphu |
| `perf.js` | 30 | 30 | Client/3D | Đo giật khung (công cụ phát triển): đoạn việc nào chiếm luồng chính > 8 ms thì ghi lại. Xem trong console: __perf.top() — gộp theo tên, sắp theo tổng thời gian. | 2: record, span |  |  |
| `persona-data.js` | 1122 | 21 | AI/NPC + Nội dung | NPC-AI G0 · PERSONA-DATA — dữ liệu 20 persona canon + PERSONA-CHUNG 10 luật (docs/npc-ai/04-kien-truc-persona-object.md §4.1/§4.2; hồ sơ 17–36; lộ trình docs/npc-ai/15-lo-trinh-tich-hop.md § | 24: PERSONA_CHUNG_LUAT, PERSONA_CHUNG_10_LUAT, PERSONA_VAN_COC, PERSONA_KHONG_TIENSINH, PERSONA_THAY_TUBINH, PERSONA_TRUONG_THIEN_SU, … |  | bark-pool, game-ai-persona, persona-schema |
| `places-ui.js` | 419 | 22 | Client/UI | MENU «ĐỊA ĐIỂM» (NHA-DIADIEM-MANIFEST §3) — thay «Các gian & sảnh nghề»: chia theo NHU CẦU, gần nhất trước (kiểu «Find NPC» của Black Desert: tìm theo chức năng, chọn là đi tới nơi gần nhất) | 4: TABS, placesTravelBlockReason, rowsOf, placesBody |  | game-heaven, game-law |
| `prison.js` | 73 | 19 | Thiết kế game |  | 8: JAIL, MINE, ORES, CELLS, jailSpawn, mineSpawn, … |  | game-heaven, game-law |
| `prison3d.js` | 93 | 19 | Thiết kế game |  | 1: createPrison |  |  |
| `production.js` | 117 | 17 | Thiết kế game + Backend |  | 15: SEASON, inSeason, plotsOf, rent, extend, plant, … |  | game-econ |
| `progress.js` | 59 | 11 | Thiết kế game + Client/UI |  | 10: xpFor, levelOf, effLevel, GIATRI, WX_GIATRI, vipActive, … |  | achievements-long, game-goals-upgrade, game-progress, goals-path |
| `protocol.js` | 291 | 31 | Backend + Client |  | 44: allowedTitle, VERSION, ROOM_CAP, MAX_ROOMS, MOVE_HZ, MSG_PER_SEC, … |  | estate-aaa-full, game-auth, game-city-v4, game-cosmetics, game-econ, game-estate-upgrade, game-estate, game-heaven, game-homes, game-jobs, game-law, game-seating, game-spawn, game-state, game-titles, … |
| `que-ui.js` | 312 | 12 | Thiết kế game + Nội dung | THẦY GIẢI QUẺ (docs/GAME-V2-THIET-KE.md §S6 + docs/GAME-THIET-KE-CHOT.md P0-1) — 5 phép của trang chính, cùng engine: Mai Hoa Dịch Số (theo giờ / theo 2 số) · Lục Hào (gieo 3 xu × 6) · Tiểu  | 1: queBody | meihua, liuyao, xiaoliuren, jinkoujue, qiuqian, hexagram-meaning | game-thay-mo-rong |
| `raze.js` | 123 | 19 | Thiết kế game |  | 7: initRaze, targetNear, strike, applyRazed, tickRaze, razedCount, … |  |  |
| `realm.js` | 91 | 18 | Thiết kế game |  | 14: REALMS, realmState, effectiveLevel, realmOf, canBreak, breakthrough, … |  | achievements-long, game-huyenhoc, game-recovery-state, game-titles, goals-path, hydrate-roundtrip |
| `render.js` | 337 | 30 | Client/3D | HUYỀN QUÁN — vẽ sân quán bằng canvas (pixel art sinh bằng code, không file ảnh). Đơn vị vẽ = ô (TILE px logic); ctx đã scale sẵn theo độ phân giải màn hình. | 5: ROBE, nightLevel, drawPlayer, createRenderer, clientToTile |  |  |
| `render3d.js` | 2292 | 30 | Client/3D |  | 1: create3D | crisis | game-facegen, game-outfit-hooks, game-outfits, game-upgrade-gates |
| `river3d.js` | 682 | 10 | Thiết kế game + Client/3D | THỦY ĐẠO & CẦU SÔNG 3D (river3d.js · bridges.js · waterways.js): · Sông Huyền Hà + Nam Khê chảy xuyên phía Nam Bát Quái Thành giữa bờ kè đá đứng (vật liệu lặp PBR theo mét archcity/mats.js + | 7: bridgeBody, bridgeRails, riverBridgeBody, bridgeLanternPiers, QUAY_WALL_CLEAR, isQuaySegmentInCity, … |  |  |
| `roads.js` | 94 | 10 | Thiết kế game + Client/3D |  | 8: CITY_R, roadPath, roadLines, FIELD_OUT, FIELD_IN, FIELD_RANGE, … |  |  |
| `roomgrid.js` | 15 | 10 | Thiết kế game + Client/3D |  | 5: COLS, SLOT_EST, slotOrigin, SHOP_SIZE, shopSize |  |  |
| `rooms.js` | 108 | 10 | Thiết kế game + Client/3D |  | 19: TEMPLE_NB, roomSpecs, roomByKey, roomAtDyn, insideOf, exitOf, … |  | career-integration, career-locations, estate-aaa-full, game-homes, game-maps, game-npc-variety, game-shops-aaa, saga-waypoint |
| `saga-core.js` | 2025 | 11 | Thiết kế game + Client/UI | HÀNH TRÌNH LIÊN HOÀN — Máy đánh giá thuần, giải câu đố Hạng S+ & điều phối tiến trình. Thuần ESM, chạy trực tiếp trong Node (0 phụ thuộc giao diện hay dựng hình 3D). | 20: scoreVillaSandboxPlan, captureStepSnapshot, activateQuestIfNeeded, buildEvalContext, nearPoint, evalEvidence, … | crisis | saga-core, saga-world-ui |
| `saga-data.js` | 2040 | 11 | Thiết kế game + Client/UI | HÀNH TRÌNH LIÊN HOÀN — Danh mục dữ liệu thuần Hạng S+ (M01..M15 & T1..T4). Chỉ phụ thuộc mô-đun lá ./saga-state.js; chạy trực tiếp trên Node thuần. | 23: SAGA_VERSION, SCARE_WORDS_RE, HANZI_RE, IOS_BANNED_RE, BANNED_VI_WORDS_RE, APPROACH_META, … |  | saga-core, saga-waypoint |
| `saga-state.js` | 687 | 11 | Thiết kế game + Client/UI | HÀNH TRÌNH LIÊN HOÀN — khung trạng thái thuần và bộ khử nhiễu (không phụ thuộc). Mô-đun lá độc lập (0 câu lệnh import): dùng chung an toàn cho state.js, gói máy chủ Cloudflare Worker, trình  | 37: SAGA_STATE_VERSION, SAGA_PK_MAX, SAGA_DONG_MAX, SAGA_DAILY_PK_CAP, SAGA_MAX_FLAGS, SAGA_MAX_ECHOES, … |  | saga-core, saga-world-ui |
| `saga-ui.js` | 2510 | 22 | Client/UI | HÀNH TRÌNH LIÊN HOÀN — giao diện thẻ theo dõi màn hình & sổ tay 4 ngăn. Chỉ dựng giao diện bằng phần tử DOM thuần, tuân thủ chuẩn bàn phím WAI-ARIA, khóa an toàn khủng hoảng đồng bộ và quy c | 3: hasActiveCrisisLock, isEditableTarget, createSagaUI |  | css-hud-overlap, game-chat-contract, game-chat-history, saga-world-ui |
| `saga-waypoint.js` | 740 | 22 | Client/UI | HÀNH TRÌNH LIÊN HOÀN — Bộ định tuyến không gian đa tầng & toán học góc lái. Mô-đun dữ liệu & toán học thuần ESM (không phụ thuộc đồ họa 3D hay DOM): nạp trực tiếp trong Node.js, bản đồ 2D/3D | 16: PORTALS, FIXED_ROOM_PORTALS, SKY_CRANE_SHUTTLES, TIEN_PHU_COURTYARD_ANCHORS, isSkyVillaRoom, outerSkyIslandAt, … |  | saga-core, saga-waypoint |
| `saga-world.js` | 2755 | 21 | AI/NPC + Nội dung | HÀNH TRÌNH LIÊN HOÀN — Thế giới 3D/2D, nhân vật cốt truyện, Hạc Vân Đài, bồ đoàn tĩnh tọa, sa bàn Dương Trạch, đạo cụ manh mối & hộ tống Đoài Cung. Hoạt động đồng nhất ở cả chế độ 2D (THREE  | 15: TIEN_PHU_SUMMITS, SAGA_WORLD_NPCS, SAGA_CRANE_PADS, SAGA_MEDITATE_SPOTS, SAGA_VILLA_MIN_SCORE, SAGA_VILLA_SANDBOX_PRESETS, … | crisis | game-npc-variety, saga-core, saga-waypoint, saga-world-ui |
| `saga.css` | 1048 | 22 | Client/UI | HUD MÀN HẸP (25/11): nạp tại đây TẠM THỜI — mount.js / game.css đang do việc khác giữ (WORK_RULES §1). Quy tắc ở | 0 |  | css-hud-overlap, css-narrow |
| `save-health.js` | 16 | 31 | Backend + Client | Theo dõi việc ghi bản lưu: trạng thái lỗi còn hiện cho tới khi một lần ghi thật thành công. | 1: createSaveHealth |  | game-save-health, save-feedback |
| `season.js` | 12 | 10 | Thiết kế game + Client/3D | MÙA trong game (docs/CAY-QUAN-MANIFEST.md §5 — G-5.3): theo tiết khí giờ Việt Nam Lập xuân 4/2 · Lập hạ 5/5 · Lập thu 7/8 · Lập đông 7/11. Thử mùa khác: localStorage 'huyenquan:season'. Dùng | 2: SEASONS, seasonOf |  |  |
| `seating.js` | 665 | 10 | Thiết kế game + Client/3D | HUYỀN QUÁN — Hệ thống chỗ ngồi & khoá chiếm chỗ thống nhất (Seating Engine). Thuần JS, không DOM, không Three.js → test trực tiếp bằng Node và dùng chung cho mọi cảnh 3D (Sơn Môn, Thành Bát  | 28: MIN_SLOT_SPACING, ANTI_OVERLAP_DIST, ANTI_OVERLAP_DY, VALID_POSES, poseSitMode, makeSingleSlot, … |  | game-seating |
| `sect.js` | 265 | 10 | Thiết kế game + Client/3D |  | 2: COURT_TREES, buildSect |  |  |
| `shop-cast.js` | 656 | 21 | AI/NPC + Nội dung | ĐỘI NGŨ NPC ĐỘC BẢN CHO MỌI CỬA HÀNG (100% cả 16 nghề × 8.560 cửa hàng) - Mỗi tiệm có 2–5 cá thể DUY NHẤT, không lặp tên, không lặp (rig + họ màu), khớp giới tính 100%: 1. Chủ Tiệm (đứng sau | 2: SHOP_OWNER_LINES, populateShopCast |  |  |
| `shop-catalog.js` | 712 | 15 | Thiết kế game + Backend | SẢN VẬT ĐẶC TRƯNG & DANH MỤC RIÊNG TỪNG CỬA HÀNG (thuần JS — 0 Three.js / 0 DOM) - Quét & phủ 100% cả 16 loại cửa hàng (kể cả Tửu Lâu, Trà Lâu, Dịch Trạm, Nha Môn, Tiền Trang, Tiệm May). - M | 6: hashCatalog, WARD_TERROIR, TRADE_SPECIALTIES, resolveSpecialtyFromBase, buildShopCatalog, catalogOverlapRatio |  | game-shops-aaa |
| `shop-data.js` | 27 | 15 | Thiết kế game + Backend |  | 3: SVC, svcInfo, USE_VERB |  |  |
| `shop-interiors.js` | 1378 | 30 | Client/3D | NỘI THẤT CỬA HÀNG 3D AAA (ĐỢT 2) — 8 KIỂU MẶT BẰNG × 16 NGHỀ × 62 LƯỚI BLENDER PBR + VFX SỐNG - Nạp LƯỜI song song 2 gói Blender Cycles PBR (`shop-interior-aaa.glb` 30 lưới + `shop-props-aaa | 8: SHOP_ASSET_DIMS, ensureShopPack, placeShopAsset, placeShopPendant, updateShopVfx, TRADE_INTERIOR_CONFIG, … |  | game-shops-aaa |
| `shop-ui.js` | 583 | 15 | Thiết kế game + Backend | THÀNH BÁT QUÁI — bảng tương tác trong phòng (world.js › trạm ảo 'spot'): owner chủ tiệm → toàn bộ hàng của tiệm + bán lại đồ trong túi ware một món bày trong tiệm → thẻ hàng, mua svc dịch vụ | 3: fsView, listingsView, openSpot |  |  |
| `shops.js` | 81 | 10 | Thiết kế game + Client/3D |  | 3: FACADE_WD, cityShops, shopByHouse |  | game-items, game-npc-variety, game-shops-aaa |
| `sky-aaa.js` | 2378 | 30 | Client/3D | SKY & NINE HEAVENS AAA — bầu trời 24 giờ liền mạch, trăng sao ngân hà, mây tầng volumetric FBM (0 texture VRAM), biển mây rìa 3D 4 biến thể, khí quyển Quận Đảo Bay «Thiên Bàn» (y 460) & Cửu  | 23: SEASON_ATM, seasonAtm, HEAVEN_REALM_TINTS, SHARED_ATM, computeCelestialArc, syncAtmosphere, … |  |  |
| `spawn.js` | 38 | 10 | Thiết kế game + Client/3D | NƠI XUẤT HIỆN (v4 · G3) — thay cho MỘT điểm chung (sân Sơn Môn, máy chủ gán cứng). Kết hợp: lần đầu vào → Tân Thủ (đi kèm hướng dẫn tân thủ); các lần sau người chơi chọn: · chỗ lần trước (mặ | 4: WARD_OF_WX, WX_VI, spawnOptions, savablePos |  | game-spawn |
| `state.js` | 465 | 11 | Thiết kế game + Client/UI |  | 49: KEY, REWARD, CAPS, INCENSE_MS, TITLES, TEAS, … |  | achievements-long, game-amduc, game-auth, game-cases, game-chat-contract, game-chat-history, game-cosmetics, game-estate, game-fate, game-huyenhoc, game-illness, game-items, game-law, game-life, game-… |
| `stations.js` | 1124 | 12 | Thiết kế game + Nội dung | HUYỀN QUÁN — nội dung từng gian (bảng DOM) + gọi engine Bát Tự / Bát Trạch / Xăm. Spec: docs/GAME-HUYEN-QUAN-SPEC.md mục 7. `api` do main.js cấp: { state, panel, onClose(body, fn), after(gai | 8: esc, softRating, chartOf, todayInfo, openBook, openClassicalList, … | crisis, chart, zhai, daily, qiuqian, constants, daily-guide | game-chat-history, game-facegen |
| `story-gen.js` | 191 | 21 | AI/NPC + Nội dung | STORY GENERATOR CHO KHÁCH PROCEDURAL (docs/npc-ai/08-npc-procedural-story- generator.md §8.4 — chủ sở hữu chữ ký; docs/GAME-NPC-AI-THIET-KE-DAY-DU.md G0 mục 15.5c) — makeStory(seed, R, slot, | 2: storySeed, makeStory | han-nuan, liunian-pro | story-gen |
| `street-quarter-plan.js` | 313 | 10 | Thiết kế game + Client/3D | Append-only street kiosks. This plan reads existing lots and shops; it never allocates either. The roadside/plaza samplers below are also used by citydress3d for the *existing* props. | 12: KIOSK, dressHash, dressRand, stallWidth, nearDressCross, roadDressSlots, … |  |  |
| `street-quarter3d.js` | 302 | 10 | Thiết kế game + Client/3D | Shared procedural AAA PBR kiosk kit. Batched InstancedMesh draws per occupied citydress cell (stone plinth, plank timber frame, lacquer trim/goods, yin-yang tile roof, warm glowing silk lant | 2: registerStreetQuarters, buildStreetQuarterCell |  |  |
| `streets.js` | 48 | 10 | Thiết kế game + Client/3D | DÃY NHÀ PHỐ AAA Nội Thành — nguồn dữ liệu DUY NHẤT cho landmarks.js (đặt nhà) và script kiểm placement (_neo_tmp/check-streethouses.mjs). Bài học 2026-11-14: check hardcode biến thể sai ở 10 | 3: AAA_SPECS, STREET_SEED, streetHouses |  |  |
| `temples.js` | 32 | 12 | Thiết kế game + Nội dung |  | 4: GODS, GOD_OF_WARD, GOD_OF_NB, godOfTemple |  |  |
| `terrain-mesh.js` | 181 | 30 | Client/3D |  | 11: ROAD_RES, CHUNK, CHUNKS, groundAt, SKIRT_MIN, skirtDepths, … |  | game-impact, game-terrain-skirt |
| `terrain.js` | 237 | 10 | Thiết kế game + Client/3D |  | 29: SCALE, WORLD, HALF, WATER, CLOUD_SEA, EDGE, … |  | career-locations, game-city-v4, game-halls, game-heaven, game-impact, game-law, game-mansion, game-motion, game-sky, game-terrain-skirt, game-water, saga-core, saga-waypoint, terrain |
| `tex-idle.js` | 50 | 30 | Client/3D | iOS (docs/IOS-DICH-CHUYEN-MANIFEST.md §25): nhật ký iPhone 2026-11-24 11:29 — Sơn Môn → dịch chuyển thẳng tới phủ 286, dựng trọn, 6 lượt khối va chạm xong, rồi chết im lặng. Đo giả lập ở phủ | 2: startTexIdle, texIdleTick |  |  |
| `textures.js` | 307 | 30 | Client/3D | HUYỀN QUÁN 3D — texture sinh bằng canvas, phong cách «Sơn Mài» (spec mục 9.2). Không dùng file ảnh. Mỗi hàm trả THREE.CanvasTexture (sRGB) đã cấu hình. | 18: PAL, rng, lacquerTex, panelTex, stoneTex, roofTex, … |  |  |
| `thaitue.js` | 81 | 12 | Thiết kế game + Nội dung |  | 3: suiYear, thaiTue, thaiTueBark | taisui-general, taisui, constants | game-vanmenh |
| `titles-core.js` | 806 | 11 | Thiết kế game + Client/UI | HỆ THỐNG DANH HIỆU ĐA NHIỆM VỤ — Máy đánh giá thuần, tiến độ & bảo mật VC-037. Không phụ thuộc DOM, WebGL hay state.js; chạy trực tiếp trên trình duyệt, bộ kiểm thử Node và Cloudflare Worker | 7: SAVED_UNLOCK_ALLOWED_KINDS, legacyTitleForXp, checkTitleProgress, evaluateTitles, activeTitle, listTitlesWithProgress, … |  | game-titles |
| `titles-data.js` | 1122 | 11 | Thiết kế game + Client/UI | HỆ THỐNG DANH HIỆU ĐA NHIỆM VỤ — Danh mục 8 nhóm & 54 danh hiệu chuẩn hóa. Chỉ phụ thuộc mô-đun lá ./titles-state.js (0 heavy imports); dùng chung an toàn cho trình duyệt, bộ kiểm thử Node v | 23: TITLES_DATA_VERSION, TITLE_NAME_MAX_LEN, EIGHT_HALL_IDS, ALL_CAREER_QUEST_IDS, SCARE_WORDS_RE, HANZI_RE, … |  | game-titles |
| `titles-state.js` | 271 | 11 | Thiết kế game + Client/UI | HỆ THỐNG DANH HIỆU ĐA NHIỆM VỤ — khung trạng thái thuần và bộ khử nhiễu. Mô-đun lá độc lập (0 câu lệnh import): dùng chung an toàn cho state.js, gói máy chủ Cloudflare Worker, trình duyệt và | 20: TITLES_STATE_VERSION, DEFAULT_TITLE_ID, TITLES_MAX_UNLOCKED, TITLES_MAX_SEEN, TITLES_KEY_MAX, FORBIDDEN_BIRTH_KEYS, … |  | game-titles |
| `titles-ui.js` | 817 | 22 | Client/UI | ĐÀI DANH HIỆU & HUY HIỆU TRÊN ĐẦU — giao diện xem trước, lọc nhóm & đeo 1 chạm. 100% dựng bằng phần tử DOM thuần (0 innerHTML, 0 XSS), chuẩn bàn phím WAI-ARIA, vệ sinh từ vựng !FEATURES.divi | 5: TITLE_WIRE_RETRY_MS, sanitizeTitleVi, syncOverheadNameTag, titlesBody, createTitlesBridge |  | game-titles |
| `titles.css` | 734 | 22 | Client/UI | --- 1. Huy hiệu danh hiệu trên đầu nhân vật (.hq-name .hq-title-badge) ----- | 0 |  | css-narrow, game-titles |
| `transfer.js` | 119 | 17 | Thiết kế game + Backend | Chuyển xu giữa hai ví: ghi ý định trước khi gửi, giữ nguyên khóa khi mất phản hồi. Ví máy và dấu hoàn tất được ghi cùng một blob; không suy kết quả từ timeout hay dup. | 7: TRANSFER_VERSION, TRANSFER_LIMIT, transferKey, transferAmount, transferSerial, applyTransfer, … |  | game-transfer-server, game-transfer |
| `trees.js` | 206 | 30 | Client/3D | HUYỀN GIỚI — cây sinh thủ tục kiểu game thật: thân/cành là ống thuôn có vỏ cây, tán là cụm «thẻ lá» (quad có alpha) với pháp tuyến cầu → ánh sáng mềm có khối. pine : thông núi kiểu Hoàng Sơn | 4: barkTexture, treeTextures, makePine, makeLeafTree |  |  |
| `tutorial.js` | 42 | 11 | Thiết kế game + Client/UI |  | 7: STEPS, tutState, active, current, advance, skip, … |  | game-spawn |
| `vanmenh-ui.js` | 159 | 12 | Thiết kế game + Nội dung |  | 4: roomData, vanBiaBody, vanGateBody, thaiTueBody | constants |  |
| `vanmenh.js` | 91 | 12 | Thiết kế game + Nội dung | VẬN MỆNH CÁC — hành lang đại vận của chính người chơi (docs/GAME-NOI-DUNG-THEO-APP.md). Mỗi cổng = một đại vận 10 năm: can chi, thập thần can/chi, trường sinh của vận, chấm điểm, chủ đề thập | 4: VAN_GATES, vanMenh, vanBiaBark, vanGateBark | life-trajectory, dayun-changsheng, phase-narrative, constants | game-vanmenh |
| `vehicles.js` | 114 | 15 | Thiết kế game + Backend |  | 19: VEHICLES, SEIZE_DAYS, HOUSE_UPKEEP, PANTRY_MS, FLY_WAKE_PER_MIN, garage, … |  | game-fate, game-vehicles |
| `venue.js` | 87 | 17 | Thiết kế game + Backend |  | 8: dishValue, priceFactor, sellable, score, dayCost, settleDay, … |  | game-econ |
| `wardrobe-ui.js` | 135 | 11 | Thiết kế game + Client/UI |  | 1: wardrobeBody | constants | game-outfits |
| `water.js` | 123 | 16 | Thiết kế game + Client/3D |  | 12: setWaterTime, waterTime, WAVES, AMP, wind, waveHeight, … |  | game-water, tienphu |
| `water3d.js` | 126 | 30 | Client/3D |  | 7: time, RIPPLE_N, tick, ripple, waveGLSL, SHARED_UNIFORMS, … |  |  |
| `waterways.js` | 204 | 10 | Thiết kế game + Client/3D |  | 22: WATER_LEVEL, CITY_WALL_A, CITY_FLAT_A, RIVER_ARC_U, LAKE_U, QUAY_W, … |  | game-city-v4, game-impact, game-motion, game-water |
| `work-games.js` | 209 | 14 | Thiết kế game + Backend |  | 4: rng, HERBS, play, GAME_KINDS |  |  |
| `work.js` | 392 | 14 | Thiết kế game + Backend | VIỆC LÀM (P2, client) — bảng Chiêu công trong tiệm, ca làm, mini-game, phu áp hàng, mỏ dân sự, huy hiệu ca. Máy chủ (Guild DO — guild-core.js) giữ chỗ làm, chấm lương, ghi sổ; ví tiền vẫn ở  | 2: ERR, createWork |  |  |
| `world.js` | 409 | 10 | Thiết kế game + Client/3D |  | 22: COLS, ROWS, TILE, PROPS, HALLS, PLACES, … |  | career-locations, estate-aaa-full, game-halls, game-homes, game-motion, game-state, saga-core, saga-waypoint |
| `world3d.js` | 963 | 30 | Client/3D |  | 4: QUALITY, libParts, instanceLib, createWorld |  | game-flora-hooks, game-flora, game-impact, game-interior-map-hooks, game-upgrade-gates |
| `zheri-case.js` | 134 | 12 | Thiết kế game + Nội dung | ÁN TRẠCH NHẬT (sảnh Lịch Đường) — khách cần chọn ngày cho một việc lớn. Đáp án do engine app tính: ../engine/zheri.js (12 trực, Hoàng/Hắc đạo, xung–hại–hình–hợp tuổi). 3 bước: lọc ngày xung  | 10: ZHERI_STEPS, ZHERI_TITLE, CHONG, OFFICERS, JOB_VI, birthZhi, … | zheri, constants | game-zheri |
| `career/career.css` | 631 | 14 | Thiết kế game + Client/UI | --- HUD nhiệm vụ đang làm: dải nhỏ trên cao, không che cảnh ---------------- | 0 |  |  |
| `career/chapter-content.js` | 479 | 14 | Thiết kế game + Client/UI | Authored data only. The caller owns registration, progression and projection. | 1: chapterContent |  |  |
| `career/chapter-scene.js` | 284 | 14 | Thiết kế game + Client/UI |  | 2: helperProjection, createChapterScene |  |  |
| `career/content.js` | 298 | 14 | Thiết kế game + Client/UI |  | 7: CONTENT_VERSION, QUESTS, WORLD_OUTCOMES, projectWorld, routeAccess, questById, … |  | career-chapter, career-controller, career-core, career-expansion, career-finale, career-locations, career-practice, career-store, career-world |
| `career/controller.js` | 335 | 14 | Thiết kế game + Client/UI |  | 1: createCareerController |  | career-controller |
| `career/core.js` | 454 | 14 | Thiết kế game + Client/UI |  | 8: validateCareerState, newCareerState, startQuest, startPractice, currentStep, chooseAction, … |  | career-chapter, career-core, career-expansion, career-finale, career-practice, career-store |
| `career/expansion.js` | 109 | 14 | Thiết kế game + Client/UI | Additive chapter: old quest graphs stay unchanged so version-one checkpoints resume. | 1: expansionContent |  |  |
| `career/finale.js` | 114 | 14 | Thiết kế game + Client/UI |  | 1: createCareerFinale |  | career-finale |
| `career/interactions.js` | 16 | 14 | Thiết kế game + Client/UI | Packing two equal groups, comparing two pots and reading two variants are symmetric. | 3: EVIDENCE_CONFIRM, isUnorderedStep, evidencePreview |  | career-chapter, career-controller, career-core, career-practice |
| `career/layout.js` | 26 | 14 | Thiết kế game + Client/UI |  | 2: LAYOUT_CONFIRM, layoutPreview |  | career-chapter, career-controller, career-core, career-expansion |
| `career/locations.js` | 70 | 14 | Thiết kế game + Client/UI |  | 3: careerLocations, locationFor, workbenchLocation |  | career-locations |
| `career/profile.js` | 92 | 14 | Thiết kế game + Client/UI | Read-only, local chart adapter. No full chart, pillars, or birth data escape. | 1: careerProfile |  | career-store |
| `career/props.js` | 1209 | 14 | Thiết kế game + Client/UI | All dimensions below are metres, relative to the location supplied by the controller. The visitor approaches along +Z. Nothing in this module chooses a world location. | 2: CAREER_FAMILIES, buildCareerWorkbench |  | career-world |
| `career/scene.js` | 301 | 14 | Thiết kế game + Client/UI | Explicit visual mappings for authored outcomes. Inspection does not change an assembly or pack a crate; assists make the same physical change with a separate cue. | 2: projectProgress, createCareerScene |  |  |
| `career/store.js` | 199 | 14 | Thiết kế game + Client/UI | Local-only career checkpoints. Never write through the game/cloud/economy save. | 1: createCareerStore |  | career-chapter, career-expansion, career-practice, career-store |
| `career/story.js` | 76 | 14 | Thiết kế game + Client/UI |  | 1: careerJournal |  | career-chapter |
| `career/ui.js` | 956 | 14 | Thiết kế game + Client/UI | Chân Nghề — giao diện nhiệm vụ nghề (Q01–Q13). Chỉ DOM thuần (createElement + textContent, không innerHTML cho dữ liệu), không rAF, không tiền, không lưu trữ, không logic chấm điểm — core qu | 1: createCareerUI |  |  |

## A1.3 Máy chủ `worker/`

| tệp | dòng | chương | bộ phận | vai trò (đầu tệp) | test |
|---|---|---|---|---|---|
| `worker/accounts.js` | 192 | 31 | Backend |  | accounts-corrupt |
| `worker/admin-ui.js` | 1652 | 32 | Vận hành | worker/admin-ui.js — Bát Tự Executive Command Center (Obsidian Imperial Gold) - 5 Tabs: Overview · Visitors & Live 3s · AI & Neo & Feedback & Errors · Huyền Quán & Economy Ops · System & Sec | studio-overhaul |
| `worker/admin.js` | 1016 | 32 | Vận hành |  | admin-events-recent, admin-kv-uncatch, kv-safe, logevent-throttle, studio-overhaul, worker-frontdoor-kv, worker-log |
| `worker/auth.js` | 210 | 31 | Backend |  | auth-rpc-retry, auth-timeout, timeout-retry |
| `worker/crashlog.js` | 39 | 32 | Vận hành | NHẬT KÝ SẬP TỪ MÁY NGƯỜI CHƠI — POST /api/crashlog (docs/IOS-DICH-CHUYEN-MANIFEST.md §15) Game (src/game/crashlog.js) tự gửi nhật ký của lần sập trước khi mở lại trang — người chơi khỏi phải |  |
| `worker/economy.js` | 35 | 31 | Backend | ECONOMY — Durable Object duy nhất («economy») giữ sổ kinh tế Phần II cho mọi shard: kho đồ & độ tươi (P8), sản xuất + chợ ký gửi + Thương hội (P9), bếp & bếp trưởng (P10), mặt bằng / nhà hàn | game-transfer-server |
| `worker/estate.js` | 77 | 31 | Backend |  | estate-aaa-full |
| `worker/guild.js` | 25 | 31 | Backend |  |  |
| `worker/index.js` | 284 | 31 | Backend |  | auth-rpc-retry, kv-safe, npc-chat-kv-guard, timeout-retry, worker-fetch-catch, worker-frontdoor-kv, worker-log |
| `worker/kv-safe.js` | 30 | 31 | Backend | worker/kv-safe.js — lớp bảo vệ runtime cho ADMIN_KV (best-effort guard). Mục tiêu: lỗi HẠ TẦNG KV (throw) phải hành xử Y NHƯ KV miss (key không có), không được ném ra fetch. Binding check `i | kv-safe, worker-fetch-catch |
| `worker/llm.js` | 97 | 21 | AI/NPC + Backend | GỌI LLM PHÍA MÁY CHỦ (không stream) — dùng cho NPC chat (§8) và trọng tài thầy mệnh lý (§14.4). Cùng cấu hình «AI Config» của admin (ADMIN_KV ai:config): khoá z.ai trả phí trước, pool miễn p | game-ai-model, game-chat-contract, game-chat-history, logevent-throttle, timeout-retry, worker-log |
| `worker/log.js` | 62 | 32 | Vận hành | worker/log.js — log có cấu trúc MỘT DÒNG JSON cho worker (harden-worker-structured-log). Mục tiêu: khi có lỗi, tra `wrangler tail --format json` / bảng Logs truy được NGAY theo scope/route t | worker-log |
| `worker/npc-chat.js` | 108 | 21 | AI/NPC + Backend |  | crisis, game-chat-contract, game-chat-history, npc-chat-kv-guard, worker-log |
| `worker/quan-room.js` | 416 | 31 | Backend |  | estate-aaa-full, game-seating, game-state, quan-mmo, quan-room-harden, worker-log |

