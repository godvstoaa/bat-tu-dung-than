// ============================================================================
//  TEST SUITE: Hệ Thống Danh Hiệu Đa Nhiệm Vụ (54 danh hiệu · 8 nhóm · VC-037)
//  Kiểm phủ: game/titles-state.js, game/titles-data.js, game/titles-core.js,
//  game/titles-ui.js, game/titles.css, game/state.js, game/protocol.js, game/net.js
//  Chạy: node scripts/test-game-titles.mjs
// ============================================================================
import assert from 'node:assert/strict';
import * as S from '../src/game/state.js';
import * as P from '../src/game/protocol.js';
import { createNet } from '../src/game/net.js';
import { cloudBody, hasBirth } from '../src/game/auth-core.js';
import { PHAP } from '../src/game/realm.js';
import {
  DEFAULT_TITLE_ID,
  FORBIDDEN_BIRTH_KEYS,
  TITLES_MAX_UNLOCKED,
  isSafeTitleKey,
  freshTitlesState,
  sanitizeTitlesState,
  titlesState,
  isTitleUnlocked,
  unlockTitle,
  equipTitle,
  equipTitleId,
  setShowOverhead,
  unseenTitleCount,
  markAllTitlesSeen,
} from '../src/game/titles-state.js';
import {
  TITLE_NAME_MAX_LEN,
  TITLE_RARITY,
  TITLE_CATEGORIES,
  TITLES_CATALOG,
  EIGHT_HALL_IDS,
  ALL_CAREER_QUEST_IDS,
  SCARE_WORDS_RE,
  HANZI_RE,
  IOS_BANNED_RE,
  BANNED_VI_WORDS_RE,
  cleanTitleText,
  findTitleById,
  findTitleByName,
  titleText,
  categoryText,
  titleMetaByName,
  displayPeerTitle,
} from '../src/game/titles-data.js';
import {
  SAVED_UNLOCK_ALLOWED_KINDS,
  legacyTitleForXp,
  checkTitleProgress,
  evaluateTitles,
  activeTitle,
  listTitlesWithProgress,
  serverVerifyTitle,
} from '../src/game/titles-core.js';
import {
  TITLE_WIRE_RETRY_MS,
  sanitizeTitleVi,
  syncOverheadNameTag,
  titlesBody,
  createTitlesBridge,
} from '../src/game/titles-ui.js';
import { tx, registerLangPack, clearTxCache } from '../src/game/i18n.js';
import packEn from '../src/game/i18n/pack-en.js';
import packZh from '../src/game/i18n/pack-zh.js';

registerLangPack('en', packEn);
registerLangPack('zh', packZh);

let passed = 0;
const pending = [];
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('✓', name);
  } catch (e) {
    console.error('✗', name, '\n ', e.stack || e.message);
    process.exitCode = 1;
  }
}
function testAsync(name, fn) {
  pending.push((async () => {
    try {
      await fn();
      passed += 1;
      console.log('✓', name);
    } catch (e) {
      console.error('✗', name, '\n ', e.stack || e.message);
      process.exitCode = 1;
    }
  })());
}

function memStore() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    _m: m,
  };
}

// Stub DOM tối giản để kiểm thử thuần Node cho titlesBody & syncOverheadNameTag
function createMiniDoc() {
  class MiniEl {
    constructor(tag, ownerDocument) {
      this.tagName = String(tag).toUpperCase();
      this.nodeType = 1;
      this.ownerDocument = ownerDocument;
      this.parentNode = null;
      this.children = [];
      this.attributes = new Map();
      this.dataset = {};
      this.style = {};
      this.className = '';
      this.id = '';
      this.hidden = false;
      this.disabled = false;
      this.tabIndex = 0;
      this._text = '';
      this.onclick = null;
      this.onkeydown = null;
    }
    get childNodes() { return this.children; }
    get textContent() {
      if (this.children.length === 0) return this._text;
      return this.children.map((c) => c.textContent).join('');
    }
    set textContent(v) {
      this.children = [];
      this._text = String(v ?? '');
    }
    setAttribute(k, v) {
      const val = String(v ?? '');
      this.attributes.set(k, val);
      if (k === 'id') this.id = val;
      if (k === 'class') this.className = val;
      if (k === 'hidden') this.hidden = true;
      if (k === 'disabled') this.disabled = true;
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        this.dataset[camel] = val;
      }
    }
    getAttribute(k) { return this.attributes.has(k) ? this.attributes.get(k) : null; }
    hasAttribute(k) { return this.attributes.has(k); }
    removeAttribute(k) {
      this.attributes.delete(k);
      if (k === 'hidden') this.hidden = false;
      if (k === 'disabled') this.disabled = false;
    }
    append(...nodes) {
      for (const raw of nodes) {
        const child = typeof raw === 'string'
          ? Object.assign(new MiniEl('#text', this.ownerDocument), { nodeType: 3, _text: raw })
          : raw;
        if (!child) continue;
        child.parentNode = this;
        this.children.push(child);
      }
    }
    appendChild(n) { this.append(n); return n; }
    replaceChildren(...nodes) { this.children = []; this._text = ''; this.append(...nodes); }
    querySelectorAll(sel) {
      const out = [];
      const matchOne = (el) => {
        if (el.nodeType !== 1) return false;
        if (sel.startsWith('.')) {
          const cls = sel.slice(1);
          return el.className.split(/\s+/).includes(cls);
        }
        if (sel.startsWith('#')) return el.id === sel.slice(1);
        if (sel.startsWith('[data-') && sel.endsWith(']')) {
          const body = sel.slice(1, -1);
          const [attr, rawVal] = body.split('=');
          if (!el.hasAttribute(attr)) return false;
          if (rawVal === undefined) return true;
          return el.getAttribute(attr) === rawVal.replace(/^["']|["']$/g, '');
        }
        return el.tagName.toLowerCase() === sel.toLowerCase();
      };
      const walk = (node) => {
        for (const ch of node.children || []) {
          if (matchOne(ch)) out.push(ch);
          walk(ch);
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    focus() {}
    scrollIntoView() {}
  }
  const doc = {
    createElement: (tag) => new MiniEl(tag, doc),
    getElementById: () => null,
  };
  return doc;
}

const IOS_PROMPT_BANNED_RE = /xin xăm|bói|giải hạn|đổi vận|phúc khí|sổ mệnh/iu;

// ----------------------------------------------------------------------------
// 1. Kiểm kê danh mục, chuẩn NFC <= 24 ký tự, từ vựng an toàn & chế độ iOS
// ----------------------------------------------------------------------------
test('Danh mục >= 36 danh hiệu (54 danh hiệu), phủ đủ 8 nhóm nhiệm vụ/lối chơi, khóa hợp lệ duy nhất', () => {
  assert.ok(TITLES_CATALOG.length >= 36, `Cần >= 36 danh hiệu, đang có ${TITLES_CATALOG.length}`);
  assert.equal(TITLES_CATALOG.length, 54);
  assert.equal(TITLE_CATEGORIES.length, 8);

  const seenIds = new Set();
  const seenNames = new Set();
  const catCounts = new Map(TITLE_CATEGORIES.map((c) => [c.id, 0]));

  for (const def of TITLES_CATALOG) {
    assert.ok(isSafeTitleKey(def.id), `Id không an toàn: ${def.id}`);
    assert.ok(!seenIds.has(def.id), `Trùng id danh hiệu: ${def.id}`);
    seenIds.add(def.id);

    assert.ok(!seenNames.has(def.name), `Trùng tên danh hiệu: ${def.name}`);
    seenNames.add(def.name);

    assert.ok(catCounts.has(def.category), `Nhóm lạ: ${def.category}`);
    catCounts.set(def.category, catCounts.get(def.category) + 1);

    assert.ok(def.rarity >= 1 && def.rarity <= 5 && TITLE_RARITY[def.rarity], `Rarity sai ở ${def.id}`);
    assert.equal(findTitleById(def.id), def);
    assert.equal(findTitleByName(def.name), def);
    assert.equal(findTitleByName(def.nameIos), def);
  }

  for (const [catId, cnt] of catCounts.entries()) {
    assert.ok(cnt >= 5, `Nhóm ${catId} cần >= 5 danh hiệu, đang có ${cnt}`);
  }
});

test('100% tên danh hiệu <= 24 ký tự NFC, khớp P.cleanTitle(name) === name, 0 chữ Hán, 0 từ hù dọa, 0 từ cấm Anh-Việt & 0 từ cấm iOS khi !divination', () => {
  for (const cat of TITLE_CATEGORIES) {
    for (const field of [cat.name, cat.nameIos, cat.desc, cat.descIos]) {
      assert.equal( field, field.normalize('NFC'));
      assert.ok(!HANZI_RE.test(field), `Chữ Hán lọt vào nhóm ${cat.id}: ${field}`);
      assert.ok(!SCARE_WORDS_RE.test(field), `Từ hù dọa lọt vào nhóm ${cat.id}: ${field}`);
      assert.ok(!BANNED_VI_WORDS_RE.test(field), `Từ tiếng Anh cấm lọt vào nhóm ${cat.id}: ${field}`);
    }
    const iosCat = categoryText(cat, false);
    assert.ok(!IOS_PROMPT_BANNED_RE.test(iosCat.name) && !IOS_BANNED_RE.test(iosCat.name), `Tên nhóm iOS vi phạm: ${iosCat.name}`);
    assert.ok(!IOS_PROMPT_BANNED_RE.test(iosCat.desc) && !IOS_BANNED_RE.test(iosCat.desc), `Mô tả nhóm iOS vi phạm: ${iosCat.desc}`);
  }

  for (const def of TITLES_CATALOG) {
    for (const nm of [def.name, def.nameIos]) {
      const nfc = nm.normalize('NFC');
      assert.equal(nm, nfc, `Chưa chuẩn NFC: ${nm}`);
      assert.ok(nm.length >= 1 && nm.length <= TITLE_NAME_MAX_LEN, `Độ dài tên > 24: ${nm} (${nm.length})`);
      assert.ok(Array.from(nm).length <= TITLE_NAME_MAX_LEN, `Số codepoint > 24: ${nm}`);
      assert.equal(P.cleanTitle(nm), nm, `P.cleanTitle làm biến đổi tên "${nm}" -> "${P.cleanTitle(nm)}"`);
      assert.equal(cleanTitleText(nm), nm);
    }

    for (const txt of [def.name, def.nameIos, def.desc, def.descIos, def.hint, def.hintIos]) {
      assert.ok(!HANZI_RE.test(txt), `Chữ Hán trong ${def.id}: ${txt}`);
      assert.ok(!SCARE_WORDS_RE.test(txt), `Từ hù dọa trong ${def.id}: ${txt}`);
      assert.ok(!BANNED_VI_WORDS_RE.test(txt), `Từ cấm BANNED_VI_WORDS_RE trong ${def.id}: ${txt}`);
    }

    const iosTxt = titleText(def, false);
    for (const [k, val] of Object.entries(iosTxt)) {
      assert.ok(!IOS_PROMPT_BANNED_RE.test(val), `Từ cấm iOS (${k}) ở ${def.id}: ${val}`);
      assert.ok(!IOS_BANNED_RE.test(val), `Từ cấm mở rộng iOS (${k}) ở ${def.id}: ${val}`);
    }
  }

  // Kiểm thêm qua bộ lọc UI sanitizeTitleVi và bản dịch đa ngôn ngữ EN/ZH
  const scrubbed = sanitizeTitleVi('Xin xăm bói giải hạn đổi vận Phúc Khí Sổ Mệnh Âm Đức NPC VIP', false);
  assert.ok(!IOS_PROMPT_BANNED_RE.test(scrubbed) && !BANNED_VI_WORDS_RE.test(scrubbed));

  clearTxCache();
  const vnRe = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;
  for (const def of TITLES_CATALOG) {
    const en = tx(def.name, 'en');
    const zh = tx(def.name, 'zh');
    assert.ok(en.length > 0 && !vnRe.test(en) && !HANZI_RE.test(en), `Lỗi dịch EN cho ${def.name}: ${en}`);
    assert.ok(zh.length > 0 && !vnRe.test(zh) && HANZI_RE.test(zh), `Lỗi dịch ZH cho ${def.name}: ${zh}`);
  }

  for (const cat of TITLE_CATEGORIES) {
    for (const d of [cat.desc, cat.descIos]) {
      assert.ok(packEn.exact[d], `pack-en.js thiếu desc 1:1 của nhóm ${cat.id}: ${d}`);
      assert.ok(packZh.exact[d], `pack-zh.js thiếu desc 1:1 của nhóm ${cat.id}: ${d}`);
    }
  }
});

// ----------------------------------------------------------------------------
// 2. Kiểm mở khóa ĐẦY ĐỦ cả 8 nhóm danh hiệu (54/54 danh hiệu)
// ----------------------------------------------------------------------------
test('Nhóm 1 (Đạo Hạnh): khớp 100% 5 bậc gốc TITLES + 2 mốc đại thành 1200 & 2500 XP', () => {
  const s = S.createState(new Date('2026-11-24T09:00:00Z'));
  assert.equal(legacyTitleForXp(0).name, S.titleFor(0).name);
  assert.equal(legacyTitleForXp(30).name, S.titleFor(30).name);
  assert.equal(legacyTitleForXp(100).name, S.titleFor(100).name);
  assert.equal(legacyTitleForXp(250).name, S.titleFor(250).name);
  assert.equal(legacyTitleForXp(500).name, S.titleFor(500).name);
  assert.equal(legacyTitleForXp(3000).name, S.titleFor(3000).name);

  const steps = [
    [30, 'dh_khach_quen'],
    [100, 'dh_mon_sinh'],
    [250, 'dh_de_tu'],
    [500, 'dh_tri_am'],
    [1200, 'dh_truong_lao'],
    [2500, 'dh_huyen_mon_dai_su'],
  ];
  for (const [xp, expectedId] of steps) {
    s.xp = xp;
    const newly = evaluateTitles(s, { divination: true, now: 1700000000000 });
    assert.ok(newly.some((x) => x.id === expectedId), `XP=${xp} phải mở ${expectedId}`);
    assert.ok(isTitleUnlocked(s, expectedId));
  }
  // Đánh giá lại lần 2 phải idempotent (không thông báo trùng)
  assert.deepEqual(evaluateTitles(s, { divination: true }), []);
});

test('Nhóm 2 (Hành Trình): Hồi I–V, Tâm Ấn, 3 hướng (Chính Pháp / Thực Nghề / Quyền Biến) & T1/T2/T4', () => {
  // Hồi I..V + Tâm Ấn + T1/T2/T4
  const s = S.createState(new Date('2026-11-24T09:00:00Z'));
  for (const id of ['m01', 'm02', 'm03']) s.saga.done[id] = { approach: 'chinh_phap', at: 1 };
  let newly = evaluateTitles(s).map((x) => x.id);
  assert.ok(newly.includes('ht_hoi_1'));
  assert.ok(!newly.includes('ht_hoi_2'));

  for (const id of ['m04', 'm05', 'm06', 'm07', 'm08']) s.saga.done[id] = { approach: 'chinh_phap', at: 2 };
  newly = evaluateTitles(s).map((x) => x.id);
  assert.ok(newly.includes('ht_hoi_2'));
  assert.ok(newly.includes('ht_chinh_phap'), 'Đủ >= 5 mốc Chính Pháp phải mở ht_chinh_phap');

  for (const id of ['m09', 'm10', 'm11']) s.saga.done[id] = { approach: 'thuc_nghe', at: 3 };
  for (const id of ['m12', 'm13']) s.saga.done[id] = { approach: 'thuc_nghe', at: 4 };
  newly = evaluateTitles(s).map((x) => x.id);
  assert.ok(newly.includes('ht_hoi_3'));
  assert.ok(newly.includes('ht_hoi_4'));
  assert.ok(newly.includes('ht_thuc_nghe'), 'Đủ 5 mốc Thực Nghề phải mở ht_thuc_nghe');

  for (const id of ['m14', 'm15']) s.saga.done[id] = { approach: 'quyen_bien', at: 5 };
  s.saga.threads.inscription = 'Thuận thiên hành đạo, lấy chữ tín dựng thân';
  s.saga.claimed['t1:2026-11-24'] = 1;
  s.saga.claimed['t2:2026-11-24'] = 1;
  s.saga.claimed['t4_tea:2026-11-24'] = 1;
  newly = evaluateTitles(s).map((x) => x.id);
  assert.ok(newly.includes('ht_vien_man'));
  assert.ok(newly.includes('ht_tam_an'));
  assert.ok(newly.includes('ht_khach_quen_t1'));
  assert.ok(newly.includes('ht_tiet_khi_t2'));
  assert.ok(newly.includes('ht_quan_tra_t4'));

  // Kiểm riêng hướng Quyền Biến >= 5 mốc
  const sQb = S.createState(new Date('2026-11-24T09:00:00Z'));
  for (const id of ['m01', 'm02', 'm03', 'm04', 'm05']) sQb.saga.done[id] = { approach: 'quyen_bien', at: 1 };
  assert.ok(evaluateTitles(sQb).some((x) => x.id === 'ht_quyen_bien'));
});

test('Nhóm 3 (Chân Nghề): Q01–Q13 (Q07 Ca Đài, Q09–Q10 hộp cơm đường xa, Q11–Q13 học việc An, 13/13 Đại Sư)', () => {
  const s = S.createState(new Date('2026-11-24T09:00:00Z'));

  // 1 đơn đầu tiên
  let newly = evaluateTitles(s, { careerSummary: { completedQuestIds: ['q01'], totalCompleted: 1 } }).map((x) => x.id);
  assert.deepEqual(newly, ['cn_khoi_nghe']);

  // Bếp mỏ + hộp cơm đường xa Q09–Q10
  newly = evaluateTitles(s, {
    careerSummary: { completedQuestIds: ['q01', 'q02', 'q03', 'q09', 'q10'], totalCompleted: 5 },
  }).map((x) => x.id);
  assert.ok(newly.includes('cn_bep_duong_xa'));

  // Mộc + Thư họa + Đối soát (Q04, Q06, Q08) và Ca Đài (Q07)
  newly = evaluateTitles(s, {
    careerSummary: { completedQuestIds: ['q04', 'q06', 'q07', 'q08'], totalCompleted: 4 },
  }).map((x) => x.id);
  assert.ok(newly.includes('cn_moc_thu_so'));
  assert.ok(newly.includes('cn_ca_dai'));

  // Học việc An mùa mưa (Q11–Q13)
  newly = evaluateTitles(s, {
    careerSummary: { completedQuestIds: ['q11', 'q12', 'q13'], totalCompleted: 3 },
  }).map((x) => x.id);
  assert.ok(newly.includes('cn_mua_mua_an'));
  assert.ok(!isTitleUnlocked(s, 'cn_dai_su_nghe'));

  // Đủ 13/13 đơn -> Đại Sư Chân Nghề
  newly = evaluateTitles(s, {
    careerSummary: { completedQuestIds: [...ALL_CAREER_QUEST_IDS], totalCompleted: 13 },
  }).map((x) => x.id);
  assert.ok(newly.includes('cn_dai_su_nghe'));
});

test('Nhóm 4 (Chuyên Cần): Tân thủ 8/8, 3 việc ngày & Chuỗi 3/7/14 ngày (an toàn khi wardrobe/life === null)', () => {
  const s = S.createState(new Date('2026-11-24T09:00:00Z'));
  assert.equal(s.wardrobe, null);
  assert.equal(s.life, null);
  const p0 = checkTitleProgress('tt_chuoi_3', s);
  assert.equal(Number.isNaN(p0.current), false, 'Không được sinh NaN khi wardrobe/life null');

  s.tutorial = { step: 8, done: true, skipped: false, got: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] };
  s.daily.got.tasksBonus = true;
  s.streak = { count: 3, lastDate: '2026-11-24' };
  let newly = evaluateTitles(s).map((x) => x.id);
  assert.ok(newly.includes('tt_nhap_thanh'));
  assert.ok(newly.includes('tt_viec_ngay'));
  assert.ok(newly.includes('tt_chuoi_3'));
  assert.ok(!newly.includes('tt_chuoi_7'));

  s.wardrobe = { checkin: { streak: 7, bestStreak: 7 } };
  newly = evaluateTitles(s).map((x) => x.id);
  assert.ok(newly.includes('tt_chuoi_7'));

  s.life = { amduc: { streak: 14, score: 5 } };
  newly = evaluateTitles(s).map((x) => x.id);
  assert.ok(newly.includes('tt_chuoi_14'));
});

test('Nhóm 5 (Giải Án): Án sân quán, 10 hồ sơ, Thông Thạo Tám Sảnh >= 60% & Án Cổ 3/8', () => {
  const s = S.createState(new Date('2026-11-24T09:00:00Z'));
  s.caseLog = Array.from({ length: 10 }, (_, i) => ({ kind: i === 0 ? 'npc' : 'desk', id: `c${i}`, total: 80, at: i + 1 }));
  for (const hId of EIGHT_HALL_IDS) {
    s.deskLog[hId] = [0.65];
  }
  s.classical = { c1: 0.7, c2: 0.8, c3: 0.6 };

  let newly = evaluateTitles(s).map((x) => x.id);
  assert.ok(newly.includes('ga_khach_dau'));
  assert.ok(newly.includes('ga_san_quan_10'));
  assert.ok(newly.includes('ga_bat_sanh'));
  assert.ok(newly.includes('ga_an_co_3'));
  assert.ok(!newly.includes('ga_an_co_8'));

  for (let i = 4; i <= 8; i++) s.classical[`c${i}`] = 0.75;
  newly = evaluateTitles(s).map((x) => x.id);
  assert.ok(newly.includes('ga_an_co_8'));
});

test('Nhóm 6 (Cơ Duyên & Nghề): FateQuest 1 lần & chuỗi 7 ngày, Tự lập 50 đồng/tulap50 & Công Hội 3/10 ca', () => {
  const s = S.createState(new Date('2026-11-24T09:00:00Z'));
  s.life = {
    earned: 50,
    fate: { done: '2026-11-24', streak: 7, everPerk: true },
  };
  s.saga.guildSnap.shifts = 3;

  let newly = evaluateTitles(s).map((x) => x.id);
  assert.ok(newly.includes('cd_co_duyen_dau'));
  assert.ok(newly.includes('cd_chuoi_hanh_7'));
  assert.ok(newly.includes('cd_tu_lap_50'));
  assert.ok(newly.includes('cd_cong_hoi_3'));
  assert.ok(!newly.includes('cd_cong_hoi_10'));

  s.saga.guildSnap.shifts = 10;
  newly = evaluateTitles(s).map((x) => x.id);
  assert.ok(newly.includes('cd_cong_hoi_10'));

  // Kiểm mở bằng cờ thành tựu tulap50 kể cả khi life === null
  const sAch = S.createState(new Date('2026-11-24T09:00:00Z'));
  sAch.achievements.tulap50 = 1;
  assert.ok(evaluateTitles(sAch).some((x) => x.id === 'cd_tu_lap_50'));
});

test('Nhóm 7 (Thiện Hành & An Cư): Âm Đức (kể cả sau usedSave), Nhà riêng, Phong thủy >= 75, Biệt Phủ (0..15) & Tiên Phủ (283..291)', () => {
  const s = S.createState(new Date('2026-11-24T09:00:00Z'));
  s.life = { amduc: { score: 16, streak: 4 } };
  s.home = { own: { h: 20, items: [] } };
  let newly = evaluateTitles(s, { homeScore: 78 }).map((x) => x.id);
  assert.ok(newly.includes('th_tam_lanh'));
  assert.ok(!newly.includes('th_dai_thien_duc'));
  assert.ok(newly.includes('th_an_cu'));
  assert.ok(newly.includes('th_minh_duong_75'));
  assert.equal(s.titles.homeScoreMax, 78);

  // Đại thiện đức + giữ mở khóa khi usedSave = true (score về 0)
  const sUsed = S.createState(new Date('2026-11-24T09:00:00Z'));
  sUsed.life = { amduc: { score: 0, streak: 0, usedSave: true } };
  assert.ok(checkTitleProgress('th_dai_thien_duc', sUsed).met);

  // Biệt Phủ (h = 5)
  s.home.own.h = 5;
  newly = evaluateTitles(s).map((x) => x.id);
  assert.ok(newly.includes('th_biet_phu'));
  assert.ok(!newly.includes('th_tien_phu'));

  // Tiên Phủ (h = 288)
  s.home.own.h = 288;
  newly = evaluateTitles(s).map((x) => x.id);
  assert.ok(newly.includes('th_tien_phu'));
});

test('Nhóm 8 (Tu Luyện): Cảnh giới Luyện Khí → Hóa Thần, 3 Pháp Môn tầng 3, Luân Hồi & Phi Thăng', () => {
  const s = S.createState(new Date('2026-11-24T09:00:00Z'));
  s.realm = { idx: 5, tries: 0, last: 1 };
  s.phap = {
    [PHAP[0].id]: 3,
    [PHAP[1].id]: 3,
    [PHAP[2].id]: 3,
  };
  s.incarnation = { chart: { fictional: true, can: 1 }, n: 1, at: 100 };
  s.ascended = { count: 1, at: 200 };

  const newly = evaluateTitles(s).map((x) => x.id);
  for (const id of [
    'tl_luyen_khi',
    'tl_truc_co',
    'tl_kim_dan',
    'tl_nguyen_anh',
    'tl_hoa_than',
    'tl_phap_mon',
    'tl_luan_hoi',
    'tl_phi_thang',
  ]) {
    assert.ok(newly.includes(id), `Thiếu danh hiệu tu luyện: ${id}`);
  }
});

// ----------------------------------------------------------------------------
// 3. Equip, fallback tự động về titleFor(xp), showOverhead, hydrate(), sameSave, hasBirth
// ----------------------------------------------------------------------------
test('equipTitleId, fallback tự động về titleFor(xp), bật/tắt showOverhead & đồng bộ nhãn đầu 3D', () => {
  const s = S.createState(new Date('2026-11-24T09:00:00Z'));
  s.xp = 260; // titleFor(260) === 'Đệ Tử'
  s.ascended = { count: 1, at: 100 };
  evaluateTitles(s);

  // Chưa cố định (equipped === null) -> mặc định tự động rơi về đúng titleFor(xp)
  assert.equal(s.titles.equipped, null);
  assert.equal(activeTitle(s).name, S.titleFor(s.xp).name);
  assert.equal(activeTitle(s).isAuto, true);

  // Chặn đeo danh hiệu chưa mở khóa
  assert.equal(equipTitleId(s, 'cn_dai_su_nghe'), false);
  assert.equal(activeTitle(s).name, 'Đệ Tử');

  // Đeo danh hiệu đã mở -> hiển thị danh hiệu cố định; tháo (null) -> quay về titleFor(xp)
  assert.equal(equipTitleId(s, 'tl_phi_thang'), true);
  assert.equal(activeTitle(s).id, 'tl_phi_thang');
  assert.equal(activeTitle(s).name, 'Chân Nhân Phi Thăng');
  assert.equal(activeTitle(s).rarity, 5);
  assert.equal(activeTitle(s).isAuto, false);

  assert.equal(equipTitleId(s, null), true);
  assert.equal(activeTitle(s).name, S.titleFor(s.xp).name);
  assert.equal(activeTitle(s).isAuto, true);

  // Tắt / bật huy hiệu trên đầu
  assert.equal(activeTitle(s).showOverhead, true);
  assert.equal(setShowOverhead(s, false), false);
  assert.equal(activeTitle(s).showOverhead, false);
  assert.equal(setShowOverhead(s, true), true);
  assert.equal(activeTitle(s).showOverhead, true);

  // Đồng bộ phần tử nhãn đầu 3D (0 XSS, ẩn/hiện theo cờ)
  const doc = createMiniDoc();
  const tag = doc.createElement('div');
  syncOverheadNameTag(tag, 'Mây Thanh', 'Chân Nhân Phi Thăng', 5, '🕊');
  assert.equal(tag._hqHasBadge, true);
  assert.equal(tag._hqBadgeEl.hidden, false);
  assert.match(tag._hqBadgeEl.className, /\br5\b/);
  syncOverheadNameTag(tag, 'Mây Thanh', '', 5, '');
  assert.equal(tag._hqHasBadge, false);
  assert.equal(tag._hqBadgeEl.hidden, true);
});

test('hydrate() roundtrip, 100% không tác dụng phụ khi loadState(), sameSave đồng nhất thứ tự khóa & 0 khóa ngày sinh', () => {
  const now = new Date('2026-11-24T09:00:00Z');
  const store = memStore();

  // 1. Legacy save thiếu khóa titles -> loadState 100% không tác dụng phụ
  const legacyRaw = S.createState(now);
  legacyRaw.phucKhi = 120;
  legacyRaw.xp = 120;
  legacyRaw.achievements = { first_chart: 1 };
  const rawWithoutTitles = JSON.parse(JSON.stringify(legacyRaw));
  delete rawWithoutTitles.titles;
  store.setItem(S.KEY, JSON.stringify(rawWithoutTitles));

  const loadedLegacy = S.loadState(store, now);
  assert.equal(loadedLegacy.phucKhi, 120, 'loadState không được đổi phucKhi');
  assert.equal(loadedLegacy.xp, 120, 'loadState không được đổi xp');
  assert.deepEqual(loadedLegacy.achievements, { first_chart: 1 }, 'loadState không được tự mở thành tựu');
  assert.deepEqual(loadedLegacy.titles, freshTitlesState(), 'loadState khởi tạo khung titles sạch không tự mở khóa ngầm');

  // 2. Roundtrip đầy đủ qua saveState -> loadState
  unlockTitle(loadedLegacy, 'dh_mon_sinh', 1700000001000);
  unlockTitle(loadedLegacy, 'cn_ca_dai', 1700000002000);
  equipTitle(loadedLegacy, 'cn_ca_dai');
  setShowOverhead(loadedLegacy, false);
  loadedLegacy.titles.homeScoreMax = 88;
  assert.ok(S.saveState(loadedLegacy, store));

  const reloaded = S.loadState(store, now);
  assert.equal(reloaded.titles.equipped, 'cn_ca_dai');
  assert.equal(reloaded.titles.showOverhead, false);
  assert.equal(reloaded.titles.homeScoreMax, 88);
  assert.equal(reloaded.titles.unlocked.cn_ca_dai, 1700000002000);
  assert.equal(activeTitle(reloaded).name, 'Người Thắp Đèn Đài');

  // 3. Dữ liệu hỏng / khóa độc không làm sập save, tự kẹp an toàn
  const dirtyRaw = {
    ...JSON.parse(store.getItem(S.KEY)),
    titles: {
      v: 99,
      equipped: 'chua_mo_khoa',
      showOverhead: 0,
      homeScoreMax: 999,
      unlocked: Object.fromEntries(
        Array.from({ length: TITLES_MAX_UNLOCKED + 12 }, (_, i) => [`custom_${String(i).padStart(3, '0')}`, i + 10]),
      ),
      seen: { custom_001: true, ghost_key: true },
    },
  };
  store.setItem(S.KEY, JSON.stringify(dirtyRaw));
  const sanitizedLoad = S.loadState(store, now);
  assert.equal(sanitizedLoad.titles.equipped, null);
  assert.equal(sanitizedLoad.titles.showOverhead, false);
  assert.equal(sanitizedLoad.titles.homeScoreMax, 100);
  assert.equal(Object.keys(sanitizedLoad.titles.unlocked).length, TITLES_MAX_UNLOCKED);
  assert.equal(sanitizedLoad.titles.seen.ghost_key, undefined);

  // 4. Bất biến sameSave (JSON.stringify(cloudBody) đồng nhất 100% bất kể thứ tự mở khóa / thứ tự khóa JSON)
  const devA = S.createState(now);
  unlockTitle(devA, 'tt_chuoi_7', 500);
  unlockTitle(devA, 'cn_khoi_nghe', 500);
  unlockTitle(devA, 'ht_hoi_1', 500);
  equipTitle(devA, 'ht_hoi_1');

  const devB = S.createState(now);
  const scrambledBlob = {
    ...JSON.parse(JSON.stringify(devB)),
    titles: {
      v: 1,
      unlocked: { ht_hoi_1: 500, dh_khach_vang_lai: 1, cn_khoi_nghe: 500, tt_chuoi_7: 500 },
      showOverhead: true,
      seen: { ht_hoi_1: true, dh_khach_vang_lai: true },
      homeScoreMax: 0,
      equipped: 'ht_hoi_1',
    },
  };
  const stB = memStore();
  stB.setItem(S.KEY, JSON.stringify(scrambledBlob));
  const hydratedB = S.loadState(stB, now);
  assert.equal(
    JSON.stringify(cloudBody(devA)),
    JSON.stringify(cloudBody(hydratedB)),
    'cloudBody phải đồng nhất từng byte để sameSave không báo xung đột giả',
  );

  // 5. Tuyệt đối 0 khóa ngày sinh (hasBirth === false)
  devA.player = {
    name: 'Trúc',
    robe: '木',
    birth: { y: 1995, m: 8, d: 12, h: 9, mi: 0, gender: 'nữ' },
  };
  for (const fk of FORBIDDEN_BIRTH_KEYS) {
    assert.equal(isSafeTitleKey(fk), false, `Phải chặn khóa nhạy cảm: ${fk}`);
    assert.equal(isSafeTitleKey(`dh_${fk}`), false, `Phải chặn khóa ghép nhạy cảm: dh_${fk}`);
    assert.equal(unlockTitle(devA, `dh_${fk}`, 1), false);
  }
  assert.equal(hasBirth(devA.titles), false);
  assert.equal(hasBirth(cloudBody(devA)), false);
});

// ----------------------------------------------------------------------------
// 4. Giao thức P.allowedTitle (null, xp số, save mây VC-037), gói { t: 'title' } & UI DOM
// ----------------------------------------------------------------------------
test('P.allowedTitle tương thích ngược (null khách chống giả mạo, số xp) & xác thực full save VC-037 + gói { t: "title" }', () => {
  // Nhánh A: Khách chưa đăng nhập (null) -> chỉ nhận 5 bậc gốc TITLES, chặn mọi danh hiệu nhiệm vụ/hiếm
  assert.equal(P.allowedTitle('Khách Vãng Lai', null), 'Khách Vãng Lai');
  assert.equal(P.allowedTitle('Tri Âm Huyền Quán', null), 'Tri Âm Huyền Quán');
  assert.equal(P.allowedTitle('Trưởng Lão Sơn Môn', null), 'Khách Vãng Lai');
  assert.equal(P.allowedTitle('Chân Nhân Phi Thăng', null), 'Khách Vãng Lai');
  assert.equal(P.allowedTitle('Đại Sư Chân Nghề', null), 'Khách Vãng Lai');

  // Nhánh B: Chữ ký cũ truyền số xp trực tiếp
  assert.equal(P.allowedTitle('Môn Sinh', 120), 'Môn Sinh');
  assert.equal(P.allowedTitle('Đệ Tử', 120), 'Môn Sinh');
  assert.equal(P.allowedTitle('Trưởng Lão Sơn Môn', 1200), 'Trưởng Lão Sơn Môn');
  assert.equal(P.allowedTitle('Huyền Môn Đại Sư', 1200), 'Tri Âm Huyền Quán');
  assert.equal(P.allowedTitle('Lữ Khách Cửu Trọng', 5000), 'Tri Âm Huyền Quán');

  // Nhánh C: Xác thực bằng full cloud save (hoặc { owned, xp, save } từ TownShard.ownedOf)
  const validSave = S.createState(new Date('2026-11-24T09:00:00Z'));
  validSave.xp = 260;
  validSave.phucKhi = 260;
  for (const qId of ['m01', 'm02', 'm03']) validSave.saga.done[qId] = { approach: 'chinh_phap', at: 1 };
  unlockTitle(validSave, 'cn_dai_su_nghe', 1700000000000); // career_quests thuộc SAVED_UNLOCK_ALLOWED_KINDS

  assert.equal(P.allowedTitle('Khách Nhập Sơn Môn', validSave), 'Khách Nhập Sơn Môn');
  assert.equal(P.allowedTitle('Khách Nhập Học Quán', validSave), 'Khách Nhập Học Quán', 'Chấp nhận cả biến thể tên iOS hợp lệ');
  assert.equal(P.allowedTitle('Đại Sư Chân Nghề', { owned: [], xp: 260, save: validSave }), 'Đại Sư Chân Nghề');

  // Chống giả mạo: nếu client sửa tay save.titles.unlocked cho danh hiệu bắt buộc liveMet (vd Phi Thăng / Cửu Trọng)
  // mà save thật chưa đạt điều kiện -> máy chủ bác bỏ và trả về bậc XP thật ('Đệ Tử')
  unlockTitle(validSave, 'tl_phi_thang', 1700000000000);
  unlockTitle(validSave, 'ht_vien_man', 1700000000000);
  assert.equal(P.allowedTitle('Chân Nhân Phi Thăng', validSave), 'Đệ Tử');
  assert.equal(P.allowedTitle('Lữ Khách Cửu Trọng', { owned: [], xp: 260, save: validSave }), 'Đệ Tử');
  assert.equal(serverVerifyTitle('Chân Nhân Phi Thăng', { xp: 260, save: validSave }), 'Đệ Tử');

  // Kiểm parseClient cho gói { t: 'title' }
  assert.deepEqual(
    P.parseClient(JSON.stringify({ t: 'title', title: '  Lữ Khách   Cửu Trọng  ' })),
    { t: 'title', title: 'Lữ Khách Cửu Trọng' },
  );
  assert.deepEqual(
    P.parseClient(JSON.stringify({ t: 'title', title: '<b>Chân Nhân</b>' })),
    { t: 'title', title: 'bChân Nhân/b' },
  );
  assert.deepEqual(
    P.parseClient(JSON.stringify({ t: 'title', title: 'đéo ai' })),
    { t: 'title', title: '' },
  );
  assert.equal(P.parseClient(JSON.stringify({ t: 'title', title: 999 })), null);
});

testAsync('Client createNet gửi/nhận gói { t: "title" } và Đài Danh Hiệu titlesBody tương tác chuẩn WAI-ARIA + iOS sạch', async () => {
  // 1. Kiểm luồng mạng createNet (game/net.js)
  class FakeWS {
    constructor(url) { FakeWS.last = this; this.url = url; this.readyState = 0; this.sent = []; }
    send(d) { this.sent.push(d); }
    close(code, reason) { this.readyState = 3; this.onclose?.({ code, reason }); }
  }
  const prevWS = globalThis.WebSocket;
  const prevLoc = globalThis.location;
  const prevWin = globalThis.window;
  globalThis.WebSocket = FakeWS;
  globalThis.location = { search: '', protocol: 'https:', host: 'test.local' };
  globalThis.window = {};
  try {
    const net = createNet({ profile: () => ({ name: 'Lan', robe: '火', title: 'Môn Sinh' }) });
    net.start();
    const sock = FakeWS.last;
    sock.readyState = 1;
    sock.onopen();
    const helloPkt = JSON.parse(sock.sent[0]);
    assert.equal(helloPkt.t, 'hello');
    assert.equal(helloPkt.title, 'Môn Sinh');

    sock.onmessage({
      data: JSON.stringify({
        t: 'welcome',
        you: 'me1',
        room: 0,
        seats: [],
        players: [{ id: 'p2', u: 'u2', name: 'Trúc', robe: '木', title: 'Khách Quen', x: 10, y: 10, h: 0, s: 0 }],
      }),
    });
    assert.equal(net.others.get('p2')?.title, 'Khách Quen');

    sock.sent.length = 0;
    net.sendTitle('Người Thắp Đèn Đài');
    assert.deepEqual(JSON.parse(sock.sent[0]), { t: 'title', title: 'Người Thắp Đèn Đài' });

    sock.onmessage({ data: JSON.stringify({ t: 'title', id: 'p2', title: 'Đại Sư Chân Nghề' }) });
    assert.equal(net.others.get('p2')?.title, 'Đại Sư Chân Nghề');
    net.stop();
  } finally {
    globalThis.WebSocket = prevWS;
    globalThis.location = prevLoc;
    globalThis.window = prevWin;
  }

  // 2. Kiểm giao diện Đài Danh Hiệu (game/titles-ui.js + game/titles.css classes)
  const doc = createMiniDoc();
  const st = S.createState(new Date('2026-11-24T09:00:00Z'));
  st.player = { name: 'Vân Khách' };
  st.xp = 120;
  let changedCalls = 0;
  const api = {
    state: st,
    save: () => true,
    toast: () => {},
    titleChanged: () => { changedCalls += 1; },
    getCareerSummary: () => ({ completedQuestIds: ['q07'], totalCompleted: 1 }),
  };

  // Khi chưa mở bảng, danh hiệu mới mở có unseenCount >= 1
  evaluateTitles(st, { careerSummary: api.getCareerSummary(), divination: false });
  assert.ok(unseenTitleCount(st) >= 1);

  const root = titlesBody(api, { doc, divination: false });
  assert.equal(unseenTitleCount(st), 0, 'Mở Đài Danh Hiệu tự đánh dấu đã xem');
  assert.ok(!IOS_PROMPT_BANNED_RE.test(root.textContent), 'DOM Đài Danh Hiệu ở chế độ !divination phải sạch 100% từ cấm iOS');
  assert.ok(!HANZI_RE.test(root.textContent), 'DOM Đài Danh Hiệu không chứa chữ Hán');

  // Lọc sang nhóm Chân Nghề và bấm đeo "Người Thắp Đèn Đài" (cn_ca_dai)
  const chanNgheTab = root.querySelector('[data-titles-cat="chan_nghe"]');
  assert.ok(chanNgheTab, 'Phải có tab nhóm Chân Nghề');
  chanNgheTab.onclick();
  const wearBtn = root.querySelector('[data-title-equip="cn_ca_dai"]');
  assert.ok(wearBtn, 'Phải có nút đeo Người Thắp Đèn Đài');
  wearBtn.onclick();
  assert.equal(st.titles.equipped, 'cn_ca_dai');
  assert.equal(changedCalls, 1);

  // Nút chuyển lại theo bậc tu học mặc định (chế độ !divination)
  const autoBtn = root.querySelector('[data-titles-act="auto"]');
  assert.match(autoBtn.textContent, /Theo bậc tu học mặc định/);
  autoBtn.onclick();
  assert.equal(st.titles.equipped, null);
  assert.equal(activeTitle(st, { divination: false }).name, 'Môn Sinh');

  // Nút công tắc ẩn/hiện trên đầu
  const ovBtn = root.querySelector('[data-titles-act="overhead"]');
  ovBtn.onclick();
  assert.equal(st.titles.showOverhead, false);
  markAllTitlesSeen(st);
  const view = listTitlesWithProgress(st, { divination: false });
  assert.equal(view.totalCount, 54);
});

// ----------------------------------------------------------------------------
// 5. Hồi quy P1-1..P1-3: Veteran baseline im lặng, displayPeerTitle iOS 4.3b,
//    SAVED_UNLOCK_ALLOWED_KINDS bảo toàn Biệt Phủ -> Tiên Phủ & trailing 1.600ms
// ----------------------------------------------------------------------------
test('Hồi quy P1-1/P1-3: Bản lưu cựu binh di trú nền im lặng (0 thông báo lúc boot, >= 1 thông báo khi mở khóa mới)', () => {
  const s = S.createState(new Date('2026-11-24T09:00:00Z'));
  s.xp = 320;
  s.phucKhi = 320;
  for (const id of ['m01', 'm02', 'm03']) s.saga.done[id] = { approach: 'chinh_phap', at: 10 };
  s.achievements.tulap50 = 1;

  const toasts = [];
  let buzzCount = 0;
  const bridge = createTitlesBridge({
    getState: () => s,
    toast: (m) => toasts.push(m),
    buzz: () => { buzzCount += 1; },
    divinationEnabled: true,
  });

  const cur = bridge.migrateVeteranBaseline();
  assert.equal(cur.name, 'Đệ Tử');
  assert.equal(toasts.length, 0, 'Boot bản lưu cũ phải 0 toast flood');
  assert.equal(buzzCount, 0, 'Boot bản lưu cũ phải 0 rung thông báo');
  assert.equal(s.titles.unlocked.dh_de_tu, 1, 'Dấu thời gian di trú nền phải cố định now = 1');
  assert.equal(s.titles.unlocked.ht_hoi_1, 1);
  assert.equal(s.titles.unlocked.cd_tu_lap_50, 1);
  assert.equal(unseenTitleCount(s), 0, 'Các danh hiệu nền cũ tự đánh dấu đã xem');

  // Ngay sau đó người chơi đạt mốc mới (520 Phúc Khí -> Tri Âm Huyền Quán) -> phát >= 1 thông báo mới
  s.xp = 520;
  s.phucKhi = 520;
  const newly = bridge.evaluateAndNotify({ now: 1700000099000 });
  assert.ok(newly.some((x) => x.id === 'dh_tri_am'));
  assert.ok(toasts.length >= 1, 'Mở khóa mới sau boot phải hiện >= 1 thông báo');
  assert.ok(buzzCount >= 1);
  bridge.dispose();
});

test('Hồi quy P1-2: displayPeerTitle lọc 100% danh hiệu người chơi Web khi !divination (Apple 4.3b)', () => {
  assert.equal(titleMetaByName('Trưởng Lão Sơn Môn', false)?.name, 'Trưởng Lão Học Quán');
  assert.equal(displayPeerTitle('Trưởng Lão Sơn Môn', false), 'Trưởng Lão Học Quán');
  assert.equal(displayPeerTitle('Huyền Môn Đại Sư', false), 'Cổ Học Đại Sư');
  assert.equal(displayPeerTitle('Khách Nhập Sơn Môn', false), 'Khách Nhập Học Quán');
  assert.equal(displayPeerTitle('Người Gặp Cơ Duyên', false), 'Người Thuận Canh Giờ');
  assert.equal(displayPeerTitle('Chủ Nhà Vượng Khí', false), 'Chủ Nhà Sáng Thoáng');
  assert.equal(displayPeerTitle('Huyền Môn Đại Sư', true), 'Huyền Môn Đại Sư');

  // Mọi danh hiệu Web trong toàn bộ 54 mục khi qua displayPeerTitle(..., false) đều 0 từ cấm iOS
  for (const def of TITLES_CATALOG) {
    const peerOut = displayPeerTitle(def.name, false);
    assert.ok(peerOut.length > 0);
    assert.ok(!IOS_PROMPT_BANNED_RE.test(peerOut) && !IOS_BANNED_RE.test(peerOut), `Rò từ cấm iOS ở ${def.id}: ${peerOut}`);
    assert.ok(!HANZI_RE.test(peerOut) && !BANNED_VI_WORDS_RE.test(peerOut));
  }

  // Chuỗi lạ ngoài danh mục (dài > 24 ký tự, chứa từ cấm iOS, chữ Hán, HTML, thô tục)
  const fallbackOut = displayPeerTitle('<b>Thầy Bói</b> Xin Xăm Giải Hạn Đổi Vận Phúc Khí Sổ Mệnh Âm Đức 玄 VIP', false);
  assert.ok(!IOS_PROMPT_BANNED_RE.test(fallbackOut) && !IOS_BANNED_RE.test(fallbackOut), `Fallback rò từ cấm iOS: ${fallbackOut}`);
  assert.ok(!HANZI_RE.test(fallbackOut) && !BANNED_VI_WORDS_RE.test(fallbackOut) && !/[<>]/.test(fallbackOut));
  assert.equal(displayPeerTitle('đéo ai', false), '');
  assert.equal(displayPeerTitle(null, false), '');
});

test('Hồi quy SAVED_UNLOCK_ALLOWED_KINDS: giữ nguyên quyền đeo th_biet_phu, th_minh_duong_75 & th_tam_lanh sau khi nâng lên Tiên Phủ', () => {
  assert.ok(SAVED_UNLOCK_ALLOWED_KINDS.has('estate_range'));
  assert.ok(SAVED_UNLOCK_ALLOWED_KINDS.has('home_fengshui'));
  assert.ok(SAVED_UNLOCK_ALLOWED_KINDS.has('amduc'));

  const save = S.createState(new Date('2026-11-24T09:00:00Z'));
  save.xp = 600;
  save.phucKhi = 600;
  save.life = { amduc: { score: 20, streak: 5 } };
  save.home = { own: { h: 5, items: [] } }; // Biệt Phủ nội thành (0..15)
  const unlockedAtManor = evaluateTitles(save, { homeScore: 84, now: 1700000100000 }).map((x) => x.id);
  assert.ok(unlockedAtManor.includes('th_biet_phu'));
  assert.ok(unlockedAtManor.includes('th_minh_duong_75'));
  assert.ok(unlockedAtManor.includes('th_tam_lanh'));

  // Người chơi nâng cấp dinh cơ lên Tiên Phủ (h = 288) và điểm amduc hiện tại về 0
  save.home.own.h = 288;
  save.life.amduc.score = 0;
  save.life.amduc.streak = 0;
  evaluateTitles(save, { now: 1700000200000 });
  assert.equal(checkTitleProgress('th_biet_phu', save).met, false, 'liveMet của Biệt Phủ lúc này đã false');

  // Máy chủ MMO vẫn xác nhận hợp lệ danh hiệu Chủ Nhân Biệt Phủ đã đạt được vĩnh viễn
  assert.equal(P.allowedTitle('Chủ Nhân Biệt Phủ', { owned: [], xp: 600, save }), 'Chủ Nhân Biệt Phủ');
  assert.equal(P.allowedTitle('Chủ Nhà Vượng Khí', { owned: [], xp: 600, save }), 'Chủ Nhà Vượng Khí');
  assert.equal(P.allowedTitle('Người Giữ Tâm Lành', { owned: [], xp: 600, save }), 'Người Giữ Tâm Lành');
  assert.equal(P.allowedTitle('Tiên Chủ Cửu Trọng', { owned: [], xp: 600, save }), 'Tiên Chủ Cửu Trọng');
});

testAsync('Hồi quy P1-1/P1-3: Đổi nhanh 2 danh hiệu trong < 1.5s luôn gửi trailing sau 1.600ms & gửi lại khi account.synced', async () => {
  assert.equal(TITLE_WIRE_RETRY_MS, 1600);
  const s = S.createState(new Date('2026-11-24T09:00:00Z'));
  s.xp = 300;
  evaluateTitles(s, { careerSummary: { completedQuestIds: ['q07'], totalCompleted: 1 }, now: 1 });

  const wireSent = [];
  let accSynced = false;
  const bridge = createTitlesBridge({
    getState: () => s,
    getAccount: () => ({ loggedIn: () => true, get synced() { return accSynced; } }),
    getNet: () => ({ setTitle: (w) => wireSent.push({ title: w, at: Date.now() }) }),
    save: () => true,
    updateHud: () => {},
  });
  bridge.migrateVeteranBaseline();

  // Cú bấm 1 (t ~ 0ms): gửi ngay lập tức
  equipTitle(s, 'dh_khach_quen');
  bridge.titleChanged();
  assert.equal(wireSent.length, 1);
  assert.equal(wireSent[0].title, 'Khách Quen');

  // Cú bấm 2 ngay 40ms sau (< 1.500ms cooldown TownShard): chưa gửi vội, hẹn trailing 1.600ms
  await new Promise((r) => setTimeout(r, 40));
  equipTitle(s, 'cn_ca_dai');
  bridge.titleChanged();
  assert.equal(wireSent.length, 1, 'Trong cửa sổ < 1.600ms chưa được dội gói thứ 2');

  // Sau >= 1.600ms kể từ gói đầu: gói cuối ('Người Thắp Đèn Đài') tự động được phát đi
  await new Promise((r) => setTimeout(r, 1640));
  assert.equal(wireSent.length, 2, 'Hết 1.600ms phải tự gửi danh hiệu chọn cuối cùng');
  assert.equal(wireSent[1].title, 'Người Thắp Đèn Đài');
  assert.ok(wireSent[1].at - wireSent[0].at >= 1550, 'Khoảng cách 2 gói vượt ngưỡng 1.500ms titleAt');

  // Đồng bộ mây hoàn tất (account.synced = true) -> pendingCloudWireTitle tự động gửi lại sau cooldown
  accSynced = true;
  bridge.onAccountStateChange();
  await new Promise((r) => setTimeout(r, 1660));
  assert.equal(wireSent.length, 3, 'Khi account.synced hoàn tất phải gửi lại danh hiệu chờ mây');
  assert.equal(wireSent[2].title, 'Người Thắp Đèn Đài');
  bridge.dispose();
});

await Promise.all(pending);
console.log(`\n✅ ${passed} kiểm thử danh hiệu đạt${process.exitCode ? ' — CÓ LỖI' : ''}`);
