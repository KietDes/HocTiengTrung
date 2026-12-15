/* Hán Học · AI giao tiếp (trang "Nói chuyện với AI").
   Gọi thẳng Gemini / Claude / OpenAI từ trình duyệt bằng khóa của chính người dùng (lưu localStorage trên máy này),
   hoặc qua proxy server nếu window.HANHOC_API_BASE được đặt (api/chat.js). Không commit khóa vào repo. */
(() => {
  const H = window.HanHoc; if (!H) return;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CFG_KEY = 'hanhocAI';
  const cfg = Object.assign({ provider: 'groq', key: '', model: '', rate: 0.9, mode: 'turn', persona: 0, topic: 'Đời sống hằng ngày', hidePy: false, hideVi: false }, JSON.parse(localStorage[CFG_KEY] || '{}'));
  const saveCfg = () => localStorage[CFG_KEY] = JSON.stringify(cfg);
  const PERSONAS = [
    { name: '小林 Tiểu Lâm', icon: '🧑‍💼', role: 'đồng nghiệp người Thượng Hải làm truyền thông – marketing, nói chuyện thân thiện, hay hỏi về dự án, khách hàng, video', pitch: 0.95 },
    { name: '王老师 Cô Vương', icon: '👩‍🏫', role: 'cô giáo tiếng Trung kiên nhẫn ở Bắc Kinh, hay khen, sửa lỗi nhẹ nhàng và gợi ý cách nói hay hơn', pitch: 1.15 },
    { name: '小美 Tiểu Mỹ', icon: '🧳', role: 'bạn hướng dẫn viên du lịch ở Thành Đô, thích chụp ảnh, ẩm thực, thể thao (cầu lông, bơi, câu cá), mua sắm', pitch: 1.3 },
  ];
  const TOPICS = ['Đời sống hằng ngày', 'Truyền thông đa phương tiện', 'Marketing', 'Kinh doanh', 'Dạy học', 'Du lịch & chụp ảnh', 'Thể thao (bóng đá, cầu lông, câu cá, bơi)', 'Mua sắm & trang phục', 'Trồng cây & nấu ăn', 'Phỏng vấn xin việc', 'Tự do'];
  const PROVIDERS = { groq: 'Groq — miễn phí, nhanh (khuyên dùng)', openrouter: 'OpenRouter — có model miễn phí', gemini: 'Google Gemini', anthropic: 'Claude (Anthropic, trả phí)', openai: 'ChatGPT (OpenAI, trả phí)' };
  const OAI = { openai: 'https://api.openai.com/v1', groq: 'https://api.groq.com/openai/v1', openrouter: 'https://openrouter.ai/api/v1' };
  const CLAUDE_ROOM = 'https://claude.ai/artifact/T7AXmTnvg9o3PZi9vXn2dw';
  const KEY_LINKS = { groq: 'https://console.groq.com/keys', openrouter: 'https://openrouter.ai/settings/keys', gemini: 'https://aistudio.google.com/apikey', anthropic: 'https://console.anthropic.com/settings/keys', openai: 'https://platform.openai.com/api-keys' };
  let history = [], rec = null, listening = false, busy = false;

  function system() {
    const S = H.state, p = PERSONAS[cfg.persona] || PERSONAS[0];
    const saved = (S.saved || []).slice(-25).join('、');
    return `Bạn đóng vai ${p.name}: ${p.role}. Bạn là nhân vật hư cấu, đang trò chuyện bằng tiếng Trung với Kiệt – người Việt học tiếng Trung, làm truyền thông đa phương tiện/marketing.
Trình độ: HSK ${S.level}. Chỉ dùng từ vựng và ngữ pháp trong khoảng HSK ${S.level} (có thể dùng 1 từ cao hơn nếu giải thích). Câu ngắn, tự nhiên như nói chuyện thật, 1–3 câu mỗi lượt, luôn kết thúc bằng một câu hỏi để Kiệt nói tiếp.
Chủ đề: ${cfg.topic}.${saved ? ` Ưu tiên lồng ghép các từ Kiệt đã lưu: ${saved}.` : ''}
Kiệt có thể trả lời bằng tiếng Trung, pinyin hoặc tiếng Việt; nếu Kiệt dùng tiếng Việt, hãy chỉ cách nói câu đó bằng tiếng Trung.
ĐỊNH DẠNG BẮT BUỘC, đúng 3 hoặc 4 dòng, không markdown:
ZH: <câu tiếng Trung giản thể>
PY: <pinyin có dấu>
VI: <nghĩa tiếng Việt>
FIX: <chỉ khi câu trước của Kiệt sai/chưa tự nhiên: câu đúng bằng tiếng Trung + giải thích ngắn bằng tiếng Việt>`;
  }

  function parse(text) {
    const o = { zh: '', py: '', vi: '', fix: '' };
    String(text).split('\n').forEach(l => { const m = l.match(/^\s*\**\s*(ZH|PY|VI|FIX)\s*\**\s*[:：]\s*(.*)$/i); if (m) o[m[1].toLowerCase()] += (o[m[1].toLowerCase()] ? ' ' : '') + m[2].trim(); });
    if (!o.zh) o.zh = text.trim();
    return o;
  }

  // Bạn luyện nói KHÔNG cần AI/mạng: hỏi theo cấp, khen + đưa câu mẫu chuẩn. Dùng khi chưa có khóa.
  // [hsk, hỏi Hán, hỏi pinyin, hỏi Việt, mẫu Hán, mẫu pinyin, mẫu Việt]
  const BANK = [
    [1,'你好！你叫什么名字？','Nǐ hǎo! Nǐ jiào shénme míngzi?','Xin chào! Bạn tên là gì?','我叫Kiệt。','Wǒ jiào Kiệt.','Tôi tên là Kiệt.'],
    [1,'你是哪国人？','Nǐ shì nǎ guó rén?','Bạn là người nước nào?','我是越南人。','Wǒ shì Yuènán rén.','Tôi là người Việt Nam.'],
    [1,'你做什么工作？','Nǐ zuò shénme gōngzuò?','Bạn làm nghề gì?','我做媒体工作。','Wǒ zuò méitǐ gōngzuò.','Tôi làm truyền thông.'],
    [1,'你今天忙吗？','Nǐ jīntiān máng ma?','Hôm nay bạn bận không?','我今天很忙。','Wǒ jīntiān hěn máng.','Hôm nay tôi rất bận.'],
    [1,'你喜欢喝什么？','Nǐ xǐhuan hē shénme?','Bạn thích uống gì?','我喜欢喝咖啡。','Wǒ xǐhuan hē kāfēi.','Tôi thích uống cà phê.'],
    [1,'你家有几口人？','Nǐ jiā yǒu jǐ kǒu rén?','Nhà bạn có mấy người?','我家有四口人。','Wǒ jiā yǒu sì kǒu rén.','Nhà tôi có bốn người.'],
    [2,'你周末一般做什么？','Nǐ zhōumò yìbān zuò shénme?','Cuối tuần bạn thường làm gì?','我周末一般去打羽毛球。','Wǒ zhōumò yìbān qù dǎ yǔmáoqiú.','Cuối tuần tôi thường đi đánh cầu lông.'],
    [2,'你学中文多长时间了？','Nǐ xué Zhōngwén duō cháng shíjiān le?','Bạn học tiếng Trung bao lâu rồi?','我学了三个月了。','Wǒ xué le sān ge yuè le.','Tôi học được ba tháng rồi.'],
    [2,'你最喜欢什么运动？','Nǐ zuì xǐhuan shénme yùndòng?','Bạn thích môn thể thao nào nhất?','我最喜欢踢足球。','Wǒ zuì xǐhuan tī zúqiú.','Tôi thích đá bóng nhất.'],
    [2,'你去过中国吗？','Nǐ qù guo Zhōngguó ma?','Bạn từng đến Trung Quốc chưa?','我还没去过，明年想去。','Wǒ hái méi qù guo, míngnián xiǎng qù.','Tôi chưa từng đi, năm sau muốn đi.'],
    [2,'你每天怎么去公司？','Nǐ měitiān zěnme qù gōngsī?','Mỗi ngày bạn đến công ty bằng gì?','我每天骑摩托车去公司。','Wǒ měitiān qí mótuōchē qù gōngsī.','Mỗi ngày tôi đi xe máy đến công ty.'],
    [2,'你会做饭吗？','Nǐ huì zuò fàn ma?','Bạn biết nấu ăn không?','会，我做的鱼汤很好吃。','Huì, wǒ zuò de yú tāng hěn hǎochī.','Biết, canh cá tôi nấu rất ngon.'],
    [3,'你为什么学习中文？','Nǐ wèishénme xuéxí Zhōngwén?','Vì sao bạn học tiếng Trung?','因为我想和中国客户合作。','Yīnwèi wǒ xiǎng hé Zhōngguó kèhù hézuò.','Vì tôi muốn hợp tác với khách hàng Trung Quốc.'],
    [3,'你觉得拍视频难不难？','Nǐ juéde pāi shìpín nán bu nán?','Bạn thấy quay video có khó không?','我觉得不太难，但是剪辑要花很多时间。','Wǒ juéde bú tài nán, dànshì jiǎnjí yào huā hěn duō shíjiān.','Tôi thấy không khó lắm, nhưng dựng video tốn nhiều thời gian.'],
    [3,'如果有一个星期的假，你想去哪儿？','Rúguǒ yǒu yí ge xīngqī de jià, nǐ xiǎng qù nǎr?','Nếu được nghỉ một tuần, bạn muốn đi đâu?','如果有假，我想去成都吃火锅。','Rúguǒ yǒu jià, wǒ xiǎng qù Chéngdū chī huǒguō.','Nếu được nghỉ, tôi muốn đi Thành Đô ăn lẩu.'],
    [3,'你平时在哪儿买衣服？','Nǐ píngshí zài nǎr mǎi yīfu?','Bạn thường mua quần áo ở đâu?','我一般在网上买衣服，比较方便。','Wǒ yìbān zài wǎngshang mǎi yīfu, bǐjiào fāngbiàn.','Tôi thường mua quần áo trên mạng, khá tiện.'],
    [3,'你最近在忙什么项目？','Nǐ zuìjìn zài máng shénme xiàngmù?','Dạo này bạn bận dự án gì?','我最近在做一个咖啡店的宣传视频。','Wǒ zuìjìn zài zuò yí ge kāfēidiàn de xuānchuán shìpín.','Dạo này tôi đang làm video quảng bá cho một quán cà phê.'],
    [4,'你觉得做营销最重要的是什么？','Nǐ juéde zuò yíngxiāo zuì zhòngyào de shì shénme?','Bạn thấy làm marketing quan trọng nhất là gì?','我觉得最重要的是了解客户的需求。','Wǒ juéde zuì zhòngyào de shì liǎojiě kèhù de xūqiú.','Tôi thấy quan trọng nhất là hiểu nhu cầu khách hàng.'],
    [4,'如果客户对你的方案不满意，你会怎么做？','Rúguǒ kèhù duì nǐ de fāng\'àn bù mǎnyì, nǐ huì zěnme zuò?','Nếu khách không hài lòng với phương án, bạn sẽ làm gì?','我会先问清楚原因，然后再修改方案。','Wǒ huì xiān wèn qīngchu yuányīn, ránhòu zài xiūgǎi fāng\'àn.','Tôi sẽ hỏi rõ lý do trước, rồi sửa phương án.'],
    [4,'你认为网上购物有什么好处和坏处？','Nǐ rènwéi wǎngshang gòuwù yǒu shénme hǎochu hé huàichu?','Bạn nghĩ mua sắm online có lợi và hại gì?','好处是方便，坏处是有时候质量不好。','Hǎochu shì fāngbiàn, huàichu shì yǒu shíhou zhìliàng bù hǎo.','Lợi là tiện, hại là đôi khi chất lượng không tốt.'],
    [4,'你是怎么安排学习时间的？','Nǐ shì zěnme ānpái xuéxí shíjiān de?','Bạn sắp xếp thời gian học thế nào?','我每天中午和晚上各学半个小时。','Wǒ měitiān zhōngwǔ hé wǎnshang gè xué bàn ge xiǎoshí.','Mỗi ngày tôi học buổi trưa và buổi tối, mỗi buổi nửa tiếng.'],
    [5,'你认为短视频对年轻人有什么影响？','Nǐ rènwéi duǎn shìpín duì niánqīngrén yǒu shénme yǐngxiǎng?','Bạn nghĩ video ngắn ảnh hưởng gì đến giới trẻ?','短视频让信息传播得更快，但是也容易让人分心。','Duǎn shìpín ràng xìnxī chuánbō de gèng kuài, dànshì yě róngyì ràng rén fēnxīn.','Video ngắn giúp thông tin lan nhanh hơn, nhưng cũng dễ khiến người ta mất tập trung.'],
    [5,'如果你自己开公司，你会做什么方面的业务？','Rúguǒ nǐ zìjǐ kāi gōngsī, nǐ huì zuò shénme fāngmiàn de yèwù?','Nếu tự mở công ty, bạn sẽ làm mảng nào?','我会开一家多媒体工作室，帮企业做品牌内容。','Wǒ huì kāi yì jiā duōméitǐ gōngzuòshì, bāng qǐyè zuò pǐnpái nèiróng.','Tôi sẽ mở một studio đa phương tiện, giúp doanh nghiệp làm nội dung thương hiệu.'],
    [5,'你怎么看待工作和生活的平衡？','Nǐ zěnme kàndài gōngzuò hé shēnghuó de pínghéng?','Bạn nhìn nhận cân bằng công việc và cuộc sống thế nào?','我觉得无论多忙，都应该留时间给家人和运动。','Wǒ juéde wúlùn duō máng, dōu yīnggāi liú shíjiān gěi jiārén hé yùndòng.','Tôi nghĩ dù bận đến đâu cũng nên dành thời gian cho gia đình và thể thao.'],
  ];
  let offQ = null, offUsed = [];
  function offline(messages) {
    const L = +H.state.level, last = messages.at(-1)?.content || '', starting = last.startsWith('(Bắt đầu'), hint = last.startsWith('(Kiệt chưa biết');
    if (hint && offQ) return `ZH: ${offQ[4]}\nPY: ${offQ[5]}\nVI: Bạn có thể trả lời: ${offQ[6]}`;
    let fix = '', praise = '';
    if (!starting && offQ) {
      const han = (last.match(/[\u4e00-\u9fff]/g) || []).length;
      if (han >= 2) { praise = ['很好！', '不错！', '说得好！', '太棒了！'][Math.floor(Math.random() * 4)]; fix = `Câu mẫu tham khảo: ${offQ[4]} (${offQ[5]}) — ${offQ[6]}`; }
      else { praise = '没关系。'; fix = `Thử nói bằng tiếng Trung: ${offQ[4]} (${offQ[5]}) — ${offQ[6]}`; }
    }
    let pool = BANK.filter(q => q[0] === L && !offUsed.includes(q[1]));
    if (!pool.length) pool = BANK.filter(q => q[0] <= L && !offUsed.includes(q[1]));
    if (!pool.length) { offUsed = []; pool = BANK.filter(q => q[0] <= L); }
    offQ = pool[Math.floor(Math.random() * pool.length)]; offUsed.push(offQ[1]);
    const pv = { '很好！': 'Hěn hǎo! ', '不错！': 'Búcuò! ', '说得好！': 'Shuō de hǎo! ', '太棒了！': 'Tài bàng le! ', '没关系。': 'Méi guānxi. ' };
    return `ZH: ${praise}${offQ[1]}\nPY: ${pv[praise] || ''}${offQ[2]}\nVI: ${offQ[3]}${fix ? '\nFIX: ' + fix : ''}`;
  }

  // Gemini: gửi khóa qua header; nếu bị từ chối (khóa kiểu mới "AQ.") thử lại qua tham số ?key=.
  async function gfetch(url, opt = {}) {
    let r = await fetch(url, { ...opt, headers: { ...(opt.headers || {}), 'x-goog-api-key': cfg.key } });
    if ([400, 401, 403].includes(r.status)) {
      const r2 = await fetch(url + (url.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(cfg.key), opt);
      if (r2.ok || r2.status !== r.status) return r2;
    }
    return r;
  }

  async function call(messages, sysOverride) {
    const sys = sysOverride || system();
    if (window.HANHOC_API_BASE && !cfg.key) {
      const r = await fetch(window.HANHOC_API_BASE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: cfg.provider, level: H.state.level, system: sys, messages }) });
      const d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error || 'HTTP ' + r.status); return d.message;
    }
    if (!cfg.key) { if (sysOverride) throw Error('Cần khóa AI để tạo bài mới.'); return offline(messages); }
    if (!cfg.model) await listModels();
    let r, d;
    if (cfg.provider === 'gemini') {
      r = await gfetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })), generationConfig: { temperature: 0.8, maxOutputTokens: 600 } }) });
      d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error?.message || 'HTTP ' + r.status);
      return (d.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
    }
    if (cfg.provider === 'anthropic') {
      r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: cfg.model, max_tokens: 600, system: sys, messages }) });
      d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error?.message || 'HTTP ' + r.status);
      return (d.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n').trim();
    }
    r = await fetch(OAI[cfg.provider] + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.key }, body: JSON.stringify({ model: cfg.model, messages: [{ role: 'system', content: sys }, ...messages] }) });
    d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error?.message || 'HTTP ' + r.status);
    return d.choices?.[0]?.message?.content?.trim() || '';
  }

  // Tự dò model khả dụng với khóa hiện tại; chọn model nhanh/rẻ phù hợp hội thoại.
  async function listModels() {
    let ids = [];
    if (cfg.provider === 'gemini') {
      const d = await (await gfetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200')).json();
      if (d.error) throw Error(d.error.message);
      ids = (d.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/', '')).filter(n => /gemini/.test(n) && !/(image|tts|embed|live|audio|vision|thinking|exp|learnlm|robotics|computer)/.test(n));
      ids.sort((a, b) => score(b, /flash(?!-lite)/) - score(a, /flash(?!-lite)/));
    } else if (cfg.provider === 'anthropic') {
      const d = await (await fetch('https://api.anthropic.com/v1/models?limit=100', { headers: { 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } })).json();
      if (d.error) throw Error(d.error.message);
      ids = (d.data || []).map(m => m.id); ids.sort((a, b) => score(b, /haiku/) - score(a, /haiku/));
    } else {
      const d = await (await fetch(OAI[cfg.provider] + '/models', { headers: { Authorization: 'Bearer ' + cfg.key } })).json();
      if (d.error) throw Error(d.error.message || d.error);
      ids = (d.data || []).map(m => m.id);
      if (cfg.provider === 'openai') { ids = ids.filter(n => /^(gpt|o\d|chatgpt)/.test(n) && !/(audio|realtime|tts|transcribe|image|search|instruct|codex)/.test(n)); ids.sort((a, b) => score(b, /mini/) - score(a, /mini/)); }
      else if (cfg.provider === 'groq') { ids = ids.filter(n => !/(whisper|tts|guard|playai|orpheus|prompt)/i.test(n)); ids.sort((a, b) => score(b, /(qwen|llama-3\.3-70b|gpt-oss-120b)/) - score(a, /(qwen|llama-3\.3-70b|gpt-oss-120b)/)); }
      else { ids = ids.filter(n => /:free$/.test(n)); ids.sort((a, b) => score(b, /(qwen|deepseek|gemini|llama)/) - score(a, /(qwen|deepseek|gemini|llama)/)); }
    }
    if (!ids.length) throw Error('Khóa hợp lệ nhưng không thấy model trò chuyện.');
    if (!ids.includes(cfg.model)) cfg.model = ids[0];
    saveCfg(); return ids;
  }
  // Ưu tiên model khớp "pref", rồi số phiên bản cao hơn, tránh bản preview.
  function score(id, pref) { const v = (id.match(/\d+(\.\d+)?/g) || ['0']).map(parseFloat); return (pref.test(id) ? 1000 : 0) + Math.max(...v) * 10 - (/preview/.test(id) ? 5 : 0) - (/\d{4}-?\d{2}-?\d{2}|\d{3,}$/.test(id) ? 1 : 0); }

  function speak(text, onend) { const p = PERSONAS[cfg.persona] || PERSONAS[0]; H.speak(text, +cfg.rate || 0.9, { pitch: p.pitch, voice: cfg.persona, onend }); }

  function addMsg(role, content) {
    const log = $('#ai-log'); if (!log) return;
    if (role === 'user') { log.insertAdjacentHTML('beforeend', `<div class="ai-msg me">${esc(content)}</div>`); }
    else {
      const o = parse(content);
      log.insertAdjacentHTML('beforeend', `<div class="ai-msg"><div class="zh hanline" data-meaning="${esc(o.vi + ' · ' + o.py)}">${esc(o.zh)}</div>${o.py ? `<div class="py">${esc(o.py)}</div>` : ''}${o.vi ? `<div class="vi">${esc(o.vi)}</div>` : ''}${o.fix ? `<div class="fix">✏️ ${esc(o.fix)}</div>` : ''}<div class="ai-ctrl"><button class="icon" title="Nghe lại" onclick="HanAI.say(this)" data-zh="${esc(o.zh)}">🔊</button><button class="icon" title="Lưu câu vào ghi chú" onclick="HanAI.keep(this)" data-zh="${esc(o.zh)}" data-vi="${esc(o.vi)}">📌</button></div></div>`);
    }
    log.scrollTop = log.scrollHeight;
  }

  async function send(text) {
    text = (text ?? $('#ai-input')?.value ?? '').trim();
    if (busy) return;
    if (text) { history.push({ role: 'user', content: text }); addMsg('user', text); }
    if (!history.length || history.at(-1).role !== 'user') return;
    if ($('#ai-input')) $('#ai-input').value = '';
    busy = true; status('AI đang suy nghĩ…');
    try {
      const answer = await call(history.slice(-16));
      if (!answer) throw Error('AI không trả lời.');
      history.push({ role: 'assistant', content: answer }); addMsg('assistant', answer);
      status('Đến lượt bạn. ' + (cfg.mode === 'live' ? 'Mic sẽ tự bật sau khi AI nói xong.' : 'Bấm 🎙 để nói, rồi bấm "Cho phép trả lời".'));
      speak(parse(answer).zh, () => { if (cfg.mode === 'live' && H.page === 'ai') listen(); });
    } catch (e) {
      // AI lỗi (hết hạn mức, cần trả phí, mất mạng…) → vẫn trả lời bằng bộ câu có sẵn để không bị đứt mạch nói.
      const why = /billing|free tier|quota|exceed|RESOURCE_EXHAUSTED|429/i.test(e.message) ? 'nhà cung cấp AI báo hết lượt miễn phí / cần trả phí' : /fetch|network/i.test(e.message) ? 'mất kết nối mạng' : e.message;
      const answer = offline(history.slice(-16));
      history.push({ role: 'assistant', content: answer }); addMsg('assistant', answer);
      status(`⚠️ AI lỗi (${why}) → đang dùng câu hỏi có sẵn để bạn nói tiếp. Đổi sang Groq (miễn phí) trong ⚙️ Kết nối AI, hoặc mở Phòng nói Claude.`, true);
      speak(parse(answer).zh, () => { if (cfg.mode === 'live' && H.page === 'ai') listen(); });
    } finally { busy = false; }
  }

  async function start() {
    history = [{ role: 'user', content: `(Bắt đầu cuộc trò chuyện về chủ đề "${cfg.topic}". Hãy chào Kiệt và hỏi câu đầu tiên.)` }];
    $('#ai-log').innerHTML = '';
    await send('');
  }

  function listen() {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) return status('Trình duyệt này chưa nhận giọng nói. Dùng Chrome/Edge, hoặc gõ chữ.', true);
    if (listening) { rec?.stop(); return; }
    try { speechSynthesis.cancel(); } catch (e) { }
    rec = new R(); rec.lang = 'zh-CN'; rec.interimResults = true; rec.continuous = cfg.mode === 'turn';
    const box = $('#ai-input'), before = box.value ? box.value + ' ' : '';
    let finalText = '';
    rec.onresult = e => { let interim = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) finalText += t; else interim += t; } box.value = before + finalText + interim; };
    rec.onerror = e => {
      rec._err = e.error;
      if (e.error === 'no-speech') return status('Chưa nghe thấy gì — bấm 🎙 và nói to, rõ hơn.', true);
      if (e.error === 'aborted') return;
      const v = document.querySelector('#ai-status');
      if (v) { v.style.color = 'var(--accent)'; v.innerHTML = e.error === 'not-allowed' || e.error === 'service-not-allowed'
        ? '🎙 Micro bị chặn. Nếu bạn đang mở trong khung trình duyệt của app Claude: khung đó KHÔNG cho dùng micro → mở web bằng <b>Chrome hoặc Edge</b>: <a href="https://kietdes.github.io/HocTiengTrung/app/" target="_blank" rel="noopener">kietdes.github.io/HocTiengTrung/app</a>. Nếu đang ở Chrome/Edge: bấm biểu tượng 🔒 cạnh thanh địa chỉ → Micro → Cho phép, rồi tải lại trang.'
        : '🎙 Lỗi nhận giọng (' + e.error + '). Hãy dùng Chrome hoặc Edge có mạng; hoặc gõ chữ rồi bấm "Cho phép trả lời".'; }
    };
    rec.onend = () => { listening = false; $('#ai-avatar')?.classList.remove('listening'); $('#ai-mic').textContent = '🎙 Nói'; if (cfg.mode === 'live' && finalText.trim()) send(); else if (rec._err) { } else if (!finalText.trim()) status('Chưa nhận được giọng nói. Nếu trình duyệt không hỏi quyền micro (ví dụ khung trình duyệt trong app Claude), hãy mở web bằng Chrome/Edge.', true); else if (cfg.mode === 'turn') status('Đã ghi. Sửa nếu cần rồi bấm "Cho phép trả lời".'); };
    rec.start(); listening = true; $('#ai-avatar')?.classList.add('listening'); $('#ai-mic').textContent = '⏹ Dừng'; status(cfg.mode === 'live' ? 'Đang nghe… nói xong AI tự trả lời.' : 'Đang nghe… nói thoải mái, bấm ⏹ khi xong.');
  }

  function status(t, err) { const s = $('#ai-status'); if (s) { s.textContent = t; s.style.color = err ? 'var(--accent)' : ''; } }

  function page() {
    const S = H.state, p = PERSONAS[cfg.persona] || PERSONAS[0], ready = !!cfg.key || !!window.HANHOC_API_BASE;
    return `<div class="page-lead"><div><p class="eyebrow">AI GIAO TIẾP · HSK ${S.level}</p><h2>Nói chuyện thật với người bạn AI.</h2><p>AI dùng đúng cấp HSK ${S.level}, chủ đề bạn chọn và các từ bạn đã lưu.</p></div></div>
<a class="ai-room" href="${CLAUDE_ROOM}" target="_blank" rel="noopener"><b>🗣 Phòng nói chuyện Claude</b><span>Không cần khóa, nói bằng micro ngay. Mở trên claude.ai (cần đăng nhập Claude). Chọn 中文 → HSK → chủ đề → Bắt đầu.</span></a>
<div class="ai-layout"><article class="card ai-stage"><div id="ai-avatar" class="ai-avatar">${p.icon}</div><b>${esc(p.name)}</b><div class="ai-personas">${PERSONAS.map((x, i) => `<button class="${i === +cfg.persona ? 'on' : ''}" data-persona="${i}">${x.icon} ${esc(x.name.split(' ')[0])}</button>`).join('')}</div>
<label>Chủ đề<select id="ai-topic">${TOPICS.map(t => `<option ${t === cfg.topic ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
<label>Tốc độ giọng AI: <b id="ai-rate-v">${cfg.rate}×</b><input id="ai-rate" type="range" min="0.5" max="1.4" step="0.05" value="${cfg.rate}"></label>
<label>Chế độ<select id="ai-mode"><option value="turn" ${cfg.mode === 'turn' ? 'selected' : ''}>🧠 Suy nghĩ: tôi nói xong, bấm cho phép AI trả lời</option><option value="live" ${cfg.mode === 'live' ? 'selected' : ''}>⚡ Trực tiếp: nói xong AI trả lời ngay, mic tự bật lại</option></select></label>
<div class="ai-ctrl"><label><input type="checkbox" id="ai-hide-py" ${cfg.hidePy ? 'checked' : ''}> Ẩn pinyin</label><label><input type="checkbox" id="ai-hide-vi" ${cfg.hideVi ? 'checked' : ''}> Ẩn tiếng Việt</label></div>
<p class="ai-note">Ẩn để luyện nghe; rê chuột vào dòng mờ để xem.</p>
<details class="ai-settings" ${ready ? '' : 'open'}><summary>⚙️ Kết nối AI ${ready ? '✅' : '(cần làm 1 lần)'}</summary>
<label>Nhà cung cấp<select id="ai-provider">${Object.entries(PROVIDERS).map(([k, v]) => `<option value="${k}" ${k === cfg.provider ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
<label>API key <a id="ai-keylink" href="${KEY_LINKS[cfg.provider]}" target="_blank" rel="noopener">Lấy khóa ↗</a><input id="ai-key" type="password" autocomplete="off" placeholder="Dán khóa của bạn" value="${esc(cfg.key)}"></label>
<label>Model<select id="ai-model">${cfg.model ? `<option>${esc(cfg.model)}</option>` : '<option value="">Tự chọn khi kết nối</option>'}</select></label>
<button class="btn" id="ai-paste">📋 Dán khóa đã copy & kết nối</button> <button class="btn secondary" id="ai-connect">Kiểm tra & lưu</button> <button class="btn secondary" id="ai-forget">Xóa khóa</button>
<p class="ai-note">Khóa chỉ lưu trong trình duyệt của máy này (localStorage), gửi thẳng tới nhà cung cấp, không lên GitHub/Sheet. Đừng nhập trên máy dùng chung; nên đặt giới hạn chi tiêu cho khóa.</p></details></article>
<article class="card"><div id="ai-log" class="ai-log ${cfg.hidePy ? 'hide-py' : ''} ${cfg.hideVi ? 'hide-vi' : ''}"><div class="ai-msg">Chọn nhân vật, chủ đề rồi bấm <b>▶ Bắt đầu</b>. AI sẽ chào bạn trước.</div></div>
<div class="ai-ctrl"><textarea id="ai-input" placeholder="Bấm 🎙 để nói tiếng Trung, hoặc gõ (Hán tự / pinyin / tiếng Việt)…"></textarea>
<button class="btn ai-big" id="ai-mic">🎙 Nói</button><button class="btn ai-big" id="ai-send">✅ Cho phép trả lời</button><button class="btn secondary" id="ai-start">▶ Bắt đầu / Cuộc mới</button><button class="btn secondary" id="ai-hint">💡 Gợi ý câu trả lời</button></div>
<p id="ai-status" class="ai-note">${ready ? 'Sẵn sàng.' : 'Đang dùng <b>chế độ luyện không cần AI</b> (câu hỏi có sẵn theo HSK). Muốn trò chuyện tự do với AI thật: mở "⚙️ Kết nối AI" → chọn Groq → Lấy khóa (miễn phí) → copy → bấm 📋 Dán khóa. Hoặc bấm 🗣 Phòng nói chuyện Claude ở trên.'}</p></article></div>`;
  }

  function mount(v) {
    v.innerHTML = page();
    if (history.length) { $('#ai-log').innerHTML = ''; history.forEach((m, i) => { if (!(i === 0 && m.content.startsWith('(Bắt đầu'))) addMsg(m.role, m.content); }); }
    document.querySelectorAll('[data-persona]').forEach(b => b.onclick = () => { cfg.persona = +b.dataset.persona; saveCfg(); mount(v); });
    $('#ai-topic').onchange = e => { cfg.topic = e.target.value; saveCfg(); };
    $('#ai-rate').oninput = e => { cfg.rate = +e.target.value; $('#ai-rate-v').textContent = cfg.rate + '×'; saveCfg(); };
    $('#ai-mode').onchange = e => { cfg.mode = e.target.value; saveCfg(); };
    $('#ai-hide-py').onchange = e => { cfg.hidePy = e.target.checked; saveCfg(); $('#ai-log').classList.toggle('hide-py', cfg.hidePy); };
    $('#ai-hide-vi').onchange = e => { cfg.hideVi = e.target.checked; saveCfg(); $('#ai-log').classList.toggle('hide-vi', cfg.hideVi); };
    $('#ai-provider').onchange = e => { cfg.provider = e.target.value; cfg.model = ''; $('#ai-keylink').href = KEY_LINKS[cfg.provider]; $('#ai-model').innerHTML = '<option value="">Tự chọn khi kết nối</option>'; };
    $('#ai-model').onchange = e => { cfg.model = e.target.value; saveCfg(); };
    $('#ai-connect').onclick = async () => {
      cfg.key = $('#ai-key').value.trim(); cfg.provider = $('#ai-provider').value; status('Đang kiểm tra khóa…');
      try { const ids = await listModels(); $('#ai-model').innerHTML = ids.map(id => `<option ${id === cfg.model ? 'selected' : ''}>${esc(id)}</option>`).join(''); status(`✅ Đã kết nối ${PROVIDERS[cfg.provider]} · model ${cfg.model}. Bấm ▶ Bắt đầu.`); }
      catch (e) { status('⚠️ Không kết nối được: ' + e.message, true); }
    };
    $('#ai-paste').onclick = async () => { try { const t = (await navigator.clipboard.readText()).trim(); if (t.length < 20) throw Error('Bộ nhớ tạm không chứa khóa. Bấm "Copy key" ở AI Studio trước.'); $('#ai-key').value = t; $('#ai-connect').click(); } catch (e) { status('⚠️ ' + (e.name === 'NotAllowedError' ? 'Trình duyệt không cho đọc bộ nhớ tạm — hãy bấm vào ô API key, nhấn Ctrl+V rồi bấm Kiểm tra & lưu.' : e.message), true); } };
    $('#ai-forget').onclick = () => { cfg.key = ''; cfg.model = ''; saveCfg(); mount(v); };
    $('#ai-mic').onclick = listen;
    $('#ai-send').onclick = () => send();
    $('#ai-start').onclick = start;
    $('#ai-hint').onclick = () => { history.push({ role: 'user', content: '(Kiệt chưa biết trả lời. Hãy gợi ý 2 câu trả lời mẫu ngắn ở đúng HSK, đặt câu mẫu 1 vào ZH/PY/VI, câu mẫu 2 vào FIX. Đừng hỏi thêm.)' }); send(''); };
    $('#ai-input').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
  }

  window.HanAI = {
    mount,
    ready: () => !!cfg.key || !!window.HANHOC_API_BASE,
    ask: (sys, text) => call([{ role: 'user', content: text }], sys),
    say: b => speak(b.dataset.zh),
    keep: b => { const a = JSON.parse(localStorage.hanhocNotes || '[]'); a.push({ text: b.dataset.zh + ' — ' + b.dataset.vi, date: new Date().toISOString(), level: H.state.level, from: 'ai' }); localStorage.hanhocNotes = JSON.stringify(a); b.textContent = '✔'; },
  };
  if (H.page === 'ai') H.go('ai');
})();
