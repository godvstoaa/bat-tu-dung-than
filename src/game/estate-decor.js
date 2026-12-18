// City estate furniture overrides:
//  - `est_save.o` (≤ 64 chars): base-25 digits packing two five-state slots
//    (default, 3 designs, or stored away).
//  - `est_save.k` (≤ 512 chars): sparse furniture kind overrides (`k<idx><a-l>,...`)
//    letting owners swap any slot to another compatible typology with full server sync.
const PREFIX = 'p';
const ALPHABET = '0123456789abcdefghijklmno';
export const ESTATE_STYLE_LABELS = [
  'Á Đông · gỗ trắc và sơn mài',
  'Âu cổ · óc chó và đồng cổ',
  'Đương đại · đá vân mây và tần bì',
];
export const ESTATE_DEFAULT = 0, ESTATE_REMOVED = 4;
export const validEstateOptions = (s) => typeof s === 'string' && (!s || (s.length <= 64 && /^p[0-9a-o]+$/.test(s)));

export function estateSlotChoice(s, index) {
  if (!Number.isSafeInteger(index) || index < 0 || s?.[0] !== PREFIX) return ESTATE_DEFAULT;
  const n = ALPHABET.indexOf(s[1 + Math.floor(index / 2)] || '0');
  return n < 0 ? ESTATE_DEFAULT : index % 2 ? Math.floor(n / 5) : n % 5;
}

export function changeEstateSlot(s, index, value) {
  if (!Number.isSafeInteger(index) || index < 0 || index >= 126 || !Number.isInteger(value) || value < 0 || value > 4) return null;
  const digits = validEstateOptions(s) && s ? [...s.slice(1)] : [];
  const at = Math.floor(index / 2);
  while (digits.length <= at) digits.push('0');
  const n = ALPHABET.indexOf(digits[at]);
  digits[at] = ALPHABET[index % 2 ? n % 5 + value * 5 : Math.floor(n / 5) * 5 + value];
  while (digits.at(-1) === '0') digits.pop();
  return digits.length ? PREFIX + digits.join('') : '';
}

export const ESTATE_PROP_KINDS = [
  'seat', 'desk', 'cabinet', 'bed', 'lantern', 'vase',
  'screen', 'planter', 'chime', 'teatable', 'altar', 'bookshelf',
];

export const ESTATE_PROP_ACTIONS = {
  seat: { name: 'Ghế tựa', label: 'Ngồi nghỉ', description: 'Mặt ghế và vị trí tựa đặt theo hướng sáng của gian, ngồi xuống giúp hồi sức.' },
  desk: { name: 'Án thư', label: 'Đọc & chép kinh', description: 'Án viết tựa vách vững, bày nghiên mực và quyển thư.' },
  cabinet: { name: 'Tủ lưu vật', label: 'Mở tủ', description: 'Cánh tủ xoay quanh bản lề đồng thật, lộ kệ gỗ bên trong.' },
  bed: { name: 'Giường nghỉ', label: 'Nghỉ trên giường', description: 'Đầu giường tựa vách tĩnh tránh trục cửa, đệm gối êm ái.' },
  lantern: { name: 'Đèn chân', label: 'Bật / tắt đèn', description: 'Thắp sáng trực tiếp một khoảng gian bằng ánh vàng ấm.' },
  vase: { name: 'Bình gốm', label: 'Xoay ngắm bình', description: 'Xoay bình để thưởng ngoạn men gốm và hoa văn các mặt.' },
  screen: { name: 'Bình phong', label: 'Chỉnh góc bình phong', description: 'Xoay cánh bình phong điều tiết luồng sáng và hóa giải trực xung.' },
  planter: { name: 'Chậu cây', label: 'Tưới cây', description: 'Tưới nước dưỡng mộc khí, cành lá rung nhẹ phản hồi.' },
  chime: { name: 'Giá chuông', label: 'Gõ chuông gió', description: 'Khánh đồng đung đưa và ngân vang tiếng chuông thanh thoát.' },
  teatable: { name: 'Bàn trà đạo', label: 'Pha ấm trà', description: 'Thưởng trà tại bàn thấp chạm khắc tinh xảo, tĩnh tâm tụ khí.' },
  altar: { name: 'Hương án', label: 'Thắp tuần hương', description: 'Hương án tựa sơn hướng minh đường, thắp trầm tỏa ánh đỏ ấm.' },
  bookshelf: { name: 'Tàng thư giá', label: 'Đọc cổ thư', description: 'Giá sách & cổ vật nhiều ngăn, mở đọc một đoạn cổ văn kinh điển.' },
};

/** Chủng loại đồ tương thích có thể thay thế vào ô `slot` mà không vượt khuôn quá cỡ. */
export function compatiblePropKinds(slot) {
  const maxW = Math.max(Number(slot?.w) || 0.7, Number(slot?.d) || 0.7);
  const foot = {
    seat: 0.96, desk: 1.72, cabinet: 1.30, bed: 2.30, lantern: 0.60, vase: 0.52,
    screen: 2.02, planter: 0.92, chime: 0.71, teatable: 1.28, altar: 1.72, bookshelf: 1.52,
  };
  const limit = maxW + 0.35;
  const list = ESTATE_PROP_KINDS.filter((k) => k === slot?.kind || foot[k] <= limit);
  return list.length ? list : [slot?.kind || 'lantern'];
}

export function resolveSlotKind(slot, kindOverrides) {
  const raw = kindOverrides && slot?.index != null ? kindOverrides[slot.index] ?? kindOverrides[String(slot.index)] : null;
  if (typeof raw === 'string' && ESTATE_PROP_KINDS.includes(raw)) return raw;
  return slot?.kind || 'seat';
}

export const ESTATE_KIND_MAX_LEN = 512;
const KIND_PREFIX = 'k';
const KIND_TO_CHAR = new Map(ESTATE_PROP_KINDS.map((k, i) => [k, String.fromCharCode(97 + i)]));
const CHAR_TO_KIND = new Map(ESTATE_PROP_KINDS.map((k, i) => [String.fromCharCode(97 + i), k]));
const KIND_RE = /^k(?:(?:0|[1-9]\d{0,2})[a-l])(?:,(?:0|[1-9]\d{0,2})[a-l])*$/;

export function validEstateKinds(s) {
  if (typeof s !== 'string') return false;
  if (!s) return true;
  if (s.length > ESTATE_KIND_MAX_LEN || !KIND_RE.test(s)) return false;
  const seen = new Set();
  for (const part of s.slice(1).split(',')) {
    const idx = Number(part.slice(0, -1));
    if (!Number.isInteger(idx) || idx < 0 || idx >= 126 || seen.has(idx)) return false;
    seen.add(idx);
  }
  return true;
}

export function encodeEstateKinds(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return '';
  const entries = [];
  for (const [rawKey, kind] of Object.entries(map)) {
    if (!/^(?:0|[1-9]\d{0,2})$/.test(rawKey)) continue;
    const idx = Number(rawKey);
    if (!Number.isSafeInteger(idx) || idx < 0 || idx >= 126) continue;
    const ch = typeof kind === 'string' ? KIND_TO_CHAR.get(kind) : null;
    if (!ch) continue;
    entries.push([idx, ch]);
  }
  if (!entries.length) return '';
  entries.sort((a, b) => a[0] - b[0]);
  let out = KIND_PREFIX;
  for (let i = 0; i < entries.length; i++) {
    const tok = (i ? ',' : '') + entries[i][0] + entries[i][1];
    if (out.length + tok.length > ESTATE_KIND_MAX_LEN) break;
    out += tok;
  }
  return out.length > 1 ? out : '';
}

export function decodeEstateKinds(s) {
  if (!s || !validEstateKinds(s)) return {};
  const out = {};
  for (const part of s.slice(1).split(',')) {
    const idx = Number(part.slice(0, -1));
    const kind = CHAR_TO_KIND.get(part.at(-1));
    if (kind) out[idx] = kind;
  }
  return out;
}
