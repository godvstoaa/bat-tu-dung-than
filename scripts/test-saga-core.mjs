// ============================================================================
//  TEST SUITE: HÀNH TRÌNH LIÊN HOÀN — LÕI ĐÁNH GIÁ, CỔNG S+, MA TRẬN 360 ĐƯỜNG ĐI
//  Chạy: node scripts/test-saga-core.mjs
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as S from '../src/game/state.js';
import * as LIFE from '../src/game/life.js';
import { DONG } from '../src/game/coins.js';
import { samhoi } from '../src/game/huyenhoc.js';
import { cloudBody, hasBirth, mergeCloud } from '../src/game/auth-core.js';
import { createAccount } from '../src/game/account.js';
import { blockedByBuilding, platformTop } from '../src/game/obstacles.js';
import { walkable, heightAt } from '../src/game/terrain.js';
import { worldToTile, blockedAt } from '../src/game/world.js';

import {
  SAGA_STATE_VERSION,
  SAGA_PK_MAX,
  SAGA_DONG_MAX,
  SAGA_DAILY_PK_CAP,
  SAGA_MAX_FLAGS,
  SAGA_MAX_CLAIMED,
  SAGA_MOTTO_MAX,
  SAGA_INSCRIPTION_MAX,
  MAIN_QUEST_IDS,
  VALID_APPROACHES,
  FORBIDDEN_BIRTH_KEYS,
  cleanMotto,
  formatElementVi,
  freshSagaState,
  sanitizeSaga,
  sagaState,
  claimSagaKey,
  ensureStepBase,
  setSagaFlag,
  markSagaInspected,
  setSagaPerk,
  consumeSagaPerk,
  selectSagaApproach,
  recordQuestCompletion,
  latchSitSeconds,
  addMeditateSeconds,
} from '../src/game/saga-state.js';

import * as SAGA_DATA from '../src/game/saga-data.js';
import {
  SCARE_WORDS_RE,
  HANZI_RE,
  IOS_BANNED_RE,
  BANNED_VI_WORDS_RE,
  ACTS,
  MAIN_QUESTS,
  QUEST_BY_ID,
  SAGA_PERK_META,
  RECURRING_NPC_ARCS,
  CAREER_BRIDGE_ARCS,
  CLIENT_FOLLOWUP_TEMPLATES,
  SOLAR_TERMS_VI,
  SAGA_NPCS,
  SAGA_LANDMARKS,
  SAGA_BARKS,
  questText,
  npcMemoryLine,
} from '../src/game/saga-data.js';

import {
  captureStepSnapshot,
  activateQuestIfNeeded,
  buildEvalContext,
  nearPoint,
  evalEvidence,
  evalConstraint,
  submitQuestPuzzle,
  effectiveQuestRules,
  evalCondition,
  evaluateQuest,
  evaluateAllSaga,
  syncGuildSnapshot,
  onClientCaseSolved,
  submitMotto,
  completeSagaQuest,
  claimThreadMilestone,
} from '../src/game/saga-core.js';

import {
  PORTALS,
  SKY_CRANE_SHUTTLES,
  resolveWaypoint,
} from '../src/game/saga-waypoint.js';

import {
  SAGA_WORLD_NPCS,
  SAGA_MEDITATE_SPOTS,
  SAGA_VILLA_SANDBOX_SPOTS,
  SAGA_VILLA_SANDBOX_PRESETS,
  SAGA_VILLA_MIN_SCORE,
  SAGA_ROOM_EXTRA_SPOTS,
  SAGA_DYNAMIC_CLUE_IDS,
  SAGA_CHARITY_SPOT,
  SAGA_ESCORT_M06,
  SAGA_CLUE_PROPS,
  evaluateVillaSandbox,
} from '../src/game/saga-world.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const NOW = new Date('2026-11-23T10:30:00');
const TODAY = S.todayStr(NOW);
const VN_DIACRITIC_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;
const IOS_STRICT_RE = /xin\s*xăm|bói|giải\s*hạn|đổi\s*vận/iu;

let passed = 0;
let failed = 0;
const tests = [];

function test(name, fn) {
  tests.push({ name, fn });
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

function enumerateSlotCombos(slots) {
  const keys = Object.keys(slots || {});
  if (!keys.length) return [];
  let acc = [{}];
  for (const key of keys) {
    const opts = Array.isArray(slots[key]) ? slots[key] : [];
    const next = [];
    for (const partial of acc) {
      for (const opt of opts) next.push({ ...partial, [key]: opt });
    }
    acc = next;
  }
  return acc;
}

function findValidConstraintChoice(spec, ctx) {
  const combos = enumerateSlotCombos(spec.slots);
  for (const combo of combos) {
    if (evalConstraint(combo, spec, ctx).ok) return combo;
  }
  return null;
}

function collectAllKeysDeep(val, out = new Set()) {
  if (Array.isArray(val)) {
    for (const item of val) collectAllKeysDeep(item, out);
    return out;
  }
  if (val && typeof val === 'object') {
    for (const k of Object.keys(val)) {
      out.add(k.toLowerCase());
      collectAllKeysDeep(val[k], out);
    }
  }
  return out;
}

// ============================================================================
//  1. Mô-đun lá saga-state.js, sanitizeSaga, sameSave & bảo mật hasBirth
// ============================================================================

test('saga-state.js là mô-đun lá 0 import; state.js chỉ import từ ./saga-state.js', () => {
  const stateLeafSrc = fs.readFileSync(path.join(ROOT, 'src/game/saga-state.js'), 'utf8');
  const noComments = stateLeafSrc
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  assert.equal(/^\s*import\b/m.test(noComments), false, 'saga-state.js tuyệt đối không được có câu lệnh import');

  const mainStateSrc = fs.readFileSync(path.join(ROOT, 'src/game/state.js'), 'utf8');
  assert.equal(/from\s+['"]\.\/saga-core\.js['"]/.test(mainStateSrc), false, 'state.js cấm import saga-core.js');
  assert.equal(/from\s+['"]\.\/saga-data\.js['"]/.test(mainStateSrc), false, 'state.js cấm import saga-data.js');
  assert.ok(/from\s+['"]\.\/saga-state\.js['"]/.test(mainStateSrc), 'state.js chỉ import ./saga-state.js');
});

test('sanitizeSaga roundtrip qua saveState/loadState, chuyển đổi day -> date, kẹp biên & khóa hướng đã hoàn tất', () => {
  const store = memStore();
  const s = S.createState(NOW);
  const rawFlags = {};
  for (let i = 0; i < 80; i++) rawFlags[`flag_${String(i).padStart(3, '0')}`] = i;

  s.saga = sanitizeSaga({
    v: SAGA_STATE_VERSION,
    done: { m01: { approach: 'quyen_bien', at: 1700000000 } },
    approaches: { m01: 'chinh_phap', m02: 'thuc_nghe' },
    choices: { m01: 'chinh_phap' },
    flags: rawFlags,
    perks: { tea_free_dui: true, freeBoatTokens: 3 },
    inspected: { m01_chart: true, m02_leaf_1: 12345 },
    sitProgress: { maxOnce: 45, totalSecs: 90 },
    echoes: ['z_echo', 'a_echo', 'z_echo'],
    threads: {
      followup: {
        ['d' + 'ay']: '2026-11-22',
        tag: 'DT-nha',
        targetKey: 'compass',
        hallId: 'duongtrach',
        npcLabel: '<b>Bác Năm</b>',
        clues: ['t1_dt_2', 't1_dt_1', 't1_dt_2'],
      },
      motto: '<b>Tay giữ chữ tín, lòng sáng như trăng giữa mười bốn bến sông dài vượt muôn trùng mây trắng</b>',
      inscription: 'Minh văn thử nghiệm',
    },
  }, TODAY);

  assert.equal(s.saga.done.m01.approach, 'quyen_bien');
  assert.equal(s.saga.approaches.m01, 'quyen_bien', 'hướng của nhiệm vụ đã done phải khóa cứng theo done');
  assert.equal(s.saga.choices.m01, 'quyen_bien');
  assert.equal(selectSagaApproach(s, 'm01', 'chinh_phap', TODAY), false, 'cấm đổi hướng hồi tố sau khi đã hoàn thành');
  assert.equal(Object.keys(s.saga.flags).length, SAGA_MAX_FLAGS, 'flags kẹp cứng <= 64');
  assert.equal(Array.from(s.saga.threads.motto).length <= SAGA_MOTTO_MAX, true, 'motto kẹp <= 60 ký tự');
  assert.equal(Array.from(s.saga.threads.motto).length > 24, true, 'motto không bị cắt cụt ở 24 ký tự như cleanName');
  assert.equal(s.saga.threads.motto.includes('<'), false, 'motto phải tước sạch thẻ HTML');
  assert.equal(s.saga.threads.followup.date, '2026-11-22', 'khóa cũ day phải tự động nâng cấp sang date');
  assert.equal('day' in s.saga.threads.followup, false, 'tuyệt đối không còn khóa day');
  assert.deepEqual(s.saga.echoes, ['a_echo', 'z_echo']);

  assert.ok(S.saveState(s, store));
  const loaded = S.loadState(store, NOW);
  assert.deepEqual(loaded.saga, s.saga, 'roundtrip saveState -> loadState bảo toàn 100% state.saga');
});

test('sameSave idempotence: chèn khóa ngược thứ tự vẫn cho JSON.stringify(cloudBody) đồng nhất 100% & account.sync() không báo xung đột giả', async () => {
  const s1 = S.createState(NOW);
  const s2 = S.createState(NOW);

  // s1 chèn xuôi, s2 chèn ngược thứ tự khóa ở mọi bản đồ con
  setSagaFlag(s1, 'alpha_flag', 1, TODAY);
  setSagaFlag(s1, 'middle_flag', 'ok', TODAY);
  setSagaFlag(s1, 'zeta_flag', true, TODAY);

  setSagaFlag(s2, 'zeta_flag', true, TODAY);
  setSagaFlag(s2, 'middle_flag', 'ok', TODAY);
  setSagaFlag(s2, 'alpha_flag', 1, TODAY);

  markSagaInspected(s1, 'm01_almanac', 10, TODAY);
  markSagaInspected(s1, 'm01_chart', 20, TODAY);
  markSagaInspected(s2, 'm01_chart', 20, TODAY);
  markSagaInspected(s2, 'm01_almanac', 10, TODAY);

  setSagaPerk(s1, 'dmh_wax_seal', true, TODAY);
  setSagaPerk(s1, 'vancoc_case_hint', true, TODAY);
  setSagaPerk(s2, 'vancoc_case_hint', true, TODAY);
  setSagaPerk(s2, 'dmh_wax_seal', true, TODAY);

  ensureStepBase(s1, 'm01', { teaMin: 2, earnedDong: 10 }, TODAY);
  ensureStepBase(s1, 'm02', { teaMin: 5, earnedDong: 30 }, TODAY);
  ensureStepBase(s2, 'm02', { earnedDong: 30, teaMin: 5 }, TODAY);
  ensureStepBase(s2, 'm01', { earnedDong: 10, teaMin: 2 }, TODAY);

  recordQuestCompletion(s1, 'm01', 'chinh_phap', 'echo_b', 1000, TODAY);
  recordQuestCompletion(s1, 'm02', 'quyen_bien', 'echo_a', 2000, TODAY);
  recordQuestCompletion(s2, 'm02', 'quyen_bien', 'echo_a', 2000, TODAY);
  recordQuestCompletion(s2, 'm01', 'chinh_phap', 'echo_b', 1000, TODAY);

  const body1 = JSON.stringify(cloudBody(s1));
  const body2 = JSON.stringify(cloudBody(s2));
  assert.equal(body1, body2, 'JSON.stringify(cloudBody) phải trùng khớp từng byte bất kể thứ tự chèn khóa');

  // Kiểm chứng trực tiếp với createAccount.sync() (account.js:84)
  s1.cloud = { uid: 'u_test', rev: 1, at: 1000 };
  const store = memStore();
  store.setItem(S.KEY, JSON.stringify(s1));
  const acc = createAccount({
    getState: () => s1,
    storageKey: S.KEY,
    storage: store,
    request: async (url) => {
      if (url === '/api/auth/config') return { status: 200, ok: true, google: false };
      if (url === '/api/auth/me') return { status: 200, ok: true, me: { uid: 'u_test', email: 'a@b.c' } };
      if (url === '/api/save') return { status: 200, ok: true, rev: 2, updated: 2000, body: JSON.stringify(cloudBody(s2)) };
      return { status: 200, ok: true };
    },
  });
  await acc.init();
  const syncRes = await acc.sync();
  assert.equal(syncRes.action, 'none', 'cùng nội dung khác thứ tự chèn không được bật hộp thoại xung đột mây');
  assert.equal(s1.cloud.rev, 2);

  const merged = mergeCloud(cloudBody(s2), s1);
  assert.equal(JSON.stringify(merged.saga), JSON.stringify(s1.saga));
});

test('Zero hasBirth leak: cấm tuyệt đối mọi khóa ngày giờ sinh trong sanitizeSaga và onClientCaseSolved', () => {
  const s = S.createState(NOW);
  s.player = { name: 'Khách', birth: { year: 1992, month: 8, day: 19, hour: 10, minute: 15 }, yong: { primary: '\u6728' } };

  const poisonedFlags = { valid_flag: 1 };
  const poisonedPerks = { tea_free_dui: true };
  for (const bk of FORBIDDEN_BIRTH_KEYS) {
    poisonedFlags[bk] = 1992;
    poisonedFlags[`user_${bk}_val`] = '1992-08-19';
    poisonedPerks[bk] = 8;
  }

  s.saga = sanitizeSaga({
    v: 1,
    flags: poisonedFlags,
    perks: poisonedPerks,
    inspected: { birth: 1, year: 1992, m01_chart: 1 },
    claimed: { day: 1, month: 1, 'quest:m01': 1 },
    echoes: ['birth', 'dob', 'm01_chinh_phap'],
    threads: {
      followup: {
        birth: { year: 1990, month: 4, day: 10, hour: 6, minute: 0 },
        year: 1990,
        month: 4,
        day: '2026-11-23',
        hour: 6,
        minute: 0,
        tag: 'CD-tai',
        targetKey: 'tra',
      },
    },
  }, TODAY);

  // Thử bơm thêm hồ sơ khách có đủ ngày giờ sinh vào onClientCaseSolved
  onClientCaseSolved(s, {
    kind: 'npc',
    slot: 0,
    total: 88,
    npc: {
      call: 'Chị Ba Hàng Vải',
      job: 'thợ dệt',
      birth: { year: 1988, month: 11, day: 5, hour: 14, minute: 30 },
      year: 1988,
      month: 11,
      day: 5,
      hour: 14,
      minute: 30,
    },
  }, TODAY);

  assert.equal(hasBirth(s.saga), false, 'state.saga không được chứa dấu vết ngày sinh');
  assert.equal(hasBirth(cloudBody(s)), false, 'cloudBody(s) phải sạch hoàn toàn ngày sinh');

  const allSagaKeys = collectAllKeysDeep(s.saga);
  for (const bk of FORBIDDEN_BIRTH_KEYS) {
    assert.equal(allSagaKeys.has(bk), false, `Khóa cấm "${bk}" không được xuất hiện ở bất kỳ tầng nào của state.saga`);
  }
});

// ============================================================================
//  2. Chống bấm lướt hồi tố (stepBase) trên bản lưu kỳ cựu
// ============================================================================

test('Non-retroactive stepBase: bản lưu kỳ cựu (earned: 5000, xp: 1500) không thể bấm hoàn thành m01..m15 khi chưa làm bước nhiệm vụ', () => {
  const vet = S.createState(NOW);
  vet.xp = 1500;
  vet.phucKhi = 1500;
  vet.tea = { totalMin: 240 };
  vet.caseLog = Array.from({ length: 25 }, () => ({ total: 95 }));
  vet.classical = { c1: 0.95, c2: 0.92, c3: 0.88 };
  vet.deskLog = { trach: [0.9, 0.9], duongtrach: [0.9, 0.85] };
  vet.life = {
    ...LIFE.lifeState(vet),
    xu: 500_000,
    bank: 800_000,
    earned: 5000,
    spent: 2500,
    full: 90,
    wake: 90,
    hp: 100,
    debt: 0,
    nghiep: 0,
    waterCarries: 60,
    mineCount: 20,
    boatTrips: 15,
    craftCount: 12,
    amduc: { score: 12, streak: 5, paused: null, saveReady: false, day: null, que: null, log: [] },
  };
  sagaState(vet, TODAY).sitProgress = { maxOnce: 180, totalSecs: 600 };

  for (const qId of MAIN_QUEST_IDS) {
    const active = activateQuestIfNeeded(vet, null, TODAY);
    assert.equal(active, qId, `Nhiệm vụ đang mở phải là ${qId}`);
    assert.ok(vet.saga.stepBase[qId], `Phải chụp mốc gốc stepBase cho ${qId}`);

    const quest = QUEST_BY_ID[qId];

    // 1) Đứng nguyên tại Sơn Môn (3, 0, 43) bấm hoàn tất cả 3 hướng -> phải thất bại 100%
    const ctxAtSpawn = buildEvalContext({
      state: vet,
      playerWorld: { x: 3, y: 0, z: 43 },
      is3D: true,
      divinationEnabled: true,
      now: NOW,
    });
    for (const ap of VALID_APPROACHES) {
      const resSpawn = completeSagaQuest(vet, qId, ap, ctxAtSpawn);
      assert.equal(resSpawn.ok, false, `Kỳ cựu đứng tại (3,43) không được hoàn tất ngay ${qId}:${ap}`);
    }

    // 2) Kể cả dịch chuyển thẳng tới điểm trả nhiệm vụ turnIn nhưng chưa làm bước hiện trường/câu đố/delta -> vẫn thất bại 100%!
    const ti = quest.turnIn;
    const ctxAtTurnIn = buildEvalContext({
      state: vet,
      playerWorld: { x: ti.x, y: ti.y || 0, z: ti.z },
      inHeaven: ti.layer === 'heaven',
      is3D: true,
      divinationEnabled: true,
      now: NOW,
    });
    for (const ap of VALID_APPROACHES) {
      const resNear = completeSagaQuest(vet, qId, ap, ctxAtTurnIn);
      assert.equal(
        resNear.ok,
        false,
        `Kỳ cựu (earned:5000, xp:1500) chưa làm bước nhiệm vụ không được bấm hoàn tất ${qId}:${ap}`,
      );
      assert.equal(resNear.reason, 'conditions_unmet', `${qId}:${ap} phải chặn bởi conditions_unmet`);
    }

    // Chuyển sang mốc kế tiếp mà giữ nguyên kho thành tích cũ để kiểm liên hoàn đủ 15 nhiệm vụ
    recordQuestCompletion(vet, qId, 'chinh_phap', null, NOW.getTime(), TODAY);
  }
});

// ============================================================================
//  3. Cổng Hạng S+: D->C (evalConstraint / evalEvidence), C->B, B->A, bankDong, T1–T4
// ============================================================================

test('Gate D->C: mọi câu đố evalConstraint có >= 2 tổ hợp hợp lệ & >= 1 tổ hợp bị từ chối kèm lý do tiếng Việt rõ nghĩa', () => {
  const s = S.createState(NOW);
  const ctx = buildEvalContext({ state: s, now: NOW });
  const constraintQuests = MAIN_QUESTS.filter((q) => q.puzzle?.type === 'constraint');
  assert.ok(constraintQuests.length >= 9, 'Phải có đầy đủ các câu đố constraint xuyên suốt 5 Hồi');

  for (const q of constraintQuests) {
    const spec = q.puzzle.spec;
    const combos = enumerateSlotCombos(spec.slots);
    const valid = [];
    const invalid = [];

    for (const combo of combos) {
      const r = evalConstraint(combo, spec, ctx);
      if (r.ok) valid.push({ combo, r });
      else invalid.push({ combo, r });
    }

    assert.ok(
      valid.length >= 2,
      `${q.id}: evalConstraint phải có >= 2 tổ hợp đúng (thực tế: ${valid.length})`,
    );
    assert.equal(valid[0].r.validComboCount, valid.length);
    assert.ok(
      invalid.length >= 1,
      `${q.id}: evalConstraint phải có >= 1 tổ hợp bị từ chối (thực tế: ${invalid.length})`,
    );

    for (const bad of invalid) {
      assert.ok(bad.r.reasonVi && bad.r.reasonVi.length >= 15, `${q.id}: tổ hợp sai phải trả lý do tiếng Việt cụ thể`);
      assert.ok(VN_DIACRITIC_RE.test(bad.r.reasonVi), `${q.id}: lý do từ chối phải viết tiếng Việt chuẩn có dấu`);
      assert.equal(HANZI_RE.test(bad.r.reasonVi), false, `${q.id}: lý do không chứa chữ Hán`);
      assert.equal(BANNED_VI_WORDS_RE.test(bad.r.reasonVi), false, `${q.id}: lý do không chứa từ ngoại lai bị cấm`);
    }
  }
});

test('Gate D->C: mọi câu đố evalEvidence (M02/M05/M07/M11 & 6 mẫu T1) phân tách chặt required vs reject và kiểm manh mối hiện trường', () => {
  const evidenceSpecs = [
    ...MAIN_QUESTS.filter((q) => q.puzzle?.type === 'evidence').map((q) => ({ id: q.id, spec: q.puzzle.spec })),
    ...Object.entries(CLIENT_FOLLOWUP_TEMPLATES).map(([k, tpl]) => ({ id: `T1:${k}`, spec: tpl.puzzleSpec })),
  ];
  assert.ok(evidenceSpecs.length >= 10, 'Phải kiểm đủ 4 nhiệm vụ chính + 6 mẫu hậu truyện khách quen');

  for (const { id, spec } of evidenceSpecs) {
    assert.ok(spec.required.length >= 2, `${id}: cần >= 2 chứng cứ required`);
    assert.ok(spec.reject.length >= 1, `${id}: cần >= 1 nhiễu suy diễn reject`);

    // Chọn chuẩn đủ required, 0 reject
    const okRes = evalEvidence([...spec.required], spec);
    assert.equal(okRes.ok, true, `${id}: chọn đúng required phải đạt ok=true`);

    // Thiếu 1 chứng cứ required
    const missRes = evalEvidence([spec.required[0]], spec);
    assert.equal(missRes.ok, false, `${id}: thiếu required phải bị từ chối`);
    assert.ok(missRes.missing.length >= 1);
    assert.ok(VN_DIACRITIC_RE.test(missRes.reasonVi), `${id}: thông báo thiếu chứng cứ phải bằng tiếng Việt`);

    // Dính 1 nhận định sai reject
    const rejRes = evalEvidence([...spec.required, spec.reject[0]], spec);
    assert.equal(rejRes.ok, false, `${id}: chọn nhầm reject phải bị từ chối`);
    assert.ok(rejRes.rejected.includes(spec.reject[0]));
    assert.ok(VN_DIACRITIC_RE.test(rejRes.reasonVi), `${id}: thông báo bác bỏ reject phải bằng tiếng Việt`);

    // Truyền bản đồ khảo sát hiện trường thiếu 1 vật chứng -> chặn uninspected
    const partialInspected = { [spec.required[0]]: 1 };
    const uninspRes = evalEvidence([...spec.required], spec, partialInspected);
    assert.equal(uninspRes.ok, false, `${id}: chưa khảo sát đủ manh mối trên bản đồ phải báo uninspected`);
    assert.ok(uninspRes.uninspected.includes(spec.required[1]));
  }
});

test('Gate C->B: đột biến quy tắc liên tuyến M02 -> M08, M08 -> M11 và M11 -> M12 làm đổi luật nhiệm vụ thật', () => {
  // 1) M02 -> M08
  {
    const sBase = S.createState(NOW);
    sagaState(sBase, TODAY);
    setSagaFlag(sBase, 'm08_puzzle_done', true, TODAY);
    markSagaInspected(sBase, 'm08_beam', 1, TODAY);
    markSagaInspected(sBase, 'm08_well', 1, TODAY);
    // Chưa có m08_door: nếu M02 không chọn chinh_phap -> M08 chinh_phap chưa đạt
    const evalNoEcho = evaluateQuest('m08', buildEvalContext({ state: sBase, now: NOW }));
    assert.equal(evalNoEcho.approaches.chinh_phap.met, false, 'Mặc định M08 chinh_phap đòi đủ 3 điểm khảo sát');

    // Nếu M02 chọn chinh_phap -> fallacyShieldReduced = true -> chỉ cần 2 điểm (beam + well) là đạt!
    recordQuestCompletion(sBase, 'm01', 'chinh_phap', null, 1, TODAY);
    recordQuestCompletion(sBase, 'm02', 'chinh_phap', 'dmh_repelled_chinh_phap', 2, TODAY);
    const ctxReduced = buildEvalContext({ state: sBase, now: NOW });
    assert.equal(effectiveQuestRules('m08', ctxReduced).fallacyShieldReduced, true);
    assert.equal(evaluateQuest('m08', ctxReduced).approaches.chinh_phap.met, true, 'M02 chinh_phap phải gỡ sẵn 1 lớp ngụy biện ở M08');

    // Nếu M02 chọn quyen_bien (perk dmh_wax_seal) -> mở thẳng lối tắt M08 quyen_bien chỉ với m08_beam!
    const sSeal = S.createState(NOW);
    markSagaInspected(sSeal, 'm08_beam', 1, TODAY);
    assert.equal(evaluateQuest('m08', buildEvalContext({ state: sSeal, now: NOW })).approaches.quyen_bien.met, false);
    setSagaPerk(sSeal, 'dmh_wax_seal', true, TODAY);
    const ctxSeal = buildEvalContext({ state: sSeal, now: NOW });
    assert.equal(effectiveQuestRules('m08', ctxSeal).hasForgedSealShortcut, true);
    assert.equal(evaluateQuest('m08', ctxSeal).approaches.quyen_bien.met, true, 'Ấn sáp mật từ M02 mở lối tắt M08 quyen_bien');
  }

  // 2) M08 -> M11 (ally / reformed / recorded)
  {
    const sAlly = S.createState(NOW);
    setSagaFlag(sAlly, 'm11_puzzle_done', true, TODAY);
    markSagaInspected(sAlly, 'm11_petition_1', 1, TODAY);
    // Chưa khảo sát petition_2 -> mặc định chưa đạt
    assert.equal(evaluateQuest('m11', buildEvalContext({ state: sAlly, now: NOW })).approaches.chinh_phap.met, false);

    sAlly.saga.done.m08 = { approach: 'chinh_phap', at: 10 };
    sAlly.saga.choices.m08 = 'chinh_phap';
    const ctxAlly = buildEvalContext({ state: sAlly, now: NOW });
    assert.equal(effectiveQuestRules('m11', ctxAlly).apprenticeState, 'ally');
    assert.equal(evaluateQuest('m11', ctxAlly).approaches.chinh_phap.met, true, 'M08 chinh_phap giúp học trò Lỗ Ban hỗ trợ giảm bước M11');

    const sReformed = S.createState(NOW);
    ensureStepBase(sReformed, 'm11', captureStepSnapshot(sReformed), TODAY);
    markSagaInspected(sReformed, 'm11_petition_1', 1, TODAY);
    setSagaFlag(sReformed, 'm11_charity_deed', true, TODAY);
    sReformed.life = { ...LIFE.lifeState(sReformed), waterCarries: 1 };
    // Mặc định cần 2 chuyến nước -> 1 chuyến chưa đủ
    assert.equal(evaluateQuest('m11', buildEvalContext({ state: sReformed, now: NOW })).approaches.thuc_nghe.met, false);
    sReformed.saga.done.m08 = { approach: 'thuc_nghe', at: 10 };
    sReformed.saga.choices.m08 = 'thuc_nghe';
    assert.equal(evaluateQuest('m11', buildEvalContext({ state: sReformed, now: NOW })).approaches.thuc_nghe.met, true, 'M08 thuc_nghe giảm gánh nước M11 từ 2 xuống 1 chuyến');

    const sRecorded = S.createState(NOW);
    sagaState(sRecorded, TODAY);
    assert.equal(evaluateQuest('m11', buildEvalContext({ state: sRecorded, now: NOW })).approaches.quyen_bien.costDong, 80);
    sRecorded.saga.done.m08 = { approach: 'quyen_bien', at: 10 };
    sRecorded.saga.choices.m08 = 'quyen_bien';
    assert.equal(evaluateQuest('m11', buildEvalContext({ state: sRecorded, now: NOW })).approaches.quyen_bien.costDong, 50, 'M08 quyen_bien giảm chi phí quỹ cứu trợ M11 từ 80 còn 50 đồng');
  }

  // 3) M11 -> M12 (relief_fund giảm 60s -> 30s tĩnh tọa; chinh_phap mở sẵn ấn tâm cảnh)
  {
    const sMed = S.createState(NOW);
    ensureStepBase(sMed, 'm12', captureStepSnapshot(sMed), TODAY);
    markSagaInspected(sMed, 'm12_gate_scroll', 1, TODAY);
    addMeditateSeconds(sMed, 30, 30, TODAY);

    const ctxNoFund = buildEvalContext({ state: sMed, now: NOW });
    assert.equal(effectiveQuestRules('m12', ctxNoFund).meditateTargetSecs, 60);
    assert.equal(evaluateQuest('m12', ctxNoFund).approaches.thuc_nghe.met, false, '30 giây chưa đủ khi chưa có relief_fund (cần 60s)');

    setSagaPerk(sMed, 'relief_fund', true, TODAY);
    const ctxWithFund = buildEvalContext({ state: sMed, now: NOW });
    assert.equal(effectiveQuestRules('m12', ctxWithFund).meditateTargetSecs, 30);
    assert.equal(evaluateQuest('m12', ctxWithFund).approaches.thuc_nghe.met, true, 'Có relief_fund từ M11 giảm tĩnh tọa M12 xuống đúng 30 giây');

    const sSeal = S.createState(NOW);
    ensureStepBase(sSeal, 'm12', captureStepSnapshot(sSeal), TODAY);
    setSagaFlag(sSeal, 'm12_puzzle_done', true, TODAY);
    assert.equal(evaluateQuest('m12', buildEvalContext({ state: sSeal, now: NOW })).approaches.quyen_bien.met, false);
    sSeal.saga.done.m11 = { approach: 'chinh_phap', at: 20 };
    sSeal.saga.choices.m11 = 'chinh_phap';
    assert.equal(evaluateQuest('m12', buildEvalContext({ state: sSeal, now: NOW })).approaches.quyen_bien.met, true, 'M11 chinh_phap mở sẵn ấn tâm cảnh cho M12 quyen_bien');
  }
});

test('Gate B->A: thưởng bất đối xứng, vòng đời đặc quyền saga.perks và trí nhớ nhân vật xuyên hồi', () => {
  // Mọi nhiệm vụ chính đều có thưởng bất đối xứng (chinh_phap mạnh PK, thuc_nghe mạnh đồng) & kẹp biên chuẩn
  for (const q of MAIN_QUESTS) {
    const cp = q.approaches.chinh_phap.reward;
    const tn = q.approaches.thuc_nghe.reward;
    const qb = q.approaches.quyen_bien.reward;
    assert.ok(cp.pk > tn.pk, `${q.id}: chinh_phap phải trao nhiều PK hơn thuc_nghe`);
    assert.ok(tn.dong > cp.dong, `${q.id}: thuc_nghe phải trao nhiều tiền đồng hơn chinh_phap`);
    for (const r of [cp, tn, qb]) {
      assert.ok(r.pk >= 1 && r.pk <= SAGA_PK_MAX, `${q.id}: PK nằm trong 1..${SAGA_PK_MAX}`);
      assert.ok(r.dong >= 1 && r.dong <= SAGA_DONG_MAX, `${q.id}: đồng nằm trong 1..${SAGA_DONG_MAX}`);
      assert.equal('ngoc' in r, false, `${q.id}: tuyệt đối 0 Ngọc thưởng`);
    }
  }

  // Vòng đời tiêu thụ đặc quyền
  const s = S.createState(NOW);
  setSagaPerk(s, 'tea_free_dui', true, '2026-11-23');
  setSagaPerk(s, 'freeBoatTokens', 3, '2026-11-23');
  setSagaPerk(s, 'cure_voucher', 1, '2026-11-23');

  assert.equal(consumeSagaPerk(s, 'tea_free_dui', 1, '2026-11-23'), true);
  assert.equal(consumeSagaPerk(s, 'tea_free_dui', 1, '2026-11-23'), false, 'chỉ miễn phí 1 tuần trà mỗi ngày');
  assert.equal(consumeSagaPerk(s, 'tea_free_dui', 1, '2026-11-24'), true, 'sang ngày mới tự mở lại chén trà miễn phí');

  assert.equal(consumeSagaPerk(s, 'freeBoatTokens', 1, '2026-11-24'), true);
  assert.equal(s.saga.perks.freeBoatTokens, 2);
  assert.equal(consumeSagaPerk(s, 'freeBoatTokens', 2, '2026-11-24'), true);
  assert.equal('freeBoatTokens' in s.saga.perks, false, 'dùng hết 3 vé đò phải xóa sạch khóa');

  assert.equal(consumeSagaPerk(s, 'cure_voucher', 1, '2026-11-24'), true);
  assert.equal('cure_voucher' in s.saga.perks, false);

  // 3 tuyến nhân vật định kỳ đều có >= 3 nhiệm vụ và nhớ lựa chọn của người chơi
  for (const arc of Object.values(RECURRING_NPC_ARCS)) {
    assert.ok(arc.questIds.length >= 3, `Tuyến ${arc.id} phải xuyên >= 3 nhiệm vụ`);
  }

  const sgA = freshSagaState(TODAY);
  const sgB = freshSagaState(TODAY);
  sgB.choices.m03 = 'thuc_nghe';
  assert.notEqual(npcMemoryLine('van_coc', sgA), npcMemoryLine('van_coc', sgB), 'Vân Cốc nhớ lựa chọn ở M03');

  const lineCareer0 = npcMemoryLine('khong_tiensinh', sgA, { completedQuestIds: [] });
  const lineCareer6 = npcMemoryLine('khong_tiensinh', { ...sgA, choices: { m06: 'quyen_bien' } }, { completedQuestIds: ['q01', 'q02', 'q03', 'q04', 'q05', 'q07'] });
  assert.notEqual(lineCareer0, lineCareer6, 'Khổng Tiên Sinh & An nhớ thành quả Chân Nghề + tài trợ Ca Đài M06');

  const lineLb0 = npcMemoryLine('hoc_tro_loban', sgA);
  const lineLb1 = npcMemoryLine('hoc_tro_loban', { ...sgA, choices: { m08: 'chinh_phap' } });
  assert.notEqual(lineLb0, lineLb1, 'Học trò Lỗ Ban đổi lời khai tùy hướng giải quyết ở M08');
});

test('Đơn vị tiền tệ bankDong: 250 xu (2.5 đồng) bị từ chối, 15.000 xu (150 đồng) mới đạt ngưỡng M09', () => {
  const s = S.createState(NOW);
  s.life = { ...LIFE.lifeState(s), bank: 250 }; // 250 xu = 2.5 đồng
  const ctx250 = buildEvalContext({ state: s, now: NOW });
  assert.equal(ctx250.bankDong, 2, '250 xu chỉ tương đương 2 đồng nguyên');
  assert.equal(evalCondition({ op: 'bankDong', min: 150 }, ctx250).met, false, '250 xu tuyệt đối không được lọt qua bankDong: 150');

  s.life.bank = 14_999;
  assert.equal(evalCondition({ op: 'bankDong', min: 150 }, buildEvalContext({ state: s, now: NOW })).met, false, '14.999 xu vẫn dưới 150 đồng');

  s.life.bank = 15_000; // 150 * DONG (100 xu)
  const ctx15k = buildEvalContext({ state: s, now: NOW });
  assert.equal(ctx15k.bankDong, 150);
  assert.equal(evalCondition({ op: 'bankDong', min: 150 }, ctx15k).met, true, '15.000 xu (150 đồng) đạt chuẩn bankDong: 150');
});

test('Luồng động T1–T4: T1 nhận đủ an0..an2 + 7 sảnh khách (loại trừ thuvien) và bắt buộc đối chiếu 2 manh mối; T2/T3/T4 kẹp trần ngày', () => {
  // T1: loại trừ cứng thuvien & điểm < 0.60
  const s = S.createState(NOW);
  assert.equal(onClientCaseSolved(s, { kind: 'desk', hallId: 'thuvien', total: 0.95 }, TODAY), null, 'Sảnh Thư Viện không có khách — cấm kích hoạt T1');
  assert.equal(onClientCaseSolved(s, { kind: 'npc', slot: 0, total: 55 }, TODAY), null, 'Điểm dưới 60% không mở hậu truyện T1');

  // T1: kích hoạt trên cả an0..an2 lẫn đủ 7 sảnh nghề phục vụ khách
  for (const hallId of ['dieuhau', 'duongtrach', 'cachcuc', 'hophon', 'trach', 'tuvi', 'tuongphap']) {
    const stHall = S.createState(NOW);
    const fu = onClientCaseSolved(stHall, { kind: 'desk', hallId, total: 0.85, pid: 'p_hall' }, TODAY);
    assert.ok(fu && fu.date === TODAY && fu.clues.length >= 2, `Sảnh ${hallId} phải tổng hợp được hậu truyện T1`);
  }

  const fuCourt = onClientCaseSolved(s, { kind: 'npc', slot: 1, total: 82, npc: { call: 'Chú Bảy Thợ Rèn' } }, TODAY);
  assert.ok(fuCourt && fuCourt.slot === 'an1');

  // Chưa xác minh 2 manh mối -> claimThreadMilestone('t1') từ chối
  const ctxUnverified = buildEvalContext({ state: s, now: NOW });
  const prematureClaim = claimThreadMilestone(s, 't1', ctxUnverified);
  assert.equal(prematureClaim.ok, false, 'Chưa đối chiếu 2 manh mối không được nhận thưởng T1');

  // Giải câu đố 2 manh mối T1: ở chế độ 3D bắt buộc đã khảo sát đủ manh mối trong sg.inspected trước khi đối chiếu
  const tpl = CLIENT_FOLLOWUP_TEMPLATES[fuCourt.tag.split('-')[0].toUpperCase()] || CLIENT_FOLLOWUP_TEMPLATES.CD;
  const puzUninspected3D = submitQuestPuzzle(s, 't1', { pickedIds: [...tpl.puzzleSpec.required] }, ctxUnverified);
  assert.equal(puzUninspected3D.ok, false, 'Ở chế độ 3D chưa khảo sát hiện trường thì submitQuestPuzzle phải từ chối');
  for (const cid of fuCourt.clues) markSagaInspected(s, cid, NOW.getTime(), TODAY);
  const puzT1 = submitQuestPuzzle(s, 't1', { pickedIds: [...tpl.puzzleSpec.required] }, ctxUnverified);
  assert.equal(puzT1.ok, true);
  const okClaimT1 = claimThreadMilestone(s, 't1', buildEvalContext({ state: s, now: NOW }));
  assert.equal(okClaimT1.ok, true);
  assert.ok(okClaimT1.pkGained > 0 && okClaimT1.dongGained > 0);
  assert.equal(claimThreadMilestone(s, 't1', buildEvalContext({ state: s, now: NOW })).ok, false, 'Chống nhận lặp T1 trong cùng ngày');

  // T2: Nhịp Tiết Khí + kẹp trần PK ngày SAGA_DAILY_PK_CAP (20 PK)
  s.daily.got.lich = true;
  const okClaimT2 = claimThreadMilestone(s, 't2', buildEvalContext({ state: s, now: NOW }));
  assert.equal(okClaimT2.ok, true);
  assert.equal(SOLAR_TERMS_VI.length, 24);

  // T3: 4 cụm phủ kín 13 đơn Chân Nghề Q01..Q13 (gồm Q04, Q05, Q06, Q07, Q08 & Q11..Q13)
  const coveredCareerIds = CAREER_BRIDGE_ARCS.flatMap((a) => a.questIds).sort();
  assert.deepEqual(
    coveredCareerIds,
    ['q01', 'q02', 'q03', 'q04', 'q05', 'q06', 'q07', 'q08', 'q09', 'q10', 'q11', 'q12', 'q13'],
    '4 cụm T3 phải bao phủ trọn vẹn 13 đơn Q01..Q13',
  );
  const ctxWithQ07 = buildEvalContext({ state: s, careerSummary: { completedQuestIds: ['q07'] }, now: NOW });
  const claimT3CaDai = claimThreadMilestone(s, 't3_ca_dai', ctxWithQ07);
  assert.equal(claimT3CaDai.ok, true, 'Hoàn tất Q07 nhận được thưởng cụm Ca Đài Đoài Trạch');

  // T4: Quán trà, Cơ duyên phương vị & Tiếng vọng đa kiếp (kẹp trần ngày 20 PK)
  s.stationsVisited.push('tra');
  LIFE.lifeState(s).fate = { done: TODAY, streak: 2 };
  s.incarnation = { chart: { can: 1 }, at: 1000, n: 3 };
  s.ascended = { at: 2000, count: 1 };

  const claimTea = claimThreadMilestone(s, 't4_tea', buildEvalContext({ state: s, now: NOW }));
  assert.equal(claimTea.ok, true);
  const claimFate = claimThreadMilestone(s, 't4_fate', buildEvalContext({ state: s, now: NOW }));
  assert.equal(claimFate.ok, true);
  assert.ok(s.saga.daily.pkGain <= SAGA_DAILY_PK_CAP, `Tổng PK mạch lặp trong ngày không vượt ${SAGA_DAILY_PK_CAP}`);

  const claimLegacy = claimThreadMilestone(s, 't4_legacy_3', buildEvalContext({ state: s, now: NOW }));
  assert.equal(claimLegacy.ok, true);
  assert.equal(s.saga.flags.rebornEchoSeen, 1);
});

// ============================================================================
//  4. Ma trận 360 đường đi Zero-Soft-Lock (8 hồ sơ × 15 nhiệm vụ × 3 hướng)
// ============================================================================

const PROFILES = [
  {
    id: 'p1_fresh_guest_offline_0coin_3d',
    label: '1. Fresh Guest Offline 0-Coin 3D',
    online: false,
    is3D: true,
    divinationEnabled: true,
    guest: true,
  },
  {
    id: 'p2_fresh_guest_offline_0coin_2d',
    label: '2. Fresh Guest Offline 0-Coin 2D',
    online: false,
    is3D: false,
    divinationEnabled: true,
    guest: true,
  },
  {
    id: 'p3_honest_nghiep0_day1',
    label: '3. Honest nghiep===0 Day-1',
    online: false,
    is3D: true,
    divinationEnabled: true,
    honestDay1: true,
  },
  {
    id: 'p4_ios_no_divination_3d',
    label: '4. iOS !divination 3D',
    online: true,
    is3D: true,
    divinationEnabled: false,
  },
  {
    id: 'p5_ios_no_divination_2d',
    label: '5. iOS !divination 2D',
    online: true,
    is3D: false,
    divinationEnabled: false,
  },
  {
    id: 'p6_non_flyer_lv5_outer_sky',
    label: '6. Non-Flyer Lv 5 on Outer Sky Islands',
    online: true,
    is3D: true,
    divinationEnabled: true,
    nonFlyerLv5: true,
  },
  {
    id: 'p7_robe_ymenh_vs_ybach_0ngoc',
    label: '7. Default y_menh vs Coin y_bach Robe with 0 Ngọc',
    online: true,
    is3D: true,
    divinationEnabled: true,
    robeZeroNgoc: true,
  },
  {
    id: 'p8_full_stomach_and_sitsecs_reset',
    label: '8. Full Stomach & Panel-Close sitSecs Reset',
    online: true,
    is3D: true,
    divinationEnabled: true,
    fullStomachAndSitReset: true,
  },
];

function createProfileState(profile, questIndex = 0) {
  const s = S.createState(NOW);
  s.ngoc = 0;
  s.tea = { totalMin: 0 };
  s.player = {
    name: 'Lữ Khách',
    yong: { primary: ['\u6728', '\u706b', '\u571f', '\u91d1', '\u6c34'][questIndex % 5] },
  };
  s.life = {
    ...LIFE.lifeState(s),
    xu: 0,
    bank: 0,
    earned: 0,
    spent: 0,
    debt: 0,
    nghiep: 0,
    full: 80,
    wake: 82,
    hp: 95,
    ill: null,
    waterCarries: 0,
    mineCount: 0,
    boatTrips: 0,
    meals: { day: NOW.toDateString(), n: 0 },
  };

  if (profile.nonFlyerLv5) {
    // Cấp 5 (Luyện Khí tầng 1, effLevel = 5 < 8 nên tuyệt đối chưa thể tự bay!)
    s.xp = 380;
    s.realm = { idx: 1, tries: 0, last: null };
  }

  if (profile.robeZeroNgoc) {
    // Kiểm luân phiên cả áo mặc định y_menh lẫn áo mua bằng đồng y_bach với đúng 0 Ngọc
    const useYBach = questIndex % 2 === 1;
    s.owned = useYBach ? ['y_menh', 'y_bach', 'pk_none', 'fx_none'] : ['y_menh', 'pk_none', 'fx_none'];
    s.equipped = { ...s.equipped, robe: useYBach ? 'y_bach' : 'y_menh' };
    s.ngoc = 0;
  }

  if (profile.fullStomachAndSitReset) {
    // Bụng đã no căng 99 (LIFE.eat sẽ từ chối err='full'), mới ăn 1 bữa lớn trong ngày
    s.life.full = 99;
    s.life.meals = { day: NOW.toDateString(), n: 1 };
    const eatAttempt = LIFE.eat(s.life, 'com', 'stall', NOW.getTime());
    assert.equal(eatAttempt.ok, false, 'Khi full=99, LIFE.eat từ chối ăn thêm');
    assert.equal(eatAttempt.err, 'full');
  }

  if (profile.honestDay1) {
    assert.equal(s.life.nghiep, 0);
    assert.equal(samhoi(s.life).ok, false, 'Người chơi lương thiện nghiep===0 bị samhoi từ chối nên M11 không được ép samhoi');
  }

  return s;
}

function earnOfflineWater(state, carriesCount) {
  const n = Math.max(1, Math.ceil(carriesCount));
  for (let i = 0; i < n; i++) {
    state.life.waterCarries = (state.life.waterCarries || 0) + 1;
    LIFE.earn(state.life, 25); // Gánh nước Giếng Đông ngoại tuyến hoàn toàn hợp lệ trên mọi chế độ
  }
}

function meditateForProfile(profile, state, targetSecs) {
  if (profile.fullStomachAndSitReset) {
    // Mô phỏng đóng bảng Trà Thất sau mỗi 15 giây làm biến sitSecs ngoài main.js reset về 0
    let acc = 0;
    while (acc < targetSecs) {
      const chunk = Math.min(15, targetSecs - acc);
      latchSitSeconds(state, chunk, TODAY);
      latchSitSeconds(state, 0, TODAY); // đóng bảng -> rawSitSecs về 0!
      acc += chunk;
    }
  } else {
    addMeditateSeconds(state, targetSecs, targetSecs, TODAY);
  }
}

function performLegitQuestActions(profile, state, questId, approachId) {
  const quest = QUEST_BY_ID[questId];
  const baseCtx = buildEvalContext({
    state,
    is3D: profile.is3D,
    divinationEnabled: profile.divinationEnabled,
    online: profile.online,
    canFly: false,
    flying: false,
    now: NOW,
  });

  // 1) Ở chế độ 3D: khảo sát các manh mối hiện trường của nhiệm vụ (trên Đảo Ngoại M14 kiểm chứng luôn Hạc Vân Đài 2 chiều!)
  if (profile.is3D) {
    for (const c of quest.clues || []) {
      if (profile.nonFlyerLv5 && c.layer === 'sky') {
        const wpOut = resolveWaypoint(
          { x: c.x, y: 460, z: c.z, layer: 'sky', label: c.label },
          { playerX: 0, playerY: 460, playerZ: 205, canFly: false },
        );
        if (Math.hypot(c.x - (-640), c.z - 420) <= 135 || Math.hypot(c.x - 1290, c.z - 60) <= 95) {
          assert.equal(wpOut.stepKind, 'crane_to_outer', `${questId}: người chơi Lv5 chưa biết bay phải đi qua Hạc Vân Đài ra đảo ngoại`);
          assert.equal(wpOut.requiresShuttle, true);
          const wpBack = resolveWaypoint(
            quest.turnIn,
            { playerX: c.x, playerY: 460, playerZ: c.z, canFly: false },
          );
          assert.equal(wpBack.stepKind, 'crane_to_hub', `${questId}: đảo ngoại không cầu phải có Hạc Vân Đài đưa khách Lv5 quay về`);
        }
      }
      markSagaInspected(state, c.id, NOW.getTime(), TODAY);
    }
  }

  // 2) Giải câu đố của nhiệm vụ (nếu có) bằng hàm giải thật submitQuestPuzzle
  if (quest.puzzle) {
    if (quest.puzzle.type === 'evidence') {
      const pRes = submitQuestPuzzle(state, questId, { pickedIds: [...quest.puzzle.spec.required] }, baseCtx);
      assert.equal(pRes.ok, true, `${profile.id} ${questId}: giải bài evidence phải thành công`);
    } else if (quest.puzzle.type === 'constraint') {
      const validChoice = findValidConstraintChoice(quest.puzzle.spec, baseCtx);
      assert.ok(validChoice, `${profile.id} ${questId}: phải tìm được tổ hợp constraint hợp lệ`);
      const pRes = submitQuestPuzzle(state, questId, { choiceMap: validChoice }, baseCtx);
      assert.equal(pRes.ok, true, `${profile.id} ${questId}: giải bài constraint phải thành công`);
    }
  }

  // 3) Thực hiện đúng các hành động tương ứng với từng nhiệm vụ & hướng tiếp cận mà KHÔNG vi phạm ràng buộc hồ sơ
  const visit = (stId) => {
    if (!state.stationsVisited.includes(stId)) state.stationsVisited.push(stId);
  };

  switch (questId) {
    case 'm01': {
      state.daily.got.lich = true;
      visit('lich');
      if (approachId === 'chinh_phap') {
        state.daily.got.compass = true;
        visit('compass');
      } else if (approachId === 'thuc_nghe') {
        state.daily.got.huong = true;
        earnOfflineWater(state, 1);
      } else {
        state.tea.totalMin += 1;
        visit('tangy');
      }
      break;
    }
    case 'm02': {
      state.daily.got.lich = true;
      state.daily.got.compass = true;
      visit('lich');
      visit('compass');
      if (approachId === 'thuc_nghe') {
        earnOfflineWater(state, 1);
      } else if (approachId === 'quyen_bien') {
        state.tea.totalMin += 1;
      }
      break;
    }
    case 'm03': {
      visit('tra');
      state.daily.got.lich = true;
      if (approachId === 'thuc_nghe') {
        earnOfflineWater(state, 2);
        // Góp Hòm Gạo Nghĩa Tình 15 đồng (ngoại tuyến & an toàn iOS ngay Ngày 1!)
        assert.equal(LIFE.pay(state.life, 15), true);
        setSagaFlag(state, 'm03_charity_box', true, TODAY);
      } else if (approachId === 'quyen_bien') {
        meditateForProfile(profile, state, 30);
      }
      break;
    }
    case 'm04': {
      state.daily.got.lich = true;
      state.daily.got.compass = true;
      visit('compass');
      if (approachId === 'thuc_nghe') {
        earnOfflineWater(state, 1);
      } else if (approachId === 'quyen_bien') {
        earnOfflineWater(state, 1);
        assert.equal(LIFE.pay(state.life, 15), true);
      }
      break;
    }
    case 'm05': {
      state.daily.got.lich = true;
      visit('lich');
      if (approachId === 'thuc_nghe') {
        earnOfflineWater(state, 2);
      } else if (approachId === 'quyen_bien') {
        earnOfflineWater(state, 1);
      }
      break;
    }
    case 'm06': {
      visit('tra');
      if (approachId === 'thuc_nghe') {
        earnOfflineWater(state, 2);
      } else if (approachId === 'quyen_bien') {
        state.tea.totalMin += 1;
        earnOfflineWater(state, 3); // đủ 60 đồng tài trợ đêm diễn Ca Đài
      }
      break;
    }
    case 'm07': {
      visit('compass');
      if (approachId === 'thuc_nghe') {
        earnOfflineWater(state, 2);
      } else if (approachId === 'quyen_bien') {
        earnOfflineWater(state, 2); // đủ 50 đồng bảo trì bến thuyền
      }
      break;
    }
    case 'm08': {
      visit('compass');
      if (approachId === 'thuc_nghe') {
        earnOfflineWater(state, 1);
      }
      break;
    }
    case 'm09': {
      state.daily.got.lich = true;
      visit('lich');
      if (approachId === 'chinh_phap') {
        // Không mua nhà trực tuyến! Gửi tiết kiệm An Cư tại Tiền Trang ngoại tuyến >= 150 đồng (15.000 xu sau phí)
        earnOfflineWater(state, 7); // 175 đồng = 17.500 xu
        const dep = LIFE.deposit(state.life, 160 * DONG);
        assert.equal(dep.ok, true, 'Gửi tiết kiệm Tiền Trang hoạt động ngoại tuyến');
        assert.ok(state.life.bank >= 150 * DONG, 'Số dư Tiền Trang phải >= 15.000 xu');
      } else if (approachId === 'thuc_nghe') {
        earnOfflineWater(state, 2); // +50 đồng >= 45 đồng, full >= 70
      }
      break;
    }
    case 'm10': {
      visit('m_laoquan');
      if (approachId === 'thuc_nghe') {
        if (!profile.fullStomachAndSitReset) {
          // Ăn 1 bữa no >= 85 (hoặc 2 bữa) hợp lệ 100% không kẹt bụng đầy
          state.life.full = Math.max(state.life.full, 88);
          state.life.meals = { day: NOW.toDateString(), n: Math.max(1, state.life.meals?.n || 0) };
        }
      } else if (approachId === 'quyen_bien') {
        earnOfflineWater(state, 2); // đủ 40 đồng góp quỹ thuốc nghĩa tình
      }
      break;
    }
    case 'm11': {
      visit('huong');
      if (approachId === 'thuc_nghe') {
        earnOfflineWater(state, 2); // gánh nước ngoại tuyến thay mỏ CMINE
        earnOfflineWater(state, 1);
        assert.equal(LIFE.pay(state.life, 15), true);
        setSagaFlag(state, 'm11_charity_deed', true, TODAY);
      } else if (approachId === 'quyen_bien') {
        earnOfflineWater(state, 4); // đủ 80 đồng quỹ cứu trợ thợ mỏ
      }
      break;
    }
    case 'm12': {
      visit('tra');
      if (approachId === 'chinh_phap') {
        if (profile.divinationEnabled) {
          visit('vanbia');
          const sy = S.suiYear ? S.suiYear(NOW) : { year: NOW.getFullYear() };
          state.thaitue = { year: { year: sy.year || NOW.getFullYear() }, day: TODAY, days: 1 };
        } else {
          // iOS !divination: dùng trạm m_vanxuong / m_laoquan (KHÔNG phải mã phòng vanxuong/laoquan!)
          visit('m_vanxuong');
          visit('m_laoquan');
          state.daily.got.lich = true;
        }
      } else if (approachId === 'thuc_nghe') {
        meditateForProfile(profile, state, 60);
      } else {
        meditateForProfile(profile, state, 15);
      }
      break;
    }
    case 'm13': {
      visit('compass');
      visit('tra');
      if (approachId === 'thuc_nghe') {
        meditateForProfile(profile, state, 30);
      } else if (approachId === 'quyen_bien') {
        state.tea.totalMin += 1;
      }
      break;
    }
    case 'm14': {
      visit('compass');
      state.daily.got.lich = true;
      if (!profile.is3D && approachId === 'thuc_nghe') {
        earnOfflineWater(state, 2); // +50 đồng >= 40 đồng trên nhánh 2D
      }
      break;
    }
    case 'm15': {
      if (!profile.is3D) {
        visit('door_chinhdien');
      }
      state.tea.totalMin += 1;
      if (approachId === 'thuc_nghe' && !profile.is3D) {
        earnOfflineWater(state, 1);
      }
      if (approachId === 'quyen_bien') {
        const mottoRes = submitMotto(
          state,
          'Tay giữ chữ tín, lòng sáng như trăng nơi quán trà núi',
          buildEvalContext({ state, is3D: profile.is3D, divinationEnabled: profile.divinationEnabled, now: NOW }),
        );
        assert.equal(mottoRes.ok, true, 'Khắc lời tâm niệm M15 hợp lệ');
      }
      break;
    }
    default:
      break;
  }

  // 4) Trả ngữ cảnh đứng tại điểm bàn giao turnIn (3D) hoặc mở trạm tương ứng (2D)
  const ti = quest.turnIn;
  return buildEvalContext({
    state,
    playerWorld: profile.is3D ? { x: ti.x, y: ti.y || 0, z: ti.z } : { x: 3, y: 0, z: 43 },
    activeStation2D: profile.is3D ? null : ti.station2D,
    inHeaven: Boolean(profile.is3D && ti.layer === 'heaven'),
    canFly: false,
    flying: false,
    is3D: profile.is3D,
    divinationEnabled: profile.divinationEnabled,
    online: profile.online,
    now: NOW,
  });
}

test('360-path Zero-Soft-Lock Matrix: 8 hồ sơ × 15 nhiệm vụ × 3 hướng tiếp cận = 360 đường đi đạt 0 điểm kẹt', () => {
  assert.equal(PROFILES.length, 8);
  assert.equal(MAIN_QUEST_IDS.length, 15);
  assert.equal(VALID_APPROACHES.length, 3);

  let verifiedPaths = 0;

  for (const profile of PROFILES) {
    for (let qIdx = 0; qIdx < MAIN_QUEST_IDS.length; qIdx++) {
      const questId = MAIN_QUEST_IDS[qIdx];
      for (const approachId of VALID_APPROACHES) {
        const state = createProfileState(profile, qIdx);

        // Mở khóa tuần tự tới đúng questId cần kiểm chứng
        for (let prev = 0; prev < qIdx; prev++) {
          recordQuestCompletion(state, MAIN_QUEST_IDS[prev], approachId, null, NOW.getTime() - (qIdx - prev) * 1000, TODAY);
        }

        const activeId = activateQuestIfNeeded(state, null, TODAY);
        assert.equal(activeId, questId, `[${profile.id}] ${questId}:${approachId} phải là nhiệm vụ đang mở`);

        if (profile.nonFlyerLv5) {
          const preCtx = buildEvalContext({ state, is3D: true, canFly: false, flying: false, now: NOW });
          assert.equal(preCtx.effLevel, 5, 'Hồ sơ 6 giữ đúng cấp hiệu lực 5 (< Cấp 8)');
          assert.equal(preCtx.canFly, false, 'Hồ sơ 6 tuyệt đối không có quyền tự bay');
        }

        // Thực thi hành động hợp lệ theo đúng giới hạn của hồ sơ
        const turnInCtx = performLegitQuestActions(profile, state, questId, approachId);
        assert.equal(selectSagaApproach(state, questId, approachId, TODAY), true);

        const doneRes = completeSagaQuest(state, questId, approachId, turnInCtx);
        assert.equal(
          doneRes.ok,
          true,
          `SOFT-LOCK tại [${profile.label}] -> ${questId} (${approachId}): ${doneRes.reason} — ${doneRes.reasonVi}`,
        );
        assert.equal(state.ngoc, 0, `[${profile.id}] ${questId}:${approachId} không được phát sinh hay tốn Ngọc`);
        assert.equal(turnInCtx.flying, false, `[${profile.id}] không được bật cờ bay cưỡng bức`);
        assert.equal(state.saga.done[questId].approach, approachId);

        verifiedPaths += 1;
      }
    }
  }

  assert.equal(verifiedPaths, 360, 'Phải kiểm chứng thành công trọn vẹn 360/360 đường đi');
});

// ============================================================================
//  5. Kiểm toán tọa độ không gian (!blockedByBuilding & walkable)
// ============================================================================

test('Spatial audit: toàn bộ tọa độ nhân vật, điểm trả nhiệm vụ, manh mối ngoài trời & lộ trình hộ tống M06 đều thoáng (!blockedByBuilding & walkable)', () => {
  const pointsToCheck = [];

  for (const q of MAIN_QUESTS) {
    if (q.turnIn && !q.turnIn.roomKey) {
      pointsToCheck.push({ tag: `turnIn:${q.id}`, x: q.turnIn.x, y: q.turnIn.y || 0, z: q.turnIn.z, layer: q.turnIn.layer || 'mortal' });
    }
    for (const c of q.clues || []) {
      if (!c.roomKey && !c.dynamicTienPhu) {
        pointsToCheck.push({ tag: `clue:${c.id}`, x: c.x, y: c.y || 0, z: c.z, layer: c.layer || 'mortal' });
      }
    }
  }

  for (const n of SAGA_NPCS) {
    pointsToCheck.push({ tag: `dataNpc:${n.id}`, x: n.x, y: n.y || 0, z: n.z, layer: n.layer || 'mortal' });
    if (n.companion) {
      pointsToCheck.push({ tag: `companion:${n.companion.id}`, x: n.companion.x, y: n.companion.y || 0, z: n.companion.z, layer: 'mortal' });
    }
  }

  for (const lm of SAGA_LANDMARKS) {
    pointsToCheck.push({ tag: `landmark:${lm.id}`, x: lm.x, y: lm.y || 0, z: lm.z, layer: lm.layer || 'mortal' });
  }

  for (const wn of SAGA_WORLD_NPCS) {
    pointsToCheck.push({ tag: `worldNpc:${wn.id}`, x: wn.x, y: wn.y ?? 0, z: wn.z, layer: wn.layer || 'mortal' });
  }

  for (const cp of SAGA_CLUE_PROPS) {
    const layer = (cp.y || 0) >= 380 ? 'sky' : 'mortal';
    pointsToCheck.push({ tag: `prop:${cp.id}`, x: cp.x, y: cp.y ?? 0, z: cp.z, layer });
  }

  for (const mp of [...SAGA_MEDITATE_SPOTS, ...SAGA_VILLA_SANDBOX_SPOTS, SAGA_CHARITY_SPOT]) {
    pointsToCheck.push({ tag: `spot:${mp.id}`, x: mp.x, y: mp.y ?? 0, z: mp.z, layer: 'mortal' });
  }

  // Lấy mẫu dày lộ trình hộ tống M06 (-124, 20.5) -> (-120, 10.8) dọc đại lộ Đoài Cung
  for (let step = 0; step <= 10; step++) {
    const t = step / 10;
    const ex = SAGA_ESCORT_M06.start.x + (SAGA_ESCORT_M06.goal.x - SAGA_ESCORT_M06.start.x) * t;
    const ez = SAGA_ESCORT_M06.start.z + (SAGA_ESCORT_M06.goal.z - SAGA_ESCORT_M06.start.z) * t;
    pointsToCheck.push({ tag: `escort_m06:${step}/10`, x: ex, y: 0, z: ez, layer: 'mortal' });
  }

  assert.ok(pointsToCheck.length >= 80, 'Phải quét đầy đủ danh sách tọa độ Saga');

  const violations = [];
  for (const pt of pointsToCheck) {
    if (pt.layer === 'heaven') continue;
    const elev = pt.layer === 'sky' ? 460 : (pt.y > 0 ? pt.y : heightAt(pt.x, pt.z));
    const hitBuilding = blockedByBuilding(pt.x, pt.z, elev);
    if (hitBuilding) {
      violations.push(`${pt.tag} (${pt.x}, ${pt.y}, ${pt.z}) bị kẹt trong khối công trình (blockedByBuilding=true)`);
      continue;
    }
    if (pt.layer === 'mortal' && pt.x <= 4306) {
      const hasPlat = platformTop(pt.x, pt.z, elev + 1) != null;
      const isWalk = hasPlat || walkable(pt.x, pt.z);
      const tile = worldToTile(pt.x, pt.z);
      const tileBlocked = blockedAt(tile.x, tile.y, { x: tile.x, y: tile.y, y3: elev });
      if (!isWalk || tileBlocked) {
        violations.push(`${pt.tag} (${pt.x}, ${pt.y}, ${pt.z}) không đi bộ được (walkable=${isWalk}, blockedAt=${tileBlocked})`);
      }
    }
  }

  assert.equal(violations.length, 0, `Phát hiện tọa độ vi phạm va chạm:\n${violations.join('\n')}`);
});

// ============================================================================
//  6. Kiểm toán ngôn ngữ: iOS !divination, 0 từ hù dọa, 0 chữ Hán, 0 từ ngoại lai cấm
// ============================================================================

function collectStringsRecursive(obj, pathPrefix = '', out = []) {
  if (typeof obj === 'string') {
    out.push({ path: pathPrefix, text: obj });
    return out;
  }
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) collectStringsRecursive(obj[i], `${pathPrefix}[${i}]`, out);
    return out;
  }
  if (obj && typeof obj === 'object' && !(obj instanceof RegExp)) {
    for (const [k, v] of Object.entries(obj)) {
      // Bỏ qua các khóa định danh kỹ thuật nội bộ kiểu id / flagKey / station2D / roomKey / propKind / gear / clip
      if (/^(id|actId|questId|giverNpcId|npcId|personaId|mentorNpcId|spotId|flagKey|flagGrant|perk|echo|station2D|roomKey|layer|type|kind|op|field|ruleKey|prefix|targetKey|look|gear|greetClip|idleGesture|altGesture|walkClip|arriveClip|propKind|aiEnabled|clueOnArrive)$/.test(k)) {
        continue;
      }
      if ((k === 'questIds' || k === 'npcIds' || k === 'activeQuests' || k === 'activeThreads' || k === 'altStations2D' || k === 'poolIds' || k === 'required' || k === 'reject' || k === 'clues' || k === 'ids' || k === 'keys') && Array.isArray(v)) {
        continue;
      }
      if (k === 'slots' && v && typeof v === 'object') continue;
      collectStringsRecursive(v, pathPrefix ? `${pathPrefix}.${k}` : k, out);
    }
  }
  return out;
}

test('Kiểm toán ngôn ngữ toàn cục: 0 chữ Hán, 0 từ hù dọa, 0 BANNED_VI_WORDS_RE và 0 từ cấm iOS khi !divination', () => {
  const allDisplayEntries = [
    ...collectStringsRecursive(ACTS, 'ACTS'),
    ...collectStringsRecursive(MAIN_QUESTS, 'MAIN_QUESTS'),
    ...collectStringsRecursive(SAGA_PERK_META, 'SAGA_PERK_META'),
    ...collectStringsRecursive(RECURRING_NPC_ARCS, 'RECURRING_NPC_ARCS'),
    ...collectStringsRecursive(CAREER_BRIDGE_ARCS, 'CAREER_BRIDGE_ARCS'),
    ...collectStringsRecursive(CLIENT_FOLLOWUP_TEMPLATES, 'CLIENT_FOLLOWUP_TEMPLATES'),
    ...collectStringsRecursive(SOLAR_TERMS_VI, 'SOLAR_TERMS_VI'),
    ...collectStringsRecursive(SAGA_NPCS, 'SAGA_NPCS'),
    ...collectStringsRecursive(SAGA_LANDMARKS, 'SAGA_LANDMARKS'),
    ...collectStringsRecursive(SAGA_BARKS, 'SAGA_BARKS'),
    ...collectStringsRecursive(PORTALS, 'PORTALS'),
    ...collectStringsRecursive(SKY_CRANE_SHUTTLES, 'SKY_CRANE_SHUTTLES'),
    ...collectStringsRecursive(SAGA_WORLD_NPCS, 'SAGA_WORLD_NPCS'),
    ...collectStringsRecursive(SAGA_CLUE_PROPS, 'SAGA_CLUE_PROPS'),
  ];

  assert.ok(allDisplayEntries.length >= 400, 'Phải quét toàn bộ kho văn bản hiển thị Saga');

  const hanziLeaks = [];
  const scareLeaks = [];
  const bannedViLeaks = [];

  for (const { path: p, text } of allDisplayEntries) {
    if (HANZI_RE.test(text)) hanziLeaks.push(`${p}: "${text}"`);
    if (SCARE_WORDS_RE.test(text)) scareLeaks.push(`${p}: "${text}"`);
    if (BANNED_VI_WORDS_RE.test(text)) bannedViLeaks.push(`${p}: "${text}"`);
  }

  assert.equal(hanziLeaks.length, 0, `Rò rỉ chữ Hán:\n${hanziLeaks.slice(0, 10).join('\n')}`);
  assert.equal(scareLeaks.length, 0, `Rò rỉ từ hù dọa:\n${scareLeaks.slice(0, 10).join('\n')}`);
  assert.equal(bannedViLeaks.length, 0, `Rò rỉ BANNED_VI_WORDS_RE:\n${bannedViLeaks.slice(0, 10).join('\n')}`);

  // Kiểm nghiêm ngặt chế độ iOS (!divinationEnabled) với cả /xin xăm|bói|giải hạn|đổi vận/i và IOS_BANNED_RE
  const iosState = S.createState(NOW);
  onClientCaseSolved(iosState, { kind: 'npc', slot: 0, total: 90 }, TODAY);
  const iosCtx = buildEvalContext({ state: iosState, divinationEnabled: false, is3D: true, now: NOW });
  const iosProj = evaluateAllSaga(iosCtx);

  const iosStrings = [];
  for (const act of iosProj.acts) {
    iosStrings.push({ p: `act:${act.id}`, t: `${act.title} | ${act.summary} | ${act.lead}` });
  }
  for (const q of iosProj.quests) {
    iosStrings.push({ p: `quest:${q.id}`, t: `${q.title} | ${q.summary} | ${q.lead}` });
    for (const c of q.clues) iosStrings.push({ p: `clue:${c.id}`, t: c.label });
    for (const ap of q.approachList) {
      iosStrings.push({ p: `ap:${q.id}:${ap.id}`, t: `${ap.name} | ${ap.desc} | ${ap.label}` });
      for (const st of ap.steps) iosStrings.push({ p: `step:${st.id}`, t: st.label });
    }
  }
  for (const npc of SAGA_NPCS) {
    iosStrings.push({ p: `npcSafe:${npc.id}`, t: npc.safeName });
    iosStrings.push({ p: `npcMem:${npc.id}`, t: npcMemoryLine(npc.id, iosState.saga, null, false) });
  }
  for (const [npcId, lines] of Object.entries(SAGA_BARKS)) {
    for (const line of lines) iosStrings.push({ p: `bark:${npcId}`, t: line });
  }
  iosStrings.push({ p: 't4.riddle', t: iosProj.threads.t4.fateRiddle.riddleVi });

  const iosLeaks = [];
  for (const { p, t } of iosStrings) {
    if (IOS_STRICT_RE.test(t) || IOS_BANNED_RE.test(t)) {
      iosLeaks.push(`${p}: "${t}"`);
    }
  }
  assert.equal(iosLeaks.length, 0, `Rò rỉ từ cấm iOS khi !divination:\n${iosLeaks.join('\n')}`);

  // formatElementVi chuyển sạch cả chữ Hán nội bộ sang thuần Việt
  for (const [raw, expected] of [['\u6728', 'Mộc'], ['\u706b', 'Hỏa'], ['\u571f', 'Thổ'], ['\u91d1', 'Kim'], ['\u6c34', 'Thủy']]) {
    const out = formatElementVi(raw);
    assert.equal(out, expected);
    assert.equal(HANZI_RE.test(out), false);
  }
});

test('Phase 4 QA Regressions: M08 sandbox array/score>=75, sagaState(state) giữ nguyên daily.date, sg.claimed 120 ngày không xóa mốc vĩnh viễn & 100% clue ID parity', () => {
  // 1) M08 Dương Trạch sandbox: chuẩn hóa presets dạng mảng & điểm >= 75 mở khóa m08_villa_sandbox
  const rawPresets = SAGA_VILLA_SANDBOX_PRESETS;
  const normalizedPresets = Array.isArray(rawPresets) ? rawPresets : Object.values(rawPresets || {});
  assert.equal(normalizedPresets.length, 3, 'M08 Dương Trạch sandbox phải chuẩn hóa đủ 3 phương án bài trí');
  assert.equal(SAGA_VILLA_MIN_SCORE, 75);

  const goodAudit = evaluateVillaSandbox('chuan_minh_duong', '\u6728');
  assert.ok(goodAudit.score >= SAGA_VILLA_MIN_SCORE, `Phương án chuẩn Minh Đường phải đạt >= 75 (nhận ${goodAudit.score})`);
  assert.ok(typeof goodAudit.reasonVi === 'string' && goodAudit.reasonVi.length > 10);
  assert.ok(Array.isArray(goodAudit.notes));

  const badAudit = evaluateVillaSandbox('xung_cua_bi_khi', '\u6728');
  assert.ok(badAudit.score < SAGA_VILLA_MIN_SCORE, `Phương án xung cửa bí khí phải dưới 75 (nhận ${badAudit.score})`);

  const m08State = S.createState(NOW);
  m08State.saga.activeQuestId = 'm08';
  markSagaInspected(m08State, 'm08_beam', 1, TODAY);
  markSagaInspected(m08State, 'm08_well', 1, TODAY);
  markSagaInspected(m08State, 'm08_door', 1, TODAY);
  setSagaFlag(m08State, 'm08_villa_sandbox', true, TODAY);
  const m08Eval = evaluateQuest('m08', buildEvalContext({ state: m08State, is3D: true, now: NOW }));
  assert.equal(m08Eval.approaches.chinh_phap.steps.find((st) => st.id === 'm08_cp_sandbox')?.met, true);
  assert.equal(m08Eval.approaches.thuc_nghe.steps.find((st) => st.id === 'm08_tn_sandbox')?.met, true);
  assert.equal(m08Eval.approaches.quyen_bien.steps.find((st) => st.id === 'm08_qb_expose')?.met, true);
  assert.ok(SAGA_VILLA_SANDBOX_SPOTS.length >= 2, 'Đủ điểm bàn sa bàn Dương Trạch trong sân và đại sảnh');

  // 2) sagaState(state) không truyền today -> bảo toàn tuyệt đối daily.date / pkGain / teaFreeUsed (chống lỗi reset về 2026-01-01!)
  const dailyState = S.createState(NOW);
  dailyState.saga.daily = {
    date: '2026-11-23',
    followupDone: true,
    pkGain: 14,
    teaFreeUsed: true,
  };
  const sgOmitted = sagaState(dailyState);
  assert.equal(sgOmitted.daily.date, '2026-11-23', 'sagaState(state) bỏ qua today phải giữ nguyên daily.date');
  assert.equal(sgOmitted.daily.pkGain, 14, 'sagaState(state) bỏ qua today không được xóa trần PK ngày');
  assert.equal(sgOmitted.daily.followupDone, true);
  assert.equal(sgOmitted.daily.teaFreeUsed, true);

  setSagaFlag(dailyState, 'probe_flag', 1);
  markSagaInspected(dailyState, 'm01_chart', 100);
  addMeditateSeconds(dailyState, 3, 3);
  assert.equal(dailyState.saga.daily.date, '2026-11-23', 'Các hàm ghi trạng thái không truyền today vẫn giữ nguyên daily.date');
  assert.equal(dailyState.saga.daily.pkGain, 14);

  const sgRolled = sagaState(dailyState, '2026-11-24');
  assert.equal(sgRolled.daily.date, '2026-11-24', 'Truyền ngày ISO mới hợp lệ thì chuyển sang ngày mới');
  assert.equal(sgRolled.daily.pkGain, 0);

  // 3) sg.claimed cuộn 120 ngày liên tiếp (> SAGA_MAX_CLAIMED = 96) tuyệt đối KHÔNG xóa quest:* / t3:* / t4:ascended / t4:legacy_*
  const rollState = S.createState(NOW);
  const permanentKeys = [
    ...MAIN_QUEST_IDS.map((qid) => `quest:${qid}`),
    't3:career:3',
    't3:co_so',
    't3:ca_dai',
    't4:ascended',
    't4:legacy_1',
    't4:legacy_3',
  ];
  for (const pk of permanentKeys) {
    assert.equal(claimSagaKey(rollState, pk, TODAY), true);
  }
  const baseMs = Date.UTC(2026, 3, 1);
  for (let d = 0; d < 120; d++) {
    const dt = new Date(baseMs + d * 86_400_000);
    const iso = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
    claimSagaKey(rollState, `t2:${iso}`, iso);
    S.grantSagaOnce(rollState, `t4_tea:${iso}`, 2, dt);
  }
  const claimedKeysAfter = Object.keys(rollState.saga.claimed);
  assert.ok(claimedKeysAfter.length <= SAGA_MAX_CLAIMED, `sg.claimed phải kẹp <= ${SAGA_MAX_CLAIMED} (nhận ${claimedKeysAfter.length})`);
  for (const pk of permanentKeys) {
    assert.equal(rollState.saga.claimed[pk], 1, `Mốc vĩnh viễn ${pk} tuyệt đối không được bị trục xuất sau 120 ngày`);
  }
  assert.equal(rollState.saga.claimed['t2:2026-04-01'], undefined, 'Khóa ngày cũ nhất phải được dọn trước');
  assert.equal(rollState.saga.claimed['t4_tea:2026-07-29'], 1, 'Khóa ngày mới nhất vẫn được giữ lại');

  // 4) Đối chiếu 100% ID manh mối giữa saga-data.js (MAIN_QUESTS.clues + CLIENT_FOLLOWUP_TEMPLATES) và saga-world.js
  const roomExtraList = Object.values(SAGA_ROOM_EXTRA_SPOTS).flat();
  const worldCoveredClues = new Set([
    ...SAGA_CLUE_PROPS.map((c) => c.clueId),
    ...roomExtraList.map((s) => s.clueId).filter(Boolean),
    ...SAGA_DYNAMIC_CLUE_IDS,
    SAGA_ESCORT_M06.doneInspectId,
  ]);

  const missingQuestClues = MAIN_QUESTS
    .flatMap((q) => q.clues || [])
    .map((c) => c.id)
    .filter((id) => !worldCoveredClues.has(id));
  assert.deepEqual(missingQuestClues, [], `Mọi clue ID trong MAIN_QUESTS phải có điểm tương tác 3D trong saga-world.js (thiếu: ${missingQuestClues.join(', ')})`);

  // Kiểm tra mẫu T1 đều có đủ >= 2 manh mối động hợp lệ để saga-world.js dựng quanh fu.targetKey
  for (const [tag, tpl] of Object.entries(CLIENT_FOLLOWUP_TEMPLATES)) {
    const tClues = tpl.puzzleSpec?.required || tpl.clues || [];
    assert.ok(tClues.length >= 2, `Mẫu T1 ${tag} phải có ít nhất 2 manh mối hiện trường`);
    assert.ok(['tra', 'compass', 'lich'].includes(tpl.targetKey), `Mẫu T1 ${tag} phải trỏ tới trạm hẹn hợp lệ (${tpl.targetKey})`);
  }

  // 5) M04 Thực Nghề trao đặc quyền guild_shift_bonus & cloudBody lọc sạch savedAt chống xung đột mây giả
  assert.equal(QUEST_BY_ID.m04.approaches.thuc_nghe.reward.perk, 'guild_shift_bonus');
  assert.ok(SAGA_PERK_META.guild_shift_bonus, 'SAGA_PERK_META phải khai báo guild_shift_bonus');
  const sA = { ...S.createState(NOW), savedAt: 1000 };
  const sB = { ...S.createState(NOW), savedAt: 999999 };
  assert.equal(JSON.stringify(cloudBody(sA)), JSON.stringify(cloudBody(sB)), 'cloudBody phải bỏ qua savedAt để không báo xung đột mây giả');
});

// ============================================================================
//  CHẠY TOÀN BỘ SUITE
// ============================================================================

for (const t of tests) {
  try {
    await t.fn();
    passed += 1;
    console.log(`✓ ${t.name}`);
  } catch (err) {
    failed += 1;
    console.error(`✗ ${t.name}\n  ${err?.stack || err}`);
    process.exitCode = 1;
  }
}

console.log(`\ntest-saga-core: ${passed}/${tests.length} đạt${failed ? ` (${failed} lỗi)` : ''}`);
