// Local NPC navigation: no renderer, world, or obstacle-registry dependency.
// blocked(x, z, y) must test the NPC BODY (true = obstructed); ground(x, z)
// returns the foot height. Optional segmentClear(a, b) supplies an exact sweep
// (e.g. padded OBBs), in addition to the <= 0.1 m body/height samples below.
const CELL = 0.5, SAMPLE = 0.1, HEIGHT = 0.6, EPS = 1e-6;
const DISTANCE = 40, NODES = 4096, REPLAN = 5, MAX_TRAVEL = 2;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
const states = new WeakMap();
const flat = () => 0, open = () => false;
const point = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.z);
const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
const envOf = (o = {}) => ({ blocked: o.blocked || open, ground: o.ground || flat, segmentClear: o.segmentClear });
const clearAt = (x, z, env) => { const y = env.ground(x, z); return Number.isFinite(y) && !env.blocked(x, z, y); };

// The caller bounds segment length (planner <= 40 m; movement <= 2 m).
// Return the last safe sample, never the unchecked requested endpoint.
function sweep(a, b, env, partial = false) {
  if (!point(a) || !point(b)) return { x: a?.x, z: a?.z, blocked: true };
  let x = a.x, z = a.z, y = env.ground(x, z);
  if (!Number.isFinite(y) || env.blocked(x, z, y)) return { x, z, blocked: true };
  const length = distance(a, b);
  if (length > DISTANCE + EPS) return { x, z, blocked: true };
  if (!partial && env.segmentClear && !env.segmentClear(a, b)) return { x, z, blocked: true };
  const count = Math.max(1, Math.ceil(length / SAMPLE));
  for (let k = 1; k <= count; k++) {
    const nx = a.x + (b.x - a.x) * k / count, nz = a.z + (b.z - a.z) * k / count;
    const ny = env.ground(nx, nz);
    if (!Number.isFinite(ny) || Math.abs(ny - y) > HEIGHT + EPS || env.blocked(nx, nz, ny)
      || (partial && env.segmentClear && !env.segmentClear({ x, z }, { x: nx, z: nz }))) return { x, z, blocked: true };
    x = nx; z = nz; y = ny;
  }
  return { x, z, blocked: false };
}

/** A body-clear, height-safe straight segment, at most 40 m long. */
export function npcSegmentClear(a, b, options = {}) { return !sweep(a, b, envOf(options)).blocked; }

class Heap {
  constructor() { this.items = []; }
  less(a, b) { return a.f < b.f || (a.f === b.f && (a.h < b.h || (a.h === b.h && a.order < b.order))); }
  push(n) {
    const a = this.items; let i = a.length; a.push(n);
    while (i > 0) { const p = (i - 1) >> 1; if (!this.less(n, a[p])) break; a[i] = a[p]; i = p; }
    a[i] = n;
  }
  pop() {
    const a = this.items, first = a[0], last = a.pop();
    if (a.length) {
      let i = 0;
      while (i * 2 + 1 < a.length) {
        let c = i * 2 + 1;
        if (c + 1 < a.length && this.less(a[c + 1], a[c])) c++;
        if (!this.less(a[c], last)) break;
        a[i] = a[c]; i = c;
      }
      a[i] = last;
    }
    return first;
  }
}

function compact(points) {
  const out = [];
  for (const p of points) {
    const a = out[out.length - 2], b = out[out.length - 1];
    if (b && distance(b, p) < EPS) continue;
    if (a && Math.abs((b.x - a.x) * (p.z - b.z) - (b.z - a.z) * (p.x - b.x)) < EPS
      && (b.x - a.x) * (p.x - b.x) + (b.z - a.z) * (p.z - b.z) > 0) out.pop();
    out.push({ x: p.x, z: p.z });
  }
  return out;
}

/**
 * Bounded 8-neighbour A*: returns waypoints EXCLUDING start, INCLUDING the
 * exact goal; [] means no safe local path (or start already equals goal).
 * Both search radius and total route length are <= min(maxDistance, 40) m.
 * At most min(maxNodes, 4096) grid nodes are discovered/expanded. Inputs are
 * not mutated; ties and neighbour order are deterministic.
 */
export function planNpcPath(start, goal, options = {}) {
  const maxDistance = Math.min(DISTANCE, options.maxDistance ?? DISTANCE);
  const maxNodes = Math.min(NODES, Math.floor(options.maxNodes ?? NODES));
  if (!point(start) || !point(goal) || !(maxDistance > 0) || !(maxNodes > 0)) return [];
  const length = distance(start, goal), env = envOf(options);
  if (length < EPS || length > maxDistance + EPS || !clearAt(start.x, start.z, env) || !clearAt(goal.x, goal.z, env)) return [];
  if (!sweep(start, goal, env).blocked) return [{ x: goal.x, z: goal.z }];

  const heap = new Heap(), nodes = new Map();
  const root = { x: start.x, z: start.z, i: 0, j: 0, g: 0, h: length, f: length, parent: null, order: 0, closed: false, version: 0 };
  nodes.set('0,0', root); heap.push({ node: root, version: 0, f: root.f, h: root.h, order: 0 });
  let expanded = 0;
  while (heap.items.length && expanded < maxNodes) {
    const item = heap.pop(), n = item.node;
    if (n.closed || item.version !== n.version) continue;
    n.closed = true; expanded++;
    if (n.h <= CELL * Math.SQRT2 + EPS && n.g + n.h <= maxDistance + EPS && !sweep(n, goal, env).blocked) {
      const route = [{ x: goal.x, z: goal.z }];
      for (let p = n; p; p = p.parent) route.push({ x: p.x, z: p.z });
      return compact(route.reverse()).slice(1);
    }
    for (const [di, dj] of DIRS) {
      const i = n.i + di, j = n.j + dj, key = `${i},${j}`;
      const x = start.x + i * CELL, z = start.z + j * CELL;
      const h = Math.hypot(goal.x - x, goal.z - z), g = n.g + CELL * Math.hypot(di, dj);
      if (g + h > maxDistance + EPS || Math.hypot(i * CELL, j * CELL) > maxDistance + EPS) continue;
      let next = nodes.get(key);
      if (next?.closed || (next && g >= next.g - EPS) || (!next && nodes.size >= maxNodes)) continue;
      // No diagonal corner cutting, even if the two diagonal endpoints are clear.
      if (di && dj && (!clearAt(n.x + di * CELL, n.z, env) || !clearAt(n.x, n.z + dj * CELL, env))) continue;
      if (sweep(n, { x, z }, env).blocked) continue;
      if (!next) { next = { x, z, i, j, h, order: nodes.size, version: -1 }; nodes.set(key, next); }
      next.g = g; next.f = g + h; next.parent = n; next.version++;
      heap.push({ node: next, version: next.version, f: next.f, h, order: next.order });
    }
  }
  return [];
}

/**
 * Check spawn/standing body clearance, or relocate deterministically to the
 * first clear ring sample within radius (hard cap 4 m), at the same height
 * (+/- 0.6 m). This is spawn repair, NOT movement through a wall. False leaves
 * coordinates unchanged and sets inSolid; no random retries or unbounded loop.
 */
export function settleNpc(n, options = {}) {
  if (!point(n)) return false;
  const env = envOf(options), y0 = env.ground(n.x, n.z);
  n.inSolid = !Number.isFinite(y0) || env.blocked(n.x, n.z, y0);
  if (!n.inSolid) return true;
  if (!Number.isFinite(y0)) return false;
  const radius = Math.max(0, Math.min(4, options.radius ?? 4));
  const rings = Math.ceil(radius / 0.5), x0 = n.x, z0 = n.z;
  for (let ring = 1; ring <= rings; ring++) {
    const r = Math.min(radius, ring * 0.5);
    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r, y = env.ground(x, z);
      if (!Number.isFinite(y) || Math.abs(y - y0) > HEIGHT + EPS || env.blocked(x, z, y)) continue;
      n.x = x; n.z = z; n.inSolid = false; n.moved = (n.moved || 0) + 1;
      const state = states.get(n); if (state) { state.route = null; state.index = 0; }
      return true;
    }
  }
  return false;
}

/**
 * Move n.x/z at n.speed ?? 1.05 m/s. Every substep sweeps static body and
 * height clearance. Large dt is capped to 2 m of travel; work is finite.
 * Blocked direct motion may plan ONCE per NPC / 5 simulation seconds, even
 * across goal changes/failures. canReplan may be boolean or (n, t) => boolean.
 * Long routes use a <= 24 m local goal, never a global/world route search.
 * Unreachable goals leave a stable idle at the last clear point (no reversing).
 * Returns booleans { moved, arrived, blocked }; only safe coordinates are set.
 */
export function advanceNpc(n, target, dt, t, options = {}) {
  const result = { moved: false, arrived: false, blocked: false };
  if (!point(n) || !point(target) || !Number.isFinite(dt) || dt < 0 || !Number.isFinite(t)) return { ...result, blocked: true };
  const env = envOf(options);
  if (!clearAt(n.x, n.z, env)) { n.inSolid = true; return { ...result, blocked: true }; }
  n.inSolid = false;
  let state = states.get(n);
  if (!state) { state = { tx: target.x, tz: target.z, route: null, index: 0, nextPlan: -Infinity, time: t }; states.set(n, state); }
  if (t < state.time) state.nextPlan = t + REPLAN;
  state.time = t;
  if (state.tx !== target.x || state.tz !== target.z) { state.tx = target.x; state.tz = target.z; state.route = null; state.index = 0; }
  if (distance(n, target) < EPS) return { ...result, arrived: true };
  const speed = Number.isFinite(n.speed) ? Math.max(0, n.speed) : 1.05;
  let budget = Math.min(MAX_TRAVEL, dt * speed), planned = false;
  // Bound waypoint consumption too (a caller may supply a very small dt).
  for (let iteration = 0; iteration < 32 && budget > EPS; iteration++) {
    const next = state.route?.[state.index] || target, length = distance(n, next);
    if (length < EPS) {
      if (next === target) { result.arrived = true; break; }
      state.index++;
      if (state.index >= state.route.length) { state.route = null; state.index = 0; }
      continue;
    }
    const travel = Math.min(length, budget);
    const to = { x: n.x + (next.x - n.x) * travel / length, z: n.z + (next.z - n.z) * travel / length };
    const safe = sweep(n, to, env, true), used = Math.hypot(safe.x - n.x, safe.z - n.z);
    if (used > EPS) { n.x = safe.x; n.z = safe.z; budget -= used; result.moved = true; }
    if (!safe.blocked) {
      if (distance(n, target) < EPS) result.arrived = true;
      // One frame has one straight displacement. Consuming a second waypoint
      // here would make the rendered start/end chord cut across the corner.
      break;
    }
    result.blocked = true;
    state.route = null; state.index = 0;
    if (planned || t < state.nextPlan || options.canReplan === false) break;
    if (typeof options.canReplan === 'function' && !options.canReplan(n, t)) break;
    // Failed attempts also consume the cooldown; changing target cannot reset it.
    planned = true; state.nextPlan = t + REPLAN;
    const remain = distance(n, target), local = Math.min(24, remain);
    const goal = { x: n.x + (target.x - n.x) * local / remain, z: n.z + (target.z - n.z) * local / remain };
    const route = planNpcPath(n, goal, env);
    n.replans = (n.replans || 0) + 1;
    if (!route.length) break;
    state.route = route;
    if (result.moved) break; // take the planned turn on the next frame
  }
  return result;
}
