import { QUESTS, projectWorld, questById, routeAccess } from './content.js';

const CHAPTERS = [
  { id: 'bep-dau-tay', title: 'Một bếp, nhiều người', summary: 'Giữ lời hứa, phân lô và tìm nguyên nhân ở bếp Đại Hồ.', quests: ['q01', 'q02', 'q03'] },
  { id: 'duong-hop-com', title: 'Bữa cơm đi xa', summary: 'Làm một chiếc hộp, dùng đúng cách rồi nghe người nhận.', quests: ['q09', 'q10'] },
  { id: 'mua-mua', title: 'Người nối việc mùa mưa', summary: 'Dạy An một phép kiểm, cùng sửa đồ quay về và mở buổi chợ có người nối việc.', quests: ['q11', 'q12', 'q13'] },
];
const LESSONS = [
  { id: 'label-check', questId: 'q11', routeId: 'a', label: 'Đối chiếu nhãn trước bàn giao', proof: 'an-labels' },
  { id: 'sample-check', questId: 'q11', routeId: 'b', label: 'Làm mẫu rồi kiểm lại', proof: 'an-samples' },
];

export function careerJournal(state, selectedQuestId = null) {
  const completed = state?.completed || {};
  const world = projectWorld(completed);
  const proofs = new Set(world.outcomes.map((item) => item.key));
  const chapters = CHAPTERS.map((chapter) => {
    const done = chapter.quests.filter((id) => !!completed[id]).length;
    return { ...chapter, done, total: chapter.quests.length, nextQuestId: chapter.quests.find((id) => !completed[id]) || null, complete: done === chapter.quests.length };
  });
  const lessons = LESSONS.filter((lesson) => proofs.has(lesson.proof)).map(({ id, label }) => ({ id, label }));
  const memories = [];
  if (completed.q11) memories.push({ id: 'first-lesson', text: lessons.length ? `An nhớ phép kiểm bạn đã tự làm: ${lessons.map((lesson) => lesson.label.toLowerCase()).join(' và ')}.` : 'Buổi đầu An đã cùng hoàn thành với người hướng dẫn. Những khâu bạn chưa tự làm vẫn còn bài luyện.' });
  if (completed.q12) {
    const repair = completed.q12;
    const text = repair.assisted
      ? 'Chiếc hộp đã được sửa với phần hỗ trợ của thợ mộc. Những khâu còn thiếu minh chứng có bài luyện riêng.'
      : repair.routeId === 'a'
        ? 'Chiếc hộp quay về đã được thay chốt đúng chỗ; phần ván còn tốt được giữ.'
        : 'Miệng hộp có nẹp tháo được. An giữ sổ thử trước và sau để người dùng biết chỗ tháo.';
    memories.push({ id: 'returned-work', text });
  }
  if (completed.q13) {
    const market = completed.q13;
    const text = market.assisted
      ? 'Buổi chợ đã diễn xong với phần hỗ trợ của người hướng dẫn. Các khâu bạn tự làm vẫn được giữ, những khâu còn lại có bài luyện riêng.'
      : market.routeId === 'c'
        ? 'Buổi chợ đã mở bằng phương án tự làm. An xem đủ năm cảnh và có chỗ luyện tiếp ở lần trở lại.'
        : 'Buổi chợ đã có một người nối việc: An thực hành phép kiểm đã học, còn bạn nghiệm thu phần bàn giao.';
    memories.push({ id: 'market-open', text });
  }
  const lines = !completed.q11
    ? ['An: “Em hay nhớ lời dặn nhưng dễ bỏ sót lúc đông người. Mình thử một phép kiểm nhìn thấy được nhé?”']
    : selectedQuestId === 'q12' || !completed.q12
      ? [`An: “Chiếc hộp đã quay về. ${lessons.length ? 'Em mang theo phép kiểm đã học; mình xem đúng phần hỏng trước khi sửa.' : 'Thầy còn giữ phần em chưa làm được; mình kiểm từng dấu hiệu, không cần đoán.'}”`]
      : selectedQuestId === 'q13' || !completed.q13
        ? [`An: “${lessons.length ? 'Em có thể nhận một khâu đã luyện. Bạn cứ chọn cách tổ chức, em làm rồi cùng kiểm điểm bàn giao.' : 'Em chưa có đủ minh chứng để nhận khâu riêng. Bạn vẫn mở được buổi chợ theo phương án tự làm.'}”`]
        : [memories[memories.length - 1]?.text || 'An đang đợi ở bàn luyện.'];
  const practice = [];
  for (const quest of QUESTS) {
    const record = completed[quest.id];
    if (!record) continue;
    for (const route of quest.routes) {
      if (record.routeId !== route.id && !Object.hasOwn(record.mastery, route.id)) continue;
      const earned = record.mastery[route.id] || [];
      for (const step of route.steps) if (!earned.includes(step.id)) practice.push({
        questId: quest.id, routeId: route.id, stepId: step.id,
        title: step.title, reason: `${quest.title} · phương án ${route.id.toUpperCase()} · chỉ luyện khâu chưa tự làm`,
      });
    }
  }
  const readableWorld = { ...world, completedQuestIds: Object.keys(completed) };
  let next = null;
  if (state?.active) {
    const quest = questById(state.active.questId);
    next = { questId: quest.id, routeId: state.active.routeId, title: `Tiếp tục ${quest.title}`, reason: 'Đơn đang làm được giữ đúng mốc kiểm.' };
  } else {
    const activeChapter = chapters.find((chapter) => chapter.quests.some((id) => completed[id]) && !chapter.complete);
    const id = activeChapter?.nextQuestId || chapters.find((chapter) => !chapter.complete)?.nextQuestId;
    const quest = questById(id);
    const route = quest?.routes.find((item) => routeAccess(item, readableWorld).ok);
    if (quest && route) next = { questId: quest.id, routeId: route.id, title: quest.title, reason: activeChapter?.summary || 'Bước tiếp có đủ vật tư và người hướng dẫn.' };
  }
  return { chapters, npc: { name: 'An · người học việc', lines, lessons }, next, practice, memories, earned: world.outcomes.length };
}
