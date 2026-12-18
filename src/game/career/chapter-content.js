import { LAYOUT_CONFIRM } from './layout.js';
import { EVIDENCE_CONFIRM } from './interactions.js';

// Authored data only. The caller owns registration, progression and projection.
export function chapterContent({ option, step, route, quest }) {
  const observed = (id, label, detail, object) => ({ ...option(id, label, detail), object });
  const evidenceStep = (id, title, hint, evidence, object, cost, choices, required, reject, success, effect, location) => ({
    ...step(id, title, hint, evidence, object, 'evidence', cost,
      [...choices, { ...option(EVIDENCE_CONFIRM, 'Chốt chứng cứ', 'Giữ các dấu đã kiểm; bỏ suy đoán rồi mới xác nhận.'), confirm: true }],
      [...required, EVIDENCE_CONFIRM], success, effect, location),
    observations: { required, reject },
  });
  const layoutStep = (id, title, hint, evidence, object, cost, choices, solution, slots, checks, success, effect) => ({
    ...step(id, title, hint, evidence, object, 'layout', cost,
      [...choices, { ...option(LAYOUT_CONFIRM, 'Chốt phương án', 'Chọn một cách mỗi ô; chỉ chốt khi mọi vạch đều đạt.'), confirm: true }],
      [...solution, LAYOUT_CONFIRM], success, effect),
    layout: { slots, checks },
    ...(effect === 'light_placed' ? { savePlan: true } : {}),
  });
  const repairPick = (id, label, detail, slot, strength, waste, clearance) => ({
    ...option(id, label, `${detail} Chịu lực ${strength} · hao gỗ ${waste} · khoảng tháo ${clearance}.`),
    slot, stats: { strength, waste, clearance },
  });
  const stagePick = (id, label, detail, slot, visibility, glare, clearance, coherence) => ({
    ...option(id, label, `${detail} Nhìn rõ ${visibility} · chói ${glare} · lối trống ${clearance} · liền chuyện ${coherence}.`),
    slot, stats: { visibility, glare, clearance, coherence },
  });
  const repairSlots = [
    { id: 'joint', label: 'Miệng ghép' }, { id: 'support', label: 'Phần giữ' }, { id: 'access', label: 'Chỗ tháo sửa' },
  ];
  const stageSlots = [
    { id: 'light', label: 'Ánh sáng' }, { id: 'path', label: 'Đường chuyển' }, { id: 'cue', label: 'Dấu chuyển cảnh' },
  ];

  const labels = route('a', 'Dạy An tự kiểm nhãn',
    'Cùng làm hai món, chỉ cách đối phiếu với chữ và hình rồi để An tự rà trước khi giao.', 'dong-nghe', [
      step('q11a-promise', 'Giao cho An một việc có đầu có cuối',
        'An sẽ tự kiểm hai nhãn; bạn làm mẫu và nghe em đọc lại cách kiểm.',
        'Đại Hồ nhận ba suất cơm và ba suất đậu phụ cho hai nhóm. An mới học việc, muốn biết vì sao khay đúng màu vẫn có thể giao nhầm.',
        'customer', 'inspect', 1,
        [option('q11a-share-work', 'Thống nhất bạn làm mẫu, An kiểm lại', 'Giữ hai món theo phiếu; An chịu trách nhiệm đọc nhãn trước khi giao.')],
        ['q11a-share-work'], 'An nhận việc kiểm nhãn, không chỉ đứng nhìn bạn làm hết.', 'work_divided'),
      evidenceStep('q11a-read-signs', 'Cùng An tìm chỗ nhãn bị đổi',
        'Chọn đủ phiếu, dấu trên khay và thẻ vật tư; vị trí nồi không chứng minh món trên khay. Có thể bỏ dấu chọn trước khi chốt.',
        'Phiếu ghi 3 cơm, 3 đậu. Khay có hình bát cơm lại mang chữ ĐẬU; khay hình miếng đậu mang chữ CƠM. Thẻ vật tư ghi gạo, thịt, muối cho cơm và đậu, tương cho món đậu. Hai nồi cùng màu, vị trí nồi không phải quy ước nhận khay.',
        'document', 2, [
          observed('q11a-order', 'Đọc hai món trên phiếu', 'Ba cơm và ba đậu thuộc hai nhóm riêng.', 'document'),
          observed('q11a-swapped-labels', 'So chữ với hình trên hai khay', 'Chữ đang ngược với hình; cả hai nhãn cần đổi về đúng khay.', 'tray'),
          observed('q11a-supply-cards', 'Đối thẻ hai phần vật tư', 'Gạo, thịt, muối thuộc cơm; đậu và tương thuộc món đậu.', 'supplies'),
          observed('q11a-pot-guess', 'Đoán nhãn khay chỉ từ vị trí nồi', 'Vị trí hai nồi không thay được dấu món trên phiếu và khay.', 'pot'),
        ], ['q11a-order', 'q11a-swapped-labels', 'q11a-supply-cards'], ['q11a-pot-guess'],
        'An chỉ được hai nhãn đổi chỗ bằng phiếu, dấu trên khay và thẻ vật tư.', 'labels_caught'),
      step('q11a-model', 'Làm mẫu từ thẻ nồi tới khay',
        'Đọc món trước mỗi mẻ, giữ từng mẻ ở khay có hình tương ứng.',
        'Thẻ cơm ghi 2 gạo, 1 thịt, 1 muối; thẻ đậu ghi 2 đậu, 1 tương. Mỗi mẻ được ba suất, tổng cộng sáu suất của đơn.',
        'pot', 'sequence', 4, [
          option('q11a-read-rice', 'Đọc thẻ cơm cho An nghe', 'Nói cả tên món và định mức ngay cạnh nồi trái.'),
          option('q11a-cook-rice', 'Nấu mẻ cơm, đặt về khay hình bát', 'Ba suất cơm được giữ riêng trong khi chờ sửa nhãn chữ.'),
          option('q11a-cook-tofu', 'Đọc thẻ rồi nấu mẻ đậu', 'Ba suất đậu đặt ở khay hình miếng đậu, không đổi món đã hứa.'),
        ], ['q11a-read-rice', 'q11a-cook-rice', 'q11a-cook-tofu'],
        'Sáu suất đã ở hai khay đúng hình. An thấy rõ đường đối chiếu từ nồi sang khay.', 'four_batches'),
      step('q11a-practice', 'Để An sửa và đọc lại hai nhãn',
        'Đổi chữ về đúng hình rồi nhờ An chỉ lại món cho từng nhóm.',
        'Khay hình bát đang ghi ĐẬU; khay hình miếng đậu đang ghi CƠM. Phiếu và hai thẻ nồi vẫn đặt cạnh khay để cùng kiểm.',
        'tray', 'sequence', 3, [
          option('q11a-label-rice', 'Cùng An gắn chữ CƠM vào khay hình bát', 'Không chuyển thức ăn giữa hai khay.'),
          option('q11a-label-tofu', 'Để An gắn chữ ĐẬU vào khay hình miếng đậu', 'Nhãn chữ và hình cùng chỉ một món.'),
          option('q11a-read-back', 'Nghe An đọc món, số suất và nhóm nhận', 'An tự đối chiếu hai khay, mỗi khay ba suất.'),
        ], ['q11a-label-rice', 'q11a-label-tofu', 'q11a-read-back'],
        'An tự sửa nhãn thứ hai và đọc đúng cả hai nhóm nhận.', 'labels_repaired'),
      step('q11a-independent-check', 'Cho An tự rà phiếu cuối',
        'Yêu cầu An nêu căn cứ; không thay việc kiểm bằng lời hứa sẽ nhớ.',
        'Phiếu có hai dòng: 3 cơm và 3 đậu. Hai khay đã khớp cả chữ lẫn hình. Thẻ kiểm để trống ba ô: phiếu, nồi, khay.',
        'document', 'inspect', 2, [
          option('q11a-three-way-check', 'Để An nối phiếu, thẻ nồi và nhãn khay', 'An đánh dấu đủ ba ô bằng những gì vừa kiểm.'),
          option('q11a-trust-memory', 'Chỉ hỏi An đã thuộc màu chưa', 'Màu không xác định món; ba ô kiểm vẫn cần căn cứ.'),
        ], ['q11a-three-way-check'], 'An tự hoàn tất thẻ kiểm nhãn, có thể giải thích lại cho người nhận.', 'labels_checked'),
      step('q11a-handover', 'Giao hai khay cùng người học việc',
        'Để An đọc nhãn trước người nhận, rồi lưu thẻ kiểm để lần sau dùng lại.',
        'Mỗi nhóm nhận ba suất đúng món. An đã tự rà phiếu, nồi và khay; thẻ kiểm đi theo hộp cơm được trả về xưởng.',
        'customer', 'deliver', 2, [
          option('q11a-deliver', 'Cùng An giao cơm và đậu cho đúng nhóm', 'Hai người nhận đối chiếu món và ba suất trên phiếu.'),
          option('q11a-save-lesson', 'Giao An giữ thẻ kiểm nhãn', 'An tự đọc lại ba điểm kiểm cho Đại Hồ nghe.'),
        ], ['q11a-deliver', 'q11a-save-lesson'],
        'Đại Hồ nhận ra An đã biết tự kiểm nhãn. An cầm thẻ theo bạn sang xưởng, sẵn sàng nhận phần việc tiếp.', 'two_deliveries'),
    ]);
  labels.lesson = 'label-check';

  const samples = route('b', 'Dạy An đọc mẫu trước khi chỉnh',
    'Giữ cùng công thức ở hai nồi, so mẫu rồi để An tự quyết cách giữ nhiệt từ dấu hiệu nhìn thấy.', 'thu-mau', [
      step('q11b-promise', 'Nhận sáu phần cơm cùng An',
        'An cần học phân biệt hơi giữ lâu với cơm chưa đạt, không đổi công thức theo cảm giác.',
        'Đại Hồ cần hai mẻ cơm, mỗi mẻ ba suất. Thẻ thử yêu cầu cùng lượng ở hai nồi; bát đối chứng lấy từ chính mẻ, sau kiểm trả đúng khay của mẻ đó.',
        'document', 'inspect', 1,
        [option('q11b-fixed-recipe', 'Ghi công thức chung và cách giữ mẫu', 'Mỗi mẻ: 2 gạo, 1 thịt, 1 muối; không tạo thêm suất ngoài đơn.')],
        ['q11b-fixed-recipe'], 'An biết phép thử chỉ đổi vị trí nồi, giữ nguyên công thức.', 'use_recorded'),
      step('q11b-prepare', 'Chia hai phần giống nhau',
        'Để An cân phần thứ hai theo đúng vạch của phần đầu.',
        'Vật tư có 4 gạo, 2 thịt, 2 muối. Hai bát mẫu cùng cỡ; thẻ TRÁI và PHẢI có chữ rõ, không dựa vào màu bát.',
        'supplies', 'sequence', 2, [
          option('q11b-first-portion', 'Cân phần đầu theo thẻ', 'Hai gạo, một thịt và một muối.'),
          option('q11b-an-portion', 'Để An cân phần thứ hai và so vạch', 'Cùng định mức để kết quả hai nồi có thể đối chiếu.'),
          option('q11b-mark-samples', 'Đặt thẻ chữ cho hai bát đối chứng', 'Mẫu luôn giữ được nguồn nồi của mình.'),
        ], ['q11b-first-portion', 'q11b-an-portion', 'q11b-mark-samples'],
        'An tự chia được phần thứ hai; hai nguồn mẫu được ghi rõ.', 'portions_balanced'),
      step('q11b-cook', 'Làm hai mẻ và giữ dấu thử',
        'Lần lượt nấu cùng công thức ở hai nồi; dùng cùng vạch theo dõi hơi.',
        'Nồi trái và phải cùng nấc nấu. Khi chuyển sang giữ nhiệt, hơi trái còn sau hai vạch theo dõi, hơi phải lắng ở vạch một. Mẫu của cả hai mẻ đều mềm, không khê.',
        'pot', 'sequence', 4, [
          option('q11b-left-batch', 'Nấu mẻ trái, giữ bát đối chứng', 'Ghi hơi giữ qua hai vạch, không đổi nguyên liệu.'),
          option('q11b-right-batch', 'Nấu mẻ phải theo cùng cách', 'Ghi hơi lắng ở vạch một; đặt mẫu về đúng thẻ PHẢI.'),
          option('q11b-an-record', 'Để An ghi hai kết quả cạnh nhau', 'Cả hai mẫu đều mềm, không khê; khác biệt nằm ở hơi giữ nhiệt.'),
        ], ['q11b-left-batch', 'q11b-right-batch', 'q11b-an-record'],
        'Hai mẻ đủ sáu suất. An đã có cặp mẫu cùng công thức để đọc.', 'sample_batch'),
      evidenceStep('q11b-read-samples', 'Cùng An tách dấu thấy được khỏi suy đoán',
        'Giữ ba dấu về công thức, hơi và khe gió; độ đầy khay không chứng minh nhịp giữ nhiệt đã đúng.',
        'Phiếu hai mẻ cùng định mức, cả hai mẫu mềm và không khê. Bảng nồi ghi trái: hơi qua hai vạch; phải: hơi lắng ở vạch một. Khe gió mở đúng vạch, không bị vật che. Thẻ dặn: mẫu đã đạt mà hơi lâu, khe vẫn thoáng thì hạ một nấc giữ nhiệt. Khay đầy không phải kết quả đo hơi.',
        'pot', 2, [
          observed('q11b-recipe-record', 'Đọc phiếu và kết quả mẫu', 'Cùng công thức; cả hai mẫu mềm, không khê.', 'document'),
          observed('q11b-steam-record', 'Đọc vạch hơi của hai nồi', 'Nồi trái giữ hơi lâu hơn nồi phải ở nấc giữ nhiệt.', 'pot'),
          observed('q11b-clear-vent', 'Kiểm khe gió mở đúng vạch', 'Không có vật che; chưa có căn cứ cho rằng khe bị tắc.', 'vent'),
          observed('q11b-full-tray-guess', 'Kết luận giữ nhiệt đúng vì khay đầy', 'Số suất đủ không thay được kết quả đo hơi của nồi.', 'tray'),
        ], ['q11b-recipe-record', 'q11b-steam-record', 'q11b-clear-vent'], ['q11b-full-tray-guess'],
        'An chỉ đúng khác biệt giữ nhiệt và tự gạt đề nghị đổi công thức.', 'sample_observed'),
      step('q11b-adjust', 'Để An chỉnh rồi so lại mẫu',
        'Chỉ hạ nấc giữ nhiệt của nồi trái; dùng lại bát đối chứng, không nấu thêm mẻ.',
        'Thẻ chỉ dẫn cho hạ một nấc khi mẫu mềm mà hơi giữ lâu. Ở nấc thấp hơn, hơi trái lắng tại vạch một như bên phải; mẫu vẫn mềm, không khê.',
        'pot', 'sequence', 3, [
          option('q11b-lower-hold', 'Cùng An hạ một nấc giữ nhiệt nồi trái', 'Giữ nguyên nấc nấu và thành phần đã dùng.'),
          option('q11b-repeat-comparison', 'Để An so lại cùng bát và vạch hơi', 'Hơi khớp vạch một, mẫu vẫn đạt.'),
          option('q11b-an-conclusion', 'Nghe An nói kết quả trước và sau', 'An nêu đúng phần đã đổi, không kết luận vượt phép thử.'),
        ], ['q11b-lower-hold', 'q11b-repeat-comparison', 'q11b-an-conclusion'],
        'An tự giải thích vì sao chỉ chỉnh giữ nhiệt; sáu suất vẫn thuộc hai mẻ ban đầu.', 'heat_adjusted'),
      step('q11b-handover', 'Giao cơm và để An giữ sổ mẫu',
        'Trả bát đối chứng về đúng khay, chia đủ sáu suất rồi cùng người nhận đối phiếu.',
        'Hai mẻ đều đạt, mỗi mẻ ba suất. Sổ của An có công thức chung, vạch hơi trước và sau chỉnh, cùng kết quả hai bát mẫu.',
        'customer', 'deliver', 2, [
          option('q11b-give-six', 'Giao đủ sáu suất đã đối mẫu', 'Không tính bát đối chứng thành suất thứ bảy.'),
          option('q11b-save-samples', 'Để An trình bày sổ thử cho Đại Hồ', 'An nói rõ đã thấy gì và đã chỉnh phần nào.'),
        ], ['q11b-give-six', 'q11b-save-samples'],
        'Đại Hồ nghe An tự đọc kết quả thử. An mang sổ theo bạn sang xưởng, biết hỏi dấu trước và sau khi sửa.', 'meal_delivered'),
    ]);
  samples.lesson = 'sample-check';

  const repairPin = route('a', 'Thay chốt, giữ nguyên vách',
    'Đo khe và thay chốt vừa lỗ; giữ dấu cũ của chiếc hộp, chừa chỗ tháo riêng khi cần sửa tiếp.', 'doi-chieu', [
      step('q12a-receive', 'Nhận lại hộp có quai lắc',
        'Nghe người dùng trước khi quyết bỏ gỗ cũ.',
        'Hộp cơm được trả về dịch trạm vì quai lắc ở miệng ghép. Khách muốn giữ vách có dấu cũ; An theo bạn để ghi phần hỏng và cách tháo sửa.',
        'customer', 'inspect', 1,
        [option('q12a-preserve', 'Ghi giữ vách, kiểm chỗ quai lắc', 'Chỉ thay phần có dấu hỏng; khách cần tự tháo sửa được.')],
        ['q12a-preserve'], 'An ghi đúng lời người dùng, chưa đánh đồng vỏ cũ với gỗ hỏng.', 'use_recorded'),
      evidenceStep('q12a-find-fault', 'Tìm căn cứ cho việc thay chốt',
        'Kiểm hộp, thước bàn và phiếu thử; bỏ suy đoán phải thay toàn bộ vì hộp đã cũ.',
        'Chốt quai mòn, lỗ ghép hơi rộng nên lắc. Thước trên bàn cho thấy vách liền, đáy không võng; không thấy vết nứt. Phiếu yêu cầu chịu lực ≥6, hao gỗ ≤4, khoảng tháo ≥4. Vỏ sẫm màu không phải phép thử độ bền.',
        'box', 2, [
          observed('q12a-worn-pin', 'Lay quai và chỉ chốt mòn', 'Độ rơ nằm ở chốt và khe ghép nhìn thấy được.', 'box'),
          observed('q12a-intact-wall', 'Đối vách và đáy với thước bàn', 'Vách không nứt, đáy không võng trong phép kiểm.', 'bench'),
          observed('q12a-repair-limits', 'Đọc ba giới hạn sửa', 'Chịu lực từ 6, hao gỗ không quá 4, chỗ tháo từ 4.', 'document'),
          observed('q12a-old-means-bad', 'Tin lời đoán vỏ sẫm là hỏng cả hộp', 'Lời đoán của khách không thay được phép kiểm vách và đáy.', 'customer'),
        ], ['q12a-worn-pin', 'q12a-intact-wall', 'q12a-repair-limits'], ['q12a-old-means-bad'],
        'An đánh dấu chốt mòn và giữ kết quả kiểm vách; phương án sửa có căn cứ.', 'box_inspected'),
      layoutStep('q12a-plan', 'Phối chốt, phần giữ và chỗ tháo',
        'Thay một món trong cùng ô để so số. Có nhiều cách đạt; chỉ ghi nhịp khi chốt đủ ba ô.',
        'Các chỉ số cộng từ ba phần. Cần chịu lực ≥6, hao gỗ ≤4, khoảng tháo ≥4. Chốt quá lớn phải khoét thêm gỗ; đai chắc hơn nhưng chiếm chỗ tháo.',
        'bench', 4, [
          repairPick('q12a-fit-pin', 'Chốt vừa khe đã đo', 'Giữ miệng ghép cũ.', 'joint', 3, 1, 0),
          repairPick('q12a-wide-pin', 'Chốt lớn, khoét rộng miệng', 'Chắc hơn nhưng lấy thêm gỗ.', 'joint', 4, 3, 0),
          repairPick('q12a-thin-shim', 'Chêm mỏng theo khe', 'Bù đúng chỗ rơ.', 'support', 2, 1, 1),
          repairPick('q12a-collar', 'Đai gỗ tháo được', 'Giữ chắc, ôm sát miệng ghép.', 'support', 3, 2, 0),
          repairPick('q12a-pull-groove', 'Đầu chìm có rãnh kéo', 'Đưa dụng cụ vào rãnh để tháo.', 'access', 1, 0, 4),
          repairPick('q12a-short-tab', 'Tai kéo ngắn quay ngoài', 'Dễ cầm, cần thêm một mẩu gỗ.', 'access', 1, 1, 5),
        ], ['q12a-fit-pin', 'q12a-thin-shim', 'q12a-pull-groove'], repairSlots, [
          { id: 'strength', label: 'Chịu lực', min: 6 }, { id: 'waste', label: 'Hao gỗ', max: 4 },
          { id: 'clearance', label: 'Khoảng tháo', min: 4 },
        ], 'Phương án thay chốt đủ lực, ít hao gỗ và có chỗ tháo sửa.', 'box_plan'),
      step('q12a-repair-test', 'Thay chốt rồi thử ngay trên hộp',
        'Dùng đúng phối đã chốt; thử lực và tháo ra được đều là điều kiện giao.',
        'Chốt cũ đã đánh dấu mòn. Vạch thử của phiếu là chịu lực 6; sau khi lắp, quai không rời vạch và dụng cụ vẫn vào được chỗ tháo đã chọn.',
        'box', 'sequence', 4, [
          option('q12a-remove-pin', 'Tháo chốt mòn, giữ lại để đối chiếu', 'Không cắt bỏ vách nguyên.'),
          option('q12a-fit-parts', 'Lắp chốt và phần giữ theo phương án', 'Không tự đổi sang bộ phận chưa kiểm.'),
          option('q12a-load-test', 'Cùng An thử quai theo vạch tải', 'An ghi quai không lắc khỏi dấu sau sửa.'),
          option('q12a-service-test', 'Thử tháo riêng chốt rồi lắp lại', 'Chứng minh hộp còn sửa tiếp được.'),
        ], ['q12a-remove-pin', 'q12a-fit-parts', 'q12a-load-test', 'q12a-service-test'],
        'Hộp đã qua thử quai và thử tháo; An tự chỉ đúng bộ phận vừa thay.', 'pin_repaired'),
      step('q12a-return', 'Trả hộp cùng thẻ sửa của An',
        'Để khách nhìn thấy chốt mới và tự thử lối tháo.',
        'Vách cũ còn nguyên, quai vững sau thử. Thẻ của An vẽ chốt mới, phần giữ và chỗ đưa dụng cụ; chiếc hộp sẽ làm đạo cụ kể chuyến cơm ở chợ.',
        'customer', 'deliver', 2, [
          option('q12a-show-repair', 'Để An chỉ chốt đã thay và cách tháo', 'Khách thử lại quai trước mặt hai người.'),
          option('q12a-hand-box', 'Trả hộp và thẻ sửa', 'Giữ dấu cũ của khách, mang câu chuyện sửa đúng chỗ tới buổi chợ.'),
        ], ['q12a-show-repair', 'q12a-hand-box'],
        'Khách nhận lại hộp. An đã nối được dấu hỏng, phần sửa và phép thử trên cùng một thẻ.', 'box_returned'),
    ]);
  repairPin.requiresQuest = 'q11';
  repairPin.scene = { repair: 'pin' };

  const repairSlat = route('b', 'Nẹp miệng ghép, giữ lối tháo',
    'Dùng nẹp tháo được ôm miệng ghép bị rộng; so mẫu trước và sau mà không bọc kín cả vách hộp.', 'thu-mau', [
      step('q12b-receive', 'Hỏi chuyện chiếc hộp quay về',
        'Giữ vách có dấu cũ; chỉ gia cố vùng quai đang lắc.',
        'Người dùng trả hộp cơm có quai rơ. Chốt mòn và miệng ghép rộng; khách không muốn thay cả vách. An mở sổ để lưu dấu thử trước và sau.',
        'customer', 'inspect', 1,
        [option('q12b-local-repair', 'Ghi sửa riêng miệng ghép', 'Nẹp phải tháo được và không che mất dấu cũ trên vách.')],
        ['q12b-local-repair'], 'An biết nẹp chỉ ôm chỗ rơ, không biến thành lớp bọc kín chiếc hộp.', 'use_recorded'),
      evidenceStep('q12b-find-fault', 'Kiểm chỗ nẹp cần giữ',
        'Giữ dấu lỗ ghép, kết quả thử vách và yêu cầu tháo; đừng lấy vỏ cũ làm chứng cứ gỗ mục.',
        'Quai lắc tại chốt mòn, lỗ ghép hơi rộng. Thước bàn cho thấy đáy không võng, vách không nứt. Phiếu nẹp yêu cầu chịu lực ≥7, hao gỗ ≤4, khoảng tháo ≥4 để gia cố mà vẫn thay riêng được. Không có dấu gỗ mục.',
        'box', 2, [
          observed('q12b-open-joint', 'Kiểm lỗ ghép và chốt mòn', 'Khoanh vùng nẹp tại miệng ghép, không quy hỏng cho cả đáy.', 'box'),
          observed('q12b-wall-test', 'Đối vách, đáy với thước', 'Hai phần còn giữ thẳng trong phép kiểm.', 'bench'),
          observed('q12b-service-card', 'Đọc phiếu nẹp tháo được', 'Đủ lực 7, hao không quá 4, khoảng tháo từ 4.', 'document'),
          observed('q12b-rotten-guess', 'Tin lời đoán cả vách đã mục vì màu cũ', 'Lời đoán của khách chưa có vết nứt hay dấu mục hỗ trợ.', 'customer'),
        ], ['q12b-open-joint', 'q12b-wall-test', 'q12b-service-card'], ['q12b-rotten-guess'],
        'An lưu dấu trước sửa và giới hạn của điều đã kiểm, không ghi thêm hỏng hóc chưa thấy.', 'box_inspected'),
      layoutStep('q12b-plan', 'Chọn nẹp và cách giữ miệng ghép',
        'Một nẹp, một phần giữ, một chỗ tháo. Nẹp hẹp cần phần giữ chắc hơn; nẹp rộng hao nhiều gỗ hơn.',
        'Cộng đủ ba phần để đạt chịu lực ≥7, hao gỗ ≤4, khoảng tháo ≥4. Nẹp không được dán kín vách. Có thể đổi món và so lại trước khi chốt.',
        'bench', 4, [
          repairPick('q12b-narrow-slat', 'Nẹp hẹp dọc thớ', 'Giữ ít gỗ mới quanh miệng ghép.', 'joint', 3, 1, 0),
          repairPick('q12b-wide-slat', 'Nẹp rộng phủ miệng ghép', 'Tự đỡ chắc hơn nhưng tốn thêm gỗ.', 'joint', 4, 3, 0),
          repairPick('q12b-cross-pin', 'Chốt ngang tháo được', 'Giữ nẹp, chừa một phần khoảng hở.', 'support', 2, 1, 1),
          repairPick('q12b-open-collar', 'Đai ôm tháo được', 'Ôm chắc nẹp hẹp, chiếm thêm chỗ.', 'support', 3, 2, 0),
          repairPick('q12b-side-groove', 'Rãnh kéo bên hông', 'Tháo nẹp mà không cạy cả vách.', 'access', 1, 0, 4),
          repairPick('q12b-outer-tab', 'Tai kéo quay ngoài', 'Dễ nắm hơn, thêm một mẩu gỗ.', 'access', 1, 1, 5),
        ], ['q12b-narrow-slat', 'q12b-open-collar', 'q12b-side-groove'], repairSlots, [
          { id: 'strength', label: 'Chịu lực', min: 7 }, { id: 'waste', label: 'Hao gỗ', max: 4 },
          { id: 'clearance', label: 'Khoảng tháo', min: 4 },
        ], 'Nẹp và phần giữ cùng đạt phiếu; chỗ tháo còn đủ rộng.', 'box_plan'),
      step('q12b-repair-test', 'Lắp nẹp rồi so lại dấu quai',
        'Loại chốt mòn, lắp đúng nẹp đã chọn; thử cùng vị trí như trước sửa.',
        'Vạch trước sửa cho thấy quai lắc. Bộ nẹp kèm chốt mới tháo được; sau lắp, quai không trượt khỏi vạch tải 7. Lối tháo vẫn nhìn thấy, vách cũ không bị che kín.',
        'box', 'sequence', 4, [
          option('q12b-remove-worn', 'Tháo chốt mòn khỏi miệng ghép', 'Giữ nguyên vách đã kiểm còn tốt.'),
          option('q12b-fit-slat', 'Lắp nẹp và phần giữ theo phối', 'Dùng chốt mới của bộ nẹp, không dán kín.'),
          option('q12b-compare-test', 'Để An so dấu quai trước và sau thử', 'Cùng điểm thử; sau sửa quai không lắc khỏi vạch.'),
          option('q12b-remove-refit', 'Tháo thử nẹp rồi lắp lại', 'Kiểm khả năng thay riêng phần gia cố.'),
        ], ['q12b-remove-worn', 'q12b-fit-slat', 'q12b-compare-test', 'q12b-remove-refit'],
        'An đọc được thay đổi ở cùng một dấu thử; nẹp đủ lực mà hộp còn tháo sửa được.', 'slat_repaired'),
      step('q12b-return', 'Trả hộp, để An kể phép thử',
        'Nêu đúng phần đã gia cố, không gọi cả hộp là mới.',
        'Khách nhận hộp giữ vách cũ, miệng ghép có nẹp tháo được. Sổ An đặt hai dấu trước và sau cạnh nhau; buổi chợ sẽ kể lại cả chuyến cơm lẫn lần hộp quay về.',
        'customer', 'deliver', 2, [
          option('q12b-explain-test', 'Để An trình bày hai dấu thử', 'Khách thấy rõ phần nẹp mới và phần gỗ cũ được giữ.'),
          option('q12b-hand-box', 'Giao hộp cùng hình chỉ chỗ tháo', 'Người dùng có thể thay riêng bộ nẹp về sau.'),
        ], ['q12b-explain-test', 'q12b-hand-box'],
        'Khách nhận lại hộp đã thử. An đã biết kể một việc sửa bằng dấu trước và sau, không chỉ bằng lời khen.', 'box_returned'),
    ]);
  repairSlat.requiresQuest = 'q11';
  repairSlat.scene = { repair: 'slat' };

  const marketLabels = route('a', 'An giữ nhãn, bạn giữ đường nhìn',
    'An tự rà năm thẻ cảnh từ bài học bếp; bạn vẫn phải chọn đèn trước-bên và lối chuyển để hàng cuối xem được.', 'dong-nghe', [
      step('q13a-promise', 'Nhận năm cảnh kể buổi chợ',
        'Giao An kiểm nhãn, giữ việc dàn sáng và đường đi cho mình.',
        'Năm thẻ có số: 1 Nhận đơn, 2 Chia nồi, 3 Giao đúng khay, 4 Sửa hộp, 5 Nối việc. An biết kiểm nhãn từ bếp; trưởng gánh cần hàng cuối thấy mặt, tay và hiểu đủ chuyện.',
        'document', 'inspect', 1,
        [option('q13a-agree-roles', 'Ghi An giữ thẻ, bạn dàn sân', 'Không giao việc chỉnh đèn cho An chỉ vì em đã biết đọc nhãn.')],
        ['q13a-agree-roles'], 'An nhận việc mình đã học; bạn giữ trách nhiệm về đường nhìn của khán giả.', 'work_divided'),
      evidenceStep('q13a-rear', 'Tự tới hàng cuối trước khi dàn',
        'Đi tới mốc hàng cuối rồi chọn dấu từ người xem, đèn và phiếu. Bỏ ý nghĩ sân nhỏ thì không cần kiểm xa.',
        'Người hàng cuối cho biết tia thẳng gây chói, mặt và tay cần sáng. Hai ổ đèn trước-bên trái, phải hướng về phần diễn; phiếu dặn chừa lối cánh và quay thẻ ra hàng ghế. Sân nhỏ không bảo đảm người ở xa nhìn rõ.',
        'customer', 2, [
          observed('q13a-rear-view', 'Hỏi người hàng cuối về mặt và tay', 'Tiêu chí phải kiểm ở vị trí xa nhất, không thay bằng hàng đầu.', 'customer'),
          observed('q13a-light-sockets', 'Đối hai hướng đèn trước-bên', 'Ánh vào phần diễn, không rọi thẳng hàng ghế.', 'light'),
          observed('q13a-view-card', 'Đọc phiếu lối cánh và thẻ quay ra', 'Người chuyển không được che mặt hoặc thẻ cảnh.', 'document'),
          observed('q13a-small-stage-guess', 'Cho rằng sân nhỏ nên khỏi kiểm xa', 'Kích thước sân không chứng minh hàng cuối nhìn rõ.', 'bench'),
        ], ['q13a-rear-view', 'q13a-light-sockets', 'q13a-view-card'], ['q13a-small-stage-guess'],
        'Bạn đã nhìn từ hàng cuối và ghi hai hướng đèn trước-bên có thể dùng.', 'audience_survey', 'stage-rear'),
      step('q13a-card-order', 'Để An tự nối năm nhãn cảnh',
        'Theo số và tên in trên thẻ; cả cảnh sửa hộp lẫn cảnh nối việc đều phải có.',
        'An đặt thẻ cạnh sổ kiểm nhãn. Thẻ 1–5 còn nguyên, không có cảnh nào được thay bằng lời dẫn ngoài chương trình.',
        'document', 'sequence', 2, [
          option('q13a-scene-one', 'An đặt 1 · Nhận đơn', 'Câu chuyện bắt đầu từ lời hứa với hai nhóm ăn.'),
          option('q13a-scene-two', 'An đặt 2 · Chia nồi', 'Người học việc tập đối thẻ món.'),
          option('q13a-scene-three', 'An đặt 3 · Giao đúng khay', 'Nhãn được kiểm trước bàn giao.'),
          option('q13a-scene-four', 'An đặt 4 · Sửa hộp', 'Chiếc hộp quay về và được sửa riêng chỗ hỏng.'),
          option('q13a-scene-five', 'An đặt 5 · Nối việc', 'Người nhận việc sau đọc được dấu người trước để lại.'),
        ], ['q13a-scene-one', 'q13a-scene-two', 'q13a-scene-three', 'q13a-scene-four', 'q13a-scene-five'],
        'An tự rà đủ chữ, số và thứ tự; việc dàn sáng vẫn chờ bạn quyết.', 'scene_order'),
      layoutStep('q13a-layout', 'Dàn sân cho An giữ nhãn',
        'Mỗi ô có hai cách. Cộng bốn chỉ số; đổi một cách nếu hàng cuối chưa đủ rõ.',
        'Chọn đèn trước-bên, một lối chuyển và một kiểu thẻ cho An. Cần nhìn rõ ≥7, chói ≤3, lối trống ≥5, liền chuyện ≥6. Khả năng đọc nhãn của An không bù được vùng mặt tối.',
        'light', 4, [
          stagePick('q13a-front-left', 'Đèn trước-bên trái', 'Chiếu rõ mặt và tay, tránh hàng ghế.', 'light', 4, 1, 0, 1),
          stagePick('q13a-front-right', 'Đèn trước-bên phải', 'Ánh dịu hơn, cần thẻ đọc xa rõ hơn.', 'light', 3, 0, 0, 2),
          stagePick('q13a-side-path', 'Lối cánh theo vạch', 'Giữ người chuyển ngoài vùng diễn chính.', 'path', 1, 0, 4, 1),
          stagePick('q13a-back-path', 'Lối sát mép sau', 'Rộng hơn nhưng thẻ cần quay ra rõ.', 'path', 0, 0, 5, 2),
          stagePick('q13a-cloth-labels', 'Thẻ số trên vải mờ', 'An rà chữ và hình trước mỗi cảnh.', 'cue', 2, 0, 1, 4),
          stagePick('q13a-turn-board', 'Bảng lật chữ lớn', 'Đọc xa rõ hơn, mặt bảng hắt sáng nhẹ.', 'cue', 3, 1, 1, 3),
        ], ['q13a-front-left', 'q13a-side-path', 'q13a-cloth-labels'], stageSlots, [
          { id: 'visibility', label: 'Nhìn rõ', min: 7 }, { id: 'glare', label: 'Chói', max: 3 },
          { id: 'clearance', label: 'Lối trống', min: 5 }, { id: 'coherence', label: 'Liền chuyện', min: 6 },
        ], 'Đèn trước-bên, lối chuyển và thẻ của An cùng đạt điều kiện hàng cuối.', 'light_placed'),
      step('q13a-rehearse', 'Tổng duyệt phần nối việc',
        'An kiểm thẻ trước khi phát dấu; bạn thử đường đi đúng phối đã chốt.',
        'Vạch sàn tách lối chuyển khỏi vùng diễn. Năm thẻ của An nằm ngang vạch đọc; cảnh 4 dùng hộp đã sửa, cảnh 5 trao thẻ việc cho người kế tiếp.',
        'bench', 'sequence', 3, [
          option('q13a-an-check', 'Để An tự rà nhãn 1–5', 'An đọc đúng tên cảnh trước khi ra dấu.'),
          option('q13a-walk-path', 'Đi thử lối chuyển đã chọn', 'Không che mặt, tay hoặc thẻ của người đang diễn.'),
          option('q13a-link-ending', 'Tập sửa hộp rồi trao việc ở hai cảnh cuối', 'Giữ cả kết quả công việc và người tiếp nhận trong câu chuyện.'),
        ], ['q13a-an-check', 'q13a-walk-path', 'q13a-link-ending'],
        'An tự giữ đúng nhãn qua năm cảnh; bạn thử được lối chuyển không che chuyện.', 'rehearsal_adapted'),
      step('q13a-perform', 'Diễn buổi chợ có người nối việc',
        'Diễn đủ năm cảnh, hỏi người hàng cuối rồi để An nói phần mình đã học.',
        'Ánh sáng trước-bên đã kiểm, thẻ và lối chuyển đã duyệt. Người hàng cuối được hỏi riêng về mặt, tay và câu chuyện chiếc hộp quay về.',
        'customer', 'deliver', 2, [
          option('q13a-show-five', 'Diễn đủ năm cảnh theo thẻ An giữ', 'Từ nhận đơn đến trao việc, không bỏ cảnh sửa hộp.'),
          option('q13a-last-row-feedback', 'Nhận phản hồi người hàng cuối', 'Người xem thấy mặt, tay và nối được chuyện cơm với chiếc hộp.'),
          option('q13a-an-next-job', 'Mời An tự nhận phần kiểm thẻ lần tới', 'An chỉ đúng ba điểm đối nhãn và việc dàn sáng cần người phụ trách.'),
        ], ['q13a-show-five', 'q13a-last-row-feedback', 'q13a-an-next-job'],
        'Trưởng gánh giao An giữ sổ nhãn buổi sau. An từ người cần chỉ từng khay đã tự kiểm được thẻ và biết nhờ bạn dàn sáng.', 'stage_performed'),
    ]);
  marketLabels.requires = 'an-labels';
  marketLabels.requiresQuest = 'q12';

  const marketSamples = route('b', 'An đọc mẫu, đổi dấu cho dịu mắt',
    'An đối mẫu chuyển cảnh từ bài học bếp; bạn chọn dấu thay chớp đèn và dàn ánh sáng ít chói cho hàng cuối.', 'thu-mau', [
      step('q13b-promise', 'Nhận chương trình và mẫu chuyển cảnh',
        'Giữ đủ năm cảnh; giao An so mẫu, không dùng ánh chớp làm dấu chuyển.',
        'Thẻ 1 Nhận đơn, 2 Chia nồi, 3 Giao đúng khay, 4 Sửa hộp, 5 Nối việc đã in rõ. An quen so mẫu trước và sau; trưởng gánh đưa mẫu hai nhịp phách và mẫu thẻ động tác mờ để thay ánh chớp.',
        'document', 'inspect', 1,
        [option('q13b-agree-samples', 'Ghi đủ chuyện và hai dấu thay thế', 'An đối mẫu dấu chuyển; bạn chịu trách nhiệm sáng, lối đi và độ chói.')],
        ['q13b-agree-samples'], 'An nhận phần so mẫu; hai cách thay ánh chớp đã được công khai.', 'work_divided'),
      evidenceStep('q13b-rear', 'Tới hàng cuối để kiểm dấu thay thế',
        'Tự tới mốc xa nhất, kiểm người xem, đèn và mẫu dấu; bỏ suy đoán dấu càng lóe thì càng dễ theo.',
        'Người hàng cuối thấy ánh chớp rọi vào mắt. Đèn trước-bên có chụp giữ mặt và tay sáng. Phiếu mẫu ghi hai nhịp phách nghe rõ, thẻ động tác nền mờ đọc được mà không lóe; không cần ánh chớp để giữ đủ chuyện.',
        'customer', 2, [
          observed('q13b-rear-test', 'Hỏi người hàng cuối về ánh chớp', 'Người xem cần thấy mặt, tay mà không phải né tia sáng.', 'customer'),
          observed('q13b-shade-check', 'Kiểm hai đèn trước-bên có chụp', 'Ánh vào phần diễn; chụp chắn tia thẳng tới hàng ghế.', 'light'),
          observed('q13b-alternative-card', 'Đọc mẫu phách và thẻ nền mờ', 'Hai cách thay ánh chớp đều đã thử đọc từ xa.', 'document'),
          observed('q13b-bright-cue-guess', 'Cho rằng dấu càng lóe càng dễ theo', 'Độ lóe không chứng minh khán giả hiểu được điểm chuyển.', 'bench'),
        ], ['q13b-rear-test', 'q13b-shade-check', 'q13b-alternative-card'], ['q13b-bright-cue-guess'],
        'Bạn đã thử ở hàng cuối; dấu thay thế không cần ánh chớp trực diện.', 'audience_survey', 'stage-rear'),
      step('q13b-teach-cue', 'Cùng An đọc mẫu của năm cảnh',
        'Đối hai mẫu đã in, rồi theo số 1–5 để không rơi mất đoạn sửa hộp.',
        'Mẫu phách có hai nhịp ngắn; mẫu thẻ có động tác bàn tay trên nền mờ. Cả hai cùng báo một điểm chuyển. Năm thẻ có số và tên đầy đủ.',
        'document', 'sequence', 2, [
          option('q13b-compare-beats', 'Để An đối hai nhịp với thẻ mẫu phách', 'An nghe rồi nhắc đúng hai nhịp ngắn.'),
          option('q13b-compare-card', 'Để An so động tác với thẻ nền mờ', 'An chỉ đúng dấu tay thay thế, không chờ đèn chớp.'),
          option('q13b-order-five', 'Xếp 1 Nhận đơn đến 5 Nối việc theo số', 'Giữ Chia nồi, Giao đúng khay và Sửa hộp ở giữa.'),
        ], ['q13b-compare-beats', 'q13b-compare-card', 'q13b-order-five'],
        'An phân biệt được hai dấu thay thế và đọc đủ đường chuyện của năm cảnh.', 'scene_order'),
      layoutStep('q13b-layout', 'Phối ánh dịu và dấu An đọc được',
        'Dùng một dấu thay ánh chớp; so tổng chỉ số trước khi chốt cả ba ô.',
        'Hai hướng đèn đều có chụp trước-bên. Chọn lối đi và dấu phách hoặc thẻ mờ để đạt nhìn rõ ≥7, chói ≤2, lối trống ≥5, liền chuyện ≥7. Mọi số đều cộng từ phần đã chọn.',
        'light', 4, [
          stagePick('q13b-shaded-left', 'Đèn trước-bên trái có chụp', 'Chiếu vào phần diễn, không lóe hàng ghế.', 'light', 4, 0, 0, 1),
          stagePick('q13b-shaded-right', 'Đèn trước-bên phải có chụp', 'Dịu mắt, cần dấu nhìn xa rõ hơn.', 'light', 3, 0, 0, 2),
          stagePick('q13b-wing-path', 'Đường chuyển ở cánh', 'An phát dấu ngoài vùng mặt diễn viên.', 'path', 1, 0, 4, 1),
          stagePick('q13b-rear-path', 'Đường vòng mép sau', 'Thoáng hơn nhưng cần dấu rõ từ xa.', 'path', 0, 0, 5, 2),
          stagePick('q13b-two-beats', 'Hai nhịp phách ngắn', 'An đối nhịp theo mẫu; thay ánh chớp bằng âm thanh.', 'cue', 2, 0, 1, 5),
          stagePick('q13b-matte-hand-card', 'Thẻ động tác nền mờ', 'An giơ đúng mẫu tay; không dùng mặt bóng hay ánh chớp.', 'cue', 3, 1, 1, 4),
        ], ['q13b-shaded-left', 'q13b-wing-path', 'q13b-two-beats'], stageSlots, [
          { id: 'visibility', label: 'Nhìn rõ', min: 7 }, { id: 'glare', label: 'Chói', max: 2 },
          { id: 'clearance', label: 'Lối trống', min: 5 }, { id: 'coherence', label: 'Liền chuyện', min: 7 },
        ], 'Mặt và tay đủ sáng; dấu An đọc được thay ánh chớp mà không làm chói hàng cuối.', 'light_placed'),
      step('q13b-rehearse', 'Để An phát dấu rồi kiểm người nhận',
        'Dùng đúng kiểu phách hoặc thẻ đã chốt; người diễn phải đáp lại được.',
        'An có mẫu đối ngay cạnh vị trí phát dấu. Lối đi nằm ngoài vùng diễn; ở cảnh 4 chiếc hộp được đưa ra, cảnh 5 người kế tiếp nhận thẻ việc.',
        'bench', 'sequence', 3, [
          option('q13b-an-cue', 'Để An tự phát dấu đã chọn theo mẫu', 'Không tự đổi lại thành ánh chớp.'),
          option('q13b-receiver-check', 'Kiểm người diễn đáp đúng điểm chuyển', 'So cả dấu phát và phản hồi, như hai phía của phép thử.'),
          option('q13b-run-ending', 'Chạy nối cảnh sửa hộp và trao việc', 'Giữ đủ năm cảnh, không cắt chuyện để né một lần chuyển.'),
        ], ['q13b-an-cue', 'q13b-receiver-check', 'q13b-run-ending'],
        'An tự phát được dấu thay thế và hỏi lại người nhận; đường chuyện không bị đứt ở hai cảnh cuối.', 'rehearsal_adapted'),
      step('q13b-perform', 'Diễn bằng dấu đã cùng thử',
        'Giữ ánh dịu, diễn đủ chuyện rồi hỏi riêng người hàng cuối.',
        'Chương trình đủ năm cảnh, mẫu dấu của An đã được người diễn đáp đúng. Hàng cuối kiểm mặt, tay, độ chói và đoạn hộp quay về.',
        'customer', 'deliver', 2, [
          option('q13b-show-five', 'Diễn năm cảnh với dấu thay ánh chớp', 'An giữ đúng mẫu đã duyệt.'),
          option('q13b-rear-feedback', 'Hỏi hàng cuối về nhìn rõ và chói mắt', 'Người xem theo được chuyện, không phải né ánh chớp.'),
          option('q13b-an-log', 'Để An ghi dấu phát và phản hồi', 'An tự nêu điều đã thử, kết quả và cách dùng lại ở buổi sau.'),
        ], ['q13b-show-five', 'q13b-rear-feedback', 'q13b-an-log'],
        'Trưởng gánh nhờ An giữ sổ mẫu và tập dấu cho người mới. An đã chuyển từ đọc mẫu cơm sang kiểm được một lần nối cảnh.', 'stage_performed'),
    ]);
  marketSamples.requires = 'an-samples';
  marketSamples.requiresQuest = 'q12';

  const marketSolo = route('c', 'Một người kể, đủ cả chuyện',
    'Tự giữ một đường kể với năm thẻ đặt sẵn; ít lần đổi việc hơn, An ngồi xem và ghi điều mình muốn tập tiếp.', 'so-tay', [
      step('q13c-program', 'Giữ đủ chuyện trên một bảng kể',
        'Một người dẫn, một chỗ đạo cụ, năm thẻ có số; giảm chuyển người, không bỏ cảnh.',
        'Chương trình ghi 1 Nhận đơn, 2 Chia nồi, 3 Giao đúng khay, 4 Sửa hộp, 5 Nối việc. Bạn tự dẫn cả năm, hộp đặt sẵn; An ngồi cùng người xem, chưa phải nhận nhiệm vụ phát dấu.',
        'document', 'sequence', 2, [
          option('q13c-keep-five', 'Đặt đủ năm thẻ theo số trên bảng kể', 'Giữ cả câu chuyện bếp, hộp quay về và việc được trao tiếp.'),
          option('q13c-one-narrator', 'Đánh dấu một người dẫn và hộp đặt sẵn', 'Không đổi vai hoặc chuyển đạo cụ qua nhiều người.'),
        ], ['q13c-keep-five', 'q13c-one-narrator'],
        'Cả năm cảnh có chỗ trên bảng; An có thể xem mà không bị giao việc chưa tập.', 'scene_order'),
      evidenceStep('q13c-rear', 'Tự đi kiểm bảng kể từ hàng cuối',
        'Tới mốc hàng cuối, giữ dấu từ người xem, đèn và chương trình; ít người dẫn không có nghĩa được bỏ kiểm xa.',
        'Người hàng cuối cần đọc năm thẻ, thấy mặt và tay người dẫn. Đèn trước-bên có màn tán tránh tia thẳng. Phiếu chương trình giữ đủ năm cảnh và hai lối cánh không che bảng; kể một người vẫn phải đạt đường nhìn.',
        'customer', 2, [
          observed('q13c-rear-view', 'Hỏi người hàng cuối về bảng, mặt và tay', 'Không lấy tầm nhìn cạnh bàn kể thay tầm nhìn khán giả.', 'customer'),
          observed('q13c-diffuser-check', 'Kiểm màn tán và hướng đèn', 'Mặt và tay sáng mà tia không rọi thẳng hàng ghế.', 'light'),
          observed('q13c-full-program', 'Đối năm thẻ với chương trình', 'Nhận đơn, Chia nồi, Giao đúng khay, Sửa hộp và Nối việc đều có.', 'document'),
          observed('q13c-solo-guess', 'Cho rằng một người kể thì khỏi kiểm xa', 'Ít lần chuyển vai không bảo đảm khán giả đọc được bảng.', 'bench'),
        ], ['q13c-rear-view', 'q13c-diffuser-check', 'q13c-full-program'], ['q13c-solo-guess'],
        'Bạn đã kiểm chỗ người xem xa nhất; bảng năm cảnh còn đọc được.', 'audience_survey', 'stage-rear'),
      layoutStep('q13c-layout', 'Dàn một đường kể đơn giản',
        'Mỗi ô có hai cách đã đo; chọn ánh dịu, lối cánh và cách chỉ cảnh phù hợp.',
        'Một người dẫn không cần chuỗi tín hiệu giữa nhiều vai. Vẫn cần nhìn rõ ≥6, chói ≤2, lối trống ≥5, liền chuyện ≥6; đủ cả ba ô rồi mới chốt.',
        'light', 4, [
          stagePick('q13c-soft-front', 'Đèn trước-bên có màn tán', 'Sáng đều mặt và tay người dẫn.', 'light', 4, 0, 0, 1),
          stagePick('q13c-soft-side', 'Đèn lệch cánh có chụp', 'Giữ vùng kể sáng, tia không rọi thẳng hàng ghế.', 'light', 3, 1, 0, 1),
          stagePick('q13c-left-lane', 'Một lối cánh trái', 'Người dẫn trở về cùng một dấu kể.', 'path', 1, 0, 4, 1),
          stagePick('q13c-right-lane', 'Lối cánh phải sát bảng kể', 'Nhìn bảng gần hơn nhưng lối chỉ còn 3; cần thanh trượt để tổng lối trống đạt 5.', 'path', 2, 0, 3, 2),
          stagePick('q13c-number-pointer', 'Que chỉ theo năm số', 'Chỉ lần lượt các thẻ; khi vung que cần đứng ở lối cánh rộng.', 'cue', 2, 0, 1, 4),
          stagePick('q13c-matte-slider', 'Thanh trượt trên bảng mờ', 'Mỗi lần dịch một thẻ; tay sát bảng nên chừa thêm được khoảng lối.', 'cue', 2, 0, 2, 5),
        ], ['q13c-soft-front', 'q13c-left-lane', 'q13c-number-pointer'], stageSlots, [
          { id: 'visibility', label: 'Nhìn rõ', min: 6 }, { id: 'glare', label: 'Chói', max: 2 },
          { id: 'clearance', label: 'Lối trống', min: 5 }, { id: 'coherence', label: 'Liền chuyện', min: 6 },
        ], 'Một đường kể giữ đủ sáng, thoáng và liền mạch cho cả năm cảnh.', 'light_placed'),
      step('q13c-rehearse', 'Tập kể liền từ bếp tới sân chợ',
        'Dùng đúng bảng và lối đã chốt; chiếc hộp là cầu nối giữa hai phần chuyện.',
        'Năm thẻ đã xếp: nhận lời hứa, làm hai món, giao đúng khay, sửa chiếc hộp quay về, trao lại thẻ việc. Không đổi áo hoặc gọi An lên chuyển đạo cụ.',
        'bench', 'sequence', 3, [
          option('q13c-kitchen-story', 'Tập ba cảnh bếp theo thẻ 1–3', 'Nêu lời hứa, cách làm và việc kiểm trước giao.'),
          option('q13c-box-story', 'Chỉ hộp và kể cảnh sửa số 4', 'Chỉ sửa phần có dấu hỏng, rồi thử lại trước khi trả.'),
          option('q13c-handoff-story', 'Tập trao thẻ việc ở cảnh 5', 'Người nhận tiếp đọc được dấu việc đã làm, câu chuyện có đoạn kết.'),
        ], ['q13c-kitchen-story', 'q13c-box-story', 'q13c-handoff-story'],
        'Cả năm cảnh nối liền trên một bảng; ít chuyển việc hơn nhưng không thiếu đoạn nào.', 'rehearsal_adapted'),
      step('q13c-perform', 'Kể đủ chuyện và nghe An nói lại',
        'Diễn một đường kể, nhận phản hồi xa rồi để An chọn việc muốn học tiếp.',
        'Đèn, lối và bảng đã duyệt. An ngồi hàng cuối cùng người xem, có thể nhìn đủ năm thẻ; chưa cần tự phụ trách nhãn hay mẫu của buổi diễn.',
        'customer', 'deliver', 2, [
          option('q13c-show-five', 'Kể đủ năm cảnh theo bảng', 'Từ đơn cơm tới chiếc hộp và người nối việc.'),
          option('q13c-rear-feedback', 'Hỏi người hàng cuối về mặt, tay và chuyện', 'Khán giả nối được phần bếp với phần sửa hộp.'),
          option('q13c-an-retell', 'Nghe An đọc lại năm thẻ và chọn việc tập', 'An tự chỉ vạch sáng, gọi đúng cảnh sửa hộp và xin tập kiểm thẻ cùng trưởng gánh.'),
        ], ['q13c-show-five', 'q13c-rear-feedback', 'q13c-an-retell'],
        'Trưởng gánh mở một chỗ tập cho An bên bảng kể. An đã tự đọc được đường chuyện và nhận ra việc mình muốn nối tiếp, dù hôm nay bạn tự dẫn sân.', 'stage_performed'),
    ]);
  marketSolo.requiresQuest = 'q12';

  const q11 = quest('q11', 'Bàn tay người học việc',
    'An theo Đại Hồ vào bếp: học kiểm nhãn cùng người làm, hoặc học đọc mẫu trước khi chỉnh. Cách bạn dạy sẽ trở lại ở buổi chợ.',
    'Đại Hồ và An', 'Bếp mỏ Khoáng Sơn', 'kitchen', 16,
    ['gao', 'thit_lon', 'muoi', 'dau', 'tuong', 'pot', 'tray', 'document', 'supplies', 'customer'],
    ['dong-nghe', 'thu-mau'], [labels, samples]);
  const q12 = quest('q12', 'Chiếc hộp quay về',
    'An theo chiếc hộp cơm trở lại xưởng. Tìm đúng chỗ quai rơ, giữ phần gỗ còn tốt và chừa cách sửa cho người dùng sau.',
    'Thợ mộc và An', 'Xưởng mộc · Hộp trả về', 'joinery', 16,
    ['box', 'bench', 'document', 'customer'], ['doi-chieu', 'thu-mau'], [repairPin, repairSlat]);
  const q13 = quest('q13', 'Buổi chợ có người nối việc',
    'Kể năm cảnh từ lời hứa trong bếp tới chiếc hộp được sửa. An có thể nối việc bằng nhãn, bằng mẫu, hoặc bắt đầu từ chỗ người xem cùng một bảng kể trọn chuyện.',
    'Trưởng gánh và An', 'Sân tập Ca Đài · Buổi chợ', 'stage', 16,
    ['document', 'light', 'customer', 'bench'], ['dong-nghe', 'thu-mau', 'so-tay'],
    [marketLabels, marketSamples, marketSolo]);
  for (const item of [q11, q12, q13]) item.chapter = 'mua-mua';
  // Quest completion, including assisted completion, is distinct from lesson mastery.
  q12.requiresQuest = 'q11';
  q13.requiresQuest = 'q12';

  return {
    quests: [q11, q12, q13],
    outcomes: [
      { questId: 'q11', routeId: 'a', key: 'an-labels', title: 'An biết tự đối nhãn',
        objectives: ['An tự nối phiếu, thẻ nồi và nhãn khay', 'Hai nhóm nhận đúng món, mỗi nhóm ba suất'],
        echoes: [{ key: 'repair-pin', text: 'An mang thẻ kiểm từ bếp sang xưởng: trước khi thay chốt, em muốn chỉ đúng dấu hỏng và phần còn tốt.' }] },
      { questId: 'q11', routeId: 'b', key: 'an-samples', title: 'An biết đọc mẫu trước khi chỉnh',
        objectives: ['Giữ cùng công thức để so hai mẫu', 'An tự giải thích dấu trước và sau chỉnh giữ nhiệt'],
        echoes: [{ key: 'repair-slat', text: 'Sổ mẫu của An mở ở bàn mộc. Em đề nghị thử quai cùng một vạch trước và sau khi lắp nẹp.' }] },
      { questId: 'q12', routeId: 'a', key: 'repair-pin', title: 'Hộp trở về với chốt thay riêng được',
        objectives: ['Chỉ thay chốt mòn, giữ vách cũ đã kiểm', 'Đủ lực, trong hạn hao gỗ và còn chỗ tháo sửa'],
        echoes: [{ key: 'market-labels', text: 'Chiếc hộp đã thay chốt bước vào cảnh thứ tư. Thẻ sửa An giữ giúp người xem hiểu việc được trao tiếp ra sao.' }] },
      { questId: 'q12', routeId: 'b', key: 'repair-slat', title: 'Miệng hộp có nẹp tháo được',
        objectives: ['Gia cố đúng miệng ghép, không bọc kín vách', 'An đối dấu thử trước và sau, kiểm lại đường tháo'],
        echoes: [{ key: 'market-samples', text: 'Sổ thử nẹp đi cùng chiếc hộp tới sân chợ. An dùng lại cách so mẫu khi tập dấu chuyển cảnh thay ánh chớp.' }] },
      { questId: 'q13', routeId: 'a', key: 'market-labels', title: 'An nối năm cảnh bằng nhãn đã tự kiểm',
        objectives: ['Bạn giữ đèn trước-bên và kiểm hàng cuối', 'Đủ năm cảnh; An nhận giữ sổ nhãn cho buổi sau'], echoes: [] },
      { questId: 'q13', routeId: 'b', key: 'market-samples', title: 'An giữ mẫu dấu cho buổi chợ dịu mắt',
        objectives: ['Dùng dấu thay ánh chớp, giữ sáng và lối đi đạt phiếu', 'Đủ năm cảnh; An tự ghi dấu phát và phản hồi để dạy người mới'], echoes: [] },
      { questId: 'q13', routeId: 'c', key: 'market-solo', title: 'Một bảng kể trọn chuyện, An có chỗ học tiếp',
        objectives: ['Một người dẫn đủ năm cảnh, hàng cuối nhìn rõ', 'An tự đọc đường chuyện và xin tập kiểm thẻ cùng trưởng gánh'], echoes: [] },
    ],
  };
}
