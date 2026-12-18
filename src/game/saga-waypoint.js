// ============================================================================
//  HÀNH TRÌNH LIÊN HOÀN — Bộ định tuyến không gian đa tầng & toán học góc lái.
//  Mô-đun dữ liệu & toán học thuần ESM (không phụ thuộc đồ họa 3D hay DOM):
//  nạp trực tiếp trong Node.js, bản đồ 2D/3D, HUD dẫn đường và bảng Địa điểm.
// ============================================================================

import { ROOMS, SKY_UP, SKY_ARRIVE } from './world.js';
import { roomByKey, roomAtDyn, exitOf } from './rooms.js';
import { doorOfRoom } from './homes.js';
import { THIEN_THE, inHeaven as checkInHeaven, HEAVEN } from './heaven.js';
import { estateByH } from './mansions.js';
import { formatElementVi } from './saga-state.js';

export const PORTALS = Object.freeze({
  VAN_THANG_UP:       Object.freeze({ x: SKY_UP.x,    y: 0,   z: SKY_UP.z + 1, label: 'Bước lên Vân Thang lên Thiên Bàn' }),
  THIEN_BAN_DOWN:     Object.freeze({ x: 0,           y: 460, z: 245,          label: 'Hạ Vân Thang về Sơn Môn' }),
  THIEN_THE_UP:       Object.freeze({ x: THIEN_THE.x, y: 0,   z: THIEN_THE.z,  label: 'Bước lên Thiên Thê lên Cửu Trọng Thiên' }),
  NAM_THIEN_MON_DOWN: Object.freeze({ x: 5526,        y: 0,   z: 2082,         label: 'Hạ phàm qua Nam Thiên Môn' }),
  CMINE_ENTER:        Object.freeze({ x: 244,         y: 0,   z: 144,          label: 'Tới cửa mỏ vào Bếp công trường' }),
  CMINE_EXIT_CART:    Object.freeze({ x: 4831.6,      y: 0,   z: 356,          label: 'Ra xe goòng về cửa mỏ' }),
  SON_MON_START:      Object.freeze({ x: 3,           y: 0,   z: 43,           label: 'Sân Sơn Môn' }),
});

// Bảng 10 phòng cố định khớp tuyệt đối 6 điện thờ trong world.js và 4 tĩnh thất trên mây VILLA_ROOMS
export const FIXED_ROOM_PORTALS = Object.freeze({
  chinhdien:      Object.freeze({ door: Object.freeze({ x: 0,     y: 0,   z: -84,   layer: 'mortal' }), exit: Object.freeze({ x: 4591, y: 0, z: 12.8 }) }),
  vanxuong:       Object.freeze({ door: Object.freeze({ x: 15.5,  y: 0,   z: -245,  layer: 'mortal' }), exit: Object.freeze({ x: 4691, y: 0, z: 8.8  }) }),
  daumau:         Object.freeze({ door: Object.freeze({ x: 245,   y: 0,   z: 15.5,  layer: 'mortal' }), exit: Object.freeze({ x: 4791, y: 0, z: 8.8  }) }),
  laoquan:        Object.freeze({ door: Object.freeze({ x: -245,  y: 0,   z: -15.5, layer: 'mortal' }), exit: Object.freeze({ x: 4891, y: 0, z: 8.8  }) }),
  vanmenh:        Object.freeze({ door: Object.freeze({ x: -38.6, y: 0,   z: -40,   layer: 'mortal' }), exit: Object.freeze({ x: 4991, y: 0, z: 34.8 }) }),
  thaitue:        Object.freeze({ door: Object.freeze({ x: 38.6,  y: 0,   z: -40,   layer: 'mortal' }), exit: Object.freeze({ x: 4941, y: 0, z: 10.8 }) }),
  villa_daisanh:  Object.freeze({ door: Object.freeze({ x: -139,  y: 460, z: -33,   layer: 'sky'    }), exit: Object.freeze({ x: 5091, y: 0, z: 10.8 }) }),
  villa_thuca:    Object.freeze({ door: Object.freeze({ x: -490,  y: 460, z: -274,  layer: 'sky'    }), exit: Object.freeze({ x: 5191, y: 0, z: 6.8  }) }),
  villa_thiendan: Object.freeze({ door: Object.freeze({ x: -38,   y: 460, z: 614,   layer: 'sky'    }), exit: Object.freeze({ x: 5301, y: 0, z: 6.8  }) }),
  villa_tieuquan: Object.freeze({ door: Object.freeze({ x: -661,  y: 460, z: 432,   layer: 'sky'    }), exit: Object.freeze({ x: 5391, y: 0, z: 3.8  }) }),
});

// Đài trung chuyển hai chiều Hạc Vân Đài cho toàn bộ 4 đảo ngoại không cầu trên Thiên Bàn (y = 460)
export const SKY_CRANE_SHUTTLES = Object.freeze({
  hub:       Object.freeze({ x: 0,     y: 460, z: 205, label: 'Đài Hạc Vân Thiên Bàn' }),
  thienquan: Object.freeze({ x: -628,  y: 460, z: 412, center: Object.freeze({ x: -640,  z: 420 }), r: 135, label: 'Hạc Vân Đài Thiền Quán' }),
  ansi:      Object.freeze({ x: 632,   y: 460, z: 414, center: Object.freeze({ x: 640,   z: 420 }), r: 95,  label: 'Hạc Vân Đài Ẩn Sĩ' }),
  duocvien:  Object.freeze({ x: 1282,  y: 460, z: 64,  center: Object.freeze({ x: 1290,  z: 60  }), r: 95,  label: 'Hạc Vân Đài Dược Viên' }),
  vancanh:   Object.freeze({ x: -1282, y: 460, z: 64,  center: Object.freeze({ x: -1290, z: 60  }), r: 95,  label: 'Hạc Vân Đài Vân Cảnh' }),
});

// Neo sân trong Tiên Phủ theo Dụng Thần: 4 phủ ngoài (284, 290, 288, 286) cách tâm phủ 283 (5526, 1750)
// đúng 660m (> 655m > T_NEAR = 640m) để tuyệt đối không dựng đồng thời 2 Tiên Phủ gây tràn RAM iOS.
export const TIEN_PHU_COURTYARD_ANCHORS = Object.freeze({
  Moc: Object.freeze({
    h: 284, elementVi: 'Mộc', name: 'Thương Thiên Phủ', towerName: 'Thiên Thủ Các', deckY: 53.0,
    center: Object.freeze({ x: 6426, z: 1750 }), gate: Object.freeze({ x: 6161.5, z: 1750 }),
    anchor: Object.freeze({ x: 6186, y: 0, z: 1750 }),
  }),
  Hoa: Object.freeze({
    h: 290, elementVi: 'Hỏa', name: 'Viêm Thiên Phủ', towerName: 'Điện Các Phương Nam', deckY: 52.85,
    center: Object.freeze({ x: 5526, z: 2650 }), gate: Object.freeze({ x: 5526, z: 2385.5 }),
    anchor: Object.freeze({ x: 5526, y: 0, z: 2410 }),
  }),
  Tho: Object.freeze({
    h: 283, elementVi: 'Thổ', name: 'Quân Thiên Phủ', towerName: 'Thiên Tượng Lâu', deckY: 54.5,
    center: Object.freeze({ x: 5526, z: 1750 }), gate: Object.freeze({ x: 5526, z: 2014.5 }),
    anchor: Object.freeze({ x: 5526, y: 0, z: 1990 }),
  }),
  Kim: Object.freeze({
    h: 288, elementVi: 'Kim', name: 'Hạo Thiên Phủ', towerName: 'Thánh Điện Tháp', deckY: 52.4,
    center: Object.freeze({ x: 4626, z: 1750 }), gate: Object.freeze({ x: 4890.5, z: 1750 }),
    anchor: Object.freeze({ x: 4866, y: 0, z: 1750 }),
  }),
  Thuy: Object.freeze({
    h: 286, elementVi: 'Thủy', name: 'Huyền Thiên Phủ', towerName: 'Tháp Lâu Đài Bắc', deckY: 52.5,
    center: Object.freeze({ x: 5526, z: 850 }), gate: Object.freeze({ x: 5526, z: 1114.5 }),
    anchor: Object.freeze({ x: 5526, y: 0, z: 1090 }),
  }),
});

const ELEMENT_KEY_BY_VI = Object.freeze({
  'Mộc': 'Moc',
  'Hỏa': 'Hoa',
  'Thổ': 'Tho',
  'Kim': 'Kim',
  'Thủy': 'Thuy',
});

const OUTER_SHUTTLE_KEYS = Object.freeze(['thienquan', 'ansi', 'duocvien', 'vancanh']);
const DIR8_VI = Object.freeze(['Bắc', 'Đông Bắc', 'Đông', 'Đông Nam', 'Nam', 'Tây Nam', 'Tây', 'Tây Bắc']);

const FIXED_ROOM_BOXES = Object.freeze([
  { id: 'chinhdien',      x: 4591, z: 0, hw: 18, hd: 15 },
  { id: 'vanxuong',       x: 4691, z: 0, hw: 13, hd: 11 },
  { id: 'daumau',         x: 4791, z: 0, hw: 13, hd: 11 },
  { id: 'laoquan',        x: 4891, z: 0, hw: 13, hd: 11 },
  { id: 'thaitue',        x: 4941, z: 0, hw: 15, hd: 13 },
  { id: 'vanmenh',        x: 4991, z: 0, hw: 11, hd: 37 },
  { id: 'villa_daisanh',  x: 5091, z: 0, hw: 16, hd: 13 },
  { id: 'villa_thuca',    x: 5191, z: 0, hw: 10, hd: 9  },
  { id: 'villa_thiendan', x: 5301, z: 0, hw: 11, hd: 9  },
  { id: 'villa_tieuquan', x: 5391, z: 0, hw: 7.5, hd: 6 },
]);

const round2 = (n) => Math.round(n * 100) / 100;

export function isSkyVillaRoom(roomKey) {
  return typeof roomKey === 'string' && roomKey.startsWith('villa_');
}

export function outerSkyIslandAt(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  for (let i = 0; i < OUTER_SHUTTLE_KEYS.length; i++) {
    const key = OUTER_SHUTTLE_KEYS[i];
    const s = SKY_CRANE_SHUTTLES[key];
    if (Math.hypot(x - s.center.x, z - s.center.z) <= s.r) {
      return { key, ...s };
    }
  }
  return null;
}

function inferRoomKeyAt(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || x <= 4306) return null;
  for (let i = 0; i < FIXED_ROOM_BOXES.length; i++) {
    const b = FIXED_ROOM_BOXES[i];
    if (Math.abs(x - b.x) <= b.hw && Math.abs(z - b.z) <= b.hd) return b.id;
  }
  const dyn = roomAtDyn(x, z);
  return dyn ? dyn.key : null;
}

export function resolveRoomExit(roomKey) {
  if (!roomKey || typeof roomKey !== 'string') return null;
  const fixed = FIXED_ROOM_PORTALS[roomKey];
  if (fixed) return { x: fixed.exit.x, y: fixed.exit.y, z: fixed.exit.z };
  const worldRoom = ROOMS.find((r) => r.id === roomKey);
  if (worldRoom) {
    return {
      x: worldRoom.origin.x,
      y: 0,
      z: round2(worldRoom.origin.z + worldRoom.d / 2 - 1.2),
    };
  }
  const dyn = roomByKey(roomKey);
  if (!dyn) return null;
  const ex = exitOf(dyn);
  return { x: ex.x, y: 0, z: ex.z };
}

export function resolveRoomDoor(roomKey) {
  if (!roomKey || typeof roomKey !== 'string') return null;
  const fixed = FIXED_ROOM_PORTALS[roomKey];
  if (fixed) {
    return {
      x: fixed.door.x,
      y: fixed.door.y,
      z: fixed.door.z,
      layer: fixed.door.layer,
    };
  }
  const worldRoom = ROOMS.find((r) => r.id === roomKey);
  if (worldRoom?.door) {
    const layer = isSkyVillaRoom(roomKey) ? 'sky' : 'mortal';
    return {
      x: worldRoom.door.x,
      y: layer === 'sky' ? SKY_ARRIVE.y : 0,
      z: worldRoom.door.z,
      layer,
    };
  }
  const info = doorOfRoom(roomKey);
  if (!info?.door) return null;
  return { x: info.door.x, y: 0, z: info.door.z, layer: 'mortal' };
}

/**
 * Tính tọa độ Thang phép tất định và neo sân trong (> 655m cách tâm 283 với phủ ngoài)
 * trực tiếp từ estateByH(estateH) mà không cần chờ mansion3d dựng bất đồng bộ.
 */
export function resolveTienPhuLift(estateH) {
  if (!Number.isFinite(estateH)) return null;
  const m = estateByH(Math.trunc(estateH));
  if (!m || !m.heaven || !m.tp?.tower?.spec) return null;
  const sp = m.tp.tower.spec;
  const liftPos = m.toWorld(m.tp.tower.x + sp.pad.x, m.tp.tower.z + sp.pad.z);
  // Lùi 20m vào trong sân chính (lz = 240 trên phủ 520×520, HD = 260) -> cách tâm 283 đúng 660m (> 655m)
  const rawAnchor = m.toWorld(0, 240);
  return {
    x: round2(liftPos.x),
    z: round2(liftPos.z),
    gate: { x: round2(m.gate.x), z: round2(m.gate.z) },
    anchor: { x: round2(rawAnchor.x), y: 0, z: round2(rawAnchor.z) },
  };
}

/**
 * Tra cứu neo sân trong Tiên Phủ theo Dụng thần ('Mộc'|'Hỏa'|'Thổ'|'Kim'|'Thủy') hoặc mã phủ h (283..291).
 * Mọi phủ ngoài đều đảm bảo khoảng cách tới tâm phủ 283 (5526, 1750) >= 660m (> 655m).
 */
export function resolveTienPhuAnchor(wxOrEstateH) {
  if (typeof wxOrEstateH === 'number' && Number.isFinite(wxOrEstateH)) {
    const h = Math.trunc(wxOrEstateH);
    const byEl = Object.values(TIEN_PHU_COURTYARD_ANCHORS).find((item) => item.h === h);
    const lift = resolveTienPhuLift(h);
    if (byEl && lift) {
      return { ...byEl, lift: { x: lift.x, z: lift.z } };
    }
    const m = estateByH(h);
    if (!m || !m.heaven || !lift) return null;
    return {
      h: m.h,
      elementVi: formatElementVi(m.wx),
      name: m.name,
      center: { x: m.x, z: m.z },
      gate: lift.gate,
      anchor: lift.anchor,
      lift: { x: lift.x, z: lift.z },
    };
  }
  const elVi = formatElementVi(wxOrEstateH);
  const key = ELEMENT_KEY_BY_VI[elVi] || 'Tho';
  const spec = TIEN_PHU_COURTYARD_ANCHORS[key] || TIEN_PHU_COURTYARD_ANCHORS.Tho;
  const lift = resolveTienPhuLift(spec.h);
  return {
    ...spec,
    lift: lift ? { x: lift.x, z: lift.z } : { x: spec.center.x, z: spec.center.z },
  };
}

export const tienPhuCourtyardAnchor = resolveTienPhuAnchor;

export function fastTravelBlockReason(flags = {}) {
  if (!flags || typeof flags !== 'object') return null;
  if (flags.servingLaw || flags.servingSentence) {
    return 'Đang thụ án — hãy làm việc hoặc gặp Cai Ngục / Giám Mỏ trước.';
  }
  if (flags.workCarrying || flags.careerCarrying || flags.waterCarrying) {
    return 'Đang mang hàng trên tay — hãy giao xong hoặc đặt xuống trước khi đi nhanh.';
  }
  if (flags.aboardBoat) {
    return 'Đang ở trên thuyền — hãy cập bến và trả thuyền trước khi đi nhanh.';
  }
  return null;
}

function isCtxObject(v) {
  if (!v || typeof v !== 'object') return false;
  return (
    'playerX' in v ||
    'playerZ' in v ||
    'playerWorld' in v ||
    'servingSentence' in v ||
    'servingLaw' in v ||
    ('curRoomKey' in v && !('roomKey' in v) && !('x' in v))
  );
}

function nearestTienPhuH(x, z) {
  let bestH = null;
  let bestDist = Infinity;
  for (let h = 283; h <= 291; h++) {
    const m = estateByH(h);
    if (!m) continue;
    const d = Math.hypot(x - m.x, z - m.z);
    if (d < bestDist) {
      bestDist = d;
      bestH = h;
    }
  }
  return bestDist <= 340 ? bestH : null;
}

/**
 * Phân giải mục tiêu bất kỳ thành bước dẫn đường kế tiếp hợp lệ theo không gian hiện tại.
 * Chấp nhận linh hoạt cả thứ tự chuẩn Blueprint `(target, ctx)` lẫn `(ctx, target)`.
 */
export function resolveWaypoint(target, ctx) {
  let rawTarget = target;
  let rawCtx = ctx;
  if (isCtxObject(target) && !isCtxObject(ctx)) {
    rawCtx = target;
    rawTarget = ctx;
  }
  if (!rawTarget || typeof rawTarget !== 'object') return null;
  const c = rawCtx && typeof rawCtx === 'object' ? rawCtx : {};

  const px = Number(c.playerX ?? c.playerWorld?.x ?? c.player?.x ?? 0);
  const py = Number(c.playerY ?? c.playerWorld?.y ?? c.player?.y ?? 0);
  const pz = Number(c.playerZ ?? c.playerWorld?.z ?? c.player?.z ?? 0);
  const playerInHeaven = Boolean(c.inHeaven) || checkInHeaven(px, pz);

  const inJailNow  = !playerInHeaven && Math.abs(px - 4506) <= 24 && Math.abs(pz - 330) <= 19;
  const inMineNow  = !playerInHeaven && Math.abs(px - 4736) <= 49 && Math.abs(pz - 340) <= 38;
  const inCMineNow = !playerInHeaven && Math.abs(px - 4851) <= 29 && Math.abs(pz - 340) <= 28;

  const curRoomKey = c.curRoomKey || (!playerInHeaven && !inJailNow && !inMineNow && !inCMineNow ? inferRoomKeyAt(px, pz) : null);
  // C-B-R1: Bắt buộc kiểm tra inSkyVilla TRƯỚC inRoomStrip vì phòng villa_* có origin.x = 5091..5391 > 4306
  const inSkyVilla = isSkyVillaRoom(curRoomKey);
  const inRoomStrip = (px > 4306 || Boolean(curRoomKey && !inSkyVilla)) && !playerInHeaven;
  const onSky = !playerInHeaven && (inSkyVilla || (!inRoomStrip && py >= 380));
  const canFly = Boolean(c.canFly || c.flying);

  // 0. Đang thụ án Thiên Lao / Khoáng Sơn -> khóa cứng trong khu thụ án
  if (c.servingSentence || c.servingLaw || inJailNow || inMineNow) {
    if (inMineNow || c.sentenceKind === 'mine') {
      return { x: 4736, y: 0, z: 372.2, label: 'Gặp Giám Mỏ Khoáng Sơn', stepKind: 'law_lock', layer: 'mortal' };
    }
    return { x: 4506, y: 0, z: 343, label: 'Gặp Cai Ngục Thiên Lao', stepKind: 'law_lock', layer: 'mortal' };
  }

  // Chuẩn hóa mục tiêu nếu chỉ truyền tiên phủ hoặc phòng mà chưa truyền tọa độ (x, z)
  let baseTarget = rawTarget;
  if ((!Number.isFinite(baseTarget.x) || !Number.isFinite(baseTarget.z)) && !baseTarget.roomKey) {
    if (baseTarget.tienPhuYong != null || (Number.isFinite(baseTarget.estateH) && baseTarget.estateH >= 283)) {
      const tp = resolveTienPhuAnchor(baseTarget.estateH ?? baseTarget.tienPhuYong);
      if (tp) {
        baseTarget = {
          ...baseTarget,
          x: tp.anchor.x,
          y: baseTarget.y ?? 0,
          z: tp.anchor.z,
          estateH: tp.h,
          layer: 'heaven',
          label: baseTarget.label || tp.name,
        };
      }
    } else if (Number.isFinite(baseTarget.estateH)) {
      const est = estateByH(Math.trunc(baseTarget.estateH));
      if (est?.gate) {
        baseTarget = {
          ...baseTarget,
          x: est.gate.x,
          y: baseTarget.y ?? 0,
          z: est.gate.z,
          layer: est.heaven ? 'heaven' : 'mortal',
          label: baseTarget.label || est.name,
        };
      }
    }
  }

  if (!baseTarget.roomKey && (!Number.isFinite(baseTarget.x) || !Number.isFinite(baseTarget.z))) {
    return null;
  }

  const targetInCMine =
    !baseTarget.roomKey &&
    Number.isFinite(baseTarget.x) &&
    Number.isFinite(baseTarget.z) &&
    Math.abs(baseTarget.x - 4851) <= 29 &&
    Math.abs(baseTarget.z - 340) <= 28;

  // 1. Ra / vào khu mỏ dân sự CMINE qua xe goòng (4831.6, 0, 356) <-> cửa mỏ MOUT (244, 0, 144)
  if (inCMineNow && !targetInCMine) {
    return { ...PORTALS.CMINE_EXIT_CART, stepKind: 'exit_cmine', layer: 'mortal' };
  }
  if (inCMineNow && targetInCMine) {
    return {
      x: baseTarget.x,
      y: baseTarget.y ?? 0,
      z: baseTarget.z,
      label: baseTarget.label || 'Bếp công trường',
      stepKind: 'direct',
      layer: 'mortal',
    };
  }
  if (!inCMineNow && targetInCMine) {
    if (playerInHeaven) {
      return { ...PORTALS.NAM_THIEN_MON_DOWN, stepKind: 'portal_heaven_down', layer: 'heaven' };
    }
    if (inSkyVilla) {
      const ex = resolveRoomExit(curRoomKey);
      if (ex) return { ...ex, label: 'Bước ra sân Đảo Nổi', stepKind: 'exit_room', layer: 'sky' };
    }
    if (onSky) {
      const pOuter = outerSkyIslandAt(px, pz);
      if (pOuter && !canFly) {
        return {
          x: pOuter.x,
          y: 460,
          z: pOuter.z,
          label: `${pOuter.label} · về Thiên Bàn`,
          stepKind: 'crane_to_hub',
          layer: 'sky',
          requiresShuttle: true,
        };
      }
      return { ...PORTALS.THIEN_BAN_DOWN, stepKind: 'portal_sky_down', layer: 'sky' };
    }
    if (inRoomStrip && curRoomKey) {
      const ex = resolveRoomExit(curRoomKey);
      if (ex) return { ...ex, label: 'Bước ra cửa phòng', stepKind: 'exit_room', layer: 'mortal' };
    }
    return { ...PORTALS.CMINE_ENTER, stepKind: 'enter_cmine', layer: 'mortal' };
  }

  // 2. Đang đứng ngay trong cùng phòng với mục tiêu -> dẫn thẳng tới trạm / nhân vật nội thất
  if (baseTarget.roomKey && curRoomKey === baseTarget.roomKey) {
    const fallbackEx = resolveRoomExit(curRoomKey);
    return {
      x: Number.isFinite(baseTarget.x) ? baseTarget.x : (fallbackEx?.x ?? px),
      y: baseTarget.y ?? 0,
      z: Number.isFinite(baseTarget.z) ? baseTarget.z : (fallbackEx?.z ?? pz),
      label: baseTarget.label || 'Điểm mục tiêu trong phòng',
      stepKind: 'direct',
      layer: inSkyVilla ? 'sky' : 'mortal',
    };
  }

  // 3. Nếu mục tiêu nằm trong phòng mà người chơi ở ngoài phòng đó -> đổi sang cửa ngoài của phòng
  let effTarget = baseTarget;
  if (baseTarget.roomKey && curRoomKey !== baseTarget.roomKey) {
    const door = resolveRoomDoor(baseTarget.roomKey);
    if (!door) return null;
    effTarget = {
      ...door,
      label: baseTarget.label || 'Vào cửa phòng',
      roomDoorKey: baseTarget.roomKey,
    };
  }

  const targetLayer =
    effTarget.layer ||
    (checkInHeaven(effTarget.x, effTarget.z)
      ? 'heaven'
      : (effTarget.y ?? 0) >= 380
        ? 'sky'
        : 'mortal');

  // 4. Mục tiêu trên Cửu Trọng Thiên (heaven)
  if (targetLayer === 'heaven') {
    if (playerInHeaven) {
      const ty = effTarget.y ?? 0;
      if ((ty >= 15 || effTarget.useTienLift) && Math.abs(py - ty) > 8) {
        const estH = effTarget.estateH ?? nearestTienPhuH(effTarget.x, effTarget.z);
        const lift = estH != null ? resolveTienPhuLift(estH) : null;
        if (lift) {
          return {
            x: lift.x,
            y: 0,
            z: lift.z,
            label: effTarget.liftLabel || 'Tới Thang phép lên Vọng Đài',
            stepKind: 'tien_lift',
            layer: 'heaven',
          };
        }
      }
      return {
        x: effTarget.x,
        y: ty,
        z: effTarget.z,
        label: effTarget.label || HEAVEN.name,
        stepKind: 'direct',
        layer: 'heaven',
      };
    }
    if (inSkyVilla) {
      const ex = resolveRoomExit(curRoomKey);
      if (ex) return { ...ex, label: 'Bước ra sân Đảo Nổi', stepKind: 'exit_room', layer: 'sky' };
    }
    if (onSky) {
      const pOuter = outerSkyIslandAt(px, pz);
      if (pOuter && !canFly) {
        return {
          x: pOuter.x,
          y: 460,
          z: pOuter.z,
          label: `${pOuter.label} · về Thiên Bàn`,
          stepKind: 'crane_to_hub',
          layer: 'sky',
          requiresShuttle: true,
        };
      }
      return { ...PORTALS.THIEN_BAN_DOWN, stepKind: 'portal_sky_down', layer: 'sky' };
    }
    if (inRoomStrip && curRoomKey) {
      const ex = resolveRoomExit(curRoomKey);
      if (ex) return { ...ex, label: 'Bước ra cửa phòng', stepKind: 'exit_room', layer: 'mortal' };
    }
    return { ...PORTALS.THIEN_THE_UP, stepKind: 'portal_heaven_up', layer: 'mortal' };
  }

  // 5. Người chơi đang ở Cửu Trọng Thiên nhưng mục tiêu ở Đảo Bay hoặc Phàm Giới -> hạ Nam Thiên Môn trước
  if (playerInHeaven) {
    return { ...PORTALS.NAM_THIEN_MON_DOWN, stepKind: 'portal_heaven_down', layer: 'heaven' };
  }

  // 6. Mục tiêu trên Quận Đảo Bay Thiên Bàn (sky)
  if (targetLayer === 'sky') {
    if (inSkyVilla) {
      const ex = resolveRoomExit(curRoomKey);
      if (ex) return { ...ex, label: 'Bước ra sân Đảo Nổi', stepKind: 'exit_room', layer: 'sky' };
    }
    if (inRoomStrip && curRoomKey) {
      const ex = resolveRoomExit(curRoomKey);
      if (ex) return { ...ex, label: 'Bước ra ngoài điện', stepKind: 'exit_room', layer: 'mortal' };
    }
    if (!onSky) {
      return { ...PORTALS.VAN_THANG_UP, stepKind: 'portal_sky_up', layer: 'mortal' };
    }

    const pOuter = outerSkyIslandAt(px, pz);
    const tOuter = outerSkyIslandAt(effTarget.x, effTarget.z);
    if (!canFly) {
      if (pOuter && (!tOuter || tOuter.key !== pOuter.key)) {
        return {
          x: pOuter.x,
          y: 460,
          z: pOuter.z,
          label: `${pOuter.label} · về Thiên Bàn`,
          stepKind: 'crane_to_hub',
          layer: 'sky',
          requiresShuttle: true,
        };
      }
      if (!pOuter && tOuter) {
        const shortName = tOuter.label.replace(/^Hạc Vân Đài\s*/, '');
        return {
          x: SKY_CRANE_SHUTTLES.hub.x,
          y: 460,
          z: SKY_CRANE_SHUTTLES.hub.z,
          label: `${SKY_CRANE_SHUTTLES.hub.label} · sang ${shortName}`,
          stepKind: 'crane_to_outer',
          layer: 'sky',
          requiresShuttle: true,
        };
      }
    }

    return {
      x: effTarget.x,
      y: effTarget.y ?? SKY_ARRIVE.y,
      z: effTarget.z,
      label: effTarget.label || 'Thiên Bàn Đảo',
      stepKind: effTarget.roomDoorKey ? 'enter_room' : 'direct',
      layer: 'sky',
    };
  }

  // 7. Mục tiêu dưới Phàm Giới (mortal)
  if (inSkyVilla) {
    const ex = resolveRoomExit(curRoomKey);
    if (ex) return { ...ex, label: 'Bước ra sân Đảo Nổi', stepKind: 'exit_room', layer: 'sky' };
  }
  if (onSky) {
    const pOuter = outerSkyIslandAt(px, pz);
    if (pOuter && !canFly) {
      return {
        x: pOuter.x,
        y: 460,
        z: pOuter.z,
        label: `${pOuter.label} · về Thiên Bàn`,
        stepKind: 'crane_to_hub',
        layer: 'sky',
        requiresShuttle: true,
      };
    }
    return { ...PORTALS.THIEN_BAN_DOWN, stepKind: 'portal_sky_down', layer: 'sky' };
  }
  if (inRoomStrip && curRoomKey) {
    const ex = resolveRoomExit(curRoomKey);
    if (ex) return { ...ex, label: 'Bước ra cửa phòng', stepKind: 'exit_room', layer: 'mortal' };
  }

  const ty = effTarget.y ?? 0;
  if (ty >= 2.8 && effTarget.lift && Math.abs(py - ty) > 2.0) {
    return {
      x: effTarget.lift.x,
      y: 0,
      z: effTarget.lift.z,
      label: effTarget.liftLabel || 'Bước vào Cổng tầng lên lầu',
      stepKind: 'estate_lift',
      layer: 'mortal',
    };
  }

  return {
    x: effTarget.x,
    y: ty,
    z: effTarget.z,
    label: effTarget.label || 'Điểm mục tiêu',
    stepKind: effTarget.roomDoorKey ? 'enter_room' : 'direct',
    layer: 'mortal',
  };
}

/**
 * Chiếu mục tiêu / waypoint sang tọa độ thành phàm cho bản đồ 2D & minimap.
 * Trả về `null` khi người chơi đang ở Cửu Trọng Thiên (`inHeaven`) để không ghim lệch rìa Đông.
 */
export function projectToMortalMap(target, ctx = {}) {
  if (!target || typeof target !== 'object') return null;
  const px = Number(ctx.playerX ?? ctx.player?.x ?? 0);
  const pz = Number(ctx.playerZ ?? ctx.player?.z ?? 0);
  const playerInHeaven = Boolean(ctx.inHeaven) || checkInHeaven(px, pz) || Boolean(target.inHeaven);
  if (playerInHeaven) return null;

  // Nếu mục tiêu đã là một bước cổng phàm giới hợp lệ (x <= 4306, layer === 'mortal', không cần mở cửa phòng)
  if (
    !target.roomKey &&
    (target.layer === 'mortal' || (!target.layer && (target.y ?? 0) < 380)) &&
    Number.isFinite(target.x) &&
    Number.isFinite(target.z) &&
    target.x <= 4306
  ) {
    return {
      x: target.x,
      z: target.z,
      label: target.label || target.name || 'Mục tiêu hành trình',
      stepKind: target.stepKind || 'direct',
    };
  }

  // Giải chiếu từ mặt đất phàm giới để mọi phòng nội thất / CMINE / Đảo Bay / Thiên Giới đều trỏ về đúng cửa vào ở thành
  const projected = resolveWaypoint(target, {
    playerX: px <= 4306 ? px : PORTALS.SON_MON_START.x,
    playerY: 0,
    playerZ: px <= 4306 ? pz : PORTALS.SON_MON_START.z,
    curRoomKey: null,
    inHeaven: false,
    canFly: Boolean(ctx.canFly),
    servingSentence: false,
  });
  if (!projected || projected.layer === 'heaven' || projected.x > 4306) return null;
  if (projected.layer === 'sky') {
    return {
      x: PORTALS.VAN_THANG_UP.x,
      z: PORTALS.VAN_THANG_UP.z,
      label: target.label || target.name || PORTALS.VAN_THANG_UP.label,
      stepKind: 'portal_sky_up',
    };
  }
  return {
    x: projected.x,
    z: projected.z,
    label: projected.label || target.label || target.name || 'Mục tiêu hành trình',
    stepKind: projected.stepKind,
  };
}

/**
 * Tính khoảng cách mặt bằng, góc lệch tương đối so với hướng nhìn camera `yaw`,
 * góc xoay mũi tên chevron (`deg`, 0° = thẳng phía trước / hướng lên) và tên 8 hướng tiếng Việt.
 */
export function computeBearing(px, pz, tx, tz, yaw = 0) {
  const dx = (Number(tx) || 0) - (Number(px) || 0);
  const dz = (Number(tz) || 0) - (Number(pz) || 0);
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-6) {
    return { dist: 0, relAngle: 0, deg: 0, dir8: 'Bắc' };
  }

  // La bàn thế giới: Bắc = -Z (0°), Đông = +X (90°), Nam = +Z (180°), Tây = -X (270°)
  const compassRad = Math.atan2(dx, -dz);
  const compassNorm = ((compassRad * 180) / Math.PI + 360) % 360;
  const dir8 = DIR8_VI[Math.round(compassNorm / 45) % 8];

  // Hệ quy chiếu camera (khớp main.js: tiến = (-sin(yaw), -cos(yaw)), phải = (cos(yaw), -sin(yaw)))
  const y = Number(yaw) || 0;
  const camRight = dx * Math.cos(y) - dz * Math.sin(y);
  const camForward = -dx * Math.sin(y) - dz * Math.cos(y);
  const relAngle = Math.atan2(camRight, camForward);
  const deg = Math.round(((relAngle * 180) / Math.PI) * 10) / 10;

  return {
    dist: round2(dist),
    relAngle,
    deg,
    dir8,
  };
}

/**
 * Kẹp tọa độ chuẩn hóa NDC (-1..1) lên viền an toàn của khung nhìn màn hình (kể cả màn 360px),
 * tự tránh đè lên minimap góc phải trên và thẻ theo dõi nhiệm vụ góc trái trên.
 */
export function clampScreenEdge(ndcX, ndcY, behindCamera, vw, vh, opts = {}) {
  const w = Math.max(120, Number(vw) || 360);
  const h = Math.max(120, Number(vh) || 640);
  const cx = w * 0.5;
  const cy = h * 0.5;
  const pad = 28;
  const bottomPad = Math.min(h * 0.35, 76);

  let nx = Number.isFinite(ndcX) ? ndcX : 0;
  let ny = Number.isFinite(ndcY) ? ndcY : 0;
  if (behindCamera) {
    nx = -nx;
    ny = -Math.abs(ny || 0.5);
  }

  const rawX = (nx * 0.5 + 0.5) * w;
  const rawY = (-ny * 0.5 + 0.5) * h;

  const minX = pad;
  const maxX = Math.max(pad, w - pad);
  const minY = pad;
  const maxY = Math.max(pad, h - bottomPad);

  let sx = rawX;
  let sy = rawY;
  let clamped = Boolean(behindCamera);

  const inSafeBox = !behindCamera && rawX >= minX && rawX <= maxX && rawY >= minY && rawY <= maxY;
  if (!inSafeBox) {
    clamped = true;
    let vx = rawX - cx;
    let vy = rawY - cy;
    if (Math.hypot(vx, vy) < 1e-4) {
      vx = 0;
      vy = 1;
    }
    const tx = vx > 0 ? (maxX - cx) / vx : vx < 0 ? (minX - cx) / vx : Infinity;
    const ty = vy > 0 ? (maxY - cy) / vy : vy < 0 ? (minY - cy) / vy : Infinity;
    const t = Math.min(tx, ty);
    sx = cx + vx * t;
    sy = cy + vy * t;
  }

  if (opts?.hasTracker && sx < Math.min(256, w - 116) && sy < 116) {
    sy = Math.min(maxY, 116);
    clamped = true;
  }
  if (opts?.hasMinimap && sx > w - 118 && sy < 126) {
    sy = Math.min(maxY, 126);
    clamped = true;
  }

  sx = Math.max(pad, Math.min(w - pad, sx));
  sy = Math.max(pad, Math.min(h - pad, sy));

  const deg = clamped
    ? Math.round(((Math.atan2(sx - cx, -(sy - cy)) * 180) / Math.PI) * 10) / 10
    : 180;

  return {
    sx: Math.round(sx * 10) / 10,
    sy: Math.round(sy * 10) / 10,
    deg: Object.is(deg, -0) ? 0 : deg,
    clamped,
  };
}
