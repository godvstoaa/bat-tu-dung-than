// ============================================================================
//  THUẬT NGỮ CỔ HỌC & BỘ CHUẨN HOÁ 3 NGÔN NGỮ (vi · en · zh)
//  Dùng chung cho lớp hiển thị phần game — KHÔNG sửa mã nguồn src/engine/.
//  Bảo đảm chế độ `vi` tuyệt đối 0 ký tự Hán/Nhật/Thái/Tạng/Nga/lạc ngôn ngữ.
// ============================================================================

export const WX_T = {
  木: { vi: 'Mộc', en: 'Wood', zh: '木' },
  火: { vi: 'Hỏa', en: 'Fire', zh: '火' },
  土: { vi: 'Thổ', en: 'Earth', zh: '土' },
  金: { vi: 'Kim', en: 'Metal', zh: '金' },
  水: { vi: 'Thủy', en: 'Water', zh: '水' },
};

export const GAN_T = {
  甲: { vi: 'Giáp', en: 'Jia', zh: '甲' },
  乙: { vi: 'Ất', en: 'Yi', zh: '乙' },
  丙: { vi: 'Bính', en: 'Bing', zh: '丙' },
  丁: { vi: 'Đinh', en: 'Ding', zh: '丁' },
  戊: { vi: 'Mậu', en: 'Wu', zh: '戊' },
  己: { vi: 'Kỷ', en: 'Ji', zh: '己' },
  庚: { vi: 'Canh', en: 'Geng', zh: '庚' },
  辛: { vi: 'Tân', en: 'Xin', zh: '辛' },
  壬: { vi: 'Nhâm', en: 'Ren', zh: '壬' },
  癸: { vi: 'Quý', en: 'Gui', zh: '癸' },
};

export const ZHI_T = {
  子: { vi: 'Tý', en: 'Zi', zh: '子', con: { vi: 'Chuột', en: 'Rat', zh: '鼠' } },
  丑: { vi: 'Sửu', en: 'Chou', zh: '丑', con: { vi: 'Trâu', en: 'Ox', zh: '牛' } },
  寅: { vi: 'Dần', en: 'Yin', zh: '寅', con: { vi: 'Hổ', en: 'Tiger', zh: '虎' } },
  卯: { vi: 'Mão', en: 'Mao', zh: '卯', con: { vi: 'Mèo', en: 'Rabbit', zh: '兔' } },
  辰: { vi: 'Thìn', en: 'Chen', zh: '辰', con: { vi: 'Rồng', en: 'Dragon', zh: '龙' } },
  巳: { vi: 'Tỵ', en: 'Si', zh: '巳', con: { vi: 'Rắn', en: 'Snake', zh: '蛇' } },
  午: { vi: 'Ngọ', en: 'Wu', zh: '午', con: { vi: 'Ngựa', en: 'Horse', zh: '马' } },
  未: { vi: 'Mùi', en: 'Wei', zh: '未', con: { vi: 'Dê', en: 'Goat', zh: '羊' } },
  申: { vi: 'Thân', en: 'Shen', zh: '申', con: { vi: 'Khỉ', en: 'Monkey', zh: '猴' } },
  酉: { vi: 'Dậu', en: 'You', zh: '酉', con: { vi: 'Gà', en: 'Rooster', zh: '鸡' } },
  戌: { vi: 'Tuất', en: 'Xu', zh: '戌', con: { vi: 'Chó', en: 'Dog', zh: '狗' } },
  亥: { vi: 'Hợi', en: 'Hai', zh: '亥', con: { vi: 'Heo', en: 'Pig', zh: '猪' } },
};

export const TRI_T = {
  乾: { vi: 'Càn', en: 'Qian', zh: '乾' },
  兑: { vi: 'Đoài', en: 'Dui', zh: '兑' },
  兌: { vi: 'Đoài', en: 'Dui', zh: '兑' },
  离: { vi: 'Ly', en: 'Li', zh: '离' },
  離: { vi: 'Ly', en: 'Li', zh: '离' },
  震: { vi: 'Chấn', en: 'Zhen', zh: '震' },
  巽: { vi: 'Tốn', en: 'Xun', zh: '巽' },
  坎: { vi: 'Khảm', en: 'Kan', zh: '坎' },
  艮: { vi: 'Cấn', en: 'Gen', zh: '艮' },
  坤: { vi: 'Khôn', en: 'Kun', zh: '坤' },
};

export const SHAN_T = {
  ...GAN_T,
  ...ZHI_T,
  ...TRI_T,
};

export const JIEQI_T = {
  立春: { vi: 'Lập Xuân', en: 'Start of Spring', zh: '立春' },
  雨水: { vi: 'Vũ Thủy', en: 'Rain Water', zh: '雨水' },
  惊蛰: { vi: 'Kinh Trập', en: 'Awakening of Insects', zh: '惊蛰' },
  驚蟄: { vi: 'Kinh Trập', en: 'Awakening of Insects', zh: '惊蛰' },
  春分: { vi: 'Xuân Phân', en: 'Spring Equinox', zh: '春分' },
  清明: { vi: 'Thanh Minh', en: 'Pure Brightness', zh: '清明' },
  谷雨: { vi: 'Cốc Vũ', en: 'Grain Rain', zh: '谷雨' },
  穀雨: { vi: 'Cốc Vũ', en: 'Grain Rain', zh: '谷雨' },
  立夏: { vi: 'Lập Hạ', en: 'Start of Summer', zh: '立夏' },
  小满: { vi: 'Tiểu Mãn', en: 'Grain Buds', zh: '小满' },
  小滿: { vi: 'Tiểu Mãn', en: 'Grain Buds', zh: '小满' },
  芒种: { vi: 'Mang Chủng', en: 'Grain in Ear', zh: '芒种' },
  芒種: { vi: 'Mang Chủng', en: 'Grain in Ear', zh: '芒种' },
  夏至: { vi: 'Hạ Chí', en: 'Summer Solstice', zh: '夏至' },
  小暑: { vi: 'Tiểu Thử', en: 'Minor Heat', zh: '小暑' },
  大暑: { vi: 'Đại Thử', en: 'Major Heat', zh: '大暑' },
  立秋: { vi: 'Lập Thu', en: 'Start of Autumn', zh: '立秋' },
  处暑: { vi: 'Xử Thử', en: 'End of Heat', zh: '处暑' },
  處暑: { vi: 'Xử Thử', en: 'End of Heat', zh: '处暑' },
  白露: { vi: 'Bạch Lộ', en: 'White Dew', zh: '白露' },
  秋分: { vi: 'Thu Phân', en: 'Autumn Equinox', zh: '秋分' },
  寒露: { vi: 'Hàn Lộ', en: 'Cold Dew', zh: '寒露' },
  霜降: { vi: 'Sương Giáng', en: 'Frost Descent', zh: '霜降' },
  立冬: { vi: 'Lập Đông', en: 'Start of Winter', zh: '立冬' },
  小雪: { vi: 'Tiểu Tuyết', en: 'Minor Snow', zh: '小雪' },
  大雪: { vi: 'Đại Tuyết', en: 'Major Snow', zh: '大雪' },
  冬至: { vi: 'Đông Chí', en: 'Winter Solstice', zh: '冬至' },
  小寒: { vi: 'Tiểu Hàn', en: 'Minor Cold', zh: '小寒' },
  大寒: { vi: 'Đại Hàn', en: 'Major Cold', zh: '大寒' },
};

export const OFFICER_T = {
  建: { vi: 'Kiến', en: 'Establish', zh: '建' },
  除: { vi: 'Trừ', en: 'Remove', zh: '除' },
  满: { vi: 'Mãn', en: 'Full', zh: '满' },
  滿: { vi: 'Mãn', en: 'Full', zh: '满' },
  平: { vi: 'Bình', en: 'Balance', zh: '平' },
  定: { vi: 'Định', en: 'Stable', zh: '定' },
  执: { vi: 'Chấp', en: 'Initiate', zh: '执' },
  執: { vi: 'Chấp', en: 'Initiate', zh: '执' },
  破: { vi: 'Phá', en: 'Destruction', zh: '破' },
  危: { vi: 'Nguy', en: 'Danger', zh: '危' },
  成: { vi: 'Thành', en: 'Success', zh: '成' },
  收: { vi: 'Thu', en: 'Receive', zh: '收' },
  开: { vi: 'Khai', en: 'Open', zh: '开' },
  開: { vi: 'Khai', en: 'Open', zh: '开' },
  闭: { vi: 'Bế', en: 'Close', zh: '闭' },
  閉: { vi: 'Bế', en: 'Close', zh: '闭' },
};

export const GOD_T = {
  比肩: { vi: 'Tỷ Kiên', en: 'Friend', zh: '比肩' },
  劫财: { vi: 'Kiếp Tài', en: 'Rob Wealth', zh: '劫财' },
  劫財: { vi: 'Kiếp Tài', en: 'Rob Wealth', zh: '劫财' },
  食神: { vi: 'Thực Thần', en: 'Eating God', zh: '食神' },
  伤官: { vi: 'Thương Quan', en: 'Hurting Officer', zh: '伤官' },
  傷官: { vi: 'Thương Quan', en: 'Hurting Officer', zh: '伤官' },
  偏财: { vi: 'Thiên Tài', en: 'Indirect Wealth', zh: '偏财' },
  偏財: { vi: 'Thiên Tài', en: 'Indirect Wealth', zh: '偏财' },
  正财: { vi: 'Chính Tài', en: 'Direct Wealth', zh: '正财' },
  正財: { vi: 'Chính Tài', en: 'Direct Wealth', zh: '正财' },
  七杀: { vi: 'Thất Sát', en: 'Seven Killings', zh: '七杀' },
  七殺: { vi: 'Thất Sát', en: 'Seven Killings', zh: '七杀' },
  偏官: { vi: 'Thất Sát', en: 'Seven Killings', zh: '七杀' },
  正官: { vi: 'Chính Quan', en: 'Direct Officer', zh: '正官' },
  偏印: { vi: 'Thiên Ấn', en: 'Indirect Resource', zh: '偏印' },
  枭神: { vi: 'Kiêu Thần', en: 'Indirect Resource', zh: '偏印' },
  梟神: { vi: 'Kiêu Thần', en: 'Indirect Resource', zh: '偏印' },
  正印: { vi: 'Chính Ấn', en: 'Direct Resource', zh: '正印' },
};

export const PATTERN_T = {
  正官格: { vi: 'Chính Quan cách', en: 'Direct Officer Pattern', zh: '正官格' },
  七杀格: { vi: 'Thất Sát cách', en: 'Seven Killings Pattern', zh: '七杀格' },
  七殺格: { vi: 'Thất Sát cách', en: 'Seven Killings Pattern', zh: '七杀格' },
  正财格: { vi: 'Chính Tài cách', en: 'Direct Wealth Pattern', zh: '正财格' },
  正財格: { vi: 'Chính Tài cách', en: 'Direct Wealth Pattern', zh: '正财格' },
  偏财格: { vi: 'Thiên Tài cách', en: 'Indirect Wealth Pattern', zh: '偏财格' },
  偏財格: { vi: 'Thiên Tài cách', en: 'Indirect Wealth Pattern', zh: '偏财格' },
  食神格: { vi: 'Thực Thần cách', en: 'Eating God Pattern', zh: '食神格' },
  伤官格: { vi: 'Thương Quan cách', en: 'Hurting Officer Pattern', zh: '伤官格' },
  傷官格: { vi: 'Thương Quan cách', en: 'Hurting Officer Pattern', zh: '伤官格' },
  正印格: { vi: 'Chính Ấn cách', en: 'Direct Resource Pattern', zh: '正印格' },
  偏印格: { vi: 'Thiên Ấn cách', en: 'Indirect Resource Pattern', zh: '偏印格' },
  羊刃格: { vi: 'Dương Nhận cách', en: 'Yang Blade Pattern', zh: '羊刃格' },
  建禄格: { vi: 'Kiến Lộc cách', en: 'Establish Prosperity Pattern', zh: '建禄格' },
  建祿格: { vi: 'Kiến Lộc cách', en: 'Establish Prosperity Pattern', zh: '建禄格' },
  从财格: { vi: 'Tòng Tài cách', en: 'Follow Wealth Pattern', zh: '从财格' },
  從財格: { vi: 'Tòng Tài cách', en: 'Follow Wealth Pattern', zh: '从财格' },
  从杀格: { vi: 'Tòng Sát cách', en: 'Follow Killings Pattern', zh: '从杀格' },
  從殺格: { vi: 'Tòng Sát cách', en: 'Follow Killings Pattern', zh: '从杀格' },
  从儿格: { vi: 'Tòng Nhi cách', en: 'Follow Output Pattern', zh: '从儿格' },
  從兒格: { vi: 'Tòng Nhi cách', en: 'Follow Output Pattern', zh: '从儿格' },
  专旺格: { vi: 'Chuyên Vượng cách', en: 'Dominant Element Pattern', zh: '专旺格' },
  專旺格: { vi: 'Chuyên Vượng cách', en: 'Dominant Element Pattern', zh: '专旺格' },
  从强格: { vi: 'Tòng Cường cách', en: 'Follow Strength Pattern', zh: '从强格' },
  從強格: { vi: 'Tòng Cường cách', en: 'Follow Strength Pattern', zh: '从强格' },
  化气格: { vi: 'Hoá Khí cách', en: 'Transformed Qi Pattern', zh: '化气格' },
  化氣格: { vi: 'Hoá Khí cách', en: 'Transformed Qi Pattern', zh: '化气格' },
  曲直格: { vi: 'Khúc Trực cách', en: 'Bent & Straight Wood Pattern', zh: '曲直格' },
  从旺格: { vi: 'Tòng Vượng cách', en: 'Follow Vitality Pattern', zh: '从旺格' },
  從旺格: { vi: 'Tòng Vượng cách', en: 'Follow Vitality Pattern', zh: '从旺格' },
  从格: { vi: 'Tòng cách', en: 'Follow Pattern', zh: '从格' },
  从势格: { vi: 'Tòng Thế cách', en: 'Follow Momentum Pattern', zh: '从势格' },
  杂气格: { vi: 'Tạp Khí cách', en: 'Mixed Qi Pattern', zh: '杂气格' },
};

export const HEX_T = {
  乾: { vi: 'Thuần Càn', en: 'Qian — The Creative', zh: '乾' },
  坤: { vi: 'Thuần Khôn', en: 'Kun — The Receptive', zh: '坤' },
  屯: { vi: 'Thủy Lôi Truân', en: 'Zhun — Difficulty at the Beginning', zh: '屯' },
  蒙: { vi: 'Sơn Thủy Mông', en: 'Meng — Youthful Folly', zh: '蒙' },
  需: { vi: 'Thủy Thiên Nhu', en: 'Xu — Waiting', zh: '需' },
  讼: { vi: 'Thiên Thủy Tụng', en: 'Song — Conflict', zh: '讼' },
  訟: { vi: 'Thiên Thủy Tụng', en: 'Song — Conflict', zh: '讼' },
  师: { vi: 'Địa Thủy Sư', en: 'Shi — The Army', zh: '师' },
  師: { vi: 'Địa Thủy Sư', en: 'Shi — The Army', zh: '师' },
  比: { vi: 'Thủy Địa Tỷ', en: 'Bi — Holding Together', zh: '比' },
  小畜: { vi: 'Phong Thiên Tiểu Súc', en: 'Xiao Xu — Small Taming', zh: '小畜' },
  履: { vi: 'Thiên Trạch Lý', en: 'Lv — Treading', zh: '履' },
  泰: { vi: 'Địa Thiên Thái', en: 'Tai — Peace', zh: '泰' },
  否: { vi: 'Thiên Địa Bĩ', en: 'Pi — Standstill', zh: '否' },
  同人: { vi: 'Thiên Hỏa Đồng Nhân', en: 'Tong Ren — Fellowship', zh: '同人' },
  大有: { vi: 'Hỏa Thiên Đại Hữu', en: 'Da You — Great Possession', zh: '大有' },
  谦: { vi: 'Địa Sơn Khiêm', en: 'Qian — Modesty', zh: '谦' },
  謙: { vi: 'Địa Sơn Khiêm', en: 'Qian — Modesty', zh: '谦' },
  豫: { vi: 'Lôi Địa Dự', en: 'Yu — Enthusiasm', zh: '豫' },
  随: { vi: 'Trạch Lôi Tùy', en: 'Sui — Following', zh: '随' },
  隨: { vi: 'Trạch Lôi Tùy', en: 'Sui — Following', zh: '随' },
  蛊: { vi: 'Sơn Phong Cổ', en: 'Gu — Work on the Decayed', zh: '蛊' },
  蠱: { vi: 'Sơn Phong Cổ', en: 'Gu — Work on the Decayed', zh: '蛊' },
  临: { vi: 'Địa Trạch Lâm', en: 'Lin — Approach', zh: '临' },
  臨: { vi: 'Địa Trạch Lâm', en: 'Lin — Approach', zh: '临' },
  观: { vi: 'Phong Địa Quán', en: 'Guan — Contemplation', zh: '观' },
  觀: { vi: 'Phong Địa Quán', en: 'Guan — Contemplation', zh: '观' },
  噬嗑: { vi: 'Hỏa Lôi Thệ Hạp', en: 'Shi He — Biting Through', zh: '噬嗑' },
  贲: { vi: 'Sơn Hỏa Bí', en: 'Bi — Grace', zh: '贲' },
  賁: { vi: 'Sơn Hỏa Bí', en: 'Bi — Grace', zh: '贲' },
  剥: { vi: 'Sơn Địa Bác', en: 'Bo — Splitting Apart', zh: '剥' },
  剝: { vi: 'Sơn Địa Bác', en: 'Bo — Splitting Apart', zh: '剥' },
  复: { vi: 'Địa Lôi Phục', en: 'Fu — Return', zh: '复' },
  復: { vi: 'Địa Lôi Phục', en: 'Fu — Return', zh: '复' },
  无妄: { vi: 'Thiên Lôi Vô Vọng', en: 'Wu Wang — Innocence', zh: '无妄' },
  無妄: { vi: 'Thiên Lôi Vô Vọng', en: 'Wu Wang — Innocence', zh: '无妄' },
  大畜: { vi: 'Sơn Thiên Đại Súc', en: 'Da Xu — Great Taming', zh: '大畜' },
  颐: { vi: 'Sơn Lôi Di', en: 'Yi — Nourishment', zh: '颐' },
  頤: { vi: 'Sơn Lôi Di', en: 'Yi — Nourishment', zh: '颐' },
  大过: { vi: 'Trạch Phong Đại Quá', en: 'Da Guo — Great Excess', zh: '大过' },
  大過: { vi: 'Trạch Phong Đại Quá', en: 'Da Guo — Great Excess', zh: '大过' },
  坎: { vi: 'Thuần Khảm', en: 'Kan — The Abysmal', zh: '坎' },
  离: { vi: 'Thuần Ly', en: 'Li — The Clinging', zh: '离' },
  離: { vi: 'Thuần Ly', en: 'Li — The Clinging', zh: '离' },
  咸: { vi: 'Trạch Sơn Hàm', en: 'Xian — Influence', zh: '咸' },
  恒: { vi: 'Lôi Phong Hằng', en: 'Heng — Duration', zh: '恒' },
  恆: { vi: 'Lôi Phong Hằng', en: 'Heng — Duration', zh: '恒' },
  遁: { vi: 'Thiên Sơn Độn', en: 'Dun — Retreat', zh: '遁' },
  遯: { vi: 'Thiên Sơn Độn', en: 'Dun — Retreat', zh: '遁' },
  大壮: { vi: 'Lôi Thiên Đại Tráng', en: 'Da Zhuang — Great Power', zh: '大壮' },
  大壯: { vi: 'Lôi Thiên Đại Tráng', en: 'Da Zhuang — Great Power', zh: '大壮' },
  晋: { vi: 'Hỏa Địa Tấn', en: 'Jin — Progress', zh: '晋' },
  晉: { vi: 'Hỏa Địa Tấn', en: 'Jin — Progress', zh: '晋' },
  明夷: { vi: 'Địa Hỏa Minh Di', en: 'Ming Yi — Darkening of the Light', zh: '明夷' },
  家人: { vi: 'Phong Hỏa Gia Nhân', en: 'Jia Ren — The Family', zh: '家人' },
  睽: { vi: 'Hỏa Trạch Khuê', en: 'Kui — Opposition', zh: '睽' },
  蹇: { vi: 'Thủy Sơn Kiển', en: 'Jian — Obstruction', zh: '蹇' },
  解: { vi: 'Lôi Thủy Giải', en: 'Xie — Deliverance', zh: '解' },
  损: { vi: 'Sơn Trạch Tổn', en: 'Sun — Decrease', zh: '损' },
  損: { vi: 'Sơn Trạch Tổn', en: 'Sun — Decrease', zh: '损' },
  益: { vi: 'Phong Lôi Ích', en: 'Yi — Increase', zh: '益' },
  夬: { vi: 'Trạch Thiên Quải', en: 'Guai — Breakthrough', zh: '夬' },
  姤: { vi: 'Thiên Phong Cấu', en: 'Gou — Coming to Meet', zh: '姤' },
  萃: { vi: 'Trạch Địa Tụy', en: 'Cui — Gathering Together', zh: '萃' },
  升: { vi: 'Địa Phong Thăng', en: 'Sheng — Pushing Upward', zh: '升' },
  困: { vi: 'Trạch Thủy Khốn', en: 'Kun — Oppression', zh: '困' },
  井: { vi: 'Thủy Phong Tỉnh', en: 'Jing — The Well', zh: '井' },
  革: { vi: 'Trạch Hỏa Cách', en: 'Ge — Revolution', zh: '革' },
  鼎: { vi: 'Hỏa Phong Đỉnh', en: 'Ding — The Cauldron', zh: '鼎' },
  震: { vi: 'Thuần Chấn', en: 'Zhen — The Arousing', zh: '震' },
  艮: { vi: 'Thuần Cấn', en: 'Gen — Keeping Still', zh: '艮' },
  渐: { vi: 'Phong Sơn Tiệm', en: 'Jian — Gradual Development', zh: '渐' },
  漸: { vi: 'Phong Sơn Tiệm', en: 'Jian — Gradual Development', zh: '渐' },
  归妹: { vi: 'Lôi Trạch Quy Muội', en: 'Gui Mei — The Marrying Maiden', zh: '归妹' },
  歸妹: { vi: 'Lôi Trạch Quy Muội', en: 'Gui Mei — The Marrying Maiden', zh: '归妹' },
  丰: { vi: 'Lôi Hỏa Phong', en: 'Feng — Abundance', zh: '丰' },
  豐: { vi: 'Lôi Hỏa Phong', en: 'Feng — Abundance', zh: '丰' },
  旅: { vi: 'Hỏa Sơn Lữ', en: 'Lv — The Wanderer', zh: '旅' },
  巽: { vi: 'Thuần Tốn', en: 'Xun — The Gentle', zh: '巽' },
  兑: { vi: 'Thuần Đoài', en: 'Dui — The Joyous', zh: '兑' },
  兌: { vi: 'Thuần Đoài', en: 'Dui — The Joyous', zh: '兑' },
  涣: { vi: 'Phong Thủy Hoán', en: 'Huan — Dispersion', zh: '涣' },
  渙: { vi: 'Phong Thủy Hoán', en: 'Huan — Dispersion', zh: '涣' },
  节: { vi: 'Thủy Trạch Tiết', en: 'Jie — Limitation', zh: '节' },
  節: { vi: 'Thủy Trạch Tiết', en: 'Jie — Limitation', zh: '节' },
  中孚: { vi: 'Phong Trạch Trung Phu', en: 'Zhong Fu — Inner Truth', zh: '中孚' },
  小过: { vi: 'Lôi Sơn Tiểu Quá', en: 'Xiao Guo — Small Excess', zh: '小过' },
  小過: { vi: 'Lôi Sơn Tiểu Quá', en: 'Xiao Guo — Small Excess', zh: '小过' },
  既济: { vi: 'Thủy Hỏa Ký Tế', en: 'Ji Ji — After Completion', zh: '既济' },
  既濟: { vi: 'Thủy Hỏa Ký Tế', en: 'Ji Ji — After Completion', zh: '既济' },
  未济: { vi: 'Hỏa Thủy Vị Tế', en: 'Wei Ji — Before Completion', zh: '未济' },
  未濟: { vi: 'Hỏa Thủy Vị Tế', en: 'Wei Ji — Before Completion', zh: '未济' },
};

export const LIUQIN_T = {
  父母: { vi: 'Phụ Mẫu', en: 'Parents', zh: '父母' },
  兄弟: { vi: 'Huynh Đệ', en: 'Siblings', zh: '兄弟' },
  子孙: { vi: 'Tử Tôn', en: 'Offspring', zh: '子孙' },
  子孫: { vi: 'Tử Tôn', en: 'Offspring', zh: '子孙' },
  妻财: { vi: 'Thê Tài', en: 'Wealth', zh: '妻财' },
  妻財: { vi: 'Thê Tài', en: 'Wealth', zh: '妻财' },
  官鬼: { vi: 'Quan Quỷ', en: 'Officer', zh: '官鬼' },
};

export const XLR_T = {
  大安: { vi: 'Đại An', en: 'Great Peace', zh: '大安' },
  留连: { vi: 'Lưu Liên', en: 'Lingering Delay', zh: '留连' },
  留連: { vi: 'Lưu Liên', en: 'Lingering Delay', zh: '留连' },
  速喜: { vi: 'Tốc Hỷ', en: 'Swift Joy', zh: '速喜' },
  赤口: { vi: 'Xích Khẩu', en: 'Red Mouth', zh: '赤口' },
  小吉: { vi: 'Tiểu Cát', en: 'Small Fortune', zh: '小吉' },
  空亡: { vi: 'Không Vong', en: 'Void', zh: '空亡' },
};

export const JKJ_T = {
  地分: { vi: 'Địa Phần', en: 'Earth Position', zh: '地分' },
  月将: { vi: 'Nguyệt Tướng', en: 'Month General', zh: '月将' },
  月將: { vi: 'Nguyệt Tướng', en: 'Month General', zh: '月将' },
  贵神: { vi: 'Quý Thần', en: 'Noble Spirit', zh: '贵神' },
  貴神: { vi: 'Quý Thần', en: 'Noble Spirit', zh: '贵神' },
  人元: { vi: 'Nhân Nguyên', en: 'Human Origin', zh: '人元' },
  贵人: { vi: 'Quý Nhân', en: 'Nobleman', zh: '贵人' },
  腾蛇: { vi: 'Đằng Xà', en: 'Soaring Snake', zh: '腾蛇' },
  朱雀: { vi: 'Chu Tước', en: 'Vermilion Bird', zh: '朱雀' },
  六合: { vi: 'Lục Hợp', en: 'Six Harmonies', zh: '六合' },
  勾陈: { vi: 'Câu Trần', en: 'Hook Chen', zh: '勾陈' },
  青龙: { vi: 'Thanh Long', en: 'Azure Dragon', zh: '青龙' },
  天空: { vi: 'Thiên Không', en: 'Heavenly Void', zh: '天空' },
  白虎: { vi: 'Bạch Hổ', en: 'White Tiger', zh: '白虎' },
  太常: { vi: 'Thái Thường', en: 'Grand Constant', zh: '太常' },
  玄武: { vi: 'Huyền Vũ', en: 'Black Tortoise', zh: '玄武' },
  太阴: { vi: 'Thái Âm', en: 'Great Yin', zh: '太阴' },
  天后: { vi: 'Thiên Hậu', en: 'Heavenly Empress', zh: '天后' },
  登明: { vi: 'Đăng Minh', en: 'Dengming', zh: '登明' },
  河魁: { vi: 'Hà Khôi', en: 'Hekui', zh: '河魁' },
  从魁: { vi: 'Tòng Khôi', en: 'Congkui', zh: '从魁' },
  传送: { vi: 'Truyền Tống', en: 'Chuansong', zh: '传送' },
  小吉: { vi: 'Tiểu Cát', en: 'Xiaoji', zh: '小吉' },
  胜光: { vi: 'Thắng Quang', en: 'Shengguang', zh: '胜光' },
  太乙: { vi: 'Thái Ất', en: 'Taiyi', zh: '太乙' },
  天罡: { vi: 'Thiên Cương', en: 'Tiangang', zh: '天罡' },
  太冲: { vi: 'Thái Xung', en: 'Taichong', zh: '太冲' },
  功曹: { vi: 'Công Tào', en: 'Gongcao', zh: '功曹' },
  大吉: { vi: 'Đại Cát', en: 'Great Fortune', zh: '大吉' },
  神后: { vi: 'Thần Hậu', en: 'Shenhou', zh: '神后' },
};

export const ZIWEI_T = {
  紫微: { vi: 'Tử Vi', en: 'Emperor Star', zh: '紫微' },
  天机: { vi: 'Thiên Cơ', en: 'Celestial Secret', zh: '天机' },
  太阳: { vi: 'Thái Dương', en: 'Sun Star', zh: '太阳' },
  武曲: { vi: 'Vũ Khúc', en: 'Finance Star', zh: '武曲' },
  天同: { vi: 'Thiên Đồng', en: 'Fortune Star', zh: '天同' },
  廉贞: { vi: 'Liêm Trinh', en: 'Chastity Star', zh: '廉贞' },
  天府: { vi: 'Thiên Phủ', en: 'Treasury Star', zh: '天府' },
  太阴: { vi: 'Thái Âm', en: 'Moon Star', zh: '太阴' },
  贪狼: { vi: 'Tham Lang', en: 'Greedy Wolf', zh: '贪狼' },
  巨门: { vi: 'Cự Môn', en: 'Giant Gate', zh: '巨门' },
  天相: { vi: 'Thiên Tướng', en: 'Minister Star', zh: '天相' },
  天梁: { vi: 'Thiên Lương', en: 'Blessing Star', zh: '天梁' },
  七杀: { vi: 'Thất Sát', en: 'Seven Killings', zh: '七杀' },
  破军: { vi: 'Phá Quân', en: 'Army Breaker', zh: '破军' },
  化禄: { vi: 'Hóa Lộc', en: 'Prosperity Transform', zh: '化禄' },
  化权: { vi: 'Hóa Quyền', en: 'Authority Transform', zh: '化权' },
  化科: { vi: 'Hóa Khoa', en: 'Fame Transform', zh: '化科' },
  化忌: { vi: 'Hóa Kỵ', en: 'Obstacle Transform', zh: '化忌' },
};

export const TONE_T = {
  上上签: { vi: 'Thượng Thượng', en: 'Supreme Auspicious', zh: '上上签' },
  上签: { vi: 'Thượng Cát', en: 'Upper Auspicious', zh: '上签' },
  上吉: { vi: 'Thượng Cát', en: 'Upper Auspicious', zh: '上吉' },
  中吉: { vi: 'Trung Cát', en: 'Moderate Fortune', zh: '中吉' },
  中平: { vi: 'Trung Bình', en: 'Neutral', zh: '中平' },
  中签: { vi: 'Trung Bình', en: 'Neutral', zh: '中签' },
  下签: { vi: 'Hạ Bình', en: 'Cautious', zh: '下签' },
  下下签: { vi: 'Hạ Hạ', en: 'Strongly Cautious', zh: '下下签' },
  大吉: { vi: 'Đại Cát', en: 'Great Fortune', zh: '大吉' },
  大凶: { vi: 'Đại Hung', en: 'Great Caution', zh: '大凶' },
  体生用: { vi: 'Thể sinh Dụng', en: 'Self feeds Matter', zh: '体生用' },
  用生体: { vi: 'Dụng sinh Thể', en: 'Matter feeds Self', zh: '用生体' },
  体克用: { vi: 'Thể khắc Dụng', en: 'Self overcomes Matter', zh: '体克用' },
  用克体: { vi: 'Dụng khắc Thể', en: 'Matter overcomes Self', zh: '用克体' },
  比和: { vi: 'Tỷ Hòa', en: 'Harmonious Match', zh: '比和' },
  太岁: { vi: 'Thái Tuế', en: 'Grand Duke', zh: '太岁' },
  太歲: { vi: 'Thái Tuế', en: 'Grand Duke', zh: '太岁' },
  大将军: { vi: 'Đại Tướng Quân', en: 'Grand General', zh: '大将军' },
  大將軍: { vi: 'Đại Tướng Quân', en: 'Grand General', zh: '大将军' },
  中和: { vi: 'Trung hòa', en: 'Balanced', zh: '中和' },
  寒: { vi: 'Hàn', en: 'Cold', zh: '寒' },
  暖: { vi: 'Noãn', en: 'Warm', zh: '暖' },
  燥: { vi: 'Táo', en: 'Dry', zh: '燥' },
  湿: { vi: 'Thấp', en: 'Damp', zh: '湿' },
  吉: { vi: 'Cát', en: 'Auspicious', zh: '吉' },
  凶: { vi: 'Hung', en: 'Inauspicious', zh: '凶' },
  平: { vi: 'Bình', en: 'Balanced', zh: '平' },
};

export const DIR_T = {
  Bắc: { vi: 'Bắc', en: 'North', zh: '北' },
  'Đông Bắc': { vi: 'Đông Bắc', en: 'Northeast', zh: '东北' },
  Đông: { vi: 'Đông', en: 'East', zh: '东' },
  'Đông Nam': { vi: 'Đông Nam', en: 'Southeast', zh: '东南' },
  Nam: { vi: 'Nam', en: 'South', zh: '南' },
  'Tây Nam': { vi: 'Tây Nam', en: 'Southwest', zh: '西南' },
  Tây: { vi: 'Tây', en: 'West', zh: '西' },
  'Tây Bắc': { vi: 'Tây Bắc', en: 'Northwest', zh: '西北' },
  'Trung tâm': { vi: 'Trung tâm', en: 'Center', zh: '中宫' },
};

// 60 vị Trị Niên Thái Tuế Đại Tướng Quân (Việt · Anh · Trung)
export const TAISUI_NAME_T = {
  金辨: { vi: 'Kim Biện', en: 'Jin Bian', zh: '金辨' },
  陈材: { vi: 'Trần Tài', en: 'Chen Cai', zh: '陈材' },
  耿章: { vi: 'Cảnh Chương', en: 'Geng Zhang', zh: '耿章' },
  沈兴: { vi: 'Thẩm Hưng', en: 'Shen Xing', zh: '沈兴' },
  赵达: { vi: 'Triệu Đạt', en: 'Zhao Da', zh: '赵达' },
  郭灿: { vi: 'Quách Xán', en: 'Guo Can', zh: '郭灿' },
  王清: { vi: 'Vương Thanh', en: 'Wang Qing', zh: '王清' },
  李素: { vi: 'Lý Tố', en: 'Li Su', zh: '李素' },
  刘旺: { vi: 'Lưu Vượng', en: 'Liu Wang', zh: '刘旺' },
  康志: { vi: 'Khang Chí', en: 'Kang Zhi', zh: '康志' },
  訾广: { vi: 'Tử Quảng', en: 'Zi Guang', zh: '訾广' },
  任保: { vi: 'Nhậm Bảo', en: 'Ren Bao', zh: '任保' },
  郭嘉: { vi: 'Quách Gia', en: 'Guo Jia', zh: '郭嘉' },
  汪文: { vi: 'Uông Văn', en: 'Wang Wen', zh: '汪文' },
  曾光: { vi: 'Tăng Quang', en: 'Zeng Guang', zh: '曾光' },
  方仲: { vi: 'Phương Trọng', en: 'Fang Zhong', zh: '方仲' },
  董德: { vi: 'Đổng Đức', en: 'Dong De', zh: '董德' },
  郑但: { vi: 'Trịnh Đán', en: 'Zheng Dan', zh: '郑但' },
  陆明: { vi: 'Lục Minh', en: 'Lu Ming', zh: '陆明' },
  魏仁: { vi: 'Ngụy Nhân', en: 'Wei Ren', zh: '魏仁' },
  方杰: { vi: 'Phương Kiệt', en: 'Fang Jie', zh: '方杰' },
  蒋崇: { vi: 'Tưởng Sùng', en: 'Jiang Chong', zh: '蒋崇' },
  白敏: { vi: 'Bạch Mẫn', en: 'Bai Min', zh: '白敏' },
  封济: { vi: 'Phong Tế', en: 'Feng Ji', zh: '封济' },
  邹镗: { vi: 'Trâu Thang', en: 'Zou Tang', zh: '邹镗' },
  傅佑: { vi: 'Phó Hữu', en: 'Fu You', zh: '傅佑' },
  邬桓: { vi: 'Ổ Hoàn', en: 'Wu Huan', zh: '邬桓' },
  范宁: { vi: 'Phạm Ninh', en: 'Fan Ning', zh: '范宁' },
  彭泰: { vi: 'Bành Thái', en: 'Peng Tai', zh: '彭泰' },
  徐华: { vi: 'Từ Hoa', en: 'Xu Hua', zh: '徐华' },
  章词: { vi: 'Chương Từ', en: 'Zhang Ci', zh: '章词' },
  杨贤: { vi: 'Dương Hiền', en: 'Yang Xian', zh: '杨贤' },
  管仲: { vi: 'Quản Trọng', en: 'Guan Zhong', zh: '管仲' },
  唐查: { vi: 'Đường Tra', en: 'Tang Cha', zh: '唐查' },
  姜武: { vi: 'Khương Vũ', en: 'Jiang Wu', zh: '姜武' },
  卢秘: { vi: 'Lư Bí', en: 'Lu Bi', zh: '卢秘' },
  虞起: { vi: 'Ngu Khởi', en: 'Yu Qi', zh: '虞起' },
  杨信: { vi: 'Dương Tín', en: 'Yang Xin', zh: '杨信' },
  贺谔: { vi: 'Hạ Ngạc', en: 'He E', zh: '贺谔' },
  皮时: { vi: 'Bì Thời', en: 'Pi Shi', zh: '皮时' },
  李诚: { vi: 'Lý Thành', en: 'Li Cheng', zh: '李诚' },
  吴遂: { vi: 'Ngô Toại', en: 'Wu Sui', zh: '吴遂' },
  文哲: { vi: 'Văn Triết', en: 'Wen Zhe', zh: '文哲' },
  缪丙: { vi: 'Mâu Bính', en: 'Miao Bing', zh: '缪丙' },
  徐浩: { vi: 'Từ Hạo', en: 'Xu Hao', zh: '徐浩' },
  程宝: { vi: 'Trình Bảo', en: 'Cheng Bao', zh: '程宝' },
  倪秘: { vi: 'Nghê Bí', en: 'Ni Bi', zh: '倪秘' },
  叶坚: { vi: 'Diệp Kiên', en: 'Ye Jian', zh: '叶坚' },
  丘德: { vi: 'Khâu Đức', en: 'Qiu De', zh: '丘德' },
  朱得: { vi: 'Chu Đắc', en: 'Zhu De', zh: '朱得' },
  张朝: { vi: 'Trương Triều', en: 'Zhang Chao', zh: '张朝' },
  万清: { vi: 'Vạn Thanh', en: 'Wan Qing', zh: '万清' },
  辛亚: { vi: 'Tân Á', en: 'Xin Ya', zh: '辛亚' },
  易彦: { vi: 'Dịch Ngạn', en: 'Yi Yan', zh: '易彦' },
  姚达: { vi: 'Diêu Đạt', en: 'Yao Da', zh: '姚达' },
  傅党: { vi: 'Phó Đảng', en: 'Fu Dang', zh: '傅党' },
  毛梓: { vi: 'Mao Tử', en: 'Mao Zi', zh: '毛梓' },
  石政: { vi: 'Thạch Chính', en: 'Shi Zheng', zh: '石政' },
  洪充: { vi: 'Hồng Sung', en: 'Hong Chong', zh: '洪充' },
  卢程: { vi: 'Lư Trình', en: 'Lu Cheng', zh: '卢程' },
};

export function fmtTaiSuiName(raw, lang = 'vi') {
  const s = String(raw || '').trim();
  if (!s) return '';
  // Bắt tên 2 chữ Hán hoặc tên Việt kể cả khi gắn kèm "大将军" / "Đại Tướng Quân"
  const hasGen = /大将军|大將軍|Đại Tướng Quân|Grand General|General/i.test(s);
  for (const [k, v] of Object.entries(TAISUI_NAME_T)) {
    if (s.includes(k) || s.includes(v.vi) || s.includes(v.en)) {
      if (lang === 'zh') return hasGen ? `${v.zh}大将军` : v.zh;
      if (lang === 'en') return hasGen ? `General ${v.en}` : v.en;
      return hasGen ? `Đại Tướng Quân ${v.vi}` : v.vi;
    }
  }
  return lang === 'zh' ? s : (lang === 'en' ? replaceClassicalTerms(s, 'en') : cleanVi(s));
}

// Toàn bộ hoạt động Nên/Kỵ của thư viện lunar-javascript (Thông Thắng)
export const ALMANAC_T = {
  嫁娶: { vi: 'cưới hỏi', en: 'wedding', zh: '嫁娶' },
  订盟: { vi: 'đính ước', en: 'engagement', zh: '订盟' },
  纳采: { vi: 'dạm ngõ', en: 'betrothal', zh: '纳采' },
  问名: { vi: 'hỏi tên tuổi', en: 'name inquiry', zh: '问名' },
  纳征: { vi: 'nạp lễ', en: 'betrothal gifts', zh: '纳征' },
  纳婿: { vi: 'gửi rể', en: 'accepting son-in-law', zh: '纳婿' },
  归宁: { vi: 'về thăm nhà mẹ', en: 'visiting parents', zh: '归宁' },
  祭祀: { vi: 'tế lễ', en: 'ancestral rites', zh: '祭祀' },
  祈福: { vi: 'cầu phúc', en: 'praying for blessings', zh: '祈福' },
  求嗣: { vi: 'cầu con', en: 'praying for children', zh: '求嗣' },
  开光: { vi: 'khai quang', en: 'consecration', zh: '开光' },
  塑绘: { vi: 'tạc tượng vẽ tranh', en: 'sculpting & painting', zh: '塑绘' },
  斋醮: { vi: 'lập đàn trai tiếu', en: 'ritual offering', zh: '斋醮' },
  酬神: { vi: 'tạ lễ', en: 'thanksgiving rites', zh: '酬神' },
  出行: { vi: 'xuất hành', en: 'travel', zh: '出行' },
  出火: { vi: 'dời bếp lửa', en: 'moving hearth fire', zh: '出火' },
  拆卸: { vi: 'tháo dỡ', en: 'dismantling', zh: '拆卸' },
  修造: { vi: 'sửa chữa xây dựng', en: 'renovation', zh: '修造' },
  动土: { vi: 'động thổ', en: 'groundbreaking', zh: '动土' },
  起基: { vi: 'đào móng', en: 'laying foundation', zh: '起基' },
  定磉: { vi: 'đặt chân tảng', en: 'setting pillar stones', zh: '定磉' },
  上梁: { vi: 'gác đòn đông', en: 'raising ridgepole', zh: '上梁' },
  竖柱: { vi: 'dựng cột', en: 'erecting pillars', zh: '竖柱' },
  盖屋: { vi: 'lợp mái nhà', en: 'roofing', zh: '盖屋' },
  合脊: { vi: 'hợp nóc nhà', en: 'joining roof ridge', zh: '合脊' },
  安门: { vi: 'lắp cửa', en: 'installing doors', zh: '安门' },
  修门: { vi: 'sửa cửa', en: 'repairing doors', zh: '修门' },
  作梁: { vi: 'làm xà nhà', en: 'making beams', zh: '作梁' },
  作灶: { vi: 'đặt bếp', en: 'building stove', zh: '作灶' },
  安床: { vi: 'kê giường', en: 'placing bed', zh: '安床' },
  入宅: { vi: 'về nhà mới', en: 'moving into new home', zh: '入宅' },
  移徙: { vi: 'chuyển chỗ ở', en: 'relocation', zh: '移徙' },
  搬家: { vi: 'dọn nhà', en: 'moving house', zh: '搬家' },
  安香: { vi: 'an bàn thờ', en: 'setting incense altar', zh: '安香' },
  挂匾: { vi: 'treo biển hiệu', en: 'hanging plaque', zh: '挂匾' },
  开市: { vi: 'khai trương', en: 'grand opening', zh: '开市' },
  立券: { vi: 'ký khế ước', en: 'signing contracts', zh: '立券' },
  交易: { vi: 'giao dịch', en: 'trading', zh: '交易' },
  纳财: { vi: 'thu tài lộc', en: 'receiving wealth', zh: '纳财' },
  开仓: { vi: 'mở kho', en: 'opening granary', zh: '开仓' },
  出货财: { vi: 'xuất hàng hóa', en: 'dispatching goods', zh: '出货财' },
  置产: { vi: 'tậu sản nghiệp', en: 'buying property', zh: '置产' },
  造仓: { vi: 'xây kho', en: 'building storehouse', zh: '造仓' },
  造船: { vi: 'đóng thuyền', en: 'building boat', zh: '造船' },
  造车器: { vi: 'chế tác xe cộ', en: 'crafting carts', zh: '造车器' },
  造畜稠: { vi: 'làm chuồng trại', en: 'building pens', zh: '造畜稠' },
  安机械: { vi: 'lắp đặt máy móc', en: 'installing machinery', zh: '安机械' },
  安机: { vi: 'lắp đặt máy móc', en: 'installing machinery', zh: '安机' },
  安碓硙: { vi: 'đặt cối xay', en: 'installing millstone', zh: '安碓硙' },
  安葬: { vi: 'an táng', en: 'burial', zh: '安葬' },
  破土: { vi: 'khởi huyệt', en: 'breaking burial earth', zh: '破土' },
  启攒: { vi: 'cải táng', en: 'exhumation', zh: '启攒' },
  立碑: { vi: 'dựng bia', en: 'erecting stele', zh: '立碑' },
  谢土: { vi: 'lễ tạ đất', en: 'thanking earth', zh: '谢土' },
  入殓: { vi: 'nhập liệm', en: 'coffining', zh: '入殓' },
  除服: { vi: 'xả tang', en: 'ending mourning', zh: '除服' },
  成服: { vi: 'phát tang', en: 'wearing mourning', zh: '成服' },
  移柩: { vi: 'di quan', en: 'moving coffin', zh: '移柩' },
  开生坟: { vi: 'lập sinh phần', en: 'preparing tomb', zh: '开生坟' },
  合寿木: { vi: 'đóng thọ mộc', en: 'crafting coffin', zh: '合寿木' },
  栽种: { vi: 'trồng cây', en: 'planting', zh: '栽种' },
  伐木: { vi: 'đốn gỗ', en: 'felling timber', zh: '伐木' },
  纳畜: { vi: 'mua gia súc', en: 'acquiring livestock', zh: '纳畜' },
  牧养: { vi: 'chăn nuôi', en: 'herding', zh: '牧养' },
  教牛马: { vi: 'huấn luyện trâu ngựa', en: 'training livestock', zh: '教牛马' },
  畋猎: { vi: 'săn bắn', en: 'hunting', zh: '畋猎' },
  捕捉: { vi: 'săn bắt', en: 'catching', zh: '捕捉' },
  取渔: { vi: 'đánh cá', en: 'fishing', zh: '取渔' },
  结网: { vi: 'đan lưới', en: 'weaving nets', zh: '结网' },
  割蜜: { vi: 'lấy mật ong', en: 'harvesting honey', zh: '割蜜' },
  开渠: { vi: 'đào kênh mương', en: 'digging canals', zh: '开渠' },
  穿井: { vi: 'đào giếng', en: 'digging a well', zh: '穿井' },
  掘井: { vi: 'đào giếng', en: 'digging a well', zh: '掘井' },
  放水: { vi: 'dẫn nước', en: 'channeling water', zh: '放水' },
  平治道涂: { vi: 'san sửa đường sá', en: 'repairing roads', zh: '平治道涂' },
  破屋: { vi: 'phá dỡ nhà cũ', en: 'demolition', zh: '破屋' },
  坏垣: { vi: 'phá tường cũ', en: 'tearing down walls', zh: '坏垣' },
  补垣: { vi: 'vá tường', en: 'mending walls', zh: '补垣' },
  修饰垣墙: { vi: 'tu sửa tường vách', en: 'plastering walls', zh: '修饰垣墙' },
  塞穴: { vi: 'lấp hang hốc', en: 'sealing holes', zh: '塞穴' },
  扫舍: { vi: 'quét dọn nhà cửa', en: 'house cleaning', zh: '扫舍' },
  解除: { vi: 'giải trừ uế khí', en: 'purification', zh: '解除' },
  沐浴: { vi: 'tắm gội thanh tẩy', en: 'cleansing bath', zh: '沐浴' },
  理发: { vi: 'cắt tóc', en: 'haircut', zh: '理发' },
  整手足甲: { vi: 'cắt sửa móng', en: 'grooming nails', zh: '整手足甲' },
  冠笄: { vi: 'lễ trưởng thành', en: 'coming-of-age ceremony', zh: '冠笄' },
  裁衣: { vi: 'cắt may áo mới', en: 'tailoring clothes', zh: '裁衣' },
  合帐: { vi: 'may màn trướng', en: 'sewing curtains', zh: '合帐' },
  进人口: { vi: 'thêm nhân khẩu', en: 'welcoming household member', zh: '进人口' },
  会亲友: { vi: 'gặp gỡ thân hữu', en: 'gathering with friends', zh: '会亲友' },
  赴任: { vi: 'nhận chức vụ', en: 'taking office', zh: '赴任' },
  入学: { vi: 'nhập học', en: 'starting school', zh: '入学' },
  习艺: { vi: 'học nghề', en: 'learning a craft', zh: '习艺' },
  求医: { vi: 'khám bệnh', en: 'seeking medical care', zh: '求医' },
  治病: { vi: 'chữa bệnh', en: 'medical treatment', zh: '治病' },
  疗病: { vi: 'chữa bệnh', en: 'medical treatment', zh: '疗病' },
  求医疗病: { vi: 'khám chữa bệnh', en: 'medical treatment', zh: '求医疗病' },
  针灸: { vi: 'châm cứu', en: 'acupuncture', zh: '针灸' },
  经络: { vi: 'dưỡng sinh kinh lạc', en: 'meridian therapy', zh: '经络' },
  词讼: { vi: 'kiện tụng', en: 'litigation', zh: '词讼' },
  断蚁: { vi: 'diệt trừ mối kiến', en: 'pest control', zh: '断蚁' },
  架马: { vi: 'bắc giàn giáo', en: 'scaffolding', zh: '架马' },
  开柱眼: { vi: 'đục lỗ chân cột', en: 'mortising pillars', zh: '开柱眼' },
  归岫: { vi: 'an vị quy tàng', en: 'returning home', zh: '归岫' },
  余事勿取: { vi: 'việc khác chưa nên làm', en: 'avoid other ventures', zh: '余事勿取' },
  馀事勿取: { vi: 'việc khác chưa nên làm', en: 'avoid other ventures', zh: '余事勿取' },
  诸事不宜: { vi: 'mọi việc lớn nên hoãn', en: 'avoid major undertakings', zh: '诸事不宜' },
  大事勿用: { vi: 'không nên làm việc lớn', en: 'avoid major events', zh: '大事勿用' },
  无: { vi: 'không có', en: 'none', zh: '无' },
  無: { vi: 'không có', en: 'none', zh: '无' },
};

// Sắp xếp khóa CJK theo độ dài giảm dần để thay thế không cắt đôi từ ghép
const CJK_TERMS_COMBINED = {
  ...TAISUI_NAME_T,
  ...PATTERN_T,
  ...ALMANAC_T,
  ...JIEQI_T,
  ...GOD_T,
  ...LIUQIN_T,
  ...XLR_T,
  ...JKJ_T,
  ...ZIWEI_T,
  ...TONE_T,
  // Bổ sung cụm hay gặp trong engine / cổ thư
  穷通宝鉴: { vi: 'Cùng Thông Bảo Giám', en: 'Qiong Tong Bao Jian', zh: '穷通宝鉴' },
  窮通寶鑑: { vi: 'Cùng Thông Bảo Giám', en: 'Qiong Tong Bao Jian', zh: '穷通宝鉴' },
  子平真诠: { vi: 'Tử Bình Chân Thuyên', en: 'Zi Ping Zhen Quan', zh: '子平真诠' },
  子平真詮: { vi: 'Tử Bình Chân Thuyên', en: 'Zi Ping Zhen Quan', zh: '子平真诠' },
  滴天髓: { vi: 'Trích Thiên Tủy', en: 'Di Tian Sui', zh: '滴天髓' },
  三命通会: { vi: 'Tam Mệnh Thông Hội', en: 'San Ming Tong Hui', zh: '三命通会' },
  渊海子平: { vi: 'Uyên Hải Tử Bình', en: 'Yuan Hai Zi Ping', zh: '渊海子平' },
  了凡四训: { vi: 'Liễu Phàm Tứ Huấn', en: 'Liao-Fan’s Four Lessons', zh: '了凡四训' },
  八宅明镜: { vi: 'Bát Trạch Minh Kính', en: 'Eight Mansions Mirror', zh: '八宅明镜' },
  道德经: { vi: 'Đạo Đức Kinh', en: 'Tao Te Ching', zh: '道德经' },
  上善若水: { vi: 'Thượng thiện nhược thủy', en: 'The highest good is like water', zh: '上善若水' },
  开天辟地: { vi: 'Khai Thiên Tích Địa', en: 'Opening Heaven and Earth', zh: '开天辟地' },
  不息: { vi: 'không ngừng nghỉ', en: 'unceasingly', zh: '不息' },
  四方: { vi: 'bốn phương', en: 'four directions', zh: '四方' },
  遏: { vi: 'ngăn', en: 'restrain', zh: '遏' },
  古案: { vi: 'Án cổ', en: 'Classical Case', zh: '古案' },
  玄館: { vi: 'Huyền Quán', en: 'Mystic Hall', zh: '玄馆' },
  玄觀: { vi: 'Huyền Quán', en: 'Mystic Hall', zh: '玄观' },
  學館: { vi: 'Học Quán', en: 'Study Hall', zh: '学馆' },
  後山: { vi: 'Hậu Sơn', en: 'Back Mountain', zh: '后山' },
  朱雀市: { vi: 'Chợ Chu Tước', en: 'Vermilion Market', zh: '朱雀市' },
  南天門: { vi: 'Nam Thiên Môn', en: 'South Heaven Gate', zh: '南天门' },
  天梯: { vi: 'Thiên Thê', en: 'Sky Stairway', zh: '天梯' },
  運命: { vi: 'Vận Mệnh', en: 'Destiny', zh: '运命' },
  生气: { vi: 'Sinh Khí', en: 'Life Generating', zh: '生气' },
  天医: { vi: 'Thiên Y', en: 'Heavenly Doctor', zh: '天医' },
  延年: { vi: 'Diên Niên', en: 'Longevity', zh: '延年' },
  伏位: { vi: 'Phục Vị', en: 'Stability', zh: '伏位' },
  绝命: { vi: 'Tuyệt Mệnh', en: 'Life Threat', zh: '绝命' },
  五鬼: { vi: 'Ngũ Quỷ', en: 'Five Ghosts', zh: '五鬼' },
  六煞: { vi: 'Lục Sát', en: 'Six Killings', zh: '六煞' },
  祸害: { vi: 'Họa Hại', en: 'Mishaps', zh: '祸害' },
  长生: { vi: 'Trường Sinh', en: 'Birth', zh: '长生' },
  沐浴: { vi: 'Mộc Dục', en: 'Bath', zh: '沐浴' },
  冠带: { vi: 'Quan Đới', en: 'Crown Belt', zh: '冠带' },
  临官: { vi: 'Lâm Quan', en: 'Coming of Age', zh: '临官' },
  帝旺: { vi: 'Đế Vượng', en: 'Peak Prosperity', zh: '帝旺' },
  衰: { vi: 'Suy', en: 'Decline', zh: '衰' },
  病: { vi: 'Bệnh', en: 'Sickness', zh: '病' },
  死: { vi: 'Tử', en: 'Death', zh: '死' },
  墓: { vi: 'Mộ', en: 'Tomb', zh: '墓' },
  绝: { vi: 'Tuyệt', en: 'Extinction', zh: '绝' },
  胎: { vi: 'Thai', en: 'Conception', zh: '胎' },
  养: { vi: 'Dưỡng', en: 'Nurture', zh: '养' },
  用神: { vi: 'Dụng thần', en: 'Useful God', zh: '用神' },
  喜神: { vi: 'Hỷ thần', en: 'Favorable God', zh: '喜神' },
  忌神: { vi: 'Kỵ thần', en: 'Unfavorable God', zh: '忌神' },
  仇神: { vi: 'Thù thần', en: 'Adverse God', zh: '仇神' },
  财神: { vi: 'Tài thần', en: 'Wealth Deity', zh: '财神' },
  福神: { vi: 'Phúc thần', en: 'Blessing Deity', zh: '福神' },
  东四命: { vi: 'Đông tứ mệnh', en: 'East Group', zh: '东四命' },
  西四命: { vi: 'Tây tứ mệnh', en: 'West Group', zh: '西四命' },
  月: { vi: 'tháng', en: 'month', zh: '月' },
  道: { vi: 'Đạo', en: 'Tao', zh: '道' },
  命: { vi: 'Mệnh', en: 'Fate', zh: '命' },
  字: { vi: 'Chữ', en: 'Heads', zh: '字' },
  花: { vi: 'Hoa', en: 'Tails', zh: '花' },
};

const MULTI_CJK_KEYS = Object.keys(CJK_TERMS_COMBINED)
  .filter((k) => k.length >= 2)
  .sort((a, b) => b.length - a.length);

// ---- CÁC HÀM ĐỊNH DẠNG THUẬT NGỮ THEO NGÔN NGỮ ----

export function fmtWx(w, lang = 'vi') {
  return WX_T[w]?.[lang] || WX_T[w]?.vi || String(w || '');
}

export function fmtGan(g, lang = 'vi') {
  return GAN_T[g]?.[lang] || GAN_T[g]?.vi || String(g || '');
}

export function fmtZhi(z, lang = 'vi') {
  return ZHI_T[z]?.[lang] || ZHI_T[z]?.vi || String(z || '');
}

export function fmtZodiac(z, lang = 'vi') {
  return ZHI_T[z]?.con?.[lang] || ZHI_T[z]?.con?.vi || '';
}

export function fmtGanZhi(gz, lang = 'vi') {
  const s = String(gz || '').trim();
  if (!s) return '';
  if (lang === 'zh') return s;
  const chars = [...s];
  if (chars.length === 2 && GAN_T[chars[0]] && ZHI_T[chars[1]]) {
    return lang === 'en'
      ? `${GAN_T[chars[0]].en}-${ZHI_T[chars[1]].en}`
      : `${GAN_T[chars[0]].vi} ${ZHI_T[chars[1]].vi}`;
  }
  return chars.map((ch) => {
    if (GAN_T[ch]) return GAN_T[ch][lang] || GAN_T[ch].vi;
    if (ZHI_T[ch]) return ZHI_T[ch][lang] || ZHI_T[ch].vi;
    if (TRI_T[ch]) return TRI_T[ch][lang] || TRI_T[ch].vi;
    return ch;
  }).join(lang === 'en' ? '-' : ' ').replace(/\s+/g, ' ').trim();
}

export function fmtShan(s, lang = 'vi') {
  return SHAN_T[s]?.[lang] || SHAN_T[s]?.vi || String(s || '');
}

export function fmtTrigram(t, lang = 'vi') {
  return TRI_T[t]?.[lang] || TRI_T[t]?.vi || String(t || '');
}

export function fmtJieQi(jq, lang = 'vi') {
  return JIEQI_T[jq]?.[lang] || JIEQI_T[jq]?.vi || String(jq || '');
}

export function fmtOfficer(o, lang = 'vi') {
  return OFFICER_T[o]?.[lang] || OFFICER_T[o]?.vi || String(o || '');
}

export function fmtGod(g, lang = 'vi') {
  return GOD_T[g]?.[lang] || GOD_T[g]?.vi || String(g || '');
}

export function fmtHexagram(name, lang = 'vi') {
  const s = String(name || '').trim();
  if (!s) return '';
  if (HEX_T[s]) return HEX_T[s][lang] || HEX_T[s].vi;
  // Thử bỏ chữ "卦" hoặc "为" (vd: 乾为天 → 乾)
  const clean = s.replace(/卦$/, '');
  if (HEX_T[clean]) return HEX_T[clean][lang] || HEX_T[clean].vi;
  // Nếu chứa tên 2 quái hoặc tên quẻ ghép cuối
  for (const k of Object.keys(HEX_T).sort((a, b) => b.length - a.length)) {
    if (clean.endsWith(k)) return HEX_T[k][lang] || HEX_T[k].vi;
  }
  return lang === 'zh' ? s : replaceClassicalTerms(s, lang);
}

export function fmtTone(t, lang = 'vi') {
  const s = String(t || '').trim();
  if (TONE_T[s]) return TONE_T[s][lang] || TONE_T[s].vi;
  return replaceClassicalTerms(s, lang);
}

export function fmtAlmanac(item, lang = 'vi') {
  const s = String(item || '').trim();
  if (ALMANAC_T[s]) return ALMANAC_T[s][lang] || ALMANAC_T[s].vi;
  // Nếu engine đã dịch sang tiếng Việt (YI_VI / JI_VI)
  if (lang !== 'vi') {
    for (const v of Object.values(ALMANAC_T)) {
      if (v.vi.toLowerCase() === s.toLowerCase()) return v[lang] || s;
    }
  }
  return lang === 'vi' ? cleanVi(s) : s;
}

export function fmtZhaiGua(guaName, lang = 'vi') {
  const s = String(guaName || '').trim();
  // Engine trả dạng '坎 (Khảm)' hoặc '离 (Ly)'
  const first = [...s][0];
  if (first && TRI_T[first]) {
    if (lang === 'zh') return `${TRI_T[first].zh}卦`;
    if (lang === 'en') return TRI_T[first].en;
    return TRI_T[first].vi;
  }
  return cleanVi(s);
}

export function fmtDir(d, lang = 'vi') {
  return DIR_T[d]?.[lang] || d;
}

/**
 * Thay thế mọi thuật ngữ Hán cổ trong một chuỗi sang ngôn ngữ đích (`vi` hoặc `en`).
 */
export function replaceClassicalTerms(input, lang = 'vi') {
  let s = String(input ?? '');
  if (!s) return '';
  if (lang === 'zh') return s;

  // 1. Dạng ghép trùng lặp như "坎 (Khảm)" hoặc "大安 (Đại An)" hoặc "Nhâm 壬"
  //    Xử lý cặp "Hán (Việt)" / "Việt (Hán)" trước để tránh lặp chữ "Khảm (Khảm)"
  s = s.replace(/([\u3400-\u9FFF]+)\s*\(([^()]*)\)/g, (_, han, inner) => {
    const insideHasHan = /[\u3400-\u9FFF]/.test(inner);
    if (!insideHasHan && inner.trim()) {
      return lang === 'vi' ? inner.trim() : (CJK_TERMS_COMBINED[han]?.en || fmtGanZhi(han, 'en') || inner.trim());
    }
    const conv = CJK_TERMS_COMBINED[han]?.[lang] || fmtGanZhi(han, lang);
    return conv;
  });
  s = s.replace(/([A-Za-zÀ-ỹ][A-Za-zÀ-ỹ\s'-]{0,24})\s*\(\s*[\u3400-\u9FFF]+\s*\)/g, '$1');

  // 2. Bỏ cặp "Việt Hán" dính liền (vd: "Nhâm 壬", "Điện Thái Hòa 太和殿")
  s = s.replace(/\s+([\u3400-\u9FFF]+)(?=$|[\s,.;:!?·—–\-)\]])/g, (m, han) => {
    // Nếu trước đó là chữ Việt/Latin thì coi xem đã có tên chưa; nếu là thuật ngữ CanChi đứng sau tên Việt thì bỏ phần Hán lặp
    const conv = CJK_TERMS_COMBINED[han]?.[lang] || (han.length === 2 && GAN_T[han[0]] && ZHI_T[han[1]] ? fmtGanZhi(han, lang) : '');
    if (!conv) return '';
    return ` ${conv}`;
  });

  // 3. Thay cụm Can-Chi 2 ký tự (60 Hoa Giáp)
  s = s.replace(/([甲乙丙丁戊己庚辛壬癸])([子丑寅卯辰巳午未申酉戌亥])/g, (_, g, z) => fmtGanZhi(g + z, lang));

  // 4. Thay toàn bộ từ ghép CJK dài trước
  for (const key of MULTI_CJK_KEYS) {
    if (s.includes(key)) {
      const rep = CJK_TERMS_COMBINED[key][lang] || CJK_TERMS_COMBINED[key].vi;
      s = s.split(key).join(rep);
    }
  }

  // 5. Thay 64 Quẻ đơn chữ + Thiên Can + Địa Chi + Ngũ Hành + Bát Quái + 12 Trực
  s = s.replace(/[\u3400-\u9FFF]/g, (ch) => {
    if (WX_T[ch]) return WX_T[ch][lang] || WX_T[ch].vi;
    if (GAN_T[ch]) return GAN_T[ch][lang] || GAN_T[ch].vi;
    if (ZHI_T[ch]) return ZHI_T[ch][lang] || ZHI_T[ch].vi;
    if (TRI_T[ch]) return TRI_T[ch][lang] || TRI_T[ch].vi;
    if (OFFICER_T[ch]) return OFFICER_T[ch][lang] || OFFICER_T[ch].vi;
    if (HEX_T[ch]) return HEX_T[ch][lang] || HEX_T[ch].vi;
    if (CJK_TERMS_COMBINED[ch]) return CJK_TERMS_COMBINED[ch][lang] || CJK_TERMS_COMBINED[ch].vi;
    return '';
  });

  // 6. Dọn dấu ngoặc/dấu câu toàn rộng (fullwidth CJK)
  s = s
    .replace(/＋/g, '+')
    .replace(/－/g, '-')
    .replace(/？/g, '?')
    .replace(/！/g, '!')
    .replace(/，/g, ', ')
    .replace(/。/g, '. ')
    .replace(/；/g, '; ')
    .replace(/：/g, ': ')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/[「『《]/g, '«')
    .replace(/[」』》]/g, '»')
    .replace(/、/g, ', ');

  return s.replace(/\s{2,}/g, ' ').replace(/\(\s*\)/g, '').trim();
}

// Bộ lọc an toàn tuyệt đối cho chế độ Tiếng Việt (`vi`): 0 ký tự Hán / Thái / Tạng / Nga / fullwidth
const FOREIGN_SCRIPT_TEST = /[\u0370-\u03FF\u0400-\u04FF\u0590-\u06FF\u0900-\u097F\u0E00-\u0E7F\u0F00-\u0FFF\u2E80-\u2EFF\u3000-\u303F\u3040-\u30FF\u31C0-\u31EF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/;
const FOREIGN_SCRIPT_G = /[\u0370-\u03FF\u0400-\u04FF\u0590-\u06FF\u0900-\u097F\u0E00-\u0E7F\u0F00-\u0FFF\u2E80-\u2EFF\u3000-\u303F\u3040-\u30FF\u31C0-\u31EF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/g;

const VI_STRAYS = [
  [/землю/giu, 'đất'],
  [/\(mẫu template\)/giu, '(bản mẫu)'],
  [/(?<!\p{L})template(?!\p{L})/giu, 'mẫu'],
  [/(?<!\p{L})engine(?!\p{L})/giu, 'hệ thống'],
  [/(?<!\p{L})panel(?!\p{L})/giu, 'bảng'],
  [/(?<!\p{L})click(?!\p{L})/giu, 'nhấn chuột'],
  [/(?<!\p{L})online(?!\p{L})/giu, 'trực tuyến'],
  [/(?<!\p{L})offline(?!\p{L})/giu, 'ngoại tuyến'],
  [/(?<!\p{L})checkpoint(?!\p{L})/giu, 'mốc lưu'],
  [/(?<!\p{L})app(?!\p{L})/giu, 'ứng dụng'],
  [/(?<!\p{L})admin(?!\p{L})/giu, 'quản trị viên'],
  [/(?<!\p{L})Email(?!\p{L})/gu, 'Thư điện tử'],
  [/(?<!\p{L})email(?!\p{L})/giu, 'thư điện tử'],
  [/(?<!\p{L})NPC(?!\p{L})/gu, 'cư dân'],
  [/(?<!\p{L})VIP(?!\p{L})/gu, 'Thượng khách'],
  [/(?<!\p{L})WebGL(?!\p{L})/giu, 'đồ họa ba chiều'],
  [/(?<!\p{L})GPU(?!\p{L})/gu, 'bộ xử lý đồ họa'],
  [/(?<!\p{L})AI(?!\p{L})/gu, 'trợ giải'],
  [/(?<!\p{L})WASD(?!\p{L})/gu, 'phím di chuyển'],
  [/(?<!\p{L})Esc(?!\p{L})/gu, 'Thoát'],
  [/(?<!\p{L})game(?!\p{L})/giu, 'trò chơi'],
  [/(?<!\p{L})tab(?!\p{L})/giu, 'thẻ'],
  [/(?<!\p{L})file(?!\p{L})/giu, 'tệp'],
  [/(?<!\p{L})fps(?!\p{L})/giu, 'khung/giây'],
  [/(?<!\p{L})menu(?!\p{L})/giu, 'bảng chọn'],
  [/(?<!\p{L})cue(?!\p{L})/giu, 'dấu hiệu'],
  [/(?<!\p{L})socket(?!\p{L})/giu, 'ổ đèn'],
];

export function cleanVi(input) {
  const raw = String(input ?? '');
  if (!raw) return '';
  const lead = raw.match(/^\s*/)[0];
  const trail = raw.match(/\s*$/)[0];
  let s = raw.trim();
  if (!s) return raw;
  if (FOREIGN_SCRIPT_TEST.test(s)) {
    s = replaceClassicalTerms(s, 'vi');
  }
  for (const [re, rep] of VI_STRAYS) {
    s = s.replace(re, rep);
  }
  // Xóa triệt để bất kỳ ký tự chữ viết nước ngoài nào còn sót (vd chữ Thái/Tạng/Hán hiếm)
  s = s.replace(FOREIGN_SCRIPT_G, '');
  // Dọn lặp kiểu "Giáp Tý (Giáp Tý)" hoặc "Giáp Tý · Giáp Tý"
  s = s.replace(/([A-ZÀ-Ỹ][a-zà-ỹ]+(?:\s+[A-ZÀ-Ỹ][a-zà-ỹ]+){0,2})\s*\(\s*\1\s*\)/g, '$1');
  s = s.replace(/([A-ZÀ-Ỹ][a-zà-ỹ]+(?:\s+[A-ZÀ-Ỹ][a-zà-ỹ]+){0,2})\s*·\s*\1(?=$|[\s,.;:!?)\]])/g, '$1');
  s = s.replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim();
  return `${lead}${s}${trail}`;
}
