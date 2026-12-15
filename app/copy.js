/* Trang "Chép chữ": bài 30/50/100/200 chữ theo chủ đề, Hán tự to, pinyin + nghĩa nhỏ bên dưới,
   nghe từng câu hoặc cả bài, in ra giấy, và (nếu đã kết nối AI) tạo bài mới không giới hạn.
   Dữ liệu: data/copy-passages.json (nạp lười khi mở trang). Bài AI lưu localStorage.hanhocCopyAI. */
(() => {
  const H = window.HanHoc; if (!H) return;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const st = Object.assign({ topic: 'Đời sống', len: 30, idx: 0, size: 40, hidePy: false, hideVi: false, rate: 0.8 }, JSON.parse(localStorage.hanhocCopy || '{}'));
  const save = () => localStorage.hanhocCopy = JSON.stringify(st);
  let data = null, playing = false;
  const aiItems = () => JSON.parse(localStorage.hanhocCopyAI || '[]');
  const all = () => [...(data || []), ...aiItems()];
  const list = () => all().filter(p => p.topic === st.topic && p.len === st.len);
  const chars = p => p.s.map(x => x[0]).join('').replace(/[^一-鿿]/g, '').length;

  function page() {
    if (!data) { fetch('../data/copy-passages.json?v=1').then(r => r.json()).then(d => { data = d; if (H.page === 'copy') mount(); }).catch(() => { $('#view').innerHTML = '<article class="card">Không tải được bài chép. Kiểm tra mạng rồi tải lại.</article>'; }); return '<article class="card">Đang tải bài chép…</article>'; }
    const topics = [...new Set(all().map(p => p.topic))], items = list(), p = items[Math.min(st.idx, items.length - 1)];
    return `<div class="page-lead no-print"><div><p class="eyebrow">CHÉP CHỮ · NHÌN VÀ VIẾT VÀO VỞ</p><h2>Chọn chủ đề, nhìn chữ to, chép lại.</h2><p>Bấm vào một câu để nghe câu đó; "Đọc cả bài" để nghe toàn bộ.</p></div></div>
<article class="card no-print"><div class="topic-list">${topics.map(t => `<button class="chip ${t === st.topic ? 'on' : ''}" data-topic="${esc(t)}">${esc(t)}</button>`).join('')}</div>
<div class="row copy-tools"><div class="seg">${[30, 50, 100, 200].map(n => `<button class="chip ${n === st.len ? 'on' : ''}" data-len="${n}">${n} chữ</button>`).join('')}</div>
${items.length > 1 ? `<select id="copy-pick">${items.map((x, i) => `<option value="${i}" ${i === st.idx ? 'selected' : ''}>${esc(x.title)}${x.ai ? ' ✨' : ''}</option>`).join('')}</select>` : ''}
<label>Cỡ chữ <input id="copy-size" type="range" min="26" max="72" step="2" value="${st.size}"></label>
<label><input type="checkbox" id="copy-py" ${st.hidePy ? 'checked' : ''}> Ẩn pinyin</label><label><input type="checkbox" id="copy-vi" ${st.hideVi ? 'checked' : ''}> Ẩn nghĩa</label></div>
<div class="row"><button class="btn" id="copy-play">🔊 Đọc cả bài</button><label>Tốc độ <select id="copy-rate">${[[0.6, 'Rất chậm'], [0.8, 'Chậm'], [1, 'Tự nhiên']].map(([v, t]) => `<option value="${v}" ${+st.rate === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label><button class="btn secondary" onclick="window.print()">🖨 In bài</button><button class="btn secondary" id="copy-ai">✨ Tạo bài mới bằng AI</button></div><p id="copy-status" class="muted"></p></article>
${p ? `<article id="copy-sheet" class="card copy-sheet ${st.hidePy ? 'hide-py' : ''} ${st.hideVi ? 'hide-vi' : ''}" style="--copy-size:${st.size}px"><header><h2 class="copy-zh">${esc(p.title)}</h2><small>${esc(p.topic)} · ${chars(p)} chữ Hán${p.ai ? ' · bài AI ' + esc(p.ai) : ''}</small></header>
${p.s.map((x, i) => `<div class="copy-line" data-i="${i}" title="Bấm để nghe câu này"><div class="copy-zh">${esc(x[0])}</div><div class="copy-py">${esc(x[1])}</div><div class="copy-vi">${esc(x[2])}</div></div>`).join('')}</article>`
        : '<article class="card">Chưa có bài cho lựa chọn này. Bấm ✨ để AI tạo bài mới.</article>'}`;
  }

  const zhOnly = t => t.replace(/^[^：:]{1,6}[：:]/, '');
  function playAll() {
    const lines = [...document.querySelectorAll('.copy-line')], p = list()[st.idx];
    if (playing) { playing = false; speechSynthesis.cancel(); lines.forEach(l => l.classList.remove('now')); $('#copy-play').textContent = '🔊 Đọc cả bài'; return; }
    playing = true; $('#copy-play').textContent = '⏹ Dừng';
    const step = i => {
      lines.forEach(l => l.classList.toggle('now', +l.dataset.i === i));
      if (!playing || i >= p.s.length) { playing = false; lines.forEach(l => l.classList.remove('now')); if ($('#copy-play')) $('#copy-play').textContent = '🔊 Đọc cả bài'; return; }
      lines[i]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      H.speak(zhOnly(p.s[i][0]), st.rate, { onend: () => setTimeout(() => step(i + 1), 350) });
    };
    step(0);
  }

  async function aiNew() {
    if (!window.HanAI?.ask) return;
    const s = $('#copy-status'); s.textContent = '✨ AI đang viết bài mới…';
    const sys = 'Bạn viết bài luyện chép chữ Hán cho người Việt. Chỉ trả về JSON hợp lệ, không markdown.';
    const prompt = `Viết một đoạn ${st.len > 50 ? 'văn hoặc hội thoại' : 'văn ngắn'} khoảng ${st.len} chữ Hán, chủ đề "${st.topic}", trình độ HSK ${H.state.level}, tự nhiên, đời thường, khác với các bài phổ biến. Chia thành câu. JSON: {"title":"tiêu đề tiếng Trung","s":[["câu Hán tự","pinyin có dấu thanh","nghĩa tiếng Việt"],...]}`;
    try {
      const txt = await window.HanAI.ask(sys, prompt), j = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
      if (!j.title || !Array.isArray(j.s) || !j.s.length) throw Error('AI trả về sai định dạng');
      const items = aiItems(); items.push({ topic: st.topic, len: st.len, title: j.title, s: j.s.filter(x => Array.isArray(x) && x[0]).map(x => [String(x[0]), String(x[1] || ''), String(x[2] || '')]), ai: new Date().toLocaleDateString('vi-VN') });
      localStorage.hanhocCopyAI = JSON.stringify(items); st.idx = list().length - 1; save(); mount();
    } catch (e) { s.textContent = '⚠️ ' + (/khóa|key/i.test(e.message) ? 'Cần kết nối AI trước (trang "Nói chuyện với AI" → ⚙️).' : e.message); }
  }

  function mount() {
    const v = $('#view'); v.innerHTML = page(); if (!data) return;
    document.querySelectorAll('[data-topic]').forEach(b => b.onclick = () => { st.topic = b.dataset.topic; st.idx = 0; save(); mount(); });
    document.querySelectorAll('[data-len]').forEach(b => b.onclick = () => { st.len = +b.dataset.len; st.idx = 0; save(); mount(); });
    $('#copy-pick') && ($('#copy-pick').onchange = e => { st.idx = +e.target.value; save(); mount(); });
    $('#copy-size').oninput = e => { st.size = +e.target.value; save(); $('#copy-sheet')?.style.setProperty('--copy-size', st.size + 'px'); };
    $('#copy-py').onchange = e => { st.hidePy = e.target.checked; save(); $('#copy-sheet')?.classList.toggle('hide-py', st.hidePy); };
    $('#copy-vi').onchange = e => { st.hideVi = e.target.checked; save(); $('#copy-sheet')?.classList.toggle('hide-vi', st.hideVi); };
    $('#copy-rate').onchange = e => { st.rate = +e.target.value; save(); };
    $('#copy-play').onclick = playAll;
    $('#copy-ai').onclick = aiNew;
    document.querySelectorAll('.copy-line').forEach(l => l.onclick = () => H.speak(zhOnly(list()[st.idx].s[+l.dataset.i][0]), st.rate));
  }

  // Đăng ký trang ngay sau "Viết"
  const i = H.pages.findIndex(p => p[0] === 'write');
  if (!H.pages.some(p => p[0] === 'copy')) H.pages.splice(i + 1, 0, ['copy', '✍', 'Chép chữ']);
  const prev = H.afterRender;
  H.afterRender = () => { if (H.page === 'copy') { playing = false; mount(); } prev && prev(); };
  H.render();
})();
