# ART BIBLE — Huyền Quán · Bát Tự Dụng Thần (Biệt Phủ & Thành Bát Quái)

File này là nguồn sự thật về hình ảnh, tỷ lệ, ánh sáng, vật liệu, phong thủy kiến trúc và ngân sách hiệu năng của dự án. AI đọc đầu mỗi phiên; mọi luật trong file này thắng mặc định chung.

## 1. Một câu định hướng
"Đại thành Bát Quái và vành phủ Ngoại Thành rực nắng sớm trong trẻo (đêm lên đèn lồng vàng ấm), bán tả thực giàu chi tiết kiến trúc thật và chất liệu gỗ–đá–gốm–đồng chế tác tinh xảo, vận hành mượt ở 60 FPS."

## 2. Mốc tham chiếu
- **Cảm giác mong muốn**: Kiến trúc thực địa tỉ mỉ theo đúng nguyên mẫu lịch sử & đương đại (Tử Cấm Thành, Hoàng thành Huế, Vườn Tô Châu, Katsura Kyoto, Alhambra, Villa Rotonda, Versailles, Taj Mahal Charbagh, Tudor Timber, Bali Pura, Kính & Nhiệt đới đương đại) kết hợp nội thất thủ công PBR chuẩn bảo tàng (gỗ trắc sơn mài, óc chó đồng cổ, travertine tần bì).
- **KHÔNG muốn giống**: Hộp vuông bọc 1 texture kéo giãn mờ, đồ nội thất primitive ghép thô, công trình nhân bản giống nhau, bóng tối gắt không đọc được chi tiết hoặc bloom lóa.
- **Ảnh tham chiếu & bằng chứng trong repo**:
  - Ngoại thất & thành: `output/lamlai/`, `docs/BIET-PHU-MANIFEST.md`
  - Cấu kiện kiến trúc Blender PBR (12 món): `output/estate-aaa/fixtures/renders/`
  - Nội thất Blender PBR (36 món, 12 chủng loại × 3 chế tác): `output/estate-aaa/furnishings/`
  - Ảnh kiểm thử 3D trực tiếp trong game: `output/estate-aaa/live-qa/`

## 3. Phong cách & Tỷ lệ
- **Mức tả thực**: Bán tả thực kiến trúc (stylized-realistic PBR), mọi cấu kiện đều bo vát cạnh (bevel), phân tầng khối rõ, đọc tốt cả từ góc nhìn cao lẫn ngang tầm mắt.
- **Mức chi tiết bề mặt**: Cao — dùng vật liệu lặp theo mét (`≥ 256 px/m` ở gần) cho tường/mái/nền kiến trúc, và atlas PBR bake (`Color + ORM + Normal` WebP) cho toàn bộ cấu kiện và nội thất Blender.
- **Hệ tỷ lệ theo NGƯỜI**: Chiều cao cửa đi chính `≥ 2,35 m`, hành lang nội thất `≥ 1,2 m`, bậc thang `rise ≤ 0,18 m`, `tread 0,25–0,29 m`, thông thủy mỗi tầng `3,15–3,65 m` (nhà) và `3,20–3,30 m` (tháp). KHÔNG phóng cửa/trụ vô lý theo bề rộng lô.
- **Ngôn ngữ hình chủ đạo**: Kết hợp linh hoạt theo 3 đại hệ (Á Đông mái đao–mộng gỗ–đá thanh, Âu cổ vòm đá–cột Ionic–đồng cổ, Đương đại thanh mảnh–travertine–thép đen).

## 4. Ánh sáng và không khí
- **Thời điểm mặc định**: Chu kỳ ngày–đêm thật theo giờ máy (sáng 10h30 nắng ấm rõ khối, chiều vàng 16h30–18h, tối 19h30+ bật đèn trần nội thất + đèn sân vườn + đèn chân + hương án).
- **Màu nắng / bóng**: Nắng ban ngày ấm nhẹ (`#fff1d8`), vùng bóng giữ ánh trời xanh dịu tránh bệt đen; nội thất dùng nguồn sáng ấm `#ffd59e` qua pool `lights.js` (không tạo `PointLight` động gây giật shader).
- **Ánh sáng phát quang nội thất**: Vật liệu `Estate_GlowSilk` trên chao đèn chân (`lantern_0..2`), nến/trầm hương án (`altar_0..2`) và vòng ấn Cổng dịch chuyển tầng (vàng–ngọc bích `#f0cf6a` / `#55d6b8`).
- **Quang Học (từ 2026-12-22, `docs/QUANG-HOC-MANIFEST.md`)**: màu nắng, màu trời, màu sương tính từ khí quyển theo giờ thật, không còn bảng màu tay. Nắng : trời 4:1–6:1 lúc trưa, 1,5:1–3:1 lúc 17h24. Vùng bóng xanh lạnh hơn vùng nắng. Ngày: trung vị độ sáng 115–175 / 255, điểm cháy < 1,5 %. Đêm: trung vị 25–64, có đèn ấm.
- **Không khí (60/30/10)**: 60 % trời, sương lam thanh `#7fa6cc → #c9d8e2` · 30 % đá, ngói, gỗ trung tính · 10 % son `#b83c32` + vàng đèn `#f4c26a`. Cấm sương be, nâu phủ toàn cảnh.
- **Sương & không khí**: Sương khoảng cách mỏng lấy màu chân trời, không che lấp đường nét mái và tầng tháp trong cùng khuôn viên phủ.

## 5. Bảng màu
| Vai trò | Màu (hex) | Dùng cho |
|---|---|---|
| Chủ đạo (~60%) | `#d8cbb8`, `#8a7968`, `#5a4234`, `#4a5d46` | Đá vôi, đá thanh, gỗ trắc/óc chó, sân gạch và thảm cây vườn |
| Phụ (~30%) | `#7e2820`, `#2d4e5a`, `#c9bfa8`, `#3a3d42` | Ngói lưu ly/âm dương, mặt nước Minh Đường, vữa cổ điển, đá travertine |
| Nhấn (~10%) | `#d9a441`, `#57b59e`, `#b83c32`, `#f4d88c` | Đồng thau, men ngọc celadon, sơn mài son, ánh sáng Cổng dịch chuyển & đèn |
| Cấm dùng | `#000000` thuần, `#ff00ff` neon, độ bão hòa 100% trên mảng lớn | Không dùng màu nguyên chất không qua ánh sáng/nhám PBR |

## 6. Thiết bị mục tiêu và ngân sách
- **Thiết bị**: Desktop tầm trung, laptop GPU tích hợp, và thiết bị di động (kể cả Safari iOS giới hạn tổng RAM CPU+GPU ~1,5 GB).
- **FPS mục tiêu**: `60 FPS` (desktop high), ổn định `≥ 30 FPS` (laptop tích hợp / mobile).
- **Ngân sách cứng**:
  - Draw call cảnh chính: giữ thấp bằng `mergeStatic`, `InstancedMesh` cho cây/chậu/lan can/cột, và shared atlas (`1` material cho 12 fixtures, `2` materials cho 36 furnishings).
  - Tam giác ngoại thất biệt phủ (`bietphu-check.mjs`): Chính Đường ≤ `100k` near / `55k` mid; Nhà Khách ≤ `40k` near / `22k` mid; Đình ≤ `16k`; Tháp ≤ `45k`; Cổng ≤ `16k`.
  - GLB nội thất & cấu kiện: `estate-fixtures.glb` `0,81 MB` (18,6k tris, 12 nodes, 1 mat, meshopt+quantize+WebP), `estate-furnishings.glb` `1,15 MB` (104,2k tris, 36 props / 1–2 draw calls mỗi món, 2 mats, 8 MB VRAM mipmapped).
  - Quản lý bộ nhớ bắt buộc: Mọi công trình, sàn vật lý (`registerEstateFloors`), nội thất (`estate-interior.js`, `estate-props.js`), tiểu cảnh (`estate-gardens.js`), đèn (`LIGHTS`) phải có đường `dispose()` sạch khi người chơi rời phủ.

## 7. Công cụ và nguồn asset
- **Blender**: Blender 5.2.4 headless (`scripts/blender/gen_estate_fixtures.py`, `scripts/blender/gen_estate_furnishings.py`) + `@gltf-transform/cli` (`meshopt`, `quantize`, `webp`).
- **Engine**: Three.js r170 (`WebGLRenderer`, `MeshoptDecoder`) + tầng tạo ảnh «Quang Học» (`src/game/quanghoc/`, đường cong hiển thị GT7 thay ACES). `?qh=off` trả đường ống cũ để so.
- **Sinh bằng mã, 0 byte tải**: trời, mây, núi xa, 25 loài cây, cỏ, đá lát, nhà và phủ xa, đèn trời, 22 đầu người.
- **Nguồn asset**: Ưu tiên Blender thủ công + hệ sinh kiến trúc thủ tục `archcity/`; cây vườn dùng thư viện CC0 `lib_tp_*` đã kiểm bằng mắt. KHÔNG dùng dịch vụ AI sinh 3D tốn credit.

## 8. Danh sách asset Biệt Phủ & Biệt Thự (AAA 2026-11-23)
| Asset | Loại | Hero? | Số biến thể | Trạng thái | Điểm thấp nhất |
|---|---|---|---|---|---|
| `public/models/estate-fixtures.glb` | Cấu kiện kiến trúc (Cổng dịch chuyển, con tiện lan can, cột ốp góc, chậu/lư vườn) | Có | 4 loại × 3 họ = 12 mẫu | Đã duyệt ảnh render + `glb_audit` ĐẠT | `y = 0` (tâm đáy) |
| `public/models/estate-furnishings.glb` | Nội thất tương tác & thay thế (12 chủng loại: ghế, án thư, tủ, giường, đèn chân, bình gốm, bình phong, chậu cây, chuông gió, bàn trà đạo, hương án, tàng thư giá) | Có | 12 loại × 3 chế tác = 36 mẫu | Đã duyệt ảnh render + `glb_audit` ĐẠT | `y = 0` (tâm đáy) |
| `public/models/street-aaa.glb` | Đồ phố & chỗ ngồi ngoài trời (ghế dài 3 chỗ, đôn, đèn phố phát sáng `Street_GlowSilk`, chậu/trụ đá, giếng rỗng có nước; `0,42 MB`, `10.458` tris, 2 vật liệu PBR atlas Cycles 1024 WebP) | Có | 5 loại × 3 mẫu = 15 mẫu | Đã duyệt ảnh render + `glb_audit` ĐẠT | `y = 0` (`seatY = 0,45 m`) |
| `public/models/npc-gear-aaa.glb` (+ `.k2.glb` iOS) | 24 phụ kiện & đạo cụ PBR Cycles 1024 đeo theo xương cho NPC (8 mũ/khăn, 2 tóc/trâm, 2 râu, 2 áo choàng/vân kiên, 5 đồ lưng, 5 đồ cầm tay; `0,36 MB`, `12.082` tris, 2 vật liệu) | Có | 24 món tổ hợp tự do | Đã duyệt ảnh render 3D D3D11 + `NPC_GEAR_GLB_AUDIT` ĐẠT | Bám gốc xương (`Head`/`Spine02`/`neck`/`RightHand`) |
| `public/models/shop-interior-aaa.glb` (+ `.k2.glb` iOS) | 30 đồ nội thất & sản vật cửa hàng 3D PBR Cycles 1024 (3 quầy chạm/sơn son/đá, tủ Đa Bảo Các, tủ thuốc Bách Tử 20 ngăn, bục Trấn Điếm, 12 trạm chế tác nghề, 10 cụm hàng đặc sản, đèn lồng lục giác treo trần, cờ hiệu; `0,54 MB`, `18.234` tris, 2 vật liệu, nạp lười khi vào tiệm — `0 B` vào world boot) | Có | 30 lưới × 8 kiểu mặt bằng × 16 nghề | Đã duyệt ảnh render Blender clay+textured & 10 ảnh thực địa RTX 4070 + `test-game-shops-aaa.mjs` 5/5 ĐẠT | `y = 0` (chạm sàn) |
| `public/models/shop-props-aaa.glb` (+ `.k2.glb` iOS) | 32 lưới kiến trúc, gian trưng bày nghề 2,3 m & sản phẩm mua được 3D PBR Cycles 1024 (cổng Nguyệt Môn `sp_moon_arch`, ốp vách ô gió `sp_wall_panel_bay`, xà trần chạm `sp_ceiling_truss`, bình phong 3 cánh `sp_wood_screen_tall`, đỉnh đồng `sp_floor_brazier`, bảng treo trên quầy `sp_hanging_sign_rack`, 16 tổ hợp nghề lớn như tường vũ khí Lò Rèn, giàn phơi thuốc Dược Phòng, kệ 14 món gốm, đại bình rồng, bảng dụng cụ Mộc, tường 12 hũ trà, giá cuộn tranh, đèn chùm 5 lồng, hòn non bộ, đàn Bát Quái Hồn Thiên Nghi, giàn phơi hương, song đồng Tiền Trang, kho rương Dịch Trạm, tủ hồ sơ 20 ngăn Nha Môn, ma-nơ-canh Tiệm May + 10 mesh sản vật `sp_item_*`; `0,83 MB`, `30.608` tris, 2 vật liệu, nạp lười khi vào tiệm) | Có | 32 lưới bổ sung → tổng 62 lưới cửa hàng PBR + VFX lửa/khói/hơi/bụi nắng | Đã duyệt ảnh render Blender clay+textured & 10 ảnh thực địa + 4 cận cảnh đa góc RTX 4070 + `test-game-shops-aaa.mjs` 5/5 ĐẠT | `y = 0` (chạm sàn) |
| Ngoại thất 16 Biệt Phủ + 240 Biệt Thự (`src/game/archcity/`) | Kiến trúc đa tầng thủ tục (`est-*.js`) + tiểu cảnh (`estate-gardens.js`) | Có | 16 phong cách biệt phủ + 240 lô biệt thự độc bản | `bietphu-check.mjs` 132/132 ĐẠT | `y = 0` (chạm đất) |

## 9. Luật riêng của dự án
1. **Tự tối ưu Prompt chuẩn hóa** (2026-11-23): Sau mọi tin nhắn của người dùng, tự tối ưu và trình bày thành 1 Prompt Chuẩn Hóa trước khi thực thi (`AGENTS.md` / `CLAUDE.md`).
2. **Độc bản & Phong Thủy Cách Cục 16/16** (2026-11-23): Không có 2 biệt phủ/biệt thự nào trùng bố cục hay kiến trúc (256/256 độc bản); toàn bộ 16 biệt phủ đều đủ Tọa Sơn Hậu Chẩm (`-z`), Minh Đường Tụ Thủy (`+z`), Tả Thanh Long (`+x` nhà khách + tháp 5–7 tầng vào được), Hữu Bạch Hổ (`-x` đình thấp) và lối tiếp cận uốn tránh trực xung.
3. **Chỉ mở rộng diện tích, không thu hẹp** (2026-11-23): 16 biệt phủ mở rộng lên `9.984–16.128 m²` trong khung an toàn ô Ngoại Thành `157,3 × 120 m`, không chồng lấn đường/thành/biệt thự.
4. **Đa tầng thật + Thang bộ + Cổng dịch chuyển mọi tầng** (2026-11-23): Mọi Chính Đường (3–5 tầng), Sương Điện (2–3 tầng), Tháp (5–7 tầng) và Biệt Thự (2–3 tầng) đều đi thang bộ thật lên xuống được bằng `moveFree` VÀ có Cổng dịch chuyển Blender ở từng tầng.
5. **Mọi đồ vật đều tương tác & thay thế được** (2026-11-23): Đủ 12 chủng loại nội thất tương tác 3D thật (xoay bản lề, bật/tắt sáng, rung chuông, pha trà, đọc cổ thư, hồi sức) và thay thế trực tiếp kiểu chế tác (3 họ) lẫn chủng loại món đồ khác (hoặc cất kho).
6. **Không texture đơn kéo giãn, chiều cao theo người** (2026-11-19): Mật độ texel gần ≥ 256 px/m; cửa ≥ 2,1 m.
7. **Mọi thực thể dựng theo vùng phải có đường dỡ + dispose** (2026-11-21): Không rò rỉ GPU/CPU khi dịch chuyển; không tạo `THREE.PointLight` động trong lúc đang chơi (dùng pool `lights.js`).
8. **Nghiên cứu nguyên mẫu & bản vẽ riêng trước khi dựng** (2026-11-18): Mỗi công trình có hồ sơ bản vẽ kiến trúc & lớp phủ phong thủy xem trực tiếp trong game.
9. **Cây đúng loài vùng nguyên mẫu, cỡ 75–100% thật** (2026-11-18): Sân chầu và trục nghi lễ giữ thông thoáng.
10. **Động tác nhân vật không lặp cùng pha** (2026-11-18).
11. **Va chạm 1:1 theo hình học thật & tách độ cao 2D/3D** (2026-11-23): Mọi công trình, cổng, cột, lan can, đồ nội thất, tiểu cảnh và tường phòng phải có collider sinh đồng bộ với kích thước/tọa độ/góc xoay 3D thực tế; công trình trên cao (`y = 460 m`, tầng 2–7, cầu) dùng va chạm 3D theo độ cao (`addSolid3`/`exact3`), tách `trunkCells` khỏi `solid`, và vượt qua `scripts/audit-all-buildings-collision.mjs` (**0 lỗi**).
12. **Chỗ ngồi thống nhất, khóa đủ tải & chống ngồi chồng** (2026-11-24): Mọi ghế, đôn, ghế dài, chiếu, bồ đoàn và giường toàn game đăng ký vào `src/game/seating.js`; ghế đơn tối đa 1 người (`reason: 'taken'`), ghế nhiều chỗ cách nhau ≥ `0,65 m` và khóa cứng khi đầy (`reason: 'full'`), chống chồng chéo xuyên nhóm (`< 0,45 m`), căn tư thế ngồi 3 trục `X/Y/Z` cho nhân vật và dọn sạch theo `scope` khi unload vùng.
13. **Độc bản NPC toàn cục & khớp giới tính/tư thế 100%** (2026-11-24): Mọi NPC trong thành, quán, biệt phủ, Cửu Trọng Thiên, khách Giải Án (`an0..2`) và nhân vật Saga phải qua bộ điều phối `src/game/npc-variety.js` (0 trùng tên, 0 trùng ngoại hình tổng hợp, 0 lặp `(rig, họ màu)` trong `35 m`, 0 lệch giới tính tên/chức danh vs rig 3D); shader `hq-char-v2` trong `src/game/characters.js` giữ 1 `customProgramCacheKey` duy nhất kèm `hq_skin_hue`; khách ngồi (`pose: 'sit'`) tự ẩn phụ kiện lưng/vai/tay tránh đâm xuyên ghế và vượt qua `scripts/test-game-npc-variety.mjs`.
14. **Cỏ theo khoảng cách camera & kiểm asset trong game** (2026-11-25): lá cỏ tỉ lệ thật (3–4 mm) nhỏ hơn một điểm ảnh ở 5 m nên hệ cỏ luôn hai tầng — lá thật cho vòng gần (≤ ~4,5 m quanh người chơi, phóng theo khoảng cách tới camera) và thẻ cỏ cho 3–16 m; mọi asset cỏ / lớp phủ phải được nghiệm thu bằng ảnh TRONG GAME ở camera chơi (không chỉ render đơn trong Blender); hằng JS chèn vào GLSL phải qua `gnum()` (GLSL ES không đổi số nguyên sang số thực) và sau mỗi lần chụp phải đọc danh sách lỗi trang trước khi tin ảnh.
15. **Màn nạp không được cứng** (2026-11-25): mọi màn chờ chỉ được dùng `transform` / `opacity` (không đổi layout, không cần luồng chính), phải có tiến trình nhìn thấy được và lời nói thay đổi; công việc dựng cảnh dài phải cắt theo khung hoặc mở màn sớm cho máy yếu; không bao giờ trả người chơi một ô màu đặc đứng yên.
16. **Bản đồ theo vị trí** (2026-11-25): ở đâu người chơi đi được thì ở đó phải có bản đồ — khuôn viên biệt phủ / biệt thự / tiên phủ → mặt bằng riêng từng tầng → phòng; mở bằng cùng phím / nút với bản đồ thành phố; mỗi bản đồ phải có mũi tên «bạn đang ở đây», thước tỉ lệ và lối quay về cấp trên.
17. **Đo trước khi chỉnh** (2026-11-25): khi một hệ không hiện đúng, đo sự thật trước (đếm phần tử còn sống, chép công thức shader sang JS, raycast cao độ, đọc pixel) rồi mới sửa — lỗi «cỏ không thấy» nằm ở một dòng gán sai gốc toạ độ, không thể tìm bằng cách chỉnh màu và mật độ.
18. **Cổng kiểm khi thay asset nhân vật** (2026-11-26): mọi lần đổi GLB nhân vật phải (a) giữ rig / clip / bind bất biến và kiểm bằng số; (b) kiểm cấu trúc lưới — hộp bao so với bản gốc, chỉ số ngoài phạm vi, đỉnh mồ côi: lỗi ghi chỉ số Uint16 theo số tam giác thay vì số đỉnh đã làm `hero_f` (96k đỉnh) mất nửa người mà kiểm rig vẫn đạt, chỉ lộ khi nhìn ảnh; (c) nhìn ảnh Blender trước|sau VÀ ảnh trong game trước khi gọi là xong. Điểm gắn phụ kiện (mũ, trâm, vòng trán, đồ cầm tay) phải đo theo đỉnh tóc / bàn tay của rig hiện tại, không dùng hằng số của rig cũ; ảnh kiểm phải lấy đúng đối tượng người chơi, không tìm theo vị trí.
19. **Chỉ số tự viết phải đối chiếu ảnh cỡ gốc** (2026-11-27): mọi chỉ số đo do chính agent viết ra (đếm đốm, số phần tử, khoảng cách) chỉ được tin sau khi soi ảnh cỡ gốc cùng một chỗ trước|sau — «số đốm giảm» từng đi kèm việc mất hết bụi cỏ quanh chân, và «đốm» thật ra là lệch màu chứ không phải nét mảnh. Ảnh nghiệm thu địa hình phải chụp bằng camera của game hoặc camera đứng NGOÀI địa hình (kiểm: cao độ camera > hàm cao độ tại điểm đó) — camera chui trong lòng núi nhìn xuyên ra nền xa vì mặt sau bị culled, không phải lỗ địa hình. Mọi công cụ chụp của agent phải in số lỗi trang và phải đọc trước khi tin ảnh; cây nguồn dùng chung giữa nhiều agent: sau mỗi cụm ghi vào file dựng cảnh phải chạy đầu dò vào game trước khi ghi tiếp.
20. **Việc trì hoãn sau màn không được nuốt lỗi** (2026-11-27): mọi việc «dựng tiếp sau khi mở màn» phải ghi nhận lỗi vào một bảng đọc được từ ngoài (`window.__staged.errors()`), một việc sập không được kéo sập các việc sau, và nghiệm thu phải ĐỢI hàng việc trì hoãn chạy hết rồi kiểm bảng lỗi = 0 + kiểm bằng số rằng vật thể xa (tường, cổng) có mặt — lỗi `lastPZ` đã làm mất toàn bộ tường Ngoại Thành mà mọi cổng kiểm vẫn «0 lỗi». Mọi mô-đun mới sửa phải qua quét AST «định danh dùng mà chưa khai báo» (`scripts/test-game-upgrade-gates.mjs` G1). Camera của game cũng phải được kẹp theo đa điểm địa hình (sườn dốc làm near-plane xuyên nền → lỗ trắng), không chỉ camera kiểm thử.
21. **Nội thất cửa hàng 3D AAA chi tiết cao, đội ngũ NPC sống động & sản vật riêng (trùng ≤ 30%)** (2026-11-27): toàn bộ 8.560 cửa hàng thuộc 16 nghề (kể cả 219 tiệm Nội Thành và các phòng Cụm Nghề) phải dùng đủ 2 gói `shop-interior-aaa.glb` (30 lưới) + `shop-props-aaa.glb` (32 lưới = **62 lưới PBR**, giữ riêng bộ atlas/glow theo từng gói để không lẫn UV) theo **8 kiểu mặt bằng** (`src/game/shop-interiors.js`, phủ kín vách bằng `sp_wall_panel_bay`, xà trần `sp_ceiling_truss` nửa hậu, cổng Nguyệt Môn `sp_moon_arch` riêng cho `arch_sanctuary`, 16 tổ hợp trưng bày nghề 2,3 m, bục kép Trấn Điếm, cụm đảo trưng bày giữa sảnh cho đại điếm `W ≥ 17 m`, và VFX sống 1 draw-call `updateShopVfx`), đội ngũ `2–7` NPC cá thể độc bản có tiểu sử nghề (`yearsExp`, `originVillage`, `trait`), điểm tương tác `artisan` cho toàn bộ nghệ nhân và lộ trình tuần tra kiểm tra OBB (`src/game/shop-cast.js`, tránh tụ giữa lối cửa), cùng danh mục `10` sản vật mua được/tiệm có icon riêng & 10 mesh `sp_item_*` (`src/game/shop-catalog.js`, trùng ≤ `20%`, kiểm bằng `scripts/test-game-shops-aaa.mjs`).

22. **Quang Học — ánh sáng và vật liệu** (2026-12-23): vật liệu mới cứ dùng `MeshStandardMaterial`, tầng Quang Học tự lo bóng xa, độ khuất, sương, đèn đêm, hạt bề mặt. Không thêm `PointLight` vào cảnh (đăng ký qua `addLight`), không đặt màu sương hay màu nắng bằng tay. Vỏ nhà cần làm mờ thì qua `ownMaterials()`: đặc khi độ mờ 1, chỉ trong suốt lúc che người chơi; cờ trong suốt vĩnh viễn làm vẽ hai lượt (đo: +7…+9 % mỗi khung). Cờ `QH_*` là chuỗi rỗng, phải so với `undefined`.
23. **Quang Học — mặt người** (2026-12-23): mặt nhân vật dựng bằng mã theo số đo người Kinh (n = 7.376), không vẽ mắt, mi, môi vào ảnh. Bắt buộc: nhãn cầu riêng có giác mạc và đốm trời; mí và môi có khối; da có lỗ chân lông, tán xạ, tai xuyên sáng; tóc tô theo hướng sợi; chớp 12–24 lần/phút không đều; mắt nhảy từng điểm nhìn, giữ log-normal; miệng mở theo từng tiếng khi có bong bóng thoại. Hai người khác nhau thì độ sâu mặt trước lệch ≥ 0,7 mm. Nhân vật mới cần một hồ sơ trong `nguoi-ho-so.js` và một bảng nhãn trong `nguoi-nhan.js`; chạy `node scripts/test-game-quanghoc.mjs`. Soi mặt ở 0,6 m, đồng thời xem ở 2,4 m là cự ly gần nhất người chơi thấy.
24. **Quang Học — cây mới** (2026-12-23): thêm loài bằng một dòng trong `KIND` (`moc-gen.js`): dáng, bề ngang, loại lá, vỏ, bốn màu theo mùa. Bản gần ≤ 13.000 tam giác, bản vừa ≤ 5.500. Không dựng cây ở luồng chính.
25. **Đo hiệu năng phải xen kẽ** (2026-12-23): so hai bản thì chạy cùng lúc, đổi qua lại từng giây (`scripts/quanghoc-ab.mjs`) trên bản production. Đo hai lượt riêng từng lệch 40 % và cho ra kết luận sai «nhanh gấp đôi».

## 10. Ngoại lệ so với luật của skill
- Voxel của 9 Tiên Phủ trên Cửu Trọng Thiên (`h = 283..291`, giữ nguyên ngoài phạm vi nâng cấp trong thành) giữ nguyên phong cách voxel đặc thù; riêng 16 Biệt Phủ & 240 Biệt Thự trong thành tuân thủ đầy đủ 10 luật 3D AAA ở trên.
