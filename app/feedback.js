/* Bong bóng 💬 luôn hiện ở góc màn hình, hai thẻ:
   🌐 Dịch — giống Google Dịch, Việt ⇄ Trung giản thể: tự nhận chiều dịch, có pinyin, đọc to, nói thay gõ, lưu câu để ôn (Shadowing hôm sau).
   📝 Ghi lỗi — gặp lỗi lúc học → gõ vài chữ. Tự ghi kèm: trang, phần buổi học, nội dung đang hiện, ngày giờ phút (S.feedback).
   Lần làm việc sau: 📝 → "Sao chép" rồi dán cho AI sửa. */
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

  function render() {
    let b = $('#fb-btn');
    if (!b) {
      b = document.createElement('button'); b.id = 'fb-btn'; b.title = 'Dịch Việt ⇄ Trung · Ghi lỗi';
      b.onclick = () => toggle(); document.body.appendChild(b);
    }
    const n = list().filter(x => !x.done).length;
    b.innerHTML = `💬${n ? `<b>${n}</b>` : ''}`;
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
  function translateTab(box) {
    let dir = S.trDir || 'vi'; // ngôn ngữ nguồn: 'vi' | 'zh'
    box.innerHTML = `<div class="tr-dir"><b id="tr-from"></b><button class="icon" id="tr-swap" title="Đổi chiều">⇄</button><b id="tr-to"></b></div>
      <div class="tr-in"><textarea id="tr-text" rows="3" placeholder="Gõ hoặc nói tiếng Việt / 中文… (tự nhận ngôn ngữ)"></textarea>
        <div class="row"><button class="btn ghost sm" id="tr-mic">🎤 Nói</button><button class="btn ghost sm" id="tr-clear">Xóa</button><button class="btn sm" id="tr-go">Dịch</button></div></div>
      <div class="tr-out" id="tr-out"></div>
      <div id="tr-hist"></div>`;
    const ta = box.querySelector('#tr-text'), out = box.querySelector('#tr-out');
    const label = () => { box.querySelector('#tr-from').textContent = dir === 'vi' ? '🇻🇳 Tiếng Việt' : '🇨🇳 中文 (giản thể)'; box.querySelector('#tr-to').textContent = dir === 'vi' ? '🇨🇳 中文 (giản thể)' : '🇻🇳 Tiếng Việt'; };
    label();
    let tmr = null, seq = 0;
    const run = async (save1 = true) => {
      const q = ta.value.trim(); if (!q) { out.innerHTML = ''; return; }
      if (hasHan(q) !== (dir === 'zh')) { dir = hasHan(q) ? 'zh' : 'vi'; label(); } // tự nhận chiều dịch
      const me = ++seq; out.innerHTML = '<p class="muted small">Đang dịch…</p>';
      try {
        const from = dir === 'vi' ? 'vi' : 'zh-CN', to = dir === 'vi' ? 'zh-CN' : 'vi';
        const r = await translate(q, from, to); if (me !== seq) return;
        const zh = dir === 'vi' ? r.text : q, vi = dir === 'vi' ? q : r.text, py = r.py;
        const w = A.D.words.find(x => x.h === A.hanOnly(zh));
        out.innerHTML = `<div class="tr-res"><div class="${dir === 'vi' ? 'han tr-big' : 'tr-big'}">${esc(r.text)}</div>${py ? `<div class="py">${esc(py)}</div>` : ''}
          <div class="row"><button class="btn ghost sm" id="tr-say">🔊 Nghe</button><button class="btn ghost sm" id="tr-slow">🐢 Chậm</button><button class="btn ghost sm" id="tr-copy">📋 Chép</button><button class="btn ghost sm" id="tr-keep" title="Lưu vào ngân hàng câu: hôm sau gặp lại trong Shadowing">⭐ Lưu để ôn</button></div>
          ${w ? `<p class="small">📚 Có trong từ vựng HSK ${w.lv}: <b class="han">${esc(w.h)}</b> ${esc(w.p)} — ${esc(w.m)} <button class="link" id="tr-card">Xem thẻ</button></p>` : ''}
          <p class="muted small">Dịch bởi ${r.by}${A.hanOnly(zh).length > 0 ? ' · bấm 🔊 rồi đọc theo' : ''}</p></div>`;
        out.querySelector('#tr-say').onclick = () => A.speak(zh);
        out.querySelector('#tr-slow').onclick = () => A.speak(zh, 0.6);
        out.querySelector('#tr-copy').onclick = async () => { try { await navigator.clipboard.writeText(r.text); A.toast('📋 Đã chép.', 1500); } catch { } };
        out.querySelector('#tr-keep').onclick = () => {
          const L = (S.talkReview ||= []); if (!L.some(x => x.zh === zh)) L.push({ zh, py: dir === 'vi' ? py : py, vi, box: 0, due: new Date(new Date().toDateString()).getTime() + 864e5, added: Date.now(), src: 'dich' });
          save(); A.toast('⭐ Đã lưu. Ngày mai câu này xuất hiện trong phần Shadowing.', 2500);
        };
        out.querySelector('#tr-card')?.addEventListener('click', () => { $('#fb-panel')?.remove(); A.wordModal(w); });
        if (dir === 'vi') A.speak(zh);
        if (save1) { const H = tl(); const i = H.findIndex(x => x.q === q); if (i >= 0) H.splice(i, 1); H.unshift({ q, r: r.text, py, dir, at: Date.now() }); H.length = Math.min(H.length, 20); save(); hist(); }
      } catch (e) { if (me === seq) out.innerHTML = `<p class="bad small">${esc(e.message)}</p>`; }
    };
    const hist = () => {
      const H = tl(), el = box.querySelector('#tr-hist');
      el.innerHTML = H.length ? `<details><summary class="small muted">🕘 Đã dịch gần đây (${H.length})</summary>${H.map((x, i) => `<button class="tr-h" data-i="${i}"><span>${esc(x.q)}</span><span class="${x.dir === 'vi' ? 'han' : ''}">${esc(x.r)}</span></button>`).join('')}</details>` : '';
      el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const x = H[+b.dataset.i]; ta.value = x.q; dir = x.dir; label(); run(false); });
    };
    hist();
    box.querySelector('#tr-swap').onclick = () => { dir = dir === 'vi' ? 'zh' : 'vi'; S.trDir = dir; save(); label(); const res = out.querySelector('.tr-big')?.textContent; if (res) { ta.value = res; run(); } };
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

  /* ---------- 📝 Ghi lỗi ---------- */
  function feedbackTab(box) {
    const ctx = where(), at = Date.now();
    box.innerHTML = `<p class="small muted fb-ctx">📍 ${esc(ctx.page)}${ctx.step ? ' › ' + esc(ctx.step) : ''}${ctx.shown ? ` · đang hiện: <span class="han">${esc(ctx.shown)}</span>` : ''}<br>🕒 ${stamp(at)}</p>
      <textarea id="fb-text" rows="3" placeholder="Lỗi gì? Ví dụ: câu 2 đọc sai từ, nút không bấm được…"></textarea>
      <div class="row"><button class="btn sm" id="fb-save">Lưu ghi chú</button><span class="small muted">Ctrl+Enter để lưu</span></div>
      <div id="fb-list"></div>
      <div class="row fb-foot"><button class="btn ghost sm" id="fb-copy">📋 Sao chép lỗi chưa sửa</button><button class="btn ghost sm" id="fb-dl">⬇ Tải file</button></div>`;
    const ta = box.querySelector('#fb-text'); ta.focus();
    const add = () => {
      const text = ta.value.trim(); if (!text) return ta.focus();
      list().push({ at, ...ctx, text, done: false }); save(); ta.value = ''; draw(); render();
      A.toast('✅ Đã ghi. Lần sau bấm 💬 → 📝 → Sao chép rồi dán cho AI sửa.', 2500);
    };
    box.querySelector('#fb-save').onclick = add;
    ta.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) add(); if (e.key === 'Escape') $('#fb-panel')?.remove(); };
    box.querySelector('#fb-copy').onclick = async () => {
      const md = toMd(list().filter(x => !x.done));
      if (!md) return A.toast('Không có lỗi nào chưa sửa.');
      try { await navigator.clipboard.writeText(md); A.toast('📋 Đã sao chép. Dán vào khung chat với AI.'); }
      catch { const t = document.createElement('textarea'); t.value = md; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); A.toast('📋 Đã sao chép.'); }
    };
    box.querySelector('#fb-dl').onclick = () => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([toMd(list()) || '(trống)'], { type: 'text/markdown' }));
      a.download = `gop-y-${A.dateKey()}.md`; a.click();
    };
    draw();
  }

  function draw() {
    const box = $('#fb-list'); if (!box) return;
    const L = list().map((x, i) => ({ ...x, i })).sort((a, b) => a.done - b.done || b.at - a.at);
    box.innerHTML = L.length ? L.map(x => `<div class="fb-item ${x.done ? 'done' : ''}"><div class="small muted">${stamp(x.at)} · ${esc(x.page)}${x.step ? ' › ' + esc(x.step) : ''}${x.shown ? ` · <span class="han">${esc(x.shown)}</span>` : ''}</div>
      <div>${esc(x.text)}</div><div class="fb-act"><button class="link" data-done="${x.i}">${x.done ? '↺ Chưa sửa' : '✓ Đã sửa'}</button> <button class="link" data-del="${x.i}">🗑 Xóa</button></div></div>`).join('')
      : '<p class="small muted">Chưa có ghi chú nào.</p>';
    box.querySelectorAll('[data-done]').forEach(b => b.onclick = () => { const x = list()[+b.dataset.done]; x.done = !x.done; save(); draw(); render(); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (!confirm('Xóa ghi chú này?')) return; list().splice(+b.dataset.del, 1); save(); draw(); render(); });
  }

  function toMd(L) {
    if (!L.length) return '';
    return `# Góp ý khi học (${L.length})\n\n` + L.sort((a, b) => a.at - b.at).map((x, i) =>
      `${i + 1}. [${stamp(x.at)}] ${x.page}${x.step ? ' › ' + x.step : ''} (${x.hash})${x.shown ? ` — đang hiện: "${x.shown}"` : ''}\n   ${x.text.replace(/\n/g, '\n   ')}`).join('\n');
  }

  A.feedback = { list, toMd, open: () => toggle('fb') };
  A.translate = translate;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render); else render();
})();
