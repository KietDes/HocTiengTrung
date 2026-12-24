/* Bong bóng 💬 luôn hiện ở góc màn hình, hai thẻ:
   🌐 Dịch — giống Google Dịch, Việt ⇄ Trung giản thể: tự nhận chiều dịch, có pinyin, đọc to, nói thay gõ, lưu câu để ôn (Shadowing hôm sau).
   📝 Ghi lỗi — gặp lỗi lúc học → gõ vài chữ. Tự ghi kèm: trang, phần buổi học, nội dung đang hiện, ngày giờ phút (S.feedback).
   Ghi chú nằm trong bộ nhớ của MÁY ĐANG HỌC (S.feedback: có bản dự phòng, có trong tệp xuất, gộp khi đồng bộ) — GitHub Pages không tự nhận dữ liệu
   và AI lập trình không đọc được bộ nhớ đó. Vì vậy có nút "📤 Gửi … để sửa": link mở sẵn một issue trên GitHub của dự án, người học bấm Create.
   App tự hỏi GitHub để biết ghi chú đã tới chưa ("đã gửi #N") và đã sửa chưa (issue đóng → "✅ đã sửa"). Dự phòng: 📲 Chia sẻ / 📋 Sao chép rồi dán. */
(() => {
  'use strict';
  const A = window.App, { $, esc, S, save } = A;
  const list = () => (S.feedback ||= []);
  const pad = n => String(n).padStart(2, '0');
  const stamp = t => { const d = new Date(t); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const hasHan = s => /[\u4e00-\u9fff]/.test(s);

  /** Chụp lại "đang ở đâu" lúc mở bong bóng. */
  function where() {
    const page = $(`#nav a[data-page="${A.page}"] span`)?.textContent || A.pages[A.page]?.title || A.page;
    const step = A.session?.running ? A.session.where?.() : '';
    const pick = ['.modal-box .wc-han', '#step .q-sent', '#step .q-han', '#step .q-mean', '#step .wc-han', '#step .sp-han', '#step .big-word', '#step h3', '#view .q-sent', '#view .q-han', '#view .wc-han', '#view .big-word', '#view .msg:last-child .zh']
      .map(s => document.querySelector(s)?.textContent?.trim()).find(Boolean) || '';
    return { page, step: step || '', shown: pick.replace(/\s+/g, ' ').slice(0, 80), hash: location.hash || '#today' };
  }

  /* Bong bóng kéo được: người học dời nó khỏi chỗ đang che nội dung; thả ra thì hít vào mép trái/phải gần nhất và nhớ vị trí
     (S.fbPos = { x, y } theo tỉ lệ màn hình, nên xoay máy hay đổi cỡ cửa sổ vẫn đúng chỗ). Kéo thì không tính là bấm. */
  let dragged = false;
  function place(b) {
    const p = S.fbPos; if (!p) return;
    const w = b.offsetWidth || 48, x = Math.min(Math.max(6, p.x * innerWidth - w / 2), innerWidth - w - 6), y = Math.min(Math.max(6, p.y * innerHeight - w / 2), innerHeight - w - 6);
    Object.assign(b.style, { left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto' });
  }
  function draggable(b) {
    let id = null, sx = 0, sy = 0, ox = 0, oy = 0, moved = false;
    b.style.touchAction = 'none';
    b.addEventListener('pointerdown', e => { id = e.pointerId; const r = b.getBoundingClientRect(); sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top; moved = false; dragged = false; try { b.setPointerCapture(id); } catch { } });
    b.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - sx, dy = e.clientY - sy; if (!moved && Math.hypot(dx, dy) < 8) return;
      moved = true; b.classList.add('drag'); const w = b.offsetWidth;
      Object.assign(b.style, { left: Math.min(Math.max(4, ox + dx), innerWidth - w - 4) + 'px', top: Math.min(Math.max(4, oy + dy), innerHeight - w - 4) + 'px', right: 'auto', bottom: 'auto' });
    });
    const end = e => {
      if (e.pointerId !== id) return; id = null; b.classList.remove('drag'); if (!moved) return;
      dragged = true; setTimeout(() => dragged = false, 400);
      const r = b.getBoundingClientRect(), w = r.width, left = r.left + w / 2 < innerWidth / 2;
      S.fbPos = { x: (left ? 6 + w / 2 : innerWidth - 6 - w / 2) / innerWidth, y: (r.top + w / 2) / innerHeight }; save(); place(b);
    };
    b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
    addEventListener('resize', () => place(b));
  }

  function render() {
    let b = $('#fb-btn');
    if (!b) {
      b = document.createElement('button'); b.id = 'fb-btn'; b.title = 'Dịch Việt ⇄ Trung · Ghi lỗi (giữ và kéo để dời sang chỗ không vướng)';
      b.onclick = () => { if (dragged) { dragged = false; return; } toggle(); }; document.body.appendChild(b);
      draggable(b); place(b);
    }
    const n = list().filter(x => !x.done).length, u = unsent().length; /* đỏ = còn ghi chú chưa tới chỗ sửa; xanh = đã gửi, đang chờ sửa */
    b.innerHTML = `💬${n ? `<b class="${u ? '' : 'ok'}">${u || n}</b>` : ''}`;
  }

  function toggle(tab) {
    const old = $('#fb-panel'); if (old && !tab) return old.remove(); old?.remove();
    tab ||= S.bubbleTab || 'tr';
    const p = document.createElement('div'); p.id = 'fb-panel'; p.setAttribute('role', 'dialog');
    p.innerHTML = `<div class="fb-head"><div class="fb-tabs"><button data-tab="tr" class="${tab === 'tr' ? 'on' : ''}">🌐 Dịch</button><button data-tab="fb" class="${tab === 'fb' ? 'on' : ''}">📝 Ghi lỗi</button></div><button class="x" aria-label="Đóng">×</button></div><div id="fb-body"></div>`;
    document.body.appendChild(p);
    p.querySelector('.x').onclick = () => p.remove();
    p.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.bubbleTab = b.dataset.tab; save(); toggle(b.dataset.tab); });
    (tab === 'tr' ? translateTab : feedbackTab)(p.querySelector('#fb-body'));
  }

  /* ---------- 🌐 Dịch ---------- */
  const tl = () => (S.trans ||= []);
  /* Pinyin dự phòng khi nguồn dịch không trả pinyin: ghép theo từ điển HSK (khớp từ dài nhất, còn lại theo từng chữ). */
  let charPy = null;
  function pinyinOf(zh) {
    if (!charPy) {
      charPy = {};
      for (const w of A.D.words) { const syl = String(w.p).split(/\s+/); const cs = [...w.h]; if (cs.length === syl.length) cs.forEach((c, i) => charPy[c] ||= syl[i]); }
    }
    const byH = {}; A.D.words.forEach(w => byH[w.h] ||= w.p);
    return A.segment(zh).map(t => { const core = t.replace(/[，。！？、；：,.!?]/g, ''); return byH[core] || [...core].map(c => charPy[c] || c).join(' '); }).join(' ').replace(/\s+/g, ' ').trim();
  }
  /** Dịch Việt ⇄ Trung. Thử lần lượt: Google Dịch (có pinyin) → Google Dịch (cổng phụ) → MyMemory → AI (nếu đã bật).
      Một nguồn bị chặn tạm (429) thì sang nguồn sau. Trả về {text, py (pinyin phần tiếng Trung), by}. */
  async function translate(q, from, to) {
    const zhOut = to === 'zh-CN', withPy = r => ({ ...r, py: r.py || pinyinOf(zhOut ? r.text : q) });
    const get = async (url, ms = 6000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); } };
    const tries = [
      async () => {
        const d = await get(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${to}&dt=t&dt=rm&q=${encodeURIComponent(q)}`), segs = d[0] || [];
        const rm = segs.find(x => x[0] == null) || [];
        return { text: segs.filter(x => x[0] != null).map(x => x[0]).join(''), py: zhOut ? rm[2] || '' : rm[3] || '', by: 'Google Dịch' };
      },
      async () => { const d = await get(`https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=${from}&tl=${to}&q=${encodeURIComponent(q)}`); return { text: [].concat(d).flat(3).filter(x => typeof x === 'string')[0] || '', by: 'Google Dịch' }; },
      async () => { const d = await get(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${from === 'vi' ? 'vi' : 'zh-CN'}%7C${to === 'vi' ? 'vi' : 'zh-CN'}`); if (d.responseStatus !== 200) throw Error(d.responseDetails); return { text: d.responseData?.translatedText || '', by: 'MyMemory' }; },
      async () => {
        if (!S.ai?.key) throw Error('chưa bật AI');
        const out = await A.ask([{ role: 'user', content: q }], { sys: `Dịch ${zhOut ? 'tiếng Việt sang tiếng Trung giản thể, tự nhiên như người Bắc Kinh nói' : 'tiếng Trung sang tiếng Việt tự nhiên'}. Trả lời đúng 2 dòng:\n${zhOut ? 'ZH: <bản dịch>\nPY: <pinyin có dấu>' : 'VI: <bản dịch>\nPY: <pinyin của câu gốc>'}`, max: 300, temp: 0.2 });
        const g = k => (out.match(new RegExp(`${k}\\s*[:：]\\s*(.+)`)) || [])[1]?.trim() || '';
        return { text: g(zhOut ? 'ZH' : 'VI') || out.trim(), py: g('PY'), by: 'AI' };
      },
    ];
    for (const t of tries) { try { const r = await t(); if (r.text) return withPy(r); } catch { } }
    throw Error('Chưa dịch được: các nguồn dịch đang bận hoặc mất mạng. Thử lại sau ít phút.');
  }
  /* ---------- Tra từ điển (kho từ HSK của app: đã rà nghĩa, từ loại, lượng từ, câu ví dụ) ----------
     Việt → Trung: so khớp từng nghĩa của từ (đúng cả cụm được điểm cao nhất), gõ không dấu vẫn ra.
     Trung → Việt: khớp đúng từ; nếu là câu thì liệt kê các từ có trong câu. */
  const bare = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const norm = t => String(t).toLowerCase().replace(/[.,!?;:"'“”…]/g, ' ').replace(/\s+/g, ' ').trim();
  /* Một nghĩa → các cách nói để so khớp. Dấu ; và · tách các cách nói ngang hàng. Dấu phẩy chỉ tách từ đồng nghĩa khi mọi vế đều ngắn
     ("to, lớn"); với câu mô tả dài ("Tháp Trống, điểm tham quan ở Tây An, Bắc Kinh") chỉ vế đầu là nghĩa chính (ex). */
  const variants = sense => sense.split(/[;·]/).flatMap(alt => {
    const parts = alt.replace(/\([^)]*\)/g, ' ').split(',').map(norm).filter(Boolean);
    const syn = parts.every(p => p.split(' ').length <= 3);
    const out = parts.map((t, i) => ({ t, i, ex: syn || i === 0 }));
    const full = norm(alt.replace(/[(),]/g, ' '));
    if (full && !parts.includes(full)) out.push({ t: full, i: 0, ex: true });
    return out;
  });
  let senses = null; // [{w, segs:[{t, ex, main}]}]
  function senseIndex() {
    if (senses) return senses;
    const cut = (txt, main) => String(txt || '').split('/').flatMap(variants).map(v => ({ ...v, main }));
    return senses = A.D.words.map(w => ({ w, segs: [...cut(w.m, true), ...cut(w.mx, false)] }));
  }
  function lookup(q, dir) {
    if (dir === 'zh') {
      const core = A.hanOnly(q), exact = A.D.words.filter(w => w.h === core);
      if (exact.length) return { exact, rel: [] };
      const seen = new Set(), parts = [];
      for (const t of A.segment(q)) { const w = A.D.words.find(x => x.h === t.replace(/[^\u4e00-\u9fff]/g, '')); if (w && !seen.has(w.h)) { seen.add(w.h); parts.push(w); } }
      return { exact: [], rel: parts.slice(0, 8), parts: true };
    }
    const nq = norm(q); if (!nq || nq.split(' ').length > 5) return { exact: [], rel: [] };
    const plain = nq === bare(nq), f = t => plain ? bare(t) : t, hits = [];
    for (const { w, segs } of senseIndex()) {
      let best = 0;
      for (const sg of segs) {
        const t = f(sg.t); let sc = 0;
        if (t === nq) sc = !sg.ex ? 60 : sg.main ? 100 : 80;
        else if ((' ' + t + ' ').includes(' ' + nq + ' ')) sc = (sg.main ? 55 : 40) - Math.min(20, t.length - nq.length);
        if (sc > best) best = sc;
      }
      if (best >= 30) hits.push({ w, sc: best });
    }
    hits.sort((x, y) => y.sc - x.sc || x.w.lv - y.w.lv || x.w.h.length - y.w.h.length);
    return { exact: hits.filter(x => x.sc >= 80).slice(0, 5).map(x => x.w), rel: hits.filter(x => x.sc < 80).slice(0, 5).map(x => x.w) };
  }
  const card = (w, small) => `<div class="dc${small ? ' sm' : ''}">
      <div class="dc-head"><b class="han dc-h">${esc(w.h)}</b><span class="py">${esc(w.p)}</span><span class="dc-tag">HSK ${w.lv}</span>${w.pos ? `<span class="dc-tag">${esc(w.pos)}</span>` : ''}${w.cl ? `<span class="dc-tag">lượng từ <b class="han">${esc(w.cl)}</b></span>` : ''}</div>
      <div class="dc-m">${esc(w.m)}</div>${!small && w.mx ? `<div class="small muted">Nghĩa khác: ${esc(w.mx)}</div>` : ''}
      ${!small && w.e ? `<div class="dc-ex"><div class="han">${esc(w.e)}</div><div class="py small">${esc(w.ep || '')}</div><div class="small">${esc(w.ev || '')}</div></div>` : ''}
      <div class="row"><button class="btn ghost sm" data-say="${esc(w.h)}">🔊 Từ</button>${!small && w.e ? `<button class="btn ghost sm" data-say="${esc(w.e)}">🔊 Ví dụ</button>` : ''}<button class="link" data-card="${w.id}">Xem thẻ · tập viết</button></div></div>`;
  /* ---------- Từ điển mở rộng: data/dict.txt (~116.000 mục từ CVDICT, tải một lần khi tra lần đầu) ----------
     Dòng: giản thể \t pinyin \t cấp HSK (0 = ngoài HSK, 7 = cấp 7–9) \t lượng từ \t nghĩa 1/nghĩa 2…
     Xếp hạng Việt → Trung: nghĩa khớp đúng cả cụm > chứa cụm; từ có cấp HSK (thông dụng) xếp trước; tên riêng, từ cổ/phương ngữ xếp sau. */
  let big = null, bigP = null;
  function loadBig() {
    return bigP ||= fetch('../data/dict.txt?v=1').then(r => { if (!r.ok) throw Error('dict ' + r.status); return r.text(); }).then(t => {
      t = t.replace(/\r/g, '');
      const lines = t.replace(/\n$/, '').split('\n'), byH = new Map();
      lines.forEach((l, i) => { const h = l.slice(0, l.indexOf('\t')), a = byH.get(h); a ? a.push(i) : byH.set(h, [i]); });
      return big = { lines, byH, low: t.replace(/\n$/, '').toLowerCase().split('\n'), bare: null }; // chuẩn hóa cả tệp một lần (nhanh hơn nhiều so với từng dòng)
    }).catch(e => { bigP = null; throw e; });
  }
  const entry = i => { const [h, p, lv, cl, g] = big.lines[i].split('\t'); return { h, p, lv: +lv, cl, senses: g.split('/') }; };
  const RARE = /\((cũ|cổ|văn|văn chương|phương ngữ|đài loan|tiếng lóng|thô tục|hiếm)[^)]*\)/i;
  function bigLookup(q, dir) {
    if (!big) return { exact: [], rel: [] };
    if (dir === 'zh') {
      const core = A.hanOnly(q), ex = (big.byH.get(core) || []).map(entry);
      if (ex.length) return { exact: ex, rel: [] };
      const parts = [], seen = new Set(); let i = 0; // tách câu: lấy từ dài nhất có trong từ điển
      while (i < core.length && parts.length < 12) {
        let found = '';
        for (let L = Math.min(6, core.length - i); L >= 1; L--) { const sub = core.substr(i, L); if (big.byH.has(sub)) { found = sub; break; } }
        if (found) { if (!seen.has(found)) { seen.add(found); parts.push(entry(big.byH.get(found)[0])); } i += found.length; } else i++;
      }
      return { exact: [], rel: parts, parts: true };
    }
    const nq = norm(q); if (!nq || nq.split(' ').length > 6) return { exact: [], rel: [] };
    const plain = nq === bare(nq);
    if (plain && !big.bare) big.bare = bare(big.low.join('\n')).split('\n'); // chỉ dựng bản không dấu khi người học gõ không dấu
    const hay = plain ? big.bare : big.low, proper = /^[A-ZÀ-ỸĐ]/.test(q.trim()); // gõ viết hoa = đang tìm tên riêng
    const hits = [];
    for (let i = 0; i < hay.length; i++) {
      const line = hay[i]; if (!line.includes(nq)) continue;
      const c = line.split('\t'), ss = c[4].split('/'); let best = 0;
      for (let k = 0; k < ss.length; k++) {
        for (const v of variants(ss[k])) {
          let sc = 0;
          if (v.t === nq) sc = (!v.ex ? 62 : v.i ? 90 : 100) - Math.min(k, 6) * 4;
          else if ((' ' + v.t + ' ').includes(' ' + nq + ' ')) sc = 48 - Math.min(26, v.t.length - nq.length) - Math.min(k, 5) * 2;
          if (sc && RARE.test(ss[k])) sc -= 15;
          if (sc > best) best = sc;
        }
      }
      if (best < 30) continue;
      const lv = +c[2], h = c[0], orig = big.lines[i].split('\t');
      best += (lv ? 14 - lv : 0) + (h.length === 2 ? 3 : h.length >= 5 ? -5 : 0) + (/^[A-ZĀÁǍÀĒÉĚÈŌÓǑÒ]/.test(orig[1]) ? (proper ? 10 : -12) : 0);
      hits.push({ i, sc: best });
    }
    hits.sort((x, y) => y.sc - x.sc || big.lines[x.i].length - big.lines[y.i].length);
    return { exact: hits.filter(x => x.sc >= 80).slice(0, 6).map(x => entry(x.i)), rel: hits.filter(x => x.sc < 80).slice(0, 6).map(x => entry(x.i)) };
  }
  const lvTag = lv => lv ? `HSK ${lv === 7 ? '7–9' : lv}` : 'ngoài HSK';
  const bcard = (e, small) => {
    const w = A.D.words.find(x => x.h === e.h && x.p.replace(/\s/g, '').toLowerCase() === e.p.toLowerCase());
    if (w && small) return card(w, true); // từ đã có trong kho HSK của app: dùng thẻ đã rà
    const ss = e.senses.slice(0, small ? 4 : 10);
    return `<div class="dc big${small ? ' sm' : ''}"><div class="dc-head"><b class="han dc-h">${esc(e.h)}</b><span class="py">${esc(e.p)}</span><span class="dc-tag">${lvTag(e.lv)}</span>${e.cl ? `<span class="dc-tag">lượng từ <b class="han">${esc(e.cl)}</b></span>` : ''}</div>
      <div class="dc-m">${ss.length > 1 ? ss.map((x, k) => `<span class="dc-s"><i>${k + 1}.</i> ${esc(x)}</span>`).join(' ') : esc(ss[0] || '')}${e.senses.length > ss.length ? ' …' : ''}</div>
      <div class="row"><button class="btn ghost sm" data-say="${esc(e.h)}">🔊 Từ</button><button class="link" data-keepw="${esc(e.h)}|${esc(e.p)}|${esc(e.senses.slice(0, 3).join('; '))}">⭐ Lưu để ôn</button></div></div>`;
  };

  /* Câu mẫu trong kho bài học có chứa cụm đang tra: cho thấy từ được DÙNG thế nào (vd "ăn cơm" → 我们一起吃饭吧). */
  function examples(q, dir, skip) {
    const out = [];
    if (dir === 'zh') { const core = A.hanOnly(q); if (!core || core.length > 6) return out; for (const w of A.D.words) if (w.e && w.h !== core && !skip.has(w.id) && w.e.includes(core)) { out.push(w); if (out.length >= 3) break; } return out; }
    const nq = norm(q); if (nq.length < 2 || nq.split(' ').length > 6) return out;
    const plain = nq === bare(nq);
    for (const w of A.D.words) { if (!w.ev || skip.has(w.id)) continue; const ev = ' ' + norm(plain ? bare(w.ev) : w.ev) + ' '; if (ev.includes(' ' + nq + ' ')) { out.push(w); if (out.length >= 3) break; } }
    return out;
  }
  /* Pinyin dự phòng từ từ điển lớn (khi nguồn dịch không trả pinyin): ghép theo từ dài nhất; chữ nhiều âm lấy âm của mục thông dụng (không phải tên riêng). */
  function bigPinyin(zh) {
    if (!big) return '';
    const out = []; let i = 0;
    while (i < zh.length) {
      if (!/[\u4e00-\u9fff]/.test(zh[i])) { out.push(zh[i]); i++; continue; }
      let ids = null, f = '';
      for (let L = Math.min(6, zh.length - i); L >= 1; L--) { const sub = zh.substr(i, L); if (big.byH.has(sub)) { ids = big.byH.get(sub); f = sub; break; } }
      if (!ids) return '';
      const es = ids.map(entry); out.push((es.find(e => e.lv && /^[^A-Z]/.test(e.p)) || es.find(e => /^[^A-Z]/.test(e.p)) || es[0]).p); i += f.length;
    }
    return out.join(' ').replace(/ ([，。！？、；：,.!?])/g, '$1');
  }

  /* Giải nghĩa kỹ bằng AI (khi đã bật khóa): mục từ kiểu từ điển — âm Hán Việt, từ loại, các nghĩa, ví dụ, lượng từ, từ gần nghĩa. */
  const DICT_SYS = `Bạn là từ điển Trung–Việt cho người Việt học tiếng Trung giản thể. Người dùng đưa một từ, cụm từ hoặc câu bằng tiếng Việt hoặc tiếng Trung. Trả lời bằng đúng các dòng sau, không markdown, không lời dẫn:
TU: <từ hoặc câu tiếng Trung giản thể chuẩn và thông dụng nhất>
PY: <pinyin có dấu thanh>
HV: <âm Hán Việt VIẾT HOA, từng chữ cách nhau; là câu dài thì bỏ dòng này>
LOAI: <từ loại bằng tiếng Việt; là câu thì bỏ dòng này>
NGHIA: <các nghĩa tiếng Việt, đánh số 1. 2. 3., nghĩa thông dụng trước>
VD: <câu ví dụ tiếng Trung ngắn, đời thường> | <pinyin> | <nghĩa tiếng Việt>
VD: <ví dụ thứ hai, cùng định dạng>
LT: <lượng từ đi kèm nếu là danh từ, ví dụ 个、间; không có thì bỏ dòng>
GAN: <1–3 từ gần nghĩa: chữ Hán (pinyin) nghĩa, khác nhau ở đâu, thật ngắn; không có thì bỏ dòng>
LUU: <một lưu ý cách dùng hoặc lỗi người Việt hay mắc; không có thì bỏ dòng>
Chỉ viết điều chắc chắn đúng. Không chắc âm Hán Việt của chữ nào thì bỏ cả dòng HV.`;
  const aiCache = new Map();
  async function explain(q) {
    if (aiCache.has(q)) return aiCache.get(q);
    const txt = await A.ask([{ role: 'user', content: q }], { sys: DICT_SYS, max: 700, temp: 0.2, timeout: 30000 });
    const o = { vd: [] };
    for (const line of txt.split('\n')) { const m = line.match(/^\s*(TU|PY|HV|LOAI|NGHIA|VD|LT|GAN|LUU)\s*[:：]\s*(.+)$/); if (!m) continue; if (m[1] === 'VD') o.vd.push(m[2].split('|').map(x => x.trim())); else o[m[1]] = m[2].trim(); }
    if (!o.TU) throw Error('AI trả lời không đúng mẫu, thử lại.');
    aiCache.set(q, o); return o;
  }
  const aiCard = o => `<div class="dc ai"><div class="dc-head"><b class="han dc-h">${esc(o.TU)}</b><span class="py">${esc(o.PY || '')}</span>${o.HV ? `<span class="dc-tag hv">${esc(o.HV)}</span>` : ''}${o.LOAI ? `<span class="dc-tag">${esc(o.LOAI)}</span>` : ''}${o.LT ? `<span class="dc-tag">lượng từ <b class="han">${esc(o.LT)}</b></span>` : ''}</div>
      <div class="dc-m">${esc(o.NGHIA || '')}</div>
      ${o.vd.map(v => `<div class="dc-ex"><div class="han">${esc(v[0] || '')} <button class="link" data-say="${esc(v[0] || '')}">🔊</button></div><div class="py small">${esc(v[1] || '')}</div><div class="small">${esc(v[2] || '')}</div></div>`).join('')}
      ${o.GAN ? `<div class="small"><b>Từ gần nghĩa:</b> ${esc(o.GAN)}</div>` : ''}${o.LUU ? `<div class="small"><b>Lưu ý:</b> ${esc(o.LUU)}</div>` : ''}
      <div class="row"><button class="btn ghost sm" data-say="${esc(o.TU)}">🔊 Nghe</button><button class="btn ghost sm" data-keep="1">⭐ Lưu để ôn</button></div>
      <p class="muted small">Giải nghĩa bởi AI (${esc(A.aiLabel?.(S.ai) || 'AI')}). Từ quan trọng nên đối chiếu thêm Hanzii.</p></div>`;

  function translateTab(box) {
    let dir = S.trDir || 'vi'; // ngôn ngữ nguồn: 'vi' | 'zh'
    box.innerHTML = `<div class="tr-dir"><b id="tr-from"></b><button class="icon" id="tr-swap" title="Đổi chiều">⇄</button><b id="tr-to"></b></div>
      <div class="tr-in"><textarea id="tr-text" rows="2" placeholder="Gõ hoặc nói một từ, một câu: tiếng Việt / 中文… (tự nhận ngôn ngữ)"></textarea>
        <div class="row"><button class="btn ghost sm" id="tr-mic">🎤 Nói</button><button class="btn ghost sm" id="tr-clear">Xóa</button><button class="btn sm" id="tr-go">Tra · Dịch</button></div></div>
      <div class="tr-out" id="tr-out"></div>
      <div id="tr-hist"></div>`;
    const ta = box.querySelector('#tr-text'), out = box.querySelector('#tr-out');
    const label = () => { box.querySelector('#tr-from').textContent = dir === 'vi' ? '🇻🇳 Tiếng Việt' : '🇨🇳 中文 (giản thể)'; box.querySelector('#tr-to').textContent = dir === 'vi' ? '🇨🇳 中文 (giản thể)' : '🇻🇳 Tiếng Việt'; };
    label();
    const keep = (zh, py, vi) => { const L = (S.talkReview ||= []); if (!L.some(x => x.zh === zh)) L.push({ zh, py, vi, box: 0, due: new Date(new Date().toDateString()).getTime() + 864e5, added: Date.now(), src: 'dich' }); save(); A.toast('⭐ Đã lưu. Ngày mai câu này xuất hiện trong phần Shadowing.', 2500); };
    const wire = root => {
      root.querySelectorAll('[data-say]').forEach(b => b.onclick = () => A.speak(b.dataset.say));
      root.querySelectorAll('[data-keepw]').forEach(b => b.onclick = () => { const [zh, py, vi] = b.dataset.keepw.split('|'); keep(zh, py, vi); });
      root.querySelectorAll('[data-card]').forEach(b => b.onclick = () => { const w = A.D.byId[b.dataset.card]; if (w) { $('#fb-panel')?.remove(); A.wordModal(w); } });
    };
    let tmr = null, seq = 0;
    const run = async (save1 = true) => {
      const q = ta.value.trim(); if (!q) { out.innerHTML = ''; return; }
      if (hasHan(q) !== (dir === 'zh')) { dir = hasHan(q) ? 'zh' : 'vi'; label(); } // tự nhận chiều dịch
      const me = ++seq, hit = lookup(q, dir), aiOn = !!(S.ai.key || S.ai.backup?.key);
      /* Thứ tự tin cậy: (1) kho HSK của app đã rà tay → (2) dịch máy: với từ ngoài kho và với cả câu, Google thường chọn đúng từ thông dụng nhất
         → (3) từ điển mở rộng CVDICT: đủ nghĩa, nhiều cách nói, nhưng tra ngược Việt → Trung chỉ xếp hạng theo quy tắc. */
      const mtFirst = !hit.exact.length && (dir === 'vi' || hit.parts);
      const exs = examples(q, dir, new Set(hit.exact.map(w => w.id)));
      const BIG = `<div id="tr-big"><p class="muted small">${big ? '' : 'Đang mở từ điển mở rộng…'}</p></div>`, MT = '<div id="tr-mt"><p class="muted small">Đang dịch…</p></div>';
      // 1) Từ điển của app: có ngay, không cần mạng
      out.innerHTML = `${hit.exact.length ? `<div class="dc-title">📚 Từ điển HSK</div>${hit.exact.map(w => card(w)).join('')}` : ''}
        ${hit.rel.length ? `<details class="dc-rel" id="tr-rel" ${hit.exact.length ? '' : 'open'}><summary class="small">${hit.parts ? 'Các từ trong câu' : 'Từ liên quan'} (${hit.rel.length})</summary>${hit.rel.map(w => card(w, true)).join('')}</details>` : ''}
        ${mtFirst ? MT + BIG : BIG + MT}
        ${exs.length ? `<details class="dc-rel" ${hit.exact.length ? '' : 'open'}><summary class="small">Câu mẫu trong bài học (${exs.length})</summary>${exs.map(w => `<div class="dc-ex"><div class="han">${esc(w.e)} <button class="link" data-say="${esc(w.e)}">🔊</button></div><div class="py small">${esc(w.ep || '')}</div><div class="small">${esc(w.ev || '')}</div></div>`).join('')}</details>` : ''}
        <div class="row tr-more"><a class="btn ghost sm" target="_blank" rel="noopener" href="https://hanzii.net/search/word/${encodeURIComponent(q)}?hl=vi">📖 Tra Hanzii</a>${aiOn ? '<button class="btn ghost sm" id="tr-ai-go">✨ Giải nghĩa kỹ (AI)</button>' : ''}</div>
        <div id="tr-ai"></div>`;
      wire(out);
      // 1b) Từ điển mở rộng (CVDICT): mọi từ ngoài kho HSK, và đủ các nghĩa của từ trong kho
      loadBig().then(() => {
        if (me !== seq) return;
        const el = out.querySelector('#tr-big'), b = bigLookup(q, dir), have = new Set(hit.exact.map(w => w.h));
        const src = '<p class="muted small">Từ điển mở rộng: CVDICT (Phong Phan, CC BY-SA 4.0) — dịch tự động có rà soát, nghĩa để tham khảo.</p>';
        if (dir === 'zh' && b.parts) { // câu: tách từ bằng từ điển lớn (đủ hơn kho HSK)
          out.querySelector('#tr-rel')?.remove();
          el.innerHTML = b.rel.length ? `<details class="dc-rel" open><summary class="small">Các từ trong câu (${b.rel.length})</summary>${b.rel.map(e => bcard(e, true)).join('')}${src}</details>` : '';
        } else if (dir === 'zh') {
          if (b.exact.length && !have.size) out.querySelector('#tr-rel')?.remove();
          el.innerHTML = b.exact.length ? (have.size ? `<details class="dc-rel"><summary class="small">Tất cả các nghĩa · từ điển mở rộng</summary>${b.exact.map(e => bcard(e)).join('')}${src}</details>` : `<div class="dc-title">📖 Từ điển mở rộng</div>${b.exact.map(e => bcard(e)).join('')}${src}`) : '';
        } else {
          const ex = b.exact.filter(e => !have.has(e.h)), rel = b.rel.filter(e => !have.has(e.h) && !hit.rel.some(w => w.h === e.h));
          // Đã có từ trong kho HSK: các cách nói khác (thường hiếm, văn viết) gập lại cho đỡ rối. Chưa có: hiện thẳng.
          el.innerHTML = have.size
            ? (ex.length || rel.length ? `<details class="dc-rel"><summary class="small">Cách nói khác · từ điển mở rộng (${ex.slice(0, 3).length + rel.length})</summary>${[...ex.slice(0, 3), ...rel].map(e => bcard(e, true)).join('')}${src}</details>` : '')
            : `${ex.length ? `<div class="dc-title">📖 Từ điển mở rộng</div>${ex.slice(0, 5).map(e => bcard(e)).join('')}` : ''}
            ${rel.length ? `<details class="dc-rel"><summary class="small">Từ liên quan khác (${rel.length})</summary>${rel.map(e => bcard(e, true)).join('')}</details>` : ''}${ex.length || rel.length ? src : ''}`;
        }
        wire(el);
      }).catch(() => { const el = out.querySelector('#tr-big'); if (el && me === seq) el.innerHTML = ''; });
      out.querySelector('#tr-ai-go')?.addEventListener('click', async e => {
        const el = out.querySelector('#tr-ai'); e.target.disabled = true; el.innerHTML = '<p class="muted small">Cô đang tra kỹ…</p>';
        try { const o = await explain(q); if (me !== seq) return; el.innerHTML = aiCard(o); wire(el); el.querySelector('[data-keep]').onclick = () => keep(o.TU, o.PY || '', dir === 'vi' ? q : (o.NGHIA || '').replace(/^1\.\s*/, '').split(/\s*2\./)[0]); }
        catch (err) { el.innerHTML = `<p class="bad small">${esc(String(err.message).slice(0, 140))}</p>`; }
        e.target.disabled = false;
      });
      // 2) Bản dịch máy (cho câu, và cho từ ngoài kho HSK)
      const mt = out.querySelector('#tr-mt');
      try {
        const from = dir === 'vi' ? 'vi' : 'zh-CN', to = dir === 'vi' ? 'zh-CN' : 'vi';
        const r = await translate(q, from, to); if (me !== seq) return;
        const zh = dir === 'vi' ? r.text : q, vi = dir === 'vi' ? q : r.text; let py = r.py;
        const top = hit.exact[0], same = top && (dir === 'vi' ? A.hanOnly(r.text) === top.h : true);
        mt.innerHTML = `<div class="tr-res">${top ? `<div class="small muted">${dir === 'vi' && !same ? 'Dịch máy cho ra từ khác — ưu tiên từ điển ở trên:' : 'Dịch máy:'}</div>` : ''}<div class="${dir === 'vi' ? 'han tr-big' : 'tr-big'}">${esc(r.text)}</div><div class="py" id="tr-mt-py">${esc(py || '')}</div><div id="tr-mt-d" class="small"></div>
          <div class="row"><button class="btn ghost sm" id="tr-say">🔊 Nghe</button><button class="btn ghost sm" id="tr-slow">🐢 Chậm</button><button class="btn ghost sm" id="tr-copy">📋 Chép</button><button class="btn ghost sm" id="tr-keep" title="Lưu vào ngân hàng câu: hôm sau gặp lại trong Shadowing">⭐ Lưu để ôn</button></div>
          <p class="muted small">Dịch bởi ${r.by}. Dịch máy có thể sai sắc thái: từ quan trọng hãy xem từ điển hoặc bấm Tra Hanzii.</p></div>`;
        mt.querySelector('#tr-say').onclick = () => A.speak(zh);
        mt.querySelector('#tr-slow').onclick = () => A.speak(zh, 0.6);
        mt.querySelector('#tr-copy').onclick = async () => { try { await navigator.clipboard.writeText(r.text); A.toast('📋 Đã chép.', 1500); } catch { } };
        mt.querySelector('#tr-keep').onclick = () => keep(zh, py, vi);
        loadBig().then(() => { // đối chiếu từ Google chọn với từ điển: pinyin dự phòng, cấp HSK, các nghĩa
          if (!py || /[\u4e00-\u9fff]/.test(py)) { const p2 = bigPinyin(zh), pe = mt.querySelector('#tr-mt-py'); if (p2 && pe) { py = p2; pe.textContent = p2; } }
          if (dir !== 'vi') return;
          const e = (big.byH.get(A.hanOnly(r.text)) || []).map(entry)[0], el = mt.querySelector('#tr-mt-d'); if (!e || !el) return;
          el.innerHTML = `<span class="dc-tag">${lvTag(e.lv)}</span>${e.cl ? ` <span class="dc-tag">lượng từ <b class="han">${esc(e.cl)}</b></span>` : ''} <span class="muted">Trong từ điển: ${esc(e.senses.slice(0, 4).join(' · '))}</span>`;
        }).catch(() => { });
        if (save1 && dir === 'vi') A.speak(top && !same ? top.h : zh);
        if (save1) { const H = tl(); const i = H.findIndex(x => x.q === q); if (i >= 0) H.splice(i, 1); H.unshift({ q, r: top && dir === 'vi' ? top.h : top ? (top.m || r.text) : r.text, py, dir, at: Date.now() }); H.length = Math.min(H.length, 20); save(); hist(); }
      } catch (e) {
        if (me !== seq) return;
        mt.innerHTML = hit.exact.length || hit.rel.length ? '' : `<p class="bad small">${esc(e.message)}</p>`;
        if (save1 && dir === 'vi' && hit.exact[0]) A.speak(hit.exact[0].h);
      }
    };
    const hist = () => {
      const H = tl(), el = box.querySelector('#tr-hist');
      el.innerHTML = H.length ? `<details><summary class="small muted">🕘 Đã tra gần đây (${H.length})</summary>${H.map((x, i) => `<button class="tr-h" data-i="${i}"><span>${esc(x.q)}</span><span class="${x.dir === 'vi' ? 'han' : ''}">${esc(x.r)}</span></button>`).join('')}</details>` : '';
      el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const x = H[+b.dataset.i]; ta.value = x.q; dir = x.dir; label(); run(false); });
    };
    hist();
    box.querySelector('#tr-swap').onclick = () => { dir = dir === 'vi' ? 'zh' : 'vi'; S.trDir = dir; save(); label(); const res = out.querySelector('.dc-h')?.textContent || out.querySelector('.tr-big')?.textContent; if (res && dir === 'zh' === hasHan(res)) { ta.value = res; run(); } };
    box.querySelector('#tr-go').onclick = () => run();
    box.querySelector('#tr-clear').onclick = () => { ta.value = ''; out.innerHTML = ''; ta.focus(); };
    ta.oninput = () => { clearTimeout(tmr); tmr = setTimeout(() => run(false), 900); };
    ta.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); clearTimeout(tmr); run(); } if (e.key === 'Escape') $('#fb-panel')?.remove(); };
    box.querySelector('#tr-mic').onclick = async () => {
      const b = box.querySelector('#tr-mic');
      if (document.body.classList.contains('listening')) return A.finishListen();
      if (!A.hasMic && !A.voice?.whisperReady?.()) return A.toast(A.micHelp('unsupported'));
      b.textContent = '👂 Đang nghe… chạm để xong';
      const r = await A.listen(t => ta.value = t, dir === 'vi' ? 'vi-VN' : 'zh-CN');
      b.textContent = '🎤 Nói';
      if (r.text) { ta.value = r.text; run(); } else if (r.error) A.toast(A.micHelp(r.error));
    };
    setTimeout(() => ta.focus(), 50);
  }

  /* ---------- Gửi ghi chú tới nơi AI lập trình đọc được ----------
     Ghi chú nằm trong bộ nhớ của máy đang học; GitHub Pages chỉ chứa trang web, KHÔNG tự nhận dữ liệu. Muốn tới chỗ sửa phải gửi đi.
     Repo suy ra từ địa chỉ GitHub Pages (<chủ>.github.io/<repo>/), nên bản nhân bản tự trỏ đúng repo của nó. Issue là CÔNG KHAI (có dòng nhắc ngay dưới nút).
     Mỗi ghi chú kèm dấu <!-- fb:<thời điểm> --> (không hiện khi đọc). Trạng thái một ghi chú:
       chưa gửi → sent (đã bấm gửi, CHƯA chắc tới) → issue = số issue (GitHub xác nhận có) → done + fixedAt (issue đã đóng = đã sửa).
     Không bao giờ ghi "đã gửi" khi chưa thấy ghi chú trên GitHub: người học bấm nút rồi quên bấm Create là chuyện thường. */
  const REPO = (() => { const m = location.hostname.match(/^([^.]+)\.github\.io$/), r = location.pathname.split('/')[1]; return m && r ? `${m[1]}/${r}` : 'KietDes/HocTiengTrung'; })();
  const device = () => { const u = navigator.userAgent; return `${/iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : 'Máy tính'} ${innerWidth}×${innerHeight} · bản ${document.querySelector('script[src*="feedback.js"]')?.src.split('v=')[1] || '?'}`; };
  const unsent = () => list().filter(x => !x.done && !x.issue);
  /** Một lượt gửi: các ghi chú chưa sửa mà GitHub chưa xác nhận, vừa đủ dài cho một địa chỉ (dài quá GitHub từ chối). */
  function batch() {
    const L = unsent().sort((a, b) => a.at - b.at), foot = `\n_${device()}_`, pick = []; let body = '';
    for (const x of L) {
      const line = `${pick.length + 1}. [${stamp(x.at)}] ${x.page}${x.step ? ' › ' + x.step : ''} (${x.hash})${x.shown ? ` — đang hiện: "${x.shown}"` : ''}\n   ${x.text.replace(/\n/g, '\n   ').slice(0, 500)} <!-- fb:${x.at} -->\n`;
      if (pick.length && encodeURIComponent(body + line + foot).length > 5200) break;
      body += line; pick.push(x);
    }
    const d = new Date(), title = `Góp ý khi học ${pad(d.getDate())}/${pad(d.getMonth() + 1)} (${pick.length} mục)`;
    return { pick, left: L.length - pick.length, title, url: `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body + foot)}` };
  }
  /* Hỏi GitHub (API công khai, không cần đăng nhập): ghi chú nào đã nằm trong một issue → "đã gửi #N";
     issue do CHỦ REPO tạo và đã đóng (không phải "not planned"/trùng) → "đã sửa". Trả về số ghi chú vừa đổi trạng thái. */
  let checking = null;
  function checkIssues(minGap = 6 * 36e5) {
    const wait = list().filter(x => !x.done && (x.sent || x.issue));
    if (!wait.length || Date.now() - (S.fbChecked || 0) < minGap) return Promise.resolve(0);
    return checking ||= (async () => {
      S.fbChecked = Date.now(); save();
      try {
        const r = await fetch(`https://api.github.com/repos/${REPO}/issues?state=all&per_page=50&sort=updated&direction=desc&t=${Date.now()}`); if (!r.ok) return 0;
        const owner = REPO.split('/')[0].toLowerCase(), iss = (await r.json()).filter(i => !i.pull_request);
        let got = 0, fixed = 0;
        for (const x of wait) {
          const hit = iss.filter(i => (i.body || '').includes(`fb:${x.at} `)); if (!hit.length) continue;
          if (!x.issue) { x.issue = hit[0].number; got++; }
          if (hit.some(i => i.state === 'closed' && !['not_planned', 'duplicate'].includes(i.state_reason) && i.user?.login?.toLowerCase() === owner)) { x.done = true; x.fixedAt = Date.now(); fixed++; }
        }
        if (got || fixed) { save(); render(); draw(); }
        if (fixed) A.toast(`✅ ${fixed} góp ý của bạn đã được sửa. Xem trong 💬 → 📝 Ghi lỗi.`, 6000);
        else if (got) A.toast(`📤 GitHub đã nhận ${got} ghi chú. Lần tới chỉ cần nói "sửa feedback".`, 5000);
        return got + fixed;
      } catch { return 0; } finally { checking = null; }
    })();
  }
  /* Sau khi bấm gửi: người học sang GitHub bấm Create rồi quay lại → kiểm tra vài lần (GitHub trả kết quả chậm tới 1 phút). */
  let watch = 0;
  function watchSent() {
    clearTimeout(watch); let n = 0;
    const tick = async () => {
      if (document.hidden) return; // đang ở trang GitHub: đợi quay lại (visibilitychange gọi lại)
      await checkIssues(0); drawSend();
      if (list().some(x => !x.done && x.sent && !x.issue) && ++n < 6) watch = setTimeout(tick, [5, 15, 30, 45, 60][n - 1] * 1000);
    };
    watch = setTimeout(tick, 4000);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && list().some(x => !x.done && x.sent && !x.issue && Date.now() - x.sent < 864e5)) watchSent(); });

  /* ---------- 📝 Ghi lỗi ---------- */
  function feedbackTab(box) {
    const ctx = where(), at = Date.now();
    box.innerHTML = `<p class="small muted fb-ctx">📍 ${esc(ctx.page)}${ctx.step ? ' › ' + esc(ctx.step) : ''}${ctx.shown ? ` · đang hiện: <span class="han">${esc(ctx.shown)}</span>` : ''}<br>🕒 ${stamp(at)}</p>
      <textarea id="fb-text" rows="3" placeholder="Lỗi gì? Ví dụ: câu 2 đọc sai từ, nút không bấm được…"></textarea>
      <div class="row"><button class="btn sm" id="fb-save">Lưu ghi chú</button><span class="small muted">Ctrl+Enter để lưu</span></div>
      <div id="fb-send-box"></div>
      <div id="fb-list"></div>`;
    const ta = box.querySelector('#fb-text'); if (!list().length) ta.focus();
    const add = () => {
      const text = ta.value.trim(); if (!text) return ta.focus();
      list().push({ at: Math.max(Date.now(), ...list().map(x => x.at + 1)), ...ctx, text, done: false }); save(); ta.value = ''; draw(); render();
      A.toast('✅ Đã ghi vào máy này. Học xong bấm "📤 Gửi để sửa" để ghi chú tới chỗ sửa.', 3500);
    };
    box.querySelector('#fb-save').onclick = add;
    ta.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) add(); if (e.key === 'Escape') $('#fb-panel')?.remove(); };
    draw();
    if (list().some(x => !x.done && x.sent && !x.issue)) watchSent(); else checkIssues(5 * 6e4);
  }

  /* Khối gửi: MỘT nút chính (link thật tới GitHub — không dùng window.open vì dễ bị chặn cửa sổ bật lên), hai cách phụ. */
  function drawSend() {
    const box = $('#fb-send-box'); if (!box) return;
    const und = list().filter(x => !x.done), un = unsent(), pend = un.filter(x => x.sent), on = und.length - un.length;
    if (!und.length) return box.innerHTML = list().length ? '<p class="small good fb-state">✅ Mọi ghi chú đã được sửa.</p>' : '';
    const b = batch(), md = () => toMd(list().filter(x => !x.done));
    box.innerHTML = `<div class="fb-send">
      ${un.length ? `<p class="small fb-state"><b class="${pend.length ? 'warn' : 'bad'}">${pend.length ? `⏳ ${pend.length} ghi chú đã bấm gửi nhưng GitHub chưa nhận` : `${un.length} ghi chú mới chỉ nằm trong máy này`}</b>${pend.length ? ' — ở trang GitHub phải bấm nút xanh <b>Create</b> mới xong. Bấm gửi lại nếu lỡ đóng trang.' : ', chưa tới chỗ sửa.'}</p>
        <a class="btn fb-go" id="fb-send" target="_blank" rel="noopener" href="${esc(b.url)}">📤 Gửi ${b.pick.length} ghi chú để sửa</a>
        <p class="small muted">Mở GitHub với nội dung điền sẵn → bấm nút xanh <b>Create</b> (lần đầu cần đăng nhập GitHub).${b.left ? ` Còn ${b.left} ghi chú: gửi xong bấm lần nữa.` : ''} Trang đó công khai, đừng ghi thông tin riêng tư.</p>`
        : `<p class="small good fb-state">📤 ${on} ghi chú đã tới GitHub, đang chờ sửa. Vào chỗ lập trình nói "sửa feedback" là được.</p>`}
      <div class="row fb-alt"><span class="small muted">${un.length ? 'Không dùng GitHub trên máy này?' : 'Gửi thêm cách khác:'}</span>${navigator.share ? '<button class="btn ghost sm" id="fb-share">📲 Chia sẻ</button>' : '<button class="btn ghost sm" id="fb-dl">⬇ Tải file</button>'}<button class="btn ghost sm" id="fb-copy">📋 Sao chép</button></div></div>`;
    const go = box.querySelector('#fb-send');
    if (go) go.onclick = () => { b.pick.forEach(x => x.sent = Date.now()); save(); setTimeout(() => { drawSend(); draw(); watchSent(); }, 600); };
    const copy = async () => {
      try { await navigator.clipboard.writeText(md()); } catch { const t = document.createElement('textarea'); t.value = md(); document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
      A.toast('📋 Đã sao chép. Dán vào khung chat với AI lập trình.', 3500);
    };
    box.querySelector('#fb-copy').onclick = copy;
    const sh = box.querySelector('#fb-share');
    if (sh) sh.onclick = () => navigator.share({ title: `Góp ý khi học (${und.length})`, text: md() }).catch(e => { if (e?.name !== 'AbortError') copy(); });
    const dl = box.querySelector('#fb-dl');
    if (dl) dl.onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([md()], { type: 'text/markdown' })); a.download = `gop-y-${A.dateKey()}.md`; a.click(); };
  }

  function draw() {
    drawSend();
    const box = $('#fb-list'); if (!box) return;
    const L = list().map((x, i) => ({ ...x, i })).sort((a, b) => a.done - b.done || b.at - a.at);
    const tag = x => x.done ? (x.fixedAt ? ' · <b class="good">✅ đã sửa</b>' : '') : x.issue ? ` · <b class="good">📤 đã gửi #${x.issue}</b>` : x.sent ? ' · <b class="warn">⏳ chưa tới GitHub</b>' : ' · <b class="bad">chưa gửi</b>';
    box.innerHTML = L.length ? L.map(x => `<div class="fb-item ${x.done ? 'done' : ''}"><div class="small muted">${stamp(x.at)} · ${esc(x.page)}${x.step ? ' › ' + esc(x.step) : ''}${x.shown ? ` · <span class="han">${esc(x.shown)}</span>` : ''}${tag(x)}</div>
      <div>${esc(x.text)}</div><div class="fb-act"><button class="link" data-done="${x.i}">${x.done ? '↺ Chưa sửa' : '✓ Đã sửa'}</button> <button class="link" data-del="${x.i}">🗑 Xóa</button></div></div>`).join('')
      : '<p class="small muted">Chưa có ghi chú nào.</p>';
    box.querySelectorAll('[data-done]').forEach(b => b.onclick = () => { const x = list()[+b.dataset.done]; x.done = !x.done; if (!x.done) delete x.fixedAt; save(); draw(); render(); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (!confirm('Xóa ghi chú này?')) return; list().splice(+b.dataset.del, 1); save(); draw(); render(); });
  }

  function toMd(L) {
    if (!L.length) return '';
    return `# Góp ý khi học (${L.length})\n\n` + L.sort((a, b) => a.at - b.at).map((x, i) =>
      `${i + 1}. [${stamp(x.at)}] ${x.page}${x.step ? ' › ' + x.step : ''} (${x.hash})${x.shown ? ` — đang hiện: "${x.shown}"` : ''}\n   ${x.text.replace(/\n/g, '\n   ')}`).join('\n');
  }

  A.feedback = { list, toMd, open: () => toggle('fb'), unsent, batch, check: checkIssues, repo: REPO };
  setTimeout(checkIssues, 5000);
  A.translate = translate; A.dictLookup = lookup;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render); else render();
})();
