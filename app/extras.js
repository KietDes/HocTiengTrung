/* Hán Học · lớp tiện ích dùng chung (nạp sau features.js):
   1) Âm thanh đọc tiếng Trung đáng tin cậy  2) Âm báo đúng/sai  3) Tra từ có xếp hạng
   4) Lộ trình giáo viên có hành động từng bước  5) Trang phát âm dùng chữ Hán mẫu */
(() => {
  const H = window.HanHoc; if (!H) return;
  const S = H.state, W = H.words, $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const keep = () => localStorage.hanhoc = JSON.stringify(S);

  /* ---------- 1. ĐỌC TIẾNG TRUNG ----------
     Lỗi cũ: Chrome trả getVoices() rỗng lúc đầu; đặt lang=zh-CN mà không chọn voice thì máy đọc bằng giọng
     tiếng Anh (im lặng với chữ Hán). Giờ: chờ danh sách giọng, chọn giọng Trung; nếu máy không có giọng Trung
     thì phát file âm thanh từ Google Translate; vẫn lỗi thì báo cách cài giọng. */
  let zhVoices = [];
  const loadVoices = () => { zhVoices = speechSynthesis.getVoices().filter(v => /^(zh|cmn)/i.test(v.lang) && !/HK|TW|yue/i.test(v.lang)); zhVoices.sort((a, b) => (/online|natural|google/i.test(b.name) ? 1 : 0) - (/online|natural|google/i.test(a.name) ? 1 : 0)); };
  if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  let audioEl = null;
  function toast(msg) { let t = $('#hh-toast'); if (!t) { t = document.createElement('div'); t.id = 'hh-toast'; document.body.appendChild(t); } t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 6000); }
  function playUrl(text, rate, onend) {
    const parts = String(text).match(/[^。！？!?，,；;]{1,90}[。！？!?，,；;]?/g) || [text];
    let i = 0;
    const next = () => {
      if (i >= parts.length) { onend && onend(); return; }
      audioEl = new Audio('https://translate.google.com/translate_tts?ie=UTF-8&tl=zh-CN&client=tw-ob&q=' + encodeURIComponent(parts[i++]));
      audioEl.playbackRate = Math.max(0.5, Math.min(2, rate || 1));
      audioEl.onended = next;
      audioEl.onerror = () => { toast('🔇 Máy chưa có giọng tiếng Trung. Cài: Windows Settings → Time & language → Speech → Add voices → Chinese (Simplified). Hoặc dùng Chrome/Edge.'); onend && onend(); };
      audioEl.play().catch(audioEl.onerror);
    };
    next();
  }
  function speak(text, rate = 1, opt = {}) {
    text = String(text || '').trim(); if (!text) return opt.onend && opt.onend();
    try { speechSynthesis.cancel(); } catch (e) { }
    if (audioEl) { audioEl.pause(); audioEl = null; }
    if (!('speechSynthesis' in window)) return playUrl(text, rate, opt.onend);
    if (!zhVoices.length) loadVoices();
    if (!zhVoices.length) return playUrl(text, rate, opt.onend);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN'; u.voice = zhVoices[(opt.voice || 0) % zhVoices.length]; u.rate = +rate || 1; u.pitch = opt.pitch || 1;
    let started = false;
    u.onstart = () => { started = true; $('#ai-avatar')?.classList.add('speaking'); };
    u.onend = () => { $('#ai-avatar')?.classList.remove('speaking'); opt.onend && opt.onend(); };
    u.onerror = e => { $('#ai-avatar')?.classList.remove('speaking'); if (!started && e.error !== 'interrupted' && e.error !== 'canceled') playUrl(text, rate, opt.onend); };
    setTimeout(() => speechSynthesis.speak(u), 60); // Chrome nuốt câu nếu speak ngay sau cancel
  }
  H.speak = speak; window.speak = speak;

  /* ---------- 2. ÂM BÁO ĐÚNG / SAI (tạo bằng Web Audio, không tải file) ---------- */
  let ctx;
  function ding(ok) {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      const notes = ok ? [523, 659, 784, 1047] : [220, 175];
      notes.forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * (ok ? 0.09 : 0.16);
        o.type = ok ? 'triangle' : 'sawtooth'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(ok ? 0.25 : 0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + (ok ? 0.25 : 0.3));
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.35);
      });
    } catch (e) { }
    if (ok) confetti();
  }
  function confetti() { const c = document.createElement('div'); c.className = 'hh-burst'; c.textContent = ['🎉', '👏', '⭐', '💯', '🔥'][Math.floor(Math.random() * 5)]; document.body.appendChild(c); setTimeout(() => c.remove(), 900); }
  window.ding = ding;
  // Mọi ô kết quả (.feedback, #result, #rfeedback…) đổi chữ → tự phát âm báo, khỏi sửa từng bài tập.
  const OK = /^\s*(Đúng|Chính xác|Tốt lắm|Tốt!|很好|✓|✅)/, BAD = /(Đáp án|Gợi ý|Thử lại|Sai|Chưa đúng)/;
  new MutationObserver(ms => {
    for (const m of ms) {
      const el = m.target.nodeType === 3 ? m.target.parentElement : m.target;
      if (!el || !el.matches?.('.feedback,#result,#rfeedback,#gamefeedback,#readresult,[id^="gramresult"]')) continue;
      const t = el.textContent; if (!t || t === el._last) continue; el._last = t;
      if (OK.test(t)) ding(true); else if (BAD.test(t)) ding(false);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true });

  /* ---------- 3. TRA TỪ: tìm trên mọi cấp, bỏ dấu pinyin, xếp hạng khớp ---------- */
  const plain = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/ü/g, 'v').toLowerCase().replace(/[\s'·-]/g, '');
  function rank(w, q, qp) {
    if (w.han === q) return 0;
    const py = plain(w.pin), senses = w.vi.toLowerCase().split(/[·;,]/).map(x => x.trim());
    if (py === qp) return 1;
    if (senses.includes(q.toLowerCase())) return 2;
    if (w.han.startsWith(q)) return 3;
    if (senses.some(x => plain(x) === qp)) return 4;
    if (w.han.includes(q)) return 5;
    if (qp.length > 1 && py.startsWith(qp)) return 6;
    if (w.vi.toLowerCase().includes(q.toLowerCase())) return 7;
    if (qp.length > 2 && plain(w.vi).includes(qp)) return 8;
    return 99;
  }
  function search(q) {
    const box = $('#lookup-results'); if (!box) return;
    q = String(q || '').trim();
    if (!q) { box.innerHTML = '<p class="muted">Gõ Hán tự (书), pinyin có/không dấu (shu, shū) hoặc nghĩa Việt (sách).</p>'; return; }
    const qp = plain(q), hits = [];
    for (const w of W) { if (!w.han || !w.vi) continue; const r = rank(w, q, qp); if (r < 99) hits.push([r + (+w.hsk === +S.level ? 0 : 0.5) + w.hsk / 100, w]); }
    hits.sort((a, b) => a[0] - b[0]);
    box.innerHTML = hits.length ? hits.slice(0, 20).map(([, w]) => `<article class="lookup-result"><div><b class="hanline">${esc(w.han)}</b> <span class="pinyin">${esc(w.pin)}</span><p>${esc(w.vi)}</p>${w.example ? `<small class="muted">${esc(w.example)}</small><br>` : ''}<small>${esc(w.topic)} · HSK ${w.hsk}</small></div><div><button class="icon" onclick="speak('${esc(w.han)}')">🔊</button><button class="icon" onclick="toggleSave('${esc(w.han)}');HanExtras.search(document.querySelector('#lookup-input').value)">${S.saved.includes(w.han) ? '♥' : '♡'}</button></div></article>`).join('') + `<p class="muted">${hits.length} kết quả trên mọi cấp HSK.</p>` : '<p>Không tìm thấy. Thử Hán tự, pinyin không dấu hoặc nghĩa ngắn hơn.</p>';
  }

  /* ---------- 4. LỘ TRÌNH GIÁO VIÊN CÓ HÀNH ĐỘNG ---------- */
  // Mỗi loại bước → nơi học + việc tự động làm khi tới đó.
  const ACT = {
    'Khởi động': { page: 'review', run: () => window.launchReview?.(), tip: 'Ôn nhanh 1 từ qua 4 kỹ năng.' },
    'Ôn nhanh': { page: 'review', run: () => window.launchReview?.(), tip: 'Ôn nhanh 1 từ qua 4 kỹ năng.' },
    'Ôn lại': { page: 'games', run: () => window.game?.(4), tip: 'Chơi "Ôn từ lỗi" để gặp lại từ hay sai.' },
    'Tự kiểm tra': { page: 'games', run: () => window.game?.(0), tip: 'Thẻ nhớ: nhìn chữ, nói nghĩa.' },
    'Từ mới': { page: 'games', run: () => window.game?.(0), tip: 'Thẻ nhớ với từ đúng cấp; bấm ♡ để lưu từ khó.' },
    'Từ vựng': { page: 'games', run: () => window.game?.(0), tip: 'Thẻ nhớ với từ đúng cấp; bấm ♡ để lưu từ khó.' },
    'Từ và sơ đồ': { page: 'vocab', run: () => document.querySelector('#mindmap')?.scrollIntoView({ behavior: 'smooth' }), tip: 'Vẽ sơ đồ từ cùng chữ rồi lưu 3 từ mới.' },
    'Nghe': { page: 'listen', run: () => { const b = document.querySelector('#dialoglist button'); b?.click(); }, tip: 'Nghe 2 lần: lần 1 lấy ý, lần 2 nói đuổi.' },
    'Nói': { page: 'ai', run: () => { }, tip: 'Bấm ▶ Bắt đầu và trò chuyện với AI (hoặc trang Nói nếu chưa có khóa).' },
    'Nói một câu': { page: 'speak', run: () => document.querySelector('#speak-open')?.click(), tip: 'Nghe câu hỏi rồi trả lời bằng 1 câu.' },
    'Đọc': { page: 'read', run: () => { }, tip: 'Đọc, nghe lại rồi dịch câu đầu.' },
    'Viết': { page: 'write', run: () => { }, tip: 'Viết chữ trên khung vẽ, rồi đặt 1 câu.' },
    'Nhìn lại': { page: 'review', run: () => window.launchReview?.(), tip: 'Lượt ôn cuối: tự chấm 4/4.' },
  };
  function buildPlan(minutes) {
    const E = H.ext, n = E.day(), m = E.methods[n - 1];
    const sets = minutes <= 10 ? [[2, 'Ôn nhanh'], [3, 'Từ mới'], [3, 'Nói một câu'], [2, 'Tự kiểm tra']] : minutes <= 20 ? [[3, 'Khởi động'], [5, 'Từ vựng'], [4, 'Nghe'], [5, 'Nói'], [3, 'Ôn lại']] : minutes <= 30 ? [[4, 'Khởi động'], [6, 'Từ và sơ đồ'], [5, 'Nghe'], [6, 'Nói'], [5, 'Đọc'], [4, 'Viết']] : E.planLong(minutes);
    S.plan = { minutes, day: n, method: m, steps: sets.map(([min, t]) => ({ min, t, done: false })), cur: 0, created: Date.now() };
    keep(); drawPlan();
  }
  function drawPlan() {
    const box = $('#coach-plan'), P = S.plan; if (!box || !P) return;
    const done = P.steps.filter(s => s.done).length;
    box.innerHTML = `<article class="card plan-card"><div class="row space"><div><small>LỘ TRÌNH ${P.minutes} PHÚT · NGÀY ${P.day}/30 · ${done}/${P.steps.length} BƯỚC</small><h2>${esc(P.method[0])}</h2><p class="muted">${esc(P.method[1])}</p></div><button class="btn secondary" onclick="HanExtras.clearPlan()">Xóa lộ trình</button></div>
<div class="plan-progress"><i style="width:${done / P.steps.length * 100}%"></i></div>
${P.steps.map((s, i) => { const a = ACT[s.t] || ACT['Từ vựng']; return `<div class="plan-step ${s.done ? 'done' : ''} ${i === P.cur && !s.done ? 'now' : ''}"><span>${s.done ? '✓' : i + 1}</span><div><small>${s.min} PHÚT · ${esc(s.t)}</small><p>${esc(a.tip)}</p></div><div class="row">${s.done ? '' : `<button class="btn" onclick="HanExtras.doStep(${i})">▶ Làm bước này</button>`}<button class="btn secondary" onclick="HanExtras.markStep(${i})">${s.done ? '↺' : '✓ Xong'}</button></div></div>`; }).join('')}
${done === P.steps.length ? '<p class="feedback">Đúng hạn rồi! Hoàn thành lộ trình hôm nay 🎉</p>' : ''}</article>`;
  }
  function doStep(i) {
    const P = S.plan, s = P.steps[i], a = ACT[s.t] || ACT['Từ vựng'];
    P.cur = i; keep(); window.startTimer?.(s.min);
    H.go(a.page); setTimeout(a.run, 250); banner();
  }
  function markStep(i) {
    const P = S.plan; P.steps[i].done = !P.steps[i].done;
    if (P.steps[i].done) { ding(true); P.cur = P.steps.findIndex(s => !s.done); }
    keep(); if (H.page === 'coach') drawPlan(); else banner();
  }
  // Thanh nhỏ ở đầu trang khi đang làm một bước lộ trình
  function banner() {
    document.querySelector('#plan-banner')?.remove();
    const P = S.plan; if (!P || H.page === 'coach' || P.cur < 0 || !P.steps[P.cur] || P.steps[P.cur].done) return;
    const s = P.steps[P.cur], v = $('#view'); if (!v) return;
    v.insertAdjacentHTML('afterbegin', `<div id="plan-banner" class="plan-banner"><span>🎯 Bước ${P.cur + 1}/${P.steps.length} · <b>${esc(s.t)}</b> · ${esc((ACT[s.t] || {}).tip || '')}</span><span><button class="btn" onclick="HanExtras.markStep(${P.cur});HanExtras.next()">✓ Xong, bước tiếp</button> <button class="btn secondary" onclick="go('coach')">Lộ trình</button></span></div>`);
  }
  function next() { const P = S.plan; if (P && P.cur >= 0) doStep(P.cur); else H.go('coach'); }

  /* ---------- 5. PHÁT ÂM: đọc bằng chữ Hán đại diện thay vì chữ cái Latin ---------- */
  const INIT = { b: '波', p: '坡', m: '摸', f: '佛', d: '得', t: '特', n: '讷', l: '勒', g: '哥', k: '科', h: '喝', j: '基', q: '欺', x: '希', zh: '知', ch: '吃', sh: '诗', r: '日', z: '资', c: '雌', s: '思' };
  const FIN = { a: '啊', o: '喔', e: '鹅', i: '衣', u: '乌', 'ü': '迂', ai: '爱', ei: '诶', ao: '熬', ou: '欧', an: '安', en: '恩', ang: '昂', eng: '灯', ong: '轰', iao: '腰', ian: '烟', iang: '央', iong: '雍', 'üan': '冤' };
  const TONES = [['mā', '妈', 'thanh 1 · cao, ngang', 'mẹ'], ['má', '麻', 'thanh 2 · đi lên', 'cây gai'], ['mǎ', '马', 'thanh 3 · xuống rồi lên', 'ngựa'], ['mà', '骂', 'thanh 4 · đi xuống mạnh', 'mắng'], ['ma', '吗', 'thanh nhẹ', 'trợ từ hỏi']];
  function soundsPage() {
    const chip = (k, c) => `<button class="chip sound-chip" onclick="speak('${c}',0.8)"><b>${esc(k)}</b><small>${c}</small></button>`;
    return `<div class="page-lead"><div><p class="eyebrow">PHÁT ÂM</p><h2>Thanh mẫu · vận mẫu · thanh điệu</h2><p>Bấm để nghe; mỗi âm đọc qua một chữ Hán mẫu.</p></div></div>
<article class="card"><h3>Bốn thanh điệu</h3><div class="tone-grid">${TONES.map(x => `<button class="card tone" onclick="speak('${x[1]}',0.7)"><b>${x[0]}</b><span>${x[1]} · ${x[3]}</span><small>${x[2]}</small></button>`).join('')}</div></article>
<article class="card"><h3>Thanh mẫu 声母 (21)</h3><div class="topic-list">${Object.entries(INIT).map(([k, c]) => chip(k, c)).join('')}</div></article>
<article class="card"><h3>Vận mẫu 韵母</h3><div class="topic-list">${Object.entries(FIN).map(([k, c]) => chip(k, c)).join('')}</div></article>
<article class="card"><h3>Luyện nghe thanh điệu</h3><p>Nghe rồi chọn thanh đúng.</p><button class="btn" onclick="HanExtras.toneQuiz()">▶ Câu hỏi mới</button><div id="tone-quiz"></div></article>`;
  }
  function toneQuiz() {
    const x = TONES[Math.floor(Math.random() * 4)]; speak(x[1], 0.7);
    $('#tone-quiz').innerHTML = `<div class="row">${TONES.slice(0, 4).map(t => `<button class="btn secondary" onclick="document.querySelector('#tone-fb').textContent='${t[0] === x[0] ? 'Đúng! ' + x[0] + ' · ' + x[1] : 'Đáp án: ' + x[0] + ' (' + x[2] + ')'}'">${t[0]}</button>`).join('')}<button class="icon" onclick="speak('${x[1]}',0.7)">🔊</button></div><p id="tone-fb" class="feedback"></p>`;
  }

  /* ---------- Gắn vào vòng render ---------- */
  const afterRender = () => {
    if (H.page === 'sounds') $('#view').innerHTML = soundsPage();
    if (H.page === 'coach') { const b = $('#build-plan'); if (b) b.onclick = () => buildPlan(+document.querySelector('[data-minutes].selected')?.dataset.minutes || 30); drawPlan(); }
    banner();
  };
  H.afterRender = afterRender;
  // Chấm đáp án khoan dung: nghĩa nào trong các nghĩa cũng đúng; pinyin có/không dấu đều được.
  function match(a, w, mode) {
    const x = plain(a); if (!x) return false;
    if (a.trim() === w.han || x === plain(w.pin)) return true;
    if (mode !== 'meaning') return false;
    return w.vi.split(/[·;,，]/).map(s => plain(s.replace(/\([^)]*\)/g, ''))).some(s => s && (s === x || (x.length > 2 && s.includes(x) && x.length >= s.length * 0.6)));
  }
  window.HanExtras = { match, speak, ding, search, buildPlan, doStep, markStep, next, toneQuiz, clearPlan: () => { delete S.plan; keep(); drawPlan(); const b = $('#coach-plan'); if (b) b.innerHTML = ''; } };
  H.render();
})();
