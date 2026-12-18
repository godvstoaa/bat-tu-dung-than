// ============================================================================
//  ĐỘI NGŨ NPC ĐỘC BẢN CHO MỌI CỬA HÀNG (100% cả 16 nghề × 8.560 cửa hàng)
//  - Mỗi tiệm có 2–5 cá thể DUY NHẤT, không lặp tên, không lặp (rig + họ màu), khớp giới tính 100%:
//      1. Chủ Tiệm (đứng sau quầy giao dịch chính)
//      2. 1–2 Thợ Chuyên Môn / Nghệ Nhân đứng ĐÚNG trạm làm việc 3D thật (lò rèn, bàn xoay gốm,
//         bàn bào mộc, thuyền tán thuốc, bếp sao trà, khung lụa, giá đèn, bàn bồi tranh, bàn cân bạc…)
//         với vai trò, công việc, lịch sử nghề và điểm tương tác riêng (`kind: 'artisan'`).
//      3. 1–2 Khách Xem Hàng / Thực Khách (hoặc người đi tuần tra/kỵ sĩ trạm) có hành vi & thoại riêng.
//  - Toàn bộ đặt `near: 28` để vừa bước qua cửa tiệm (kể cả phòng rộng 20×16 m) là thấy ngay lập tức!
// ============================================================================
import { guaById } from './batquai.js';
import { hashStr, seededRng } from './npc-variety.js';
import { occupy } from './seating.js';

// Lời thoại riêng của Chủ Tiệm (bổ sung đầy đủ cả tientrang & may)
export const SHOP_OWNER_LINES = Object.freeze({
  moc: [
    'Gỗ trắc phơi đủ ba năm mới đóng, không cong không nứt.',
    'Khách mua nhà mới à? Giường lục trụ đang có sẵn bản đặt đóng.',
    'Đồ gỗ hành Mộc, hợp người mệnh thiếu Mộc lắm.',
  ],
  gom: [
    'Men lam này nung lửa chín ngày đêm mới ra nước bóng như ngọc.',
    'Bình men ngọc đặt phương Bắc thì tụ tài dưỡng khí.',
    'Gõ nhẹ thành bình xem, tiếng ngân trong như chuông đồng.',
  ],
  den: [
    'Đèn lồng lụa treo phương Nam, nhà sáng mà ấm cúng.',
    'Tối nay hội hoa đăng, khách chọn một cặp cung đăng chứ?',
    'Khung tre uốn lửa nhà ta bền cả chục mùa gió mưa.',
  ],
  thuhoa: [
    'Tranh sơn thủy treo vách sau thì có chỗ tựa vững chãi.',
    'Câu đối khắc gỗ, khách chọn câu nào họa sư viết câu ấy.',
    'Giấy tuyên chọn loại mịn, mực tàu mài tay mới giữ trăm năm.',
  ],
  hoavien: [
    'Cây tùng cảnh này uốn tán suốt mấy chục mùa xuân rồi đấy.',
    'Trúc đặt phương Đông, mộc khí sinh sôi khắp gian nhà.',
    'Cá gấm nhớ cho ăn đều mỗi ngày, vẩy lên màu càng rực.',
  ],
  phongthuy: [
    'Nhà khách quay hướng nào? Mang bản vẽ tới ta xem giúp.',
    'Tỳ Hưu quay đầu ra cửa mới hút tài khí vào nhà.',
    'La bàn này đủ hai mươi tư sơn hướng, sai một phân cũng không được.',
  ],
  huong: [
    'Trầm hương thiên nhiên đốt lên thơm dịu chứ không cay mắt.',
    'Kỳ Nam quý lắm, mỗi đợt chỉ tuyển được vài hộp trấn điếm.',
    'Bàn thờ tựa vách sau, nhìn ra cửa — tọa sơn hướng thủy.',
  ],
  tratrang: [
    'Trà xuân hái trước Thanh Minh, pha lên nước xanh cốm ngọt hậu.',
    'Phổ Nhĩ cổ thụ cất càng lâu hương trầm càng sâu.',
    'Khách cứ ngửi thử cánh trà rồi hẵng chọn hũ ưng ý.',
  ],
  duoc: [
    'Tốc Hành Tán và Bổ Khí Hoàn ở đây đều dùng dược liệu chọn lọc.',
    'Thanh Tâm Đan giúp đầu óc sáng suốt trước khi luận giải vụ án.',
    'Bệnh nhẹ bốc thang ở quầy, nặng thì mời vào Y Quán bắt mạch.',
  ],
  loren: [
    'Lưỡi thép này gấp rèn trăm lượt, tôi nước suối lạnh mới đạt độ cứng.',
    'Giá binh khí và chuông đồng bày phòng khách tăng khí Kim trấn trạch.',
    'Lửa lò nhà ta quanh năm chưa từng tắt một khắc nào.',
  ],
  tuu: [
    'Khách quan dùng gì? Vò rượu hoa đào vừa khui thơm nức!',
    'Ngồi xuống làm chén rượu nhạt, ta kể chuyện lạ trong thành.',
    'Tửu lâu có cả vò rượu hạ thổ đóng sẵn cho khách mang về biếu.',
  ],
  tralau: [
    'Mời khách ngồi, ấm trà mới pha cùng hộp bánh quế hoa vừa ra lò.',
    'Chiều nay đài thuyết thư có hồi mới, nghe xong mua ít trà quán về dùng.',
    'Uống trà là thưởng cái tĩnh giữa phố phường tấp nập.',
  ],
  dichtram: [
    'Ngựa khỏe đã đóng yên sẵn, khách đi cổng thành nào?',
    'Tiện đường khách mang theo ít lương khô và đèn bão trạm dịch.',
    'Đường quan đạo bằng phẳng, kỵ mã chạy nửa khắc là tới.',
  ],
  namon: [
    'Nhà rao bán khắp tám phường đều có hồ sơ địa ốc tại đây.',
    'Nha Môn còn có ấn triện, sổ địa lý và thạch bi trấn trạch cho gia chủ.',
    'Mua bán nhà cửa phải qua Nha Môn đăng bộ mới trọn vẹn.',
  ],
  tientrang: [
    'Gửi bạc ở Tiền Trang an toàn tuyệt đối, không lo trộm cướp dọc đường.',
    'Ngoài ngân phiếu, tiệm còn đúc bàn tính, rương sắt và nguyên bảo cát tường.',
    'Mỗi lần gửi rút chỉ tính nửa phân phí, cân tiểu ly chuẩn từng li.',
  ],
  may: [
    'Lụa tơ tằm và gấm thêu mới dệt xong, khách xem thử hoa văn nhé.',
    'Ngoài may đo y phục, xưởng còn có gối gấm và tranh thêu tay bốn mùa.',
    'Từng đường kim mũi chỉ ở đây đều do nghệ nhân khâu thủ công.',
  ],
});

// ---------------------------------------------------------------------------
// Hồ sơ các nghệ nhân / thợ chuyên môn cho từng nghề (khớp tuyệt đối FORCE_MALE_RE / FORCE_FEMALE_RE!)
// Mỗi nghề có 2 vai trò khác nhau: 1 Nghệ nhân chính tại trạm 3D + 1 Thợ phụ / Giám định viên
// ---------------------------------------------------------------------------
const TRADE_ROLES = Object.freeze({
  moc: [
    {
      title: 'Nghệ Nhân Chạm Khắc', gender: 'nam', roleKey: 'craftsman', job: 'Đục chạm hoa văn tứ linh & bào nhẵn mộng gỗ trên bàn thợ',
      workLines: [
        'Mộng gỗ phải khít đến mức không lọt mũi dao, không cần một chiếc đinh sắt nào.',
        'Đường đục hoa mẫu đơn này ta ngồi gọt từ sáng sớm mới xong một cánh.',
        'Gỗ hương khi bào mỏng tỏa mùi thơm dịu, khách đứng gần có ngửi thấy không?',
      ],
    },
    {
      title: 'Học Trò Bào Gỗ', gender: 'nam', roleKey: 'craftsman', job: 'Đánh bóng sáp ong và phân loại ván gỗ phơi khô',
      workLines: [
        'Sư phụ dặn phải đánh sáp ong theo đúng thớ gỗ ba lượt mới lên nước bóng.',
        'Đống ván gỗ trắc này phơi đủ ba năm rồi, hôm nay mới đem ra xẻ.',
      ],
    },
  ],
  gom: [
    {
      title: 'Nghệ Nhân Bàn Xoay', gender: 'nam', roleKey: 'craftsman', job: 'Chuốt dáng bình gốm trên bàn xoay và kiểm tra độ dày thành đất',
      workLines: [
        'Đất sét phải nhào cho hết bọt khí, lên bàn xoay tay mới giữ trục thẳng tắp.',
        'Mẻ bình men lam hôm qua ra lò mười chiếc, chỉ tuyển ba chiếc hoàn mỹ bày ở đây.',
        'Khách nhìn đường eo bình mai bình này xem — một hơi chuốt liền không đứt nét.',
      ],
    },
    {
      title: 'Nữ Họa Men Sứ', gender: 'nữ', roleKey: 'craftsman', job: 'Vẽ hoa văn lam cô-ban và phết nước men trước khi vào lò',
      workLines: [
        'Nét bút vẽ lên xương gốm mộc phải dứt khoát, chậm tay mực sẽ loang ngay.',
        'Mỗi tiệm có công thức pha men tro riêng, nung lên không đâu giống đâu.',
      ],
    },
  ],
  den: [
    {
      title: 'Nữ Thợ Phất Lụa Đèn', gender: 'nữ', roleKey: 'tailor', job: 'Căng lụa tơ tằm lên khung tre lục giác và vẽ hoa văn xuyên sáng',
      workLines: [
        'Lụa phất đèn phải căng vừa độ để khi thắp nến hoa sen hiện lên dịu mắt.',
        'Từng nan tre ta chẻ mỏng rồi hơ lửa uốn cong, dùng mấy mùa lễ hội chẳng gãy.',
        'Khách thích ánh đỏ ấm hay ánh vàng hổ phách? Để ta chỉnh màu lụa cho hợp.',
      ],
    },
    {
      title: 'Thợ Uốn Khung Tre', gender: 'nam', roleKey: 'craftsman', job: 'Chẻ nan tre già, buộc dây đồng và gắn tua rua cho đèn lồng',
      workLines: [
        'Khung đèn lục giác khó nhất là sáu góc phải cân tuyệt đối để treo không nghiêng.',
        'Cặp đèn cung đình kia ta mất trọn hai ngày mới ghép xong mái cong.',
      ],
    },
  ],
  thuhoa: [
    {
      title: 'Bậc Thầy Bồi Tranh', gender: 'nam', roleKey: 'scholar', job: 'Bồi giấy tuyên lên lụa cổ, đóng trục ngọc và đóng triện chu sa',
      workLines: [
        'Bồi một bức thủy mặc phải quét hồ bột nếp thật đều, phơi gió nhẹ mới phẳng như gương.',
        'Nghiên đá Đoan Khê này mài mực tùng ra nước đen nhánh mà thơm dịu.',
        'Khách ngắm cuộn tranh trấn điếm của tiệm chưa? Nét núi non như có sương bay.',
      ],
    },
    {
      title: 'Cô Nương Mài Mực', gender: 'nữ', roleKey: 'scholar', job: 'Sắp xếp bộ văn phòng tứ bảo, đóng sách chỉ xanh và tuyển giấy dó',
      workLines: [
        'Giấy điệp phơi nắng sớm óng ánh tự nhiên, viết chữ Phúc lên đẹp vô cùng.',
        'Bút lông sói sau khi rửa phải treo ngược lên giá mới giữ nhọn đầu bút.',
      ],
    },
  ],
  hoavien: [
    {
      title: 'Nghệ Nhân Uốn Tùng', gender: 'nam', roleKey: 'gardener', job: 'Tỉa tán mây bonsai, uốn dây đồng và chăm sóc đá thấm thủy',
      workLines: [
        'Uốn thế một cây tùng phải nương theo dáng trời sinh, ép mạnh là gãy mạch nhựa.',
        'Sáng nào ta cũng phun sương lên rêu xanh để tiểu cảnh luôn tươi như rừng sớm.',
        'Khách chọn chậu đặt trong nhà nên xem hướng cửa sổ đón nắng sớm.',
      ],
    },
    {
      title: 'Cô Nương Chăm Lan', gender: 'nữ', roleKey: 'gardener', job: 'Tưới địa lan, chăm cá chép gấm và ghép chậu hoa bốn mùa',
      workLines: [
        'Địa lan ưa ẩm nhẹ mà sợ úng, tưới nước mưa mỗi sớm lá sẽ xanh bóng.',
        'Mấy chậu nhất chi mai trên kệ cao sắp bung nụ trắng rồi đấy.',
      ],
    },
  ],
  phongthuy: [
    {
      title: 'Thầy Hiệu Chỉnh La Kinh', gender: 'nam', roleKey: 'scholar', job: 'Khắc vạch 24 sơn hướng trên la bàn đồng và giám định ngọc thạch',
      workLines: [
        'Kim la bàn phải cân bằng tuyệt đối trên trục đá, lệch nửa ly là sai cả cuộc đất.',
        'Đá thạch anh tự nhiên đặt giữa phòng giúp điều hòa khí trường rất rõ.',
        'Khách muốn chọn pháp khí hợp hành phường hay hợp mệnh đều có thể hỏi ta.',
      ],
    },
    {
      title: 'Đạo Đồng Sắp Pháp Khí', gender: 'nam', roleKey: 'daoist', job: 'Lau sạch tượng Tỳ Hưu, Thiềm Thừ và xếp thẻ gỗ Bát Quái',
      workLines: [
        'Tượng Tỳ Hưu mỗi sáng đều lau bằng khăn lụa thấm nước thơm trầm.',
        'Chuông gió đồng sáu ống treo đúng hướng cửa gió tiếng ngân mới thanh.',
      ],
    },
  ],
  huong: [
    {
      title: 'Nghệ Nhân Se Hương', gender: 'nam', roleKey: 'craftsman', job: 'Phối bột trầm hương, quế chi và ép nụ trầm thác khói thủ công',
      workLines: [
        'Hương sạch không trộn hóa chất cháy tàn trắng xám, mùi ngọt ấm nơi cổ họng.',
        'Mẻ trầm nụ này vừa phơi nắng nhẹ đủ ba ngày, đặt lên đỉnh đồng khói chảy như mây.',
        'Mỗi phường có một bài phối thảo mộc riêng, đốt một nén là nhận ra ngay.',
      ],
    },
    {
      title: 'Nữ Thợ Phơi Trầm', gender: 'nữ', roleKey: 'merchant', job: 'Phân hạng miếng trầm tốc, đóng hộp sơn mài và giữ ẩm kho hương',
      workLines: [
        'Trầm quý phải bảo quản trong hộp gỗ kín gió, mở nắp là hương dịu lan ngay.',
        'Khách chọn hương thắp bàn thờ hay hương tuyến thưởng trà để ta lấy đúng hộp.',
      ],
    },
  ],
  tratrang: [
    {
      title: 'Nghệ Nhân Sao Trà', gender: 'nam', roleKey: 'craftsman', job: 'Đảo búp trà tươi trên chảo gang lửa nhỏ và sàng cánh trà đầu mùa',
      workLines: [
        'Sao trà bằng tay cảm nhận độ nóng chảo gang, quá lửa một chút là mất hương cốm.',
        'Mẻ trà hôm nay hái từ sương sớm, cánh xoăn đều phủ lớp lông tuyết trắng mịn.',
        'Bếp lò này giữ than hoa âm ỉ cả ngày để nước pha luôn sôi vừa độ.',
      ],
    },
    {
      title: 'Trà Nương Thử Nước', gender: 'nữ', roleKey: 'merchant', job: 'Pha thử danh trà, cân gói giấy dầu và hướng dẫn cách ủ trà theo ấm',
      workLines: [
        'Trà xanh hợp nước tám phần sôi, còn Phổ Nhĩ cổ thụ phải tráng nước thật nóng mới dậy mùi.',
        'Mời khách nếm thử một chén trà trấn điếm trước khi chọn hũ mang về.',
      ],
    },
  ],
  duoc: [
    {
      title: 'Dược Sư Bào Chế', gender: 'nam', roleKey: 'scholar', job: 'Tán dược liệu bằng thuyền đồng, sao vàng hạ thổ và luyện đan hoàn',
      workLines: [
        'Thuyền tán thuốc lăn đều tay để bột sâm mịn như phấn, luyện hoàn mới dễ tan.',
        'Mỗi ngăn tủ Bách Tử đều ghi rõ tính vị hàn nhiệt, lấy sai một vị là hỏng cả thang.',
        'Bổ Khí Hoàn ở tiệm ta tẩm mật ong rừng nguyên chất, vị ngọt dịu dễ dùng.',
      ],
    },
    {
      title: 'Dược Nữ Bốc Thuốc', gender: 'nữ', roleKey: 'scholar', job: 'Cân tiểu ly từng vị thảo mộc, gói giấy thuốc và sắc thang dự phòng',
      workLines: [
        'Thảo dược phơi đủ nắng gió giữ nguyên tinh dầu, mở tủ ra là thơm ngát.',
        'Khách hay đi xa nên mang theo vài viên Tốc Hành Tán và Thanh Tâm Đan.',
      ],
    },
  ],
  loren: [
    {
      title: 'Thợ Rèn Quai Búa', gender: 'nam', roleKey: 'craftsman', job: 'Nung đỏ phôi thép trong lò than, rèn trên đe sắt và tôi nước thùng gỗ',
      workLines: [
        'Nhìn sắc thép đỏ cam là biết đúng tầm đem ra đe đập gấp lớp!',
        'Khâu tôi nước quyết định độ sắc: nhúng chậm nửa nhịp là lưỡi kiếm mất độ dẻo.',
        'Thanh bảo kiếm trưng trên bục kia là tâm huyết cả tháng trời của lò này.',
      ],
    },
    {
      title: 'Thợ Phụ Mài Lưỡi', gender: 'nam', roleKey: 'craftsman', job: 'Kéo bễ thổi lò than và mài sáng lưỡi đao kiếm trên đá mài mịn',
      workLines: [
        'Mài từ đá nhám sang đá bùn mịn mất mấy canh giờ mới nổi vân sóng thép.',
        'Đừng chạm tay trần vào lưỡi vừa mài xong nhé, sắc ngọt như nước đấy!',
      ],
    },
  ],
  tuu: [
    {
      title: 'Thợ Ủ Rượu Hầm Sành', gender: 'nam', roleKey: 'craftsman', job: 'Kiểm tra niêm phong vò rượu hạ thổ và chiết rượu quý theo bầu sứ',
      workLines: [
        'Vò rượu chôn đất đủ năm mở nắp ra sắc vàng hổ phách, rót vào chén còn vương tơ.',
        'Bí quyết của tửu lâu nằm ở mẻ men lá rừng tự ủ, uống êm mà không nhức đầu.',
        'Khách thích mang một vò đặc sản về nhà đãi bạn thì chọn ngay trên kệ này.',
      ],
    },
    {
      title: 'Cô Tiếp Trà & Rượu', gender: 'nữ', roleKey: 'waiter', job: 'Bưng khay rượu nóng, thức nhắm và sắp xếp bàn khách',
      workLines: [
        'Rượu hâm ấm tới tay ngay, thêm đĩa thức nhắm đặc sản của quán nhé khách!',
        'Bàn cạnh cửa sổ vẫn còn chỗ thoáng lắm, mời khách cứ tự nhiên.',
      ],
    },
  ],
  tralau: [
    {
      title: 'Trà Nương Pha Ấm', gender: 'nữ', roleKey: 'waiter', job: 'Đun nước phong lô, tráng ấm tử sa và bày bánh quế hoa mới hấp',
      workLines: [
        'Nước đun than hoa nghe tiếng reo như gió thông là lúc pha trà thơm nhất.',
        'Bánh quế hoa vừa ra khay còn ấm tay, đóng hộp mang về tặng người thân cũng rất quý.',
        'Khách vừa nghe thuyết thư vừa thưởng ấm trà bản lâu là đúng điệu nhất.',
      ],
    },
    {
      title: 'Thư Sinh Điểm Tâm', gender: 'nam', roleKey: 'scholar', job: 'Ghi thực đơn thủy bài và chọn tích cổ cho buổi thuyết thư chiều nay',
      workLines: [
        'Mỗi mùa quán đổi một loại trà ướp hoa riêng, khách quen ghé là nhận ra ngay.',
        'Đoạn tích cổ hôm nay kể về kỳ án trong thành, khách ngồi nán lại mà nghe.',
      ],
    },
  ],
  dichtram: [
    {
      title: 'Kỵ Sĩ Tốc Hành', gender: 'nam', roleKey: 'guard', job: 'Kiểm tra yên cương da thuộc, đóng dấu ống công văn và chăm tuấn mã',
      workLines: [
        'Yên cương phải thắt chặt mà không cọ vai ngựa mới chạy bền suốt tám cổng thành.',
        'Mỗi chuyến thư khẩn đi qua đều đổi ngựa tại trạm này trong chưa đầy nửa khắc.',
        'Bản đồ quan đạo treo vách kia ghi đủ từng bến đò và cầu đá khắp thành.',
      ],
    },
    {
      title: 'Quản Kho Hành Trang', gender: 'nam', roleKey: 'official', job: 'Chuẩn bị lương khô đường xa, đèn bão đồng và sổ ký gửi hàng hóa',
      workLines: [
        'Đèn bão đồng này đổ dầu lạc cháy sáng suốt đêm mưa gió không tắt.',
        'Khách cần thuê ngựa hay sắm lương khô đi xa cứ báo với ta.',
      ],
    },
  ],
  namon: [
    {
      title: 'Thư Lại Địa Bạ', gender: 'nam', roleKey: 'official', job: 'Đối chiếu sổ địa ốc tám phường, đóng dấu chu sa và cấp trích lục nhà đất',
      workLines: [
        'Mỗi thửa nhà trong thành đều ghi rõ hướng cửa, hành phường và diện tích trong sổ.',
        'Hộp mực chu sa ở đây nghiền từ khoáng đá tốt, đóng dấu trăm năm chẳng phai.',
        'Khách xem bảng rao bán ở vách trái hoặc chọn bộ sổ địa lý về nghiên cứu.',
      ],
    },
    {
      title: 'Lính Canh Nha Môn', gender: 'nam', roleKey: 'guard', job: 'Giữ trật tự công đường và bảo vệ kho khế ước địa ốc',
      workLines: [
        'Vào Nha Môn giữ trật tự, có việc sang tên nhà cửa hay hộ tịch cứ gặp Quan Địa Ốc.',
        'Bia đá trấn trạch ở đây đều khắc chuẩn theo quy chế của thành.',
      ],
    },
  ],
  tientrang: [
    {
      title: 'Kế Toán Bàn Tính', gender: 'nam', roleKey: 'merchant', job: 'Cân tiểu ly bạc nén, gẩy bàn tính gỗ trắc và đóng dấu ngân phiếu',
      workLines: [
        'Một lượng bạc đủ mười chỉ, cân đĩa đồng của Tiền Trang chẳng sai nửa phân.',
        'Ngân phiếu viết bằng mực bí truyền có dấu giáp lai, đi đâu trong thành cũng đổi được.',
        'Khách thích sắm chiếc bàn tính gỗ trắc hay rương sắt mini về nhà giữ tài không?',
      ],
    },
    {
      title: 'Thủ Vệ Ngân Khố', gender: 'nam', roleKey: 'guard', job: 'Canh giữ rương kho báu đai sắt và kiểm kê thỏi bạc xuất nhập',
      workLines: [
        'Rương kho ở đây đóng đai sắt dày, khóa đồng ba chốt không ai cạy nổi.',
        'Gửi bạc tại Tiền Trang là yên tâm nhất khắp tám phường rồi.',
      ],
    },
  ],
  may: [
    {
      title: 'Nữ Nghệ Nhân Thêu Gấm', gender: 'nữ', roleKey: 'tailor', job: 'Thêu chỉ tơ vàng ngũ sắc trên khung gấm và phối màu vải lụa',
      workLines: [
        'Một cánh phượng thêu chuyển năm sắc chỉ tơ, nghiêng dưới ánh đèn óng ánh như thật.',
        'Vải lụa ở đây nhuộm hoàn toàn từ vỏ cây và cánh hoa nên mềm mát vô cùng.',
        'Khách xem thử bức thêu trấn điếm của xưởng ta vừa hoàn thành sáng nay nhé.',
      ],
    },
    {
      title: 'Thợ Cắt Vải Lụa', gender: 'nam', roleKey: 'tailor', job: 'Đo thước gỗ, cắt rập áo dài và xếp cuộn gấm theo từng sắc ngũ hành',
      workLines: [
        'Cắt lụa tơ sống phải giữ kéo thật sắc để mép vải không xổ sợi.',
        'Khách muốn chọn vải hợp màu Dụng Thần cứ nói, ta chọn ngay tấm đẹp nhất.',
      ],
    },
  ],
});

// Khách tham quan / mua sắm đứng xem hàng trong tiệm (đa dạng thoại theo nghề)
const SHOPPER_LINES = Object.freeze({
  moc: ['Vân gỗ trắc chiếc ghế này đều tăm tắp, nhìn mê thật.', 'Đang tìm một chiếc án thư đặt tựa vách sau phòng đọc sách.'],
  gom: ['Nước men ngọc này bóng trong quá, đặt cạnh bàn trà hết ý.', 'Nghe tiếng đồn lò gốm phường này nung củi thông thơm lắm.'],
  den: ['Đèn kéo quân quay đẹp quá, tối nay mua về treo hiên nhà.', 'Ánh đèn lụa dịu mắt thế này đọc sách đêm chẳng mỏi.'],
  thuhoa: ['Nét chữ bức hoành phi kia hùng hồn thật đấy.', 'Ta đang ngắm bức sơn thủy treo vách chính cho có chỗ tựa.'],
  hoavien: ['Chậu tùng này uốn thế đẹp quá, không biết mấy chục năm tuổi rồi.', 'Mùi hoa địa lan thoang thoảng dễ chịu khắp cả gian phòng.'],
  phongthuy: ['Nghe nói Tỳ Hưu ngọc ở đây chọn đá chuẩn lắm.', 'Ta tới xem chiếc la bàn đồng để đo lại hướng cửa nhà mới.'],
  huong: ['Mới bước vào cửa đã thấy mùi trầm dịu nhẹ khoan khoái rồi.', 'Thắp hương trầm sạch thế này bàn thờ gia tiên ấm cúng hẳn.'],
  tratrang: ['Hương trà sao nóng thơm lan tận ngoài phố!', 'Mỗi lần ghé phường này ta đều mua thêm hai hộp trà đặc sản.'],
  duoc: ['Mùi thảo mộc trong tủ thuốc dễ chịu thật, uống vào thấy khỏe hẳn.', 'Mua sẵn mấy viên Thanh Tâm Đan phòng khi gặp án khó.'],
  loren: ['Thép rèn ở lò này sáng bóng, tiếng búa nghe chắc nịch.', 'Chiếc chuông đồng đúc khéo quá, treo cửa nhà vừa đẹp vừa oai.'],
  tuu: ['Vò rượu ủ lâu năm bày kín kệ thế này, nhìn đã thấy muốn nếm thử.', 'Ghé mua một vò đặc sản mang về biếu gia đình.'],
  tralau: ['Hộp bánh quế hoa ở đây thơm nức, ăn kèm trà sen tuyệt vời.', 'Không gian trà lâu ấm cúng, tranh chữ treo hài hòa quá.'],
  dichtram: ['Đường xa có đèn bão và lương khô của trạm là yên tâm hẳn.', 'Bản đồ tám phường vẽ chi tiết đến từng cây cầu nhỏ.'],
  namon: ['Đang xem mấy căn nhà phố hợp mệnh trên bảng rao bán.', 'Hộp ấn triện ở Nha Môn nhìn trang trọng thật.'],
  tientrang: ['Cân bạc ở đây minh bạch, ta hay gửi tiền trước khi đi buôn xa.', 'Chiếc bàn tính gỗ trắc kia đánh bóng đẹp quá.'],
  may: ['Tấm gấm vân mây sờ mát tay thật, hoa văn thêu sắc nét quá.', 'Đang ngắm cặp gối gấm thêu phượng đặt lên ghế phòng khách.'],
});

// ---------------------------------------------------------------------------
// Tiểu sử cá nhân hóa cho từng nghệ nhân (làng nghề gốc, tính cách, biểu tượng, số năm kinh nghiệm)
// ---------------------------------------------------------------------------
const ARTISAN_VILLAGES = Object.freeze([
  'Bát Tràng', 'Đồng Kỵ', 'Vạn Phúc', 'Ngũ Xã', 'Chu Đậu', 'Sơn Đồng',
  'Kiêu Kỵ', 'La Xuyên', 'Đông Hồ', 'Kim Bồng', 'Chàng Sơn', 'Định Công',
  'Đại Bái', 'Phùng Xá', 'Thổ Hà', 'Nghi Tàm', 'Quất Động', 'Kinh Bắc',
]);

const ARTISAN_TRAITS = Object.freeze([
  'tỉ mỉ từng đường nét',
  'khó tính nhưng nhiệt tâm',
  'trầm tĩnh ít lời',
  'vui tính hay kể tích nghề',
  'cầu toàn không nhận hàng lỗi',
  'ưa sáng tạo hoa văn mới',
  'giữ nghiêm gia pháp cổ',
  'hiếu khách hay mời trà',
  'say mê thử nghiệm chất liệu',
  'mát tay được phường kính nể',
  'luyện tay từ thuở thiếu niên',
  'chu đáo thích hướng dẫn khách',
]);

const TRADE_ARTISAN_ICON = Object.freeze({
  moc: '🪚', gom: '🏺', den: '🏮', thuhoa: '🖌️', hoavien: '🪴', phongthuy: '🧭',
  huong: '🪔', tratrang: '🍵', duoc: '🌿', loren: '⚒️', tuu: '🍶', tralau: '🫖',
  dichtram: '🐎', namon: '🔏', tientrang: '🧮', may: '🧵',
});

/** Kiểm tra một điểm cục bộ (lx, lz) trong phòng có thông thoáng so với mọi vật cản & tường không */
function isLocalClear(ctx, lx, lz, pad = 0.56) {
  if (Math.abs(lx) > ctx.hw - 1.12) return false;
  if (lz < -ctx.hd + 2.05 || lz > ctx.hd - 2.25) return false;
  const ox = ctx.r.origin.x, oz = ctx.r.origin.z;
  const wx = ox + lx, wz = oz + lz;
  for (const s of ctx.solids) {
    const dx = wx - s.x, dz = wz - s.z;
    const ry = s.ry || 0;
    const c = ry ? Math.cos(-ry) : 1;
    const sn = ry ? Math.sin(-ry) : 0;
    const rx = dx * c - dz * sn;
    const rz = dx * sn + dz * c;
    if (Math.abs(rx) < s.hw + pad && Math.abs(rz) < s.hd + pad) return false;
  }
  return true;
}

/** Kiểm tra cả đoạn đường thẳng (x0,z0)→(x1,z1) hoàn toàn không cắt vật cản */
function isSegmentClear(ctx, x0, z0, x1, z1, pad = 0.54) {
  if (Math.hypot(x1 - x0, z1 - z0) < 0.75) return false;
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (!isLocalClear(ctx, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, pad)) return false;
  }
  return true;
}

/** Tạo lộ trình tuần tra ngắn trong nhà (2–3 điểm world-coord) nếu lối đi thông thoáng & không chắn giữa cửa */
function buildIndoorPatrol(ctx, startX, startZ, candidates) {
  const ox = ctx.r.origin.x, oz = ctx.r.origin.z;
  for (const c of candidates) {
    if (!c) continue;
    if (Math.abs(c.x) < 1.35 && c.z > 0.5) continue;
    if (isSegmentClear(ctx, startX, startZ, c.x, c.z, 0.54)) {
      return [
        { x: ox + startX, z: oz + startZ },
        { x: ox + c.x, z: oz + c.z },
      ];
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Sinh đội ngũ NPC cho 1 cửa hàng cụ thể (gọi từ buildShop / shop-interiors)
//   stationPos: [{ x, z, face, stationName }, ...] tọa độ cục bộ trạm nghề
//   browsePos:  [{ x, z, face }, ...] tọa độ cục bộ góc khách xem hàng
// ---------------------------------------------------------------------------
export function populateShopCast(ctx, dir, {
  shop,
  roomKey,
  catalog,
  ownerPos,
  stationSlots = [],
  browseSlots = [],
  skipOwner = false,
}) {
  const ox = ctx.r.origin.x, oz = ctx.r.origin.z;
  const gua = guaById(shop.g)?.id || 'li';
  const wx = guaById(gua)?.wx || '土';
  const type = shop.type || 'moc';
  const rnd = seededRng(`cast|${roomKey}|${shop.k}`);
  const sig0 = catalog?.signatures?.[0] || catalog?.all?.[0];
  const sig1 = catalog?.signatures?.[1] || catalog?.specialties?.[0] || sig0;
  const spec0 = catalog?.specialties?.[0];
  const terroirLabel = catalog?.terroir?.label || `phường ${guaById(gua)?.name || 'Ly'}`;

  // 1. Chủ Tiệm (nếu chưa được thêm từ caller)
  if (!skipOwner && ownerPos) {
    const baseLines = SHOP_OWNER_LINES[type] || SHOP_OWNER_LINES.moc;
    const personalized = [
      sig0 ? `Hôm nay tiệm có «${sig0.name}» — báu vật trấn điếm của ${shop.name}!` : baseLines[0],
      spec0 ? `Sản vật ${terroirLabel} nổi tiếng nhất ở đây là «${spec0.name}».` : baseLines[1 % baseLines.length],
      baseLines[hashStr(roomKey) % baseLines.length],
    ];
    const ownerGender = shop.ownerGender || (['may', 'den', 'tratrang', 'hoavien'].includes(type) ? 'nữ' : 'nam');
    const ownerRoleKey = {
      may: 'tailor', moc: 'craftsman', gom: 'craftsman', loren: 'craftsman',
      phongthuy: 'scholar', thuhoa: 'scholar', dichtram: 'official',
      namon: 'official', tientrang: 'official', hoavien: 'gardener',
    }[type] || 'merchant';
    ctx.npcs.push(dir.enrichNpc({
      id: `own_${roomKey}`,
      name: shop.owner,
      role: shop.name,
      gender: ownerGender,
      look: ownerPos.look,
      gua,
      wx,
      near: 28,
      lines: personalized,
      x: ox + ownerPos.x,
      z: oz + ownerPos.z,
      path: null,
      face: ownerPos.face ?? 0,
    }, { seed: `own|${roomKey}`, roleKey: ownerRoleKey, keepLines: true }));
  }

  // 2. Nghệ nhân & thợ chuyên môn đứng tại trạm làm việc 3D thật + điểm tương tác `artisan` cho TẤT CẢ nghệ nhân!
  const roleDefs = TRADE_ROLES[type] || TRADE_ROLES.moc;
  const isDine = type === 'tuu' || type === 'tralau';
  // Tửu Lâu/Trà Lâu đã có thêm Tiểu Nhị / Thuyết Thư + thực khách ngồi bàn → 1 nghệ nhân trạm để giữ tổng ≤ 7 NPC/phòng
  const wantArtisans = Math.min(stationSlots.length, isDine ? 1 : (ctx.W >= 11 ? 2 : 1));
  const artisans = [];
  for (let i = 0; i < wantArtisans; i++) {
    const def = roleDefs[i % roleDefs.length];
    const slot = stationSlots[i];
    if (!slot) continue;
    const artId = `art_${roomKey}_${i}`;
    const hArt = hashStr(`${artId}|${shop.k}`);
    const personal = dir.names.alloc({ seed: artId, gender: def.gender, style: 'three' });
    const fullName = `${def.title} ${personal}`;
    const featured = i === 0 ? sig0 : (sig1 || spec0);
    const yearsExp = i === 0 ? 14 + (hArt % 26) : 5 + (hArt % 13);
    const originVillage = ARTISAN_VILLAGES[(hArt >>> 3) % ARTISAN_VILLAGES.length];
    const trait = ARTISAN_TRAITS[(hArt >>> 7) % ARTISAN_TRAITS.length];
    const lines = [
      ...def.workLines,
      `Ta quê làng ${originVillage}, gắn bó ${yearsExp} năm với nghề — việc mỗi ngày là ${def.job.toLowerCase()}.`,
      featured ? `Món «${featured.name}» là tâm huyết do chính tay ta chọn lọc cho ${shop.name}.` : `Khách cần xem kỹ hàng cứ hỏi ta nhé.`,
    ];

    // Thợ chuyên môn thứ 2 (i >= 1) có lộ trình đi lại chăm sóc gian trưng bày nếu thông thoáng (tránh đứng cứng đơ!)
    let artPath = null;
    if (i >= 1 && !isDine) {
      const signX = slot.x >= 0 ? -1 : 1;
      artPath = buildIndoorPatrol(ctx, slot.x, slot.z, [
        { x: slot.x, z: slot.z + 1.85 },
        { x: slot.x, z: slot.z - 1.85 },
        { x: slot.x + signX * 1.45, z: slot.z + 0.8 },
        { x: slot.x + signX * 1.45, z: slot.z - 0.8 },
      ]);
    }

    const enriched = dir.enrichNpc({
      id: artId,
      name: fullName,
      role: def.title,
      gender: def.gender,
      gua,
      wx,
      near: 28,
      lines,
      x: ox + slot.x,
      z: oz + slot.z,
      path: artPath,
      ...(artPath ? { walkSpeed: 0.72 } : {}),
      face: slot.face ?? 0,
    }, { seed: artId, roleKey: def.roleKey, keepLines: true });
    ctx.npcs.push(enriched);
    artisans.push({ npc: enriched, def, slot, featured, yearsExp, originVillage, trait });

    // Điểm tương tác trực tiếp cho MỌI Nghệ Nhân tại trạm chế tác (hỏi tiểu sử nghề + mua thẳng tác phẩm chuyên trách)
    const spX = slot.spotX ?? slot.x;
    const spZ = slot.spotZ ?? (slot.z + 0.95);
    ctx.spot({
      id: `art:${i}`,
      kind: 'artisan',
      slotIdx: i,
      artisanName: enriched.name,
      artisanTitle: def.title,
      yearsExp,
      originVillage,
      trait,
      icon: TRADE_ARTISAN_ICON[type] || '🛠️',
      jobDesc: def.job,
      stationName: slot.stationName || 'Bàn chế tác',
      lines,
      featuredId: featured?.id || null,
      name: enriched.name,
      verb: `Hỏi ${def.title.toLowerCase()} về sản vật tiệm`,
      x: Math.max(-ctx.hw + 1.1, Math.min(ctx.hw - 1.1, spX)),
      z: Math.max(-ctx.hd + 1.2, Math.min(ctx.hd - 1.8, spZ)),
      r: 1.25,
    });
  }

  // 3. Khách xem hàng (cho các tiệm bán lẻ không phải tửu lâu/trà lâu vốn đã có seatGuests)
  if (!isDine && browseSlots.length) {
    const wantPatrons = Math.min(browseSlots.length, rnd() < 0.65 ? 2 : 1);
    const pLines = SHOPPER_LINES[type] || SHOPPER_LINES.moc;
    const wxPool = ['木', '火', '土', '金', '水'];
    for (let i = 0; i < wantPatrons; i++) {
      const slot = browseSlots[i];
      if (!slot) continue;
      const pid = `pat_${roomKey}_${i}`;
      const rPat = seededRng(pid);
      const gender = rPat() < 0.5 ? 'nam' : 'nữ';
      const role = gender === 'nữ' ? (rPat() < 0.5 ? 'Khách nữ xem hàng' : 'Tiểu thư dạo phố') : (rPat() < 0.5 ? 'Khách mua hàng' : 'Thư sinh dạo tiệm');
      const seatOk = slot.seatId ? occupy(slot.seatId, `npc:room:${roomKey}:pat_${i}`).ok : false;
      const pose = seatOk ? 'sit' : undefined;
      const lines = [
        pLines[(i + hashStr(pid)) % pLines.length],
        spec0 ? `Ta đang ngắm «${spec0.name}», đúng thứ hợp nhà mình.` : pLines[(i + 1) % pLines.length],
      ];
      // Khách đứng dạo tiệm đi thong thả giữa 2 điểm ngắm hàng nếu đường thông thoáng
      let patPath = null;
      if (!pose) {
        patPath = buildIndoorPatrol(ctx, slot.x, slot.z, [
          { x: slot.x, z: slot.z + 1.75 },
          { x: slot.x, z: slot.z - 1.75 },
          { x: -slot.x * 0.6, z: slot.z },
          { x: slot.x + (slot.x >= 0 ? -1.5 : 1.5), z: slot.z + 0.6 },
        ]);
      }
      ctx.npcs.push(dir.enrichNpc({
        id: pid,
        role,
        gender,
        gua,
        wx: wxPool[(hashStr(pid) + i) % wxPool.length],
        near: 28,
        lines,
        x: ox + slot.x,
        z: oz + slot.z,
        path: patPath,
        ...(patPath ? { walkSpeed: 0.68 } : {}),
        face: slot.face ?? 0,
        ...(pose ? { pose } : {}),
        noLabel: true,
      }, { seed: pid, roleKey: 'guest', assignName: true, keepLines: true }));
    }
  }

  return artisans;
}
