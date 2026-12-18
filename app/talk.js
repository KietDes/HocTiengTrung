/* Luyện nói tự do: chỉ 2 lựa chọn — Tự động (rảnh tay) hoặc Bấm mới nói, và tốc độ Chậm/Nhanh.
   Có khóa AI (Groq miễn phí, OpenRouter, Gemini, Claude, OpenAI) thì trò chuyện tự do; không có thì dùng bộ câu hỏi có sẵn.
   Mọi lỗi AI → tự chuyển sang bộ câu hỏi, cuộc nói chuyện không bao giờ dừng. */
(() => {
  'use strict';
  const A = window.App;
  const { $, esc, pick, sleep, S, save } = A;
  const PROVIDERS = A.PROVIDERS = { groq: 'Groq (miễn phí, khuyên dùng)', openrouter: 'OpenRouter (có model miễn phí)', gemini: 'Google Gemini', anthropic: 'Claude (Anthropic)', openai: 'ChatGPT (OpenAI)' };
  const OAI = { openai: 'https://api.openai.com/v1', groq: 'https://api.groq.com/openai/v1', openrouter: 'https://openrouter.ai/api/v1' };

  function system() {
    const known = A.learned().slice(-40).map(id => A.D.byId[id]?.h).filter(Boolean).join('、');
    return `Bạn là 王老师 (cô Vương), giáo viên tiếng Trung ở Bắc Kinh, đang luyện nói với Kiệt — người Việt Nam làm truyền thông/marketing, đang học HSK ${S.level}.
Quy tắc: chỉ dùng từ vựng và ngữ pháp trong phạm vi HSK ${S.level}. Mỗi lượt 1–2 câu ngắn, tự nhiên như nói chuyện thật, LUÔN kết thúc bằng một câu hỏi để Kiệt nói tiếp. Chủ đề đời sống, công việc, sở thích, du lịch.${known ? ` Ưu tiên dùng các từ Kiệt vừa học: ${known}.` : ''}
Nếu Kiệt nói tiếng Việt hoặc nói sai, hãy sửa ở dòng FIX (câu đúng bằng tiếng Trung + giải thích rất ngắn bằng tiếng Việt).
ĐỊNH DẠNG BẮT BUỘC, không markdown:
ZH: <câu tiếng Trung giản thể>
PY: <pinyin có dấu>
VI: <nghĩa tiếng Việt>
FIX: <chỉ khi cần sửa câu trước của Kiệt>`;
  }
  function parse(text) {
    const o = { zh: '', py: '', vi: '', fix: '' };
    String(text).split('\n').forEach(l => { const m = l.match(/^\s*\**\s*(ZH|PY|VI|FIX)\s*\**\s*[:：]\s*(.*)$/i); if (m) { const k = m[1].toLowerCase(); o[k] += (o[k] ? ' ' : '') + m[2].trim(); } });
    if (!o.zh) o.zh = String(text).trim();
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
      if (han >= 2) { praise = r.score >= 60 ? pick(['很好！', '不错！', '说得好！']) : '好的。'; fix = `Câu mẫu: ${curQ[4]} (${curQ[5]}) — ${curQ[6]}`; }
      else { praise = '没关系。'; fix = `Hãy trả lời bằng tiếng Trung, ví dụ: ${curQ[4]} (${curQ[5]}) — ${curQ[6]}`; }
    }
    let pool = BANK.filter(q => q[0] === S.level && !used.includes(q[1]));
    if (!pool.length) pool = BANK.filter(q => q[0] <= S.level && !used.includes(q[1]));
    if (!pool.length) { used = []; pool = BANK.filter(q => q[0] <= S.level); }
    curQ = pick(pool); used.push(curQ[1]);
    const pv = { '很好！': 'Hěn hǎo! ', '不错！': 'Búcuò! ', '说得好！': 'Shuō de hǎo! ', '好的。': 'Hǎo de. ', '没关系。': 'Méi guānxi. ' };
    return { zh: praise + curQ[1], py: (pv[praise] || '') + curQ[2], vi: curQ[3], fix, hint: curQ };
  }

  async function gfetch(url, opt = {}) {
    let r = await fetch(url, { ...opt, headers: { ...(opt.headers || {}), 'x-goog-api-key': S.ai.key } });
    if ([400, 401, 403].includes(r.status)) { const r2 = await fetch(url + (url.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(S.ai.key), opt); if (r2.ok || r2.status !== r.status) return r2; }
    return r;
  }
  const score = (id, pref) => { const v = (id.match(/\d+(\.\d+)?/g) || ['0']).map(parseFloat); return (pref.test(id) ? 1000 : 0) + Math.max(...v) * 10 - (/preview/.test(id) ? 5 : 0); };
  A.aiModels = async function () {
    const P = S.ai.provider; let ids = [];
    if (P === 'gemini') {
      const d = await (await gfetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200')).json(); if (d.error) throw Error(d.error.message);
      ids = (d.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/', '')).filter(n => /gemini/.test(n) && !/(image|tts|embed|live|audio|vision|thinking|exp|learnlm|robotics|computer)/.test(n));
      ids.sort((a, b) => score(b, /flash(?!-lite)/) - score(a, /flash(?!-lite)/));
    } else if (P === 'anthropic') {
      const d = await (await fetch('https://api.anthropic.com/v1/models?limit=100', { headers: { 'x-api-key': S.ai.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } })).json(); if (d.error) throw Error(d.error.message);
      ids = (d.data || []).map(m => m.id); ids.sort((a, b) => score(b, /haiku/) - score(a, /haiku/));
    } else {
      const d = await (await fetch(OAI[P] + '/models', { headers: { Authorization: 'Bearer ' + S.ai.key } })).json(); if (d.error) throw Error(d.error.message || d.error);
      ids = (d.data || []).map(m => m.id);
      if (P === 'openai') { ids = ids.filter(n => /^(gpt|o\d|chatgpt)/.test(n) && !/(audio|realtime|tts|transcribe|image|search|instruct|codex)/.test(n)); ids.sort((a, b) => score(b, /mini/) - score(a, /mini/)); }
      else if (P === 'groq') { ids = ids.filter(n => !/(whisper|tts|guard|playai|orpheus|prompt)/i.test(n)); ids.sort((a, b) => score(b, /(llama-3\.3-70b|qwen|gpt-oss-120b)/) - score(a, /(llama-3\.3-70b|qwen|gpt-oss-120b)/)); }
      else { ids = ids.filter(n => /:free$/.test(n)); ids.sort((a, b) => score(b, /(qwen|deepseek|gemini|llama)/) - score(a, /(qwen|deepseek|gemini|llama)/)); }
    }
    if (!ids.length) throw Error('Khóa hợp lệ nhưng không có model trò chuyện.');
    if (!ids.includes(S.ai.model)) S.ai.model = ids[0];
    save(); return ids;
  };
  async function callAI(messages) {
    const P = S.ai.provider, sys = system();
    if (!S.ai.model) await A.aiModels();
    let r, d;
    if (P === 'gemini') {
      r = await gfetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(S.ai.model)}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })), generationConfig: { temperature: 0.8, maxOutputTokens: 500 } }) });
      d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error?.message || 'HTTP ' + r.status);
      return (d.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
    }
    if (P === 'anthropic') {
      r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': S.ai.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: S.ai.model, max_tokens: 500, system: sys, messages }) });
      d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error?.message || 'HTTP ' + r.status);
      return (d.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n').trim();
    }
    r = await fetch(OAI[P] + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.ai.key }, body: JSON.stringify({ model: S.ai.model, messages: [{ role: 'system', content: sys }, ...messages], temperature: 0.8, max_tokens: 500 }) });
    d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error?.message || 'HTTP ' + r.status);
    return d.choices?.[0]?.message?.content?.trim() || '';
  }

  /* ---------- Trang ---------- */
  let hist = [], running = false, token = 0, lastHint = null;
  const rate = () => S.talk.slow ? 0.65 : Math.max(0.9, S.rate);
  A.pages.talk = {
    title: 'Luyện nói',
    render(view) {
      running = false; token++;
      view.innerHTML = `<div class="page-head"><h2>🎤 Luyện nói</h2><p class="muted">${S.ai.key ? 'Đang dùng AI: nói gì cũng được, cô sẽ hỏi lại và sửa lỗi.' : 'Chưa có khóa AI: luyện bằng bộ câu hỏi có sẵn theo HSK ' + S.level + '. (Thêm khóa miễn phí trong ⚙️ Cài đặt để trò chuyện tự do.)'}</p></div>
        <div class="talk card pad">
          <div class="talk-bar">
            <div class="seg" id="t-mode"><button data-v="1" class="${S.talk.auto ? 'on' : ''}">🔁 Tự động</button><button data-v="0" class="${!S.talk.auto ? 'on' : ''}">✋ Bấm mới nói</button></div>
            <div class="seg" id="t-speed"><button data-v="1" class="${S.talk.slow ? 'on' : ''}">🐢 Chậm</button><button data-v="0" class="${!S.talk.slow ? 'on' : ''}">🐇 Nhanh</button></div>
          </div>
          <div class="talk-log" id="t-log"><div class="talk-empty"><div class="ava">👩‍🏫</div><p>${S.talk.auto ? 'Tự động: cô hỏi → micro tự bật → bạn trả lời → cô hỏi tiếp. Rảnh tay hoàn toàn.' : 'Bấm mới nói: cô hỏi xong, bạn bấm 🎤 để nói. Nói xong bấm Gửi.'}</p></div></div>
          <div class="talk-ctrl">
            <button class="btn big" id="t-start">▶ Bắt đầu</button>
            <button class="btn mic big" id="t-mic" hidden>🎤 Nói</button>
            <input class="input" id="t-text" placeholder="Hoặc gõ câu trả lời…" hidden>
            <button class="btn" id="t-send" hidden>Gửi ▶</button>
            <button class="btn ghost" id="t-hint" hidden>💡 Gợi ý</button>
            <button class="btn ghost" id="t-stop" hidden>⏹ Dừng</button>
          </div><p class="small muted" id="t-status"></p>
        </div>`;
      const seg = (id, fn) => $(id).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); fn(b.dataset.v === '1'); save(); layout(); };
      seg('#t-mode', v => S.talk.auto = v);
      seg('#t-speed', v => S.talk.slow = v);
      $('#t-start').onclick = start;
      $('#t-stop').onclick = stop;
      $('#t-mic').onclick = () => listenOnce();
      $('#t-send').onclick = () => { const t = $('#t-text').value.trim(); if (t) { $('#t-text').value = ''; userSays(t); } };
      $('#t-text').onkeydown = e => { if (e.key === 'Enter') $('#t-send').click(); };
      $('#t-hint').onclick = hint;
      layout();
    },
  };
  function layout() {
    if (!$('#t-start')) return;
    $('#t-start').hidden = running;
    ['#t-stop', '#t-hint', '#t-mic'].forEach(s => $(s).hidden = !running);
    ['#t-text', '#t-send'].forEach(s => $(s).hidden = !running || S.talk.auto);
  }
  const status = t => { const s = $('#t-status'); if (s) s.innerHTML = t; };
  function addMsg(role, o) {
    const log = $('#t-log'); if (!log) return;
    log.querySelector('.talk-empty')?.remove();
    const d = document.createElement('div'); d.className = 'msg ' + role;
    d.innerHTML = role === 'me' ? `<div class="han">${esc(o.zh)}</div>` : `<div class="han zh">${esc(o.zh)}</div>${o.py ? `<div class="py">${esc(o.py)}</div>` : ''}${o.vi ? `<div class="vi muted">${esc(o.vi)}</div>` : ''}${o.fix ? `<div class="fix">✏️ ${esc(o.fix)}</div>` : ''}${o.note ? `<div class="small muted">${o.note}</div>` : ''}`;
    if (role !== 'me') d.onclick = () => A.speak(o.zh, rate());
    log.appendChild(d); log.scrollTop = log.scrollHeight;
  }
  async function start() {
    running = true; hist = []; layout();
    const t = ++token;
    await aiTurn('(Bắt đầu cuộc trò chuyện: chào Kiệt và hỏi một câu đơn giản.)', t, true);
  }
  function stop() { running = false; token++; A.stopListen(); A.stopSpeak(); layout(); status('Đã dừng. Bấm ▶ Bắt đầu để nói tiếp.'); }
  async function aiTurn(userText, t, opening = false) {
    status('Cô đang trả lời…');
    let o, note = '';
    if (S.ai.key) {
      try {
        hist.push({ role: 'user', content: userText });
        const reply = await callAI(hist.slice(-12));
        hist.push({ role: 'assistant', content: reply });
        o = parse(reply); lastHint = null;
      } catch (e) {
        hist.pop();
        o = offline(opening ? '' : userText); lastHint = o.hint;
        note = `AI lỗi (${esc(e.message.slice(0, 120))}) → dùng bộ câu hỏi có sẵn.`;
      }
    } else { o = offline(opening ? '' : userText); lastHint = o.hint; }
    if (t !== token) return;
    o.note = note; addMsg('ai', o);
    status(S.talk.auto ? '' : 'Bấm 🎤 để trả lời.');
    await A.speak(o.zh, rate());
    if (t !== token || !running) return;
    if (S.talk.auto) listenOnce(true);
  }
  async function listenOnce(auto) {
    const t = token;
    if (!A.hasMic) { status(`<span class="bad">${A.micHelp('unsupported')}</span> Gõ câu trả lời vào ô bên dưới.`); S.talk.auto = false; layout(); return; }
    status('👂 Đang nghe… hãy nói bằng tiếng Trung.');
    $('#t-mic') && ($('#t-mic').textContent = '👂 Đang nghe…');
    const r = await A.listen(p => status('👂 ' + esc(p)));
    if ($('#t-mic')) $('#t-mic').textContent = '🎤 Nói';
    if (t !== token || !running) return;
    if (r.error) {
      status(`<span class="bad">${A.micHelp(r.error)}</span>`);
      if (auto && r.error === 'silent') { await sleep(600); if (t === token && running) listenOnce(true); }
      return;
    }
    if (S.talk.auto) userSays(r.text);
    else { $('#t-text').value = r.text; status('Kiểm tra câu đã nghe được, sửa nếu cần, rồi bấm Gửi.'); $('#t-text').focus(); }
  }
  function userSays(text) { const t = token; addMsg('me', { zh: text }); aiTurn(text, t); }
  async function hint() {
    if (lastHint) { addMsg('ai', { zh: lastHint[4], py: lastHint[5], vi: 'Gợi ý: ' + lastHint[6] }); return A.speak(lastHint[4], rate()); }
    if (!S.ai.key) return;
    const t = token; await aiTurn('(Kiệt chưa biết trả lời thế nào. Hãy đưa ra MỘT câu trả lời mẫu ngắn cho câu hỏi vừa rồi để Kiệt đọc theo, rồi hỏi lại.)', t);
  }
})();
