> **⚠ LỖI THỜI — NHÁP THIẾT KẾ viết 12/12/2026, TRƯỚC các cổng đo.** Mọi câu dự đoán «sẽ đạt / sẽ xanh» và mọi con số đo trong file này KHÔNG còn đúng.
> Trạng thái mới nhất (18/12/2026): `output/game-led-ios-2026-12-12/do-a/TRANG-THAI-CUOI-2026-12-17.md` mục 0 — gói A ở `feat/gan` @ `d7787ab7` (mã sản phẩm = `a9324c9`); cổng đầy đủ 15/20 phép đạt, **CHƯA ĐẠT** (còn đỏ a-01, a-02, a-08, a-09, a-12); chưa áp cây chính, chưa deploy.

# Gói A — sửa rò rỉ bộ nhớ khi dịch chuyển + mở lại sau khi iOS giết trang (Huyền Quán / iOS)

**Gói A · nhánh `feat/gla` (worktree `hq-shadow-ios-game-led/a`) · MÃ SẢN PHẨM ĐÓNG BĂNG ở `e1c5878`** (vòng sửa 3 A2', commit cuối trên nhánh) — theo bộ sự kiện của phiên điều phối, đỉnh bàn giao là «`e1c5878` + commit test 3b» (một commit CHỈ-thêm-test sau vòng 3); **lưu ý người áp patch: ở cây `a` đo ngày 17/12/2026, `feat/gla` dừng đúng ở `e1c5878`, không thấy commit test 3b nào con của nó** (đo: `git -C …/a log --oneline e1c5878..HEAD` = rỗng; `git log --all --oneline | head` không có commit 3b) — commit đó nằm ở nơi khác hoặc chưa được đẩy về, đối chiếu trước khi áp. Nền `ca6db5d` (bản chụp cây chính 12/12/2026). Lịch sử đỉnh: `3a1e8d8` A5 · `32f7740` A6 · `43de249` A4 · `cbf1e7b` A1 · `355854f` vòng sửa 1 · `a499400` vòng 1b (chỉ test) · `9572904` A2' · `7f25b8b` vòng sửa 2 · `11bb108` + `e1c5878` vòng sửa 3 (hai commit cùng nhãn vòng 3 — bộ sự kiện gọi gọn là «vòng sửa 3»).
Viết cho **người áp lên cây chính (integrator)** và **người kiểm định**. Số đo mã đo trên cây `a` ngày 17/12/2026 bằng lệnh git ĐỌC ghi cạnh từng số («đo: lệnh»); số đo trình duyệt/thế giới lấy từ **bộ sự kiện của phiên điều phối** (ghi nguồn ngay tại chỗ) — tài liệu này KHÔNG chạy lại phép nào (máy đang chạy phép đo trình duyệt nhạy).

## 0. Tóm tắt

- Rò bộ nhớ khi dịch chuyển là **landmarks** («vùng công trình»): vùng dựng một lần rồi ở lại mãi (`done` Set chỉ thêm). A2' thêm **máy trạng thái per-zone**: vùng đã dựng, ra khỏi 2×LOAD_R và ngoài tầm nhìn liên tục ≥ 20 s (hoặc mép ngoài chạm sương 4000 m) thì nhả hình + va chạm + đèn theo **token vùng**; nhìn lại thì dựng lại đúng vùng. A1 đuổi bộ đệm canvas/vật liệu tiên phủ theo tập «còn sống».
- A4 sửa **âm tính** của cơ chế cờ `huyenquan:alive` (vào nền là xoá cờ — iOS giết trang đa số lúc đang ẩn): thay bằng bản ghi heartbeat JSON, `bye` chỉ ở `pagehide`, detect «đủ ba» (JSON hợp lệ · không `bye` · ≤ 24 h), vào lite + nhắn đúng một lần, người chơi tự đổi được ở dải «Đồ hoạ» mới.
- A5: mọi đường chuyển chỗ đều có mốc «bắt đầu chuyến» trong nhật ký sập; A6: nhịp crashlog mang **byte texture GPU** ước theo công thức `gpu-estimate.mjs`, chỉ iOS mới duyệt scene.
- Đã qua **hội đồng 4 kính độc lập 4 vòng** (vòng 1: 4 cao/7 trung/7 thấp; vòng 2: 3 cao; «cặp mắt mới»: 3 cao/11 trung/19 thấp; soi vòng 3: 0 cao/3 trung/7 thấp) + **100 test node** tự viết (6 file) + mutant đỏ + phép thử số công thức 0 vi phạm. **CHƯA có phép đo nào trên iPhone/Mac thật; CHƯA chạy bộ kiểm định độc lập a-01…a-16 trên bản sửa** (§9 để trống chờ điền).

| Trạng thái | Giá trị |
|---|---|
| Nhánh / cây | `feat/gla`, worktree `hq-shadow-ios-game-led/a` |
| Commit mã | `e1c5878` (+ commit test 3b theo bộ sự kiện — không thấy ở cây `a`) |
| Áp lên cây chính | **CHƯA** |
| Deploy (CF/Render) | **CHƯA** — chỉ integrator, sau cổng kiểm |
| Commit cây chính | **CHƯA** |
| Ghép với 3 gói khác | theo bộ sự kiện: chỉ `package.json` xung đột (dòng `test:game`), gộp bằng cách nối 6 test leak vào cuối chuỗi; cây bốn gói `tmp/all-four` @ `4385f34` (gói A ở `7f25b8b`): 6 test leak xanh, `test:game` exit 0 (215 s), `npm test` exit 0, `npm run build` exit 0 (+13 KB) |

## 1. Nguyên nhân gốc

- **Định vị nguồn rò (bộ sự kiện — đo trên `ca6db5d`, 5 chuyến đi xa):** landmarks là thủ phạm thật — số vùng 20→69→83, mesh 1763→4015, GL texture 583→1006 MB, GL buffer 160→281 MB; sau 90 s đứng yên vẫn không nhả gì. `citydress` sạch (cache có giới hạn, không cộng dồn) ⇒ **A2 KHÔNG LÀM**; luật LOD «nhả orphan 60 s» không bao giờ chạy vì vùng landmark không bao giờ rời scene ⇒ **A3 KHÔNG LÀM**. Cả hai NO-GO chốt theo số đo nhóm X/Z của kế hoạch (§0, §4A.0 — `A-ke-hoach-2026-12-16.md`).
- **Bộ kiểm định độc lập trên `ca6db5d`** (bộ sự kiện): 9 đạt / 7 đỏ — a-01 (texture CPU +59 MB sau chuyến 3; canvas 176→293; heap +95,1 MB), a-02 (GPU +68,7 MB; rò ~8,6 MB/chuyến), a-06 (30/3), a-07 (9/2), a-08 (3/3 — 43/43 nhịp không có byte GPU), a-11 (texture CPU +52,9 MB), a-12 (+27,4 MB GPU); đạt: a-03, a-04, a-05 (15/0), a-09, a-10, a-13, a-14, a-15, a-16 (18/0).
- **A1:** `tienphu/mats.js` giữ Map cache mô-đun chỉ thêm (khoá `style|opts`, mỗi entry ~5–8 canvas + vật liệu); GPU đã có `freeTienGpu`/`tex-idle` nhả nhưng canvas CPU nằm mãi ⇒ texture CPU +59 MB sau 3 phủ (bộ sự kiện).
- **A4:** `render3d.js` nền ghi cờ `huyenquan:alive` lúc vào, **xoá khi `visibilitychange` → ẩn** và ở `pagehide` — iOS giết trang đa số lúc đang ẩn ⇒ cờ đã bị xoá trước khi giết, lần mở sau không phát hiện được (kế hoạch §6.1, lỗi âm tính).
- **A5:** chỉ `travelTo` (xe ngựa) có `travelStart`; `posTick` bị dập trong cửa sổ nóng 40 s ⇒ dịch chuyển/cưỡi mây/đầu thai/ngất không để mốc.
- **A6:** provider nhịp chỉ có `renderer.info.memory` (SỐ LƯỢNG texture), không có byte.

## 2. A1 — đuổi bộ đệm tiên phủ (`tienphu/mats.js` + móc `mansion3d.js`)

- **Khoá seed theo key (trước eviction):** `tpMats` đặt `seed = fnv(key)` đầu hàm — FNV-1a 32 bit luôn nằm [1, 2147483646] nên LCG phía sau không về 0 (`mats.js`, thêm 1 dòng + `fnv` 1 dòng). Entry bị đuổi rồi dựng lại cho ra canvas **giống hệt** lần đầu (KQ2 «hình ảnh không đổi»); bỏ hạt giống mô-đun tiếp diễn cũ.
- **`collectLiveMats(root)`** (export mới): đi từ root lên **gốc scene** (`while (r.parent) r = r.parent`), traverse gom Set geometry + vật liệu + texture còn sống — bất biến với mutant «chỉ lấy nhóm đang gỡ»; `freeTienGpu` và eviction dùng chung một nguồn.
- **`evictTpMats(live)`** (export mới): duyệt cache; entry có **bất kỳ** vật liệu nào nằm trong `live` thì giữ (kiểm theo đối tượng vật liệu, không theo key); đuổi = dispose texture của entry **trừ texture còn trong `live`** + `cache.delete`; vật liệu giữ lại (rẻ, không bản GPU riêng). Đếm + crumb «đuổi N vật liệu phủ» + `hotCount('đuổi vật liệu phủ')`.
- **Điểm chèn:** trong `freeTienGpu` của `mansion3d.js` — `evictTpMats(collectLiveMats(root))` SAU khi lập Set live, **TRƯỚC `return` nhánh `!tien`** ⇒ **cả hai nhánh** gỡ (tiên phủ và khuôn viên thường) đều đuổi. Chỉ gọi trong `freeTienGpu` (sau dispose gỡ khỏi cảnh) — không đua với `buildTienJob`. Móc `mansion3d.js`: +2/−0 (đo: `git diff --numstat ca6db5d e1c5878 -- src/game/mansion3d.js`).
- Kit dùng chung ngoài `mats.js` không bao giờ bị đụng (texture đã trong `live` thì không dispose).

## 3. A2' — nhả vùng công trình landmarks khi ra khỏi tầm nhìn

### 3.1 Hiện trạng nền (`ca6db5d:src/game/landmarks.js`)

`SPOTS` mô tả vùng `{ at, place }`; `start(px,pz,R,limit)` chỉ nạp `!done.has(i) && d ≤ R`, gần trước, `busy ≤ 2`; `done` là Set **chỉ thêm** ⇒ mỗi vùng dựng một lần, ở lại mãi; `LOAD_R = IOS ? 1000 : 1500`. Tài nguyên mỗi vùng: hình gộp `mergeStatic`, instance từ GLB DONE, obstacles (`addSolidOBB/addSolidCircle/addSolidSegment/addPlatform/addTall/markTerraceEdges/carveSolidCircle/addSolid3` — không có API gỡ theo vùng), lights/glow toàn cục, footprint collide (`FP.push(rec)` + `fpCellRef` bitset toàn cục), raze (`byId`, `pendingRazed`).

### 3.2 Máy trạng thái per-zone (nguyên văn điều kiện — `lm-evict-policy.js` + `landmarks.js`)

```
rec: { i, s, g, rZ, py, state: 'never'|'built'|'evicted', pending, built, broken, outSince, cleanup, evicting }
NHẢ khi:      state === 'built' ∧ !pending ∧ !cleanup ∧ !keepHub ∧
              [ d − rZ ≥ D_FOG(4000) ∨ (d ≥ evictR = 2×LOAD_R ∧ NGOÀI cone LIÊN TỤC ≥ N = 20 s — outSince đặt lúc quét thấy ngoài, XOÁ khi nhìn lại) ]
DỰNG LẠI khi: state === 'evicted' ∧ dọn xong (!cleanup, !evicting) ∧ TRONG cone ∧ d ≤ VIS_R(4000)
              — CHỈ khi busy === 0, GẦN NHẤT trước, ≤ 1 vùng/lúc, qua cùng cửa buildZone (warmObject → root.add)
Vùng CHƯA TỪNG DỰNG (state 'never'): giữ nguyên luật nạp gốc start(LOAD_R, busy ≤ 2) — KHÔNG dựng mới vì nhìn.
Vùng keepHub (cờ trên SPOTS: tường Bát Quái + Hậu Sơn @[0,0], phố chợ @[0,60], thành gần CITY_NEAR, 8 khu Bát Quái): KHÔNG nhả.
```

- Tham số cuối (`lm-evict-policy.js makeLmPolicy`): `evictR = 2×(ios?1000:1500)`, `scanMs 2000`, `visBand 500`, `maxPerScan 16`, `D_FOG = VIS_R = 4000`, `N_OUT_MS 20000`, `budgetMs 8 / budgetStillMs 16`, `stillMs 20000` (đo: `git show e1c5878:src/game/lm-evict-policy.js`).
- **Khác thiết kế ban đầu của kế hoạch:** N là 20 s (nháp vòng 3 đầu ghi 10); `maxPerScan` là **16** (bản vòng 2 trong kế hoạch ghi 5 — bình luận trong mã: «63 vùng: 4 lượt × 2 s ⇒ ≤ ~30 s»); ngân sách lát **neo ở `view()`** chứ không ở `update` (update tự tiết lưu 1,5 s ⇒ 8 ms/1,5 s sẽ vỡ cửa ≤30 s — ràng buộc 4A.9(1)); `keepHub` là **cờ trên từng SPOTS** do vùng đó đăng ký va chạm nội bộ qua module ngoài không token (batquai3d/cityblocks3d) — không phải danh sách cứng.
- Quét chọn nạn nhân giữ nhịp 2 s **trong `lmView`** (được gọi từ `view()` mỗi khung — render3d đã gọi sẵn, **0 dòng render3d cho A2'**); việc nhả **lát theo ngân sách**: 8 ms/khung, 16 ms/khung khi camera đứng yên > 20 s; `maxPerScan` 16/lượt quét, xa nhất trước.

### 3.3 Công thức «vùng có nằm trong tầm nhìn camera» (nguyên văn đã cài — `inView`)

```
fl = hypot(fx,fy,fz); fl < 1e-9 ⇒ TRONG; F = f/fl
hl = hypot(fx,fz);    hl < 1e-6 ⇒ TRONG (nhìn thẳng đứng/lên — không NaN)
r̂ = (fz/hl, 0, −fx/hl); û = F × r̂;  v = P − C;  d3 = v·F;  R = rZ + visBand(500)
d3 < −R ⇒ NGOÀI · −R ≤ d3 < 0 ⇒ TRONG (vư trước mũi)
θh = |atan2(v·r̂, d3)| · θv = |atan2(v·û, d3)| · α = atan(R / max(d3,1))
TRONG ⇔ θh ≤ halfH + α ∧ θv ≤ halfV + α · view null ⇒ TRONG (không nhả)
```

- **Số chứng minh (bộ sự kiện):** bản thiết kế ban đầu (góc dọc đo từ mặt phẳng ngang rồi trừ pitch) đối chiếu `three.Frustum` thật vi phạm **911/120 000** tư thế «đang thấy mà nói ngoài» (riêng phạm vi chơi thật 294/40 000) dù hai người soát duyệt bằng lý luận; bản **đo theo trục camera 3D** cho **0/120 000**; hai phép thử độc lập sau đó (115 000 và 60 000 tư thế, hạt giống khác) cũng 0. Bài học ghi ở kế hoạch 4A.9: công thức hình học phải chứng minh bằng phép đo số với thư viện thật trước khi duyệt.
- Giới hạn đã khai (kế hoạch 4A.2(6)): `camera.setViewOffset` khi chỉnh cửa sổ làm việc làm frustum thật hẹp hơn công thức biết ⇒ chỉ lệch phía «giữ vùng lâu hơn» (an toàn bộ nhớ).
- Test trong repo tái hiện cổng này: `T1(i)` dùng `three` Frustum ≥ 40 000 tư thế (chung + phạm vi chơi thật) — 0 vi phạm; `T1(ii)` 3 ví dụ số; `T1(iii)` pitch −89,99°/−90° không NaN (đo: tên test trong `scripts/test-game-leak-lmevict.mjs`).

### 3.4 Thứ tự các pha nhả (hàng đợi lát trong `view()` — `disposeZone`, nguyên văn pha)

1. **Pha 0:** `root.remove(rec.g)` + `done.delete(i)` + đặt `state='evicted'`, `cleanup=true`, `evicting=true` NGAY LÚC XẾP HÀNG (quét) — vùng rời cảnh trước, không thể dựng đôi.
2. **Pha 1:** `disposeOwn(rec.g)` (hình `tagOwn`, InstancedMesh, bảng tên) + **`dropInstances(rec.g)`** gỡ sổ nhân bản.
3. **Pha 2:** từng footprint NGUYÊN VẸN mỗi rec: `rearmRazed(f)` **trước** `removeFootprint(f)` — không dở nửa rec.
4. **Pha 3:** `clearZoneObstacles(i)` + `clearZoneLights(i)` + `clearZoneGlows(i)` + gỡ updater theo zone (bước này chết thực tế — §10.5).
5. Xong: `rec.g = null`, xoá cờ, crumb «nhả vùng … (A2')».
- Bất biến: không bao giờ có trạng thái «footprint đã unwind mà object còn trong scene» (remove luôn trước unwind). Mỗi pha có hàng rào riêng: lỗi một bước → crumb + bỏ qua bước đó; lỗi một lát → bỏ mục, không thoát ra `view()`; toàn thân `view()` bọc try/catch và **không bao giờ ném ra render3d** (cờ `viewErrLogged` dùng chung — §10.5).

### 3.5 Token vùng (không có biến «scope hiện hành» toàn cục)

- `start`/`buildZone` gọi `s.place(g, { spawn, zone: i })`; mọi lệnh đăng ký của vùng nhận token **ngay lúc add** qua tham số cuối tuỳ chọn `zone` (không truyền → đường cũ nguyên vẹn cho mọi caller khác): `addSolidOBB/addSolidCircle/addSolidSegment/addPlatform/addTall/markTerraceEdges/carveSolidCircle/addSolid3(→addExactSolid3)` (obstacles.js), `addLight/addGlow` (lights.js), footprint gắn sau khi place xong bằng duyệt `footprints()` kiểm **tổ tiên** `obj` dưới `g` (`tagZone`) — an toàn khi place đan xen; đỉnh `addTall` tạo ra ngoài (`own.tops`) gắn kèm và vào sổ `ownTall(zone, r)`.
- Builder nhận `ctx`: `terrace`, `palaceComplex`, `streetRow`, `scatterBoulders`, `lanternPosts`, các SPOTS đảo bay (đóng gói `ss/shb/sbr/sbrr` cục bộ), cầu Nam Môn Đại Kiều, đèn sân nghề/trạm xe (đo: `git diff ca6db5d e1c5878 -- src/game/landmarks.js`).

### 3.6 Va chạm — `removeFootprint`, ô bitset chung, `exact3Buckets`

- **`collide.js removeFootprint(rec)`** (mới, +28/−0): `rec.removed = true` chặn job cắt lát đang bơm mark ô ma; unwind ô theo đúng vòng `razeFootprint` (refcount `fpCellRef` + `preSolid`) **CHỈ KHI `!rec.razed`** (rec đã phá đã unwind một lần — unwind kép làm ô footprint kế cận bị mở → xuyên tường); KHÔNG đụng `own.tops` (đỉnh do `clearZoneObstacles` gỡ); splice `FP` theo identity; bắn `onRemove` (danh sách mới + `onFootprintRemove`).
- **Ô bitset chung:** `markZoneCell(zone,i,j)` — refcount `cellRefs` + baseline `zonePre` (ô đã đặc từ nguồn khác được chụp lại, nhả vùng không đục lỗ); `carveSolidCircle` có zone chụp ô đã đặc vào `zoneCarve` — nhả vùng đánh lại đúng ô đã đặc trước, ô vùng tự mở giữ mở; khi nguồn đặc biến mất còn xoá dấu carve-restore ma của zone khác trên ô đó (F8).
- **`clearZoneObstacles(zone)`**: lọc mảng platform/tall/sky theo sổ `zoneOwn`; **khối 3D đảo bay**: `addExactSolid3` có zone đặt `r.zone`, clear = splice `r` khỏi **mọi bucket chạm của `exact3Buckets`** + giảm `exact3StaticCount` theo **số range duy nhất** (Set) — đúng tên cấu trúc sau R4 (bản nháp kế hoạch nói lọc `s3` là sai tên; mã gốc không ghi `s3`).
- **Raze:** `raze.js` thêm `rearmRazed(rec)` (+10/−1 tổng): rec đã phá còn hạn `RESPAWN_MS` (20 phút — `law.js`) thì ghi lại `pendingRazed` khi nhả vùng ⇒ `onAdd` lúc dựng lại tự collapse như lần đầu; ngoài hạn ⇒ đứng (như reload — hành vi gốc); `onFootprintRemove` xoá `byId` của rec bị nhả để `restoreFootprint` không hồi sinh công trình trên vùng đã gỡ.

### 3.7 Đèn glow, `dropInstances`, bảng tên

- **`lights.js` (+33/−6):** `addLight` gắn `l.zone`; `clearZoneLights` splice TẠI CHỖ (`LIGHTS` là const, không gán lại mảng). **Glow dùng chung:** `glowZone: Map(mat → Set<zone>)` + **`glowNoZone: Map(mat → đếm)`** (lần `addGlow` KHÔNG kèm zone — chợ/đại lộ/nội thất): nhả vùng chỉ xoá zone khỏi Set; `GLOW_MATS.delete(mat)` chỉ khi Set rỗng **VÀ** đếm không-zone = 0 — nếu không, đèn lồng chợ tắt vĩnh viễn (lỗi cao vòng «cặp mắt mới»); lúc gỡ cuối khôi phục trạng thái emissive trước glow (`glowPrev`) + `needsUpdate`.
- **`dropInstances(rec.g)`** (assets): chống phình sổ vật dạng bản sao khi nhả vùng (sửa vòng 3).
- **Bảng tên vùng (`nameBoard`):** `registerCanvasRedraw` trả hàm gỡ (`offRedraw`) lưu vào `grp.userData` — nhả vùng gỡ đăng ký redraw; thẻ bảng gắn `userData.ownTex` ⇒ dispose texture + vật liệu riêng của bảng (M2). **Lưu ý còn hở nhỏ — §10.9:** hình học trụ/phiến của bảng tạo riêng mỗi lần dựng chưa có tag dispose.

### 3.8 Dispose hình

`disposeOwn`: dispose **chỉ** hình gộp mang `userData.own` (`mergeStatic(…, { tagOwn: true })` truyền ở **CẢ HAI** call sites) + `InstancedMesh.dispose` + bảng tên; **material/texture dùng chung không bao giờ dispose**. `buildZone` là MỘT cửa dựng dùng chung cho đường nạp gốc và đường dựng-lại-vì-nhìn: chặn `done.has(i) || rec.pending || rec.evicting`, `finally` trả `pending`/`busy` (cả nhánh catch — place hỏng đặt `rec.built` + `rec.broken` ⇒ vẫn đủ điều kiện nhả, vẫn tag footprint đã add).

## 4. A4 — mở lại sau khi iOS giết trang (`ios-lite.js` + `graphics-setting.js`)

- **Nhịp tim:** `installAliveWatch` ghi `huyenquan:alive` = JSON `{"t":<Date.now()>,"hidden":0|1,"bye":0|1}`; heartbeat mỗi **10 s**; `visibilitychange` chỉ cập nhật — **KHÔNG xoá khoá khi vào nền** (khắc phục âm tính); `bye` chỉ ở `pagehide`; `pagehide persisted=true` (bfcache) **không** ghi bye (iOS thu hồi bfcache vẫn detect); `pageshow` xoá dấu bye. Mọi `setItem` bọc try/catch — ghi thất bại (quota/riêng tư) → `removeItem` tự vô hiệu, không bao giờ còn bản ghi nửa vời. `installAliveWatch` chỉ chạy một lần/phiên (F9); dòng **đầu tiên** là `resolveReopen()` (đọc + tiêu thụ bản ghi cũ) rồi mới ghi heartbeat đầu (K1). Chỉ mở ở render3d nhánh IOS (vào 3D) — không mở ở cổng (F4): bị giết trước khi vào 3D và không có bản ghi trước đó ⇒ lần mở sau chạy như thường (giới hạn đã khai).
- **Phát hiện (`resolveReopen`):** detect khi **đủ ba**: JSON hợp lệ · không `bye` · `now − t ≤ 24 h` — áp cả khi `hidden = 1`. Thêm hai cửa chốt vòng sửa: `now − t < 2×10 s` ⇒ bản ghi **tươi hơn 2 nhịp** = phiên song song còn sống ⇒ không kết luận chết (L8); dấu thời điểm tương lai ⇒ không detect (L9). Bản ghi chuỗi cũ `'1'` ⇒ xoá, không detect, không lỗi (N5). Detect: `ioslite='1'` + `autoLow='1'` + crumb + **tiêu thụ** bản ghi (`removeItem`) ⇒ không detect hai lần cho cùng một lần chết.
- **Chạy nhẹ:** `pickAndCap` chỉ QUYẾT mức — `(liteActive() || lastReopen) && coarse → 'low'`, KHÔNG ghi `huyenquan:quality`; render3d gọi tại `pickQuality` sau khi kiểm lựa chọn người chơi. Cap qua **MỘT nguồn `effectiveCaps({ios, lite, webLow})`**: lite {512, 256, maxSide 512} · ios hoặc web-low {1024, 512, 1024} · desktop {∞,∞,∞}; dòng cap iOS của render3d sửa thành dùng `effectiveCaps` ⇒ cap lite luôn thắng, không bị ghi đè; meter khớp cap hiệu dụng thật. **Dải chọn đồ hoạ** (`graphics-setting.js`, module mới, nạp lười fire-and-forget khi mở tab Cài đặt — `openBook` giữ đồng bộ qua slot `data-role="gfx-slot"`): Nhẹ=`low`, Vừa=`mid`, Cao=`high`, «Theo máy (mặc định)»=`removeItem('huyenquan:quality')`; mọi lựa chọn `removeItem('huyenquan:ioslite')` (hết lite) + save qua kênh api + tải lại sau 250 ms. Gate theo **cờ UA `IOS` từ `lean.js`** (một nguồn — const UA cục bộ của render3d đã xoá); KHÔNG dùng `features.IOS` (bản web iPhone sẽ không thấy dải).
- **Nhắn đúng một lần:** `autoLow` chỉ được GHI lúc detect; reader ở `main.js` (thêm sau `createScene`, ≈:2890 — đo: diff) **đọc-xoá** rồi `toast(tx('⚙ Lần trước trò chơi bị đóng giữa chừng — đã chuyển sang cấu hình nhẹ cho ổn định.'))` sau 2,5 s ⇒ mỗi sự kiện chết đúng một lần nhắn, cùng phiên detect; reader cũ ở minimap giữ cho đường mất-ngữ-cảnh. Chuỗi đã i18n en/zh exact-map (M5).
- **Khoá bộ nhớ trình duyệt:** `huyenquan:alive` (heartbeat), `huyenquan:ioslite` (trạng thái lite), `huyenquan:autoLow` (cờ nhắn đọc-xoá) — toàn bộ localStorage **meta riêng**, không đụng bản lưu `huyenquan:v1`; lite kéo dài tới khi người chơi tự đổi và KHÔNG ghi đè lựa chọn đã lưu (KQ3).

## 5. A5 và A6

- **A5 — mốc «bắt đầu chuyến»:** 7 điểm `CL.travelStart` + boot có điều kiện, mỗi điểm 1 dòng `main.js`: #2 `teleportTo` **sau lệnh chặn** `fastTravelBlockReason`; #3 `placeAt` (phủ cả `createWork.place`); #4 cổng tầng (nhảy ra mép đảo bay 460) cạnh overlay; #5 thuyền → bến trong nhánh `!quiet` của `createBoatControl.place` (nhánh `quiet` là đồng bộ nội bộ — không tính là chuyến); #6 đầu thai → miếu Dụng thần; #7 ngất → Y Quán; #8 boot đo vị trí **CUỐI** sau mọi lần gán lúc mở — >150 m khỏi Sơn Môn mới mở cửa sổ nóng, còn lại chỉ crumb (không đẩy crumbs khởi động ra khỏi đệm 120 dòng — §7.3 kế hoạch). #1 `travelTo` có sẵn. Thang phép/estate lift không thêm (dịch chuyển trong cùng công trình — posTick vẫn bắt).
- **A6 — byte texture GPU:** `startTexMeter` + `texBytesOf` + `texGpuStat` gộp trong `ios-lite.js`: công thức `gpu-estimate.mjs:16` (`min(w,cap)·min(h,cap)·4·(mip?1,33:1)`), phân loại slot phụ (normalMap/roughnessMap/metalnessMap/aoMap/bumpMap/displacementMap → auxCap) theo slot **đầu tiên** gặp khi traverse, mỗi texture đếm một lần (Set); texture nén cộng từng mip × 1 byte/điểm (giả định 8 bit — khai ở §8.4 kế hoạch); DataTexture theo `data.length × BYTES_PER_ELEMENT`; ảnh `cpuFreed` dùng `userData.w/h`; bỏ texture `__gpu === false`; cache 5 s. render3d nối provider thêm `· ${texGpuStat()}` và `if (IOS) startTexMeter(scene, { ios, lite: liteActive(), webLow: quality === 'low' })` — **chỉ iOS duyệt scene**, web không meter (`texGpuStat` trả rỗng); nhánh web-low giữ nguyên. Sai số còn lại (render target hậu kỳ không đếm, mip ước lượng) khai trong comment đầu module — số dùng để so gián đoán giữa các nhịp, không phải tuyệt đối.

## 6. Điểm móc ở file lõi — số dòng đo thật

Đo: `git -C …/a diff --numstat ca6db5d e1c5878`. Toàn diff: **+2494/−138, 24 file**.

| File | +/− đo thật | Trần | Nội dung |
|---|---|---|---|
| `src/game/main.js` | +10 / −2 | 10 | 2 dòng bị THAY (import i18n thêm `tx`; `place` thuyền thêm mốc) + 6 dòng `CL.travelStart` + 1 dòng reader `autoLow` + 2 dòng boot #8 (chú thích + lệnh) |
| `src/game/render3d.js` | +9 / −9 | 10 | **Cách đếm:** −9 = 4 dòng cơ chế `live()` cũ + 1 dòng `const IOS` cục bộ + 4 dòng bị THAY nội dung (import lean thêm `IOS`, dòng `iosq2` sửa chú thích, dòng provider thêm `texGpuStat`, dòng cap iOS đổi `effectiveCaps`). +9 = 2 import (lean sửa, ios-lite mới) + `pickAndCap` + `installAliveWatch` + `startTexMeter` + 2 dòng chú thích + provider + cap. Trong đó **5 dòng − là THAY cơ chế cũ `IOS`/`live()`** (4 dòng live + const IOS) thành 1 dòng `installAliveWatch` + chú thích — được thiết kế A4 cho phép (kế hoạch §6.1/§6.2) |
| `src/game/stations.js` | +5 / −1 | 5 | 1 import `IOS` từ lean; slot `gfx-slot` thay dòng mở đầu nội dung tab Cài đặt (+2/−1); 2 dòng fire-and-forget `import('./graphics-setting.js')` |
| `src/game/mansion3d.js` | +2 / −0 | 3 | 1 import (`evictTpMats`, `collectLiveMats`) + 1 lệnh gọi trong `freeTienGpu` |
| `package.json` | +1 / −1 | — | nối 6 test leak vào cuối chuỗi `test:game` |
| `scripts/docs-game-gen.mjs` | +1 / −1 | — | đăng ký 3 module mới (`ios-lite`, `graphics-setting`, `lm-evict-policy`) vào regex chương 30 |
| `src/game/i18n/en-ui.js` / `zh-ui.js` | +9 / +9 | — | 7 chuỗi exact-map (toast + dải đồ hoạ) — chỉ vào pack ngôn ngữ nạp lười, +0 byte chunk đầu |

File khác (không thuộc danh sách lõi/trần): `landmarks.js` +201/−99 · `obstacles.js` +91/−17 · `ios-lite.js` +166 (mới) · `lmevict-policy` (`lm-evict-policy.js`) +83 (mới) · `mats.js` +34 · `lights.js` +33/−6 · `collide.js` +28 · `graphics-setting.js` +61 (mới) · test 6 file +1749 · `raze.js` +10/−1 · `models.js` +2/−1. **`crashlog.js`, `lean.js`, `assets.js`, `worker/*` = 0 dòng** (đang bị giữ — né đúng; đo: numstat trên không có các file này). Các file đó đang bị `WORK_RULES.md` §1 giữ — người áp patch kiểm lại trạng thái giữ lúc áp.

## 7. Tương thích

- **Bản lưu người chơi:** không đụng `state.js`/`huyenquan:v1`; cờ mới nằm ở khoá localStorage riêng (`alive`/`ioslite`/`autoLow`) — «không đổi dữ liệu lưu» giữ nguyên; `iosq2` xoá mức low cũ một lần — khác khoá, có chú thích.
- **Bản web (desktop):** không meter (provider trả rỗng), không dải đồ hoạ (gate UA), desktop không bao giờ tải `graphics-setting.js`; `markZoneCell`/token không truyền từ caller khác ⇒ đường va chạm cũ nguyên vẹn; `_lean`/tex-idle không đổi.
- **iPhone web:** dải «Đồ hoạ» hiện theo cờ UA; heartbeat + lite chạy; `LOAD_R` giữ nguyên ở `landmarks.js`.
- **i18n:** chuỗi mới qua `tx` exact-map trong `en-ui.js`/`zh-ui.js` — nạp lười theo pack, +0 byte cho chunk đầu.
- **docs-gen:** 3 module mới đăng ký chương 30 (`docs-game-gen.mjs` +1/−1) — người áp phải chạy lại docs-gen ở cây chính (cây chính có `docs/game`; cây A không đo được mục này).
- **Cơ chế sẵn có phối hợp:** tex-idle vẫn nhả GPU texture «không vẽ ≥30 s» — vùng nhả A2' làm texture thành ứng viên nhả (hiệu ứng cộng, không xung đột); `freeTienGpu`/`trimModelCache` giữ nguyên nhịp.

## 8. Kiểm chứng đã có (không chạy lại trong tài liệu này)

- **Test node — 6 file, 100 test** (đo: `git show e1c5878:<file> | grep -c '^test('` hoặc `'^T('`):
  `test-game-leak-mats.mjs` (184 dòng, **6 test** — evict đúng/giữ đúng, dispose GPU, khoá seed dựng lại trùng khớp, source-assert móc mansion3d) · `test-game-leak-travellog.mjs` (217, **18** — posTick nóng/lạnh, đủ 9 đường mốc, boot >150 m, dây A4/F3 reader toast) · `test-game-leak-gpumeter.mjs` (201, **19** — công thức/clamp/slot phụ/DataTexture/nén/cpuFreed/cache 5 s/effectiveCaps/dây render3d gate IOS) · `test-game-leak-ioslite.mjs` (392, **22** — giết khi ẩn, pagehide/bfcache, biên 24 h, tiêu thụ, bản `'1'`, quota hỏng, UA web/desktop, heartbeat tươi 2 nhịp, tương lai, toast i18n, cap hiệu dụng, source-assert trần 10 dòng) · `test-game-leak-lmevict.mjs` (519, **23** — T1 frustum ≥40 000 tư thế + 3 ví dụ số + pitch −90°, T2 máy trạng thái đồng hồ giả a–j gồm pan 360°, T4–T11 token/footprint/ô chung/đèn/glow/solid3/rearmRazed/place hỏng, cổng 63 vùng ≤30 s) · `test-game-leak-lmint.mjs` (226, **12** — tích hợp đường thật `createLandmarks().prepare/view/update`: không ném, hysteresis, nhả dựng lại, villa ngoài, không nhân đôi, ngân sách khi camera di chuyển). Đủ 6 test đã nối vào `npm run test:game`.
- **Mutant (bộ sự kiện):** vòng 1b ghim 18/18 mutant đỏ; vòng 2 test tích hợp lmint đi đường thật — đỏ trên bản hỏng (3 lỗi cao vòng 2: truyền thiếu trường `at` → TypeError treo mỗi khung; không dòng nào đặt «đã nhả» → tính năng chết 100 %; một lệnh ghé cuối dòng chú thích → 5/8 đảo bay dựng rỗng); commit `11bb108` ghi «16 mutant ĐỎ» (đo: `git log --oneline ca6db5d..e1c5878`).
- **Hội đồng 4 kính độc lập, mỗi vòng ≥4 người song song, finding do người khác tái hiện (bộ sự kiện):** vòng 1 trên `cbf1e7b` 4 cao/7 trung/7 thấp → vòng 1 + 1b; vòng 2 trên `9572904` 3 cao → vòng 2; «cặp mắt mới» trên `7f25b8b` 3 cao (sổ vật bản sao phình tuyến tính; đèn lồng chợ tắt vĩnh viễn; móc A1 không có test hành vi)/11 trung/19 thấp → vòng 3 (vòng cuối theo trần); soi phần đổi vòng 3 trên `e1c5878` 0 cao/3 trung (sửa đúng theo lần vết nhưng test chưa chặn)/7 thấp → **vòng 3b chỉ thêm test**.
- **Phép thử số công thức (bộ sự kiện):** bản trục camera 0/120 000; hai phép độc lập 115 000 và 60 000 tư thế hạt giống khác — đều 0; bản cũ 911/120 000 (294/40 000 phạm vi chơi thật). Test T1(i) trong repo giữ cổng ≥40 000 tư thế/lần chạy.
- **Cây ghép (bộ sự kiện):** `tmp/all-four` @ `4385f34` (gói A ở `7f25b8b`): 6 test leak xanh, `test:game` exit 0 (215 s), `npm test` exit 0, `npm run build` (web) exit 0 (+13 KB).

## 9. Kết quả bộ kiểm định độc lập trên bản sửa — 【CỔNG — ĐIỀN SAU】

Khối này **cố ý bỏ trống** — phiên điều phối sẽ điền sau khi chạy bộ kiểm định độc lập (a-01…a-16 + x-01…x-04) trên bản sửa. Chưa phép nào dưới đây có số: **không được viết «xong/đạt»** cho bất kỳ dòng nào trước khi điền.

| Phép | Kết quả trên bản sửa | Ghi chú |
|---|---|---|
| a-01 | 【CỔNG — ĐIỀN SAU】 | |
| a-02 | 【CỔNG — ĐIỀN SAU】 | |
| a-03 | 【CỔNG — ĐIỀN SAU】 | |
| a-04 | 【CỔNG — ĐIỀN SAU】 | |
| a-05 | 【CỔNG — ĐIỀN SAU】 | |
| a-06 | 【CỔNG — ĐIỀN SAU】 | |
| a-07 | 【CỔNG — ĐIỀN SAU】 | |
| a-08 | 【CỔNG — ĐIỀN SAU】 | |
| a-09 | 【CỔNG — ĐIỀN SAU】 | |
| a-10 | 【CỔNG — ĐIỀN SAU】 | |
| a-11 | 【CỔNG — ĐIỀN SAU】 | |
| a-12 | 【CỔNG — ĐIỀN SAU】 | |
| a-13 | 【CỔNG — ĐIỀN SAU】 | |
| a-14 | 【CỔNG — ĐIỀN SAU】 | |
| a-15 | 【CỔNG — ĐIỀN SAU】 | |
| a-16 | 【CỔNG — ĐIỀN SAU】 | |
| x-01 | 【CỔNG — ĐIỀN SAU】 | |
| x-02 | 【CỔNG — ĐIỀN SAU】 | |
| x-03 | 【CỔNG — ĐIỀN SAU】 | |
| x-04 | 【CỔNG — ĐIỀN SAU】 | |

## 10. Rủi ro, giới hạn, việc chưa làm

1. **Chưa có phép đo nào trên iPhone/Mac thật** — mọi số trình duyệt là Chromium headless giả lập iPhone 13 Pro trên Windows; jetsam/canvas/GPU thật của iOS chưa chạm.
2. **Trần nhả theo lô:** hơn 63 vùng đủ điều kiện thì vùng cuối rời cảnh chậm hơn 30 s (89 vùng ≈ 32,7 s) — cửa «đứng yên 40 s mới đo» còn chẹt nhưng sát.
3. **Một số test vẫn là khớp chuỗi nguồn** (móc trong `main.js` không import được ở node) — mutant ghim bù một phần, không thay được test hành vi.
4. **Phần chống phình sổ vật (`dropInstances`) và một số sửa vòng 3** lúc viết tài liệu này mới có test hành vi ở vòng 3b — nếu 3b không bịt hết thì ghi rõ khi điền §9.
5. **Dọn dẹp thấp chưa làm:** bước «updaters» chết trong nhả vùng (updater thực tế chỉ nằm ở vùng keepHub — không bao giờ nhả — mã vẫn duyệt theo `zone`); gỡ phủ duyệt toàn cảnh hai lần (`freeTienGpu` traverse gốc scene cho Set live rồi `collectLiveMats` traverse lại lần nữa); chữ «~1 KB» khi byte = 0 (`texGpuStat` ép `max(1,…)`); cờ báo lỗi `view()` (`viewErrLogged`) dùng chung cho hai chỗ bọc — lỗi thứ hai trong một phiên không được ghi.
6. **`setViewOffset` khi chỉnh cửa sổ làm việc** làm khung nhìn lệch nhẹ so với công thức cone — chỉ lệch phía «giữ lâu hơn» (an toàn bộ nhớ, không vỡ KQ2).
7. **NPC/điểm neo của module khác** có thể đứng trên khoảng trống tới khi vùng dựng lại (≤ 1 vùng/lúc, dựng lại nhanh khi nhìn lại).
8. **Hai tab dùng chung một khoá `huyenquan:alive`** — bản ghi là của phiên ghi cuối; tab thứ hai có thể nhận nhánh «cấu hình nhẹ» oan (đã khai trong comment đầu `ios-lite.js`).
9. **Hình không gộp / hình học tạo riêng chưa tag** (quan sát của người viết khi đọc mã `e1c5878`, bổ sung cho yêu cầu «xem lại còn rò dư không»): `nameBoard` tạo `CylinderGeometry`/`PlaneGeometry` riêng mỗi bảng nhưng chỉ material/texture có tag `ownTex` — hình học hai khối đó không dispose khi nhả vùng có bảng tên (đảo chủ + 2 đảo cầu vân) ⇒ rò nhỏ theo chu kỳ nhả/dựng lại (vài KB/chu kỳ). Ngoài ra dòng nhịp web khi không meter kết thúc bằng dấu «· » thừa (`texGpuStat()` trả rỗng) — lỗi chữ, không lỗi số.
10. **Phép a-05 có nhiễu đỏ giả ~1/3 ở máy chậm** — đã có quy tắc chạy lại công bố trước (bộ sự kiện); đọc kết quả §9 phải kèm quy tắc này.
11. **Vòng sửa vượt kế hoạch ban đầu:** thiết kế A2' 3 vòng thay vì 2; thực tế code 3 vòng sửa (trong đó vòng 3 là 2 commit `11bb108`+`e1c5878`) + 1 vòng chỉ-test.
12. **Commit test 3b không thấy ở cây `a`** (đo: `git log e1c5878..HEAD` rỗng; `--all` không có) — bộ sự kiện khẳng định có; phải tìm đúng đỉnh bàn giao trước khi áp.

## 11. Ghi chú cho người áp patch (integrator)

1. **Xung đột `package.json` (duy nhất):** gói mạng (`feat/glc`) và gói A cùng sửa dòng `test:game` — gộp bằng cách **giữ test của gói mạng rồi NỐI 6 test leak của gói A vào cuối chuỗi** (thứ tự đã dùng ở cây ghép: `travellog, gpumeter, ioslite, mats, lmevict, lmint`).
2. `main.js`, `stations.js`, `en-ui.js`, `zh-ui.js` **tự gộp sạch** với ba gói (bộ sự kiện) — nhưng điểm «ngất» `main.js` ≈:1967 nằm tiếp giáp hunk iOS `@@ -1954,7`: merge có kiểm, không tự rebase đè.
3. **docs-gen đo ở cây chính:** cây ghép/nhánh A không có `docs/game` — chạy lại docs-gen và `docs:check` trên cây chính sau khi áp; 3 module mới đã vào regex chương 30.
4. **Đăng ký `WORK_RULES.md` §1/§3 trước khi sửa** bất cứ file nào ở cây chính; `crashlog.js`, `lean.js`, `assets.js`, `worker/*`, `tex-idle.js` đang bị giữ — gói A cố tình né (0 dòng), giữ nguyên trạng thái đó khi áp.
5. **Đối chiếu đỉnh bàn giao:** xác nhận commit test 3b (hoặc thiếu nó) với phiên điều phối trước khi quyết định áp `e1c5878` thuần.
6. Sau khi áp: chạy `npm run test:game` (đủ 6 test leak), rồi mới hẹn bộ kiểm định độc lập điền §9; **không deploy** trước khi §9 có số và không finding cao/medium.
