# QUANG HỌC — viết lại cách tạo ảnh của cả game (2026-12-22)

> Lệnh gốc: «tư duy khác biệt hẳn về đồ họa đang có … nâng cấp toàn bộ đồ họa … lên hàng 3A … các j làm được bằng code thì làm
> toàn bộ luôn không sử dụng bất kỳ công cụ nào khác nhưng phải tư duy và so sánh việc dùng công cụ sẽ cho ra chất lượng cao hơn
> hay là không … tự làm tự hoàn thành».

## 1. Chẩn đoán: vì sao game chưa ra dáng 3A

Các vòng trước đều **thêm tài sản** (`public/models` 756 MB, 2.021 hình khối, 396 texture trong một khung). Khâu **tạo ảnh** thì vẫn là
đường ống mặc định: vẽ → bloom → output → SMAA. Đo và xem ảnh gốc (`output/base/`, 18 ảnh, 6 góc × 3 giờ) thấy:

| # | Nhìn thấy | Nguyên nhân trong mã |
|---|---|---|
| 1 | Trời ngày trắng–be, sương nâu như khói bụi, không có xanh | sương một màu `KEYS.fog #d8cbb0`, vòm trời kẹp 1,06 |
| 2 | Lan can, tường trắng cháy phẳng | ACES + albedo gần 1, mặt trời 2,6 : trời 0,55 (tương phản sáng/tối ~2:1) |
| 3 | Vật «đặt lên» chứ không «đứng trên» đất | không AO, không bóng tiếp xúc |
| 4 | Ra khỏi 45 m là hết bóng: cả thành phố phẳng | bản đồ bóng ±45 m quanh người, ngoài ra không có gì |
| 5 | 17h24 không có nắng vàng | màu mặt trời nội suy từ bảng tay, không theo bề dày khí quyển |
| 6 | Đêm nhìn từ cao: cả thành tối đen | chỉ 6 đèn thật được chọn quanh người chơi |
| 7 | Núi xa là bìa cắt phẳng | 3 lớp bóng một màu, không theo màu trời ở hướng nhìn |

Kết luận: thêm model nữa không chữa được. **Đổi tầng giải pháp**: từ «thêm tài sản» sang «viết lại mô hình ánh sáng mà MỌI vật liệu
dùng chung». Một chỗ sửa, toàn bộ cảnh đổi theo.

## 2. Nguồn đã xem và rút ra

| Nguồn | Đọc tới đâu | Dùng gì |
|---|---|---|
| Hillaire 2020, *A Scalable and Production Ready Sky and Atmosphere Rendering Technique* ([trang bài](https://diglib.eg.org/handle/10.1111/cgf14050), [mã tham chiếu](https://github.com/sebh/UnrealEngineSkyAtmosphere)) | tóm tắt + shader dò tia | 3 LUT: truyền qua 40 bước, tán xạ nhiều lần 64 hướng × 20 bước rồi cộng chuỗi `1/(1−r)`, vòm trời 192×108 · 30 bước |
| Bài viết của Maxime Heckel ([liên kết](https://blog.maximeheckel.com/posts/on-rendering-the-sky-sunsets-and-planets/)) | đọc phần hằng số | Rayleigh 5,8/13,5/33,1 ·10⁻⁶ m⁻¹ (H = 8 km), Mie (H = 1,2 km), ozone |
| Therrien và cs. 2023, *Screen Space Indirect Lighting with Visibility Bitmask* ([arXiv](https://arxiv.org/pdf/2301.11376)) | trích đoạn | bề dày hữu hạn của vật che: cột mỏng không che quá tay như GTAO hai chân trời |
| Timonen & Westerholm 2010, bóng trường cao độ tuyến tính ([PDF](http://wili.cc/research/hfshadow/hfshadow.pdf)); thảo luận bóng địa hình ngoài tầm cascade ([Limit Theory Redux #927](https://github.com/Limit-Theory-Redux/ltheory/issues/927)) | trích đoạn | bóng xa từ bản đồ độ cao, hoà vào bản đồ bóng gần |
| Ubisoft, *Rendering Assassin's Creed Shadows* GDC 2025 ([GDC Vault](https://gdcvault.com/play/1035526/Rendering-Assassin-s-Creed-Shadows)), SIGGRAPH 2025 ([slide](https://advances.realtimerendering.com/s2025/content/Advances%202025%20-%20Raytracing%20the%20world%20of%20Assassin's%20Creed%20Shadows.pdf)) | trích đoạn | cùng bối cảnh kiến trúc Á Đông: ánh sáng gián tiếp + sương thể tích quyết định cảm giác «thật», không phải số đa giác |
| Polyphony, tone-map GT7, SIGGRAPH 2025 ([khoá học](https://blog.selfshadow.com/publications/s2025-shading-course/), [đồ thị tham số](https://www.desmos.com/calculator/bfe382ab4c), [bản three.js](https://github.com/mmarklar/gt7-tonemapper)) | tham số + bản chuyển | đường cong α 0,25 · giữa 0,538 · tuyến tính 0,444; trộn 60 % giữ sắc độ / 40 % theo kênh; giấy trắng 250 nit |
| Bloom 13 mẫu xuống / lều 3×3 lên, Jimenez 2014 ([trang gốc](https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare/)) | qua nguồn thứ cấp | trọng số Karis chỉ ở bậc đầu |
| **Vòng 3** · Penner 2011, *Shader Amortization using Pixel Quad Message Passing*, GPU Pro 2 tr. 349–367 ([bản ghi](http://gameenginegems.com/gemsdb/article.php?id=1122)) | trích đoạn | bốn điểm ảnh của một ô đọc giá trị của nhau qua đạo hàm: mây mịn hơn mà không thêm lượt đọc ảnh |
| Chiang, Li, Burley 2019, *Taming the Shadow Terminator* ([PDF](https://media.disneyanimation.com/technology/publications/2019/TamingtheShadowTerminator.pdf), [mã mẫu](https://blog.yiningkarlli.com/2020/02/shadow-terminator-in-takua.html)) | trích đoạn | tắt nắng êm ở chỗ pháp tuyến bẻ ngược lên trong khi mặt tường quay lưng với nắng |
| Castaño 2010, *Computing Alpha Mipmaps* ([bài](http://the-witness.net/news/2010/09/computing-alpha-mipmaps/)) | trích đoạn | giữ tỉ lệ lá che ở mọi bậc thu nhỏ: tán cây không rụng dần khi ra xa |
| Tokuyoshi & Kaplanyan 2019, *Improved Geometric Specular Antialiasing* ([PDF](https://www.jp.square-enix.com/tech/library/pdf/ImprovedGeometricSpecularAA.pdf)) | trích đoạn | gợn sóng nhỏ hơn điểm ảnh đổi thành độ nhám: mặt hồ hết vỡ vụn |
| Bruneton 2017 ([hằng số phổ](https://ebruneton.github.io/precomputed_atmospheric_scattering/atmosphere/model.cc.html)), Wyman và cs. 2013 ([hàm màu CIE](https://jcgt.org/published/0002/02/01/paper.pdf)) | phần hằng số | tính trời theo 40 bước sóng rồi khớp ma trận 3 × 3 cho bản ba màu chạy trong game |
| Unity, ánh sáng sáu hướng cho khói ([bài](https://unity.com/blog/engine-platform/realistic-smoke-with-6-way-lighting-in-vfx-graph), [tài liệu](https://docs.unity3d.com/Packages/com.unity.visualeffectgraph@17.2/manual/six-way-lighting.html)) | trích đoạn | mây cho mức thấp và điện thoại: nướng một lần, vẽ bằng hai lượt đọc ảnh |
| **Vải áo** · Cerda & Mahadevan 2003, *Geometry and Physics of Wrinkling* ([PDF](https://softmath.seas.harvard.edu/wp-content/uploads/2019/10/2003-03.pdf)); Cerda, Mahadevan, Pasini 2004, *The elements of draping* ([PNAS](https://www.pnas.org/doi/pdf/10.1073/pnas.0307160101)) | trích đoạn | bước sóng nếp λ = π·A / √ε (A biên độ, ε phần vải dư); vải rủ cao 0,6–1 m cho λ 43–49 mm |
| Müller & Chentanez 2010, *Wrinkle Meshes* | nhớ lại, chưa mở lại bài | lưới mịn gắn vào lưới thô, bị giữ trong vài mm quanh mặt áo, chỉ giải ràng buộc độ dài |
| Rohmer và cs. 2010, nếp vải từ tensor kéo giãn ([PDF](http://imagine.inrialpes.fr/people/Damien.Rohmer/documents/publications/10_sigasia_wrinkle/pdf/RPCHS_SIGASIA10.pdf)); SIGGRAPH Asia 2024, nếp từ tensor mêtric ([trang bài](https://dl.acm.org/doi/10.1145/3681758.3698011)) | trích đoạn | so dáng gốc với dáng đứng để biết chỗ nào vải bị nén |
| Zeltner và cs. 2022, lớp lông tơ của vải ([PDF](https://tizianzeltner.com/projects/Zeltner2022Practical/sheen.pdf)); tài liệu Filament, mục vải ([trang](https://google.github.io/filament/Filament.md.html)) | trích đoạn | độ nhám theo loại vải; lớp lông tơ đã có từ vòng 1 |

### 2.1 Mức đọc, và nguồn xem thêm

Đối chiếu lại nhật ký phiên lúc kết thúc (24/12). **Mở và đọc được cả trang chỉ có sáu**: bài của Maxime Heckel, shader dò tia của Hillaire, bài về da trán (§12.1), hai bài về mặt trẻ em (§11.10), trang giới thiệu của tác giả bài SIGGRAPH Asia 2024.
Mọi nguồn khác, kể cả các bảng §11.2 và §12.1, đọc qua **trích đoạn do công cụ tìm kiếm trả về**. ACM và CORE từ chối (403), HAL chặn máy; bốn tệp PDF (tóc của Karis, Schmidt 2009, Rohmer 2010, một bản trên Semantic Scholar) tải được nhưng công cụ không đọc ra chữ.

Đã xem trích đoạn nhưng chưa ghi ở bảng nào:

- **Trời**: [Brunetons-Improved-Atmospheric-Scattering](https://github.com/Scrawk/Brunetons-Improved-Atmospheric-Scattering) · [Towards Physically-Based Sky-Modeling](https://arxiv.org/pdf/2412.11883).
- **Nụ cười, nhịp nét mặt**: [Gummy Smile Etiology and Treatment Options](https://dergipark.org.tr/en/download/article-file/3870410) · [Dynamics of facial expression](https://sites.pitt.edu/~jeffcohn/biblio/SchmidtCohn2001.pdf) (Schmidt, Cohn 2001) · [Movement Differences between Deliberate and Spontaneous Facial Expressions](https://link.springer.com/article/10.1007/s10919-005-0003-x) · [The timing of facial motion in posed and spontaneous smiles](https://www.ri.cmu.edu/pub_files/pub4/cohn_jeffrey_2004_1/cohn_jeffrey_2004_1.pdf) · [Signal characteristics of spontaneous facial expressions](https://sites.pitt.edu/~kschmidt/schmidtetal03.pdf).
- **Da mặt dời bao nhiêu**: [Three-Dimensional Quantification of «Still» Points during Normal Facial Movement](https://www.researchgate.net/publication/13203715_Three-Dimensional_Quantification_of_Still_Points_during_Normal_Facial_Movement) · [Quantification of the Three-Dimensional Displacement of Normal Facial Movement](https://journals.sagepub.com/doi/10.1177/000348940010900507) · [thang nếp nhăn cho người Trung Quốc](https://pubmed.ncbi.nlm.nih.gov/40965876/).
- **Nét mặt khi trò chuyện, dựng khuôn mặt**: [Specific facial signals associate with categories of social actions conveyed through questions](https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0288104) · [bằng sáng chế US 10079029](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/10079029) · [Dynamic Facial Expression of Emotion Made Easy](https://arxiv.org/pdf/1211.4500) · [MMME, bộ dữ liệu vi biểu cảm](https://arxiv.org/pdf/2506.09834) · [RigAnyFace](https://openreview.net/pdf/552ddc29b6d7d60878ca8ccd0091c113edba3b8c.pdf) · [High-Quality Mesh Blendshape Generation, ECCV 2024](https://www.ecva.net/papers/eccv_2024/papers_ECCV/papers/08847.pdf).
- **Mặt trẻ em**: [Head and Face Anthropometric Study for Chinese Children](https://ira.lib.polyu.edu.hk/bitstream/10397/105439/1/Fu_Head_Face_Anthropometric.pdf) · [A guided manual method for juvenile age progression](https://researchonline.ljmu.ac.uk/id/eprint/12298/1/Manuscript%20(Sympletic).pdf) · [Frontal facial proportions of 12-year-old southern Chinese](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4536598/).
- **Vải**: [Physics-inspired Estimation of Optimal Cloth Mesh Resolution](https://dl.acm.org/doi/full/10.1145/3721238.3730619) · [Procedural phasor noise](https://dl.acm.org/doi/10.1145/3306346.3322990) (cân nhắc rồi không dùng) · [Multi-Dimensional Procedural Wave Noise](https://dl.acm.org/doi/10.1145/3730928) · [A Realistic Multi-scale Surface-based Cloth Appearance Model](https://sites.cs.ucsb.edu/~lingqi/publications/paper_sig24cloth.pdf) · [Fabric Normal Map Guide](https://normalmap.ai/learn/fabric-normal-map-textile-guide/).

## 3. Phương án đã cân

| Phương án | Được | Mất | Chọn |
|---|---|---|---|
| A. Thay từng model / texture bằng bản đẹp hơn | thấy ngay ở vật được thay | không chữa 7 lỗi ở §1; hàng trăm file, nhiều dòng đang do phiên khác giữ | ✗ |
| B. Chuyển sang WebGPU + TSL | compute, GI hiện đại | 40+ chỗ `onBeforeCompile` phải viết lại; Safari/Android cũ rớt; rủi ro hỏng cả game | ✗ |
| C. Nướng lightmap / dựng lại bằng Unreal | GI đẹp nhất khi nắng đứng yên | giờ trong game chạy theo giờ thật 24 h, thành rộng 4,25 km | ✗ |
| **D. Vá `THREE.ShaderChunk` + một móc trên `Material.prototype.onBeforeCompile` + đường ống hậu kỳ mới** | mọi vật liệu cũ, mới, của phiên khác đều nhận; không đụng file người khác; tắt được bằng `?qh=off` | phải giữ đúng thứ tự móc, giới hạn 16 sampler | **✓** |

## 4. Kiến trúc «Quang Học» (`src/game/quanghoc/`)

61 tệp, 7.874 dòng, không dùng tài sản làm từ công cụ khác; tải thêm 22 ảnh nếp vải tự nướng bằng mã (3,0 MB cả bộ, ai đứng gần mới tải, §11.13). Ngoài thư mục này chỉ sửa 26 tệp game (+345 / −127 dòng), phần lớn là móc 1–10 dòng.

```
KHUNG TẠO ẢNH
index.js                bậc chất lượng, đồng bộ theo giờ, vẽ không chờ biên dịch, bộ đếm report()
chunks.js · surface.js  GLSL vá vào ShaderChunk + móc vật liệu · bề mặt: nổi khối, hạt, bùn, rêu, ướt, bóng mềm, phản chiếu
tia.js · nhe.js         tỉa mã shader trước khi giao cho trình duyệt · việc thừa mỗi khung trên luồng chính
gpu.js                  vẽ toàn màn hình, hâm nóng chương trình
xuong.js                chỉ số xương số thực: hết cảnh dịch lại shader đỉnh ở lần vẽ đầu (§10.2)
TRỜI
atmos.js · sky.js       khí quyển bản CPU · 3 LUT trên GPU, vòm trời, môi trường phản chiếu
clouds.js · mayle.js    mây thể tích rải khung · mây ôm đảo, biển mây tầng trời
maynhe.js               mây nướng sẵn sáu hướng sáng cho mức thấp, điện thoại
farlands.js             dãy núi xói mòn 4,7–11 km
ÁNH SÁNG
field.js · screen.js    trường cao độ: bóng xa, độ thoáng, nắng hắt, đèn đêm · AO bitmask, bóng tiếp xúc, luồng sáng
glow.js                 12.000 đốm đèn của thành nhìn từ xa
phong.js · trongnha.js  nắng, trăng qua từng ô cửa · sơn, xà vẽ, cửa lưới, ảnh môi trường của phòng
post.js · grade.js      bloom 6 bậc, tự phơi sáng · bảng màu 32³ (đường cong GT7)
CẢNH
lat.js                  đá lát tính theo mét
dada.js · dahinh.js     khối đá, vách, mỏm, cột, cây trên sườn: chọn chỗ · dựng hình
daobay.js               đáy đảo bay: núi lộn ngược, rễ, dây leo
moc-gen · moc-tex · moc-tho · moc    cây: khung cành · ảnh lá, vỏ · thợ Worker · bộ gom cả thành
thao.js · vuon.js       cỏ, hoa, lá rụng · ruộng lúa, luống thuốc dựng từng lá
nhaxa · phuxa · thanhxa · lodlon · tam   nhà xa · phủ xa · cây và sân phố xa · bậc công trình lớn · tầm nhìn theo cao độ
dentroi.js              đèn trời giấy dó
ovuong · nhieu · nen    trung bình ô 2 × 2 · nhiễu dùng chung · nén ảnh BC3 trong Worker
NGƯỜI
nguoi*.js               21 tệp, xem §11.3 · nhuom.js: nhuộm áo tính bằng JS (§10.2)
```

Ý chính: thêm 3 sampler cho mỗi vật liệu (mảng «thế giới», ảnh «màn hình», nhiễu 3D), vật soi bóng thêm 2 (khung trước + độ sâu). Còn lại là số học.

### 4.1 Kỹ thuật dự án chưa từng dùng

1. **Bóng trường cao độ nhân đôi bước** — `S₀ = h`, `S_{k+1}(x) = max(S_k(x), S_k(x + 2ᵏL) − 2ᵏ·tanθ)`. 10 lượt × 2 lần đọc cho kết quả bằng
   dò 1.024 bước. Điểm cao `y` có nắng khi `y > S(x)`. Bóng phủ 4 km với chi phí dưới 1 ms và chỉ tính lại khi nắng đổi hướng.
2. **Khí quyển LUT Hillaire** dùng chung cho trời, sương, màu nắng, môi trường PMREM: vật xa hoà đúng màu trời phía sau nó.
3. **AO bitmask** từ độ sâu (không vẽ lại cảnh như `GTAOPass` đã bỏ vì −37 % khung/giây), đưa vào **ánh sáng gián tiếp trong vật liệu**.
4. **Trường đèn 2D**: mọi đèn lồng góp vào một texture độ rọi + hướng, vật liệu đọc 2 lần thay vì lặp qua hàng nghìn đèn.
5. **Mây thể tích rải khung**, 6. **tự phơi sáng**, 7. **LUT 32³ GT7**.
8. **Cây mọc theo «chiếm không gian»** (Runions 2007), bề dày cành theo da Vinci, ảnh xa 24 hướng vẫn ăn nắng. Sinh trong Worker.
9. **Cỏ trồng theo ảnh chụp mặt đất**: chụp từ trên xuống bằng GPU, chỗ nào đang xanh thì mọc cỏ, đúng màu chỗ đó.
10. **Nắng qua song cửa bằng tích phân hộp**: bốn kiểu song tính giải tích trong shader, nét ở mọi cự ly, không cần bản đồ bóng.
11. **Đầu người dựng từ số đo nhân trắc**, tóc tô theo sợi, mọi đầu chung một chương trình nhờ «xương số» (§11).
12. **Vẽ không chờ biên dịch**: vật có chương trình chưa xong thì khung này bỏ qua, biên dịch song song rồi mới vẽ.
13. **Tỉa mã shader**: bộ tiền xử lý nhỏ chạy trước `gl.shaderSource`, bỏ nhánh `#if` chắc chắn không dùng.
14. **Vòng 3**: ma trận đổi phổ sang màu cho trời ba kênh; núi lộn ngược cho đảo bay (cùng một hàm cao độ, treo ngược); đá nứt bằng đa diện cắt mặt phẳng, đặt theo độ dốc; ngân hàng «con dấu» lá để
   ghép ảnh cành; mây sáu hướng nướng ngay trên máy người chơi; lưới núi tự ghim đỉnh vào sống núi.

## 5. Quy tắc thiết kế có số

**Ánh sáng ngày.** Nắng : trời (độ rọi mặt ngang) 4:1–6:1 lúc trưa, 1,5:1–3:1 lúc 17h24. Màu nắng lấy từ độ truyền qua: trưa ≈ 5.500 K, mặt trời
cao 5° ≈ 2.500 K. Vùng tối trong bóng phải xanh lạnh hơn vùng nắng (tương phản lạnh–ấm, luật 4 bước).

**Bảng màu không khí** (bổ sung `ART_BIBLE` §5, vật thể giữ nguyên): 60 % trời/sương lam thanh `#7fa6cc → #c9d8e2`, 30 % đá–ngói–gỗ trung tính,
10 % son `#b83c32` + vàng đèn `#f4c26a`. Cấm: sương be/nâu phủ toàn cảnh, tím–xanh neon, đen thuần.

**Phơi sáng.** Ngày: trung vị độ sáng 0,45–0,69 (sRGB; đích ban đầu 0,35–0,55, nới lên vì sân đá và tường sáng chiếm phần lớn khung mà điểm cháy vẫn ≤ 0,4 %), điểm cháy (≥ 0,98) < 1,5 %, điểm đen (≤ 0,02) < 3 %. Đêm: trung vị 0,10–0,25, có ít nhất 0,5 %
điểm sáng ấm.

**Bóng.** Gần: bản đồ bóng cũ ±45 m. Xa: 2 mức, 1 m/ô phủ 1.024 m và 4 m/ô phủ 4.096 m. Chỗ nối trộn 8 m.

**AO.** Bán kính 0,2–2,2 m ở ½ độ phân giải; độ thoáng trời cho phạm vi 2–120 m. AO chỉ nhân ánh sáng gián tiếp.

**Bloom.** 6 bậc, trộn 4–7 %, không ngưỡng cứng.

## 6. Ngân sách: đặt ra và đo được

Máy đo: RTX 4070 laptop, 32 luồng, bản dựng production, mức «high». Hai bản chạy **xen kẽ** từng 0,5–1 giây trong cùng lúc
(`scripts/quanghoc-ab.mjs`), vì đo hai lượt riêng lệch tới 40 % do các phiên khác cùng dùng máy.

| Khoản | Đặt ra (high / mid / thấp) | Đo được | |
|---|---|---|---|
| Khung hình so với `?qh=off` | không chậm quá 5 % | −23 % tới −11 %, giữa −14 % (sáu nơi, ngày và đêm, §10.3) | đạt |
| Vào game so với bản `main` đang có | (không đặt) | cao 18,4 so với 19,5 giây (giữa của 10 lượt xen kẽ, tải máy 12–92 %); **lúc máy thật rảnh 15,6–16,3 so với 14,5–14,6**. Máy yếu giả lập 8 nhân nhỏ: 37,0 so với 37,1. Thấp 22,9 so với 25,4 (so với `?qh=off`) | máy rảnh: chậm hơn 1–1,5 giây; mức thấp nhanh hơn. Khung dài nhất sau khi mở màn 0,13–0,22 giây, `main` 0,42–0,43 |
| Bộ nhớ đồ hoạ **cả game** so với `?qh=off` (ảnh + bộ đệm vẽ + lưới, đếm ở lớp WebGL) | không hơn bản cũ | chỗ có một, hai người: cao 1.084 / 1.116 MB · vừa 976 / 988 · thấp 515 / 625. **Tám kiểu người đứng gần** (cao): 1.426 / 1.807 | đạt cả ba mức; càng đông người càng lợi (§11.13) |
| Bộ nhớ riêng của tiến trình trang, đỉnh lúc vào, so với bản đang chạy trên web | không hơn | cao 1.657 so với 1.575 MB (+5 %) · thấp 1.220 / 1.169 (+4 %) · Android giả lập 1.637 / 1.491 (+10 %) | **vượt ở đỉnh**; ổn định rồi thì gần bằng (§10.6) |
| Trong đó phần đường ống tự khai | 70 / 30 / 6 MB | 194,9 / 71,4 / 22 MB | vượt số đặt ban đầu, bù lại bằng chỗ khác |
| Lưới đầu người | (không đặt) | 38,3 MB cho 23 bộ xương, 78 lưới | |
| Sampler thêm mỗi vật liệu | 2 / 2 / 1 | 3, vật soi bóng 5 | **vượt**, chưa chạm trần 16 |
| Tổng CPU biên dịch shader lần vào đầu | (không đặt) | 111,5 so với 78,3 giây CPU của bản cũ (**+42 %**; trước đợt 24/12 là 136,6, tức +74 %; con số +20 % từng ghi ở đây là sai) | vượt: máy ít nhân sẽ thấy ở lần vào đầu |

- **Bộ nhớ nằm ở đâu** (cao, 1600×900, đo ở vòng 3 tại sơn môn: 1.021 MB, bản cũ 1.045): lưới 232 · ảnh tạo từ `render3d` (mô hình, tường, đất, khung HDR) 409 · ảnh do three tạo (bóng, môi trường, xương) 102 · ảnh cây 100 · bộ đệm vẽ 4 mẫu 76 · trường thế giới, mây, núi 61 · hậu kỳ 16 · mặt đất cho cỏ 13 · còn lại 12.
  **Đính chính**: số 194,9 MB báo ở vòng trước chỉ là phần tự khai, thiếu ảnh cây và đệm độ sâu. Đếm lại cả game thì khi đó là **1.558 MB**, hơn bản cũ 513 MB. Hai lần sửa:
  1. 1.558 → 1.228: mỗi lần nướng ảnh cây xa để lại một đệm độ sâu riêng (225 MB, không bao giờ dùng lại) → 75 ảnh dùng chung một đệm; ảnh pháp tuyến cây xa hạ nửa cỡ.
  2. 1.228 → 1.021: **bộ nén khối BC3 viết bằng JS** (`nen.js`), chạy trong Worker sau khi đã vào game. 25 ảnh lá + 75 ảnh cây xa, 5,33 → 1,33 MB mỗi ảnh 1024², màu lệch trung bình 2,6–3,9 / 255, độ phủ lệch 1,3–2,0 / 255. Xong ở giây thứ 12 sau khi vào, 0 hỏng.
     Máy không có S3TC thì giữ ảnh gốc (tắt tay: `?qhoff=nen`). Bốn cảnh có nén và không nén nhìn như nhau.
  Trên iPhone chỉ chạy đường nhẹ (trường 256², không mây khối, không AO), đầu mới tắt mặc định.
- **Giá từng phần ở 4K, đại lộ ban ngày (khung 35 ms)**: tô bề mặt + ánh sáng 7,0 (đêm 10,3) · MSAA 4 mẫu 6,5 · cây 3,9 · AO + luồng sáng 2,4 · SMAA 1,4 · bloom 0,8 · bóng 0,6 · mây 0,4 · cỏ 0,4.
- **Mức thấp**: ~60 khung/giây; lúc nạp, lần luồng chính đứng lâu nhất 1,5–2,0 giây (bản cũ 10–14), khung dài nhất sau khi mở màn 0,3–0,5 giây (bản cũ 0,4–0,9), xem §10.2. **Mức vừa**: 48–60 khung/giây. Màn cảm ứng 844×390: 54–60. Máy yếu tự hạ bậc 0 → 1 → 2.
- **Đính chính**: các con số «GPU 11,74 so với 23,37 ms, nhanh gấp đôi» ghi trong lúc làm là **sai**: bản cũ khi đó bị đo lúc phiên khác đang chiếm GPU. Bảng §10.3 thay cho chúng.

## 7. So sánh: chỉ dùng code hay dùng công cụ

Tiêu chí: chất lượng cuối cùng nhìn thấy trong trình duyệt, giờ chạy 24 h, thành rộng 4,25 km, dung lượng tải.

| Hạng mục | Chỉ code | Công cụ (Blender, scan, AI sinh, mocap) | Kết luận |
|---|---|---|---|
| Bầu trời, khí quyển, sương | đúng mọi giờ, 0 MB tải | HDRI đẹp nhưng đứng yên một giờ, ~6–25 MB mỗi giờ | **Code hơn** |
| Bóng xa, AO, hắt sáng | chạy theo giờ thật | nướng lightmap mịn hơn khi nắng đứng yên; 24 h × cả thành thì không chứa nổi | **Code hơn** cho game này |
| Hậu kỳ, tone-map, phơi sáng | chỉ có thể là code | không có công cụ thay | **Chỉ code** |
| Mây | thể tích, có bóng mây | VDB nặng, ảnh chụp đứng yên | **Code hơn** |
| Nước | sóng, phản chiếu, tương tác | texture dòng chảy nướng giúp thêm ở thác | **Code ngang hoặc hơn** |
| Gạch, vữa, ngói, đá lát | sinh thủ tục đạt ~85–90 % | scan có vết bẩn, sứt mẻ thật hơn khi nhìn < 1 m | Ngang ở > 2 m, **công cụ hơn** khi cận |
| Khối kiến trúc cổ | tham số hoá: nhiều biến thể, nhẹ | điêu khắc rồng, phượng, đấu củng chạm nổi | Khối: **code hơn**; chạm khắc: **công cụ hơn** |
| Đá tự nhiên, vách núi, rễ cây | nhiễu nhìn ra «nhiễu» | photogrammetry | **Công cụ hơn** rõ |
| Tán cây, lá | 25 loài mọc thật, 18.000 cây trong 63 lệnh vẽ, 0 MB; lá vẽ tay nên nhìn < 1 m thấy phẳng | atlas lá quét + SpeedTree: gân lá, sâu ăn, lá non lá già | **Code hơn** từ 3 m trở ra (đủ loài, đủ mùa, không tải), **công cụ hơn** khi sát mắt |
| Mặt, tóc nhân vật | 22 đầu dựng từ số đo, mắt ướt, da có lỗ chân lông, miệng nói (§11); hơn hẳn mặt cũ, chưa bằng mặt quét | quét người thật + groom sợi: nếp cơ, tàn nhang, sẹo có chủ ý | **Công cụ hơn** nếu có mẫu quét và người dọn; so với mô hình AI sinh đang có thì **code hơn** |
| Nếp vải áo | vải mô phỏng bằng JS trên chính lưới áo, 78.000–836.000 đỉnh, nướng một lần; bước sóng, độ dốc đúng vải thật (§11.13) | Marvelous Designer, Blender: nếp đổi theo dáng, có đường may, vải chồng lớp | **Ngang** từ 1 m trở ra; công cụ hơn ở nếp động và mép vải |
| Ánh sáng trên vải đang bay | tính lại pháp tuyến ngay trong phần đỉnh theo độ đổi trọng số xương; sai số trên tấm vải thử 78° → 0,7° (§11.14) | không công cụ nào sửa thay: mô hình đúng, sai ở phép da–xương lúc chạy | **chỉ mã làm được** |
| Khối áo, bàn tay | giữ khối của mô hình gốc | điêu khắc lại | **Công cụ hơn** rõ |
| Chuyển động người, thú | chớp, đảo mắt, thở, nói theo tiếng, vật lý phụ | mocap thân và mặt | **Công cụ hơn** cho động tác chính, **code hơn** cho lớp phụ (không lặp, phản ứng theo cảnh) |
| Lửa, khói cận cảnh | nhiễu + hạt | ảnh lật từ mô phỏng (EmberGen, Houdini) | **Công cụ hơn** khi cận, ngang khi xa |
| Icon, tranh UI | vector sắc, nhất quán | tranh vẽ / AI có chất hoạ hơn | Tuỳ: hệ thống icon **code**, tranh minh hoạ **công cụ** |

Vì vậy vòng này làm hết nhóm «code hơn / chỉ code». Nhóm «công cụ hơn» thì làm phần **cách tô**, riêng cây và đầu người được dựng lại hẳn bằng mã vì tài sản đang có
kém hơn thứ mã làm được. Nhà, đồ đạc, thân và khối áo nhân vật giữ nguyên mô hình; nếp vải, độ nhám, chỗ rách, màu nhuộm thì làm lại (§11.11–§11.13).

**Nếu sau này cho dùng công cụ**, thứ tự đáng tiền nhất: (1) mocap nét mặt + bộ khuôn nét mặt, (2) quét vách đá và vỏ cây, (3) lưới áo may lại nhiều lớp cho `hero_f`, `master`, `npc_nu`, (4) phù điêu rồng phượng.

## 8. Checklist nghiệm thu

- [x] Ảnh trước / sau cùng góc, cùng giờ: `output/quang-hoc-2026-12-22/canh-ngay*.jpg`, `canh-toi.jpg`, `canh-nha.jpg` (cảnh), `mat-*.jpg`, `mieng-noi.jpg` (người).
- [x] Không lỗi trang. Cảnh báo X4008 (chia cho 0 trong `qhPerturb` ở 5 vật liệu xa, ngọc, đèn) đã hết: quét 14 điểm nhìn mức cao, 2 mức thấp, 2 mức vừa, 2 cảm ứng. Cùng dòng đó chặn luôn pháp tuyến 0/0 khi tam giác suy biến. Còn lại `[facegen]` có sẵn từ trước và một dòng X3557 ở mức vừa (vòng lặp một bước được trải ra, vô hại).
- [x] Đo khung hình `?qh=off` và bật, xen kẽ, cùng bản dựng production: §10.3.
- [x] Độ sáng 10 h: trung vị 115–175 / 255, điểm cháy ≤ 0,4 % (đích §5 đã nới, lý do ghi ở đó).
- [x] Đợt tăng tốc cuối không đổi hình: 17 cặp ảnh cùng góc trước / sau lệch trung bình 0,1–1,4 mức trên 255, chỉ hai cảnh có người đứng sát ống kính lệch 4–5 mức vì khác tư thế.
- [x] Bộ đếm kích hoạt: `__hq.renderer.qh.report()` — `lut`, `env`, `field`, `screen`, `clouds`, `hoan`, `boVe`, `tia`, `nhe`, `moc`, `nguoi` (`noi`, `tieng`, `loi`) …
- [x] `node scripts/test-game-quanghoc.mjs` 98/98 · đủ các phần của `npm run test:game` 0 hỏng · máy chủ: `test-game-transfer-server` 8/8, `test-quan-auth` 10/10, `test-quan-mmo` 23/23 (phải chạy riêng một mình) · bản dựng production.
- [x] Cả người, không chỉ mặt: 22 mô hình × 4 phía, đầu ngoảnh ±60°, áo nguyên bản và áo nhuộm 8 bảng màu dân thường + 10 bộ phẩm phục (`ao-truoc-sau.jpg`, §11.11–§11.12).
- [x] Nếp vải 22 bộ áo × 4 phía, ngày và đêm, lưới gần và lưới xa đặt cạnh nhau, mức cao và mức thấp (`vai-truoc-sau.jpg`, `vai-22-nguoi-*.jpg`, §11.13).
- [x] Vạt áo bay của `master` nhìn từ sau và chếch trước: không còn mảng xám, mặt lót có nếp (`vat-ao-truoc-sau.jpg`, §11.14).
- [x] Người ban đêm (21 h) không còn viền cắt dán, áo sẫm không còn vạch trắng ở nếp; ban ngày không đổi (`dem-vien-truoc-sau.jpg`, §11.15).
- [x] `npm run docs:check` 14/14 sau khi gộp vào `main` (24/12).
- [x] So cả tiến trình trình duyệt với bản đang chạy trên web, bốn loại máy (§10.6): vào nhanh hơn, tải nhẹ hơn, bộ nhớ đỉnh hơn vài phần trăm.
- [ ] iPhone: chưa thử trên máy thật nên mặc định giữ cách vẽ cũ (§10.6).
- [x] Cầu chì tự lùi khi máy không chạy nổi: sáu tình huống thử bằng trình duyệt thật (§10.6).
- [x] Bộ nhớ đồ hoạ cả game không hơn bản cũ ở cả ba mức (§6).
- [x] Đợt giảm CPU biên dịch (24/12) không đổi hình: tám cảnh cùng góc trước / sau nhìn như nhau, độ sáng trung bình lệch dưới 1 mức trên 255; 22 bộ áo hai phía, nguyên bản và 8 bảng màu nhuộm, lưới gần và lưới xa.
- [x] Nghiệm thu bản production (`2fde7af9`): cao, thấp, màn cảm ứng 844×390, `?qhoff=nhuom`, `?qhoff=nguoi` vào được, 0 lỗi; `?qh=off` còn một cảnh báo X3577 vô hại của mã làm loá cũ.

## 9. Đã thử / chưa thử

**Đã thử – đo – bỏ**

| Thử | Đo được | Kết luận |
|---|---|---|
| Chờ biên dịch bằng cách tắt `checkShaderErrors` | không khác; chỗ chờ dời sang lệnh khác | bỏ |
| Chỉ bỏ chú thích trong shader | biên dịch −12…−13 % ở lần đo đầu; đo lại 24/12: bỏ trước ≤ 0,4 ms mỗi shader | thay bằng tỉa cả nhánh `#if` |
| Viết lại hàm shader chung cho hết rẽ nhánh | −3 % lệnh, thời gian biên dịch không đổi rõ | bỏ |
| Biên dịch lười chương trình chưa cần | 77/106 chương trình chuẩn cần ngay trong 0,7 giây đầu, 94 sau một vòng nhìn | bỏ |
| Gộp chương trình gần giống nhau | khác nhau ở phần đỉnh; ANGLE vẫn biên dịch lại phần điểm ảnh cho từng chương trình (221 chương trình, 177 mã điểm ảnh khác nhau) | bỏ; riêng thân người gộp được vì bỏ hẳn khuôn mặt cũ (§10.2) |
| Gửi biên dịch hết một lượt | tổng CPU 92 → 165 giây, thợ dựng địa hình đói luồng | giữ trần 45 % số nhân |
| Hoãn vẽ theo vật liệu, không tính số khuôn hình | vẫn khựng 0,5 giây | khoá theo (vật liệu, loại vật, số khuôn hình) |
| Tăng sáng gian giữa thái dương và tai × 5 | nhìn không khác | bỏ |
| Tự phơi sáng 0,55 → 0,95 khi nhìn ngược nắng | cháy trời | nén lớp không khí gần theo hướng nắng |
| Dùng tóc cũ làm lớp lót dưới tóc mới | lộ mảng đặc ở thái dương | dựng ba lớp vỏ |
| Lọn tóc ống tròn; lọn rối `lonRoi`; mái vỏ bát `maiBat`; lọn mai mảnh `maiRu` | như dây thừng, như mũ | lọn bẹt có khe tối |
| Cắt cổ áo chỉ theo màu; hai vòng; bảng tỉ lệ cổ; bản đồ bán kính 32 × 13; bề mặt ngoài cùng cho cổ | hở, răng cưa hoặc ăn vào áo ở ít nhất một trong 22 bộ | viền cong từng điểm ảnh, nhãn riêng từng tam giác |
| Dải nối cổ 11 mm rải hạt | thấy hạt ở 1 m | nối liền lưới |
| Nếp nhăn nhuốm đỏ | như vết xước | chỉ làm lõm + tối nhẹ |
| Tự nắn cổ thẳng lên khi động tác cúi đầu | phụ kiện, mũ lệch | để phiên giữ động tác xử |
| Nén ảnh lá ngay trong lúc sinh cây | luồng phụ bận thêm 3 giây đúng lúc vào game | chuyển sang hàng đợi sau khi vào |
| Đo khoảng cách môi – răng bằng hàng đỉnh gần nhất | báo răng chọc qua môi 3–8 mm mà mắt không thấy | hàng đỉnh đó nằm mặt trong của môi; đổi sang chiếu tia từ ngoài vào |
| Vùng chừa bờ mí cố định cho mọi đầu | bờ mí trẻ con, mắt to bị má kéo tới 1,45 mm | vùng chừa theo số đo mắt từng người (`yMat`, `rMat`) |
| Trọng số xương hàm tắt hẳn trong 14 mm dưới cằm | da dưới cằm gấp vào nhau khi há to (tới 52 tam giác) | giảm đều suốt 45 mm |
| **Vòng 3** · Đoán hệ số bù độ phủ lá theo bậc thu nhỏ | lệch tới 8,4 điểm phần trăm so với bậc gốc: cây xa rậm hoặc trụi | đo độ phủ thật từng bậc rồi giải hệ số, lệch ≤ 0,2 |
| Trung bình ô 2 × 2 cho phản chiếu mặt nước | bốn tia soi bốn nơi khác hẳn nhau, điểm thứ tư lộ thành vân lưới | chỉ dùng cho mây; nước tăng độ nhám theo phương sai pháp tuyến |
| Cột đá tròn 6–9 cạnh | như ống khói, bản sau như nấm đá | phiến chữ nhật cắt theo hai bộ khe, chung mặt lớp |
| Vách ốp đá cuội phồng bằng nhiễu | như bánh mì | phiến sa thạch xếp lớp, nứt thẳng |
| Vết nứt kiểu mê cung; bậc thềm theo đường đồng mức | nhìn ra mê cung và bản đồ địa hình | khối đá thật đặt trên sườn > 42° |
| Rút vòng lặp trong shader mặt đất | biên dịch −5 … −12 %, vách nhạt nét | bỏ |
| Hai cách đầu chữa vệt sáng trên tường gạch khuất nắng (ranh sáng–tối; pháp tuyến ở phần mở đầu shader) | vệt còn nguyên | tắt từng lớp, từng đèn mới ra: bóng xa hỏi bằng pháp tuyến đã bẻ (§10.1) |
| Mây sáu hướng, bản đầu | như bong bóng, có vân dọc, biên dịch 1,67 s | xoay từng quãng nhiễu, thêm cục nhỏ bám lưng cục lớn, gộp sáu lần dò sáng vào một vòng lặp (0,5 s) |
| Đẩy độ nét ảnh lá bằng lệch bậc −0,6 | tán cây nhấp nháy khi đi: 14,5 → 19,5 % điểm ảnh đổi mạnh | lùi về −0,2 (16,3 %) |
| Hoãn vẽ tối đa 4 giây rồi ép | mức thấp vẫn ép vẽ 30 chương trình cùng lúc, đứng 4,65 giây | 10 giây + gửi biên dịch từ đầu màn nạp |
| Vá lỗ áo bằng cách lật gương mảng ảnh bên kia | hoa văn lệch, mép không khớp | dệt lưới mới, vẽ vải bằng toạ độ mm |
| Trải ảnh pháp tuyến của áo lên miếng dệt | vân đồng tâm như kính vạn hoa, bản nhiễu thì như vân tay | miếng dệt lấy một điểm ảnh sạch, nếp gấp tính bằng công thức |
| Dệt ngực trần nối vào da cũ còn sót | mép lởm chởm, miếng dệt nhăn dúm | bỏ hết da cũ trong vùng rồi mới dệt |
| Nhuộm áo so ngưỡng trong sRGB mà không có nhãn vải | mặt nạ đúng áo nhưng da mặt nhạt màu cũng thành «vải trắng», áo lem lên mặt | gắn nhãn vải theo đỉnh cho cả lưới gốc |
| **Vải áo** · Nếp tầng nhỏ trước (cạnh 7 mm ngay từ đầu) | nếp mịn ~2 cm khắp áo, như giấy vò | ba tầng 24 → 12 → 7 mm, tầng thô giải trước |
| Không cộng vải dư | độ dốc 0,17, áo vẫn phẳng | cộng 14 % theo chiều ngang ở chỗ áo rộng |
| Tính cả độ nén do xương đùi | váy có nếp ngang giả ở đùi | hạ độ nén của phần vải bám chân còn 10 % |
| Ảnh nếp ba kênh màu WebP | kênh màu chỉ còn nửa phân giải, lệch 35–40 % tín hiệu | ba ô xám cạnh nhau: lệch 4 trên 255 ở mức nén 55 |
| Độ dốc để tự do | mép gấu lấm tấm trắng | chặn ở 0,95 (43°) |
| Chỉ thay ảnh pháp tuyến | mép tay áo nhìn xiên thành sọc trắng đen như nhựa ướt | sườn nếp quay lưng về máy quay không được hiện (§11.13) |
| Nếp tính trong shader theo hướng nén (nhiễu phasor) | chưa dựng: phải thêm mã vào shader nặng nhất của người, dễ ra vân tay như lần thử ở §11.11 | nướng sẵn, 0 phép tính thêm lúc chạy |
| Vẽ sợi dệt | sợi 1 mm, ở cự ly gần nhất của máy quay (2,4 m) một điểm ảnh đã rộng 2,2–2,7 mm | không làm |
| **Vào game, 24/12** · Chỉ rút hạn chờ còn 0,5 giây rồi mở màn | vào sớm hơn 2 giây nhưng đứng 0,7 giây ngay sau đó | gửi sớm từ khung thứ hai, mở khi không còn thiếu vật đáng kể |
| Hạ trần số luồng biên dịch 45 % xuống 30 %, 18 % (máy bận, giữa của 3 lần) | vào game 44,9 và 46,0 giây, so với 37,1 ở 45 % | giữ 45 % |
| Viết lại hàm shader cho ít lệnh hơn: gộp vòng dò bốn hướng, lưới ô, cửa sổ, nhiễu bằng `fract` | 101 · 106 · 108 · 97 % thời gian cũ, gộp hết 98 % | bỏ; chỉ bỏ `asin` và bỏ mã không dùng là có lợi |
| Mỗi bộ áo một bản biên dịch riêng (`#define` theo mô hình) | thêm hai chương trình cho mỗi bộ áo đặc biệt, ăn hết phần lợi | bỏ |
| **Phản chiếu mặt hồ** · Bước đều nhưng thêm bước dò: 63 · 84 · 105 | điểm lẻ 0,55 · 0,61 · 0,67 %, nhiều hơn 42 bước (0,40 %), nhìn không thêm chi tiết; chưa tìm hiểu vì sao | giữ 42 bước |
| Hạ độ tin của chỗ chạm theo khoảng hở phía sau vật | điểm lẻ tăng lên 1,08–1,42 % | bỏ |
| Nghi vải gãy tam giác do three tự suy tiếp tuyến | ba mô hình gãy nặng nhất không có ảnh pháp tuyến | đo ra pháp tuyến hỏng ngay trong tệp (§11.12) |

**Chưa thử**: WebGPU + TSL, ánh sáng gián tiếp dội nhiều lần (probe hoặc surfel), tóc có động lực, bộ nhớ đệm chương trình giữa hai lần vào
(trình duyệt tự giữ, chưa điều khiển), gộp lưới tĩnh của `landmarks` (5.800 vật), chia nhỏ khung bằng `OffscreenCanvas`, tách shader mặt đất thành bản trong thành và bản hoang dã, vẽ lưới lẻ bằng chương trình của bản nhân bản (§13 việc 5),
dời rễ đảo, cột đá, cây trên sườn (0,84 giây luồng chính, đã rải theo khung rảnh) sang Worker.

## 10. Cảnh vật: cách làm và số đo

Mọi thứ dưới đây sinh bằng mã lúc chạy, **0 byte tải thêm**. Ảnh cùng góc, cùng giờ, cũ | mới: `output/quang-hoc-2026-12-22/canh-*.jpg`.

| Phần | Trước | Nay | Số đo | Tệp |
|---|---|---|---|---|
| Trời, sương | bảng màu tay, sương be | 3 LUT Hillaire; vật xa tan vào đúng màu trời sau nó; ngược nắng thì nén lớp không khí gần | LUT tính lại chỉ khi nắng xoay | `atmos`, `sky` |
| Mây trời | lớp nhiễu phẳng | khối thể tích, vẽ 1/16 ảnh mỗi khung; bóng mây trôi trên đất | 0,4 ms ở 4K | `clouds` |
| Mây ôm đảo, biển mây | lưới bẹt | ellipsoid dò tia 10 bước, ghi độ sâu mặt trước | — | `mayle` |
| Núi xa | 3 lớp bìa cắt | vành núi 4,7–11 km, xói mòn theo dốc, tuyết theo mùa, có thị sai | dựng một lần trên GPU | `farlands` |
| Bóng ngoài 45 m | không có | trường cao độ, phủ 4 km; ô 1 m gần, 4 m xa | 0,6 ms ở 4K | `field` |
| Bóng gần | mép cứng một độ mềm | mềm dần theo cự ly vật đổ (PCSS 8 + 14 mẫu) | — | `surface` |
| AO, bóng tiếp xúc, luồng sáng | không có | bitmask 32 hướng từ độ sâu ½, tích luỹ theo thời gian | 2,4 ms ở 4K | `screen` |
| Phản chiếu | không có | dò tia màn hình khung trước, 42 bước, cho nước, đá mài, sàn ướt | — | `surface` |
| Đèn đêm | 6 đèn điểm quanh người | mọi đèn lồng gộp vào một trường: hướng, cự ly 3D, bóng người dưới đèn; 12.000 đốm đèn nhìn từ xa | bỏ 6 đèn điểm | `field`, `glow` |
| Hậu kỳ | ACES + bloom mặc định | bloom 6 bậc, tự phơi sáng theo biểu đồ, bảng màu 32³ (GT7) | 0,8 ms bloom ở 4K | `post`, `grade` |
| Tường, gỗ, ngói gần | một độ nhám, phẳng | nổi khối theo ảnh màu, thớ gỗ, hạt đá, bùn chân tường, rêu, vệt mưa, ướt và vũng nước | — | `surface` |
| Đá lát | ảnh 4 cm mỗi điểm | phiến tính theo mét: so le, gờ vát, sứt góc, vết đục | nét ở mọi cự ly | `lat` |
| Cây | 566 cây xa trên 419 lưới | 25 loài mọc theo «chiếm không gian» (Runions 2007), bề dày cành theo da Vinci, ảnh xa 24 hướng ăn nắng | 18.287 cây / 63 lệnh vẽ | `moc*` |
| Cỏ, hoa | thẻ lặp ô | chụp mặt đất từ trên xuống rồi trồng đúng chỗ xanh; lá có gió, lá xuyên sáng | 0,4 ms ở 4K | `thao` |
| Vườn, ruộng | tấm phẳng | luống thuốc, lúa, rau dựng từng lá | — | `vuon` |
| Trong nhà | tối, một màu | đèn vào theo từng ô cửa (4 kiểu song), luồng sáng, trời dội; ảnh môi trường riêng; sơn son, xà vẽ | — | `phong`, `trongnha` |
| Nhà xa | hộp | 17.528 nhà đúng dáng bản gần, 14.620 cây; 265 phủ, biệt thự 28 phong cách | một lưới một lệnh vẽ | `nhaxa`, `phuxa`, `thanhxa` |
| Công trình lớn | cung trời 240 m hiện bản 9 nghìn tam giác | thêm bậc 80 nghìn tam giác, hiện trong 2,1 × cỡ | — | `lodlon` |
| Đèn trời | khối cam trơn | giấy dó 8 múi, nẹp tre, ám khói | một lệnh vẽ | `dentroi` |

### 10.1 Lỗi có sẵn hoặc do vòng này gây ra, đã sửa

| Nhìn thấy | Nguyên nhân | Sửa |
|---|---|---|
| Vào game ở rìa thành thì **mất cả thành phố** | vùng nạp theo khoảng cách tới **tâm** (1.500 m) trong khi thành có bán kính 2.125 m | tính tới mép thành (`landmarks.js`) |
| Ngọn cỏ đen giữa đường | cờ `QH_LEAF` là chuỗi rỗng nên kiểm `if` luôn sai → chụp nhầm lá rụng thành đất | so với `undefined` |
| Viền đen quanh tán lá | màu ảnh lá trộn với nền đen khi thu nhỏ | chia lại theo độ phủ, viền khử răng cưa bằng số mẫu |
| Cây xa sáng hơn cây gần 27 % | ảnh xa không có phần khuất trong tán | hiệu chỉnh còn 8 % |
| Mức thấp mất hết đèn, núi cháy trắng, trong nhà đen | cờ `misc.x` chỉ bật trong ống hậu kỳ, mức thấp vẽ thẳng | bật trong `veThang()` |
| Mảng bóng tròn quanh cột đèn ở mức thấp | ô trường 4 m, cột 0,3 m bị phồng thành khối 4 m | ô 1,25 m, bỏ vật nhỏ hơn 0,42 ô |
| Đất, cỏ đêm bóng như đá ướt | phản chiếu môi trường không trừ phần đất xốp | vật liệu xốp giảm phản chiếu |
| Khựng 0,5 s ba lần sau khi vào | chương trình đầu tiên của vật nạp muộn biên dịch ngay trong khung | bỏ qua vật đó một khung, gửi biên dịch song song (`stats.hoan`, `stats.boVe`) |
| Áo, da người và lông thú tô như tường đá | three chỉ khai báo `USE_SKINNING` cho phần đỉnh, nên mọi nhánh riêng cho da, vải ở phần điểm ảnh im lặng không chạy | tự khai báo trong `chunks.js` |
| Nhà lớn vẽ hai lần mỗi khung | vỏ nhà mang cờ trong suốt vĩnh viễn để có lúc làm mờ (có từ trước) | đặc khi độ mờ 1, chỉ trong suốt lúc che người (`nhe.js`) |
| **Mức thấp: bước lên cỏ, cát, tuyết là game đứng hẳn** (có từ `51c0b6ed`) | mức thấp có 0 ô dấu chân nhưng hàm vẫn ghi vào mảng rỗng → `RangeError`; vòng lặp chính chỉ xin khung kế ở **cuối** khung nên một lỗi bất kỳ là dừng vĩnh viễn | chặn khi không có ô (`impact-fx-decal.js`). Kiểm: 40 bước không lỗi, 72 khung trong 1,2 giây sau khi đi |
| Thỉnh thoảng màn nạp đứng tới 57 giây | `compileAsync` của three không bao giờ báo xong nếu một vật liệu bị huỷ trong lúc chờ | `bienDichBen` (`nhe.js`) thôi chờ vật liệu đã huỷ; bộ đếm `nheStats.matCho`, `.matTen`. Một kẻ huỷ đã biết là `fx-creatures.js` (đàn chim); lần treo 57 giây chưa bắt được tận tay ai huỷ |
| Tường gạch khuất nắng có vệt trắng, mọi mức | bóng xa nhận ra «mái nhà» nhờ pháp tuyến hướng lên, mà pháp tuyến đã bị mạch gạch bẻ → mạch vữa được coi là mái và thoát bóng | hỏi bằng pháp tuyến gốc của mặt tường (`surface.js`, `chunks.js`) |
| Mức thấp: trời xanh thẫm như nửa đêm | vẽ thẳng ra màn hình nên vòm trời bỏ qua phơi sáng và đổi sang sRGB | vòm trời tự làm hai bước đó khi vẽ thẳng (`sky.js`) |
| Mức thấp: ra khỏi 800 m là hết thành phố, nhà xa là hộp trơn | ngưỡng cắt cũ | nhà xa 56 tam giác sinh bằng mã, nhìn tới 2.400 m (`cityblocks3d.js`) |
| Lá rơi là ô vuông phát sáng ban đêm | mặt phẳng, vật liệu không nhận ánh sáng | lá gập có gân giữa, nhận nắng (`fx-juice.js`) |
| Chân trời ngả xanh lục | ba kênh màu tính như ba bước sóng đơn | ma trận phổ (§10.5) |
| Hươu cao cổ trên thân cây; tuyết thành lưới ô vuông; viền tuyết màu kem | ngưỡng nhiễu trùng tần số lưới | nhiễu tự do quãng, vỏ cây nứt dọc theo loài |
| Đồng cỏ rắc hạt trắng khi đi | lá cỏ mảnh hơn một điểm ảnh, mặt sau lá sáng quá | bề ngang lá ≥ 1,2 điểm ảnh, hai tầng cỏ; điểm ảnh đổi mạnh giữa hai khung 11 → 5,5 % |
| Vừa vào game, đầu người chơi lơ lửng không thân 1,2–1,6 giây | lưới cắt cổ đánh dấu «đã sẵn sàng» theo lưới, mà vật liệu mỗi người một bản | hỏi đúng chương trình của đúng người (`soVe`, `matCat`) |
| Mức thấp đứng hình 4,65 giây ngay sau khi mở màn (bản cũ 12–15 giây trên màn nạp) | mức thấp mở màn mà không hâm nóng shader nào | gửi biên dịch từ đầu màn nạp (`hamSom`), hạn chờ riêng từng biến thể |
| Lá rơi đổi mùa làm khựng 382–445 ms | đổi vật liệu sang chương trình chưa biên dịch | vẽ tạm bằng vật liệu cũ tới khi có bản mới |
| Điện thoại: đồng cỏ lấm chấm que đen | cỏ Blender cũ tô mặt sau lá bằng pháp tuyến lật | `coCu` (`chunks.js`): 308 → 0 điểm đen trong ảnh mẫu |
| Áo NPC nhuộm loang lổ; vải của 8 mô hình gãy từng tam giác | §11.12 | §11.12 |
| Dân đứng xa mặc áo nhuộm có mảng màu da, tam giác đen trên áo (lỗi do chính đợt 24/12 gây ra) | dấu «lưới xa rách ảnh dán» ghi trong `WeakMap` theo lưới; bản lưới bỏ khuôn mặt cũ là lưới **mới** nên mất dấu, nhãn vải tra nhầm chỗ | đọc dấu từ chính thuộc tính của lưới (`aQhMau`). Đỉnh vải mang nhãn da: `npc_lao` 9,8 → 0,8 %, `npc_merchant` 6,4 → 0,2 %. Bài học: thứ gì ghi theo lưới mà cần sống qua một lần nhân bản thì phải nằm **trong** lưới |
| Hai bàn tay của `npc_nu`, bàn tay nam chính lệch màu với mặt | §11.12 | §11.12 |
| Rìa mọi bóng soi trên mặt hồ là vân ô bàn cờ, kèm chấm trắng lẻ (rõ nhất ở hồ sen chỗ người chơi xuất hiện) | tia dò phản chiếu khởi đầu lệch ngẫu nhiên theo điểm ảnh; cách đó cần khử răng cưa theo thời gian để làm mịn, game không có | dò theo bước đều (`surface.js › qhSSR`). Đo trên **cùng một khung hình**, đổi núm rồi chụp lại: điểm lệch mạnh khỏi trung vị 3 × 3 giảm 0,62 → 0,40 %; sân ướt đêm, sàn chính điện, sông, cầu không sinh vệt bậc thang. Ảnh `nuoc-truoc-sau.jpg` |

### 10.2 Vào game

Bản đầu của vòng này vào game **chậm hơn bản cũ 6 giây**. Ghi vết ba luồng (CPU chính, tiến trình GPU, hàng biên dịch) thấy bốn nguyên nhân, sửa cả bốn:

| Nguyên nhân | Đo | Sửa |
|---|---|---|
| Shader nặng nhất (mặt đất, đầu người 3,7 giây) gửi sau cùng, còn các luồng biên dịch ngồi không ở giây 4–8 | công trình nào cũng tự đứng chờ shader của mình | gửi ngay khi bắt đầu dựng, gom chờ một lần ở bước «ánh sáng» |
| 14 MB chữ shader đầy bộ đệm sang tiến trình GPU | luồng chính chờ 1,45 giây (cũ 0,11) | tỉa mã: 17,7 → 6,8 triệu ký tự, chờ còn 0,34 giây; 434/434 shader cho HLSL y hệt |
| Trường cao độ đọc hai lần trong mọi shader | 1.323 → 1.228 lệnh | đọc một lần, dùng lại |
| Cây dựng ở luồng chính | 2,2 giây | dựng trong Worker, còn 0,2 |

Sau khi sửa: mới 20,2 · 22,3 · 23,1 giây, cũ 21,4 · 22,3 · 23,0 giây (chạy xen kẽ, hồ sơ trình duyệt mới tinh, máy đang có phiên khác). Tổng CPU biên dịch 165 → 126 giây, tính bằng đồng hồ treo tường của từng chương trình; con số «bản cũ 106» đi kèm khi đó là sai, đo lại ở cuối mục này. Từ lần vào thứ hai trình duyệt đã nhớ shader.

**Vòng 3** thêm nhiều thứ phải dựng lúc nạp nên có lúc vào game chậm hơn vòng 2 tới 3 giây. Năm nguyên nhân, đã sửa cả năm:

| Nguyên nhân | Sửa |
|---|---|
| Shader mặt đất nặng gấp đôi (biên dịch riêng 1,77 → 4,18 giây) mà vẫn gửi muộn | một tam giác ẩn mang vật liệu này có mặt từ đầu nên shader đi ngay lượt gửi đầu tiên, song song với đầu người |
| Ô địa hình, kết cấu đất, nước, vị trí cây xếp chung một Worker dù không cần nhau | chia 1 / 2 / 3 Worker theo số luồng CPU (< 8 / < 12 / từ 12); vành đồi 500–1.200 m dựng tiếp sau khi vào |
| Khuôn cây tới trễ, cảnh phải trồng lại | cây chia 1–4 Worker; dựng trước đúng loài đang cần |
| Đảo bay, đá, mây dựng ngay trong những khung đầu | xếp hàng, mỗi khung rảnh làm một bước |
| Shader đầu người đứng cuối hàng biên dịch | lên đầu hàng |

**Mức thấp và điện thoại** trước nay mở màn mà không hâm nóng gì. Nay gửi biên dịch ngay từ đầu màn nạp, lúc các luồng biên dịch còn rảnh. Đo xen kẽ ba lượt, 1600×900 mức thấp:

| | Mới | `?qh=off` | Vòng 2 |
|---|---|---|---|
| Vào game (giây) | 18,7 · 23,5 · 22,9 | 19,3 · 25,7 · 25,4 | 21,5 · 25,0 |
| Luồng chính đứng lâu nhất lúc nạp (giây) | 1,5 · 2,0 · 1,8 | 10,3 · 13,7 · 12,6 | 4,1 · 4,0 |
| Khung dài nhất sau khi mở màn (ms) | 299 · 363 · 537 | 439 · 937 · 658 | 2.008 · 1.857 |

Màn cảm ứng 844×390 (một lượt mỗi bản): 33,1 giây so với 39,1 của vòng 2, đứng lâu nhất 4,6 so với 6,5 giây.

Mức cao, đo xen kẽ bốn vòng, hồ sơ trình duyệt mới tinh: vòng 3 19,1 · 20,8 · 19,7 · 21,0 giây, vòng 2 20,3 · 20,0 · 19,9 · 19,9 giây. Giữa 20,3 so với 20,0: vòng 3 ngang vòng 2 (so với cách vẽ cũ thì xem cuối mục này).

Sau đợt vải và nhuộm (24/12), đo lại khi máy đang có việc khác chiếm khoảng 13 nhân, CPU 75–80 %: vòng 3 31,3 · 32,8 · 31,3 giây, vòng 2 30 · 30 · 29,7. Một loạt khác: mới 28,6 · 29,9 · 32,4 giây, `?qh=off` 27,4 · 26,7 · 26,8.
Khi CPU bị tranh, phần CPU biên dịch nhiều hơn (§6) lộ ra thành khoảng 3 giây chờ. Máy ít nhân sẽ gặp đúng cảnh này ở lần vào đầu; từ lần hai trình duyệt đã nhớ shader.

**Khựng ngay sau khi mở màn, bước chờ cuối và CPU biên dịch (24/12).** Đo lại bản đã ghi «xong» thì thấy hai câu của chính tài liệu này sai: vào game **không** ngang cách vẽ cũ, và CPU biên dịch **không** chỉ hơn 20 % mà hơn **74 %** (đo từng chương trình một, ghim vào 8 nhân, xen kẽ hai bản).
Ghi vết luồng chính, tiến trình đồ hoạ và lệnh D3D của từng khung ra mười nguyên nhân. Dấu ★ là lỗi có sẵn từ bản `main`: sửa xong thì cả `?qh=off` cũng vào nhanh hơn bản `main` thật.

| Nguyên nhân | Đo | Sửa |
|---|---|---|
| ★ Chỉ số xương là số nguyên: ANGLE dịch lại shader đỉnh cho kiểu thuộc tính đó **ở lần vẽ đầu**, cổng «vẽ không chờ» không biết | 14 lần dịch lại, luồng chính đứng 1,64 giây ngay sau khi mở màn | đổi sang số thực lúc nạp (`xuong.js`): 0 lần, khung dài nhất 983 → 233 ms; tốn thêm 1,7 MB cho 141 nghìn đỉnh |
| ★ Hâm nóng shader bóng đổ bằng cảnh có sương, còn three vẽ bóng với cảnh rỗng: khoá lệch, gửi trước bao nhiêu bỏ phí bấy nhiêu | 230 chương trình, 15 cái không ai dùng | hâm nóng bằng bản cảnh không sương, tính cả người và thú: 215 |
| ★ Đợi hết mọi chương trình rồi mới mở màn, mà gửi ở khung cuối cùng | 8–14 chương trình, ngồi chờ 1,9–3,8 giây | gửi từ khung thứ hai dưới màn che; mở màn khi hai khung liền không thiếu vật đáng kể nào, chậm nhất 1,2 giây; vật tới muộn hiện sau |
| ★ Dựng nốt khối phố còn lại (`rest`) trong **một** tác vụ ngay sau khi mở màn | 0,3–0,9 giây | mỗi mẫu nhà một lát |
| ★ three duyệt lại cả cảnh để tìm đèn ở **mỗi** lần gửi biên dịch | hơn 5.800 vật × số lượt gửi | tìm một lần, dùng lại (`chiDen`) |
| Đầu của người chơi dựng muộn | 10 giây sau khi có thân | xin ngay lúc đăng ký |
| Mọi con thú chung một chương trình nhưng nạp cuối cùng | tới muộn 0,3–1,4 giây | một tam giác ẩn mang đúng vật liệu đó gửi từ đầu |
| Sư Phụ ngồi xuống thì áo đổi sang lưới 18 khuôn, chương trình mới chưa xong | biến mất vài khung | vẽ tạm bằng lưới cũ |
| Nướng ảnh môi trường lần đầu khi shader của nó còn đang biên dịch | ảnh rỗng, cỡ khác nên vật liệu biên dịch lại | để dành chỗ đúng cỡ ngay lúc tạo, nướng khi chương trình đã sẵn |
| Shader của lớp này nặng hơn và có bản trùng | 136,6 giây CPU, bản cũ 78,3 | năm việc dưới đây |

**Năm việc giảm CPU biên dịch**, chọn bằng cách tắt từng khối trong shader thật rồi đo lại (`output/khoi-ct.mjs`):

1. **Bỏ một phép `asin`** trong phép đổi hướng nhìn sang toạ độ ảnh trời. Mọi vật liệu đều có nó; trình biên dịch D3D trải nó ra rất dài, riêng nó chiếm 10–12 % của shader chuẩn. Thay bằng `v = 0,5 + 0,5·sign(y)·√(1 − √(1 − |y|))`, phép ngược chỉ có nhân và cộng, đường chân trời vẫn được chia dày. Ảnh trời vẽ theo đúng phép mới nên không lệch.
2. **Một thân người một chương trình.** Lưới gốc mang 12 khuôn mặt cũ dù đầu cũ đã cắt, nên ba loại vải biên dịch hai lần (có khuôn, không khuôn), và loại `-e3` thêm một lần nữa. Nay bỏ khuôn mặt cũ khỏi lưới, dùng chung khoá, và chỉ biên dịch **sau** khi nhân vật đã đăng ký với hệ đầu mới: 11 → 6 chương trình thân người.
3. **Nhuộm áo tính bằng JS** (`nhuom.js`). Màu vải đã nhuộm chỉ phụ thuộc màu nhuộm chứ không phụ thuộc điểm ảnh; trước đây mỗi điểm ảnh đổi RGB → HSV → RGB hai lần. So với bản GLSL trên GPU ở 24 bộ màu × 256 màu vải: lệch lớn nhất 2,7 × 10⁻⁶.
4. **Chỉ người mới mang mã của người**: nối cổ, dệt áo, nhuộm tay nằm trong `#ifdef QH_THAN`, thú không phải biên dịch.
5. **Bỏ mã mí mắt của đầu cũ** khi đầu mới đã thay.

Đo trên tiến trình đồ hoạ ghim vào 8 nhân nhỏ, ba bộ shader thật của game xen kẽ trong cùng một lượt (`output/gia-nguoi.mjs`, `gia-nhieu.mjs`). «Lần đầu» = trộn muối vào mã để driver coi như chưa từng thấy.

| | Cách vẽ cũ | Trước 24/12 | Nay |
|---|---|---|---|
| Số chương trình lúc vào | 231 | 221 | 210 |
| **CPU giây, người vào lần đầu** | 78,3 | 136,6 (+74 %) | **111,5 (+42 %)** |
| CPU giây, driver đã nhớ phần điểm ảnh | 66,6 | 140,7 | 116,3 |
| Trong đó thân người | 7 × 0,78 = 5,4 | 11 × 2,35 = 25,9 | 6 × 1,84 = 11,0 |
| Vật liệu chuẩn | 129 × 0,48 = 61,6 | 96 × 0,86 = 82,7 | 96 × 0,78 = 74,8 |
| Đất · đầu mới · tóc | 0,9 · – · – | 4,9 · 5,7 · 2,0 | 5,3 · 4,9 · 2,0 |

Phần còn vượt nằm ở vật liệu chuẩn: mỗi cái nặng hơn 1,6 lần vì mang bóng xa, nắng hắt, đèn đêm, bề mặt. Trong 210 chương trình còn 33 cái trùng nguyên mã điểm ảnh với cái khác (16,0 giây CPU), chỉ khác phần đỉnh → việc 5 ở §13.

Vào game, máy 32 luồng, 1600 × 900, mức cao, mười lượt xen kẽ hai bản dựng production, trình duyệt trắng: bản này giữa **18,4** giây, `main` 19,5, cùng bản dựng với `?qh=off` 17,7; tải máy lúc đo dao động 12–92 %.
Tách theo tải thì khác: lúc máy thật rảnh (12–18 %) bản này **chậm hơn `main` 1,0–1,5 giây** (15,6 và 16,3 so với 14,5 và 14,6). Có hai lượt lệch hẳn, 27,0 và 52,9 giây; xem bảng cuối mục.
Khung dài nhất sau khi mở màn 133 và 217 ms, `main` 417 và 433; tổng các khung trên 90 ms 0,38 và 1,35 giây so với 1,10 và 1,42. Máy yếu giả lập (8 nhân nhỏ, ba lượt): 37,0 giây so với 37,1, `?qh=off` 42,0; khung dài nhất 317 ms so với 717.
Trên máy yếu, mở màn xong còn đúng hai người dân đứng cách 25–28 m hiện muộn 0,04 giây.

**Lượt lệch hẳn là do máy hay do mã?** Lượt nào lâu bất thường cũng rơi vào bản này nên phải kiểm, không được đổ cho máy bận. `output/vaodai.mjs` ghi mỗi nửa giây CPU của chính trình duyệt đo và CPU của mọi việc khác trên máy (24 lượt, xen kẽ với `?qh=off` cùng bản dựng):

| Việc khác đang chiếm (trên 32 luồng) | Ưu tiên của trình duyệt đo | Vào game, bản này | Vào game, `?qh=off` | Tổng khung > 90 ms trong 9 giây đầu, này / cũ |
|---|---|---|---|---|
| 9–14 | thấp | **21,4** (19,8–23,2) | 23,0 (21,7–23,9) | 0,9 / 1,9 giây |
| 25–26 | thấp | 40,3 (39,4–43,0) | **31,8** (31,0–33,2) | 3,9 / 3,2 giây |
| 21–26 | bình thường, như người chơi mở | **31,6** (28,9–32,9) | 34,4 (34,3–35,0) | 4,7 / 3,5 giây |

Lượt lệch là do máy hết nhân. Nhưng chỉ khi trình duyệt chạy ở ưu tiên thấp (tôi đặt vậy suốt các đợt đo để nhường máy cho việc khác) thì bản này mới thua: tiến trình đồ hoạ của Chromium luôn ở ưu tiên cao hơn, hàng biên dịch dài hơn của bản này lấy hết nhân còn lại, luồng chính bị bỏ đói ở hai bước nạp đầu. Ở ưu tiên bình thường thì bản này mở màn sớm hơn khoảng 3 giây, đổi lại 9 giây đầu giật nhiều hơn 1,2 giây vì vài shader còn dịch nốt.
Giá thật vẫn là CPU: tới lúc vào game, lần đầu, cả trình duyệt tốn 227 giây CPU so với 115 (riêng tiến trình đồ hoạ 172 so với 87).

### 10.3 Khung hình

Trước đợt cuối, mỗi khung của bản mới chậm hơn bản cũ 7–9 % ở 1600×900. Nút cổ chai là luồng chính, không phải GPU. Đếm từng khung ở đại lộ:

| Việc thừa | Trước | Sau |
|---|---|---|
| three tra lại chương trình | 274 lần | 48 |
| lượt vẽ cảnh chính | 2.009 | 1.918 |
| tính ma trận (10.500 vật, một nửa đang ẩn) | 4,1 ms | 3,0 ms |

Ở 4K thì GPU là nút cổ chai và bờ sông còn chậm hơn bản cũ 16 %: three xếp vật đặc theo vật liệu nên vật xa được tô trước rồi bị vật gần đè lên. Nay vật có tâm trong 30 m
vẽ trước, phần còn lại vẫn gom theo vật liệu: bờ sông 22,3 → 17,5 ms, đại lộ 33,9 → 30,3 ms, ở 1600×900 không đổi. Bốn quãng hay gần trước hẳn đều không lợi hơn (thêm lần đổi vật liệu).

Kết quả đo xen kẽ, bản production, 1600×900, mức cao (ms mỗi khung, mới / cũ):

| Nơi | Giờ | Mới | Cũ | Chênh | Lượt vẽ mới / cũ | Triệu tam giác mới / cũ |
|---|---|---|---|---|---|---|
| Đại lộ | 10 h | 20,5 | 23,9 | −14 % | 1.818 / 1.901 | 6,07 / 7,33 |
| Đại lộ | 21 h | 21,6 | 24,8 | −13 % | 1.831 / 1.909 | 6,08 / 8,43 |
| Sơn Môn | 10 h | 18,8 | 23,3 | −20 % | 1.201 / 1.263 | 3,85 / 5,34 |
| Sơn Môn | 21 h | 17,4 | 20,3 | −14 % | 1.268 / 1.396 | 3,97 / 6,82 |
| Chợ | 10 h | 27,4 | 30,8 | −11 % | 923 / 948 | 4,31 / 5,29 |
| Chợ | 21 h | 35,3 | 42,6 | −17 % | 886 / 915 | 4,18 / 5,80 |
| Bờ sông | 10 h | 16,8 | 21,8 | −23 % | 514 / 516 | 2,54 / 3,56 |
| Bờ sông | 21 h | 25,1 | 28,6 | −12 % | 521 / 594 | 2,55 / 4,34 |
| Ngự kiếm 110 m | 10 h | 46,5 | 52,4 | −11 % | 1.649 / 1.798 | 5,23 / 5,74 |
| Ngự kiếm 110 m | 21 h | 55,5 | 72,5 | −23 % | 1.869 / 1.921 | 5,86 / 7,02 |
| Trong chính điện | 10 h | 15,0 | 18,1 | −17 % | 283 / 433 | 0,64 / 1,38 |
| Trong chính điện | 21 h | 15,1 | 16,9 | −11 % | 291 / 436 | 0,62 / 1,37 |

Chợ và ngự kiếm ban đêm đo ba lần (chợ −19, −17, +25 %; ngự kiếm −25, −23, −2 %), bảng ghi lần giữa. Lần +25 % rơi đúng lúc việc khác chiếm 78 % card.

Ở 4K (3840×2160) phải đo từng trang một, luân phiên hai vòng, lấy lượt tốt nhất của mỗi bản: bộ nhớ card lúc đó đầy 7,6 / 8 GB, mở hai trang cùng lúc thì số nhảy từ −87 % tới +320 %. Máy đang bận nên luồng chính vẫn là nút cổ chai. Lúc card rảnh hơn và GPU là nút cổ chai, bờ sông ở mức −5…+1 % so với bản cũ:

| Nơi | Giờ | Mới | Cũ | Chênh | Lượt vẽ mới / cũ | Triệu tam giác mới / cũ |
|---|---|---|---|---|---|---|
| Đại lộ | 10 h | 36,8 | 54,6 | −33 % | 1.793 / 1.866 | 6,02 / 7,29 |
| Sơn Môn | 10 h | 32,7 | 53,1 | −38 % | 1.185 / 1.236 | 3,79 / 5,29 |
| Chợ | 10 h | 27,1 | 37,1 | −27 % | 775 / 772 | 3,96 / 4,87 |
| Bờ sông | 10 h | 22,2 | 29,8 | −26 % | 519 / 517 | 2,56 / 3,54 |

**Vòng 3** (24/12, 1600×900, mức cao, ms mỗi khung, đo xen kẽ, mới / `?qh=off` và mới / vòng 2):

| Nơi | Giờ | so với `?qh=off` | so với vòng 2 |
|---|---|---|---|
| Đại lộ | 10 h / 21 h | 14,3 / 20,5 (−30 %) · 15,6 / 21,6 (−27 %) | +6 % · +5 % |
| Sơn Môn | 10 h / 21 h | 18,6 / 17,0 (+10 %, lượt nhiễu) · 31,5 / 42,2 (−25 %) | −11 % · +3 % |
| Chợ | 10 h / 21 h | 29,4 / 35,6 (−17 %) · 29,3 / 35,0 (−16 %) | −5 % · +8 % |
| Bờ sông | 10 h / 21 h | 18,3 / 22,8 (−20 %) · 20,6 / 25,5 (−19 %) | +3 % · +2 % |
| Ngự kiếm 110 m | 10 h / 21 h | 40,8 / 53,8 (−24 %) · 42,0 / 55,1 (−24 %) | +6 % · −4 % |
| Rừng ngoài thành | 10 h / 21 h | 11,5 / 14,1 (−18 %) · 13,8 / 14,9 (−7 %) | +8 % · +5 % |

Đá, cây sườn, đáy đảo, hai tầng cỏ tốn thêm trung bình 2 % so với vòng 2.

### 10.4 Gộp thử với nhánh «Sống Động» (23/12)

Dựng thử cây gộp `main` 2f27857a + `feat/song-dong-2026-12-22` 49fd1d12 + nhánh này 55cdd57d (bản production, chỉ để chạy thử, không thuộc nhánh nào), so xen kẽ với bản `main` đang có, 1600×900, mức cao.
Gộp không xung đột, không lỗi trang, `test-game-quanghoc` 40/40 trên cây gộp, sáu cảnh nhìn đúng ở cả hai phần. Ảnh: `output/quang-hoc-2026-12-22/gop-thu.jpg`.

| Nơi | Giờ | Gộp (ms) | `main` (ms) | Chênh | Lượt vẽ gộp / `main` |
|---|---|---|---|---|---|
| Đại lộ | 10 h / 21 h | 16,9 / 16,0 | 27,5 / 28,2 | −38 / −43 % | 1.066 / 1.901 |
| Sơn Môn | 10 h / 21 h | 24,8 / 19,2 | 35,9 / 29,7 | −31 / −35 % | 993 / 1.263 |
| Chợ | 10 h / 21 h | 11,1 / 11,4 | 17,0 / 16,2 | −35 / −29 % | 630 / 949 |
| Bờ sông | 10 h / 21 h | 8,4 / 8,5 | 10,6 / 11,3 | −21 / −25 % | 504 / 515 |
| Ngự kiếm 110 m | 10 h / 21 h | 35,6 / 21,3 | 63,1 / 35,9 | −44 / −41 % | 956 / 1.819 |

**Còn vướng: vào game.** Bốn lượt luân phiên, máy đang bận: gộp 34,4–37,8 giây, `main` 24,1–30,9 (riêng nhánh này ngang `main`). Hai chỗ tốn, đều ở phần Sống Động:

1. Vật liệu `sd-da-nang` (35 loại bề mặt trong một shader, ~6 giây biên dịch): bản nhân bản có màu chỉ được gửi ở khung đầu tiên, giây 19–22, nên luồng chính đứng 2,2 giây. Gửi sớm ở đầu `napDau` cùng
   `moiVL` thì hết đứng, vào game còn 28,6–37,7 giây (giữa khoảng 31). Bản vá 3 tệp đã thử chạy được, giao cho phiên giữ các tệp đó.
2. Dựng công trình ở luồng chính 4,75 giây (`chayHang` 2,8 · `congTrinh` 1,1 · `chayKhung` 0,8).

**Đã xong phía Sống Động** (`157383e5`, 24/12, số do phiên đó báo): vào game trên cây gộp 18,5–19,1 giây so với 17,5–19,1 khi tắt cả hai phần; không cần bản vá 3 tệp nữa.

**Gộp thử lần cuối** (24/12): `main` 2f27857a, `feat/song-dong-2026-12-22` 157383e5 và nhánh này 7c9b341b, không xung đột. Trên cây gộp: quanghoc 79/79 · songdong 25/25 · songdong-vfx 102/102 · songdong-dongtac 19/19 · upgrade-gates 9/9; bản production mở được, bốn cảnh không lỗi trang.
Tốc độ so với cách vẽ cũ (`?qh=off`, chưa có phần Sống Động), 1600 × 900, mức cao, xen kẽ, **hai lần đo lúc máy bận** nên ghi tỉ lệ chứ không ghi mili giây:

| Nơi | 10 h | 21 h | Lượt vẽ gộp / cũ |
|---|---|---|---|
| Đại lộ | −44 · −38 % | −40 · −33 % | 1.116 / 1.899 |
| Chợ | −36 · −37 % | −42 · −22 % | 661 / 948 |
| Sơn môn | −27 · −23 % | −24 · −23 % | 1.008 / 1.260 |
| Bờ sông | −36 · −20 % | −26 · −26 % | 535 / 514 |
| Rừng (một lần) | −24 % | −12 % | 248 / 172 |

**Gộp thử với bản cuối** (24/12): `cef487b8` + `feat/song-dong-2026-12-22` 75f878a9 (đã chứa `main` 2f27857a), không xung đột. Trên cây gộp: quanghoc 89/89 · songdong 25/25 · songdong-vfx 102/102 · songdong-dongtac 19/19 · upgrade-gates 9/9; bản production mở được, bốn cảnh không lỗi trang.
Vào game, năm lượt xen kẽ lúc máy bận sẵn 47–71 %: cây gộp giữa 32,3 giây, `main` 33,5.
Mã cuối của nhánh là `2fde7af9`: sau bản đã gộp thử chỉ đổi `surface.js` (phản chiếu mặt hồ, §10.1) và ca kiểm của nó; thử gộp lại bằng `git merge-tree` với cùng 75f878a9 vẫn không xung đột, chưa dựng lại bản production của cây gộp.

**Còn vướng trên cây gộp: 5–6 giây đầu sau khi mở màn giật hơn `main`.** Tổng các khung trên 90 ms trong 9 giây đầu 7,9 giây so với 2,6 (cùng năm lượt đó). Tách từng phần trên cùng một bản dựng, hai vòng, máy bận sẵn 33–54 %:

| Bật | Tổng khung > 90 ms trong 9 giây đầu | Khung dài nhất |
|---|---|---|
| chỉ Quang Học (`?sd=off`) | 2,4 giây | 317 ms |
| chỉ Sống Động (`?qh=off`) | 3,8 · 4,9 giây | 800 · 867 ms |
| cả hai | 4,7 · 5,2 giây | 767 · 900 ms |
| `main` | 2,0 · 2,5 giây | 317 · 450 ms |

Phần chênh là hàng đợi dựng cảnh trời của Sống Động chạy ngay sau khi mở màn (`thay.js › dungTreo`, mỗi 260 ms một công trình). Nặng nhất là Thiên Cung: `daotroi.js › thienCung` gọi `khoiTuTruong` tám lượt trong **một** tác vụ để suy khối va chạm từ trường khoảng cách, 0,82 giây luồng chính.
Khối đó không đổi giữa các lần chơi nên có thể tính sẵn thành bảng, hoặc cắt lát như phần dựng lưới. Đã báo cho phiên giữ tệp. (Bỏ khỏi bảng một lượt `?sd=off` vào mất 41,3 giây rồi đứng gần 8 giây sau khi mở màn: lượt đó không ghi tải máy, nhưng cùng kiểu với các lượt quá tải ở §10.2.)

Lần đầu mở một bản dựng mới trên một máy, driver phải biên dịch shader từ đầu nên vào game lâu hơn hẳn những lần sau. Cảnh báo X4008 ở `sdPert` (`songdong/vatlieu.js`) phía Sống Động đã sửa (`d131acf3`): cây gộp cuối không còn cảnh báo nào.

### 10.5 Vòng 3 (23/12): bỏ nốt những chỗ lộ «đồ hoạ web»

Ảnh cùng góc, cùng giờ, vòng 2 | vòng 3: `output/quang-hoc-2026-12-22/v3-*.jpg`.

| Phần | Trước đó nhìn thấy | Nay | Số đo | Tệp |
|---|---|---|---|---|
| Màu trời | chân trời xanh lục, hoàng hôn nâu | tán xạ tính theo phổ, khớp về ma trận 3 × 3 cho bản ba kênh | lệch màu Δu′v′ so với bản tính đủ phổ: trời giữa 0,0085 → 0,0014, lớn nhất 0,0186 → 0,0070; nắng 0,0042 → 0,0006 | `atmos`, `sky`, `scripts/quanghoc-quangpho.mjs` |
| Mây quanh đảo | vân sọc, vật trong mây có răng cưa | chi tiết nhỏ lấy ở mặt trước khối mây, trung bình ô 2 × 2, xếp theo chiều sâu | — | `mayle`, `ovuong` |
| Đảo bay | đáy là đĩa tròn phẳng | núi lộn ngược nhiều chóp, gân dọc, bậc đá, dây leo; mặt đảo thành bãi cỏ | sâu 1,26 / 0,98 / 1,42 / 0,88 bán kính; ba dáng + đảo chủ | `daobay`, `lat` |
| Núi xa | viền răng cưa, sườn phẳng | đỉnh lưới tự ghim vào sống núi (dò trong nửa ô trên và nửa ô dưới), tuyết theo sống và rãnh, mạnh nhất từ 780 m | viền trời liền ở 1600×900 | `farlands` |
| Vách và đất hoang | đồi nhọn như kim tự tháp, đá kéo sọc | vách sa thạch xếp lớp, 1.541 khối đá nứt trong 331 cụm, 121 mỏm, cụm cột kiểu Trương Gia Giới, 4.084 cây trên sườn | đá 604–698 nghìn tam giác khi ở ngoài thành, 216 nghìn khi nhìn từ trong thành; chọn chỗ 0,23 ms mỗi ô 64 m | `dada`, `dahinh`, `surface` |
| Đồng cỏ | lá to bản, thưa | hai tầng cỏ, 140 lá mỗi mét vuông | điểm ảnh đổi mạnh giữa hai khung khi đi 11 → 5,5 % | `thao` |
| Cây, lá, vỏ | hoa như giấy cắt, vỏ loang như hươu cao cổ | ảnh cành ghép từ ngân hàng «con dấu» lá, vỏ nứt theo loài, độ phủ giữ đều mọi bậc | 25 loài; lệch độ phủ ≤ 0,2 điểm (trước 8,4); dựng 1,34 s mọc + 5,49 s ảnh + 0,75 s vỏ, chia 1–4 Worker | `moc-gen`, `moc-tex`, `moc-tho` |
| Phố | mặt lát lẫn vân, tường khuất nắng có vệt trắng | phiến lát tính theo mét cho mọi loại mặt đường, hết vệt | — | `lat`, `surface`, `citydress3d` |
| Mặt hồ | chấm lấp lánh, phản chiếu vỡ vụn | gợn nhỏ hơn điểm ảnh đổi thành độ nhám | — | `chunks` |
| **Mức thấp, điện thoại** | trời sai màu, mây đĩa phẳng, hết 800 m là hết thành, đứng game khi giẫm cỏ | mây sáu hướng, trời đúng phơi sáng, 5.334 nhà xa tới 2.400 m, lá rơi có khối | bốn dáng mây 384 × 192, nướng 3–5 ms mỗi dáng, 3,1 MB; cảnh bay 261 lệnh vẽ | `maynhe`, `cityblocks3d`, `fx-juice` |

Khối đá, cột đá và rễ đảo chỉ đặt ở nơi dốc quá 42° hoặc dưới đáy đảo, tức chỗ người chơi vốn không đứng được; luật đi lại giữ nguyên. Cột lớn chặn được người đang bay.

### 10.6 Lên web (24/12): máy nào thấy hình mới, và lối lùi

Đo và xem ảnh mới làm trên một máy (RTX 4070, D3D11) và Android giả lập. Trang thật có đủ loại máy, nên bản đưa lên có công tắc theo máy và cầu chì tự lùi (`src/game/quanghoc/cauchi.js`).

| Máy | Mặc định | Đổi bằng tay |
|---|---|---|
| Máy tính, Android | hình mới | `?qh=off` về cách vẽ cũ |
| iPhone, iPad | cách vẽ cũ: chưa thử trên máy thật, từng bị hệ điều hành đóng trang vì bộ nhớ (docs/IOS-DICH-CHUYEN-MANIFEST.md) | `?qh=on` để thử hình mới |

| Cầu chì nhảy khi | Dấu ghi | Việc làm |
|---|---|---|
| card màn hình từ chối một chương trình (vật đó sẽ vô hình) | `shader` | đang ở màn nạp: tải lại một lần, vẽ kiểu cũ · đang chơi: để lần vào sau |
| mất ngữ cảnh đồ hoạ khi đã ở mức thấp | `ngucanh` | tải lại một lần, vẽ kiểu cũ |
| hai lần liền trang bị đóng khi đang hiện (không sự kiện nào báo) | `sap` | lần thứ ba vẽ kiểu cũ |

- Dấu giữ 7 ngày rồi thử lại. Tải lại chỉ xảy ra khi vừa ghi được một dấu **mới**, nên không thể lặp vô hạn; chế độ riêng tư không ghi được thì không tải lại.
- Mất ngữ cảnh ở mức vừa hoặc cao vẫn theo lối có sẵn: hạ xuống mức thấp rồi tải lại.
- Bộ đếm: `qh.report().cauChi` = { `vi`, `shaderHong`, `daLui` }. Nhật ký sập gửi về máy chủ (`node scripts/crash-logs.mjs`) nay ghi máy đang vẽ bằng cách nào, vì sao.

| Thử bằng Chromium trên bản dựng production (`node scripts/quanghoc-cauchi.mjs <nhóm>`) | Kết quả |
|---|---|
| iPhone giả lập: mặc định · `?qh=on` | hình cũ · hình mới, đều 0 lỗi |
| máy tính bình thường | hình mới, không dấu lùi; rời trang thì dấu «đang chạy» hết |
| chèn `#error` vào một chương trình lúc nạp | tải lại đúng một lần, vào bằng cách cũ |
| chương trình hỏng lúc đang chơi | không tải lại; lần vào sau vẽ cách cũ |
| `forceContextLoss()` ở mức thấp | tải lại một lần; mất nữa thì hiện lời nhắn có sẵn, không tải lại |
| `chrome://crash` hai lần liền | lần thứ ba vẽ cách cũ, 0 lỗi |

**Lỗi lộ ra nhờ bài thử iPhone**: `ganNguoi` vẫn đọc ảnh áo của năm mô hình ở cả máy không dùng hình mới, và ảnh nén KTX2 của iPhone không đọc được bằng canvas nên báo cảnh báo. Nay máy không dùng hình mới thì thôi ngay dòng đầu; ảnh nén thì bỏ qua, đếm vào `nguoi.xa.nen`.

**So với bản đang chạy trên web** (`3d03be41`, 19/12): mỗi lượt một trình duyệt mới, kho đệm trống, hai bản xen kẽ, máy đang bận việc của phiên khác 56–78 %. Mỗi ô: bản cũ → bản mới.

| Máy | Vào game (giây) | Tải (MB) | Trang: đỉnh bộ nhớ (MB) | Trang: 12 giây sau khi vào | Tiến trình GPU: đỉnh |
|---|---|---|---|---|---|
| Máy tính, mức cao | 27,2 → 25,7 | 45,6 → 40,6 | 1.575 → 1.657 (trước khi sửa 1.933) | 1.575 → 1.599 | 2.367 → 2.634 |
| Máy tính, mức thấp | 40,4 → 34,8 | 41,4 → 37,5 | 1.169 → 1.220 (trước khi sửa 1.349) | 1.165 → 1.189 | 1.586 → 1.536 |
| Android giả lập, mức vừa | 44,8 → 29,2 | 45,6 → 40,7 | 1.491 → 1.637 (trước khi sửa 1.643) | 1.482 → 1.539 | 1.604 → 1.536 |
| iPhone giả lập (hình cũ ở cả hai bản) | 60,4 → 64,6 | 89,4 → 90,9 | 1.389 → 1.304 | 1.292 → 1.289 | 1.206 → 1.210 |

- **Đính chính**: §6 trước đây chỉ đếm bộ nhớ ở lớp WebGL và kết luận «không hơn bản cũ». Đếm cả tiến trình trình duyệt thì bản đầu hơn tới 346 MB ở đỉnh. Cảnh không giữ thừa (mảng số của cảnh 257 so với 265 MB); phần hơn nằm ở **luồng phụ làm xong vẫn ngồi đó** và mảng nháp bỏ đi mà chưa dọn.
- **Cách sửa**: thợ cây chỉ mở thêm khi mọi thợ đều bận, rảnh 1,5 giây là nghỉ (thợ cuối 15 giây); thợ kết cấu đất, thợ vị trí cây nghỉ sau 4 giây; thợ dựng đầu, thợ nếp vải sau 5 giây. Bộ nén đọc mức gốc của ảnh theo từng hàng, dùng lại mảng nháp: 44 → 14,7 MB mỗi ảnh 1024², kết quả giống từng byte (có mốc băm trong bộ kiểm). Canvas vẽ lá, đọc nếp, đọc áo trả vùng nhớ ngay khi đọc xong.
- Bộ đếm: `qh.report().moc.thoMo` (số thợ cây cao nhất từng mở cùng lúc), `nguoi.thoNghi` (số lần thợ dựng đầu nghỉ).
- Giả lập sát điện thoại hơn (8 luồng, `?qhoff=nen` vì điện thoại không có S3TC): vào 60,1 → 31,1 giây, đỉnh 1.491 → 1.572 MB, sau 22 giây 1.464 → 1.426 MB.
- Còn lại: đỉnh ngắn ngay sau khi mở màn, lúc giải ảnh nếp vải của người ở xa cùng lúc với các mô hình nạp sau. Tiến trình GPU ở mức cao hơn khoảng 10 %: nhiều chương trình vẽ hơn.

**Ba chỗ đổi hình lọt khoá, tìm ra nhờ bộ kiểm của phiên khác** (`test-game-flora-hooks`, `test-game-outfits`): màu cỏ xa trên đồi khô, lá sen, lá rơi. Màu của chúng chỉnh cho cách tính sáng mới, ở cách vẽ cũ thì sai (lá rơi ra đốm đen). Nay tắt lớp mới là về đúng hình, đúng vật liệu cũ; có ca kiểm giữ.

## 11. Mặt người

> Lệnh gốc (23/12): «mặt của nhân vật hiện tại rất xấu như đồ họa gta san ấy quá kém tôi muón như gta6 ấy».
> Ảnh nghiệm thu: `output/quang-hoc-2026-12-22/mat-truoc-sau.jpg` (22 người, cũ | mới, cùng dáng · góc · nắng 10 h), `mat-can-canh.jpg`,
> `mat-ban-than.jpg`, `mieng-noi.jpg`.

### 11.1 Vì sao mặt cũ trông như game 2004

Soi 22 nhân vật ở 0,62 m, cùng một nắng:

1. Mắt là **hình vẽ trong ảnh**: không nhãn cầu nên không ướt, không có đốm trời phản chiếu, không đảo được.
2. Mi, môi, cánh mũi không có khối riêng; bóng của chúng **nướng sẵn trong ảnh** nên không đổi theo nắng.
3. Da, tóc, vải chung một vật liệu nhám 1,0: không lỗ chân lông, không bóng dầu, không tán xạ (da tối đi là xám chết).
4. Tóc, râu là **một khối đặc**. 13 trong 22 bộ xương không có morph nên không chớp mắt.

Tô lại ảnh cũ chỉ chữa được mục 3. Cả bốn mục đều là **thiếu hình**, nên bỏ hẳn phần đầu cũ và dựng đầu mới.

### 11.2 Nguồn và số rút ra

| Nguồn | Dùng gì |
|---|---|
| Nhân trắc mặt người Kinh 18–25 tuổi, n = 7.376 ([bài](https://tapchinghiencuuyhoc.vn/index.php/tcncyh/article/download/1358/878)); [TMH](https://tapchitaimuihong.vn/index.php/tmh/article/download/331/196/1391); [Hoàng Thị Đợi](https://sdh.hmu.edu.vn/images/TTLA%20HoangThiDoi.pdf); [Farkas 2005](https://www.researchgate.net/publication/7682966_International_Anthropometric_Study_of_Facial_Morphology_in_Various_Ethnic_GroupsRaces) | hộp sọ rộng 152/149 mm, sâu 181/175; gò má 139/131; góc hàm 120/118; khe mắt 31,6/30,8; hai khoé trong 35,2/34,2; mũi rộng 40,8/37,5; miệng 50,4/48,3; trán 72/68; mũi–cằm 108/106 (nam/nữ) |
| [Next-Generation Life](https://www.iryoku.com/next-generation-life/) và [GDC 2013](https://archive.org/details/GDC2013Jimenez) (Jimenez) | da hai thuỳ bóng, mắt có giác mạc và bóng mi, độ khuất riêng cho hốc mắt, miệng |
| [Jensen 2001](http://graphics.ucsd.edu/~henrik/papers/skin_bssrdf/skin_bssrdf.pdf), [Donner & Jensen 2006](https://graphics.ucsd.edu/~henrik/papers/spectral_skin_shading/spectral_skin_shading.pdf), [Jimenez 2010 (màu da động)](https://www.researchgate.net/publication/220184617_A_Practical_Appearance_Model_for_Dynamic_Facial_Color) | quãng tán xạ từng kênh màu, vùng máu ở má, mũi, tai |
| [Karis 2016 — tóc](https://blog.selfshadow.com/publications/s2016-shading-course/karis/s2016_pbs_epic_hair.pdf), [tóc sợi Frostbite 2019](https://advances.realtimerendering.com/s2019/hair_presentation_final.pdf) | hai vệt bóng dọc sợi, vệt thứ hai lệch và nhuốm màu tóc, tán xạ nhiều lần |
| [Shader mắt của HDRP](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@12.0/manual/eye-shader.html), [MH-Viewer](https://github.com/mUCK24/MH_-Viewer), [PhotoRealisticCharacterRendering](https://github.com/SelfishKrus/PhotoRealisticCharacterRendering) | mống mắt lùi sau giác mạc 2–3 mm, khúc xạ, viền tối quanh tròng |
| Ghi chép về GTA 6 ([Digital Foundry qua RockstarINTEL](https://rockstarintel.com/digital-foundry-reacts-to-gta-6-trailer-astonishing-detail-but-60fps-mode-unlikely/), [GTAIntel](https://gtaintel.com/news/gta-6-strand-hair-and-detail-tech), [Leonida Interactive](https://leonidainteractive.com/wiki/guides/character-tech/), [LibertyCity](https://libertycity.net/news/gta-6/8997-digital-foundry-analyzes-gta-6s-second.html)) — **nguồn thứ cấp** | đích ngắm: tóc từng sợi, da có lỗ chân lông và mồ hôi, mắt ướt, bóng mềm trên mặt |

### 11.3 Cách dựng

```
nguoi-ho-so.js  22 hồ sơ mặt: tuổi, giới, màu da, số đo lệch chuẩn, kiểu tóc, râu, mày
nguoi-nhan.js   số đo sẵn cho từng bộ xương: đầu cũ nằm đâu, đường cắt cổ áo, dáng tóc cũ, nhãn từng tam giác
nguoi-khuon.js  hình mặt: 110 hàng × 107 cột kể cả vòng mí, vòng môi; mỗi nét là một hàm có số đo mm
nguoi-khoi.js   KHỐI RIÊNG đo từ lưới của 12 mặt cũ còn lành (độ lệch so với khuôn, bước 0,15 mm, mỗi 2,5°)
nguoi-dau.js    lắp ráp 4 bậc chi tiết: mặt, nhãn cầu, màng lệ, mi, tai, răng – lưỡi – khoang miệng, cổ, độ khuất
nguoi-toc.js    tóc, râu: ba lớp vỏ ôm sọ, búi, lọn bẹt có khe tối, dải mái mảnh; chân tóc theo giới và kiểu
nguoi-tho.js    chạy ba việc trên trong Worker, mỗi (bộ xương, bậc) một lần
nguoi-cat.js    bỏ phần đầu cũ khỏi thân, cắt cổ áo theo đường cong từng điểm ảnh
nguoi-may.js    may lại áo: tìm mép lỗ, dệt lưới lấp, gán xương, nếp gấp
nguoi-min.js    tính lại pháp tuyến hỏng của tám mô hình đời đầu
nguoi-do.js     chỗ ngồi của mũ, trâm, dải buộc trên đầu mới; món đổi mái tóc hoặc râu
nguoi-xa.js     sửa màu lưới xa bị rách mảnh UV
nguoi-co.js · nguoi-net.js   cơ mặt · bộ não nét mặt (§12)
nguoi-da.js     MỘT vật liệu cho da, mắt, môi, mi, răng · nguoi-soi.js: vật liệu tóc
nguoi.js        gắn vào nhân vật, chọn bậc, chớp mắt, đảo mắt, thở, nói; bộ đếm
```

- **Khung chuẩn** tính bằng mm, gốc giữa hai nhãn cầu. Đầu mới treo vào đúng xương `Head` cũ, nên mọi động tác, phụ kiện, ghế ngồi giữ nguyên.
- **Bậc theo cỡ hiện hình**: đầu cao ≥ 190 điểm ảnh dùng bậc 0, ≥ 62 bậc 1, ≥ 27 bậc 2, ≥ 12 bậc 3, nhỏ hơn thì trả đầu cũ. Trung bình
  54.620 / 16.476 / 4.426 / 2.289 tam giác kể cả tóc.
- **Ai vẫn ra người ấy**: 12 người giữ khối đo từ chính mặt cũ của mình; 8 người có lưới cũ vỡ nát thì pha từ hai, ba mặt cùng giới; hai đứa trẻ dùng khuôn trẻ. 231 cặp mặt, cặp giống nhất lệch 0,8 mm (hai đứa trẻ `npc_be`, `npc_begai`), sau đó
  1,64 mm (`hero_f`–`npc_nu`).
- **Da**: hồ sơ tán xạ 6 Gauss tích phân sẵn theo độ cong, hai thuỳ bóng, tai xuyên sáng, lỗ chân lông + nếp nhăn theo tuổi + chân râu tính theo toạ độ đầu.
  Hai ảnh lát 512² dùng chung cả game; số riêng của mỗi đầu đi nhờ hai «xương số» trong ảnh xương → mọi đầu **chung một chương trình**.
- **Mắt**: nhãn cầu thật, giác mạc nhô, mống mắt khúc xạ, màng lệ, bóng mi trên nhãn cầu, mí đi theo hướng nhìn.
- **Sống**: chớp 19,5 lần/phút [14,9–24,2], khoảng cách không đều (hệ số biến thiên 0,71), mắt nhảy từng điểm nhìn, giữ 1,75 s log-normal, mắt tới trước đầu theo sau.
  Tương quan giữa hai người ≈ ngẫu nhiên. Chi phí 0,011 ms mỗi khung cho 19 người.

### 11.4 Miệng biết nói

- Hai cung răng (nửa bầu dục 27 × 40 mm, mặt trước lùi 7,6 mm sau khe môi), lưỡi, khoang miệng nối khít hàng đỉnh trong của môi. Chỉ ở bậc 0–1, thêm 1.492 / 470 tam giác.
- Răng, lợi, khe răng vẽ trong shader. Ánh sáng chỉ vào miệng qua khe môi: mở 2 mm thì răng tối, mở 8 mm thì răng cửa sáng, răng hàm vẫn chìm.
- Nhịp nói theo **từng tiếng**: 3,1 tiếng/giây kể cả nghỉ, độ hở trung vị 2,7–3,7 mm, chín phần mười dưới 5,9–8,6 mm, khép môi 23–24 % thời gian. Mỗi người một RNG, tương quan
  giữa hai người ≤ 0,11. 0,019 ms mỗi khung cho 37 người.
- Kích hoạt khi có **bong bóng thoại** hoặc động tác `talk*` / `chat`. Bộ đếm: `stats.noi`, `stats.tieng`, `stats.loi`.

### 11.5 Lỗi đã gặp, nguyên nhân, cách sửa

| Nhìn thấy | Nguyên nhân đo được | Sửa |
|---|---|---|
| Bản đầu ra «ma-nơ-canh» | mặt trung bình của số đo, không ai có nét riêng | lấy lệch chuẩn từng hướng của mặt cũ làm khối riêng |
| Trán quá rộng, mái tóc mỏng | chân tóc đặt theo số đo da đầu, chưa trừ tóc phủ | hạ 7 mm (nữ), 5 mm (nam); tóc mái ôm đuôi mày, khe ngôi 7 mm khép lại |
| Khoé miệng có khe đen | hàng đỉnh môi trên và dưới không gặp nhau ở góc | hàn đỉnh góc |
| Môi dưới thành chữ V khi mở | công thức khe môi `sin(u·π)` có mũi nhọn ở giữa | đổi sang đường chuông trơn |
| Lỗ hổng ở khoé khi nhìn chéo 34° | mép khoang miệng dừng trước đỉnh góc | nối tới đỉnh góc; có phép kiểm cho 22 đầu, 3 hướng |
| Mắt trông mệt | hướng nhìn tính theo **đầu**, mà động tác đứng cúi đầu 10–40° | tính theo thế giới; mí trên theo hướng nhìn 55 → 94 % |
| Mặt trong nhà tối 3–6 lần | da có xương không nhận ánh dội từ sàn, đèn trần chiếu gần thẳng đứng | nới góc quấn sáng + thêm nền hắt lên |
| Vết lõm đen dưới tai | độ khuất nướng **trước** khi làm mượt | tính lại sau khi làm mượt: 0–77 → 117–221 / 255 |
| Đốm sáng ban đêm ở viền người | MSAA **ngoại suy** màu đỉnh ra ngoài tam giác, đo tới 32.752 | lấy mẫu `centroid` + kẹp: < 5 |
| Mảng đen ở cổ vài giây đầu | `Vector4` mặc định w = 1 + vật liệu bị thay sau khi nhuộm | nhuộm lại khi vật liệu đổi |
| Áo «rằn ri» ở xa | 5 lưới rút gọn có tam giác bắc ngang mảnh UV: `hero_m` 65 %, `npc_lao` 64 %, `npc_ba` 57 %, `npc_merchant` 53 %, `npc_nu` 47 % diện tích lấy sai màu | đọc màu tại **đỉnh** một lần rồi nội suy; 5 mô hình, 23.501 đỉnh, 90 ms |
| Mũ sắt bị khoét trán ở xa | luật soát nhãn áp cho cả lưới lành | chỉ áp cho lưới rách |
| Râu tóc trắng cháy phẳng | tán xạ nhiều lần nhân 1,85 → 74 % điểm ảnh râu > 250 | × 1,36 → 2,7 % |
| Đám mây trắng đè lên người một khung | mây lẻ chỉ hỏi độ sâu **khung trước** | ghi độ sâu mặt trước đám mây, so với khung này |
| Nhìn xuyên thân dưới râu, tóc dài | bỏ râu tóc cũ thì áo phía sau hở | thêm lớp lót màu áo / da |

### 11.6 So thẳng với mặt cũ, và so với GTA 6

- Ba mặt cũ do AI sinh có nét dịu (`npc_phunhan`, `npc_quan`, `npc_ngu`) **thắng** các bản đầu của tôi. Chỉ sau ba lượt chỉnh đẹp, cả 22 mặt mới hơn bản cũ trong ảnh cùng nắng.
- `npc_merchant` cũ có nụ cười hở răng rất rộng. Bản mới nay cười hở răng được (§12).
- **Còn cách GTA 6**: tóc của ta là lọn bẹt, không phải sợi động; nét mặt có 15 cơ (§12) nhưng MetaHuman có khoảng 800 khớp + 700 hình sửa; da tính bằng công thức nên thiếu tàn nhang, sẹo, mạch máu
  «có chủ ý» như da quét. Camera trong game gần nhất 2,4 m (mặt cao 130–150 điểm ảnh ở 1080p), ở cỡ đó khác biệt còn lại chủ yếu là **tóc**.

### 11.7 Dáng đầu trong động tác (số đo cho phiên giữ động tác)

Mặt nhìn xuống nhiều hơn người thật, nên mắt trông mệt dù mí mở đủ. Góc ngửa của mặt, trung bình lúc đứng: `hero_m` −10°, `hero_f` −16°, `master` −27°, `npc_phunhan` −40°.
Cổ đổ về trước 46° (`hero_m`), người thật khoảng 28°. Động tác khá nhất là `idle11` (−5…+4°), tệ nhất `idle10`, `breathe` (−7…−17°). Động tác đứng gốc `idle` còn quay đầu từ
+106° sang −135° so với thân trong 4 giây. Mắt và mí đã bù phần nhìn, dáng cổ thì phải sửa ở động tác.

### 11.8 Chỗ còn xấu khi soi rất gần

`npc_be` đường nối cổ còn mờ mờ · `master` nẹp vàng bên trái đôi, lót áo thấy được khi vạt tung · `npc_phu` băng trán mép tưa, khe tối cạnh cổ chữ V (có sẵn trong mô hình) · `npc_nu` lưng lõm dưới tóc ·
`npc_linh` góc miếng che má tưa · `npc_ba` hai đốm màu da cỡ 2–4 cm ở vai trái và đũng quần, chỉ lộ khi áo nhuộm · `master` vai áo có vài gai vải xám khi hạ tay (mô hình dồn đỉnh, trước bị tóc dài che) · `hero_f` hoa văn áo rách như sơn tróc (nằm trong ảnh gốc) · bóng nướng sẵn trong ảnh vải của `npc_lao`, `npc_ba` ·
viền khuất trễ một khung khi mặt lướt nhanh sát ống kính. Camera trong game không tới gần hơn 2,4 m nên phần lớn chỉ thấy khi chụp soi.

### 11.9 Mũ, trâm, râu của dân (24/12)

`npc-gear3d.js` đo đầu **cũ** rồi đặt món theo số đo đó. Trên đầu mới phép đo rơi về số ước lượng: mũ lơ lửng 5–8 cm, nón trùm kín mắt, râu khối đâm ra giữa má.

- Mỗi món một dòng số đo lấy từ chính lưới của nó (`DOI`, `nguoi-do.js`): cao độ vành, lòng trong, góc ngả. Chỗ ngồi tính theo đường viền tóc thật của người đó ở đúng mặt phẳng vành.
- Tóc dưới mũ ép sát sọ, bỏ búi; đường cắt trùng mặt phẳng vành nên không lọn nào chọc ra. Khăn, băng đúc liền trong mô hình bị bỏ khi đội thêm mũ.
- Trâm, dải buộc cài lên búi **sợi** của chính người đó. Râu khối đổi thành râu sợi mọc từ da, kể cả cho người vốn không râu.
- Kiểm: 64 cặp người–mũ, vành ngang trán, lòng mũ ôm trọn tóc ở cả 64. Phiên Sống Động chỉ chỉnh mũ của **người chơi** (`accessories.js`), không đụng phần này.

### 11.10 Soát nhận dạng 22 người

- `npc_villager` là **phụ nữ** nhưng vòng trước dựng thành ông già có chân râu; `npc_ba` ra nét đàn ông. Nay hồ sơ mặt đối chiếu với `RIG_META` (`npc-variety.js`) và có kiểm thử giữ.
- Mày xám trên da nâu ngả xanh → màu mày trộn từ màu tóc và màu da.
- **Hai đứa trẻ** trước là mặt người lớn thu nhỏ. Dựng lại theo số đo trẻ em (tham số `be`), mm trong khung đầu:

| | Trẻ 5–6,5 tuổi (đo thật) | `npc_be` | `npc_begai` | Bản trước |
|---|---|---|---|---|
| Ngang má · ngang hàm | 116,9 · 93,5 | 140 · 110 | 137 · 107 | |
| Gốc mũi – cằm | 87,6 | 90 | 90 | |
| Gốc mũi – chân mũi | 36,1 | 43 | 42 | 47 · 45 |
| Chân mũi – cằm | 52,2 | 47 | 47 | |
| Rộng miệng | 36,8 | 39,9 | 39,9 | 36,5 · 34,7 |
| Mắt ngang × cao | | 32,7 × 12,9 | 32,9 × 13,6 | 34,2 × 12,2 |

  Đầu trong game to hơn đời thật vì mô hình gốc có đầu to; tỉ lệ các nét với nhau mới là thứ giữ theo số đo. Nguồn: [trẻ Romania 3,5–14,5 tuổi](https://www.mdpi.com/1660-4601/18/10/5288),
  [3D Facial Norms, phần trăm so với người lớn](https://pmc.ncbi.nlm.nih.gov/articles/PMC4841054/) (sọ 88–91 %, mặt 80–84 %, mắt 86–88 %, mũi 74–78 %, miệng 79–82 % lúc 3–6 tuổi).

### 11.11 May lại áo, ngực và tay chân

Bỏ tóc, râu dài cũ (đúc liền vào áo) để lộ những gì nó từng che. `nguoi-may.js` tìm mép lỗ rồi dệt lưới lấp:

| Nhìn thấy | Nguyên nhân | Sửa |
|---|---|---|
| Lưng áo `master` hở toác, một mép dài 3.961 mm qua 172 đỉnh; `npc_villager`, `npc_nu` cũng thủng | mô hình gốc không có vải dưới tóc | dệt vành hoặc đĩa lấp kín, giãn đều bằng lặp SOR (ω 1,6), đẩy ra theo bán kính vải ở cùng độ cao |
| Vai gợn răng cưa khi giơ tay | mỗi đỉnh lấy xương theo mép gần nhất | coi mỗi xương là một trường điều hoà trên tấm vải; tổng trọng số luôn bằng 1 |
| Miếng vá trơn như nhựa | không có ảnh | cổ giao lĩnh, nẹp, đai, nếp gấp vẽ bằng công thức theo mm ở tư thế nghỉ |
| Râu `npc_lao` đung đưa thì thấy lỗ và ống đen dưới cổ; `npc_ba` có vệt sẫm ở họng | da cổ, ngực cũ rách | ngực trần dệt mới, viền cổ khoét riêng từng người (một công thức chung cho shader và JS), xương đòn, hõm ức |
| Tóc dài quay theo đầu cứng như chụp đèn | cả mái chỉ bám xương đầu | xoắn chia đều trên ~290 mm: đầu → cổ → ngực |
| Tay chân đỏ gạch, mặt vàng | ảnh cũ nướng bóng đỏ; nhãn da lẫn vải | nhãn da nướng lại theo xương + sắc cho 18 người; lọc theo **trục sắc da** trong mặt phẳng (r, b): da nằm dọc một đường, vải lệch ngang |
| Vai `npc_phu` có vệt màu da trên áo | vẽ lem trong ảnh gốc | nhận theo sắc, trả về màu vải |

Lần đầu lại gần mỗi loại người, cắt và may tốn 20–100 ms một lần (lúc nguội, trước khi tối ưu tới 126 ms): `master` 103, `npc_lang` 78, `hero_f` 72, `npc_begai` 53, `npc_lao` 24.

### 11.12 Vải gãy tam giác và áo nhuộm loang lổ: hai lỗi cũ của mọi bản

**Pháp tuyến hỏng.** Vải của 8 mô hình đời đầu (`hero_m`, `hero_f`, `master`, `npc_villager`, `npc_merchant`, `npc_lao`, `npc_ba`, `npc_nu`) sáng tối gãy theo từng tam giác như giấy vò. Vòng trước tôi ghi là «mô hình ít mặt», sai.
Quét 976 tệp GLB (`output/quet-glb.mjs`): đúng 35 tệp của 8 mô hình này có pháp tuyến dài 0,010–0,012 thay vì 1. Lúc xuất, ai đó co mô hình 100 lần và co luôn pháp tuyến rồi mới nén.
Bản 16 bit còn ~390 nấc; bản **8 bit của `hero_f` chỉ còn −1 / 0 / 1 mỗi trục**, tức cả bộ váy có tối đa 26 hướng. Mép các mảnh ảnh lại mang hai hướng khác nhau ở cùng một chỗ.

- `nguoi-min.js` tính lại theo **chỗ**: gom đỉnh trùng vị trí, cộng pháp tuyến các mặt quanh đó theo góc × diện tích, chỉ gộp mặt lệch dưới 70° nên nếp gấp thật vẫn sắc. Ghi đè tại chỗ, 0 byte thêm.
- Quả cầu mẫu 8 bit: lệch 30° → 0,5°. Trong game: 16 lưới, 224.292 đỉnh, 172 ms một lần lúc nạp, lưới nặng nhất (`hero_f` gần, 96.253 đỉnh) 66 ms. Tám lưới của người chơi và dân, mọi máy kể cả iPhone. Tắt: `?qhoff=phap`.
- Sửa tận gốc là xuất lại 35 tệp với pháp tuyến dài 1; khi đó đoạn mã này tự thôi chạy.

**Nhuộm sai không gian màu.** Bảng màu áo (`npc-variety.js`, phẩm phục, mã hex của lão tăng `#d97b29`) và ngưỡng chọn vải (`KEYS`) đều ghi theo sRGB, còn shader trong `characters.js` so và tô trên màu **tuyến tính**. Diện tích áo bắt đúng, tuyến tính → sRGB:

| `hero_m` | `hero_f` | `npc_lao` | `npc_ba` | `npc_nu` | `master` | `npc_villager` | `npc_merchant` |
|---|---|---|---|---|---|---|---|
| 64 → 79 % | 29 → 21 % (+ đai 57 → 75) | 33 → 69 % | 55 → 84 % | 50 → 93 % | 0 → 79 % | 47 → 56 % | 0 → 63 % |

- `chunks.js › NHUOM` thay bốn dòng trong shader đó (có kiểm thử giữ chuỗi): so và tô trong sRGB, mép mặt nạ mềm, và chỉ nhuộm chỗ có **nhãn vải** theo đỉnh (`aVai`). Thiếu nhãn thì da mặt nhạt màu của `hero_f` cũng thành «vải trắng» và áo lem lên mặt.
- Nhãn gắn cho cả lưới gốc nên người ở xa, còn đầu cũ, cũng đúng màu; không đổi màu khi lại gần. Máy không dùng đầu mới (iPhone) giữ nguyên phép cũ.
- Màu đích kéo về dải vải nhuộm thật: S 0,82 → 0,65, V 0,80 → 0,70. Để nguyên thì đỏ, lục trên cả tấm áo thành màu nguyên chất (ART_BIBLE §5 cấm).
- **Hệ quả cần biết**: màu áo người chơi mua và áo dân đậm hơn, đúng bảng màu hơn trước (trước là phấn nhạt). Muốn lại như cũ: `?qhoff=nhuom`, hoặc đặt `I.tatNhuom = true`.

Ảnh: `output/quang-hoc-2026-12-22/ao-truoc-sau.jpg` (8 người, trước | sau, hai phía).

**Bàn tay và cổ áo (24/12).** Soi lại từng người mặc áo nhuộm thì còn ba chỗ da sai:

- **Tay `npc_nu` nhuộm theo màu áo** (tím, lục). Bảng nhãn xếp 63 ô ảnh của hai bàn tay vào «vải». Sửa nhãn, nướng lại nếp của bộ áo đó (183 KB, độ dốc 0,24, bước sóng 61 mm).
- **Tay tối hay sáng hơn hẳn mặt.** Phép tô da lấy độ sáng da **mặt** cũ làm mốc, mà ảnh gốc vẽ tay khác mặt: đo cả 22 mô hình (`output/da-tay.mjs`) thì tay nam chính chỉ bằng 0,51 mặt, `npc_nu` 1,39.
  Bù theo số đo cho chín người, rồi **tắt mặt trời** trong phiên đo để ánh sáng đều và so thẳng trên ảnh: ba người da sạm (`npc_lao`, `npc_ngu`, `npc_phu`) bù xong tay lại sáng hơn mặt 1,2–1,5 lần, vì mặt mới của họ có nếp nhăn, đốm nắng nên tối hơn mốc.
  Giữ lại bốn người: `hero_m` × 1,75 · `npc_phunhan` × 0,81 · `npc_villager` × 0,74 · `npc_nu` × 0,55 (`NHAN.tl`). Tay so với mặt sau khi bù: 0,87–1,09 ở ba người đầu.
- **Da trong cổ áo chữ V nâu đen như râu** ở `hero_m`, `npc_lang`, `npc_thusinh`, `npc_merchant`. Màu da ở đó đã đúng (soi riêng màu gốc: cổ, ngực, mặt liền một mảng), nhưng **bóng khe màn hình trả về 0** trong khe cổ áo, tức coi như không tia sáng nào lọt vào.
  Khe thật thì nông và hở ra trước, da lại tán sáng, nên da của thân nay có sàn bóng khe 0,55. Kèm theo: dải da sát cổ áo kéo 72 % về độ sáng của mặt, vì ảnh gốc của nam chính nướng sẵn bóng cằm (còn 0,44 mặt).
  Hai lần đoán đầu đều bị số đo bác: «phép thử sắc da loại mất điểm tối» (thật ra nhận 88–100 % diện tích), «bảng nhãn ghi nhầm là vải» (dựng hình nhãn cả 22 mô hình bằng `output/nguc-nhan.mjs`: đúng hết). Phải tách từng thành phần ánh sáng (`?qhdbg=1`, `qh.dbg = 1…8`) mới thấy.
  Lần đặt sàn đầu tiên nằm trong `qhPrepare`, chạy **trước** khi biết điểm nào là da nên im lặng không có tác dụng; ca kiểm nay giữ đúng vị trí.

Ảnh: `output/quang-hoc-2026-12-22/tay-co-truoc-sau.jpg`.

### 11.13 Nếp vải: mô phỏng bằng mã, nướng một lần (24/12)

**Vì sao áo vẫn như cao su.** Màu đúng, lỗ đã vá, nhưng ảnh pháp tuyến gốc chỉ có vân sợi, không có nếp; vài bóng nếp vẽ chết trong ảnh màu. Ảnh độ nhám cho vải 0,45–0,72 (trung vị từng bộ áo) nên dưới nắng loá như nhựa.
Áo thật may bao giờ cũng rộng hơn người mặc. Phần vải dư đó không có chỗ đi nên phồng thành nếp.

**Phương án đã cân**

| Phương án | Được | Mất | |
|---|---|---|---|
| Nếp tính ngay trong shader theo hướng vải bị nén | đổi theo dáng | thêm mã vào shader nặng nhất của người, dễ thành vân tay | không chọn |
| Mô phỏng vải thật mỗi khung | đúng nhất | lưới áo 7.000–35.000 tam giác, 37 người một lúc, WebGL không có compute | không chọn |
| **Mô phỏng một lần ngoài game, nướng thành ảnh** | đúng vật lý, lúc chạy không thêm phép tính nào đáng kể | nếp đứng yên theo áo | **chọn** |

**Cách làm** (`scripts/quanghoc-nep.mjs`, thuần JS, không công cụ dựng hình):

1. Lưới áo gốc đặt vào **dáng đứng thật** (clip `idle`, đúng bộ xương của tệp mang clip), kích thước thật theo mm. So với dáng gốc để biết chỗ nào vải bị nén (tensor mêtric, lấy trung bình quanh đỉnh).
2. Cộng **14 % vải dư theo chiều ngang** ở chỗ áo rộng (vạt, ống tay), gần như không cộng ở vai và thắt lưng. Thắt lưng tự tìm: vòng thân nhỏ nhất.
3. Chia lưới xuống cạnh 24 → 12 → 7 mm. Mỗi tầng: cạnh nào ngắn hơn độ dài vải thì phồng ra, bị giữ trong 0,5–8,5 mm quanh mặt áo. Mầm nếp là nhiễu kéo dọc theo chiều rủ.
4. Độ dốc của nếp ghi vào đúng hệ tiếp tuyến mà shader dùng, cộng vân sợi của ảnh gốc.

Bước sóng không đặt tay mà tự ra, và rơi đúng vào số của vải thật:

| | Đo trên 22 bộ áo (nhỏ nhất · giữa · lớn nhất) | Vải thật |
|---|---|---|
| Bước sóng nếp | 48 · 57 · 65 mm | 43–49 mm cho vải rủ 0,6–1 m (tính từ bài *Draping*), nếp phụ lớn hơn |
| Độ dốc trung bình | 0,22 · 0,28 · 0,38 | — |
| Biên độ (căn trung bình bình phương) | 2,1 · 2,3 · 2,9 mm, đỉnh 8,5 mm | — |
| Lưới lúc mô phỏng | 78.000 · 271.000 · 836.000 đỉnh | — |
| Tệp | 90 · 133 · 319 KB; cả bộ 3,0 MB | — |

**Lúc chạy** (`nguoi-nep.js`, `nguoi-nep-tho.js`):

- Ảnh pháp tuyến gốc bị thay **trước lần vẽ đầu**, nên card màn hình không phải giữ nó; bản HD cũng bỏ ảnh độ nhám 2048, dùng tiếp bản 1024. Một mô hình đứng gần: 64 → 32 MB ảnh. Tám mô hình cùng lúc: cả game 1.762 → **1.426 MB** (bản cũ 1.807).
- Chờ giải ảnh thì mang tạm ảnh phẳng 1 × 1: vẫn cùng chương trình, không biên dịch lại. Giải trong Worker, ~140 ms một tệp lúc máy bận; nếp hiện dần trong 0,7 giây.
- Kênh thứ tư chứa bình phương độ dốc. Card lấy trung bình khi thu nhỏ, nên hiệu với bình phương của trung bình chính là **phần dốc bị gộp trong một điểm ảnh** → cộng vào độ nhám (Toksvig 2005, LEAN 2010). Ở xa vải mờ thành mặt nhám chứ không bóng trở lại.
- Lưới xa của 14 mô hình trải ảnh y hệt lưới gần → dùng chung nếp, lại gần không nhảy hình. Tám mô hình đời đầu có lưới xa rách UV hoặc không có UV → nếp mờ dần từ 9,5 tới 14,5 m, đúng 15 m thì đổi lưới.
- **Sườn nếp quay lưng về máy quay thì không ai thấy được** (nếp trước che). Ảnh pháp tuyến không biết điều đó: sườn khuất nhận trọn viền trời và phản chiếu, mép tay áo thành sọc trắng đen. Đẩy pháp tuyến về phía mắt tới khi góc nhìn ≥ 0,6 lần góc của mặt áo gốc.
- Đáy nếp tối hơn (độ hở nhân vào AO, thấp nhất 0,5).
- **Độ nhám theo loại vải**, chỉ chỗ mang nhãn vải: lụa 0,70–0,74 · bông 0,80–0,86 · đay, vải thô 0,88–0,90 · giáp 0,50.

Giá mỗi khung: +4 / −8 / −6 / +11 % ở chợ, sơn môn, quảng trường, đại lộ (có nếp so với không, đo xen kẽ lúc CPU bận 85 %), tức nằm trong nhiễu. Vào game: 36,1 giây so với 36,4 của bản chưa có nếp (giữa của ba lượt xen kẽ, lúc CPU đang bận). Tắt: `?qhoff=nep`. Đếm: `qh.report().nguoi.nep`.
Đổi mô hình `public/models/<id>.glb` thì chạy lại `node scripts/quanghoc-nep.mjs <id>` (10–110 giây một bộ).

**Chưa đạt**: nếp nhỏ không đổi theo động tác (giơ tay vẫn nếp của dáng đứng; khối lớn thì đã sáng tối đúng theo dáng, §11.14); tám mô hình đời đầu ngoài 15 m không có nếp; iPhone chưa có (đi cùng đầu mới, đang tắt ở đó).

Ảnh: `output/quang-hoc-2026-12-22/vai-truoc-sau.jpg`, `vai-22-nguoi-1.jpg` … `-4.jpg`, `vai-dem.jpg`, `vai-gan-xa.jpg`.

### 11.14 Pháp tuyến theo dáng: vạt áo bay hết thành bìa xám (24/12)

**Thấy gì**: Sư Phụ bước đi, vạt áo tung lên, mặt lót là một mảng xám nhạt như bìa, lộ từng tam giác. Ông lang cũng vậy ở vạt trái. Bắn tia vào lưới đang diễn thì ảnh màu ở đó là chàm đậm (15, 32, 51), tắt nếp vải vẫn thế → không phải màu, không phải nếp.

**Vì sao**: phép da–xương dời đỉnh bằng tổng `Σ wᵢ Mᵢ p` nhưng chỉ **xoay** pháp tuyến bằng cùng tổng ma trận đó. Nó bỏ sót phần trọng số `wᵢ` đổi dần trên mặt vải. Ở vạt áo vắt giữa hai chân, phần bỏ sót lại là phần chính: chân đá lên, vải nằm ngang, ánh sáng vẫn tính như vải rủ thẳng.
Mặt lót thì pháp tuyến quay ra sau máy quay, hệ số phản chiếu lên gần 1, vải chàm soi trọn bầu trời thành xám.

**Phương án đã cân** (hai cách đầu không thử, chỉ tính)

| Phương án | Được | Mất | |
|---|---|---|---|
| Tính lại pháp tuyến từ lưới mỗi khung ở CPU | đúng tuyệt đối | 12.000–31.000 đỉnh một người, 37 người: ~0,5 giây một khung | không chọn |
| Lấy mặt phẳng tam giác từ đạo hàm màn hình | không cần dữ liệu | áo thành khối đa diện | chỉ giữ làm chốt cho chỗ lệch quá ~70° |
| **Đạo hàm của phép da–xương** (Tarini, Panozzo, Sorkine-Hornung 2014) | đúng, mượt; mỗi đỉnh thêm hai phép nhân ma trận 3 × 3 | 16 byte một đỉnh, tính trước một lần | **chọn** |

**Cách làm** (`nguoi-phap.js` toán, `nguoi-dang.js` gắn vào lưới, `chunks.js` › `skinnormal_vertex`):

1. Với mỗi đỉnh, đo mỗi trọng số xương đổi bao nhiêu khi đi 1 đơn vị theo hai hướng nằm trên mặt vải (trung bình các mặt quanh chỗ đó, trọng số diện tích, bỏ mặt của lớp vải khác). Hai số nhân bốn xương, cất 16 bit.
2. Đỉnh chỉ có 1–3 xương mà đỉnh bên có xương khác: ghi xương đó vào ô trống, trọng số vẫn 0. Vị trí không đổi, đạo hàm thì đủ.
3. Phần đỉnh của shader: `∂p' = Σ wᵢ Mᵢ t + Σ ∂wᵢ (Mᵢ p − p')` theo hai hướng, tích có hướng ra pháp tuyến. Viết `Mᵢ p − p'` chứ không `Mᵢ p` để dù thiếu một xương thì kết quả vẫn không phụ thuộc người đứng ở đâu trên bản đồ.
4. Hướng tiếp tuyến của ảnh nếp cũng đi qua đúng phép đó, nên nếp nằm đúng trên mặt vải đã biến dạng.
5. Thú và chim của game được nhân bản bằng cách **soi gương** (tỉ lệ ngang âm): tích có hướng đổi dấu, pháp tuyến lộn vào trong, con chó vỡ thành mảng tam giác. Phải nhân dấu định thức của ma trận xương. Lỗi này chỉ lộ khi soi cả thú, dù ở đó không định đổi gì.
6. Số được tính trong Worker của nếp vải; lưới mang số trung tính trước (ảnh như cũ), có kết quả thì đổ vào, không biên dịch lại.

**Đo được**

| | Trước | Sau |
|---|---|---|
| Tấm vải thử, hai chân lệch 92°: sai số lớn nhất · trung bình | 78° · 29° | **0,7° · 0,06°** |
| `master` đang đi: diện tích vải bị chiếu ngược (lệch quá 90°) | 15,9 % | 8,6 %, phần còn lại do chốt kéo về |
| `npc_thuong` · `npc_phunhan` · `npc_lang` | 2,3 · 2,2 · 0,8 % | 0,2 · 0,4 · 0,02 % |
| Khung hình ở quảng trường · chợ · đại lộ, có so với không | — | −6 · −5 · −2 % (đo hai bản giống hệt nhau cũng lệch 3–4 %) |
| Việc trên luồng chính mỗi lưới | — | 2,8 ms chép số; 11–45 ms tính nằm trong Worker |

Tắt: `?qhoff=dang`. Đếm: `qh.report().nguoi.dang`.

**Cùng lượt soi, sửa hai lỗi có từ vòng đầu của tầng Quang Học** (thấy khi chụp nhân vật đang chạy, ảnh đứng yên không lộ):

| Thấy | Nguyên nhân | Sửa |
|---|---|---|
| Bóng sáng mờ hình ống chân kéo theo sau người chạy, 7–14 điểm ảnh | độ khuất màn hình là của khung trước; chỗ vừa lộ ra chưa có số nên bị coi như không khuất | mượn số của bốn điểm cùng hàng, cùng độ sâu (cách 7 và 16 ô nửa phân giải); chỉ chạy ở chỗ lệch độ sâu, bỏ qua lá cây |
| Hạt trắng li ti trong bóng cẳng chân | bước dò vật che lấy 8 mẫu quanh điểm mà bỏ sót đúng tâm; vật mảnh thì cả tám mẫu trượt, điểm đó sáng trưng | mẫu đầu đặt vào tâm, không thêm lệnh |

Giá: rừng −4 %, chợ +1 % (so hai bản dựng, đo xen kẽ).

**Bản cuối so với `?qh=off`** (24/12, production, 1600 × 900, mức cao, xen kẽ; mili giây một khung, mới / cũ):

| Nơi | 10 h | 21 h | Khung/giây ban ngày |
|---|---|---|---|
| Đại lộ | 19,5 / 23,6 (−18 %) | 23,4 / 26,4 (−11 %) | 46 / 40 |
| Chợ | 16,0 / 18,5 (−13 %) | 16,0 / 17,9 (−10 %) | 61 / 53 |
| Sơn môn | 16,2 / 19,6 (−17 %) | 16,2 / 19,2 (−16 %) | 59 / 46 |
| Bờ sông | 9,4 / 10,6 (−11 %) | 9,4 / 12,0 (−21 %) | 92 / 74 |
| Rừng | 7,6 / 8,1 (−6 %) | 8,0 / 7,7 (+3 %) | 136 / 114 |

Bảng trên đo buổi sáng, trước ba bản sửa cuối. Đo lại trên bản đóng gói `2fde7af9` (24/12, 19 giờ, cùng cách) khi máy đang có việc khác, CPU 42–69 %, nên mili giây cao hơn; tỉ lệ thì vẫn vậy, bản mới nhanh hơn ở cả mười phép đo:

| Nơi | 10 h | 21 h |
|---|---|---|
| Đại lộ | 35,4 / 42,1 (−16 %) | 29,5 / 36,7 (−20 %) |
| Chợ | 28,0 / 31,3 (−11 %) | 51,5 / 55,1 (−7 %) |
| Sơn môn | 25,0 / 38,7 (−35 %) | 36,7 / 44,2 (−17 %) |
| Bờ sông | 16,0 / 21,5 (−25 %) | 20,0 / 23,9 (−16 %) |
| Rừng | 9,9 / 10,4 (−5 %) | 9,0 / 9,7 (−7 %) |

**Chưa đạt**: áo `master` có chỗ một đỉnh cần hơn bốn xương nên còn dựa vào chốt; thú nuôi, thú rừng chưa có hai thuộc tính này (tệp phiên khác giữ; muốn có chỉ cần gọi `ganDang(geo)` lúc nạp); iPhone chưa có (đi cùng đầu mới).

Ảnh: `output/quang-hoc-2026-12-22/vat-ao-truoc-sau.jpg`.

### 11.15 Người ban đêm như hình cắt dán: bỏ hai lượng sáng cố định (24/12)

**Thấy gì**: ở ảnh nghiệm thu cuối, 21 giờ, quanh người có một viền sáng rộng 1–2 điểm ảnh, kể cả giữa tay áo và thân. Áo sẫm (Sư Phụ, quan viên) thì mỗi nếp gấp có một vạch trắng.

**Tìm nguyên nhân**: tắt lần lượt «viền trời» của Quang Học, khuất sáng màn hình, bóng tiếp xúc; tính tay phần làm nét (chỉ cộng 2–3 %): viền vẫn nguyên. Thủ phạm là hai dòng có từ trước trong vật liệu người (`characters.js`): cộng thẳng `0,12–0,22` màu trắng ấm ở góc xiên và `0,16 × màu da`, giờ nào cũng như giờ nào.

| Độ sáng HDR giữa ngực áo trắng (trung vị 21 × 21 điểm ảnh) | 10 h | 21 h |
|---|---|---|
| Bờ sông | 0,275 | 0,080 |
| Đại lộ | 0,226 | 0,026 |
| Viền cố định cộng thêm, tối đa | 0,12 | 0,12: gấp **1,5** đến **4,5** lần áo |

**Sửa** (`chunks.js` › `SANG_CO_DINH`, không đụng `characters.js`): «tán xạ da» nhân với ánh sáng da thật sự nhận (`totalDiffuse`); viền trắng bỏ hẳn, vì «viền trời» của Quang Học làm đúng việc đó theo màu trời từng giờ. Chạy ở mọi mức, kể cả máy yếu và điện thoại. Đếm: `qh.report().hook.sangThat` (54 trên 27 vật liệu ở mức cao, 40 trên 20 ở mức thấp). Hai dòng gốc trong bản của phiên Sống Động giữ nguyên chữ nên sửa này ăn cả sau khi gộp; có ca kiểm canh.

**Suýt sai**: lần đầu đặt lời gọi ở chỗ chạy **trước** khi vật liệu chèn mã của nó, sẽ im lặng không làm gì. Bộ đếm và ca kiểm giữ đúng thứ tự.

**Đã thử, bỏ**: đo tỉ số «mép / lòng áo» từ ảnh chụp. Mặt nạ áo bị thủng ở nếp tối nên số ngày, đêm, cũ, mới đều quanh 0,55–0,61, không phân biệt được gì. Thay bằng đọc HDR ở trên.

Ảnh: `vai-dem.jpg` (chụp lại), `dem-vien-truoc-sau.jpg`.

## 12. Nét mặt: hệ cơ mặt và bộ não biểu cảm (vòng 23/12)

> Vì sao làm: ở cự ly chơi, khoảng cách lớn nhất còn lại so với GTA 6 là gương mặt **đứng im** (§11.6). Răng, lưỡi, mí, hàm đã có, còn thiếu cơ mặt.

### 12.1 Nguồn và số rút ra

| Nguồn | Số | Dùng cho |
|---|---|---|
| [Khoé miệng qua bốn mức cười](https://pubmed.ncbi.nlm.nih.gov/36171175/), [đối chiếu](https://www.oraljournal.com/archives/2019/vol5issue4/PartE/5-4-57-930.pdf) | khoé dời 9,2 · 11,4 · 13,5 · 16,0 mm; nâng 37° ± 15°, lùi 44° ± 21° | AU 12 |
| [Nâng môi trên khi cười](https://digitalsmiledesign.com/files/Old-Website-Assets/Static/Sabri_Smile_Components_05.pdf), [nam / nữ](https://etd.ohiolink.edu/acprod/odb_etd/ws/send_file/send?accession=osu155714207053924&disposition=inline) | 5,2 mm nam, 5,7 mm nữ, khoảng 2–12 | AU 10 + 12 |
| [Ozsoy 2023](https://journals.sagepub.com/doi/full/10.1089/fpsam.2022.0364), [trán, 30 người](https://eymj.org/DOIx.php?id=10.3349%2Fymj.2022.0605) | mày nâng 3,3 ± 2,4 mm ở mốc trong; trung bình 5,6 mm (1–11,2) | AU 1, 2 |
| [Vùng gian mày, 29 người](https://pmc.ncbi.nlm.nih.gov/articles/PMC12715876/) | cau mày kéo da theo góc 32–48° so với phương ngang. **Không có số mm** → giả định 4 mm | AU 4 |
| [Lệch hai bên ở người khoẻ](https://pubmed.ncbi.nlm.nih.gov/12438870/) | hai nửa mặt lệch nhau 0,48–2,28 mm, nghiêng về bên trái | bất đối xứng |
| [Schmidt 2009](https://sites.pitt.edu/~kschmidt/schmidtetal2009.pdf), 57 người | cười tự nhiên lên trong 0,60 ± 0,25 s, cười diễn 0,54 ± 0,17 s; nhướn mày tự nhiên 0,74 ± 0,54 s; AU 6 đi kèm 97 % nụ cười tự nhiên, 56 % nụ cười diễn; hai bên lệch thời lượng 0,17 s | nhịp, độ «thật» của nụ cười |
| [Nota 2021](https://pure.mpg.de/pubman/item/item_3333829_1/component/file_3333830/Nota_Trujillo_Holler_2021_Facial%20signals%20and%20social%20actions%20in%20multimodal%20face-to-face%20interaction.pdf), 34 cặp, 11.331 lượt nói | bảng ở 12.4 | xác suất và độ dài từng nét khi trò chuyện |
| [Digital Humans 12/2025](https://arxiv.org/html/2512.13674v1), [Compressed Skinning 2024](https://arxiv.org/pdf/2406.11597), [MetaHuman qua Epic 2024](https://arxiv.org/pdf/2401.16534), [TopoRig 9/2026](https://arxiv.org/html/2609.15746v1) | nét lúc rảnh phải độc lập với tiếng nói; mặt đầy đủ của MetaHuman cần khoảng 800 khớp + 700 hình sửa; cách mới đều lái bằng véc-tơ AU | chọn kiến trúc |

### 12.2 Phương án đã cân

| | Cách | Được | Mất | |
|---|---|---|---|---|
| A | Morph target, mỗi cơ một bản | chuẩn ngành | bậc 0: 27.000 đỉnh × 17 cơ × 8 byte ≈ 3,7 MB mỗi đầu, nhân 22 đầu, thêm bản riêng cho tóc, râu | bỏ |
| B | Ảnh lệch 64 × 64 mỗi cơ (dự định cũ ở mục Goal) | một bộ cho mọi đầu | môi trên và môi dưới chung điểm ảnh nên không hở răng được; tóc, râu không có toạ độ mặt | bỏ |
| C | Thêm khớp xương mặt | rẻ | mỗi đỉnh chỉ có bốn trọng số, đã dùng hết cho mí, hàm, khoé | bỏ |
| **D** | **Trường cơ giải tích**: mỗi cơ là một đến ba khối chuông trong hệ mm chung, tính thẳng ở phần đỉnh | 0 byte; một bản cho 22 đầu, 4 bậc, cả tóc và râu; chỉnh bằng số đo mm | phải dựng lại pháp tuyến bằng sai phân (3 lần tính mỗi đỉnh) | **chọn** |

### 12.3 Cơ mặt (`nguoi-co.js`)

Toạ độ khuôn: gốc giữa hai mắt, x sang trái nhân vật, y lên, z ra trước. Mỗi đầu quy về khuôn bằng năm mốc riêng (mày, cánh mũi, khe môi, cằm, nửa bề rộng miệng) nên trẻ con miệng cao hơn 10 mm vẫn đúng chỗ.
Môi trên và môi dưới phân biệt bằng trọng số xương hàm. Bờ mí không bị trường đẩy (mí do xương mí lái, không thì hở nhãn cầu).

| AU | Cơ | Khối chuông (dời ở tâm khối, w = 1) | Kèm theo |
|---|---|---|---|
| 1 · 2 | trán trong · ngoài | lên 5,2 · 5,0 mm ở mày, 2,2 · 1,9 mm giữa trán | nếp ngang trán |
| 4 | cau mày | vào 2,9, xuống 2,9 mm; gian mày nhô 1,5 mm | hai nếp dọc |
| 6 · 7 | nâng má · siết mí | má lên 4,2, nhô 1,5 mm; mí dưới nâng theo xương mí | chân chim, nếp dưới mắt |
| 9 | nhăn mũi | cánh mũi lên 4,0 mm | nếp sống mũi |
| 10 | nâng môi trên | 4,5 mm, chỉ môi trên | rãnh mũi – má |
| 12 | gò má lớn (cười) | khoé ra 7,7, lên 7,3, lùi 4,8 mm; má dồn lên 5,2 | má nhô, rãnh mũi – má |
| 12 mạnh (`n12h`) | phần tách môi của nụ cười, chỉ chạy khi w > 0,35 | môi trên lên thêm 2,0, môi dưới xuống 2,4 mm | cười nhẹ môi vẫn khép |
| 14 | lúm khoé | khoé lùi 3,6 mm | nếp ngoặc quanh khoé |
| 15 | hạ khoé | 5,4 mm xuống | nếp khoé xuống cằm |
| 16 | hạ môi dưới | 4,2 mm, chỉ môi dưới | lộ răng dưới khi nói «a» |
| 17 | đẩy cằm | cằm lên 4,2 mm, nhô 1,8 | cằm sần vỏ cam |
| 24 | mím môi | môi dẹt 60 %, lùi 2 mm | môi nhạt màu |
| 38 | nở cánh mũi | 1,4 mm | theo nhịp thở khi gắng sức |

27 khối, 23 trọng số, chung một bảng sinh ra cả GLSL lẫn hàm đo trong JS (hai bên lệch nhau trung bình 0,000004 mm, lớn nhất 0,00007 mm). Cằm ngắn hơn khuôn thì phần dời dưới môi nhân `sc` = tỉ lệ cằm, không thì môi dưới phu nhân biến mất khi mím.

### 12.4 Nhịp và xác suất (`nguoi-net.js`)

Lên và xuống theo đường **giật tối thiểu** (10t³ − 15t⁴ + 6t⁵), nên tốc độ đỉnh tỉ lệ với biên độ như số đo thật. Độ dài log-normal, tham số suy từ trung vị và khoảng tứ phân vị của Nota 2021:

| Nét | Trên 100 lượt nói | Trung vị (ms) | σ log | Cơ |
|---|---|---|---|---|
| cười | 28,1 | 1.800 | 0,80 | 12, 6 (94 % khi nói), 10, 25 |
| nhướn mày | 27,7 | 640 | 1,06 | 1 + 2 |
| cau mày | 11,8 | 960 | 0,95 | 4, 7 |
| nheo mắt | 11,4 | 920 | 0,86 | 7, 6 |
| mở to mắt | 4,7 | 680 | 0,79 | 5, 1 + 2 |
| nhướn một bên | 3,8 | 400 | 0,73 | 2 một bên, 4 bên kia |
| mím môi | 3,4 | 620 | 0,65 | 24, 17 |
| cau + nhướn (lo) | 2,2 | 1.080 | 0,95 | 1 + 4 |
| trễ khoé | 1,9 | 620 | 0,69 | 15, 17 |
| nhăn mũi | 1,4 | 520 | 0,79 | 9, 10 |

**Ai làm gì, khi nào** (luật §3 trong rule.md):

1. **Đang nói**: mỗi câu mới bốc nét theo bảng trên, nhân với tính cách và tâm trạng; nét bắt đầu lệch −0,25…+0,5 s so với câu.
2. **Đang nghe hoặc được nhìn**: nửa xác suất, một lần mỗi 2,5 s trung bình, khoảng cách log-normal.
3. **Một mình**: một phần tư xác suất (đo được 4,3 nét nhỏ mỗi phút; ngáp khoảng 30 phút một lần). Đây là **giả định**, chưa tìm được số đo cho mặt lúc rảnh.
4. **Sự kiện**: tâm trạng (`ch.mood()`) nhảy ≥ 0,05 thì phản ứng sau 0,25–1,1 s tuỳ người, có người không phản ứng. Vui → cười thật; buồn → cau, trễ khoé; hưng phấn → nhướn mày.
5. **Bắt gặp ánh mắt** người chơi ở dưới 4 m → nhướn mày chào rồi cười, xác suất theo độ hướng ngoại, nghỉ 20–60 s mới lặp.
6. **Môi trường**: mặt hướng về phía nắng thì nheo (AU 4 + 6 + 7), đêm thì thôi.
7. **Động tác thân**: vung, bê, gắng sức thì nghiến răng, nở mũi; ngủ gật thì nhắm mắt, mặt chùng.
8. **Lây cười**: người đứng cạnh dưới 3 m đang cười → cười theo sau 0,4–1,6 s, xác suất theo tính dễ chịu.
9. **Nền**: tâm trạng giữ một nét nền rất nhẹ; mỗi người có một bên trội cố định và lệch hai bên 0,5–2,3 mm.
10. **Trí nhớ**: vừa làm nét nào thì điểm của nét đó giảm e^(−Δt/12 s); nét vừa có người khác trong 6 m làm dưới 0,4 s thì × 0,2 (trừ lây cười).

### 12.5 Ngân sách

| | Trần | Đo được |
|---|---|---|
| Luồng chính, 37 người | ≤ 0,03 ms mỗi khung | 0,011 ms |
| Card màn hình, phần cơ mặt của một đầu ở 0,45 / 1,2 / 2,4 / 6 m | ≤ 0,10 ms cả cảnh | 0,067 / 0,04 / 0,01 / 0,007 ms |
| Cả đầu người (da, tóc, mắt, miệng) ở cùng cự ly | (không đặt) | 0,64 / 0,33 / 0,14 / 0,08 ms |
| Lệnh vẽ thêm | 0 | 0 |
| Bộ nhớ thêm | ≤ 0,1 MB | 3 KB (hai ma trận 64 byte cho mỗi trong 23 bộ xương) |
| CPU biên dịch thêm | ≤ 5 % | +0,6 s, khoảng 0,5 % |

### 12.6 Kết quả kiểm

| Phép kiểm | Kết quả | Ngưỡng |
|---|---|---|
| Khoé miệng dời, góc nâng, 22 đầu | 10,5–12,2 mm · 37–40° | 9–16 mm · 22–52° |
| Môi trên lên · mở miệng cười lộ răng | 5,5–6,5 mm · 9,5–11,5 mm | ≥ 5 · ≥ 4 mm |
| Mày lên | 4,1–4,8 mm | 3–7 mm |
| Bờ mí bị kéo theo | ≤ 0,29 mm (trước 1,45) | < 0,3 mm |
| Da lật mặt, 22 đầu × 8 nét mạnh | 0–3 tam giác (trước 52) | ≤ 6 |
| Như trên, riêng «cười to» ở bậc chi tiết cao nhất (ống kính dưới 0,9 m) | `npc_nu` 12, `npc_linh` 11, `npc_daosi` 4, còn lại 0; soi ở 0,45 m không thấy | chưa đạt ở 2 / 22 |
| Răng chọc qua môi, 22 đầu × 12 nét | không có; gần nhất 1,7 mm (bậc 1), 0,3 mm (bậc 0, mép môi `npc_nu`) | không chọc |
| 10 phút, 22 người, 7.211 câu: tỉ lệ từng nét so với Nota 2021 | −23 … +19 % | ± 35 % |
| AU 6 đi kèm nụ cười thật | 95,0 % | ≥ 90 % |
| Hai người trùng nét cùng lúc | 6,9 % khi trò chuyện, **ngẫu nhiên cũng 6,8 %** (dịch vòng chuỗi thời gian) · 0,2 % khi rảnh · 0,8 % khi được nhìn | bằng mức ngẫu nhiên |
| Tin vui đến cả nhóm | 83 % phản ứng, trễ 0,22 / 0,43 / 0,78 s (10 / 50 / 90 %) | rải ≥ 0,3 s |
| Hai người cùng mô hình, cùng câu | lệch nét trung bình 2,2 mm, lớn nhất 8,6 mm | ≥ 3 mm lúc lớn nhất |
| Tự tương quan nụ cười | 0,20 | < 0,3 |

Ngưỡng «trùng nét < 5 %» đặt ban đầu bỏ: khi cả nhóm cùng nói, ngẫu nhiên đã là 6,8 %. So với mức ngẫu nhiên mới đúng câu hỏi «có đồng loạt không».

Bằng mắt: bảng 22 người × 12 nét, 4 người × 6 nét trong game lúc 10 h, 17h24, 21 h, ba bậc chi tiết gần – vừa – xa (`output/quang-hoc-2026-12-22/net-*.jpg`).

### 12.7 Lỗi đã gặp ở vòng này

| Nhìn thấy | Nguyên nhân | Sửa |
|---|---|---|
| Má nứt một khe từ khoé miệng tới tai | đỉnh khoé bị hai tam giác kéo ngược nhau (có từ vòng trước) | chia lại quạt tam giác ở khoé |
| Răng dưới như gạch xám, răng trên ngả vàng, viền môi lấp lánh | ánh sáng trong miệng không theo khe hở thật; độ bóng môi quá hẹp | đèn miệng đọc khe hở từ cơ môi (`dHe`), nới độ nhám viền môi |
| Cười nhẹ đã tách môi | khối tách môi tỉ lệ thẳng với w | `n12h` chỉ mở từ w 0,35 |
| Người đứng cách 8–20 m cười thì nhìn xuyên đầu | bậc vừa chưa có khoang miệng | khoang miệng nhẹ 124 tam giác; bậc vừa cũng nói được |
| Ở xa đứng cứng giữa nụ cười hay cú chớp mắt | bộ não ngừng chạy khi xuống bậc xa, nét giữ nguyên | tự về nghỉ (`veNghi`) |
| Nếp cười màu cam | hệ số nhuộm máu quá tay | hạ còn ngang vùng da bên cạnh |

## 13. Goal vòng sau

Đã xong tới vòng 3: hệ cơ mặt + bộ não biểu cảm (§12), bộ nhớ (§6), mây lẻ, hoa, tường khuất nắng, núi xa, đất ngoài thành (việc 1–5 của bảng trước, §10.5),
mức thấp và điện thoại (§10.2), mũ – râu – áo – da tay chân của dân (§11.9–§11.12), nếp vải (§11.13), ánh sáng trên vải theo dáng (§11.14).

**Mục tiêu**: thứ gì động thì phải động như thật và không nhấp nháy: tóc, cỏ, tán cây; và bước lại gần người lạ không còn khựng.

| # | Việc | Kỹ thuật cụ thể | Đạt khi |
|---|---|---|---|
| 1 | Tóc lay | dao động lọn hai khớp trong phần đỉnh, lực từ gia tốc xương `Head` + trường gió có sẵn; tóc dài đã có trọng số đầu → cổ → ngực để bám vào | đuôi tóc trễ 80–160 ms khi quay đầu; 0 lệnh vẽ thêm |
| 2 | Cỏ, tán cây còn nhấp nháy khi đi (rừng 5,5 %, tán 16 % điểm ảnh đổi mạnh giữa hai khung) | khử răng cưa theo thời gian có véc-tơ chuyển động cho cảnh tĩnh, kẹp màu theo lân cận 3 × 3 (YCoCg) | dưới 3 %, không bóng ma sau người đi |
| 3 | Lần đầu lại gần mỗi loại người khựng 20–100 ms | chuyển `catDau` và `suaPhap` vào Worker đang dựng đầu (`nguoi-tho.js`), trả về chỉ số và thuộc tính | khung dài nhất khi lại gần người mới ≤ 25 ms |
| 4 | Bớt việc luồng chính | gộp `landmarks` tĩnh (5.800 vật → dưới 1.200) bằng `BatchedMesh` | khung ở đại lộ giảm thêm ≥ 20 % |
| 5 | Biên dịch trên máy ít nhân (còn +42 % CPU so với bản cũ) | cho lưới lẻ dùng chung chương trình với lưới nhân bản bằng `instanceMatrix` đơn vị (22 chương trình trùng nguyên mã điểm ảnh, 10,3 giây CPU); tách shader mặt đất thành bản trong thành và bản hoang dã | tổng CPU biên dịch ≤ bản cũ |
| 6 | iPhone (đang tắt mặc định, §10.6) | chạy thử đường nhẹ trên máy thật bằng `?qh=on`, theo dõi bộ nhớ, rồi mới bật mặc định và bật đầu mới | 10 phút đi lại không tải lại trang |
| 7 | Nếp nhỏ của vải đổi theo động tác (khối lớn đã đúng, §11.14) | nướng thêm hai dáng (giơ tay, bước dài) bằng cùng bộ mô phỏng, trộn ba bộ độ dốc trong shader theo góc khuỷu, vai, đùi đọc từ xương | giơ tay thấy nếp kéo về vai; thêm ≤ 0,2 ms mỗi khung |
| 8 | Ảnh áo của `hero_f` rách như sơn tróc, bóng nướng sẵn trong ảnh vải | tách bóng nướng khỏi màu bằng lọc theo vùng nhãn vải (Retinex một tỉ lệ), vẽ lại hoa văn trong shader theo toạ độ mm như áo của `master` | soi 1 m không thấy mép hoa văn răng cưa |

Bước đầu tiên: việc 1, vì tóc là khác biệt lớn nhất còn lại so với GTA 6 (§11.6).
