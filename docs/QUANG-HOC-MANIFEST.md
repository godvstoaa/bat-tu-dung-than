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

## 3. Phương án đã cân

| Phương án | Được | Mất | Chọn |
|---|---|---|---|
| A. Thay từng model / texture bằng bản đẹp hơn | thấy ngay ở vật được thay | không chữa 7 lỗi ở §1; hàng trăm file, nhiều dòng đang do phiên khác giữ | ✗ |
| B. Chuyển sang WebGPU + TSL | compute, GI hiện đại | 40+ chỗ `onBeforeCompile` phải viết lại; Safari/Android cũ rớt; rủi ro hỏng cả game | ✗ |
| C. Nướng lightmap / dựng lại bằng Unreal | GI đẹp nhất khi nắng đứng yên | giờ trong game chạy theo giờ thật 24 h, thành rộng 4,25 km | ✗ |
| **D. Vá `THREE.ShaderChunk` + một móc trên `Material.prototype.onBeforeCompile` + đường ống hậu kỳ mới** | mọi vật liệu cũ, mới, của phiên khác đều nhận; không đụng file người khác; tắt được bằng `?qh=off` | phải giữ đúng thứ tự móc, giới hạn 16 sampler | **✓** |

## 4. Kiến trúc «Quang Học» (`src/game/quanghoc/`)

```
sky.js    3 LUT khí quyển (GPU) + bản CPU → màu nắng, màu trời, cầu điều hoà
field.js  trường cao độ 2,5D quanh người chơi: bóng xa · độ thoáng trời · nắng hắt · trường đèn đêm
screen.js độ sâu ½ → AO bitmask + bóng tiếp xúc + ánh sáng thể tích (tích luỹ theo thời gian)
clouds.js mây thể tích vẽ rải nhiều khung vào ảnh toàn cảnh; bóng mây lên mặt đất
post.js   bloom lọc kép · tự phơi sáng · LUT 32³ (đường cong GT7 + sắc độ theo giờ) · nét · hạt
chunks.js mã GLSL vá vào ShaderChunk + móc vật liệu
index.js  bậc chất lượng, đồng bộ theo giờ, bộ đếm kích hoạt
```

Ý chính: 2 sampler thêm cho mỗi vật liệu (một mảng texture «thế giới» + một ảnh «màn hình»), còn lại là số học.

### 4.1 Kỹ thuật dự án chưa từng dùng

1. **Bóng trường cao độ nhân đôi bước** — `S₀ = h`, `S_{k+1}(x) = max(S_k(x), S_k(x + 2ᵏL) − 2ᵏ·tanθ)`. 10 lượt × 2 lần đọc cho kết quả bằng
   dò 1.024 bước. Điểm cao `y` có nắng khi `y > S(x)`. Bóng phủ 4 km với chi phí dưới 1 ms và chỉ tính lại khi nắng đổi hướng.
2. **Khí quyển LUT Hillaire** dùng chung cho trời, sương, màu nắng, môi trường PMREM: vật xa hoà đúng màu trời phía sau nó.
3. **AO bitmask** từ độ sâu (không vẽ lại cảnh như `GTAOPass` đã bỏ vì −37 % khung/giây), đưa vào **ánh sáng gián tiếp trong vật liệu**.
4. **Trường đèn 2D**: mọi đèn lồng góp vào một texture độ rọi + hướng, vật liệu đọc 2 lần thay vì lặp qua hàng nghìn đèn.
5. **Mây thể tích rải khung**, 6. **tự phơi sáng**, 7. **LUT 32³ GT7**.

## 5. Quy tắc thiết kế có số

**Ánh sáng ngày.** Nắng : trời (độ rọi mặt ngang) 4:1–6:1 lúc trưa, 1,5:1–3:1 lúc 17h24. Màu nắng lấy từ độ truyền qua: trưa ≈ 5.500 K, mặt trời
cao 5° ≈ 2.500 K. Vùng tối trong bóng phải xanh lạnh hơn vùng nắng (tương phản lạnh–ấm, luật 4 bước).

**Bảng màu không khí** (bổ sung `ART_BIBLE` §5, vật thể giữ nguyên): 60 % trời/sương lam thanh `#7fa6cc → #c9d8e2`, 30 % đá–ngói–gỗ trung tính,
10 % son `#b83c32` + vàng đèn `#f4c26a`. Cấm: sương be/nâu phủ toàn cảnh, tím–xanh neon, đen thuần.

**Phơi sáng.** Ngày: trung vị độ sáng 0,35–0,55 (sRGB), điểm cháy (≥ 0,98) < 1,5 %, điểm đen (≤ 0,02) < 3 %. Đêm: trung vị 0,10–0,25, có ít nhất 0,5 %
điểm sáng ấm.

**Bóng.** Gần: bản đồ bóng cũ ±45 m. Xa: 2 mức, 1 m/ô phủ 1.024 m và 4 m/ô phủ 4.096 m. Chỗ nối trộn 8 m.

**AO.** Bán kính 0,2–2,2 m ở ½ độ phân giải; độ thoáng trời cho phạm vi 2–120 m. AO chỉ nhân ánh sáng gián tiếp.

**Bloom.** 6 bậc, trộn 4–7 %, không ngưỡng cứng.

## 6. Ngân sách

Máy đo: RTX 4070 laptop, 1600×900, mức «high». Trước khi làm: GPU p50 17,4 ms · p95 23,4 ms, 35,7 khung/giây (cảnh Sơn Môn 10 h).

| Khoản | high | mid | low / iOS |
|---|---|---|---|
| GPU thêm (tổng, sau khi trừ bloom cũ) | ≤ +2,5 ms | ≤ +1,5 ms | ≤ +0,5 ms |
| Bộ nhớ texture thêm | ≤ 70 MB | ≤ 30 MB | ≤ 6 MB |
| Sampler thêm mỗi vật liệu | 2 | 2 | 1 |
| Khung/giây | không giảm quá 5 % so với `?qh=off` | như trái | như trái |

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
| Tán cây, lá | cành thủ tục tốt, lá thẻ trung bình | atlas lá quét + SpeedTree | **Công cụ hơn** |
| Mặt, tay, trang phục nhân vật | chỉ cải thiện được cách tô | điêu khắc / quét / AI sinh + dọn | **Công cụ hơn** rõ |
| Chuyển động người, thú | thở, nhìn, vật lý phụ | mocap | **Công cụ hơn** cho động tác chính, code cho lớp phụ |
| Lửa, khói cận cảnh | nhiễu + hạt | ảnh lật từ mô phỏng (EmberGen, Houdini) | **Công cụ hơn** khi cận, ngang khi xa |
| Icon, tranh UI | vector sắc, nhất quán | tranh vẽ / AI có chất hoạ hơn | Tuỳ: hệ thống icon **code**, tranh minh hoạ **công cụ** |

Vì vậy vòng này làm hết nhóm «code hơn / chỉ code», cộng phần **cách tô** của nhóm còn lại. Không thay model nào.

## 8. Checklist nghiệm thu

- [ ] Ảnh trước / sau cùng góc, cùng giờ: Sơn Môn, trên cao, phố, thành từ trên, rừng, sông, Thiên Bàn, trong nhà, nhân vật × 10 h · 17h24 · 21 h.
- [ ] Không lỗi trang, không cảnh báo shader mới.
- [ ] Đo khung hình `?qh=off` và bật, cùng phiên bản dựng.
- [ ] Biểu đồ độ sáng đạt §5 (script đo).
- [ ] Bộ đếm kích hoạt đọc được: LUT, trường, AO, thể tích, mây, đèn.
- [ ] `npm test`, `test:game`, `test:game:recovery`, cổng nâng cấp, cổng cây cỏ, bản dựng.

## 9. Đã thử / chưa thử

(ghi khi làm)

## 10. Goal vòng sau

(ghi khi đo xong)
