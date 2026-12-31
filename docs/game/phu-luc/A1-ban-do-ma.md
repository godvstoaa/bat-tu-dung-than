<!-- TỆP SINH TỰ ĐỘNG bởi scripts/docs-game-gen.mjs — KHÔNG SỬA TAY. Sinh lại: node scripts/docs-game-gen.mjs -->
# A1 · Bản đồ mã: mô-đun → chương → bộ phận → test

> Sinh từ mã nguồn. Khi một con số ở chương khác lệch với tệp này thì **tệp này (tức là mã đang chạy) thắng** và chương kia phải sửa.

Tổng: **218 tệp game, 80806 dòng**; **14 tệp máy chủ**. Chưa gán chương: **0**.

## A1.1 Theo chương

| chương | tên | số tệp | số dòng |
|---|---|---|---|
| 10 | Thế giới | 41 | 13733 |
| 11 | Mệnh và nhân vật | 18 | 11192 |
| 12 | Bói toán và nội dung | 20 | 4153 |
| 13 | Đời sống | 4 | 663 |
| 14 | Việc làm | 23 | 6960 |
| 15 | Nhà ở và phương tiện | 15 | 5188 |
| 16 | Di chuyển | 8 | 1002 |
| 17 | Sản xuất, ẩm thực, kinh doanh | 10 | 1841 |
| 18 | Huyền học, tu luyện, luân hồi | 4 | 346 |
| 19 | Luật và hình phạt | 5 | 500 |
| 20 | Xã hội | 1 | 82 |
| 21 | NPC và AI | 16 | 7477 |
| 22 | Giao diện, điều khiển | 13 | 8552 |
| 30 | Kỹ thuật client | 34 | 18056 |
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
| `archkit.js` | 298 | 30 | Client/3D |  | 11: roofMatOf, kit, plinth, hall, gateHouse, walls, … |  |  |
| `assets.js` | 596 | 30 | Client/3D |  | 26: enableKtx2, useKtx2, HD_IDS, hasLod, getModelQuality, setModelQuality, … |  | game-upgrade-gates |
| `audio.js` | 216 | 22 | Client/UI |  | 13: setSound, bell, knock, rattle, splash, paddle, … |  |  |
| `auth-core.js` | 124 | 31 | Backend + Client |  | 24: OTP_TTL_MS, OTP_TRIES, SESSION_DAYS, WS_TOKEN_MS, SAVE_MAX, SAVE_CHUNK, … |  | game-auth, game-recovery-account, game-titles, game-transfer-server, saga-core, save-conflict |
| `bark-pool.js` | 162 | 21 | AI/NPC + Nội dung |  | 3: pickBark, BARK_POOLS, DYNAMIC_STATION_POOLS |  | bark-pool |
| `batquai.js` | 284 | 10 | Thiết kế game + Client/3D |  | 33: OCT_A, TAN8, OCT_SIDE, OCT_V, WALL_T, RING_A, … |  | career-locations, game-batquai, game-city-v4, game-collide, game-items, game-mansion, game-npc-variety, game-shops-aaa, game-water |
| `batquai3d.js` | 448 | 10 | Thiết kế game + Client/3D |  | 12: BQ_AVAILABLE, place, baguaTexture, mats, octWall, cityGates, … |  |  |
| `boat-ui.js` | 135 | 16 | Thiết kế game + Client/3D |  | 3: DOCK_KEY, registerDocks, createBoatControl |  |  |
| `boats.js` | 156 | 16 | Thiết kế game + Client/3D |  | 14: BOAT_TYPES, TYPE_BY_IDX, typeId, RENT_MS, createBoat, hullPoints, … |  | career-locations, game-water |
| `boats3d.js` | 157 | 16 | Thiết kế game + Client/3D |  | 4: makeBoat, floatBoat, createFleet, makeBoatByIdx |  |  |
| `bridges.js` | 245 | 10 | Thiết kế game + Client/3D |  | 21: DECK_T, ARCH_R, ARCH_W, deckTop, localOf, cityBridges, … |  | game-impact, game-motion, game-water |
| `canals.js` | 107 | 10 | Thiết kế game + Client/3D |  | 19: MOAT, MOAT_LANE, AVE_CANAL, OUTLET, CANAL_BED, CANAL_CLEAR, … |  | game-motion, game-water |
| `case-ui.js` | 530 | 12 | Thiết kế game + Nội dung |  | 9: npcCaseBody, openMaster, classicalBody, classicalListBody, masteryHtml, zheriCaseBody, … | constants |  |
| `cases.js` | 233 | 12 | Thiết kế game + Nội dung |  | 26: WX, ADVICE_CARDS, tiaohouQuote, buildCase, STEP_WEIGHTS, STEP_ORDER, … | chart, constants, kb, classical-cases | game-cases |
| `characters.js` | 1348 | 11 | Client/3D |  | 12: CHAR_ANIMS, npcBrainStats, WX_HSV, NPC_TINT, enableHd, robeFixStats, … |  | game-charfix, game-facegen, game-outfits, game-quanghoc, saga-world-ui |
| `chat-store.js` | 482 | 21 | AI/NPC + Nội dung |  | 13: PREFIX, PROBE_KEY, LIMITS, uidOf, ownerOf, chartKeyOf, … |  | game-chat-contract, game-chat-history |
| `citizens.js` | 188 | 21 | AI/NPC + Nội dung |  | 3: setCitizenCap, setHint, createCitizens |  |  |
| `city4.js` | 282 | 10 | Thiết kế game + Client/3D |  | 12: allHouses, phuPlots, isRemoved, villaPlots, streetListings, inPhuPlot, … |  | career-locations, game-homes-interaction, game-homes, game-items, game-mansion, game-npc-variety, game-water |
| `cityblocks.js` | 439 | 10 | Thiết kế game + Client/3D |  | 20: TRUNG_A, OUTER_GATE_W, BELT, VILLA_STREETS, GRAND_W, RINGS, … |  | game-homes, game-items, game-mansion, game-npc-variety |
| `cityblocks3d.js` | 995 | 10 | Thiết kế game + Client/3D |  | 13: outerWall, outerGates, WATER_GATE, houseScale, houseHeight, instancedSet, … |  | game-quanghoc, game-upgrade-gates |
| `citydress3d.js` | 1862 | 10 | Thiết kế game + Client/3D |  | 5: TREE_SP, treeGeo, applySeason, cityDress, _test |  |  |
| `cityident3d.js` | 332 | 10 | Thiết kế game + Client/3D |  | 9: wardGates, wardPaving, shopSigns, setEstateLookup, estateSigns, setEstateOwner, … |  |  |
| `citylayout.js` | 618 | 10 | Thiết kế game + Client/3D |  | 26: CITY, FRONT_KINDS, STREET_TYPES, NGOAI, deckTop, lotCorners, … |  | game-city-v4, game-homes, game-mansion, game-water |
| `citylook.js` | 84 | 10 | Thiết kế game + Client/3D |  | 3: WARDS, wardName, houseLooks |  |  |
| `civil.js` | 82 | 20 | Thiết kế game + Backend |  | 15: H, TIERS, PHRASES, WAIT_REMARRY, civOf, cost, … |  | game-econ |
| `coins.js` | 78 | 13 | Thiết kế game |  | 11: XU, UNITS, fromDong, toDong, split, fmt, … |  | game-cosmetics, game-items, game-law, game-life, game-shops-aaa, game-vehicles, saga-core |
| `collide.js` | 318 | 30 | Client/3D |  | 8: footprintIdle, flushFootprints, solidifyCells, addFootprint, onFootprint, footprints, … |  | game-collide, game-law |
| `cosmetics.js` | 274 | 11 | Thiết kế game + Client/UI |  | 24: SLOTS, RARITY, ITEMS, ITEM, DEFAULT_EQUIP, SETS, … |  | game-cosmetics, game-outfits |
| `court.js` | 215 | 10 | Thiết kế game + Client/3D |  | 18: U, toTile, COURT, inCourt, TERRACES, STAIRS, … |  | career-locations, game-batquai, game-state |
| `crashlog.js` | 118 | 30 | Client/3D |  | 8: crumb, hotCrumb, hotCount, setStatsProvider, frameTick, posTick, … |  |  |
| `crisis-ui.js` | 53 | 21 | AI/NPC + Nội dung |  | 2: guardCrisis, crisisStrip | crisis |  |
| `cuisine.js` | 149 | 17 | Thiết kế game + Backend |  | 15: SKILL_STEPS, skillNorm, thucCan, cookWx, isCopy, quality, … |  | game-econ |
| `divination.js` | 125 | 12 | Thiết kế game + Nội dung |  | 16: D, RANKS, MIN_FEE, LEN, rankOf, EXAM, … |  | econ-accounts, game-econ |
| `dz-case.js` | 121 | 12 | Thiết kế game + Nội dung |  | 12: DZ_STEPS, DZ_TITLE, PALACES, PAN_NAME, STARS, GUAS, … | chart, zhai, fengshui-compass, xuankong | game-dz |
| `econ-client.js` | 85 | 17 | Thiết kế game + Backend |  | 3: LocalStore, TRANSFER_MESSAGES, createEcon |  | money-recovery |
| `econ-core.js` | 559 | 17 | Thiết kế game + Backend |  | 3: vnDay, AGE, EconEngine |  | game-econ, game-transfer-server, money-recovery |
| `econ-data.js` | 164 | 17 | Thiết kế game + Backend |  | 18: COLD, REGIONS, REGION_IDS, RECIPES, RECIPE_BY, CHEFS, … |  | game-econ |
| `econ-ui.js` | 377 | 17 | Thiết kế game + Backend |  | 3: TABS, TAB_OF_AT, econBody |  |  |
| `effects.js` | 218 | 11 | Client/3D |  | 1: createGiatri |  | game-outfit-hooks |
| `estate-core.js` | 173 | 15 | Thiết kế game + Backend |  | 28: TIERS, MAX_ITEMS, MAX_ITEMS_PHU, PHU_COUNT, estatePlanOfH, zonesOfH, … |  | estate-aaa-full, game-estate-upgrade, game-estate, game-heaven, game-life, quan-mmo, tienphu |
| `estate-decor.js` | 122 | 15 | Thiết kế game + Backend |  | 13: ESTATE_STYLE_LABELS, ESTATE_DEFAULT, validEstateOptions, estateSlotChoice, changeEstateSlot, ESTATE_PROP_KINDS, … |  | estate-aaa-full, game-estate-upgrade, game-maps |
| `estate-layout.js` | 168 | 10 | Thiết kế game + Client/3D |  | 9: STYLES, TIEN_PLAN, PHU_PLAN, VILLA_STYLES, VILLA_DISTRICT_NAME, VILLAS_PER_DISTRICT, … |  | estate-aaa-full, game-estate-upgrade, game-mansion |
| `estate-level-physics.js` | 166 | 15 | Thiết kế game + Backend |  | 5: estateFloor0Walls, computeSlotCollider, registerEstatePropsPhysics, clearEstatePropsPhysics, registerEstateFloors |  | estate-aaa-full, game-estate-upgrade |
| `estate-levels.js` | 331 | 15 | Thiết kế game + Backend |  | 10: ESTATE_SLAB, levelPoint, levelLocal, intersectsEstateRect, palladianPorticoSpec, westGroundLoggiaSpec, … |  | estate-aaa-full, game-estate-upgrade, game-maps |
| `estate-sites.js` | 1119 | 15 | Thiết kế game + Backend |  | 1: composeEstateSite |  |  |
| `estate-tower-levels.js` | 220 | 15 | Thiết kế game + Backend |  | 2: TOWER_FOOTPRINT, estateTowerLevels |  |  |
| `estate-walk-ui.js` | 990 | 15 | Thiết kế game + Backend |  | 3: estateLiftBody, estateObjectBody, estatePlanBody |  |  |
| `estate.js` | 59 | 15 | Thiết kế game + Backend |  | 8: listings, listing, fitStars, FIT_TEXT, roomOf, isPhu, … |  | game-estate, game-heaven, game-items |
| `fast-geometry.js` | 61 | 30 | Client/3D |  | 1: installFastGeometry |  | game-fast-geometry |
| `fatequest.js` | 103 | 14 | Thiết kế game + Backend |  | 13: HOURS, HOUR_TEXT, inHours, QUESTS, PERK, DAY_MIN, … |  | game-fate |
| `features.js` | 58 | 11 | Thiết kế game + Client/UI |  | 4: IOS, FEATURES, TEXT, hasStation |  | game-ai-model, game-ai-persona |
| `flight-poses.js` | 63 | 16 | Thiết kế game + Client/3D |  | 2: POSES, poseOf |  | game-flight |
| `flight.js` | 40 | 16 | Thiết kế game + Client/3D |  | 9: FS, FS_NAME, TAKEOFF_S, rarityBonus, SPEED_CAP, newFlight, … |  | game-flight |
| `forest.js` | 151 | 30 | Client/3D |  | 2: FOREST_Q, createForest |  |  |
| `fortune-npc.js` | 118 | 12 | Thiết kế game + Nội dung |  | 7: GUEST_DAILY, MASTERS, MASTER_OF_STATION, chartSource, framedQuestion, useGuestQuota, … |  | game-fortune |
| `fortune-ui.js` | 71 | 12 | Thiết kế game + Nội dung |  | 3: playerChart, fortuneBody, openFortune |  | game-chat-contract, game-chat-history |
| `fx-creatures.js` | 420 | 30 | Client/3D |  | 3: flapMaterial, craneGeometry, createCreatures |  |  |
| `fx-foliage.js` | 157 | 30 | Client/3D |  | 6: WIND, tickWind, applyWindV2, windDepthMat, windifyForest, sweepCityWind |  |  |
| `fx-juice.js` | 333 | 30 | Client/3D |  | 5: land, applyCamFx, sitKick, sitDip, createJuice |  | game-impact-hooks, game-quanghoc |
| `game.css` | 717 | 22 | Client/UI |  | 0 |  | css-narrow |
| `gen.js` | 88 | 30 | Client/3D |  | 2: gen, genBusy |  |  |
| `gen.worker.js` | 36 | 30 | Client/3D |  | 0 |  |  |
| `goals-ui.js` | 62 | 11 | Thiết kế game + Client/UI |  | 1: goalsBody |  |  |
| `goals.js` | 168 | 11 | Thiết kế game + Client/UI |  | 4: realmIdxMirror, LONG_ACHIEVEMENTS, progressMilestones, goalsFor |  | game-goals-upgrade, goals-path |
| `grass.js` | 175 | 30 | Client/3D |  | 2: GRASS_Q, createGrass |  |  |
| `ground-tex.js` | 431 | 30 | Client/3D |  | 10: GROUND_LAYERS, groundLayersData, paveData, waterNormalData, layersTexture, placeholderArray, … |  | game-flora-turf |
| `ground-tile.js` | 239 | 30 | Client/3D |  | 11: TURF, validGroundTile, resampleArea, heightTargets, fitHeightRemap, tileToLayer, … |  | game-flora-turf |
| `gu-gongan.js` | 143 | 12 | Thiết kế game + Nội dung |  | 3: gradeGongan, compareCase, buildGongan | classical-cases, classical-runner, anti-manipulation-data, constants | game-thay-mo-rong |
| `guild-core.js` | 368 | 14 | Thiết kế game + Backend |  | 15: CMINE, ORE, ORE_NODES, cmineSpawn, inCMine, workplaces, … |  | game-amduc, game-econ, game-heaven, game-jobs, quan-mmo |
| `halls.js` | 333 | 12 | Thiết kế game + Nội dung |  | 13: gradeStep, totalOf, buildDieuHau, quoteBank, buildThuVien, hehunTags, … | chart, han-nuan, hehun, ziwei, mangpai, constants, kb | game-halls, game-npc-deep |
| `haptics.js` | 30 | 22 | Client/UI |  | 2: buzz, lockPortrait |  |  |
| `heaven.js` | 138 | 10 | Thiết kế game + Client/3D |  | 7: HEAVEN, THIEN_THE, inHeaven, heavenLayout, tienPlot, plazaLanterns, … |  | game-heaven, saga-waypoint, tienphu |
| `heaven3d.js` | 309 | 10 | Thiết kế game + Client/3D |  | 1: createHeaven |  |  |
| `home-edit.js` | 215 | 15 | Thiết kế game + Backend |  | 1: homeEditBody |  |  |
| `homefs.js` | 79 | 15 | Thiết kế game + Backend |  | 3: sectorOf, scoreHome, warmReward |  | game-estate, game-shops-aaa |
| `homes.js` | 145 | 10 | Thiết kế game + Client/3D |  | 7: FORTUNE_ROTA, enterables, doorOfRoom, doorNear, houseAt, knockReply, … |  | game-homes-interaction, game-homes, saga-waypoint |
| `hud-narrow.css` | 127 | 22 | Client/UI |  | 0 |  | css-hud-overlap |
| `huyenhoc.js` | 71 | 18 | Thiết kế game |  | 16: AD_LEVELS, NG_LEVELS, adLevel, ngLevel, ngWords, addNghiep, … |  | game-huyenhoc, saga-core |
| `i18n.js` | 642 | 22 | Client/UI |  | 21: LANGS, LANG_STORAGE_KEY, LANG_INFO, getLang, getLocale, L, … |  | game-chat-contract, game-chat-history, game-i18n, game-maps, game-npc-variety, game-titles |
| `illness.js` | 183 | 13 | Thiết kế game |  | 23: ILLS, EXAM, CURE_MS, SELF_HEAL_H, DEBT_RATE, illState, … |  | game-amduc, game-fate, game-illness, game-vehicles |
| `incense3d.js` | 100 | 10 | Thiết kế game + Client/3D |  | 1: createIncense |  |  |
| `innerfill.js` | 114 | 10 | Thiết kế game + Client/3D |  | 2: occupancy, innerHouses |  | game-batquai, game-items, game-water |
| `interior-build.js` | 934 | 30 | Client/3D |  | 3: furnishZone, makeZoneCtx, createRoomBuilder |  | game-npc-variety, game-shops-aaa |
| `interior.js` | 679 | 10 | Thiết kế game + Client/3D |  | 2: VILLA_ROOMS, createInteriors | taisui-general | saga-waypoint |
| `inventory.js` | 140 | 17 | Thiết kế game + Backend |  | 17: BAG_MAX, freshness, checkpoint, newStack, rot, merge, … |  | game-econ |
| `items.js` | 278 | 15 | Thiết kế game + Backend |  | 22: WX_NAME, SHOP_TYPES, ITEMS, resolveSpecialtyItem, ITEM, itemsOfShop, … |  | game-chat-history, game-city-v4, game-items, game-life, game-maps, game-shops-aaa |
| `jobplaces.js` | 42 | 10 | Thiết kế game + Client/3D |  | 3: CART, BOSS, registerJobPlaces |  |  |
| `jobplaces3d.js` | 83 | 10 | Thiết kế game + Client/3D |  | 2: createJobPlaces, makeParcel |  |  |
| `jobs.js` | 174 | 14 | Thiết kế game + Backend |  | 22: relation, REL, HOUR_LUCK, JOBS, riskOf, settle, … |  | game-amduc, game-jobs, game-life |
| `jobzones.js` | 65 | 14 | Thiết kế game + Backend |  | 5: zones, inZone, moonAge, isRam, open |  | game-jobs |
| `kinh-tu.js` | 43 | 12 | Thiết kế game + Nội dung |  | 1: kinhTu | daozang-data | game-thay-mo-rong |
| `landmarks.js` | 753 | 10 | Thiết kế game + Client/3D |  | 1: createLandmarks |  | game-upgrade-gates |
| `law-ui.js` | 77 | 19 | Thiết kế game |  | 5: sentenceLine, lawBookBody, verdictBody, wardenBody, overseerBody |  |  |
| `law.js` | 134 | 19 | Thiết kế game |  | 22: FINE_XU, GATE_FACTOR, PERMA_AT, RESPAWN_MS, ARTICLES, lawState, … |  | game-illness, game-law |
| `lean.js` | 81 | 30 | Client/3D |  | 7: IOS, LEAN, leanGeometry, leanTree, capBitmaps, GPUFREE, … |  |  |
| `life-ui.js` | 168 | 13 | Thiết kế game |  | 5: fmtVan, vitalsBody, menuBody, dormBody, sleepOverlay |  |  |
| `life.js` | 234 | 13 | Thiết kế game |  | 37: START_VAN, LUONG, RATE, NIGHT_WAKE, OFFLINE, ACT, … |  | game-amduc, game-chat-history, game-cosmetics, game-fate, game-huyenhoc, game-illness, game-items, game-law, game-life, game-shops-aaa, game-vehicles, saga-core |
| `lifeplaces.js` | 39 | 10 | Thiết kế game + Client/3D |  | 9: KEY, STALL, DORM, WELL, TAVERN_DOOR, SPOTS, … |  | game-life |
| `lifeplaces3d.js` | 66 | 10 | Thiết kế game + Client/3D |  | 2: createLifePlaces, makeYoke |  |  |
| `lights.js` | 40 | 30 | Client/3D |  | 6: LIGHTS, GLOW_MATS, addLight, removeRoomLights, addGlow, glowAll |  |  |
| `lotus.js` | 180 | 30 | Client/3D |  | 4: waterSurface, lotusLife, updateLotus, disposeLotus |  |  |
| `luanhoi.js` | 90 | 18 | Thiết kế game |  | 12: PATHS, STARVE_LOW, causeOf, dying, weigh, pathFor, … |  | game-huyenhoc, game-recovery-state |
| `main.js` | 3259 | 30 | Client/3D |  | 1: startGame | daily | css-narrow, game-facegen, game-impact-hooks, game-interior-map-hooks, save-feedback |
| `mansion3d.js` | 787 | 10 | Thiết kế game + Client/3D |  | 1: createMansions |  |  |
| `mansions.js` | 916 | 10 | Thiết kế game + Client/3D |  | 13: DOOR_W, estates, mansions, estateByH, mansion, toLocal, … |  | estate-aaa-full, game-estate-upgrade, game-heaven, game-mansion, game-maps, game-npc-variety, game-quanghoc, game-water, saga-waypoint, tienphu |
| `map-rating.js` | 91 | 12 | Thiết kế game + Nội dung |  | 8: FORBIDDEN, RATING_LEVELS, TONE_OF, SOFT_LABELS, TONE_ORDER, softenRatings, … |  | map-rating, story-gen |
| `map-ui.js` | 485 | 22 | Client/UI |  | 9: LAYERS, mapData, resolveMapQuestPin, drawMap, searchMap, hitMap, … |  | game-interior-map-hooks, game-map, game-maps |
| `market.js` | 44 | 17 | Thiết kế game + Backend |  | 14: DAY, BAND, baseXu, refPrice, band, saleFee, … |  | game-econ |
| `markup.js` | 67 | 22 | Client/UI |  | 1: gameMarkup |  | css-narrow |
| `master-ui.js` | 287 | 12 | Thiết kế game + Nội dung |  | 4: loadEngine, preloadEngine, optionalImport, masterChatBody |  | game-chat-contract, game-chat-history |
| `models.js` | 781 | 30 | Client/3D |  | 33: U, toWorld, toTile, materials, mesh, mergeStatic, … |  |  |
| `motion.js` | 294 | 16 | Thiết kế game + Client/3D |  | 11: G, SPRINT, WADE, SWIM_V, FLOAT, SWIM, … |  | estate-aaa-full, game-estate-upgrade, game-impact-hooks, game-impact, game-motion, game-sky, tienphu |
| `mount.js` | 125 | 30 | Client/3D |  | 2: installMobileFrameZoomLock, mountGame |  | css-narrow |
| `movement.js` | 34 | 16 | Thiết kế game + Client/3D |  | 5: WATER_WALK, DROWN_HP, waterWalkOf, spendWaterWalk, FX_CODE |  | game-motion |
| `names.js` | 39 | 21 | AI/NPC + Nội dung |  | 2: randomName, CALM_LINES |  |  |
| `namhan.js` | 70 | 12 | Thiết kế game + Nội dung |  | 3: SOFT_RATING, softRating, buildNamHan | liunian-pro, dayun-god, remedy-fate | game-thay-mo-rong |
| `net.js` | 352 | 31 | Backend + Client |  | 2: pid, createNet |  | game-seating, game-titles, game-transfer-server, quan-protocol |
| `npc-chat-core.js` | 194 | 21 | AI/NPC + Nội dung |  | 16: MAX_IN, cleanInput, route, cacheable, affTier, cacheKey, … |  | game-chat-history, game-econ, npc-chat-kv-guard |
| `npc-chat-ui.js` | 267 | 21 | AI/NPC + Nội dung |  | 1: chatBody |  | game-chat-history |
| `npc-deep.js` | 54 | 12 | Thiết kế game + Nội dung |  | 2: TONE_OF, npcDeep | liunian-pro, remedy-fate | game-npc-deep |
| `npc-gear3d.js` | 716 | 11 | Client/3D |  | 8: measureHeadBind, getHeadProbe, trianglesToKeep, trimmedGeometry, helmetSeat, bandGeometry, … |  | game-outfits, game-quanghoc, game-upgrade-gates |
| `npc-navigation.js` | 205 | 21 | AI/NPC + Nội dung |  | 4: npcSegmentClear, planNpcPath, settleNpc, advanceNpc |  | game-npc-navigation |
| `npc-personas.js` | 156 | 21 | AI/NPC + Nội dung |  | 4: personaAiAllowed, getPersona, personaSystemPrompt, personaBark |  | game-ai-persona, game-fortune, persona-schema |
| `npc-variety.js` | 898 | 21 | AI/NPC + Nội dung |  | 28: hashStr, seededRng, RIG_META, BAKED_OUTFIT, CHILD_RIGS, MALE_RIGS, … |  | game-facegen, game-npc-variety, game-quanghoc, game-shops-aaa |
| `npc.js` | 71 | 21 | AI/NPC + Nội dung |  | 3: hashSeed, rng, makeNpc |  | game-npc-deep, game-npc-variety, story-gen |
| `obstacles.js` | 522 | 30 | Client/3D |  | 54: CELL, addBlock, markSolidCell, unmarkSolidCell, staticSolidCell, cellOf, … |  | career-integration, career-locations, game-collide, game-estate-upgrade, game-heaven, game-impact, game-law, game-motion, game-sky, game-state, saga-core, tienphu |
| `perf.js` | 30 | 30 | Client/3D |  | 2: record, span |  |  |
| `persona-data.js` | 1122 | 21 | AI/NPC + Nội dung |  | 24: PERSONA_CHUNG_LUAT, PERSONA_CHUNG_10_LUAT, PERSONA_VAN_COC, PERSONA_KHONG_TIENSINH, PERSONA_THAY_TUBINH, PERSONA_TRUONG_THIEN_SU, … |  | bark-pool, game-ai-persona, persona-schema |
| `places-ui.js` | 419 | 22 | Client/UI |  | 4: TABS, placesTravelBlockReason, rowsOf, placesBody |  | game-heaven, game-law |
| `prison.js` | 73 | 19 | Thiết kế game |  | 8: JAIL, MINE, ORES, CELLS, jailSpawn, mineSpawn, … |  | game-heaven, game-law |
| `prison3d.js` | 93 | 19 | Thiết kế game |  | 1: createPrison |  |  |
| `production.js` | 117 | 17 | Thiết kế game + Backend |  | 15: SEASON, inSeason, plotsOf, rent, extend, plant, … |  | game-econ |
| `progress.js` | 59 | 11 | Thiết kế game + Client/UI |  | 10: xpFor, levelOf, effLevel, GIATRI, WX_GIATRI, vipActive, … |  | achievements-long, game-goals-upgrade, game-progress, goals-path |
| `protocol.js` | 291 | 31 | Backend + Client |  | 44: allowedTitle, VERSION, ROOM_CAP, MAX_ROOMS, MOVE_HZ, MSG_PER_SEC, … |  | estate-aaa-full, game-auth, game-city-v4, game-cosmetics, game-econ, game-estate-upgrade, game-estate, game-heaven, game-homes, game-jobs, game-law, game-seating, game-spawn, game-state, game-titles, … |
| `que-ui.js` | 313 | 12 | Thiết kế game + Nội dung |  | 1: queBody | meihua, liuyao, xiaoliuren, jinkoujue, qiuqian, hexagram-meaning | game-thay-mo-rong |
| `raze.js` | 123 | 19 | Thiết kế game |  | 7: initRaze, targetNear, strike, applyRazed, tickRaze, razedCount, … |  |  |
| `realm.js` | 91 | 18 | Thiết kế game |  | 14: REALMS, realmState, effectiveLevel, realmOf, canBreak, breakthrough, … |  | achievements-long, game-huyenhoc, game-recovery-state, game-titles, goals-path, hydrate-roundtrip |
| `render.js` | 337 | 30 | Client/3D |  | 5: ROBE, nightLevel, drawPlayer, createRenderer, clientToTile |  |  |
| `render3d.js` | 2329 | 30 | Client/3D |  | 1: create3D | crisis | game-facegen, game-outfit-hooks, game-outfits, game-quanghoc, game-upgrade-gates |
| `river3d.js` | 682 | 10 | Thiết kế game + Client/3D |  | 7: bridgeBody, bridgeRails, riverBridgeBody, bridgeLanternPiers, QUAY_WALL_CLEAR, isQuaySegmentInCity, … |  |  |
| `roads.js` | 94 | 10 | Thiết kế game + Client/3D |  | 8: CITY_R, roadPath, roadLines, FIELD_OUT, FIELD_IN, FIELD_RANGE, … |  |  |
| `roomgrid.js` | 15 | 10 | Thiết kế game + Client/3D |  | 5: COLS, SLOT_EST, slotOrigin, SHOP_SIZE, shopSize |  |  |
| `rooms.js` | 108 | 10 | Thiết kế game + Client/3D |  | 19: TEMPLE_NB, roomSpecs, roomByKey, roomAtDyn, insideOf, exitOf, … |  | career-integration, career-locations, estate-aaa-full, game-homes, game-maps, game-npc-variety, game-shops-aaa, saga-waypoint |
| `saga-core.js` | 2025 | 11 | Thiết kế game + Client/UI |  | 20: scoreVillaSandboxPlan, captureStepSnapshot, activateQuestIfNeeded, buildEvalContext, nearPoint, evalEvidence, … | crisis | saga-core, saga-world-ui |
| `saga-data.js` | 2040 | 11 | Thiết kế game + Client/UI |  | 23: SAGA_VERSION, SCARE_WORDS_RE, HANZI_RE, IOS_BANNED_RE, BANNED_VI_WORDS_RE, APPROACH_META, … |  | saga-core, saga-waypoint |
| `saga-state.js` | 687 | 11 | Thiết kế game + Client/UI |  | 37: SAGA_STATE_VERSION, SAGA_PK_MAX, SAGA_DONG_MAX, SAGA_DAILY_PK_CAP, SAGA_MAX_FLAGS, SAGA_MAX_ECHOES, … |  | saga-core, saga-world-ui |
| `saga-ui.js` | 2510 | 22 | Client/UI |  | 3: hasActiveCrisisLock, isEditableTarget, createSagaUI |  | css-hud-overlap, game-chat-contract, game-chat-history, saga-world-ui |
| `saga-waypoint.js` | 740 | 22 | Client/UI |  | 16: PORTALS, FIXED_ROOM_PORTALS, SKY_CRANE_SHUTTLES, TIEN_PHU_COURTYARD_ANCHORS, isSkyVillaRoom, outerSkyIslandAt, … |  | saga-core, saga-waypoint |
| `saga-world.js` | 2755 | 21 | AI/NPC + Nội dung |  | 15: TIEN_PHU_SUMMITS, SAGA_WORLD_NPCS, SAGA_CRANE_PADS, SAGA_MEDITATE_SPOTS, SAGA_VILLA_MIN_SCORE, SAGA_VILLA_SANDBOX_PRESETS, … | crisis | game-npc-variety, saga-core, saga-waypoint, saga-world-ui |
| `saga.css` | 1048 | 22 | Client/UI |  | 0 |  | css-hud-overlap, css-narrow |
| `save-health.js` | 16 | 31 | Backend + Client |  | 1: createSaveHealth |  | game-save-health, save-feedback |
| `season.js` | 12 | 10 | Thiết kế game + Client/3D |  | 2: SEASONS, seasonOf |  |  |
| `seating.js` | 665 | 10 | Thiết kế game + Client/3D |  | 28: MIN_SLOT_SPACING, ANTI_OVERLAP_DIST, ANTI_OVERLAP_DY, VALID_POSES, poseSitMode, makeSingleSlot, … |  | game-seating |
| `sect.js` | 275 | 10 | Thiết kế game + Client/3D |  | 2: COURT_TREES, buildSect |  |  |
| `shop-cast.js` | 656 | 21 | AI/NPC + Nội dung |  | 2: SHOP_OWNER_LINES, populateShopCast |  |  |
| `shop-catalog.js` | 712 | 15 | Thiết kế game + Backend |  | 6: hashCatalog, WARD_TERROIR, TRADE_SPECIALTIES, resolveSpecialtyFromBase, buildShopCatalog, catalogOverlapRatio |  | game-shops-aaa |
| `shop-data.js` | 27 | 15 | Thiết kế game + Backend |  | 3: SVC, svcInfo, USE_VERB |  |  |
| `shop-interiors.js` | 1378 | 30 | Client/3D |  | 8: SHOP_ASSET_DIMS, ensureShopPack, placeShopAsset, placeShopPendant, updateShopVfx, TRADE_INTERIOR_CONFIG, … |  | game-shops-aaa |
| `shop-ui.js` | 583 | 15 | Thiết kế game + Backend |  | 3: fsView, listingsView, openSpot |  |  |
| `shops.js` | 81 | 10 | Thiết kế game + Client/3D |  | 3: FACADE_WD, cityShops, shopByHouse |  | game-items, game-npc-variety, game-shops-aaa |
| `sky-aaa.js` | 2383 | 30 | Client/3D |  | 23: SEASON_ATM, seasonAtm, HEAVEN_REALM_TINTS, SHARED_ATM, computeCelestialArc, syncAtmosphere, … |  |  |
| `spawn.js` | 38 | 10 | Thiết kế game + Client/3D |  | 4: WARD_OF_WX, WX_VI, spawnOptions, savablePos |  | game-spawn |
| `state.js` | 465 | 11 | Thiết kế game + Client/UI |  | 49: KEY, REWARD, CAPS, INCENSE_MS, TITLES, TEAS, … |  | achievements-long, game-amduc, game-auth, game-cases, game-chat-contract, game-chat-history, game-cosmetics, game-estate, game-fate, game-huyenhoc, game-illness, game-items, game-law, game-life, game-… |
| `stations.js` | 1124 | 12 | Thiết kế game + Nội dung |  | 8: esc, softRating, chartOf, todayInfo, openBook, openClassicalList, … | crisis, chart, zhai, daily, qiuqian, constants, daily-guide | game-chat-history, game-facegen |
| `story-gen.js` | 191 | 21 | AI/NPC + Nội dung |  | 2: storySeed, makeStory | han-nuan, liunian-pro | story-gen |
| `street-quarter-plan.js` | 313 | 10 | Thiết kế game + Client/3D |  | 12: KIOSK, dressHash, dressRand, stallWidth, nearDressCross, roadDressSlots, … |  |  |
| `street-quarter3d.js` | 302 | 10 | Thiết kế game + Client/3D |  | 2: registerStreetQuarters, buildStreetQuarterCell |  |  |
| `streets.js` | 48 | 10 | Thiết kế game + Client/3D |  | 3: AAA_SPECS, STREET_SEED, streetHouses |  |  |
| `temples.js` | 32 | 12 | Thiết kế game + Nội dung |  | 4: GODS, GOD_OF_WARD, GOD_OF_NB, godOfTemple |  |  |
| `terrain-mesh.js` | 181 | 30 | Client/3D |  | 11: ROAD_RES, CHUNK, CHUNKS, groundAt, SKIRT_MIN, skirtDepths, … |  | game-impact, game-terrain-skirt |
| `terrain.js` | 237 | 10 | Thiết kế game + Client/3D |  | 29: SCALE, WORLD, HALF, WATER, CLOUD_SEA, EDGE, … |  | career-locations, game-city-v4, game-halls, game-heaven, game-impact, game-law, game-mansion, game-motion, game-quanghoc, game-sky, game-terrain-skirt, game-water, saga-core, saga-waypoint, terrain |
| `tex-idle.js` | 50 | 30 | Client/3D |  | 2: startTexIdle, texIdleTick |  |  |
| `textures.js` | 319 | 30 | Client/3D |  | 19: PAL, rng, lacquerTex, panelTex, stoneTex, roofTex, … |  |  |
| `thaitue.js` | 81 | 12 | Thiết kế game + Nội dung |  | 3: suiYear, thaiTue, thaiTueBark | taisui-general, taisui, constants | game-vanmenh |
| `titles-core.js` | 806 | 11 | Thiết kế game + Client/UI |  | 7: SAVED_UNLOCK_ALLOWED_KINDS, legacyTitleForXp, checkTitleProgress, evaluateTitles, activeTitle, listTitlesWithProgress, … |  | game-titles |
| `titles-data.js` | 1122 | 11 | Thiết kế game + Client/UI |  | 23: TITLES_DATA_VERSION, TITLE_NAME_MAX_LEN, EIGHT_HALL_IDS, ALL_CAREER_QUEST_IDS, SCARE_WORDS_RE, HANZI_RE, … |  | game-titles |
| `titles-state.js` | 271 | 11 | Thiết kế game + Client/UI |  | 20: TITLES_STATE_VERSION, DEFAULT_TITLE_ID, TITLES_MAX_UNLOCKED, TITLES_MAX_SEEN, TITLES_KEY_MAX, FORBIDDEN_BIRTH_KEYS, … |  | game-titles |
| `titles-ui.js` | 817 | 22 | Client/UI |  | 5: TITLE_WIRE_RETRY_MS, sanitizeTitleVi, syncOverheadNameTag, titlesBody, createTitlesBridge |  | game-titles |
| `titles.css` | 734 | 22 | Client/UI |  | 0 |  | css-narrow, game-titles |
| `transfer.js` | 119 | 17 | Thiết kế game + Backend |  | 7: TRANSFER_VERSION, TRANSFER_LIMIT, transferKey, transferAmount, transferSerial, applyTransfer, … |  | game-transfer-server, game-transfer |
| `trees.js` | 206 | 30 | Client/3D |  | 4: barkTexture, treeTextures, makePine, makeLeafTree |  |  |
| `tutorial.js` | 42 | 11 | Thiết kế game + Client/UI |  | 7: STEPS, tutState, active, current, advance, skip, … |  | game-spawn |
| `vanmenh-ui.js` | 159 | 12 | Thiết kế game + Nội dung |  | 4: roomData, vanBiaBody, vanGateBody, thaiTueBody | constants |  |
| `vanmenh.js` | 91 | 12 | Thiết kế game + Nội dung |  | 4: VAN_GATES, vanMenh, vanBiaBark, vanGateBark | life-trajectory, dayun-changsheng, phase-narrative, constants | game-vanmenh |
| `vehicles.js` | 114 | 15 | Thiết kế game + Backend |  | 19: VEHICLES, SEIZE_DAYS, HOUSE_UPKEEP, PANTRY_MS, FLY_WAKE_PER_MIN, garage, … |  | game-fate, game-vehicles |
| `venue.js` | 87 | 17 | Thiết kế game + Backend |  | 8: dishValue, priceFactor, sellable, score, dayCost, settleDay, … |  | game-econ |
| `wardrobe-ui.js` | 135 | 11 | Thiết kế game + Client/UI |  | 1: wardrobeBody | constants | game-outfits |
| `water.js` | 123 | 16 | Thiết kế game + Client/3D |  | 12: setWaterTime, waterTime, WAVES, AMP, wind, waveHeight, … |  | game-water, tienphu |
| `water3d.js` | 127 | 30 | Client/3D |  | 7: time, RIPPLE_N, tick, ripple, waveGLSL, SHARED_UNIFORMS, … |  |  |
| `waterways.js` | 204 | 10 | Thiết kế game + Client/3D |  | 22: WATER_LEVEL, CITY_WALL_A, CITY_FLAT_A, RIVER_ARC_U, LAKE_U, QUAY_W, … |  | game-city-v4, game-impact, game-motion, game-water |
| `work-games.js` | 209 | 14 | Thiết kế game + Backend |  | 4: rng, HERBS, play, GAME_KINDS |  |  |
| `work.js` | 392 | 14 | Thiết kế game + Backend |  | 2: ERR, createWork |  |  |
| `world.js` | 409 | 10 | Thiết kế game + Client/3D |  | 22: COLS, ROWS, TILE, PROPS, HALLS, PLACES, … |  | career-locations, estate-aaa-full, game-halls, game-homes, game-motion, game-state, saga-core, saga-waypoint |
| `world3d.js` | 1031 | 30 | Client/3D |  | 4: QUALITY, libParts, instanceLib, createWorld |  | game-flora-hooks, game-flora, game-impact, game-interior-map-hooks, game-quanghoc, game-upgrade-gates |
| `zheri-case.js` | 134 | 12 | Thiết kế game + Nội dung |  | 10: ZHERI_STEPS, ZHERI_TITLE, CHONG, OFFICERS, JOB_VI, birthZhi, … | zheri, constants | game-zheri |
| `career/career.css` | 631 | 14 | Thiết kế game + Client/UI |  | 0 |  |  |
| `career/chapter-content.js` | 479 | 14 | Thiết kế game + Client/UI |  | 1: chapterContent |  |  |
| `career/chapter-scene.js` | 284 | 14 | Thiết kế game + Client/UI |  | 2: helperProjection, createChapterScene |  |  |
| `career/content.js` | 298 | 14 | Thiết kế game + Client/UI |  | 7: CONTENT_VERSION, QUESTS, WORLD_OUTCOMES, projectWorld, routeAccess, questById, … |  | career-chapter, career-controller, career-core, career-expansion, career-finale, career-locations, career-practice, career-store, career-world |
| `career/controller.js` | 335 | 14 | Thiết kế game + Client/UI |  | 1: createCareerController |  | career-controller |
| `career/core.js` | 454 | 14 | Thiết kế game + Client/UI |  | 8: validateCareerState, newCareerState, startQuest, startPractice, currentStep, chooseAction, … |  | career-chapter, career-core, career-expansion, career-finale, career-practice, career-store |
| `career/expansion.js` | 109 | 14 | Thiết kế game + Client/UI |  | 1: expansionContent |  |  |
| `career/finale.js` | 114 | 14 | Thiết kế game + Client/UI |  | 1: createCareerFinale |  | career-finale |
| `career/interactions.js` | 16 | 14 | Thiết kế game + Client/UI |  | 3: EVIDENCE_CONFIRM, isUnorderedStep, evidencePreview |  | career-chapter, career-controller, career-core, career-practice |
| `career/layout.js` | 26 | 14 | Thiết kế game + Client/UI |  | 2: LAYOUT_CONFIRM, layoutPreview |  | career-chapter, career-controller, career-core, career-expansion |
| `career/locations.js` | 70 | 14 | Thiết kế game + Client/UI |  | 3: careerLocations, locationFor, workbenchLocation |  | career-locations |
| `career/profile.js` | 92 | 14 | Thiết kế game + Client/UI |  | 1: careerProfile |  | career-store |
| `career/props.js` | 1209 | 14 | Thiết kế game + Client/UI |  | 2: CAREER_FAMILIES, buildCareerWorkbench |  | career-world |
| `career/scene.js` | 301 | 14 | Thiết kế game + Client/UI |  | 2: projectProgress, createCareerScene |  |  |
| `career/store.js` | 199 | 14 | Thiết kế game + Client/UI |  | 1: createCareerStore |  | career-chapter, career-expansion, career-practice, career-store |
| `career/story.js` | 76 | 14 | Thiết kế game + Client/UI |  | 1: careerJournal |  | career-chapter |
| `career/ui.js` | 956 | 14 | Thiết kế game + Client/UI |  | 1: createCareerUI |  |  |

## A1.3 Máy chủ `worker/`

| tệp | dòng | chương | bộ phận | vai trò (đầu tệp) | test |
|---|---|---|---|---|---|
| `worker/accounts.js` | 192 | 31 | Backend |  | accounts-corrupt |
| `worker/admin-ui.js` | 1653 | 32 | Vận hành |  | ai-admin-log, studio-overhaul |
| `worker/admin.js` | 1075 | 32 | Vận hành |  | admin-events-recent, admin-kv-uncatch, ai-log-error, kv-safe, logevent-throttle, studio-overhaul, worker-frontdoor-kv, worker-log |
| `worker/auth.js` | 210 | 31 | Backend |  | auth-rpc-retry, auth-timeout, timeout-retry |
| `worker/crashlog.js` | 39 | 32 | Vận hành |  |  |
| `worker/economy.js` | 35 | 31 | Backend |  | game-transfer-server |
| `worker/estate.js` | 77 | 31 | Backend |  | estate-aaa-full |
| `worker/guild.js` | 25 | 31 | Backend |  |  |
| `worker/index.js` | 284 | 31 | Backend |  | ai-admin-log, ai-stream-guard, auth-rpc-retry, kv-safe, npc-chat-kv-guard, timeout-retry, worker-fetch-catch, worker-frontdoor-kv, worker-log |
| `worker/kv-safe.js` | 30 | 31 | Backend |  | kv-safe, worker-fetch-catch |
| `worker/llm.js` | 97 | 21 | AI/NPC + Backend |  | game-ai-model, game-chat-contract, game-chat-history, logevent-throttle, timeout-retry, worker-log |
| `worker/log.js` | 62 | 32 | Vận hành |  | worker-log |
| `worker/npc-chat.js` | 108 | 21 | AI/NPC + Backend |  | crisis, game-chat-contract, game-chat-history, npc-chat-kv-guard, worker-log |
| `worker/quan-room.js` | 416 | 31 | Backend |  | estate-aaa-full, game-seating, game-state, quan-mmo, quan-room-harden, worker-log |

