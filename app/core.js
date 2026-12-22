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

  /* ---------- Lưu trữ (kho cục bộ, kiểu offline-first) ----------
     - Một tài liệu JSON 'tlt2' có số phiên bản lược đồ S.v; mở bản cũ thì tự nâng cấp qua MIGRATE.
     - Mỗi lần ghi đóng dấu S.at; bản trước được giữ ở 'tlt2.bak' (tối đa 1 lần/phút). Bản chính hỏng → tự phục hồi từ bản sao.
     - Ảnh chụp mỗi ngày vào IndexedDB 'tlt-backup' (giữ 14 ngày gần nhất) → ⚙️ Cài đặt → Khôi phục.
     - Xin "lưu trữ bền" để trình duyệt không tự dọn dữ liệu (Safari xóa dữ liệu web không dùng sau 7 ngày nếu không được cấp).
     - Hai tab cùng mở, hoặc hai máy đồng bộ: hợp nhất theo từng bản ghi (mergeState), không ghi đè mất tiến độ. */
  const KEY = 'tlt2', BAK = 'tlt2.bak', SCHEMA = 3;
  const DEF = {
    v: SCHEMA, at: 0, level: 1, theme: 'light', rate: 0.85, voice: '', words: {}, days: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 },
    hard: [], streak: { best: 0 }, history: [], active: null, grammar: {}, gram: {}, best: {}, daily: {},
    ai: { provider: 'groq', key: '', model: '' }, talk: { auto: true, slow: false },
  };
  const parse = str => { try { const d = JSON.parse(str || 'null'); return d && typeof d === 'object' && !Array.isArray(d) ? d : null; } catch { return null; } };
  let S, restored = false;
  {
    let raw = parse(localStorage[KEY]);
    if (!raw && localStorage[KEY]) { raw = parse(localStorage[BAK]); restored = !!raw; }
    S = Object.assign(structuredClone(DEF), raw || {});
    if (raw && !raw.v) S.v = 2;
  }
  // Mang sang từ bản cũ: cấp độ và khóa AI (nếu có).
  if (!localStorage[KEY]) {
    try { const old = JSON.parse(localStorage.hanhoc || '{}'); if (old.level) S.level = +old.level || 1; } catch { }
    try { const o = JSON.parse(localStorage.hanhocAI || '{}'); if (o.key) S.ai = { provider: o.provider || 'groq', key: o.key, model: o.model || '' }; } catch { }
  }
  let frozen = false, lastBak = 0; // frozen: sau khi xóa/nhập dữ liệu thì không ghi đè lại lúc tải lại trang
  function save() {
    if (frozen) return;
    S.at = Date.now();
    try {
      if (Date.now() - lastBak > 60e3 && localStorage[KEY]) { localStorage[BAK] = localStorage[KEY]; lastBak = Date.now(); }
      localStorage[KEY] = JSON.stringify(S);
    } catch (e) { toast('Không lưu được tiến độ: bộ nhớ trình duyệt đầy. Vào ⚙️ Cài đặt → Xuất tiến độ để giữ an toàn.'); }
  }
  /** Thay toàn bộ nội dung S tại chỗ (mọi module giữ cùng một đối tượng S). */
  function adopt(d) { for (const k of Object.keys(S)) if (!(k in d)) delete S[k]; Object.assign(S, d); }

  /** Hợp nhất hai bản tiến độ (hai tab, hai máy). Bản ghi nào mới hơn thì giữ; lịch sử và nhật ký thì gộp. */
  function mergeState(a, b) {
    const [n, o] = (a.at || 0) >= (b.at || 0) ? [a, b] : [b, a];
    const m = structuredClone(n);
    const newer = (x, y) => ((x?.t || 0) > (y?.t || 0) ? x : y);
    m.words = { ...(o.words || {}), ...(n.words || {}) };
    for (const id in o.words || {}) if (n.words?.[id]) m.words[id] = newer(o.words[id], n.words[id]) || n.words[id];
    m.gram = { ...(o.gram || {}), ...(n.gram || {}) };
    for (const k in o.gram || {}) if (n.gram?.[k]) m.gram[k] = newer(o.gram[k], n.gram[k]) || n.gram[k];
    const byId = new Map(); [...(o.history || []), ...(n.history || [])].forEach(h => byId.set(h.id || `${h.date}#${h.level}-${h.day}#${h.overall}`, h));
    m.history = [...byId.values()].sort((x, y) => (x.date + (x.id || '')).localeCompare(y.date + (y.id || ''))).slice(-400);
    m.daily = { ...(o.daily || {}) };
    for (const k in n.daily || {}) { const x = o.daily?.[k] || {}, y = n.daily[k] || {}; m.daily[k] = {}; for (const f of new Set([...Object.keys(x), ...Object.keys(y)])) m.daily[k][f] = Math.max(+x[f] || 0, +y[f] || 0); }
    m.days = { ...(o.days || {}) }; for (const L in n.days || {}) m.days[L] = Math.max(o.days?.[L] || 1, n.days[L] || 1);
    m.best = { ...(o.best || {}) }; for (const k in n.best || {}) m.best[k] = Math.max(o.best?.[k] || 0, n.best[k] || 0);
    m.grammar = { ...(o.grammar || {}), ...(n.grammar || {}) };
    m.hard = [...new Set([...(o.hard || []), ...(n.hard || [])])].filter(id => (m.words[id]?.box ?? 0) < 4);
    const uni = (xs, ys, key) => { const mp = new Map(); [...(xs || []), ...(ys || [])].forEach(x => mp.set(key(x), x)); return [...mp.values()]; };
    m.feedback = uni(o.feedback, n.feedback, f => f.at + f.text);
    m.custom = uni(o.custom, n.custom, w => w.id);
    m.talkReview = uni(o.talkReview, n.talkReview, x => x.zh);
    m.streak = { ...(n.streak || {}), best: Math.max(o.streak?.best || 0, n.streak?.best || 0) };
    return m;
  }
  // Tab khác vừa ghi: gộp vào bản đang mở (không ghi lại ngay, tránh hai tab ghi qua lại vô tận).
  addEventListener('storage', e => {
    if (e.key !== KEY || !e.newValue || frozen) return;
    const other = parse(e.newValue); if (!other) return;
    const m = mergeState(S, other);
    if (App.session?.running) m.active = S.active;
    adopt(m);
  });

  /* Ảnh chụp mỗi ngày (IndexedDB). */
  const idb = () => new Promise((res, rej) => { const r = indexedDB.open('tlt-backup', 1); r.onupgradeneeded = () => r.result.createObjectStore('snap'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const idbReq = q => new Promise((res, rej) => { q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  async function snapshot() {
    if (frozen || !localStorage[KEY]) return;
    try {
      const db = await idb(), st = db.transaction('snap', 'readwrite').objectStore('snap');
      st.put(localStorage[KEY], dateKey());
      const keys = (await idbReq(st.getAllKeys())).sort();
      keys.slice(0, -14).forEach(k => st.delete(k));
    } catch { }
  }
  const backups = {
    async list() { try { const db = await idb(), st = db.transaction('snap').objectStore('snap'); const ks = await idbReq(st.getAllKeys()); const vs = await idbReq(st.getAll()); return ks.map((k, i) => { const d = parse(vs[i]) || {}; return { day: k, words: Object.keys(d.words || {}).length, lessons: (d.history || []).length, size: vs[i]?.length || 0 }; }).reverse(); } catch { return []; } },
    async restore(day) { const db = await idb(); const v = await idbReq(db.transaction('snap').objectStore('snap').get(day)); const d = parse(v); if (!d) throw Error('Bản sao lưu hỏng'); d.ai = S.ai; replaceAll(d); },
  };
  function replaceAll(data) { frozen = true; if (data) localStorage[KEY] = JSON.stringify(data); else localStorage.removeItem(KEY); location.reload(); }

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

  /* ---------- Ôn tập ngắt quãng: FSRS-5 (thuật toán Anki dùng từ 2023), giữ trí nhớ mục tiêu 90% ----------
     Mỗi thẻ (từ S.words[id], mẫu ngữ pháp S.gram[p]): s = độ bền trí nhớ (ngày), d = độ khó 1–10, last = ngày ôn cuối,
     due = ngày đến hạn, reps/lapses = số lần ôn/quên, t = thời điểm ôn (để đồng bộ), box = bậc 0–7 suy từ s (tương thích chỗ cũ: box ≥ 4 là "đã thuộc").
     Chấm: 1 Quên · 2 Khó (đúng nhưng chậm) · 3 Nhớ · 4 Dễ. Trắc nghiệm chỉ cho tối đa 3 (nhận ra dễ hơn tự nhớ ra). */
  const FW = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
  const DECAY = -0.5, FACTOR = 19 / 81, RETAIN = 0.9;
  const clampD = d => Math.min(10, Math.max(1, d));
  const D0 = g => clampD(FW[4] - Math.exp(FW[5] * (g - 1)) + 1);
  const recall = (t, s) => Math.pow(1 + FACTOR * t / s, DECAY);
  const interval = s => Math.min(365, Math.max(1, Math.round(s / FACTOR * (Math.pow(RETAIN, 1 / DECAY) - 1))));
  const boxOf = s => [1, 3, 6, 12, 21, 45, 90].filter(x => s >= x).length;
  function fsrs(c, g, today = dayNum()) {
    if (!c.s) { c.s = FW[g - 1]; c.d = D0(g); }
    else {
      const t = Math.max(0, today - (c.last ?? today)), r = recall(t, c.s);
      if (t === 0) c.s *= Math.exp(FW[17] * (g - 3 + FW[18]));                     // ôn lại trong cùng ngày
      else if (g === 1) c.s = Math.min(c.s, FW[11] * Math.pow(c.d, -FW[12]) * (Math.pow(c.s + 1, FW[13]) - 1) * Math.exp(FW[14] * (1 - r)));
      else c.s *= 1 + Math.exp(FW[8]) * (11 - c.d) * Math.pow(c.s, -FW[9]) * (Math.exp(FW[10] * (1 - r)) - 1) * (g === 2 ? FW[15] : 1) * (g === 4 ? FW[16] : 1);
      c.d = clampD(FW[7] * D0(4) + (1 - FW[7]) * (c.d - FW[6] * (g - 3) * (10 - c.d) / 9));
    }
    c.s = Math.max(0.1, +c.s.toFixed(3)); c.d = +c.d.toFixed(3);
    c.reps = (c.reps || 0) + 1; if (g === 1) c.lapses = (c.lapses || 0) + 1;
    c.last = today; c.t = Date.now();
    c.due = today + (g === 1 ? 1 : interval(c.s));
    c.box = boxOf(c.s);
    return c;
  }
  /** Khả năng còn nhớ hôm nay (0–1). Thẻ chưa ôn lần nào = 0. */
  const retention = c => c?.s ? recall(Math.max(0, dayNum() - (c.last ?? dayNum())), c.s) : 0;
  const GAP = [0, 1, 2, 4, 7, 15, 30, 60]; // bậc Leitner cũ (chỉ dùng để chuyển dữ liệu)
  function toFsrs(r) {
    if (r.s || !((r.ok || 0) + (r.bad || 0))) return;
    const box = Math.max(0, Math.min(7, r.box || 0));
    r.s = [0.4, 1.5, 4, 8, 15, 30, 60, 100][box]; // giữ đúng bậc cũ (box ≥ 4 vẫn là đã thuộc)
    r.d = clampD(5 + 4 * ((r.bad || 0) - (r.ok || 0) * 0.5) / ((r.ok || 0) + (r.bad || 0) + 1));
    r.last = (r.due ?? dayNum()) - GAP[box]; r.reps = (r.ok || 0) + (r.bad || 0); r.lapses = r.bad || 0;
    r.box = boxOf(r.s);
  }

  const learned = () => Object.keys(S.words).map(Number).filter(id => D.byId[id]);
  /** Từ đến hạn ôn, từ dễ quên nhất trước. */
  const due = () => { const t = dayNum(); return learned().filter(id => (S.words[id].due ?? t) <= t).sort((a, b) => retention(S.words[a]) - retention(S.words[b])); };
  /** Chấm một từ. ok = đúng/sai; o.ms = thời gian trả lời; o.g = điểm 1–4 nếu đã biết. */
  function grade(id, ok, o = {}) {
    const r = S.words[id] ||= { box: 0, due: dayNum(), ok: 0, bad: 0 };
    const g = !ok ? 1 : o.g || (o.ms > 9000 ? 2 : 3);
    if (ok) r.ok = (r.ok || 0) + 1; else r.bad = (r.bad || 0) + 1;
    fsrs(r, g);
    if (!ok && !S.hard.includes(id)) S.hard.push(id);
    if (ok && r.box >= 4) S.hard = S.hard.filter(x => x !== id);
    save();
  }
  const status = id => { const r = S.words[id]; return !r ? 'new' : r.box >= 4 ? 'known' : 'learning'; };

  /* ---------- Nhật ký học & chuỗi ngày ----------
     Ngày học = ngày có ít nhất DAYMIN lượt học thật (trả lời câu hỏi, viết một chữ, nói một câu, một lượt hội thoại…),
     hoặc 10 phút học (đồng hồ ở progress.js), hoặc xong một buổi học.
     Chuỗi = số ngày học liên tiếp tính tới hôm nay (hôm nay chưa học thì tính tới hôm qua). Trọn một ngày không học → chuỗi về 0. */
  const DAYMIN = 10;
  const dayRec = (k = dateKey()) => (S.daily ||= {})[k] ||= { sec: 0, words: 0, known: 0 };
  const studied = k => { const d = S.daily?.[k]; return !!d && ((d.acts || 0) >= DAYMIN || (d.sec || 0) >= 600); };
  function streakAlive() {
    const k = new Date(); if (!studied(dateKey(k))) k.setDate(k.getDate() - 1);
    let n = 0; while (n < 4000 && studied(dateKey(k))) { n++; k.setDate(k.getDate() - 1); }
    return n;
  }
  function celebrate() {
    const n = streakAlive(); S.streak.best = Math.max(S.streak.best || 0, n);
    const el = $('#streak'); if (el) { el.textContent = n; el.closest('.streak')?.classList.add('pop'); setTimeout(() => el.closest('.streak')?.classList.remove('pop'), 1200); }
    toast(`🔥 Hôm nay đã tính là ngày học! Chuỗi <b>${n}</b> ngày${n > 1 ? ' liên tiếp' : ''}.`, 3500);
  }
  /** Ghi một lượt học. Lượt đầu đủ DAYMIN trong ngày → giữ chuỗi. */
  function act(n = 1) {
    const k = dateKey(), was = studied(k), d = dayRec(k);
    d.acts = (d.acts || 0) + n; d.xp = (d.xp || 0) + n;
    if (!was && studied(k)) celebrate();
    save();
  }
  /** Xong một buổi học: chắc chắn tính hôm nay là ngày học. */
  function markStreak() { const k = dateKey(), was = studied(k), d = dayRec(k); d.acts = Math.max(d.acts || 0, DAYMIN); d.lessons = (d.lessons || 0) + 1; if (!was) celebrate(); save(); }

  /* Nâng cấp dữ liệu cũ. */
  const MIGRATE = {
    2: s => { // v2 → v3: lịch ôn FSRS; nhật ký ngày học dựng lại từ lịch sử buổi học và chuỗi cũ; mã cho từng buổi
      Object.values(s.words || {}).forEach(toFsrs);
      (s.history || []).forEach((h, i) => { h.id ||= `${h.date}#${h.level}-${h.day}#${i}`; const d = (s.daily ||= {})[h.date] ||= { sec: 0, words: 0, known: 0 }; d.acts = Math.max(d.acts || 0, DAYMIN); d.lessons = (d.lessons || 0) + 1; });
      const old = s.streak || {};
      if (old.last && old.count > 0) { const x = new Date(old.last + 'T12:00'); for (let i = 0; i < Math.min(old.count, 400); i++) { const d = (s.daily ||= {})[dateKey(x)] ||= { sec: 0, words: 0, known: 0 }; d.acts = Math.max(d.acts || 0, DAYMIN); x.setDate(x.getDate() - 1); } }
      s.streak = { best: old.count || 0 };
      for (const [p, ok] of Object.entries(s.grammar || {})) if (ok) (s.gram ||= {})[p] ||= { s: 3, d: 5, last: dayNum() - 1, due: dayNum() + 2, reps: 1, lapses: 0, box: 2, t: 0 };
    },
  };
  function migrateDoc(d) { while ((d.v || 2) < SCHEMA) { const v = d.v || 2; try { MIGRATE[v]?.(d); } catch (e) { console.error('migrate', v, e); } d.v = v + 1; } return d; }
  migrateDoc(S);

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
  const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function listen(onPartial, lang) {
    // iPhone: nhận giọng của trình duyệt đang lỗi (WebKit 321436: lần thứ hai trở đi treo, không trả kết quả).
    // Có khóa AI → ghi âm và nhận giọng bằng Whisper (ổn định hơn).
    if (IOS && App.voice?.whisperReady?.()) return App.voice.hear({ lang: lang === 'vi-VN' ? 'vi' : 'zh', silence: QUIET, onPartial }).then(r => r.text ? { text: r.text, alts: [r.text] } : r);
    return new Promise(res => {
      if (!SR) return res({ error: 'unsupported' });
      stopSpeak(); stopListen();
      const r = rec = new SR();
      r.lang = lang || 'zh-CN'; r.interimResults = true; r.maxAlternatives = 3; r.continuous = true;
      let finalText = '', best = '', settled = false, quiet = null, idle = null, lastInterim = '';
      const end = v => { if (settled) return; settled = true; clearTimeout(quiet); clearTimeout(idle); clearTimeout(hard); clearTimeout(watch); document.body.classList.remove('listening'); if (rec === r) rec = null; res(v); };
      idle = setTimeout(() => { if (!lastInterim && rec === r) try { r.stop(); } catch { } }, 10000);
      // Chốt an toàn: trình duyệt treo (không gọi onend) thì vẫn trả kết quả, không kẹt nút micro.
      const hard = setTimeout(() => { if (settled) return; try { r.abort(); } catch { } end(lastInterim ? { text: lastInterim, alts: [lastInterim] } : { error: IOS ? 'ios' : 'silent' }); }, 45000);
      const evt = () => { clearTimeout(watch); };
      const watch = setTimeout(() => { if (!settled && !lastInterim && IOS) { try { r.abort(); } catch { } end({ error: 'ios' }); } }, 12000);
      r.onresult = e => {
        evt(); clearTimeout(quiet); quiet = setTimeout(() => { if (rec === r) try { r.stop(); } catch { } }, QUIET);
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
    ios: 'iPhone đang lỗi nhận giọng nói của trình duyệt. Bật AI (🤖 Trợ lý AI → Bật AI, khóa Groq miễn phí) để app ghi âm và chấm bằng Whisper; tạm thời hãy tự chấm.',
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
  /** Âm báo đúng/sai. Mỗi lần báo = một lượt học thật (trả lời, viết xong chữ, nói xong câu) → ghi vào nhật ký ngày. */
  function beep(ok) {
    try { act(1); } catch { }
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
    let t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); t.title = 'Chạm để ẩn'; t.onclick = e => { if (!e.target.closest('a,button')) t.classList.remove('show'); }; document.body.appendChild(t); }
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
    let done = false; const t0 = performance.now();
    box.querySelectorAll('.choice').forEach(b => b.onclick = async () => {
      if (done) return; done = true;
      const c = choices[+b.dataset.i]; beep(c.ok);
      App.lastMs = Math.round(performance.now() - t0); // thời gian trả lời: chấm "Khó" nếu đúng nhưng quá chậm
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
    segment, markStreak, streakAlive, studied, act, dayRec, fsrs, retention, mergeState, migrateDoc, adopt, backups, snapshot, get restored() { return restored; }, pages, go, replaceAll, applyTheme, voices: () => voices, voiceReady, currentVoice, get page() { return current; },
  };

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme();
    $('#theme').onclick = () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; save(); applyTheme(); };
    $('#settings').onclick = () => App.openSettings?.();
    $('#nav-more')?.addEventListener('click', e => { const on = $('.side').classList.toggle('more'); e.currentTarget.setAttribute('aria-expanded', on); });
    document.addEventListener('click', e => { if (!e.target.closest('.side')) $('.side')?.classList.toggle('more', false); });
    const upd = () => { $('#streak').textContent = streakAlive(); };
    upd(); setInterval(upd, 60000);
    if (restored) toast('⚠️ Bản tiến độ chính bị hỏng, đã tự khôi phục từ bản sao lưu gần nhất.', 7000);
    // Lưu trữ bền + ảnh chụp mỗi ngày.
    navigator.storage?.persisted?.().then(p => p || navigator.storage.persist?.()).catch(() => { });
    setTimeout(snapshot, 5000); setInterval(snapshot, 10 * 60e3);
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { save(); snapshot(); } });
    addEventListener('pagehide', () => save());
    // Trình duyệt chặn âm thanh đến lần chạm đầu tiên; mở khóa sớm.
    addEventListener('pointerdown', () => { try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch { } }, { once: true });
    go(location.hash.slice(1) || 'today');
  });
})();
