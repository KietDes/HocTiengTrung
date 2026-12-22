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
  let curQ = null, used = [];
  function offline(lastUser) {
    let fix = '', praise = '';
    if (curQ && lastUser) {
      const r = A.compare(curQ[4].replace('Kiệt', ''), lastUser);
      const han = A.hanOnly(lastUser).length;
      if (han >= 2) {
        praise = /喜欢|爱/.test(lastUser) ? pick(['我也喜欢！', '真好！']) : /不|没/.test(lastUser) ? '是吗？' : pick(['很好！', '不错！', '说得好！', '真的吗？']);
        if (r.score < 40) fix = `Có thể nói: ${curQ[4]} (${curQ[5]}) — ${curQ[6]}`;
      }
      else { praise = '没关系。'; fix = `Hãy trả lời bằng tiếng Trung, ví dụ: ${curQ[4]} (${curQ[5]}) — ${curQ[6]}`; }
    }
    let pool = BANK.filter(q => q[0] === S.level && !used.includes(q[1]));
    if (!pool.length) pool = BANK.filter(q => q[0] <= S.level && !used.includes(q[1]));
    if (!pool.length) { used = []; pool = BANK.filter(q => q[0] <= S.level); }
    curQ = pick(pool); used.push(curQ[1]);
    const pv = { '很好！': 'Hěn hǎo! ', '不错！': 'Búcuò! ', '说得好！': 'Shuō de hǎo! ', '真的吗？': 'Zhēn de ma? ', '我也喜欢！': 'Wǒ yě xǐhuan! ', '真好！': 'Zhēn hǎo! ', '是吗？': 'Shì ma? ', '没关系。': 'Méi guānxi. ' };
    return { zh: praise + curQ[1], py: (pv[praise] || '') + curQ[2], vi: curQ[3], fix, hint: curQ };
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
    save(); return main ? 'main' : 'backup';
  };
  A.removeAIKey = slot => {
    if (slot === 'backup') delete S.ai.backup;
    else if (S.ai.backup?.key) { const b = S.ai.backup; delete S.ai.backup; Object.assign(S.ai, { provider: b.provider, key: b.key, models: b.models || [], model: b.models?.[0] || '' }); }
    else Object.assign(S.ai, { key: '', models: [], model: '' });
    save();
  };
  A.setClaudeModel = id => {
    S.ai.pick = id;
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
          <li>Dán vào ô trên rồi bấm Lưu. Khóa chỉ nằm trong máy này, không đồng bộ lên mạng. Đừng gửi khóa cho ai, kể cả dán vào khung chat.</li></ol></details>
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
      el.querySelectorAll('[data-rm]').forEach(x => x.onclick = () => { if (!confirm('Gỡ khóa này khỏi máy?')) return; A.removeAIKey(x.dataset.rm); draw(); onChange?.(); });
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
    const cfgs = [S.ai, S.ai.backup].filter(c => c?.key || c?.provider === 'cloud');
    if (opt.search) cfgs.sort((a, b) => (b.provider === 'gemini') - (a.provider === 'gemini')); // chỉ Gemini tra được Google
    let lastErr = null;
    for (const cfg of cfgs) {
      let models; try { models = await ensureModels(cfg); } catch (e) { lastErr = e; continue; }
      for (const model of models) {
        const id = String(cfg.key || 'cloud').slice(-6) + model;
        if ((cool()[id] || 0) > Date.now()) continue;
        try { return await callAI(cfg, model, messages, onZh, opt); }
        catch (e) {
          lastErr = e;
          if (e.status === 429 || /rate limit|quota|exceeded|RESOURCE_EXHAUSTED/i.test(e.message)) { cool()[id] = Date.now() + (e.retry ? e.retry * 1000 + 500 : waitFrom(e.message)); save(); continue; }
          if (e.status === 404 || e.status === 400 && /model/i.test(e.message)) { cfg.models = []; save(); continue; }
          if (e.status === 401 || e.status === 403) break; // khóa hỏng → khóa sau
          if (e.status === 'timeout' || e.status === 'empty' || e.status >= 500 || e.name === 'TypeError') { cool()[id] = Date.now() + (e.status === 'empty' ? 15e3 : 60e3); save(); continue; } // lỗi tạm thời → model kế
          throw e;
        }
      }
    }
    throw lastErr || Error('Hết lượt AI hôm nay');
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
    const cap = setTimeout(() => { why = 'stall'; ctl.abort(); }, Math.max(opt.timeout || 0, 45000)); // trần tổng, nhịp giữ kết nối không gia hạn
    const guard = out => { partial = out; clearTimeout(to); to = setTimeout(() => { why = 'stall'; ctl.abort(); }, stall); };
    const zhWatch = out => { opt.onText?.(clean(out)); if (onZh && !zhWatch.fired) { const m = clean(out).match(/(?:^|\n)\s*ZH\s*[:：]\s*([^\n]+)\n/i); if (m) { zhWatch.fired = true; onZh(m[1].trim()); } } };
    try {
      let r, d;
      if (P === 'gemini') {
        const body = JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })), ...(opt.search ? { tools: [{ google_search: {} }] } : {}), generationConfig: { temperature: TEMP, maxOutputTokens: MAX, thinkingConfig: { thinkingBudget: 0 } } });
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
      r = await fetch(base(P) + '/chat/completions', { signal: ctl.signal, method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await bearer(cfg) }, body: JSON.stringify({ model, messages: [{ role: 'system', content: sys }, ...messages], temperature: TEMP, max_tokens: MAX, stream: true, ...(['groq', 'cloud'].includes(P) && /qwen/i.test(model) ? { reasoning_effort: 'none' } : /gpt-oss/.test(model) ? { reasoning_effort: 'low' } : {}) }) });
      if (!r.ok) throw await fail(r);
      return clean(await readSSE(r, j => j.choices?.[0]?.delta?.content, zhWatch, guard)).trim();
    } catch (e) {
      if (ctl.signal.aborted) {
        if (why === 'stall' && clean(partial).trim().length > 10) return clean(partial).trim(); // khựng giữa chừng: dùng phần đã có
        const t = Error(why === 'slow' ? 'AI phản hồi chậm' : 'AI trả lời quá lâu'); t.status = 'timeout'; throw t;
      }
      throw e;
    }
    finally { clearTimeout(to); clearTimeout(cap); }
  }
  /** Claude: tin đầu phải của người học, hai lượt cùng vai thì gộp, tin cuối phải của người học (không cho "điền trước" câu trả lời). */
  function antMessages(list) {
    const out = [];
    for (const m of list) {
      const role = m.role === 'assistant' ? 'assistant' : 'user', content = String(m.content ?? '').trim(); if (!content) continue;
      if (out.length && out.at(-1).role === role) out.at(-1).content += '\n' + content; else out.push({ role, content });
    }
    if (!out.length || out[0].role !== 'user') out.unshift({ role: 'user', content: '(Bắt đầu)' });
    if (out.at(-1).role !== 'user') out.push({ role: 'user', content: '(Tiếp tục)' });
    return out;
  }
  A.ask = (messages, opt) => ask(messages, null, opt); // opt.search: cho Gemini tra Google; opt.onSearched(): gọi khi câu trả lời có nguồn từ Google
  A.askStream = ask; // (messages, onZh, {sys, max, temp, timeout, onText})
  A.talkOffline = (u) => offline(u); A.TALK_BANK = BANK;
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
        o = offline(opening ? '' : userText);
        note = /hết lượt|rate|quota|limit/i.test(e.message) ? 'AI hết lượt miễn phí hôm nay → tạm dùng câu hỏi có sẵn. Thêm khóa dự phòng ở mục 🤖 phía trên.' : `AI lỗi (${esc(e.message.slice(0, 100))}) → tạm dùng câu hỏi có sẵn.`;
      }
    } else o = offline(opening ? '' : userText);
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
