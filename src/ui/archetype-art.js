// ============================================================================
//  src/ui/archetype-art.js — THẬP THIÊN CAN LINH TƯỢNG ĐỒ (十天干靈象圖)
//  - 10 bức tranh minh họa Đông Phương Khoáng Sắc & Vàng Lá (青綠山水 · 泥金畫軸)
//    độc bản cho đủ 10 Nhật Chủ (Giáp · Ất · Bính · Đinh · Mậu · Kỷ · Canh · Tân · Nhâm · Quý)
//  - Ngôn ngữ chân dung 100% thân thiện đời thường, ít chữ, dễ thấu cảm trong 5 giây.
//  - Zero ảnh ngoài (0 KB network), SVG sắc nét tuyệt đối trên mọi màn hình Retina.
// ============================================================================

const _esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

export const ARCHETYPES = {
  '甲': {
    gan: '甲',
    vi: 'Giáp Mộc',
    wx: '木',
    polar: 'Dương Mộc',
    emblemZh: '參天古松',
    title: 'Đại Thụ Chọc Trời',
    tagline: 'Thẳng thắn, vững chãi như tùng bách đầu non — sinh ra để che chở và mở lối.',
    vibe: '🌲 Chính trực · Đĩnh đạc',
    gift: '⚡ Dẫn dắt & gánh việc lớn',
    blindspot: '🛡 Đôi khi cứng ý, khó nhún',
    nourish: 'Hợp không gian thoáng sáng, cây xanh và mục tiêu dài hạn rõ ràng.',
    pal: { bg0: '#071510', bg1: '#102b20', bg2: '#1d4634', accent: '#6be0a0', gold: '#f3d98b', mist: 'rgba(126,232,174,0.22)' },
  },
  '乙': {
    gan: '乙',
    vi: 'Ất Mộc',
    wx: '木',
    polar: 'Âm Mộc',
    emblemZh: '幽谷蘭竹',
    title: 'Phong Lan Đón Gió',
    tagline: 'Mềm mại mà dẻo dai phi thường — khéo thích nghi, tinh tế và bền bỉ vượt bão.',
    vibe: '🎋 Khéo léo · Thấu cảm',
    gift: '⚡ Mềm mỏng hóa giải va chạm',
    blindspot: '🛡 Dễ ôm tâm sự, hay phân vân',
    nourish: 'Hợp môi trường nghệ thuật, giao tiếp nhẹ nhàng và người đồng hành ấm áp.',
    pal: { bg0: '#081614', bg1: '#11302a', bg2: '#1e4b40', accent: '#82e8b8', gold: '#f2dfa0', mist: 'rgba(138,236,192,0.22)' },
  },
  '丙': {
    gan: '丙',
    vi: 'Bính Hỏa',
    wx: '火',
    polar: 'Dương Hỏa',
    emblemZh: '朝陽丹鳳',
    title: 'Thái Dương Rực Chiếu',
    tagline: 'Hào sảng, ấm nồng như nắng sớm — truyền cảm hứng mạnh và không giữ bụng lâu.',
    vibe: '☀️ Rực rỡ · Hào hiệp',
    gift: '⚡ Khuấy động & lan tỏa năng lượng',
    blindspot: '🛡 Nóng ruột, dễ đốt sức nhanh',
    nourish: 'Cần nhịp nghỉ điều độ, gần mặt nước tĩnh để giữ ngọn lửa bền lâu.',
    pal: { bg0: '#190907', bg1: '#33140f', bg2: '#562118', accent: '#ff9671', gold: '#ffe08a', mist: 'rgba(255,154,112,0.25)' },
  },
  '丁': {
    gan: '丁',
    vi: 'Đinh Hỏa',
    wx: '火',
    polar: 'Âm Hỏa',
    emblemZh: '星夜蓮燈',
    title: 'Đăng Hoa Giữa Đêm',
    tagline: 'Ấm áp, sâu sắc như ngọn đèn hoa — nhìn thấu lòng người và kiên định thầm lặng.',
    vibe: '🏮 Tinh anh · Sâu lắng',
    gift: '⚡ Tập trung cao & trực giác sắc',
    blindspot: '🛡 Hay suy nghĩ nhiều về đêm',
    nourish: 'Hợp đọc sâu, nghiên cứu tinh hoa và góc riêng yên tĩnh ấm đèn.',
    pal: { bg0: '#120a18', bg1: '#26142c', bg2: '#3f1e38', accent: '#ffa382', gold: '#ffd984', mist: 'rgba(255,172,126,0.22)' },
  },
  '戊': {
    gan: '戊',
    vi: 'Mậu Thổ',
    wx: '土',
    polar: 'Dương Thổ',
    emblemZh: '泰山金頂',
    title: 'Thái Sơn Vững Chãi',
    tagline: 'Trầm ổn, trọng chữ tín như núi lớn — điểm tựa an tâm nhất giữa lúc biến động.',
    vibe: '⛰️ Điềm tĩnh · Đáng tin',
    gift: '⚡ Bao quát & giữ nền tảng bền',
    blindspot: '🛡 Chậm đổi mới khi đã quen nếp',
    nourish: 'Phát huy mạnh khi nắm vai trò quản trị, tích lũy tài sản và xây nền dài hạn.',
    pal: { bg0: '#141008', bg1: '#292010', bg2: '#453419', accent: '#ecc46a', gold: '#fae39c', mist: 'rgba(238,198,108,0.22)' },
  },
  '己': {
    gan: '己',
    vi: 'Kỷ Thổ',
    wx: '土',
    polar: 'Âm Thổ',
    emblemZh: '沃野春疇',
    title: 'Điền Viên Nhuận Khí',
    tagline: 'Chu đáo, bao dung như đất lành mùa xuân — âm thầm vun bồi cho mọi thứ đơm hoa.',
    vibe: '🌾 Ấm hậu · Tỉ mỉ',
    gift: '⚡ Thu vén khéo & kết nối lòng người',
    blindspot: '🛡 Hay lo cho người hơn lo cho mình',
    nourish: 'Cần ranh giới rõ ràng, ưu tiên chăm sóc bản thân trước khi ôm việc của người.',
    pal: { bg0: '#131109', bg1: '#252112', bg2: '#3b341b', accent: '#e7c97a', gold: '#f8e4a6', mist: 'rgba(232,202,122,0.20)' },
  },
  '庚': {
    gan: '庚',
    vi: 'Canh Kim',
    wx: '金',
    polar: 'Dương Kim',
    emblemZh: '星鍛神劍',
    title: 'Thần Kiếm Khai Sơn',
    tagline: 'Quyết đoán, sắc bén và trọng nghĩa khí — càng qua lửa rèn càng thành đại khí.',
    vibe: '⚔️ Dứt khoát · Nghĩa khí',
    gift: '⚡ Xử lý việc khó nhanh & chuẩn',
    blindspot: '🛡 Lời nói thẳng dễ làm người chạnh lòng',
    nourish: 'Hợp môi trường kỷ luật, mục tiêu thử thách và rèn luyện thể lực đều đặn.',
    pal: { bg0: '#0b0e15', bg1: '#171e2c', bg2: '#273248', accent: '#e4eaf5', gold: '#f2da94', mist: 'rgba(220,230,248,0.20)' },
  },
  '辛': {
    gan: '辛',
    vi: 'Tân Kim',
    wx: '金',
    polar: 'Âm Kim',
    emblemZh: '霜華寶玉',
    title: 'Châu Ngọc Dầm Sương',
    tagline: 'Tinh tế, thanh quý như ngọc sáng dưới trăng — trọng phẩm giá và có gu rất riêng.',
    vibe: '💎 Thanh nhã · Sắc sảo',
    gift: '⚡ Thẩm mỹ tinh tường & chuẩn mực cao',
    blindspot: '🛡 Cầu toàn, nhạy cảm trước lời chê',
    nourish: 'Tỏa sáng ở lĩnh vực đòi hỏi độ tinh xảo, chuyên môn sâu và thương hiệu cá nhân.',
    pal: { bg0: '#090e19', bg1: '#142038', bg2: '#203354', accent: '#eef4ff', gold: '#f4df9e', mist: 'rgba(212,230,255,0.22)' },
  },
  '壬': {
    gan: '壬',
    vi: 'Nhâm Thủy',
    wx: '水',
    polar: 'Dương Thủy',
    emblemZh: '銀河滄浪',
    title: 'Ngân Hà Cuộn Sóng',
    tagline: 'Phóng khoáng, thông tuệ như biển lớn — tầm nhìn rộng mở và xoay chuyển cực nhanh.',
    vibe: '🌊 Phóng khoáng · Mưu lược',
    gift: '⚡ Nhìn xa trông rộng & nắm thời cơ',
    blindspot: '🛡 Dễ phân tán nếu thiếu bờ đê mục tiêu',
    nourish: 'Cần 1–2 mục tiêu trọng tâm làm bờ đê dẫn dòng chảy trí tuệ về một hướng.',
    pal: { bg0: '#050e1a', bg1: '#0c213b', bg2: '#143962', accent: '#7bc6ff', gold: '#f3dd98', mist: 'rgba(122,198,255,0.24)' },
  },
  '癸': {
    gan: '癸',
    vi: 'Quý Thủy',
    wx: '水',
    polar: 'Âm Thủy',
    emblemZh: '春霖甘露',
    title: 'Mưa Xuân Nhuận Vật',
    tagline: 'Dịu dàng, thấu cảm như sương mai thấm đất — trực giác cực nhạy và trí tuệ thâm sâu.',
    vibe: '💧 Dịu êm · Thấu suốt',
    gift: '⚡ Linh cảm nhạy & nuôi dưỡng âm thầm',
    blindspot: '🛡 Dễ thu mình hoặc lo xa quá mức',
    nourish: 'Hợp cố vấn, sáng tạo chiều sâu, chăm sóc tinh thần và ánh nắng ấm áp.',
    pal: { bg0: '#06111d', bg1: '#0f263d', bg2: '#183f5e', accent: '#9ae0ff', gold: '#f4e1a4', mist: 'rgba(154,224,255,0.22)' },
  },
};

export function getArchetypeInfo(gan) {
  return ARCHETYPES[gan] || ARCHETYPES['戊'];
}

function _haloAndCloudsSvg(uid, cx = 150, cy = 148) {
  let rays = '';
  for (let i = 0; i < 16; i++) {
    const a = (i * 22.5 * Math.PI) / 180;
    const r1 = i % 2 === 0 ? 52 : 60;
    const r2 = i % 2 === 0 ? 86 : 74;
    rays += `<line x1="${(cx + r1 * Math.cos(a)).toFixed(1)}" y1="${(cy + r1 * Math.sin(a)).toFixed(1)}" x2="${(cx + r2 * Math.cos(a)).toFixed(1)}" y2="${(cy + r2 * Math.sin(a)).toFixed(1)}" stroke="url(#${uid}-gold)" stroke-width="${i % 2 === 0 ? 1.1 : 0.65}" opacity="${i % 2 === 0 ? 0.52 : 0.28}"/>`;
  }
  return `
    <g class="arch-halo">
      <circle cx="${cx}" cy="${cy}" r="88" fill="url(#${uid}-sun)" opacity="0.58"/>
      <circle cx="${cx}" cy="${cy}" r="74" fill="none" stroke="url(#${uid}-gold)" stroke-width="0.85" stroke-dasharray="3 5" opacity="0.55"/>
      <circle cx="${cx}" cy="${cy}" r="58" fill="none" stroke="url(#${uid}-gold)" stroke-width="1.05" opacity="0.46"/>
      ${rays}
    </g>
    <!-- Auspicious Ruyi Cloud Ribbons (祥雲) -->
    <g fill="none" stroke="url(#${uid}-gold)" stroke-linecap="round" opacity="0.48">
      <path d="M26 116C44 108 58 112 68 118C78 124 94 122 108 114" stroke-width="1.3"/>
      <path d="M198 96C216 88 232 92 244 98C254 104 266 102 276 96" stroke-width="1.2"/>
    </g>`;
}

function _sceneMotifSvg(gan, uid) {
  switch (gan) {
    // 甲: Ancient Sculpted Dragon-Pine, 5 Emerald-Gold Canopies, Twin Peaks & White Cranes
    case '甲':
      return `
        ${_haloAndCloudsSvg(uid, 178, 114)}
        <circle cx="178" cy="114" r="32" fill="url(#${uid}-gold)" opacity="0.88"/>
        <path d="M16 306L68 202L116 244L188 148L246 218L284 188L284 316L16 316Z" fill="#0d281d" stroke="url(#${uid}-gold)" stroke-width="1.15"/>
        <path d="M188 148L212 224L162 240Z" fill="url(#${uid}-gold)" opacity="0.22"/>
        <path d="M16 312L86 232L142 268L222 208L284 276L284 320L16 320Z" fill="#081a13"/>
        <!-- Sculpted Dragon-Pine Trunk & Roots -->
        <path d="M116 304C122 272 132 246 130 212C128 180 140 152 152 118C156 104 152 92 146 82" fill="none" stroke="#8c6830" stroke-width="9" stroke-linecap="round"/>
        <path d="M118 304C124 272 134 246 132 212C130 180 142 152 154 118C158 104 154 92 148 82" fill="none" stroke="url(#${uid}-gold)" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M132 192C106 178 86 180 70 190M140 158C168 144 196 146 218 156M148 126C120 114 98 116 82 124" fill="none" stroke="url(#${uid}-gold)" stroke-width="3.2" stroke-linecap="round"/>
        <!-- Layered Cloud-Like Pine Canopies with Gold Rim -->
        <path d="M44 192C52 174 82 168 108 178C118 182 122 192 106 196C80 202 52 200 44 192Z" fill="#236b48" stroke="#9be8be" stroke-width="1.2"/>
        <path d="M170 158C180 140 214 134 242 146C254 152 252 162 234 166C206 170 178 168 170 158Z" fill="#2d8559" stroke="#b5f4d1" stroke-width="1.2"/>
        <path d="M58 128C68 110 100 104 128 114C138 118 138 128 122 132C96 136 66 136 58 128Z" fill="#359a68" stroke="#c6f8dc" stroke-width="1.2"/>
        <path d="M104 86C118 64 164 60 198 76C212 82 208 94 188 98C154 104 114 100 104 86Z" fill="#43b57c" stroke="url(#${uid}-gold)" stroke-width="1.5"/>
        <!-- Soaring White Cranes -->
        <path d="M214 88Q224 80 232 86Q240 80 248 88" fill="none" stroke="#fff9e6" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M74 82Q81 76 87 81Q93 76 100 82" fill="none" stroke="#fff9e6" stroke-width="1.4" stroke-linecap="round"/>`;

    // 乙: Multi-Stalk Emerald Bamboo, Blooming 5-Petal Golden Orchids & Moonlit Stream
    case '乙':
      return `
        ${_haloAndCloudsSvg(uid, 194, 104)}
        <path d="M184 74A32 32 0 1 0 222 122A26 26 0 1 1 184 74Z" fill="#fff3cf"/>
        <path d="M16 268C76 244 138 262 204 248C242 240 266 248 284 244L284 318L16 318Z" fill="#0d2b24" stroke="url(#${uid}-gold)" stroke-width="1.1"/>
        <path d="M34 290C92 274 148 296 218 280C248 273 266 280 278 278" fill="none" stroke="#92f0c4" stroke-width="1.5" opacity="0.72"/>
        <!-- Graceful Bamboo Stalks with Nodes -->
        <path d="M84 308Q98 194 128 66" fill="none" stroke="#5ad49c" stroke-width="5" stroke-linecap="round"/>
        <path d="M114 308Q134 208 172 94" fill="none" stroke="url(#${uid}-gold)" stroke-width="3.2" stroke-linecap="round"/>
        <g stroke="#e6fff2" stroke-width="2" stroke-linecap="round">
          <line x1="89" y1="242" x2="99" y2="242"/><line x1="98" y1="182" x2="108" y2="182"/><line x1="110" y1="124" x2="120" y2="124"/>
          <line x1="123" y1="248" x2="131" y2="248"/><line x1="138" y1="190" x2="146" y2="190"/>
        </g>
        <!-- Sweeping Bamboo Leaves -->
        <path d="M108 134C138 118 164 124 182 140C152 146 128 142 108 134Z" fill="#7be8b5"/>
        <path d="M102 174C72 158 50 166 34 182C64 188 84 184 102 174Z" fill="#52bf8c"/>
        <path d="M146 148C178 132 206 136 226 152C194 160 168 156 146 148Z" fill="url(#${uid}-gold)" opacity="0.9"/>
        <!-- Blooming Sacred Orchid Blossom -->
        <g transform="translate(158, 212)">
          <ellipse cx="0" cy="-16" rx="7" ry="16" fill="#baf7d8" stroke="url(#${uid}-gold)" stroke-width="1"/>
          <ellipse cx="15" cy="-5" rx="7" ry="16" transform="rotate(72 15 -5)" fill="#96ecc2" stroke="url(#${uid}-gold)" stroke-width="1"/>
          <ellipse cx="9" cy="13" rx="7" ry="16" transform="rotate(144 9 13)" fill="#96ecc2" stroke="url(#${uid}-gold)" stroke-width="1"/>
          <ellipse cx="-9" cy="13" rx="7" ry="16" transform="rotate(-144 -9 13)" fill="#96ecc2" stroke="url(#${uid}-gold)" stroke-width="1"/>
          <ellipse cx="-15" cy="-5" rx="7" ry="16" transform="rotate(-72 -15 -5)" fill="#baf7d8" stroke="url(#${uid}-gold)" stroke-width="1"/>
          <circle cx="0" cy="0" r="6.5" fill="url(#${uid}-gold)"/>
        </g>`;

    // 丙: Imperial Blazing Sun Mandala, Outspread Golden-Vermilion Phoenix Wings & Cloud Sea
    case '丙':
      return `
        ${_haloAndCloudsSvg(uid, 150, 134)}
        <!-- Outspread Vermilion-Gold Phoenix Wings (丹鳳朝陽) -->
        <path d="M150 162C112 158 74 134 42 92C52 128 74 156 106 172C76 170 52 158 34 140C54 174 92 194 150 192Z" fill="url(#${uid}-gold)" opacity="0.86"/>
        <path d="M150 162C188 158 226 134 258 92C248 128 226 156 194 172C224 170 248 158 266 140C246 174 208 194 150 192Z" fill="url(#${uid}-gold)" opacity="0.86"/>
        <path d="M150 152C120 148 88 126 62 96C74 126 98 148 150 174C202 148 226 126 238 96C212 126 180 148 150 152Z" fill="#e85d3f" opacity="0.78"/>
        <!-- Central Solar Core -->
        <circle cx="150" cy="134" r="38" fill="url(#${uid}-gold)"/>
        <circle cx="150" cy="134" r="28" fill="#fff5d1" opacity="0.92"/>
        <circle cx="150" cy="134" r="45" fill="none" stroke="#ffd884" stroke-width="1.5" stroke-dasharray="6 4"/>
        <!-- Billowing Cinnabar-Gold Cloud Sea -->
        <path d="M16 254C52 228 92 236 126 252C158 230 198 228 232 248C254 236 270 238 284 248L284 318L16 318Z" fill="#461710" stroke="url(#${uid}-gold)" stroke-width="1.4"/>
        <path d="M16 280C66 258 118 284 174 266C218 252 254 268 284 262L284 318L16 318Z" fill="#2a0d09" stroke="#ffad87" stroke-width="1.2"/>`;

    // 丁: Ornate Multi-Petal Sacred Lotus Lantern, Starry Milky Way & Shimmering Reflections
    case '丁':
      return `
        ${_haloAndCloudsSvg(uid, 150, 154)}
        <!-- Milky Way Star Arc -->
        <path d="M32 78Q150 38 268 88" fill="none" stroke="url(#${uid}-gold)" stroke-width="1.1" stroke-dasharray="2 6" opacity="0.72"/>
        <!-- Water Ripples -->
        <ellipse cx="150" cy="264" rx="98" ry="15" fill="none" stroke="url(#${uid}-gold)" stroke-width="1.2" opacity="0.58"/>
        <ellipse cx="150" cy="264" rx="64" ry="9" fill="none" stroke="#ffb490" stroke-width="1.3" opacity="0.82"/>
        <ellipse cx="150" cy="264" rx="30" ry="4.5" fill="url(#${uid}-gold)" opacity="0.55"/>
        <!-- Sacred Flame Core -->
        <path d="M150 92C172 122 182 146 182 168C182 188 168 202 150 202C132 202 118 188 118 168C118 146 128 122 150 92Z" fill="url(#${uid}-gold)"/>
        <path d="M150 118C163 138 168 154 168 168C168 180 160 189 150 189C140 189 132 180 132 168C132 154 137 138 150 118Z" fill="#fff8df"/>
        <!-- Multi-Petal Sculpted Lotus Throne -->
        <path d="M150 174L168 214L150 226L132 214Z" fill="#f07c5e" stroke="url(#${uid}-gold)" stroke-width="1.2"/>
        <path d="M114 188C128 184 140 196 148 222C128 220 114 208 114 188Z" fill="#d95b43" stroke="url(#${uid}-gold)" stroke-width="1.2"/>
        <path d="M186 188C172 184 160 196 152 222C172 220 186 208 186 188Z" fill="#d95b43" stroke="url(#${uid}-gold)" stroke-width="1.2"/>
        <path d="M88 208C108 200 128 210 148 226C122 234 98 226 88 208Z" fill="#9e3528" stroke="url(#${uid}-gold)" stroke-width="1.2"/>
        <path d="M212 208C192 200 172 210 152 226C178 234 202 226 212 208Z" fill="#9e3528" stroke="url(#${uid}-gold)" stroke-width="1.2"/>`;

    // 戊: 4-Tier Qinglu & Gold-Ochre Imperial Mountain Range, Sunlit Cliff Facets & Waterfall
    case '戊':
      return `
        ${_haloAndCloudsSvg(uid, 162, 116)}
        <circle cx="216" cy="88" r="26" fill="#fff2c8" opacity="0.9"/>
        <!-- Far Mountain -->
        <path d="M16 266L66 174L112 212L162 92L224 184L256 152L284 266Z" fill="#3a2b14" stroke="url(#${uid}-gold)" stroke-width="1.6" stroke-linejoin="round"/>
        <!-- Sunlit Gold-Foil Cliff Facets (金碧皴法) -->
        <polygon points="162,92 198,188 158,216" fill="url(#${uid}-gold)" opacity="0.46"/>
        <polygon points="66,174 92,226 62,240" fill="url(#${uid}-gold)" opacity="0.34"/>
        <polygon points="256,152 276,228 246,236" fill="url(#${uid}-gold)" opacity="0.34"/>
        <!-- Mid Qinglu Jade-Ochre Ridge -->
        <path d="M16 294L88 198L138 242L202 168L284 294Z" fill="#241c0e" stroke="#f0cc74" stroke-width="1.3"/>
        <polygon points="202,168 234,254 196,266" fill="url(#${uid}-gold)" opacity="0.28"/>
        <!-- Cascading Silver-Gold Waterfall & Cloud Sea -->
        <path d="M160 138C165 178 154 214 166 268" fill="none" stroke="#fff5d4" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M22 256C74 242 126 262 182 246C226 234 256 248 280 242" fill="none" stroke="url(#${uid}-gold)" stroke-width="1.6" opacity="0.78"/>
        <path d="M16 282C82 268 148 290 216 274C248 266 268 274 284 272L284 318L16 318Z" fill="#151008"/>`;

    // 己: Lush Golden-Jade Terraced Valleys, Winding Silver River & Blossoming Spring Sprout
    case '己':
      return `
        ${_haloAndCloudsSvg(uid, 150, 122)}
        <circle cx="150" cy="108" r="32" fill="#fff2c8" opacity="0.9"/>
        <!-- Golden Terraced Hills -->
        <path d="M16 212C82 188 152 222 284 194L284 318L16 318Z" fill="#332a14" stroke="url(#${uid}-gold)" stroke-width="1.3"/>
        <path d="M16 240C96 218 168 248 284 222L284 318L16 318Z" fill="#46391b" stroke="#f3d88c" stroke-width="1.3"/>
        <path d="M16 270C108 248 186 278 284 252L284 318L16 318Z" fill="#231d0e" stroke="url(#${uid}-gold)" stroke-width="1.4"/>
        <!-- Winding Nourishing Stream -->
        <path d="M148 214C122 232 178 252 136 286C116 302 152 312 176 318" fill="none" stroke="#9be4ff" stroke-width="3.2" stroke-linecap="round" opacity="0.78"/>
        <!-- Radiant Jade-Gold Sprout & Blossom -->
        <path d="M150 222V148" stroke="#7fe8b0" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M150 194C124 176 102 182 92 196C114 208 136 204 150 194Z" fill="#7fe8b0" stroke="url(#${uid}-gold)" stroke-width="1"/>
        <path d="M150 178C176 160 198 166 208 180C186 192 164 188 150 178Z" fill="url(#${uid}-gold)"/>
        <circle cx="150" cy="140" r="9" fill="#fff5d4" stroke="url(#${uid}-gold)" stroke-width="1.5"/>`;

    // 庚: Engraved Imperial Star-Forged Sword, Double Octagram Astrolabe & Dragon Crossguard
    case '庚':
      return `
        ${_haloAndCloudsSvg(uid, 150, 156)}
        <!-- Double Sacred Geometric Star Astrolabe -->
        <polygon points="150,72 174,132 234,156 174,180 150,240 126,180 66,156 126,132" fill="none" stroke="url(#${uid}-gold)" stroke-width="1.2" opacity="0.72"/>
        <polygon points="92,98 150,122 208,98 184,156 208,214 150,190 92,214 116,156" fill="none" stroke="#dce8ff" stroke-width="0.95" opacity="0.48"/>
        <!-- Forged Celestial Blade -->
        <polygon points="150,56 166,204 150,226 134,204" fill="#f2f7ff" stroke="url(#${uid}-gold)" stroke-width="1.6"/>
        <polygon points="150,56 166,204 150,220" fill="#bfd0ea" opacity="0.55"/>
        <line x1="150" y1="64" x2="150" y2="214" stroke="#ffffff" stroke-width="1.5"/>
        <!-- Ornate Dragon-Wing Crossguard & Pommel -->
        <path d="M104 198C122 190 136 194 150 202C164 194 178 190 196 198C184 212 168 216 150 212C132 216 116 212 104 198Z" fill="url(#${uid}-gold)" stroke="#fff5d4" stroke-width="1"/>
        <rect x="145" y="212" width="10" height="36" rx="3" fill="#7c6028" stroke="url(#${uid}-gold)" stroke-width="1.3"/>
        <circle cx="150" cy="255" r="7.5" fill="url(#${uid}-gold)" stroke="#fff5d4" stroke-width="1"/>`;

    // 辛: 12-Facet Starlight Jade-Diamond Crystal on 8-Petal Golden Lotus Throne
    case '辛':
      return `
        ${_haloAndCloudsSvg(uid, 150, 144)}
        <!-- Multi-Faceted Celestial Gem -->
        <polygon points="150,74 196,128 178,196 122,196 104,128" fill="#d8ecff" fill-opacity="0.28" stroke="#ffffff" stroke-width="1.7"/>
        <polygon points="150,74 174,128 150,196 126,128" fill="#ffffff" fill-opacity="0.38" stroke="url(#${uid}-gold)" stroke-width="1.2"/>
        <polygon points="104,128 126,128 122,196" fill="#8ab8f0" fill-opacity="0.26"/>
        <polygon points="196,128 174,128 178,196" fill="#fae29c" fill-opacity="0.22"/>
        <line x1="104" y1="128" x2="196" y2="128" stroke="#ffffff" stroke-width="1.2" opacity="0.88"/>
        <!-- 8-Petal Golden Lotus Pedestal -->
        <path d="M92 208C114 194 134 202 150 214C166 202 186 194 208 208C190 228 170 234 150 234C130 234 110 228 92 208Z" fill="url(#${uid}-gold)" stroke="#fff5d6" stroke-width="1.1"/>
        <path d="M112 202C128 192 140 198 150 210C160 198 172 192 188 202" fill="none" stroke="#fff7de" stroke-width="1.2"/>
        <ellipse cx="150" cy="256" rx="84" ry="11" fill="none" stroke="#c4dfff" stroke-width="1.2" opacity="0.68"/>
        <ellipse cx="150" cy="256" rx="46" ry="5.5" fill="none" stroke="url(#${uid}-gold)" stroke-width="1.1" opacity="0.78"/>`;

    // 壬: Multi-Crest Sapphire & Gold-Leaf Great Wave, Starry Milky Way & Full Moon
    case '壬':
      return `
        ${_haloAndCloudsSvg(uid, 202, 98)}
        <circle cx="202" cy="98" r="32" fill="#fff7e2"/>
        <!-- Starry Milky Way Sweep -->
        <path d="M28 74C92 92 142 132 224 168" fill="none" stroke="url(#${uid}-gold)" stroke-width="1.2" stroke-dasharray="3 5" opacity="0.62"/>
        <!-- Dramatic Sculpted Great Wave -->
        <path d="M16 226C52 162 118 148 162 182C132 180 112 202 122 224C136 250 184 244 224 208C248 188 268 190 284 206L284 318L16 318Z" fill="#0f3c68" stroke="#9cd8ff" stroke-width="1.7"/>
        <path d="M44 196C76 168 118 164 148 180" fill="none" stroke="url(#${uid}-gold)" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M16 258C70 232 124 268 182 244C226 226 256 242 284 234L284 318L16 318Z" fill="#092544" stroke="url(#${uid}-gold)" stroke-width="1.5"/>
        <path d="M16 286C84 268 152 294 224 276C252 268 270 274 284 272L284 318L16 318Z" fill="#05162b" stroke="#7ec8ff" stroke-width="1.1"/>
        <!-- Golden Foam Pearls -->
        <g fill="#fff6d8">
          <circle cx="158" cy="176" r="4.5"/><circle cx="172" cy="186" r="3"/><circle cx="144" cy="168" r="2.6"/>
          <circle cx="222" cy="202" r="3.5"/><circle cx="102" cy="164" r="3"/>
        </g>`;

    // 癸: Cascading Emerald Willow, Faceted Spring Dewdrop Prism & Aurora Pond Ripples
    case '癸':
    default:
      return `
        ${_haloAndCloudsSvg(uid, 160, 156)}
        <!-- Iridescent Aurora Arcs -->
        <path d="M42 94Q150 50 258 100" fill="none" stroke="#96e6ff" stroke-width="2.2" opacity="0.58"/>
        <path d="M58 112Q150 72 242 116" fill="none" stroke="url(#${uid}-gold)" stroke-width="1.5" opacity="0.68"/>
        <!-- Graceful Weeping Willow Fronds -->
        <g fill="none" stroke="#7fe2cb" stroke-width="1.6" stroke-linecap="round" opacity="0.82">
          <path d="M58 54C84 108 82 168 68 228"/>
          <path d="M88 50C108 104 106 158 96 212"/>
          <path d="M116 54C130 96 128 140 122 182"/>
        </g>
        <!-- Crystalline Dewdrop Prism -->
        <path d="M166 106C188 138 200 162 200 182C200 201 185 216 166 216C147 216 132 201 132 182C132 162 144 138 166 106Z" fill="#a4e6ff" fill-opacity="0.36" stroke="#ffffff" stroke-width="1.8"/>
        <path d="M166 106L182 182L166 216L150 182Z" fill="#ffffff" fill-opacity="0.28" stroke="url(#${uid}-gold)" stroke-width="1"/>
        <circle cx="156" cy="170" r="5.5" fill="#ffffff" opacity="0.92"/>
        <!-- Concentric Mirror Lake Ripples -->
        <ellipse cx="166" cy="252" rx="92" ry="14" fill="none" stroke="#9ae0ff" stroke-width="1.3" opacity="0.72"/>
        <ellipse cx="166" cy="252" rx="56" ry="8" fill="none" stroke="url(#${uid}-gold)" stroke-width="1.3" opacity="0.86"/>
        <ellipse cx="166" cy="252" rx="22" ry="3.5" fill="#ffffff" opacity="0.55"/>`;
  }
}

/**
 * Render bức tranh lụa khắc vàng Đông Phương (300×360) cho Nhật Chủ `gan`.
 */
export function renderArchetypeSvg(gan) {
  const info = getArchetypeInfo(gan);
  const p = info.pal;
  const uid = 'arch-' + (gan ? gan.charCodeAt(0).toString(16) : '0');

  return `<svg class="vs-totem-svg" viewBox="0 0 300 360" width="300" height="360" role="img" aria-label="Linh tượng ${_esc(info.vi)} — ${_esc(info.title)}">
    <defs>
      <linearGradient id="${uid}-bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${p.bg0}"/>
        <stop offset="56%" stop-color="${p.bg1}"/>
        <stop offset="100%" stop-color="${p.bg2}"/>
      </linearGradient>
      <linearGradient id="${uid}-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fff3cc"/>
        <stop offset="48%" stop-color="${p.gold}"/>
        <stop offset="100%" stop-color="#a8802a"/>
      </linearGradient>
      <radialGradient id="${uid}-sun" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${p.gold}" stop-opacity="0.95"/>
        <stop offset="48%" stop-color="${p.accent}" stop-opacity="0.42"/>
        <stop offset="100%" stop-color="${p.bg1}" stop-opacity="0"/>
      </radialGradient>
      <clipPath id="${uid}-arch">
        <path d="M18,52 A132,132 0 0,1 282,52 L282,308 Q282,320 270,320 L30,320 Q18,320 18,308 Z"/>
      </clipPath>
    </defs>

    <!-- Outer lacquer silk mat + gold-foil double frame -->
    <rect x="4" y="4" width="292" height="352" rx="16" fill="${p.bg0}" stroke="url(#${uid}-gold)" stroke-width="1.6"/>
    <rect x="10" y="10" width="280" height="340" rx="12" fill="none" stroke="url(#${uid}-gold)" stroke-width="0.75" opacity="0.48"/>

    <!-- Clipped Imperial Arch Painting -->
    <g clip-path="url(#${uid}-arch)">
      <rect x="16" y="16" width="268" height="308" fill="url(#${uid}-bg)"/>
      <!-- Ambient stardust -->
      <g fill="#fff6db" opacity="0.72">
        <circle cx="52" cy="68" r="1.3"/><circle cx="88" cy="48" r="1.7"/><circle cx="136" cy="56" r="1.1"/>
        <circle cx="244" cy="64" r="1.5"/><circle cx="260" cy="118" r="1.2"/><circle cx="44" cy="132" r="1.4"/>
      </g>
      ${_sceneMotifSvg(info.gan, uid)}
    </g>

    <!-- Imperial Arch Gold Rim -->
    <path d="M18,52 A132,132 0 0,1 282,52 L282,308 Q282,320 270,320 L30,320 Q18,320 18,308 Z" fill="none" stroke="url(#${uid}-gold)" stroke-width="1.5"/>

    <!-- Top Heavenly Stem Medallion -->
    <circle cx="150" cy="36" r="21" fill="${p.bg0}" stroke="url(#${uid}-gold)" stroke-width="1.6"/>
    <text x="150" y="37" text-anchor="middle" dominant-baseline="central" font-family="'Noto Serif SC',serif" font-size="22" font-weight="700" fill="url(#${uid}-gold)">${_esc(info.gan)}</text>

    <!-- Cinnabar Seal Stamp -->
    <g transform="translate(236, 272)">
      <rect width="32" height="32" rx="4" fill="#b6382a" stroke="#f7e3b5" stroke-width="0.9"/>
      <text x="16" y="16.5" text-anchor="middle" dominant-baseline="central" font-family="'Noto Serif SC',serif" font-size="15" font-weight="700" fill="#fff5e0">${_esc(info.wx)}</text>
    </g>

    <!-- Bottom Caption Plaque -->
    <text x="150" y="340" text-anchor="middle" font-family="'Noto Serif SC','Be Vietnam Pro',serif" font-size="12.5" font-weight="600" letter-spacing="2.5" fill="url(#${uid}-gold)">${_esc(info.emblemZh)} · ${_esc(info.vi.toUpperCase())}</text>
  </svg>`;
}
