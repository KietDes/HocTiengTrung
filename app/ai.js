/* Hán Học · AI giao tiếp (trang "Nói chuyện với AI").
   Gọi thẳng Gemini / Claude / OpenAI từ trình duyệt bằng khóa của chính người dùng (lưu localStorage trên máy này),
   hoặc qua proxy server nếu window.HANHOC_API_BASE được đặt (api/chat.js). Không commit khóa vào repo. */
(() => {
  const H = window.HanHoc; if (!H) return;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CFG_KEY = 'hanhocAI';
  const cfg = Object.assign({ provider: 'gemini', key: '', model: '', rate: 0.9, mode: 'turn', persona: 0, topic: 'Đời sống hằng ngày', hidePy: false, hideVi: false }, JSON.parse(localStorage[CFG_KEY] || '{}'));
  const saveCfg = () => localStorage[CFG_KEY] = JSON.stringify(cfg);
  const PERSONAS = [
    { name: '小林 Tiểu Lâm', icon: '🧑‍💼', role: 'đồng nghiệp người Thượng Hải làm truyền thông – marketing, nói chuyện thân thiện, hay hỏi về dự án, khách hàng, video', pitch: 0.95 },
    { name: '王老师 Cô Vương', icon: '👩‍🏫', role: 'cô giáo tiếng Trung kiên nhẫn ở Bắc Kinh, hay khen, sửa lỗi nhẹ nhàng và gợi ý cách nói hay hơn', pitch: 1.15 },
    { name: '小美 Tiểu Mỹ', icon: '🧳', role: 'bạn hướng dẫn viên du lịch ở Thành Đô, thích chụp ảnh, ẩm thực, thể thao (cầu lông, bơi, câu cá), mua sắm', pitch: 1.3 },
  ];
  const TOPICS = ['Đời sống hằng ngày', 'Truyền thông đa phương tiện', 'Marketing', 'Kinh doanh', 'Dạy học', 'Du lịch & chụp ảnh', 'Thể thao (bóng đá, cầu lông, câu cá, bơi)', 'Mua sắm & trang phục', 'Trồng cây & nấu ăn', 'Phỏng vấn xin việc', 'Tự do'];
  const PROVIDERS = { gemini: 'Google Gemini (có gói miễn phí)', anthropic: 'Claude (Anthropic)', openai: 'ChatGPT (OpenAI)' };
  const KEY_LINKS = { gemini: 'https://aistudio.google.com/apikey', anthropic: 'https://console.anthropic.com/settings/keys', openai: 'https://platform.openai.com/api-keys' };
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

  async function call(messages) {
    const sys = system();
    if (window.HANHOC_API_BASE && !cfg.key) {
      const r = await fetch(window.HANHOC_API_BASE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: cfg.provider, level: H.state.level, system: sys, messages }) });
      const d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error || 'HTTP ' + r.status); return d.message;
    }
    if (!cfg.key) throw Error('Chưa có API key. Mở "⚙️ Kết nối AI" để dán khóa.');
    if (!cfg.model) await listModels();
    let r, d;
    if (cfg.provider === 'gemini') {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.key }, body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })), generationConfig: { temperature: 0.8, maxOutputTokens: 600 } }) });
      d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error?.message || 'HTTP ' + r.status);
      return (d.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
    }
    if (cfg.provider === 'anthropic') {
      r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: cfg.model, max_tokens: 600, system: sys, messages }) });
      d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error?.message || 'HTTP ' + r.status);
      return (d.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n').trim();
    }
    r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.key }, body: JSON.stringify({ model: cfg.model, messages: [{ role: 'system', content: sys }, ...messages] }) });
    d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error?.message || 'HTTP ' + r.status);
    return d.choices?.[0]?.message?.content?.trim() || '';
  }

  // Tự dò model khả dụng với khóa hiện tại; chọn model nhanh/rẻ phù hợp hội thoại.
  async function listModels() {
    let ids = [];
    if (cfg.provider === 'gemini') {
      const d = await (await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': cfg.key } })).json();
      if (d.error) throw Error(d.error.message);
      ids = (d.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/', '')).filter(n => /gemini/.test(n) && !/(image|tts|embed|live|audio|vision|thinking|exp|learnlm|robotics|computer)/.test(n));
      ids.sort((a, b) => score(b, /flash(?!-lite)/) - score(a, /flash(?!-lite)/));
    } else if (cfg.provider === 'anthropic') {
      const d = await (await fetch('https://api.anthropic.com/v1/models?limit=100', { headers: { 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } })).json();
      if (d.error) throw Error(d.error.message);
      ids = (d.data || []).map(m => m.id); ids.sort((a, b) => score(b, /haiku/) - score(a, /haiku/));
    } else {
      const d = await (await fetch('https://api.openai.com/v1/models', { headers: { Authorization: 'Bearer ' + cfg.key } })).json();
      if (d.error) throw Error(d.error.message);
      ids = (d.data || []).map(m => m.id).filter(n => /^(gpt|o\d|chatgpt)/.test(n) && !/(audio|realtime|tts|transcribe|image|search|instruct|codex)/.test(n));
      ids.sort((a, b) => score(b, /mini/) - score(a, /mini/));
    }
    if (!ids.length) throw Error('Khóa hợp lệ nhưng không thấy model trò chuyện.');
    if (!ids.includes(cfg.model)) cfg.model = ids[0];
    saveCfg(); return ids;
  }
  // Ưu tiên model khớp "pref", rồi số phiên bản cao hơn, tránh bản preview.
  function score(id, pref) { const v = (id.match(/\d+(\.\d+)?/g) || ['0']).map(parseFloat); return (pref.test(id) ? 1000 : 0) + Math.max(...v) * 10 - (/preview/.test(id) ? 5 : 0) - (/\d{4}-?\d{2}-?\d{2}|\d{3,}$/.test(id) ? 1 : 0); }

  function speak(text, onend) {
    speechSynthesis.cancel(); if (!text) return onend && onend();
    const u = new SpeechSynthesisUtterance(text), p = PERSONAS[cfg.persona] || PERSONAS[0];
    u.lang = 'zh-CN'; u.rate = +cfg.rate || 0.9; u.pitch = p.pitch;
    const v = speechSynthesis.getVoices().filter(v => /zh[-_]CN|cmn|Chinese/i.test(v.lang + v.name));
    if (v.length) u.voice = v[cfg.persona % v.length];
    const av = $('#ai-avatar');
    u.onstart = () => av?.classList.add('speaking');
    u.onend = u.onerror = () => { av?.classList.remove('speaking'); onend && onend(); };
    speechSynthesis.speak(u);
  }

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
      history.pop(); status('⚠️ ' + e.message, true);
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
    speechSynthesis.cancel();
    rec = new R(); rec.lang = 'zh-CN'; rec.interimResults = true; rec.continuous = cfg.mode === 'turn';
    const box = $('#ai-input'), before = box.value ? box.value + ' ' : '';
    let finalText = '';
    rec.onresult = e => { let interim = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) finalText += t; else interim += t; } box.value = before + finalText + interim; };
    rec.onerror = e => status('Mic: ' + e.error + (e.error === 'not-allowed' ? ' — hãy cho phép micro trên trình duyệt.' : ''), true);
    rec.onend = () => { listening = false; $('#ai-avatar')?.classList.remove('listening'); $('#ai-mic').textContent = '🎙 Nói'; if (cfg.mode === 'live' && finalText.trim()) send(); else if (cfg.mode === 'turn') status('Đã ghi. Sửa nếu cần rồi bấm "Cho phép trả lời".'); };
    rec.start(); listening = true; $('#ai-avatar')?.classList.add('listening'); $('#ai-mic').textContent = '⏹ Dừng'; status(cfg.mode === 'live' ? 'Đang nghe… nói xong AI tự trả lời.' : 'Đang nghe… nói thoải mái, bấm ⏹ khi xong.');
  }

  function status(t, err) { const s = $('#ai-status'); if (s) { s.textContent = t; s.style.color = err ? 'var(--accent)' : ''; } }

  function page() {
    const S = H.state, p = PERSONAS[cfg.persona] || PERSONAS[0], ready = !!cfg.key || !!window.HANHOC_API_BASE;
    return `<div class="page-lead"><div><p class="eyebrow">AI GIAO TIẾP · HSK ${S.level}</p><h2>Nói chuyện thật với người bạn AI.</h2><p>AI dùng đúng cấp HSK ${S.level}, chủ đề bạn chọn và các từ bạn đã lưu.</p></div></div>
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
<button class="btn" id="ai-connect">Kiểm tra & lưu</button> <button class="btn secondary" id="ai-forget">Xóa khóa</button>
<p class="ai-note">Khóa chỉ lưu trong trình duyệt của máy này (localStorage), gửi thẳng tới nhà cung cấp, không lên GitHub/Sheet. Đừng nhập trên máy dùng chung; nên đặt giới hạn chi tiêu cho khóa.</p></details></article>
<article class="card"><div id="ai-log" class="ai-log ${cfg.hidePy ? 'hide-py' : ''} ${cfg.hideVi ? 'hide-vi' : ''}"><div class="ai-msg">Chọn nhân vật, chủ đề rồi bấm <b>▶ Bắt đầu</b>. AI sẽ chào bạn trước.</div></div>
<div class="ai-ctrl"><textarea id="ai-input" placeholder="Bấm 🎙 để nói tiếng Trung, hoặc gõ (Hán tự / pinyin / tiếng Việt)…"></textarea>
<button class="btn ai-big" id="ai-mic">🎙 Nói</button><button class="btn ai-big" id="ai-send">✅ Cho phép trả lời</button><button class="btn secondary" id="ai-start">▶ Bắt đầu / Cuộc mới</button><button class="btn secondary" id="ai-hint">💡 Gợi ý câu trả lời</button></div>
<p id="ai-status" class="ai-note">${ready ? 'Sẵn sàng.' : 'Chưa kết nối: mở "⚙️ Kết nối AI" bên trái, dán API key (Gemini có gói miễn phí).'}</p></article></div>`;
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
    $('#ai-forget').onclick = () => { cfg.key = ''; cfg.model = ''; saveCfg(); mount(v); };
    $('#ai-mic').onclick = listen;
    $('#ai-send').onclick = () => send();
    $('#ai-start').onclick = start;
    $('#ai-hint').onclick = () => { history.push({ role: 'user', content: '(Kiệt chưa biết trả lời. Hãy gợi ý 2 câu trả lời mẫu ngắn ở đúng HSK, đặt câu mẫu 1 vào ZH/PY/VI, câu mẫu 2 vào FIX. Đừng hỏi thêm.)' }); send(''); };
    $('#ai-input').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
    speechSynthesis.getVoices();
  }

  window.HanAI = {
    mount,
    say: b => speak(b.dataset.zh),
    keep: b => { const a = JSON.parse(localStorage.hanhocNotes || '[]'); a.push({ text: b.dataset.zh + ' — ' + b.dataset.vi, date: new Date().toISOString(), level: H.state.level, from: 'ai' }); localStorage.hanhocNotes = JSON.stringify(a); b.textContent = '✔'; },
  };
  if (H.page === 'ai') H.go('ai');
})();
