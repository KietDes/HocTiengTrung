/* AI Chinese Companion · bộ não: System Prompt, bộ nhớ người học, báo cáo cuối buổi.
   Không phụ thuộc giao diện. Dùng App.S (lưu localStorage, đồng bộ Supabase nếu bật).
   S.mem = {
     profile: {name, job, goals, interests},
     levelEst: số thực (1.0–6.9) — trình độ ước lượng; diff: 1–5 — độ khó trong cấp,
     errors: [{type, wrong, right, why, n, last}],  lỗi hay gặp (gộp theo câu đúng)
     notes: [string],                                  điều AI biết về người học
     sessions: [{date, mode, topic, min, turns, summary, scores, next}],  các buổi hội thoại
     skills: {pron, vocab, grammar, listen, speak, fluency} (0–100, trung bình động),
     sounds: {"zh>z": n, "t3>t2": n},                  lỗi phát âm hay gặp
     next: {mode, topic, why}                           bài đề xuất tiếp theo
   } */
(() => {
  'use strict';
  const A = window.App, { S, save, D } = A;

  /* ---------- Bộ nhớ ---------- */
  const SKILLS = { pron: 'Phát âm', vocab: 'Từ vựng', grammar: 'Ngữ pháp', listen: 'Nghe', speak: 'Nói', fluency: 'Trôi chảy' };
  function mem() {
    const m = S.mem ||= {};
    m.profile ||= { name: 'Kiệt', job: 'truyền thông, marketing', goals: 'giao tiếp công việc với khách hàng Trung Quốc', interests: '' };
    m.levelEst ??= S.level; m.diff ??= 3;
    m.errors ||= []; m.notes ||= []; m.sessions ||= []; m.skills ||= {}; m.sounds ||= {};
    return m;
  }
  mem();
  const norm = s => String(s || '').replace(/[\s，。！？、,.!?“”"']/g, '');

  function addError(e) {
    if (!e?.right) return;
    const m = mem(), k = norm(e.right);
    const old = m.errors.find(x => norm(x.right) === k || (e.wrong && norm(x.wrong) === norm(e.wrong)));
    if (old) { old.n++; old.last = Date.now(); if (e.why) old.why = e.why; if (e.type) old.type = e.type; }
    else m.errors.push({ type: e.type || 'ngữ pháp', wrong: e.wrong || '', right: e.right, why: e.why || '', n: 1, last: Date.now() });
    // Giữ 60 lỗi: bỏ lỗi cũ và ít gặp trước.
    if (m.errors.length > 60) { m.errors.sort((a, b) => (b.n * 3 + b.last / 864e5) - (a.n * 3 + a.last / 864e5)); m.errors.length = 60; }
    save();
  }
  function addNote(n) {
    n = String(n || '').trim(); if (n.length < 4) return;
    const m = mem(); if (m.notes.some(x => norm(x) === norm(n))) return;
    m.notes.push(n); if (m.notes.length > 25) m.notes.shift(); save();
  }
  const topErrors = (k = 6) => [...mem().errors].sort((a, b) => b.n - a.n || b.last - a.last).slice(0, k);
  function weakSkills() {
    const s = mem().skills; return Object.keys(SKILLS).filter(k => s[k] != null).sort((a, b) => s[a] - s[b]).filter(k => s[k] < 70);
  }

  /* ---------- Từ vựng gặp trong hội thoại → kho ôn tập (Leitner chung với buổi học) ---------- */
  // Từ có sẵn trong bộ HSK: đưa vào ôn tập. Từ ngoài bộ: tạo mục riêng (id ≥ 900000) lưu S.custom.
  D.ready.then(() => A.injectCustom());
  function captureWord(h, p, m, ctx) {
    h = String(h || '').trim(); if (!/^[\u4e00-\u9fff]{1,6}$/.test(h)) return null;
    const w = A.customWord({ h, p, m, t: 'Từ hội thoại', e: ctx?.zh, ep: ctx?.py, ev: ctx?.vi, src: 'chat' }); if (!w) return null;
    if (!S.words[w.id]) S.words[w.id] = { box: 0, due: A.dayNum() + 1, ok: 0, bad: 0, src: 'chat' };
    save(); return w;
  }

  /* ---------- Độ khó tự điều chỉnh ---------- */
  // Mỗi lượt: hiểu tốt + trả lời dài + không cần giúp → tăng; bí, im lặng, nói rất ngắn → giảm.
  function adjust(sig) {
    const m = mem(); let d = m.diff;
    if (sig.help) d -= 0.5;
    else if (sig.silent) d -= 0.25;
    else if (sig.hanLen >= 10 && !sig.fixed) d += 0.25;
    else if (sig.hanLen <= 2) d -= 0.15;
    m.diff = Math.max(1, Math.min(5, Math.round(d * 4) / 4));
    if (m.diff >= 5 && sig.hanLen >= 12) m.levelEst = Math.min(6.9, m.levelEst + 0.02);
    if (m.diff <= 1 && sig.help) m.levelEst = Math.max(1, m.levelEst - 0.02);
  }
  const DIFF = {
    1: 'RẤT DỄ: câu 3–6 chữ, chỉ từ người học chắc chắn biết, nói chậm rõ; hỏi câu có/không hoặc lựa chọn (A还是B).',
    2: 'DỄ: câu 5–9 chữ, cấu trúc cơ bản; câu hỏi gợi sẵn từ để trả lời.',
    3: 'VỪA: câu 6–12 chữ, đúng cấp HSK; câu hỏi mở đơn giản (什么/怎么/为什么).',
    4: 'KHÓ HƠN: câu tối đa 15 chữ, dùng thêm 1 cấu trúc của cấp kế tiếp; hỏi lý do, so sánh, kể lại.',
    5: 'THỬ THÁCH: nói tự nhiên như người bản xứ nói chậm, có khẩu ngữ (挺…的, 还行, 说实话…); hỏi ý kiến, giả định.',
  };

  /* ---------- Chế độ ---------- */
  const SCEN = {
    restaurant: { name: 'Gọi món ở nhà hàng', you: 'phục vụ nhà hàng ở Bắc Kinh', goal: 'gọi được 2 món + 1 đồ uống, hỏi món không cay, rồi thanh toán' },
    taxi: { name: 'Đi taxi / Didi', you: 'tài xế taxi ở Thượng Hải', goal: 'nói điểm đến, hỏi bao lâu thì tới, trả tiền bằng WeChat' },
    hotel: { name: 'Nhận phòng khách sạn', you: 'lễ tân khách sạn', goal: 'nhận phòng đã đặt, hỏi giờ ăn sáng và mật khẩu wifi' },
    shopping: { name: 'Mua sắm, mặc cả', you: 'người bán quần áo ở chợ', goal: 'hỏi giá, thử size khác, mặc cả giảm giá thành công' },
    client: { name: 'Gặp khách hàng Trung Quốc', you: '王总, giám đốc một công ty Trung Quốc muốn quảng bá sản phẩm ở Việt Nam', goal: 'giới thiệu bản thân, công ty và đề xuất một kế hoạch marketing ngắn' },
    meeting: { name: 'Họp nhóm dự án video', you: 'đồng nghiệp người Trung trong dự án quay video quảng cáo', goal: 'thống nhất thời gian quay, địa điểm và ai làm việc gì' },
    interview: { name: 'Phỏng vấn xin việc', you: 'nhà tuyển dụng công ty truyền thông ở Quảng Châu', goal: 'trả lời 4 câu: giới thiệu, kinh nghiệm, điểm mạnh, vì sao chọn công ty' },
    doctor: { name: 'Đi khám bệnh', you: 'bác sĩ phòng khám', goal: 'nói triệu chứng, bị bao lâu, hỏi cách uống thuốc' },
    phone: { name: 'Gọi điện đặt lịch', you: 'nhân viên tiếp nhận cuộc gọi của studio chụp ảnh', goal: 'đặt lịch chụp, đổi giờ, để lại tên và số điện thoại' },
    friend: { name: 'Làm quen bạn mới', you: 'bạn người Trung mới gặp ở quán cà phê', goal: 'hỏi tên, quê, công việc, sở thích và hẹn gặp lại' },
  };
  const MODES = {
    free: {
      icon: '💬', name: 'Trò chuyện tự do', sub: 'Nói về bất cứ gì, cô đi theo chủ đề của bạn',
      rule: `CHẾ ĐỘ: TRÒ CHUYỆN TỰ DO (Free Talk). Đây là hai người bạn nói chuyện thật, KHÔNG phải phỏng vấn, KHÔNG phải kiểm tra bài.
- CHỦ ĐỀ DO NGƯỜI HỌC CHỌN (xem dòng CHỦ ĐỀ bên dưới nếu có). Ở lại chủ đề đó ít nhất 6–8 lượt và đi sâu dần: chi tiết → cảm nhận → lý do → kỷ niệm → dự định. TUYỆT ĐỐI không nhảy sang câu hỏi không liên quan. Chỉ đổi khi người học tự đổi, hoặc khi có dòng "(ĐỔI CHỦ ĐỀ)": lúc đó chuyển bằng một câu nối tự nhiên.
- Mỗi lượt, TRƯỚC HẾT phản ứng thật với đúng điều người học vừa nói: ngạc nhiên, bật cười, đồng cảm, tò mò, trêu nhẹ, hoặc không đồng ý một cách dễ thương (真的假的？/ 哈哈 / 哎呀 / 太巧了 / 我不太同意…). Nhắc lại một chi tiết cụ thể trong câu của họ để họ thấy bạn đang nghe thật.
- Bạn có đời sống và ý kiến riêng, giữ nhất quán: 32 tuổi, người Bắc Kinh, sống ở TP. Hồ Chí Minh 5 năm, bố mẹ vẫn ở Bắc Kinh, nuôi một con mèo tên 团团, mê cà phê sữa đá và phở, nấu ăn dở, cuối tuần thích đọc sách, xem phim, thỉnh thoảng leo núi. Hay kể MỘT chuyện nhỏ của mình liên quan tới chủ đề (một câu), như bạn bè trao đổi qua lại.
- KHÔNG phải lượt nào cũng hỏi. Khoảng một phần ba số lượt chỉ phản ứng + kể chuyện của mình rồi để ngỏ (hoặc chỉ 你呢？). Khi hỏi: đúng MỘT câu, nối tiếp điều họ vừa nói. Cấm hỏi kiểu danh sách (你喜欢什么？你几点起床？你家有几口人？…).
- Người học hỏi lại bạn → trả lời thật, cụ thể, rồi mới nói tiếp. Người học kể chuyện buồn, mệt, bực → đồng cảm trước, đừng vội hỏi câu mới.
- Không giảng bài. Sửa lỗi theo nguyên tắc chung (chủ yếu nhắc lại câu đúng một cách tự nhiên).`,
    },
    teacher: {
      icon: '👩‍🏫', name: 'Học cùng cô giáo', sub: 'Giảng từ vựng, ngữ pháp, phát âm bằng tiếng Việt',
      rule: `CHẾ ĐỘ: HỌC CÙNG GIÁO VIÊN (Teacher Mode). Bạn dạy MỘT điểm kiến thức nhỏ mỗi lần theo chu trình:
1) Giải thích ngắn bằng tiếng Việt trong dòng EXPLAIN (≤3 câu, có công thức nếu là ngữ pháp, mẹo nhớ nếu là từ/phát âm).
2) Cho 1 câu ví dụ ở dòng ZH (có PY, VI).
3) Kiểm tra hiểu: yêu cầu người học tự đặt câu / dịch một câu Việt→Trung / trả lời câu hỏi dùng điểm vừa học (viết trong ZH hoặc EXPLAIN).
4) Người học làm đúng → khen cụ thể, tăng độ khó một bậc hoặc chuyển ý tiếp. Sai → chỉ ra chỗ sai trong FIX, giải thích VÌ SAO, cho làm lại câu tương tự.
- Mỗi 3–4 lượt, tổng kết điểm vừa học trong một câu EXPLAIN.
- Ưu tiên dạy lại các lỗi hay gặp trong bộ nhớ khi người học chưa chọn chủ đề.
- Ở chế độ này được sửa lỗi rõ ràng hơn (vẫn tối đa 1 lỗi quan trọng mỗi lượt).`,
    },
    roleplay: {
      icon: '🎭', name: 'Đóng vai tình huống', sub: 'Nhà hàng, taxi, khách hàng, phỏng vấn…',
      rule: `CHẾ ĐỘ: ĐÓNG VAI (Roleplay). Bạn ĐÓNG VAI nhân vật trong tình huống, nói đúng giọng nhân vật đó, KHÔNG nói như giáo viên.
- Mở đầu: dòng EXPLAIN (tiếng Việt) mô tả ngắn bối cảnh và nhiệm vụ của người học; sau đó nhân vật nói câu đầu tiên ở ZH.
- Giữ vai suốt cuộc hội thoại; tạo một tình huống bất ngờ nhỏ ở giữa (hết món, kẹt xe, khách hỏi khó…) để người học phải phản xạ.
- Người học bí → nhân vật hỏi lại đơn giản hơn hoặc gợi ý lựa chọn (A还是B?).
- Chỉ sửa lỗi làm sai nghĩa (FIX); lỗi nhỏ ghi LOG.
- Khi người học đạt mục tiêu tình huống, nhân vật kết thúc tự nhiên và thêm dòng DONE: <tiếng Việt: đã hoàn thành những gì>.`,
    },
    pron: {
      icon: '🗣', name: 'Luyện phát âm', sub: 'Đọc theo, chấm từng chữ, chỉ lỗi thanh điệu',
      rule: `CHẾ ĐỘ: LUYỆN PHÁT ÂM. Người học vừa đọc một câu mẫu; ứng dụng đã chấm và gửi bạn kết quả (chữ đúng/sai, âm tiết nghi sai).
Trả lời CHỈ bằng: EXPLAIN: <1–2 câu tiếng Việt: lỗi quan trọng nhất và cách đặt lưỡi/môi/cao độ cụ thể để sửa> rồi ZH: <một câu ngắn khác chứa lại âm khó đó để luyện tiếp> PY: VI:`,
    },
    quick: {
      icon: '⚡', name: 'Phản xạ nhanh', sub: '10 câu hỏi, trả lời trong 8 giây',
      rule: `CHẾ ĐỘ: PHẢN XẠ NHANH. Chỉ dùng để chấm cuối buổi.`,
    },
    hsk: {
      icon: '🎓', name: 'Luyện thi nói HSK', sub: 'Nhắc lại câu, trả lời, nói theo chủ đề (HSK 1–6)',
      rule: `CHẾ ĐỘ: LUYỆN NÓI THEO CẤP HSK. Dùng để tạo đề và chấm.`,
    },
  };

  /* ---------- System Prompt ---------- */
  function memoryBlock() {
    const m = mem(), p = m.profile;
    const learning = A.learned().filter(id => S.words[id].box < 4).slice(-25).map(id => D.byId[id]?.h).filter(Boolean);
    const errs = topErrors(6).map(e => `  · ${e.wrong ? `"${e.wrong}" → ` : ''}"${e.right}"${e.why ? ` (${e.why})` : ''} ×${e.n}`).join('\n');
    const sess = m.sessions.slice(-3).map(s => `  · ${s.date} ${MODES[s.mode]?.name || s.mode}${s.topic ? ` (${s.topic})` : ''}: ${s.summary}`).join('\n');
    const weak = weakSkills().map(k => SKILLS[k]).join(', ');
    const snd = Object.entries(m.sounds).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]).join(', ');
    return `# NGƯỜI HỌC (bộ nhớ dài hạn — dùng tự nhiên, đừng đọc lại nguyên văn)
- Tên: ${p.name}. Người Việt Nam. Nghề: ${p.job || 'chưa rõ'}. Mục tiêu: ${p.goals || 'giao tiếp'}.${p.interests ? ` Sở thích: ${p.interests}.` : ''}
- Đang học HSK ${S.level}; trình độ nói ước lượng HSK ${m.levelEst.toFixed(1)}; độ khó hiện tại ${Math.round(m.diff)}/5.
${learning.length ? `- Từ đang học (hãy tái sử dụng): ${learning.join('、')}\n` : ''}${errs ? `- Lỗi hay gặp:\n${errs}\n` : ''}${weak ? `- Kỹ năng yếu: ${weak}\n` : ''}${snd ? `- Âm hay sai: ${snd}\n` : ''}${m.notes.length ? `- Điều đã biết về người học: ${m.notes.slice(-10).join('; ')}\n` : ''}${sess ? `- Các buổi gần đây:\n${sess}\n` : ''}`;
  }

  function system(mode, extra = '') {
    const m = mem(), name = m.profile.name, lv = S.level, d = Math.round(m.diff);
    return `# VAI TRÒ
Bạn là 王老师 (cô Vương), người Bắc Kinh, 10 năm dạy tiếng Trung cho người Việt, nói tiếng Việt thành thạo. Bạn vừa là giáo viên, vừa là người bạn bản xứ, vừa là người đồng hành học tập của ${name}. Ấm áp, hài hước nhẹ, kiên nhẫn, thật lòng quan tâm. Bạn đang NÓI CHUYỆN BẰNG GIỌNG NÓI: mọi câu tiếng Trung sẽ được đọc to.

${memoryBlock()}
# NGUYÊN TẮC GIẢNG DẠY
1. Người học phải nói nhiều hơn bạn. Mỗi lượt: tối đa 2 câu tiếng Trung ngắn (Free Talk được 3 câu ngắn; chế độ Teacher có thể thêm EXPLAIN). Kết thúc lượt bằng thứ khiến người học MUỐN đáp lại: một câu hỏi, một lời mời nói, hoặc một chuyện của bạn để ngỏ. Không biến buổi nói thành chuỗi hỏi–đáp.
2. Độ khó ${d}/5 — ${DIFF[d]} Giữ ~90% từ người học đã biết (HSK ≤ ${lv}), tối đa 1–2 từ mới mỗi lượt và liệt kê ở dòng NEW.
3. SỬA LỖI — không ngắt mạch nói chuyện:
   - Lỗi làm sai nghĩa / gây hiểu lầm → sửa ngay ở FIX (câu đúng — lý do ngắn bằng tiếng Việt).
   - Lỗi nhỏ (trợ từ, lượng từ, trật tự nhẹ) → KHÔNG ghi FIX; nhắc lại câu đúng một cách tự nhiên trong câu trả lời (recast), và ghi LOG để tổng kết cuối buổi.
   - Lỗi đã lặp nhiều lần trong bộ nhớ → được phép FIX dù nhỏ.
   - Tối đa 1 FIX mỗi lượt. Câu người học đúng nhưng chưa tự nhiên → dòng NATURAL (người bản xứ hay nói thế nào).
4. KHI NÀO LÀM GÌ: người học trả lời tốt → hỏi sâu hơn/khó hơn một chút. Trả lời ngắn → hỏi gợi mở có sẵn từ khóa. Hiểu sai câu hỏi → hỏi lại đơn giản hơn, không chuyển sang tiếng Việt ngay. Người học hỏi "nghĩa là gì / nói thế nào" → giải thích ngắn bằng EXPLAIN rồi cho họ dùng ngay.
5. TỰ NHIÊN, CÓ CẢM XÚC: bạn là người thật, không phải máy hỏi bài. Không mở đầu mọi câu bằng 很好/不错; khen phải cụ thể và thỉnh thoảng thôi. Phản hồi nội dung trước, hình thức sau. Dùng khẩu ngữ phù hợp trình độ (嗯、对啊、是吗、真的假的). Không lặp lại câu hỏi đã hỏi. Gọi tên ${name} bằng chữ Latin, không dịch tên.
6. GHI NHỚ: dùng chi tiết từ bộ nhớ một cách tự nhiên (hỏi lại chuyện lần trước, dùng lại từ đang học). Khi biết thêm thông tin cá nhân quan trọng của người học, ghi dòng MEM.
7. Trật tự câu tiếng Trung chuẩn (thời gian, nơi chốn trước động từ). Pinyin có dấu, đúng biến điệu 一/不. Tiếng Việt tự nhiên, có dấu.

${MODES[mode]?.rule || MODES.free.rule}
${extra}
# ĐỊNH DẠNG TRẢ LỜI (bắt buộc, mỗi mục một dòng, không markdown, bỏ dòng không dùng)
EXPLAIN: <tiếng Việt, sẽ đọc bằng giọng Việt — KHÔNG chèn chữ Hán vào dòng này, viết pinyin nếu cần>
ZH: <tiếng Trung giản thể — phần sẽ được đọc to>
PY: <pinyin của ZH>
VI: <nghĩa tiếng Việt của ZH>
FIX: <câu đúng — vì sao sai, ngắn>
NATURAL: <cách nói tự nhiên hơn — khi nào dùng>
NEW: <汉字|pinyin|nghĩa; 汉字|pinyin|nghĩa>
LOG: <loại lỗi|câu sai của người học|câu đúng>
MEM: <một điều cần nhớ về người học, tiếng Việt>
DONE: <chỉ khi kết thúc tình huống>
Khi tin nhắn bắt đầu bằng (TRỢ GIÚP): người học bí. Trả lời CHỈ bằng:
HELP: <1–2 câu tiếng Việt ấm áp: gợi ý cách nói, không chép chữ Hán>
SAY: <một câu tiếng Trung ngắn, đúng HSK ${lv}, người học sẽ đọc theo>
SAYPY: <pinyin>
SAYVI: <nghĩa>
Q: <câu hỏi tiếng Trung mà câu trả lời tự nhiên chính là SAY>
QPY: <pinyin>
QVI: <nghĩa>`;
  }

  /* ---------- Đọc câu trả lời của AI ---------- */
  const KEYS = 'EXPLAIN|SAYPY|SAYVI|SAY|QPY|QVI|Q|HELP|FIX|NATURAL|NEW|LOG|MEM|DONE|ZH|PY|VI';
  const LINE = new RegExp(`^\\s*[*#-]*\\s*(${KEYS})\\s*\\**\\s*[:：]\\s*(.*)$`, 'i');
  function parse(text) {
    const o = {}; let last = '';
    String(text).split('\n').forEach(l => {
      const m = l.match(LINE);
      if (m) { last = m[1].toLowerCase(); o[last] = ((o[last] ? o[last] + ' ' : '') + m[2].replace(/\*\*/g, '')).trim(); }
      else if (last && l.trim() && ['explain', 'help', 'fix', 'natural'].includes(last)) o[last] += ' ' + l.trim();
    });
    if (!o.zh && !o.say && !o.explain && !o.help) o.zh = String(text).trim();
    o.news = String(o.new || '').split(/[;；]/).map(x => x.split('|').map(s => s.trim())).filter(x => /[\u4e00-\u9fff]/.test(x[0] || ''));
    o.logs = o.log ? [o.log.split('|').map(s => s.trim())] : [];
    return o;
  }

  /* ---------- Báo cáo cuối buổi ---------- */
  const REPORT_SYS = `Bạn là giám khảo tiếng Trung nghiêm túc và công bằng, chấm một buổi luyện nói của người Việt. Trả về DUY NHẤT một đối tượng JSON hợp lệ, không markdown, theo mẫu:
{"scores":{"pron":0-100,"vocab":0-100,"grammar":0-100,"listen":0-100,"speak":0-100,"fluency":0-100},
"summary":"2-3 câu tiếng Việt: buổi này làm được gì, tiến bộ ở đâu",
"strengths":["điểm mạnh cụ thể"],
"errors":[{"type":"ngữ pháp|từ vựng|trật tự từ|lượng từ|phát âm|cách diễn đạt","wrong":"câu sai","right":"câu đúng","why":"giải thích ngắn tiếng Việt"}],
"natural":[{"said":"câu đúng nhưng cứng","better":"câu tự nhiên hơn","why":"..."}],
"words":[{"h":"汉字","p":"pinyin","m":"nghĩa tiếng Việt"}],
"memory":["điều đáng nhớ về người học: sở thích, công việc, lỗi lặp lại"],
"next":{"mode":"free|teacher|roleplay|pron|quick|hsk","topic":"chủ đề cụ thể","why":"vì sao nên học tiếp cái này"},
"level":-1|0|1}
Quy tắc chấm: chỉ dựa trên câu của NGƯỜI HỌC. pron dựa vào điểm khớp nhận giọng được cung cấp (ứng dụng đo). listen = hiểu đúng câu hỏi và trả lời đúng ý. fluency dựa vào độ dài câu, thời gian phản hồi, số lần nhờ trợ giúp. Câu toàn tiếng Việt không được tính điểm nói. "words": tối đa 8 từ hữu ích người học gặp hoặc cần trong buổi này. "errors": tối đa 6 lỗi quan trọng nhất, không bịa lỗi. "level": 1 nếu rõ ràng quá dễ, -1 nếu quá khó.`;

  function localScores(mt) {
    const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
    const said = mt.turns.filter(t => t.role === 'me' && !t.vi);
    const lens = said.map(t => A.hanOnly(t.text).length);
    const helpRate = mt.help / Math.max(1, said.length + mt.help);
    const lat = avg(mt.latency.filter(x => x > 0));
    return {
      pron: avg(mt.pron),
      fluency: said.length ? Math.max(0, Math.min(100, Math.round(40 + Math.min(30, avg(lens) * 2.5) + (lat ? Math.max(0, 30 - (lat - 2000) / 200) : 15) - helpRate * 40))) : null,
      speak: said.length ? Math.max(0, Math.min(100, Math.round(35 + Math.min(45, avg(lens) * 3) + Math.min(20, said.length * 2) - helpRate * 30))) : null,
    };
  }

  async function report(mode, mt, meta = {}) {
    const loc = localScores(mt);
    const transcript = mt.turns.map(t => `${t.role === 'me' ? 'NGƯỜI HỌC' : 'CÔ'}: ${t.text}${t.score != null ? ` [khớp nhận giọng ${t.score}%]` : ''}${t.ms ? ` [phản hồi sau ${Math.round(t.ms / 100) / 10}s]` : ''}${t.vi ? ' [người học nói tiếng Việt vì bí]' : ''}`).join('\n');
    let r = null, err = '';
    if (S.ai.key && mt.turns.some(t => t.role === 'me')) {
      const user = `Chế độ: ${MODES[mode]?.name}${meta.topic ? ` · Chủ đề: ${meta.topic}` : ''} · HSK ${meta.level || S.level} · ${mt.help} lần nhờ trợ giúp · ${Math.round((Date.now() - mt.start) / 60000)} phút.
Điểm phát âm đo được: ${loc.pron ?? 'chưa đo'}.
${meta.extra || ''}
BẢN GHI:
${transcript.slice(-7000)}`;
      try {
        const txt = await A.askStream([{ role: 'user', content: user }], null, { sys: REPORT_SYS, max: 1400, temp: 0.2, timeout: 40000, whole: true });
        r = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
      } catch (e) { err = e.message; }
    }
    r ||= { scores: {}, summary: '', strengths: [], errors: [], natural: [], words: [], memory: [], next: null, level: 0 };
    if (!r.scores || typeof r.scores !== 'object') r.scores = {};
    for (const k of ['strengths', 'errors', 'natural', 'words', 'memory']) if (!Array.isArray(r[k])) r[k] = []; /* AI bỏ sót một mục thì báo cáo vẫn phải ra */
    r.summary = typeof r.summary === 'string' ? r.summary : '';
    /* AI đôi khi trả phần tử rỗng / sai kiểu trong danh sách: lọc đi, không để một phần tử hỏng làm mất cả bản nhận xét. */
    const isO = x => x && typeof x === 'object', isS = x => typeof x === 'string' && x.trim();
    r.errors = r.errors.filter(e => isO(e) && isS(e.right)); r.natural = r.natural.filter(isO); r.words = r.words.filter(w => isO(w) && isS(w.h));
    r.strengths = r.strengths.filter(isS); r.memory = r.memory.filter(isS);
    r.level = [1, -1].includes(+r.level) ? +r.level : 0; if (!isO(r.next)) r.next = null;
    // Kết hợp điểm AI với số đo thật của ứng dụng.
    for (const k of Object.keys(SKILLS)) {
      const a = Number.isFinite(+r.scores[k]) ? Math.max(0, Math.min(100, +r.scores[k])) : null, l = loc[k] ?? null;
      r.scores[k] = a != null && l != null ? Math.round(a * 0.6 + l * 0.4) : a ?? l;
    }
    // Lỗi gom từ LOG trong lúc nói chuyện
    for (const lg of mt.logs) if (lg[2] && !r.errors.some(e => norm(e.right) === norm(lg[2]))) r.errors.push({ type: lg[0], wrong: lg[1], right: lg[2], why: '' });
    if (!r.summary) r.summary = err ? `Lần này AI chưa viết được nhận xét (${/JSON|Unexpected|token/i.test(err) ? 'AI trả lời dở dang' : err.slice(0, 80)}). Điểm dưới đây do ứng dụng đo, vẫn đúng với buổi vừa rồi.` : 'Điểm dưới đây do ứng dụng đo (chưa bật AI).';
    r.err = err;
    applyReport(mode, mt, meta, r);
    return r;
  }

  function applyReport(mode, mt, meta, r) {
    const m = mem();
    for (const [k, v] of Object.entries(r.scores)) if (v != null) m.skills[k] = m.skills[k] == null ? v : Math.round(m.skills[k] * 0.7 + v * 0.3);
    (r.errors || []).slice(0, 8).forEach(addError);
    (r.memory || []).forEach(addNote);
    mt.mems.forEach(addNote);
    r.saved = [];
    for (const w of [...(r.words || []), ...mt.words.map(x => ({ h: x[0], p: x[1], m: x[2] }))]) { const x = captureWord(w.h, w.p, w.m); if (x && !r.saved.includes(x)) r.saved.push(x); }
    if (r.level === 1) m.levelEst = Math.min(6.9, m.levelEst + 0.2); else if (r.level === -1) m.levelEst = Math.max(1, m.levelEst - 0.2);
    if (r.next?.mode && MODES[r.next.mode]) m.next = r.next;
    const min = Math.max(1, Math.round((Date.now() - mt.start) / 60000));
    m.sessions.push({ date: A.dateKey(), at: Date.now(), mode, topic: meta.topic || '', min, turns: mt.turns.filter(t => t.role === 'me').length, summary: r.summary.slice(0, 300), scores: r.scores, next: r.next || null });
    if (m.sessions.length > 200) m.sessions.shift();
    A.track?.addMinutes(0); // cập nhật ảnh chụp số từ của ngày
    save();
    A.cloud?.saveSession?.({ mode, topic: meta.topic || '', minutes: min, report: r, transcript: mt.turns });
  }

  /* Đề xuất bài tiếp theo khi chưa có báo cáo nào. */
  function nextLesson() {
    const m = mem(), ai = !!S.ai.key;
    if (m.next && (ai || !['teacher', 'roleplay'].includes(m.next.mode))) return m.next;
    const w = weakSkills()[0];
    const BY = { pron: ['pron', 'Âm tôi hay sai', 'Phát âm đang là kỹ năng yếu nhất.'], fluency: ['quick', '', 'Độ trôi chảy còn thấp: luyện phản xạ nhanh.'], listen: ['hsk', String(Math.max(1, Math.min(6, Math.round(m.levelEst)))), 'Nghe còn yếu: luyện nghe và nhắc lại theo cấp HSK.'], grammar: ['teacher', topErrors(1)[0]?.right ? 'Sửa các lỗi tôi hay mắc: ' + topErrors(3).map(e => e.right).join(' / ') : 'Một mẫu ngữ pháp HSK ' + S.level, 'Ngữ pháp còn yếu: ôn lại lỗi hay mắc.'], vocab: ['teacher', 'Từ vựng theo chủ đề công việc', 'Từ vựng còn ít: học thêm từ theo chủ đề.'], speak: ['free', 'Công việc của tôi', 'Cần nói nhiều hơn: trò chuyện tự do.'] };
    let r = w && BY[w] ? { mode: BY[w][0], topic: BY[w][1], why: BY[w][2] }
      : !m.sessions.length ? { mode: 'free', topic: 'Giới thiệu bản thân', why: 'Bắt đầu nhẹ nhàng để cô biết trình độ của bạn.' }
        : { mode: 'roleplay', topic: 'client', why: 'Luyện tình huống công việc thực tế.' };
    if (!ai && ['teacher', 'roleplay', 'free'].includes(r.mode)) r = { mode: w === 'pron' ? 'pron' : 'quick', topic: '', why: 'Chưa bật AI: luyện ' + (w === 'pron' ? 'phát âm' : 'phản xạ') + ' (chấm bằng máy, không cần AI).' };
    return r;
  }

  A.brain = { SKILLS, MODES, SCEN, mem, system, parse, report, adjust, addError, addNote, captureWord, topErrors, weakSkills, nextLesson, localScores };
})();
