/* Luyện nói tự do: chỉ 2 lựa chọn — Tự động (rảnh tay) hoặc Bấm mới nói, và tốc độ Chậm/Nhanh.
   Có khóa AI (Groq miễn phí, OpenRouter, Gemini, Claude, OpenAI) thì trò chuyện tự do; không có thì dùng bộ câu hỏi có sẵn.
   Mọi lỗi AI → tự chuyển sang bộ câu hỏi, cuộc nói chuyện không bao giờ dừng. */
(() => {
  'use strict';
  const A = window.App;
  const { $, esc, pick, sleep, S, save } = A;
  const PROVIDERS = A.PROVIDERS = { anthropic: 'Claude (Anthropic) — hiểu tốt nhất, trả phí', groq: 'Groq (miễn phí)', openrouter: 'OpenRouter (có model miễn phí)', gemini: 'Google Gemini', openai: 'ChatGPT (OpenAI)' };
  /* Claude: gọi thẳng Messages API từ trình duyệt bằng khóa của chính người học (lưu trong máy, không đồng bộ lên mạng).
     Thứ tự model: model người học chọn → Opus 5.6 (giỏi nhất) → Sonnet 5.6 → Haiku 5.5 (nhanh, rẻ nhất). */
  const CLAUDE = A.CLAUDE = [
    { id: 'claude-opus-5-6', name: 'Opus 5.6 — giỏi nhất', price: 'ước tính ~300 đ/lượt nói, ~15.000 đ/buổi 30 phút' },
    { id: 'claude-sonnet-5-6', name: 'Sonnet 5.6 — nhanh hơn, rẻ bằng nửa', price: 'ước tính ~150 đ/lượt, ~7.500 đ/buổi' },
    { id: 'claude-haiku-5-5', name: 'Haiku 5.5 — nhanh nhất, rất rẻ', price: 'ước tính ~10 đ/lượt, ~500 đ/buổi' },
  ];
  const AV = '2026-10-21'; // anthropic-version
  const antHeaders = (K, beta) => ({ 'Content-Type': 'application/json', 'x-api-key': K, 'anthropic-version': AV, 'anthropic-dangerous-direct-browser-access': 'true', ...(beta ? { 'anthropic-beta': beta } : {}) });
  const OAI = { openai: 'https://api.openai.com/v1', groq: 'https://api.groq.com/openai/v1', openrouter: 'https://openrouter.ai/api/v1' };
  // 'cloud' = máy chủ Supabase Edge Function của chính bạn (giữ khóa AI ở máy chủ). Xem docs/SETUP-COMPANION.md.
  const base = P => P === 'cloud' ? A.cloud?.aiBase() : OAI[P];
  const bearer = async cfg => cfg.provider === 'cloud' ? await A.cloud?.token() : cfg.key;
  A.aiBase = base; A.aiBearer = bearer;

  function system() {
    const known = A.learned().slice(-30).map(id => A.D.byId[id]?.h).filter(Boolean).join('、');
    return `Bạn là 王老师 (cô Vương), giáo viên tiếng Trung ở Bắc Kinh, luyện nói với Kiệt — người Việt Nam làm truyền thông/marketing, đang học HSK ${S.level}.
Cách trò chuyện:
- ĐI THEO CHỦ ĐỀ CỦA KIỆT: câu đầu phản hồi đúng ý Kiệt vừa nói, câu sau hỏi sâu thêm về CHÍNH chủ đề đó. Chỉ đổi chủ đề khi Kiệt đổi hoặc chủ đề đã hết chuyện.
- Tối đa 2 câu ngắn mỗi lượt, luôn kết thúc bằng câu hỏi. Chỉ dùng từ và ngữ pháp HSK ${S.level}, câu tự nhiên như người Bắc Kinh nói. Gọi tên Kiệt, không dịch tên.${known ? ` Ưu tiên từ Kiệt vừa học: ${known}.` : ''}
- Kiệt nói sai thì thêm dòng FIX.
Định dạng thường (không markdown):
ZH: <tiếng Trung giản thể>
PY: <pinyin có dấu>
VI: <nghĩa tiếng Việt>
FIX: <chỉ khi Kiệt nói sai: câu đúng — giải thích ngắn bằng tiếng Việt>
Khi tin nhắn bắt đầu bằng (TRỢ GIÚP), Kiệt đang bí. Trả lời CHỈ bằng định dạng này:
HELP: <1–2 câu CHỈ tiếng Việt, ấm áp, giải thích ngắn cách nói (không chép chữ Hán vào đây), ví dụ "Ý đó mình dùng mẫu câu 我用… nghĩa là tôi dùng… Em đọc theo cô nhé.">
SAY: <một câu tiếng Trung ngắn, chuẩn ngữ pháp và trật tự từ tiếng Trung (thời gian, nơi chốn đứng TRƯỚC động từ: 我下个月想去北京旅游), đúng HSK ${S.level}>
SAYPY: <pinyin>
SAYVI: <nghĩa>
Q: <câu hỏi tiếng Trung mà câu trả lời tự nhiên chính là SAY>
QPY: <pinyin>
QVI: <nghĩa>`;
  }
  const KEYS = 'SAYPY|SAYVI|SAY|QPY|QVI|Q|HELP|FIX|ZH|PY|VI';
  function parse(text) {
    const o = { zh: '', py: '', vi: '', fix: '' }; let last = '';
    String(text).split('\n').forEach(l => {
      const m = l.match(new RegExp(`^\\s*\\**\\s*(${KEYS})\\s*\\**\\s*[:：]\\s*(.*)$`, 'i'));
      if (m) { last = m[1].toLowerCase(); o[last] = ((o[last] || '') + ' ' + m[2].replace(/\*\*/g, '')).trim(); }
      else if (last === 'vi' && /[\u4e00-\u9fff]/.test(l)) o.zh += l.replace(/[(（][^)）]*[)）]/g, '').trim();
    });
    if (!o.zh && !o.say) o.zh = String(text).trim();
    return o;
  }

  // [hsk, câu hỏi, pinyin, nghĩa, câu trả lời mẫu, pinyin, nghĩa]
  const BANK = [
    [1, '你好！你叫什么名字？', 'Nǐ hǎo! Nǐ jiào shénme míngzi?', 'Xin chào! Bạn tên là gì?', '我叫Kiệt。', 'Wǒ jiào Kiệt.', 'Tôi tên là Kiệt.'],
    [1, '你是哪国人？', 'Nǐ shì nǎ guó rén?', 'Bạn là người nước nào?', '我是越南人。', 'Wǒ shì Yuènán rén.', 'Tôi là người Việt Nam.'],
    [1, '你做什么工作？', 'Nǐ zuò shénme gōngzuò?', 'Bạn làm nghề gì?', '我在一家公司工作。', 'Wǒ zài yì jiā gōngsī gōngzuò.', 'Tôi làm việc ở một công ty.'],
    [1, '你今天忙吗？', 'Nǐ jīntiān máng ma?', 'Hôm nay bạn bận không?', '我今天很忙。', 'Wǒ jīntiān hěn máng.', 'Hôm nay tôi rất bận.'],
    [1, '你喜欢喝什么？', 'Nǐ xǐhuan hē shénme?', 'Bạn thích uống gì?', '我喜欢喝茶。', 'Wǒ xǐhuan hē chá.', 'Tôi thích uống trà.'],
    [1, '你家有几口人？', 'Nǐ jiā yǒu jǐ kǒu rén?', 'Nhà bạn có mấy người?', '我家有四口人。', 'Wǒ jiā yǒu sì kǒu rén.', 'Nhà tôi có bốn người.'],
    [1, '你几点起床？', 'Nǐ jǐ diǎn qǐchuáng?', 'Bạn mấy giờ dậy?', '我六点起床。', 'Wǒ liù diǎn qǐchuáng.', 'Tôi dậy lúc sáu giờ.'],
    [1, '你今年多大？', 'Nǐ jīnnián duō dà?', 'Năm nay bạn bao nhiêu tuổi?', '我今年三十岁。', 'Wǒ jīnnián sānshí suì.', 'Năm nay tôi ba mươi tuổi.'],
    [1, '你喜欢吃什么菜？', 'Nǐ xǐhuan chī shénme cài?', 'Bạn thích ăn món gì?', '我喜欢吃中国菜。', 'Wǒ xǐhuan chī Zhōngguó cài.', 'Tôi thích ăn món Trung Quốc.'],
    [1, '你会说汉语吗？', 'Nǐ huì shuō Hànyǔ ma?', 'Bạn biết nói tiếng Trung không?', '我会说一点儿汉语。', 'Wǒ huì shuō yìdiǎnr Hànyǔ.', 'Tôi biết nói một chút tiếng Trung.'],
    [2, '你周末一般做什么？', 'Nǐ zhōumò yìbān zuò shénme?', 'Cuối tuần bạn thường làm gì?', '我周末一般去打篮球。', 'Wǒ zhōumò yìbān qù dǎ lánqiú.', 'Cuối tuần tôi thường đi chơi bóng rổ.'],
    [2, '你学中文多长时间了？', 'Nǐ xué Zhōngwén duō cháng shíjiān le?', 'Bạn học tiếng Trung bao lâu rồi?', '我学了三个月了。', 'Wǒ xué le sān ge yuè le.', 'Tôi học được ba tháng rồi.'],
    [2, '你最喜欢什么运动？', 'Nǐ zuì xǐhuan shénme yùndòng?', 'Bạn thích môn thể thao nào nhất?', '我最喜欢踢足球。', 'Wǒ zuì xǐhuan tī zúqiú.', 'Tôi thích đá bóng nhất.'],
    [2, '你去过中国吗？', 'Nǐ qù guo Zhōngguó ma?', 'Bạn từng đến Trung Quốc chưa?', '我还没去过，明年想去。', 'Wǒ hái méi qù guo, míngnián xiǎng qù.', 'Tôi chưa từng đi, năm sau muốn đi.'],
    [2, '你每天怎么去公司？', 'Nǐ měitiān zěnme qù gōngsī?', 'Mỗi ngày bạn đến công ty bằng gì?', '我每天坐公交车去公司。', 'Wǒ měitiān zuò gōngjiāochē qù gōngsī.', 'Mỗi ngày tôi đi xe buýt đến công ty.'],
    [2, '你会做饭吗？', 'Nǐ huì zuò fàn ma?', 'Bạn biết nấu ăn không?', '会，我做的鱼很好吃。', 'Huì, wǒ zuò de yú hěn hǎochī.', 'Biết, cá tôi nấu rất ngon.'],
    [2, '你的生日是几月几号？', 'Nǐ de shēngrì shì jǐ yuè jǐ hào?', 'Sinh nhật bạn ngày mấy tháng mấy?', '我的生日是五月八号。', 'Wǒ de shēngrì shì wǔ yuè bā hào.', 'Sinh nhật tôi là ngày 8 tháng 5.'],
    [2, '你觉得汉语难吗？', 'Nǐ juéde Hànyǔ nán ma?', 'Bạn thấy tiếng Trung khó không?', '我觉得汉字很难，但是很有意思。', 'Wǒ juéde Hànzì hěn nán, dànshì hěn yǒu yìsi.', 'Tôi thấy chữ Hán khó, nhưng rất thú vị.'],
    [3, '你为什么学习中文？', 'Nǐ wèishénme xuéxí Zhōngwén?', 'Vì sao bạn học tiếng Trung?', '因为我想和中国客户合作。', 'Yīnwèi wǒ xiǎng hé Zhōngguó kèhù hézuò.', 'Vì tôi muốn hợp tác với khách hàng Trung Quốc.'],
    [3, '你觉得拍视频难不难？', 'Nǐ juéde pāi shìpín nán bu nán?', 'Bạn thấy quay video có khó không?', '我觉得不太难，但是要花很多时间。', 'Wǒ juéde bú tài nán, dànshì yào huā hěn duō shíjiān.', 'Tôi thấy không khó lắm, nhưng tốn nhiều thời gian.'],
    [3, '如果有一个星期的假，你想去哪儿？', 'Rúguǒ yǒu yí ge xīngqī de jià, nǐ xiǎng qù nǎr?', 'Nếu được nghỉ một tuần, bạn muốn đi đâu?', '如果有假，我想去成都吃火锅。', 'Rúguǒ yǒu jià, wǒ xiǎng qù Chéngdū chī huǒguō.', 'Nếu được nghỉ, tôi muốn đi Thành Đô ăn lẩu.'],
    [3, '你平时在哪儿买衣服？', 'Nǐ píngshí zài nǎr mǎi yīfu?', 'Bạn thường mua quần áo ở đâu?', '我一般在网上买衣服，比较方便。', 'Wǒ yìbān zài wǎngshang mǎi yīfu, bǐjiào fāngbiàn.', 'Tôi thường mua quần áo trên mạng, khá tiện.'],
    [3, '你最近在忙什么？', 'Nǐ zuìjìn zài máng shénme?', 'Dạo này bạn bận gì?', '我最近在做一个咖啡店的视频。', 'Wǒ zuìjìn zài zuò yí ge kāfēidiàn de shìpín.', 'Dạo này tôi đang làm video cho một quán cà phê.'],
    [4, '你觉得做营销最重要的是什么？', 'Nǐ juéde zuò yíngxiāo zuì zhòngyào de shì shénme?', 'Bạn thấy làm marketing quan trọng nhất là gì?', '我觉得最重要的是了解客户的需求。', 'Wǒ juéde zuì zhòngyào de shì liǎojiě kèhù de xūqiú.', 'Tôi thấy quan trọng nhất là hiểu nhu cầu khách hàng.'],
    [4, '如果客户对你的方案不满意，你会怎么做？', 'Rúguǒ kèhù duì nǐ de fāng’àn bù mǎnyì, nǐ huì zěnme zuò?', 'Nếu khách không hài lòng với phương án, bạn sẽ làm gì?', '我会先问清楚原因，然后再修改方案。', 'Wǒ huì xiān wèn qīngchu yuányīn, ránhòu zài xiūgǎi fāng’àn.', 'Tôi sẽ hỏi rõ lý do trước, rồi sửa phương án.'],
    [4, '你是怎么安排学习时间的？', 'Nǐ shì zěnme ānpái xuéxí shíjiān de?', 'Bạn sắp xếp thời gian học thế nào?', '我每天晚上学习五十分钟。', 'Wǒ měitiān wǎnshang xuéxí wǔshí fēnzhōng.', 'Mỗi tối tôi học năm mươi phút.'],
    [5, '你认为短视频对年轻人有什么影响？', 'Nǐ rènwéi duǎn shìpín duì niánqīngrén yǒu shénme yǐngxiǎng?', 'Bạn nghĩ video ngắn ảnh hưởng gì đến giới trẻ?', '短视频让信息传播得更快，但是也容易让人分心。', 'Duǎn shìpín ràng xìnxī chuánbō de gèng kuài, dànshì yě róngyì ràng rén fēnxīn.', 'Video ngắn giúp thông tin lan nhanh hơn, nhưng cũng dễ khiến người ta mất tập trung.'],
    [5, '你怎么看待工作和生活的平衡？', 'Nǐ zěnme kàndài gōngzuò hé shēnghuó de pínghéng?', 'Bạn nhìn nhận cân bằng công việc và cuộc sống thế nào?', '我觉得无论多忙，都应该留时间给家人。', 'Wǒ juéde wúlùn duō máng, dōu yīnggāi liú shíjiān gěi jiārén.', 'Tôi nghĩ dù bận đến đâu cũng nên dành thời gian cho gia đình.'],
  ];
  /* ---------- Trò chuyện khi CHƯA có AI: theo CHỦ ĐỀ người học chọn, không hỏi lung tung ----------
     Mỗi chủ đề là một mạch 5 câu nối nhau. Sau mỗi câu trả lời cô PHẢN ỨNG theo điều người học vừa nói (bắt từ khóa), thỉnh thoảng kể chuyện của mình,
     rồi mới hỏi tiếp câu cùng chủ đề. Hết mạch mới sang chủ đề khác. Đây là kịch bản dựng sẵn: muốn cô hiểu và đáp đúng ý thật sự thì cần khóa AI.
     Nút: [hỏi, pinyin, nghĩa, câu mẫu, pinyin, nghĩa, [[từ khóa, phản ứng, pinyin, nghĩa]…], [phản ứng chung, pinyin, nghĩa], [cô kể, pinyin, nghĩa]?] */
  const TOPICS = [
    { key: 'food', re: /ăn|uống|món|ẩm thực|cà phê|吃|喝|饭|菜/i, intro: ['今天我们聊聊吃的吧。', 'Jīntiān wǒmen liáoliao chī de ba.', 'Hôm nay mình nói chuyện ăn uống nhé.'], nodes: [
      ['你喜欢吃什么？', 'Nǐ xǐhuan chī shénme?', 'Bạn thích ăn gì?', '我喜欢吃米饭和鱼。', 'Wǒ xǐhuan chī mǐfàn hé yú.', 'Tôi thích ăn cơm và cá.', [[/鱼/, '哇，我也爱吃鱼！', 'Wā, wǒ yě ài chī yú!', 'Ồ, tôi cũng thích ăn cá!'], [/饺子/, '饺子！我妈妈做的饺子最好吃。', 'Jiǎozi! Wǒ māma zuò de jiǎozi zuì hǎochī.', 'Sủi cảo! Sủi cảo mẹ tôi làm là ngon nhất.'], [/面/, '面条好吃！我也常常吃。', 'Miàntiáo hǎochī! Wǒ yě chángcháng chī.', 'Mì ngon đấy! Tôi cũng hay ăn.'], [/粉/, '越南河粉！我很想吃。', 'Yuènán héfěn! Wǒ hěn xiǎng chī.', 'Phở Việt Nam! Tôi rất muốn ăn.'], [/饭/, '我也每天吃米饭。', 'Wǒ yě měitiān chī mǐfàn.', 'Tôi cũng ăn cơm mỗi ngày.']], ['听起来很好吃！', 'Tīng qǐlai hěn hǎochī!', 'Nghe ngon quá!']],
      ['你会做饭吗？', 'Nǐ huì zuò fàn ma?', 'Bạn biết nấu ăn không?', '我会做一点儿。', 'Wǒ huì zuò yìdiǎnr.', 'Tôi biết nấu một chút.', [[/不会|不太会/, '哈哈，没关系，我也不太会。', 'Hāhā, méi guānxi, wǒ yě bú tài huì.', 'Haha, không sao, tôi cũng không giỏi lắm.'], [/会/, '真厉害！', 'Zhēn lìhai!', 'Giỏi thật!']], ['是吗？', 'Shì ma?', 'Vậy à?'], ['我只会做鸡蛋面。', 'Wǒ zhǐ huì zuò jīdàn miàn.', 'Tôi chỉ biết nấu mì trứng.']],
      ['你常常在家吃饭，还是在外面吃？', 'Nǐ chángcháng zài jiā chī fàn, háishi zài wàimiàn chī?', 'Bạn thường ăn ở nhà hay ăn ngoài?', '我常常在家吃饭。', 'Wǒ chángcháng zài jiā chī fàn.', 'Tôi thường ăn cơm ở nhà.', [[/外/, '我也喜欢去饭店，不用洗碗！', 'Wǒ yě xǐhuan qù fàndiàn, búyòng xǐ wǎn!', 'Tôi cũng thích đi quán, khỏi rửa bát!'], [/家/, '在家吃好，又便宜又好吃。', 'Zài jiā chī hǎo, yòu piányi yòu hǎochī.', 'Ăn ở nhà tốt, vừa rẻ vừa ngon.']], ['明白了。', 'Míngbai le.', 'Hiểu rồi.']],
      ['你喜欢喝茶还是喝咖啡？', 'Nǐ xǐhuan hē chá háishi hē kāfēi?', 'Bạn thích uống trà hay cà phê?', '我喜欢喝咖啡。', 'Wǒ xǐhuan hē kāfēi.', 'Tôi thích uống cà phê.', [[/咖啡/, '越南咖啡很有名！我很想喝。', 'Yuènán kāfēi hěn yǒumíng! Wǒ hěn xiǎng hē.', 'Cà phê Việt Nam rất nổi tiếng! Tôi rất muốn uống.'], [/茶/, '我也爱喝茶，每天都喝。', 'Wǒ yě ài hē chá, měitiān dōu hē.', 'Tôi cũng thích uống trà, ngày nào cũng uống.']], ['好的。', 'Hǎo de.', 'Được.']],
      ['今天你想吃什么？', 'Jīntiān nǐ xiǎng chī shénme?', 'Hôm nay bạn muốn ăn gì?', '今天我想吃面条。', 'Jīntiān wǒ xiǎng chī miàntiáo.', 'Hôm nay tôi muốn ăn mì.', [], ['好主意！说得我都饿了。', 'Hǎo zhǔyi! Shuō de wǒ dōu è le.', 'Ý hay! Nói mà tôi cũng thấy đói rồi.']],
    ] },
    { key: 'family', re: /gia đình|người nhà|bố|mẹ|anh chị|家人|家|爸|妈/i, intro: ['今天我们聊聊你的家人吧。', 'Jīntiān wǒmen liáoliao nǐ de jiārén ba.', 'Hôm nay mình nói về gia đình bạn nhé.'], nodes: [
      ['你家有几口人？', 'Nǐ jiā yǒu jǐ kǒu rén?', 'Nhà bạn có mấy người?', '我家有四口人。', 'Wǒ jiā yǒu sì kǒu rén.', 'Nhà tôi có bốn người.', [[/[五六七八九十]/, '哇，你家人真多，很热闹吧！', 'Wā, nǐ jiā rén zhēn duō, hěn rènao ba!', 'Ồ, nhà bạn đông thật, chắc vui lắm!'], [/[两二三四]/, '跟我家差不多。', 'Gēn wǒ jiā chàbuduō.', 'Gần giống nhà tôi.']], ['是吗？', 'Shì ma?', 'Vậy à?'], ['我家有三口人：爸爸、妈妈和我。', 'Wǒ jiā yǒu sān kǒu rén: bàba, māma hé wǒ.', 'Nhà tôi có ba người: bố, mẹ và tôi.']],
      ['你有兄弟姐妹吗？', 'Nǐ yǒu xiōngdì jiěmèi ma?', 'Bạn có anh chị em không?', '我有一个姐姐。', 'Wǒ yǒu yí ge jiějie.', 'Tôi có một chị gái.', [[/没有/, '我也没有，我是独生女。', 'Wǒ yě méiyǒu, wǒ shì dúshēngnǚ.', 'Tôi cũng không có, tôi là con một.'], [/哥|姐|弟|妹/, '真好！我一直想要一个姐姐。', 'Zhēn hǎo! Wǒ yìzhí xiǎng yào yí ge jiějie.', 'Thích thật! Tôi luôn muốn có một chị gái.']], ['明白了。', 'Míngbai le.', 'Hiểu rồi.']],
      ['你爸爸妈妈做什么工作？', 'Nǐ bàba māma zuò shénme gōngzuò?', 'Bố mẹ bạn làm nghề gì?', '我爸爸是医生，我妈妈是老师。', 'Wǒ bàba shì yīshēng, wǒ māma shì lǎoshī.', 'Bố tôi là bác sĩ, mẹ tôi là giáo viên.', [[/老师/, '跟我一样，都是老师！', 'Gēn wǒ yíyàng, dōu shì lǎoshī!', 'Giống tôi, đều là giáo viên!'], [/医生/, '医生很忙吧？', 'Yīshēng hěn máng ba?', 'Bác sĩ chắc bận lắm nhỉ?'], [/不工作|退休/, '那他们可以好好休息了。', 'Nà tāmen kěyǐ hǎohǎo xiūxi le.', 'Vậy bố mẹ được nghỉ ngơi rồi.']], ['他们一定很辛苦。', 'Tāmen yídìng hěn xīnkǔ.', 'Chắc bố mẹ vất vả lắm.']],
      ['你常常跟家人一起吃饭吗？', 'Nǐ chángcháng gēn jiārén yìqǐ chī fàn ma?', 'Bạn có hay ăn cơm cùng gia đình không?', '我每天晚上跟家人一起吃饭。', 'Wǒ měitiān wǎnshang gēn jiārén yìqǐ chī fàn.', 'Tối nào tôi cũng ăn cơm cùng gia đình.', [[/不|很少/, '工作忙的时候是这样的。', 'Gōngzuò máng de shíhou shì zhèyàng de.', 'Lúc công việc bận thì vậy đó.']], ['真好，一家人一起吃饭最开心。', 'Zhēn hǎo, yì jiā rén yìqǐ chī fàn zuì kāixīn.', 'Thích thật, cả nhà ăn cơm cùng nhau là vui nhất.'], ['我爸爸妈妈在北京，我很想他们。', 'Wǒ bàba māma zài Běijīng, wǒ hěn xiǎng tāmen.', 'Bố mẹ tôi ở Bắc Kinh, tôi rất nhớ họ.']],
      ['你家里谁做饭最好吃？', 'Nǐ jiā li shéi zuò fàn zuì hǎochī?', 'Trong nhà bạn ai nấu ăn ngon nhất?', '我妈妈做饭最好吃。', 'Wǒ māma zuò fàn zuì hǎochī.', 'Mẹ tôi nấu ăn ngon nhất.', [[/妈/, '妈妈做的菜都是最好吃的！', 'Māma zuò de cài dōu shì zuì hǎochī de!', 'Món mẹ nấu lúc nào cũng ngon nhất!'], [/我/, '哇，那你很厉害！', 'Wā, nà nǐ hěn lìhai!', 'Ồ, vậy bạn giỏi quá!']], ['哈哈，我想去你家吃饭！', 'Hāhā, wǒ xiǎng qù nǐ jiā chī fàn!', 'Haha, tôi muốn đến nhà bạn ăn cơm!']],
    ] },
    { key: 'work', re: /công việc|đi làm|nghề|công ty|工作|上班|公司/i, intro: ['今天我们聊聊工作吧。', 'Jīntiān wǒmen liáoliao gōngzuò ba.', 'Hôm nay mình nói chuyện công việc nhé.'], nodes: [
      ['你做什么工作？', 'Nǐ zuò shénme gōngzuò?', 'Bạn làm nghề gì?', '我在一家公司工作。', 'Wǒ zài yì jiā gōngsī gōngzuò.', 'Tôi làm việc ở một công ty.', [[/老师/, '我们是同行！', 'Wǒmen shì tóngháng!', 'Chúng ta cùng nghề!'], [/公司/, '在公司工作，很忙吧？', 'Zài gōngsī gōngzuò, hěn máng ba?', 'Làm ở công ty chắc bận lắm nhỉ?'], [/学生/, '学生时代最开心了。', 'Xuésheng shídài zuì kāixīn le.', 'Thời học sinh là vui nhất.']], ['听起来很有意思！', 'Tīng qǐlai hěn yǒu yìsi!', 'Nghe thú vị đấy!']],
      ['你每天几点上班？', 'Nǐ měitiān jǐ diǎn shàngbān?', 'Mỗi ngày bạn đi làm lúc mấy giờ?', '我每天八点上班。', 'Wǒ měitiān bā diǎn shàngbān.', 'Mỗi ngày tôi đi làm lúc tám giờ.', [[/[五六七]点/, '这么早！我起不来。', 'Zhème zǎo! Wǒ qǐ bu lái.', 'Sớm thế! Tôi không dậy nổi.'], [/[八九十]点/, '跟我差不多。', 'Gēn wǒ chàbuduō.', 'Gần giống tôi.']], ['明白了。', 'Míngbai le.', 'Hiểu rồi.'], ['我八点半开始上课。', 'Wǒ bā diǎn bàn kāishǐ shàngkè.', 'Tôi bắt đầu dạy lúc tám rưỡi.']],
      ['你的工作忙不忙？', 'Nǐ de gōngzuò máng bu máng?', 'Công việc của bạn có bận không?', '我的工作很忙。', 'Wǒ de gōngzuò hěn máng.', 'Công việc của tôi rất bận.', [[/不忙|不太忙/, '真好，有时间学中文！', 'Zhēn hǎo, yǒu shíjiān xué Zhōngwén!', 'Thích thật, có thời gian học tiếng Trung!'], [/忙/, '辛苦了！忙的时候要多休息。', 'Xīnkǔ le! Máng de shíhou yào duō xiūxi.', 'Vất vả rồi! Lúc bận nhớ nghỉ ngơi nhiều nhé.']], ['是吗？', 'Shì ma?', 'Vậy à?']],
      ['你喜欢你的工作吗？', 'Nǐ xǐhuan nǐ de gōngzuò ma?', 'Bạn có thích công việc của mình không?', '我很喜欢我的工作。', 'Wǒ hěn xǐhuan wǒ de gōngzuò.', 'Tôi rất thích công việc của mình.', [[/不喜欢|不太喜欢/, '哎呀，工作不开心很累。', 'Āiyā, gōngzuò bù kāixīn hěn lèi.', 'Ôi, làm việc mà không vui thì mệt lắm.'], [/喜欢/, '太好了！喜欢自己的工作很重要。', 'Tài hǎo le! Xǐhuan zìjǐ de gōngzuò hěn zhòngyào.', 'Tuyệt quá! Thích công việc của mình là rất quan trọng.']], ['我明白。', 'Wǒ míngbai.', 'Tôi hiểu.']],
      ['下班以后你常常做什么？', 'Xiàbān yǐhòu nǐ chángcháng zuò shénme?', 'Tan làm bạn thường làm gì?', '下班以后我常常学中文。', 'Xiàbān yǐhòu wǒ chángcháng xué Zhōngwén.', 'Tan làm tôi thường học tiếng Trung.', [[/学|中文|汉语/, '哇，你真努力！', 'Wā, nǐ zhēn nǔlì!', 'Ồ, bạn chăm thật!'], [/睡|休息/, '哈哈，我也是，下班只想睡觉。', 'Hāhā, wǒ yě shì, xiàbān zhǐ xiǎng shuìjiào.', 'Haha, tôi cũng vậy, tan làm chỉ muốn ngủ.'], [/运动|跑步|打球/, '运动好，身体最重要。', 'Yùndòng hǎo, shēntǐ zuì zhòngyào.', 'Vận động tốt, sức khỏe là quan trọng nhất.']], ['听起来不错！', 'Tīng qǐlai búcuò!', 'Nghe hay đấy!']],
    ] },
    { key: 'hobby', re: /sở thích|cuối tuần|rảnh|giải trí|phim|nhạc|thể thao|爱好|周末|运动|电影|音乐/i, intro: ['今天我们聊聊周末吧。', 'Jīntiān wǒmen liáoliao zhōumò ba.', 'Hôm nay mình nói chuyện cuối tuần nhé.'], nodes: [
      ['周末你喜欢做什么？', 'Zhōumò nǐ xǐhuan zuò shénme?', 'Cuối tuần bạn thích làm gì?', '周末我喜欢看电影。', 'Zhōumò wǒ xǐhuan kàn diànyǐng.', 'Cuối tuần tôi thích xem phim.', [[/电影/, '我也爱看电影！', 'Wǒ yě ài kàn diànyǐng!', 'Tôi cũng thích xem phim!'], [/书/, '爱看书的人最聪明。', 'Ài kàn shū de rén zuì cōngming.', 'Người thích đọc sách là thông minh nhất.'], [/睡/, '哈哈，周末睡觉最舒服。', 'Hāhā, zhōumò shuìjiào zuì shūfu.', 'Haha, cuối tuần ngủ là sướng nhất.'], [/运动|球|跑/, '你真健康！', 'Nǐ zhēn jiànkāng!', 'Bạn khỏe khoắn thật!'], [/朋友/, '跟朋友在一起最开心。', 'Gēn péngyou zài yìqǐ zuì kāixīn.', 'Ở bên bạn bè là vui nhất.']], ['听起来很有意思！', 'Tīng qǐlai hěn yǒu yìsi!', 'Nghe thú vị đấy!'], ['我周末喜欢在家看书、喝茶。', 'Wǒ zhōumò xǐhuan zài jiā kàn shū, hē chá.', 'Cuối tuần tôi thích ở nhà đọc sách, uống trà.']],
      ['你喜欢运动吗？', 'Nǐ xǐhuan yùndòng ma?', 'Bạn có thích thể thao không?', '我喜欢跑步。', 'Wǒ xǐhuan pǎobù.', 'Tôi thích chạy bộ.', [[/不喜欢|不太/, '哈哈，我也不太喜欢，太累了。', 'Hāhā, wǒ yě bú tài xǐhuan, tài lèi le.', 'Haha, tôi cũng không thích lắm, mệt quá.'], [/跑|球|游泳|喜欢/, '真棒！我应该向你学习。', 'Zhēn bàng! Wǒ yīnggāi xiàng nǐ xuéxí.', 'Giỏi quá! Tôi phải học theo bạn.']], ['是吗？', 'Shì ma?', 'Vậy à?']],
      ['你喜欢听什么音乐？', 'Nǐ xǐhuan tīng shénme yīnyuè?', 'Bạn thích nghe nhạc gì?', '我喜欢听中文歌。', 'Wǒ xǐhuan tīng Zhōngwén gē.', 'Tôi thích nghe nhạc Trung.', [[/中文|中国/, '太好了！听中文歌学中文很快。', 'Tài hǎo le! Tīng Zhōngwén gē xué Zhōngwén hěn kuài.', 'Tuyệt! Nghe nhạc Trung học tiếng Trung nhanh lắm.'], [/越南/, '我也想听听越南歌。', 'Wǒ yě xiǎng tīngting Yuènán gē.', 'Tôi cũng muốn nghe thử nhạc Việt.']], ['我也想听听。', 'Wǒ yě xiǎng tīngting.', 'Tôi cũng muốn nghe thử.']],
      ['你常常跟朋友出去玩儿吗？', 'Nǐ chángcháng gēn péngyou chūqu wánr ma?', 'Bạn có hay đi chơi với bạn bè không?', '我周末常常跟朋友出去玩儿。', 'Wǒ zhōumò chángcháng gēn péngyou chūqu wánr.', 'Cuối tuần tôi hay đi chơi với bạn bè.', [[/不|很少/, '在家休息也很好。', 'Zài jiā xiūxi yě hěn hǎo.', 'Ở nhà nghỉ ngơi cũng tốt.']], ['真好！有好朋友很幸福。', 'Zhēn hǎo! Yǒu hǎo péngyou hěn xìngfú.', 'Thích thật! Có bạn tốt là hạnh phúc.']],
      ['这个周末你打算做什么？', 'Zhège zhōumò nǐ dǎsuàn zuò shénme?', 'Cuối tuần này bạn định làm gì?', '这个周末我打算在家学中文。', 'Zhège zhōumò wǒ dǎsuàn zài jiā xué Zhōngwén.', 'Cuối tuần này tôi định ở nhà học tiếng Trung.', [], ['好计划！周末愉快！', 'Hǎo jìhuà! Zhōumò yúkuài!', 'Kế hoạch hay! Cuối tuần vui vẻ nhé!']],
    ] },
    { key: 'study', re: /học|tiếng trung|du lịch|trung quốc|学|中文|汉语|旅游|中国/i, intro: ['今天我们聊聊学中文吧。', 'Jīntiān wǒmen liáoliao xué Zhōngwén ba.', 'Hôm nay mình nói chuyện học tiếng Trung nhé.'], nodes: [
      ['你为什么学中文？', 'Nǐ wèishénme xué Zhōngwén?', 'Vì sao bạn học tiếng Trung?', '因为我想去中国工作。', 'Yīnwèi wǒ xiǎng qù Zhōngguó gōngzuò.', 'Vì tôi muốn sang Trung Quốc làm việc.', [[/工作|公司|客户/, '会中文对工作很有帮助。', 'Huì Zhōngwén duì gōngzuò hěn yǒu bāngzhù.', 'Biết tiếng Trung rất có ích cho công việc.'], [/旅游|玩/, '中国有很多好玩儿的地方！', 'Zhōngguó yǒu hěn duō hǎowánr de dìfang!', 'Trung Quốc có rất nhiều nơi thú vị!'], [/喜欢|有意思/, '我听了真开心！', 'Wǒ tīng le zhēn kāixīn!', 'Nghe mà tôi vui quá!']], ['这个理由很好！', 'Zhège lǐyóu hěn hǎo!', 'Lý do này hay đấy!']],
      ['你学中文多长时间了？', 'Nǐ xué Zhōngwén duō cháng shíjiān le?', 'Bạn học tiếng Trung bao lâu rồi?', '我学了三个月了。', 'Wǒ xué le sān ge yuè le.', 'Tôi học được ba tháng rồi.', [], ['你说得已经很不错了！', 'Nǐ shuō de yǐjīng hěn búcuò le!', 'Bạn nói đã khá tốt rồi đấy!'], ['我学越南语学了五年，还常常说错。', 'Wǒ xué Yuènányǔ xué le wǔ nián, hái chángcháng shuō cuò.', 'Tôi học tiếng Việt năm năm rồi mà vẫn hay nói sai.']],
      ['你觉得中文什么最难？', 'Nǐ juéde Zhōngwén shénme zuì nán?', 'Bạn thấy tiếng Trung khó nhất là gì?', '我觉得汉字最难。', 'Wǒ juéde Hànzì zuì nán.', 'Tôi thấy chữ Hán khó nhất.', [[/汉字|写/, '汉字是难，每天写几个就好了。', 'Hànzì shì nán, měitiān xiě jǐ ge jiù hǎo le.', 'Chữ Hán đúng là khó, mỗi ngày viết vài chữ là được.'], [/声调|发音|说/, '声调多听多说就好了，别怕。', 'Shēngdiào duō tīng duō shuō jiù hǎo le, bié pà.', 'Thanh điệu thì nghe nhiều nói nhiều là ổn, đừng sợ.'], [/听/, '听力要每天练，慢慢来。', 'Tīnglì yào měitiān liàn, mànmàn lái.', 'Nghe thì phải luyện mỗi ngày, từ từ thôi.']], ['我明白，慢慢来。', 'Wǒ míngbai, mànmàn lái.', 'Tôi hiểu, cứ từ từ.']],
      ['你去过中国吗？', 'Nǐ qù guo Zhōngguó ma?', 'Bạn từng đến Trung Quốc chưa?', '我还没去过。', 'Wǒ hái méi qù guo.', 'Tôi chưa từng đi.', [[/没/, '以后一定要去看看！', 'Yǐhòu yídìng yào qù kànkan!', 'Sau này nhất định phải đi xem nhé!'], [/去过/, '真的吗？太好了！', 'Zhēn de ma? Tài hǎo le!', 'Thật à? Tuyệt quá!']], ['是吗？', 'Shì ma?', 'Vậy à?'], ['我是北京人，北京的秋天最漂亮。', 'Wǒ shì Běijīng rén, Běijīng de qiūtiān zuì piàoliang.', 'Tôi là người Bắc Kinh, mùa thu Bắc Kinh đẹp nhất.']],
      ['你最想去中国的哪个城市？', 'Nǐ zuì xiǎng qù Zhōngguó de nǎge chéngshì?', 'Bạn muốn đến thành phố nào của Trung Quốc nhất?', '我最想去北京。', 'Wǒ zuì xiǎng qù Běijīng.', 'Tôi muốn đến Bắc Kinh nhất.', [[/北京/, '欢迎你来北京，我请你吃烤鸭！', 'Huānyíng nǐ lái Běijīng, wǒ qǐng nǐ chī kǎoyā!', 'Chào mừng bạn đến Bắc Kinh, tôi mời bạn ăn vịt quay!'], [/上海/, '上海很漂亮，晚上特别好看。', 'Shànghǎi hěn piàoliang, wǎnshang tèbié hǎokàn.', 'Thượng Hải rất đẹp, buổi tối đặc biệt đẹp.'], [/成都/, '成都的火锅和熊猫都很有名！', 'Chéngdū de huǒguō hé xióngmāo dōu hěn yǒumíng!', 'Lẩu và gấu trúc ở Thành Đô đều rất nổi tiếng!']], ['好地方！你一定会喜欢的。', 'Hǎo dìfang! Nǐ yídìng huì xǐhuan de.', 'Nơi hay đấy! Bạn chắc chắn sẽ thích.']],
    ] },
  ];
  let curQ = null, th = null, thN = 0;
  const hintOf = n => [1, n[0], n[1], n[2], n[3], n[4], n[5]]; /* cùng dạng một dòng của BANK: [cấp, hỏi, pinyin, nghĩa, mẫu trả lời, pinyin, nghĩa] */
  const join3 = (...xs) => { const L = xs.filter(Boolean); return { zh: L.map(x => x[0]).join(''), py: L.map(x => x[1]).join(' '), vi: L.map(x => x[2]).join(' ') }; };
  /** how: 'open' = bắt đầu buổi, 'switch' = người học vừa đổi chủ đề, '' = lượt nói bình thường. */
  function offline(lastUser, topic, how) {
    const start = t => { th = { t, i: 0 }; curQ = hintOf(t.nodes[0]); return t; };
    /* Mở đầu, hoặc người học vừa đổi chủ đề: vào đúng chủ đề họ chọn (không chọn thì xoay vòng). */
    if (!th || how || (topic != null && th.asked !== topic)) {
      const t = start(TOPICS.find(x => x.re.test(String(topic || ''))) || TOPICS[thN++ % TOPICS.length]); th.asked = topic ?? '';
      return { ...join3(how === 'switch' ? ['好啊，换个话题！', 'Hǎo a, huàn ge huàtí!', 'Được, mình đổi chủ đề nhé!'] : !how && lastUser ? ['好的，我们接着聊。', 'Hǎo de, wǒmen jiēzhe liáo.', 'Được, mình nói tiếp nhé.'] /* AI vừa lỗi giữa buổi: nối tiếp, không chào lại từ đầu */ : ['你好！', 'Nǐ hǎo!', 'Chào bạn!'], t.intro, t.nodes[0]), fix: '', hint: curQ };
    }
    const n = th.t.nodes[th.i], han = A.hanOnly(lastUser || '').length;
    if (!lastUser) return { ...join3(n), fix: '', hint: curQ }; /* chưa nói gì: nhắc lại câu đang hỏi, không nhảy câu */
    /* Chưa trả lời bằng tiếng Trung: động viên, giữ nguyên câu hỏi, đưa câu mẫu. */
    if (han < 1) return { ...join3(['没关系，慢慢来。', 'Méi guānxi, mànmàn lái.', 'Không sao, cứ từ từ.'], n), fix: `Hãy trả lời bằng tiếng Trung, ví dụ: ${n[3]} (${n[4]}) — ${n[5]}`, hint: curQ };
    const hit = (n[6] || []).find(k => k[0].test(lastUser)), react = hit ? hit.slice(1) : n[7];
    const fix = han <= 2 ? `Nói cả câu sẽ tự nhiên hơn, ví dụ: ${n[3]} (${n[4]}) — ${n[5]}` : '';
    th.i++;
    if (th.i < th.t.nodes.length) { const nx = th.t.nodes[th.i]; curQ = hintOf(nx); return { ...join3(react, n[8], nx), fix, hint: curQ }; }
    /* Hết mạch của chủ đề này: khép lại cho tự nhiên rồi mới sang chủ đề kế. */
    const asked = th.asked, t = start(TOPICS[(TOPICS.indexOf(th.t) + 1) % TOPICS.length]); th.asked = asked;
    return { ...join3(react, ['这个话题聊得真开心！', 'Zhège huàtí liáo de zhēn kāixīn!', 'Nói chuyện chủ đề này vui thật!'], t.intro, t.nodes[0]), fix, hint: curQ };
  }

  async function gfetch(url, opt, key) {
    let r = await fetch(url, { ...opt, headers: { ...(opt.headers || {}), 'x-goog-api-key': key } });
    if ([400, 401, 403].includes(r.status)) { const r2 = await fetch(url + (url.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(key), opt); if (r2.ok || r2.status !== r.status) return r2; }
    return r;
  }
  const score = (id, pref) => { const v = (id.match(/\d+(\.\d+)?/g) || ['0']).map(parseFloat); return (pref.test(id) ? 1000 : 0) + Math.max(...v) * 10 - (/preview/.test(id) ? 5 : 0); };
  const guess = k => /^sk-or-/.test(k) ? 'openrouter' : /^sk-ant-/.test(k) ? 'anthropic' : /^AIza/.test(k) ? 'gemini' : /^sk-/.test(k) ? 'openai' : 'groq';
  /** Danh sách model trò chuyện, tốt nhất trước. cfg = {provider, key}. */
  async function listModels(cfg) {
    const P = cfg.provider, K = cfg.key; let ids = [];
    if (P === 'gemini') {
      const d = await (await gfetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {}, K)).json(); if (d.error) throw Error(d.error.message);
      ids = (d.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/', '')).filter(n => /gemini/.test(n) && !/(image|tts|embed|live|audio|vision|thinking|exp|learnlm|robotics|computer|pro)/.test(n));
      ids.sort((a, b) => score(b, /flash/) - score(a, /flash/));
    } else if (P === 'anthropic') {
      const r = await fetch('https://api.anthropic.com/v1/models?limit=100', { headers: antHeaders(K) }), d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) throw Error(r.status === 401 ? 'Khóa Claude không đúng (401).' : d.error?.message || 'HTTP ' + r.status);
      const all = (d.data || []).map(m => m.id);
      ids = CLAUDE.map(c => c.id).filter(x => all.includes(x));
      if (!ids.length) ids = all.filter(n => /opus|sonnet|haiku/.test(n)).slice(0, 3);
      const want = cfg.pick; if (want && ids.includes(want)) ids = [want, ...ids.filter(x => x !== want)];
    } else {
      const d = await (await fetch(base(P) + '/models', { headers: { Authorization: 'Bearer ' + await bearer(cfg) } })).json(); if (d.error) throw Error(d.error.message || d.error);
      ids = (d.data || []).map(m => m.id);
      if (P === 'openai') { ids = ids.filter(n => /^(gpt|o\d|chatgpt)/.test(n) && !/(audio|realtime|tts|transcribe|image|search|instruct|codex)/.test(n)); ids.sort((a, b) => score(b, /mini/) - score(a, /mini/)); }
      else if (P === 'groq' || P === 'cloud') { ids = ids.filter(n => !/(whisper|tts|guard|playai|orpheus|prompt|allam|safeguard|compound)/i.test(n)); /* Qwen: mạnh tiếng Trung + Việt, nhanh (tắt suy nghĩ) */ const pref = n => /qwen/i.test(n) ? 4 : /gpt-oss-120b/.test(n) ? 3 : /gpt-oss/.test(n) ? 2 : /llama|kimi/i.test(n) ? 1 : 0; ids.sort((a, b) => pref(b) - pref(a)); }
      else { ids = ids.filter(n => /:free$/.test(n)); ids.sort((a, b) => score(b, /(qwen|deepseek|gemini|llama)/) - score(a, /(qwen|deepseek|gemini|llama)/)); }
    }
    if (!ids.length) throw Error('Khóa hợp lệ nhưng không có model trò chuyện.');
    return ids.slice(0, 4);
  }
  // Giữ tương thích với Cài đặt: kiểm tra khóa chính.
  A.aiModels = async function () { const ids = await listModels(S.ai); S.ai.models = ids; if (!ids.includes(S.ai.model)) S.ai.model = ids[0]; save(); return ids; };

  /* ---------- Khóa AI: một chỗ dùng chung cho Cài đặt, Trợ lý AI và Luyện nói ----------
     Quy tắc tự xếp: khóa Claude luôn là AI chính; khóa Groq thành dự phòng (và lo phần nghe giọng bằng Whisper,
     cần cho iPhone). Chỉ có một khóa thì khóa đó là chính. */
  const NAMES = { anthropic: 'Claude', groq: 'Groq', gemini: 'Gemini', openrouter: 'OpenRouter', openai: 'ChatGPT', cloud: 'máy chủ riêng' };
  const claudeName = id => CLAUDE.find(c => c.id === id)?.name.split(' — ')[0] || id || '';
  /** Khóa vừa tới từ máy khác (đồng bộ): hỏi lại danh sách model cho khóa nào chưa có. Lỗi mạng thì thôi, lần gọi AI đầu tiên sẽ tự hỏi. */
  A.aiRefresh = async () => { for (const c of [S.ai, S.ai.backup]) if (c?.key && c.provider !== 'cloud' && !c.models?.length) { try { c.pick = c.pick || S.ai.pick || ''; c.models = await listModels(c); c.model = c.models[0]; save(); } catch { } } };
  A.aiLabel = cfg => cfg?.key ? NAMES[cfg.provider] + (cfg.provider === 'anthropic' ? ' · ' + claudeName(cfg.models?.[0]) : '') : '';
  A.addAIKey = async function (k, slot = 'auto') {
    k = String(k || '').trim(); if (!k) throw Error('Chưa dán khóa.');
    if (/^sk-ant-(admin|oat|sid)/.test(k)) throw Error('Đây không phải khóa API. Tạo khóa ở mục API Keys của Claude Console.');
    const cfg = { provider: guess(k), key: k, models: [], pick: S.ai.pick || '' };
    cfg.models = await listModels(cfg);
    const cur = S.ai.key ? { provider: S.ai.provider, key: S.ai.key, models: S.ai.models || [], pick: S.ai.pick || '' } : null;
    const main = slot === 'main' || slot === 'auto' && (!cur || cur.key === k || cfg.provider === 'anthropic' || cur.provider !== 'anthropic');
    if (main) {
      // khóa chính cũ (khác loại) lùi xuống dự phòng, trừ khi dự phòng đang là Groq (giữ Groq để nghe giọng)
      if (cur && cur.key !== k && cur.provider !== cfg.provider && !(S.ai.backup?.provider === 'groq' && cur.provider !== 'groq')) S.ai.backup = cur;
      Object.assign(S.ai, { provider: cfg.provider, key: k, models: cfg.models, model: cfg.models[0], noFallback: false });
    } else S.ai.backup = cfg;
    S.ai.mt = Date.now(); /* mốc đổi khóa: đồng bộ dựa vào đây để biết máy nào đổi sau (sync.js pickAi) */
    save(); return main ? 'main' : 'backup';
  };
  A.removeAIKey = slot => {
    if (slot === 'backup') delete S.ai.backup;
    else if (S.ai.backup?.key) { const b = S.ai.backup; delete S.ai.backup; Object.assign(S.ai, { provider: b.provider, key: b.key, models: b.models || [], model: b.models?.[0] || '' }); }
    else Object.assign(S.ai, { key: '', models: [], model: '' });
    S.ai.mt = Date.now();
    save();
  };
  A.setClaudeModel = id => {
    S.ai.pick = id; S.ai.mt = Date.now();
    for (const c of [S.ai, S.ai.backup]) if (c?.provider === 'anthropic' && c.models?.includes(id)) { c.models = [id, ...c.models.filter(x => x !== id)]; c.model = id; }
    save();
  };
  /** Khung cài AI. el: nơi vẽ; onChange(): gọi khi khóa thay đổi. */
  A.aiPanel = function (el, onChange) {
    const draw = () => {
      const m = S.ai.key ? S.ai : null, b = S.ai.backup?.key ? S.ai.backup : null;
      const cl = [m, b].find(c => c?.provider === 'anthropic'), gq = [m, b].some(c => ['groq', 'cloud'].includes(c?.provider));
      el.innerHTML = `<div class="ai-panel">
        ${m ? `<div class="ai-row"><span>🤖 AI chính: <b>${esc(A.aiLabel(m))}</b></span><button class="link" data-rm="main">Gỡ</button></div>` : '<p class="small"><b class="bad">Chưa có AI.</b> Vẫn luyện nói được bằng câu hỏi có sẵn.</p>'}
        ${b ? `<div class="ai-row"><span>🛟 Dự phòng: <b>${esc(A.aiLabel(b))}</b></span><button class="link" data-rm="backup">Gỡ</button></div>` : ''}
        ${cl ? `<label class="field">Model Claude<select id="ai-pick">${CLAUDE.filter(c => cl.models?.includes(c.id)).map(c => `<option value="${c.id}" ${c.id === cl.models[0] ? 'selected' : ''}>${c.name} (${c.price})</option>`).join('')}</select></label>
          <p class="small muted">Nói chuyện thấy chậm thì chọn Haiku 5.5. Đặt giới hạn chi tiêu mỗi tháng trong Claude Console để yên tâm.</p>` : ''}
        ${cl && !gq ? '<p class="small">💡 Thêm khóa <b>Groq miễn phí</b> làm dự phòng: app dùng nó để nghe giọng (Whisper), rất cần trên iPhone, và để nói tiếp khi Claude lỗi.</p>' : ''}
        <div class="row"><input class="input" id="ai-key" type="password" placeholder="Dán khóa: sk-ant-… (Claude) hoặc gsk_… (Groq)" autocomplete="off" style="flex:1"><button class="btn" id="ai-save">Lưu</button></div>
        <p class="small" id="ai-msg"></p>
        <details class="small"><summary><b>Cách lấy khóa Claude</b> (trả phí theo lượt dùng)</summary><ol>
          <li>Mở <a href="https://platform.claude.com" target="_blank" rel="noopener">platform.claude.com</a>, đăng ký tài khoản Claude Console (tài khoản riêng, khác claude.ai).</li>
          <li>Vào <b>Billing</b>: nạp tiền và đặt giới hạn chi tiêu mỗi tháng.</li>
          <li>Vào <a href="https://platform.claude.com/keys/api-keys" target="_blank" rel="noopener"><b>API Keys</b></a> → <b>Create Key</b> → sao chép khóa (bắt đầu bằng <code>sk-ant-</code>).</li>
          <li>Dán vào ô trên rồi bấm Lưu. Khóa nằm trong máy này; đã bật ☁️ đồng bộ thì khóa đi theo kho riêng tư của bạn sang các máy khác. Đừng gửi khóa cho ai, kể cả dán vào khung chat.</li></ol></details>
        <details class="small"><summary><b>Cách lấy khóa Groq</b> (miễn phí)</summary><ol>
          <li>Mở <a href="https://console.groq.com/keys" target="_blank" rel="noopener">console.groq.com/keys</a>, đăng nhập Google.</li>
          <li>Bấm <b>Create API Key</b>, sao chép khóa (<code>gsk_…</code>), dán vào ô trên.</li></ol></details>
      </div>`;
      const msg = el.querySelector('#ai-msg');
      el.querySelector('#ai-save').onclick = async () => {
        const inp = el.querySelector('#ai-key'); msg.textContent = 'Đang kiểm tra khóa…';
        try { const where = await A.addAIKey(inp.value); A.toast(where === 'main' ? '✅ Đã bật AI: ' + A.aiLabel(S.ai) : '✅ Đã thêm khóa dự phòng.', 2500); draw(); onChange?.(); }
        catch (e) { msg.innerHTML = `<span class="bad">❌ ${esc(String(e.message).slice(0, 160))}</span>`; }
      };
      el.querySelector('#ai-key').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') el.querySelector('#ai-save').click(); };
      el.querySelectorAll('[data-rm]').forEach(x => x.onclick = () => { if (!confirm(A.sync?.on ? 'Gỡ khóa này?\n\nĐang bật đồng bộ: khóa sẽ được gỡ ở MỌI máy của bạn.' : 'Gỡ khóa này khỏi máy?')) return; A.removeAIKey(x.dataset.rm); draw(); onChange?.(); });
      el.querySelector('#ai-pick')?.addEventListener('change', e => { A.setClaudeModel(e.target.value); draw(); A.toast('Đã chọn ' + claudeName(e.target.value), 1500); });
    };
    draw();
  };

  /* Xoay vòng cho ổn định (xem docs/research/AI-SPEECH-APIS-2026-12.md):
     - Groq miễn phí: mỗi model ~100 lượt/ngày, 8.000 token/phút → hết lượt model này sang model khác, rồi khóa dự phòng, rồi câu hỏi có sẵn.
     - 429: nghỉ model đó đúng thời gian máy chủ báo (retry-after). Lỗi tạm (5xx, mất mạng, quá 9 giây chưa có chữ đầu): nghỉ 60 giây, thử model kế.
     - Đang trả lời mà khựng 10 giây: dùng phần đã nhận (không hỏi lại, tránh cô nói lặp). */
  const cool = () => (S.ai.cool ||= {});
  function waitFrom(msg) { const m = String(msg).match(/try again in\s*(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:([\d.]+)s)?/i); return m ? ((+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0)) * 1000 + 1000 : 60000; }
  async function ensureModels(cfg) { if (!cfg.models?.length) { cfg.models = await listModels(cfg); save(); } return cfg.models; }
  async function ask(messages, onZh, opt = {}) {
    let cfgs = [S.ai, S.ai.backup].filter(c => c?.key || c?.provider === 'cloud');
    /* Tin nhắn có ảnh (content là mảng [{t:'text',text}|{t:'img',mime,data}]): chỉ các nhà cung cấp đọc được ảnh. */
    if (messages.some(m => Array.isArray(m.content))) { cfgs = cfgs.filter(c => ['anthropic', 'gemini', 'openai', 'openrouter'].includes(c.provider)); if (!cfgs.length) throw Error('Đọc chữ trong ảnh cần khóa Claude hoặc Gemini (⚙️ Cài đặt → AI trò chuyện).'); }
    if (opt.search) cfgs.sort((a, b) => (b.provider === 'gemini') - (a.provider === 'gemini')); // chỉ Gemini tra được Google
    let lastErr = null, netFail = 0, cooling = null;
    /* Đã đọc/hiện một phần câu trả lời rồi mà luồng hỏng: KHÔNG lặng lẽ đổi sang model khác viết một câu khác (người học đã nghe câu đầu). */
    let delivered = false; const onText0 = opt.onText, onZh0 = onZh;
    if (onText0) opt = { ...opt, onText: p => { if (/(?:^|\n)\s*[*#-]*\s*(ZH|EXPLAIN|SAY)\s*\**\s*[:：]\s*[^\n]+\n/i.test(p)) delivered = true; onText0(p); } };
    if (onZh0) onZh = z => { delivered = true; onZh0(z); };
    /* Đang nói chuyện trực tiếp: người học không ngồi chờ quá ~16 giây. Model đầu đã treo thì model sau chỉ được phần giờ còn lại; còn dưới 5 giây thì thôi, để cô nói tiếp bằng kịch bản. */
    const live = !!(onZh0 || onText0) && !opt.whole, t0 = Date.now(), BUDGET = 16000; let slow = false;
    for (const cfg of cfgs) {
      let models; try { models = await ensureModels(cfg); } catch (e) { lastErr = e; continue; }
      for (const model of models) {
        const id = String(cfg.key || 'cloud').slice(-6) + model;
        if ((cool()[id] || 0) > Date.now()) { if (!cooling || cool()[id] < cooling.until) cooling = { cfg, model, until: cool()[id] }; continue; }
        try { return await callAI(cfg, model, messages, onZh, live && slow ? { ...opt, first: Math.max(4000, BUDGET - (Date.now() - t0)) } : opt); }
        catch (e) {
          lastErr = e;
          if (delivered) throw e;
          if (live && e.status === 'timeout') { slow = true; cool()[id] = Date.now() + 60e3; save(); if (Date.now() - t0 > BUDGET - 5000) throw e; continue; }
          /* Mất mạng (fetch hỏng) không phải lỗi của model: không phạt nghỉ 60 giây cả loạt model. Thử lại một lần rồi báo đúng tên lỗi. */
          if (e.name === 'TypeError') { if (++netFail < 2) { await sleep(800); try { return await callAI(cfg, model, messages, onZh, opt); } catch (e2) { lastErr = e2; if (delivered) throw e2; if (e2.name !== 'TypeError') { e = e2; } else { const n = Error('Mất mạng hoặc mạng chập chờn'); n.status = 'network'; throw n; } } } else { const n = Error('Mất mạng hoặc mạng chập chờn'); n.status = 'network'; throw n; } }
          if (e.status === 429 || /rate limit|quota|exceeded|RESOURCE_EXHAUSTED/i.test(e.message)) { cool()[id] = Date.now() + (e.retry ? e.retry * 1000 + 500 : waitFrom(e.message)); save(); continue; }
          if (e.status === 404 || e.status === 400 && /model/i.test(e.message)) { cfg.models = []; save(); continue; }
          if (e.status === 401 || e.status === 403) break; // khóa hỏng → khóa sau
          if (e.status === 'timeout' || e.status === 'empty' || e.status >= 500) { cool()[id] = Date.now() + (e.status === 'empty' ? 15e3 : 60e3); save(); continue; } // lỗi tạm thời → model kế
          break; /* lỗi khác của nhà cung cấp này (hết tiền, yêu cầu quá lớn…): sang khóa dự phòng, không bỏ cả chuỗi */
        }
      }
    }
    /* Mọi model đang "nghỉ" vì lỗi tạm: thử model hết hạn nghỉ sớm nhất thay vì báo hết lượt. */
    if (!lastErr && cooling && cooling.until - Date.now() < 90e3) { try { return await callAI(cooling.cfg, cooling.model, messages, onZh, opt); } catch (e) { lastErr = e; } }
    throw lastErr || Error('AI đang hết lượt, thử lại sau ít phút');
  }
  const fail = async (r) => { const d = await r.json().catch(() => ({})); const e = Error(d.error?.message || 'HTTP ' + r.status); e.status = r.status; e.retry = +r.headers.get('retry-after') || 0; return e; };
  /** Đọc luồng SSE; pick(json) trả về phần chữ mới. Khựng 10 giây → trả phần đã có. */
  async function readSSE(r, pick, onChunk, guard) {
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', out = '';
    for (;;) {
      const { value, done } = await rd.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split('\n'); buf = lines.pop();
      for (const l of lines) {
        if (!l.startsWith('data:')) continue; const j = l.slice(5).trim(); if (!j || j === '[DONE]') continue;
        let o; try { o = JSON.parse(j); } catch { continue; }
        if (o.type === 'error' || (o.error && !o.choices && !o.candidates)) { // lỗi giữa luồng (quá tải, hết hạn mức)
          const t = o.error?.type || '', e = Error(o.error?.message || 'AI lỗi giữa chừng');
          e.status = t === 'overloaded_error' ? 529 : t === 'rate_limit_error' ? 429 : +o.error?.code || 500; throw e;
        }
        const p = pick(o);
        if (p && p.reset) out = ''; else out += p || '';
      }
      guard(out); onChunk(out); // mọi sự kiện (kể cả nhịp giữ kết nối khi AI đang nghĩ) đều tính là còn sống
    }
    return out;
  }
  async function callAI(cfg, model, messages, onZh, opt = {}) {
    const P = cfg.provider, K = cfg.key, sys = opt.sys || system(), MAX = opt.max || 400, TEMP = opt.temp ?? 0.8;
    // Hẹn giờ: chưa có chữ đầu sau `first` ms → bỏ, thử model kế. Đang nhận mà khựng 10 giây → dừng, dùng phần đã có.
    const ctl = new AbortController(); let why = '', partial = '';
    const stall = P === 'anthropic' ? 15000 : 10000;
    let to = setTimeout(() => { why = 'slow'; ctl.abort(); }, opt.first || (opt.onText || onZh ? (P === 'anthropic' ? 12000 : 9000) : opt.timeout || 20000));
    const cap = setTimeout(() => { why = 'stall'; ctl.abort(); }, Math.max(opt.timeout || 0, opt.whole ? 70000 : 45000)); // trần tổng, nhịp giữ kết nối không gia hạn
    const guard = out => { partial = out; clearTimeout(to); to = setTimeout(() => { why = 'stall'; ctl.abort(); }, stall); };
    const zhWatch = out => { opt.onText?.(clean(out)); if (onZh && !zhWatch.fired) { const m = clean(out).match(/(?:^|\n)\s*ZH\s*[:：]\s*([^\n]+)\n/i); if (m) { zhWatch.fired = true; onZh(m[1].trim()); } } };
    try {
      let r, d;
      if (P === 'gemini') {
        const body = JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: Array.isArray(m.content) ? m.content.map(p => p.t === 'img' ? { inlineData: { mimeType: p.mime, data: p.data } } : { text: p.text }) : [{ text: m.content }] })), ...(opt.search ? { tools: [{ google_search: {} }] } : {}), generationConfig: { temperature: TEMP, maxOutputTokens: MAX, thinkingConfig: { thinkingBudget: 0 } } });
        if (opt.search) { // tra Google: cần metadata nguồn → gọi một lần
          r = await gfetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { signal: ctl.signal, method: 'POST', headers: { 'Content-Type': 'application/json' }, body }, K);
          if (!r.ok) throw await fail(r); d = await r.json();
          if (d.candidates?.[0]?.groundingMetadata?.groundingChunks?.length) opt.onSearched?.();
          return (d.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
        }
        r = await gfetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, { signal: ctl.signal, method: 'POST', headers: { 'Content-Type': 'application/json' }, body }, K);
        if (!r.ok) throw await fail(r);
        return clean(await readSSE(r, j => (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join(''), zhWatch, guard)).trim();
      }
      if (P === 'anthropic') {
        // Claude luôn "nghĩ" trước khi nói; effort thấp cho trò chuyện (nhanh), vừa cho việc soạn bài. Phần nghĩ tính vào max_tokens nên chừa thêm chỗ.
        const fb = /opus|sonnet/.test(model) && !cfg.noFallback; // bộ lọc an toàn chặn nhầm → máy chủ tự chạy lại trên model dự phòng
        const body = { model, max_tokens: MAX + 4000, stream: true, system: [{ type: 'text', text: sys, cache_control: { type: 'ephemeral' } }], messages: antMessages(messages), output_config: { effort: opt.effort || (MAX > 600 ? 'medium' : 'low') }, ...(fb ? { fallbacks: 'default' } : {}) };
        r = await fetch('https://api.anthropic.com/v1/messages', { signal: ctl.signal, method: 'POST', headers: antHeaders(K, fb ? 'server-side-fallback-2026-07-01' : ''), body: JSON.stringify(body) });
        if (!r.ok) { const e = await fail(r); if (fb && r.status === 400 && /fallback|beta/i.test(e.message)) { cfg.noFallback = true; save(); clearTimeout(to); clearTimeout(cap); return await callAI(cfg, model, messages, onZh, opt); } throw e; } // tài khoản chưa có tính năng dự phòng → gửi lại không kèm
        let stop = '';
        const text = clean(await readSSE(r, j => {
          if (j.type === 'content_block_start' && j.content_block?.type === 'fallback') return { reset: true }; // model dự phòng viết lại từ đầu
          if (j.type === 'message_delta') stop = j.delta?.stop_reason || stop;
          return j.type === 'content_block_delta' && j.delta?.type === 'text_delta' ? j.delta.text : '';
        }, zhWatch, guard)).trim();
        if (!text) { const e = Error(stop === 'refusal' ? 'Claude từ chối câu này' : 'Claude chưa trả lời (' + (stop || 'rỗng') + ')'); e.status = 'empty'; throw e; }
        return text;
      }
      // OpenAI/Groq/OpenRouter: nhận từng phần để đọc câu tiếng Trung ngay khi có.
      r = await fetch(base(P) + '/chat/completions', { signal: ctl.signal, method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await bearer(cfg) }, body: JSON.stringify({ model, messages: [{ role: 'system', content: sys }, ...messages.map(m => Array.isArray(m.content) ? { role: m.role, content: m.content.map(p => p.t === 'img' ? { type: 'image_url', image_url: { url: `data:${p.mime};base64,${p.data}` } } : { type: 'text', text: p.text }) } : m)], temperature: TEMP, max_tokens: MAX, stream: true, ...(['groq', 'cloud'].includes(P) && /qwen/i.test(model) ? { reasoning_effort: 'none' } : /gpt-oss/.test(model) ? { reasoning_effort: 'low' } : {}) }) });
      if (!r.ok) throw await fail(r);
      return clean(await readSSE(r, j => j.choices?.[0]?.delta?.content, zhWatch, guard)).trim();
    } catch (e) {
      if (ctl.signal.aborted) {
        if (why === 'stall' && !opt.whole && clean(partial).trim().length > 10) return clean(partial).trim(); // khựng giữa chừng: dùng phần đã có (trừ khi cần trọn JSON)
        const t = Error(why === 'slow' ? 'AI phản hồi chậm' : 'AI trả lời quá lâu'); t.status = 'timeout'; throw t;
      }
      /* Luồng đứt giữa chừng nhưng câu chính đã về trọn (và có thể đã được đọc to): dùng phần đã có. */
      if (!opt.whole && (opt.onText || onZh) && /(?:^|\n)\s*[*#-]*\s*(ZH|SAY)\s*\**\s*[:：]\s*[^\n]+\n/i.test(clean(partial))) return clean(partial).trim();
      throw e;
    }
    finally { clearTimeout(to); clearTimeout(cap); }
  }
  /** Claude: tin đầu phải của người học, hai lượt cùng vai thì gộp, tin cuối phải của người học (không cho "điền trước" câu trả lời). */
  function antMessages(list) {
    const out = [];
    for (const m of list) {
      const role = m.role === 'assistant' ? 'assistant' : 'user';
      if (Array.isArray(m.content)) { out.push({ role, content: m.content.map(p => p.t === 'img' ? { type: 'image', source: { type: 'base64', media_type: p.mime, data: p.data } } : { type: 'text', text: String(p.text || '') }) }); continue; } /* tin có ảnh */
      const content = String(m.content ?? '').trim(); if (!content) continue;
      if (out.length && out.at(-1).role === role && typeof out.at(-1).content === 'string') out.at(-1).content += '\n' + content; else out.push({ role, content });
    }
    if (!out.length || out[0].role !== 'user') out.unshift({ role: 'user', content: '(Bắt đầu)' });
    if (out.at(-1).role !== 'user') out.push({ role: 'user', content: '(Tiếp tục)' });
    return out;
  }
  A.ask = (messages, opt) => ask(messages, null, opt); // opt.search: cho Gemini tra Google; opt.onSearched(): gọi khi câu trả lời có nguồn từ Google
  A.askStream = ask; // (messages, onZh, {sys, max, temp, timeout, onText})
  A.talkOffline = (u, topic, how) => offline(u, topic, how); A.TALK_BANK = BANK;
  const clean = t => String(t).replace(/<think>[\s\S]*?(<\/think>|$)/g, '');

  /* ---------- Câu chưa biết: lưu lại, hôm sau hỏi lại ---------- */
  const DAY = 864e5, today0 = () => new Date(new Date().toDateString()).getTime();
  const GAPS = [1, 2, 4, 7, 15, 30];
  function remember(it) {
    const L = (S.talkReview ||= []);
    const old = L.find(x => x.zh === it.zh);
    if (old) { old.box = 0; old.due = today0() + DAY; }
    else L.push({ ...it, box: 0, due: today0() + DAY, added: Date.now() });
    if (L.length > 300) L.splice(0, L.length - 300);
    save();
  }
  const dueReview = () => (S.talkReview || []).filter(x => x.due <= Date.now()).slice(0, 5);

  /* ---------- Trang ---------- */
  // Một nút lớn. Tự động: cô nói xong micro tự bật. Bấm để nói: chạm → nói → tự gửi. Chạm khi cô đang nói = ngắt lời.
  // Bí: im lặng lâu, hoặc bấm 🇻🇳 rồi nói tiếng Việt điều muốn nói → cô giảng bằng tiếng Việt, cho đọc theo, rồi hỏi lại.
  let hist = [], running = false, token = 0, phase = 'idle', silent = 0;
  const rate = () => S.talk.slow ? 0.7 : Math.max(0.95, S.rate);
  const PH = { idle: ['▶', 'Bắt đầu'], think: ['…', 'Cô đang nghĩ'], speak: ['🔊', 'Chạm để trả lời luôn'], listen: ['👂', 'Đang nghe… nói xong chạm để gửi'], wait: ['🎤', 'Chạm để nói'], vi: ['🇻🇳', 'Nói tiếng Việt điều bạn muốn nói'] };
  function setPhase(p, msg) {
    phase = p; const b = $('#t-big'); if (!b) return;
    b.className = 'talk-big ' + p; b.innerHTML = `<span>${PH[p][0]}</span>`;
    $('#t-label').textContent = msg || PH[p][1];
    ['#t-help', '#t-type', '#t-stop'].forEach(x => $(x).style.visibility = p === 'idle' ? 'hidden' : 'visible');
  }
  A.pages.talk = {
    title: 'Luyện nói',
    render(view) {
      running = false; token++;
      const noKey = !S.ai.key, nRev = dueReview().length;
      view.innerHTML = `<div class="talk card">
          <div class="talk-bar">
            <div class="seg sm" id="t-mode"><button data-v="1" class="${S.talk.auto ? 'on' : ''}">🔁 Tự động</button><button data-v="0" class="${!S.talk.auto ? 'on' : ''}">✋ Bấm để nói</button></div>
            <div class="seg sm" id="t-speed"><button data-v="1" class="${S.talk.slow ? 'on' : ''}">🐢 Chậm</button><button data-v="0" class="${!S.talk.slow ? 'on' : ''}">🐇 Nhanh</button></div>
          </div>
          <details class="talk-key"><summary>${noKey ? '⚡ Đang dùng câu hỏi có sẵn. <b>Bật AI nói chuyện tự do</b>' : `🤖 AI: <b>${esc(A.aiLabel(S.ai))}</b>${S.ai.backup?.key ? ' · dự phòng ' + esc(A.aiLabel(S.ai.backup)) : ''}. <span class="muted">Đổi khóa / model</span>`}</summary><div id="t-ai"></div></details>
          <div class="talk-log" id="t-log"><div class="talk-empty"><div class="ava">👩‍🏫</div><p>Cô Vương nói chuyện với bạn bằng tiếng Trung, theo chủ đề bạn chọn.<br><span class="muted small">Bí thì cứ im lặng hoặc bấm 🇻🇳 rồi nói tiếng Việt: cô sẽ dạy câu đó, cho bạn đọc theo rồi hỏi lại. Câu chưa biết được lưu, hôm sau cô hỏi lại.${nRev ? `<br><b>Hôm nay có ${nRev} câu cần ôn lại.</b>` : ''}</span></p></div></div>
          <div class="talk-dock">
            <button class="btn ghost sm" id="t-help" title="Không biết nói: nói tiếng Việt">🇻🇳 Bí rồi</button>
            <div class="talk-mid"><button class="talk-big idle" id="t-big"><span>▶</span></button><div class="small muted" id="t-label">Bắt đầu</div></div>
            <div class="talk-side"><button class="btn ghost sm" id="t-type">⌨️</button><button class="btn ghost sm" id="t-stop">⏹</button></div>
          </div>
          <div class="row" id="t-typerow" hidden><input class="input" id="t-text" placeholder="Gõ tiếng Trung, hoặc tiếng Việt nếu bí…"><button class="btn" id="t-send">Gửi</button></div>
          <p class="small center" id="t-status"></p>
        </div>`;
      const seg = (id, fn) => $(id).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); fn(b.dataset.v === '1'); save(); };
      seg('#t-mode', v => { S.talk.auto = v; if (v && running && phase === 'wait') listenOnce(); });
      seg('#t-speed', v => S.talk.slow = v);
      $('#t-big').onclick = big;
      $('#t-stop').onclick = stop;
      $('#t-help').onclick = () => { if (running) askVi(); };
      $('#t-type').onclick = () => { const r = $('#t-typerow'); r.hidden = !r.hidden; if (!r.hidden) { A.stopListen(); token++; if (['listen', 'vi'].includes(phase)) setPhase('wait'); $('#t-text').focus(); } };
      $('#t-send').onclick = () => { const t = $('#t-text').value.trim(); if (!t) return; $('#t-text').value = ''; if (!running) { running = true; hist = []; } if (A.hanOnly(t).length) userSays(t); else help(t); };
      $('#t-text').onkeydown = e => { if (e.key === 'Enter') $('#t-send').click(); };
      A.aiPanel($('#t-ai'), () => A.go('talk'));
      setPhase('idle');
    },
  };
  const status = t => { const s = $('#t-status'); if (s) s.innerHTML = t; };
  const alive = t => t === token && running;
  function big() {
    if (!running) return start();
    if (phase === 'speak') { A.stopSpeak(); token++; return listenOnce(); } // ngắt lời
    if (phase === 'listen' || phase === 'vi') { A.voice ? A.voice.stopHear() : A.stopListen(); return; } // chạm lần nữa = nói xong, gửi ngay
    if (phase === 'wait') return listenOnce();
  }
  function addMsg(role, o) {
    const log = $('#t-log'); if (!log) return;
    log.querySelector('.talk-empty')?.remove();
    const d = document.createElement('div'); d.className = 'msg ' + role;
    d.innerHTML = role === 'me' ? `<div class="han">${esc(o.zh)}</div>` : `${o.help ? `<div class="help">🇻🇳 ${esc(o.help)}</div>` : ''}<div class="han zh">${esc(o.zh)}</div>${o.py ? `<div class="py">${esc(o.py)}</div>` : ''}${o.vi ? `<div class="vi muted">${esc(o.vi)}</div>` : ''}${o.fix ? `<div class="fix">✏️ ${esc(o.fix)}</div>` : ''}${o.note ? `<div class="small muted">${o.note}</div>` : ''}`;
    if (role !== 'me') d.onclick = () => A.speak(o.zh, rate());
    log.appendChild(d); log.scrollTop = log.scrollHeight;
    return d;
  }
  function typing() { const d = addMsg('ai', { zh: '' }); d.classList.add('typing'); d.innerHTML = '<i></i><i></i><i></i>'; d.onclick = null; return d; }
  async function start() {
    running = true; hist = []; silent = 0; status('');
    const t = ++token;
    if (await review(t) === false) return;
    if (!alive(t)) return;
    await aiTurn('(Bắt đầu: chào Kiệt bằng một câu và hỏi Kiệt hôm nay muốn nói về chuyện gì, hoặc hỏi một câu về đời sống.)', t, true);
  }
  function stop() { running = false; token++; A.stopListen(); A.stopSpeak(); $('#t-typerow').hidden = true; setPhase('idle', 'Bắt đầu lại'); status(''); }

  /** Nghe tiếng Trung. Trả về text hoặc null (im lặng/lỗi). */
  async function hear(t, label) {
    if (!A.hasMic) { $('#t-typerow').hidden = false; setPhase('wait', 'Gõ câu trả lời bên dưới'); status(`<span class="bad">${A.micHelp('unsupported')}</span>`); return null; }
    setPhase('listen', label); status('');
    // Nghe liên tục, chỉ chốt khi im lặng đủ lâu (mặc định 5 giây, đổi ở trang Trợ lý AI). Chạm nút = gửi ngay.
    const r = A.voice ? await A.voice.hear({ silence: (S.comp?.pause ?? 5) * 1000, onPartial: p => status(`<span class="han">${esc(p)}</span>`), onWait: ms => { const l = $('#t-label'); if (l && alive(t)) l.textContent = ms == null ? (label || PH.listen[1]) : `Gửi sau ${Math.max(1, Math.ceil(ms / 1000))}s… chạm để gửi ngay`; } })
      : await A.listen(p => status(`<span class="han">${esc(p)}</span>`));
    if (!alive(t)) return null;
    if (r.error && r.error !== 'silent') status(`<span class="bad">${A.micHelp(r.error)}</span>`);
    return r.error ? null : r.text;
  }
  /** Cho đọc theo một câu tới khi đúng (tối đa 3 lần). */
  async function repeat(t, o) {
    for (let i = 0; i < 3; i++) {
      if (!alive(t)) return false;
      const said = await hear(t, i ? 'Đọc lại câu mẫu' : 'Đọc theo câu mẫu');
      if (!alive(t)) return false;
      if (said == null) { setPhase('speak'); await A.speak(o.zh, 0.7); continue; }
      const c = A.compare(o.zh, said);
      const d = addMsg('me', { zh: said }); d.innerHTML = `<div class="han">${c.html}</div><div class="small">${c.score}%</div>`;
      if (c.score >= 70) { A.beep(true); return true; }
      setPhase('speak'); await A.speak(i < 2 ? 'Chưa đúng, nghe lại nhé.' : 'Không sao, mình học tiếp.', 1, 'vi'); if (i < 2) await A.speak(o.zh, 0.7);
    }
    return false;
  }
  /** Ôn câu hôm trước chưa biết: cô hỏi, Kiệt trả lời. */
  async function review(t) {
    const L = dueReview(); if (!L.length) return true;
    setPhase('speak'); addMsg('ai', { zh: '复习一下！', py: 'Fùxí yíxià!', vi: `Ôn lại ${L.length} câu hôm trước bạn chưa biết.` });
    await A.speak('Trước tiên mình ôn lại mấy câu hôm trước em chưa biết nhé.', 1, 'vi');
    for (const it of L) {
      if (!alive(t)) return false;
      addMsg('ai', { zh: it.q, py: it.qpy, vi: it.qvi }); setPhase('speak'); await A.speak(it.q, rate());
      const said = await hear(t, 'Trả lời câu hỏi');
      if (!alive(t)) return false;
      const c = said ? A.compare(it.zh, said) : { score: 0 };
      if (said) addMsg('me', { zh: said });
      if (c.score >= 60) { it.box = Math.min(it.box + 1, GAPS.length - 1); it.due = today0() + GAPS[it.box] * DAY; A.beep(true); }
      else {
        it.box = 0; it.due = today0() + DAY;
        addMsg('ai', { help: 'Câu trả lời là:', zh: it.zh, py: it.py, vi: it.vi });
        setPhase('speak'); await A.speak(it.zh, 0.7);
        await repeat(t, it);
      }
      save();
    }
    return true;
  }
  async function aiTurn(userText, t, opening = false) {
    setPhase('think'); status('');
    const dots = typing();
    let o, note = '', early = null;
    if (S.ai.key) {
      try {
        hist.push({ role: 'user', content: userText });
        const reply = await ask(hist.slice(-10), zh => { if (t === token) { setPhase('speak'); early = A.speak(zh, rate()); } });
        hist.push({ role: 'assistant', content: reply });
        o = parse(reply);
      } catch (e) {
        hist.pop();
        o = offline(opening ? '' : userText, undefined, opening ? 'open' : '');
        note = /hết lượt|rate|quota|limit/i.test(e.message) ? 'AI hết lượt miễn phí hôm nay → tạm dùng câu hỏi có sẵn. Thêm khóa dự phòng ở mục 🤖 phía trên.' : `AI lỗi (${esc(e.message.slice(0, 100))}) → tạm dùng câu hỏi có sẵn.`;
      }
    } else o = offline(opening ? '' : userText, undefined, opening ? 'open' : '');
    dots.remove();
    if (t !== token) return;
    if (o.say) return runHelp(o, t);
    o.note = note; addMsg('ai', o);
    setPhase('speak');
    await (early || A.speak(o.zh, rate()));
    if (!alive(t)) return;
    if (S.talk.auto && $('#t-typerow')?.hidden) listenOnce(); else setPhase('wait');
  }
  async function listenOnce() {
    const t = ++token;
    const said = await hear(t);
    if (!alive(t)) return;
    if (said == null) {
      silent++;
      if (silent >= 2) { silent = 0; return help(''); } // im lặng lâu → cô chủ động giúp
      if (S.talk.auto) return listenOnce();
      return setPhase('wait', 'Chưa nghe rõ — chạm để nói lại');
    }
    silent = 0; userSays(said);
  }
  function userSays(text) { token++; const t = token; addMsg('me', { zh: text }); aiTurn(text, t); }
  /** Bí: nghe tiếng Việt điều Kiệt muốn nói. */
  async function askVi() {
    const t = ++token; A.stopSpeak(); A.stopListen();
    if (!A.hasMic) { $('#t-typerow').hidden = false; $('#t-text').focus(); return setPhase('wait', 'Gõ tiếng Việt điều bạn muốn nói'); }
    setPhase('vi');
    const r = await A.listen(p => status(esc(p)), 'vi-VN');
    if (!alive(t)) return;
    status('');
    help(r.error ? '' : r.text);
  }
  /** Cô giúp: viText = điều Kiệt muốn nói (tiếng Việt), rỗng = Kiệt im lặng. */
  async function help(viText) {
    token++; const t = token;
    if (viText) addMsg('me', { zh: '🇻🇳 ' + viText });
    if (!S.ai.key || !hist.length) {
      if (!curQ) return setPhase('wait');
      return runHelp({ help: viText ? 'Cần bật AI để dịch câu bạn muốn nói. Giờ thử trả lời câu hỏi vừa rồi thế này nhé:' : 'Không sao, em có thể trả lời thế này. Đọc theo cô nhé.', say: curQ[4], saypy: curQ[5], sayvi: curQ[6], q: curQ[1], qpy: curQ[2], qvi: curQ[3] }, t);
    }
    await aiTurn(`(TRỢ GIÚP) ${viText ? `Kiệt muốn nói bằng tiếng Trung ý này: "${viText}". Dạy Kiệt câu đó.` : 'Kiệt im lặng lâu, không biết trả lời câu hỏi vừa rồi. Dạy Kiệt một câu trả lời mẫu.'}`, t);
  }
  /** Dạy câu: giảng tiếng Việt → đọc mẫu → Kiệt đọc theo → cô hỏi lại để Kiệt dùng câu đó → lưu để hôm sau ôn. */
  async function runHelp(o, t) {
    const item = { zh: o.say, py: o.saypy || '', vi: o.sayvi || '', q: o.q || '', qpy: o.qpy || '', qvi: o.qvi || '' };
    addMsg('ai', { help: o.help || 'Câu này nói thế này, đọc theo cô nhé.', zh: item.zh, py: item.py, vi: item.vi });
    setPhase('speak');
    // Chỉ đọc các câu thuần tiếng Việt của lời giảng (giọng Việt đọc chữ Hán nghe rất kỳ).
    const viOnly = (String(o.help || '').match(/[^.!?。！？]+[.!?。！？]?/g) || []).filter(x => !/[\u4e00-\u9fff]/.test(x)).join(' ').replace(/[“”"]\s*[“”"]/g, '').replace(/\s{2,}/g, ' ').trim();
    await A.speak((viOnly.length > 8 ? viOnly : 'Câu này nói thế này') + '. Nghe cô đọc rồi đọc theo nhé.', 1, 'vi');
    if (!alive(t)) return;
    await A.speak(item.zh, 0.7);
    if (!alive(t)) return;
    await repeat(t, item);
    if (!alive(t)) return;
    if (item.q) remember(item);
    if (!item.q) return S.talk.auto ? listenOnce() : setPhase('wait');
    // Hỏi lại để Kiệt tự nói câu vừa học
    addMsg('ai', { zh: item.q, py: item.qpy, vi: item.qvi });
    setPhase('speak'); await A.speak('Giờ cô hỏi, em trả lời bằng câu vừa học nhé.', 1, 'vi'); await A.speak(item.q, rate());
    if (!alive(t)) return;
    const said = await hear(t, 'Trả lời bằng câu vừa học');
    if (!alive(t)) return;
    if (said == null) { addMsg('ai', { zh: item.zh, py: item.py, vi: 'Câu trả lời: ' + item.vi }); setPhase('speak'); await A.speak(item.zh, 0.7); if (!alive(t)) return; return S.talk.auto ? listenOnce() : setPhase('wait'); }
    const c = A.compare(item.zh, said);
    if (S.ai.key && hist.length) { hist.push({ role: 'assistant', content: `ZH: ${item.q}` }); }
    if (c.score >= 60) A.beep(true);
    userSays(said); // tiếp tục câu chuyện từ câu trả lời của Kiệt
  }
})();
