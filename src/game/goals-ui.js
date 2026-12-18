// Thân tab «Con đường của bạn» — DOM thuần, không phụ thuộc stations.js hay state.js.
// Nút chỉ điều hướng qua api.openProgressGoal(action), không sửa state/cấp thưởng.
import { goalsFor } from './goals.js';

const ACTION_LABELS = {
  life: 'Mở Tu luyện',
  homes: 'Xem nhà rao bán',
  cases: 'Mở Án Cổ',
  station: 'Dẫn đường',
};

/** api: state, readingToday?(), meditated?(), openProgressGoal?(action). */
export function goalsBody(api) {
  const goals = goalsFor(api.state, {
    reading: api.readingToday?.() || false,
    meditated: api.meditated?.() || 0,
  });
  const root = document.createElement('section');
  root.className = 'hq-goals-body';
  root.setAttribute('aria-label', 'Con đường của bạn');

  const note = document.createElement('p');
  note.className = 'hq-note';
  note.textContent = 'Một vài gợi ý theo tiến trình của bạn. Chọn điều muốn làm, không có hạn chót hay phần thưởng riêng.';
  root.append(note);

  if (!goals.length) {
    const empty = document.createElement('p');
    empty.className = 'hq-goals-empty';
    empty.textContent = 'Bạn đã đi hết các mốc gợi ý hiện có. Cứ tự do tu học và khám phá theo ý mình.';
    root.append(empty);
    return root;
  }

  const list = document.createElement('ul');
  list.className = 'hq-goals';
  list.setAttribute('aria-label', 'Mục tiêu kế tiếp');
  for (const g of goals) {
    const item = document.createElement('li');
    item.dataset.goalId = g.id;
    const title = document.createElement('b');
    title.textContent = g.title;
    const hint = document.createElement('span');
    hint.className = 'hq-goal-hint';
    hint.textContent = g.hint;
    const missing = document.createElement('small');
    missing.textContent = g.missing.length ? `Còn thiếu: ${g.missing.join(' · ')}` : 'Đã đủ điều kiện — thực hiện khi muốn.';
    item.append(title, hint, missing);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hq-btn';
    btn.dataset.goal = g.id;
    btn.textContent = ACTION_LABELS[g.action.kind];
    btn.setAttribute('aria-label', `${btn.textContent}: ${g.title}`);
    btn.onclick = () => api.openProgressGoal?.(g.action);
    item.append(btn);
    list.append(item);
  }
  root.append(list);
  return root;
}
