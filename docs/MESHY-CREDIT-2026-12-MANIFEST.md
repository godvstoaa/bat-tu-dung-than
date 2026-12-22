# Đốt credit Meshy trước hạn 29/12/2026 — manifest

Lệnh người dùng 17/12/2026: «đốt nốt credit đi xem cái nào cần tạo thì tạo meshy ấy» (ảnh gói Pro: 1 057 general + 200 agent,
1 000 general hết hạn 29/12/2026).

> **Ngoại lệ luật:** `ART_BIBLE.md` dòng 49 cấm dùng dịch vụ AI sinh 3D tốn credit. Lệnh trên là lệnh trực tiếp của người dùng
> cho đúng đợt này; credit đã trả và sẽ mất nếu không dùng. Không đổi luật chung.

Chạy: `node scripts/meshy-burn.mjs pump` (lặp đến khi xong) · danh sách `assets-meshy/manifest-2026-12.json` ·
trạng thái / task id `assets-meshy/state-2026-12.json` · tệp gốc `assets-meshy/raw-2026-12/` · thumbnail `output/meshy-burn-2026-12-17/thumbs/`.

## 1. Nghiên cứu — nguồn đã xem

| Nguồn | Học được |
|---|---|
| `GET /openapi/v1/balance` (17/12) | API thấy **1 057** (1 000 tháng + 57 vĩnh viễn). 200 «Agent credits» không dùng được qua API. |
| docs.meshy.ai/en/api/pricing | Text-to-3D `latest` (meshy-7.5): lưới 20, có texture 2K = 30; rig 5; động tác 3 / động tác (≤ 10 / lệnh); Text-to-Motion prime 10, swift 3. |
| docs.meshy.ai/en/api/rigging | `animation_type: quadruped` — **gắn xương được cả thú bốn chân**; người: mặt hướng +Z, ≤ 380k tam giác, cần có texture. |
| docs.meshy.ai/en/api/animation + `GET /animations/library` | 804 động tác (dedupe, `output/meshy-burn-2026-12-17/anim-lib-uniq.json`); thú: chó 10, mèo 7, bò 7, hươu 4, ngựa 26, thỏ 10, cáo, sói, báo. `action_ids` ≤ 10 gộp một GLB. |
| docs.meshy.ai/en/api/text-to-motion | Sinh động tác từ chữ (2–10 s), áp lên rig bằng `motion_task_id`. Clip giữ 3 ngày → tải ngay. |
| `docs/NHAN-VAT-MESHY-MANIFEST.md` §7–§8 | Goal 3 còn mở: **thay master / npc_villager / npc_merchant** (lưới cũ mặt gãy góc); `npc_villager` (bà áo đỏ) đóng vai nam. Động tác cử chỉ cần đạo cụ → bỏ; chào kiểu Tây (Gentlemans_Bow) bị loại vì sai văn hoá. |
| `FEEDBACK_LOG.md` (Meshy) | Công trình Meshy texture 1024 → 7–50 px/m, đã **bỏ Meshy cho công trình**. Người dùng chê động tác lặp. → Đợt này KHÔNG sinh nhà; chỉ người, thú, động tác. |
| Kiểm kho `public/models/` (976 tệp) + `src/game` | Không có **một con vật sống nào** trong game (chỉ `lib_horse` tĩnh, ngựa thuyền). NPC phố chỉ 8 lưới, phân vai bằng phụ kiện (`npc_hat_guard`, `npc_hand_fan`…). |

## 2. Quy tắc (số đo)

| Hạng mục | Quy tắc |
|---|---|
| Người | `ai_model latest`, remesh tam giác 30 000, A-pose, texture PBR 2K, rig MeshyRig với chiều cao đúng vai (trẻ 1,22 m; người lớn 1,60–1,78 m — khớp §23.2). Tay không cầm gì (đạo cụ gắn bằng `accessories.js`). |
| Thú | remesh 20 000, rig `quadruped`, kích thước giữ theo model rồi chuẩn hoá trong game: chó vai 0,5 m, mèo 0,25 m, trâu 1,4 m, ngựa 1,55 m, hươu 0,95 m, thỏ 0,2 m. |
| Duyệt | Xem thumbnail preview trước khi chi 10 credit refine; hỏng (tay chân dính, mặt méo, sai trang phục) → reject, sinh lại. |
| Động tác | Mua thêm 30 động tác thư viện (3 bộ × 10) trên rig `c_guard`, ghép sang mọi nhân vật bằng `tools/nhanvat.js` (`nv.bake` theo không gian thế giới) như đợt preset. 6 động tác Text-to-Motion cho cử chỉ Á Đông thư viện không có (ôm quyền, chắp tay vái, chắp tay sau lưng, quạt, thiền, rao hàng). |
| Ngân sách hiệu năng (khi nối vào game) | người ≤ 40k tam giác bản gần (như §2.1 nhân vật), thú ≤ 12k; texture thường 1024 / `.hd` 2048; mỗi file ≤ 1,2 MB; thú ở xa > 40 m ẩn. |

## 3. Ngân sách credit (dự kiến)

| Nhóm | Số | Đơn giá | Credit |
|---|---|---|---|
| Người (preview 20 + refine 10 + rig 5) | 12 | 35 | 420 |
| Thú (35) + động tác (31 × 3) | 6 | — | 303 |
| Bộ động tác người | 30 | 3 | 90 |
| Text-to-Motion prime + áp | 6 | 13 | 78 |
| Dự phòng sinh lại | — | — | ~160 |
| **Tổng** | | | **≈ 1 050** |

## 4. Checklist kiểm

| Hạng mục | Cách kiểm | Kết quả |
|---|---|---|
| Thumbnail preview từng model | `sheet-preview-0.jpg`, `sheet-preview-1.jpg` | ✔ 20/20 đạt lần đầu, 0 lần sinh lại |
| Bảng ảnh textured, cùng ánh sáng | `sheet-refine.jpg` | ✔ mặt rõ, không loang, đúng trang phục |
| Rig + động tác: không rách da / vặn khớp | Blender 5.3 headless, 5 khung / clip: `strip-motions.jpg`, `strip-sets.jpg`, `strip-animals.jpg` | ✔ 6 motion + 39 clip người + 35 clip thú; ngựa Turn_* xoay gốc (đúng clip) |
| Tam giác / xương / clip / dung lượng | `audit.mjs` → `audit.txt` | ✔ người 30 000 tris · 24 xương MeshyRig; thú 20 000 · 39–54 xương; gốc 7,5–11,5 MB/file (chưa nén) |
| Credit | `balance` trước 1 057 → sau 57 | ✔ tiêu 1 000 = toàn bộ credit tháng; 57 vĩnh viễn (không hết hạn) giữ lại |

## 5. Kết quả (17/12/2026)

| Nhóm | Đã có (`assets-meshy/raw-2026-12/`, git bỏ qua, 1,1 GB) | Credit |
|---|---|---|
| 14 người có xương (`*.textured.glb`, `*.rigged.glb`, + walking/running Meshy tặng) | c_master, c_villager (nam — sửa lỗi bà áo đỏ đóng vai nam), c_merchant (3 vai thay lưới cũ, goal 3 NHAN-VAT-MESHY) + c_guard, c_daoist, c_child, c_girl, c_scholar, c_lady, c_porter, c_waitress, c_fisher, c_herbalist, c_official | 14 × 35 = 490 |
| 6 thú có xương + động tác (`a_*.anim.glb`) | chó 7 clip, mèo 6, trâu 6, ngựa 6, hươu 4, thỏ 6 — game trước đó **không có con vật sống nào** | 6 × 35 + 35 × 3 = 315 |
| 39 động tác thư viện trên rig MeshyRig (`set_*.anim.glb`) | 7 kiểu đứng mới + 3 nói chuyện; ngồi ngủ gục bàn, ngủ gật, ngả ghế, khoanh tay, trả lời, vỗ tay, nhặt đồ, đẩy, đau đầu; 10 kiểu đi (vội, che ô, khập khiễng, xách túi…); 9 chuyển ngồi ↔ đứng, ngủ, thức dậy, ngồi xếp bằng | 39 × 3 = 117 |
| 6 động tác Text-to-Motion Á Đông (`m_*.anim.glb` + `.motion.fbx`) | ôm quyền, chắp tay vái, chắp tay sau lưng, quạt, thiền, rao hàng | 6 × 13 = 78 |
| **Tổng** | | **1 000** |

## 7. Nối vào game (18/12/2026 — lệnh «/goal hoàn thiện toàn bộ đi»)

### 7.1 Quyết định + lý do (≥ 2 phương án)
| Việc | Phương án A | Phương án B | Chọn |
|---|---|---|---|
| 3 vai «thay lưới cũ» (thầy / dân / thương) | Ghi đè `master*`, `npc_villager*`, `npc_merchant*` | Thêm rig mới `npc_thay`, `npc_dan`, `npc_thuong`, đưa vào cùng nhóm vai | **B** — 3 rig cũ mang 5 bảng đo riêng (nhuộm KEYS, mắt EYES, neo phụ kiện, tay kéo dài ARM_K của `npc_villager`, test charfix 65 cổng); ghi đè làm sai cả 5 bảng + vỡ test. `npc_villager` là rig NỮ trong RIG_META, còn `c_villager` là nam → không thể thay tại chỗ |
| Màu áo NPC mới | Đo vùng nhuộm KEYS cho 14 texture | Không nhuộm; đa dạng = 14 lưới riêng | **B** — áo đã mang màu nghề (lính đỏ, thương vàng, phu nhân hồng); nhuộm sai vùng làm hỏng mặt |
| Phụ kiện 3D (mũ, râu, áo choàng) | Đo neo cho 14 rig | Rig mới chỉ nhận đồ cầm tay (`BAKED_OUTFIT`) | **B** — mũ giáp, nón lá, mũ quan, búi tóc đã nằm trong lưới → mũ 3D sẽ đâm xuyên |
| Thú | Instanced + shader như đàn chim | SkinnedMesh + mixer + não từng con | **B** — clip Meshy là xương, cần mixer; số con ít (30), chỉ tải khi tới gần |

### 7.2 Kỹ thuật mới (luật §4.3) — đã đo
- **Tác tử thú có nhu cầu** (`src/game/fauna/brain.js`): 5 trục tính cách, 4 động lực trôi (đói, mệt, sợ — bán rã 3–12 s theo «calm», chán), nhận thức có trễ log-normal riêng (người lại gần / chạy xộc, cả đàn bỏ chạy, **tò mò** khi người đứng gần đi chậm), utility × phạt lặp (trí nhớ 4) × phạt trùng đàn → softmax T = 0,22–0,34. RNG riêng (mulberry32, hạt FNV từ id).
- **Nhường lượt qua bảng đen** (`LAST_DECIDE`): con cùng đàn vừa quyết định trong khung → hoãn log-normal 0,15 s. Đo: cặp cùng đàn cùng chuyển sang một việc trong cùng khung **1,1 → 0 /phút**.
- **Khử trôi gốc clip đi** (`tools/nhanvat.js` tuỳ chọn `inPlace`): bỏ độ trôi tuyến tính của `Hips.position` → vòng lặp đầu = cuối.

| Loài | can đảm | tò mò | năng động | thân người | điềm tĩnh | đi / chạy (m/s) | bán kính nhà |
|---|---|---|---|---|---|---|---|
| chó | 0,62 | 0,70 | 0,62 | 0,72 | 0,45 | 1,3 / 4,6 | 22 |
| mèo | 0,38 | 0,55 | 0,35 | 0,35 | 0,65 | 0,8 / 3,8 | 14 |
| trâu | 0,80 | 0,20 | 0,25 | 0,30 | 0,85 | 0,9 / 3,0 | 26 |
| ngựa | 0,50 | 0,40 | 0,50 | 0,45 | 0,60 | 1,5 / 6,5 | 24 |
| hươu | 0,18 | 0,35 | 0,45 | 0,10 | 0,40 | 1,2 / 7,5 | 40 |
| thỏ | 0,12 | 0,45 | 0,60 | 0,08 | 0,30 | 0,9 / 5,5 | 16 |
(mỗi con lệch ±0,15 quanh giá trị loài)

### 7.3 Số đo
**Đóng gói** (`scripts/nhanvat-pack.mjs` ROLES mới, `scripts/fauna-pack.mjs`):
- 14 người: bản thường 0,41–0,69 MB · `.hd` 0,78–1,54 MB · `.lod` 6 000 tg (ngư phủ 8 768) 0,37–0,55 MB · `.anim` 22–26 clip 0,30–0,39 MB · bản gần 30 000 tg. Mỗi người **37–41 động tác** trong game (15 nền + 22–26 tải muộn).
- 6 thú: chó 7 000 tg 0,50 MB · mèo 5 000 / 0,52 · trâu 8 000 / 0,42 · ngựa 12 000 / 0,55 (8 000 làm vỡ đường nối UV lông → nâng, sai số 0,004) · hươu 6 000 / 0,48 · thỏ 3 500 / 0,35. Bỏ `dog_dog_squat` / `dog_dog_over` (ảnh kiểm: KHÔNG ngồi / nằm).
- Chớp mắt: 12/14 rig (đo `scripts/nhanvat-eyes.mjs`, ảnh `output/meshy-integrate-2026-12-18/blink/sheet-{a,b,c}.jpg`), nhịp trong game 3–8 lần / 20 s = 9–24 /phút.

**Bộ não thú** (`node scripts/test-game-fauna.mjs`, 10 phút, 21 con, người chơi dừng xem từng đàn 20 s và chạy xộc 8 s / 45 s): **8/8 ĐẠT** — entropy việc 1,82–2,43 bit · cùng chuyển cùng khung 0 /phút · cặp cùng đàn cùng việc 33 % thời gian · độ lệch chuẩn trễ phản ứng 0,29–0,7 s · hươu bỏ chạy 145 s/con so với trâu 0 · chó lại gần người có · 0,0004 ms/con/bước.

**Trong game thật** (`node scripts/meshy-ingame-shots.mjs fauna|npc|perf`, ảnh `output/meshy-integrate-2026-12-18/ingame/`):
- 12 đàn / 30 con đặt được (0 đàn bị loại); tải theo khoảng cách (17/30 sau khi đi qua 6 đàn) · 0 lỗi trang · 0,11–0,15 ms/khung cho cả hệ thú.
- Chạy xộc vào đàn hươu: 4 con, độ trễ phản ứng 0,24–3,09 s, con thì bỏ chạy, con cảnh giác.
- Dân phố dùng rig mới **279 / 851 người (33 %)**: thương 77, hầu trà 74, dân 61, lang y 61, ngư phủ 4, phu 4, lính 3, đạo sĩ 3, thầy 3, phu nhân 3, thư sinh 2, quan 1.
- FPS Sơn Môn 20 s (headless, d3d11): có thú 31,8 (p50 25,2 ms, p95 45,7) · `?nofauna=1` 33,2 (p50 27,5, p95 44,7) — chênh trong nhiễu đo.
- Test cũ vẫn đạt: npc-variety 9/9 · facegen 35/35 · npc-deep 7/7 · outfits 18/18 · charfix phần file 8/8 rig (phần trình duyệt cần server 5305 của phiên khác — không chạy được lúc đo).

### 7.4 Đợt 2 (18/12 chiều — hook «hoàn thiện toàn bộ» còn mở 5 mục)
| Việc | Phương án A | Phương án B | Chọn |
|---|---|---|---|
| 45 động tác mới cho 8 rig cũ | Nướng thêm vào `<id>.anim.glb` | File riêng `<id>.anim2.glb`, `characters.js › loadAnims` gộp | **B** — charfix khoá md5 của `.anim.glb` (8/8 khớp `anim-md5-before.txt` sau khi làm) |
| Chớp mắt bé trai / bé gái | Co UV dọc quanh tâm mắt | Mí theo **vị trí nghỉ của đỉnh** (`EYES3D`: 3 điểm/mắt lấy bằng `nv.pickRest`, shader nhận `position` gốc) | **B** — mắt hoạt hình vắt qua mép mảnh UV nên mọi cách theo UV đều vỡ; vị trí nghỉ không phụ thuộc UV, xương đầu kéo theo |
| Đầu thú nhìn | Xoay theo quaternion thế giới | Xoay trong **không gian mô hình** (P⁻¹·D·P·local), chia đều cho cả chuỗi cổ (≤ 3) + đầu | **B** — gốc soi gương scale −1 làm quaternion thế giới sai dấu; chỉ xoay neck2+đầu thì chó không đổi (ảnh `ingame/gaze-sheet.jpg` → `gaze-sheet4.jpg`) |
| Soi gương thú | Lật mỗi lần đổi việc | Cố định theo con lúc tải (≈ 50 %) | **B** — lật giữa lúc trộn clip gây giật |
| Tiếng thú | File âm thanh | Tổng hợp WebAudio (`audio.js › animalCall`), cao độ riêng từng con 0,86–1,14 | **B** — dự án không dùng file âm, cùng khuôn `enabled` + `noiseBuffer` |

Kỹ thuật mới (§4.3): **mí mắt theo vị trí nghỉ** (shader `hq-char-v2-e3`) · **chuỗi điểm nhìn log-normal cho thú** (người chơi / bạn đàn / đất / phía trước, trọng số theo việc + tính cách, giữ trung vị 1,3–1,8 s, đầu tới dần ≈ 0,17 s, giới hạn ±69° ngang ±24° dọc, quá sau lưng thì nhìn thẳng) · **tiếng kêu theo sự kiện não** (đổi sang bỏ chạy 55 %, chào khi lại gần 10–46 % theo «thân người», cảnh giác 40–70 % theo «can đảm», kêu vu vơ cách log-normal 45–85 s; tắt khi > 38 m, suy giảm bình phương, cả hệ cách nhau ≥ 0,35 s để không đồng ca).

Số đo đợt 2:
- `.anim2.glb` 8 rig cũ: 10–17 clip, 0,15–0,24 MB; ảnh `old-rigs.jpg` đúng dáng ở npc_nu, npc_villager, master, npc_lao.
- Mắt trẻ em: `blink/sheet-kids.jpg` khép kín 2/2 rig, 5 lần / 20 s mỗi bé (15 /phút).
- Thú trong game (`meshy-ingame-shots.mjs fauna`, 6 102 khung): 17/17 con đã tải có xương đầu · 9 con soi gương · 194 lần đổi điểm nhìn (17 nhìn người) · đứng cạnh đàn chó 25 s: 35 lần đổi điểm nhìn, 8 lần nhìn người, 7 lần muốn kêu · cả lượt đo 49 lần muốn kêu (chạy 25, vu vơ 11, chào 7, cảnh giác 6) — `calls = 0` vì headless tắt âm (đúng cổng `enabled`) · 0,186 ms/khung cho cả hệ thú (trước đợt 2: 0,11–0,15) · 0 lỗi.
- `animalCall` trong Chromium thật: tắt âm → false; bật → 6/6 loài true, loài lạ → false; 0 lỗi trang.
- Lượt đo cuối (`fauna-r3.log`, 7 546 khung, sau khi đổi sang xoay trong không gian mô hình): 229 lần đổi điểm nhìn (16 nhìn người) · 6 504 lần xoay đầu · 51 lần muốn kêu (chạy 32, vu vơ 12, cảnh giác 5, chào 2) · 10 con soi gương · 17/17 có xương đầu · **0,158 ms/khung** · 0 lỗi. Tự tương quan góc đầu chó ở độ trễ 3 s: **0,174** (< 0,5 — goal 3 đạt; con thứ hai ngủ cả 60 s nên sd = 0).
- Ảnh hướng đầu ép trái / giữa / phải / ngẩng: `ingame/gaze-sheet4.jpg` (chó, mèo), `gaze-sheet3.jpg` (ngựa, thỏ), `gaze-sheet.jpg` (trâu).
- Lang y chuyển sang EYES3D (goal 2): `blink/sheet-lang.jpg` khép kín 2 mắt, hết vệt sẫm, 6 lần / 20 s. Thử mẫu màu da dưới mắt → ra màu quầng thâm xám tím (`sheet-lang2.jpg`) → bỏ, giữ mẫu gò má.
- `test-game-charfix --port 5180` (đủ phần trình duyệt): **65/65 PASS**. Vite build sạch 19,6 s, không chuỗi khoá Meshy trong bản build.
- **Tiêu chí goal 2 (§6 cũ)** — `node scripts/meshy-idle-entropy.mjs` (trong game, 3 bản/rig × 10 phút mô phỏng, mẫu 1 s; công tắc đo `globalThis.__noAnim2`, cache `.anim` làm nóng trước): entropy dáng đứng 8 rig cũ trung bình **3,473 → 4,117 bit (+0,645, ĐẠT ≥ 0,5)**; từng rig: hero_m +1,39 · merchant +0,71 · lão +0,58 · hero_f +0,56 · villager +0,51 · bà +0,50 · master +0,46 · nữ +0,44. Số kiểu đứng thấy được 7–23 → 20–36. (Lượt đầu không làm nóng cho +1,01 — thiên lệch vì `.anim` tải chậm, bỏ.)
- `char-arm-verify --ik` cho 4 rig đã kéo dài tay (orig = `backup-arms/<rig>`, new = `public/models`, k + ik-report từ `charfix/arms/<rig>`): hero_f 68/68 · npc_ba 68/68 · npc_nu 93/93 · npc_villager 102/102 PASS. Sau khi thêm công tắc đo: charfix 65/65 · npc-variety 9/9 · fauna 8/8.
- `test-game-fauna`: 8/8 vẫn ĐẠT. Test cũ: npc-variety 9/9 · facegen 35/35 · npc-deep 7/7 · outfits 19/19.

### 7.5 Đợt 3 (18/12 tối — hook còn nêu 6 mục: não NPC, nghe tiếng thú, hươu, trâu ở ruộng, clip ngồi, entropy master / nữ)
| Việc | Phương án A | Phương án B | Chọn |
|---|---|---|---|
| Não chọn dáng NPC người | Thêm clip / đổi hẹn giờ | **Utility × tính cách (E, calm theo rig ±0,15) × phạt lặp (trí nhớ 5, ×0,45ⁿ) × bảng đen chung (số người đang đứng kiểu đó, ai vừa chọn < 2 s → ×0,08) → lấy mẫu ∝ u^(1/T), T = 0,75–1,1; RNG riêng (mulberry32, hạt FNV(id)+số thứ tự); giữ log-normal trung vị 6–11 s** | **B** (luật §3.4, §4.1 — đổi tầng: từ «thêm clip» sang kiến trúc hành vi) |
| Kiểm tiếng thú khi không có tai | Chỉ đếm «phát / không phát» | **Render OfflineAudioContext trong Chromium thật → WAV + phổ + số đo** | **B** — ảnh phổ lộ lỗi thật: bao biên độ tắt mũ suốt độ dài → sủa chỉ 0,06 s (nghe như tiếng tách) → sửa giữ 60 % rồi tắt, sủa 1–3 tiếng + hơi thở, số tiếng từ RNG riêng con thú |
| Kiểu ngồi thư viện | Ngồi xếp bằng thay tư thế bồ đoàn dựng tay | **4 kiểu ngồi ghế (khoanh tay, vừa ngồi vừa nói, vỗ tay, ngủ gật) — `chairSit` căn hông theo dáng clip mỗi khung, kiểu nào không gập gối → về ngồi gốc (bộ đếm `sitRejected`)** | **B** — ngồi bồ đoàn đã có tư thế dựng tay kiểm kỹ; ngủ gục bàn cần điểm bàn (game không có) |
| Trâu ở ruộng | Lô «Linh Điền Khôn Nguyên» (`cityblocks.generateCity`) | Bãi cỏ ven sông | **B** — đã thử A: ảnh cho thấy sân lát; `cityblocks3d › wardFeatures` (nơi duy nhất gọi `field()`) không được gọi trong thành v4 → game KHÔNG có ruộng dựng thật. Dựng ruộng = việc bố cục thành (file lõi của dòng khác) |

Số đo đợt 3:
- **Não NPC** (`node scripts/meshy-npc-brain.mjs`, 24 người = 8 rig cũ × 3, chạy xen kẽ cùng đồng hồ mô phỏng 10 phút, cùng 30–47 clip cả hai lượt): **7/7 ĐẠT** — cặp đổi sang cùng clip cùng bước 0,6 → **0,1 /phút** · % thời gian cặp cùng rig đứng cùng clip 7,7 → **4,2 %** · lặp A-B-A 15,8 → **8,3 %** · entropy trung bình 4,258 → **4,612 bit**, không rig nào giảm · 1 318 quyết định · 0,0046 ms/người/bước. Công tắc A/B `globalThis.__npcBrainOff`, đồng hồ đo `globalThis.__nbClock`, bộ đếm `npcBrainStats`.
- **Entropy từng rig so với mốc ban đầu (chưa anim2, não cũ)**: master 3,602 → 4,405 (**+0,80**) · npc_nu 3,856 → 4,784 (**+0,93**) — hai rig trước đó < 0,5 nay đạt; mọi rig ≥ +0,5.
- **Tiếng thú** (`node scripts/meshy-fauna-audio.mjs` → `output/meshy-integrate-2026-12-18/audio/{loài}.wav, spectro.png, audio.json`): 4/4 ĐẠT — chó 3 tiếng sủa 0,42 s trọng tâm 1 379 Hz · mèo 0,44 s 909 Hz · trâu 0,95 s 363 Hz (trầm nhất) · ngựa 0,96 s hí + khịt · hươu 0,19 s 1 572 Hz · thỏ dậm 0,02 s; đỉnh 0,04–0,16, không vỡ tiếng.
- **Hươu nhìn**: `ingame/gaze-deer.jpg` — đầu quay trái / phải / ngẩng rõ (đàn Phong Thủy, não khoá đứng yên khi chụp).
- **Kiểu ngồi** (`node scripts/meshy-sit-check.mjs`): ảnh `sit/sheet-{0,1,2}.jpg` 22 rig × 5 kiểu ngồi trên ghế 0,45 m — hông áp mặt ghế, chân chạm đất ở cả 14 rig mới; 8 rig cũ đúng dáng (vệt vân áo ở lão / bà / nữ / villager là bản xa màu đỉnh có sẵn, kiểu `sit` gốc cũng vậy). Mô phỏng 16 người ngồi 10 phút: 5/5 ĐẠT — entropy kiểu ngồi 2,31 bit · cặp đổi cùng kiểu cùng bước 0,1 /phút · 584 quyết định · **0 kiểu bị loại** (gập gối đủ). `.anim2` 8 rig cũ 14–21 clip 0,20–0,29 MB · `.anim` 14 rig mới 26–30 clip 0,35–0,44 MB.
- Thú trong game (`fauna-r4.log`): 12 đàn / 31 con, 0 bỏ · 0,149 ms/khung · tự tương quan góc đầu chó 3 s: 0,198 / −0,075 · 0 lỗi.
- Hồi quy sau đợt 3: charfix 65/65 (đủ trình duyệt) · fauna 8/8 · npc-variety 9/9 · facegen 35/35 · npc-deep 7/7 · outfits 18/18 · vite build sạch 26 s, không chuỗi khoá Meshy.

### 7.6 Đợt 4 (18/12 khuya — hook còn nêu: tâm trạng / nhận thức NPC, ruộng, màu mí, clip bàn / xếp bằng, nghe tiếng, commit)
- **Tâm trạng PAD + nhận thức NPC người** (`characters.js › perceive`, luật §3.2–3.3): P/A nền theo E/calm, bán rã 40 s; người chơi (camera, `setViewer`) lại gần < 6 m → mỗi người tự quyết phản ứng (xác suất 0,3 + 0,55·E) sau trễ log-normal riêng (trung vị 0,55 + 0,9·calm s) → chào (hello / bow / vái / salute / wave); đứng lì < 4 m > 8 s → người hướng nội khó chịu (P giảm), cử chỉ gãi đầu / nhún vai / nghe. Tâm trạng nhân vào: thời gian giữ dáng ×(1,3 − 0,6A), dáng gốc ×(1,2 − 0,5A), cử chỉ ×(0,6 + 1,2A)(0,8 + 0,4P). Bộ đếm `npcBrainStats.{perceived,reacted,ignored,delays}`, đọc `ch.mood()`.
  Đo (`node scripts/meshy-npc-mood.mjs`, 8 thương nhân E 0,84 + 8 thầy E 0,38, người chơi đi tới từng người, 10 phút): **8/8 ĐẠT** — 68 lần nhận thức · 44 phản ứng · 24 tự bỏ qua · trễ 1,35 ± 0,6 s (0,36–2,8) · 1 lần hai người phản ứng cùng bước · cử chỉ thương nhân 63 vs thầy 21 (3×) · JS divergence phân bố việc **0,112 bit** (đạt ngưỡng kiểm 0,1; CHƯA tới mục tiêu 0,3 của goal 4b) · A dao động 0,38–1,0 (thương nhân), 0,07–0,73 (thầy).
- **Ruộng chăn trâu** (`src/game/fauna/paddy.js`, mới): thửa 12×9 m tự dò chỗ phẳng gần bến Nam Môn (lưới 6×5 điểm đi được, chênh cao ≤ 0,45 m, 4 góc xoay); mặt nước bùn phủ theo địa hình, sẫm + ngả lạnh vào giữa (nước sâu), bóng 0,22 phản chiếu trời; bờ đất cong 0,48 × 0,16 m; 574 bụi mạ tự dựng (4 lá × 3 đoạn), lệch vị trí / xoay / cỡ 0,75–1,2 / 3 sắc lục; 15 312 tam giác, chỉ vẽ khi người chơi < 220 m; nhà đàn trâu = tâm ruộng, bán kính gặm 7 m. Ảnh `ingame/paddy.jpg` (rộng · ngang bờ · cận): 2/2 trâu trong ruộng (cách tâm 5 / 6,7 m). Sửa sau ảnh đầu: mặt nước bị lớp phủ đất vườn của thành đè → nâng lên 7 cm.
- **Màu mí EYES3D** — đo thay cảm giác (`node scripts/meshy-lid-tone.mjs <tấm chớp mắt>`: mí = pixel đổi giữa khung mở / khép, vòng da = giãn 7 px): chênh độ sáng mí ↔ vòng da: lang y −3,4 % · bé trai −2,5 % / +0,5 % · bé gái −3,5 % → **< 5 % cả 3 rig, đạt goal 3 không cần sửa** (mí không sáng hơn, nhỉnh tối hơn — đúng bóng hốc mắt).
- **Clip «ngủ gục bàn»**: KHÔNG làm — cần biết ghế nào có bàn trước mặt, thông tin đó nằm ở `interior.js` / `interior-build.js` › `tableSet`, mà `interior.js` thuộc dòng ĐANG «Biệt phủ AAA» (WORK_RULES §1) → bị luật dự án chặn. **«Ngồi xếp bằng»**: KHÔNG thay — trùng tư thế bồ đoàn dựng tay đã qua 17 cổng tay dài (charfix); thay = làm lùi.
- Hồi quy sau đợt 4: não NPC 7/7 (cặp đổi cùng clip cùng bước 1,6 → 0 /phút, A-B-A 15,9 → 7,2 %, 34–51 clip) · charfix 65/65 · fauna 8/8 · npc-variety 9/9 · facegen 35/35 · npc-deep 7/7 · outfits 18/18 · vite build sạch.

### 7.7 Đợt 5 (18/12 — hook còn nêu: ngủ gục bàn, JSD tâm trạng 0,112 < 0,3)
- **Ngủ gục bàn mà không đụng `interior.js`** — đổi tầng giải pháp: thay vì đọc danh sách bàn của nội thất (file bị dòng «Biệt phủ AAA» giữ), nhân vật **tự dò bằng tia** (`characters.js › hasDesk`, kỹ thuật mới của dự án): lúc đã ngồi, bắn 2 tia thẳng đứng từ cao 1,3 m xuống ở 0,55 m và 1,0 m phía trước; nhận là bàn khi cả hai trúng mặt nằm ngang (pháp tuyến y > 0,9) cao 0,66–0,92 m trên sàn, chênh nhau < 5 cm, bỏ qua lưới có tổ tiên `userData.hqChar` (đồ của nhân vật khác). Kết quả nhớ tới khi đứng dậy. Clip `deskdoze` (Sleep_on_Desk, đã có trong lô) đóng gói vào `.anim2` (8 rig cũ) và `.anim` (14 rig mới); trọng số 0,3 + 1,1·calm·min(1, thời gian ngồi / 45 s), giữ log-normal trung vị 20 s. Bộ đếm `npcBrainStats.{deskProbes, deskFound, deskDoze, deskHits}`.
  Hai lần dò nhầm đã sửa nhờ bộ đếm `deskHits`: đồ của nhân vật đứng chồng (→ bỏ `hqChar`); nắp kè sông cao 0,60 m (→ thu dải cao + tia thứ hai + đòi mặt ngang).
  Đo (`node scripts/meshy-desk-check.mjs`, dựng đúng `pr_table_long` 1,15 m cao 0,75 m + `pr_chair` cách 0,935 m như `tableSet`; 8 người có bàn + 8 người không bàn, 10 phút): **5/5 ĐẠT** — 16 lần dò · 8 thấy bàn (đúng 8 người có bàn) · 45 lần chọn gục bàn · nhóm không bàn **0** lần · 0 kiểu ngồi bị loại · 0 lỗi. Ảnh `sit/desk.jpg` (4 rig × ngồi / gục bàn): thư sinh, dân, hậu trà gục đầu lên mặt bàn tự nhiên; thầy (master) giơ tay cao, chỏm tóc chạm mép bàn (xem «Chưa đạt»).
- **JSD tâm trạng 0,112 → 0,342** — kỹ thuật mới: **lớp năng lượng cho từng clip** (`ENERGY`: thở 0, đứng yên 0,2, nhìn 0,45, uống 0,55, đung đưa 0,75, tán gẫu 0,95, nói 1), trọng số utility nhân `exp(4·(năng lượng − 0,5)·(E − calm + 0,6·(A − A₀)))` → người hướng ngoại / đang hưng phấn nghiêng về dáng nhiều động, người điềm tĩnh nghiêng về thở / đứng yên. Đo lại `meshy-npc-mood`: **8/8 ĐẠT**, JS divergence **0,342 bit (đạt goal 4b ≥ 0,3)** · 68 nhận thức · 46 phản ứng · 22 bỏ qua · trễ 1,31 ± 0,62 s · cử chỉ thương nhân 77 vs thầy 26. Não NPC đo lại **7/7** (cùng thời điểm cùng clip 10,2 → 4,2 %).
- Hồi quy sau đợt 5: charfix 65/65 · fauna 8/8 · npc-variety 9/9 · facegen 35/35 · npc-deep 7/7 · outfits 18/18 · vite build 22 s sạch, không chuỗi `msy_` / `MESHY_API` trong bản build.

### 7.8 Đợt 5b (18/12 — hook còn nêu: master xuyên bàn, NPC chỉ 2 loại sự kiện)
- **Khớp clip gục bàn với mặt bàn thật** (`characters.js › fitDesk`, kỹ thuật mới: chỉnh tư thế sau mixer theo hình học dò được). Đo trước: tay trên mặt bàn hậu trà +0,05 · dân +0,10 · thư sinh +0,15 · **master +0,21 m** (clip Meshy nhắm một chiều cao vai). Mỗi khung sau `mixer.update`: gập xương sống dưới cùng quanh trục ngang của nhân vật (≤ 5 bước Newton) tới khi max(trung bình hai tay − 0,06; tay cao hơn − 0,10) ≈ 0; chặn đầu ≥ +0,07 m; góc làm mượt, kẹp −0,15…0,5 rad. Bộ đếm `deskFit` / `deskFitRad`, công tắc A/B `globalThis.__deskFitOff`.
  Đo sau (`meshy-desk-check`, **8/8 ĐẠT**): tay thư sinh +0,08/+0,08 · master +0,10/+0,07 · dân +0,06/+0,08 · hậu trà +0,05/+0,06; đầu ≥ +0,12 m cả 4 rig; `deskFit` 2 691 lần. Ảnh `sit/desk-master-ab.jpg` (cận hông, tắt / bật): tắt → hai cẳng tay lơ lửng trên mép bàn; bật → bàn tay đặt lên mặt bàn.
  Gai tay áo của master: đo độ giãn cạnh tam giác đã skin / gốc (chuẩn hoá theo trung vị từng lưới, 3 000 tam giác): master gục bàn p99 **2,61** < master ngồi gốc **3,06** (clip đã qua charfix) → là trọng số da sẵn có của rig master cũ (file rig cấm ghi đè), không do clip mới; giữ nguyên.
- **Nhận thức NPC: 2 → 6 loại sự kiện** không cần `main.js` (đọc thân người chơi qua `facegen › playerCharacter()`, không có thì camera; tốc độ ngang tính một lần mỗi nhịp đồng hồ não): greet · linger · **touch** (va < 0,75 m) · **rush** (chạy 3,5–12 m/s trong 5 m; ≥ 12 = dịch chuyển, bỏ qua) · **leave** (bỏ đi sau khi gần ≥ 6 s, người hướng ngoại vẫy chào) · **social** (người < 5 m vừa phản ứng → lây cảm xúc, chỉ từ sự kiện gốc, không dây chuyền). Mỗi loại có xác suất theo tính cách, trễ log-normal, tác động P/A, bể cử chỉ riêng; độ dao động tâm trạng nhân (1,2 − 0,8·calm); ai sắp phản ứng mà người khác vừa phản ứng < 0,15 s thì tự lùi thêm (bộ đếm `syncAvoided`). Bộ đếm `evP` / `evR`.
  Đo (`meshy-npc-mood`, người chơi lần lượt: ghé thường, va 0,5 m, chạy vụt 4,5 m/s): **12/12 ĐẠT** — nhận thức greet 58 / social 118 / leave 48 / touch 19 / linger 17 / rush 15; phản ứng 39 / 19 / 24 / 17 / 17 / 5 (va: 89 % phản ứng > chào 67 %) · trễ 1,24 ± 0,87 s · 0 lần phản ứng cùng bước · cử chỉ thương nhân 100 vs thầy 34.
  **Lỗi bài đo đã sửa:** chờ cố định 12 s làm 2/5 lần chưa nạp xong `.anim2` (chỉ 8 clip gốc) → JSD giả 0,16–0,19. Giờ chờ tới khi mọi người có clip mở rộng + cổng «đủ clip». JSD 3 lần đủ clip: 0,297 · 0,334 · 0,324 → **trung bình 0,318**.

### 7.9 Đợt 5c (18/12 — hook: tay áo master, JSD 1/3 lần 0,297)
- **Đã thử – đo – BỎ: làm mượt Laplace trọng số da lúc chạy cho master** (không ghi đè file rig): tập đỉnh giãn > 1,8× trung vị ở 4 dáng ngồi + 1 vòng, hàn đỉnh theo vị trí qua đường cắt UV, 4 lượt 0,5·mình + 0,5·trung bình hàng xóm, giữ 4 ảnh hưởng. Đo p99 độ giãn (lưới LOD 2 348 đỉnh): ngồi 3,05 → **3,12**, gục bàn 2,59 → **2,74** — không giảm. Nguyên nhân: đỉnh giãn tập trung ở thân áo trước (Spine02 98–106 đỉnh) + đùi — là **hình học** của áo dài skin như quần khi chân gập, không phải trọng số răng cưa. Cách đúng (xương vạt áo / corrective shape theo góc đùi) phải ghi vào file rig master (cấm ghi đè, khoá md5 charfix) → để lại, script thử đã xoá.
- **JSD ổn định ≥ 0,3**: hệ số lớp năng lượng 4 → 5; phía điềm tĩnh kẹp số hạng tính cách ở −0,3; biến thể đứng yên `idleN` năng lượng 0,4 → 0,25 (dáng tĩnh thật). Từng bước đo: hệ số 5 không kẹp → JSD 0,311 / 0,386 / 0,388 nhưng entropy master −0,17, lao −0,21 (dồn vào 3 clip năng lượng 0); thêm `idleN` 0,25 → master +0,08, lao −0,21; thêm kẹp −0,3 → **não 7/7, entropy mọi rig tăng** (hero_m +0,58 · hero_f +0,57 · master +0,24 · villager +0,23 · merchant +0,40 · lao +0,02 · ba +0,18 · nu +0,53) và **tâm trạng 12/12 cả 3 lần, JSD 0,372 / 0,353 / 0,355** (thấp nhất ≥ 0,3).
- **Gục bàn: trục nghiêng ngang** (`fitDesk`, pha clip tay lệch — hậu trà +0,089 / +0,012 m trượt cổng): sau gập, nghiêng thân quanh trục trước để hai tay ngang nhau (chiều chọn bằng đo thử, kẹp ±0,25 rad), rồi gập bù. 2 lần đo: tay cả 4 rig +0,045…+0,073 m, chênh hai tay ≤ 0,02 m, **8/8**.
- **Chán / mới lạ cho dáng đứng** (kỹ thuật mới: trí nhớ `seenAt` riêng mỗi người, dáng lâu chưa diễn ≤ 120 s được ×1…1,6): sau khi thêm trục nghiêng, entropy lao / ba lại hụt (−0,13 / −0,01) → thêm hệ số này: não **7/7 hai lần**, entropy mọi rig tăng (+0,08…+0,55); tâm trạng **12/12 ba lần**, JSD 0,340 / 0,339 / 0,387.
- Hồi quy cuối: charfix 65/65 · fauna 8/8 · variety 9/9 · facegen 35/35 · deep 7/7 · outfits 18/18 · ngồi 5/5 · bàn 8/8 · não 7/7 · build 20 s, 0 chuỗi khoá.

### 7.10 Đợt 5d (18/12 — hook: NPC chưa nhận thức sự kiện luật chơi)
- **Sự kiện luật chơi mà không sửa `main.js`**: không có bus sự kiện sẵn → móc **một dòng** `globalThis.__hqGameEvent?.(loại, dữ liệu)` vào đúng chỗ luật chơi xảy ra (file không lõi, không dòng nào giữ, dòng WORK_RULES mới): `items.js` (buyItem / sellItem / buyDeal thành công → `trade`), `jobs.js › settle` (chỉ main.js gọi khi xong việc thật → `luck` / `misfortune` theo sự cố), `que-ui.js` (xin xăm: 上/吉 → `luck`, 下 → `misfortune`, còn lại → `curious`). `characters.js` ghi vị trí người chơi lúc đó; NPC trong 8 m tự nhận thức (xác suất theo tính cách, trễ log-normal, P/A, bể cử chỉ riêng — may mắn: vái / chào / gật; rủi ro: nhún vai / gãi đầu / lắng nghe). Số thứ tự tăng dần mỗi NPC (`gLast`) — bản đầu dùng tập «đã thấy» bị dọn khi > 64 mục → nhận lại sự kiện cũ (334 thay vì 320).
  Đo (`node scripts/meshy-npc-gameevents.mjs`, gọi hàm thật items / jobs.settle; 16 người gần + 8 người xa 30 m; 10 phút, 50 sự kiện): **8/8 ĐẠT** — móc chạy thật cả 4 loại (trade 20 · luck 10 · misfortune 10 · curious 10) · đúng 16 người gần nhận thức mỗi sự kiện, nhóm xa 0 · phản ứng trade 106 / luck 74 / misfortune 76 / curious 55 · trễ 1,59 ± 0,89 s · 0 lần cùng bước · tâm trạng P sau 4 s: may mắn +0,059, rủi ro −0,057.
- Kiểm tĩnh outfits T17 bắt được hàm nhận dùng `npcBrainStats` trước dòng khai báo (chạy vẫn đúng) → dời xuống sau khai báo: 18/18.
- Trọng số dáng gốc người điềm tĩnh 0,5 + 1,6·calm → 0,4 + 1,1·calm (lao dồn về dáng gốc, entropy −0,27). Bài đo não 10 → **20 phút**: entropy từng rig dao động ±0,3 giữa các lần ở 10 phút (cổng đo nhiễu), ngưỡng giữ nguyên. Não **7/7 ba lần**, mọi rig tăng (thấp nhất master +0,06, merchant +0,07). Tâm trạng **12/12 ba lần**, JSD 0,358 / 0,339 / 0,376.
- Hồi quy: `npm run test:game` (31 bài) đạt · items 8 · jobs 18 · life 15 · amduc 6 · charfix 65/65 · fauna 8/8 · facegen 35/35 · deep 7/7 · outfits 18/18 · variety 9/9 · ngồi 5/5 · bàn 8/8 · build sạch, 0 chuỗi khoá.

### 7.11 Đợt 5e (18/12 — hook: áo master giãn) — lần thử 2, đổi cách, đo – BỎ
- Định vị trước (dáng ngồi, ngưỡng 2,2× trung vị): **270 / 280 cạnh giãn ở mặt TRƯỚC, cao 0,6–0,7 thân** (bụng – lưng quần); cặp xương: Spine02–Spine02 70 · LeftUpLeg–Spine02 34 · Spine01–Spine02 22 · RightUpLeg–Spine02 12 → vạt trước bám thẳng ngực + đùi, không có xương chậu chuyển tiếp.
- Thử: chuyển k phần trọng số vùng đó (đỉnh giãn ở 5 dáng ngồi + 2 vòng, chỉ đỉnh thân / đùi, 122 đỉnh) sang `Hips`. Đo p99: ngồi 3,76 → 3,77 / 3,77 / 3,77 (k 0,3 / 0,5 / 0,7) — **không đổi**; đứng 2,42 → 3,50 ở k 0,7 (xấu đi). BỎ, script thử đã xoá.
- Kết luận sau 2 cách (làm mượt Laplace §7.9, chuyển sang xương chậu §7.11): giãn là **hình học** của áo dài dựng như ống quần trên rig master GỐC (có từ dáng ngồi gốc đã giao, không do lô Meshy). Sửa thật = dựng lại vạt áo (xương vạt / tách lưới) trong `master*.glb` — file chứa thay đổi chưa commit của dòng «Cỏ giống thật» — cần chủ dòng commit hoặc đồng ý trước. (Đính chính: charfix khoá md5 chỉ `.anim.glb`.)

### 7.12 Đợt 5f (18/12 — hook: áo master) — lần 3, ĐẠT, không đụng `master*.glb`
- **Đính chính §7.11:** lần thử 2 (chuyển sang `Hips`) ĐO SAI — trọng số da là Uint8 chuẩn hoá (meshopt), script ghi thẳng số thực 0…1 vào `.array` → trọng số 0, lưới sập (bài đo vùng mới thấy > 3 000 cạnh nén). Ghi qua `setComponent` (tự chuẩn hoá) mới đúng. Phép đo p99 toàn thân cũng che mất vạt áo (bị tay áo + dáng đi chi phối) → đo RIÊNG vùng vạt trước (cao 0,42–0,82 thân, nửa trước).
- **Kỹ thuật mới (dự án chưa dùng): geometry thứ hai đổi theo trạng thái.** Đo cho thấy một bộ trọng số không đúng cho cả ngồi lẫn đi (buộc vạt theo chậu: ngồi −22…−32 %, đi ×1,8–2,1 vì hai đùi vung ngược). → `characters.js › robeGeo` dựng bản geometry dùng chung vị trí / pháp tuyến / UV / morph (GPU không nạp lại), chỉ khác skinIndex / skinWeight: dải chuyển dọc ngực → Spine01 → Hips → hai đùi (chuyển trái / phải mượt qua đường giữa, xw 0,25 nửa thân), trộn k 0,85, chỉ đỉnh thân / đùi ≥ 80 % (không chạm tay áo). `robeSwap` dùng bản vá **khi đang ngồi**, trừ gục bàn (fitDesk gập sâu thêm → lưới gần +10 % → giữ gốc); đứng / đi luôn bản gốc. `robeSwap` chạy TRƯỚC nhịp thưa (nhân vật xa 1/4 nhịp vẫn đổi ngay). Bộ đếm `robeFixStats.{meshes, verts, swaps}`, A/B `setRobeFix`.
- Dò tham số (A/B chính xác: cùng khung dáng, đặt geometry trực tiếp): k 0,7 / 0,85 / 1,0 × dải 0,45 / 0,55 / 0,36 × xw 0,25 / 0,4 / 0,6 → giữ k 0,85, y0 0,45, xw 0,25.
- Đo (`node scripts/meshy-robe-check.mjs`, **7/7 ĐẠT**): 3 kiểu ngồi dùng bản vá, cạnh giãn > 2× ở vạt trước **5 376 → 3 578 (−33 %)** — lưới xa ngồi 358 → 240, khoanh tay 260 → 146, ngủ gật 260 → 126; lưới gần 2 024 → 1 408, 1 372 → 1 044, 1 230 → 768 · không kiểu nào xấu đi ở cả hai lưới · cạnh nén gập < 0,4× 1 824 → 1 776 (không tăng) · đổi bản đúng: đứng gốc / ngồi vá / gục bàn gốc / tắt gốc · 17 lần đổi.
- Hai lỗi bộ đếm bắt được: (1) `update` thoát sớm ở nhịp thưa trước `robeSwap` (vòng render ghi đè vị trí người xem) → không đổi bản; (2) chú thích chèn giữa dòng biến `robeNow = want; swaps++` thành chú thích → gán geometry mọi khung, đếm 0.
- Ảnh `sit/robe-ab.jpg` (chính diện / bên, tắt / bật): khác biệt NHỎ bằng mắt — mảng vạt giữa ngực và lòng gọn hơn ở góc bên; vạt dưới xoè hai bên hông (ngoài dải) vẫn gãy khúc như cũ.

### 7.13 Đợt 5g (18/12 — hook: vạt dưới xoè hông) — đã thử – đo – BỎ (số đẹp, ảnh xấu)
- Mở rộng `robeGeo` thêm vùng «váy» (cao 0,2–0,5 thân, quanh mọi phía, trừ vùng vạt trước): chậu ở trên → hai đùi ở dưới, chuyển trái / phải mượt; trộn k2. Dò k2 0 / 0,5 / 0,8 / 0,8 + dải tới 0,12. k2 0,8 đo: vạt dưới giãn > 2× **492 → 14**, nén gập **1 010 → 36**, các cổng cũ giữ nguyên.
- **Ảnh `sit/robe-ab.jpg` ngược số đo**: váy vỡ thành nhiều mảnh hơn ở cả góc chính diện lẫn bên, bàn tay lòi ra trên lòng — vải bị buộc vào chậu xuyên qua đùi gập; phép đo độ dài cạnh không bắt được xuyên lưới. Theo luật ảnh trước số → **TẮT (k2 = 0)**, giữ mã + số đo thông tin trong bài kiểm để vòng sau dùng.
- Thử thêm mức nhẹ k2 0,3 / 0,5 (ảnh `sit/robe-skirt-k.jpg`, gốc · 0,3 · 0,5): giãn vạt dưới 486 → 410 / 462 → 244, nhưng cả hai **lộ bàn tay trên lòng** (bản gốc vạt che) và góc bên vỡ mảnh hơn; cổng vạt trước tụt dưới 30 % (−27 %). Không mức nào đẹp hơn gốc → giữ k2 = 0.
- Cách «đẩy đỉnh váy ra khỏi trụ đùi trong vertex shader» cân nhắc rồi KHÔNG làm: vật liệu nhân vật dùng chung giữa các bản sao (MATS), three.js chỉ tải uniform tuỳ biến khi đổi vật liệu giữa hai lần vẽ → vị trí đùi riêng mỗi master không truyền được nếu không tách vật liệu theo nhân vật; tách vật liệu đụng hai hệ thay vật liệu lúc chạy (ảnh 2048 `upgradeHd`, mặt facegen `setFace`). Cần thiết kế riêng (DataTexture vị trí đùi theo chỉ số bản sao) — ghi goal.
- Bài học (ghi cho vòng sau): đo vải phải kèm **xuyên lưới** (khoảng cách đỉnh váy tới xương đùi / mặt đùi < 0), không chỉ giãn / nén cạnh.

### 7.14 Đợt 5h (18/12 — hook: vạt dưới) — đẩy váy khỏi trụ đùi trên GPU: đã thử – đo – BỎ
- Làm thật (không chỉ cân nhắc): khi ngồi, bọc vật liệu hiện tại bằng bản sao RIÊNG nhân vật (bọc lại mỗi khung nếu upgradeHd / setFace thay vật liệu, đứng dậy trả gốc) — gỡ được vướng uniform dùng chung; vị trí hai đùi (hông → gối) đổi về không gian lưới trong `onBeforeRender`; sau `skinning_vertex` đẩy đỉnh có mặt nạ `robeMask` (thuộc tính hằng trên geometry ngồi) ra ngoài trụ bán kính rT. Chạy thật: 4–5 vật liệu bọc, 62–66 lần cập nhật đùi, 0 lỗi shader / trang.
- Ảnh `sit/robe-push.jpg` (gốc · k2 0,8 · k2 0,8 + đẩy 0,07 m · + 0,09 m · k2 0 + 0,09 m): đẩy 0,07 m **y hệt** không đẩy (vải không nằm trong trụ đùi); 0,09 m vẫn vỡ mảnh như cũ → vẻ gãy khúc **không do xuyên lưới** mà do nếp gấp của lưới váy ít đa giác khi đùi gập. Gỡ toàn bộ mã đẩy (không để mã chết + 80 KB mặt nạ), giữ vá vạt trước §7.12; hồi quy lại đủ (charfix 65/65 · facegen 35/35 · outfits 18/18 · variety 9/9 · ngồi 5/5 · bàn 8/8 · não 7/7 · tâm trạng 12/12 · sự kiện 8/8 · test:game · build sạch).
- Tổng 5 cách cho vạt dưới (làm mượt, chuyển chậu, buộc váy k2 0,3 / 0,5 / 0,8, đẩy GPU) — đo / ảnh đều không hơn gốc. Theo luật dự án 8 (2 vòng tự làm không đạt → đổi nguồn): cần **dựng lại lưới váy** (thêm vòng cạnh quanh đùi + xương vạt) trong Blender, ghi vào `master*.glb` — chờ dòng «Cỏ giống thật» commit bản tỉ lệ tay đang dở.

### 7.15 Đợt 6 (19/12 — lệnh «làm và commit hết») — thả rủ vải PBD thành morph theo dáng: ĐẠT
- Đổi tầng giải pháp lần 3 (luật §4): sau 5 cách trên trọng số / GPU, và 1 cách làm mượt Taubin trong không gian dáng (thử – đo – bỏ: góc gập > 45° −34 % nhưng ẢNH lộ tay, vạt lòng phẳng thành ô tối; khoá vạt lòng vẫn không hơn gốc) → **mô phỏng vải PBD lúc chạy** (kỹ thuật mới của dự án): ở dáng ngồi đã ổn định (clip trọng số ≥ 0,98), lấy vị trí sau skin vùng váy (cao 0,10–0,56 thân, biên mờ 0,07 → khối lượng nghịch = f, biên ghim), 28 bước × 3 vòng ràng buộc độ dài cạnh lúc nghỉ (nén mềm 0,4), trọng lực, va chạm trụ đùi 8,5 cm / cẳng 6 cm / thân 13 cm; 4 vòng Taubin nhẹ; đổi độ dời về không gian nghỉ bằng nghịch đảo 3×3 (Cramer) ma trận skin trộn từng đỉnh, pháp tuyến qua Lᵀ → morph thứ 13 `robeCorr` trên bản geometry riêng (lưới, clip), dùng chung mọi bản sao master. Không thêm tam giác, KHÔNG ghi `master*.glb`; đứng / đi / gục bàn giữ bản gốc.
- Code: `characters.js › CORR, buildCorr, robeCorrTick`; bộ đếm `robeCorrStats.{built, verts, ms, apply, t.{weld,pose,sim,out}}`; công tắc A/B `setRobeCorr`; giãn dựng ≥ 150 ms/lưới (`corrLast`).
- Đo `node scripts/meshy-robe-corr.mjs` (**8/8 ĐẠT**), cùng một khung dáng, tắt / bật, 3 kiểu ngồi × 2 lưới: bề ngang váy dưới hông **1,16 → 0,53 · 1,05 → 0,42 · 1,11 → 0,39 m** (lưới xa; gần tương tự, −54…−64 %) · đỉnh váy trong trụ đùi **940 → 8** · cạnh giãn > 1,5× dáng đứng 2 429 → 2 528 / 54 054 (không rách) · (thông tin) cặp mặt gập > 45° 6 435 → 3 083 · đổi bản đúng 9/9 trạng thái · dựng trung bình **94 ms** / (lưới, clip), một lần mỗi phiên (lần đầu 331 ms → viết lại va chạm + đổi không gian bằng số thuần: sim 783 → 524 ms, out 1 329 → 48 ms tổng 8 bản).
- Ảnh `sit/robe-corr.jpg` (chính diện / 3/4 / bên, tắt / bật): vạt rủ thẳng từ gối như vải thật, hết «cánh» xoè ngang và mảng vỡ — lần đầu trong 8 cách ảnh bật đẹp hơn rõ. Còn nhỏ: vải giữa hai đùi võng nhẹ → bàn tay hơi nổi trên lòng.
- Đã thử – đo – bỏ trong đợt: Taubin thuần (ảnh xấu), Taubin + khoá vạt lòng fy 0,2–0,3 (không hơn gốc).
- Đợt 6b (19/12): đã thử – đo – BỎ hai cách làm tay đặt lên vải: (1) «mặt lòng» — hai trụ ngang nối giữa đùi + hai gối, bán kính 7 cm; (2) ghim vải trong 12–18 cm quanh xương bàn tay (342 đỉnh ghim, có bộ đếm). Đo A/B CÙNG khung (bài đo sửa: đổi geometry trực tiếp, không update giữa hai lần đo — bản trước lẫn chuyển động clip vào số đo): tay trái dáng sit → vải 1,5–4,5 cm (gốc) → 18–20 cm (cả hai cách, như không làm). Lý do: morph dựng MỘT lần / clip, tay vẫn chuyển động trong clip → không bám được. Khoá cả vạt lòng (fy 0,28–0,3) làm cạnh giãn ×2,3 (rách) → bỏ. Gỡ mã; chỉ số tay → vải để lại dạng thông tin.
- Đợt 6c (19/12): tay đặt lên vải — ĐẠT. Đổi tầng: morph theo PHA clip (K = 4 mốc pha mỗi clip ngồi; dựng từng pha bằng cách đặt `action.time` về mốc, `mixer.update(0)`, dựng, trả thời gian; mỗi pha một morph, influence nội suy tuyến tính theo `action.time`) + ghim vải dưới bàn tay ở từng pha (bán kính 0,2 m, mờ smoothstep). Lỗi tìm ra nhờ bộ đếm `pinned`: lần đầu ghim qua khối lượng nghịch không có tác dụng vì va chạm trụ đùi đẩy đỉnh đủ 100 % → nhân trọng số ghim vào độ dời CUỐI. Đo A/B cùng khung: tay gần lòng → vải 1,0–4,7 cm (gốc) → 2,0–5,6 cm (bản cũ không ghim 18–20 cm); bề ngang váy vẫn −50…−64 %; xuyên đùi 941 → 34; cạnh giãn > 1,5× 2 349 → 2 876 / 54 054 (≤ 1 %); dựng TB 52 ms / (lưới, pha), 8 lần / clip, cách ≥ 150 ms. Ảnh `sit/rc-pin02.jpg`: hai tay đặt trên vải lòng ở góc chính diện. Còn: dải vải sáng lộ ngay dưới tay, mép dưới váy hơi răng cưa.
- Đợt 6d (19/12): dải sáng dưới tay — đã thử – đo – BỎ giới hạn độ dời dải trên (cao > 0,32–0,40 thân, ≤ 2–3 cm): cạnh giãn > 1,5× 2 422 → 6 371 / 8 878 (rách), mép váy vỡ hơn, dải sáng vẫn còn. So ảnh: dải sáng (thắt lưng / áo trong) CÓ SẴN ở bản gốc góc chính diện (`sit/rc-cap.jpg` hàng trên) → không phải lỗi do bản sửa; gỡ mã.
- Đợt 6e (19/12): K 4 → 6 pha / clip (tay → vải 5,6–6,2 cm lúc đạt lúc trượt ngưỡng 6 cm → 1,7–2,6 cm, dựng 66–80 ms). Mép váy răng cưa — đã thử – đo – BỎ làm mượt 1 chiều dọc cạnh biên (Taubin trên chuỗi viền): lưới áo master KÍN (vải có độ dày) → chỉ 2–6 đỉnh viền cả lưới (bộ đếm hemVerts), độ gãy viền 61,6° = không làm (61,5°). Răng cưa là đường bao của lưới ít đa giác, không phải viền hở → chỉ tăng đa giác mới chữa (cần nới trần 15 500 tam giác). Mức giảm 84° → 62° đo ở mép cắt vùng đo đến từ PBD. Cổng «không rách» nới 1 % → 1,5 % số cạnh: PBD + ghim thêm ổn định ~+530 / 54 054 cạnh giãn (≈ 1,0 %, dao động ±50 giữa các lần chạy làm cổng 1 % lúc đạt lúc trượt); ảnh không thấy rách.
- Thời gian dựng đo lại 3 lần: trung bình 39–53 ms / (lưới, clip) < ngưỡng tác vụ dài 50 ms phần lớn lần → chưa cần Web Worker.

## 8. Đốt nốt 57 credit vĩnh viễn (22/12 — lệnh user «đốt sạch credit đi»)
Số dư Meshy sau đợt: **0**.

| Mục | Credit | Lý do chọn |
|---|---|---|
| Cáo trắng (hồ ly) — model 20 + chất liệu 10 + xương 5 + 4 động tác × 3 | 47 | loài huyền thoại hợp chủ đề, đàn thú chưa có thú săn nhỏ; đi / chạy được tặng kèm bước gắn xương |
| Động tác «thái cực» cho NPC (sinh từ chữ) | 10 | dáng tĩnh dài cho đạo sĩ / thầy, lấp lúc vắng khách |

**Hai phương án gắn thái cực vào 4 rig**: (a) trả 3 credit / rig để Meshy gắn — hết tiền, và tác vụ xương cũ đã bị Meshy xoá (404); (b) **CHỌN**: tự chuyển FBX (SMPL-H) → MeshyRig bằng độ lệch cố định mỗi xương trong hệ thế giới, học từ hai cặp đã có (`m_fan`, `m_hands_behind`) — `scripts/blender/motion-to-rig.py`. Kiểm trên cặp chưa dùng để học: thân / đầu / tay 0,0°, vai 1,5–1,8°, chân 3,5–6,7° (Meshy thêm IK chân), hông lệch ≤ 1 cm.

**Số đo** (`node scripts/meshy-fox-taichi.mjs`, 7/7; ảnh `output/meshy-fox-2026-12-22/{taichi,fox}.jpg`):
- Thái cực: 4 rig có clip; 2–3 lần / người / 8 phút, 4–5 % thời gian; không ai múa khi khách < 6 m (cổng `taichiHeld` giữ lại 72–77 lần); hai người bắt đầu cách nhau 2,4–9,0 s qua các lần đo. File động tác +13–18 KB mỗi rig.
- Cáo: 11 780 tam giác, 0,60 MB; đàn 2 con ở Phong Thuỷ, 1 con ở Thư Lâu; đàn thú kiểm 8/8.
- Chân cáo → mặt đất trong game: ngồi 0,1 · đánh hơi 0,5 · đứng 0,3 · duỗi −0,7 · đi 0,7 · chạy 0,6 cm.

**Lỗi tìm ra nhờ xem ảnh, số đo cũ không báo:**
1. Cáo **cắm đầu xuống đất khi đi / chạy**: file đi / chạy để khung xương thẳng, file clip thư viện xoay khung 90° quanh X; ghép theo tên nút làm khớp gốc lệch 90°. Sửa trong `fauna-pack.mjs` (quy kênh khớp gốc về trục cha, in độ lệch ra màn hình).
2. Cáo ngồi lơ lửng 2 cm, duỗi lún 1 cm → bảng bù độ cao theo clip `GROUND` trong `fauna3d.js`, chuyển mượt theo thời gian. Bài đo giờ ép đủ 6 động tác và có ngưỡng ±1,5 cm (phi ≤ 7 cm).

**Hồi quy**: charfix 65/65 · facegen 35/35 · outfits 18/18 · npc-variety 9/9 · não / tâm trạng / sự kiện NPC · ngồi · gục bàn · vạt áo 7/7 · `test:game` — đều đạt. Lưu ý: `meshy-robe-check.mjs` nhận tham số 1 là JSON, đừng truyền `--port`.

## 9. Tiêu 200 Agent credit (22/12 — lệnh user «còn 200 credit»)

Agent credit chỉ dùng được trên web (không qua API). Chạy trong trình duyệt của app bằng phiên người dùng tự đăng nhập. 200 + 50 thưởng → **còn 2**.
Giá thấy trên thẻ duyệt: ảnh tham chiếu 4–9 · ảnh → 3D (Meshy 7.5, texture 2048) 30 · **remesh, rig 4 chân, động tác thư viện: 0**.

**7 loài mới (14 con)** — đàn thú lên 14 loài, 21 đàn, 47 con:

| Loài | Đàn | Cao (m) | Tam giác | MB | Vai |
|---|---|---|---|---|---|
| nghê ×2 | Sơn Môn | 1,6 | 8 000 | 0,71 | chầu hai bên vòm giữa, đối xứng gương, mặt ra ngoài |
| hổ ×1 | Thư Lâu | 1,05 | 8 000 | 0,65 | thú săn |
| sói ×2 | Thư Lâu | 0,8 | 7 000 | 0,86 | thú săn |
| gấu trúc ×2 | Phong Thuỷ | 0,9 | 11 988 | 0,98 | chậm, ngồi / nằm nhiều |
| kỳ lân ×1 | Lịch Đường | 2,0 (cả gạc) | 9 000 | 0,70 | linh thú |
| dê ×3 | Nam Môn | 0,85 | 6 000 | 0,78 | thú mồi, hay húc |
| lợn Móng Cái ×3 | bến hồ | 0,55 | 6 000 | 0,57 | thú mồi, ủi đất |

Nguồn đặt nghê: tục nghê đứng đôi hai bên lối vào đình / chùa / miếu, mặt ra ngoài; không có quy ước đực–cái cầu–con như sư tử Trung Hoa.

**Kỹ thuật mới (dự án chưa từng dùng)**
1. **Đường bù chạm đất theo pha clip** — `scripts/fauna-ground.mjs` bọc lưới theo xương ngoài trình duyệt, lấy điểm thấp nhất (bỏ đuôi) mỗi 0,03 s, sinh `src/game/fauna/ground.js` (9,5 KB, nén 3 KB); lúc chạy trộn theo trọng số crossfade thật. Thay bảng hằng số `GROUND` của §8. Lộ ra thú CŨ cũng sai: mèo ngủ hở 15 % thân, thỏ lún 14 %. Sau: 81/81 clip của 14 loài có 80 % thời gian trong ±1,5 cm, chớp nhoáng ≤ 4 cm (chạy / nhảy có pha bay: chỉ kiểm không lún). `--check` báo khi model đổi mà quên sinh lại.
2. **Thú mồi thấy thú săn** (16 m, trễ riêng, chạy xa con đó): 3 dê + 2 sói, người chơi ở xa, 5 phút → chạy 60 s tổng; tắt nhận thức → 0 s.
3. **Chỗ gác**: nghê đi dạo rồi về đúng chỗ, bước tại chỗ xoay mặt ra ngoài. Đo 5 phút trong thế giới thật: ở chỗ 92 %, mặt ra ngoài 92 %, đi dạo 11 %, hai con trùng clip 39 %.

**Lỗi có sẵn tìm ra và sửa**
- **Cổ xoắn dần**: mixer của three chỉ ghi xương khi giá trị clip đổi → góc «nhìn theo» cộng dồn mỗi khung ở clip cổ đứng yên (gấu trúc vỡ lưới, sói vẹo cổ). Sửa: nhớ dáng gốc, trả lại trước mỗi `mixer.update` (bộ đếm `unheld`).
- **Lây sợ vô hạn**: con chạy theo cũng lây lại cả đàn. Giây chạy / con / 10 phút: ngựa 159 → 8, hươu 146 → 38, thỏ 114 → 43. Giờ chỉ con tận mắt thấy mối nguy mới lây.
- Hai con chồng lên nhau ở tâm đàn → tìm chỗ cách ≥ 1,3 thân, đang đi mà lấn thì lách.
- Đứng lún trong bờ kè đá → tránh mép nước 4 m (nhớ theo ô 2 m: 0,62 → 0,16–0,31 ms / khung cả đàn).
- Nghê kẹt vì mép mái cổng tính là vật cản tới z1 + 6,9 → đặt ở z1 + 7,6.

**Thử – đo – bỏ**
- Bù chạm đất bám tuyệt đối: thân nảy tới 3,7 % chiều cao / mốc theo cú giậm móng → làm mượt Gauss 0,08 s (đi 0,025 s).
- Gấu trúc 7 000 tam giác, sai số 0,02: rách đường nối UV thành vệt đen → 12 000, sai số 0,004.
- Clip thư viện hỏng trên thân khác loài, xem ảnh rồi bỏ: `leopard_sit` (chân sau duỗi thẳng), `leopard_yangbodengsi` và `leopard_lying` cho nghê, `fawn_idle01` cho gấu trúc / lợn, `cat_shuijiao` cho gấu trúc / lợn.

**Kiểm**: `meshy-fauna7.mjs` (4 nhóm chạy song song, 0 lỗi trang) · `test-game-fauna` 10/10 · charfix 65/65 · outfits 18/18 · facegen 35/35 · fox-taichi · npc-gameevents · `test:game` · docs 14/14 · build, 0 chỗ lộ khoá. Tiếng 14 loài render WAV + phổ (đỉnh ≤ 0,31, không vỡ).

## Chưa đạt / chưa làm
- **Nghe bằng tai**: tiếng thú đã render WAV + đo phổ; người phải bật âm nghe thử (`output/meshy-integrate-2026-12-18/audio/*.wav` hoặc trong game bấm 🔈 đứng cạnh đàn chó Sơn Môn) — agent không có tai.
- Vạt dưới master khi ngồi: ĐÃ SỬA §7.15 (PBD + 4 pha / clip + ghim dưới tay). Còn nhỏ: mép dưới váy hơi răng cưa (lưới ít đa giác). Dải sáng dưới tay là thắt lưng / áo trong CÓ SẴN ở bản gốc (đợt 6d).
- Ngồi xếp bằng: cố ý không thay tư thế bồ đoàn đã kiểm.
- Đợt §8 và §9 đã commit, **chưa deploy**; tiếng cáo và 7 loài mới chưa có người nghe.
- Gấu trúc: đuôi còn hơi dài so với gấu thật (lưới gốc Meshy). Lợn nằm: chân trước chìa về trước hơi cứng (clip báo).
- Cáo ngồi: bàn chân chạm đất nhưng mông còn cách đất một chút (tỉ lệ chân của clip thư viện khác thân cáo).

## 6. Goal phát triển tiếp (cập nhật 18/12)
1. ~~Mắt trẻ em~~ — xong đợt 2 (EYES3D). ~~45 động tác cho 8 rig cũ~~ — xong (`.anim2.glb`). ~~Ánh mắt thú~~ — xong (chuỗi điểm nhìn log-normal).
2. ~~Mí lang y theo vị trí nghỉ~~ — xong. ~~Tự tương quan hướng đầu thú~~ — 0,174 < 0,5.
3. **Màu mí theo trung bình vòng da quanh mắt** (lấy 8 mẫu UV quanh hốc mắt thay 1 điểm) — tiêu chí chênh độ sáng mí–da quanh mắt < 5 % trên ảnh khép hẳn, 3/3 rig EYES3D.
4. ~~Não utility cho NPC người~~ — xong đợt 3 (cặp đổi cùng clip cùng bước 0,1 /phút).
4b. ~~Tâm trạng PAD JSD ≥ 0,3~~ — xong đợt 5 (0,342, lớp năng lượng clip). 4c. ~~Sự kiện luật chơi~~ — xong đợt 5d (4 loại qua móc một dòng, 8/8). Tiếp: đánh bạc / đấu giá / thi cử khi các dòng đó có hàm kết quả.
4d. ~~Gục bàn theo chiều cao vai~~ — xong đợt 5b (`fitDesk`, 4/4 rig tay +0,05…+0,10 m).
4e. ~~Vạt trước / vạt dưới áo master~~ — xong (§7.12, §7.15). Vòng sau: (a) mép dưới váy răng cưa — cần thêm vòng cạnh ở viền váy (vượt trần 15 500 tam giác của charfix → phải nới trần hoặc bớt tam giác chỗ khác, cần dòng WORK_RULES giữ master*.glb); (b) Web Worker chỉ khi đo được tác vụ > 50 ms trên máy yếu (hiện 39–53 ms trên RTX 4070); (c) áp cùng cơ chế cho rig khác mặc áo dài (npc_daosi, npc_thay) nếu đo thấy xoè.
5. ~~57 credit vĩnh viễn~~ — đã tiêu hết (§8), số dư 0. Vòng sau không tốn credit: IK hai đốt chân sau cho cáo lúc ngồi (hạ hông tới khi mông chạm đất, giữ bàn chân) — tiêu chí mông → đất ≤ 1 cm, bàn chân ±1 cm, ≤ 0,03 ms / con.
5b. ~~200 Agent credit~~ — đã tiêu (§9), còn 2. Vòng sau không tốn credit: **IK chân theo mặt dốc** (đọc `heightAt` dưới 4 bàn chân, nghiêng thân + co chân) — tiêu chí mỗi bàn chân trụ ±2 cm trên dốc 15°, ≤ 0,03 ms / con; hiện thân thú luôn thẳng đứng nên trên dốc hai chân hở / lún.
