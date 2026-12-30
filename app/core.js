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
  let frozen = false, lastBak = 0, primaryBad = !!restored; // frozen: sau khi xóa/nhập dữ liệu thì không ghi đè lại lúc tải lại trang
  function save() {
    if (frozen) return;
    S.at = Date.now();
    /* Bản dự phòng ghi RIÊNG: nó không ghi được (bộ nhớ gần đầy) thì bỏ nó để nhường chỗ, bản chính vẫn phải được lưu.
       Vừa tự khôi phục từ bản dự phòng (bản chính hỏng) thì lần lưu đầu không chép bản chính hỏng đè lên bản dự phòng tốt. */
    if (Date.now() - lastBak > 60e3) { lastBak = Date.now(); if (primaryBad) primaryBad = false; else try { if (localStorage[KEY]) localStorage[BAK] = localStorage[KEY]; } catch { try { localStorage.removeItem(BAK); } catch { } } }
    try {
      localStorage[KEY] = JSON.stringify(S);
    } catch (e) { toast('Không lưu được tiến độ: bộ nhớ trình duyệt đầy. Vào ⚙️ Cài đặt → Xuất tiến độ để giữ an toàn.'); }
    window.App?.sync?.touch?.(); /* đồng bộ GitHub: đánh dấu có thay đổi, tự đẩy lên sau ít giây */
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
    /* Dấu "đã xóa" (S.gone: khóa → thời điểm xóa): gộp hai máy thì mục đã xóa ở máy này không sống lại từ máy kia. Giữ 180 ngày. */
    const gone = { ...(o.gone || {}) }; for (const k in n.gone || {}) gone[k] = Math.max(gone[k] || 0, n.gone[k]);
    m.gone = Object.fromEntries(Object.entries(gone).filter(([, t]) => Date.now() - t < 180 * 864e5));
    const live = (pre, key) => x => (m.gone[pre + key(x)] || 0) < (x.mt || x.at || x.saved || 1);
    const stamp = x => x?.mt || x?.at || x?.saved || 0;
    const uniNew = (xs, ys, key) => { const mp = new Map(); [...(xs || []), ...(ys || [])].forEach(x => { const p = mp.get(key(x)); if (!p || stamp(x) >= stamp(p)) mp.set(key(x), x); }); return [...mp.values()]; };
    /* Ghi chú lỗi: gộp theo từng ghi chú. Bản sửa sau cùng (mt) quyết định "đã sửa"; không có mt thì chỉ cần một bên đánh dấu là tính. */
    const fb = new Map();
    for (const f of [...(o.feedback || []), ...(n.feedback || [])]) {
      const k = f.at + '|' + f.text, p = fb.get(k); if (!p) { fb.set(k, f); continue; }
      const [a2, b2] = (f.mt || 0) >= (p.mt || 0) ? [f, p] : [p, f], x = { ...b2, ...a2 };
      if ((a2.mt || 0) === (b2.mt || 0)) { x.done = !!(a2.done || b2.done); if (a2.fixedAt || b2.fixedAt) x.fixedAt = a2.fixedAt || b2.fixedAt; }
      if (a2.issue || b2.issue) x.issue = a2.issue || b2.issue;
      if (a2.sent || b2.sent) x.sent = Math.max(a2.sent || 0, b2.sent || 0);
      fb.set(k, x);
    }
    m.feedback = [...fb.values()].filter(live('fb:', f => f.at)).sort((x, y) => x.at - y.at);
    m.custom = uni(o.custom, n.custom, w => w.id);
    m.talkReview = uni(o.talkReview, n.talkReview, x => x.zh);
    m.notebook = uniNew(o.notebook, n.notebook, x => x.h).filter(live('nb:', x => x.h)).sort((x, y) => y.at - x.at);
    { const cp = new Map(); for (const p of [...(o.copies || []), ...(n.copies || [])]) { const k = p.saved || p.title, q = cp.get(k); if (!q || (p.pos || 0) >= (q.pos || 0)) cp.set(k, p); } m.copies = [...cp.values()].filter(live('cp:', p => p.saved || p.title)); }
    m.ownLessons = uniNew(o.ownLessons, n.ownLessons, x => x.at).filter(live('ol:', x => x.at)).sort((x, y) => y.at - x.at).slice(0, 8);
    for (const k of ['notebook', 'copies', 'ownLessons']) if (!m[k].length && !o[k] && !n[k]) delete m[k];
    if (!Object.keys(m.gone).length) delete m.gone;
    /* Phim (từng phần đã đạt) và chữ đã tự viết được: gộp theo từng mục, không để máy này xóa tiến độ của máy kia. */
    if (o.film || n.film) { m.film = {}; for (const id of new Set([...Object.keys(o.film || {}), ...Object.keys(n.film || {})])) { const x = o.film?.[id], y = n.film?.[id]; if (!x || !y) { m.film[id] = x || y; continue; } const z = (y.t || 0) >= (x.t || 0) ? y : x, f = m.film[id] = { ...z, p: [0, 1, 2, 3].map(i => Math.max(x.p?.[i] || 0, y.p?.[i] || 0)) }; if (!z.drop) delete f.drop; } }
    if (o.wr || n.wr) { m.wr = { ...(o.wr || {}) }; for (const c in n.wr || {}) { const x = o.wr?.[c], y = n.wr[c]; m.wr[c] = !x || (y.d || 0) > (x.d || 0) || ((y.d || 0) === (x.d || 0) && y.n >= x.n) ? y : x; } }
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
  /** how = 'merge': dữ liệu là bản đã gộp (nhập tệp vào máy đang có tiến độ) → đồng bộ cứ gộp như thường. Còn lại (khôi phục, xóa) → báo cho đồng bộ biết đây là thay toàn bộ. */
  function replaceAll(data, how) {
    frozen = true;
    /* Ghi không được (bộ nhớ đầy) thì phải mở lại việc lưu, nếu không mọi thứ học sau đó mất lặng lẽ. Chỉ báo cho đồng bộ SAU khi đã ghi xong. */
    try { if (data) { try { localStorage.removeItem(BAK); } catch { } localStorage[KEY] = JSON.stringify(data); } else localStorage.removeItem(KEY); }
    catch (e) { frozen = false; throw Error('Bộ nhớ trình duyệt đầy, chưa thay được dữ liệu. Tiến độ hiện tại vẫn còn nguyên.'); }
    if (how !== 'merge') try { window.App?.sync?.onReplace?.(data); } catch { }
    location.reload();
  }

  /* ---------- Dữ liệu ---------- */
  const D = { words: [], byId: {}, byLevel: {}, grammar: [], wordSet: new Set(), ready: null };
  D.ready = (async () => {
    /* Mạng chập chờn lúc mở app: thử lại 3 lần trước khi báo lỗi. */
    const getJSON = async (url, name) => { for (let i = 0; ; i++) { try { const r = await fetch(url); if (!r.ok) throw Error(name + ' ' + r.status); return await r.json(); } catch (e) { if (i >= 2) throw e; await new Promise(r => setTimeout(r, 700 * (i + 1))); } } };
    const [w, g] = await Promise.all([
      getJSON('../data/vocab.json?v=24', 'vocab'),
      getJSON('../data/grammar.json?v=38', 'grammar').catch(() => []),
    ]);
    D.words = w; D.grammar = g;
    /* Từ loại trong kho còn sót ký hiệu tiếng Trung («lượng từ、（形）»): đổi hết sang tiếng Việt, ngăn bằng dấu phẩy. */
    const POS = { 名: 'danh từ', 动: 'động từ', 形: 'tính từ', 副: 'phó từ', 量: 'lượng từ', 介: 'giới từ', 连: 'liên từ', 数: 'số từ', 代: 'đại từ', 助: 'trợ từ', 后缀: 'hậu tố', 数量: 'số lượng từ' };
    for (const x of w) if (x.pos && /[、（）()]/.test(x.pos)) x.pos = [...new Set(x.pos.split(/[、，,（）()]+/).map(s => s.trim()).filter(Boolean).map(s => POS[s] || s))].join(', ');
    for (const x of w) { D.byId[x.id] = x; (D.byLevel[x.lv] ||= []).push(x); D.wordSet.add(x.h); }
    injectCustom();
  })();
  /* Từ ngoài kho HSK (từ hội thoại, từ trong "Bài của tôi", sổ từ) lưu ở S.custom. Mã số tính từ chính chữ Hán,
     nên hai máy cùng thêm một từ vẫn ra cùng một mã: đồng bộ không đè nhầm từ khác. (Từ cũ tạo trước đây giữ mã 900001…) */
  function injectCustom() { for (const w of S.custom || []) if (!D.byId[w.id]) { D.byId[w.id] = w; D.wordSet.add(w.h); } }
  const hashId = h => { let x = 7; for (const ch of h) x = (x * 31 + ch.codePointAt(0)) % 899999999; return 1000000 + x; };
  function customWord(o) {
    const h = String(o.h || '').trim(); if (!/^[\u4e00-\u9fff]{1,8}$/.test(h)) return null;
    let w = D.words.find(x => x.h === h) || (S.custom || []).find(x => x.h === h);
    if (!w) {
      w = { id: hashId(h), h, p: o.p || '', m: o.m || '', mx: '', pos: o.pos || '', lv: 0, t: o.t || 'Từ của tôi', cl: o.cl || '', e: o.e || '', ep: o.ep || '', ev: o.ev || '', ee: '', src: o.src || 'own', added: Date.now() };
      (S.custom ||= []).push(w); D.byId[w.id] = w; D.wordSet.add(h);
    } else if (w.lv === 0 && !w.e && o.e) Object.assign(w, { e: o.e, ep: o.ep || '', ev: o.ev || '' });
    return w;
  }
  /** Ghi dấu "đã xóa" cho một mục (xem mergeState). */
  function forget(key) { (S.gone ||= {})[key] = Date.now(); }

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
  const due = () => { const t = dayNum(), L = learned().filter(id => (S.words[id].due ?? t) <= t), R = new Map(L.map(id => [id, retention(S.words[id])])); return L.sort((a, b) => R.get(a) - R.get(b)); };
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
  /* Yêu cầu của Kiệt 24/12: chuỗi chỉ tính ngày HOÀN THÀNH một bài học (đi hết buổi tới báo cáo), không tính "làm 10 câu".
     Tính lại từ dữ liệu đã đồng bộ (daily.lessons + history) chứ không lưu một con số riêng → máy nào cũng ra cùng một chuỗi. */
  const studied = k => (S.daily?.[k]?.lessons || 0) > 0 || (S.history || []).some(h => h.date === k);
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
  /* Chữ nhiều cách đọc đứng MỘT MÌNH: máy đọc chỉ biết một âm mặc định (地 → dì) nên thẻ từ 地 (de) nghe sai, lệch với câu ví dụ.
     Cách sửa: đưa cho máy đọc một chữ ĐỒNG ÂM chỉ có một cách đọc (地 de → 的). Khóa = 'chữ|pinyin'. Chỉ dùng cho âm thanh, không hiện lên màn hình. */
  const SAY_AS = { '地|de': '的', '得|de': '的', '得|dé': '德', '还|huán': '环', '还|hái': '孩', '长|zhǎng': '掌', '长|cháng': '常', '只|zhǐ': '纸', '只|zhī': '知', '干|gān': '甘', '为|wéi': '围', '为|wèi': '位', '行|háng': '航', '行|xíng': '形',
    '种|zhòng': '众', '种|zhǒng': '肿', '背|bēi': '杯', '背|bèi': '被', '重|chóng': '虫', '重|zhòng': '众', '当|dàng': '档', '倒|dǎo': '岛', '倒|dào': '到', '空|kòng': '控', '量|liáng': '良', '量|liàng': '亮', '数|shǔ': '鼠', '数|shù': '树',
    '处|chǔ': '楚', '处|chù': '触', '调|diào': '掉', '调|tiáo': '条', '系|jì': '记', '系|xì': '细', '好|hào': '号', '看|kān': '刊', '血|xiě': '写', '朝|cháo': '潮', '挣|zhèng': '证', '涨|zhǎng': '掌', '教|jiāo': '交', '结|jié': '节',
    '弹|tán': '谈', '将|jiāng': '江', '假|jiǎ': '甲', '答|dá': '达', '间|jiān': '尖', '传|chuán': '船', '占|zhàn': '站', '难|nán': '南', '中|zhōng': '钟', '要|yào': '药', '会|huì': '汇', '和|hé': '河', '累|lèi': '泪', '强|qiáng': '墙', '据|jù': '句', '鲜|xiān': '先', '凉|liáng': '良', '与|yǔ': '雨', '几|jǐ': '己', '都|dōu': '兜', '炸|zhá': '闸', '差|chà': '岔' };
  /** Chữ đưa cho máy đọc khi đọc RIÊNG một từ trong kho (w = {h, p}). */
  const tts = w => !w ? '' : SAY_AS[w.h + '|' + String(w.p || '').toLowerCase()] || w.h;
  /** Các cách đọc KHÁC của cùng chữ này trong kho từ (để thẻ từ nhắc: 地 còn đọc là dì = đất). */
  const otherReadings = w => D.words.filter(x => x.h === w.h && x.id !== w.id && String(x.p).toLowerCase() !== String(w.p).toLowerCase());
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
  function stopListen() { try { rec?.abort(); } catch { } rec = null; try { App.voice?.cancelHear?.(); } catch { } document.body.classList.remove('listening'); } /* iPhone nghe bằng Whisper (máy ghi âm riêng): cũng phải dừng, không gửi đi */
  /** Chốt câu đang nghe ngay (giữ phần đã nói). */
  function finishListen() { try { if (rec) rec.stop(); else App.voice?.stopHear?.(); } catch { } } /* nghe bằng Whisper thì dừng máy ghi âm */
  /** Nghe một câu tiếng Trung. Trả về {text} hoặc {error}. onPartial(text) cho kết quả tạm.
      Nghe liên tục, chỉ chốt khi im lặng QUIET ms (không cắt ngang khi người học ngập ngừng giữa câu). */
  const QUIET = 2600;
  const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function listen(onPartial, lang) {
    // iPhone: nhận giọng của trình duyệt đang lỗi (WebKit 321436: lần thứ hai trở đi treo, không trả kết quả).
    // Có khóa AI → ghi âm và nhận giọng bằng Whisper (ổn định hơn).
    if (IOS && App.voice?.whisperReady?.()) return App.voice.hear({ lang: lang === 'vi-VN' ? 'vi' : 'zh', silence: QUIET, onPartial, pron: true }).then(r => r.text ? { text: r.text, alts: [r.text], conf: r.conf, audio: r.audio } : r); /* pron: không mớm câu cho Whisper (mớm thì nó tự sửa câu cho đúng, che mất lỗi phát âm) */
    return new Promise(res => {
      if (!SR) return res({ error: 'unsupported' });
      stopSpeak(); stopListen();
      const r = rec = new SR();
      r.lang = lang || 'zh-CN'; r.interimResults = true; r.maxAlternatives = 3; r.continuous = true;
      let finalText = '', best = '', settled = false, quiet = null, idle = null, lastInterim = '', confs = [];
      const end = v => { if (settled) return; settled = true; clearTimeout(quiet); clearTimeout(idle); clearTimeout(hard); clearTimeout(watch); document.body.classList.remove('listening'); if (rec === r) rec = null; res(v); };
      idle = setTimeout(() => { if (!lastInterim && rec === r) try { r.stop(); } catch { } }, 10000);
      // Chốt an toàn: trình duyệt treo (không gọi onend) thì vẫn trả kết quả, không kẹt nút micro.
      const hard = setTimeout(() => { if (settled) return; try { r.abort(); } catch { } end(lastInterim ? { text: lastInterim, alts: [lastInterim] } : { error: IOS ? 'ios' : 'silent' }); }, 45000);
      const evt = () => { clearTimeout(watch); };
      const watch = setTimeout(() => { if (!settled && !lastInterim && IOS) { try { r.abort(); } catch { } end({ error: 'ios' }); } }, 12000);
      /* iPhone / iPad: bộ nghe treo (từ lần dùng thứ hai) thì thường KHÔNG bao giờ báo «đã bắt đầu». 5 giây chưa bắt đầu → coi là treo, trả về ngay để người học không ngồi chờ 12 giây.
         Lần dùng ĐẦU TIÊN không áp dụng: lúc đó Safari còn hỏi quyền micro, người học cần thời gian bấm Cho phép. */
      let started = false; r.onstart = r.onaudiostart = r.onsoundstart = r.onspeechstart = () => { started = true; };
      const again = listen.used; listen.used = true;
      if (IOS && again) setTimeout(() => { if (!settled && !started && !lastInterim) { try { r.abort(); } catch { } end({ error: 'ios' }); } }, 5000);
      r.onresult = e => {
        evt(); clearTimeout(quiet); quiet = setTimeout(() => { if (rec === r) try { r.stop(); } catch { } }, QUIET);
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const x = e.results[i];
          if (x.isFinal) { const prev = finalText; finalText += x[0].transcript; best = [...x].map(a => prev + a.transcript); if (x[0].confidence > 0) confs.push(x[0].confidence); } else interim += x[0].transcript;
        }
        lastInterim = finalText + interim; onPartial?.(lastInterim);
      };
      r.onerror = e => end({ error: e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'blocked' : e.error === 'no-speech' ? 'silent' : e.error });
      r.onend = () => end(finalText ? { text: finalText, alts: best, ...(confs.length ? { conf: Math.round(100 * Math.min(...confs)) } : {}) } : lastInterim ? { text: lastInterim, alts: [lastInterim] } : { error: 'silent' });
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

  /* ---------- Chấm phát âm theo từng chữ: so ÂM + THANH ĐIỆU (không so mặt chữ) ----------
     Máy nhận giọng trả về chữ Hán. Chữ nghe được khác chữ mẫu nhưng CÙNG âm cùng thanh (đồng âm) thì tính đúng: người học phát âm đúng.
     Cùng âm khác thanh → lỗi thanh điệu. Khác âm → lỗi âm. Không nghe thấy → thiếu chữ. Mỗi lỗi có lời chỉ bằng tiếng Việt (coach). */
  const SYL = /(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?[aeiouv]+(?:ng(?![aeiouv])|n(?![aeiouv])|r(?![aeiouv]))?|r/g;
  /** Tách pinyin có dấu thành âm tiết: "Wǒ gēn māma" → [{k:'wo3', t:'wǒ'}, {k:'gen1'}, {k:'ma1'}, {k:'ma0'}]. k: chữ thường không dấu + số thanh (0 = thanh nhẹ). */
  function sylls(py) {
    const out = [];
    for (const word of String(py || '').normalize('NFC').toLowerCase().replace(/u:/g, 'ü').split(/[^a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+/)) {
      if (!word) continue;
      let p = ''; const tones = [], src = [...word];
      for (const ch of src) { const b = BASE[ch]; p += b ? (b[0] === 'ü' ? 'v' : b[0]) : ch === 'ü' ? 'v' : ch; tones.push(b ? b[1] : 0); }
      let m; SYL.lastIndex = 0;
      while ((m = SYL.exec(p))) {
        const a = m.index, z = a + m[0].length, tone = tones.slice(a, z).find(Boolean) || 0;
        if (m[0].length > 2 && m[0].endsWith('r') && !/^er$/.test(m[0])) { out.push({ k: m[0].slice(0, -1) + tone, t: src.slice(a, z - 1).join('') }, { k: 'r0', t: 'r' }); } /* âm cuốn lưỡi: nǎr = 哪 + 儿 */
        else out.push({ k: m[0] + tone, t: src.slice(a, z).join('') });
      }
    }
    return out;
  }
  const markPy = k => {
    const t = +k.slice(-1), b = k.slice(0, -1).replace(/v/g, 'ü'); if (!t) return b;
    const i = /[ae]/.test(b) ? b.search(/[ae]/) : b.includes('ou') ? b.indexOf('o') : [...b].reduce((p, c, j) => 'aeiouü'.includes(c) ? j : p, -1);
    return i < 0 ? b : b.slice(0, i) + TONED[b[i]][t - 1] + b.slice(i + 1);
  };
  let CR = null; /* chữ → Map(cách đọc → số lần gặp), dựng từ kho từ và câu ví dụ */
  function readings(ch) {
    if (!CR) {
      CR = new Map();
      const add = (h, py) => { const cs = [...hanOnly(h)], sy = sylls(py); if (cs.length && cs.length === sy.length) cs.forEach((c, i) => { let s = CR.get(c); if (!s) CR.set(c, s = new Map()); s.set(sy[i].k, (s.get(sy[i].k) || 0) + 1); }); };
      for (const w of D.words) { add(w.h, w.p); if (w.e && w.ep) add(w.e, w.ep); }
    }
    /* Chữ nằm ngoài kho từ của app (糕, 膏, 羔…): trước v66 không biết âm nên từ ĐỒNG ÂM bị chấm sai oan. data/char-py.txt cho âm của mọi chữ thường gặp. */
    return CR.get(ch) || CPY?.get(ch); /* chỉ dùng cho chữ lạ: trộn âm hiếm vào chữ quen thì 哪 / 那 thành đồng âm */
  }
  let CPY = null;
  const loadCharPy = () => fetch('../data/char-py.txt?v=1').then(r => r.ok ? r.text() : '').then(t => { if (!t) return; const m = new Map(); for (const l of t.split('\n')) { const [k, cs] = l.split(' '); if (cs) for (const c of cs) { let x = m.get(c); if (!x) m.set(c, x = new Map()); x.set(k, 0); } } CPY = m; }).catch(() => { });
  /* Máy nghe (Whisper trên iPhone) có lúc trả về chữ PHỒN THỂ: đổi sang giản thể trước khi chấm. */
  let T2S = null; const toSimp = s => T2S ? [...String(s)].map(c => T2S.get(c) || c).join('') : String(s);
  const loadT2S = () => fetch('../data/t2s.txt?v=1').then(r => r.ok ? r.text() : '').then(t => { const c = [...t.trim()]; if (c.length) { T2S = new Map(); for (let i = 0; i < c.length; i += 2) T2S.set(c[i], c[i + 1]); } }).catch(() => { });
  setTimeout(() => { loadCharPy(); loadT2S(); }, 1500);
  const mainReading = c => { const r = readings(c); return r ? [...r.entries()].sort((x, y) => y[1] - x[1])[0][0] : ''; };
  const FILLER = /[嗯啊呃哦额唔]/g;
  /** So câu máy nghe được với câu mẫu. Không trừ oan các trường hợp người Trung cũng nói như vậy:
      đồng âm khác chữ · thanh nhẹ đọc rõ thanh · hai thanh 3 liền nhau (chữ đầu thành thanh 2) · biến điệu của 一 / 不 · 儿 không cuốn · 两 / 二 · tiếng ậm ừ ·
      nói lặp lại hoặc vấp rồi nói lại cho đúng. Sai mỗi thanh điệu thì được nửa điểm của chữ đó. alts: các phương án khác của máy, chỉ dùng cho từ / câu tới 4 chữ (từ đứng một mình thì máy rất hay đoán nhầm chữ). */
  function judge(target, said, py, alts) {
    let j = judge1(target, said, py);
    if (j.score < 100 && alts?.length > 1 && [...hanOnly(target)].length <= 4) for (const t of alts.slice(1)) { const k = judge1(target, t, py); if (k.score > j.score) j = { ...k, score: Math.min(95, k.score), alt: t }; }
    return j;
  }
  function judge1(target, said, py) {
    said = toSimp(said || '');
    const a = [...hanOnly(target)], raw = hanOnly(said), n = a.length;
    let full = align(a, [...raw.replace(FILLER, '')], py); if (full.score < 100 && raw.replace(FILLER, '') !== raw) { const f2 = align(a, [...raw], py); if (f2.score > full.score) full = f2; } /* 呃 có thể là chữ 饿 thật */
    if (full.score === 100 || full.m <= n) return full;
    /* Nói lặp / vấp rồi nói lại: có một đoạn liền khớp trọn câu mẫu, phần thừa chỉ là chữ của chính câu đó, thì tính là đúng (thêm chữ lạ như 不 thì không). */
    const b = full.b; for (let i = b.length - n; i >= 0; i--) { const w = align(a, b.slice(i, i + n), py); if (w.score === 100 && [...b.slice(0, i), ...b.slice(i + n)].every(c => a.includes(c))) return w; }
    return full;
  }
  function align(a, b, py) {
    const n = a.length, m = b.length, sy = sylls(py), aligned = sy.length === n;
    const ak = a.map((c, i) => aligned ? sy[i].k : mainReading(c)), stem = k => k.slice(0, -1), tone = k => +k.slice(-1);
    const okTone = (i, k, weak) => k === ak[i] || (stem(k) === stem(ak[i]) && (!tone(ak[i]) || (weak && !tone(k)) || a[i] === '一' || a[i] === '不' || (tone(ak[i]) === 3 && tone(k) === 2 && ak[i + 1] && tone(ak[i + 1]) === 3)));
    const same = (i, j) => a[i] === b[j] || (/[两二]/.test(a[i]) && /[两二]/.test(b[j])) || (ak[i] ? (ks => ks.some(k => okTone(i, k, ks.every(x => !tone(x)))))([...(readings(b[j])?.keys() || [])]) : false); /* weak: chữ chỉ có thanh nhẹ (吗, 呢) */
    const near = (i, j) => { const r = readings(b[j]); return !!(ak[i] && r && [...r.keys()].some(k => stem(k) === stem(ak[i]))); };
    const sub = (i, j) => same(i, j) ? 0 : near(i, j) ? 3 : 5; /* chi phí nguyên để so sánh chính xác */
    const C = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n; i >= 0; i--) for (let j = m; j >= 0; j--) C[i][j] = i === n ? (m - j) * 5 : j === m ? (n - i) * 5 : Math.min(C[i + 1][j + 1] + sub(i, j), C[i + 1][j] + 5, C[i][j + 1] + 5);
    const st = new Array(n).fill(null), extra = [];
    for (let i = 0, j = 0; i < n || j < m;) {
      if (i < n && j < m) {
        const x = sub(i, j);
        if (C[i][j] === C[i + 1][j + 1] + x) { st[i] = x ? { kind: x === 3 ? 'tone' : 'sound', heard: b[j] } : { ok: true }; i++; j++; continue; }
        if (C[i][j] === C[i + 1][j] + 5) { st[i] = { kind: 'miss' }; i++; continue; }
        extra.push(b[j]); j++; continue;
      }
      if (i < n) { st[i] = { kind: 'miss' }; i++; } else { extra.push(b[j]); j++; }
    }
    /* 儿 cuốn lưỡi (一会儿, 哪儿): máy thường không ghi ra chữ 儿, không tính là thiếu. */
    let dropR = 0; if (n > 1) st.forEach((x, i) => { if (i && a[i] === '儿' && x?.kind === 'miss' && (!aligned || /^r0$/.test(ak[i]))) { st[i] = { ok: true }; dropR++; } });
    const ext = a.includes('儿') ? extra : extra.filter(c => c !== '儿');
    const hits = st.filter(x => x?.ok).length, half = st.filter(x => x?.kind === 'tone').length;
    const errs = st.map((x, i) => {
      if (!x || x.ok) return null;
      const r = x.heard ? readings(x.heard) : null;
      const hk = !r ? '' : x.kind === 'tone' ? [...r.keys()].find(k => stem(k) === stem(ak[i])) : mainReading(x.heard);
      return { i, c: a[i], k: ak[i], py: aligned ? sy[i].t : markPy(ak[i] || ''), kind: x.kind, heard: x.heard || '', hk, hpy: hk ? markPy(hk) : '' };
    }).filter(Boolean);
    const flip = ext.some(c => /[不没]/.test(c) && !a.includes(c)) || st.some((x, i) => x?.kind === 'miss' && /[不没]/.test(a[i])); /* thừa / thiếu chữ phủ định là ngược nghĩa: không bao giờ đạt */
    return { b, m, score: n ? Math.min(flip ? 60 : 100, Math.round(100 * (hits + half / 2) / Math.max(n, m - (extra.length - ext.length) + dropR))) : 0, errs, extra: ext, html: a.map((c, i) => `<span class="${st[i]?.ok ? 'hit' : st[i]?.kind === 'tone' ? 'miss tone' : 'miss'}">${c}</span>`).join('') };
  }
  /** Pinyin của câu máy nghe được, để người học thấy đúng cái máy nghe (không đoán ý nhau). */
  const heardPy = said => [...hanOnly(toSimp(said))].map(c => markPy(mainReading(c) || '') || c).join(' ');
  const TONE_TIP = ['đọc nhẹ và ngắn, không nhấn', 'cao và ngang, giữ đều như ngân một nốt cao', 'đi từ giữa lên cao, như khi hỏi lại “hả?”', 'xuống thật thấp rồi mới nhích lên, giọng trầm', 'rơi mạnh từ cao xuống, dứt khoát như ra lệnh'];
  const TONE_NAME = ['thanh nhẹ', 'thanh 1', 'thanh 2', 'thanh 3', 'thanh 4'];
  const INIT_TIP = {
    zh: 'cong đầu lưỡi lên vòm miệng, không bật hơi', ch: 'cong đầu lưỡi lên vòm miệng và bật hơi mạnh', sh: 'cong đầu lưỡi lên, cho hơi xì ra', r: 'cong đầu lưỡi lên, không rung mạnh như “r” tiếng Việt',
    j: 'mặt lưỡi áp lên vòm, môi kéo ngang như cười, không bật hơi', q: 'như j nhưng bật hơi mạnh', x: 'môi kéo ngang như cười, hơi xì nhẹ qua mặt lưỡi',
    z: 'đầu lưỡi chạm sau răng trên, không bật hơi', c: 'như z nhưng bật hơi mạnh (ts + hơi)', s: 'đầu lưỡi thẳng sau răng, không cong lưỡi',
    p: 'bật hơi mạnh: để tay trước miệng phải thấy hơi', t: 'bật hơi mạnh: để tay trước miệng phải thấy hơi', k: 'bật hơi mạnh: để tay trước miệng phải thấy hơi',
    b: 'không bật hơi (gần “p” tiếng Việt)', d: 'không bật hơi (gần “t” tiếng Việt)', g: 'không bật hơi (gần “c/k” tiếng Việt)', h: 'hơi khàn từ cuống họng, gần “kh” nhẹ',
  };
  const initOf = k => (String(k).match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])/) || [''])[0];
  /** Lời chỉ bằng tiếng Việt cho kết quả judge(): mỗi lỗi một dòng HTML. say: câu ngắn để đọc to bằng giọng Việt. */
  function coach(j, max = 4) {
    const lines = j.errs.slice(0, max).map(e => {
      const head = `<b class="han">${esc(e.c)}</b> <span class="py">${esc(e.py)}</span>: `, got = e.heard ? ` «<span class="han">${esc(e.heard)}</span>${e.hpy ? ' ' + esc(e.hpy) : ''}»` : '';
      if (e.kind === 'miss') return head + '<b>thiếu chữ này</b>, máy không nghe thấy. Đọc chậm, rõ từng chữ, đừng nuốt âm.';
      const t = +String(e.k).slice(-1) || 0, ht = +String(e.hk).slice(-1) || 0;
      if (e.kind === 'tone') return head + `<b>sai thanh điệu</b>. Đúng là ${TONE_NAME[t]}: ${TONE_TIP[t]}. Máy nghe ra ${TONE_NAME[ht]}${got}.`;
      const a = initOf(e.k), b = initOf(e.hk), fin = k => String(k).slice(initOf(k).length, -1), fa = fin(e.k), fb = fin(e.hk); let tip = '';
      if (a && a !== b && INIT_TIP[a]) tip = ` Âm đầu <b>${a}</b>: ${INIT_TIP[a]}.`;
      else if (fa && fb && fa.endsWith('ng') !== fb.endsWith('ng')) tip = fa.endsWith('ng') ? ' Vần có <b>-ng</b>: lưỡi lùi về sau, âm vang trong mũi.' : ' Vần kết thúc bằng <b>-n</b>: đầu lưỡi chạm lợi trên, không kéo thành -ng.';
      else if (fa.includes('v') || /^[jqxy]u/.test(e.k)) tip = ' Vần <b>ü</b>: chu môi tròn như huýt sáo rồi nói “i”.';
      return head + `<b>sai âm</b>${got ? ', máy nghe ra' + got : ''}.${tip}${t && ht && t !== ht ? ` Thanh điệu cũng chưa đúng: phải là ${TONE_NAME[t]} (${TONE_TIP[t]}).` : ''}`;
    });
    if (j.errs.length > max) lines.push(`…và ${j.errs.length - max} chữ nữa (chữ màu đỏ ở trên).`);
    if (j.extra.length) lines.push(`Thừa chữ «<span class="han">${esc(j.extra.join(''))}</span>». Chỉ đọc đúng câu mẫu, không thêm chữ.`);
    const k = j.errs.map(e => e.kind), nT = k.filter(x => x === 'tone').length, nS = k.filter(x => x === 'sound').length, nM = k.filter(x => x === 'miss').length;
    /* Lời nói bằng tiếng Việt (đọc to ngay khi sai): chỉ đúng chữ sai đầu tiên và cách sửa, không nói chung chung.
       Pinyin bỏ dấu thanh để giọng Việt đọc được; thanh điệu nói bằng tên ("thanh 3"). */
    const bare = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''), txt = s => String(s).replace(/<[^>]+>/g, '');
    let say = !j.errs.length ? (j.extra.length ? 'Bạn đọc thừa chữ. Chỉ đọc đúng câu mẫu.' : '') : '';
    if (j.errs.length) {
      const e = j.errs[0], t = +String(e.k).slice(-1) || 0, ht = +String(e.hk).slice(-1) || 0, at = `Chữ thứ ${e.i + 1}, ${bare(e.py)}`;
      if (e.kind === 'miss') say = `Chưa đủ câu. Thiếu ${at.toLowerCase()}. Đọc chậm, rõ từng chữ.`;
      else if (e.kind === 'tone') say = `Chưa đúng. ${at}: sai thanh điệu. Phải là ${TONE_NAME[t]}: ${TONE_TIP[t]}.${ht ? ` Bạn đang đọc thành ${TONE_NAME[ht]}.` : ''}`;
      else { const a = initOf(e.k), b = initOf(e.hk); say = `Chưa đúng. ${at}: sai âm${e.hpy ? ', máy nghe ra ' + bare(e.hpy) : ''}.${a && a !== b && INIT_TIP[a] ? ` Âm đầu ${a}: ${txt(INIT_TIP[a])}.` : ' Nghe lại mẫu rồi đọc chậm chữ này.'}`; }
      if (j.errs.length > 1) say += ` Còn ${j.errs.length - 1} chữ nữa, xem chữ màu đỏ.`;
    }
    return { lines, say };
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
  let actx, mcqKeys = null;
  /** Âm báo đúng/sai. Mỗi lần báo = một lượt học thật (trả lời, viết xong chữ, nói xong câu) → ghi vào nhật ký ngày. */
  function beep(ok) {
    try { act(1); } catch { }
    try {
      actx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state !== 'running') actx.resume().catch(() => { }); /* iOS treo âm thanh sau khi app ra nền / có cuộc gọi */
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
  /** why: lời giải thích (HTML, hoặc hàm (đúng?, số thứ tự đã chọn) → HTML). Có why thì sau khi trả lời máy DỪNG CHỜ người học đọc xong, bấm «Tiếp ▶» mới sang câu sau. */
  function mcq(box, { prompt, choices, onDone, big = false, audio, say, info, why }) {
    box.innerHTML = `<div class="q-prompt">${prompt}</div><div class="choices ${big ? 'big' : ''}">${choices.map((c, i) => `<button class="choice" data-i="${i}">${c.label}</button>`).join('')}</div><div class="q-fb" aria-live="polite"></div>`;
    stopSpeak();
    let done = false; const t0 = performance.now(), tok = speakToken;
    /* Âm thanh của câu mới bắt đầu sau 0,2 giây (không đè lên lúc màn hình vừa đổi); trả lời trước đó thì thôi không đọc. */
    if (audio) setTimeout(() => { if (!done && tok === speakToken && box.isConnected) speak(audio); }, 200);
    box.querySelectorAll('.choice').forEach(b => b.onclick = async () => {
      if (done) return; done = true;
      const c = choices[+b.dataset.i]; beep(c.ok);
      App.lastMs = Math.round(performance.now() - t0); // thời gian trả lời: chấm "Khó" nếu đúng nhưng quá chậm
      b.classList.add(c.ok ? 'right' : 'wrong');
      if (!c.ok) box.querySelectorAll('.choice').forEach((x, i) => choices[i].ok && x.classList.add('right'));
      /* Trả lời xong: hiện chữ Hán + pinyin + nghĩa để nhớ từ, giữ đủ lâu để kịp đọc. */
      if (info) { const fb = box.querySelector('.q-fb'); fb.innerHTML = info; fb.className = 'q-fb show ' + (c.ok ? 'ok' : 'no'); }
      if (why) {
        const fb = box.querySelector('.q-fb'), html = typeof why === 'function' ? why(c.ok, +b.dataset.i) : why;
        fb.innerHTML = `${info ? `<div class="q-info">${info}</div>` : ''}<div class="why">${html}</div><div class="row end"><button class="btn" id="q-go">Tiếp ▶</button></div>`;
        fb.className = 'q-fb show why-on ' + (c.ok ? 'ok' : 'no');
        if (say) setTimeout(() => { if (box.isConnected && fb.isConnected) speak(say); }, 200);
        const go = fb.querySelector('#q-go');
        setTimeout(() => { if (fb.isConnected) fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 60); /* điện thoại: lời giải thích + nút Tiếp phải nằm trong màn hình */
        await new Promise(r => { go.onclick = r; });
        stopSpeak(); if (!box.isConnected) return;
        return onDone(c.ok);
      }
      const min = sleep(c.ok ? (info ? 1400 : 650) : (info ? 2400 : 1500));
      if (say) { await sleep(200); await Promise.race([speak(say), sleep(3000 + String(say).length * 400)]); }
      await min;
      if (!box.isConnected) return; /* đã rời trang trong lúc chờ: không chạy tiếp câu sau trên màn hình đã bỏ (nó sẽ cắt tiếng của trang mới) */
      onDone(c.ok);
    });
    const keys = e => { if (e.target.closest?.('input,textarea,select')) return; if (e.key === 'Enter' && done) { const g = box.querySelector('#q-go'); if (g) { e.preventDefault(); return g.click(); } } const n = +e.key; if (n >= 1 && n <= choices.length && document.body.contains(box)) box.querySelectorAll('.choice')[n - 1]?.click(); else if (!document.body.contains(box)) removeEventListener('keydown', keys); };
    if (mcqKeys) removeEventListener('keydown', mcqKeys); /* mỗi lúc chỉ một bộ nghe phím (trước đây mỗi câu thêm một bộ, không bao giờ gỡ trên điện thoại) */
    mcqKeys = keys; addEventListener('keydown', keys);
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
    /* Đang trong buổi học mà chạm "Hôm nay": đang ở đúng chỗ rồi, không vẽ lại (vẽ lại làm mất câu đang làm). */
    if (name === 'today' && App.session?.running && $('#step-clock')) return;
    /* Bấm nhầm tab rồi chọn "Hủy": trả địa chỉ về #today mà KHÔNG phát sự kiện đổi trang (trước đây vẫn bị đá ra ngoài, phần đang học làm lại từ đầu). */
    if (App.session?.running && name !== 'today' && !confirm('Bạn đang trong buổi học. Rời đi sẽ tạm dừng đồng hồ. Vẫn rời?')) { window.history.replaceState(null, '', '#today'); return; }
    stopSpeak(); stopListen(); closeModal();
    App.session?.pause?.();
    name = pages[name] ? name : 'today'; current = name;
    $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.page === name));
    // Điện thoại: mục phụ (Phát âm, Trò chơi, Tiến độ) nằm sau nút "Thêm".
    $('.side')?.classList.toggle('more', false); $('#nav-more')?.setAttribute('aria-expanded', 'false');
    $('#nav-more')?.classList.toggle('active', !!$(`#nav a.x[data-page="${name}"]`));
    const view = $('#view'); view.innerHTML = '<p class="muted pad">Đang tải…</p>';
    await D.ready.catch(e => { view.innerHTML = `<div class="card pad"><h2>Không tải được dữ liệu</h2><p>Mạng đang chập chờn (${esc(e.message)}). Tiến độ của bạn vẫn còn nguyên trong máy.</p><button class="btn big" onclick="location.reload()">🔄 Thử lại</button></div>`; throw e; });
    document.title = (pages[name].title || '') + ' · Trợ lý tiếng Trung';
    view.innerHTML = ''; view.scrollTop = 0; scrollTo(0, 0);
    pages[name].render(view);
  }
  addEventListener('hashchange', () => go(location.hash.slice(1)));

  function applyTheme() { document.body.dataset.theme = S.theme; $('#theme') && ($('#theme').textContent = S.theme === 'dark' ? '☀️' : '🌙'); }

  const App = window.App = {
    $, $$, esc, shuffle, pick, sleep, fmt, dateKey, dayNum, S, D, save, plan, dayTheme, PER_DAY, learned, due, grade, status,
    speak, tts, otherReadings, stopSpeak, listen, stopListen, finishListen, micHelp, hasMic: !!SR, compare, judge, heardPy, toSimp, coach, sylls, readings, markPy, hanOnly, plain, toneVariants, beep, toast, modal, closeModal, mcq,
    segment, markStreak, streakAlive, studied, act, dayRec, fsrs, retention, mergeState, migrateDoc, adopt, customWord, injectCustom, forget, backups, snapshot, get restored() { return restored; }, pages, go, replaceAll, applyTheme, voices: () => voices, voiceReady, currentVoice, get page() { return current; },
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
