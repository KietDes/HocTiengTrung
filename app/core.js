/* Trợ lý tiếng Trung · lõi: lưu trữ, dữ liệu, giọng đọc, nhận giọng nói, ôn tập ngắt quãng, tiện ích giao diện.
   Mọi module khác dùng window.App. Thứ tự nạp: core.js → session.js → pages.js → talk.js. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const pad = n => String(n).padStart(2, '0');
  const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dayNum = (d = new Date()) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  const fmt = s => `${Math.floor(Math.max(0, s) / 60)}:${pad(Math.floor(Math.max(0, s) % 60))}`;

  /* ---------- Lưu trữ ---------- */
  const KEY = 'tlt2';
  const DEF = {
    v: 2, level: 1, theme: 'light', rate: 0.85, voice: '', words: {}, days: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 },
    hard: [], streak: { count: 0, last: '' }, history: [], active: null, grammar: {}, best: {},
    ai: { provider: 'groq', key: '', model: '' }, talk: { auto: true, slow: false },
  };
  let S;
  try { S = Object.assign(structuredClone(DEF), JSON.parse(localStorage[KEY] || '{}')); } catch { S = structuredClone(DEF); }
  // Mang sang từ bản cũ: cấp độ và khóa AI (nếu có).
  if (!localStorage[KEY]) {
    try { const old = JSON.parse(localStorage.hanhoc || '{}'); if (old.level) S.level = +old.level || 1; } catch { }
    try { const o = JSON.parse(localStorage.hanhocAI || '{}'); if (o.key) S.ai = { provider: o.provider || 'groq', key: o.key, model: o.model || '' }; } catch { }
  }
  let frozen = false; // sau khi xóa/nhập dữ liệu thì không ghi đè lại lúc tải lại trang
  const save = () => { if (frozen) return; try { localStorage[KEY] = JSON.stringify(S); } catch (e) { toast('Không lưu được tiến độ: bộ nhớ trình duyệt đầy.'); } };

  /* ---------- Dữ liệu ---------- */
  const D = { words: [], byId: {}, byLevel: {}, grammar: [], wordSet: new Set(), ready: null };
  D.ready = (async () => {
    const [w, g] = await Promise.all([
      fetch('../data/vocab.json?v=23').then(r => { if (!r.ok) throw Error('vocab ' + r.status); return r.json(); }),
      fetch('../data/grammar.json?v=37').then(r => r.json()).catch(() => []),
    ]);
    D.words = w; D.grammar = g;
    for (const x of w) { D.byId[x.id] = x; (D.byLevel[x.lv] ||= []).push(x); D.wordSet.add(x.h); }
  })();

  /* Lộ trình: mỗi cấp chia thành các ngày, mỗi ngày N từ mới, xếp theo chủ đề (dễ → khó). */
  const PER_DAY = { 1: 10, 2: 10, 3: 12, 4: 15, 5: 20 };
  const TOPIC_ORDER = ['Số & lượng', 'Gia đình', 'Thời gian', 'Ăn uống', 'Học tập', 'Công việc', 'Mua sắm', 'Nơi chốn', 'Đời sống', 'Du lịch',
    'Thời tiết', 'Sức khỏe', 'Thể thao', 'Cảm xúc', 'Truyền thông', 'Kinh doanh', 'Công nghệ', 'Thiên nhiên', 'Văn hóa', 'Xã hội', 'Khoa học', 'Từ chức năng'];
  // HSK 1 bắt đầu bằng những câu chào/đại từ dùng ngay được.
  const START = ['你好', '你', '我', '他', '她', '是', '不', '好', '谢谢', '再见', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十',
    '的', '吗', '呢', '什么', '谁', '哪', '这', '那', '很', '也', '叫', '名字', '人', '中国', '老师', '学生', '对不起', '没关系', '不客气', '请'];
  const plans = {};
  function plan(level) {
    if (plans[level]) return plans[level];
    const list = [...(D.byLevel[level] || [])];
    const first = level === 1 ? START.map(h => list.find(w => w.h === h)).filter(Boolean) : [];
    const rest = list.filter(w => !first.includes(w));
    rest.sort((a, b) => ((TOPIC_ORDER.indexOf(a.t) + 99) % 99) - ((TOPIC_ORDER.indexOf(b.t) + 99) % 99) || a.h.length - b.h.length || a.id - b.id);
    const order = [...first, ...rest], n = PER_DAY[level] || 10, days = [];
    for (let i = 0; i < order.length; i += n) days.push(order.slice(i, i + n));
    // Gộp ngày cuối nếu quá ít từ.
    if (days.length > 1 && days.at(-1).length < n / 2) days.at(-2).push(...days.pop());
    if (level === 1) ['Chào hỏi & đại từ', 'Số đếm 1–10', 'Câu hỏi & chỉ trỏ', 'Tên, người, lịch sự'].forEach((t, i) => days[i] && (days[i].theme = t));
    return (plans[level] = days);
  }
  const dayTheme = ws => { if (ws.theme) return ws.theme; const c = {}; ws.forEach(w => c[w.t] = (c[w.t] || 0) + 1); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || ''; };

  /* ---------- Ôn tập ngắt quãng (Leitner) ---------- */
  const GAP = [0, 1, 2, 4, 7, 15, 30, 60];
  const learned = () => Object.keys(S.words).map(Number).filter(id => D.byId[id]);
  const due = () => { const t = dayNum(); return learned().filter(id => S.words[id].due <= t).sort((a, b) => S.words[a].box - S.words[b].box); };
  function grade(id, ok) {
    const r = S.words[id] ||= { box: 0, due: dayNum(), ok: 0, bad: 0 };
    if (ok) { r.ok++; r.box = Math.min(GAP.length - 1, r.box + 1); }
    else { r.bad++; r.box = Math.max(0, Math.min(r.box, 1) - 1); if (!S.hard.includes(id)) S.hard.push(id); }
    r.due = dayNum() + GAP[r.box];
    if (ok && r.box >= 4) S.hard = S.hard.filter(x => x !== id);
    save();
  }
  const status = id => { const r = S.words[id]; return !r ? 'new' : r.box >= 4 ? 'known' : 'learning'; };

  /* ---------- Giọng đọc ---------- */
  let voices = [];
  const rankVoice = v => /xiaoxiao|xiaoyi|yunxi|yunjian|yunyang|xiaochen|xiaohan/i.test(v.name) ? 5 : /natural|online|neural/i.test(v.name) ? 4 : /google|premium|enhanced|增强/i.test(v.name) ? 3 : /huihui|yaoyao|kangkang/i.test(v.name) ? 1 : 2;
  function loadVoices() {
    voices = (speechSynthesis?.getVoices() || []).filter(v => /^(zh|cmn)/i.test(v.lang) && !/HK|TW|yue/i.test(v.lang + v.name));
    voices.sort((a, b) => rankVoice(b) - rankVoice(a));
  }
  if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  const voiceReady = new Promise(res => { let n = 0; const t = setInterval(() => { loadVoices(); if (voices.length || ++n > 20) { clearInterval(t); res(); } }, 100); });
  const currentVoice = () => S.voice === 'google' ? null : voices.find(v => v.voiceURI === S.voice) || voices[0] || null;
  let audioEl = null, speakToken = 0, audioStop = null;
  const GTTS = (q, tl = 'zh-CN') => `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${encodeURIComponent(q)}`;
  const googleOK = new Promise(res => {
    const a = new Audio(); a.preload = 'auto';
    a.oncanplaythrough = () => res(true); a.onerror = () => res(false); setTimeout(() => res(false), 4000);
    a.src = GTTS('好'); a.load();
  });
  function stopSpeak() { speakToken++; try { speechSynthesis.cancel(); } catch { } if (audioEl) { audioEl.pause(); audioEl = null; } audioStop?.(); document.body.classList.remove('speaking'); }
  function playGoogle(text, rate, token, tl) {
    return new Promise(res0 => {
      const res = v => { audioStop = null; res0(v); };
      audioStop = () => res(true);
      const parts = String(text).match(/[^，。！？；,.!?;]{1,180}[，。！？；,.!?;]?/g) || [text];
      const els = parts.map(q => { const a = new Audio(GTTS(q, tl)); a.preload = 'auto'; return a; });
      let i = 0;
      const next = () => {
        if (token !== speakToken || i >= parts.length) return res(true);
        audioEl = els[i++];
        audioEl.preservesPitch = true;
        audioEl.playbackRate = Math.max(0.5, Math.min(1.5, rate / 0.9));
        audioEl.onended = next;
        audioEl.onerror = () => res(false);
        audioEl.play().catch(() => res(false));
      };
      next();
    });
  }
  /** Đọc tiếng Trung. Trả về Promise khi đọc xong. rate mặc định theo cài đặt. */
  // Giọng tiếng Việt (cô giáo giảng bằng tiếng Việt khi học viên bí).
  const viVoice = () => {
    const vs = (speechSynthesis?.getVoices() || []).filter(v => /^vi/i.test(v.lang));
    const r = v => /natural|online|neural|hoaimy|namminh/i.test(v.name) ? 3 : /google|linh|premium|enhanced/i.test(v.name) ? 2 : 1;
    return vs.sort((a, b) => r(b) - r(a))[0] || null;
  };
  async function speakVi(text, rate, token, done) {
    const v = viVoice();
    if (!v || r0(v) && await googleOK) { if (await playGoogle(text, rate, token, 'vi')) return done(); if (!v) return done(); }
    await new Promise(res => {
      const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = Math.min(1.2, rate + 0.15);
      const guard = setTimeout(res, 3000 + text.length * 120);
      u.onend = u.onerror = () => { clearTimeout(guard); res(); };
      if (token === speakToken) speechSynthesis.speak(u); else res();
    });
    done();
  }
  const r0 = v => /microsoft an\b/i.test(v.name); // giọng Windows cũ, nghe máy móc
  async function speak(text, rate, lang) {
    text = String(text || '').trim(); if (!text) return;
    stopSpeak(); const token = speakToken;
    rate = rate || S.rate || 0.85;
    document.body.classList.add('speaking');
    const done = () => { if (token === speakToken) document.body.classList.remove('speaking'); };
    await voiceReady;
    if (lang === 'vi') return speakVi(text, rate, token, done);
    const v = currentVoice();
    // Giọng Google online rõ hơn hẳn giọng Windows cũ (Huihui/Kangkang): tự dùng khi người dùng chưa chọn giọng.
    const autoGoogle = !S.voice && (!v || rankVoice(v) <= 1) && await googleOK;
    if (!('speechSynthesis' in window) || S.voice === 'google' || autoGoogle || !v) {
      if (await playGoogle(text, rate, token) || token !== speakToken) return done();
      if (!v) { toast('🔇 Không phát được âm thanh. Kiểm tra Internet, hoặc cài giọng Trung: Windows Settings → Time & language → Speech → Add voices → Chinese (Simplified).', 7000); return done(); }
    }
    await new Promise(res => {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = v; u.lang = v.lang; u.rate = rate; u.pitch = 1;
      let started = false;
      const guard = setTimeout(res, 2500 + text.length * 450 / rate); // một số trình duyệt không gọi onend
      u.onstart = () => started = true;
      u.onend = () => { clearTimeout(guard); res(); };
      u.onerror = async e => { clearTimeout(guard); if (!started && !['interrupted', 'canceled'].includes(e.error)) await playGoogle(text, rate, token); res(); };
      setTimeout(() => { if (token === speakToken) speechSynthesis.speak(u); else res(); }, 50);
    });
    done();
  }

  // iPhone chỉ cho phát tiếng sau lần chạm đầu tiên: mở khóa sẵn.
  document.addEventListener('pointerdown', function unlock() {
    document.removeEventListener('pointerdown', unlock, true);
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { }
  }, true);

  /* ---------- Nhận giọng nói ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  function stopListen() { try { rec?.abort(); } catch { } rec = null; document.body.classList.remove('listening'); }
  /** Chốt câu đang nghe ngay (giữ phần đã nói). */
  function finishListen() { try { rec?.stop(); } catch { } }
  /** Nghe một câu tiếng Trung. Trả về {text} hoặc {error}. onPartial(text) cho kết quả tạm.
      Nghe liên tục, chỉ chốt khi im lặng QUIET ms (không cắt ngang khi người học ngập ngừng giữa câu). */
  const QUIET = 2600;
  function listen(onPartial, lang) {
    return new Promise(res => {
      if (!SR) return res({ error: 'unsupported' });
      stopSpeak(); stopListen();
      const r = rec = new SR();
      r.lang = lang || 'zh-CN'; r.interimResults = true; r.maxAlternatives = 3; r.continuous = true;
      let finalText = '', best = '', settled = false, quiet = null, idle = null, lastInterim = '';
      const end = v => { if (settled) return; settled = true; clearTimeout(quiet); clearTimeout(idle); document.body.classList.remove('listening'); if (rec === r) rec = null; res(v); };
      idle = setTimeout(() => { if (!lastInterim && rec === r) try { r.stop(); } catch { } }, 10000);
      r.onresult = e => {
        clearTimeout(quiet); quiet = setTimeout(() => { if (rec === r) try { r.stop(); } catch { } }, QUIET);
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const x = e.results[i];
          if (x.isFinal) { const prev = finalText; finalText += x[0].transcript; best = [...x].map(a => prev + a.transcript); } else interim += x[0].transcript;
        }
        lastInterim = finalText + interim; onPartial?.(lastInterim);
      };
      r.onerror = e => end({ error: e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'blocked' : e.error === 'no-speech' ? 'silent' : e.error });
      r.onend = () => end(finalText ? { text: finalText, alts: best } : lastInterim ? { text: lastInterim, alts: [lastInterim] } : { error: 'silent' });
      try { r.start(); document.body.classList.add('listening'); } catch (e) { end({ error: 'busy' }); }
    });
  }
  const micHelp = err => ({
    unsupported: 'Trình duyệt này không nhận giọng nói. Hãy mở web bằng Chrome hoặc Edge trên máy tính/Android.',
    blocked: 'Micro đang bị chặn. Bấm biểu tượng 🔒 cạnh thanh địa chỉ → Micro → Cho phép, rồi tải lại trang. (Khung xem trước trong app Claude không cho dùng micro: hãy mở bằng Chrome/Edge.)',
    silent: 'Chưa nghe thấy gì. Nói to, rõ hơn và gần micro.',
    network: 'Nhận giọng nói cần Internet. Kiểm tra mạng rồi thử lại.',
  }[err] || 'Micro lỗi (' + err + '). Thử lại.');

  /* So sánh câu nói với câu mẫu (theo chữ Hán). */
  const DIG = '零一二三四五六七八九';
  function num2zh(n) {
    n = +n; if (!Number.isFinite(n) || n > 99999) return String(n);
    if (n < 10) return DIG[n];
    const units = [['万', 10000], ['千', 1000], ['百', 100], ['十', 10]];
    let s = '', zero = false;
    for (const [u, v] of units) {
      const d = Math.floor(n / v) % 10;
      if (d) { if (zero) s += '零'; s += (d === 1 && u === '十' && !s ? '' : DIG[d]) + u; zero = false; }
      else if (s) zero = true;
    }
    const last = n % 10; if (last) s += (zero ? '零' : '') + DIG[last];
    return s;
  }
  const hanOnly = s => String(s || '').replace(/\d+/g, m => num2zh(m)).replace(/[^\u4e00-\u9fff]/g, '');
  function compare(target, said) {
    const a = [...hanOnly(target)], b = [...hanOnly(said)];
    const L = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const hit = new Array(a.length).fill(false);
    for (let i = 0, j = 0; i < a.length && j < b.length;) { if (a[i] === b[j]) { hit[i] = true; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
    const score = a.length ? Math.round(100 * L[0][0] / Math.max(a.length, b.length * 0.8)) : 0;
    return { score: Math.min(100, score), html: a.map((c, i) => `<span class="${hit[i] ? 'hit' : 'miss'}">${c}</span>`).join('') };
  }

  /* ---------- Pinyin ---------- */
  const TONED = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' };
  const BASE = {}; for (const [b, t] of Object.entries(TONED)) [...t].forEach((c, i) => BASE[c] = [b, i + 1]);
  const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/ü/g, 'v').toLowerCase().replace(/[\s'’·\-]/g, '');
  /** Tạo phương án nhiễu: đổi thanh điệu của một hoặc nhiều âm tiết. */
  function toneVariants(p, n = 3) {
    const marks = [...p].map((c, i) => BASE[c] ? i : -1).filter(i => i >= 0);
    const out = new Set([p]);
    for (let tries = 0; out.size < n + 1 && tries < 40; tries++) {
      const chars = [...p];
      const idx = marks.length ? marks.filter(() => Math.random() < 0.6) : [];
      if (!idx.length && marks.length) idx.push(pick(marks));
      for (const i of idx) { const [b, t] = BASE[chars[i]]; let nt; do nt = 1 + Math.floor(Math.random() * 4); while (nt === t); chars[i] = TONED[b][nt - 1]; }
      out.add(chars.join(''));
    }
    return shuffle([...out]);
  }

  /* ---------- Âm báo & giao diện ---------- */
  let actx;
  function beep(ok) {
    try {
      actx ||= new (window.AudioContext || window.webkitAudioContext)();
      const notes = ok ? [660, 880] : [220, 180];
      notes.forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain(); o.type = ok ? 'sine' : 'square'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, actx.currentTime + i * 0.1); g.gain.exponentialRampToValueAtTime(ok ? 0.18 : 0.08, actx.currentTime + i * 0.1 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + i * 0.1 + 0.18);
        o.connect(g).connect(actx.destination); o.start(actx.currentTime + i * 0.1); o.stop(actx.currentTime + i * 0.1 + 0.2);
      });
    } catch { }
  }
  function toast(msg, ms = 4500) {
    let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms);
  }
  function modal(html, cls = '') {
    closeModal();
    const m = document.createElement('div'); m.id = 'modal'; m.className = 'modal ' + cls;
    m.innerHTML = `<div class="modal-box" role="dialog" aria-modal="true"><button class="x" aria-label="Đóng" data-close>×</button>${html}</div>`;
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); });
    document.body.appendChild(m); return m.querySelector('.modal-box');
  }
  function closeModal() { $('#modal')?.remove(); }
  addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  /** Câu hỏi trắc nghiệm dùng chung. opts: {prompt, choices:[{label, ok}], onDone(ok)} */
  // say: câu/từ đọc ngay khi trả lời xong (đọc XONG mới sang câu sau, để tiếng không bị lệch sang câu kế tiếp).
  function mcq(box, { prompt, choices, onDone, big = false, audio, say }) {
    box.innerHTML = `<div class="q-prompt">${prompt}</div><div class="choices ${big ? 'big' : ''}">${choices.map((c, i) => `<button class="choice" data-i="${i}">${c.label}</button>`).join('')}</div><div class="q-fb" aria-live="polite"></div>`;
    stopSpeak();
    if (audio) speak(audio);
    let done = false;
    box.querySelectorAll('.choice').forEach(b => b.onclick = async () => {
      if (done) return; done = true;
      const c = choices[+b.dataset.i]; beep(c.ok);
      b.classList.add(c.ok ? 'right' : 'wrong');
      if (!c.ok) box.querySelectorAll('.choice').forEach((x, i) => choices[i].ok && x.classList.add('right'));
      const min = sleep(c.ok ? 650 : 1500);
      if (say) { await sleep(150); await Promise.race([speak(say), sleep(3000 + String(say).length * 400)]); }
      await min;
      onDone(c.ok);
    });
    const keys = e => { if (e.target.closest?.('input,textarea,select')) return; const n = +e.key; if (n >= 1 && n <= choices.length && document.body.contains(box)) box.querySelectorAll('.choice')[n - 1]?.click(); else if (!document.body.contains(box)) removeEventListener('keydown', keys); };
    addEventListener('keydown', keys);
  }

  /** Tách câu thành cụm từ theo bộ từ vựng (khớp dài nhất). Dùng cho bài xếp câu. */
  const EXTRA = new Set(['越南', '北京', '上海', '成都', '河内', '广州', '中国人', '越南人', '一下儿', '这家', '那家', '一个', '两个', '三个', '一本', '一杯', '一点', '不是', '不能', '不会', '没有', '多少钱', '作业', '宁可', '除非', '何况', '以免', '至于', '而是', '就是']);
  function segment(sentence) {
    const s = String(sentence).replace(/\s+/g, ''); const out = [];
    for (let i = 0; i < s.length;) {
      if (/[，。！？、；：,.!?]/.test(s[i])) { if (out.length) out[out.length - 1] += s[i]; i++; continue; }
      let len = Math.min(4, s.length - i);
      while (len > 1 && !D.wordSet.has(s.slice(i, i + len)) && !EXTRA.has(s.slice(i, i + len))) len--;
      out.push(s.slice(i, i + len)); i += len;
    }
    while (out.length > 8) { let k = 0, m = 99; for (let i = 0; i < out.length - 1; i++) { const l = out[i].length + out[i + 1].length; if (l < m) { m = l; k = i; } } out.splice(k, 2, out[k] + out[k + 1]); }
    return out;
  }

  /* Chuỗi ngày học. Một ngày được tính khi hoàn thành buổi học 50 phút. */
  function markStreak() {
    const today = dateKey(), y = new Date(); y.setDate(y.getDate() - 1);
    if (S.streak.last === today) return;
    S.streak.count = S.streak.last === dateKey(y) ? S.streak.count + 1 : 1;
    S.streak.last = today; save();
  }
  function streakAlive() { const y = new Date(); y.setDate(y.getDate() - 1); return S.streak.last === dateKey() || S.streak.last === dateKey(y) ? S.streak.count : 0; }

  /* Định tuyến trang. Mỗi trang đăng ký App.pages[name] = {title, render(view)}. */
  const pages = {};
  let current = '';
  async function go(name) {
    if (App.session?.running && name !== 'today' && !confirm('Bạn đang trong buổi học. Rời đi sẽ tạm dừng đồng hồ. Vẫn rời?')) { location.hash = '#today'; return; }
    stopSpeak(); stopListen(); closeModal();
    App.session?.pause?.();
    name = pages[name] ? name : 'today'; current = name;
    $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.page === name));
    // Điện thoại: mục phụ (Phát âm, Trò chơi, Tiến độ) nằm sau nút "Thêm".
    $('.side')?.classList.toggle('more', false); $('#nav-more')?.setAttribute('aria-expanded', 'false');
    $('#nav-more')?.classList.toggle('active', !!$(`#nav a.x[data-page="${name}"]`));
    const view = $('#view'); view.innerHTML = '<p class="muted pad">Đang tải…</p>';
    await D.ready.catch(e => { view.innerHTML = `<div class="card pad"><h2>Không tải được dữ liệu</h2><p>${esc(e.message)}. Hãy mở trang qua web (GitHub Pages) hoặc chạy <code>python -m http.server</code> trong thư mục dự án.</p></div>`; throw e; });
    document.title = (pages[name].title || '') + ' · Trợ lý tiếng Trung';
    view.innerHTML = ''; view.scrollTop = 0; scrollTo(0, 0);
    pages[name].render(view);
  }
  addEventListener('hashchange', () => go(location.hash.slice(1)));

  function applyTheme() { document.body.dataset.theme = S.theme; $('#theme') && ($('#theme').textContent = S.theme === 'dark' ? '☀️' : '🌙'); }

  const App = window.App = {
    $, $$, esc, shuffle, pick, sleep, fmt, dateKey, dayNum, S, D, save, plan, dayTheme, PER_DAY, learned, due, grade, status,
    speak, stopSpeak, listen, stopListen, finishListen, micHelp, hasMic: !!SR, compare, hanOnly, plain, toneVariants, beep, toast, modal, closeModal, mcq,
    segment, markStreak, streakAlive, pages, go, replaceAll(data) { frozen = true; if (data) localStorage[KEY] = JSON.stringify(data); else localStorage.removeItem(KEY); location.reload(); }, applyTheme, voices: () => voices, voiceReady, currentVoice, get page() { return current; },
  };

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme();
    $('#theme').onclick = () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; save(); applyTheme(); };
    $('#settings').onclick = () => App.openSettings?.();
    $('#nav-more')?.addEventListener('click', e => { const on = $('.side').classList.toggle('more'); e.currentTarget.setAttribute('aria-expanded', on); });
    document.addEventListener('click', e => { if (!e.target.closest('.side')) $('.side')?.classList.toggle('more', false); });
    const upd = () => { $('#streak').textContent = streakAlive(); };
    upd(); setInterval(upd, 60000);
    // Trình duyệt chặn âm thanh đến lần chạm đầu tiên; mở khóa sớm.
    addEventListener('pointerdown', () => { try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch { } }, { once: true });
    go(location.hash.slice(1) || 'today');
  });
})();
