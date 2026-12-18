import { CONTENT_VERSION, QUESTS, projectWorld, questById, routeAccess, routeSteps } from './content.js';
import { LAYOUT_CONFIRM, layoutPreview } from './layout.js';
import { EVIDENCE_CONFIRM, evidencePreview, isUnorderedStep } from './interactions.js';

const STATE_VERSION = 1;
const MAX_REVISION = Number.MAX_SAFE_INTEGER;
const MAX_SAVE_BYTES = 65536;
const RETRY_RESERVE = 2;
const ASSIST = 'assist:';
const STATE_KEYS = ['v', 'revision', 'completed', 'methods', 'artifacts', 'active', 'last'];
const RUN_KEYS = ['id', 'questId', 'routeId', 'contentVersion', 'stepIndex', 'beats', 'mistakes', 'selection', 'history', 'assisted'];
const RECORD_KEYS = ['questId', 'routeId', 'contentVersion', 'assisted', 'beats', 'history', 'mastery'];
const LAST_KEYS = ['questId', 'routeId', 'assisted', 'beats'];
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const integer = (value, min = 0, max = MAX_REVISION) => Number.isSafeInteger(value) && value >= min && value <= max;

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

// Only JSON-shaped own data properties: reject accessors, exotic prototypes and hidden payloads.
function record(value, keys = null) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  const names = Reflect.ownKeys(value);
  if (keys && (names.length !== keys.length || keys.some(key => !own(value, key)))) return false;
  return names.every(key => {
    if (typeof key !== 'string' || (keys && !keys.includes(key))) return false;
    const d = Object.getOwnPropertyDescriptor(value, key);
    return d.enumerable && own(d, 'value');
  });
}

function list(value, max) {
  if (!Array.isArray(value) || value.length > max || Object.getPrototypeOf(value) !== Array.prototype) return false;
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1) return false;
  for (let i = 0; i < value.length; i++) {
    const d = Object.getOwnPropertyDescriptor(value, String(i));
    if (!d || !d.enumerable || !own(d, 'value')) return false;
  }
  return true;
}

function sameSet(values, expected) {
  return list(values, expected.length) && values.length === expected.length &&
    new Set(values).size === values.length && values.every(value => expected.includes(value));
}

function historyValid(history, steps, count, beats, assisted) {
  if (!list(history, steps.length) || history.length !== count || typeof assisted !== 'boolean') return false;
  let total = 0;
  let helped = false;
  for (let i = 0; i < count; i++) {
    const entry = history[i];
    const step = steps[i];
    const hasPlan = entry != null && own(entry, 'plan');
    const keys = hasPlan ? ['stepId', 'object', 'effect', 'plan'] : ['stepId', 'object', 'effect'];
    if (!record(entry, keys) || entry.stepId !== step.id || entry.object !== step.object) return false;
    if (entry.effect !== step.effect && entry.effect !== ASSIST + step.effect) return false;
    if (hasPlan && (step.kind !== 'layout' || step.savePlan !== true || entry.effect !== step.effect ||
        !list(entry.plan, step.layout.slots.length) || !layoutPreview(step, entry.plan)?.ok)) return false;
    helped ||= entry.effect === ASSIST + step.effect;
    total += step.cost;
  }
  return integer(beats) && beats === total && assisted === helped;
}

function earned(completed) {
  const methods = new Set();
  const artifacts = new Set();
  for (const quest of QUESTS) {
    const result = completed[quest.id];
    if (!result) continue;
    for (const route of quest.routes) {
      const selfDone = result.mastery[route.id] || [];
      if (route.mastery.every(id => selfDone.includes(id))) methods.add(route.method);
      if (route.steps.every(step => selfDone.includes(step.id))) artifacts.add(`${quest.id}-${route.id}`);
    }
  }
  return { methods: [...methods].sort(), artifacts: [...artifacts].sort() };
}

function masteryValid(mastery, quest, latestRoute, history) {
  if (!record(mastery)) return false;
  const routes = Object.keys(mastery);
  if (routes.length > quest.routes.length) return false;
  for (const routeId of routes) {
    const route = quest.routes.find(item => item.id === routeId);
    const ids = mastery[routeId];
    if (!route || !list(ids, route.steps.length) || ids.length === 0) return false;
    let previous = -1;
    for (const id of ids) {
      const index = route.steps.findIndex(step => step.id === id);
      if (index <= previous) return false;
      previous = index;
    }
  }
  const latest = mastery[latestRoute] || [];
  return history.every(entry => entry.effect.startsWith(ASSIST) || latest.includes(entry.stepId));
}

/** An absent save is handled by the store. Invalid input here is never reset. */
export function validateCareerState(raw) {
  const corrupt = () => ({ ok: false, err: 'corrupt' });
  try {
    if (!record(raw, STATE_KEYS) || !integer(raw.v)) return corrupt();
    if (raw.v > STATE_VERSION) return { ok: false, err: 'future_version' };
    if (raw.v !== STATE_VERSION || !integer(raw.revision) || !record(raw.completed)) return corrupt();
    const completedIds = Object.keys(raw.completed);
    if (completedIds.length > QUESTS.length) return corrupt();
    for (const questId of completedIds) {
      const quest = questById(questId);
      const result = raw.completed[questId];
      if (!quest || !record(result, RECORD_KEYS) || result.questId !== questId) return corrupt();
      if (!integer(result.contentVersion, 1)) return corrupt();
      if (result.contentVersion !== CONTENT_VERSION) return { ok: false, err: 'content_version' };
      const steps = routeSteps(questId, result.routeId);
      if (!steps.length || !historyValid(result.history, steps, steps.length, result.beats, result.assisted) ||
          result.beats > quest.budget + RETRY_RESERVE || !masteryValid(result.mastery, quest, result.routeId, result.history)) return corrupt();
    }
    const unlocks = earned(raw.completed);
    if (!sameSet(raw.methods, unlocks.methods) || !sameSet(raw.artifacts, unlocks.artifacts)) return corrupt();
    if (raw.active !== null) {
      const run = raw.active;
      if (!record(run, RUN_KEYS) || !integer(run.contentVersion, 1)) return corrupt();
      if (run.contentVersion !== CONTENT_VERSION) return { ok: false, err: 'content_version' };
      const quest = questById(run.questId);
      const steps = routeSteps(run.questId, run.routeId);
      if (!quest || !steps.length || !integer(run.stepIndex, 0, steps.length - 1) || !integer(run.mistakes)) return corrupt();
      const practice = typeof run.id === 'string' && /^practice-[1-9][0-9]{0,15}-[0-9]+$/.test(run.id) ? run.id.split('-') : null;
      let started, practiceIndex = 0;
      if (practice) {
        started = Number(practice[1]); practiceIndex = Number(practice[2]);
        const previous = raw.completed[run.questId];
        if (!integer(practiceIndex, 0, steps.length - 1) || run.stepIndex !== practiceIndex ||
            !previous || (previous.routeId !== run.routeId && !own(previous.mastery, run.routeId)) ||
            previous.mastery[run.routeId]?.includes(steps[practiceIndex].id) ||
            run.history.some((entry) => !entry.effect.startsWith(ASSIST))) return corrupt();
      } else {
        if (typeof run.id !== 'string' || !/^run-[1-9][0-9]{0,15}$/.test(run.id)) return corrupt();
        started = Number(run.id.slice(4));
      }
      if (!integer(started, 1, raw.revision) || !historyValid(run.history, steps, run.stepIndex, run.beats, run.assisted) ||
          run.beats > quest.budget + RETRY_RESERVE) return corrupt();
      const step = steps[run.stepIndex];
      if (step.kind === 'layout') {
        if (!list(run.selection, step.layout.slots.length) || !layoutPreview(step, run.selection)) return corrupt();
      } else if (step.kind === 'evidence') {
        if (!list(run.selection, step.options.length - 1) || !evidencePreview(step, run.selection)) return corrupt();
      } else if (isUnorderedStep(step)) {
        if (!list(run.selection, step.solution.length - 1) || new Set(run.selection).size !== run.selection.length ||
            run.selection.some((id) => !step.solution.includes(id))) return corrupt();
      } else if (!list(run.selection, step.solution.length - 1) || run.selection.some((id, i) =>
        id !== step.solution[i] || !step.options.some(option => option.id === id))) return corrupt();
      // Practice starts at a previously assisted step; the original run path keeps its guard.
      if (run.stepIndex - practiceIndex + run.selection.length > raw.revision - started) return corrupt();
    }
    if (raw.last !== null) {
      if (!record(raw.last, LAST_KEYS)) return corrupt();
      const result = raw.completed[raw.last.questId];
      if (!result || LAST_KEYS.some(key => result[key] !== raw.last[key])) return corrupt();
    } else if (completedIds.length) return corrupt();
    if (raw.revision === 0 && (raw.active !== null || completedIds.length || raw.last !== null)) return corrupt();
    // All leaves are now bounded primitives/allowlisted identifiers; JSON cloning cannot invoke user hooks.
    const text = JSON.stringify(raw);
    if (text.length > MAX_SAVE_BYTES) return corrupt();
    return { ok: true, state: freeze(JSON.parse(text)) };
  } catch {
    return corrupt();
  }
}

export function newCareerState() {
  return freeze({ v: STATE_VERSION, revision: 0, completed: {}, methods: [], artifacts: [], active: null, last: null });
}

function invalid(state, err, message) {
  return { ok: false, state, err, message };
}

function ready(state) {
  const checked = validateCareerState(state);
  if (!checked.ok) return invalid(state, checked.err, 'Sổ nghề chưa đọc được. Hãy giữ bản lưu để khôi phục trước khi tiếp tục.');
  if (state.revision === MAX_REVISION) return invalid(state, 'revision_limit', 'Sổ nghề đã chạm giới hạn phiên bản an toàn; bản lưu hiện tại được giữ nguyên.');
  return checked;
}

function eventFor(type, run, step, helped = false) {
  return {
    type, questId: run.questId,
    ...(step ? { stepId: step.id, object: step.object, effect: helped ? ASSIST + step.effect : step.effect } : {}),
    ...(step?.location ? { location: step.location } : {}),
  };
}

export function startQuest(state, questId, routeId) {
  const checked = ready(state);
  if (!checked.ok) return checked;
  if (state.active) return invalid(state, 'busy', 'Bạn đang có một đơn dở. Tiếp tục hoặc trả đơn ấy trước khi nhận đơn mới.');
  const quest = questById(questId);
  if (!quest) return invalid(state, 'unknown_quest', 'Không tìm thấy đơn nghề này trong phiên bản hiện tại.');
  const route = quest.routes.find(item => item.id === routeId);
  if (!route) return invalid(state, 'unknown_route', 'Phương án này không thuộc đơn đã chọn.');
  const access = routeAccess(route, projectWorld(checked.state.completed));
  if (!access.ok) return invalid(state, 'locked_route', access.reason);
  const next = checked.state;
  const run = {
    id: `run-${state.revision + 1}`, questId, routeId, contentVersion: CONTENT_VERSION,
    stepIndex: 0, beats: 0, mistakes: 0, selection: [], history: [], assisted: false,
  };
  return {
    ok: true, state: freeze({ ...next, revision: next.revision + 1, active: run }),
    message: `${quest.npc}: ${quest.summary} ${route.description}`,
    event: eventFor('start', run),
  };
}

export function startPractice(state, questId, routeId, stepId) {
  const checked = ready(state);
  if (!checked.ok) return checked;
  if (state.active) return invalid(state, 'busy', 'Hãy tiếp tục hoặc trả đơn đang làm trước khi luyện một khâu.');
  const quest = questById(questId), steps = routeSteps(questId, routeId);
  if (!quest) return invalid(state, 'unknown_quest', 'Không tìm thấy nhiệm vụ để luyện.');
  if (!steps.length) return invalid(state, 'unknown_route', 'Không tìm thấy phương án để luyện.');
  const index = steps.findIndex((step) => step.id === stepId);
  if (index < 0) return invalid(state, 'unknown_step', 'Khâu này không thuộc phương án đã chọn.');
  const previous = checked.state.completed[questId];
  if (!previous || (previous.routeId !== routeId && !own(previous.mastery, routeId))) {
    return invalid(state, 'no_record', 'Hoàn thành đơn trước để biết chính xác khâu cần luyện.');
  }
  if (previous.mastery[routeId]?.includes(stepId)) return invalid(state, 'already_mastered', 'Khâu này đã có minh chứng tự làm. Bạn có thể chọn khâu còn thiếu.');
  const prefix = steps.slice(0, index);
  const beats = prefix.reduce((sum, step) => sum + step.cost, 0);
  if (beats > quest.budget + RETRY_RESERVE) return invalid(state, 'budget', 'Ngân sách của bài luyện không hợp lệ. Sổ nghề được giữ nguyên.');
  const run = {
    id: `practice-${state.revision + 1}-${index}`, questId, routeId, contentVersion: CONTENT_VERSION,
    stepIndex: index, beats, mistakes: 0, selection: [],
    history: prefix.map((step) => ({ stepId: step.id, object: step.object, effect: ASSIST + step.effect })),
    assisted: prefix.length > 0,
  };
  return {
    ok: true, state: freeze({ ...checked.state, revision: state.revision + 1, active: run }),
    message: `Luyện riêng «${steps[index].title}». Các khâu khác do người hướng dẫn giữ; chỉ khâu bạn tự làm được bổ sung minh chứng.`,
    event: eventFor('start', run, steps[index]),
  };
}

export function currentStep(state) {
  const checked = validateCareerState(state);
  if (!checked.ok || !checked.state.active) return null;
  const run = checked.state.active;
  return routeSteps(run.questId, run.routeId)[run.stepIndex] || null;
}

function finish(state, run, step, helped) {
  const quest = questById(run.questId);
  const route = quest.routes.find(item => item.id === run.routeId);
  const previous = state.completed[run.questId];
  const mastery = { ...(previous?.mastery || {}) };
  const evidence = new Set(mastery[run.routeId] || []);
  for (const entry of run.history) if (!entry.effect.startsWith(ASSIST)) evidence.add(entry.stepId);
  const ordered = route.steps.filter(item => evidence.has(item.id)).map(item => item.id);
  if (ordered.length) mastery[run.routeId] = ordered;
  const result = {
    questId: run.questId, routeId: run.routeId, contentVersion: CONTENT_VERSION,
    assisted: run.assisted, beats: run.beats, history: run.history, mastery,
  };
  const completed = { ...state.completed, [run.questId]: result };
  const last = { questId: run.questId, routeId: run.routeId, assisted: run.assisted, beats: run.beats };
  const unlocks = earned(completed);
  return {
    ok: true,
    state: freeze({ ...state, revision: state.revision + 1, completed, ...unlocks, active: null, last }),
    message: run.assisted
      ? 'Đơn đã bàn giao với phần hỗ trợ được ghi rõ. Sổ chỉ giữ những khâu bạn tự làm; chọn bài luyện riêng cho khâu còn thiếu.'
      : `${step.success} Bạn đã tự hoàn thành phương án này. Dấu ấn nghề đã được ghi vào sổ; chơi lại có thể thử cách khác.`,
    event: eventFor('complete', run, step, helped),
  };
}

function finishPractice(state, run, step, helped) {
  const previous = state.completed[run.questId];
  const steps = routeSteps(run.questId, run.routeId);
  const mastery = { ...previous.mastery };
  if (!helped) {
    const evidence = new Set([...(mastery[run.routeId] || []), step.id]);
    mastery[run.routeId] = steps.filter((item) => evidence.has(item.id)).map((item) => item.id);
  }
  // A drill adds evidence, but never becomes the latest delivery or changes its scene.
  const completed = { ...state.completed, [run.questId]: { ...previous, mastery } };
  return {
    ok: true,
    state: freeze({ ...state, revision: state.revision + 1, completed, ...earned(completed), active: null }),
    message: helped
      ? `Đã xem người hướng dẫn làm «${step.title}». Chưa bổ sung minh chứng; biên bản bàn giao vẫn giữ nguyên.`
      : `Đã bổ sung minh chứng tự làm cho «${step.title}». Biên bản bàn giao vẫn giữ nguyên.`,
    event: { ...eventFor('complete', run, step, helped), practice: { title: step.title, routeId: run.routeId, recorded: !helped } },
  };
}

function advance(state, step, helped) {
  const run = state.active;
  if (run.id.startsWith('practice-')) return finishPractice(state, run, step, helped);
  const entry = { stepId: step.id, object: step.object, effect: helped ? ASSIST + step.effect : step.effect };
  if (!helped && step.kind === 'layout' && step.savePlan === true) entry.plan = [...run.selection];
  const nextRun = {
    ...run, stepIndex: run.stepIndex + 1, beats: run.beats + step.cost, selection: [],
    assisted: run.assisted || helped,
    history: [...run.history, entry],
  };
  if (nextRun.stepIndex === routeSteps(run.questId, run.routeId).length) return finish(state, nextRun, step, helped);
  return {
    ok: true, state: freeze({ ...state, revision: state.revision + 1, active: nextRun }),
    message: helped ? `Người hướng dẫn đã giúp khâu “${step.title}”. ${step.success} Khâu này chưa được tính là bạn tự làm.` : step.success,
    event: eventFor(helped ? 'assist' : 'step', run, step, helped),
  };
}

function chooseLayout(state, step, optionId) {
  const run = state.active;
  if (optionId === LAYOUT_CONFIRM) {
    const preview = layoutPreview(step, run.selection);
    if (!preview?.ok) {
      const missing = !preview?.complete ? 'Cần chọn đủ một bộ phận cho từng ô.' : preview.checks
        .filter((check) => !check.met)
        .map((check) => {
          const range = [check.min == null ? '' : `tối thiểu ${check.min}`, check.max == null ? '' : `tối đa ${check.max}`].filter(Boolean).join(', ');
          return `${check.label}: ${preview.totals[check.id]} (${range})`;
        }).join(' · ');
      return {
        ok: true,
        state: freeze({ ...state, revision: state.revision + 1, active: { ...run, mistakes: Math.min(MAX_REVISION, run.mistakes + 1) } }),
        message: `Chưa chốt phương án. ${missing} Các lựa chọn được giữ để bạn chỉnh, không trừ nhịp.`,
        event: eventFor('wrong', run, step),
      };
    }
    if (run.beats + step.cost > questById(run.questId).budget + RETRY_RESERVE) {
      return invalid(state, 'budget', 'Không đủ nhịp để chốt công đoạn. Xin thầy hỗ trợ hoặc trả đơn; bản lưu được giữ nguyên.');
    }
    return advance(state, step, false);
  }
  const picked = step.options.find((option) => option.id === optionId);
  const selection = run.selection.filter((id) => step.options.find((option) => option.id === id).slot !== picked.slot);
  if (!run.selection.includes(optionId)) selection.push(optionId);
  return {
    ok: true,
    state: freeze({ ...state, revision: state.revision + 1, active: { ...run, selection } }),
    message: 'Đã cập nhật bàn thử. Chọn lại cùng phần để bỏ, hoặc chọn phần khác trong cùng ô để thay; chỉ ghi nhịp khi chốt.',
    event: eventFor('select', run, step),
  };
}

function chooseEvidence(state, step, optionId) {
  const run = state.active;
  if (optionId === EVIDENCE_CONFIRM) {
    const preview = evidencePreview(step, run.selection);
    if (!preview?.ok) {
      const missing = preview?.missing.map((id) => step.options.find((option) => option.id === id).label).join(' · ');
      const rejected = preview?.rejected.map((id) => step.options.find((option) => option.id === id).label).join(' · ');
      return {
        ok: true,
        state: freeze({ ...state, revision: state.revision + 1, active: { ...run, mistakes: Math.min(MAX_REVISION, run.mistakes + 1) } }),
        message: `${missing ? `Cần quan sát thêm: ${missing}. ` : ''}${rejected ? `Chưa có căn cứ cho: ${rejected}. ` : ''}Hãy đối chiếu vật trên bàn rồi chỉnh lựa chọn; chưa dùng thêm nhịp.`,
        event: eventFor('wrong', run, step),
      };
    }
    if (run.beats + step.cost > questById(run.questId).budget + RETRY_RESERVE) return invalid(state, 'budget', 'Không đủ nhịp để chốt phép kiểm. Sổ vẫn được giữ.');
    return advance(state, step, false);
  }
  const selection = run.selection.includes(optionId) ? run.selection.filter((id) => id !== optionId) : [...run.selection, optionId];
  return {
    ok: true, state: freeze({ ...state, revision: state.revision + 1, active: { ...run, selection } }),
    message: 'Đã cập nhật căn cứ. Bạn có thể quan sát theo thứ tự muốn, bỏ dấu chọn chưa chắc rồi xác nhận khi đủ.',
    event: eventFor('select', run, step),
  };
}

export function chooseAction(state, optionId) {
  const checked = ready(state);
  if (!checked.ok) return checked;
  const next = checked.state;
  const run = next.active;
  if (!run) return invalid(state, 'no_active', 'Bạn chưa có đơn đang làm.');
  const step = routeSteps(run.questId, run.routeId)[run.stepIndex];
  if (typeof optionId !== 'string' || !step.options.some(option => option.id === optionId)) {
    return invalid(state, 'invalid_option', 'Lựa chọn này không thuộc khâu đang mở. Hãy đọc lại các thẻ trên bàn.');
  }
  if (step.kind === 'layout') return chooseLayout(next, step, optionId);
  if (step.kind === 'evidence') return chooseEvidence(next, step, optionId);
  const unordered = isUnorderedStep(step);
  if (unordered && step.solution.includes(optionId) && run.selection.includes(optionId)) {
    const label = step.options.find((option) => option.id === optionId).label;
    return {
      ok: true,
      state: freeze({ ...next, revision: next.revision + 1, active: { ...run } }),
      message: `Đã ghi “${label}” rồi. Bạn có thể chọn một dấu hiệu khác hoặc xác nhận khi đủ.`,
      event: { type: 'select', questId: run.questId, stepId: step.id, object: step.object },
    };
  }
  if (unordered ? !step.solution.includes(optionId) || run.selection.includes(optionId) : optionId !== step.solution[run.selection.length]) {
    return {
      ok: true,
      state: freeze({ ...next, revision: next.revision + 1, active: { ...run, mistakes: Math.min(MAX_REVISION, run.mistakes + 1) } }),
      message: `Chưa khớp căn cứ. ${step.hint} Phần đã chọn đúng được giữ nguyên; bạn có thể chọn lại mà không mất nhịp.`,
      event: { type: 'wrong', questId: run.questId, stepId: step.id, object: step.object },
    };
  }
  const selection = [...run.selection, optionId];
  if (selection.length < step.solution.length) {
    return {
      ok: true, state: freeze({ ...next, revision: next.revision + 1, active: { ...run, selection } }),
      message: unordered
        ? `Đã đối chiếu “${step.options.find(option => option.id === optionId).label}”. Các phần còn lại có thể xem theo thứ tự bạn muốn.`
        : `Đã giữ “${step.options.find(option => option.id === optionId).label}”. Chọn tiếp theo thứ tự trên phiếu; chi phí chỉ ghi khi xong cả khâu.`,
      event: { type: 'select', questId: run.questId, stepId: step.id, object: step.object },
    };
  }
  if (run.beats + step.cost > questById(run.questId).budget + RETRY_RESERVE) {
    return invalid(state, 'budget', 'Đơn đã dùng hết nhịp công việc và quỹ sửa 2 nhịp. Xin hỗ trợ khâu này để tiếp tục; các bước đã làm được giữ nguyên.');
  }
  return advance(next, step, false);
}

export function assistQuest(state) {
  const checked = ready(state);
  if (!checked.ok) return checked;
  const next = checked.state;
  if (!next.active) return invalid(state, 'no_active', 'Bạn chưa có khâu nào cần trợ giúp.');
  const run = next.active;
  const step = routeSteps(run.questId, run.routeId)[run.stepIndex];
  if (run.beats + step.cost > questById(run.questId).budget + RETRY_RESERVE) {
    return invalid(state, 'budget', 'Đơn đã vượt hết nhịp công việc và quỹ sửa. Hãy trả đơn; các bước đã làm vẫn được giữ.');
  }
  return advance(next, step, true);
}

export function cancelQuest(state) {
  const checked = ready(state);
  if (!checked.ok) return checked;
  const next = checked.state;
  if (!next.active) return invalid(state, 'no_active', 'Không có đơn đang dở để trả.');
  return {
    ok: true, state: freeze({ ...next, revision: next.revision + 1, active: null }),
    message: 'Đã trả lại vật tư của đơn. Những phương pháp và dấu ấn đã có vẫn ở trong sổ nghề.',
    event: eventFor('cancel', next.active),
  };
}
