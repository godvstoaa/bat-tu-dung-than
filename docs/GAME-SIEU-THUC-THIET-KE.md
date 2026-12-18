# HUYỀN QUÁN — THIẾT KẾ NÂNG ĐỒ HOẠ SIÊU THỰC TOÀN THẾ GIỚI

> Ngày chốt: 2026-11-16. Art director: quyết bằng con số perf cứng, mọi mục ghi lý do.
> Đầu vào: audit 6 vùng (thucvat / sinhvat / anhsang / vatly / vatpham + diahoc bỏ trống) nhìn bằng mắt + code,
> và bộ kỹ thuật nghiên cứu (foliage / water / sky / creatures / juice / budgets) kèm theo ask.
> Mọi tham chiếu `file:line` đã đọc lại trong phiên này — không đoán.

## 0. Nguyên tắc chốt

1. **Không phá hạ tầng tốt sẵn có** — instancing toroidal của cỏ (`grass.js`), 3 tầng near/mid/impostor của rừng
   (`forest.js:12-16`), pipeline LOD `.vc/.vc2/.bk` (`assets.js:141-178`), nhân bản per-child `instanceModel`
   (`assets.js:246-301`), mùa `SEASON_LOOK/uSparse` (`citydress3d.js:210-249`), ACES + exposure theo đêm
   (`render3d.js:132,926`), PMREM từ Sky (`world3d.js:50-64`). Tất cả giữ nguyên vị trí, chỉ nâng nội dung.
2. **Ngân sách cứng** (mục 5): thêm ≤150 lệnh vẽ, ≤900k tam giác. Cỏ chỉ bật mid/high. Mọi thứ tắt được bằng
   `lowQuality` (`render3d.js:880`) hoặc `reduced`.
3. **Assets ≤10, Blender thủ tục** theo đúng đường ống `lib_*`: export gốc → `scripts/blender-bake.mjs`
   (Blender headless + bake-lod.py + gltf-transform meshopt/WebP → `<id>.bk.glb`) → `scripts/meshy-vclod.mjs`
   (`.vc` ~vertex color nướng, `.vc2` ~2,5k). Không Meshy credit, không dependency mới.
   **ĐIỀU KIỆN TIÊN QUYẾT (vá bắt buộc trước khi bake 7/10 asset có card alpha):**
   `scripts/blender/bake-lod.py:95` đang tạo ảnh nướng `alpha=False`, bake DIFFUSE `pass_filter={'COLOR'}`,
   rồi thay toàn bộ bằng 1 Principled không đặt blend → kênh alpha + alphaMode bị GIẾT, mọi card lá
   alpha-test vỡ. Phải vá: `bpy.data.images.new(..., alpha=True)`, bake giữ kênh alpha (COLOR + emission
   của alpha không cần — alpha lấy từ kết cấu), material nướng `blend_method='CLIP'` (threshold 0.5),
   giữ Double Sided (`use_backface_culling=False`), exporter GLTF ra `alphaMode:'CLIP'`.
   Không vá thì asset #1–4, #6, #7 không dựng nổi.
4. **Chẩn đoán then chốt từ audit** phải được trả lời bằng số:
   - rừng thưa 0,09 cây/1000 m² (lưới 41 m — `terrain-mesh.js:100-105`) → lưới 2 tầng 14 m quanh người chơi;
   - tán là thẻ phẳng canvas 256² không normal (`trees.js:42-81,129-141`) → cây GLB card 2 mặt + vỏ normal;
   - cỏ cắt đột ngột ở 22–34 m (`grass.js:98-101`) → blade 3-tri mảnh hơn, mật độ cao hơn, mép fade trên splat;
   - impostor Lambert lệch màu (`forest.js:93-96`) → impostor Standard + envMap + wobble gió;
   - hồ sen `normalScale 0.09, opacity 0.9, envMapIntensity 0.55` (`water3d.js:70`) → 0.28 / 0.78 / 0.9 + gợn chạm;
   - đèn không bóng, không godray, không AO; đêm «xám sáng» do exposure 1.2 (`render3d.js:924-926`);
   - đáp đất = 0 phản ứng (`motion.js:171`), bụi chân/sfx chân = 0 (`audio.js` chỉ bell/knock/rattle/splash/paddle);
   - chim hạ giới = 0, hạc = 9 đỉnh / **3 tam giác** dẹt (`heaven3d.js:85-92`), cá hồ gần như vô hình (`lotus.js:96-102`).

---

## 1. ASSETS (10) — Blender thủ tục, quyện pipeline `lib_*`

Quy ước chung mọi asset (bắt buộc, để khớp `treeGeo()`/`buildInstanced()` đã có):
- **Gốc (0,0,0) = ĐÁY vật**, trục +Y lên, mặt trước về +Z, không xoay sẵn, đơn vị = mét.
- Mỗi biến thể là **mesh con riêng, tên rõ** (`variant_a/b/c`, cây: `trunk` + `foliage` tách nhóm) —
  `buildInstanced()` tạo 1 InstancedMesh/mesh con nên tách đúng sẽ cho LOD và nhuộm mùa đúng tầng.
- Vertex color nướng sẵn (albedo trung bình) — bậc `.vc/.vc2` đọc màu đỉnh, không cần texture.
- Chạy `node scripts/blender-bake.mjs <id>` với `TRIS`/`TEX` theo bảng (SAU khi vá alpha ở §0.3);
  cây phố thêm bước vclod để có `.vch/.vc/.vc2` khớp `TREE_TIERS` (`citydress3d.js:120`).
- **Bậc dùng cho rừng gần là `.bk` (1.200 tri), không phải bản gốc**: bản gốc 1.9–2.6k chỉ là NGUỒN bake
  + bậc `.vch` phố (16 m). Đây là van an toàn ngân sách — thấy ở §5.

| # | id | Tên | kind | dims (m, scale 1) | triBudget (bản gốc/instance) |
|---|---|---|---|---|---|
| 1 | `lib_tree_pine3d` | Thông Hoàng Sơn tầng mây | tree | H 12–14, tán Ø 5–6, gốc Ø 0.4 | 2600 |
| 2 | `lib_tree_broad3d` | Cây tán rộng thung lũng | tree | H 9–11, tán Ø 6–7, 3–4 chùm | 2400 |
| 3 | `lib_tree_willow3d` | Liễu rủ thật | tree | H 6–8.5, tán rủ dài 3–4.5 | 2200 |
| 4 | `lib_tree_peach3d` | Đào/anh đào hoa 5 cánh | tree | H 4–5.5, tán Ø 3.5 | 1900 |
| 5 | `lib_shrub_under` | Bụi dưới tán ×3 biến thể | bush | H 0.5–1.5, Ø 0.8–1.4 | 300/biến thể |
| 6 | `lib_flower_meadow` | Cụm hoa đồng cỏ | flower | H 0.25–0.5, Ø 0.35 | 120 |
| 7 | `lib_lotus3d` | Sen + bèo mặt nước | waterplant | lá Ø 0.42 (mép úp 2.5 cm), hoa H 0.35 | lá 80 / hoa 300 |
| 8 | `lib_rock_boulder` | Tảng đá granit ×2 | rock | 1.2–3.0 Ø, H 0.8–1.8 | 900 |
| 9 | `lib_rock_pebble` | Cụm sỏi bờ | rock | Ø 0.6–1.0 (5–7 viên 0.1–0.3) | 150 |
| 10 | `lib_bird_swallow` | Chim én/se sẻ — cánh rời | bird | thân D 12 cm, sải cánh 0.3 | 60 (cánh 2×12) |

### blenderHints chi tiết từng asset

**1. `lib_tree_pine3d`** — 2 biến thể (`variant_a` thẳng, `variant_b` nghiêng 6° + 1 cành khô gãy).
Thân: curve Bezier 5 điểm cong nhẹ (không thẳng tắp), radius taper 0.42→0.08, convert mesh 8 cạnh,
Displace modifier (noise texture, strength 0.04) cho vỏ gồ ghề. Vảy vỏ: material procedural —
Noise Texture (scale 6) → ColorRamp đỏ-nâu `#5c4636→#8a6a4a`; **bake albedo 1K + normal 1K** (bake Multi-Resolution,
strength normal 1.2) cho thân — đây là thứ thay canvas 128×256 (`trees.js:22-39`). Tán 7–9 «tầng mây»:
mỗi tầng là 4–6 **card lá 2 mặt (plane 2 tam giác) xếp ngang gần phẳng, alpha-test** (texture chùm kim 1K vẽ trong
Blender: 40–50 kim toả tâm, gốc tối ngọn sáng, alpha mượt radial mép — thay needleTexture 256²), card xoay yaw
ngẫu nhiên quanh tâm tầng, bán kính giảm dần lên đỉnh. **Bóng theo alpha**: export giữ alpha channel; code gắn
`customDepthMaterial` có cùng displacement gió (mục 2.1). Không cần cành mesh riêng ngoài 2 cành thấp.
TRIS=2600 gốc; bake `.bk` TRIS=1200; vclod `.vc` 900, `.vc2` 350.

**2. `lib_tree_broad3d`** — thân nứt dọc xám: các đường nứt = texture procedural (Wave texture + ColorRamp
`#60583e→#8f887a`, khe nứt tối `#3a332a`), bake albedo+normal. Thân chẻ 3–4 nhánh cấp 1 (mỗi nhánh 1 curve riêng
thon dần), mỗi nhánh 1 chùm tán = 10–14 card lá elip 2 mặt xếp **bán cầu** (không phẳng như thông), pháp tuyến card
hướng ra từ tâm chùm (làm trong Blender bằng node: normal = normalize(pos − center)). Mỗi card màu đỉnh biến thiên
lục-vàng ±15% (vertex color paint per-card). Tán phải kín từ 5 m: card trong bán kính 0.55R (rỗng lõi là lỗi audit
cũ). TRIS=2400; `.bk` 1100; `.vc` 850; `.vc2` 320.

**3. `lib_tree_willow3d`** — thân nghiêng nhẹ 1 curve, 5–6 cành cấp 1 vươn ngang 2.5–3 m rồi rủ xuống;
mỗi cành mang 8–12 **dải lá rủ** (card dọc cao 1.8–3 m, rộng 0.25 m, 3–4 tam giác/dải cho rủ cong sẵn trong
hình học — bậc 2 đỉnh giữa thụt vào). Lá liễu hẹp dài (texture 1K: 200+ lá liễu 8×1.5 px vẽ theo chiều dọc,
gradient gốc tối). Màu đỉnh xanh vàng nhạt `#7a9a4a±12%`. Gió sẽ dập dềnh dải mạnh hơn tán (mục 2.1 hệ số riêng
`uAmp` 1.6×). TRIS=2200; `.bk` 1000; `.vc` 800; `.vc2` 300.

**4. `lib_tree_peach3d`** — thân xoăn 2 đường cong chéo nhau (kiểu đào thế), vỏ bóng tối nâu đen nhánh,
thô ít nứt. **Hoa tách nhóm mesh `foliage` riêng khỏi `trunk`** để mùa đông giữ hoa (khớp `SEASON_LOOK.dong = [null,0,0]`
cho đào — `citydress3d.js:211`). Hoa = card 2 mặt texture cánh đào 5 cánh (1K, cánh hồng phấn `#f2b8c6`,
tim vàng, alpha-test), chùm 3–5 hoa/card giả lập thể + 20% card là lá non xanh. Mật độ hoa THỈNH thoảng thưa
(audit: «hoa hồng phấn THƯA») — 60–80 card/cây. TRIS=1900; `.bk` 900; `.vch` 1600; `.vc` 700; `.vc2` 260.

**5. `lib_shrub_under`** — 3 mesh con: `fern` (dương xỉ: 6–9 lá xẻ lông chim, mỗi lá 1 card xẻ 2 tam giác,
cong lên, xanh đậm `#3e5e2e`), `weed` (bụi dại hoa trắng/vàng: 12–18 cành cong, đầu cành 3–5 hoa bé 0.02 m
card tròn, `#e8e4d8`/`#e8c85a`), `bamboo_shoot` (trúc non: 3–5 culm mảnh Ø 0.02 cao 0.8–1.4 + 4–6 lá tre card hẹp).
Mỗi biến thể gốc đáy (0,0,0), 300 tri. Loader tách 3 con thành 3 geometry rải riêng (tiền lệ tách/merge mesh con:
`citydress3d.js:127-147`). Bake chung `.bk` 1 file; vclod tách 3 file `.vc/.vc2` (script chạy per-mesh — mở rộng
5 dòng trong meshy-vclod.mjs).

**6. `lib_flower_meadow`** — 1 cụm = 5–8 cây hoa thân thấp: 3 kiểu hoa trong 1 cụm (mẫu đơn hồng 5 lớp cánh,
cúc vàng tâm nâu, hoa dại trắng 4 cánh), mỗi hoa là card 2 mặt 0.06–0.1 m + thân 1 Ribbon 2 tam giác cong nhẹ
xanh. Thay hoàn toàn «ngọn cỏ tô màu» 1.5% (`grass.js:119`). Card alpha-test, tâm hoa đậm mép nhạt.
TRIS=120/cụm (≈18 tri/hoa). `.vc2` 60.

**7. `lib_lotus3d`** — mesh con: `leaf` (lá sen ÚP MÉP thật: circle 14 cạnh, viêng nhấc lên 2.5 cm theo parabol,
khuyết 1 rẻo 55°, **gân 9 tia** bằng geometry — rãnh mỏng 1 tri/tia hoác màu đậm hơn 20%, mặt trên xanh wax
`#3a6e34` roughness 0.35, mặt dưới tím nhạt), `leaf_young` (lá cuộn cone tẹt), `flower` (2 vòng cánh: ngoài 8 cánh
nhọn dài 0.14 m cong lên 35°, trong 6 cánh ngắn hơn, tim vàng đài sen — cánh là card 2 mặt cong sẵn HÌNH HỌC,
không sphere xé — thay `lotus.js:30-38`), `bud` (nư chùy hồng), `duckweed` (bèo junk: 5–9 đĩa bé 0.02–0.05 m
xanh lime, nổi rải). Gốc y=0 = MẶT NƯỚC. Bake albedo + roughness map (lá roughness thấp có giọt — vẽ 6–10 đốm
specular trắng trong roughness map). TRIS: lá 80, hoa 300, nư 60, bèo 30.

**8. `lib_rock_boulder`** — 2 biến thể: `a` tảng nằm (ico-sphere subdiv 2, Displace noise 0.25, scale (1.4,0.8,1)),
`b` hốc đá dựng (đáy phẳng cắt bo, vai vẹo). Flat-shading (shade flat + tính normal) cho mặt gãy granit;
vertex color: xám `#7d786e` ± noise, **viền rêu** ở ⅓ dưới (mix xanh rêu `#5a6e42` theo world-Z trong geometry nodes
trước khi bake màu). TRIS=900/biến thể. `.vc2` 250.

**9. `lib_rock_pebble`** — 1 cụm 5–7 viên đá tròn 0.1–0.3 m, nửa chìm nghĩ được ven bờ (đáy y=−0.05),
màu xám-bụi 3 tông + 1 viên nâu gỉ. TRIS=150. `.vc2` 60.

**10. `lib_bird_swallow`** — **thân 1 mesh + 2 CÁNH MESH RỜI, mỗi cánh origin đặt tại KHỚP VAI** (biến đổi
rotate X quanh origin = vỗ thật, không scale-Y ép dẹt như hạc `heaven3d.js:92`). Thân: thoi 12 cm 60% trọng lượng
đuôi (đuôi én chạc dài 6 cm, 2 tam giác), đầu + mỏ tí hon trong chính mesh thân, 48 tri. Cánh: mỗi cánh 12 tri,
dài 14 cm, cong nhẹ lườn buồm, **pivot origin (0,0,0) đúng điểm vai** — export GLTF giữ origin object.
3 biến thể màu = 3 material slot đặt tên `plumage` (én xám-thẫm `#2a2622` bụng trắng, sẻ nâu đỏ lưng `#8a5a3a`,
bồ câu trắng đục `#d8d5cc`). Mắt chấm đen 2 tri. Tổng 60 tri/con.

> Chim hạc Thiên Bàn **không làm asset mới**: nâng cấp tại chỗ trong `heaven3d.js` bằng cùng hệ flap
> (mục 3.8) — 6 con, giữ ngân sách nguyên.

---

## 2. SHADER WORK (5 mảng, đều `onBeforeCompile` — giữ MeshStandard để khỏi mất bóng/fog/IBL)

### 2.1 Gió lá thống nhất — WIND-V2 (áp cho MỌI foliage instance)
Hôm nay có 3 hệ gió lệch nhau: rừng `windU` chỉ tán y>2.5 biên độ 0.016 (`forest.js:21-39`), phố `WIND`
biên độ 0.016 theo `smoothstep(0.35,1,y)` (`citydress3d.js:251-260`), cỏ có gust riêng (`grass.js:104-106`) —
audit đo pixel-diff 3.67% chỉ vùng tán, thân đứng im.

Chốt: **một module `wind.js` xuất 1 uniform object dùng chung** `{ uT, uDir: Vector2(đã normalize), uGust }`
(từ `water3d.js wind(t).a` lấy hướng gió thật của thế giới — sông và lá cùng một chiều). Inject vào mọi vật liệu
foliage (rừng gần/mid, cây phố GLB qua `windMat`, bụi, hoa, liễu) sau `#include <begin_vertex>`:

```glsl
#ifdef USE_INSTANCING
  vec3 wip = instanceMatrix[3].xyz;
#else
  vec3 wip = vec3(0.0);
#endif
float ph = dot(wip.xz, vec2(0.131, 0.173));
float h  = clamp(position.y / uTreeH, 0.0, 1.0);        // uTreeH = 1 với cây phố (đã chuẩn hoá cao=1)
float gust = sin(uT * 0.37 + wip.x * 0.021 + wip.y * 0.013) * 0.6 + 0.4;
float sway  = (sin(uT * 1.3 + ph) * 0.020 + sin(uT * 3.9 + ph * 1.7) * 0.008) * uAmp * h * h * gust;
float jit   = sin(uT * 6.3 + ph * 3.1 + position.y * 5.0) * 0.015 * uAmp * h;   // lá rung tần cao
transformed.x += uDir.x * sway + uDir.y * jit;
transformed.z += uDir.y * sway - uDir.x * jit;
```

- `uAmp`: tán thường 1.0, **liễu 1.6** (dải rủ dập dềnh), bụi 0.6 (cây thấp bẻ ít vì h²), impostor xa 0.35
  (wobble UV — thấy hàng rừng xa thở, hết «đứng im»).
- **Thân cũng lay**: vùng y < 0.25·uTreeH thêm `sway * 0.12` (thân bẻ theo chóp ít) — hết mâu thuẫn
  «tán xô thân đứng».
- **customDepthMaterial đồng bộ**: mọi material có gió phải gắn `MeshDepthMaterial` (RGBADepthPacking, map+alphaTest
  nếu có) với CHÍNH XÁC đoạn GLSL trên và cùng object uniform — không thì bóng lá lắc lệch ngọn
  (cảnh báo kinh điển, kỹ thuật mục foliage #3). Cây phố dùng sẵn `.vc` làm bóng (`assets.js:255-265`) —
  patch cùng displacement vào material của bộ bóng.
- Season `uSparse/uSeasonTint` (`citydress3d.js:219-249`) giữ nguyên, gắn thêm vào uniform chung.

### 2.2 Cỏ blade 3-tam-giác + bend người đi (nâng `grass.js`, giữ toroidal + field bake)
- Geometry blade mới: **3 tam giác** (2 đốt): (±w/2,0)→(±w·0.3, 0.62h)→(0,h); `uv.y` 0→1 làm hệ số bẻ;
  khóm 4 blade (mid) / 4 blade cao hơn 12% (high). Khóm mới = 12 tri. **Số đo lại cho đúng** (gạch đầu của
  bên duyệt): hệ cũ SEG=3 → mỗi blade **5 tri / 7 đỉnh** (`grass.js:21-41`) → khóm 5 blade = 25 tri / 35 ĐỈNH;
  high hôm nay = 18.000 khóm × 5 blade × 5 tri = **450k tri** (630k là ĐỈNH, không phải tam giác; 90k blade).
  Hệ mới: 18k khóm × 4 blade × 3 tri = 72k blade = **216k tri → ròng −234k tri** (blade giảm 90k→72k nhưng
  mỗi blade mảnh/high hơn 12% + jitter ±30% nên nhìn dày hơn; khe do bụi + hoa lấp — mục 4.3).
- Chiều cao ngọn 0.22–0.64 m giữ; **thêm jitter scale ±30% + yaw đủ tản** (kỹ thuật foliage #5) để nhìn dày
  mà không tăng tri.
- Bend người đi: mở rộng `uPlayer` sẵn (`grass.js:107-113`) thành `uPlayer + uPlayerVel` (vector vận tốc
  main.js đã có speed/heading): ngọn rạp **theo hướng chạy** thêm `push = normalize(uPlayerVel) * min(1, |v|/4) * 0.6`
  thay vì chỉ đẩy ra xa vị trí — cỏ «xòe sau lưng» khi sprint.
- **Chống cắt đột ngột ở mép 34 m**: trong fragment terrain (`world3d.js` map_fragment), trộn thêm trọng số
  «cỏ xa»: khi `vSplat.x` thắng thế, nhân tông về đúng dải màu trung bình của blade (`#3a5a1e→#6a8a2e` theo dry)
  với hệ số `smoothstep(uRadius*0.9, uRadius*1.6, dist(camera))` — mép cỏ thật mờ dần thành splat đậm màu hơn,
  hết vệt tròn cắt. (Splat cỏ layer 0 hiện chỉ `#4e6230` nhạt.)
- Hoa giả 1.5% (`grass.js:119`) **xoá** — thay bằng `lib_flower_meadow` instance thật (mục 4.3).
- Gate: `low` → `mesh.visible = false` từ đầu (không compile shader); `mid/high` bật. `setDensity(k)` giữ
  (`grass.js:171`) cho hạ bậc động.

### 2.3 Nước upgrade — hồ sen + gợn chạm (không mirror pass)
Quyết định kiến trúc (khớp kỹ thuật water #1): **KHÔNG dùng Reflector/Water addon** — cả hai render toàn cảnh
lần 2 trong `onBeforeRender` = gấp đôi draw call, phá ngân sách 150. Phản chiếu «giá rẻ» = envMap PMREM có sẵn
(`scene.environment`, `world3d.js:62`) + fresnel tự nhiên của MeshPhysical. Cụ thể trong `water3d.js`:

1. `kind:'pond'` bỏ override lăn tăn: `normalScale 0.09→0.28`, `opacity 0.9→0.78`, `envMapIntensity 0.55→0.90`,
   `roughness 0.10→0.07`, `color #24493c→#1d4a44` (thấy cá + phản chiếu đèn/lan can — audit anhsang ảnh 11).
2. **Màu sâu/nông**: pond vốn nằm trong ao nhỏ — thêm uniform `uShore` tính lúc build mesh
   (`waterSurface() lotus.js:57` đã có lưới ≤1.2 m/ô): `aShore = clamp((yWater − yTerrain)/1.2, 0, 1)`,
   fragment `mix(shallowCol, deepCol, aShore)` cùng công thức world water (`world3d.js:329-330`).
3. **Foam bờ**: inject sau `#include <dithering_fragment>` — `foam = smoothstep(0.30, 0.02, vShore +
   sin(vWPos.x*3.1 + vWPos.z*2.3 + uT*1.4)*0.06); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.92), foam*0.55);`
   (kỹ thuật water #4 — bake theo attribute, không depth texture).
4. **Gợn khi chạm — uRipples[8]**: thay/nâng pool 24 ring mesh (`render3d.js:761-767`): uniform mảng
   `vec4 uRipples[8]` (x, z, t0, amp), mỗi lần `spawnRipple()` ghi vào slot vòng; vertex shader pond cộng
   vào `wvH()`: `float rd = distance(vWP, r.xy); float rk = fract((uT−r.z)/1.6); float ring = smoothstep(0.5,0.0,abs(rd − rk*1.4)) * (1.0−rk) * r.w; transformed.y += ring*0.03;`
   và map normal thêm `-dRing` theo gradient — gợn LÀM MÉO mặt nước thật (audit vatly: «gợn không làm méo mặt nước»).
   Giữ 8 ring mesh mỏng cho tóe (nhìn rõ hơn) song song, nhưng số lượng hạ 24→8.
   **Lưu ý modul hoá**: `waterMaterial` cache theo key (`water3d.js:48-50`) — override pond đổi MỌI hồ cùng lúc
   (đúng ý nâng toàn bộ), nên `uShore` (mục 2) và `uRipples[8]` phải đặt vào **`SHARED_UNIFORMS`
   (`water3d.js:10`)** dùng chung mọi mặt nước, KHÔNG tạo per-key — nếu không 2 hồ lệch nhịp gợn/foam.
5. Normal procedural 2 lớp đã có sẵn khung (`water3d.js:62-67`) — chỉ đổi scale/velocity theo số mới.

### 2.4 Tone ACES + fog exp2 màu trời theo giờ + AA
- ACES giữ nguyên (`render3d.js:132`); **đêm bớt «xám sáng»**: `toneMappingExposure 0.82+0.38·night →
  0.78+0.22·night` (mục tiêu vùng ngoài đèn tối dần thật), hemi đêm hạ 15%, thêm fill lam lạnh
  `#1a2440` cường độ 0.12 lúc night>0.6 (audit anhsang medium «đêm không tối thật»).
- **Fog linear → FogExp2**: thay `THREE.Fog('#d8cbb0',190,1700)` (`render3d.js:142`) bằng
  `scene.fog = new THREE.FogExp2(L.fog, density)` cập nhật trong `applyTime` — **màu lấy đúng L.fog của bảng
  KEYS** (`render3d.js:95-108` đã có 8 mốc màu theo giờ — không cần bảng mới); density: ngày 0.00085
  (mù 99% ≈ 2.5 km, thấy dãy núi 3 lớp), hoàng hôn 0.0011, đêm 0.0014. Đổi màu fog ↔ chân trời liền mạch
  (fog màu = L.mid nên không còn «đường nối trời-fog» — audit ảnh 10).
- **SMAA**: composer hiện không MSAA (EffectComposer RT không `samples` — audit anhsang). Thêm
  `SMAAPass` sau `OutputPass` (`render3d.js:294-297`) khi `quality==='high'`, **NHƯNG gate theo fps đo**:
  chỉ bật khi fps trung bình cửa sổ 3 s (dùng sẵn `fpsAcc/fpsN` của kill-switch, `render3d.js:1501-1503`)
  > 50, tắt lại khi < 42; `degrade ≥ 1` → SMAA off (bậc 1 đã hạ pixelRatio 1×, :1509).
  **pixelRatio high GIỮ 1.5** (`render3d.js:888`) — KHÔNG nâng min(DPR,2): nâng 2× = +78% điểm ảnh,
  cộng 2 pass SMAA là mục đốt ngân sách lớn nhất toàn thiết kế (lớn hơn cả cỏ + cây), máy 56 fps vào game
  là tụt ngay bậc. Mid: bật bloom nhẹ (strength 0.22, threshold 0.98 — chỉ trời/trăng) để máy tích hợp
  không trắng hoá, high giữ bloom 0.28 nhưng **đêm nâng strength 0.5·night, threshold 0.88·(1−0.1·night)**
  cho đèn lồng thật sự nở (audit: đèn chỉ chấm cam).
  (Bên duyệt đã chạy xác nhận: quality high với bloom bật, cảnh có ≥5 hệ onBeforeCompile cùng sống,
  0 lỗi shader — terrain `world3d.js:82`, cỏ `grass.js:74`, nước `world3d.js:291`, rừng `forest.js:24`,
  phố `windMat` — nên thêm SMAA sau OutputPass không xung đột cấu trúc; bloom đọc buffer linear trước
  tone-map nên threshold đêm 0.88 vẫn đúng không gian.)
- Godrays + đèn đêm: xem mục 3.9/3.10 (juice) vì dùng billboard + flicker, không postprocessing.

### 2.5 Godrays & đèn đêm (rẻ, 0 pass)
- **Godray mặt trời**: 6–8 plane dài (elip tủa từ tán/cột xuống đất, texture gradient canvas trắng→trong suốt),
  `MeshBasicMaterial({ blending:Additive, transparent, depthWrite:false, fog:false })`, mỗi khung
  `opacity = smoothstep(0.2, 0.85, dot(cameraDir, sunDir)) * 0.5` — chỉ hiện khi NHÌN VỀ mặt trời
  (kỹ thuật sky #4). Đặt tại rừng Bắc, cổng Sơn Môn, đại lộ. Chỉ high.
- **Đèn đêm**: (a) 1–2 PointLight gần nhất trong pool bật `castShadow` (mapSize 512, camera 6 m) — đèn lồng
  có bóng thân lên cột; (b) blob shadow mờ (đĩa radial alpha 0.35, scale 1.5 m) dưới mỗi đèn lồng trong
  `LIGHTS` (lights.js) khi đêm — 0 lệnh vẽ thêm vì gộp 1 InstancedMesh cho mọi blob; (c) flicker:
  `glowAll` nâng theo `emissiveIntensity *= 1 + 0.18·sin(t*11+hash(L)) + 0.08·noise` — ngọn đèn «thở»
  (audit: «glow tĩnh»).

---

## 3. JUICE WORK — từng ĐỘNG TÁC → hiệu ứng (theo audit vatly/sinhvat, ưu tiên cái đã có pool)

| # | Động tác | Hiệu ứng | Nguồn móng có sẵn |
|---|---|---|---|
| 3.1 | **Đáp đất** (air→ground, vy<−4) | Burst bụi vòng (6 hạt InstancedMesh nở 0.5 s) + camera shake 150 ms biên 0.05 + `buzz('medium')` + sfx `thump`; riêng hạ từ bay (`FS.LAND→OFF`) bản nặng ×2 + rung FOV 5° 0.3 s | hook tại `motion.js:165-172` (chèn `p.landV = p.vy` trước khi zero); DUST raze là proof-of-concept (`raze.js:89-108`); haptics `buzz` main.js:764 |
| 3.2 | **Đi bộ/chạy** | Bụi chân theo CHẤT NỀN: gọi thẳng **`groundAt(x, z, h, slope, GA)` trên CPU** (`terrain-mesh.js:23` — GA[0] cỏ, GA[2] đá, trong thành/`oo<6` = đất nện) mỗi nhịp bước — KHÔNG đọc `uField` (đó là DataTexture trên GPU, không đọc lại được mỗi bước chân); gỗ = `platformTop` trong phòng/đèn. 2 hạt/bước + sfx `step(vol)` pitch đổi theo nền; timer chung 0.36 s của `stepFx.step()` (`render3d.js:534`) | stepFx pool 24 (`render3d.js:524-543`); noise brown + lowpass theo khung `paddle()` (`audio.js:93-101`) |
| 3.3 | **Chạm nước / hái sen** | `spawnRipple(x, waterY, z, 0.5, 1.2)` ×2 lệch 0.15 s + `playSplash(0.12)`; gợn giờ làm méo shader (mục 2.3.4) | pool ripple + splash đã wired (`render3d.js:766, 1052-1054`) |
| 3.4 | **Ngồi bồ đoàn** | Đệm lún spring damped: state {v,s}, kick `v=−1.4` lúc ngồi, `scale.y = 0.82+0.18·s`, hồi về 1; nhân vật hạ cùng hệ số — hết «lơ lửng» (audit) | `SEAT_HIP=0.27` characters.js:21; pose ngồi main.js:331 |
| 3.5 | **Đèn lồng lắc** | Pendulum: geometry translate −y pivot tại móc; `rot.z = amp·(0.12·sin(t·1.8+ph) + 0.05·sin(t·3.1))`; amp nền 0.25, người tới <1.5 m hoặc gust>0.8 → amp 1 rồi `*= exp(−dt·0.7)` | cây đèn phố `G.post/G.lantern` citydress3d.js:43-45; uniform gust từ wind.js (2.1) |
| 3.6 | **Lá rơi** | InstancedMesh 100 lá (card 2 tri, màu theo loài), gravity 0.35 m/s + drift gió theo uDir; chỉ mùa thu/đông khi `uSparse>0` và quanh tán trong 40 m; mùa xuân chuyển thành cánh hoa hồng (petals 90 điểm sẵn là tiền lệ) | petals `render3d.js:475, 1279-1282`; mùa `seasonOf()` |
| 3.7 | **Khói hương curl** | Thay `vx,vz random` bằng pseudo-curl `vx=0.12·sin(y·2.1+ph), vz=0.12·cos(y·1.7+ph·1.3)` — khói xoắn lên | pool 90 sprite + spawn chu kỳ (`render3d.js:478-481, 1211-1216`) |
| 3.8 | **Đàn chim** (ổ Spencer) | 2–3 đàn × 40–60 con `lib_bird_swallow` InstancedMesh; đường nón xoắn ốc r 20–40 m cao 15–35 m quanh tâm ổ; flap **trong shader**: `transformed.y += sin(uT·9 + aPh) · max(0, abs(position.x)) · 0.55` với `aPh` InstancedBufferAttribute (cánh origin vai nên xoay; thêm v`transformed` xoay X ±40° theo cùng sin trong world CPU không cần — shader đủ); ẩn đêm (`L.night>0.5`); đàn né người: dịch tâm ổ 40 m khi player vào <r+30; hạc Thiên Bàn nâng cùng hệ + cổ cong (mesh mới 120 tri code-built, không GLB) | pattern onBeforeCompile + compose matrix skyLanterns (`render3d.js:1261-1268`); kỹ thuật creatures #1 |
| 3.9 | **Đom đóm** | Giữ hệ `flies` Points 220 (`render3d.js:474`) + thêm 2–3 cụm quanh đèn lồng ga/hồ sen bằng chính helper `points()` (`:465-473`) seed khác; nhấp nháy alpha `sin(t·1.3+phase)` lệch pha (hiện drift sin đã có `:1278`); tắt khi mưa | có đủ — chỉ thêm cụm |
| 3.10 | **Godrays/đèn** | Mục 2.5 | — |
| 3.11 | **Cá hồ sen + sông** | Hồ: mật độ `area/22 → area/9` (max 20/hồ lớn, `lotus.js:96`), bơi cụm quanh đám sen (thêm hút tâm cluster), **nhô đớp mồi** 8–14 s/lần: ripple 0.85 m + tia nước 0.3 s + tiếng 'plip'; bóng cá = decal tối ellipse alpha 0.25 dưới mỗi con; sông: 20–30 cá bé lóe tại bến Cùng Thông (tái dùng ripple) | cá IM sẵn (`lotus.js:98-103`), rings 3 (`:104`), ripple pool render3d |
| 3.12 | **Âm thanh ambient** | `audio.js` thêm 4 hàm theo đúng khung gate `enabled` + noiseBuffer: `step(vol,kind)` (brown noise 0.12 s, lowpass 340–480 Hz theo nền), `thump(vol)` (sine 90 Hz decay 0.15 + noise burst), `chirp()` (osc sine 2.8–4.2 kHz 3 nốt ngẫu nhiên cách 40 ms — chim đàn, gọi 1 lần/4–9 s khi đàn trong 80 m), `cicada(vol)` (sawtooth 4.5 kHz + AM LFO 120 Hz, envelope 0.9 s, chạy nền ban ngày gần rừng — kỹ thuật creatures #5) | khung bell/knock/splash/paddle (`audio.js:53-101`) |

Tất cả mục 3.1–3.12 bọc `if (lowQuality || reduced) return;` đúng như stepFx hiện nay (`render3d.js:535-536`).

---

## 4. LAYOUT PLAN — rải ở đâu (GIỮ instancing + LOD tier sẵn)

### 4.1 Rừng (thay `treeList()` 1 lưới 41 m → 2 tầng, giữ `createForest` 3 bậc)
- **Tầng thô (có ngay từ Worker)**: giữ lưới 41 m như hôm nay cho toàn thế giới (`terrain-mesh.js:100-105`) —
  dùng làm nguồn impostor xa như cũ, tổng ~6.5k cây giữ nguyên ngân sách impostor.
- **Tầng mịn (mật độ gần)**: trong bán kính 320 m quanh người chơi, thêm lưới **14 m** với seed = hash chunk 256 m
  (ổn định khi đi lại, tính tiếp tục trong `forest.update` khi đổi chunk — cây mới sinh cùng luật `treeDensity`).
  **Bẫy phải chặn (bên duyệt chỉ ra)**: `treeDensity` KHÔNG kiểm tra đường — lưới 41 m hôm nay ăn thêm điều kiện
  `roadAt(px,pz) < 2.5 → bỏ` ở `terrain-mesh.js:109`. Lớp mịn 14 m PHẢI copy nguyên điều kiện roadAt này
  (dùng `makeRoadSampler` sẵn trong `terrain-mesh.js:97`) kẻo cây mọc giữa đường/quảng trường ngoài thành;
  CLEARINGS đã nằm sẵn trong `treeDensity` (`terrain.js:211-213`) nên khỏi lặp.
  Mật độ rừng gần tăng 0.09 → ~0.7–1.1 cây/1000 m² vùng dày (audit «như công viên» → rừng thật).
- **Vùng loài** (chọn theo h + slope + nước — đều có sẵn hàm): `pine3d` khi h>140 hoặc slope>0.35 (núi tông môn);
  `broad3d` thung lũng (`terrain.js regionAt valley`) và mọi vùng còn lại h<140; **trúc non/trúc bụi ven sông**
  khi `waterAt(x,z)` trong 25 m → dùng biến thể `bamboo_shoot` của bụi (không cần model tre riêng — tiết kiệm 1 asset);
  vành đai núi cao 250–330 m: mật độ giảm dần + chỉ pine nhỏ scale 0.6 (chuyển tiếp rừng–tuyết, audit low).
- **LOD tier giữ nguyên khung** `FOREST_Q` (`forest.js:12-16`): near dùng geometry **`.bk` 1.200 tri** gộp
  (2 loài × 2 biến thể, bark+foliage 2 draw/species — cấu trúc IM hôm nay giữ), mid dùng `.vc` gộp
  (nMid high 700→480), xa impostor bake sẵn — **impostor đổi `MeshLambert → MeshStandardMaterial` +
  `envMapIntensity 0.6` + tint mùa theo `SEASON_LOOK`** để hết lệch màu gần/xa (audit thucvat medium),
  kèm wobble gió 2.5.1. **QUYẾT: mid TẮT bóng** (hôm nay `forest.js:92` cho mid foliage đổ bóng khi high —
  đổi thành castShadow=false mọi bậc): bóng chỉ lấy từ near `.bk`; lượt bóng đỡ ~420k tri/khung so với
  thiết kế mù.

### 4.2 Cây phố (giữ `TREE_SP/TREE_TIERS/instanceModelLod`)
Map 7 loài về 4 model thật: `dao/anhdao → lib_tree_peach3d`, `lieu → lib_tree_willow3d`,
`hoe/du/phong → lib_tree_broad3d` (khác biệt bằng seed scale/yaw + `SEASON_LOOK` — phong đông đỏ `#5e2a1c` sẵn,
hoè hè xanh sâu), `tung → lib_bonsai` giữ. **Bỏ hẳn cơ chế RECOLOR nhuộm HSL** cho 3 loài mới (silhouette thật
khác nhau — audit ảnh 4 «bệt đồng nhất»). TREE_TIERS giữ `[['hi','vch',16],['near','vc',45],['far','vc2',150]]`.

### 4.3 Hoa đồng cỏ + bụi (trường density sẵn của grass)
- **Hoa**: trong `grassSample` (`world3d.js:152-163`) — khi `d > 0.55` hash ô cho 6% ô (xuân 10%, hè 6%, thu 3%,
  đông 1%) 1 cụm `lib_flower_meadow`; scatter cục bộ toroidal cùng cơ chế `aInst` của cỏ (không hệ mới),
  chỉ mid/high, cap 500 cụm quanh người chơi.
- **Bụi dưới tán**: rải trong 60 m quanh player theo cùng trường: `fern` nơi dry<0.3 & dưới tán (dùng vị trí cây
  near làm tâm — vòng bán kính 2–4 m quanh gốc, đồng thời phủ «chân cây trống» audit), `weed` ven đường (roadAt<4 m),
  `bamboo_shoot` ven sông. Cap 360 cụm (high) / 200 (mid).
- **Vòng chân cây**: bụi + cụm sỏi 30% gốc cây rừng gần + 100% hố cây phố (dùng `lib_rock_pebble` scale 0.5 +
  tint đất) — không cần decal texture riêng, tiết kiệm ngân sách.

### 4.4 Đá
- `lib_rock_boulder`: slope 0.5–0.85 & h>140 (núi tông môn, đền Vân Ưu) 60 tảng; rìa rừng Bắc/Nam 30 tảng
  (cùng lưới 14 m, hash 8%); cap 90 active (xa thì co về 0 như cây).
- `lib_rock_pebble`: ven bờ — độ sâu nước 0.05–0.4 m từ `depthData` (`terrain-mesh.js:117`), dọc bến Cùng Thông,
  Nam Môn, chân cầu (mỗi đầu cầu 4 cụm cố định); cap 200 cụm.

### 4.5 Chim — 4 ổ spawn (đàn né người, ẩn đêm)
1. **Sân Sơn Môn + hồ sen** (0, 0 ±120 m) — đàn sẻ nâu 45 con, cao 15–25 m, vòng r 25 m — khách mới thấy ngay.
2. **Rừng Bắc** (0, −2480) — đàn én 60 con cao 30–40 m vòng r 40 m, bay xuyên tán.
3. **Hồ Cùng Thông** — đàn bồ câu trắng 40 con quanh bến + đảo nhỏ, cao 10–18 m (phản chiếu trên nước mới).
4. **Quảng Trường Huyền Thành** — đàn sẻ 40 con, 17h30 đáp thành hàng trên mái hiên quầy (state perch: mỗi con
   gán điểm mái gần nhất từ `platformTop`, flap dừng, lượn lức đầu). Hạc (6 con) giữ Thiên Bàn như cũ nhưng
   nâng geometry + flap thật (3.8).

### 4.6 Cá
- Hồ sen: mật độ mới `area/9` max 20; bơi hút cụm sen; đớp mồi ripple; bóng cá decal.
- Sông: 2 cụm × 15 cá lóe tại bến Cùng Thông + Nam Môn (chỉ ripple + tia, không mesh cá thường trừ khi camera
  <20 m — tái dùng IM cá hồ scale 0.5).

---

## 5. PERF BUDGET — CỨNG (đo bằng `renderer.frameStats()`, autoReset=false — có sẵn `render3d.js` export)

**Baseline đo thật (bên duyệt chạy headless trong phiên duyệt — KHÔNG phải máy 56 fps của người chơi;
cần đo lại bằng `game.html?fps` trên máy thật sau khi sửa):**
`QUALITY=high node scripts/shot-city.mjs http://127.0.0.1:5180/game.html`, đọc
`window.__hq.renderer.frameStats()` tại Sơn Môn (0,40) + rừng Bắc (0,−2480), `hqQuality=high` (composer+bloom bật),
0 lỗi shader:
- **Sơn Môn: 712 calls / 2.387 tris / 18 fps** · **rừng Bắc: 125 calls / 1.187 tris / 60 fps.**
- Kết luận của bên duyệt: trần «+38 lệnh vẽ» an toàn (rừng Bắc 125 → ~163); bản cũ của tài liệu này
  sai số ròng — đã tính lại dưới đây theo đúng thuật toán `tuftGeometry` (5 tri/blade, 35 là ĐỈNH/khóm)
  và số đo cây thủ tục pine 808 / leaf 290 tri.

### 5.1 Bảng tri — lượt CHÍNH (high, điểm xấu nhất: giữa rừng Bắc, 4 ổ chim + hồ trong tầm)

| Hệ | lệnh vẽ | tri hệ MỚI | tri THAY THẾ | RÒNG |
|---|---|---|---|---|
| Cỏ blade 3-tri (18k khóm × 4 blade) | 0 (giữ 1 mesh) | 216k (72k blade × 3) | **450k** (18k × 5 blade × 5 tri) | **−234k** |
| Rừng near `.bk` (150 cây × 1.200 tri) | 0 (thay 20 IM cũ) | 180k | ~99k (180 cây × ~550: pine 808/leaf 290 đo node) | **+81k** |
| Rừng mid `.vc` (nMid 700→480 × 850–900) | 0 | ~420k | 200–315k (700 × 290–808) | **+105…+220k** |
| Impostor tầng mịn (+~2.5k cây × 8 tri) | 0 | +20k | 0 | +20k |
| Bụi 3 biến thể (360) | 6 | 108k | 0 | +108k |
| Hoa đồng cỏ (500) | 2 | 60k | 0 | +60k |
| Tảng (90) + sỏi (200) | 6 | 81k + 30k | 0 | +111k |
| Sen/bèo/cá/chim/lá rơi mới | 10 | ~44k | ~27k (lotus cũ) | +17k |
| Bụi chân/lá rơi/blob đèn (IM gộp) | 3 | <2k | 0 | +2k |
| **TỔNG** | **≤38 mới** (trần +150) | **~1.14M gross** | ~0.78M bỏ | **RÒNG ≈ +270…+385k ≤ 900k ✓** |

Sửa sai bản cũ (ghi lại để không ai lặp): (a) «cỏ cũ 630k tri» sai — 630k là ĐỈNH, tri thật 450k,
tiết kiệm −234k chứ không −414k; (b) «nMid 700→480 đệm −250k» ngược chiều — `.vc` 850–900 tri DÀY HƠN
cây thủ tục 290–808 tri nên mid ròng **tăng** +105…+220k; (c) vì vậy ròng toàn thiết kế là **+270…+385k**
(tệ nhất cao hơn nếu giữ near bản gốc 2.4k: +400…+500k — nên near chốt dùng `.bk` 1.200 tri, xả 180k).

### 5.2 Lượt BÓNG (bổ sung sau gạch của bên duyệt — bảng trên chỉ lượt chính)
- Near `.bk` giữ castShadow (FOREST_Q near đổ bóng, `forest.js:90-92`) → **+180k tri đỉnh mỗi khung vẽ bóng**
  (chỉ cây gần; degrade 1 chỉ vẽ bóng ½ số khung — `render3d.js:936`).
- **Mid TẮT bóng** (quyết §4.1 — đổi `forest.js:92` bỏ `quality==='high'` cho mid foliage): tiết kiệm
  ~420k tri/khung bóng so với thiết kế mù.
- Cỏ `castShadow=false` giữ; bụi/hoa không đổ bóng; sen nhận bóng.
- Tổng vẽ tệ nhất rừng Bắc ≈ **1.187M (đo) + ~0.35M ròng ≈ 1.5–1.7M lượt chính + ≤0.18M lượt bóng/khung**
  (~+45% so baseline). Máy 56 fps thật: **không giữ nguyên 56 fps** — khi fps<35 sẽ đạp degrade 1
  (tắt bloom, pixelRatio 1×, cỏ ½, bóng 1024 — `render3d.js:1508-1511`), fps<24 → degrade 2
  (shadow đóng băng 1/6 khung), fps<12 → đề nghị chuyển low (`render3d.js:1512-1518`). Không vỡ, tự hạ.

### 5.3 pixelRatio & AA (quyết lại sau gạch — mục đốt ngân sách lớn nhất không phải cỏ/cây)
- **pixelRatio high GIỮ 1.5** (`render3d.js:888`) — bỏ phương án nâng min(DPR,2): +78% điểm ảnh
  + 2 pass SMAA sẽ đạp degrade ngay khi vào game trên máy 56 fps.
- SMAA chỉ bật khi fps cửa sổ 3 s > 50 (dùng `fpsAcc/fpsN` của kill-switch `render3d.js:1501-1503`),
  tắt khi < 42 hoặc `degrade ≥ 1`.

### 5.4 Cửa & kill-switch (giữ nguyên)
- Mọi hệ mới bọc `safeInit('tên-hệ', …)` (`render3d.js:245`) — hỏng phần nào bỏ phần đó, không kéo về 2D.
- Hạ bậc động giữ: `setDensity` (grass.js:171), degrade 1/2 (`render3d.js:936, 1508-1518`), dynPR 36/52 (1526-1527).
- **low** = tắt cỏ + bụi + hoa + godray + SMAA + chim + bụi chân/lá rơi (giữ sen/cá/đá vì rẻ);
  **mid** = tất cả trừ godray/SMAA, cỏ 12k khóm (144k tri); **high** = đủ.

---

## 6. QUYẾT ĐỊNH ART (chốt, kèm lý do)

Xem mảng `decisions` trong JSON kết quả — mỗi quyết định ghi số liệu và lý do phản bác phương án còn lại.
