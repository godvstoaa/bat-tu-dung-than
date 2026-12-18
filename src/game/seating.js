// ============================================================================
//  HUYỀN QUÁN — Hệ thống chỗ ngồi & khoá chiếm chỗ thống nhất (Seating Engine).
//  Thuần JS, không DOM, không Three.js → test trực tiếp bằng Node và dùng chung
//  cho mọi cảnh 3D (Sơn Môn, Thành Bát Quái, Nội thất, Biệt Phủ, NPC, MMO).
//
//  Nguyên tắc cứng:
//   1. Mỗi chỗ ngồi (slot) tối đa MỘT đối tượng (người chơi / người chơi từ xa / NPC).
//   2. Ghế đơn (capacity = 1) có người ngồi → TỪ CHỐI cứng (reason: 'taken').
//   3. Ghế dài nhiều chỗ → khoảng cách giữa 2 slot liền kề LUÔN ≥ 0,65 m; tự động
//      kẹp capacity theo bề rộng ghế để hai nhân vật KHÔNG BAO GIỜ chồng lên nhau.
//   4. Khi hết chỗ → TỪ CHỐI cứng (reason: 'full').
//   5. Guard chống chồng theo không gian: ngay cả khi 2 SeatGroup vô tình đăng ký
//      quá gần nhau (distXZ < 0,45 m & |dy| < 1,0 m), vẫn chặn ngồi đè lên nhau.
//   6. Dọn sạch theo scope (cell / room / estate) khi unload vùng xa, không rò RAM.
// ============================================================================

export const MIN_SLOT_SPACING = 0.65;  // khoảng cách tối thiểu giữa 2 chỗ trên cùng ghế dài / vòng cung (m)
export const ANTI_OVERLAP_DIST = 0.45; // khoảng cách chống chồng tuyệt đối giữa 2 người đang ngồi ở mọi nhóm (m)
export const ANTI_OVERLAP_DY = 1.0;    // chênh lệch độ cao tối đa để coi là cùng tầng (m)
export const VALID_POSES = Object.freeze(['chair', 'bench', 'cushion', 'tea']);

const MAX_GROUP_CAPACITY = 24;

/** Quy đổi kiểu ngồi sang mã giao thức `mv.s`: 1 = bồ đoàn/trà (ngồi bệt), 2 = ghế đơn/ghế dài. */
export function poseSitMode(pose) {
  return pose === 'chair' || pose === 'bench' ? 2 : 1;
}

/**
 * Tạo đúng 1 chỗ ngồi (ghế đơn / đôn / bồ đoàn lẻ — capacity = 1).
 * `facing`: góc Three.js rotation.y (rad) — hướng nhìn = (sin(facing), cos(facing)).
 */
export function makeSingleSlot({ x, y = 0, z, facing = 0, seatY = 0.45, standOffset = 0.85 } = {}) {
  const sx = Number(x) || 0;
  const sy = Number(y) || 0;
  const sz = Number(z) || 0;
  const f = Number(facing) || 0;
  const off = Number.isFinite(standOffset) ? standOffset : 0.85;
  return [{
    x: sx,
    y: sy,
    z: sz,
    facing: f,
    seatY: Number.isFinite(seatY) ? seatY : 0.45,
    standX: sx + Math.sin(f) * off,
    standZ: sz + Math.cos(f) * off,
  }];
}

/**
 * Tạo dãy chỗ ngồi dọc trục X cục bộ của ghế dài (vuông góc với `facing`).
 * Luôn đảm bảo khoảng cách giữa 2 chỗ liền kề >= MIN_SLOT_SPACING (0,65 m):
 * tự động kẹp `capacity` nếu ghế quá hẹp để nhân vật KHÔNG BAO GIỜ chồng lên nhau.
 */
export function makeBenchSlots({
  cx = 0,
  cy = 0,
  cz = 0,
  facing = 0,
  width = 2.0,
  capacity = 3,
  seatY = 0.45,
  standOffset = 0.85,
} = {}) {
  const bx = Number(cx) || 0;
  const by = Number(cy) || 0;
  const bz = Number(cz) || 0;
  const f = Number(facing) || 0;
  const w = Math.max(0.4, Number(width) || 0.4);
  const reqCap = Math.max(1, Math.min(MAX_GROUP_CAPACITY, Math.floor(Number(capacity) || 1)));
  const sY = Number.isFinite(seatY) ? seatY : 0.45;
  const off = Number.isFinite(standOffset) ? standOffset : 0.85;

  // Chia bề rộng `w` thành `n` khoang bằng nhau, đặt tâm mỗi chỗ vào giữa từng khoang:
  // khoảng cách giữa 2 chỗ liền kề = w / n, lề hai đầu ghế = (w / n) / 2 ≥ 0,325 m.
  let safeCap = Math.max(1, Math.min(reqCap, Math.floor(w / MIN_SLOT_SPACING)));
  while (safeCap > 1 && (w / safeCap) < MIN_SLOT_SPACING - 1e-12) safeCap--;

  // Hướng nhìn (trục +Z cục bộ sau khi xoay rotation.y = f): (sin f, cos f)
  // Trục ngang ghế (trục +X cục bộ sau khi xoay rotation.y = f): (cos f, -sin f)
  const fx = Math.sin(f);
  const fz = Math.cos(f);
  const rx = Math.cos(f);
  const rz = -Math.sin(f);

  const slots = [];
  for (let i = 0; i < safeCap; i++) {
    const localX = safeCap === 1 ? 0 : ((i + 0.5) / safeCap - 0.5) * w;
    const x = bx + rx * localX;
    const z = bz + rz * localX;
    slots.push({
      x,
      y: by,
      z,
      facing: f,
      seatY: sY,
      standX: x + fx * off,
      standZ: z + fz * off,
    });
  }
  return slots;
}

/**
 * Tạo chỗ ngồi theo vòng tròn hoặc cung tròn (ví dụ 6 bồ đoàn Thiền Điện, đình bát giác).
 * Luôn kiểm tra khoảng cách mọi cặp chỗ >= MIN_SLOT_SPACING (0,65 m), tự kẹp số chỗ nếu bán kính nhỏ.
 */
export function makeArcSlots({
  cx = 0,
  cy = 0,
  cz = 0,
  radius = 2.0,
  count = 6,
  startAngle = 0,
  endAngle = Math.PI * 2,
  faceCenter = true,
  seatY = 0.14,
  standOffset = 0.75,
} = {}) {
  const ox = Number(cx) || 0;
  const oy = Number(cy) || 0;
  const oz = Number(cz) || 0;
  const r = Math.max(0.1, Number(radius) || 0.1);
  const reqCount = Math.max(1, Math.min(MAX_GROUP_CAPACITY, Math.floor(Number(count) || 1)));
  const a0 = Number(startAngle) || 0;
  const a1 = Number.isFinite(endAngle) ? endAngle : Math.PI * 2;
  const span = a1 - a0;
  const fullCircle = Math.abs(span) >= Math.PI * 2 - 1e-6;
  const sY = Number.isFinite(seatY) ? seatY : 0.14;
  const off = Number.isFinite(standOffset) ? standOffset : 0.75;

  const sample = (n) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      let a;
      if (n === 1) a = fullCircle ? a0 : (a0 + a1) * 0.5;
      else if (fullCircle) a = a0 + (i / n) * span;
      else a = a0 + (i / (n - 1)) * span;
      pts.push({ a, x: ox + Math.cos(a) * r, z: oz + Math.sin(a) * r });
    }
    return pts;
  };

  let safeCount = reqCount;
  let pts = sample(safeCount);
  while (safeCount > 1) {
    let ok = true;
    for (let i = 0; i < pts.length && ok; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        if (Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) < MIN_SLOT_SPACING - 1e-9) {
          ok = false;
          break;
        }
      }
    }
    if (ok) break;
    safeCount--;
    pts = sample(safeCount);
  }

  return pts.map(({ a, x, z }) => {
    const facing = faceCenter ? Math.atan2(ox - x, oz - z) : Math.atan2(x - ox, z - oz);
    // Đứng dậy bước ra ngoài vòng tròn (tránh đụng lư trầm / bàn tròn ở tâm)
    return {
      x,
      y: oy,
      z,
      facing,
      seatY: sY,
      standX: x + Math.cos(a) * off,
      standZ: z + Math.sin(a) * off,
    };
  });
}

function normalizePose(pose) {
  return VALID_POSES.includes(pose) ? pose : 'chair';
}

function normalizeSlot(s, pose) {
  const x = Number(s?.x) || 0;
  const y = Number(s?.y) || 0;
  const z = Number(s?.z) || 0;
  const facing = Number(s?.facing) || 0;
  const defaultSeatY = pose === 'cushion' || pose === 'tea' ? 0.14 : 0.45;
  const seatY = Number.isFinite(s?.seatY) ? s.seatY : defaultSeatY;
  const standX = Number.isFinite(s?.standX) ? s.standX : x + Math.sin(facing) * 0.85;
  const standZ = Number.isFinite(s?.standZ) ? s.standZ : z + Math.cos(facing) * 0.85;
  return { x, y, z, facing, seatY, standX, standZ };
}

function normalizeLockEntry(entry) {
  if (!entry) return null;
  if (Array.isArray(entry)) {
    const [key, slot, pid] = entry;
    if (typeof key !== 'string' || !key || !Number.isInteger(slot) || slot < 0) return null;
    return { key, slot, pid: typeof pid === 'string' && pid ? pid : '' };
  }
  if (typeof entry === 'object') {
    const { key, slot, pid } = entry;
    if (typeof key !== 'string' || !key || !Number.isInteger(slot) || slot < 0) return null;
    return { key, slot, pid: typeof pid === 'string' && pid ? pid : '' };
  }
  return null;
}

/** Tạo một bảng quản lý chỗ ngồi độc lập (mặc định module dùng 1 singleton toàn cục). */
export function createSeatRegistry() {
  const groups = new Map();        // groupId → group
  const mmoKeyToId = new Map();    // mmoKey → groupId
  const occupantMap = new Map();   // occupantId → { groupId, slotIdx }
  const remoteLockCache = new Map(); // mmoKey → Array<{ key, slot, pid }>
  let localPlayerId = null;

  function isSlotSpatiallyBlocked(slot, ignoreOccupantId = null) {
    for (const [otherId, ref] of occupantMap) {
      if (otherId === ignoreOccupantId) continue;
      const og = groups.get(ref.groupId);
      if (!og) continue;
      const os = og.slots[ref.slotIdx];
      if (!os) continue;
      if (Math.abs(slot.y - os.y) < ANTI_OVERLAP_DY && Math.hypot(slot.x - os.x, slot.z - os.z) < ANTI_OVERLAP_DIST) {
        return otherId;
      }
    }
    return null;
  }

  function release(occupantId) {
    if (!occupantId) return null;
    const ref = occupantMap.get(occupantId);
    if (!ref) return null;
    const g = groups.get(ref.groupId);
    if (g && g.occupants[ref.slotIdx] === occupantId) {
      g.occupants[ref.slotIdx] = null;
    }
    occupantMap.delete(occupantId);
    return { groupId: ref.groupId, slotIdx: ref.slotIdx };
  }

  function releaseByPrefix(prefix) {
    if (typeof prefix !== 'string' || !prefix) return 0;
    const toRelease = [];
    for (const id of occupantMap.keys()) {
      if (id.startsWith(prefix)) toRelease.push(id);
    }
    for (const id of toRelease) release(id);
    return toRelease.length;
  }

  function applyCachedRemoteLocksForGroup(group) {
    if (!group.mmoKey) return;
    const locks = remoteLockCache.get(group.mmoKey);
    if (!locks || !locks.length) return;
    for (const lk of locks) {
      if (localPlayerId && lk.pid === localPlayerId) continue;
      if (lk.slot < 0 || lk.slot >= group.slots.length) continue;
      const occId = lk.pid ? `remote:${lk.pid}` : `remote:anon:${lk.key}:${lk.slot}`;
      const existing = group.occupants[lk.slot];
      if (existing && existing !== occId) {
        // Khoá từ máy chủ cho người chơi thật được ưu tiên hơn NPC nội bộ
        if (existing.startsWith('npc:')) release(existing);
        else continue;
      }
      if (occupantMap.has(occId)) release(occId);
      group.occupants[lk.slot] = occId;
      occupantMap.set(occId, { groupId: group.id, slotIdx: lk.slot });
    }
  }

  function unregisterSeatGroup(groupId) {
    const g = groups.get(groupId);
    if (!g) return false;
    for (let i = 0; i < g.occupants.length; i++) {
      const occId = g.occupants[i];
      if (occId) {
        const ref = occupantMap.get(occId);
        if (ref && ref.groupId === groupId && ref.slotIdx === i) occupantMap.delete(occId);
        g.occupants[i] = null;
      }
    }
    if (g.mmoKey && mmoKeyToId.get(g.mmoKey) === groupId) {
      mmoKeyToId.delete(g.mmoKey);
    }
    groups.delete(groupId);
    return true;
  }

  function registerSeatGroup(def) {
    if (!def || typeof def.id !== 'string' || !def.id) {
      throw new Error('registerSeatGroup: def.id phải là chuỗi không rỗng');
    }
    if (!Array.isArray(def.slots) || def.slots.length === 0) {
      throw new Error(`registerSeatGroup(${def.id}): slots phải có ít nhất 1 chỗ`);
    }
    if (groups.has(def.id)) unregisterSeatGroup(def.id);

    const pose = normalizePose(def.pose);
    const slots = def.slots.slice(0, MAX_GROUP_CAPACITY).map((s) => normalizeSlot(s, pose));
    const mmoKey = def.mmoKey === undefined ? def.id : (def.mmoKey || null);
    const group = {
      id: def.id,
      label: typeof def.label === 'string' && def.label ? def.label : 'Chỗ ngồi',
      pose,
      scope: typeof def.scope === 'string' && def.scope ? def.scope : 'world',
      slots,
      occupants: new Array(slots.length).fill(null),
      mmoKey,
      legacyIdx: Number.isInteger(def.legacyIdx) ? def.legacyIdx : null,
    };
    groups.set(group.id, group);
    if (mmoKey) mmoKeyToId.set(mmoKey, group.id);
    applyCachedRemoteLocksForGroup(group);
    return group;
  }

  function registerBench({
    id,
    label = 'Ghế dài',
    pose = 'bench',
    scope = 'world',
    cx = 0,
    cy = 0,
    cz = 0,
    facing = 0,
    width = 2.0,
    capacity = 3,
    seatY = 0.45,
    standOffset = 0.85,
    mmoKey,
    legacyIdx,
  }) {
    const slots = makeBenchSlots({ cx, cy, cz, facing, width, capacity, seatY, standOffset });
    return registerSeatGroup({ id, label, pose, scope, slots, mmoKey, legacyIdx });
  }

  function registerSingleSeat({
    id,
    label = 'Ghế ngồi',
    pose = 'chair',
    scope = 'world',
    x = 0,
    y = 0,
    z = 0,
    facing = 0,
    seatY = 0.45,
    standOffset = 0.85,
    mmoKey,
    legacyIdx,
  }) {
    const slots = makeSingleSlot({ x, y, z, facing, seatY, standOffset });
    return registerSeatGroup({ id, label, pose, scope, slots, mmoKey, legacyIdx });
  }

  function registerArcSeats({
    id,
    label = 'Bồ đoàn',
    pose = 'cushion',
    scope = 'world',
    cx = 0,
    cy = 0,
    cz = 0,
    radius = 2.0,
    count = 6,
    startAngle = 0,
    endAngle = Math.PI * 2,
    faceCenter = true,
    seatY = 0.14,
    standOffset = 0.75,
    mmoKey,
    legacyIdx,
  }) {
    const slots = makeArcSlots({ cx, cy, cz, radius, count, startAngle, endAngle, faceCenter, seatY, standOffset });
    return registerSeatGroup({ id, label, pose, scope, slots, mmoKey, legacyIdx });
  }

  function occupy(groupId, occupantId, { nearX, nearZ, preferredSlot } = {}) {
    const group = groups.get(groupId);
    if (!group) {
      return { ok: false, reason: 'not_found', occupied: 0, capacity: 0, group: null };
    }
    if (typeof occupantId !== 'string' || !occupantId) {
      return { ok: false, reason: 'invalid_occupant', occupied: 0, capacity: group.slots.length, group };
    }

    const capacity = group.slots.length;
    let directFreeCount = 0;
    let blockedByOverlapCount = 0;
    const usableIndices = [];

    for (let i = 0; i < capacity; i++) {
      const cur = group.occupants[i];
      if (cur !== null && cur !== occupantId) continue;
      directFreeCount++;
      if (isSlotSpatiallyBlocked(group.slots[i], occupantId)) {
        blockedByOverlapCount++;
        continue;
      }
      usableIndices.push(i);
    }

    const occupiedNow = group.occupants.reduce((acc, v) => acc + (v !== null ? 1 : 0), 0);

    if (usableIndices.length === 0) {
      const reason = directFreeCount === 0
        ? (capacity === 1 ? 'taken' : 'full')
        : (blockedByOverlapCount > 0 ? 'overlap' : (capacity === 1 ? 'taken' : 'full'));
      return { ok: false, reason, occupied: occupiedNow, capacity, group };
    }

    // Chọn chỗ: ưu tiên `preferredSlot` nếu hợp lệ & còn trống; không thì gần `(nearX, nearZ)` nhất; cuối cùng chỉ số nhỏ nhất.
    let chosenIdx = -1;
    if (Number.isInteger(preferredSlot) && usableIndices.includes(preferredSlot)) {
      chosenIdx = preferredSlot;
    } else if (Number.isFinite(nearX) && Number.isFinite(nearZ)) {
      let bestDist = Infinity;
      for (const idx of usableIndices) {
        const s = group.slots[idx];
        const d = Math.hypot(s.x - nearX, s.z - nearZ);
        if (d < bestDist - 1e-9) {
          bestDist = d;
          chosenIdx = idx;
        }
      }
    } else {
      chosenIdx = usableIndices[0];
    }

    // Tự động trả chỗ cũ nếu `occupantId` đang ngồi ở nơi khác (mỗi nhân vật chỉ ngồi tối đa 1 chỗ).
    const prev = occupantMap.get(occupantId);
    if (prev && (prev.groupId !== groupId || prev.slotIdx !== chosenIdx)) {
      release(occupantId);
    }

    group.occupants[chosenIdx] = occupantId;
    occupantMap.set(occupantId, { groupId, slotIdx: chosenIdx });
    const occupiedAfter = group.occupants.reduce((acc, v) => acc + (v !== null ? 1 : 0), 0);

    return {
      ok: true,
      groupId,
      group,
      slotIdx: chosenIdx,
      slot: group.slots[chosenIdx],
      occupied: occupiedAfter,
      capacity,
    };
  }

  function setLocalPlayerId(pid) {
    localPlayerId = typeof pid === 'string' && pid ? pid : null;
  }

  function getLocalPlayerId() {
    return localPlayerId;
  }

  function syncRemoteLocks(locks, localPidOverride) {
    const myPid = typeof localPidOverride === 'string'
      ? localPidOverride
      : (localPidOverride && typeof localPidOverride === 'object' && typeof localPidOverride.localPid === 'string'
        ? localPidOverride.localPid
        : localPlayerId);

    // Xoá toàn bộ khoá từ xa cũ trước khi áp bản mới nhất từ máy chủ
    releaseByPrefix('remote:');
    remoteLockCache.clear();

    if (!Array.isArray(locks) || locks.length === 0) return;

    for (const raw of locks) {
      const lk = normalizeLockEntry(raw);
      if (!lk) continue;
      if (myPid && lk.pid === myPid) continue;

      let arr = remoteLockCache.get(lk.key);
      if (!arr) { arr = []; remoteLockCache.set(lk.key, arr); }
      arr.push(lk);

      const groupId = mmoKeyToId.get(lk.key) ?? (groups.has(lk.key) ? lk.key : null);
      if (!groupId) continue;
      const group = groups.get(groupId);
      if (!group || lk.slot < 0 || lk.slot >= group.slots.length) continue;

      const occId = lk.pid ? `remote:${lk.pid}` : `remote:anon:${lk.key}:${lk.slot}`;
      const existing = group.occupants[lk.slot];
      if (existing && existing !== occId) {
        if (existing.startsWith('npc:')) release(existing);
        else continue;
      }
      if (occupantMap.has(occId)) release(occId);
      group.occupants[lk.slot] = occId;
      occupantMap.set(occId, { groupId: group.id, slotIdx: lk.slot });
    }
  }

  function clearScope(scope) {
    if (typeof scope !== 'string' || !scope) return 0;
    const toRemove = [];
    for (const [id, g] of groups) {
      if (g.scope === scope) toRemove.push(id);
    }
    for (const id of toRemove) unregisterSeatGroup(id);
    return toRemove.length;
  }

  function findNearestSeat(x, y, z, { maxDist = 2.6, maxDy = 1.4, ignoreOccupantId = null } = {}) {
    const px = Number(x) || 0;
    const py = Number(y) || 0;
    const pz = Number(z) || 0;

    let bestGroup = null;
    let bestGroupDist = Infinity;

    for (const group of groups.values()) {
      let minD = Infinity;
      for (let i = 0; i < group.slots.length; i++) {
        const s = group.slots[i];
        if (Math.abs(s.y - py) > maxDy) continue;
        const d = Math.hypot(s.x - px, s.z - pz);
        if (d < minD) minD = d;
      }
      if (minD <= maxDist && minD < bestGroupDist) {
        bestGroupDist = minD;
        bestGroup = group;
      }
    }

    if (!bestGroup) return null;

    const capacity = bestGroup.slots.length;
    let occupiedCount = 0;
    let freeCount = 0;
    let bestSlotIdx = -1;
    let bestFreeDist = Infinity;

    for (let i = 0; i < capacity; i++) {
      const occ = bestGroup.occupants[i];
      if (occ !== null) occupiedCount++;
      const directlyFree = occ === null || (ignoreOccupantId && occ === ignoreOccupantId);
      if (directlyFree && !isSlotSpatiallyBlocked(bestGroup.slots[i], ignoreOccupantId)) {
        freeCount++;
        const s = bestGroup.slots[i];
        const d = Math.hypot(s.x - px, s.z - pz);
        if (d < bestFreeDist) {
          bestFreeDist = d;
          bestSlotIdx = i;
        }
      }
    }

    return {
      group: bestGroup,
      dist: bestGroupDist,
      freeCount,
      occupiedCount,
      capacity,
      isFull: freeCount === 0,
      bestSlotIdx,
    };
  }

  function getOccupantSeat(occupantId) {
    if (!occupantId) return null;
    const ref = occupantMap.get(occupantId);
    if (!ref) return null;
    const group = groups.get(ref.groupId);
    if (!group) return null;
    return {
      group,
      slot: group.slots[ref.slotIdx],
      slotIdx: ref.slotIdx,
    };
  }

  function getGroupStatus(groupId) {
    const group = groups.get(groupId);
    if (!group) return null;
    const capacity = group.slots.length;
    const occupied = group.occupants.reduce((acc, v) => acc + (v !== null ? 1 : 0), 0);
    const free = capacity - occupied;
    return {
      capacity,
      occupied,
      free,
      isFull: free === 0,
      occupants: [...group.occupants],
    };
  }

  function getSeatGroup(groupId) {
    return groups.get(groupId) || null;
  }

  function listSeatGroups(scope = null) {
    if (!scope) return [...groups.values()];
    const out = [];
    for (const g of groups.values()) if (g.scope === scope) out.push(g);
    return out;
  }

  function resetAll() {
    groups.clear();
    mmoKeyToId.clear();
    occupantMap.clear();
    remoteLockCache.clear();
    localPlayerId = null;
  }

  return {
    registerSeatGroup,
    registerBench,
    registerSingleSeat,
    registerArcSeats,
    unregisterSeatGroup,
    getSeatGroup,
    listSeatGroups,
    occupy,
    release,
    releaseByPrefix,
    setLocalPlayerId,
    getLocalPlayerId,
    syncRemoteLocks,
    clearScope,
    findNearestSeat,
    getOccupantSeat,
    getGroupStatus,
    resetAll,
  };
}

/** Tạo chuỗi gợi ý tiếng Việt cho UI khi người chơi đứng gần chỗ ngồi. */
export function formatSeatPrompt(hit) {
  if (!hit || !hit.group) return '';
  const { group, freeCount, occupiedCount, capacity, isFull } = hit;
  if (isFull) {
    if (capacity === 1) return `🪑 ${group.label} — Chỗ này đã có người ngồi`;
    return `🪑 ${group.label} — Đã hết chỗ ngồi (${occupiedCount}/${capacity})`;
  }
  if (capacity > 1) return `🪑 Ngồi xuống · ${group.label} (còn ${freeCount}/${capacity} chỗ)`;
  return `🪑 Ngồi xuống · ${group.label}`;
}

// Singleton dùng chung toàn game
const defaultRegistry = createSeatRegistry();

export const registerSeatGroup = (...a) => defaultRegistry.registerSeatGroup(...a);
export const registerBench = (...a) => defaultRegistry.registerBench(...a);
export const registerSingleSeat = (...a) => defaultRegistry.registerSingleSeat(...a);
export const registerArcSeats = (...a) => defaultRegistry.registerArcSeats(...a);
export const unregisterSeatGroup = (...a) => defaultRegistry.unregisterSeatGroup(...a);
export const getSeatGroup = (...a) => defaultRegistry.getSeatGroup(...a);
export const listSeatGroups = (...a) => defaultRegistry.listSeatGroups(...a);
export const occupy = (...a) => defaultRegistry.occupy(...a);
export const release = (...a) => defaultRegistry.release(...a);
export const releaseByPrefix = (...a) => defaultRegistry.releaseByPrefix(...a);
export const setLocalPlayerId = (...a) => defaultRegistry.setLocalPlayerId(...a);
export const getLocalPlayerId = (...a) => defaultRegistry.getLocalPlayerId(...a);
export const syncRemoteLocks = (...a) => defaultRegistry.syncRemoteLocks(...a);
export const clearScope = (...a) => defaultRegistry.clearScope(...a);
export const findNearestSeat = (...a) => defaultRegistry.findNearestSeat(...a);
export const getOccupantSeat = (...a) => defaultRegistry.getOccupantSeat(...a);
export const getGroupStatus = (...a) => defaultRegistry.getGroupStatus(...a);
export const resetAll = (...a) => defaultRegistry.resetAll(...a);
