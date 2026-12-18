// ============================================================================
//  src/ui/classical-citations.js — Hệ thống Trích Dẫn Cổ Pháp 3 Tầng
//  Chuẩn xuất bản: [1] Nguyên văn Hán cổ · [2] Phiên âm Hán-Việt đầy đủ ·
//                  [3] Dịch nghĩa tiếng Việt đầy đủ (không cắt xén, không sai tên sách)
// ============================================================================
import { toHanViet } from './hanviet-dict.js';

function _esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

// ---------------------------------------------------------------------------
// 1. THƯ MỤC CỔ KINH SONG NGỮ (dùng cho Marquee, Reasoning Chains, Badge nguồn)
// ---------------------------------------------------------------------------
export const CLASSICAL_BOOKS = [
  { han: '子平真詮', hv: 'Tử Bình Chân Thuyên', vi: 'Thẩm Hiếu Chiêm — chuẩn cách cục & dụng thần' },
  { han: '窮通寶鑑', hv: 'Cùng Thông Bảo Giám', vi: 'Dư Xuân Đài — điều hậu theo Nhật Can × Nguyệt Lệnh' },
  { han: '滴天髓', hv: 'Tích Thiên Tủy', vi: 'Lưu Cơ nguyên chú · Nhậm Thiết Tiều xiển vi' },
  { han: '淵海子平', hv: 'Uyên Hải Tử Bình', vi: 'Từ Tử Bình · Từ Đại Thăng — nền tảng Bát Tự' },
  { han: '三命通會', hv: 'Tam Mệnh Thông Hội', vi: 'Vạn Dân Anh — đại bách khoa mệnh lý đời Minh' },
  { han: '神峰通考', hv: 'Thần Phong Thông Khảo', vi: 'Trương Nam — thuyết Bệnh Dược nổi tiếng' },
  { han: '蘭臺妙選', hv: 'Lan Đài Diệu Tuyển', vi: 'Cổ pháp nạp âm & tượng mệnh' },
  { han: '千里命稿', hv: 'Thiên Lý Mệnh Cảo', vi: 'Vi Thiên Lý (1935) — Bát bộ phán đoán' },
  { han: '了凡四訓', hv: 'Liễu Phàm Tứ Huấn', vi: 'Viên Liễu Phàm — lập mệnh, cải quá, tích thiện, khiêm đức' },
  { han: '河洛理數', hv: 'Hà Lạc Lý Số', vi: 'Trần Đoàn — chuyển Bát Tự sang quẻ Chu Dịch' },
  { han: '鬼谷子分定經', hv: 'Quỷ Cốc Tử Phân Định Kinh', vi: 'Lưỡng Đầu Kiềm — luận cách theo Can Năm × Can Giờ' },
  { han: '周易', hv: 'Chu Dịch', vi: '64 Quẻ & 384 Hào — gốc tượng số Đông phương' },
];

// ---------------------------------------------------------------------------
// 2. TÍCH THIÊN TỦY · THẬP CAN PHÚ (ĐỦ 10 NHẬT CAN — 32 CHỮ HÁN + PHIÊN ÂM + DỊCH ĐỦ 4 CÂU)
// ---------------------------------------------------------------------------
export const DITIANSUI_FULL = {
  甲: {
    han: '甲木參天，脫胎要火。春不容金，秋不容土。火熾乘龍，水蕩騎虎。地潤天和，植立千古。',
    hv: 'Giáp Mộc tham thiên, thoát thai yếu Hỏa. Xuân bất dung Kim, thu bất dung Thổ. Hỏa sí thừa Long, Thủy đãng kỵ Hổ. Địa nhuận thiên hòa, thực lập thiên cổ.',
    vi: 'Giáp Mộc như đại thụ vươn cao chọc trời, muốn thoát thai non mà phát vinh phải nhờ có Hỏa. Mùa xuân Mộc vượng không dung được Kim (Kim bị phản khắc), mùa thu Mộc suy không gánh nổi Thổ dày. Hỏa bốc quá dữ phải nhờ Thìn (Rồng — đất ẩm tiết Hỏa), Thủy tràn cuồn cuộn phải nhờ Dần (Hổ — rễ Mộc vững chắn nước). Đất ẩm trời hòa thì đứng vững ngàn thu.',
    nature: 'Giáp là đại thụ dương, cương kiện hùng tráng. Mộc vượng cần Hỏa mới bộc lộ thanh hoa ("thoát thai yếu Hỏa"). Mùa xuân Mộc đương lệnh thì Kim khó dung (dễ gãy mẻ); mùa thu Mộc suy thì Thổ nặng làm tổn lực. Hỏa quá vượng phải nhờ Thìn (Thổ ẩm tàng Thủy) để tiết; Thủy quá vượng phải nhờ Dần (Mộc có căn) để giữ gốc. Đất nhuận trời hòa thì căn cơ vững bền trường tồn.',
    source: '《滴天髓 · 天干賦》 — Tích Thiên Tủy · Thiên Can Phú (Lưu Cơ · Nhậm Thiết Tiều)',
  },
  乙: {
    han: '乙木雖柔，刲羊解牛。懷丁抱丙，跨鳳乘猴。虛濕之地，騎馬亦憂。藤蘿繫甲，可春可秋。',
    hv: 'Ất Mộc tuy nhu, khuê Dương giải Ngưu. Hoài Đinh bão Bính, khóa Phượng thừa Hầu. Hư thấp chi địa, kỵ Mã diệc ưu. Đằng la hệ Giáp, khả xuân khả thu.',
    vi: 'Ất Mộc tuy mềm mại như dây leo cỏ hoa nhưng vẫn chế ngự được Mùi (Dê) và Sửu (Trâu — đất ẩm). Ôm Đinh giữ Bính (được Hỏa sưởi ấm) thì dẫu gặp Dậu (Phượng) hay Thân (Hầu — Kim khắc) vẫn vượt qua rạng rỡ. Nhưng rơi vào đất hư lạnh ẩm ướt quá nhiều (Hợi Tý) thì dù cưỡi Ngọ (Ngựa — Hỏa) cũng vẫn đáng lo. Dây leo bám được đại thụ Giáp Mộc thì bốn mùa xuân thu đều tươi tốt vững bền.',
    nature: 'Ất là hoa cỏ dây leo, nhu thuận mà kiên cường — gặp Mùi/Sửu (Thổ ẩm có khí) thì bám rễ tốt. Ôm Đinh giữ Bính (có Hỏa chiếu sáng) thì Mộc Hỏa thông minh, chế được Kim ở Dậu/Thân. Nhưng nơi ẩm ướt thiếu dương khí (Hợi/Tý nhiều) thì dù có Ngọ (Hỏa) cũng khó bừng lên. Điểm mấu chốt là "đằng la hệ Giáp" — dây leo nương tựa đại thụ Giáp Mộc thì xuân thu đều cát.',
    source: '《滴天髓 · 天干賦》 — Tích Thiên Tủy · Thiên Can Phú',
  },
  丙: {
    han: '丙火猛烈，欺霜侮雪。能煅庚金，逢辛反怯。土眾成慈，水猖顯節。虎馬犬鄉，甲木若來，必當焚滅。',
    hv: 'Bính Hỏa mãnh liệt, khi sương vũ tuyết. Năng đoán Canh Kim, phùng Tân phản khiếp. Thổ chúng thành từ, Thủy xương hiển tiết. Hổ Mã Khuyển hương, Giáp Mộc nhược lai, tất đương phần diệt.',
    vi: 'Bính Hỏa là mặt trời mãnh liệt, coi thường sương lạnh khinh rẻ tuyết đông. Đủ sức rèn luyện Canh Kim thành khí cụ, nhưng gặp Tân Kim lại e dè (Bính hợp Tân hóa Thủy mất uy). Gặp Thổ nhiều thì hóa ôn hòa nhân từ, gặp Thủy dữ lại càng tỏ rõ khí tiết hiên ngang. Khi đã hội đủ Hỏa cục Dần–Ngọ–Tuất (Hổ–Ngựa–Chó), nếu lại thêm Giáp Mộc tiếp củi thì tất bùng cháy đến mức tự thiêu rụi.',
    nature: 'Bính là mặt trời dương hỏa thuần khiết, mãnh liệt, không sợ Thủy lạnh. Đủ sức rèn luyện Canh Kim thành dụng khí; nhưng gặp Tân Kim (châu ngọc) thì "phùng Tân phản khiếp" (hợp hóa Thủy làm giảm thế Hỏa). Thổ nhiều thì tiết Hỏa hóa từ bi; Thủy vượng thì càng tỏ rõ khí tiết. Hội Dần–Ngọ–Tuất Hỏa cục mà gặp thêm Giáp Mộc tiếp củi thì thái quá dễ tự thiêu, cần tiết chế.',
    source: '《滴天髓 · 天干賦》 — Tích Thiên Tủy · Thiên Can Phú',
  },
  丁: {
    han: '丁火柔中，內性昭融。抱乙而孝，合壬而忠。旺而不烈，衰而不窮。如有嫡母，可秋可冬。',
    hv: 'Đinh Hỏa nhu trung, nội tính chiêu dung. Bão Ất nhi hiếu, hợp Nhâm nhi trung. Vượng nhi bất liệt, suy nhi bất cùng. Như hữu đích mẫu, khả thu khả đông.',
    vi: 'Đinh Hỏa như ánh đèn dịu nhẹ ôn hòa, bên trong sáng ấm thông suốt. Ôm ấp Ất Mộc mà giữ đạo hiếu (che chở Mộc khỏi Kim khắc), hợp với Nhâm Thủy mà giữ đạo trung (Đinh Nhâm hợp hóa Mộc). Khi vượng không quá nóng dữ, khi suy cũng chẳng tắt lịm cùng đường. Hễ có “đích mẫu” (Giáp Mộc làm củi tiếp nguồn) thì dẫu sang thu rét hay đông lạnh vẫn cháy sáng bền bỉ.',
    nature: 'Đinh là ngọn đèn/lò lửa âm, nhu hòa mà nội tâm sáng ấm. Ôm Ất để giữ hiếu (hóa giải khí lạnh, bảo hộ Mộc); hợp Nhâm để tỏ trung (Đinh Nhâm hợp hóa Mộc). Vượng không quá nóng gắt, suy không tắt hẳn. Có Giáp Mộc ("đích mẫu") làm nhiên liệu tiếp nguồn thì thu đông vẫn giữ được ánh sáng bền bỉ.',
    source: '《滴天髓 · 天干賦》 — Tích Thiên Tủy · Thiên Can Phú',
  },
  戊: {
    han: '戊土固重，既中且正。靜翕動辟，萬物司命。水潤物生，火燥物病。若在艮坤，怕冲宜静。',
    hv: 'Mậu Thổ cố trọng, ký trung thả chính. Tĩnh hấp động tịch, vạn vật tư mệnh. Thủy nhuận vật sinh, Hỏa táo vật bệnh. Nhược tại Cấn Khôn, phạ xung nghi tĩnh.',
    vi: 'Mậu Thổ như núi cao thành lũy vững chắc dày nặng, vừa trung dung vừa chính trực. Tĩnh thì thu nạp chứa đựng, động thì mở mang nuôi dưỡng, nắm giữ sinh mệnh của vạn vật. Có Thủy tưới nhuần thì vạn vật đâm chồi nảy nở, gặp Hỏa quá khô nóng thì cây cỏ khô héo sinh bệnh. Khi đóng ở hai cung Cấn (Dần) và Khôn (Thân), rất kỵ bị hình xung chấn động mà nên giữ yên tĩnh.',
    nature: 'Mậu là núi cao thành lũy, dương thổ dày vững, trung chính. Tĩnh thì thu nạp, động thì khai mở — làm chủ sinh mệnh vạn vật. Thủy nhuận thì muôn loài sinh trưởng; Hỏa quá táo thì sinh khô bệnh. Ở cung Cấn (Dần) hoặc Khôn (Thân) rất kỵ hình xung, lấy tĩnh làm quý.',
    source: '《滴天髓 · 天干賦》 — Tích Thiên Tủy · Thiên Can Phú',
  },
  己: {
    han: '己土卑濕，中正蓄藏。不愁木盛，不畏水狂。火少火晦，金多金光。若要物旺，宜助宜幫。',
    hv: 'Kỷ Thổ ty thấp, trung chính súc tàng. Bất sầu Mộc thịnh, bất úy Thủy cuồng. Hỏa thiểu Hỏa hối, Kim đa Kim quang. Nhược yếu vật vượng, nghi trợ nghi bang.',
    vi: 'Kỷ Thổ là đất ruộng vườn thấp ẩm, tính trung chính biết tích chứa và nuôi dưỡng. Không lo Mộc mọc rậm rạp (đất mềm ôm rễ), chẳng sợ Thủy chảy cuồng mạnh (đất ẩm hút nước). Hỏa ít yếu thì ánh lửa bị đất ẩm làm mờ tối, Kim nhiều thì nhờ đất nhuận mà Kim càng tỏa sáng rạng ngời. Muốn vạn vật sinh trưởng phồn thịnh, cần có Hỏa (Ấn) và Thổ (Tỷ) trợ giúp vun bồi.',
    nature: 'Kỷ là đất ruộng vườn âm thổ thấp ẩm, chứa đựng nuôi dưỡng muôn loài. Nhờ mềm ẩm nên không sợ Mộc thịnh hay Thủy cuồng. Hỏa vô căn ít ỏi thì tự mờ tối vì không sinh nổi thấp thổ; Kim nhiều thì đất ẩm nhuận dưỡng khiến Kim càng thêm quang thái. Muốn vạn vật thịnh vượng thì nên có Hỏa (Ấn) và Tỷ Kiếp trợ giúp.',
    source: '《滴天髓 · 天干賦》 — Tích Thiên Tủy · Thiên Can Phú',
  },
  庚: {
    han: '庚金帶煞，剛健為最。得水而清，得火而銳。土潤則生，土乾則脆。能勝甲兄，輸於乙妹。',
    hv: 'Canh Kim đới sát, cương kiện vi tối. Đắc Thủy nhi thanh, đắc Hỏa nhi nhuệ. Thổ nhuận tắc sinh, Thổ can tắc thúy. Năng thắng Giáp huynh, thâu ư Ất muội.',
    vi: 'Canh Kim là sắt thép rìu búa mang sát khí, cương mãnh mạnh mẽ bậc nhất. Được Thủy tôi rửa thì khí sắc thanh thoát sáng trong, được Hỏa rèn đúc thì trở nên sắc bén thành tài. Đất ẩm nhuận thì sinh dưỡng Kim, đất khô nóng thì Kim giòn dễ gãy. Đủ sức chặt đốn đại thụ Giáp Mộc (anh), nhưng lại chịu khuất phục trước Ất Mộc (em gái — Canh hợp Ất hóa mềm).',
    nature: 'Canh là kim loại thô cương kiện mang sát khí. Được Thủy rửa thì thanh sáng ("đắc Thủy nhi thanh"), được Hỏa luyện thì sắc bén ("đắc Hỏa nhi nhuệ"). Thổ ẩm thì sinh Kim, Thổ khô nóng thì Kim giòn dễ gãy. Đủ sức khắc Giáp ("huynh") nhưng bị Ất ("muội") hợp làm dịu đi nét cương mãnh.',
    source: '《滴天髓 · 天干賦》 — Tích Thiên Tủy · Thiên Can Phú',
  },
  辛: {
    han: '辛金軟弱，溫潤而清。畏土之疊，樂水之盈。能扶社稷，能救生靈。熱則喜母，寒則喜丁。',
    hv: 'Tân Kim nhuyễn nhược, ôn nhuận nhi thanh. Úy Thổ chi điệp, lạc Thủy chi doanh. Năng phù xã tắc, năng cứu sinh linh. Nhiệt tắc hỷ mẫu, hàn tắc hỷ Đinh.',
    vi: 'Tân Kim là châu ngọc trang sức mềm mại thanh tao, ôn hòa trong sáng. Sợ Thổ chất chồng chôn vùi làm mờ ánh ngọc, vui mừng gặp Thủy dồi dào gội rửa cho tỏa sáng. Khi đắc dụng đủ sức phò tá xã tắc, cứu giúp muôn dân. Mùa nóng nực thì ưa Thổ ẩm (Mẹ) che chở giảm nhiệt, mùa lạnh giá thì ưa Đinh Hỏa (ánh đèn) sưởi ấm.',
    nature: 'Tân là châu ngọc trang sức, âm kim thanh nhã nhạy cảm. Sợ Thổ chất chồng vùi lấp làm mờ ánh ngọc ("úy Thổ chi điệp"), ưa Thủy dồi dào rửa sạch tăng sáng ("lạc Thủy chi doanh"). Khi đắc dụng có thể phò tá xã tắc, cứu giúp sinh linh. Gặp nóng (Hỏa/Hạ) thì ưa Thổ ẩm (Ấn — Mẹ) che chở; gặp lạnh (Đông) thì ưa Đinh Hỏa sưởi ấm.',
    source: '《滴天髓 · 天干賦》 — Tích Thiên Tủy · Thiên Can Phú',
  },
  壬: {
    han: '壬水通河，能泄金氣。剛中之德，周流不滯。通根透癸，沖天奔地。化則有情，從則相濟。',
    hv: 'Nhâm Thủy thông Hà, năng tiết Kim khí. Cương trung chi đức, chu lưu bất trệ. Thông căn thấu Quý, xung thiên bôn địa. Hóa tắc hữu tình, tòng tắc tương tế.',
    vi: 'Nhâm Thủy là sông lớn thông ra Hoàng Hà và biển cả, có thể tiết xuất khí sắc bén của Kim. Mang đức tính cương nghị trung chính, chảy tràn khắp chốn không hề ứ đọng. Nếu thông căn địa chi lại lộ thêm Quý Thủy trợ lực, thế nước cuồn cuộn ngút trời dậy đất. Hợp hóa (Đinh Nhâm hóa Mộc) thì thắm thiết hữu tình, theo thế mạnh (Tòng cách) thì nâng đỡ lẫn nhau thành đại cuộc.',
    nature: 'Nhâm là sông biển dương thủy, thế nước lớn thông Hoàng Hà, tiết được khí Kim. Đức cương trung, lưu thông khắp nơi không ứ trệ. Thông căn tại Thân/Hợi/Tý hoặc lộ Quý Thủy trợ thế thì cuồn cuộn "xung thiên bôn địa", cần Thổ đê ngăn hoặc Mộc tiết tú. Hợp Đinh hóa Mộc thì hữu tình, theo thế mạnh thì tương tế.',
    source: '《滴天髓 · 天干賦》 — Tích Thiên Tủy · Thiên Can Phú',
  },
  癸: {
    han: '癸水至弱，達於天津。龍德而運，化雨斯成。不愁火土，不論庚辛。合戊見火，化斯真矣。',
    hv: 'Quý Thủy chí nhược, đạt ư Thiên Tân. Long đức nhi vận, hóa vũ tư thành. Bất sầu Hỏa Thổ, bất luận Canh Tân. Hợp Mậu kiến Hỏa, hóa tư chân hỹ.',
    vi: 'Quý Thủy là mưa móc sương mai cực kỳ mềm yếu, nhưng khí nguồn thông tới tận Thiên Tân (dải Ngân Hà). Gặp Thìn (Rồng) vận hành khí đất trời thì hóa thành mưa lành tưới mát vạn vật. Bản tính nhu hòa thấm sâu nên không sợ Hỏa nóng Thổ dày, cũng chẳng quá câu nệ Canh Tân sinh trợ. Khi hợp với Mậu Thổ lại thấy Hỏa dẫn hóa, mới thật sự thành cách hóa Hỏa chân chính.',
    nature: 'Quý là mưa móc sương mai, âm thủy chí nhược nhưng linh hoạt, thông tới thượng nguồn Thiên Tân. Gặp Thìn (Rồng) thì vận hóa thành mưa lành. Bản tính thấm nhuần nên không ngại Hỏa Thổ, không câu nệ Canh Tân sinh trợ thái quá. Hợp Mậu Thổ lại gặp Hỏa dẫn thì thành cách hóa Hỏa chân chính.',
    source: '《滴天髓 · 天干賦》 — Tích Thiên Tủy · Thiên Can Phú',
  },
};

// ---------------------------------------------------------------------------
// 3. DANH NGÔN CỐT LÕI (Thiên Lý Mệnh Cảo, Liễu Phàm Tứ Huấn, Cảm Ứng Thiên, Thượng Thư)
// ---------------------------------------------------------------------------
export const QIANLI_CITATION = {
  han: '命以用神得力為上，用神不得力為下，無用神為更下。日主格局猶人之軀體，用神猶人之靈魂，靈魂與軀體豈可須臾相離。',
  hv: 'Mệnh dĩ Dụng Thần đắc lực vi thượng, Dụng Thần bất đắc lực vi hạ, vô Dụng Thần vi cánh hạ. Nhật Chủ Cách Cục do nhân chi khu thể, Dụng Thần do nhân chi linh hồn, linh hồn dữ khu thể khởi khả tu du tương ly.',
  vi: 'Mệnh lấy Dụng Thần đắc lực làm bậc thượng, Dụng Thần không đắc lực là bậc hạ, không có Dụng Thần lại càng thấp kém hơn. Nhật Chủ và Cách Cục ví như thân xác con người, còn Dụng Thần ví như linh hồn; linh hồn và thể xác há có thể rời nhau dù chỉ trong khoảnh khắc?',
  source: '韋千里《千里命稿 · 評斷篇》(1935) — Vi Thiên Lý · Thiên Lý Mệnh Cảo',
};

export const LIAOFAN_CITATION = {
  han: '有志於功名者，必得功名；有志於富貴者，必得富貴。人之有志，如樹之有根，立定此志，須念念謙虛，塵塵方便，自然感動天地，而造福由我。',
  hv: 'Hữu chí ư công danh giả, tất đắc công danh; hữu chí ư phú quý giả, tất đắc phú quý. Nhân chi hữu chí, như thụ chi hữu căn, lập định thử chí, tu niệm niệm khiêm hư, trần trần phương tiện, tự nhiên cảm động thiên địa, nhi tạo phúc do ngã.',
  vi: 'Người có chí hướng về công danh tất đạt được công danh; người có chí hướng về phú quý tất đạt được phú quý. Con người có chí khí giống như cây có gốc rễ; một khi đã lập vững chí ấy, cần luôn giữ từng niệm khiêm nhường, trong mọi việc nhỏ bé đều mở lòng giúp người, tự nhiên sẽ cảm động đất trời, mà việc tạo phúc hoàn toàn nằm trong tay ta.',
  source: '袁了凡《了凡四訓 · 謙德之效》 — Viên Liễu Phàm · Liễu Phàm Tứ Huấn',
};

export const REMEDY_CITATIONS = {
  '命由我作，福自己求': {
    han: '命由我作，福自己求。',
    hv: 'Mệnh do ngã tác, phúc tự kỷ cầu.',
    vi: 'Số mệnh do chính ta tạo lập nên, phúc đức cũng do tự thân mình tu cầu mà có — chứ không phải trời định bất biến.',
    source: '《了凡四訓 · 立命之學》 — Liễu Phàm Tứ Huấn · Lập Mệnh Chi Học',
  },
  '祸福无门，惟人自召': {
    han: '禍福無門，惟人自召。',
    hv: 'Họa phúc vô môn, duy nhân tự triệu.',
    vi: 'Tai họa hay phúc lành vốn không có cửa ngõ định sẵn, tất cả đều do chính tâm niệm và hành động của con người tự chiêu cảm mà đến.',
    source: '《太上感應篇》 — Thái Thượng Cảm Ứng Thiên',
  },
  '心好命也好，富贵直到老': {
    han: '心好命也好，富貴直到老。',
    hv: 'Tâm hảo mệnh dã hảo, phú quý trực đáo lão.',
    vi: 'Tâm địa lương thiện mà vận mệnh lại hanh thông, thì giàu sang phúc quý theo bền vững mãi đến tận tuổi già.',
    source: '《心命詩》 — Tâm Mệnh Thi (Tương truyền Lục Tổ / cổ nhân)',
  },
  '满招损，谦受益': {
    han: '滿招損，謙受益。',
    hv: 'Mãn chiêu tổn, khiêm thụ ích.',
    vi: 'Tự mãn kiêu căng thì chiêu mời tổn hại, khiêm nhường nhún nhường thì đón nhận lợi ích và phúc lành.',
    source: '《尚書 · 大禹謨》 — Thượng Thư · Đại Vũ Mô',
  },
  '天作孽犹可违，自作孽不可活': {
    han: '天作孽，猶可違；自作孽，不可活。',
    hv: 'Thiên tác nghiệt, do khả vi; tự tác nghiệt, bất khả hoạt.',
    vi: 'Tai ương do trời đất gây ra thì con người còn có thể tránh né hoặc hóa giải; nhưng tai họa do chính mình gây nghiệp mà ra thì không sao thoát khỏi quả báo.',
    source: '《尚書 · 太甲》 — Thượng Thư · Thái Giáp',
  },
};

// ---------------------------------------------------------------------------
// 4. TRÍCH DẪN CHUỖI LẬP LUẬN CỔ PHÁP (sửa triệt để lỗi cũ: 窮通寶鑑 = Cùng Thông Bảo Giám!)
// ---------------------------------------------------------------------------
export const REASONING_CITATIONS = {
  tiaohou: {
    han: '氣候寒冷，首取調候為急；炎燥枯焦，必以潤澤為先。',
    hv: 'Khí hậu hàn lãnh, thủ thủ Điều Hậu vi cấp; viêm táo khô tiêu, tất dĩ nhuận trạch vi tiên.',
    vi: 'Khi mệnh sinh mùa rét buốt, trước hết phải lấy Điều Hậu (sưởi ấm) làm việc cấp bách; khi mệnh khô nóng cháy rực, tất phải lấy nước ẩm tưới nhuần làm đầu.',
    source: '《窮通寶鑑》 — Cùng Thông Bảo Giám (Điều Hậu theo Nhật Chủ × Nguyệt Lệnh)',
  },
  fuyi: {
    han: '強者抑之，弱者扶之；有病方為貴，無傷不是奇，格中如去病，財祿兩相隨。',
    hv: 'Cường giả ức chi, nhược giả phù chi; hữu bệnh phương vi quý, vô thương bất thị kỳ, cách trung như khứ bệnh, tài lộc lưỡng tương tùy.',
    vi: 'Mạnh quá thì kìm chế bớt, yếu quá thì nâng đỡ thêm; trong mệnh có bệnh mà có thuốc chữa mới thành quý cách, hễ trừ được bệnh trong cục thì tài lộc cùng theo đến.',
    source: '《淵海子平》 · 《神峰通考》 — Uyên Hải Tử Bình & Thần Phong Thông Khảo (Phù Ức · Bệnh Dược)',
  },
  cong: {
    han: '強寡而敵眾者，少制可以從旺；從象既成，順其氣勢而不可逆。',
    hv: 'Cường quả nhi địch chúng giả, thiểu chế khả dĩ tòng vượng; tòng tượng ký thành, thuận kỳ khí thế nhi bất khả nghịch.',
    vi: 'Phe mình quá ít mà đối phương áp đảo đông mạnh thì khó chống chế, nên thuận theo thế vượng (Tòng cách); một khi đã thành tượng Tòng thì phải thuận theo khí thế ấy mà không được làm ngược.',
    source: '《滴天髓》 · 《子平真詮》 — Tích Thiên Tủy & Tử Bình Chân Thuyên (Tòng Cách)',
  },
  strength: {
    han: '八字用神，專求月令；月令為提綱之府，論強弱必察得令、得地、得勢。',
    hv: 'Bát Tự Dụng Thần, chuyên cầu Nguyệt Lệnh; Nguyệt Lệnh vi đề cương chi phủ, luận cường nhược tất sát Đắc Lệnh, Đắc Địa, Đắc Thế.',
    vi: 'Xem Dụng Thần Bát Tự trước hết phải tìm ở Nguyệt Lệnh; Nguyệt Lệnh là phủ giềng mối thống lĩnh toàn cục, luận thân vượng hay suy nhất định phải xét đủ ba tầng: Đắc Lệnh (được mùa sinh), Đắc Địa (thông căn địa chi) và Đắc Thế (có Can Chi trợ lực).',
    source: '《子平真詮》 · 《滴天髓 · 月令》 — Tử Bình Chân Thuyên & Tích Thiên Tủy',
  },
  pattern: {
    han: '八字用神專求月令，以日干配月令地支，而生克不同，格局分焉。',
    hv: 'Bát Tự Dụng Thần chuyên cầu Nguyệt Lệnh, dĩ Nhật Can phối Nguyệt Lệnh địa chi, nhi sinh khắc bất đồng, Cách Cục phân yên.',
    vi: 'Phép định Cách Cục lấy Nhật Can phối với địa chi Nguyệt Lệnh (và tàng can thấu xuất); do quan hệ sinh khắc khác nhau mà phân định thành các Cách Cục chính phụ.',
    source: '《子平真詮 · 論格局》 — Tử Bình Chân Thuyên (Chương Luận Cách Cục)',
  },
  combos: {
    han: '傷官配印，貴不可言；殺印相生，功名顯達；食神制殺，英雄獨壓萬人。',
    hv: 'Thương Quan phối Ấn, quý bất khả ngôn; Sát Ấn tương sinh, công danh hiển đạt; Thực Thần chế Sát, anh hùng độc áp vạn nhân.',
    vi: 'Thương Quan được Ấn tinh chế hóa thì quý hiển khôn tả; Thất Sát sinh Ấn tinh hộ thân thì công danh rạng rỡ; Thực Thần chế phục được Thất Sát thì khí phách anh hùng vượt trội muôn người.',
    source: '《三命通會》 · 《子平真詮》 — Tam Mệnh Thông Hội & Tử Bình Chân Thuyên',
  },
  synthesis: {
    han: '命貴中和，偏枯終於有損；理求平正，奇異不足為憑。',
    hv: 'Mệnh quý trung hòa, thiên khô chung ư hữu tổn; lý cầu bình chính, kỳ dị bất túc vi bằng.',
    vi: 'Mệnh quý nhất ở sự cân bằng trung hòa, thiên lệch khô khốc rốt cuộc đều sinh tổn hại; đạo lý luận mệnh cầu ở sự ngay thẳng chính đáng, những điều kỳ dị đơn lẻ không đủ làm căn cứ.',
    source: '《滴天髓 · 通論》 — Tích Thiên Tủy · Thông Luận',
  },
};

// ---------------------------------------------------------------------------
// 5. BỘ DỰNG THẺ TRÍCH DẪN 3 TẦNG (XSS-SAFE HTML & DOM)
// ---------------------------------------------------------------------------

/**
 * Dựng khung Trích Dẫn Cổ Pháp 3 Tầng (.cite-tri):
 *   1. Nguyên văn (Hán cổ)
 *   2. Phiên âm Hán-Việt (tự sinh từ hanviet-dict nếu không truyền sẵn)
 *   3. Dịch nghĩa tiếng Việt đầy đủ
 * @param {object} opts
 * @param {string} opts.han - Nguyên văn Hán cổ
 * @param {string} [opts.hv] - Phiên âm Hán-Việt (nếu trống tự chuyển từ han)
 * @param {string} [opts.vi] - Dịch nghĩa tiếng Việt đầy đủ
 * @param {string} [opts.source] - Xuất xứ cổ thư
 * @param {string} [opts.badge] - Nhãn ngắn góc trên (vd: "Tích Thiên Tủy", "Quẻ Từ Chu Dịch")
 * @param {boolean} [opts.compact] - Thu gọn mặc định (cho thẻ nhỏ)
 */
export function renderCitationBox({ han, hv, vi, source, badge, compact = false } = {}) {
  const cleanHan = String(han || '').trim();
  const cleanHv = String(hv || (cleanHan ? toHanViet(cleanHan) : '')).trim();
  const cleanVi = String(vi || '').trim();
  const cleanSrc = String(source || '').trim();
  if (!cleanHan && !cleanVi) return '';

  return `<figure class="cite-tri${compact ? ' cite-tri-compact' : ''}">
    <div class="cite-top">
      ${badge ? `<div class="cite-badge">${_esc(badge)}</div>` : '<span class="cite-badge cite-badge-ghost">Cổ pháp 3 tầng</span>'}
      <div class="cite-actions">
        <button type="button" class="cite-act-btn" data-cite-copy="1" title="Sao chép đủ Nguyên văn · Phiên âm · Dịch nghĩa">📋 <span>Chép 3 tầng</span></button>
        <button type="button" class="cite-act-btn" data-cite-speak="1" aria-pressed="false" title="Đọc phiên âm và dịch nghĩa tiếng Việt">🔊 <span>Nghe</span></button>
      </div>
    </div>
    ${cleanHan ? `<div class="cite-row cite-row-han"><span class="cite-tag">Nguyên văn</span><blockquote class="cite-han zh">${_esc(cleanHan)}</blockquote></div>` : ''}
    ${cleanHv ? `<div class="cite-row cite-row-hv"><span class="cite-tag">Phiên âm</span><p class="cite-hv">${_esc(cleanHv)}</p></div>` : ''}
    ${cleanVi ? `<div class="cite-row cite-row-vi"><span class="cite-tag">Dịch nghĩa</span><p class="cite-vi">${_esc(cleanVi)}</p></div>` : ''}
    ${cleanSrc ? `<figcaption class="cite-src">— ${_esc(cleanSrc)}</figcaption>` : ''}
  </figure>`;
}

/**
 * Tra nhanh hoặc tự nâng cấp 1 câu trích dẫn (từ REMEDY_QUOTES, chenggu, sanshishu, heluo, guiguzi, qiuqian).
 * Nếu có bản dịch curated sẽ dùng bản curated đầy đủ; nếu không sẽ dùng existingVi + tự sinh Phiên âm Hán-Việt.
 */
export function resolveRemedyCitation(q) {
  if (!q) return null;
  const key = String(q.han || '').trim();
  if (REMEDY_CITATIONS[key]) return REMEDY_CITATIONS[key];
  return {
    han: key,
    hv: toHanViet(key),
    vi: String(q.vi || '').trim(),
    source: String(q.src || 'Cổ nhân').trim(),
  };
}

/**
 * Tự tạo bản dịch tường minh tiếng Việt cho câu quẻ từ / hào từ Chu Dịch ngắn khi engine chưa có dịch riêng.
 */
export function glossIchingLine(han) {
  const s = String(han || '').trim();
  if (!s) return '';
  const parts = [];
  if (/元亨利貞|元亨利贞/.test(s)) parts.push('Khởi đầu hanh thông, giữ đạo chính bền thì rất lợi (Nguyên Hanh Lợi Trinh)');
  else {
    if (/元吉/.test(s)) parts.push('Đại cát từ gốc (Nguyên cát)');
    else if (/大吉/.test(s)) parts.push('Đại cát');
    else if (/貞吉|贞吉/.test(s)) parts.push('Giữ chính đạo thì cát lành');
    else if (/吉/.test(s)) parts.push('Cát tường, thuận lợi');
    if (/元亨/.test(s)) parts.push('hanh thông lớn từ khởi đầu');
    else if (/小亨/.test(s)) parts.push('hanh thông nhỏ, tiến từng bước');
    else if (/亨/.test(s)) parts.push('hanh thông');
  }
  if (/利見大人|利见大人/.test(s)) parts.push('có lợi khi gặp bậc quý nhân hoặc người có đức lớn');
  if (/利涉大川/.test(s)) parts.push('thuận lợi vượt sông lớn, dám làm việc lớn');
  if (/不利涉大川/.test(s)) parts.push('không nên mạo hiểm vượt trở ngại lớn lúc này');
  if (/利有攸往/.test(s)) parts.push('có lợi cho việc tiến bước đi tới');
  if (/不利有攸往/.test(s)) parts.push('chưa lợi để tiến vội, nên thủ thường');
  if (/無咎|无咎/.test(s)) parts.push('không mắc lỗi lầm, bình an vô sự');
  if (/悔亡/.test(s)) parts.push('mọi hối tiếc lo âu đều tiêu tan');
  else if (/有悔/.test(s)) parts.push('dễ sinh hối tiếc nếu thiếu cẩn trọng');
  if (/貞厲|贞厉|厲|厉/.test(s)) parts.push('cảnh giác nguy cơ tiềm ẩn, cần thận trọng giữ mình');
  if (/吝/.test(s)) parts.push('còn chỗ chật hẹp tiếc nuối, tránh cố chấp');
  if (/凶/.test(s)) parts.push('có tượng hung hiểm, cần lùi bước phòng ngừa');
  if (/勿用/.test(s)) parts.push('tạm ẩn mình tích lực, chưa nên xuất hành hành động');
  if (/利貞|利贞/.test(s) && !/元亨利貞|元亨利贞/.test(s)) parts.push('lợi ở việc kiên định giữ chính đạo');
  if (!parts.length) {
    return `Tượng cổ Chu Dịch đọc là «${toHanViet(s)}» — khuyên thuận theo thời thế của quẻ hào, giữ trung chính và xét kỹ động tĩnh để hành sự.`;
  }
  const joined = parts.join('; ');
  return joined[0].toUpperCase() + joined.slice(1) + '.';
}

/**
 * Tạo node DOM thuần (XSS-safe) cho thư viện 1523 kinh (_renderLibEntry).
 */
export function createCitationNode({ han, hv, vi, source, badge } = {}) {
  const wrap = document.createElement('figure');
  wrap.className = 'cite-tri cite-tri-compact';
  const cleanHan = String(han || '').trim();
  const cleanHv = String(hv || (cleanHan ? toHanViet(cleanHan) : '')).trim();
  const cleanVi = String(vi || '').trim();
  const cleanSrc = String(source || '').trim();

  const top = document.createElement('div');
  top.className = 'cite-top';
  const b = document.createElement('div');
  b.className = badge ? 'cite-badge' : 'cite-badge cite-badge-ghost';
  b.textContent = badge || 'Cổ pháp 3 tầng';
  top.appendChild(b);
  const acts = document.createElement('div');
  acts.className = 'cite-actions';
  const cp = document.createElement('button');
  cp.type = 'button';
  cp.className = 'cite-act-btn';
  cp.setAttribute('data-cite-copy', '1');
  cp.title = 'Sao chép đủ Nguyên văn · Phiên âm · Dịch nghĩa';
  cp.innerHTML = '📋 <span>Chép 3 tầng</span>';
  const spk = document.createElement('button');
  spk.type = 'button';
  spk.className = 'cite-act-btn';
  spk.setAttribute('data-cite-speak', '1');
  spk.setAttribute('aria-pressed', 'false');
  spk.title = 'Đọc phiên âm và dịch nghĩa tiếng Việt';
  spk.innerHTML = '🔊 <span>Nghe</span>';
  acts.appendChild(cp);
  acts.appendChild(spk);
  top.appendChild(acts);
  wrap.appendChild(top);
  const addRow = (cls, tag, text, isZh) => {
    if (!text) return;
    const row = document.createElement('div');
    row.className = 'cite-row ' + cls;
    const sp = document.createElement('span');
    sp.className = 'cite-tag';
    sp.textContent = tag;
    const body = document.createElement(isZh ? 'blockquote' : 'p');
    body.className = isZh ? 'cite-han zh' : (cls === 'cite-row-hv' ? 'cite-hv' : 'cite-vi');
    body.textContent = text;
    row.appendChild(sp);
    row.appendChild(body);
    wrap.appendChild(row);
  };
  addRow('cite-row-han', 'Nguyên văn', cleanHan, true);
  addRow('cite-row-hv', 'Phiên âm', cleanHv, false);
  addRow('cite-row-vi', 'Dịch nghĩa', cleanVi, false);
  if (cleanSrc) {
    const cap = document.createElement('figcaption');
    cap.className = 'cite-src';
    cap.textContent = '— ' + cleanSrc;
    wrap.appendChild(cap);
  }
  return wrap;
}
