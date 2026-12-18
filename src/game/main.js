// ============================================================================
//  HUYỀN QUÁN — lõi game: cổng, vòng lặp, điều khiển (phím, chạm, joystick ảo),
//  HUD, bảng. Gọi qua mount.js sau khi markup đã chèn vào DOM.
//  Spec: docs/GAME-HUYEN-QUAN-SPEC.md · Kế hoạch: docs/GAME-MMO-PROMPT-PLAN.md
// ============================================================================
import { record } from './perf.js';
import { stagedReveal } from './loading/staged.js'; // mở màn xong: phần xa của cảnh dựng tiếp, mỗi khung một khối (đợt 2 tốc độ vào game)
import * as S from './state.js';
import { STATIONS, START, roomAt, findPath, stationAt, nearestStation, blockedAt, stationById, setDoorVerbHook, worldToTile, tileToWorld, SKY_ARRIVE } from './world.js';
import { inHeaven, heavenLayout, HEAVEN } from './heaven.js';
import { liftBody, customBody } from './tienphu/ui.js';
import { estateLiftBody, estateObjectBody, estatePlanBody } from './estate-walk-ui.js';
import { estateSlotChoice, changeEstateSlot, encodeEstateKinds, decodeEstateKinds, ESTATE_REMOVED, ESTATE_PROP_ACTIONS, compatiblePropKinds, resolveSlotKind } from './estate-decor.js';
import { levelPoint, SLOT_TYPES } from './estate-levels.js';
import { FLOOR_THEMES } from './tienphu/styles.js';
import { decodeOpts } from './tienphu/custom.js';
import { LEVELS as TP_LEVELS } from './tienphu/tower.js';
import { estateByH, mansionAt } from './mansions.js';
import { interiorMap } from './interior-map/index.js'; // bản đồ theo vị trí (khuôn viên / tầng / phòng) — docs/designs/BAN-DO-BIET-PHU-VA-TANG-2026-11-25.md
import * as MO from './motion.js';
import { ROOM_X0, EDGE, cityOctDist, heightAt } from './terrain.js';
import * as LAW from './law.js';
import * as PR from './prison.js';
import { enableHd } from './characters.js';
import { faceForPlayer } from './facegen/facegen.js';
import { refacePlayer } from './facegen/apply-face.js';
import * as LIFE from './life.js';
import * as COIN from './coins.js';
import * as ILL from './illness.js';
import * as VE from './vehicles.js';
import * as FQ from './fatequest.js';
import * as AD from './amduc.js';
import * as MV from './movement.js';
import * as FL from './flight.js';
import * as HH from './huyenhoc.js';
import * as RL from './realm.js';
import * as LH from './luanhoi.js';
import { createEcon } from './econ-client.js';
import { zones as jobZones } from './jobzones.js';
import { thucCan } from './cuisine.js';
import { waterAt as waterInfo } from './water.js';
import { dailyGuidance } from '../engine/daily.js';
import { setOpenSpots, clearOpenSpots } from './rooms.js';
import { setHint } from './citizens.js';
import { blockedByBuilding } from './obstacles.js';
import * as J from './jobs.js';
import { inCMine } from './guild-core.js';
import * as LP from './lifeplaces.js';
import { createWork } from './work.js';
import { createBoatControl, registerDocks, DOCK_KEY } from './boat-ui.js';
import { RAZE_OUTSIDE } from './protocol.js';
import * as I from './items.js';
import * as E from './estate.js';
import { roomByKey, insideOf, setHomeProvider, roomSpots, roomAtDyn } from './rooms.js';
import { knockReply, nearbyHint, enterables } from './homes.js';
import { spawnOptions, savablePos, WARD_OF_WX } from './spawn.js';
import * as TUT from './tutorial.js';
import { scoreHome, warmReward } from './homefs.js';
import { createRenderer, clientToTile, nightLevel as nightLevelOf, ROBE } from './render.js';
import { STATION_OPEN, openBook, openClassicalList, todayInfo, esc, chartOf } from './stations.js';
import { randomName } from './names.js';
import { setSound, bell, knock as audioKnock, splash as audioSplash } from './audio.js';
import * as FXJ from './fx-juice.js'; // (sinh vật & juice) hook động tác: đáp đất, đệm bồ đoàn lún
import { impactObserve } from './impact/impact.js'; // [impact] Đạo Diễn Va Chạm — src/game/impact/* (tắt: ?impact=off)
import { FEATURES, IOS, TEXT } from './features.js';
import { MAIN_QUEST_IDS, sagaState, latchSitSeconds, addMeditateSeconds, setSagaFlag, markSagaInspected } from './saga-state.js';
import { QUEST_BY_ID } from './saga-data.js';
import { buildEvalContext, activateQuestIfNeeded, syncGuildSnapshot, onClientCaseSolved, resolveActiveTrackerModel, evaluateQuest } from './saga-core.js';
import { resolveWaypoint, resolveTienPhuAnchor, fastTravelBlockReason as checkFastTravelBlock } from './saga-waypoint.js';
import { createSagaWorld, SAGA_VILLA_MIN_SCORE } from './saga-world.js';
import { createSagaUI, hasActiveCrisisLock, isEditableTarget } from './saga-ui.js';
import { buzz, lockPortrait } from './haptics.js';
import { createNet } from './net.js';
import { createAccount } from './account.js';
import { createSaveHealth } from './save-health.js';
import { chartSource } from './fortune-npc.js';
import { makeNpc } from './npc.js';
// [G2 — NPC-AI] chuyện riêng của khách hỏi việc (docs/npc-ai/08) — thuần theo
// hạt giống, không AI, không mạng; story chỉ hiện trong panel của chủ mở án
// (mục 13 Quyết 3), không bao giờ vào payload mạng (mv/cos giữ nguyên).
import { makeStory } from './story-gen.js';
import { unlocked, unlockedList, newlyUnlocked, levelInfo, WX_GIATRI, vipActive } from './progress.js';
import * as C from './cosmetics.js';
import { wardrobeBody } from './wardrobe-ui.js';
import { displayPeerTitle } from './titles-data.js';
import { createTitlesBridge } from './titles-ui.js';
import { REGIONS } from './terrain.js';
const REGION_NAME = Object.fromEntries(REGIONS.map((r) => [r.id, r.name]));
import { EMOTES, PHRASES, SEATS, REPORT_REASONS } from './protocol.js';
import * as SEAT from './seating.js';
import * as CL from './crashlog.js'; // nhật ký sập (docs/IOS-DICH-CHUYEN-MANIFEST.md §9)
import { getLang, onLangChange, createLangPicker, LANG_INFO, fmtGan, fmtZhi, fmtWx, t as tCore } from './i18n.js';

const BASE_SPEED = 3.5; // ô/giây
const WX_NAMES = { 木: 'Mộc', 火: 'Hỏa', 土: 'Thổ', 金: 'Kim', 水: 'Thủy' };
const WX_CLS = { 木: 'moc', 火: 'hoa', 土: 'tho', 金: 'kim', 水: 'thuy' };
const ICON = { thay: '📜', compass: '🧭', xam: '🎋', huong: '🕯', lich: '📅', tra: '🍵', sen: '🪷', an0: '❓', an1: '❓', an2: '❓', trach: '🗓', duongtrach: '🧭', dieuhau: '🌡', thuvien: '📚', hophon: '💞', tuvi: '✨', tuongphap: '👁', cachcuc: '🏯', vanbia: '🪨', thaitue: '🪔', tangy: '👘', ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`van${i}`, '🏮'])) };

export function startGame({ onExit = null } = {}) {
  try { CL.showPrevious(); } catch (e) { /* nhật ký sập chỉ để chẩn đoán */ }
  const storage = window.localStorage;
  const state = S.loadState(storage);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const $ = (id) => document.getElementById(id);
  let canvas = $('hq-canvas');
  let renderer = null; // 3D (Three.js) nếu có WebGL, không thì 2D pixel — spec 9.7
  let paused = false;

  const player = { x: START.x, y: START.y, face: 'up', moving: false, sitting: false, seatPose: null, seatFacing: Math.PI, seatY: 0.14, seatGroupId: null, seatSlotIdx: -1, path: [], pending: null, name: '', robe: '土', gold: false, flying: false, alt: 0 };
  // cao độ thế giới của người (mét) — dùng lọc trạm theo tầng (§5.7); null khi chưa có vật lý
  const playerWorldY = () => player.phys?.y3 ?? null;
  const altCtl = { up: false, down: false };
  let target = null;
  let teaColor = null;
  let dayGanZhi = '';
  let lunarText = '';
  let selfBubble = null;
  let masterBubble = null; // Thầy đang luận (AI) — bong bóng trên đầu thầy
  let selfEmote = null;

  // Khách hỏi việc hôm nay: hạt giống = ngày · khe · người chơi → mỗi người một bộ khách riêng
  let npcDay = '', npcs = [];
  function todayNpc(slot) {
    const d = S.todayStr();
    if (d !== npcDay) {
      let pid = 'local';
      try { pid = localStorage.getItem('huyenquan:pid') || 'local'; } catch (e) { /* ignore */ }
      // [G2 — NPC-AI] chuyện riêng từng khách (mục 08 §8.4): gọi makeStory với
      // ĐÚNG hạt hôm nay `${d}:${i}:${pid}` — same-seed (§8.6.2): cùng ngày +
      // cùng pid + cùng khe ⇒ nguyên văn cùng chuyện, kể cả khi AI tắt/mất
      // mạng. R = lá số khách dựng bằng chartOf (cache theo năm sẵn có);
      // story đính kèm npc — consumer chỉ là panel án (stations.js
      // openCaseSlot), không field nào rời máy (mục 13 Quyết 3).
      npcs = [0, 1, 2].map((i) => {
        const seed = `${d}:${i}:${pid}`;
        const npc = makeNpc(seed);
        try {
          const R = chartOf({ year: npc.year, month: npc.month, day: npc.day, hour: npc.hour, minute: npc.minute, gender: npc.gender });
          npc.story = makeStory(seed, R, `an${i}`, pid, npc, new Date().getFullYear());
        } catch (e) { /* lá số không dựng được → khách vẫn đứng chờ như cũ, không có chuyện riêng */ }
        return npc;
      });
      npcDay = d;
    }
    return npcs[slot];
  }

  // -------------------------------------------------------------------------
  // Mạng (MMO) — offline-first: mất mạng vẫn chơi đơn bình thường
  // -------------------------------------------------------------------------
  // Tài khoản (đăng nhập không mật khẩu + lưu đám mây — account.js). Khách vẫn chơi bình thường.
  let career = null, careerLocked = false, careerArrival = null;
  let sagaWorld = null, sagaUi = null, sagaEvalCtx = null, sagaResolvedWp = null, sagaTickAt = 0, activeStation2D = null, sagaProjectFn = null;
  let work = null; // việc làm P2 (work.js) — tạo ở mục SINH TỒN, dùng sớm trong onEvent của net
  let boat = null; // thuyền thuê tự lái (boat-ui.js) — tạo cùng chỗ với work
  let flushBeforePagehide = null;
  addEventListener('pagehide', () => flushBeforePagehide?.());
  const account = createAccount({ getState: () => state, storageKey: S.KEY, storage, canReplace: () => !state.transfer?.pending && !econ?.busy, onChange: (e) => { updateAccountUi(); titles?.onAccountStateChange(e); if (e?.conflict) toast('Máy khác vừa lưu tiến độ mới hơn — mở Tài khoản để chọn bản lưu.'); } });
  let netCung = null; // cúng cô hồn (P21) — gắn sau khi có life state
  const ownHomeScore = () => { const own = state.home?.own; if (!own || !Number.isInteger(own.h)) return null; try { const l = E.listing(own.h); return l ? (homeScore(l, own.items || [])?.score ?? null) : null; } catch (e) { return null; } };
  const titles = createTitlesBridge({ getState: () => state, getCareerSummary: () => career?.getSummary?.() || null, getHomeScore: ownHomeScore, getAccount: () => account, getNet: () => net, getPanel: () => panel, getApi: () => api, save: () => save(), updateHud: () => updateHud(), toast: (m) => toast(m), buzz });
  titles.migrateVeteranBaseline();
  const net = createNet({
    token: () => account.wsToken(),
    profile: () => ({ name: state.player?.name || 'Khách', robe: state.player?.robe || '土', accent: state.player?.accent || '', cos: C.encodeCos(C.wardrobe(state).equipped), look: state.player?.look || 'hero_m', title: titles.currentActive().wireName, x: player.x, y: player.y }), // v4: vị trí xuất hiện thật (spawn.js) — máy chủ kiểm biên
    onEvent(ev) {
      if (ev.t === 'status' || ev.t === 'count') { updateOnline(); if (ev.t === 'status') { work?.onStatus(ev.status); if (ev.status === 'online') econ.retry?.().catch(() => {}); } } // retry intent xu treo CÙNG khoá khi net lên lại (MONEY-RECOVERY-DESIGN §1.3-Retry)
      else if (ev.t === 'emo' && ev.toMe && !ev.self) { toast(`${ev.name || 'Một khách'} ${EMOTES[ev.e].text} bạn ${EMOTES[ev.e].icon}`); buzz('light'); }
      else if (ev.t === 'renamed') toast(`Tên này không dùng được trong phòng chung — tạm hiển thị «${ev.name}». Đổi tên trong ${TEXT.book} › Cài đặt.`);
      else if (ev.t === 'reported') toast('Đã gửi báo cáo. Cảm ơn bạn giữ quán yên tĩnh.');
      else if (ev.t === 'estate') { syncEstate(); refreshEstateSigns(); }
      else if (ev.t === 'razed') renderer?.raze?.applyRazed(ev.list);
      else if (ev.t === 'cung' || ev.t === 'cung_ok') netCung?.(ev);
    },
  });
  // Đăng ký chỗ ngồi tĩnh tại Sơn Môn / Hậu Sơn & đồng bộ khóa chiếm chỗ MMO trực tuyến
  function registerStaticWorldSeats() {
    // 3 bồ đoàn Trà Thất (court.js › TEA_SEATS: x −42,4 / −40,0 / −37,6, z 25,15; đứng dậy bước lùi ra sân z 26,05)
    [-42.4, -40.0, -37.6].forEach((x, idx) => {
      SEAT.registerSeatGroup({
        id: `tra_${idx}`,
        mmoKey: `tra_${idx}`,
        legacyIdx: idx,
        label: 'Bồ đoàn Trà Thất',
        pose: 'tea',
        scope: 'world',
        slots: [{
          x, y: 0, z: 25.15,
          facing: Math.PI,
          seatY: 0.14,
          standX: x, standZ: 26.05,
        }],
      });
    });
    // Bàn Thầy Tử Bình (DAIS y = 4 + DAIS_FLOOR 0.25 = 4.25): bồ đoàn Thầy khoá cứng cho NPC, bồ đoàn khách 1 chỗ
    SEAT.registerSingleSeat({
      id: 'court:thay_master',
      mmoKey: null,
      label: 'Bồ đoàn Bàn Thầy',
      pose: 'cushion',
      scope: 'world',
      x: 0, y: 4.25, z: -11,
      facing: 0,
      seatY: 0.14,
      standOffset: 0.9,
    });
    SEAT.occupy('court:thay_master', 'npc:master');
    SEAT.registerSeatGroup({
      id: 'court:thay_guest',
      mmoKey: 'court:thay_guest',
      label: 'Bồ đoàn Bàn Thầy',
      pose: 'cushion',
      scope: 'world',
      slots: [{
        x: 0, y: 4.25, z: -8.5,
        facing: Math.PI,
        seatY: 0.14,
        standX: 0, standZ: -7.6,
      }],
    });
    // Chiếu cói Am Vân Cốc (landmarks.js: nhà tại (-56, -163) nhìn về (0, -76), chiếu cách 12,7 m; rộng 2,2 m → 3 chỗ)
    const avRy = Math.atan2(0 - (-56), -76 - (-163));
    const avMx = -56 + Math.sin(avRy) * 12.7;
    const avMz = -163 + Math.cos(avRy) * 12.7;
    SEAT.registerBench({
      id: 'court:amvancoc_mat',
      mmoKey: 'court:amvancoc_mat',
      label: 'Chiếu cói Am Vân Cốc',
      pose: 'cushion',
      scope: 'world',
      cx: avMx,
      cy: heightAt(avMx, avMz),
      cz: avMz,
      facing: avRy + Math.PI,
      width: 2.2,
      capacity: 3,
      seatY: 0.04,
      standOffset: -1.1,
    });
  }
  registerStaticWorldSeats();
  function syncMmoSeatLocks(locks, myPid) {
    const pidNow = myPid || net.me || null;
    SEAT.setLocalPlayerId(pidNow);
    const merged = Array.isArray(locks) ? [...locks] : [];
    const legacyTaken = Array.isArray(net.seats) ? net.seats : [];
    for (const idx of legacyTaken) {
      if (!Number.isInteger(idx) || idx < 0 || idx > 2) continue;
      const key = `tra_${idx}`;
      if (player.sitting && player.seatGroupId === key) continue;
      if (merged.some((lk) => (Array.isArray(lk) ? lk[0] : lk?.key) === key)) continue;
      merged.push({ key, slot: 0, pid: '' });
    }
    SEAT.syncRemoteLocks(merged, pidNow);
  }
  net.onSeatLocks = syncMmoSeatLocks;
  // nghề ngoài tiệm (P7): điểm «Nhận việc» ở từng khu làm (biển Chiêu công — render3d)
  for (const [job, z] of Object.entries(jobZones())) z.spots.forEach((s, i) => setOpenSpots(`job:z:${job}:${i}`, [{ id: `zj:${job}:${i}`, kind: 'job', zoneJob: job, place: s.name, name: `${J.WORK[job].icon} ${J.WORK[job].name}`, verb: `Nhận việc · ${J.WORK[job].name}`, x: s.x, z: s.z, r: Math.min(6, s.r) }]));
  // sổ kinh tế Phần II (P8–P13): máy chủ khi nối, sổ trên máy khi ngoại tuyến (econ-client.js);
  // Biên nhận và ví máy được ghi cùng bản lưu; UI không tự cộng/trừ lần nữa.
  const econ = createEcon({ net, getState: () => state, storage, storageKey: S.KEY, canTransact: () => !account.changing, onTransfer: ({ busy, pending }) => { updateVitals(); if (!busy && !pending) account.touch(); } });
  // nối máy chủ xong (sổ nhà về): đẩy bố cục nhà mình lên; máy chủ chưa ghi căn này (máy chủ mới / dữ liệu
  // dev) thì giữ chỗ lại; căn đã thuộc người khác → trả lại tiền + cất đồ về túi
  async function syncEstate() {
    const H = I.homeState(state), own = H.own; if (!own) return;
    const est = net.estate;
    const isCity = E.LISTING_TIERS[own.h] === 'bietphu' || E.LISTING_TIERS[own.h] === 'bietthu';
    if (est.mine !== own.h) {
      const r = await est.claim(own.h);
      if (!r.ok && r.err !== 'timeout' && r.err !== 'offline') {
        for (const m of own.items) H.inv[m.i] = (H.inv[m.i] || 0) + 1;
        const paid = own.paid || E.priceOf(E.listing(own.h));
        state.phucKhi += paid.phuc || 0; if (paid.xu) LIFE.gainXu(state, paid.xu); C.wardrobe(state).ngoc += paid.ngoc || 0;
        H.own = null; H.spawn = null; save();
        toast('Sổ địa ốc ghi căn nhà của bạn đã thuộc người khác — đã hoàn tiền, đồ đạc cất về túi.');
        return;
      }
      if (!r.ok) return;
    }
    if (!own.pending) {
      const r = await est.get(own.h);
      if (I.homeState(state).own !== own) return;
      if (r?.ok && !own.pending) {
        let changed = false;
        if (isCity && r.k) {
          const decoded = decodeEstateKinds(r.k);
          const merged = own.slotKinds && Object.keys(own.slotKinds).length ? { ...own.slotKinds, ...decoded } : decoded;
          if (encodeEstateKinds(merged) !== encodeEstateKinds(own.slotKinds)) {
            own.slotKinds = merged;
            changed = true;
          }
        }
        if (r.o && !own.opts) {
          own.opts = r.o;
          changed = true;
        }
        if (changed) {
          save();
          renderer?.rebuildRoom?.(`est:${own.h}`);
        }
      }
    }
    const layoutStr = E.encodeLayout(own.items), couplet = own.couplet, optsStr = own.opts || '';
    const kindStr = isCity ? encodeEstateKinds(own.slotKinds) : '';
    const x = await est.save(own.h, layoutStr, couplet, optsStr, kindStr);
    if (x.ok && I.homeState(state).own === own && (own.opts || '') === optsStr && (isCity ? encodeEstateKinds(own.slotKinds) : '') === kindStr) {
      own.pending = false; save();
    }
  }
  function updateOnline() {
    const el = $('hq-online');
    const on = net.status === 'online';
    el.classList.toggle('off', !on);
    el.textContent = on ? `👥 ${net.count}` : (net.status === 'connecting' ? 'Đang kết nối…' : 'Ngoại tuyến');
    el.title = on ? `${net.count} người trong phòng ${net.room + 1}` : 'Chơi đơn — sẽ tự kết nối lại';
  }

  // -------------------------------------------------------------------------
  // Bảng (bottom sheet) — dọn dẹp gắn trên node nội dung: mở bảng mới tự dọn bảng cũ.
  // -------------------------------------------------------------------------
  const panelEl = $('hq-panel');
  const panelTitle = $('hq-panel-title');
  const panelBody = $('hq-panel-body');

  function cleanupBody() {
    const old = panelBody.firstElementChild;
    if (old && old._hqCleanups) { for (const fn of old._hqCleanups) { try { fn(); } catch (e) { console.error(e); } } old._hqCleanups = null; }
  }

  let lastPanelOpener = null;
  const panel = {
    get isOpen() { return !panelEl.hidden; },
    open({ title, body }) {
      if (hasActiveCrisisLock(panelEl)) {
        panelEl.querySelector('.hq-crisis-btns button')?.focus?.({ preventScroll: true });
        return;
      }
      if (panelEl.hidden) {
        const ae = document.activeElement;
        if (ae && ae !== document.body && !panelEl.contains(ae)) lastPanelOpener = ae;
      }
      cleanupBody();
      panelTitle.textContent = title;
      panelBody.replaceChildren(body);
      panelBody.scrollTop = 0;
      panelEl.classList.remove('peek', 'full');
      panelEl.hidden = false;
      // trên cảm ứng không tự focus ô nhập (tránh bật bàn phím che sheet)
      const coarse = matchMedia('(pointer: coarse)').matches;
      const focusable = (!coarse && body.querySelector('input:not([type=hidden]),select,textarea,button,a[href]')) || $('hq-panel-close');
      focusable.focus({ preventScroll: true });
    },
    close() {
      if (panelEl.hidden) return;
      if (hasActiveCrisisLock(panelEl)) {
        panelEl.querySelector('.hq-crisis-btns button')?.focus?.({ preventScroll: true });
        return;
      }
      cleanupBody();
      panelEl.hidden = true;
      panelEl.classList.remove('peek', 'full');
      panelBody.replaceChildren();
      const opener = lastPanelOpener;
      lastPanelOpener = null;
      if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
      else canvas.focus({ preventScroll: true });
    },
  };
  $('hq-panel-close').onclick = () => panel.close();
  panelEl.addEventListener('pointerdown', (e) => { if (e.target === panelEl && !panelEl.classList.contains('peek') && !hasActiveCrisisLock(panelEl)) panel.close(); });
  panelEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || panelEl.hidden) return;
    const card = panelEl.querySelector('.hq-panel-card') || panelEl;
    const focusables = [...card.querySelectorAll('button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter((el) => !el.hidden && !el.closest('[hidden]'));
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1], cur = document.activeElement;
    if (e.shiftKey && (cur === first || !card.contains(cur))) { e.preventDefault(); last.focus({ preventScroll: true }); }
    else if (!e.shiftKey && cur === last) { e.preventDefault(); first.focus({ preventScroll: true }); }
  });
  // chạm thanh kéo → bung sheet cao/thấp
  panelEl.querySelector('.hq-grab').addEventListener('click', () => panelEl.classList.toggle('full'));

  // -------------------------------------------------------------------------
  // Toast + HUD
  // -------------------------------------------------------------------------
  // v4: thông báo có HÀNG ĐỢI (1 cái / 1,5 giây, gộp trùng) — không còn vứt bỏ âm thầm. Dồn dập (≥ 3 chờ) hoặc lúc vào ngày
  // mới → gom thành MỘT thẻ «Sáng nay» (digest) thay cho loạt toast liên tiếp.
  const toastQ = [];
  let toastBusy = false, digest = { items: [], title: '🌅 Sáng nay' }; // lúc khởi động: gom mọi thông báo đầu phiên
  setTimeout(() => digestFlush(), 8000);
  function digestStart(ms, title) { if (digest) return; digest = { items: [], title }; setTimeout(digestFlush, ms); }
  function digestFlush() {
    const d = digest; digest = null;
    if (!d || !d.items.length) return;
    if (d.items.length === 1) { toast(d.items[0]); return; }
    const box = $('hq-toasts'), c = document.createElement('div');
    c.className = 'hq-digest';
    c.innerHTML = `<b>${d.title}</b><ul>${d.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><button type="button" class="hq-btn">Đã xem</button>`;
    const bye = () => { c.classList.add('out'); setTimeout(() => c.remove(), 400); };
    c.querySelector('button').onclick = bye;
    setTimeout(bye, 6000 + d.items.length * 2500);
    box.prepend(c);
  }
  function showToast(text) {
    const t = document.createElement('div');
    t.className = 'hq-toast';
    t.textContent = text;
    const box = $('hq-toasts');
    while (box.querySelectorAll('.hq-toast').length >= 2) box.querySelector('.hq-toast').remove();
    box.appendChild(t);
    setTimeout(() => t.classList.add('out'), 2700);
    setTimeout(() => t.remove(), 3200);
  }
  function pumpToast() {
    if (toastBusy || !toastQ.length) return;
    toastBusy = true; showToast(toastQ.shift());
    setTimeout(() => { toastBusy = false; pumpToast(); }, 1500);
  }
  function toast(text) {
    text = String(text ?? '').trim(); if (!text) return;
    if (digest) { if (!digest.items.includes(text)) digest.items.push(text); return; }
    if (toastQ.includes(text) || [...$('hq-toasts').querySelectorAll('.hq-toast')].some((t) => t.textContent === text)) return;
    if (toastQ.length >= 3) { digestStart(2500, '📜 Thông báo'); digest.items.push(...toastQ.splice(0), text); return; }
    toastQ.push(text); pumpToast();
  }

  // H3: lưu fail phải NHÌN THẤY — badge bền «Chưa lưu được» + toast throttle 30s, chỉ tắt khi MỘT save ok.
  let saveFail = null; // { since, count, lastToastAt } — tín hiệu trong bộ nhớ, không vào state
  let saveBadgeEl = null;
  function saveBadge(on) {
    if (!on) { if (saveBadgeEl) { saveBadgeEl.remove(); saveBadgeEl = null; } return; }
    if (saveBadgeEl) return;
    saveBadgeEl = document.createElement('button');
    saveBadgeEl.type = 'button'; saveBadgeEl.id = 'hq-savefail';
    saveBadgeEl.className = 'hq-btn'; saveBadgeEl.textContent = '⚠ Chưa lưu được';
    saveBadgeEl.title = 'Chưa lưu được — bấm để xuất bản lưu dự phòng';
    saveBadgeEl.setAttribute('aria-label', saveBadgeEl.title);
    saveBadgeEl.onclick = () => {
      const body = document.createElement('div');
      body.innerHTML = '<p role="status">Tiến trình mới nhất chưa ghi được lên máy. Nếu bạn có mở trò chơi ở thẻ khác, hãy xuất bản này trước khi tải lại.</p><div class="hq-actions"><button class="hq-btn" type="button" data-retry-save>Thử lưu lại</button><button class="hq-btn" type="button" data-export-save>Xuất bản lưu dự phòng</button></div>';
      body.querySelector('[data-retry-save]').onclick = () => { if (save()) { toast('Đã lưu trên máy.'); panel.close(); } };
      body.querySelector('[data-export-save]').onclick = exportBackup;
      panel.open({ title: 'Chưa lưu được', body });
    };
    $('hq-game')?.querySelector('.hq-hud')?.after(saveBadgeEl);
  }
  /** H3 §3.2-2: xuất tay là đường chắc chắn duy nhất khi localStorage đang chết (quota). */
  function exportBackup() {
    try {
      const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      const d = new Date(), p = (n) => String(n).padStart(2, '0');
      a.download = `huyenquan-backup-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast('📦 Đã xuất bản lưu dự phòng ra tệp.');
    } catch (e) { toast('Không xuất được bản lưu.'); }
  }
  const saveHealth = createSaveHealth({ write: () => S.saveState(state, storage), onChange: ({ failed, notify }) => {
    saveFail = failed; saveBadge(failed);
    if (notify) toast('⚠ Chưa lưu được — mở cảnh báo để thử lưu lại hoặc xuất bản dự phòng.');
  } });
  function save(localOnly = false) {
    const ok = saveHealth.save();
    if (ok && !localOnly) account.touch();
    return ok;
  }
  // trang bị đang hiển thị = đồ đang mặc + món đang thử (20 giây)
  let cosPreview = null;
  function cosNow() {
    const eq = { ...C.wardrobe(state).equipped };
    if (cosPreview) { if (performance.now() < cosPreview.until) eq[cosPreview.slot] = cosPreview.id; else cosPreview = null; }
    return eq;
  }

  $('hq-who')?.addEventListener('click', (e) => { if (e.target?.closest?.('.hq-who-title')) titles.openTitles(); });
  function updateHud() {
    const curTitle = titles.currentActive();
    player.name = state.player?.name || '';
    player.robe = state.player?.robe || '土';
    player.gold = (state.xp || 0) >= 500; // P18: theo Phúc Khí tích lũy (đạo hạnh), không theo số dư tiêu được
    player.look = state.player?.look || 'hero_m';
    player.accent = state.player?.accent || '';
    Object.assign(player, { title: curTitle.name, titleRarity: curTitle.rarity, titleIcon: curTitle.icon || '', showTitle: curTitle.showOverhead });
    $('hq-who').innerHTML = `<span data-hq-no-i18n="1">${esc(player.name)}</span> · <button type="button" class="hq-who-title" aria-label="Danh hiệu ${esc(curTitle.name)} — bấm để mở Các Danh Hiệu">${esc(curTitle.name)}</button> · <span>Cấp ${levelInfo(state).level}</span>`;
    if (lastXp == null) lastXp = state.xp || 0;
    const canFly = unlocked(state, 'fly') || VE.owns(LIFE.lifeState(state), 'linhhac') || VE.owns(LIFE.lifeState(state), 'phikiem');
    $('hq-fly').hidden = !canFly;
    if (!canFly && player.flying) setFlying(false);
    $('hq-phuc').textContent = `✦ ${state.phucKhi}`;
    // Tàng Y Các: Ngọc, quà lên cấp, Ngọc VIP mỗi ngày, chấm đỏ khi chưa điểm danh
    const W = C.wardrobe(state);
    const gift = C.levelGifts(state, levelInfo(state).level); if (gift) toast(`🎁 Quà lên cấp · +${gift} Ngọc`);
    const vd = C.vipDaily(state, vipActive(state)); if (vd) toast(`👑 Chân Nhân · +${vd} Ngọc hôm nay`);
    W.bonus = C.setBonus(state, state.player?.yong?.primary).bonus;
    $('hq-ngoc').textContent = `💎 ${W.ngoc}`;
    $('hq-wardrobe').classList.toggle('dot', !C.checkedIn(state));
    $('hq-streak').textContent = `🔥 ${S.currentStreak(state)}`;
    const done = S.tasks(state).filter((x) => x.done).length;
    $('hq-tasks-btn').innerHTML = `<b aria-hidden="true">📋</b><span>Việc · ${done}/3</span>`;
    $('hq-tasks-btn').setAttribute('aria-label', `Sổ tay hành trình, việc hôm nay ${done} trên 3`);
    $('hq-sound').textContent = state.settings.sound ? '🔈' : '🔇';
    $('hq-sound').setAttribute('aria-label', state.settings.sound ? 'Tắt âm thanh' : 'Bật âm thanh');
  }

  // Sau mọi hành động: thưởng, nhiệm vụ, thành tựu, danh hiệu, lưu.
  let lastXp = null;
  function after(gained = 0, why = '') {
    if (gained > 0 && why) toast(`+${gained} ${TEXT.point} · ${why}`); // không lý do = nơi gọi đã tự báo (tránh toast đôi)
    // lên cấp → báo gia trì nguyên tố vừa mở (progress.js)
    if (lastXp != null) for (const g of newlyUnlocked(lastXp, state.xp || 0)) { toast(`✨ Cấp ${levelInfo(state).level} · mở ${g.name} (${WX_GIATRI[state.player?.robe]?.name || ''})`); buzz('heavy'); }
    lastXp = state.xp || 0;
    const bonus = S.settleTasks(state);
    if (bonus) { toast(`Xong 3 việc hôm nay · +${bonus} · chuỗi ${S.currentStreak(state)} ngày`); bell(660, 0.1); buzz('medium'); }
    for (const a of S.evaluateAchievements(state)) toast(`🏮 Thành tựu: ${a.name}`);
    titles.evaluateAndNotify();
    const saved = save();
    updateHud();
    refreshSaga();
    return saved;
  }

  // -------------------------------------------------------------------------
  // API cho các gian
  // -------------------------------------------------------------------------
  const TEA_SEAT = SEATS[1];
  let preSit = null;
  let pendingSeat = false; // chống re-entry: một lời xin chỗ đang chờ máy chủ

  function findBestSeatGroup(wx, wy, wz, { scope = null, idPrefix = null, maxDist = 12, maxDy = 1.8, preferPoses = null, requireFree = true } = {}) {
    const groups = scope ? SEAT.listSeatGroups(scope) : SEAT.listSeatGroups();
    let best = null;
    let bestScore = Infinity;
    for (const g of groups) {
      if (idPrefix && !g.id.startsWith(idPrefix)) continue;
      const st = SEAT.getGroupStatus(g.id);
      if (!st) continue;
      if (requireFree && st.isFull) continue;
      let minD = Infinity;
      for (let i = 0; i < g.slots.length; i++) {
        if (requireFree && g.occupants[i] !== null) continue;
        const s = g.slots[i];
        if (Math.abs(s.y - wy) > maxDy) continue;
        const d = Math.hypot(s.x - wx, s.z - wz);
        if (d < minD) minD = d;
      }
      if (minD > maxDist) continue;
      const posePenalty = preferPoses && !preferPoses.includes(g.pose) ? 100 : 0;
      const score = minD + posePenalty;
      if (score < bestScore) {
        bestScore = score;
        best = { group: g, dist: minD, status: st };
      }
    }
    return best;
  }

  function standUp() {
    if (!player.sitting) return false;
    SEAT.release('local');
    net.stand();
    sagaWorld?.stopMeditate?.();
    if (preSit) {
      const sx = Number.isFinite(preSit.wx) ? preSit.wx : tileToWorld(preSit.x, preSit.y).x;
      const sz = Number.isFinite(preSit.wz) ? preSit.wz : tileToWorld(preSit.x, preSit.y).z;
      const st = worldToTile(sx, sz);
      player.x = st.x;
      player.y = st.y;
      resetPhysAt(sx, sz, Number.isFinite(preSit.y3) ? preSit.y3 : null);
    }
    preSit = null;
    player.sitting = false;
    player.seatPose = null;
    player.seatFacing = Math.PI;
    player.seatY = 0.14;
    player.seatGroupId = null;
    player.seatSlotIdx = -1;
    player.path = [];
    target = null;
    return true;
  }

  async function sitAtGroup(groupId, { silentFull = false, quiet = false } = {}) {
    if (pendingSeat) return false;
    if (player.flying || boat?.aboard()) return false;
    const group = SEAT.getSeatGroup(groupId);
    if (!group) return false;
    if (player.sitting && player.seatGroupId === group.id) return true;

    const showFull = (cap, occ = cap) => {
      if (silentFull) return;
      if (cap <= 1) toast('Chỗ này đã có người ngồi.');
      else toast(`Đã hết chỗ ngồi (${occ}/${cap}).`);
    };

    const stNow = SEAT.getGroupStatus(groupId);
    if (stNow?.isFull) {
      showFull(stNow.capacity, stNow.occupied);
      return false;
    }

    const wNow = tileToWorld(player.x, player.y);
    const res = SEAT.occupy(groupId, 'local', { nearX: wNow.x, nearZ: wNow.z });
    if (!res.ok) {
      if (res.reason === 'full' && res.capacity > 1) showFull(res.capacity, res.occupied);
      else showFull(1, 1);
      return false;
    }

    let finalSlotIdx = res.slotIdx;
    let finalSlot = res.slot;

    if (net.status === 'online' && group.mmoKey) {
      pendingSeat = true;
      try {
        const lockRes = await net.requestWorldSeat(group.mmoKey, group.slots.length, finalSlotIdx);
        if (!lockRes?.ok) {
          SEAT.release('local');
          showFull(group.slots.length, group.slots.length);
          return false;
        }
        if (Number.isInteger(lockRes.slot) && lockRes.slot >= 0 && lockRes.slot !== finalSlotIdx) {
          const exact = SEAT.occupy(groupId, 'local', { preferredSlot: lockRes.slot });
          if (!exact.ok) {
            SEAT.release('local');
            net.stand();
            showFull(group.slots.length, group.slots.length);
            return false;
          }
          finalSlotIdx = exact.slotIdx;
          finalSlot = exact.slot;
        }
      } finally {
        pendingSeat = false;
      }
    }

    // Tự động xuống ngựa nếu đang cưỡi trước khi ngồi
    if (player.ride) {
      VE.ride(LIFE.lifeState(state), null);
      player.ride = null;
    }

    // Lưu vị trí đứng dậy an toàn (ưu tiên standX/standZ nếu thoáng, không thì quay về vị trí đứng trước đó)
    const candX = Number.isFinite(finalSlot.standX) ? finalSlot.standX : wNow.x;
    const candZ = Number.isFinite(finalSlot.standZ) ? finalSlot.standZ : wNow.z;
    const candT = worldToTile(candX, candZ);
    const candClear = !blockedByBuilding(candX, candZ) && !blockedAt(candT.x, candT.y, player);
    if (!player.sitting || !preSit) {
      preSit = candClear
        ? { x: candT.x, y: candT.y, wx: candX, wz: candZ, y3: finalSlot.y }
        : { x: player.x, y: player.y, wx: wNow.x, wz: wNow.z, y3: player.phys?.y3 ?? finalSlot.y };
    } else if (candClear) {
      preSit = { x: candT.x, y: candT.y, wx: candX, wz: candZ, y3: finalSlot.y };
    }

    const seatT = worldToTile(finalSlot.x, finalSlot.z);
    player.x = seatT.x;
    player.y = seatT.y;
    player.path = [];
    player.pending = null;
    target = null;
    resetPhysAt(finalSlot.x, finalSlot.z, finalSlot.y);
    player.sitting = true;
    player.seatPose = group.pose;
    player.seatFacing = finalSlot.facing;
    player.seatY = finalSlot.seatY;
    player.seatGroupId = group.id;
    player.seatSlotIdx = finalSlotIdx;
    player.h = finalSlot.facing;
    FXJ.sitKick();
    buzz('light');
    if (!quiet) toast(`Đã ngồi xuống ${group.label}.`);
    return true;
  }

  async function sitNearestFree(opts = {}) {
    const wNow = tileToWorld(player.x, player.y);
    const wy = player.phys?.y3 ?? player.y3 ?? (renderer?.groundY ? renderer.groundY(wNow.x, wNow.z, heightAt(wNow.x, wNow.z) + 1) : 0);
    const hit = findBestSeatGroup(wNow.x, wy, wNow.z, { ...opts, requireFree: true });
    if (!hit) return false;
    return sitAtGroup(hit.group.id, { silentFull: !!opts.silentFull, quiet: !!opts.quiet });
  }

  function fastTravelBlockReason({ autoStand = true } = {}) {
    const reason = checkFastTravelBlock({
      servingLaw: !!LAW.serving(state),
      workCarrying: !!work?.carrying(),
      careerCarrying: !!career?.carrying,
      waterCarrying: !!carry,
      aboardBoat: !!boat?.aboard(),
    });
    if (reason) return reason;
    if (autoStand && player.sitting) standUp();
    return null;
  }

  const api = {
    state,
    masterSay(text) { masterBubble = { text: text === '…' ? 'Thầy đang luận…' : text, until: performance.now() + (text === '…' ? 60000 : 6000) }; },
    panel,
    reduced,
    toast,
    after,
    onClose(body, fn) { (body._hqCleanups ||= []).push(fn); },
    // Thu bảng thành thẻ nhỏ dưới đáy để nhìn thấy cảnh (ngồi trà, lò cháy).
    peek(on) { panelEl.classList.toggle('peek', !!on); },
    lightIncense() { net.lightIncense(); }, // hương chung: máy chủ chọn lư (lớn trước, đầy thì lư nhỏ)
    goTo(id) { panel.close(); walkToStation(stationById(id)); },
    sitAtGroup,
    standUp,
    sitNearestFree,
    // Ngồi bồ đoàn Trà Thất (giữ tương thích 100% openTra + sitSecs): ưu tiên bồ đoàn trống gần nhất trong tra_0..2.
    async setSitting(on) {
      if (!on) { standUp(); return true; }
      if (player.sitting && player.seatGroupId?.startsWith('tra_')) return true;
      const wNow = tileToWorld(player.x, player.y);
      const ids = ['tra_1', 'tra_0', 'tra_2'].sort((a, b) => {
        const ga = SEAT.getSeatGroup(a), gb = SEAT.getSeatGroup(b);
        if (!ga || !gb) return 0;
        const da = Math.hypot(ga.slots[0].x - wNow.x, ga.slots[0].z - wNow.z);
        const db = Math.hypot(gb.slots[0].x - wNow.x, gb.slots[0].z - wNow.z);
        return da - db;
      });
      for (const id of ids) {
        const st = SEAT.getGroupStatus(id);
        if (st && !st.isFull) {
          const ok = await sitAtGroup(id, { silentFull: true, quiet: true });
          if (ok) return true;
        }
      }
      toast('Đã hết chỗ ngồi (3/3).');
      return false;
    },
    setTeaColor(c) { teaColor = c; },
    vip: () => vipActive(state),
    level: () => levelInfo(state).level,
    yong: () => state.player?.yong?.primary || null,
    previewCos(slot, id) { cosPreview = { slot, id, until: performance.now() + 20000 }; },
    cosChanged() { cosPreview = null; net.setCos(C.encodeCos(C.wardrobe(state).equipped)); save(); updateHud(); },
    refreshRooms: () => syncRooms(),
    celebrate(wx) { renderer?.celebrate?.(wx); },
    // (fx) trạm Hồ Sen / Lư Hương: đèn hoa đăng trôi mặt hồ · cá hồ sen nhô đớp mồi khi phóng sinh
    lanternDrop() { renderer?.lanternDrop?.(); },
    fishBurst() { renderer?.fishBurst?.(); },
    // kiểm thử theo giờ (forward sang render3d.setDebugHour — script đo gọi qua __hq.api)
    setDebugHour(h) { renderer?.setDebugHour?.(h); },
    todayNpc,
    // Thành Bát Quái: cưỡi ngựa (dịch trạm), nhà riêng (máy chủ giữ chủ sở hữu), dựng lại phòng
    travel(x, z, label, opts = {}) {
      const block = fastTravelBlockReason();
      if (block) { toast(block); return false; }
      const to = x == null ? START : worldToTile(x, z);
      if (x != null) try { renderer?.prefetchAt?.(x, z); } catch (e) { /* dựng sẵn chỉ để mượt hơn */ } // trong lúc lớp phủ che màn (docs/TRE-DICH-CHUYEN-MANIFEST.md §4c)
      travelTo(to, label, opts?.targetY ?? null);
      return true;
    },
    fastTravelBlockReason: (opts) => fastTravelBlockReason(opts),
    sagaExtrasForMaster: (masterId) => (sagaWorld ? sagaWorld.extrasForMaster(masterId, getSagaEvalCtx(), api) : []),
    onCaseSolved(ev) {
      const pid = typeof fatePid === 'string' && fatePid ? fatePid : 'local';
      const fu = onClientCaseSolved(state, { ...ev, pid }, S.todayStr());
      if (fu) {
        save();
        refreshSaga();
        toast(`📜 ${fu.npcLabel} hẹn gặp lại đối chiếu kết quả — xem ngăn Cơ Duyên trong Sổ tay (J).`);
      }
      return fu;
    },
    openJournal: (tab = 'saga') => sagaUi?.openJournal(tab),
    guideCareer: (questId) => { if (career) { panel.close(); career.open(questId); } },
    getCareerSummary: () => career?.getSummary?.() || null,
    getHomeScore: ownHomeScore, openTitles: titles.openTitles, titleChanged: titles.titleChanged,
    estate: net.estate,
    rebuildRoom(key) { renderer?.rebuildRoom?.(key); },
    refreshEstate: () => refreshEstateSigns(),
    openHomeEdit(h) { import('./home-edit.js').then((m) => { panel.open({ title: '🪑 Bài trí nhà', body: m.homeEditBody(api, h) }); }); },
    openEstatePlan(h) { const m = estateByH(h); if (!m) return; panel.open({ title: `📐 Hồ Sơ Kiến Trúc · ${m.name}`, body: estatePlanBody(m) }); buzz('light'); },
    save: () => save(),
    updateVitals: () => updateVitals?.(),
    hasHome: () => !!I.homeState(state).own,
    refreshHud: () => updateHud(),
    atHome: () => { const own = I.homeState(state).own; if (!own) return false; const w = tileToWorld(player.x, player.y), rm = roomAtDyn(w.x, w.z); return rm?.key === `est:${own.h}` || (E.isPhuH(own.h) && mansionAt(w.x, w.z)?.h === own.h); },
    life: () => LIFE.lifeState(state),
    // Phần II (P6–P13): sổ kinh tế, nước gần, người chơi đứng gần, hồ sơ chia sẻ cho thầy mệnh lý, ngày can chi, gợi ý việc mệnh
    get econ() { return econ; },
    panel,
    nearWater: () => { const w = tileToWorld(player.x, player.y); for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) { const i = waterInfo(w.x + dx, w.z + dz); if (i && i.depth > 0.4) return true; } return false; },
    nearbyPlayers: () => { if (net.status !== 'online') return []; const w = tileToWorld(player.x, player.y); return [...net.others.values()].filter((o) => { const q = tileToWorld(o.x, o.y); return Math.hypot(q.x - w.x, q.z - w.z) < 8; }).map((o) => ({ u: o.u, name: o.name })); },
    chartProfile: () => econProfile(),
    loggedIn: () => account.loggedIn(),
    dayGZ: () => dayGanZhi,
    questHint: () => { const wx = state.player?.yong?.primary; if (!wx || FQ.fateState(LIFE.lifeState(state)).done === S.todayStr()) return null; const q = FQ.questFor(S.todayStr(), wx, fatePid); return q ? { id: q.id, hint: FQ.hint(q) } : null; },
    wipe() { if (state.transfer?.pending || econ.busy) { toast('Cần đối soát giao dịch đang chờ trước khi xóa bản lưu.'); return; } try { storage.removeItem(S.KEY); } catch (e) { /* ignore */ } location.reload(); },
  };

  // Vận Mệnh Các / Thái Tuế Điện: khắc biển cổng, bia, bài vị theo lá số + đèn dầu (web)
  function syncRooms() {
    if (import.meta.env.MODE === 'ios' || !renderer?.setRoomData) return;
    import('./vanmenh-ui.js').then((m) => renderer.setRoomData(m.roomData(state))).catch((e) => console.warn('[rooms]', e));
  }

  function travelTo(to, label, targetY = null) {
    CL.travelStart(`${label} (ô ${to.x},${to.y})`); // nhật ký sập iOS (crashlog.js)
    api.tut?.('travel');
    if (player.flying) setFlying(false);
    const ov = document.createElement('div');
    ov.className = 'hq-travel';
    ov.innerHTML = `<div><b>${esc(label)}</b><span>Vó ngựa rộn ràng trên quan đạo…</span></div>`;
    ($('hq-canvas')?.closest('.hq-root') || document.body).appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('on'));
    setTimeout(() => {
      player.x = to.x; player.y = to.y; player.path = []; target = null;
      const w = tileToWorld(to.x, to.y);
      resetPhysAt(w.x, w.z, targetY);
      net.teleport(to.x, to.y);
    }, 600);
    setTimeout(() => ov.classList.remove('on'), 1200);
    setTimeout(() => ov.remove(), 1800);
  }

  // nhà riêng: chủ sở hữu toàn thành do máy chủ giữ (net.estate) — nhãn cửa + dữ liệu dựng phòng
  setDoorVerbHook((e) => {
    const own = I.homeState(state).own;
    if (own && `est:${own.h}` === e.key) return `Về nhà · ${e.name}`;
    const info = net.estate.info(e.est.h);
    return info ? `Thăm nhà ${info.name}` : null;
  });
  const previewEstate = new Map(); // h -> { opts, slotKinds } dùng thử đổi đồ ở phủ chưa mua
  setHomeProvider((key) => {
    const h = Number(key.slice(4)), own = I.homeState(state).own;
    if (own && own.h === h) {
      const l = E.listing(h);
      if (l && !l.W && !own.fit2) { // phòng thu theo khung nhà ngoài (2026-11-11): món không còn vừa thì cất về túi, một lần
        const { keep, drop } = E.fitLayout(E.roomOf(l), own.items); own.fit2 = 1;
        if (drop.length) { const H = I.homeState(state); for (const m of drop) H.inv[m.i] = (H.inv[m.i] || 0) + 1; own.items = keep; save(); setTimeout(() => toast(`Nhà đã đo lại đúng khung ngoài — ${drop.length} món không vừa đã cất về túi.`), 400); }
      }
      return { mode: 'own', items: own.items, couplet: own.couplet, owner: state.player?.name || '', opts: own.opts || '', slotKinds: own.slotKinds || null };
    }
    const pv = previewEstate.get(h);
    const info = net.estate.info(h);
    if (!info) return { mode: 'sale', items: [], couplet: 0, opts: pv?.opts || '', slotKinds: pv?.slotKinds || null };
    const lay = net.estate.cached(h);
    if (!lay) net.estate.get(h).then((r) => { if (r?.ok) renderer?.rebuildRoom?.(key); });
    const vis = lay ? E.decodeLayout(lay.it) || [] : [], vl = E.listing(h);
    return { mode: 'visit', items: vl && !vl.W ? E.fitLayout(E.roomOf(vl), vis).keep : vis, couplet: lay?.c || 0, owner: info.name, likes: info.likes, opts: pv?.opts ?? (lay?.o || ''), slotKinds: pv?.slotKinds ?? (lay?.k ? decodeEstateKinds(lay.k) : null) };
  });
  const estateOwnerOf = (h) => { const own = I.homeState(state).own; if (own?.h === h) return { name: state.player?.name || 'bạn', mine: true }; const i = net.estate.info(h); return i ? { name: i.name, mine: false } : null; };
  const refreshEstateSigns = () => renderer?.setEstateLookup?.(estateOwnerOf);
  net.estate.onChange = (h) => { renderer?.rebuildRoom?.(`est:${h}`); const o = estateOwnerOf(h); renderer?.setEstateOwner?.(h, o?.name || null, !!o?.mine); };

  function knock(st) {
    const e = st.enter, now = new Date();
    const line = knockReply(e, now.getHours(), S.todayStr(now), nearbyHint(e));
    toast(`🚪 Cốc cốc… ${line}`);
    buzz('light');
  }

  // ---- TIÊN PHỦ: thang phép + sổ tuỳ biến (tienphu/ui.js — TIEN-PHU-MANIFEST §3, §7)
  function tienLift(st) {
    const w = tileToWorld(player.x, player.y), P = player.phys || (player.phys = { x: w.x, z: w.z });
    const tf = renderer?.mansions?.towerFloor?.(st.data.x, st.data.z, P.y3 ?? 0);
    const m = tf?.m || renderer?.mansions?.builtRec?.(st.data.h)?.m; if (!m?.tp) return;
    const own = I.homeState(state).own, sp = m.tp.tower.spec, o = decodeOpts(own?.h === m.h ? own.opts || '' : net.estate.cached(m.h)?.o || '') || decodeOpts('');
    const floors = [...sp.floors.map((f) => ({ k: f.k, y: f.y, name: `Tầng ${f.k + 1} · ${(FLOOR_THEMES[o.themes[f.k]] || { name: 'Để trống' }).name}` })), { k: TP_LEVELS, y: sp.deck.y, name: 'Vọng Đài' }];
    const go = (k) => {
      const f = floors.find((q) => q.k === k); if (!f) return;
      if (player.flying) setFlying(false);
      resetPhysAt(st.data.x, st.data.z, f.y + 0.05);
      const t = worldToTile(st.data.x, st.data.z); player.x = t.x; player.y = t.y; player.path = []; target = null;
      panel.close?.(); toast(`✨ Thang phép — ${f.name}`); buzz('light');
    };
    panel.open({ title: `${m.tp.tower.name} · Thang phép`, body: liftBody({ floors, cur: tf && !tf.outside ? tf.k : -1, go }) });
  }
  function tienCustom(st) {
    const own = I.homeState(state).own; if (!own || own.h !== st.data.h) { toast('Chỉ chủ phủ mới tuỳ biến được.'); return; }
    const m = renderer?.mansions?.builtRec?.(own.h)?.m;
    panel.open({ title: 'Sổ tuỳ biến tiên phủ', body: customBody({ optStr: own.opts || '', styleName: m?.tp?.st?.name || '', onSave: (s) => {
      own.opts = s; own.pending = true; save(); syncEstate();
      renderer?.rebuildRoom?.(`est:${own.h}`); panel.close?.(); toast('🏯 Đã lưu — phủ đang dựng lại theo ý chủ nhân.');
    } }) });
  }

  // ---- BIỆT PHỦ & BIỆT THỰ TRONG THÀNH: cổng dịch chuyển mọi tầng + mọi đồ vật 12 loại tương tác & thay thế được
  const BOOK_QUOTES = [
    '«Tàng phong tụ khí, đắc thủy vi thượng» — Táng Thư.',
    '«Sơn quản nhân đinh, thủy quản tài» — Địa Lý Ngũ Quyết.',
    '«Tả Thanh Long cao khởi, Hữu Bạch Hổ phục tàng, Minh Đường khoan quảng» — Dương Trạch Tam Yếu.',
    '«Thiên địa nhân tam tài hợp nhất, dụng thần đắc địa thì vạn sự hanh thông» — Trích Thiên Tủy.',
    '«Trực xung tắc tán, khúc bão tắc tụ» — Thủy Long Kinh.',
  ];
  function estateLift(st) {
    const m = estateByH(st.data.h);
    const lv = m?.layout?.levels?.find((x) => x.id === st.data.buildingId);
    if (!m || !lv) return;
    const floors = lv.floors.map((f) => ({ i: f.i, name: `Tầng ${f.i + 1} · ${f.name}`, y: Number(f.y.toFixed(1)) }));
    const go = (fi) => {
      const f = lv.floors.find((x) => x.i === fi);
      if (!f || !f.portal) return;
      if (player.sitting) standUp();
      if (player.flying) setFlying(false);
      const dest = levelPoint(m, lv, f.portal.spawnX, f.portal.spawnZ);
      resetPhysAt(dest.x, dest.z, f.y + 0.06);
      const t = worldToTile(dest.x, dest.z);
      player.x = t.x; player.y = t.y; player.path = []; target = null;
      bell(523 + fi * 44, 0.16); buzz('light');
      panel.close?.();
      toast(`✦ Cổng dịch chuyển — ${lv.b.name} · Tầng ${f.i + 1} (${f.name})`);
    };
    panel.open({
      title: `✦ Cổng Dịch Chuyển · ${lv.b.name}`,
      body: estateLiftBody({ floors, cur: st.data.floorI, go }),
    });
    buzz('light');
  }

  function estateProp(st) {
    const m = estateByH(st.data.h);
    const lv = m?.layout?.levels?.find((x) => x.id === st.data.buildingId);
    const fl = lv?.floors?.find((x) => x.i === st.data.floorI);
    const slot = fl?.slots?.find((x) => x.index === st.data.slotIndex);
    if (!m || !lv || !fl || !slot) return;
    const own = I.homeState(state).own;
    const isOwner = !!(own && own.h === m.h);
    const getStore = () => {
      if (isOwner) return { opts: own.opts || '', slotKinds: own.slotKinds || null };
      const pv = previewEstate.get(m.h);
      const cached = net.estate.cached(m.h);
      return { opts: pv?.opts ?? (cached?.o || ''), slotKinds: pv?.slotKinds ?? (cached?.k ? decodeEstateKinds(cached.k) : null) };
    };
    const commitStore = (nextOpts, nextKinds) => {
      if (isOwner) {
        if (nextOpts !== undefined) own.opts = nextOpts;
        if (nextKinds !== undefined) own.slotKinds = nextKinds;
        own.pending = true; save(); syncEstate();
      } else {
        const cur = getStore();
        previewEstate.set(m.h, {
          opts: nextOpts !== undefined ? nextOpts : cur.opts,
          slotKinds: nextKinds !== undefined ? nextKinds : cur.slotKinds,
        });
      }
      renderer?.mansions?.refurnish?.(m.h);
    };
    const curState = getStore();
    const curKind = resolveSlotKind(slot, curState.slotKinds);
    const curChoice = estateSlotChoice(curState.opts, slot.index);
    const actMeta = ESTATE_PROP_ACTIONS[curKind] || { name: slot.name, label: 'Tương tác', description: '' };
    const variants = [
      { id: 0, label: 'Mặc định phủ' },
      { id: 1, label: 'Á Đông · gỗ trắc' },
      { id: 2, label: 'Âu cổ · óc chó' },
      { id: 3, label: 'Đương đại · đá vân mây' },
      { id: ESTATE_REMOVED, label: '📦 Cất tạm' },
    ];
    const kindChoices = compatiblePropKinds(slot).map((k) => ({ id: k, label: SLOT_TYPES[k]?.name || ESTATE_PROP_ACTIONS[k]?.name || k }));
    panel.open({
      title: `${actMeta.name || slot.name} · ${lv.b.name}`,
      body: estateObjectBody({
        name: actMeta.name || slot.name,
        location: `${m.name} · ${lv.b.name} · Tầng ${fl.i + 1} (${fl.name})`,
        description: actMeta.description || '',
        previewNote: isOwner ? '' : 'Chế độ tham quan: bạn có thể thao tác và thử thay thế đồ vật trực tiếp trên cảnh 3D (mua phủ để lưu vĩnh viễn).',
        actionLabel: actMeta.label || 'Dùng',
        current: curChoice,
        currentKind: curKind,
        stored: curChoice === ESTATE_REMOVED,
        canEdit: true,
        variants,
        kindChoices,
        action() {
          const curKindNow = resolveSlotKind(slot, getStore().slotKinds);
          const res = renderer?.mansions?.actEstateProp?.(m.h, lv.id, slot.index);
          if (!res) return { status: 'Bước lại gần gian phòng để chạm trực tiếp vào đồ vật.', tone: 'mid' };
          if (res.sound === 'bell') bell(659, 0.22);
          else if (res.sound === 'knock') audioKnock(520, 0.14);
          else if (res.sound === 'plip') audioKnock(980, 0.10);
          if (res.rest) {
            L.wake = Math.min(100, (L.wake ?? 80) + res.rest);
            L.hp = Math.min(100, (L.hp ?? 90) + Math.round(res.rest * 0.4));
            updateVitals();
          }
          if (res.openBook) {
            const q = BOOK_QUOTES[(m.h + slot.index) % BOOK_QUOTES.length];
            res.status = `${res.status} ${q}`;
          }
          if (curKindNow === 'seat') {
            const seatId = `est:${m.h}:seat_${slot.index}`;
            if (SEAT.getSeatGroup(seatId)) {
              sitAtGroup(seatId).then((sat) => { if (sat) panel.close(); });
            }
          }
          buzz('light');
          return res;
        },
        change(vId) {
          const stNow = getStore();
          const next = changeEstateSlot(stNow.opts, slot.index, vId);
          if (next == null) return false;
          commitStore(next, undefined);
          audioKnock(760, 0.10);
          buzz('light');
          return true;
        },
        changeKind(newKind) {
          const stNow = getStore();
          const nextKinds = { ...(stNow.slotKinds || {}) };
          if (newKind === slot.kind) {
            delete nextKinds[slot.index];
            delete nextKinds[String(slot.index)];
          } else {
            nextKinds[slot.index] = newKind;
          }
          const cleanedKinds = Object.keys(nextKinds).length ? nextKinds : (isOwner ? null : {});
          let nextOpts = stNow.opts;
          if (estateSlotChoice(nextOpts, slot.index) === ESTATE_REMOVED) {
            nextOpts = changeEstateSlot(nextOpts, slot.index, 0) ?? nextOpts;
          }
          commitStore(nextOpts, cleanedKinds);
          audioKnock(880, 0.12);
          buzz('light');
          const m2 = ESTATE_PROP_ACTIONS[newKind] || { name: SLOT_TYPES[newKind]?.name || newKind, label: 'Tương tác', description: '' };
          return {
            name: m2.name,
            actionLabel: m2.label,
            description: m2.description,
            status: `Đã thay thế sang «${m2.name}» ngay tại vị trí này.`,
          };
        },
        edit: isOwner ? () => api.openHomeEdit?.(m.h) : null,
      }),
    });
    buzz('light');
  }

  function estatePav(st) {
    const m = estateByH(st.data.h);
    L.wake = Math.min(100, (L.wake ?? 80) + 15);
    L.hp = Math.min(100, (L.hp ?? 90) + 6);
    updateVitals();
    bell(587, 0.16); buzz('light');
    toast(`🍵 Thưởng trà tại ${st.data.name || 'đình nghỉ'} — ${m?.layout?.site?.view || 'gió mát lộng khắp tiểu cảnh, tinh thần khoan khoái.'}`);
    const wNow = tileToWorld(player.x, player.y);
    const wy = player.phys?.y3 ?? player.y3 ?? 0.5;
    const prefix = `est:${st.data.h}:pav_`;
    const freePav = findBestSeatGroup(wNow.x, wy, wNow.z, { idPrefix: prefix, maxDist: 8, maxDy: 2.2, requireFree: true });
    if (freePav) { sitAtGroup(freePav.group.id, { quiet: true }); return; }
    const anyPav = findBestSeatGroup(wNow.x, wy, wNow.z, { idPrefix: prefix, maxDist: 8, maxDy: 2.2, requireFree: false });
    if (anyPav) sitAtGroup(anyPav.group.id);
  }

  function estateWater(st) {
    const m = estateByH(st.data.h);
    renderer?.ripple?.(st.data.wx ?? st.data.x, st.data.wz ?? st.data.z, 1.35);
    audioSplash(0.16); buzz('light');
    toast(`💧 ${m?.layout?.site?.cachCuc || m?.layout?.site?.fengShui || 'Minh Đường tụ thủy, mặt nước gợn sóng êm đềm.'}`);
  }

  function estateLantern(st) {
    const res = renderer?.mansions?.toggleGardenLantern?.(st.data.h, st.data.lanternIndex);
    audioKnock(res?.on ? 1050 : 620, 0.11); buzz('light');
    if (res) toast(res.on ? `🏮 Đã thắp sáng ${res.tag || 'đèn sân vườn'}.` : `🏮 Đã tắt ${res.tag || 'đèn sân vườn'}.`);
  }

  function openStation(id) {
    const st = stationById(id);
    if (!st) return;
    if (renderer?.mode === '2d') {
      activeStation2D = id;
      setSagaFlag(state, `at2d:${id}`, true, S.todayStr());
    }
    if (career?.handleStation(st)) return;
    if (sagaWorld?.handleStation(st)) return;
    career?.close();
    // cửa điện / lối ra: chuyển cảnh vào – ra (không mở bảng)
    if (st.kind === 'door' || st.kind === 'exit') { enterRoom(st); return; }
    if (st.kind === 'knock') { knock(st); return; }
    if (st.kind === 'fortune') { import('./fortune-ui.js').then((m) => m.openFortune(api, st.master)); buzz('light'); return; } // quầy thầy bói Phố Thầy Bói
    if (st.kind === 'spot' && st.room?.startsWith('law:')) { lawSpot(st); return; }
    if (st.kind === 'spot' && st.room === LP.KEY) { lifeSpot(st); return; }
    if (st.kind === 'spot' && work && (st.room === 'job:mine' || st.data?.kind === 'job')) { work.spot(st); return; }
    if (st.kind === 'spot' && st.room === DOCK_KEY) { boat?.spot(st); return; }
    if (st.kind === 'spot' && st.room === 'fate') { fateSpot(); return; }
    if (st.kind === 'spot' && st.data?.kind === 'lift') { tienLift(st); return; }        // thang phép lầu 10 tầng tiên phủ
    if (st.kind === 'spot' && st.data?.kind === 'tpcustom') { tienCustom(st); return; }  // sổ tuỳ biến tiên phủ (chủ phủ)
    if (st.kind === 'spot' && st.data?.kind === 'est_plan') { api.openEstatePlan(st.data.h); return; }
    if (st.kind === 'spot' && st.data?.kind === 'est_lift') { estateLift(st); return; }
    if (st.kind === 'spot' && st.data?.kind === 'est_prop') { estateProp(st); return; }
    if (st.kind === 'spot' && st.data?.kind === 'est_pav') { estatePav(st); return; }
    if (st.kind === 'spot' && st.data?.kind === 'est_water') { estateWater(st); return; }
    if (st.kind === 'spot' && st.data?.kind === 'est_lantern') { estateLantern(st); return; }
    if (st.kind === 'spot' && st.room === 'heaven') { // Nam Thiên Môn «Hạ phàm» · Thiên Thê ở Hậu Sơn «Thăng thiên» (heaven.js)
      if (st.data?.id === 'up') { import('./heaven.js').then((H) => { const a = H.heavenLayout().arrive; rideTo(a.x, a.z, '☁ Thăng thiên — Cửu Trọng Thiên', { free: true, sub: 'Bậc mây nối bậc mây, Nam Thiên Môn hiện dần…' }); }); return; }
      placeAt(tileToWorld(START.x, START.y), '☁ Hạ phàm', 'Cưỡi mây trở về Sơn Môn…'); return;
    }
    if (st.kind === 'spot' && st.room === 'sky') { // Vân Thang sân quán «Thăng thiên» · Nam Môn Thiên Bàn «Hạ giới» (GAME-TROI-THIET-KE §3 · §5.8)
      if (st.data?.id === 'up') { rideTo(SKY_ARRIVE.x, SKY_ARRIVE.z, '☁ Vân Thang — Thiên Bàn Đảo', { free: true, sub: 'Mây dưới chân dần đặc lại, Nam Môn quận trời hiện ra…', targetY: SKY_ARRIVE.y }); return; }
      placeAt(tileToWorld(START.x, START.y), '☁ Hạ giới', 'Cưỡi mây trở về Sơn Môn…'); return;
    }
    if (st.kind === 'spot') {
      S.rollDay(state);
      import('./shop-ui.js').then((m) => {
        let r = null;
        try { r = m.openSpot(api, st); } catch (e) { console.error(e); toast('Có chút trục trặc, thử lại nhé.'); }
        if (r) { buzz('light'); panel.open(r); }
        after(0);
      });
      return;
    }
    const title = st.kind === 'case' ? `Án của ${todayNpc(st.slot).call}` : st.name;
    S.rollDay(state);
    S.visitStation(state, id);
    let body;
    if (id === 'lich') api.tut?.('que');
    try {
      body = STATION_OPEN[id](api);
    } catch (e) {
      console.error(e);
      body = document.createElement('p');
      body.textContent = 'Gian này đang có chút trục trặc, khách thử lại sau nhé.';
    }
    if (renderer?.mode === '2d' && (id === 'compass' || id === 'duongtrach') && body?.appendChild) {
      const qCur = sagaState(state, S.todayStr()).activeQuestId;
      if (qCur === 'm08' || MAIN_QUEST_IDS.indexOf(qCur) >= 7) {
        const sbWrap = document.createElement('div');
        sbWrap.className = 'hq-actions';
        const sbBtn = document.createElement('button');
        sbBtn.type = 'button';
        sbBtn.className = 'hq-btn hq-primary';
        sbBtn.textContent = '🧭 Mở Sa Bàn Dương Trạch Anh Hoa Lý';
        sbBtn.onclick = () => {
          sagaWorld?.handleStation({
            kind: 'saga_villa_audit',
            id: id === 'duongtrach' ? 'saga:villa_audit_hall' : 'saga:villa_audit',
            questId: 'm08',
          });
        };
        sbWrap.appendChild(sbBtn);
        body.appendChild(sbWrap);
      }
    }
    buzz('light');
    panel.open({ title, body });
    after(0);
  }

  // -------------------------------------------------------------------------
  // Di chuyển: phím, joystick ảo, chạm-để-đi
  // -------------------------------------------------------------------------
  function walkTo(pt, stationId = null) {
    careerArrival = null;
    if (player.sitting) {
      if (panel.isOpen) return;
      standUp();
    }
    player.path = findPath(player, pt);
    player.replanned = false;
    player.pending = stationId;
    target = player.path.length ? player.path[player.path.length - 1] : null;
    if (!player.path.length && stationId && nearestStation(player, 1.5, playerWorldY())?.id === stationId) openStation(stationId);
  }

  function walkToStation(st) { if (st) walkTo(st.spot, st.id); }

  function enterRoom(st) {
    if (player.sitting) standUp();
    if (player.flying) setFlying(false);
    const ov = document.createElement('div');
    ov.className = 'hq-travel';
    st.onEnter?.();
    if (st.kind === 'door' && st.room && renderer?.prepareRoom) renderer.prepareRoom(st.room); // phòng lưới: dựng trong nửa giây chuyển cảnh
    const sub = st.kind === 'door' ? (st.home ? 'Cánh cửa gỗ kẽo kẹt mở ra…' : 'Khói trầm thoang thoảng, nến lung linh…') : 'Trở lại ngoài trời';
    const head = st.kind === 'door' ? `${st.home ? '🚪' : '🏮'} Bước vào ${esc(st.name)}` : st.home ? '🚪 Ra phố' : `🏮 Ra khỏi ${esc(st.name)}`;
    if (st.kind === 'door' && st.room?.startsWith('est:')) setTimeout(() => homeWarm(Number(st.room.slice(4))), 900);
    ov.innerHTML = `<div><b>${head}</b><span>${sub}</span></div>`;
    ($('hq-canvas')?.closest('.hq-root') || document.body).appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('on'));
    setTimeout(() => { player.x = st.to.x; player.y = st.to.y; player.path = []; target = null; player.face = 'up'; const w = tileToWorld(st.to.x, st.to.y); resetPhysAt(w.x, w.z, st.toY3 != null ? st.toY3 : null); net.teleport(st.to.x, st.to.y); }, 500); // toY3: đích khai sẵn cao độ (exit villa → mép đảo bay 460) — probe terrain sẽ bỏ nền đảo (bot 455 > terrain+1) mà thả người xuống phố
    setTimeout(() => ov.classList.remove('on'), 1000);
    setTimeout(() => ov.remove(), 1600);
    buzz('light');
  }

  // về nhà lần đầu trong ngày: Phúc Khí theo điểm phong thủy (homefs.warmReward)
  function homeWarm(h) {
    const own = I.homeState(state).own; if (!own || own.h !== h) return;
    const l = E.listing(h), r = homeScore(l, own.items);
    const got = S.grantHome(state, 'warm', warmReward(r.score));
    if (got) { toast(`🏡 Về nhà — phong thủy ${r.score}/100 · +${got} ${TEXT.point}`); after(got); }
    const isCity = E.LISTING_TIERS[h] === 'bietphu' || E.LISTING_TIERS[h] === 'bietthu';
    if (own.pending && net.estate.online()) net.estate.save(h, E.encodeLayout(own.items), own.couplet, own.opts || '', isCity ? encodeEstateKinds(own.slotKinds) : '').then((x) => { if (x?.ok) { own.pending = false; save(); } });
  }

  // điểm phong thủy nhà: biệt phủ chấm theo Chính Sảnh (vùng 0, hướng thật của gian) — nhà nhỏ chấm cả phòng
  function homeScore(l, items) {
    const yong = state.player?.yong || null;
    if (E.isPhu(l)) { const z = E.zoneOfH(l.h, 0); return scoreHome({ room: E.zoneRoom(z), items: items.filter((m) => !m.k), yong, wardWx: l.wx, fry: (l.house?.ry || 0) + z.ry }); }
    const r0 = scoreHome({ room: E.roomOf(l), items, yong, wardWx: l.wx, fry: l.house?.ry || 0 });
    return { ...r0, score: Math.min(100, r0.score + RL.phapEff(state, 'trachphap')) }; // Trạch Pháp (P20)
  }
  // biệt phủ: đi bộ vào phủ của mình (không qua cửa dịch chuyển) cũng tính «về nhà» trong ngày
  setInterval(() => {
    const own = I.homeState(state).own; if (!own || !E.isPhuH(own.h) || paused) return;
    const w = tileToWorld(player.x, player.y), m = mansionAt(w.x, w.z);
    if (m && m.h === own.h) homeWarm(own.h);
  }, 4000);

  function teleportTo(st) {
    const block = fastTravelBlockReason();
    if (block) { toast(block); return; }
    api.tut?.('travel');
    if (player.flying && st.room) setFlying(false);
    try { const w0 = tileToWorld(st.spot.x, st.spot.y); renderer?.prefetchAt?.(w0.x, w0.z); } catch (e) { /* ignore */ }
    const go = () => { player.x = st.spot.x; player.y = st.spot.y; player.path = []; target = null; player.face = 'up'; const w = tileToWorld(st.spot.x, st.spot.y); resetPhysAt(w.x, w.z); net.teleport(st.spot.x, st.spot.y); };
    // sảnh nghề ngoài thế giới: đi trạm (xe ngựa / đò) — màn chuyển ngắn rồi mới mở án
    if (st.world && !reduced) {
      const ov = document.createElement('div');
      ov.className = 'hq-travel';
      ov.innerHTML = `<div><b>${st.region === 'cungthong' ? '⛵ Đò sang' : '🐎 Xe ngựa tới'} ${esc(st.name)}</b><span>${esc(REGION_NAME[st.region] || '')}</span></div>`;
      ($('hq-canvas')?.closest('.hq-root') || document.body).appendChild(ov);
      requestAnimationFrame(() => ov.classList.add('on'));
      setTimeout(go, 650);
      setTimeout(() => { ov.classList.remove('on'); openStation(st.id); }, 1300);
      setTimeout(() => ov.remove(), 1900);
      return;
    }
    go();
    openStation(st.id);
  }

  const keys = new Set();
  // ---- ngự kiếm phi hành (mở ở cấp 8 hoặc VIP — progress.js)
  function setFlying(on) {
    if (on) { const w0 = tileToWorld(player.x, player.y); if (w0.x > ROOM_X0 - 40 && !inHeaven(w0.x, w0.z)) { toast('Ra khỏi phòng rồi mới ngự kiếm được.'); return; } }
    if (on && career?.carrying) { toast('Đơn giao hàng cần kiểm đường đi và niêm phong — hãy đi bộ tới các điểm nhận.'); return; }
    if (on && LAW.serving(state)) { toast('⛓ Đang thụ án — gông cùm trên người, không ngự kiếm được.'); return; }
    if (on && boat?.aboard()) { toast('⛵ Đang trên thuyền — cập bờ rồi mới ngự kiếm được.'); return; }
    if (on && work?.carrying()) { toast('📦 Đang áp hàng — không ngự kiếm được (kiện của dịch trạm phải đi đường bộ).'); return; }
    if (on && !unlocked(state, 'fly') && !VE.owns(L, 'phikiem')) { // linh hạc (P4): bay thấp 60 giây, nghỉ 3 phút
      const hr = VE.hacReady(L);
      if (!hr.has) { toast(`Ngự kiếm mở ở cấp 8 (hiện cấp ${levelInfo(state).level}) hoặc Thượng khách — hay mua linh hạc / phi kiếm ở Dịch Trạm.`); return; }
      if (!hr.ready) { toast(`🕊️ Linh hạc đang nghỉ — còn ${hr.left} giây.`); return; }
      VE.hacTakeoff(L); toast('🕊️ Cưỡi linh hạc — bay được 60 giây.');
    }
    if (on && VE.garage(L).ride) VE.ride(L, null);
    if (player.sitting) return;
    player.flying = on;
    // §5.5 GAME-TROI-THIET-KE: y3 là cao độ thế giới THẬT — cất cánh nhấc y3 lên đủ 18 m trên nền
    // đang đứng (đảo 460 → 478, không phải terrain+18); hạ kiếm giữ nguyên y3 để rơi từ đúng độ cao.
    if (on) {
      const w0 = tileToWorld(player.x, player.y);
      const P = player.phys || (player.phys = { x: w0.x, z: w0.z });
      if (P.y3 == null) P.y3 = terrainY3(w0.x, w0.z);
      const lift = Math.max(player.alt || 0, 18);
      P.y3 += Math.max(0, lift - (player.alt || 0));
      P.flyCap = null;
      player.alt = lift;
      player.y3 = P.y3;
    } else {
      player.alt = 0;
      if (player.phys) player.phys.flyCap = null;
    }
    player.path = []; target = null;
    $('hq-altpad').hidden = !on;
    $('hq-fly').classList.toggle('on', on);
    toast(on ? '🗡️ Ngự kiếm · kéo cần để bay, ▲▼ đổi độ cao' : 'Hạ kiếm, đáp đất.');
    buzz('medium');
  }
  $('hq-fly').onclick = () => setFlying(!player.flying);
  for (const b of document.querySelectorAll('#hq-altpad [data-alt]')) {
    const k = b.dataset.alt;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); altCtl[k] = true; });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { altCtl[k] = false; });
  }

  const KEYMAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  const stick = { x: 0, y: 0 };

  function typing(e) {
    const tg = e.target;
    return tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable);
  }

  function onKeyDown(e) {
    if (paused) return;
    if (e.key === 'Escape') {
      if (hasActiveCrisisLock(panelEl)) {
        e.preventDefault();
        panelEl.querySelector('.hq-crisis-btns button')?.focus?.({ preventScroll: true });
        return;
      }
      if (career?.isOpen) career.close();
      else if (panel.isOpen) panel.close();
      else if (player.sitting) { e.preventDefault(); standUp(); }
      return;
    }
    const modKey = e.ctrlKey || e.metaKey || e.altKey;
    const mapOpen = !!document.querySelector('.hq-mapfull');
    if (!e.defaultPrevented && !modKey && !$('hq-gate').hidden && !mapOpen && !careerLocked && !typing(e) && !isEditableTarget(document.activeElement)) {
      if (e.code === 'KeyJ') {
        if (!career?.isOpen && !hasActiveCrisisLock(panelEl)) {
          e.preventDefault();
          if (panel.isOpen && panelEl.querySelector('.hq-saga-journal')) panel.close();
          else sagaUi?.openJournal();
        }
        return;
      }
      if (e.code === 'KeyV') {
        if (!panel.isOpen && !career?.isOpen) {
          e.preventDefault();
          sagaUi?.navigateTracked();
        }
        return;
      }
    }
    if (careerLocked || career?.isOpen || panel.isOpen || !$('hq-gate').hidden || mapOpen || typing(e)) return;
    if (player.sitting) {
      if (e.code === 'KeyE' || e.code === 'Space') {
        if (!e.repeat) { e.preventDefault(); standUp(); }
        return;
      }
      if (KEYMAP[e.code]) {
        standUp();
        keys.add(KEYMAP[e.code]);
        player.path = [];
        target = null;
        e.preventDefault();
        return;
      }
    }
    if (e.code === 'KeyF') { setFlying(!player.flying); e.preventDefault(); return; }
    if (e.code === 'KeyH') { setRide(!VE.garage(L).ride); e.preventDefault(); return; }
    if (player.flying && (e.code === 'Space' || e.code === 'KeyC')) { altCtl[e.code === 'Space' ? 'up' : 'down'] = true; e.preventDefault(); return; }
    // di chuyển tự do: Shift chạy nhanh · Space nhảy (bấm lần nữa trên không: khinh công) · giữ Space khi rơi: lượn
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { moveIn.sprint = true; return; }
    if (e.code === 'Space' && !e.repeat) { const onScene = document.activeElement === canvas || document.activeElement === document.body; if (onScene) { moveIn.jump = true; moveIn.hold = true; e.preventDefault(); return; } }
    if (KEYMAP[e.code]) { keys.add(KEYMAP[e.code]); player.path = []; target = null; e.preventDefault(); return; }
    if (e.code === 'KeyX' && !e.repeat) { attack(); e.preventDefault(); return; }
    if (e.code === 'KeyL') { openLawBook(); e.preventDefault(); return; }
    if (e.code === 'KeyI') { openEcon('kho'); e.preventDefault(); return; }
    if (e.code === 'KeyQ' || e.code === 'KeyR') { renderer?.rotate?.(e.code === 'KeyQ' ? Math.PI / 4 : -Math.PI / 4); return; }
    if (e.code === 'KeyE' && boat?.keyE()) { e.preventDefault(); return; } // trên thuyền / cạnh thuyền buộc: trả, buộc, lên
    if (e.code === 'KeyE' || e.code === 'Enter') {
      // Space/Enter trên nút HUD phải bấm nút đó, chỉ E mở gian / ngồi ghế bất kể focus.
      const onScene = document.activeElement === canvas || document.activeElement === document.body;
      if (e.code === 'KeyE' || onScene) {
        const st = nearestStation(player, 1.5, playerWorldY());
        if (st && !player.sitting) { e.preventDefault(); openStation(st.id); return; }
        if (!st && !player.sitting && !player.flying && !boat?.aboard()) {
          const hit = nearestPromptSeat();
          if (hit) { e.preventDefault(); sitAtGroup(hit.group.id); return; }
        }
      }
    }
  }
  const onKeyUp = (e) => { if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') moveIn.sprint = false; if (e.code === 'Space') moveIn.hold = false; if (e.code === 'Space') altCtl.up = false; if (e.code === 'KeyC') altCtl.down = false; if (KEYMAP[e.code]) keys.delete(KEYMAP[e.code]); };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  // mất focus → thả mọi phím đang giữ (kể cả độ cao khi bay) và cent joystick về 0, không trôi người
  window.addEventListener('blur', () => {
    keys.clear();
    altCtl.up = altCtl.down = false;
    stick.x = stick.y = 0;
    knob.style.transform = '';
  });

  // Joystick ảo (chỉ hiện trên màn cảm ứng — CSS). Kéo trong bán kính 46px.
  const stickEl = $('hq-stick');
  const knob = stickEl.querySelector('.hq-stick-knob');
  let stickId = null, stickC = null;
  const R_STICK = 46;
  stickEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    stickId = e.pointerId;
    try { stickEl.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    const r = stickEl.getBoundingClientRect();
    stickC = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    player.path = []; target = null;
    moveStick(e);
  });
  function moveStick(e) {
    if (e.pointerId !== stickId) return;
    let dx = e.clientX - stickC.x, dy = e.clientY - stickC.y;
    const d = Math.hypot(dx, dy);
    if (d > R_STICK) { dx = (dx / d) * R_STICK; dy = (dy / d) * R_STICK; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    stick.x = dx / R_STICK; stick.y = dy / R_STICK;
  }
  stickEl.addEventListener('pointermove', moveStick);
  const endStick = (e) => { if (e.pointerId !== stickId) return; stickId = null; stick.x = stick.y = 0; knob.style.transform = ''; };
  stickEl.addEventListener('pointerup', endStick);
  stickEl.addEventListener('pointercancel', endStick);
  // GIAO DIỆN ĐIỆN THOẠI (P16) — tùy chọn lưu máy: tay trái, khoá 30 khung hình, con quay liệng khi bay
  const MOB = (() => { try { return { left: false, fps30: false, gyro: false, ...JSON.parse(localStorage.getItem('huyenquan:mobile') || '{}') }; } catch (e) { return { left: false, fps30: false, gyro: false }; } })();
  const saveMob = () => { try { localStorage.setItem('huyenquan:mobile', JSON.stringify(MOB)); } catch (e) { /* bỏ */ } };
  const coarse = matchMedia('(pointer: coarse)').matches;
  const rootEl = () => $('hq-canvas')?.closest('.hq-root') || document.body;
  if (coarse) rootEl().classList.add('hq-mobile');
  rootEl().classList.toggle('hq-left', !!MOB.left);
  // cần điều khiển động: hiện ngay dưới ngón tay ở nửa dưới phía tay cầm; vùng chết 8 px, bán kính 56 px
  const R_DYN = 56, DEAD = 8;
  const dynStick = {
    zone: (e) => { const r = $('hq-canvas').getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height; return fy > 0.45 && (MOB.left ? fx > 0.55 : fx < 0.45); },
    start(e) { const host = $('hq-canvas').parentElement.getBoundingClientRect(); stickC = { x: e.clientX, y: e.clientY }; stickEl.style.left = `${e.clientX - host.left - 60}px`; stickEl.style.top = `${e.clientY - host.top - 60}px`; stickEl.style.bottom = 'auto'; stickEl.classList.add('on'); stickId = e.pointerId; player.path = []; target = null; knob.style.transform = ''; },
    move(e) { let dx = e.clientX - stickC.x, dy = e.clientY - stickC.y; const d = Math.hypot(dx, dy); if (d < DEAD) { stick.x = stick.y = 0; knob.style.transform = ''; return; } if (d > R_DYN) { dx = (dx / d) * R_DYN; dy = (dy / d) * R_DYN; } knob.style.transform = `translate(${dx}px, ${dy}px)`; stick.x = dx / R_DYN; stick.y = dy / R_DYN; },
    end() { stickId = null; stick.x = stick.y = 0; knob.style.transform = ''; stickEl.classList.remove('on'); },
  };
  // con quay: nghiêng máy để liệng khi bay (vùng chết ±5°, tối đa ±30°); iOS phải xin quyền trong một lần chạm
  let gyroX = 0, gyroListening = false;
  function gyroOn(on) {
    MOB.gyro = on; saveMob();
    if (!on) { gyroX = 0; return; }
    const listen = () => { if (gyroListening) return; gyroListening = true; window.addEventListener('deviceorientation', (ev) => { if (!MOB.gyro) return; const g = ev.gamma || 0, a = Math.abs(g); gyroX = a < 5 ? 0 : Math.sign(g) * Math.min(1, (a - 5) / 25); }); };
    if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().then((r) => { if (r === 'granted') listen(); else { MOB.gyro = false; saveMob(); toast('Không được phép dùng con quay — đã tắt.'); } }).catch(() => { MOB.gyro = false; saveMob(); });
    else listen();
  }
  if (MOB.gyro) gyroOn(true);
  function mobileSettings() {
    const box = document.createElement('div'); box.className = 'hq-life';
    box.innerHTML = `<label class="hq-row"><input type="checkbox" data-k="left" ${MOB.left ? 'checked' : ''}> Tay trái (đảo cần điều khiển và nút ngữ cảnh)</label>
      <label class="hq-row"><input type="checkbox" data-k="fps30" ${MOB.fps30 ? 'checked' : ''}> Khoá 30 khung hình / giây (tiết kiệm pin)</label>
      <label class="hq-row"><input type="checkbox" data-k="gyro" ${MOB.gyro ? 'checked' : ''}> Nghiêng máy để liệng khi bay (con quay)</label>`;
    box.querySelectorAll('input').forEach((i) => { i.onchange = () => { const k = i.dataset.k; if (k === 'gyro') gyroOn(i.checked); else { MOB[k] = i.checked; saveMob(); } rootEl().classList.toggle('hq-left', !!MOB.left); }; });
    panel.open({ title: '⚙ Điều khiển trên điện thoại', body: box });
  }
  // menu nan quạt (☰): gom thanh công cụ dưới thành quạt mở ở góc, chạm ra ngoài để đóng
  { const dock = document.querySelector('.hq-dock');
    if (dock && coarse) {
      dock.classList.add('hq-fan');
      const set = document.createElement('button'); set.type = 'button'; set.className = 'hq-dbtn'; set.innerHTML = '<b aria-hidden="true">⚙</b><span>Điều khiển</span>'; set.onclick = () => { dock.classList.remove('open'); mobileSettings(); }; dock.append(set);
      const tg = document.createElement('button'); tg.type = 'button'; tg.className = 'hq-fan-tg'; tg.setAttribute('aria-label', 'Bảng chọn'); tg.textContent = '☰';
      tg.onclick = (e) => { e.stopPropagation(); dock.classList.toggle('open'); buzz('light'); };
      dock.after(tg);
      dock.addEventListener('click', (e) => { if (e.target.closest('.hq-dbtn')) dock.classList.remove('open'); });
      document.addEventListener('pointerdown', (e) => { if (dock.classList.contains('open') && !dock.contains(e.target) && e.target !== tg) dock.classList.remove('open'); });
    }
    // H5 §A2 — cửa sổ hẹp trên chuột/bàn phím: Tab tới nút dock ngoài viewport thì dock tự cuộn theo
    // (overflow-x:auto của .hq-game cắt tràn; không scrollIntoView thì nút 5–6 focus mà không thấy)
    if (dock && !coarse) dock.addEventListener('focusin', (e) => { const b = e.target.closest('.hq-dbtn'); if (b) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); });
  }
  // v4 BẢN ĐỒ (map-ui.js) — kiểu game nhập vai lớn: bản đồ nhỏ chi tiết quanh người chơi (nhà từng căn, icon, ghim đường
  // đi + mũi tên chỉ hướng); bấm bản đồ nhỏ / phím M → bản đồ toàn màn hình kéo / phóng / tìm / lọc / đặt dấu / đi xe.
  const CART_XU = 500; // 5 đồng / chuyến xe ngựa nội thành
  let MAP = null; // module map-ui (nạp lười)
  const meWorld = () => { const w = tileToWorld(player.x, player.y); return { x: w.x, z: w.z, h: player.h || 0, y3: player.phys?.y3 ?? null }; };
  const othersWorld = () => (net.status === 'online' ? [...net.others.values()].map((o) => tileToWorld(o.x, o.y)) : []);
  const SKY_VILLA_BOXES = [
    { id: 'villa_daisanh', x: ROOM_X0 + 745, z: 0, hw: 16, hd: 13 },
    { id: 'villa_thuca', x: ROOM_X0 + 845, z: 0, hw: 10, hd: 9 },
    { id: 'villa_thiendan', x: ROOM_X0 + 955, z: 0, hw: 11, hd: 9 },
    { id: 'villa_tieuquan', x: ROOM_X0 + 1045, z: 0, hw: 7.5, hd: 6 },
  ];
  const currentRoomKey = () => {
    const w = tileToWorld(player.x, player.y);
    if (inHeaven(w.x, w.z)) return null;
    if (inCMine(w)) return 'cmine';
    if (w.x <= ROOM_X0 - 40) return null;
    const fixedRm = roomAt(w.x, w.z);
    if (fixedRm?.id) return fixedRm.id;
    for (let i = 0; i < SKY_VILLA_BOXES.length; i++) {
      const vb = SKY_VILLA_BOXES[i];
      if (Math.abs(w.x - vb.x) <= vb.hw && Math.abs(w.z - vb.z) <= vb.hd) return vb.id;
    }
    return roomAtDyn(w.x, w.z)?.key || null;
  };
  const canPlayerFly = () => unlocked(state, 'fly') || VE.owns(LIFE.lifeState(state), 'linhhac') || VE.owns(LIFE.lifeState(state), 'phikiem');
  const mapCtx = () => ({
    player: meWorld, others: othersWorld, toast,
    pin: () => state.mapPin || null,
    setPin: (p) => { state.mapPin = p; save(); },
    questPin: () => sagaResolvedWp,
    inHeaven: () => { const me = meWorld(); return inHeaven(me.x, me.z); },
    curRoomKey: currentRoomKey,
    canFly: canPlayerFly,
    free: levelInfo(state).level < 5,
    travel: (st) => {
      const block = fastTravelBlockReason();
      if (block) { toast(block); return false; }
      if (levelInfo(state).level >= 5 && !LIFE.spendXu(state, CART_XU)) { toast('Không đủ 5 đồng đi xe.'); return false; }
      save(); panel.close(); api.travel(st.x, st.z, `🐎 Xe ngựa tới ${st.name}`); return true;
    },
    walk: (x, z) => { const t = worldToTile(x, z); walkTo({ x: t.x, y: t.y }); },
  });
  const minimap = (() => {
    const N = 132, wrap = document.createElement('div'); wrap.className = 'hq-minimap-wrap';
    const c = document.createElement('canvas'); c.width = c.height = N; c.className = 'hq-minimap'; c.title = 'Bản đồ (M) — bấm để mở';
    const pinTxt = document.createElement('div'); pinTxt.className = 'hq-pin-txt'; pinTxt.hidden = true;
    /* trình duyệt đang dựng hình bằng CPU (tắt tăng tốc phần cứng / driver bị chặn) → 3D rất chậm ở mọi mức: chỉ cách bật lại */
    if (document.documentElement.dataset.hqSoftGl) setTimeout(() => toast('⚠ Trình duyệt đang tắt tăng tốc đồ hoạ nên trò chơi rất chậm. Bật lại: Cài đặt trình duyệt → Hệ thống → «Sử dụng tính năng tăng tốc đồ hoạ khi khả dụng», rồi khởi động lại trình duyệt.'), 4000);
    try { if (localStorage.getItem('huyenquan:autoLow')) { localStorage.removeItem('huyenquan:autoLow'); setTimeout(() => toast('⚙ Lần trước trò chơi bị tải lại giữa chừng — đã chuyển sang đồ hoạ nhẹ cho ổn định.'), 2500); } } catch (e) { /* ignore */ }
    wrap.append(c, pinTxt);
    import('./map-ui.js').then((m) => { MAP = m; }).catch(() => {});
    c.onclick = () => openCityMap();
    let at = 0;
    return { el: wrap, update(now) {
      if (now - at < 300 || !MAP) return; at = now;
      const g = c.getContext('2d'), me = meWorld(), meHeaven = inHeaven(me.x, me.z);
      if (me.x > ROOM_X0 - 40 && !meHeaven && !interiorMap().covers(me)) { g.fillStyle = '#2b2118'; g.fillRect(0, 0, N, N); return; } // trong phòng: không vẽ thành
      MAP.drawMap(g, { cx: me.x, cz: me.z, s: 0.55, w: N, h: N }, { player: me, others: othersWorld(), pin: state.mapPin, questPin: sagaResolvedWp, inHeaven: meHeaven, curRoomKey: currentRoomKey(), canFly: canPlayerFly(), mini: true });
      const p = state.mapPin;
      if (p) { const d = Math.hypot(p.x - me.x, p.z - me.z); if (d < 8) { state.mapPin = null; save(); toast(`📍 Đã tới ${p.name}`); } pinTxt.hidden = !state.mapPin; pinTxt.textContent = `📍 ${p.name} · ${d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1)} km`}`; } else pinTxt.hidden = true;
    } };
  })();
  async function openCityMap() {
    MAP ||= await import('./map-ui.js');
    if (document.querySelector('.hq-mapfull')) return;
    MAP.openMapScreen($('hq-game') || document.body, mapCtx());
  }
  api.openCityMap = openCityMap;
  addEventListener('keydown', (e) => { if ((e.key === 'm' || e.key === 'M') && !e.target.closest?.('input, textarea') && !$('hq-game').hidden && !document.querySelector('.hq-mapfull')) openCityMap(); });
  $('hq-canvas')?.parentElement?.appendChild(minimap.el);
  // vuốt nút Nhảy lên để cất cánh (P16)
  setTimeout(() => { const jb = $('hq-jump'); if (!jb) return; let y0 = null; jb.addEventListener('pointerdown', (e) => { y0 = e.clientY; }); jb.addEventListener('pointermove', (e) => { if (y0 != null && y0 - e.clientY > 36 && !player.flying) { y0 = null; setFlying(true); buzz('medium'); } }); jb.addEventListener('pointerup', () => { y0 = null; }); }, 0);


  // Chạm/click lên cảnh → đi tới điểm hoặc tới gian (3D: raycast, 2D: theo ô).
  function onTap(hit) {
    if (!hit || paused) return;
    if (hit.careerObject) { career?.observeObject(hit.careerObject); return; }
    if (careerLocked || career?.isOpen || panel.isOpen) return;
    canvas.focus({ preventScroll: true });
    if (hit.player) { openPlayer(hit.player); return; }
    if (hit.station) walkToStation(hit.station);
    else walkTo({ x: hit.x, y: hit.y });
  }

  function attach2D() {
    const r = createRenderer(canvas);
    canvas.addEventListener('pointerdown', (e) => {
      const pt = clientToTile(canvas, e.clientX, e.clientY);
      onTap({ station: stationAt(pt.x, pt.y), x: pt.x, y: pt.y });
    });
    return { mode: '2d', yaw: 0, resize: r.resize, frame: r.frame, rotate() {}, celebrate() {} };
  }

  async function createScene() {
    if (!new URLSearchParams(location.search).has('2d')) {
      try {
        const { create3D } = await import('./render3d.js');
        return create3D(canvas, { onTap, reduced });
      } catch (e) {
        console.error('[huyenquan] 3D không khởi tạo được:', e);
        // v4: KHÔNG tự lặng lẽ rơi về 2D (người chơi tưởng game đổi sang 2D) — báo lỗi thật, mời thử lại 3D; 2D chỉ khi tự chọn
        const choice = await new Promise((res) => {
          const ld = $('hq-loading'); ld.hidden = false;
          ld.innerHTML = `<div class="hq-3dfail"><b>Chưa dựng được cảnh 3D trên máy này</b><p class="hq-sub">${esc(String(e?.message || e).slice(0, 220))}</p><p class="hq-sub">Thử tải lại (đóng bớt thẻ nặng). Nếu vẫn lỗi, gửi dòng chữ trên cho quản trị.</p><div class="hq-actions"><button class="hq-btn hq-primary" type="button" data-a="retry">Tải lại 3D</button><button class="hq-btn" type="button" data-a="2d">Chơi bản 2D tạm</button></div></div>`;
          ld.querySelector('[data-a=retry]').onclick = () => res('retry');
          ld.querySelector('[data-a=2d]').onclick = () => res('2d');
        });
        if (choice === 'retry') { location.reload(); await new Promise(() => {}); }
        $('hq-loading').textContent = 'Đang mở bản 2D…';
        // canvas có thể đã gắn context WebGL → thay bằng canvas mới cho 2D
        const fresh = canvas.cloneNode(false);
        canvas.replaceWith(fresh);
        canvas = fresh;
        document.querySelectorAll('.hq-labels').forEach((x) => x.remove());
      }
    }
    return attach2D();
  }

  // -------------------------------------------------------------------------
  // HUYỀN THÀNH LUẬT (law.js): phá công trình ngoài thành (raze.js) → định tội theo bát tự / phong thủy →
  // phạt tiền / giam Thiên Lao / đày Khoáng Sơn (prison.js). Thụ án: không ra khỏi lao / mỏ, không ngự kiếm.
  // -------------------------------------------------------------------------
  PR.registerPrison();
  let lawWarned = false, strikeAt = 0, hpHide = 0, oreAt = 0;
  const hpEl = (() => { const d = document.createElement('div'); d.className = 'hq-rzhp'; d.hidden = true; d.innerHTML = '<span></span><i><b></b></i>'; ($('hq-canvas')?.parentElement || document.body).appendChild(d); return d; })();
  const lawEl = (() => { const d = document.createElement('button'); d.type = 'button'; d.className = 'hq-lawbadge'; d.hidden = true; d.onclick = () => openLawBook(); ($('hq-canvas')?.parentElement || document.body).appendChild(d); return d; })();
  const lawUi = () => import('./law-ui.js');
  function openLawBook() { lawUi().then((m) => panel.open({ title: '⚖ Huyền Thành Luật', body: m.lawBookBody(api) })); }
  function attack() {
    if (player.flying || player.sitting) return;
    const RZ = renderer?.raze; if (!RZ) return;
    if (LAW.serving(state)) { toast('⛓ Đang thụ án — không làm gì được.'); return; }
    const now = performance.now(); if (now - strikeAt < 320) return; strikeAt = now;
    const w = tileToWorld(player.x, player.y);
    const rec = RZ.targetNear(w.x, w.z, player.phys?.y3 ?? 0);
    if (!rec) { toast(cityOctDist(w.x, w.z) < RAZE_OUTSIDE ? '🛡 Trong thành có Bát Quái hộ thành đại trận — không phá được công trình.' : 'Không có công trình nào phá được trong tầm tay.'); return; }
    if (!lawWarned) { lawWarned = true; toast('⚖ Phá công trình ngoài thành là tội phá hoại địa khí (Huyền Thành Luật — phím L).'); }
    player.h = Math.atan2(rec.x - w.x, rec.z - w.z); player.attackAt = now;
    const r = RZ.strike(rec, 12 + (moveIn.sprint ? 6 : 0) + (vipActive(state) ? 4 : 0));
    if (!r) return;
    hpEl.hidden = false; hpEl.firstChild.textContent = r.razed ? 'Sập!' : `Công trình ${r.hp}/${rec.hpMax}`; hpEl.querySelector('b').style.width = `${(r.hp / rec.hpMax) * 100}%`; hpHide = now + 2500;
    buzz(r.razed ? 'heavy' : 'light');
    if (r.razed) { const t = worldToTile(rec.x, rec.z); net.raze(rec.id, t.x, t.y); judge(rec); }
  }
  function judge(rec) {
    let birthChi = '';
    try { const src = chartSource(state); if (src) birthChi = chartOf(src).chart.pillars.year.zhi; } catch (e) { /* chưa lập lá số */ }
    const L = LAW.lawState(state);
    const crime = LAW.assess({ x: rec.x, z: rec.z, size: rec.hpMax, wx: LAW.guaAt(rec.x, rec.z).wx, yong: state.player?.yong, dayGZ: dayGanZhi, birthChi, priors: L.record.length });
    const sen = LAW.convict(state, crime);
    HH.addNghiep(LIFE.lifeState(state), Math.max(5, Math.min(20, Math.round(crime.points / 4)))); // Nghiệp +5…+20 theo án (P19)
    AD.penalize(LIFE.lifeState(state), 'convict'); // Âm Đức −5 (P17)
    save(); updateHud();
    lawUi().then((m) => panel.open({ title: '⚖ Phán quyết · Huyền Thành Phủ', body: m.verdictBody(api, rec, crime, sen) }));
  }
  // §5.6: mọi tp đặt y3 tường minh — targetY cho điểm trên đảo (460), mặc định probe terrain
  // (null-init sẽ gọi groundHeight 2D trong motion.js → dưới đảo chủ nhảy lên 460).
  const terrainY3 = (x, z) => MO.groundHeight(x, z, heightAt(x, z) + 1);
  function resetPhysAt(wx, wz, y3 = null) {
    const P = player.phys || (player.phys = { x: wx, z: wz });
    const y = y3 != null ? y3 : terrainY3(wx, wz);
    P.x = wx; P.z = wz; P.y3 = y;
    P.vy = 0; P.air = false; P.jumps = 0; P.climb = null; P.swim = false; P.wade = false; P.gliding = false; P.flyCap = 0;
    player.y3 = y; player.alt = 0; player.air = false; player.climb = false; player.swim = false; player.wade = false; player.gliding = false;
  }
  function placeAt(p, label, sub = 'Xiềng xích loảng xoảng…', targetY = null) {
    if (player.sitting) standUp();
    if (player.flying) setFlying(false);
    if (p?.x != null) try { renderer?.prefetchAt?.(p.x, p.z); } catch (e) { /* ignore */ }
    const t = worldToTile(p.x, p.z);
    const go = () => { player.x = t.x; player.y = t.y; player.path = []; target = null; resetPhysAt(p.x, p.z, targetY); net.teleport(t.x, t.y); };
    if (!label) { go(); return; }
    const ov = document.createElement('div'); ov.className = 'hq-travel'; ov.innerHTML = `<div><b>${esc(label)}</b><span>${esc(sub)}</span></div>`;
    ($('hq-canvas')?.closest('.hq-root') || document.body).appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('on'));
    setTimeout(go, 500); setTimeout(() => ov.classList.remove('on'), 1000); setTimeout(() => ov.remove(), 1600);
  }
  const prisonOf = (srv) => (srv.kind === 'jail' ? 'jail' : 'mine');
  function toPrison(label) { const srv = LAW.serving(state); if (srv) placeAt(prisonOf(srv) === 'jail' ? PR.jailSpawn() : PR.mineSpawn(), label); }
  function release(msg) { lastServing = null; placedInSession = false; save(); updateHud(); panel.close(); lawEl.hidden = true; toast(`🕊 ${msg}`); placeAt(tileToWorld(START.x, START.y), 'Ra khỏi chốn lao tù'); }
  function lawSpot(st) {
    const d = st.data;
    if (d.kind === 'ore') {
      const srv = LAW.serving(state);
      if (!srv || srv.kind === 'jail') { toast('Mạch linh khoáng của quan phủ — chỉ phạm nhân khổ sai được đào.'); return; }
      const now = performance.now(); if (now - oreAt < 2500) { toast('⛏ Thở một hơi đã…'); return; } oreAt = now;
      player.attackAt = now; buzz('light');
      const free = LAW.mineOre(state);
      { const today = S.todayStr(); const sg = sagaState(state, today); setSagaFlag(state, 'mineCount', (Number(sg.flags.mineCount) || 0) + 1, today); }
      HH.addNghiep(LIFE.lifeState(state), -1); if (LIFE.lifeState(state).afterlife?.path === 'diangu') LH.shorten(LIFE.lifeState(state), 0.5); save(); refreshSaga(); // khổ sai: Nghiệp −1 / quặng
      if (free) { release('Đã đào đủ số quặng — mãn hạn khổ sai!'); return; }
      const srvNext = LAW.serving(state); toast(`⛏ +1 quặng linh thạch · ${srvNext.kind === 'perma' ? `đã đào ${srvNext.mined}` : `${srvNext.mined}/${srvNext.quota}`}`); updateLaw();
      return;
    }
    lawUi().then((m) => {
      if (d.id === 'book') panel.open({ title: '⚖ Huyền Thành Luật', body: m.lawBookBody(api) });
      else if (d.id === 'warden') panel.open({ title: '⛓ Cai Ngục Thiên Lao', body: m.wardenBody(api, release) });
      else if (d.id === 'overseer') panel.open({ title: '⛏ Giám Mỏ Khoáng Sơn', body: m.overseerBody(api, release) });
    });
  }
  // mỗi giây: hết hạn giam → thả; rời lao / mỏ khi chưa mãn hạn (vượt ngục) → án gấp đôi, áp giải lại
  let lawTick = 0, lastServing = null, escapeGrace = 0, placedInSession = false;
  function updateLaw() {
    const srv = LAW.serving(state);
    if (!srv) { lawEl.hidden = true; return; }
    lawUi().then((m) => { const srv2 = LAW.serving(state); lawEl.hidden = !srv2; if (srv2) lawEl.textContent = m.sentenceLine(srv2); });
  }
  function lawStep(dt) {
    if (hpHide && performance.now() > hpHide) { hpHide = 0; hpEl.hidden = true; }
    if ((lawTick -= dt) > 0) return; lawTick = 1;
    const srv = LAW.serving(state);
    if (lastServing && !srv) { release('Mãn hạn tù — được thả.'); return; }
    lastServing = srv;
    if (!srv) { placedInSession = false; lawEl.hidden = true; return; }
    updateLaw();
    const w = tileToWorld(player.x, player.y), at = PR.prisonAt(w.x, w.z);
    if (at === prisonOf(srv)) { placedInSession = true; srv.placed = true; escapeGrace = 0; return; }
    if (performance.now() < escapeGrace) return; // đang áp giải (màn chuyển cảnh)
    if (at == null && placedInSession) { LAW.escaped(state); save(); toast('🚨 Vượt ngục! Theo Điều 9, án tăng gấp đôi.'); }
    escapeGrace = performance.now() + 2500;
    toPrison(placedInSession ? 'Bị bắt giải về' : 'Áp giải về nơi thụ án');
  }

  // -------------------------------------------------------------------------
  // SINH TỒN + TIỀN VĂN (life.js): 3 chỉ số trôi theo giờ chơi, ăn ở quầy cơm / tửu lâu, trọ liêu xá, ngủ,
  // thuế thân mỗi ngày, bù giờ offline, ngất; việc vặt gánh nước (jobs.js — hệ số theo Dụng / Hỷ / Kỵ thần).
  // -------------------------------------------------------------------------
  LP.registerLifePlaces();
  const L = LIFE.lifeState(state);
  const lifeUi = () => import('./life-ui.js');
  const vitEl = (() => {
    const d = document.createElement('button'); d.type = 'button'; d.className = 'hq-vit'; d.title = 'Sinh tồn · Tiền';
    d.innerHTML = '<span class="hq-vit-van"></span><i class="full"><b></b></i><i class="wake"><b></b></i><i class="hp"><b></b></i>';
    d.onclick = () => lifeUi().then((m) => panel.open({ title: '🍚 Sinh tồn', body: m.vitalsBody(api, L) }));
    $('hq-online')?.after(d); return d;
  })();
  // cưỡi phương tiện đi đất (P4): lừa / ngựa / xe ngựa — chọn bậc cao nhất đang có
  function setRide(on) {
    const g = VE.garage(L);
    if (!on) { if (g.ride) { VE.ride(L, null); toast('Xuống ngựa, đi bộ.'); } player.ride = null; updateVitals(); return; }
    const best = [...g.own].filter((id) => VE.VEHICLES[id].ground).sort((a, b) => VE.VEHICLES[b].tier - VE.VEHICLES[a].tier)[0];
    if (!best) { toast('Chưa có phương tiện — mua lừa, ngựa, xe ngựa ở Dịch Trạm.'); return; }
    if (player.flying || player.swim || player.boat || player.sitting || work?.carrying()) { toast('Lúc này không lên ngựa được.'); return; }
    VE.ride(L, best); player.ride = best; toast(`${VE.VEHICLES[best].icon} Cưỡi ${VE.VEHICLES[best].name} — nhanh ×${String(VE.VEHICLES[best].speed).replace('.', ',')} (H để xuống).`); updateVitals();
  }
  $('hq-ride').onclick = () => setRide(!VE.garage(L).ride);
  // NHIỆM VỤ MỆNH (P5 — fatequest.js): chỉ dựng điểm trên máy người đúng Dụng thần, đúng canh giờ, đứng đúng vùng
  const fatePid = (() => { try { return localStorage.getItem('huyenquan:pid') || 'local'; } catch (e) { return 'local'; } })();
  let fateVis = null, fateAt = 0, fateBusy = false;
  let fateToldId = '';
  function fateTick() {
    const now = Date.now(); if (now - fateAt < 1500) return; fateAt = now;
    const w = tileToWorld(player.x, player.y);
    const v = FQ.visibleFor({ L, wx: state.player?.yong?.primary, pid: fatePid, dateStr: S.todayStr(), hour: new Date().getHours(), x: w.x, z: w.z, blocked: blockedByBuilding });
    if (!!v !== !!fateVis || (v && fateVis && v.q.id !== fateVis.q.id)) {
      if (v) { setOpenSpots('fate', [{ id: v.q.id, kind: 'fate', name: v.q.name, verb: `✨ ${v.q.task}`, x: v.spot.x, z: v.spot.z, r: 2.6 }]); if (fateToldId !== `${S.todayStr()}:${v.q.id}`) { fateToldId = `${S.todayStr()}:${v.q.id}`; toast(`✨ Mệnh khí dẫn lối: «${v.q.name}» — chỉ người hợp mệnh như bạn mới thấy. Tới cột sáng.`); } } // v4: mỗi việc mệnh báo một lần / ngày
      else clearOpenSpots('fate');
    }
    fateVis = v;
  }
  function fateSpot() {
    if (!fateVis || fateBusy) return;
    const { q } = fateVis, box = document.createElement('div');
    box.innerHTML = `<div class="hq-life"><p class="hq-sub">${esc(q.task)}. Đứng yên tập trung làm cho xong (8 giây).</p><div class="hq-vbar wake"><span>Tiến độ</span><i style="--v:0%"></i><b>0</b></div><div class="hq-actions"><button class="hq-btn hq-primary" type="button">✨ Bắt tay vào việc</button></div><p class="hq-note">Thưởng ×${q.mul} ngày sống (${FQ.DAY_MIN * q.mul} đồng)${q.gift === 'immune' ? ' + một ngày bách bệnh bất xâm' : ''}. Làm đủ 7 ngày liền mở đặc quyền ${esc(FQ.PERK[q.wx].name)} (${esc(FQ.PERK[q.wx].text)}).</p></div>`;
    const btn = box.querySelector('button'), bar = box.querySelector('i'), num = box.querySelector('b');
    btn.onclick = () => {
      if (fateBusy) return; fateBusy = true; btn.disabled = true;
      const start = performance.now(), p0 = { x: player.x, y: player.y };
      const step = () => {
        if (!fateBusy) return;
        if (Math.hypot(player.x - p0.x, player.y - p0.y) > 1.5) { fateBusy = false; btn.disabled = false; toast('Rời chỗ giữa chừng — làm lại nhé.'); return; }
        const k = Math.min(1, (performance.now() - start) / 8000); bar.style.setProperty('--v', `${k * 100}%`); num.textContent = Math.round(k * 100);
        if (k < 1) { requestAnimationFrame(step); return; }
        fateBusy = false;
        const r = FQ.complete(L, q, S.todayStr(), Date.now(), AD.effects(L).order); if (!r.ok) { toast(r.reason); return; }
        LIFE.earn(L, r.reward); if (r.gift === 'immune') ILL.elixir(L);
        clearOpenSpots('fate'); fateVis = null;
        toast(`✨ Xong «${q.name}» · +${r.reward} đồng${r.gift === 'immune' ? ' · bách bệnh bất xâm 1 ngày' : ''} · chuỗi ${r.streak || 7}/7.`);
        if (r.perk) toast(`🌟 Đủ 7 ngày nhiệm vụ mệnh — mở ${FQ.PERK[r.perk.wx].name}: ${FQ.PERK[r.perk.wx].text} trong 7 ngày.`);
        after(0); updateVitals(); panel.close();
      };
      requestAnimationFrame(step);
    };
    panel.open({ title: `✨ ${q.name}`, body: box });
  }
  // HUYỀN HỌC (P19): vận số ngày + sự kiện lành / dữ; Nghiệp tăng khi quỵt nợ quá hạn / bỏ mặc bệnh
  function hhDay(today) {
    let clash = 0, thaiTue = false;
    try {
      const bz = chartOf(chartSource(state)).chart.pillars.year.zhi, ti = todayInfo();
      if (LAW.clash(ti.dayGZ, bz)) clash = -1;
      thaiTue = LAW.clash(ti.yearGZ, bz) || String(ti.yearGZ).slice(-1) === String(bz).slice(-1);
    } catch (e) { /* chưa lập lá số */ }
    if (L.debt > 0 && L.med?.debtSince && Date.now() - L.med.debtSince > 7 * 86400000) HH.addNghiep(L, 1);
    if (L.ill && !L.ill.cureAt && Date.now() - L.ill.at > 86400000) HH.addNghiep(L, 2);
    const ev = HH.rollDay(state, L, today, { clash, thaiTue });
    if (ev.good === 'nhatcua') { const d = Math.random() < 0.03 ? 1000 : 5 + Math.floor(Math.random() * 95); LIFE.earn(L, d); setTimeout(() => toast(`🍀 Nhặt được của rơi — ${COIN.fmt(d * COIN.DONG)}.`), 3500); }
    if (ev.good === 'quynhan') setTimeout(() => toast('🍀 Quý nhân phù trợ — tiền công hôm nay hậu hơn 20%.'), 3500);
    if (ev.bad === 'benh') { const c = ILL.catchIll(L, 'phonghan', 0); if (c) setTimeout(() => toast('🌧 Vận số kém — cảm mạo vặt. Ghé Dược Phòng bốc thang thuốc.'), 4500); }
    if (ev.bad === 'moctui') { const lost = Math.floor(L.xu * (0.05 + Math.random() * 0.05)); L.xu -= lost; setTimeout(() => toast(`🌧 Bị móc túi ở chợ — mất ${COIN.fmt(lost)}.`), 4500); }
    if (ev.bad === 'tainan') { ILL.catchIll(L, 'chanthuong', 0); setTimeout(() => toast('🌧 Sơ ý bị thương — ghé Y Quán.'), 4500); }
    if (ev.blocked) setTimeout(() => toast(FEATURES.divination ? '🛡 Đã giải hạn — tai họa hôm nay được hoá giải.' : '🛡 Nhờ tịnh tâm — trắc trở hôm nay được hoá giải.'), 4500);
  }
  // bảng công đức (Lư Hương: bố thí, sám hối, giải hạn/tịnh tâm, cúng cô hồn · Hồ Sen: phóng sinh)
  api.meritBody = (where) => {
    const box = document.createElement('div'); box.className = 'hq-life';
    const draw = () => {
      const today = S.todayStr(), cut = RL.realmOf(state, levelInfo(state).raw).id === 'kimdan' || (state.realm?.idx | 0) >= 3 ? 0.7 : 1;
      const ghosts = [...net.others.values()].filter((o) => o.w === 6);
      const dayCost = Math.round(30 * cut), weekCost = Math.round(80 * cut);
      const meritLabel = FEATURES.divination ? 'Âm Đức' : 'Điểm Thiện Hành';
      const dayLbl = FEATURES.divination ? `🛡 Giải hạn ngày · ${dayCost} ${TEXT.point}` : `🛡 Tịnh tâm ngày · ${dayCost} ${TEXT.point}`;
      const weekLbl = FEATURES.divination ? `🛡 Giải hạn tuần · ${weekCost} ${TEXT.point}` : `🛡 Tịnh tâm tuần · ${weekCost} ${TEXT.point}`;
      box.innerHTML = `<h4>☯ Công đức</h4><p class="hq-note">${meritLabel} «${HH.AD_LEVELS[HH.adLevel(L)].name}» · Nghiệp «${HH.NG_LEVELS[HH.ngLevel(L)].name}» · thầy nhìn: ${HH.ngWords[HH.ngLevel(L)]}.</p>
        <div class="hq-actions">${where === 'sen' ? `<button class="hq-btn hq-primary" data-a="phongsinh">🐟 Phóng sinh cá · ${HH.PHONGSINH_DONG} đồng</button>` : `
          <button class="hq-btn" data-a="bothi20">🪙 Bố thí 20 đồng</button><button class="hq-btn" data-a="bothi100">🪙 Bố thí 100 đồng</button>
          <label class="hq-row"><input type="checkbox" data-anon checked> Ẩn danh</label>
          <button class="hq-btn" data-a="samhoi">🙏 Sám hối · 30 ${TEXT.point}</button>
          <button class="hq-btn" data-a="giaihan">${dayLbl}</button><button class="hq-btn" data-a="giaihan7">${weekLbl}</button>
          ${ghosts.length ? `<button class="hq-btn hq-primary" data-a="cung">🕯 Cúng cô hồn (${ghosts.length} vong hồn đang chờ)</button>` : ''}`}</div>`;
      box.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => {
        const a = b.dataset.a, anon = !!box.querySelector('[data-anon]')?.checked; let r;
        if (a === 'phongsinh') { r = HH.phongsinh(state, L, (d) => LIFE.pay(L, d)); if (r.ok) { toast(`🐟 Thả cá về sông — ${TEXT.point} +2, ${meritLabel} +1, Nghiệp −1.`); renderer?.fishBurst?.(); } } // (fx) cá nhô đớp mồi cho có hội
        else if (a.startsWith('bothi')) { r = HH.bothi(state, L, a === 'bothi20' ? 20 : 100, anon, today, (d) => LIFE.pay(L, d)); if (r.ok) toast(`🪙 Bố thí — ${TEXT.point} +${r.phuc}${r.ad ? `, ${meritLabel} +0,5 (ẩn danh)` : ''}.`); }
        else if (a === 'samhoi') { r = HH.samhoi(state, L); if (r.ok) toast('🙏 Thành tâm sám hối — Nghiệp −10.'); }
        else if (a.startsWith('giaihan')) { r = HH.giaihan(state, L, a === 'giaihan7', Date.now(), cut); if (r.ok) toast(FEATURES.divination ? `🛡 Đã cúng giải hạn (${r.cost} ${TEXT.point}).` : `🛡 Đã tịnh tâm (${r.cost} ${TEXT.point}).`); }
        else if (a === 'cung') { const w0 = tileToWorld(player.x, player.y); const g = ghosts.sort((p, q) => Math.hypot(p.x - player.x, p.y - player.y) - Math.hypot(q.x - player.x, q.y - player.y))[0]; if (g) { net.offerGhost(g.id); r = { ok: true }; } void w0; }
        if (r && !r.ok) toast(r.reason);
        after(0); updateVitals(); draw();
      }; });
    };
    draw(); return box;
  };
  // TU LUYỆN (P20): giây tĩnh tọa liên tục trên bồ đoàn (cho đột phá)
  let sitSecs = 0;
  api.meditated = () => sitSecs;
  api.readingToday = () => [0, 1, 2].some((i) => S.caseDone(state, i));
  api.rawLevel = () => levelInfo(state).raw;
  // LUÂN HỒI (P21) ------------------------------------------------------------------------------------------
  if (state.lifeXpStart == null) state.lifeXpStart = state.xp || 0;
  let dyingWarnAt = 0, beastWalk = 0, lastBeastPos = null;
  function applyIncarnation(chart) {
    try {
      const R = chartOf(chart), y = R.yong, accent = y.secondary || y.xi || '';
      state.player = { ...(state.player || {}), yong: { primary: y.primary, accent, ji: y.ji || (y.avoid || [])[0] || '' }, robe: y.primary, accent, incarnation: chart };
    } catch (e) { /* engine lỗi → giữ hồ sơ cũ */ }
    try { refacePlayer(faceForPlayer(state.player)); } catch (e) { /* [facegen] mặt là trang trí — không được cản đầu thai */ }
    LH.reborn(state, chart); state.lifeXpStart = state.xp || 0;
    const tp = templeOf(WARD_OF_WX[state.player?.yong?.primary]), t = tp ? worldToTile(tp.x, tp.z) : START; // v4: đầu thai ở miếu ứng Dụng thần mới
    { const w = tileToWorld(t.x, t.y); player.x = t.x; player.y = t.y; player.path = []; if (player.phys) { player.phys.y3 = terrainY3(w.x, w.z); player.y3 = player.phys.y3; } net.teleport(t.x, t.y); }
    save(); updateHud(); updateVitals();
    toast(`👶 Đầu thai — lá số mới ${chart.day}/${chart.month}/${chart.year} (Âm phủ cấp, không phải ngày sinh thật của bạn). Dụng thần mới: ${state.player.yong?.primary || '?'}.`);
  }
  function chooseChart(charts) {
    if (charts.length <= 1) { applyIncarnation(charts[0]); return; }
    const box = document.createElement('div'); box.className = 'hq-life';
    box.innerHTML = '<p class="hq-sub">Âm phủ cho chọn một lá số để đầu thai:</p><div class="hq-yc-grid" data-c></div>';
    charts.forEach((c) => { let y = '?'; try { y = chartOf(c).yong.primary; } catch (e) { /* bỏ */ } const b = document.createElement('button'); b.type = 'button'; b.className = 'hq-btn hq-row'; b.textContent = `${c.day}/${c.month}/${c.year} giờ ${c.hour} · Dụng thần ${y}`; b.onclick = () => { panel.close(); applyIncarnation(c); }; box.querySelector('[data-c]').append(b); });
    panel.open({ title: '📜 Chọn lá số kiếp sau', body: box });
  }
  function startDeath(cause) {
    if (L.afterlife || L.dead) return;
    L.dead = true; if (player.flying) setFlying(false); VE.ride(L, null);
    const lifeXp = (state.xp || 0) - (state.lifeXpStart || 0), score = LH.weigh(L, lifeXp);
    const box = document.createElement('div'); box.className = 'hq-life';
    const p1 = LH.pathFor(score), p2 = LH.pathFor(score, true);
    const meritLabel = FEATURES.divination ? 'Âm Đức' : 'Điểm Thiện Hành';
    box.innerHTML = `<p class="hq-warn">💀 ${esc(state.player?.name || 'Bạn')} đã ${esc(cause)}.</p><p class="hq-sub">Qua cầu Nại Hà, tới Thập Điện Diêm Vương cân nghiệp: ${meritLabel} × 3 + ${TEXT.point} kiếp này / 200 − Nghiệp × 4 = <b>${score}</b> → <b>${esc(p1.name)}</b> (${esc(p1.text)}).</p>
      <p class="hq-note">Canh Mạnh Bà: uống thì quên 70% tay nghề; từ chối thì giữ ký ức nhưng tụt xuống ${esc(p2.name)}. Tiền mang theo mất một nửa; nhà và Tiền Trang là di sản (trừ 20% tang phí); ${TEXT.point} tích lũy và cảnh giới giữ nguyên.</p>
      <div class="hq-actions"><button class="hq-btn hq-primary" data-s="0">🍵 Uống canh Mạnh Bà</button><button class="hq-btn" data-s="1">✋ Từ chối</button></div>`;
    box.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => {
      const r = LH.judge(state, L, { lifeXp, refuseSoup: b.dataset.s === '1', name: state.player?.name, cause, realmName: RL.realmOf(state, levelInfo(state).raw).name, gender: state.player?.look === 'hero_f' ? 'nữ' : 'nam' });
      L.dead = false; panel.close(); save();
      toast(`⚖ Cân nghiệp ${r.score} điểm → ${r.path.name}. Mất ${COIN.fmt(r.lost.wallet)} mang theo, ${r.lost.phuc} ${TEXT.point}${r.lost.funeral ? `, tang phí ${COIN.fmt(r.lost.funeral)}` : ''}.`);
      if (r.interlude) startInterlude(r.path, r.charts); else chooseChart(r.charts);
    }; });
    panel.open({ title: '🌫 Âm phủ — cân nghiệp', body: box });
  }
  let pendingCharts = null;
  function startInterlude(path, charts) {
    pendingCharts = charts;
    if (path.id === 'diangu') { LAW.lawState(state).sentence = { kind: 'mine', quota: 40, mined: 0, label: 'Thập Điện — đào 40 viên nghiệp thạch để qua cầu đầu thai' }; save(); toPrison('Xuống Thập Điện trả nghiệp'); }
    toast(path.id === 'sucsinh' ? '🐾 Kiếp linh thú (tối đa 20 phút) — đi lại giúp đời, mỗi 150 m rút ngắn 1 phút.' : path.id === 'ngaquy' ? '👻 Kiếp quỷ đói (tối đa 25 phút) — chờ người sống cúng cô hồn ở Lư Hương để siêu thoát sớm.' : '⛏ Trả nghiệp ở Thập Điện (tối đa 20 phút) — mỗi viên nghiệp thạch rút ngắn thời gian.');
    rootEl().classList.toggle('hq-ghost', path.id === 'ngaquy');
  }
  function afterlifeTick(secs) {
    if (player.sitting) sitSecs += secs;
    latchSitSeconds(state, sitSecs, S.todayStr());
    if (!player.sitting) sitSecs = 0;
    const A = L.afterlife;
    if (A) {
      if (A.path === 'sucsinh') { const w = tileToWorld(player.x, player.y); if (lastBeastPos) beastWalk += Math.hypot(w.x - lastBeastPos.x, w.z - lastBeastPos.z); lastBeastPos = w; if (beastWalk >= 150) { beastWalk = 0; LH.shorten(L, 1); } }
      if (A.path === 'diangu' && !LAW.serving(state)) LH.shorten(L, 999);
      if (LH.interludeDone(L)) { rootEl().classList.remove('hq-ghost'); if (LAW.lawState(state).sentence?.label?.startsWith('Thập Điện')) LAW.lawState(state).sentence = null; toast('🌸 Đã mãn kiếp ngắn — đầu thai Nhân đạo.'); chooseChart(pendingCharts || LH.fictionalCharts(`${Date.now()}`, 1)); pendingCharts = null; }
      return;
    }
    if (!LH.dying(L)) dyingWarnAt = 0;
    else if (!dyingWarnAt) { dyingWarnAt = Date.now(); /* v4: báo một lần mỗi lần rơi vào cảnh nguy (không lặp 45 giây) */ toast(L.full < 5 ? '⚠ Đói lả — Khí huyết sắp cạn! Tới quầy cơm gần nhất ăn ngay kẻo chết đói.' : '⚠ Bệnh nặng chưa chữa — Khí huyết sắp cạn! Tới Y Quán (gian sau Dược Phòng) ngay.'); buzz('heavy'); }
    rootEl().classList.toggle('hq-dying', LH.dying(L));
  }
  if (L.afterlife?.path === 'ngaquy') rootEl().classList.add('hq-ghost');
  netCung = (ev) => {
    if (ev.t === 'cung' && L.afterlife?.path === 'ngaquy') { LH.shorten(L, 5); toast(`🕯 ${ev.name || 'Một người'} cúng cô hồn cho bạn — siêu thoát sớm 5 phút.`); }
    if (ev.t === 'cung_ok') { const meritLabel = FEATURES.divination ? 'Âm Đức' : 'Điểm Thiện Hành'; AD.adState(L).score += 3; state.phucKhi = (state.phucKhi || 0) + 2; state.xp = (state.xp || 0) + 2; toast(`🕯 Cúng cô hồn — ${meritLabel} +3, ${TEXT.point} +2.`); save(); updateHud(); }
  };

  // NPC cùng hành nói bóng gió về nhiệm vụ mệnh hôm nay của bạn (chỉ khi chưa làm), hoặc gợi mở Hành Trình
  setHint((n) => {
    const wx = state.player?.yong?.primary;
    if (wx && n.wx === wx && FQ.fateState(L).done !== S.todayStr()) {
      const q = FQ.questFor(S.todayStr(), wx, fatePid);
      if (q) return FQ.hint(q);
    }
    return sagaWorld?.worldHintForNpc(n, sagaEvalCtx) || null;
  });
  function updateVitals() {
    { const g = VE.garage(L), rb = $('hq-ride'); rb.hidden = !g.own.some((id) => VE.VEHICLES[id].ground); rb.classList.toggle('on', !!g.ride); player.ride = g.ride; }
    vitEl.querySelector('.hq-vit-van').textContent = `💰 ${COIN.short(L.xu)}`;
    { const A = AD.adState(L), t = AD.tier(L), meritLabel = FEATURES.divination ? 'Âm Đức' : 'Điểm Thiện Hành'; vitEl.title = `Sinh tồn · Tiền · ${meritLabel} ${A.score}${t ? ` · ${AD.TIERS[t].name}` : A.paused ? ' · vận khí tạm ngừng' : ''}`; vitEl.dataset.ad = t; }
    for (const k of ['full', 'wake', 'hp']) { const i = vitEl.querySelector(`.${k}`); i.firstChild.style.width = `${L[k]}%`; i.classList.toggle('low', L[k] < 20); }
  }
  // chỗ đang nghỉ (để bù giờ offline): giường liêu xá đã trả tiền khi đứng trong liêu xá, nhà riêng khi chọn «Nghỉ tại đây»
  function restKind() {
    const H = I.homeState(state);
    if (H.spawn === 'home' && H.own) return E.isPhuH(H.own.h) ? 'villa' : 'house';
    const w = tileToWorld(player.x, player.y);
    if (L.bed && L.bed.until > Date.now() && Math.hypot(w.x - LP.DORM.x, w.z - LP.DORM.z) < 14) return L.bed.kind;
    return 'street';
  }
  let lifeAcc = 0, carry = null, lifeDay = '', drownWarned = false;
  // bệnh tật (P3): hành yếu = Dụng thần; phẩm phục đúng hành Dụng thần giảm 30% nguy cơ; ăn đủ 3 bữa +10 miễn dịch
  function illCtx() {
    const yong = state.player?.yong?.primary || null, it = C.ITEM[C.wardrobe(state).equipped.robe];
    const robeMatch = !it || !!it.free || (!!it.set && C.SETS.find((x) => x.id === it.set)?.wx === yong);
    return { weakWx: yong, robeMatch, mealsToday: L.meals?.day === new Date().toDateString() ? L.meals.n : 0, luck: Math.min(0.6, VE.luckToday(L) + RL.phapEff(state, 'kimcuong')) }; // Kim Cương Thân: kháng bệnh (P20)
  }
  const illToast = (c, how) => c && toast(`🤒 Mắc ${ILL.ILLS[c.id].name}${c.sev ? ' nặng' : ''}${how ? ` (${how})` : ''} — đi chậm, làm việc kém, đói mệt nhanh gấp đôi. Chữa ở Dược Phòng (bệnh nhẹ) hoặc Y Quán.`);
  function lifeStart() {
    const rep = LIFE.catchUp(L, Date.now(), { lodging: L.restAt || 'street' });
    if (rep.hours >= 1) {
      const h = Math.round(rep.hours);
      toast(rep.lodging === 'street' ? `Bạn vắng ${h} giờ, ngủ bờ ngủ bụi${rep.robbed ? ` — bị móc túi mất ${COIN.fmt(rep.robbedXu)}` : ''}.` : `Bạn vắng ${h} giờ — đã ngủ ở ${LIFE.LODGING[rep.lodging].name}.`);
    }
    if (rep.slept >= 4 && rep.lodging !== 'street') AD.tickDay(L, { slept: true }); // ngủ đúng chỗ (điều kiện ngày điều độ)
    if (rep.hours >= 4 && rep.lodging === 'villa') { // thức dậy cát tường (biệt thự / biệt phủ, P4)
      const own = I.homeState(state).own, lst = own && E.listing(own.h);
      if (lst) { const sc = homeScore(lst, own.items)?.score ?? 50, end = new Date(); end.setHours(23, 59, 59, 999); const b = VE.wakeBlessing(L, sc, end.getTime()); toast(`🌅 Thức dậy cát tường — may mắn +${Math.round(b.luck * 100)}% cả ngày, Khí huyết +10 (phong thủy ${sc} điểm).`); }
    }
    if (rep.hours >= 1) illToast(ILL.nightIll(L, rep.lodging, LIFE.LODGING[rep.lodging]?.ill || 0, illCtx()), rep.lodging === 'street' ? 'ngủ bờ bụi' : 'giường chung ẩm lạnh');
    if (state.coinGift && !state.coinGift.shown) { state.coinGift.shown = true; toast(`💰 Tiền tệ mới: vàng · bạc · đồng · hào · xu. ${TEXT.point} thôi là tiền mua sắm — lộc đổi chế độ +${COIN.fmt(state.coinGift.xu)}.`); }
    lifeTax(); save(); updateVitals();
  }
  // ÂM ĐỨC (P17): vào ngày → chốt ngày cũ, gieo quẻ vận khí đầu ngày theo lá số
  function adEnterDay(today) {
    let que = null;
    try { const src = chartSource(state); if (src) { const D = dailyGuidance(chartOf(src)); que = { score: D.score, label: D.score >= 70 ? 'Ngày thuận' : D.score >= 50 ? 'Ngày bình' : 'Ngày nên thủ' }; } } catch (e) { /* chưa lập lá số */ }
    if (L.ill && !L.ill.cureAt && Date.now() - L.ill.at > 86400000 && AD.adState(L).day?.date !== today) AD.penalize(L, 'neglect'); // bỏ mặc bệnh quá 24 giờ
    const r = AD.enterDay(L, today, que);
    if (!r.newDay) return;
    hhDay(today);
    const A = AD.adState(L), t = AD.tier(L), meritLabel = FEATURES.divination ? 'Âm Đức' : 'Điểm Thiện Hành';
    if (r.closed?.[0] === true) toast(`☯ Hôm qua sinh hoạt điều độ — ${meritLabel} +1 (${A.score}) · chuỗi ${A.streak} ngày${t ? ` · ${AD.TIERS[t].name}` : ''}.`);
    else if (A.paused) toast('☯ Hôm qua chưa điều độ (chơi ≥ 20 phút, ăn ≥ 2 bữa, ngủ đúng chỗ) — vận khí tạm ngừng, cần 2 ngày điều độ liền để bật lại.');
    if (que && FEATURES.divination) setTimeout(() => toast(`🎴 Quẻ vận khí hôm nay: ${que.label} (${que.score} điểm) — xem Bảng Lịch để biết giờ tốt.`), 2200);
  }
  function lifeTax() {
    const today = S.todayStr(); if (today === lifeDay) return; lifeDay = today;
    digestStart(6000, '🌅 Ngày mới');
    adEnterDay(today);
    const t = LIFE.dailyTax(L, LIFE.wealthDong(L), today);
    if (t.due) toast(t.paid ? `🏛 Thuế thân hôm nay: ${t.due} đồng.` : `🏛 Không đủ tiền nộp thuế thân (${t.due} đồng) — ghi nợ.`);
    { // bảo trì xe + nhà (P4) — nhà mua bằng Phúc Khí / Ngọc miễn 30 ngày đầu
      const own = I.homeState(state).own, lst = own ? E.listing(own.h) : null;
      if (own && !own.at) own.at = Date.now();
      const house = lst ? { tier: lst.tier, free: !!(own.paid?.phuc || own.paid?.ngoc) && Date.now() - own.at < 30 * 86400000 } : null;
      const u = VE.dailyUpkeep(L, today, { pay: (a) => LIFE.pay(L, a), addDebt: (a) => ILL.addDebt(L, a), house });
      if (u.total) toast(`🧾 Bảo trì hôm nay: ${u.total} đồng${u.house ? ` (nhà ${u.house})` : ''}.`);
      for (const z of u.seized) toast(`🐴 Nợ bảo trì 3 ngày — Dịch Trạm giữ ${VE.VEHICLES[z.id].name}, bán nửa giá trừ nợ.`), ILL.repay(L, z.refund, () => true);
    }
    const dd = ILL.dailyDebt(L, today);
    if (dd.interest) toast(`📜 Nợ ${L.debt} đồng · lãi hôm nay ${dd.interest} đồng (2%/ngày, trần 3 lần gốc).`);
    if (dd.court && !LAW.serving(state)) { // Điều 12: nợ > 1 lượng quá 7 ngày → khổ sai trừ nợ
      const srv = LAW.debtSentence(state, L.debt, ILL.ORE_DONG); save();
      toast(`⚖ Nha Môn xử nợ quá hạn: ${srv.label}.`); setTimeout(() => toPrison('Áp giải xuống Khoáng Sơn trừ nợ'), 1200);
    }
  }
  function lifeStep(dt) {
    rememberPos();
    lifeAcc += dt; if (lifeAcc < 1) return;
    const secs = lifeAcc; lifeAcc = 0;
    const moving = player.moving && !player.sitting;
    const activity = player.swim ? 'swim' : carry ? 'carry' : moving && moveIn.sprint ? 'run' : moving ? 'walk' : 'idle';
    if (carry && moving && moveIn.sprint) carry.run += secs;
    if (carry && player.flying) { carry = null; toast('Nước đổ hết khi ngự kiếm — gánh lại nhé.'); }
    const hour = new Date().getHours();
    if (moving || player.sitting) AD.tickDay(L, { minutes: secs / 60 }); // phút chơi thật (đứng treo máy không tính)
    if (VE.garage(L).ride && (player.swim || player.boat || player.flying || tileToWorld(player.x, player.y).x > ROOM_X0 - 40)) { VE.ride(L, null); player.ride = null; updateVitals(); } // xuống ngựa khi bơi / lên thuyền / vào nhà
    const rm = VE.rideMods(L);
    const r = LIFE.tick(L, secs, { activity, hour, drain: (moving && !player.flying ? rm.drain : 1) * (1 - RL.phapEff(state, 'tichcoc')) }); // Tích Cốc (P20)
    if (player.swim && (player.stamina ?? 100) <= 0.5) { L.hp = Math.max(0, L.hp - MV.DROWN_HP * secs); if (!drownWarned) { drownWarned = true; toast('🌊 Kiệt sức giữa dòng — đang đuối nước! Khí huyết tụt nhanh, bơi vào bờ ngay.'); } } else drownWarned = false; // đuối nước (P14)
    if (player.flying) { // ngự kiếm cơ bản hao Tỉnh 6 / phút; phi kiếm thượng phẩm / linh hạc thì không
      if (!rm.flyFree && !VE.hacFlying(L)) L.wake = Math.max(0, L.wake - VE.FLY_WAKE_PER_MIN * secs / 60);
      if (!unlocked(state, 'fly') && !rm.flyFree && !VE.hacFlying(L)) { setFlying(false); toast('🕊️ Linh hạc mỏi cánh — đáp xuống nghỉ 3 phút.'); }
    }
    const ir = ILL.tickIll(L, secs, { ...illCtx(), hour, swimming: !!player.swim });
    if (ir.caught) illToast(ir.caught, ir.caught.id === 'suynhuoc' ? 'đói mệt kéo dài' : player.swim ? 'bơi đêm' : 'khí huyết suy');
    if (ir.worse) toast('🤒 Phong hàn chuyển nặng — phải sang Y Quán.');
    if (ir.healed) toast(`💚 Đã khỏi ${ILL.ILLS[ir.healed.id].name}.`);
    if (hour >= 1 && hour < 5 && moving) illToast(ILL.markNightAwake(L, S.todayStr()), 'thức trắng hai đêm liền');
    L.last = Date.now(); L.restAt = restKind();
    if (r.fainted && !AD.adState(L).saveReady && LH.causeOf(L).kind === 'death') { startDeath(LH.causeOf(L).cause); }
    else if (r.fainted && AD.trySave(L)) { const meritLabel = FEATURES.divination ? 'Âm Đức' : 'Điểm Thiện Hành'; toast(`☯ Phúc Trạch Vô Cương — ${meritLabel} che chở, bạn tỉnh lại (Khí huyết 1), không mất tiền thuốc. ${meritLabel} về 0.`); }
    else if (r.fainted) {
      const f = LIFE.faint(L); carry = null;
      if (player.flying) setFlying(false);
      toast(`😵 Bạn ngất đi vì kiệt sức. Được khiêng về Y Quán cấp cứu — viện phí ${f.fee} đồng${f.owed ? ` (thiếu ${f.owed} đồng, ghi nợ)` : ''}.`);
      const t = START; player.x = t.x; player.y = t.y; player.path = []; target = null; if (player.phys) { const w = tileToWorld(t.x, t.y); player.phys.y3 = terrainY3(w.x, w.z); player.y3 = player.phys.y3; } net.teleport(t.x, t.y);
    }
    if (Math.floor(Date.now() / 1000) % 15 === 0) save();
    lifeTax(); updateVitals(); fateTick(); afterlifeTick(secs);
  }
  const lifeMods = () => LIFE.mods(L);
  // VIỆC LÀM (P2 — work.js): bảng Chiêu công trong tiệm, ca làm, mini-game, phu áp hàng, mỏ dân sự. Máy chủ chấm lương.
  work = createWork({
    onShift: () => api.tut?.('shift'),
    onGuildSync: (snap) => { syncGuildSnapshot(state, snap, S.todayStr()); refreshSaga(); },
    onMineOre: () => { const sg = sagaState(state, S.todayStr()); setSagaFlag(state, 'mineCount', (Number(sg.flags.mineCount) || 0) + 1, S.todayStr()); refreshSaga(); },
    api, net, L, player, tileToWorld, toast, buzz, panel, save, updateVitals, anchor: vitEl,
    root: () => $('hq-canvas')?.closest('.hq-root') || document.body,
    place: (p, label) => placeAt(p || tileToWorld(START.x, START.y), label, 'Bánh xe goòng lạch cạch trên ray…'),
  });
  // THUYỀN (boat-ui.js / boats.js): bến thuê ven hào, kênh, sông, hồ; lái tự do, dòng chảy, gió, tĩnh không cầu
  registerDocks();
  boat = createBoatControl({
    state,
    onBoardTrip: () => { const sg = sagaState(state, S.todayStr()); setSagaFlag(state, 'boatTrips', (Number(sg.flags.boatTrips) || 0) + 1, S.todayStr()); save(); refreshSaga(); },
    player, L, toast, panel, save, updateVitals, keys, stick, get moveIn() { return moveIn; }, // moveIn khai báo phía dưới
    where: () => tileToWorld(player.x, player.y),
    place: (x, z, quiet) => { const t = worldToTile(x, z); player.x = t.x; player.y = t.y; if (!quiet) { player.path = []; target = null; if (player.phys) { player.phys.y3 = terrainY3(x, z); player.y3 = player.phys.y3; } net.teleport(t.x, t.y); } },
  });
  function lifeSpot(st) {
    const d = st.data;
    if (d.id === 'well') {
      if (carry) { toast('Đang gánh nước rồi — mang về quầy cơm.'); return; }
      if (player.flying) return;
      carry = { at: performance.now(), run: 0 }; buzz('light');
      toast('🪣 Đã múc đầy hai thùng. Gánh về Quầy cơm Sơn Môn — đi đều chân, chạy là sánh nước.');
      return;
    }
    if (d.id === 'stall' && carry) {
      const secs = (performance.now() - carry.at) / 1000;
      const perf = J.waterPerf(LP.WATER_DIST, secs, carry.run, BASE_SPEED * 1.6);
      const job = J.JOBS.ganhnuoc;
      const bnEff = RL.phapEff(state, 'bachnghe');
      const oddBonus = state.saga?.perks?.guild_shift_bonus && (state.saga?.guild?.shifts || 0) >= 1 ? 1.1 : 1;
      const res = J.settle(job, perf, { yong: state.player?.yong, workMod: LIFE.mods(L).work, life: L, bachnghe: bnEff });
      carry = null;
      L.wake = Math.max(0, L.wake - res.wake);
      if (res.mishap === 'nga') { L.hp = Math.max(0, L.hp - 6); toast('💥 Trượt chân ngã, nước đổ hết, trầy cả gối (Khí huyết −6).'); }
      else if (res.mishap === 'hong') toast('🪣 Thùng nứt rò, nước về tới nơi chỉ còn đáy — không được công.');
      else if (res.mishap === 'phat') toast('Chủ quầy chê nước đục, không trả công chuyến này.');
      else {
        const sg = sagaState(state, S.todayStr());
        setSagaFlag(state, 'waterCarries', (Number(sg.flags.waterCarries) || 0) + 1, S.todayStr());
        const got = LIFE.earn(L, res.pay * oddBonus);
        toast(`💧 Giao nước · ${got ? `+${COIN.fmt(got)}` : 'không được công'} (hiệu suất ${Math.round(res.perf * 100)}% · ${J.REL[res.rel].name})`);
      }
      after(0); updateVitals(); buzz('light');
      return;
    }
    lifeUi().then((m) => {
      if (d.menu) panel.open({ title: `${d.menu === 'tuu' ? '🍲' : '🍚'} ${d.name}`, body: m.menuBody(api, L, d.menu, d.name, (f) => { toast(`${f.icon} ${f.name} · −${f.price} đồng`); if ((f.full || 0) >= 25) AD.tickDay(L, { meal: true }); save(); updateVitals(); }) });
      else if (d.id === 'dorm') panel.open({ title: '🛏 Liêu xá Sơn Môn', body: m.dormBody(api, L, (h, kind) => {
        panel.close();
        m.sleepOverlay($('hq-canvas')?.closest('.hq-root') || document.body, h, () => { LIFE.sleep(L, h, kind); L.wake = Math.min(100, L.wake + LIFE.LODGING[kind].wake * h * RL.phapEff(state, 'anthan')); if (h >= 4) AD.tickDay(L, { slept: true }); save(); updateVitals(); toast(`Ngủ ${h} canh giờ · Tỉnh ${Math.round(L.wake)}.`); });
      }) });
    });
  }

  // --- di chuyển tự do (motion.js): toạ độ mét cho lõi vật lý, đổi lại ô sau mỗi bước
  const moveIn = { sprint: false, jump: false, hold: false };
  let climbNagAt = 0; const nagSeen = {};
  function freeStep(dxW, dzW, mag, dt) {
    const w = tileToWorld(player.x, player.y);
    const P = player.phys || (player.phys = { x: w.x, z: w.z });
    if (P.y3 == null) P.y3 = terrainY3(w.x, w.z); // §5.6: khởi tạo theo probe terrain — SPAWN dưới đảo chủ không nhảy lên 460 (motion.js:64 init 2D)
    P.x = w.x; P.z = w.z;
    const canClimb = vipActive(state);
    const lm = lifeMods(); P.staminaCap = lm.staminaCap;
    const ww0 = MV.waterWalkOf({ level: levelInfo(state).level, yong: state.player?.yong, owned: C.wardrobe(state).owned, everPerk: !!L.fate?.everPerk }); // đạp nước (P14)
    const ww = ww0 && ww0.stamina ? { ...ww0, stamina: ww0.stamina * (1 - RL.phapEff(state, 'thuythuong')) } : ww0; // pháp môn Thủy Thượng Phiêu (P20)
    // (fx-juice) đáp đất: lấy vy TRƯỚC bước motion — motion.js:171 zero vy ngay khi chạm đất,
    // đây là chỗ còn thấy vận tốc rơi (thay vì sửa motion.js ngoài danh mục file được phép)
    const preAir = !!P.air, preVy = P.vy || 0;
    const r = MO.moveFree(P, { dx: dxW, dz: dzW, mag, sprint: moveIn.sprint && lm.sprint, jump: moveIn.jump, hold: moveIn.hold, canClimb, ww }, dt, BASE_SPEED * 1.6 * (I.activeBuff(state, 'speed') ? 1.6 : 1) * lm.speed * (carry ? 0.8 : 1) * (player.flying ? VE.rideMods(L).flyMul : VE.rideMods(L).speed));
    if (preAir && !P.air && preVy < -4) FXJ.land(P.x, P.y3, P.z, preVy, { heavy: false }); // [impact] bụi / rung camera / thump / rung máy theo chất nền × cấp (T0 không rung máy)
    impactObserve(P, { dx: dxW, dz: dzW, mag, preAir, preVy }, dt); // [impact] quan sát viên: trượt dốc · đâm · trần · vào nước · bật nhảy · rơi
    moveIn.jump = false;
    if (moveIn.sprint && (dxW || dzW)) P.stamina = Math.min(P.staminaCap ?? 100, P.stamina + 14 * dt * RL.phapEff(state, 'khinhcong')); // Khinh Công: chạy đỡ hao (P20)
    const t = worldToTile(P.x, P.z); player.x = t.x; player.y = t.y;
    player.alt = P.alt; player.air = P.air; player.swim = P.swim; player.wade = P.wade; player.y3 = P.y3; player.waterY = P.waterY; player.climb = !!P.climb; player.gliding = P.gliding; player.stamina = P.stamina; player.waterWalk = P.waterWalk ? ww : null;
    if (P.wwLost && !wwLostSeen) { wwLostSeen = true; toast('💦 Kiệt sức — mất phép đạp nước, rơi xuống nước. Lên bờ nghỉ cho hồi sức.'); } else if (!P.wwLost) wwLostSeen = false;
    if (P.splash) { player.splash = (player.splash || 0) + P.splash; P.splash = 0; }
    // v4: mỗi lời nhắc chỉ một lần mỗi phiên (trước đây lặp 8 / 20 giây)
    if (r.blockedMsg === 'bank' && !nagSeen.bank) { nagSeen.bank = 1; toast('Bờ kè cao quá — hồi sức rồi đu lên, hoặc bơi tới bậc bến đá.'); }
    if (r.blockedMsg === 'climb' && !canClimb && !nagSeen.climb) { nagSeen.climb = 1; toast('👑 Leo trèo, đu bám công trình dành cho bậc Chân Nhân.'); }
    updateStamina();
    return r;
  }
  const staminaEl = (() => { const d = document.createElement('div'); d.className = 'hq-stamina'; d.innerHTML = '<i></i>'; d.hidden = true; ($('hq-canvas')?.parentElement || document.body).appendChild(d); return d; })();
  function updateStamina() { const v = player.stamina ?? 100; staminaEl.hidden = v >= 99.5; staminaEl.firstChild.style.width = `${v}%`; }
  // nút nhảy cho màn cảm ứng (cạnh nút ngự kiếm)
  { const fly = $('hq-fly'); if (fly) { const b = document.createElement('button'); b.type = 'button'; b.className = fly.className.replace(/on/, ''); b.id = 'hq-jump'; b.textContent = '⤒'; b.title = 'Nhảy · giữ để lượn'; b.addEventListener('pointerdown', (e) => { e.preventDefault(); moveIn.jump = true; moveIn.hold = true; }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { moveIn.hold = false; }); fly.after(b); const x = document.createElement('button'); x.type = 'button'; x.className = b.className; x.id = 'hq-strike'; x.textContent = '⚒'; x.title = 'Phá công trình ngoài thành (X) — phạm luật'; x.addEventListener('pointerdown', (e) => { e.preventDefault(); attack(); }); b.after(x); } }

  let freeDone = false, wwLostSeen = false;
  const flight = FL.newFlight(); // máy trạng thái bay 5 bước (P15)
  const mountRarity = () => C.ITEM[C.wardrobe(state).equipped.mount]?.rarity || 1;
  function step(dt) {
    lawStep(dt);
    lifeStep(dt);
    work?.step(dt);
    freeDone = false;
    stepMove(dt);
    const wNow = tileToWorld(player.x, player.y), inSky = inHeaven(wNow.x, wNow.z);
    if (!player.sitting && !player.flying && !freeDone && (wNow.x <= ROOM_X0 - 40 || inSky)) freeStep(0, 0, 0, dt); // trọng lực, nổi trên nước, tuột khỏi vách — cả vùng trời Cửu Trọng Thiên (TIEN-PHU-MANIFEST §4)
    if (inSky && !player.flying && player.phys?.y3 != null && player.phys.y3 < -25) { const a = heavenLayout().arrive; player.phys.y3 = null; placeAt({ x: a.x, z: a.z }, '☁ Mây đỡ lấy bạn', 'Rơi khỏi đảo trời — tiên hạc đưa về Nam Thiên Môn.'); }
  }
  const TILE_STEP = 0.125; // 0,2 m trong hệ ô 1,6 m — chống xuyên vách mỏng 0,2 m khi đi phím trong phòng hoặc chạm-để-đi
  const TILE_DIAG = [[Math.SQRT1_2, Math.SQRT1_2], [Math.SQRT1_2, -Math.SQRT1_2], [-Math.SQRT1_2, Math.SQRT1_2], [-Math.SQRT1_2, -Math.SQRT1_2]];
  function clampFlyTile(tx, ty, fromWorld) {
    const nw = tileToWorld(tx, ty);
    if (inHeaven(fromWorld.x, fromWorld.z)) {
      const lim = HEAVEN.half - 5;
      const cx = Math.max(HEAVEN.cx - lim, Math.min(HEAVEN.cx + lim, nw.x));
      const cz = Math.max(HEAVEN.cz - lim, Math.min(HEAVEN.cz + lim, nw.z));
      return worldToTile(cx, cz);
    }
    const r = Math.hypot(nw.x, nw.z), lim = EDGE + 15;
    if (r > lim) return worldToTile((nw.x / r) * lim, (nw.z / r) * lim);
    return { x: tx, y: ty };
  }
  function sweepTileMove(dx, dy, slide = true) {
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-8) return { moved: false, blocked: false };
    const n = Math.max(1, Math.ceil(dist / TILE_STEP));
    const sx = dx / n, sy = dy / n, sLen = Math.hypot(sx, sy);
    let moved = false, blocked = false;
    for (let i = 0; i < n; i++) {
      const nx = player.x + sx, ny = player.y + sy;
      if (!blockedAt(nx, ny, player)) {
        player.x = nx; player.y = ny; moved = true; continue;
      }
      let slid = false;
      if (slide) {
        if (Math.abs(sx) > 1e-8 && Math.abs(sy) > 1e-8) {
          if (!blockedAt(nx, player.y, player)) { player.x = nx; slid = true; }
          else if (!blockedAt(player.x, ny, player)) { player.y = ny; slid = true; }
        }
        if (!slid) {
          const passable = [];
          for (const [tx, ty] of TILE_DIAG) {
            const dot = sx * tx + sy * ty;
            if (dot <= sLen * 0.15) continue;
            const p1 = Math.max(dot, 0.14), p2 = (0.5 * Math.SQRT2) / 1.6;
            if (!blockedAt(player.x + tx * p1, player.y + ty * p1, player) || !blockedAt(player.x + tx * p2, player.y + ty * p2, player)) passable.push([tx, ty, dot]);
          }
          if (passable.length === 1) {
            const [tx, ty, dot] = passable[0];
            if (!blockedAt(player.x + tx * dot, player.y + ty * dot, player)) { player.x += tx * dot; player.y += ty * dot; slid = true; }
            else if (!blockedAt(player.x, player.y + ty * dot, player)) { player.y += ty * dot; slid = true; }
            else if (!blockedAt(player.x + tx * dot, player.y, player)) { player.x += tx * dot; slid = true; }
          }
        }
      }
      if (slid) { moved = true; continue; }
      blocked = true;
      break;
    }
    return { moved, blocked };
  }
  function stepMove(dt) {
    if (careerLocked) { player.moving = false; return; }
    if (player.sitting) {
      if (!panel.isOpen && !career?.isOpen && Math.hypot(stick.x, stick.y) > 0.25) standUp();
      else { player.moving = false; return; }
    }
    if (boat?.step(dt)) { freeDone = true; return; } // đang lái thuyền
    const wMv = tileToWorld(player.x, player.y), inRooms = wMv.x > ROOM_X0 - 40 && !inHeaven(wMv.x, wMv.z); // phòng nội thất: đi như cũ; vùng trời: vật lý thật
    if (player.flying) {
      // bay: nhanh gấp 4, vượt mọi vật cản; trần 420 m trên nền dưới chân — KHÔNG nâng toàn map (§6.4).
      // §5.5: đồng bộ y3 theo cao độ thế giới THẬT bằng tích phân biến thiên alt (không đặt thẳng
      // groundY+alt: qua khe trời giữa hai đảo groundY tụt về terrain làm mất độ cao, tắt bay giữa
      // trời sẽ đáp nhầm xuống đất thay vì nền đảo kế tiếp — checklist (iv)).
      const dA = ((altCtl.up ? 1 : 0) - (altCtl.down ? 1 : 0)) * 26 * dt;
      const w = tileToWorld(player.x, player.y);
      const P = player.phys || (player.phys = { x: w.x, z: w.z });
      if (P.y3 == null) P.y3 = terrainY3(w.x, w.z);
      P.y3 += dA;
      const floor = renderer?.groundY ? renderer.groundY(w.x, w.z, P.y3) : MO.groundHeight(w.x, w.z, P.y3);
      if (P.y3 < floor + 3) P.y3 = floor + 3;
      // trần chỉ NÂNG CHỨC, không hạ giữa chừng: cất cánh từ đảo (nền 460) → trần 880 suốt chuyến
      if (!P.flyCap || floor + 420 > P.flyCap) P.flyCap = floor + 420;
      if (P.y3 > P.flyCap) P.y3 = P.flyCap;
      player.alt = Math.min(420, Math.max(3, P.y3 - floor)); // alt tương đối — nghĩa gói mv / render khác giữ nguyên
      player.y3 = P.y3;
    }
    let dx = 0, dy = 0, mag = 1;
    const SPEED = BASE_SPEED * (I.activeBuff(state, 'speed') ? 1.6 : 1); // Tốc Hành Tán (Dược Phòng)
    if (keys.has('u')) dy -= 1;
    if (keys.has('d')) dy += 1;
    if (keys.has('l')) dx -= 1;
    if (keys.has('r')) dx += 1;
    if (player.flying && MOB.gyro && gyroX && !stick.x) stick.x = gyroX * 0.9; // liệng bằng con quay
    const sm = Math.hypot(stick.x, stick.y);
    if (!dx && !dy && sm > 0.18) { dx = stick.x; dy = stick.y; mag = Math.min(1, sm * 1.15); }
    if (dx || dy) {
      // xoay theo hướng camera: «lên» luôn là đi ra xa camera
      const yaw = renderer?.yaw || 0;
      const rx = Math.cos(yaw) * dx + Math.sin(yaw) * dy, ry = -Math.sin(yaw) * dx + Math.cos(yaw) * dy;
      dx = rx; dy = ry;
      const n = Math.hypot(dx, dy);
      const vx = (dx / n) * SPEED * mag * dt, vy = (dy / n) * SPEED * mag * dt;
      if (player.flying) {
        const clamped = clampFlyTile(player.x + vx * 4, player.y + vy * 4, wMv);
        player.x = clamped.x; player.y = clamped.y;
      }
      else if (!inRooms) { const n2 = Math.hypot(dx, dy); freeStep(dx / n2, dy / n2, mag, dt); freeDone = true; }
      else { sweepTileMove(vx, vy, true); }
      player.face = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
      player.h = Math.atan2(dx, dy);
      player.moving = true;
      return;
    }
    if (player.path.length) {
      const p = player.path[0];
      const ddx = p.x - player.x, ddy = p.y - player.y;
      const dist = Math.hypot(ddx, ddy);
      const mv = BASE_SPEED * (I.activeBuff(state, 'speed') ? 1.6 : 1) * lifeMods().speed * (carry ? 0.8 : 1) * (player.flying ? VE.rideMods(L).flyMul * FL.speedMul(flight, mountRarity(), RL.flyExtra(state)) : VE.rideMods(L).speed) * dt; // đói / mệt / gánh nước: đi chậm
      if (player.flying) {
        const stepDist = Math.min(dist, mv);
        const nx = dist > 1e-8 ? player.x + (ddx / dist) * stepDist : p.x;
        const ny = dist > 1e-8 ? player.y + (ddy / dist) * stepDist : p.y;
        const clamped = clampFlyTile(nx, ny, wMv);
        player.x = clamped.x; player.y = clamped.y;
        if (dist <= mv) {
          player.path.shift();
          if (!player.path.length) {
            target = null;
            if (player.pending) { const id = player.pending; player.pending = null; player.face = 'up'; openStation(id); }
          }
        } else {
          player.h = Math.atan2(ddx, ddy);
          player.face = Math.abs(ddx) > Math.abs(ddy) ? (ddx < 0 ? 'left' : 'right') : (ddy < 0 ? 'up' : 'down');
        }
        player.moving = true;
        return;
      }
      const stepDist = Math.min(dist, mv);
      const sdx = dist > 1e-8 ? (ddx / dist) * stepDist : 0, sdy = dist > 1e-8 ? (ddy / dist) * stepDist : 0;
      const res = sweepTileMove(sdx, sdy, true);
      if (!res.blocked && (dist <= mv || Math.hypot(p.x - player.x, p.y - player.y) <= 0.05)) {
        player.replanned = false;
        player.path.shift();
        if (!player.path.length) {
          target = null;
          if (player.pending) { const id = player.pending; player.pending = null; player.face = 'up'; openStation(id); }
        }
      } else if (res.blocked && !res.moved) {
        if (!player.replanned && target) { player.replanned = true; player.path = findPath(player, target); if (!player.path.length) target = null; return; }
        player.path = []; target = null; player.moving = false; return;
      } else {
        if (!res.blocked) player.replanned = false;
        player.h = Math.atan2(ddx, ddy);
        player.face = Math.abs(ddx) > Math.abs(ddy) ? (ddx < 0 ? 'left' : 'right') : (ddy < 0 ? 'up' : 'down');
      }
      player.moving = true;
      return;
    }
    player.moving = false;
  }

  // -------------------------------------------------------------------------
  // Nút hành động (desktop: thẻ "E · …" giữa đáy; cảm ứng: nút tròn bên phải)
  // -------------------------------------------------------------------------
  const promptBtn = $('hq-prompt');
  let promptFor = null;
  let promptAction = null;
  function nearestPromptSeat() {
    if (player.sitting || player.flying || boat?.aboard()) return null;
    const wNow = tileToWorld(player.x, player.y);
    const wy = player.phys?.y3 ?? player.y3 ?? (renderer?.groundY ? renderer.groundY(wNow.x, wNow.z, heightAt(wNow.x, wNow.z) + 1) : 0);
    return SEAT.findNearestSeat(wNow.x, wy, wNow.z, { maxDist: 2.4, maxDy: 1.3 });
  }
  function updatePrompt(near) {
    if (panel.isOpen || career?.isOpen) {
      if (promptFor !== null) {
        promptFor = null;
        promptAction = null;
        promptBtn.hidden = true;
        promptBtn.classList.remove('hq-seat-full');
      }
      return;
    }
    if (player.sitting) {
      const key = coarse ? 'stand:m' : 'stand:d';
      if (key === promptFor) return;
      promptFor = key;
      promptAction = () => standUp();
      promptBtn.hidden = false;
      promptBtn.classList.remove('hq-seat-full');
      promptBtn.setAttribute('aria-disabled', 'false');
      promptBtn.innerHTML = coarse
        ? '<b aria-hidden="true">🧍</b><span>Đứng dậy</span>'
        : '<b aria-hidden="true">🧍</b><span>Đứng dậy (E / phím di chuyển)</span>';
      return;
    }
    if (near) {
      const key = `st:${near.id}`;
      if (key === promptFor) return;
      promptFor = key;
      promptAction = () => openStation(near.id);
      promptBtn.hidden = false;
      promptBtn.classList.remove('hq-seat-full');
      promptBtn.setAttribute('aria-disabled', 'false');
      const verb = near.kind === 'case' ? `Giải án cho ${todayNpc(near.slot).call}` : near.verb;
      promptBtn.innerHTML = `<b aria-hidden="true">${ICON[near.id] || '✦'}</b><kbd>E</kbd><span>${esc(verb)}</span>`;
      buzz('light');
      return;
    }
    const hit = nearestPromptSeat();
    if (hit) {
      const key = `seat:${hit.group.id}:${hit.freeCount}/${hit.capacity}:${hit.isFull ? 1 : 0}`;
      if (key === promptFor) return;
      promptFor = key;
      promptAction = () => sitAtGroup(hit.group.id);
      promptBtn.hidden = false;
      promptBtn.classList.toggle('hq-seat-full', !!hit.isFull);
      promptBtn.setAttribute('aria-disabled', hit.isFull ? 'true' : 'false');
      const txt = SEAT.formatSeatPrompt(hit).replace(/^🪑\s*/, '');
      promptBtn.innerHTML = hit.isFull
        ? `<b aria-hidden="true">🪑</b><span>${esc(txt)}</span>`
        : `<b aria-hidden="true">🪑</b><kbd>E</kbd><span>${esc(txt)}</span>`;
      if (!hit.isFull) buzz('light');
      return;
    }
    if (promptFor !== null) {
      promptFor = null;
      promptAction = null;
      promptBtn.hidden = true;
      promptBtn.classList.remove('hq-seat-full');
    }
  }
  promptBtn.onclick = () => { promptAction?.(); };

  // -------------------------------------------------------------------------
  // HÀNH TRÌNH LIÊN HOÀN (Vân Cốc Kỳ Ngộ — saga-core / saga-waypoint / saga-world / saga-ui)
  // -------------------------------------------------------------------------
  function getSagaEvalCtx(now = new Date()) {
    const w = tileToWorld(player.x, player.y);
    const y = player.phys?.y3 ?? player.y3 ?? (renderer?.groundY ? renderer.groundY(w.x, w.z, 1) : 0);
    const inH = inHeaven(w.x, w.z);
    const ctx = buildEvalContext({
      state,
      careerSummary: career?.getSummary?.() ?? null,
      playerWorld: { x: w.x, y: Number.isFinite(y) ? y : 0, z: w.z },
      curRoomKey: currentRoomKey(),
      activeStation2D: renderer?.mode === '2d' ? activeStation2D : null,
      inHeaven: inH,
      flying: !!player.flying,
      canFly: canPlayerFly(),
      waterWalking: !!player.waterWalk,
      aboardBoat: boat?.aboard?.() || null,
      is3D: renderer?.mode !== '2d',
      divinationEnabled: FEATURES.divination,
      online: net.status === 'online',
      now,
      fatePid,
    });
    ctx.playerYaw = renderer?.yaw || 0;
    ctx.servingLaw = !!LAW.serving(state);
    return ctx;
  }

  function refreshSaga(now = new Date()) {
    if (titles.evaluateAndNotify().length) updateHud();
    if (!sagaWorld && !sagaUi) return;
    activateQuestIfNeeded(state, career?.getSummary?.() ?? null, S.todayStr(now));
    const ctx = getSagaEvalCtx(now);
    sagaEvalCtx = ctx;
    const model = resolveActiveTrackerModel(ctx);
    const pw = ctx.playerWorld;
    sagaResolvedWp = model?.target
      ? resolveWaypoint(model.target, {
          playerX: pw.x,
          playerY: pw.y,
          playerZ: pw.z,
          curRoomKey: ctx.curRoomKey,
          inHeaven: ctx.inHeaven,
          canFly: ctx.canFly,
          servingSentence: ctx.servingLaw,
        })
      : null;
    sagaWorld?.syncSpots(ctx);
    sagaUi?.updateTracker(ctx, sagaResolvedWp);
  }

  function sagaNavigate(wp, rawTarget = null) {
    const block = fastTravelBlockReason();
    if (block) { toast(block); return false; }
    if (!wp) return false;
    if (wp.stepKind === 'law_lock') { toast(wp.label || 'Đang thụ án — chưa thể dẫn đường.'); return false; }
    panel.close();

    if (renderer?.mode === '2d') {
      const st2d = rawTarget?.station2D || wp.station2D || null;
      if (rawTarget?.flag2D) { setSagaFlag(state, rawTarget.flag2D, true, S.todayStr()); save(); }
      if (st2d && stationById(st2d)) { walkToStation(stationById(st2d)); return true; }
      const t2 = worldToTile(wp.x, wp.z);
      walkTo({ x: t2.x, y: t2.y });
      return true;
    }

    const me = meWorld();
    const meInHeaven = inHeaven(me.x, me.z);
    const sg = sagaState(state, S.todayStr());

    // M15 / Tiên Phủ ngoại vi: đáp thẳng vào sân Tiên Phủ hợp mệnh (cách phủ trung tâm 283 đúng 660m > 655m, bỏ qua Nam Thiên Môn)
    const rawInHeaven = rawTarget && Number.isFinite(rawTarget.x) && Number.isFinite(rawTarget.z) && inHeaven(rawTarget.x, rawTarget.z);
    const wantOuterTienPhu = wp.stepKind === 'portal_heaven_up' || rawTarget?.layer === 'heaven' || rawInHeaven || (wp.layer === 'heaven' && !meInHeaven);
    if (wantOuterTienPhu && (sg.activeQuestId === 'm15' || rawTarget?.estateH != null || rawInHeaven)) {
      const tpAnchor = resolveTienPhuAnchor(rawTarget?.estateH ?? state.player?.yong?.primary);
      if (tpAnchor?.anchor) {
        const distAnchor = Math.hypot(me.x - tpAnchor.anchor.x, me.z - tpAnchor.anchor.z);
        if (!meInHeaven || distAnchor > 180) {
          if (IOS) renderer?.trimCache?.();
          placeAt({ x: tpAnchor.anchor.x, z: tpAnchor.anchor.z }, `☁ ${tpAnchor.name}`, 'Cưỡi mây đáp thẳng trước sân Tiên Phủ…', tpAnchor.anchor.y ?? 0);
          return true;
        }
      }
    }

    if (wp.stepKind === 'portal_sky_up') {
      return rideTo(SKY_ARRIVE.x, SKY_ARRIVE.z, '☁ Vân Thang — Thiên Bàn Đảo', { free: true, sub: 'Mây dưới chân dần đặc lại, Nam Môn quận trời hiện ra…', targetY: SKY_ARRIVE.y });
    }
    if (wp.stepKind === 'portal_sky_down' || wp.stepKind === 'portal_heaven_down') {
      const sm = tileToWorld(START.x, START.y);
      placeAt(sm, '☁ Hạ giới — Sơn Môn', 'Cưỡi mây trở về Sơn Môn…');
      return true;
    }

    const d = Math.hypot(wp.x - me.x, wp.z - me.z);
    const sameLayer = (wp.layer === 'heaven') === meInHeaven;
    const t = worldToTile(wp.x, wp.z);
    const nearSt = nearestStation({ x: t.x, y: t.y }, 2.4, wp.y ?? playerWorldY());

    if (sameLayer && d < 260) {
      state.mapPin = { x: wp.x, z: wp.z, name: wp.label };
      save();
      walkTo({ x: t.x, y: t.y }, nearSt?.id || null);
      return true;
    }
    const isFree = wp.layer === 'sky' || wp.layer === 'heaven' || levelInfo(state).level < 5;
    const targetY = wp.layer === 'sky' ? (wp.y || SKY_ARRIVE.y) : (wp.y || null);
    return rideTo(wp.x, wp.z, wp.label || '🧭 Dẫn đường hành trình', { free: isFree, sub: 'Đang dẫn lối tới điểm hẹn…', targetY });
  }

  function handleSagaInteract(ev) {
    if (!ev || !sagaUi) return;
    const today = S.todayStr();
    if (ev.type === 'npc') {
      if (ev.npcId === 'van_coc') markSagaInspected(state, 'm01_vancoc_greet', 1, today);
      if (ev.npcId === 'van_coc_summit') setSagaFlag(state, 'at2d:m15_summit', true, today);
      save();
      refreshSaga();
      if (ev.personaId === 'diatang_su' && (state.incarnation?.n || 0) >= 1 && sagaState(state, today).activeQuestId !== ev.questId) {
        sagaUi.openJournal('threads');
        return;
      }
      const qId = ev.questId || sagaState(state, today).activeQuestId || 'm01';
      const mode = qId === 'm15' && ev.npcId === 'van_coc_summit'
        ? 'motto'
        : QUEST_BY_ID[qId]?.puzzle
          ? 'puzzle'
          : 'npc';
      sagaUi.openEncounterModal(qId, mode);
      if (ev.allowLlm && FEATURES.ai && ev.personaId && ev.personaId !== 'truclam_thiensu') {
        const enc = panelBody.querySelector('.hq-saga-encounter');
        if (enc) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'hq-saga-btn';
          btn.textContent = `💬 Đàm đạo cùng ${ev.spot?.name || 'tiên sinh'}`;
          btn.onclick = () => {
            import('./npc-chat-ui.js').then((m) => {
              if (typeof m.chatBody === 'function') {
                const npcSpec = {
                  id: ev.npcId || ev.personaId,
                  name: ev.spot?.name || 'Tiên sinh',
                  role: 'cao nhân',
                  persona: ev.personaId,
                };
                panel.open({
                  title: `💬 ${ev.spot?.name || 'Đàm đạo'}`,
                  body: m.chatBody(api, npcSpec, { place: ev.spot?.name || '' }),
                });
              }
            }).catch(() => {});
          };
          enc.querySelector('.hq-saga-actions')?.prepend(btn);
        }
      }
      return;
    }
    if (ev.type === 'master_extra') {
      save();
      refreshSaga();
      sagaUi.openEncounterModal(ev.questId || 'm01', ev.questId === 'm15' ? 'motto' : 'puzzle');
      return;
    }
    if (ev.type === 'meditate') {
      if (ev.active === false) {
        save();
        refreshSaga();
        return;
      }
      const spotId = ev.spot?.id;
      if (spotId && SEAT.getSeatGroup(spotId)) {
        sitAtGroup(spotId, { quiet: true }).then((ok) => {
          if (!ok) return;
          toast('🧘 Ngồi tĩnh tọa trên bồ đoàn — giữ yên để tích lũy giây tĩnh tâm.');
        });
        return;
      }
      FXJ.sitKick();
      buzz('light');
      toast('🧘 Ngồi tĩnh tọa bên hiên Tây Trà Thất — giữ yên để tích lũy giây tĩnh tâm.');
      return;
    }
    if (ev.type === 'villa_audit') {
      const box = document.createElement('div');
      box.className = 'hq-life';
      const presetList = Array.isArray(ev.presets) ? ev.presets : Object.values(ev.presets || {});
      const minScore = Number(ev.minScore) || SAGA_VILLA_MIN_SCORE || 75;
      let curId = presetList[0]?.id || 'chuan_minh_duong';
      const renderAudit = () => {
        const res = ev.evaluate(curId);
        const notesHtml = Array.isArray(res.notes) && res.notes.length
          ? `<ul class="hq-plain">${res.notes.slice(0, 5).map((n) => `<li>${n.v > 0 ? '✓' : '⚠'} ${esc(n.text || '')} (${n.v > 0 ? `+${n.v}` : n.v})</li>`).join('')}</ul>`
          : '';
        box.innerHTML = `<p class="hq-sub">Đối chiếu thông gió, nắng sớm và lối đi thực tế của biệt thự Anh Hoa Lý (không tin lời hù dọa vô căn cứ):</p>
          <div class="hq-actions">${presetList.map((p) => `<button type="button" class="hq-btn${p.id === curId ? ' hq-primary' : ''}" data-p="${esc(p.id)}">${esc(p.label)}</button>`).join('')}</div>
          <p class="hq-note">Điểm thông thoáng thực tế: <b>${res.score}/100</b> — ${esc(res.reasonVi || (res.score >= minScore ? 'Minh đường sáng thoáng, khí lưu thông hài hòa.' : 'Lối đi và cửa sổ bị che khuất, khí tù bí.'))}</p>
          ${notesHtml}
          <div class="hq-actions"><button type="button" class="hq-btn hq-primary" data-ok="1" ${res.score < minScore ? 'disabled' : ''}>✓ Xác nhận bố cục thông thoáng (≥ ${minScore} điểm)</button></div>`;
        box.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { curId = b.dataset.p; renderAudit(); }; });
        const okBtn = box.querySelector('[data-ok]');
        if (okBtn) okBtn.onclick = () => {
          markSagaInspected(state, 'm08_villa_sandbox', 1, today);
          setSagaFlag(state, 'm08_villa_sandbox', true, today);
          setSagaFlag(state, 'm08_puzzle_done', true, today);
          save();
          refreshSaga();
          toast('🧭 Đã kiểm chứng thực địa Dương Trạch — mở đối chất M08.');
          sagaUi.openEncounterModal('m08', 'puzzle');
        };
      };
      renderAudit();
      panel.open({ title: '🧭 Thẩm Định Không Gian · Anh Hoa Lý', body: box });
      return;
    }
    if (ev.type === 'charity') {
      const box = document.createElement('div');
      box.className = 'hq-life';
      const cost = ev.costDong || 15;
      const meritLabel = FEATURES.divination ? 'Âm Đức' : 'Điểm Thiện Hành';
      box.innerHTML = `<p class="hq-sub">Hòm Nghĩa Thương san sẻ lương khô và củi ấm cho người lỡ bước quanh Sơn Môn.</p>
        <div class="hq-actions"><button type="button" class="hq-btn hq-primary" data-give="1">🪙 Góp ${cost} đồng · ${meritLabel} +0,5</button></div>`;
      box.querySelector('[data-give]').onclick = () => {
        if (!LIFE.pay(L, cost)) { toast(`Cần ${cost} đồng để đóng góp vào Hòm Nghĩa Thương.`); return; }
        AD.adState(L).score = Math.round(((AD.adState(L).score || 0) + (ev.meritDelta || 0.5)) * 100) / 100;
        setSagaFlag(state, 'm03_charity_box', true, today);
        markSagaInspected(state, 'm03_charity_box', 1, today);
        const curQ = sagaState(state, today).activeQuestId;
        if (curQ === 'm11' || MAIN_QUEST_IDS.indexOf(curQ) >= 10) {
          setSagaFlag(state, 'm11_charity_deed', true, today);
        }
        after(0);
        updateVitals();
        panel.close();
        toast(`🪙 Đã góp ${cost} đồng vào Hòm Nghĩa Thương — ${meritLabel} +0,5.`);
      };
      panel.open({ title: '🪙 Hòm Nghĩa Thương', body: box });
      return;
    }
    if (ev.type === 'crane') {
      save();
      refreshSaga();
      return;
    }
    if (ev.type === 'escort') {
      buzz('light');
      toast('🏮 Bắt đầu đi cùng Cầm Sư tới Sân Ca Đài Đoài Trạch — hãy sánh bước bên cạnh Cầm Sư!');
      return;
    }
    if (ev.type === 'clue') {
      save();
      refreshSaga();
      buzz('light');
      toast(`🔎 Đã khảo sát «${ev.spot?.name || 'manh mối hiện trường'}» — mở Sổ tay (J) để xem tiến độ.`);
    }
  }

  // -------------------------------------------------------------------------
  // Vòng lặp
  // -------------------------------------------------------------------------
  let lastTs = 0, raf = 0, minuteTick = 0;
  function refreshDay() {
    try { const T = todayInfo(); dayGanZhi = T.dayGZ; lunarText = T.lunar; } catch (e) { dayGanZhi = ''; }
    S.rollDay(state);
    updateHud();
    refreshSaga();
  }

  function loop(ts) {
    if (!renderer || paused) return;
    const tLoop = performance.now();
    const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0);
    if (MOB.fps30 && lastTs && ts - lastTs < 30) { raf = requestAnimationFrame(loop); return; } // khoá 30 khung hình (P16)
    lastTs = ts;
    step(dt);
    { const w = tileToWorld(player.x, player.y); CL.posTick(w.x, w.z); } // nhật ký sập: nhận mọi kiểu dịch chuyển
    career?.update(dt, ts / 1000);
    if (careerArrival) {
      const w = tileToWorld(player.x, player.y), a = careerArrival;
      if (Math.hypot(w.x - a.x, w.z - a.z) < 2.8) { careerArrival = null; a.done?.(); }
    }
    if (sagaWorld || sagaUi) {
      if (ts - sagaTickAt >= 250) { sagaTickAt = ts; refreshSaga(); }
      const pw = sagaEvalCtx?.playerWorld || (() => { const w = tileToWorld(player.x, player.y); return { x: w.x, y: player.phys?.y3 ?? player.y3 ?? 0, z: w.z }; })();
      sagaWorld?.update(dt, ts / 1000, pw, sagaResolvedWp);
      sagaUi?.updateScreenWaypoint(sagaResolvedWp, sagaProjectFn, canvas.clientWidth, canvas.clientHeight);
    }
    minimap.update(ts);
    { const w0 = tileToWorld(player.x, player.y), sp = flight.lx == null ? 0 : Math.hypot(w0.x - flight.lx, w0.z - flight.lz) / Math.max(dt, 1e-3); flight.lx = w0.x; flight.lz = w0.z; const fsPrev = flight.s; FL.step(flight, { want: !!player.flying, speedH: sp, sprint: !!moveIn.sprint, vy: altCtl.down ? -7 : 0, alt: player.alt || 0 }, dt); player.fs = flight.s;
      // (fx-juice) hạ từ bay (FS.LAND→OFF): bản nặng ×2 + rung FOV 5° 0,3 s — thợ sinh vật & juice
      if (fsPrev === 5 && flight.s === 0) FXJ.land(w0.x, player.phys?.y3 ?? 0, w0.z, -9, { heavy: true }); } // [impact] FXJ.land chỉ nhận khi thật sự đứng đất; cú chạm đất thật do quan sát viên phát
    net.tick(dt, { x: player.x, y: player.y, h: player.sitting ? (Number.isFinite(player.seatFacing) ? player.seatFacing : Math.PI) : (player.boat ? player.boat.h : (player.h || 0)), sitting: player.sitting ? SEAT.poseSitMode(player.seatPose) : 0, alt: Math.max(0, player.alt || 0), y3: player.phys?.y3 ?? null, w: L.afterlife?.path === 'ngaquy' ? 6 : L.afterlife?.path === 'sucsinh' ? 7 : player.boat ? 3 : player.ride ? 4 : player.waterWalk ? 5 : player.swim ? 2 : player.wade ? 1 : 0, b: player.boat ? player.boat.typeIdx : player.ride ? ['lua', 'ngua', 'xengua'].indexOf(player.ride) : player.waterWalk ? MV.FX_CODE[player.waterWalk.fx] : 0, fs: flight.s }); // w 4 cưỡi (P4) · 5 đạp nước (P14) · y3: cao độ tuyệt đối cho gói mv «ay» — người trên đảo bay (460) bị máy khác vẽ xuống đất nếu chỉ dựa «a» tương đối
    const near = player.flying ? null : nearestStation(player, 1.5, playerWorldY());
    updatePrompt(near);
    const now = new Date();
    if (ts - minuteTick > 60000) { minuteTick = ts; refreshDay(); }
    const today = S.todayStr(now);
    renderer.frame({
      time: ts, player, state, now, near, target, reduced, carry: !!carry, parcel: !!work?.carrying() || !!career?.carrying,
      night: nightLevelOf(now), dayGanZhi, lunarText,
      todayLanterns: state.lanterns.filter((l) => S.todayStr(new Date(l.at)) === today),
      lanterns: (state.xp || 0) >= 100,
      peachBloom: (state.xp || 0) >= 250 || now.getMonth() < 3,
      crane: (state.xp || 0) >= 500,
      teaColor,
      others: net.others.values(),
      incense: net.status === 'online' ? net.incense(now.getTime()) : [],
      selfBubble,
      masterBubble,
      selfEmote,
      giatri: unlockedList(state),
      cos: cosNow(),
      cases: [0, 1, 2].map((i) => ({ id: `an${i}`, npc: todayNpc(i), done: S.caseDone(state, i) })),
      fate: fateVis?.spot || null,
    }, dt);
    record('loop', performance.now() - tLoop);
    raf = requestAnimationFrame(loop);
  }

  function startLoop() { cancelAnimationFrame(raf); lastTs = 0; raf = requestAnimationFrame(loop); }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); keys.clear(); career?.pause(); sagaWorld?.pause(); sagaUi?.pause(); }
    else if (!paused && renderer) { career?.resume(); refreshDay(); sagaWorld?.resume(getSagaEvalCtx()); sagaUi?.resume(); startLoop(); }
  });
  window.addEventListener('resize', () => renderer?.resize());

  // -------------------------------------------------------------------------
  // Dock: các gian, nhiệm vụ, sổ, âm thanh
  // -------------------------------------------------------------------------
  // menu «Địa điểm» (places-ui.js — NHA-DIADIEM-MANIFEST §3): theo nhu cầu, gần nhất trước, có ô tìm
  function rideTo(x, z, label, { free = false, sub = null, targetY = null } = {}) {
    careerArrival = null;
    const block = fastTravelBlockReason();
    if (block) { toast(block); return false; }
    const me = meWorld(), d = Math.hypot(x - me.x, z - me.z);
    if (!free && d < 260 && targetY == null && !inHeaven(x, z) && !inHeaven(me.x, me.z)) {
      panel.close(); state.mapPin = { x, z, name: label }; save();
      const t = worldToTile(x, z); walkTo({ x: t.x, y: t.y });
      return true;
    }
    if (!free && levelInfo(state).level >= 5 && !LIFE.spendXu(state, CART_XU)) { toast('Không đủ 5 đồng đi xe.'); return false; }
    save(); panel.close();
    if (free || targetY != null) placeAt({ x, z }, label, sub || 'Đã tới nơi.', targetY);
    else api.travel(x, z, label);
    return true;
  }
  api.rideTo = rideTo;
  function openPlaces(tab) {
    const ctxNow = getSagaEvalCtx();
    const trackerModel = resolveActiveTrackerModel(ctxNow);
    const sagaLead = trackerModel?.target
      ? {
          ...trackerModel.target,
          title: trackerModel.title,
          stepLabel: trackerModel.stepText || sagaResolvedWp?.label || trackerModel.title,
        }
      : null;
    import('./places-ui.js').then((m) => panel.open({ title: '🧭 Địa điểm', body: m.placesBody({
      tab, me: meWorld, own: I.homeState(state).own, homeSpot: homeSpawnPos, estateInfo: (h) => net.estate.info(h), contract: work?.contract?.() || null,
      stations: STATIONS, icon: ICON, deskDone: (id) => S.deskDone(state, id), level: levelInfo(state).level,
      divinationEnabled: FEATURES.divination,
      toast,
      sagaLead,
      onNavigateSaga: (wp, raw) => sagaNavigate(wp, raw),
      servingLaw: () => !!LAW.serving(state),
      workCarrying: () => !!work?.carrying(),
      careerCarrying: () => !!career?.carrying,
      waterCarrying: () => !!carry,
      aboardBoat: () => !!boat?.aboard(),
      curRoomKey: currentRoomKey,
      inHeaven: () => { const me = meWorld(); return inHeaven(me.x, me.z); },
      canFly: canPlayerFly,
      go: (r) => {
        if (r.st) { panel.close(); teleportTo(r.st); return; }
        if (r.act === 'edit') { const own = I.homeState(state).own; if (own) api.openHomeEdit(own.h); return; }
        if (r.home) { const p = tileToWorld(START.x, START.y); rideTo(p.x, p.z, '⛰ Về Sơn Môn', { free: r.free }); return; }
        if (r.x != null && inHeaven(r.x, r.z)) {
          const me = meWorld();
          if (IOS && !inHeaven(me.x, me.z)) renderer?.trimCache?.();
        }
        if (r.x != null) rideTo(r.x, r.z, r.label || `🐎 Xe ngựa tới ${r.name}`, { free: !!r.free, sub: r.sub2, targetY: r.y ?? null }); // r.y: cao độ điểm đến (vd quận trời 460) — đi kèm free như Vân Thang §5.6
      },
    }) })).catch((e) => { console.error(e); toast('Chưa mở được bảng chọn địa điểm.'); });
  }
  api.openPlaces = openPlaces;
  api.openProgressGoal = (action) => {
    if (action?.kind === 'homes') openPlaces('estate');
    else if (action?.kind === 'cases') panel.open({ title: 'Án Cổ', body: openClassicalList(api) });
    else if (action?.kind === 'life') lifeUi().then((m) => panel.open({ title: '🧘 Tu luyện', body: m.vitalsBody(api, L) }));
    else if (action?.kind === 'station' && stationById(action.id)) api.goTo(action.id);
  };
  $('hq-menu').onclick = () => openPlaces();

  $('hq-tasks-btn').onclick = () => {
    if (sagaUi) { sagaUi.openJournal('saga'); return; }
    const body = document.createElement('div');
    const list = S.tasks(state).map((t) => `<li class="${t.done ? 'got' : ''}">${t.done ? '✅' : '◻️'} ${esc(t.text)}</li>`).join('');
    body.innerHTML = `<ul class="hq-plain hq-tasklist">${list}</ul>
      <p class="hq-sub">Xong cả 3 → +${S.REWARD.tasks} ${TEXT.point} và nối chuỗi ngày (hiện ${S.currentStreak(state)} ngày). Việc làm mới lúc 0 giờ.</p>`;
    panel.open({ title: 'Việc hôm nay', body });
  };

  $('hq-book').onclick = () => panel.open({ title: TEXT.book, body: openBook(api) });
  $('hq-wardrobe').onclick = () => panel.open({ title: 'Tàng Y Các', body: wardrobeBody(api) });

  // Giao lưu: cử chỉ + cụm từ soạn sẵn (không có chat tự do)
  function showSelf(text, e = null) { selfBubble = { text, until: performance.now() + 3800 }; if (e) selfEmote = { e, at: performance.now() }; }
  $('hq-social').onclick = () => {
    const body = document.createElement('div');
    const online = net.status === 'online';
    body.innerHTML = `<p class="hq-sub">${online ? `Mọi người trong phòng ${net.room + 1} sẽ thấy.` : 'Đang chơi đơn — chỉ mình bạn thấy.'}</p>
      <div class="hq-emotes">${Object.entries(EMOTES).map(([k, e]) => `<button class="hq-btn" data-e="${k}"><b>${e.icon}</b><span>${e.text}</span></button>`).join('')}</div>
      <div class="hq-phrases">${Object.entries(PHRASES).map(([k, t]) => `<button class="hq-btn" data-k="${k}">${esc(t)}</button>`).join('')}</div>`;
    body.querySelectorAll('[data-e]').forEach((b) => { b.onclick = () => { net.emote(b.dataset.e); showSelf(EMOTES[b.dataset.e].icon, b.dataset.e); buzz('light'); panel.close(); }; });
    body.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { net.say(b.dataset.k); showSelf(PHRASES[b.dataset.k]); buzz('light'); panel.close(); }; });
    panel.open({ title: 'Giao lưu', body });
  };

  // --- Phần II: hồ sơ mệnh rút gọn (gửi cho thầy mệnh lý — KHÔNG ngày giờ sinh dạng lịch) + Thực căn (P10, §14.3 / §16.1)
  const GANW = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
  const GAN_VN = { 甲: 'Giáp', 乙: 'Ất', 丙: 'Bính', 丁: 'Đinh', 戊: 'Mậu', 己: 'Kỷ', 庚: 'Canh', 辛: 'Tân', 壬: 'Nhâm', 癸: 'Quý' };
  const ZHI_VN = { 子: 'Tý', 丑: 'Sửu', 寅: 'Dần', 卯: 'Mão', 辰: 'Thìn', 巳: 'Tỵ', 午: 'Ngọ', 未: 'Mùi', 申: 'Thân', 酉: 'Dậu', 戌: 'Tuất', 亥: 'Hợi' };
  const WXN = { 木: 'Mộc', 火: 'Hỏa', 土: 'Thổ', 金: 'Kim', 水: 'Thủy' };
  function econChart() { try { const src = chartSource(state); return src ? chartOf(src) : null; } catch (e) { return null; } }
  function econProfile() {
    const R = econChart(); if (!R) return null;
    const P = R.chart.pillars, y = state.player?.yong || {}, gz = (p) => `${GAN_VN[p.gan] || p.gan} ${ZHI_VN[p.zhi] || p.zhi}`;
    const lv = String(R.strength?.level || ''), strong = /nhược/i.test(lv) ? 'thân nhược' : /vượng/i.test(lv) ? 'thân vượng' : 'trung hòa';
    const dy = (R.dayun || []).find((d) => { const yr = new Date().getFullYear(); return d.startYear <= yr && yr < d.startYear + 10; });
    return { dm: `${GAN_VN[P.day.gan] || ''} ${WXN[GANW[P.day.gan]] || ''}`.trim(), strong, pct: R.wx.pct, yong: { primary: y.primary, accent: y.accent || y.secondary || y.xi, ji: y.ji }, dayun: dy ? `${GAN_VN[dy.gan] || ''} ${ZHI_VN[dy.zhi] || ''}` : '', job: '', wealth: LIFE.tierOf(LIFE.wealthDong(L)), health: L.ill ? 'đang bệnh' : 'khỏe', pillars: [P.year, P.month, P.day, P.time].filter(Boolean).map(gz) };
  }
  function econSyncTc() { const R = econChart(); if (!R) return; const y = state.player?.yong; const tc = thucCan({ dayWx: GANW[R.chart.pillars.day.gan], yong: y ? { primary: y.primary, accent: y.accent || y.secondary || y.xi, ji: y.ji } : null, pct: R.wx.pct }); econ.call('set_tc', { tc, yong: y ? { primary: y.primary } : null }).catch(() => {}); }
  function openEcon(tab = 'kho') { import('./econ-ui.js').then((m) => panel.open({ title: '🎒 Kho đồ · sinh kế', body: m.econBody(api, econ, { tab }) })); }
  $('hq-econ').onclick = () => openEcon('kho');
  setTimeout(econSyncTc, 4000);

  // Danh sách người trong phòng
  $('hq-online').onclick = () => {
    const body = document.createElement('div');
    const list = [...net.others.values()];
    body.innerHTML = net.status !== 'online'
      ? '<p>Đang chơi đơn. Quán sẽ tự kết nối lại khi có mạng.</p>'
      : `<p class="hq-sub">Phòng ${net.room + 1} · ${net.count} người (kể cả bạn).</p>
         ${list.length ? `<ul class="hq-plain hq-players">${list.map((o) => `<li><span><i class="hq-dot" style="background:${ROBE[o.robe] || '#999'}"></i>${esc(o.name)} <span class="hq-sub">· ${esc(displayPeerTitle(o.title, FEATURES.divination))}</span></span><button class="hq-btn" data-p="${esc(o.id)}">Xem</button></li>`).join('')}</ul>` : '<p>Chưa có ai khác. Cứ thong thả, khách sẽ tới.</p>'}
         ${net.blockedCount ? `<p class="hq-sub">Đang ẩn ${net.blockedCount} người. <button class="hq-link" data-role="unblock">Bỏ ẩn tất cả</button></p>` : ''}`;
    body.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => openPlayer(b.dataset.p); });
    const ub = body.querySelector('[data-role=unblock]');
    if (ub) ub.onclick = () => { net.unblockAll(); toast('Đã bỏ ẩn — có hiệu lực từ lần kết nối tới.'); panel.close(); };
    panel.open({ title: 'Trong quán', body });
  };

  // Thẻ một người chơi khác: chào, mời trà, ẩn, báo cáo (Guideline 1.2)
  function openPlayer(id) {
    const o = net.others.get(id);
    if (!o) return;
    const body = document.createElement('div');
    body.innerHTML = `<p><i class="hq-dot" style="background:${ROBE[o.robe] || '#999'}"></i><b>${esc(o.name)}</b> <span class="hq-sub">· ${esc(displayPeerTitle(o.title, FEATURES.divination))}</span></p>
      <div class="hq-actions">
        <button class="hq-btn hq-primary" data-e="bow">🙇 Cúi chào</button>
        <button class="hq-btn" data-e="tea">🍵 Mời trà</button>
        <button class="hq-btn" data-e="clap">👏 Vỗ tay</button>
      </div>
      <hr>
      <div class="hq-actions">
        <button class="hq-btn" data-role="block">🙈 Ẩn người này</button>
        <button class="hq-btn danger" data-role="report">⚑ Báo cáo</button>
      </div>
      <div data-role="reasons" hidden><p class="hq-sub">Lý do báo cáo:</p><div class="hq-actions">${Object.entries(REPORT_REASONS).map(([k, t]) => `<button class="hq-btn" data-why="${k}">${t}</button>`).join('')}</div></div>`;
    body.querySelectorAll('[data-e]').forEach((b) => { b.onclick = () => { net.emote(b.dataset.e, id); showSelf(EMOTES[b.dataset.e].icon, b.dataset.e); buzz('light'); panel.close(); }; });
    body.querySelector('[data-role=block]').onclick = () => { net.block(id); toast(`Đã ẩn ${o.name}. Bạn sẽ không thấy người này nữa.`); panel.close(); };
    body.querySelector('[data-role=report]').onclick = () => { body.querySelector('[data-role=reasons]').hidden = false; };
    body.querySelectorAll('[data-why]').forEach((b) => { b.onclick = () => { net.report(id, b.dataset.why); net.block(id); panel.close(); }; });
    panel.open({ title: 'Khách trong quán', body });
  }

  $('hq-sound').onclick = () => {
    state.settings.sound = !state.settings.sound;
    setSound(state.settings.sound);
    if (state.settings.sound) bell(440, 0.1);
    save(); updateHud();
  };

  // -------------------------------------------------------------------------
  // Tạm dừng / thoát (vỏ iOS ẩn overlay khi người dùng quay về Thư viện)
  // -------------------------------------------------------------------------
  function pause() {
    if (paused) return;
    paused = true;
    cancelAnimationFrame(raf);
    keys.clear(); stick.x = stick.y = 0;
    panel.close();
    career?.pause(); careerArrival = null;
    sagaWorld?.pause();
    sagaUi?.pause();
    setSound(false);
    lockPortrait(false);
    net.stop();
  }
  function resume() {
    paused = false;
    career?.resume();
    lockPortrait(true);
    if ($('hq-gate').hidden) net.start();
    if (renderer && $('hq-gate').hidden) {
      renderer.resize();
      refreshDay();
      sagaWorld?.resume(getSagaEvalCtx());
      sagaUi?.resume();
      startLoop();
      if (state.settings.sound) setSound(true);
    }
  }
  function dispose() {
    pause();
    career?.dispose?.(); titles.dispose?.();
    career = null;
    sagaWorld?.dispose();
    sagaUi?.dispose();
    sagaWorld = null;
    sagaUi = null;
  }
  function exit() { pause(); onExit?.(); }
  if (onExit) {
    $('hq-exit').hidden = false; $('hq-exit').onclick = exit;
    $('hq-gate-exit').hidden = false; $('hq-gate-exit').onclick = exit;
  }

  // -------------------------------------------------------------------------
  // Cổng vào
  // -------------------------------------------------------------------------
  // --- hướng dẫn tân thủ (tutorial.js) ---------------------------------------------------------------------
  const tutEl = (() => { const d = document.createElement('div'); d.className = 'hq-tut'; d.hidden = true; ($('hq-game') || document.body).appendChild(d); return d; })();
  function tutUi() {
    const st = TUT.current(state);
    if (!st) { tutEl.hidden = true; return; }
    const i = TUT.tutState(state).step;
    tutEl.innerHTML = `<button class="hq-tut-title" type="button" aria-expanded="true" title="Thu gọn / mở">🧭 Tân thủ ${i + 1}/${TUT.STEPS.length} · ${esc(st.title)}</button><p>${esc(st.hint)}</p><div class="hq-actions">${st.station ? '<button class="hq-btn hq-primary" type="button" data-a="go">Dẫn đường</button>' : ''}<button class="hq-btn" type="button" data-a="skip">Bỏ qua hướng dẫn</button></div>`;
    tutEl.querySelector('[data-a=go]')?.addEventListener('click', () => api.goTo(st.station));
    tutEl.querySelector('[data-a=skip]').onclick = () => { TUT.skip(state); save(); tutUi(); };
    const title = tutEl.querySelector('.hq-tut-title');
    title.onclick = () => { const mini = !tutEl.classList.contains('mini'); tutEl.classList.toggle('mini', mini); title.setAttribute('aria-expanded', String(!mini)); };
    title.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); title.click(); } };
    // màn hẹp: hiện đầy đủ 6 giây rồi thu gọn còn một dòng (chạm để mở lại) — không che cảnh
    tutEl.classList.remove('mini'); clearTimeout(tutUi.t); if (innerWidth < 760) tutUi.t = setTimeout(() => { tutEl.classList.add('mini'); title.setAttribute('aria-expanded', 'false'); }, 6000);
    tutEl.hidden = false;
  }
  api.tut = (ev) => {
    const r = TUT.advance(state, ev); if (!r) return;
    const got = S.grantTutorial(state, r.reward);
    after(got, r.finished ? 'hoàn thành hướng dẫn tân thủ' : `tân thủ: ${TUT.STEPS[r.step - 1].title}`);
    tutUi();
  };

  // --- nơi xuất hiện (spawn.js) ----------------------------------------------------------------------------
  function homeSpawnPos() {
    const H = I.homeState(state); if (!H.own) return null;
    try {
      if (E.isPhuH(H.own.h)) { const m = estateByH(H.own.h), mb = m.layout.buildings[0], p = m.toWorld(mb.x, mb.z + 1); return { x: p.x, z: p.z, name: m.name || 'biệt phủ' }; }
      const r = roomByKey(`est:${H.own.h}`); if (r) { const q = insideOf(r); return { x: q.x, z: q.z - 1.5, name: r.title || 'nhà riêng' }; }
    } catch (e) { /* nhà không còn trong bố cục */ }
    return null;
  }
  function templeOf(ward) { const e = enterables().find((x) => x.kind === 'temple' && x.g === ward && String(x.key).startsWith('lm:')); return e ? { x: e.back.x, z: e.back.z, name: e.name } : null; }
  function spawnList() {
    const T = TUT.tutState(state), firstTime = !state.lastPos && !T.done && !T.skipped && !TUT.isVeteran(state);
    const plaza = tileToWorld(START.x, START.y);
    return spawnOptions({ lastPos: state.lastPos, home: homeSpawnPos(), templeOf, plaza, yong: state.player?.yong?.primary, firstTime });
  }
  let lastPosAt = 0;
  function rememberPos() {
    const now = performance.now(); if (now - lastPosAt < 10000) return; lastPosAt = now;
    const w = tileToWorld(player.x, player.y);
    if (!player.flying && savablePos(w.x, w.z, ROOM_X0)) { state.lastPos = { x: Math.round(w.x * 10) / 10, z: Math.round(w.z * 10) / 10, at: Date.now() }; save(true); } // lưu máy (đám mây theo nhịp save thường)
  }
  flushBeforePagehide = () => { lastPosAt = 0; rememberPos(); save(); };

  async function enter(spawnChoice = null) {
    if (spawnChoice && !Number.isFinite(spawnChoice.x)) spawnChoice = null; // gọi từ onclick: tham số là sự kiện chuột
    $('hq-gate').hidden = true;
    $('hq-game').hidden = false;
    if (!renderer) {
      const ld = $('hq-loading');
      ld.hidden = false;
      renderer = await createScene();
      if (coarse) renderer.setStickHook?.(dynStick); // cần điều khiển động (P16)
      if (renderer.mode === '3d') try {
        const { createCareerController } = await import('./career/controller.js');
        career = createCareerController({
          root: $('hq-game'), storage, getGameState: () => state, renderer, reduced, toast,
          onChange: () => refreshSaga(),
          getPosition: () => { const w = tileToWorld(player.x, player.y); return { ...w, y: player.phys?.y3 ?? player.y3 ?? renderer.groundY(w.x, w.z, 1) }; },
          stopMovement: () => { player.path = []; player.pending = null; target = null; keys.clear(); stick.x = stick.y = 0; player.moving = false; },
          lockInput: (on) => { careerLocked = !!on; if (on) { keys.clear(); stick.x = stick.y = 0; moveIn.jump = moveIn.hold = moveIn.sprint = false; } },
          navigate: (loc, { walk, carrying, onArrive, onRefused }) => {
            if (work?.carrying() || boat?.aboard() || LAW.serving(state)) { toast('Hãy hoàn thành chuyến hàng, cập bến hoặc kết thúc thụ án trước khi tới xưởng nghề.'); onRefused?.(); return; }
            if (player.flying) setFlying(false);
            if (loc.roomKey) { renderer.rebuildRoom?.(loc.roomKey); renderer.prepareRoom?.(loc.roomKey); }
            const p = loc.standing;
            if (carrying || (walk && !blockedAt(player.x, player.y, player))) {
              const t = worldToTile(p.x, p.z);
              walkTo(t);
              if (!player.path.length && Math.hypot(meWorld().x - p.x, meWorld().z - p.z) > 2) { toast('Chưa tìm được lối đi tới trạm nhận. Đơn và hàng vẫn được giữ; hãy bước ra đường rồi dẫn đường lại.'); onRefused?.(); return; }
            } else rideTo(p.x, p.z, loc.label, { free: true, sub: 'Chuyến xe của xưởng đưa bạn tới nơi học nghề…', targetY: loc.y });
            careerArrival = { x: p.x, z: p.z, done: onArrive };
          },
        });
        api.openCareer = () => { panel.close(); career.open(); };
      } catch (error) { console.error('[career] Chưa mở được cụm nghề:', error); toast('Chân Nghề chưa mở được — các gian khác vẫn dùng được.'); }
      // Khởi tạo Hành Trình Liên Hoàn ở CẢ chế độ 2D lẫn 3D (Blueprint §2.5 & §2.6)
      try {
        let THREE_MOD = null;
        if (renderer.mode === '3d') {
          THREE_MOD = await import('three');
          const projVec = new THREE_MOD.Vector3();
          sagaProjectFn = (wx, wy, wz) => {
            if (!renderer?.camera) return null;
            projVec.set(wx, (wy ?? 0) + 1.6, wz).project(renderer.camera);
            return { x: projVec.x, y: projVec.y, z: projVec.z, behind: projVec.z > 1 };
          };
        } else {
          sagaProjectFn = null;
        }
        let lastMeditateSaveAt = 0;
        let lastMeditateReady = false;
        sagaWorld = createSagaWorld({
          THREE: THREE_MOD,
          scene: renderer.mode === '3d' ? renderer.scene : null,
          renderer: renderer.mode === '3d' ? renderer : null,
          layer: renderer.mode === '3d' ? renderer.labelsLayer : null,
          groundY: renderer.groundY || ((x, z) => heightAt(x, z)),
          getState: () => state,
          getEvalCtx: () => sagaEvalCtx || getSagaEvalCtx(),
          onInteractSpot: handleSagaInteract,
          onMeditateTick: (_wholeSecs, sessionSecs) => {
            sitSecs = Math.max(sitSecs, sessionSecs);
            const ctx = getSagaEvalCtx();
            sagaEvalCtx = ctx;
            sagaUi?.updateTracker(ctx, sagaResolvedWp);
            const curQ = sagaState(state, ctx.today).activeQuestId;
            const qEval = curQ ? evaluateQuest(curQ, ctx) : null;
            const readyNow = Boolean(qEval && Object.values(qEval.approaches || {}).some((ap) => ap.met));
            const nowMs = performance.now();
            if ((readyNow && !lastMeditateReady) || nowMs - lastMeditateSaveAt >= 5000) {
              lastMeditateSaveAt = nowMs;
              save(true);
            }
            lastMeditateReady = readyNow;
          },
          onShuttleTravel: (dest) => {
            placeAt({ x: dest.x, z: dest.z }, `🕊 ${dest.label}`, 'Hạc mây sải cánh đưa khách sang đảo kế bên…', dest.targetY ?? 460);
          },
          reduced,
        });
        sagaUi = createSagaUI({
          root: $('hq-game'),
          stageEl: $('hq-canvas')?.parentElement || $('hq-game'),
          labelsLayer: () => renderer?.labelsLayer || null,
          api,
          getEvalCtx: () => sagaEvalCtx || getSagaEvalCtx(),
          getResolvedWp: () => sagaResolvedWp,
          onNavigate: sagaNavigate,
          onClaimOrAdvance: () => { save(); updateHud(); updateVitals(); refreshSaga(); },
        });
        refreshSaga();
      } catch (error) { console.error('[saga] Chưa khởi tạo được Hành Trình:', error); }
      syncRooms();
      refreshEstateSigns();
      // v4 (G3): xuất hiện theo lựa chọn ở cổng (nếu đang thụ án sẵn → đặt thẳng vào nơi thụ án, tránh vu vượt ngục khi F5)
      { const srvInit = LAW.serving(state); const o = srvInit ? (prisonOf(srvInit) === 'jail' ? PR.jailSpawn() : PR.mineSpawn()) : (spawnChoice || spawnList()[0]); if (o) { const t = worldToTile(o.x, o.z); player.x = t.x; player.y = t.y; if (srvInit) placedInSession = true; } }
      // màn nạp thật: mọi việc nặng (sinh địa hình, nạp công trình gần, biên dịch shader, đẩy
      // texture) xong rồi mới mở — vào game là mượt, không khựng dần trong nửa phút đầu
      if (renderer.ready) {
        const t0 = performance.now();
        let readyTimer, acceptingProgress = true;
        try {
          await Promise.race([
            renderer.ready((player.x - 10) * 1.6, (player.y - 7) * 1.6, (msg) => { if (acceptingProgress) ld.textContent = msg; }, () => !acceptingProgress),
            new Promise((_, reject) => { readyTimer = setTimeout(() => reject(new Error('Nạp trước quá lâu; tiếp tục dựng nền trong cảnh.')), renderer.earlyReveal ? 20000 : 45000); }), // máy yếu (mở màn sớm): trần 20 s thay 45 s
          ]);
        } catch (e) { console.warn('[huyenquan] nạp trước chưa xong, tiếp tục trong cảnh:', e); }
        finally { acceptingProgress = false; clearTimeout(readyTimer); }
        console.info(`[huyenquan] nạp ${Math.round(performance.now() - t0)} ms`);
      }
      $('hq-game').classList.toggle('is3d', renderer.mode === '3d');
    }
    paused = false;
    renderer.resize();
    refreshDay();
    startLoop();
    // chạy vài khung sau màn nạp: những thứ dựng lười ở khung đầu (nhân vật, gia trì, phụ kiện…) biên dịch
    // shader lúc màn còn che, rồi hâm nóng lại cả cảnh một lượt — mở màn là mượt ngay
    const ld = $('hq-loading');
    if (!ld.hidden && renderer.warmScene && !renderer.earlyReveal) { // mở màn sớm: không hâm nóng lại sau màn (shader biên dịch theo lúc vật hiện)
      ld.textContent = 'Sắp xong…';
      const frames = (n) => new Promise((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
      let warmTimer;
      try {
        await Promise.race([
          (async () => { await frames(10); await renderer.warmScene(); await frames(3); })(),
          new Promise((_, reject) => { warmTimer = setTimeout(() => reject(new Error('Hâm nóng ánh sáng tiếp tục sau màn nạp.')), 8000); }),
        ]);
      } catch (error) { console.warn('[huyenquan] hâm nóng chưa xong:', error); }
      finally { clearTimeout(warmTimer); }
    }
    setTimeout(enableHd, 1500); // ảnh mặt / áo 2048 của nhân vật nạp sau khi đã vào
    stagedReveal(); // từ đây tường Ngoại Thành / nhà phố xa / đồ phố còn lại dựng tiếp trong lúc chơi (src/game/loading/staged.js) — không giữ màn chờ
    ld.classList.add('hq-fadeout'); setTimeout(() => { ld.hidden = true; ld.classList.remove('hq-fadeout'); }, 700); // mở màn mờ dần, không tắt phụt
    if (TUT.isVeteran(state) && !TUT.tutState(state).step && !state.lastPos) TUT.skip(state); // người chơi cũ: không bắt làm tân thủ
    if (state.player?.birth) api.tut('chart');
    tutUi();
    lifeStart();
    net.start();
    updateOnline();
    canvas.focus({ preventScroll: true });
    // âm thanh chỉ bật lại sau một thao tác của người chơi (chính lần bấm vào cổng)
    if (state.settings.sound) setSound(true);
  }

  // ---------------------------------------------------------------------------
  // Cổng + Lễ nhập môn (docs/GAME-V2-THIET-KE.md §S1–S2): nhập bát tự → Dụng thần → phẩm phục
  // ---------------------------------------------------------------------------
  const GAN_WX = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
  const ZHI_WX = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
  const swatch = (w) => `<i class="hq-dot" style="background:${ROBE[w] || '#999'}"></i>`;
  function birthForm() {
    const b = state.player?.birth || {};
    const date = b.y ? `${b.y}-${String(b.m).padStart(2, '0')}-${String(b.d).padStart(2, '0')}` : '';
    const time = b.h != null && !b.hourUnknown ? `${String(b.h).padStart(2, '0')}:${String(b.mi || 0).padStart(2, '0')}` : '12:00';
    const gender = b.gender || (state.player?.look === 'hero_f' ? 'nữ' : 'nam');
    return `<form id="hq-gate-form" class="hq-form">
      <p class="hq-sub">Thầy cần <b>bát tự sinh thần</b> để định Dụng thần, may phẩm phục hợp mệnh cho bạn. Ngày sinh chỉ lưu trên máy này.</p>
      <label>Tên trong quán
        <span class="hq-row-flex"><input class="hq-input" name="name" maxlength="24" value="${esc(state.player?.name || randomName())}"><button type="button" class="hq-btn" id="hq-reroll" aria-label="Đổi tên ngẫu nhiên">🎲</button></span>
      </label>
      <fieldset class="hq-radio"><legend class="hq-sub">Giới tính (lập lá số + dáng nhân vật)</legend>
        <label><input type="radio" name="gender" value="nam"${gender === 'nam' ? ' checked' : ''}> <span data-hq-key="gender.male">Nam</span></label>
        <label><input type="radio" name="gender" value="nữ"${gender === 'nữ' ? ' checked' : ''}> <span data-hq-key="gender.female">Nữ</span></label>
      </fieldset>
      <label>Ngày sinh (dương lịch) <input class="hq-input" type="date" name="date" min="1900-01-01" max="2100-12-31" value="${date}" required></label>
      <label>Giờ sinh <input class="hq-input" type="time" name="time" value="${time}"></label>
      <label class="hq-check"><input type="checkbox" name="nohour"${b.hourUnknown ? ' checked' : ''}> Không rõ giờ sinh (thầy tạm lấy giờ Ngọ)</label>
      <p class="hq-error" data-role="err" role="alert"></p>
      <button class="hq-btn hq-primary hq-big" type="submit">Xin thầy lập mệnh</button>
    </form>`;
  }
  function ceremony(R, name) {
    const P = R.chart.pillars;
    const cols = [['Giờ', P.time], ['Ngày', P.day], ['Tháng', P.month], ['Năm', P.year]];
    const pct = R.wx.pct;
    const y = R.yong;
    const acc = y.secondary || y.xi;
    const ky = y.ji || (y.avoid || [])[0];
    const lg = getLang();
    return `<div class="hq-rite">
      <p class="hq-sub">Thầy đặt bút, lật từng trụ…</p>
      <div class="hq-pillars sm">${cols.map(([lab, c], i) => `<div class="hq-pillar flip rite" style="--d:${i * 0.35}s"><div class="hq-pl-label">${lab}</div>
        <div class="hq-pl-char wx-${WX_CLS[GAN_WX[c.gan]]}">${esc(fmtGan(c.gan, lg))}</div><div class="hq-pl-char wx-${WX_CLS[ZHI_WX[c.zhi]]}">${esc(fmtZhi(c.zhi, lg))}</div></div>`).join('')}</div>
      <p>Nhật chủ <b>${esc(fmtGan(P.day.gan, lg))}</b> (${WX_NAMES[GAN_WX[P.day.gan]]}) · <b>${esc(R.strength.level || '')}</b></p>
      <p class="hq-wxbar">${['木', '火', '土', '金', '水'].map((w) => `<span style="--c:${ROBE[w]};--w:${Math.max(4, pct[w])}%" title="${WX_NAMES[w]} ${Math.round(pct[w])}%"></span>`).join('')}</p>
      <ul class="hq-plain">
        <li>${swatch(y.primary)} <b>Dụng thần: ${WX_NAMES[y.primary]}</b> → màu áo phẩm phục</li>
        ${acc ? `<li>${swatch(acc)} Hỷ thần: ${WX_NAMES[acc]} → màu đai</li>` : ''}
        ${ky ? `<li>${swatch(ky)} Kỵ thần: ${WX_NAMES[ky]} → nên tránh</li>` : ''}
      </ul>
      <p class="hq-quote">«${esc(name)} mệnh cần ${WX_NAMES[y.primary]}. Mặc màu ${WX_NAMES[y.primary]} vào quán cho hợp khí.»</p>
      <div class="hq-actions"><button class="hq-btn hq-primary hq-big" id="hq-wear" type="button">Mặc phẩm phục · bước qua cổng</button>
      <button class="hq-btn" id="hq-redo" type="button">Sửa ngày giờ</button></div>
    </div>`;
  }
  // -------------------------------------------------------------------------
  // TÀI KHOẢN: nút ở cổng + nút ☁ trên HUD; đăng nhập xong → đồng bộ (đẩy lên / chọn bản / tải bản mới hơn)
  // -------------------------------------------------------------------------
  const acctBtn = (() => { const b = document.createElement('button'); b.type = 'button'; b.id = 'hq-acct'; b.className = 'hq-hbtn icon'; b.onclick = () => openAccount(); $('hq-sound')?.before(b); return b; })();
  const gateAcct = (() => { const b = document.createElement('button'); b.type = 'button'; b.className = 'hq-btn hq-gate-acct'; b.onclick = () => openAccount(); $('hq-gate').querySelector('.hq-gate-body')?.after(b); return b; })();
  const accountUi = () => import('./account-ui.js');
  function updateAccountUi() {
    const me = account.me;
    acctBtn.textContent = me ? (account.synced ? '☁' : '⛅') : '👤';
    acctBtn.setAttribute('aria-label', me ? `Tài khoản ${me.name || ''}` : 'Đăng nhập · lưu tài khoản');
    acctBtn.hidden = account.native;
    gateAcct.hidden = account.native || !account.ready;
    gateAcct.textContent = me ? `☁ ${me.name || 'Tài khoản'} · ${saveFail ? '⚠ Chưa lưu được' : account.synced ? 'đã lưu' : 'đang lưu'}` : '👤 Đăng nhập · lưu tài khoản';
    const fine = $('hq-gate').querySelector('.hq-fine');
    if (fine) fine.textContent = me ? 'Tiến độ lưu theo tài khoản. Ngày giờ sinh vẫn chỉ ở trên máy bạn. Nội dung để tham khảo và chiêm nghiệm.' : 'Dữ liệu chỉ lưu trên máy bạn. Nội dung để tham khảo và chiêm nghiệm.';
  }
  const accHooks = {
    saveFailing: () => !!saveFail || account.saveError,
    onSync: () => syncAccount(),
    exportLocal: exportBackup,
    async onLogin() { panel.close(); toast(`☁ Đã đăng nhập${account.me?.name ? ` · ${account.me.name}` : ''}.`); await syncAccount(); },
    onLogout() {
      // nhà riêng thuộc TÀI KHOẢN (đã chuyển khi liên kết): máy này về chế độ khách thì không còn giữ nhà — đăng nhập lại để lấy lại.
      // (Không để syncEstate tưởng nhà «đã thuộc người khác» rồi hoàn tiền — tránh nhân đôi tiền.)
      const H = I.homeState(state); if (H.own) { H.own = null; H.spawn = null; save(); }
      panel.close(); toast('Đã đăng xuất. Nhà riêng và tiến độ tài khoản sẽ về lại khi đăng nhập.'); updateAccountUi(); if (net.status !== 'off') { net.stop(); net.start(); }
    },
  };
  function openAccount() { accountUi().then((m) => panel.open({ title: '☁ Tài khoản', body: m.accountBody({ panel, toast }, account, accHooks) })); }
  async function syncAccount() {
    const r = await account.sync();
    if (r.action === 'reload') { location.reload(); return; }
    if (r.action === 'choose') {
      const m = await accountUi();
      panel.open({ title: '☁ Chọn bản lưu', body: m.chooseBody(state, r.cloud, async (k) => {
        if (k === 'cloud') { const x = account.useCloud(r.cloud, r.rev); if (x.ok) { location.reload(); return; } toast(x.err === 'backup' ? 'Chưa sao lưu được bản máy — chưa thay thế, thử lại.' : 'Chưa ghi được bản mây xuống máy — thử lại.'); return; }
        const x = await account.keepLocal(r.rev); panel.close(); toast(x.ok ? '☁ Đã lưu tiến độ máy này lên tài khoản.' : 'Chưa lưu được — thử lại trong bảng tài khoản.');
        reconnectAsAccount();
      }) });
      return;
    }
    if (r.err) toast(r.err === 'transfer_pending' ? 'Cần kiểm tra giao dịch xu đang chờ trước khi chọn bản lưu.' : 'Chưa đồng bộ được bản lưu. Bạn có thể thử lại trong Tài khoản.');
    updateAccountUi();
    reconnectAsAccount();
  }
  // đổi mã công khai sang tài khoản (nhà riêng, khen nhà…) — nối lại nếu đang online
  function reconnectAsAccount() { if (net.status !== 'off') { net.stop(); net.start(); } }
  async function startAccount() {
    const q = new URLSearchParams(location.search), back = q.get('auth');
    if (back) { q.delete('auth'); history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash); }
    await account.init();
    if (state.transfer?.pending) await econ.retry();
    updateAccountUi();
    if (back === 'fail') toast('Đăng nhập tài khoản liên kết chưa thành công, thử lại nhé.');
    else if (back === 'taken') toast('Tài khoản liên kết này đã gắn với tài khoản khác.');
    else if (back === 'linked') toast('Đã gắn tài khoản liên kết vào tài khoản.');
    if (account.me) { if (back === 'ok') toast(`☁ Đã đăng nhập · ${account.me.name || 'đạo hữu'}.`); await syncAccount(); }
  }

  function showGate() {
    const body = $('hq-gate').querySelector('.hq-gate-body');
    updateAccountUi();
    if (state.player?.birth) {
      const y = state.player.yong || {}, curTitle = titles.currentActive();
      body.innerHTML = `<p class="hq-welcome">Chào ${esc(state.player.name)} quay lại quán.</p>
        <p class="hq-sub">${esc(curTitle.name)} · ✦ ${state.phucKhi} ${TEXT.point} · chuỗi ${S.currentStreak(state)} ngày</p>
        <p>${swatch(y.primary)} Phẩm phục ${WX_NAMES[y.primary] || ''}${y.accent ? ` · đai ${WX_NAMES[y.accent]}` : ''}</p>
        <div class="hq-spawn" role="radiogroup" aria-label="Xuất hiện ở đâu">${spawnList().map((o, i) => `<label class="hq-check"><input type="radio" name="hq-spawn" value="${i}"${o.def ? ' checked' : ''}> ${esc(o.label)}</label>`).join('')}</div>
        <button class="hq-btn hq-primary hq-big" id="hq-enter" type="button">Bước qua cổng</button>
        <button class="hq-btn" id="hq-rebirth" type="button">Sửa bát tự</button>`;
      $('hq-enter').onclick = () => { const L = spawnList(), i = Number(body.querySelector('input[name=hq-spawn]:checked')?.value || 0); enter(L[i] || L[0]); };
      $('hq-rebirth').onclick = showBirth;
      return;
    }
    showBirth();
  }
  function showBirth() {
    const body = $('hq-gate').querySelector('.hq-gate-body');
    body.innerHTML = birthForm();
    // đăng nhập trên máy mới: nhân vật có từ bản lưu tài khoản nhưng ngày sinh không lên mây → nhập lại
    if (state.player && !state.player.birth) { const n = document.createElement('p'); n.className = 'hq-note'; n.textContent = `Chào ${state.player.name || 'đạo hữu'} — tiến độ đã tải từ tài khoản. Ngày giờ sinh không lưu trên mây, xin nhập lại một lần trên máy này.`; body.prepend(n); const nm = $('hq-gate-form')?.name; if (nm && state.player.name) nm.value = state.player.name; }
    const f = $('hq-gate-form');
    f.nohour.onchange = () => { f.time.disabled = f.nohour.checked; };
    f.time.disabled = f.nohour.checked;
    f.name.oninput = () => { f.name.dataset.touched = '1'; };
    $('hq-reroll').onclick = () => { f.name.dataset.touched = ''; f.name.value = randomName(); };
    f.onsubmit = (e) => {
      e.preventDefault();
      const err = f.querySelector('[data-role=err]');
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f.date.value);
      if (!m) { err.textContent = 'Xin cho thầy ngày sinh đầy đủ.'; return; }
      const nohour = f.nohour.checked;
      const [hh, mi] = nohour ? [12, 0] : (f.time.value || '12:00').split(':').map(Number);
      const gender = f.gender.value;
      const birth = { y: +m[1], m: +m[2], d: +m[3], h: hh, mi, gender, hourUnknown: nohour };
      let R;
      try { R = chartOf({ year: birth.y, month: birth.m, day: birth.d, hour: birth.h, minute: birth.mi, gender }); } catch (ex) { err.textContent = ex.message || 'Thầy chưa lập được lá số này.'; return; }
      const name = f.name.value.trim() || randomName();
      body.innerHTML = ceremony(R, name);
      buzz('medium');
      $('hq-redo').onclick = showBirth;
      $('hq-wear').onclick = () => {
        const y = R.yong;
        const accent = y.secondary || y.xi || '';
        state.player = { ...(state.player || {}), name, look: gender === 'nữ' ? 'hero_f' : 'hero_m', birth,
          yong: { primary: y.primary, accent, ji: y.ji || (y.avoid || [])[0] || '' }, robe: y.primary, accent,
          createdAt: state.player?.createdAt || Date.now() };
        // hồ sơ «Bản thân» trong Sổ Mệnh dùng chung cho Bàn Thầy / Thầy AI / giải quẻ
        const same = (p) => p.year === birth.y && p.month === birth.m && p.day === birth.d && p.gender === gender;
        if (!state.profiles.some(same)) S.addProfile(state, { label: 'Bản thân', year: birth.y, month: birth.m, day: birth.d, hour: nohour ? null : birth.h, minute: nohour ? null : birth.mi, gender });
        save();
        updateHud();
        enter().then(() => syncRooms()); // lá số mới → khắc lại biển 9 cổng + bia + đèn 3D (lần đầu enter() đã tự sync)
        toast(`Phẩm phục ${WX_NAMES[y.primary]} đã mặc. Thầy đang ngồi ở Chính Đường.`);
      };
    };
  }

  // ---- Bộ chọn 3 ngôn ngữ (Cổng vào + nút HUD + đồng bộ khi chuyển ngôn ngữ) ----
  const gateLangSlot = $('hq-gate-lang');
  if (gateLangSlot) {
    gateLangSlot.replaceChildren(createLangPicker({
      onAfterChange: (code) => {
        state.settings.lang = code;
        save(true);
      },
    }));
  }
  const hudLangBtn = $('hq-lang');
  function updateLangBtn(lang = getLang()) {
    if (hudLangBtn) {
      hudLangBtn.setAttribute('data-hq-lang-picker', '1');
      hudLangBtn.textContent = `🌐 ${LANG_INFO[lang]?.hudLabel || 'Việt'}`;
      hudLangBtn.setAttribute('aria-label', tCore('lang.aria', null, lang));
    }
    const hanEl = $('hq-gate-han');
    if (hanEl) {
      hanEl.setAttribute('data-hq-no-i18n', '1');
      hanEl.textContent = TEXT.han;
    }
  }
  if (hudLangBtn) {
    hudLangBtn.onclick = () => {
      const box = document.createElement('div');
      box.className = 'hq-lang-modal-wrap';
      const note = document.createElement('p');
      note.className = 'hq-sub';
      note.textContent = 'Chọn ngôn ngữ hiển thị cho toàn bộ trò chơi.';
      const picker = createLangPicker({
        onAfterChange: (code) => {
          state.settings.lang = code;
          save(true);
          panel.close();
          toast(tCore('lang.switched', null, code));
        },
      });
      box.append(note, picker);
      panel.open({ title: '🌐 Ngôn ngữ', body: box });
    };
  }
  onLangChange((lang) => {
    updateLangBtn(lang);
    updateHud();
    updateOnline();
    updateAccountUi();
    // Nếu đang ở cổng chào (không đang nhập dở ngày sinh / lễ lập mệnh) → dựng lại cho khớp ngôn ngữ
    if (!$('hq-gate').hidden && !$('hq-gate-form') && !$('hq-wear')) showGate();
    const gf = $('hq-gate-form');
    if (gf && gf.name && !gf.name.dataset.touched && !state.player?.name) {
      gf.name.value = randomName(Math.random, lang);
    }
    // Làm mới biển 3D động (phòng vận mệnh / thái tuế / biển nhà)
    try { syncRooms?.(); } catch (e) { /* ignore */ }
    try { refreshEstateSigns?.(); } catch (e) { /* ignore */ }
  });
  updateLangBtn();

  updateHud();
  showGate();
  lockPortrait(true);
  startAccount();

  // Cho kiểm thử tự động (Playwright) — chỉ bản dev hoặc máy chủ kiểm thử cục bộ 127.0.0.1; bản phát hành không phơi đối tượng này.
  if ((import.meta.env && import.meta.env.DEV) || (typeof location !== 'undefined' && location.hostname === '127.0.0.1')) {
    window.__hq = { api, econ, state, player, stick, altCtl, net, seating: SEAT, get work() { return work; }, get boat() { return boat; }, get sagaWorld() { return sagaWorld; }, get sagaUi() { return sagaUi; }, keys, openStation, walkTo, STATIONS, blockedAt, findPath, nearestStation, stationById, roomSpots, roomByKey, get renderer() { return renderer; }, get career() { return career; } };
  }

  return { pause, resume, exit, dispose };
}
