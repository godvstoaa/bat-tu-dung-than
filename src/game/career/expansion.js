import { LAYOUT_CONFIRM } from './layout.js';

// Additive chapter: old quest graphs stay unchanged so version-one checkpoints resume.
export function expansionContent({ option, step, route, quest }) {
  const pick = (id, label, detail, slot, mass, warmth, air, strength) => ({
    ...option(id, label, detail), slot, stats: { mass, warmth, air, strength },
  });
  const layoutStep = (id, title, hint, evidence, object, cost, choices, solution, checks, effect) => ({
    ...step(id, title, hint, evidence, object, 'layout', cost,
      [...choices, option(LAYOUT_CONFIRM, 'Chốt phương án', 'Kiểm tất cả điều kiện trước khi ghi nhịp.')], [...solution, LAYOUT_CONFIRM],
      'Phương án đáp ứng đủ các điều kiện trên phiếu. Bạn có thể dùng lại cách phối này.', effect),
    layout: { slots: [{ id: 'base', label: 'Đáy' }, { id: 'lid', label: 'Nắp' }, { id: 'brace', label: 'Vách / dây' }], checks },
  });
  const boxChoices = (prefix) => [
    pick(`${prefix}-light`, 'Đáy ghép nhẹ', 'Nặng 2 · giữ ấm 1 · thoáng 1 · chịu lực 1', 'base', 2, 1, 1, 1),
    pick(`${prefix}-thick`, 'Đáy dày', 'Nặng 4 · giữ ấm 3 · thoáng 0 · chịu lực 3', 'base', 4, 3, 0, 3),
    pick(`${prefix}-tight`, 'Nắp khít có lỗ nhỏ', 'Nặng 2 · giữ ấm 4 · thoáng 1 · chịu lực 0', 'lid', 2, 4, 1, 0),
    pick(`${prefix}-slit`, 'Nắp có khe thoáng', 'Nặng 1 · giữ ấm 1 · thoáng 4 · chịu lực 0', 'lid', 1, 1, 4, 0),
    pick(`${prefix}-cross`, 'Giằng chéo tháo được', 'Nặng 2 · giữ ấm 0 · thoáng 1 · chịu lực 3', 'brace', 2, 0, 1, 3),
    pick(`${prefix}-soft`, 'Vách lót mềm', 'Nặng 1 · giữ ấm 2 · thoáng 1 · chịu lực 1', 'brace', 1, 2, 1, 1),
  ];
  const thermal = route('a', 'Hộp giữ ấm, giao trạm xa trước',
    'Giữ ấm cho trạm xa; đổi lại phải giới hạn tải và chừa lối hơi dưới nắp.', 'dinh-muc', [
      step('q09a-promise', 'Nghe người ăn và người mang hộp', 'Cùng một hộp phải qua được tải tay lẫn phép thử giữ ấm.', 'Trạm xa cần cơm còn ấm. Người mang chịu tối đa 7 đơn vị tải; hộp cần chịu lực từ 4 và có đường thoát hơi.', 'customer', 'inspect', 1,
        [option('q09a-needs', 'Ghi đủ yêu cầu trạm xa', 'Tải ≤7, giữ ấm ≥5, chịu lực ≥4, thoáng từ 1 đến 3.')], ['q09a-needs'], 'Bốn điều kiện được ghi trước khi chọn gỗ.', 'use_recorded'),
      layoutStep('q09a-design', 'Ghép đáy, nắp và vách', 'Thử thay một bộ phận. Các số bên dưới cộng từ ba phần bạn chọn; chưa chốt thì được đổi miễn phí.', 'Chọn đúng một đáy, một nắp và một giằng/vách. Cần tải ≤7, giữ ấm ≥5, chịu lực ≥4 và độ thoáng từ 1 đến 3; khe rộng quá sẽ mất nhiệt.', 'bench', 3, boxChoices('q09a'), ['q09a-light', 'q09a-tight', 'q09a-cross'], [
        { id: 'mass', label: 'Tải tay', max: 7 }, { id: 'warmth', label: 'Giữ ấm', min: 5 },
        { id: 'strength', label: 'Chịu lực', min: 4 }, { id: 'air', label: 'Thoát hơi', min: 1, max: 3 },
      ], 'box_plan'),
      step('q09a-assemble', 'Ráp hộp theo phương án đã thử', 'Khóa đáy trước khi đặt nắp; vách không được bịt đường hơi.', 'Ba bộ phận đã đạt phiếu; chốt mộng tháo được để lần sau thay riêng phần hỏng.', 'box', 'place', 2,
        [option('q09a-fit', 'Ráp đáy và chốt nắp', 'Dùng đúng ba phần đã chốt ở bàn thử.')], ['q09a-fit'], 'Hộp được ráp, đường hơi vẫn mở.', 'heat_box_built'),
      step('q09a-test', 'Thử tải rồi kiểm hơi', 'Phải nhìn cả đáy lẫn khe nắp, không chỉ đóng chặt là xong.', 'Tải thử không làm đáy võng; lỗ nhỏ vẫn thoát hơi; nắp giữ nhiệt tốt hơn nắp khe rộng.', 'box', 'sequence', 2,
        [option('q09a-load', 'Đặt tải đúng phiếu', 'Kiểm chốt và đáy.'), option('q09a-steam', 'Kiểm đường hơi', 'Không bọc kín lỗ nhỏ.')], ['q09a-load', 'q09a-steam'], 'Hộp đã qua cả thử tải và đường hơi.', 'box_tested'),
      step('q09a-handover', 'Giao hộp kèm lời dặn tuyến', 'Nói rõ đánh đổi để dịch trạm không dùng như hộp thoáng.', 'Hộp giữ ấm dành cho tuyến xa trước; trạm gần có thể chờ. Dây buộc không đi qua lỗ hơi.', 'customer', 'deliver', 1,
        [option('q09a-hand', 'Giao hộp và thẻ giữ ấm', 'Thẻ được đưa sang đơn giao cơm.')], ['q09a-hand'], 'Dịch trạm nhận hộp giữ ấm cùng cách dùng; chuyến giao xa trước đã mở.', 'heat_box_delivered'),
    ]);
  const vented = route('b', 'Hộp thoáng, chia lượt giao gần',
    'Giữ cơm ráo và hộp nhẹ; đổi lại phải giao trạm gần trước, phủ mái bạt mà để hở hai bên.', 'thu-mau', [
      step('q09b-promise', 'Nhận yêu cầu cơm ráo', 'Hộp nhẹ không được đánh đổi sự vững của đáy.', 'Người nhận muốn cơm ráo. Tải tay tối đa 6; hộp cần thoáng từ 5 và chịu lực từ 4. Giữ ấm chỉ còn nhờ giao gần trước.', 'customer', 'inspect', 1,
        [option('q09b-needs', 'Ghi tải, độ thoáng và độ vững', 'Tải ≤6, thoáng ≥5, chịu lực ≥4.')], ['q09b-needs'], 'Ba điều kiện của hộp thoáng đã rõ.', 'use_recorded'),
      layoutStep('q09b-design', 'Thử cấu hình hộp thoáng', 'Đổi bộ phận trong cùng một ô để đọc đánh đổi, rồi chốt khi cả ba tiêu chí đạt.', 'Chọn đúng một bộ phận mỗi ô. Cần tải ≤6, thoáng ≥5, chịu lực ≥4. Ghép ba món nhẹ nhất có thể không đủ vững.', 'bench', 3, boxChoices('q09b'), ['q09b-light', 'q09b-slit', 'q09b-cross'], [
        { id: 'mass', label: 'Tải tay', max: 6 }, { id: 'air', label: 'Thoát hơi', min: 5 },
        { id: 'strength', label: 'Chịu lực', min: 4 },
      ], 'box_plan'),
      step('q09b-assemble', 'Lắp hộp có khe thoáng', 'Khe bên hông không bị vách chèn che.', 'Phương án đã đạt; chốt đáy xong mới đặt nắp khe. Hộp không dùng lớp bọc kín sát vách.', 'box', 'place', 2,
        [option('q09b-fit', 'Lắp đáy, nắp và vách theo mẫu', 'Giữ khe bên hông trống.')], ['q09b-fit'], 'Hộp nhẹ đã ráp với khe thoáng.', 'vent_box_built'),
      step('q09b-test', 'Thử xóc và nhìn khe hơi', 'Đáy không lỏng sau thử; khe vẫn mở trước khi giao.', 'Vạch tải không lệch; khe bên hông nhìn xuyên được, nắp không ngậm hơi như loại khít.', 'box', 'sequence', 2,
        [option('q09b-load', 'Thử tải và lắc nhẹ', 'Đáy giữ đúng vạch.'), option('q09b-air', 'Soi khe bên hông', 'Không bị dây hoặc vách chặn.')], ['q09b-load', 'q09b-air'], 'Hộp vừa thoáng vừa đủ vững.', 'box_tested'),
      step('q09b-handover', 'Giao hộp và dặn thứ tự', 'Dịch trạm cần biết cơm ráo đi kèm nguội nhanh hơn.', 'Giao trạm gần trước, sau đó mới đi xa. Dùng mái bạt cách nắp và để hở hai bên.', 'customer', 'deliver', 1,
        [option('q09b-hand', 'Giao hộp và thẻ thoáng', 'Thẻ mở chuyến giao gần trước.')], ['q09b-hand'], 'Dịch trạm đã có hộp thoáng và lịch ghé trạm phù hợp.', 'vent_box_delivered'),
    ]);
  const packing = (prefix, sealed) => {
    const choices = [
      pick(`${prefix}-low`, 'Giá thấp có chèn', 'Tải 2 · giữ ấm 1 · thoáng 1 · giữ tải 3', 'base', 2, 1, 1, 3),
      pick(`${prefix}-high`, 'Giá hai tầng', 'Tải 4 · giữ ấm 1 · thoáng 3 · giữ tải 1', 'base', 4, 1, 3, 1),
      pick(`${prefix}-roof`, 'Mái bạt cách nắp', 'Tải 1 · giữ ấm 0 · thoáng 4 · giữ tải 0', 'lid', 1, 0, 4, 0),
      pick(`${prefix}-wrap`, 'Khăn giữ ấm có cửa hơi', 'Tải 2 · giữ ấm 4 · thoáng 1 · giữ tải 0', 'lid', 2, 4, 1, 0),
      pick(`${prefix}-side`, 'Dây ngang qua quai', 'Tải 1 · giữ ấm 1 · thoáng 2 · giữ tải 2', 'brace', 1, 1, 2, 2),
      pick(`${prefix}-rim`, 'Dây giữ mép hộp', 'Tải 2 · giữ ấm 1 · thoáng 1 · giữ tải 3', 'brace', 2, 1, 1, 3),
    ];
    const result = layoutStep(`${prefix}-packing`, 'Xếp và che hộp trước khi đi',
      'Đổi cách che hay dây để thấy tải, hơi và độ vững thay đổi. Chỉ xác nhận khi đủ các vạch.',
      sealed ? 'Hộp giữ ấm cần giữ nhiệt ≥6, giữ tải ≥5, tải mang ≤6, còn thoáng ≥1.' : 'Hộp thoáng cần thoáng ≥6, giữ tải ≥5, tải mang ≤6. Bạt không ép sát khe bên.',
      'cargo', 3, choices,
      sealed ? [`${prefix}-low`, `${prefix}-wrap`, `${prefix}-side`] : [`${prefix}-low`, `${prefix}-roof`, `${prefix}-side`],
      [{ id: 'mass', label: 'Tải mang', max: 6 }, { id: 'strength', label: 'Giữ tải', min: 5 },
        ...(sealed ? [{ id: 'warmth', label: 'Giữ ấm', min: 6 }, { id: 'air', label: 'Thoát hơi', min: 1 }]
          : [{ id: 'air', label: 'Thoát hơi', min: 6 }])], 'cargo_packed');
    result.layout.slots = [{ id: 'base', label: 'Giá đỡ' }, { id: 'lid', label: 'Che phủ' }, { id: 'brace', label: 'Dây giữ' }];
    return result;
  };
  const trip = (id, title, description, method, requirement, sealed) => {
    const prefix = `q10${id}`;
    const first = sealed ? 'delivery-end' : 'delivery-checkpoint';
    const second = sealed ? 'delivery-checkpoint' : 'delivery-end';
    const r = route(id, title, description, method, [
      step(`${prefix}-docket`, 'Đọc thẻ hộp cùng hai người nhận', 'Lịch ghé trạm phải đi theo hộp đang dùng; hai nhóm mỗi nhóm sáu suất.', sealed ? 'Thẻ giữ ấm: trạm xa nhận trước để kịp đổi ca, trạm gần còn đang làm và nhận sau.' : 'Thẻ hộp thoáng: sáu suất cho trạm gần nhận trước để dùng ngay; sáu suất trạm xa được để trên giá thoáng.', 'document', 'inspect', 1,
        [option(`${prefix}-read`, 'Xác nhận hai phần sáu suất', 'Phiếu có tên người nhận và thẻ hộp.')], [`${prefix}-read`], 'Hai phần cơm và thứ tự nhận đã được thống nhất.', 'cargo_requirements', 'delivery-start'),
      packing(prefix, sealed),
      step(`${prefix}-first`, sealed ? 'Tới trạm xa trước' : 'Tới trạm gần trước', 'Tự đi tới điểm nhận trong thành rồi mới xác nhận.', sealed ? 'Trạm xa đổi ca trước. Hộp giữ ấm và khăn có cửa hơi đã được chốt, không tự đổi sang hộp thoáng.' : 'Trạm gần nhận cơm ráo trước. Mái bạt để hở hai bên, dây đi qua quai.', 'cargo', 'place', 2,
        [option(`${prefix}-arrive-first`, 'Xác nhận đã tới trạm đầu', 'Đứng tại mốc nhận của đơn.')], [`${prefix}-arrive-first`], 'Đã tới trạm đầu bằng đường đi trong thành.', 'leg_one', first),
      step(`${prefix}-give-first`, 'Giao sáu suất, giữ sáu suất', 'Kiểm số hộp trước khi dỡ; chưa được giao cả xe.', 'Hai nhóm có sáu người mỗi nhóm; chỉ dỡ sáu suất thuộc trạm này.', 'customer', 'deliver', 1,
        [option(`${prefix}-six-first`, 'Giao sáu suất đúng phiếu', 'Giữ phần còn lại trên xe.'), option(`${prefix}-all-first`, 'Giao cả mười hai suất', 'Nhóm ở trạm kia chưa được nhận.')], [`${prefix}-six-first`], 'Trạm đầu nhận đủ; phần trạm hai được giữ nguyên.', 'half_delivered', first),
      step(`${prefix}-second`, sealed ? 'Quay tới trạm gần' : 'Đi tiếp tới trạm xa', 'Tự tới mốc thứ hai, không chốt từ bàn trạm đầu.', 'Sáu suất còn lại có phiếu riêng. Dây và lớp che đã kiểm lúc xuất phát vẫn phải còn đúng kiểu.', 'cargo', 'place', 2,
        [option(`${prefix}-arrive-second`, 'Tới điểm nhận thứ hai', 'Giữ đúng lịch ghé theo hộp.')], [`${prefix}-arrive-second`], 'Đã tới trạm thứ hai.', 'leg_two', second),
      step(`${prefix}-receipt`, 'Nhận phản hồi sử dụng và trả hộp', 'Chỉ chốt khi đủ cả hai nhóm; hộp và vật tư được trả dịch trạm.', sealed ? 'Nhóm xa xác nhận cơm còn ấm; nhóm gần đã nhận sáu suất sau. Giấy nhận có đủ hai phần sáu.' : 'Nhóm gần nhận cơm ráo; nhóm xa nhận đủ sau. Hai bên xác nhận bạt không bịt khe.', 'customer', 'sequence', 2,
        [option(`${prefix}-six-second`, 'Giao sáu suất còn lại', 'Đúng phiếu trạm hai.'), option(`${prefix}-confirm`, 'Ghi phản hồi hai nhóm', 'Không cộng đồ hoặc công ngoài sổ nghề.')], [`${prefix}-six-second`, `${prefix}-confirm`], 'Hai trạm đã dùng cơm theo đúng thẻ hộp. Hộp được trả và cách giao được ghi lại.', 'delivery_receipt', second),
    ]);
    if (requirement) r.requires = requirement;
    return r;
  };
  const q09 = quest('q09', 'Hộp phải chịu được đường', 'Đại Hồ nhờ xưởng mộc làm hộp cho mười hai suất cơm đi hai trạm. Giữ ấm hay thoát hơi sẽ đổi chuyến giao kế tiếp.', 'Người thợ mộc của dịch trạm', 'Xưởng mộc · Hộp cơm', 'joinery', 11, ['bench', 'chair', 'document'], ['dinh-muc', 'thu-mau'], [thermal, vented]);
  const q10 = quest('q10', 'Bữa cơm ở đầu kia con đường', 'Hai trạm nhận sáu suất mỗi nơi. Dùng kiểu hộp đã tự làm hoặc mượn hộp trạm để chọn cách xếp và thứ tự giao phù hợp.', 'Người coi dịch trạm', 'Dịch trạm · Chuyến cơm', 'delivery', 12, ['cargo', 'document', 'receipt'], ['day-chuyen', 'du-phong'], [
    trip('a', 'Mang hộp giữ ấm của mình', 'Xếp chắc và giữ nhiệt; đi trạm xa rồi quay lại trạm gần. Dùng thiết kế đã tự kiểm ở xưởng mộc.', 'day-chuyen', 'heat-box', true),
    trip('b', 'Mang hộp thoáng của mình', 'Giữ khe hơi bằng mái bạt; giao trạm gần trước rồi đi xa. Dùng hộp đã tự kiểm ở xưởng mộc.', 'du-phong', 'vent-box', false),
    trip('c', 'Mượn hộp thoáng của trạm', 'Không cần làm mộc trước. Trạm cho mượn đủ hộp; bạn tự xếp, giao gần rồi đi xa và trả hộp.', 'du-phong', null, false),
  ]);
  return {
    quests: [q09, q10],
    outcomes: [
      { questId: 'q09', routeId: 'a', key: 'heat-box', title: 'Hộp giữ ấm đã qua phép thử', objectives: ['Tải tay trong giới hạn, đáy đủ vững', 'Có đường hơi và thẻ giao xa trước'], echoes: [{ key: 'hot-meal-route', text: 'Dịch trạm nhận ra hộp giữ ấm bạn đã tự kiểm. Chuyến cơm này đi trạm xa trước và dùng khăn có cửa hơi.' }] },
      { questId: 'q09', routeId: 'b', key: 'vent-box', title: 'Hộp thoáng đã thử tải', objectives: ['Giữ khe thoáng và giới hạn tải', 'Giao gần trước để cơm còn ngon'], echoes: [{ key: 'dry-meal-route', text: 'Dịch trạm dùng hộp thoáng bạn đã làm. Hãy giữ khe bằng mái bạt và ghé trạm gần trước.' }] },
      { questId: 'q10', routeId: 'a', key: 'hot-meal-route', title: 'Cơm ấm tới trạm xa trước', objectives: ['Giữ ấm mà không bịt hơi', 'Hai nhóm nhận đủ sáu suất'], echoes: [] },
      { questId: 'q10', routeId: 'b', key: 'dry-meal-route', title: 'Chuyến cơm ráo theo hộp riêng', objectives: ['Mái bạt hở hai bên', 'Giao gần trước rồi tới trạm xa'], echoes: [] },
      { questId: 'q10', routeId: 'c', key: 'loaned-meal-route', title: 'Hộp mượn đã về lại dịch trạm', objectives: ['Tự xếp và giao đủ hai nhóm', 'Trả hộp sau khi ghi phản hồi'], echoes: [] },
    ],
  };
}
