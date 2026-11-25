# iOS sập khi dịch chuyển — manifest

Đợt «iOS crash khi dịch chuyển», 2026-11-21. Người chơi báo: «chơi trên máy Android khá mượt nhưng chơi trên iOS mỗi lần dịch chuyển lag, crash».

## 0. Hiện trạng (đo trước khi sửa)

Đo bằng `scripts/mem-travel.mjs` trên Chrome máy bàn, ép mức `mid` như máy cảm ứng, đi qua 8 điểm dịch chuyển:

| Lúc | Heap JS | Hình (renderer) | Texture (renderer) | Lưới trong cảnh |
|---|---|---|---|---|
| Vào game | 736 MB | 2.117 | 370 | 6.632 |
| Sau 8 lần | 1.179 MB | 2.647 | 504 | 11.077 |

Cảnh không bao giờ trả lại thứ đã dựng, nên bộ nhớ tăng theo từng lần dịch chuyển. Android báo «mất ngữ cảnh WebGL» khi hết bộ nhớ đồ hoạ, và game đã có đường tự hạ mức cho trường hợp đó. iOS thì giết hẳn trang, nên đường tự hạ mức đó không bao giờ chạy.

Phân rã theo nhóm (`top` / `cityTop` trong bản đo):

| Nguồn | Hành vi trước khi sửa |
|---|---|
| Đồ phố (`citydress3d`) | Ô 256 m dựng khi tới gần, không bao giờ dỡ. 1.074 lưới sau 1 lần đi, tăng tiếp theo từng vùng. |
| Bộ nhớ đệm biệt phủ (`estatekit` CACHE) | Hình mọi phủ từng đi qua nằm mãi trên GPU, 30–80 MB mỗi phủ. |
| Công trình «trùm» nạp lười (`assets` LAZY) | Bậc gần (`.bk` / bản gốc, texture 1024) và bậc giữa nạp khi lại gần, không nhả khi đi xa. |
| Bộ đệm GLB (`assets` cache) | Giữ mọi tệp từng nạp, mọi bậc, tới hết phiên. |
| `wall-watch` 779 lưới | Dùng chung hình, không phải rò rỉ. |

## 1. Nghiên cứu

- **iOS giết trang khi quá ngân sách bộ nhớ.** Safari tự nạp lại trang; lặp lại nhiều lần thì hiện «A problem repeatedly occurred». Không có sự kiện nào báo trước.
  - Nguồn: [Dolphin-Systems/gamish#7](https://github.com/Dolphin-Systems/gamish/pull/7), [WebKit 235594](https://bugs.webkit.org/show_bug.cgi?id=235594), [matanov/groundsat#3](https://github.com/matanov/groundsat/issues/3).
- **Trần bộ nhớ không công bố**, tuỳ máy. Một hướng dẫn bên thứ ba nêu 384–450 MB cho thẻ WebGL; máy đời mới cao hơn. Coi đây là trần thấp, không phải số chính xác.
  - Nguồn: [gameunity.dev](https://www.gameunity.dev/2026/10/Fixing-Unity-WebGL-Crashes-Memory-Black-Screen-Guide.html).
- **Canvas theo tỉ lệ điểm ảnh 3× cộng MSAA** làm bộ đệm khung phình tới 9 × 4 lần. Đã kiểm trong game: tỉ lệ điểm ảnh đã chặn ở 1,25× (mid), máy cảm ứng không bật MSAA (`render3d.js:138`, `:1030`). Không phải nguyên nhân.
  - Nguồn: [Dolphin-Systems/gamish#7](https://github.com/Dolphin-Systems/gamish/pull/7).
- **Bộ đệm dữ liệu giữ mãi** là nguyên nhân hay gặp. Một nhà phát triển phải bỏ toàn bộ bộ nhớ đệm để lọt trần của Safari.
  - Nguồn: [Ash Kyd — Debugging Safari](https://ashk.au/2024/02/07/dev-log-debugging-safari-an-ogre-with-layers/).
- **three r170** (đọc mã nguồn):
  - `Texture.dispose()` / `BufferGeometry.dispose()` chỉ nhả tài nguyên GPU. Dữ liệu trên CPU và ImageBitmap còn nguyên, nên vẽ lại thì three tự đẩy lên GPU lần nữa.
  - `WebGLTextures` không gọi `ImageBitmap.close()`.
  - Hệ quả: dispose một tài nguyên lỡ còn người dùng thì chỉ chậm một khung, không vỡ hình.

## 2. Quy tắc (số đo)

1. **Đồ phố** (`citydress3d.js`):
   - Ô có tâm xa người chơi quá 720 m (đo theo cạnh ô, Chebyshev) thì gỡ khỏi cảnh.
   - Dispose các InstancedMesh của ô, và hình riêng của ô (đánh dấu `userData.cellOwned`).
   - Va chạm và đèn chỉ đăng ký ở lần dựng đầu (tập `sided`), nên dựng lại không bị đăng ký trùng.
2. **Bộ nhớ đệm biệt phủ** (`archcity/estatekit.js`):
   - Mỗi phần đếm số khuôn viên đang dùng (`refs`). Dỡ khuôn viên thì gọi `releasePieces`.
   - Phần không ai dùng chuyển vào hàng nhàn (giữ thứ tự cũ → mới).
   - Tổng byte hình của hàng nhàn vượt ngân sách thì nhả phần cũ nhất và dispose hình. Ngân sách: iOS 24 MB, máy khác 96 MB.
   - Dựng sẵn khi dịch chuyển (`prefetch`) không giữ phần (`hold: false`).
3. **Bậc chi tiết nạp lười** (`assets.js`):
   - Bậc gần nạp ở 1,5 × nearD, nhả ở max(4 × nearD, 160 m).
   - Bậc giữa nạp ở 1,3 × farD, nhả ở max(3 × farD, 400 m).
   - Ngưỡng nạp và ngưỡng nhả cách nhau rộng để không nhấp nháy.
   - LOD đã rời cảnh quá 60 s thì bỏ khỏi danh sách.
4. **Bộ đệm GLB** (`assets.trimModelCache`):
   - Mô hình mà không lưới nào trong cảnh dùng hình học hay texture của nó thì dispose và bỏ khỏi bộ đệm.
   - Chạy 25 s sau mỗi lần dịch chuyển và mỗi 90 s.
5. **Tự cứu trên iOS** (`render3d.js`):
   - Dấu `huyenquan:alive` đặt khi vào game, xoá khi `pagehide` hoặc khi ẩn ứng dụng.
   - Vào lại mà dấu còn nghĩa là lần trước bị giết giữa chừng: tự chuyển mức `low` một lần, có lời báo (`main.js`, «autoLow»).

6. **Giới hạn cạnh texture** (iOS và mức `low`; `assets.setTextureCap` + `render3d.js`):
   - Texture GLB: màu ≤ 1024; pháp tuyến / nhám / kim loại / AO ≤ 512.
   - Thu nhỏ ngay lúc nạp (vẽ sang canvas, gọi `close()` ảnh gốc), nên giảm cả bản trên GPU lẫn ảnh giải mã trên CPU.
   - Mọi texture khác ≤ 1024 qua `renderer.capabilities.maxTextureSize` (three r170 tự thu nhỏ khi đẩy lên GPU).
   - Cờ đo trên máy bàn: `INIT=__texCap`.

Ngân sách:
- Texture trong cảnh lúc vào game ≤ 550 MB trên iOS (đo 784 MB trước khi sửa).
- Lưới trong cảnh không tăng theo số lần dịch chuyển (dao động theo nơi đứng, ±15 %).
- Số texture trên GPU sau vòng thứ hai không cao hơn vòng đầu.
- Không thêm khựng khi đi bộ: nhả bậc là gỡ khỏi cảnh, không dựng lại gì.

## 3. Checklist

- [x] Đo 2 vòng × 8 điểm (`Q=mid N=2 WAIT=30000`) trên bản build riêng (không bị Vite nạp lại giữa chừng): A/B với HEAD.
- [x] Đo bản giả lập iOS (`INIT=__texCap`), 1 vòng × 8 điểm.
- [x] Không có `pageerror` do thay đổi đợt này.
- [x] Ảnh so sánh giới hạn texture: `output/ios-mem/so-sanh-gioi-han-texture.jpg` (biệt phủ, ao sen, tường) và `sonmon-{khong-,}gioi-han.png`.
- [ ] Thử trên iPhone thật (người chơi).

## 4. Kết quả (2026-11-21)

Bản build (dev mode để có `__hq`), mức mid, Chrome máy bàn. HEAD = commit `f04537f9`, chưa có thay đổi đợt này và chưa có thay đổi chưa commit của các phiên khác, nên điểm xuất phát lệch nhau một chút.

| Chỉ số | HEAD: vào game → sau 16 lần | Đã sửa | Đã sửa + giới hạn texture (iOS) |
|---|---|---|---|
| Lưới trong cảnh | 6.390 → 10.831 (tăng dần) | 6.632 → 6.582 (đứng yên, 6.1–6.9k) | 6.632 → 6.582 |
| Heap đỉnh | 1.017 MB | 954 MB | 916 MB (8 lần) |
| Texture trong cảnh, lúc vào game | 713 MB | 783 MB | **503 MB** |
| Texture trong cảnh, đỉnh | 936 MB | 961 MB | **681 MB** |
| Hình (renderer) đỉnh | 2.612 | 2.539 | 2.442 |

- Rò rỉ theo số lần dịch chuyển đã hết: vòng 2 không cao hơn vòng 1, cả lưới lẫn heap.
- Bản HEAD cũng chững lại ở vòng 2, khi mọi thứ đã nằm sẵn trong bộ nhớ đệm. Nên vấn đề thật trên iOS là **đỉnh**, không phải tăng vô hạn.
- Đỉnh texture giảm 29 % nhờ giới hạn cạnh texture; heap đỉnh giảm 10 %.
- Bằng mắt (ảnh trên): giới hạn texture không thấy khác ở cỡ màn hình điện thoại.
- Tỉ lệ điểm ảnh đã chặn 1,25×, và máy cảm ứng không có MSAA, nên canvas không phải nguồn tốn bộ nhớ.

**Lỗi phát hiện khi kiểm, không thuộc đợt này:** đứng gần cụm hoa (vd. biệt phủ 1365,1376) ở mức mid thì màn hình đen hoàn toàn.
- Triệu chứng thấy được: một đỉnh pháp tuyến dài 0 ở cuống hoa (`lfm_stem`) → NaN, bloom mức mid (mới bật) nhòe NaN ra cả màn hình.
- Gốc thật (phiên «Sửa màn đen gần cụm hoa», 2026-11-21): `libGeoF32` (`world3d.js`) đọc `a.array` tuần tự trong khi thuộc tính lượng tử hoá là `InterleavedBufferAttribute`, nên 94–99 % đỉnh của mọi model `lib_` qua `libParts` bị xáo (cây rừng, bụi, hoa, sỏi, đá). Phiên đó đã sửa bằng `getComponent` và thêm lưới an toàn NaN trong high-pass bloom (`render3d.js`). Chưa commit.

## 5. Chưa đạt / chưa làm

- **Chưa thử trên iPhone thật.** Trần bộ nhớ iOS không công bố. Số đo ở đây lấy từ Chrome máy bàn, chỉ dùng để so tương đối.
- Mức `mid` trên iOS vẫn dùng texture kiến trúc 1024 dùng chung (khoảng 60 MB), cây, canvas. Chưa nén GPU (KTX2 / ASTC). Đây là bước giảm lớn tiếp theo, nhưng cần dựng lại kho texture.
- Nhân bản nâng bậc (`instanceModel` upgrade `.bk`, ≤ 4 bản sao) chưa có đường nhả khi ra xa.
- `placeModel` trong ô đồ phố vẫn đăng ký vào danh sách LAZY. Ô bị dỡ thì LOD bị bỏ sau 60 s, nhưng nếu ô dựng lại thì đặt mô hình mới.
- Lần đầu bị iOS giết vẫn sập một lần; chỉ từ lần vào sau mới tự xuống mức thấp.
- Mỗi texture bị three thu nhỏ in một dòng cảnh báo console (`Texture has been resized`), chỉ với texture > 1024 không đến từ GLB.
- Lỗi màn đen ở mục 4: phiên khác đã sửa nhưng chưa commit. Hình rừng `lib_` sẽ đổi hẳn; số đo bộ nhớ ở bảng trên lấy trước bản sửa đó.

## 6. Deploy

- 2026-11-21: Worker phiên bản `2a1b083c-1119-4f01-93e8-d364a1199297`, build từ `9bfd3073` trong worktree sạch. Gồm cả `14f46ba1` (NPC Meshy) và `f04537f9` (công trình thành), hai commit này chưa từng được deploy.
  - Kiểm bản thật (`battu.god8.shop`, `battu.maz-elements0.workers.dev`), giả lập iPhone 13 Pro (UA iOS, cảm ứng): vào game không lỗi trang, mức `mid`, dấu `huyenquan:alive` đã đặt, cảnh hiện bình thường (`output/ios-mem/live-battu.png`).
  - Chưa thử trên iPhone thật. Chưa push.

## 7. Goal tiếp theo

- **Mục tiêu:** iPhone 12 trở lên chơi mức mid, dịch chuyển 20 lần liên tiếp không sập.
- **Tiêu chí đo được:**
  - texture trong cảnh ≤ 450 MB ở đỉnh (bản giả lập `__texCap`);
  - lưới trong cảnh không tăng theo số lần dịch chuyển;
  - người chơi xác nhận trên máy thật.
- **Bước kế:**
  1. Người chơi thử trên iPhone. Nếu sập lần đầu thì lần sau phải tự về mức thấp; báo lại.
  2. Nén texture GPU (KTX2 / Basis, `KTX2Loader`) cho mô hình `lib_*` / `bq_*`, khoảng 4–6 lần nhỏ hơn RGBA.
  3. Đo ngân sách theo vùng: hiện góc phố Đông (1942,64) và Nam (-69,1990) nặng nhất.


## 8. Lần 2 (2026-11-22): vẫn sập — nguyên nhân thật

Người chơi: bản 2a1b083c vẫn sập mỗi lần dịch chuyển. Lần 1 chỉ đo sau khi cảnh ổn định 30 s, và chỉ cắt texture trên GPU.

**Đổi phương pháp:**
- Đo **bộ nhớ riêng của tiến trình trang** (hệ điều hành báo; gồm JS, worker, ảnh giải mã, canvas), lấy mẫu 250 ms quanh từng lần dịch chuyển, giả lập iPhone 13 Pro: `scripts/travel-crash-probe.mjs`.
- Phân rã bằng memory-infra của Chrome và heap snapshot (bản build không nén tên).

**Bản đang chạy trên mạng (1588c203):**
- Tiến trình trang **1.451 MB ngay khi vào game**, mỗi lần dịch chuyển vọt +100–300 MB, lên 1,9–2,2 GB.
- Game đã chạm trần bộ nhớ trang của Safari trên iPhone ngay từ đầu; cú vọt lúc dịch chuyển đẩy qua trần, iOS giết trang. Do game, không do máy.

**Thủ phạm đo được:**

| Nguồn | Đo |
|---|---|
| Dựng sẵn biệt phủ lúc dịch chuyển (`prefetch`, ≤ 3 phủ + 8 biệt thự cùng lúc) | phần lớn cú vọt; iOS nhả gần hết ngay sau đó |
| Biệt phủ chi tiết, ~30 MB hình mỗi phủ, 3–4 phủ cùng lúc | +45–118 MB mỗi lần tới khu biệt phủ |
| `gltf.parser` giữ thân GLB thô + bộ đệm bufferView | ~50 MB |
| Ảnh texture giữ bản giải mã trên CPU sau khi đã lên GPU (GLB + 24 ảnh kiến trúc lặp) | ~70–100 MB trên Safari |
| Vùng công trình nạp trong 1,5 km, không bao giờ dỡ | nạp dồn ở mỗi chỗ mới |

**Đã sửa (chỉ trên iOS, trừ `gltf.parser` áp mọi máy):**
1. Bỏ dựng sẵn biệt phủ khi dịch chuyển.
2. Tối đa 1 phủ + 3 biệt thự chi tiết, tầm 170 / 75 m (máy khác giữ 3 + 8, 240 / 110 m).
3. `gltf.parser = null` sau khi nạp.
4. Nhả bản CPU của ảnh texture GLB và ảnh kiến trúc lặp sau khi lên GPU (`texture.onUpdate`).
5. Hình đã gộp (`mergeStatic`) và phần nhà estatekit: nhả pháp tuyến / UV / màu trên CPU sau khi lên GPU; giữ vị trí + chỉ số cho va chạm và chọn vật (`src/game/lean.js`).
6. Tầm nạp vùng công trình 1.500 → 1.000 m.
7. Lời báo sau khi trang bị nạp lại không còn nói «máy yếu».

**Kết quả** (bản build, giả lập iPhone, 12 lần dịch chuyển; `output/ios-mem/probe-after2.txt`):

| | Trước | Sau |
|---|---|---|
| Tiến trình trang lúc vào game | 1.451 MB | **1.128 MB** |
| Đỉnh lần dịch chuyển đầu | 1.570 MB | **1.262 MB** |
| Heap JS sống (sau dọn rác) | 646 MB | **535 MB** |
| Mảng nhị phân trong heap | 436 MB | 390 MB |

- Giữa các lần dọn rác, V8 trên máy bàn để rác dồn tới 1,8 GB rồi mới dọn; Safari dọn sớm hơn khi bị áp lực bộ nhớ, nhưng phần này chưa kiểm được.
- Ảnh 8 điểm sau sửa (`output/ios-mem/so-sanh-8-diem-lean.jpg`): không chỗ nào đen hay mất texture.

**Chưa đạt / chưa làm (lần 2):**
- Chưa thử trên iPhone thật; không có cách đo trần bộ nhớ thật của máy người chơi.
- Vùng công trình vẫn không dỡ (mỗi vùng đăng ký va chạm, bộ cập nhật LOD, nhân bản vào danh sách toàn cục; dỡ sạch cần tách đăng ký theo vùng).
- Canvas làm texture (~117 MB) chưa nhả: một số được vẽ lại (biển tên chủ nhà) hoặc nhân bản.
- Hình 3D trong cảnh còn ~235 MB bản CPU; mới nhả được cho hình đã gộp và phần nhà biệt phủ. Hình GLB không nhả được vì còn được dùng làm nguồn gộp.
- Rác sinh ra mỗi lần dịch chuyển (~100 MB) chưa giảm.

**Deploy lần 2:** 2026-11-22, Worker phiên bản `de401488-34a4-435c-b148-0e955dfa579b`, build từ `e73fee7a` trong worktree sạch.
- Trước khi deploy: bản dựng từ chính commit này, giả lập iPhone, 8 lần dịch chuyển — vào game 1.091 MB, không lỗi trang, không mất ngữ cảnh (`output/ios-mem/probe-commit.txt`).
- Bản thật `battu.god8.shop` phục vụ đúng `game-D9olF4mK.js` của build; giả lập iPhone vào game không lỗi (`output/ios-mem/live2.png`).
- Chưa thử trên iPhone thật. Chưa push.

## 9. Lần 3 (2026-11-23): vẫn sập — ngừng đoán, thu bằng chứng từ máy thật

**Người chơi:** Safari, trang tự tải lại, iPhone 15/16/17 (6–8 GB RAM).

**Nhìn lại:**
- Máy 6–8 GB có trần bộ nhớ tab cao hơn nhiều mức game dùng, nên giả thuyết «hết bộ nhớ» của lần 1 và lần 2 nhiều khả năng sai. Cả hai lần đều chỉ dựa trên Chrome máy bàn, chưa từng có bằng chứng từ iPhone.
- «Trang tự tải lại» có hai đường không phân biệt được bằng mắt:
  - iOS đóng tab;
  - mất ngữ cảnh WebGL, rồi `render3d` tự `location.reload()`.
- Sau lần sập đầu game đã lưu mức `low`. Ở mức `low`, mất ngữ cảnh thì game hiện thông báo chứ không tải lại. Vậy nếu lần nào cũng tải lại, nghiêng về trường hợp tab bị đóng.

**Đổi phương pháp — nhật ký sập** (`src/game/crashlog.js`):
- Ghi từng bước vào localStorage, lưu ngay trong 40 s sau mỗi lần dịch chuyển. WebKit chuyển việc ghi sang tiến trình lưu trữ riêng nên nhật ký còn lại kể cả khi tiến trình trang bị giết.
- Mỗi giây ghi một dòng nhịp: số khung đã vẽ, khung dài nhất, số hình / texture / shader / lệnh vẽ, số lượt biên dịch và số ô đồ phố trong giây đó. Nếu nhịp ngừng trước khi chết thì luồng chính đã treo.
- Ghi thêm: nạp vùng nào, dựng phủ nào, mất ngữ cảnh WebGL, lỗi JS, ẩn / hiện trang, rời trang.
- Lần mở sau, nếu phiên trước kết thúc bất thường, hiện bảng «Nhật ký lần sập trước» với nguyên nhân và các bước cuối, có nút sao chép. Bị đóng khi đang ở nền thì không tính.

**Kiểm** (giả lập iPhone, `scripts/tmp/crashlog-test.mjs`):
- Giả lập tab bị đóng giữa lúc dịch chuyển: bảng nhận đúng «Trang bị đóng giữa chừng».
- Giả lập mất ngữ cảnh: bảng nhận đúng «Mất ngữ cảnh WebGL» (`output/ios-mem/crashlog-lost.png`).

**Đã thấy ngay từ nhật ký:**
- Một lần dịch chuyển nạp dồn 8 vùng công trình cùng lúc (trong khoảng 1.000 m, bảng SPOTS có khoảng 90 vùng, không bao giờ dỡ).
- Cũng trong giây đó: 1 biệt phủ, 9 ô đồ phố, 58 lượt biên dịch shader.

**Bước kế:** người chơi dịch chuyển tới khi sập, mở lại trang, chụp hoặc sao chép bảng nhật ký gửi lại. Có dòng cuối cùng thì mới sửa.

**Nhật ký đầu tiên từ máy người chơi** (2026-11-23, iOS 18.7, Safari):
- Nguyên nhân: «Trang bị đóng giữa chừng», tức iOS đóng tab, không phải mất ngữ cảnh WebGL.
- Mức `low`. Nhật ký chỉ có một dòng «4.9s vào 3D»: không có dịch chuyển, không có lỗi, không có nhịp.
- Lý do: người chơi dịch chuyển bằng đường không đi qua `api.travel` (game có `placeAt` / `teleportTo` / cửa), và nhịp chỉ được ghi trong cửa sổ sau `api.travel`.

**Sửa bộ ghi** (`cabc7c6b` → bản này):
- Nhịp ghi suốt phiên: mỗi 5 s; sau dịch chuyển mỗi 1 s.
- Nhận dịch chuyển theo bước nhảy vị trí > 150 m (`posTick` trong vòng lặp `main.js`), bất kể đi bằng đường nào.
- Ghi từng bước của màn nạp.

**Sửa cú dồn lúc dịch chuyển** (`landmarks.js`):
- Thử nhảy 640 m: trước sửa, game khởi động dựng 14 vùng cùng lúc, 96 lượt biên dịch shader trong 1 s.
- Giờ khi đang chơi, tối đa 2 vùng dựng cùng lúc, gần trước. Kết quả: khung chậm nhất 100 → 44 ms, lượt biên dịch rải ra trong nhiều giây.
- Màn nạp vẫn dựng hết vùng gần một lượt.

## 10. Nhật ký thứ hai từ iPhone (2026-11-23) — tìm ra chỗ chết

```
21.0s DỊCH CHUYỂN → nhảy vị trí -13,34 → 4891,1750      (Cửu Trọng Thiên)
21.4s dựng phu 288 (thien_hao)
21.7s nhịp: 11 khung, khung dài nhất 321 ms · hình 793 · texture 284 · shader 157
22.2s dựng phu 283 (thien_quan)
22.8s nhịp: 13 khung, khung dài nhất 222 ms · hình 829 · texture 293 · shader 159 · biên dịch ×20
(tab bị iOS đóng)
```

**Đọc nhật ký:**
- Luồng chính vẫn vẽ khung tới phút cuối, nên không phải treo.
- Tab chết khoảng 0,6–1,5 s sau khi game bắt đầu dựng tiên phủ thứ hai liền sau tiên phủ thứ nhất: bị giết vì cú vọt bộ nhớ.
- Các giới hạn iOS ở §8 chỉ áp cho biệt phủ / biệt thự trong thành. Tiên phủ vẫn dựng tối đa 2 phủ chi tiết trong 640 m.
- Hai lần đo trước chỉ thử các điểm dịch chuyển trong thành, chưa từng thử Cửu Trọng Thiên.

**Tái hiện** (giả lập iPhone, `SPOTS='[[4891,1750]]'`): tiến trình trang 1.099 → **1.864 MB** (+765 MB) trong vài giây.

**Sửa:** iOS dựng 1 tiên phủ chi tiết, tầm 470 / 600 m (máy khác giữ 2, 640 / 780 m). Đo lại cùng cú dịch chuyển: đỉnh **1.464 MB** (−400 MB). Ảnh: `output/ios-mem/tien/1_4891_1750.png`.

**Chưa đạt:**
- Một tiên phủ vẫn làm bộ nhớ vọt khoảng +370 MB (dựng 155 công trình + khối va chạm 3D + đồ GLB). Muốn giảm tiếp phải sửa `src/game/tienphu/*` (thuộc phiên khác) hoặc bỏ bớt đồ trên iOS.
- Chưa thử trên iPhone thật.
- Deploy §10: Worker 587a0a46-ae89-4ff5-82e5-852c96ca6ece, build từ 93103f17 (worktree sạch). Bản thật chạy, giả lập iPhone vào game không lỗi. Chưa push.


## 11. Nhật ký thứ ba (2026-11-23) — sống thêm 9 s, chết lúc tiên phủ xong khung

```
44.2s DỊCH CHUYỂN → nhảy vị trí -13,34 → 4918,1142
44.6s dựng phu 287 (thien_u)                                   (chỉ 1 phủ — §10 có tác dụng)
48.6s nhịp: 55 khung, khung dài nhất 1516 ms · hình 844 · texture 320
52.6s nhịp: 60 khung, khung dài nhất 29 ms · hình 940 · texture 326 · lệnh vẽ 289
53.6s nhịp: 53 khung, khung dài nhất 29 ms · hình 1310 · texture 329 · lệnh vẽ 1079   ← tiên phủ xong khung, gắn cảnh
(tab bị iOS đóng)
```

**Mảnh ghép còn thiếu — trần tab Safari** ([WebKit bug 277848](https://bugs.webkit.org/show_bug.cgi?id=277848), [EmulatorJS#1220](https://github.com/EmulatorJS/EmulatorJS/issues/1220), [pooled#207](https://github.com/Nehanth/pooled/issues/207)):
- Kỹ sư WebKit: tiến trình trang trên iPhone có trần mềm khoảng **1,5 GB** (máy 15 Pro lúc rảnh lên tới khoảng 3 GB).
- Bộ nhớ GPU / canvas **tính chung** vào trần đó.
- Chrome thì để GPU ở tiến trình riêng, nên mọi số đo trên Chrome trước đây (1,1–1,3 GB) **thiếu khoảng 500–750 MB** texture và hình trên GPU. Ước tính trên iPhone: game ở khoảng 1,6–1,9 GB, đã quá trần mềm ngay khi vào.

**Sửa (iOS):**
1. Texture: mô hình 512 (pháp tuyến / nhám 256), ảnh kiến trúc lặp 512.
   - Mọi ảnh qua `ImageBitmapLoader` thu nhỏ còn ≤ 512 ngay khi giải mã (`lean.capBitmaps`). Cách này phủ cả bộ nạp riêng của cây cổ thụ `tienphu/bigtrees` mà không sửa mã `tienphu`.
   - Ước tính texture GPU (`scripts/gpu-estimate.mjs`): **314 → 227 MB**. Ảnh CPU của cây cũng nhỏ đi 4 lần.
   - Bằng mắt (`output/ios-mem/so-sanh-tex-512.jpg`, Sơn Môn, cỡ điện thoại): không phân biệt được.
2. Tiên phủ hoàn tất theo nhịp:
   - Đồ GLB từng sảnh / tầng lầu chỉ dựng khi được bật hiện lần đầu.
   - Vỏ phủ làm nóng shader rồi mới vào cảnh (trước đây biên dịch đồng bộ, khung 1,5 s).
   - Khối va chạm 3D chạy sau 3 s.
   - Đỉnh bộ nhớ trang trên Chrome không đổi (1.341 MB), vì phần nặng là bước dựng khung trong `tienphu`. Nhưng các bước giờ không chồng lên nhau trong cùng một khung.
3. Nhật ký ghi từng bước hoàn tất tiên phủ (khung xong / đồ GLB + gắn cảnh / bày nội thất / khối va chạm).

**Chưa đạt:**
- Tổng (CPU + GPU) ước tính vẫn khoảng 1,5 GB, sát trần mềm.
- Hình 3D trên GPU khoảng 250 MB cộng bản CPU tương đương chưa giảm (nhả bản CPU cho mọi hình có nguy cơ NaN khi gộp lại).
- Bước dựng khung tiên phủ (+175 MB) nằm trong mã của phiên khác.
- Chưa thử trên iPhone thật.
- Deploy §11: Worker e791c70a-d51d-4aae-922f-2346c8b22926, build từ 1e0c5bd3. Bản thật chạy, giả lập iPhone vào game không lỗi. Chưa push.


## 12. Nhật ký thứ tư (2026-11-23) — chết ngay sau «khối va chạm xong»; trả đồ hoạ tối đa

**Người chơi:** «cần đồ hoạ max nhưng vẫn mượt». Nhật ký: dịch chuyển tới 4891,1750, tiên phủ xong khung ở 16,8 s, số hình 735 → 1.665. Ở 23,0 s «khối va chạm xong», rồi tab bị đóng.

**Nguyên nhân tại khung chết** (`obstacles.setVoxelLayer`):
- Mỗi ô của `cells3` (va chạm 3D của cả phủ 520 m) được chép sang `dyn3`: một mảng mới mỗi ô, cộng mảng `own` 3 số mỗi dải.
- Trong lúc đó `cells3` vẫn sống, nên dữ liệu va chạm nằm **3 lần cùng lúc**.

**Sửa (không đổi hình, không đổi va chạm):**
1. Lớp voxel giữ **theo tham chiếu**: `Map` / `Set` của `voxel.js` thành một lớp riêng, `solidAt` / `solid3At` tra thêm lớp đó. Heap lúc «khối va chạm xong»: 922 → 849 MB.
2. **Nhả bản CPU của mọi hình, đọc lại từ GPU khi cần** (`lean.installGpuReadback`, iOS):
   - three gọi `onUploadCallback` ngay sau `bindBuffer` + `bufferData`, nên bắt được đúng bộ đệm vừa tạo.
   - Mảng JS được thay bằng một hàm đọc dùng WebGL2 `getBufferSubData`: có mã đọc lại thì nhận đúng dữ liệu gốc, nên **không rủi ro NaN**.
   - Giữ bản CPU cho: vị trí, chỉ số, thuộc tính động / nhân bản / xen kẽ, ô địa hình (`mergeSupers` gộp ô xa → `keepCpu`).
   - Nhả **140 MB**; chỉ còn 4 lần đọc ngược (trước khi cho địa hình giữ bản CPU: 2.350 lần, toàn từ `mergeSupers`).
3. **Trả đồ hoạ:**
   - Bỏ tự hạ mức thấp sau khi sập; xoá một lần mức «low» mà bản cũ đã tự lưu.
   - Texture về 1024 / 512, ảnh kiến trúc 1024.

**Kết quả** (giả lập iPhone, nhảy tới 4891,1750; texture 1024):

| | Bản đang chạy (texture 512) | Bản mới (texture 1024) |
|---|---|---|
| Đỉnh bộ nhớ trang | 1.464 MB | **1.364 MB** |
| Heap lúc khối va chạm xong | 944 MB | **717 MB** |

- Ảnh: `output/ios-mem/so-sanh-vx.jpg`, `so-sanh-8-diem-gpu.jpg`. Hình không sai: pháp tuyến / màu đọc ngược đúng.

**Chưa đạt:**
- Vùng công trình vẫn không bao giờ dỡ: sau 8 lần dịch chuyển bộ nhớ trang trên Chrome lên tới khoảng 1,8 GB (gồm cả rác chưa dọn).
- Bước dựng khung tiên phủ (+175 MB) nằm trong mã `tienphu`.
- Chưa thử trên iPhone thật.
- Deploy §12: Worker b61c4e0f-5faa-455b-8f15-41ebd253a9ce, build từ fedc5225. Bản thật chạy, giả lập iPhone vào game không lỗi. Chưa push.


## 13. Nhật ký thứ năm (2026-11-23) — mức mid chết ngay ở màn nạp

```
17.2s vào 3D: mức mid, tỉ lệ điểm ảnh 1, iOS            (§12 đã xoá mức low tự lưu → về mid)
23.5s nạp: Đang chuẩn bị ánh sáng…
26.7s nhịp: 70 khung … hình 2138 · texture 363 · shader 240 · lệnh vẽ 1   ← vẫn ở màn nạp (vẽ nháp)
(tab bị iOS đóng, chưa dịch chuyển)
```

**Nguyên nhân:** cuối màn nạp, `ready()` làm hai việc.
- `uploadTextures(scene)` đẩy mọi texture trong cảnh lên GPU, kể cả bậc LOD đang ẩn.
- Vẽ nháp với **khung bóng phủ cả thế giới** (±T.HALF): mọi vật đổ bóng toàn bản đồ được đưa lên GPU trong một lượt.
- Mức low không có bóng nên không có cú này. Mức mid thì có: 2.108 hình trên GPU lúc nạp, trong khi low khoảng 840.

**Sửa (iOS):** bỏ `uploadTextures(scene)` (texture lên GPU khi được vẽ); vẽ nháp giữ khung bóng bình thường quanh người chơi. Shader bóng của vật ở xa sẽ biên dịch khi chúng vào vùng bóng.

**Đo màn nạp** (`scripts/load-probe.mjs`, giả lập iPhone):

| | Hình GPU | Texture GPU | Trang lúc xong |
|---|---|---|---|
| Bản cũ, low (máy thật nạp qua được) | 844 | 280 | 1.105 MB |
| Bản cũ, mid (máy thật chết ở màn nạp) | 2.113 | 289 | 987 MB |
| Bản mới, mid | 1.067 | 243 | 1.101 MB |

**Chưa đạt:**
- Texture 1024 (người chơi yêu cầu) nặng hơn bản low 512 đã nạp qua được.
- Có thể khựng nhẹ khi vật ở xa lần đầu vào vùng bóng (biên dịch shader bóng lúc đó).
- Chưa thử trên iPhone thật.
- Deploy §13: Worker 424c3886-4873-4fda-8025-699e2b0852e0, build từ 3b6e68e4. Bản thật chạy, giả lập iPhone vào game mức mid không lỗi. Chưa push.

**Sửa bộ ghi (2026-11-23):** người chơi gửi lại đúng nhật ký 10:58 hai lần sau khi đã tải bản mới. Nghi bộ lưu của trang đầy: bản cũ lưu thêm bản sao `prev`, ghi lỗi thì nuốt im lặng, nên nhật ký cũ kẹt lại mãi. Giờ bỏ bản sao; ghi lỗi thì dọn rồi ghi lại; bảng hiện «phiên hiện tại: mở …, bản game-….js, ghi nhật ký ĐƯỢC / KHÔNG ĐƯỢC, bộ lưu trang … KB». Thử với bộ lưu bị nhồi đầy 10 MB: phiên mới vẫn ghi đè được.


## 14. Nhật ký thứ sáu (2026-11-23, bộ ghi đã sửa) — màn nạp mid qua được; chết giữa lúc dựng khối va chạm

```
— phiên hiện tại: … bản game-HK0KNc02.js, ghi nhật ký ĐƯỢC, bộ lưu trang 6 KB      (bộ lưu KHÔNG đầy — nhật ký cũ kẹt vì lý do khác)
11.4s nhịp: … hình 891 · texture 232                     (màn nạp mid — trước: 2.138 hình, chết ở đây) → §13 có tác dụng
19.6s DỊCH CHUYỂN → 6162,1750 · 21.9s tiên phủ 284: khung xong
25.8s nhịp … (rồi tab bị đóng; chưa có dòng «khối va chạm xong» — khối va chạm bắt đầu ở 24,9 s)
```

**Nguyên nhân:**
- `tienphu/voxel.js` rải mọi tam giác của cả phủ vào lưới 0,5 m (`raw`), rồi dựng `cells3` trong khi `raw` vẫn sống.
- iPhone chậm nên bước này kéo dài, đúng lúc tổng bộ nhớ đã sát trần. Không sửa `tienphu`.

**Sửa (`mansion3d`, iOS):**
- Chia các con của nhóm `solid` thành 6 lượt, cân theo số tam giác. Mỗi lượt là một lớp voxel riêng (`vox:h:i`), nghỉ 0,5 s giữa lượt. `dispose` gỡ đủ các lớp.

**Đo** (giả lập iPhone, nhảy tới 6162,1750):
- Suốt 6 lượt, bộ nhớ trang đi phẳng quanh 1.230 MB.
- Va chạm: 42.333 / 68.121 ô chặn (iPhone, chia lượt) so với 42.374 (máy bàn, một lượt, có thêm phủ 283 gần đó).

**Chưa đạt:**
- Đỉnh lúc dựng khung tiên phủ (+175–190 MB, mã `tienphu`) vẫn còn.
- Bộ lưu trang chỉ 6 KB, nên giả thuyết «bộ lưu đầy» cho nhật ký 10:58 bị kẹt là **sai**. Nhiều khả năng trước đó người chơi dán lại nội dung cũ, hoặc phiên giữa chưa kịp ghi. Bảng mới có dòng «phiên hiện tại», nên từ giờ phân biệt được.
- Chưa thử trên iPhone thật.
- Deploy §14: Worker 406f990b-ff1d-4b88-a778-a0883b6b9028 (game-CgVYMnl5.js), build từ 0bcfb400. Giả lập iPhone vào game mức mid không lỗi. Chưa push.


## 15. Nhật ký tự gửi về máy chủ (2026-11-23)

Người chơi: «tự gửi log về server, copy mệt». Lần mở đầu tiên sau một lần sập (trừ khi tab bị đóng lúc đang ở nền), `src/game/crashlog.js` POST nhật ký lần trước lên `/api/crashlog`. Worker (`worker/crashlog.js`) kiểm dạng, ≤ 24 KB, 20 lần / giờ / IP, cùng nguồn; lưu `ADMIN_KV` khoá `crash:<ISO>:<ngẫu nhiên>`, hạn 30 ngày, không lưu IP. Bảng hiện «✓ Đã tự gửi về máy chủ — không cần sao chép».

Đọc: `npx wrangler kv key list --binding ADMIN_KV --prefix crash: --remote`, rồi `npx wrangler kv key get --binding ADMIN_KV "<khoá>" --remote`.

Kiểm: hàm worker (hợp lệ 200, sai dạng 400, quá cỡ 413, GET 405, khác nguồn 403, lần 21 / giờ 429); game (Playwright chặn lời gọi: gửi đúng nhật ký, bảng báo đã gửi, mở lại không gửi trùng).
- Deploy §15: Worker a53fd3c6-1952-4651-8494-68d3b08ffa5e, build từ c4d85d9d. Gửi thử lên bản thật → đọc lại từ KV được, đã xoá bản thử. Đọc: `node scripts/crash-logs.mjs`. Chưa push.

## 16. Nhật ký đầu tiên tự gửi về máy chủ (2026-11-23, `node scripts/crash-logs.mjs`)

- Dịch chuyển (26,6 s) **không chết**; sau đó 25 s chạy đều 60 khung/giây (1.773 hình).
- Tới gần tiên phủ 286 `thien_huyen` (5526, 850): dựng phủ ở 51,6 s, «khung xong» ở 52,9 s, rồi tab bị đóng **ngay trong giây đó**.
- Giả lập: job `tienphu` sinh khoảng 200 MB rác trong khoảng 1 s.

**Sửa (iOS, `mansion3d`):**
- Job dựng tiên phủ chạy 3 ms, cách một khung, để bộ dọn rác của Safari kịp chạy giữa chừng.
- Nghỉ 1,5 s sau khi xong khung rồi mới làm nóng và gắn cảnh.
- Nhật ký tiên phủ ghi luôn luôn (trước chỉ trong 40 s sau dịch chuyển), thêm dòng «làm nóng» / «vào cảnh».

**Giả lập** (tới 5526,1200): các bước tách rời nhau; heap cao nhất 760 MB (trước 840); đỉnh trang khoảng 1.386 MB.

**Chưa đạt:** phần nặng thật là job dựng trong `src/game/tienphu/` (phiên khác) — chưa tối ưu.
- Deploy §16: Worker ec43d57e-e414-45c7-ab7a-df7fc5bcc597 (game-DyC3r3hA.js), build từ 8291cbde. Giả lập iPhone vào game không lỗi. Chưa push.

## 17. Nhật ký thứ tám (2026-11-23 14:39, bản game-DyC3r3hA) — phủ dựng trọn rồi chết «im lặng»; bỏ bản gộp vỏ sảnh

- Dịch chuyển tới 6134,1142 → tiên phủ 285 `thien_bien` dựng **trọn**: khung xong, làm nóng, vào cảnh, cả 6 lượt khối va chạm (29,4 s).
- Sau đó 60 khung/giây đều tới 38,6 s rồi tab chết trước nhịp 39,6 s — **không một dòng nhật ký**: người chơi đang đi trong phủ,
  mà vào sảnh / lên lầu / nạp đồ sảnh đều chưa ghi. Bản sửa §16 (dựng chậm) đã qua được bước dựng.

**Đo** (`scripts/tien-walk.mjs`: giả lập iPhone, vào phủ rồi vào từng sảnh, đo tiến trình trang + tiến trình GPU; `scripts/leak-probe.mjs`):
- Cảnh trong phủ chiếm sẵn ~420 MB texture + ~326 MB lưới trên GPU, heap JS 650–750 MB → sát trần ~1,5 GB của tab Safari; vài chục MB
  thêm là đủ chết. Không có một cú vọt đơn lẻ lớn.
- Vào sảnh lần đầu: +17 texture (~+28 MB, đồ nội thất GLB nạp lười, có bonsai 1024²) + ~8 MB lưới. Sảnh sau gần như không tăng.
- Tiến trình trang Chrome tăng ~3 MB/s khi đứng yên dù heap JS đứng yên; vá đếm cấp phát (mảng ≥ 64 KB, canvas, ImageBitmap) không thấy
  gì → nhiều khả năng bộ đệm lệnh của Chrome, không phải mã game. Không kết luận là rò rỉ.
- Kiến trúc «hai bản» của tiên phủ: `hallsWhole` = bản sao GỘP của mọi vỏ sảnh (21,3 MB / 31 lưới phủ 285) song song với 8 vỏ sảnh rời
  (21 MB / 123 lưới). Gộp 21 MB nằm ngay trong job dựng (góp vào cú vọt rác «khung xong»), và lần đầu vào sảnh cả 8 vỏ rời mới lên GPU.

**Sửa** (0b1637c1, được người dùng cho phép sửa `src/game/tienphu/`):
- `tienphu/estate3d.js`: iOS không dựng `hallsWhole`; vỏ sảnh rời luôn hiện (vật liệu riêng ở độ mờ 1 = `transparent false`,
  `depthWrite true`, y hệt bản gộp) — không đổi hình. Đổi lại: lệnh vẽ toàn phủ ~271 (vỏ rời vẫn cắt theo tầm nhìn).
- `mansion3d.js`: nhật ký (luôn ghi) vào / ra sảnh, đổi tầng lầu, «nạp đồ tpHallN: n món». `crashlog.js`: mỗi nhịp kèm `@x,z`.
- Vòng kiểm tự động: tác vụ định kỳ `ios-crash-loop` mỗi 15 phút chạy `node scripts/crash-logs.mjs --new` (chỉ bản chưa đọc,
  nhớ ở `scripts/tmp/crash-seen.json`); có nhật ký mới thì chẩn đoán → sửa → đo → deploy → ghi mục mới ở đây.

| Phủ 285, giả lập iPhone | Trước | Sau |
|---|---|---|
| Heap JS đỉnh lúc dựng | 750 MB | **654 MB** |
| Lưới trên GPU (đếm theo count) | 339 MB | **318 MB** |
| Đỉnh trang + GPU (Chrome) | 2.967 MB | **2.879 MB** |
| Ảnh ngoài cổng phủ | — | trùng khớp (`h-truoc` / `h-sau`) |

**Chưa đạt:**
- Chưa thử trên iPhone thật. Nền bộ nhớ trong phủ vẫn sát trần.
- Ảnh trong sảnh hai bản đều tối (camera sát vách bình phong) — chưa có ảnh so trong sảnh rõ ràng.
- Đồ nội thất nạp lười vẫn +~28 MB khi vào sảnh đầu.

**Goal tiếp theo — đổi phương pháp (lần chê thứ 5+ cùng vấn đề):** hạ NỀN bộ nhớ GPU mà không giảm hình bằng **texture nén GPU**
(KTX2 / Basis UASTC → ASTC trên iPhone, three `KTX2Loader`): RGBA8 32 bit/điểm → ASTC 4×4 8 bit/điểm = ~4× ít bộ nhớ texture
(~420 MB → ~110 MB trong phủ), chất lượng gần như không đổi. Tiêu chí: texture trong phủ 285 ≤ 150 MB (gpu-estimate), ảnh trước/sau
không khác bằng mắt, không lỗi trên Safari. Bước kế: kiểm kho GLB (số texture / cỡ), thử `gltf-transform uastc` trên 3 model nặng
nhất, nạp KTX2Loader trong `assets.js`, đo.

- Deploy §17: Worker 5e673b46-f2be-4cf6-b089-18f8a9c6dbfd (game-O_rnkaFz.js), build từ 0b1637c1. Kiểm khói giả lập iPhone: 0 lỗi trang. Chưa push.

## 18. Nhật ký thứ chín (2026-11-23 19:34, bản game-O_rnkaFz, vòng kiểm tự động) — qua phủ 285, chết ở phủ thứ hai; texture GPU rò qua bộ nhớ đệm tienphu

- Bản §17 có tác dụng: phủ 285 dựng trọn, chạy 60 khung/giây 11 s (29–40 s), không chết trong phủ.
- 41,4 s nhảy sang 4918,1142 (phủ 287 `thien_u`): dựng, làm nóng, vào cảnh, rồi tab chết ở «khối va chạm lượt 3/6» (48 s).
- Dấu hiệu trong nhật ký: **số texture không giảm khi rời phủ 285** (266 trước phủ → 310 trong phủ → 314 lúc rời → 345 ở phủ 287),
  trong khi số hình giảm (1.425 → 1.175). Phủ cũ để lại texture trên GPU, phủ mới chồng thêm → vượt trần.

**Đo** (`scripts/tmp/two-phu.mjs`: giả lập iPhone, 285 → 287 → về Sơn Môn, so texture GPU `renderer.info` với texture cảnh còn dùng; theo dõi
sự kiện `dispose` của từng texture/hình thấy trong phủ 285):
- Về Sơn Môn: GPU còn 345 texture, cảnh chỉ dùng 275 → ~70 texture mồ côi.
- Mồ côi đều thuộc `est:285`: texture canvas của vỏ sảnh / lầu / đình / cổng / nền (`tienphu/mats.js`, bộ nhớ đệm theo phong cách),
  và `bigtrees` (`tienphu/bigtrees.js` TPL: 4 ảnh 1024², 3 impostor 1536×512, 9 hình).
- Nguyên nhân: `mansion3d.dispose` chỉ gỡ hình riêng của phủ; texture nằm trong bộ nhớ đệm mô-đun nên không ai gọi `texture.dispose()`.
  Mỗi phủ có phong cách khác cộng thêm một bộ.

**Sửa** (ccd53357, `mansion3d.js`, iOS): `freeTienGpu` — gỡ tiên phủ thì quét cảnh còn lại, `dispose()` mọi texture / hình của phủ mà cảnh
không dùng. Bộ nhớ đệm vẫn giữ đối tượng → quay lại phủ, three tự đẩy lên GPU lại: không đổi hình, không giảm cỡ texture. Ghi nhật ký
«gỡ phủ: giải phóng n texture, m hình».

| Giả lập iPhone (cùng script) | Trước (c825a41c) | Sau (ccd53357) |
|---|---|---|
| Texture GPU ở phủ 287 | 319 | **279** |
| Texture GPU về Sơn Môn (cảnh dùng 275) | 345 | **274** |
| Tiến trình GPU ở phủ 287 | 1.592 MB | **1.523 MB** (−69) |
| Tiến trình GPU về Sơn Môn | 1.798 MB | **1.636 MB** (−162) |

- Deploy §18: Worker dc652f54-b5e8-4d4a-bb04-3c59a47f1848 (game-DIGF6H1a.js), build từ ccd53357. Kiểm khói giả lập iPhone: 0 lỗi trang. Chưa push.

**Chưa đạt:**
- Chưa thử trên iPhone thật.
- Bộ nhớ đệm CPU (canvas, `ImageBitmap` 1024², GLTF thô trong `bigtrees.js` RAW) vẫn giữ — trên iPhone cũng tính vào trần tab. Chưa
  đuổi khỏi bộ nhớ đệm vì phải sửa `tienphu` sâu hơn.
- Lượt khối va chạm vẫn có khung dài 0,5–1,2 s (lượt 2–3) — nhịp chết lần này rơi đúng chỗ đó.
- Goal §17 (texture nén KTX2) vẫn mở.

**Goal tiếp theo:** (1) đuổi bộ nhớ đệm `mats.js` / `bigtrees.js` theo phủ khi gỡ (tiêu chí: heap JS về Sơn Môn sau 2 phủ ≤ mức lúc vào
game + 50 MB); (2) chia nhỏ lượt khối va chạm để không khung nào > 300 ms; (3) KTX2 như §17.

## 19. Texture nén GPU (KTX2 / Basis UASTC → ASTC trên iPhone) — goal §17

**Kiểm kê (2026-11-24, `scripts/tex-inventory.mjs`, giả lập iPhone, bản a18764f3, phủ 285):** 296 texture vật liệu đang dùng, ~255 MB
GPU (RGBA8 + mip 1,33): canvas thủ tục 116 MB · `ImageBitmap` GLB 100 MB · ảnh `img` (khối ảnh nhái impostor cây 1536×512) 25 MB ·
DataTexture 13 MB. Sơn Môn lúc vào game: 272 texture, ~282 MB (citydress 119 MB). Nặng nhất: cây cổ thụ `lib_tp_*.near` (mỗi loài
màu + pháp tuyến + nhám 1024², bộ nạp riêng `bigtrees.js` KHÔNG qua trần phụ 512 của `assets.js`) — 52 MB trong phủ.
Canvas rải ở hàng chục hàm (`render3d`, mỗi hàm 1–17 MB), sinh lúc chạy theo tuỳ biến người chơi → không nén trước được bằng công cụ.

**Học từ nguồn:** three.js `KTX2Loader` (r170) chọn định dạng đích theo GPU: iPhone (Apple GPU) → ASTC 4×4 = 8 bit/điểm ảnh (¼ RGBA8),
máy bàn ANGLE/D3D → BC7 (cũng 8 bit). UASTC chuyển sang ASTC gần như không mất (KTX-Software: mức 2 ≈ 47,5 dB PSNR — mắt không phân
biệt); ETC1S nhỏ file hơn nhưng có khối/dải màu ở pháp tuyến → KHÔNG dùng (người chơi đòi đồ hoạ tối đa). Texture nén không cần giải mã
JPEG/PNG trên CPU, lên GPU thẳng (nhanh hơn, không có bản ảnh giải mã trên CPU).

**Quy tắc (số đo):**
- Bản riêng cho iPhone `<id>.k2.glb` cạnh bản gốc; máy khác giữ nguyên tệp cũ (không đổi gì trên máy bàn / Android).
- Độ phân giải = ĐÚNG mức iPhone đang hiện: màu (baseColor, emissive) ≤ 1024, phụ (pháp tuyến, nhám/kim loại, AO) ≤ 512 — cạnh bội 4.
  Không hạ thêm điểm ảnh nào so với bản đang chạy trên iPhone.
  **Sửa khi làm:** cây cổ thụ `lib_tp_*` giữ phụ ≤ 1024 — bộ nạp riêng `bigtrees.js` chỉ chịu trần 1024 (`capBitmaps`), hạ 512 là giảm hình.
  Ảnh xa cây `*.imp.png` 1536×512 giữ nguyên cỡ (ImageLoader không bị trần) → `*.imp.ktx2`, lật dọc lúc đóng gói.
- UASTC mức 2, zstd 18, mipmap lanczos4; sRGB cho màu, tuyến tính cho phụ (gltf-transform tự gán).
- Chỉ chuyển GLB có texture mà iPhone thật sự tải ở Sơn Môn + phủ (danh sách lấy từ yêu cầu mạng của lần đo); bản `.hd` không chuyển.
- Thiếu `.k2` → nạp bản gốc như cũ (an toàn). Bộ giải mã `basis_transcoder` (three) đặt ở `public/basis/`.

**Ngân sách / tiêu chí đo được:**
- Texture GLB trong phủ 285 (bitmap + img): 125 MB → ≤ 35 MB (ước lượng theo khối nén 8 bit/điểm ảnh + mip).
- Tổng texture trong phủ 285: 255 → ≤ 170 MB (goal §17 ≤ 150 MB không đạt được chỉ bằng KTX2 vì 116 MB là canvas lúc chạy — xem goal).
- Bộ nhớ tiến trình GPU giả lập trong phủ giảm ≥ 60 MB so với a18764f3 (`scripts/tien-walk.mjs`).
- Tải mạng: ghi tổng MB tệp `.k2` so với tệp gốc (UASTC lớn hơn JPEG — chấp nhận, đổi lấy bộ nhớ).

**Kiểm bằng mắt:** ảnh cùng góc ở cổng phủ 285 và cạnh cây cổ thụ, bản trước / bản sau — không thấy khối nén, không sai màu (sRGB),
pháp tuyến không đảo; 0 lỗi trang, 0 cảnh báo `KTX2Loader`.

> Ghi chú: commit 46bcf3e6 (vòng kiểm tự động, «§19 job khối va chạm») gom nhầm đoạn §19 KTX2 đang viết dở ở trên; phần khối va chạm
> của vòng kiểm (bản sửa bdcd4073, deploy d22bd5f2: khung dài nhất giả lập 1.300 → 117 ms) chưa có mục riêng trong tệp này.

**Đã làm (§19):** `scripts/ktx2-pack.mjs` (sharp giải mã WebP/PNG/JPEG → thu theo trần → toktx UASTC mức 2 + zstd 18 + mip lanczos4,
giữ nén meshopt; `--imp` cho ảnh xa) · `assets.js`: `enableKtx2(renderer)` (một worker), `modelUrl` trả `<id>.k2.glb` khi bật và có tệp,
`shrink`/`freeCpu` bỏ qua texture nén (giữ dữ liệu nén để nạp lại đúng sau `freeTienGpu` dispose — ảnh thường bị nhả thì nạp lại ra đen)
· `bigtrees.js`: gắn KTX2Loader trước parse, ảnh xa nạp `.imp.ktx2` (điểm ảnh trong suốt lúc chờ, lỗi → PNG) · `render3d.js`: 1 lời gọi
trong nhánh iOS · `public/basis/` (bộ giải mã three r170). RDO thử λ 0,5/1/2: tệp chỉ nhỏ 2–8 % mà PSNR tụt → không dùng.
Đóng gói 67 GLB (danh sách yêu cầu mạng Sơn Môn + phủ 285 + 8 sảnh, cộng 22 bản `near` cây) + 21 ảnh xa.

| Đo (giả lập iPhone, cùng máy) | trước (HEAD a18764f3) | sau |
|---|---|---|
| Texture GPU ước lượng — Sơn Môn | 282 MB | **189 MB** |
| — trong phủ 285 | 255 MB | **188 MB** |
| — cây cổ thụ trong phủ / đồ phủ `est:285` | 52 / 60 MB | **13 / 21 MB** |
| — texture GLB trong phủ (bitmap + img + nén) | 125 MB | **61 MB** (nén 44 + GLB chưa chuyển 17) |
| Ảnh texture giữ trên CPU (bitmap/img + dữ liệu nén) | 105 MB | **67 MB** |
| Tiến trình GPU lúc vào game / trong phủ (`tien-walk`) | 1.470 / ~1.590 MB | **1.250 / ~1.340 MB** |
| Đỉnh trang + GPU (`tien-walk`, 3 sảnh) | 2.948 MB | **2.833 MB** |
| Tệp tải: 67 GLB / 21 ảnh xa | 36,3 / 10,7 MB | 100,5 / 5,9 MB |

Ảnh so sánh (cổng phủ, cạnh cây liễu, cách 120 m thấy ảnh xa): trùng khớp — không khối nén, không sai màu, ảnh xa đúng chiều.
Console: 0 lỗi KTX2 (2 lỗi 500/WebSocket có ở cả hai bản — bản xem thử không có máy chủ).

- Deploy §19: Worker e655c911-3186-4bff-864c-5d33fe1bf82d (game-BXWLHR0A.js), build từ 1a709fce (gồm cả bdcd4073 của vòng kiểm). Kiểm khói
  giả lập iPhone trên bản chính: tải 38 `.k2.glb` + 8 `.imp.ktx2` + bộ giải mã, 0 lỗi trang, 0 cảnh báo KTX2 (còn cảnh báo «DataTexture 2560×2560»
  có từ trước — `terrain-mesh.js` ROAD_RES vượt trần 1024 của iOS). Chưa push.

**Chưa đạt:** tiêu chí «texture GLB trong phủ ≤ 35 MB» (61 MB — còn 17 MB GLB chưa chuyển; cây giữ phụ 1024) và «tổng ≤ 170 MB» (188 MB —
canvas lúc chạy 113–116 MB không nén được bằng đóng gói). Tiến trình trang giả lập cao hơn ~150 MB ở lần đo `tien-walk` (worker giải mã +
lệch thời điểm lấy mẫu; đo lặp bằng `tex-inventory` heap chỉ +28 MB) — chưa tách được phần worker. Chưa thử trên iPhone thật.
Tệp tải về lớn gấp ~2,8 lần cho GLB đã chuyển.

**Goal tiếp theo:** (1) chuyển nốt GLB iPhone tải ở các vùng khác (danh sách từ nhật ký máy thật / vòng giả lập đi các trạm) — tiêu chí:
0 texture `bitmap` GLB trong cảnh ở Sơn Môn + phủ; (2) canvas thủ tục lớn (1024² ở `landmarks`, nhóm không tên ~42 MB): vẽ một lần lúc
build → `.ktx2` khi không phụ thuộc tuỳ biến người chơi — tiêu chí tổng texture phủ ≤ 150 MB; (3) đo heap riêng worker KTX2, đóng worker khi
rảnh 30 s nếu > 20 MB.


## 20. Nhật ký thứ mười (2026-11-24 04:53, bản game-BXWLHR0A, vòng kiểm tự động) — qua 2 phủ, chết ở phủ thứ ba; bộ nhớ đệm CPU theo phong cách

- iPhone OS 18.7, mức mid, tỉ lệ điểm ảnh 1. Bản KTX2 §19 đang chạy. Dịch chuyển → phủ 290 `thien_viem` (dựng trọn, 6 lượt khối va chạm,
  60 khung/giây) → phủ 287 `thien_u` (dựng trọn) → phủ 291 `thien_duong`: chết ngay sau «tiên phủ 291: vào cảnh» (80,5 s), không dòng lỗi.
- Bản §18 có tác dụng: texture GPU về ~280 sau mỗi lần gỡ phủ («giải phóng 48 / 31 texture»), không còn chồng. Lần chết thứ ba rơi vào
  bộ nhớ CPU (goal §18-1 còn mở): mỗi phủ khác phong cách để lại một bộ bộ nhớ đệm mô-đun.

**Đo** (`scripts/tmp/three-phu.mjs`: giả lập iPhone, đúng hành trình nhật ký, ép GC trước mỗi lần đo; `scripts/tmp/heap-snap2.mjs` +
`heap-own3.py`: ảnh heap lúc vào game và sau 3 phủ + về Sơn Môn, quy ArrayBuffer về biến bao đóng):
- Heap JS 585 → 746 (290) → 760 (287) → **966 MB (291)**; về Sơn Môn vẫn **844 MB**. Tiến trình trang ở phủ 291: 1.573 MB.
- ArrayBuffer giữ thêm sau 3 phủ (411 → 669 MB): `ARCH_CACHE` (`tienphu/estate3d.js`, công trình kiến trúc dựng một lần mỗi phiên) **127 MB**;
  `parser.cache` của GLTFLoader **+105 MB**, do `RAW` trong `tienphu/bigtrees.js` giữ trọn GLTF thô (thân GLB + bufferView) của mọi model cây
  (`assets.js` đã bỏ `parser`, bộ nạp riêng của cây thì không); `TPL` khuôn cây **31 MB**.
- `archParts` thường bị `mergeAll` gộp → hình học trong `ARCH_CACHE` không nằm trong cảnh; `flatten` đã nhân bản hình học cây → GLTF thô hết
  việc ngay khi khuôn dựng xong.

**Sửa** (c9fecee9; được phép sửa `tienphu/*`):
- `tienphu/estate3d.js`: `evictArchCache(live)`: bỏ công trình mà cảnh không dùng.
- `tienphu/bigtrees.js`: iOS: dựng khuôn xong thì xoá GLTF thô khỏi `RAW`; `evictBigTrees(live)`: bỏ khuôn cây (hình, texture không dùng) mà
  cảnh không dùng (kể cả cây biệt phủ thành phố `estate-dress.js`: kiểm theo tập «đang dùng»).
- `mansion3d.js` `freeTienGpu` (chỉ iOS): gọi hai hàm trên; nhật ký «gỡ phủ: … đuổi n công trình, m khuôn cây».
- Không đổi hình, không giảm cỡ texture: quay lại phủ thì dựng lại từ cùng đặc tả / model (tốn CPU một lần, nạp lại từ bộ đệm HTTP).

| Giả lập iPhone, Sơn Môn → 290 → 287 → 291 → Sơn Môn | trước (14b8ae3d) | sau (c9fecee9) |
|---|---|---|
| Heap JS: vào game / 290 / 287 / **291** / về Sơn Môn | 585 / 746 / 760 / **966** / 844 MB | 521 / 767 / 646 / **761** / 514 MB |
| Tiến trình trang ở phủ 291 | 1.573 MB | **1.329 MB** (−244) |
| Tiến trình trang về Sơn Môn | 1.477 MB | **1.110 MB** |
| Tiến trình GPU (dao động ±60 MB giữa các lần) | 1.263–1.403 MB | 1.302–1.463 MB |
| Texture GPU ở phủ 291 | 284 | 279 |

Kiểm hình (`scripts/tmp/revisit-phu.mjs`): phủ 290 lần đầu và lần hai (sau khi bị đuổi 16 công trình + 12 khuôn cây rồi dựng lại) cùng góc:
trùng khớp, chỉ khác tư thế nhân vật; 0 lỗi trang.

- Deploy §20: Worker 64ef372d-6eef-4c67-8c20-07e5926e3ff1 (game-UQHtPH28.js), build từ c9fecee9 trong worktree sạch. Kiểm khói giả lập iPhone
  trên bản chính (`scripts/tmp/smoke-ios.mjs`): 0 lỗi trang. Chưa push.

**Chưa đạt / chưa làm:**
- Chưa thử trên iPhone thật — chờ nhật ký kế tiếp.
- Tiến trình GPU giả lập không giảm (bản sửa nhắm CPU); số GPU dao động lớn giữa các lần chạy, chưa đo lặp đủ để kết luận.
- Bộ nhớ đệm khác chưa đuổi: `tienphu/mats.js` (canvas theo phong cách), `oldtree.js` TPL/MATS, `flora.js` GEO, `plan.js` CACHE — trong ảnh heap
  không thấy tăng lớn (< 15 MB mỗi mục), để sau.
- Ảnh so trong phủ chụp sát vách cổng, sương nhạt — đủ để thấy trùng khớp, chưa phải ảnh đẹp có công trình chính trong khung.

**Goal tiếp theo:** đi liên tiếp 5 phủ khác phong cách không chết trên iPhone thật; tiêu chí giả lập: heap ở phủ thứ N ≤ heap phủ thứ nhất + 30 MB với
N = 2…5, heap về Sơn Môn ≤ lúc vào game + 30 MB. Bước kế: mở rộng `three-phu.mjs` thành 5 phủ (thêm 285, 289), đo; mục nào còn tăng thì đuổi
tương tự.

**Kiểm độc lập §20 (phiên «iOS Safari sập», `scripts/tien-seq.mjs`, bản dev không nén tên từ 0cade0af):** giả lập iPhone đi liền 5 phủ khác phong
cách (290 → 287 → 291 → 285 → 284) rồi về Sơn Môn, ép GC mỗi chặng; đếm byte GPU THẬT bằng móc WebGL2 (bufferData / texStorage / delete),
không dựa vào bộ nhớ tiến trình GPU của Chrome (bộ cấp phát giữ vùng đã giải phóng — tiến trình GPU +200 MB trong khi WebGL không giữ thêm).

| | vào game | phủ 1 → 5 | về Sơn Môn |
|---|---|---|---|
| Heap JS | 522 | 756 / 605 / 749 / 649 / 675 | 579 MB |
| Bộ đệm hình GPU (WebGL) | 124 | 137 / 146 / 149 / 147 / 144 | 168 MB |
| Texture GPU (WebGL) | 233 | 236 / 240 / 231 / 224 / 228 | 258 MB |
| Mảng BufferAttribute trên CPU (queryObjects) | 293 | 424 / 320 / 441 / 360 / 391 | 293 MB |

→ Không còn tích luỹ theo số phủ (đạt tiêu chí goal §20 «phủ thứ N ≤ phủ thứ nhất + 30 MB» trên heap). Bản trước c9fecee9 cùng hành trình 3 phủ:
mảng BufferAttribute về Sơn Môn 297 → 476 MB, heap 560 → 902 MB. Còn mở: về Sơn Môn GPU +44 MB đệm / +25 MB texture, heap +57 MB so với lúc vào
game (có thể là LOD quanh Sơn Môn nạp thêm — chưa tách); 274 canvas còn sống (+129, +29 MB điểm ảnh) do `mats.js` giữ theo phong cách.

## 21. Nhật ký thứ mười một (2026-11-24 06:26, bản game-8l2Nz7l8, vòng kiểm tự động) — không dịch chuyển, chết khi đi bộ ở Sơn Môn

- iPhone OS 18.7 (Safari 26.6.1), mức mid, tỉ lệ điểm ảnh 1. Bản đang chạy là Worker f2cea908 (06:15, phiên khác deploy từ cây làm việc
  có nhiều thay đổi chưa commit; đã gồm sửa §18–§20 — chuỗi «đuổi … công trình» có trong chunk render3d). Điểm xuất phát mới @3,43.
- Không dịch chuyển, không vào phủ. Đi bộ 3 phút quanh Sơn Môn (30–60 khung/5 s nhịp ~30–60 khung/giây), chết lúc 225 s khi tới @31,36:
  hình 1123 → 1180, texture 311 → 331 trong 5 s cuối, không dòng lỗi → lại là tràn bộ nhớ, lần này do NẠP THÊM khi đi, không phải phủ.
- Hai nhật ký cũ hơn (03:43 game-DIGF6H1a, 04:53 game-BXWLHR0A) là bản cũ — đã xử lý ở §18 / §20, chỉ ghi nhận.

**Đo** (`scripts/sonmon-walk.mjs`: bản dev dựng từ cây làm việc hiện tại — giống bản đang chạy hơn HEAD — ra thư mục tạm, giả lập iPhone,
`walkTo` đúng chuỗi điểm trong nhật ký, đếm byte GPU thật bằng móc WebGL2 như `tien-seq.mjs`): đoạn (11,16) → (31,36) → (45,50) texture GPU
333 → 375 → 382 MB, tiến trình GPU +120 MB; đi tiếp (60,70) 425 MB. So cảnh (`scripts/tmp/sonmon-diff.mjs`): nạp thêm bq_library_pagoda,
lib_blossom, bq_inn.bk, nhà phố mid… — đều **chưa có bản `.k2`** (§19 chỉ đóng gói đồ Sơn Môn lúc vào + phủ 285). Quét yêu cầu mạng cả
vùng quanh Sơn Môn: 111 GLB chưa `.k2`, 30 có texture (~280 MB RGBA ước lượng trước trần).

**Sửa** (d89a2c54): `scripts/ktx2-pack.mjs` cho 30 GLB đó (UASTC mức 2, cùng trần iPhone đang hiện: màu ≤ 1024, phụ ≤ 512 — không hạ điểm ảnh).
**Lệch quy tắc §19 (sửa quy tắc, có lý do):** §19 ghi «bản .hd không chuyển», nhưng giả lập mid trên iPhone CÓ tải `master.hd`, `npc_merchant.hd`,
`npc_villager.hd`, `hero_m.hd` → chuyển luôn (UASTC ≈ không mất, cùng cỡ). Commit chỉ gồm 18 `.k2` có GLB gốc đã commit; 12 `.k2` còn lại
(`estate-fixtures`, `estate-furnishings`, `street-aaa`, `cq_prep`, `cq_kitchen`, `lib_lib_tree_*`) có GLB gốc là tệp CHƯA commit của phiên khác
→ để chưa theo dõi trong `public/models/` (bản dựng từ cây làm việc vẫn nhặt được).

| Giả lập iPhone, cùng đường (WebGL2 thật) | trước | sau |
|---|---|---|
| Texture GPU lúc vào game | 312 MB | **246 MB** |
| Texture GPU ở (11,16) → (45,50) | 333 → 382 MB | **245 → 263 MB** |
| Texture GPU ở (60,70) | 425 MB | **296 MB** |
| Đỉnh GL (đệm + texture) | 611 MB | **488 MB** |
| Tiến trình GPU ở (45,50) | 1.564 MB | **1.431 MB** |
| Heap JS sau dọn rác (đi bộ) | 550–586 MB | 580–630 MB (+30: dữ liệu nén giữ để nạp lại) |
| Khung/giây giả lập ở (45,50), 2 lần | 10 / 11,7 | 15,9 / 14,2 |
| Tệp tải 30 GLB | 19,4 MB | 41,4 MB |

Ảnh so (`scripts/tmp/sm-{truoc,sau}-{1,2,3}.png`, «trước» = trả GLB gốc cho các URL `.k2`): cây hoa đào, nhà, lầu trùng khớp; 0 lỗi KTX2
(chỉ lỗi 500 / WebSocket do bản xem thử không có máy chủ, có ở cả hai). Hộp «máy đang chậm» hiện ngẫu nhiên ở cả hai bản (giả lập không GPU thật).

- **Không deploy** (lệch bước 6 của vòng kiểm, có chủ đích): bản đang chạy f2cea908 dựng từ cây làm việc của phiên khác (hàng nghìn dòng chưa
  commit: điểm xuất phát mới, saga…). Deploy từ worktree sạch tại d89a2c54 sẽ GỠ các tính năng đó khỏi bản chính. Các tệp `.k2` đã nằm trong
  `public/models/` của cây chính → lần deploy kế tiếp của integrator (dựng từ cây chính) tự có. Chưa push.

**Chưa đạt / chưa làm:**
- Chưa thử trên iPhone thật; chưa deploy (chờ integrator).
- Còn 81 GLB đã tải ở Sơn Môn chưa `.k2` nhưng không có texture (vc / far / lod) — không cần. Vùng khác (thành phố, trạm) chưa quét.
- Đi xa hơn (60,70) texture vẫn tăng (+33 MB / 15 m) — LOD nạp thêm khi đi mà không nhả phía sau; chưa đo phần nhả.
- Heap +30 MB do giữ dữ liệu nén để nạp lại sau `freeTienGpu`.

**Goal tiếp theo:** đi bộ liên tục 10 phút ở Sơn Môn + phố không chết trên iPhone; tiêu chí giả lập: texture GPU (WebGL2) ≤ 300 MB và không
tăng quá +30 MB khi quay lại điểm cũ. Bước kế: chạy `sonmon-walk.mjs` vòng dài (đi xa rồi quay về), xem LOD có nhả không; quét yêu cầu mạng các
trạm/phố, đóng gói `.k2` nốt.

## 22. Nhật ký thứ mười hai (2026-11-24 07:24, bản game-8l2Nz7l8, vòng kiểm tự động) — chỉ ghi nhận, bản cũ

- iPhone OS 18.7 (Safari 27.0.1), mức mid, tỉ lệ điểm ảnh 1. Bản `game-8l2Nz7l8` = Worker 06:15 — **chưa có** các `.k2` của §21.
  Bản đang chạy lúc vòng kiểm này đọc là `game-DlewRpHv` (integrator deploy 155b542d lúc 07:31 từ cây chính), đã phục vụ
  `bq_library_pagoda.k2.glb` / `bq_inn.bk.k2.glb` (HTTP 200) → sửa §21 đã lên bản chính. Không sửa lại.
- Hành trình: vào @14,-397 → 14 s DỊCH CHUYỂN tới 0,-8 (nạp vùng 12/56/86/51/13/14, biên dịch ×32 shader, khung dài nhất 601 ms) →
  đứng/đi quanh (0,-8) → (-5,13) → (0,-1), hình 1031 → 1186, texture (số đối tượng) 302 ổn định; 34 s nhịp tụt ~44 → ~20 khung/giây
  (texture 302 → 286, «dọn mô hình: 7 GLB» lúc 38 s). 86 s ẩn trang (chuyển app), 185 s hiện lại (khung treo 99 s — chỉ là thời gian ẩn),
  chạy tiếp ~20 khung/giây đứng yên @0,-1, nhật ký dừng ở 224 s không có `pagehide`, không MẤT NGỮ CẢNH, không lỗi kịch bản.
- Nhận định: chết im lặng khi đứng yên sau khi quay lại từ nền, số texture không tăng → khớp kiểu bị iOS đuổi trang vì tổng bộ nhớ
  (Safari thu bộ nhớ khi ẩn rồi trang dựng lại đệm GPU khi hiện). Cùng gốc «texture RGBA không nén» đã giảm ở §19/§21
  (texture GPU lúc vào 312 → 246 MB trên giả lập). Không đo lại vì bản cũ; đo trên bản mới là việc của nhật ký kế tiếp.

**Chưa đạt / chưa làm:**
- Chưa có nhật ký nào từ bản `game-DlewRpHv` (có `.k2`) để xác nhận §21 trên iPhone thật.
- Kịch bản «ẩn trang → hiện lại» chưa có script đo riêng (giả lập không tái hiện được việc iOS thu bộ nhớ khi ẩn).
- Điểm dịch chuyển (0,-8) chưa quét `.k2` riêng (§21 chỉ quét quanh Sơn Môn @3,43).

**Goal tiếp theo:** nhật ký sập kế tiếp từ `game-DlewRpHv` trở về sau — nếu vẫn chết im lặng khi đứng yên sau ẩn/hiện, thêm vào crashlog
một dòng ước lượng byte texture GPU (đếm theo móc như `tien-seq.mjs`) ở mỗi nhịp, và quét `.k2` quanh (0,-8).

## 23. Nhật ký thứ mười ba (2026-11-24 07:56, bản game-DlewRpHv, vòng kiểm tự động) — qua 285 → 287, chết ở phủ 291 lần thứ hai

- iPhone OS 18.7 (Safari 27.0.1). Bản đang chạy (integrator 155b542d, đã có `.k2` §21). Nhật ký giữ từ 359 s: phủ 285 dựng trọn → 375 s DỊCH CHUYỂN
  phủ 287 `thien_u` (gỡ phủ: 42 texture, 401 hình, đuổi 15 công trình, 10 khuôn cây) → 423 s phủ 291 `thien_duong` (gỡ phủ: 33 texture,
  324 hình, đuổi 14 công trình, 3 khuôn cây) → dựng trọn, 6 lượt khối va chạm, 60 khung/giây; 447 s đứng yên tụt ~38 khung/giây (hình 1624,
  texture 331 không đổi), 479 s nhật ký dừng, không dòng lỗi. Phủ 291 là nơi chết lần hai (§20 cũng chết ở 291).
- Hai lần sập đều ở 291 → kiểm «291 tự nặng» hay «tích luỹ qua phủ».

**Đo** (bản dev dựng từ cây làm việc — giống bản đang chạy — ra thư mục tạm; giả lập iPhone; `scripts/tien-seq.mjs` GL=1;
`scripts/tmp/phu-attr.mjs` mới: mảng BufferAttribute còn sống, tách trong cảnh / ngoài cảnh, «cũ» (có từ Sơn Môn) / «mới»):
- Đi đúng hành trình 285 → 287 → 291: heap 747 / 658 / **801 MB**, tiến trình trang 1.288 / 1.216 / **1.355 MB**.
- Vào THẲNG 291 từ Sơn Môn: heap 808–846 MB, trang 1.311–1.402 MB → không phải tích luỹ, phủ 291 tự nặng.
- Ở 291: mảng hình CPU 391 MB = 224 trong cảnh + 167 ngoài cảnh; ngoài cảnh có **75 MB «mới»** (515 mảng vị trí/pháp tuyến + uv) —
  là `ARCH_CACHE` (`tienphu/estate3d.js`): mọi `archParts` đều bị `mergeAll` gộp, nên bản gốc công trình không bao giờ nằm trong cảnh mà vẫn
  giữ suốt lúc ở trong phủ (§20 chỉ đuổi lúc RỜI phủ).
- Canvas còn sống tăng 175 → 211 → 233 → 258 qua 3 phủ (+21 MB điểm ảnh, `mats.js`) — đã ghi ở §20, chưa xử lý.

**Sửa** (7f13968b, chỉ `tienphu/estate3d.js`, 3 dòng): iOS: cuối `buildTienJob` gọi `evictArchCache(new Set())` — bỏ bản gốc ngay khi phủ dựng
xong. Không đổi hình: hình trong cảnh là bản đã gộp (mảng trong cảnh 224 MB trước và sau). Dựng lại phủ thì dựng công trình lại từ cùng đặc tả.

| Giả lập iPhone | trước | sau |
|---|---|---|
| Phủ 291 vào thẳng: mảng hình CPU tổng / ngoài cảnh «mới» | 391 / 75 MB | **319 / 3 MB** (2 lần) |
| Phủ 291 vào thẳng: heap | 740–846 MB | 668–688 MB |
| Hành trình 285 / 287 / 291: heap | 747 / 658 / 801 MB | **708 / 644 / 727 MB** |
| Hành trình 285 / 287 / 291: tiến trình trang | 1.288 / 1.216 / 1.355 MB | **1.246 / 1.205 / 1.290 MB** |
| Texture / đệm GPU (WebGL) ở 291 | 243 / 169 MB | 240 / 175 MB (không đổi — sửa nhắm CPU) |

Kiểm hình (`scripts/tmp/revisit-291.mjs`): phủ 291 lần 1 → 287 → 291 lần 2 (dựng lại sau khi đuổi), cùng góc: trùng khớp, chỉ khác tư thế
nhân vật; 0 lỗi trang (`scripts/tmp/rv23/`). Hộp «máy đang chậm» xuất hiện ở ảnh hai — do giả lập không GPU, đã gặp ở §21.

- **Không deploy** (lệch bước 6, cùng lý do §21): bản đang chạy dựng từ cây làm việc có thay đổi chưa commit của phiên khác (chỗ ngồi, saga…);
  deploy từ worktree sạch tại 7f13968b sẽ gỡ chúng. Sửa đã nằm trong `src/game/tienphu/estate3d.js` của cây chính → lần deploy kế của integrator
  tự có. Chưa push.

**Chưa đạt / chưa làm:**
- Chưa lên bản chính, chưa thử trên iPhone thật.
- Phủ 291 vẫn nặng hơn phủ khác (heap 727 vs 644–708 MB); 91 MB mảng ngoài cảnh «cũ» (thế giới tách ra lúc ở trong phủ) chưa tách nguồn.
- Canvas `mats.js` vẫn tích luỹ theo phong cách (+21 MB qua 3 phủ).
- Nhật ký chỉ giữ từ 359 s — không biết hành trình trước phủ 285.

**Goal tiếp theo:** sau lần deploy kế của integrator, nhật ký iPhone ở phủ 291 sống > 3 phút. Tiêu chí giả lập: heap ở 291 ≤ phủ nhẹ nhất + 50 MB;
canvas về Sơn Môn ≤ lúc vào + 10. Bước kế: tách 91 MB «cũ» ngoài cảnh khi ở trong phủ (thế giới giữ để quay về — xem có nhả được LOD xa không),
và đuổi canvas `mats.js` theo phong cách lúc gỡ phủ.

## 24. Nhật ký thứ mười bốn (2026-11-24 08:35, bản game-DlewRpHv, vòng kiểm tự động) — Anh Hoa Lý → 30 phút nền → nhảy về Sơn Môn, chết sau 2 s

- iPhone OS 18.7 (Safari 27.0.1). Bản đang chạy (chưa có sửa §23). Mở 07:56:55 — ngay sau lần sập §23.
- Hành trình: phố Mughal (phủ 14 @1363,1383) đi bộ ~90 s → 215 s xe ngựa tới Anh Hoa Lý (@−1679,−81; dựng villa 98/99 nhatban, nạp 6 vùng,
  texture 328 → 351 đối tượng) → đi quanh ~60 khung/giây, 236 s tụt ~25 khung/giây → 280 s ẩn trang, 545 s hiện chớp nhoáng, ẩn tiếp
  **~30 phút** → 2.323 s hiện lại (texture 365, hình 1.877) → 2.328 s **nhảy vị trí** −1664,−75 → 37,40 (Sơn Môn; đường `teleportTo` /
  `placeAt`, không qua `travelTo` nên không có nhãn) → nạp, biên dịch ×11 shader, texture 383 → nhật ký dừng ở 2.330 s, không dòng lỗi.
- Nhận định: lại là tràn bộ nhớ lúc nạp vùng mới khi vùng cũ chưa nhả.

**Đo** (bản dev dựng từ HEAD 093ffcca ra worktree tạm, giả lập iPhone 13 Pro, mức mid; `scripts/tmp/jump-probe.mjs` mới: byte GPU thật bằng
móc WebGL2 như `tien-seq.mjs` GL=1, `api.travel` Anh Hoa Lý ↔ Sơn Môn 3 lượt, mỗi chặng 30 s):
- Đối chứng đứng ở Sơn Môn (dịch chuyển tại chỗ ×3): GL ổn định **382 MB**.
- Sau một chuyến Anh Hoa Lý về: Sơn Môn **438–457 MB** (hai lần đo bản gốc), tức +56–75 MB không nhả dù đã qua mốc `trimModelCache` 25 s.
- `scripts/tmp/jump-orphan.mjs`: texture GL ngoài cảnh chỉ 26 MB và có từ đầu (bóng, hậu kỳ, DataTexture địa hình) → phần dư nằm ở thứ
  đã rời cảnh mà không ai dispose. `mansion3d.dispose()` chỉ gọi `freeTienGpu` cho tiên phủ; biệt thự / phủ phố (canvas `archcity/est-*`,
  KTX2) giữ texture trên GPU sau khi gỡ.

**Sửa** (fb6556a5, chỉ `mansion3d.js`, phần iOS, 10 dòng): `dispose()` iOS gọi `freeTienGpu(rec.g, rec.tien)` cho MỌI khuôn viên. Với phủ phố
chỉ dispose texture **nạp lại được** (còn `image` hoặc `mipmaps` — canvas, KTX2); bỏ qua texture GLB đã nhả ảnh CPU (`assets.freeCpu` →
dựng lại sẽ đen) và KHÔNG dispose hình học (`lean.js` đọc ngược từ bộ đệm GPU — bộ đệm đã xoá thì đọc ra 0). Bản thử đầu có dispose cả hình
học «không sống» cho cùng số đo → bỏ, vì phá kit `ek` / `shared` dùng lại. Không đổi đồ hoạ: cùng texture, cùng cỡ; quay lại thì three đẩy lên lại.

| Giả lập iPhone, Anh Hoa Lý ↔ Sơn Môn ×3 (GL đệm + texture) | trước (2 lần) | sau |
|---|---|---|
| Sơn Môn sau lượt 1 / 2 / 3 | 445·438 / 456·456 / 457·457 MB | **424 / 422 / 422 MB** |
| Đỉnh 10 s đầu khi tới Sơn Môn, lượt 1 / 2 / 3 | 445·438 / 461·459 / 457·457 MB | **437 / 447 / 445 MB** |
| Anh Hoa Lý lượt 2 / 3 (cuối chặng) | 453·454 / 454·455 MB | **439 / 443 MB** |
| Số đối tượng texture ở Sơn Môn lượt 3 | 309 | 275 |

Kiểm hình (`scripts/tmp/villa-shot.mjs`, ảnh `scripts/tmp/rv24/ahl-{1,2}.png`): phố Anh Hoa Lý lần ghé 1 và lần 2 (sau khi gỡ + dọn) cùng
góc — trùng khớp, mái / tường / biển đủ texture, chỉ khác tư thế nhân vật; 0 lỗi trang.

- **Không deploy** (cùng lý do §21 / §23): bản đang chạy dựng từ cây làm việc có hàng trăm dòng chưa commit của phiên khác (riêng
  `mansion3d.js` +460 dòng); deploy từ worktree sạch tại fb6556a5 sẽ gỡ chúng khỏi bản chính. Cây làm việc chính đã nhận cùng bản vá →
  lần deploy kế của integrator tự có (cùng §23 7f13968b). Chưa push.

**Chưa đạt / chưa làm:**
- Còn dư ~40 MB ở Sơn Môn sau chuyến đi (422 so với 382), một lần, không tăng theo số chuyến: ô `citydress` tầng near quanh Sơn Môn
  (dress:16_16 / 16_17, ~13 MB), khuôn cây cổ thụ `bigtrees` của `archcity/trees.js` (~10 MB), một texture nén landmarks (~8 MB). Chưa tách.
- Ẩn trang 30 phút rồi hiện lại: giả lập không tái hiện việc iOS thu / dựng lại bộ nhớ GPU khi nền — chưa đo được phần này.
- Bước «nhảy vị trí» không qua `travelTo` nên nhật ký không ghi nguồn (trạm / về nhà / ra tù…): nên cho `teleportTo` / `placeAt` gọi
  `CL.travelStart(nhãn)`.
- Chưa thử trên iPhone thật; chưa deploy.

**Goal tiếp theo:** sau lần deploy kế của integrator (có §23 + §24), nhật ký iPhone sống qua ≥ 3 chuyến xe ngựa xa liên tiếp. Tiêu chí giả lập:
GL ở Sơn Môn sau chuyến đi ≤ đối chứng + 15 MB (hiện +40). Bước kế: cho ô `citydress` near và `bigtrees` thành phố nhả texture khi ra xa
(cùng điều kiện «nạp lại được»), đo lại bằng `jump-probe.mjs`; thêm nhãn nguồn cho mọi cú nhảy vị trí trong crashlog.

## 25. Nhật ký thứ mười lăm (2026-11-24 11:29, bản game-HtswqTsN, vòng kiểm tự động) — Sơn Môn → thẳng phủ 286, dựng trọn rồi chết im lặng

- iPhone OS 18.7 (Safari 27.0.1), mức mid. Bản đang chạy = deploy `9336a390` (08:56 UTC, phiên «Khoá zoom»): đã có sửa §23 (7f13968b nằm
  trong cây làm việc từ 16:46 +08), CHƯA có §24 (fb6556a5, 17:31 +08) — §24 nhắm biệt thự phố, không dính chuyến này.
- Hành trình: vào Sơn Môn, đi ~20 s (texture 276 → 309 đối tượng) → 27,3 s DỊCH CHUYỂN 0,47 → 5526,1115 → dựng phu 286 `thien_huyen`
  (khung 453 ms lúc biên dịch) → 31,6 s «vào cảnh» (texture 389, hình 1.499) → 6 lượt khối va chạm xong 42,5 s → 44 s 61 khung/giây,
  texture 389, hình 1.563 → nhật ký dừng, không dòng lỗi. Không ẩn trang, không phủ thứ hai: chỉ Sơn Môn + một phủ.

**Đo** (bản dev dựng từ HEAD de46adf3 ra worktree tạm; giả lập iPhone 13 Pro, `scripts/tien-seq.mjs` GL=1 PTS="5526,1115"):
- Sơn Môn: GL đệm 123 MB + texture 219 MB, heap 532 MB. Phủ 286: đệm 166 + **texture 294 MB**, heap 643, canvas sống 139 → 207.
- `scripts/tmp/tex-idle.mjs` mới: đóng dấu vật liệu mỗi lần three vẽ, cộng byte GL texture của vật liệu trong cảnh KHÔNG được vẽ ≥ 10 s.
  Ở Sơn Môn: 42 MB. Ở phủ 286 sau 40 s: **111 MB / 294 MB** (canvas 69, KTX2 31, DataTexture 10) — phần lớn là Sơn Môn cách 5.500 m,
  vẫn trong cảnh (bị cắt theo khung nhìn / sương) nên không ai dispose; 100 % còn dữ liệu CPU để nạp lại.
- Giả thuyết mới (chưa có ở §8–§24): các lần sửa trước chỉ nhả texture lúc GỠ phủ / biệt thự; vùng xuất phát vẫn chiếm GPU suốt lúc ở xa.

**Sửa** (6a492cb4): `src/game/tex-idle.js` mới + 3 dòng phần iOS trong `mansion3d.js` (`update` gọi `startTexIdle(scene)` / `texIdleTick()`).
`Material.prototype.onBeforeRender` (three để rỗng) ghi «kỳ» lên vật liệu; mỗi 5 s tăng kỳ nếu trang đã vẽ ≥ 30 lượt (trang ẩn thì không
tính → hiện lại không nhả hàng loạt). Texture chỉ thuộc vật liệu không vẽ ≥ 6 kỳ (30 s), không phải render target / video / depth, chưa
`cpuFreed`, còn `image` hoặc `mipmaps` → `texture.dispose()` (chỉ bản GPU). Vẽ lại → three đẩy lên lại, cùng ảnh cùng cỡ. Texture bị
đẩy lên lại (`onUpdate`) trong 30 s mà vật liệu vẫn không thấy vẽ (dùng qua uniform / onBeforeCompile) → ghim, không nhả nữa.
Không đổi đồ hoạ, không giảm cỡ texture.

| Giả lập iPhone, Sơn Môn → phủ 286 | trước (bản gốc) | sau |
|---|---|---|
| Texture GPU (GL) trong phủ, 60–100 s | 294 MB (312 đối tượng) | **183 MB** (147) |
| Tiến trình GPU Chrome trong phủ | 1.526 MB | **1.380 MB** |
| Heap JS / trang | 643 / 1.174 MB | 647 / 1.186 MB (không đổi — sửa nhắm GPU) |
| Số texture nhả 70 s → 100 s (kiểm nạp đi nạp lại) | — | 216 → 216 (đứng yên) |
| Về Sơn Môn 15 s: texture GL | 242 MB | 202 MB (phần ngoài khung nhìn chưa đẩy lên lại) |

Kiểm hình (`scripts/tmp/rv25.mjs`, ảnh `scripts/tmp/rv25/`): Sơn Môn trước chuyến (A) và sau khi về (B) cùng góc — trùng khớp, đủ
texture; trong phủ 286 (P1) bản sửa và bản gốc giống hệt (sàn trắng là do giả lập không GPU, có cả ở bản gốc). 0 lỗi trang.

- **Không deploy** (cùng lý do §21 / §23 / §24): bản chính dựng từ cây làm việc có hàng trăm dòng chưa commit của phiên khác; deploy từ
  worktree sạch tại 6a492cb4 sẽ gỡ chúng. Cây làm việc chính đã nhận cùng bản vá (`mansion3d.js` + `tex-idle.js`) → lần deploy kế của
  integrator tự có §24 + §25. Chưa push.

**Chưa đạt / chưa làm:**
- Chưa lên bản chính, chưa thử iPhone thật. Ba bản vá iOS (§24, §25 và §23 nếu integrator chưa lấy) đang chờ integrator.
- Giả lập không đo được bộ nhớ GPU thật của Safari; giả định: texture GPU nằm chung bộ nhớ hợp nhất của iPhone nên −111 MB có ích.
- Nhả sau 30 s: đi lại sảnh đã rời > 30 s trong phủ sẽ đẩy texture lên lại — chưa đo khung giật lúc đó trên máy thật.
- Canvas `mats.js` vẫn 139 → 207 đối tượng / 81 → 135 MB điểm ảnh CPU ở phủ 286 (§20 / §23 đã ghi) — chưa xử lý.
- Heap 643 MB ở phủ 286 không đổi; 91 MB mảng «cũ» ngoài cảnh (§23) chưa tách.

**Goal tiếp theo:** sau deploy kế, nhật ký iPhone vào thẳng một tiên phủ từ Sơn Môn sống > 3 phút. Tiêu chí giả lập: texture GL trong phủ
≤ texture riêng của phủ + 40 MB (hiện 183 − ~75 phủ = ~108 MB Sơn Môn còn vẽ được hoặc vừa nhả). Bước kế: đo khung giật khi quay lại sảnh
cũ trong phủ (`tien-walk.mjs`), rồi áp cùng nguyên tắc «không vẽ thì nhả» cho canvas CPU của `mats.js` (giữ đặc tả để vẽ lại).

## 26. Nhật ký thứ mười sáu (2026-11-25 15:08, bản game-C6it0CW_ — đang chạy, vòng kiểm tự động) — KHÔNG phải sập: tab Android bị dọn ở nền

- Máy: Android 10 Chrome 156 (PH), không phải iPhone. Mở 05:42, gửi lúc 15:08 (cách 9,5 giờ).
- Cả 120 dòng trong vùng đệm (1271 s → 1866 s) đều là `nhịp: 0 khung … hình 1668 · texture 401 · shader 212 · lệnh vẽ 160 · @6197,1746`:
  10 phút không vẽ khung nào, số đo đứng yên → tab ở nền (rAF dừng), rồi hệ điều hành dọn tab.
- **Lỗi của bộ ghi nhật ký, không phải của game:** từ §21 nhịp được ghi mỗi 5 s ngoài cửa sổ nóng, kể cả khi trang ẩn. Sau khoảng 10 phút ở nền,
  120 dòng nhịp đẩy dòng `ẩn/hiện: hidden` ra khỏi vùng đệm. Khi đó `isCrash()` không còn thấy trang đã ẩn, nên báo sập và tự gửi lên máy chủ.
  Các nhật ký «chết im lặng sau khi ẩn lâu» trước đây (§22, §24) có thể đã bị ảnh hưởng một phần.
- **Sửa (7b27e277):** `crashlog.js`: `if (document.hidden) return;` trong vòng nhịp, sau `save()`. Ở nền không ghi nhịp, nên dòng ẩn/hiện
  được giữ lại; khi hiện lại nhịp chạy tiếp như cũ. Không đụng đồ hoạ.
- Số đo: không có số đo hiệu năng nào cho thay đổi này. Lợi ích ghi nhận là đếm dòng: một tab ẩn 10 phút trước đây sinh 120 dòng nhịp, nay 0 dòng.
- **Không deploy** (cùng lý do §21–§25: bản chính dựng từ cây làm việc có thay đổi chưa commit của phiên khác). Cây làm việc chính đã nhận cùng sửa.

**Chưa đạt / chưa làm:**
- Chưa lên bản chính. Sửa §24/§25/§26 đang chờ integrator.
- Nhịp «0 khung» khi trang vẫn hiện (treo thật) vẫn có thể làm tràn vùng đệm. Đề xuất: gộp các dòng nhịp giống hệt nhau thành «×N».
- Chưa có nhật ký iPhone mới từ sau §25.

**Goal tiếp theo:** giữ goal của §25. Thêm: sau deploy kế, không còn nhật ký «sập» mà toàn bộ là nhịp 0 khung.
