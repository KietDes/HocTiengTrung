/* Chép đoạn văn: chọn chủ đề + số chữ → AI viết một bài ngắn đúng cấp HSK (không có AI thì lấy bài mẫu).
   Mỗi từ hiện chữ Hán, pinyin (chạm để nghe) và nghĩa nhỏ bên dưới. Chép lần lượt từng chữ bằng cách tô theo mẫu.
   Lưu tối đa 3 bài để hôm sau chép tiếp; lưu bài thứ 4 phải chọn một bài để xóa. */
(() => {
  'use strict';
  const A = window.App;
  const { $, esc, S, save, sleep } = A;
  const MAX_SAVED = 3;
  const TOPICS = ['Đời sống', 'Truyền thông', 'Marketing', 'Kinh doanh', 'Dạy học', 'Du lịch', 'Thể thao', 'Mua sắm', 'Ẩm thực & trồng cây'];
  const LENS = [30, 50, 100, 150, 200];
  const isHan = c => /[\u4e00-\u9fff]/.test(c);
  let cur = null, topic = TOPICS[0], len = 50, bank = null, busy = false;

  /* ---------- Từ điển cho bài mẫu ---------- */
  let dict = null;
  const lookup = h => {
    if (!dict) { dict = new Map(); for (const w of A.D.words) if (!dict.has(w.h)) dict.set(w.h, w); }
    return dict.get(h);
  };
  const short = m => String(m || '').split(/[;；·,]/)[0].trim().slice(0, 18);
  function toWords(sentence) {
    const s = String(sentence).replace(/\s+/g, ''), out = [];
    for (let i = 0; i < s.length;) {
      if (!isHan(s[i])) { if (out.length) out[out.length - 1][0] += s[i]; else out.push([s[i], '', '']); i++; continue; }
      let n = Math.min(4, s.length - i);
      while (n > 1 && !lookup(s.slice(i, i + n))) n--;
      const h = s.slice(i, i + n), w = lookup(h);
      out.push([h, w?.p || '', w ? short(w.m) : '']); i += n;
    }
    return out;
  }
  async function fromBank() {
    if (!bank?.length) bank = await fetch('../data/copy-passages.json?v=27').then(r => r.json()).catch(() => []); /* tải hỏng thì lần sau thử lại, không nhớ mãi danh sách rỗng */
    const pool = bank.filter(b => b.topic === topic);
    const best = (pool.length ? pool : bank).slice().sort((a, b) => Math.abs(a.len - len) - Math.abs(b.len - len))[0];
    if (!best) throw Error('Không tải được bài mẫu.');
    return { title: best.title, tvi: '', topic, sents: best.s.map(([zh, py, vi]) => ({ w: toWords(zh), py, vi })), offline: true };
  }

  /* ---------- AI viết bài ---------- */
  async function fromAI() {
    const sys = `Bạn là giáo viên tiếng Trung, viết bài chép chữ cho người Việt học HSK ${S.level}.
Viết MỘT đoạn văn kể một chuyện cụ thể, có ý nghĩa (ví dụ một ngày làm việc, một chuyến đi), khoảng ${len} chữ Hán, chủ đề "${topic}", chỉ dùng từ HSK 1–${S.level}. Chia thành nhiều câu ngắn (mỗi câu 6–18 chữ), câu tự nhiên như người Trung Quốc viết, dấu câu toàn chiều rộng (，。！？).
Chỉ trả về JSON hợp lệ, không markdown, theo mẫu:
{"title":"<tiêu đề tiếng Trung>","tvi":"<nghĩa tiêu đề>","sents":[{"w":[["我","wǒ","tôi"],["喜欢","xǐhuan","thích"],["。","",""]],"vi":"<dịch cả câu>"}]}
Mỗi phần tử trong "w" là một TỪ (không phải từng chữ): [chữ Hán, pinyin có dấu đúng ngữ cảnh, nghĩa tiếng Việt ngắn trong câu]. Dấu câu gắn thành phần tử riêng với pinyin và nghĩa rỗng.`;
    const txt = await A.ask([{ role: 'user', content: `Chủ đề: ${topic}. Độ dài: ${len} chữ.` }], { sys, max: Math.min(6000, 600 + len * 22), timeout: 45000 });
    const j = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
    const sents = (j.sents || []).map(s => ({
      vi: String(s.vi || ''),
      w: (s.w || []).filter(x => Array.isArray(x) && x[0]).map(([h, p, v]) => [String(h).replace(/,/g, '，').replace(/\./g, '。').replace(/\?/g, '？').replace(/!/g, '！'), String(p || ''), String(v || '')]),
    })).filter(s => s.w.length);
    // gộp dấu câu vào từ đứng trước cho gọn
    sents.forEach(s => { const out = []; s.w.forEach(x => { if (!isHan(x[0]) && out.length) out[out.length - 1] = [out[out.length - 1][0] + x[0], out[out.length - 1][1], out[out.length - 1][2]]; else out.push(x); }); s.w = out; });
    if (!sents.length) throw Error('AI trả về bài rỗng.');
    return { title: String(j.title || ''), tvi: String(j.tvi || ''), topic, sents };
  }

  /* ---------- Cập nhật chủ đề bằng AI ---------- */
  const hasAI = () => !!(S.ai.key || S.ai.backup?.key || S.ai.provider === 'cloud');
  const fresh = () => S.copyTopics?.list || [];
  async function newTopics() {
    let web = false;
    const today = new Date().toLocaleDateString('vi-VN');
    const sys = `Bạn gợi ý chủ đề bài chép chữ tiếng Trung cho Kiệt, người Việt làm truyền thông/marketing, thích du lịch, thể thao, nấu ăn, trồng cây, đang học HSK ${S.level}. Hôm nay là ${today}.
Đưa ra 6 chủ đề MỚI, cụ thể, viết được bằng từ HSK 1–${S.level}, thuộc 6 lĩnh vực khác nhau. Nếu có công cụ tìm kiếm thì dựa trên chuyện đang được quan tâm ở Trung Quốc và Việt Nam trong tháng này; nếu không thì chọn chuyện đời thường hợp mùa, KHÔNG bịa tin tức. Tránh chính trị, tai nạn, đời tư người nổi tiếng.
Chỉ trả về JSON hợp lệ, không markdown: {"topics":[{"t":"<chủ đề tiếng Việt, tối đa 6 từ>","d":"<một câu tiếng Việt, tối đa 20 từ: bài sẽ kể gì>"}]}`;
    const old = [...TOPICS, ...fresh().map(x => x.t)].join('; ');
    const txt = await A.ask([{ role: 'user', content: `Không lặp lại: ${old}.` }], { sys, max: 1500, timeout: 30000, search: true, onSearched: () => { web = true; } });
    const j = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
    const seen = new Set(TOPICS), list = [];
    for (const x of Array.isArray(j.topics) ? j.topics : []) {
      const t = String(x?.t || '').trim().slice(0, 60); if (!t || seen.has(t)) continue;
      seen.add(t); list.push({ t, d: String(x.d || '').trim().slice(0, 160) });
    }
    if (!list.length) throw Error('AI không đưa ra chủ đề nào.');
    S.copyTopics = { at: Date.now(), web, list: list.slice(0, 6) }; save();
  }

  const chars = p => p.sents.flatMap(s => s.w.flatMap(x => [...x[0]].filter(isHan)));
  const countHan = p => chars(p).length;

  /* ---------- Giao diện ---------- */
  A.renderCopy = function (box) {
    const saved = S.copies ||= [];
    box.innerHTML = `
      ${saved.length ? `<div class="card pad"><h3>📌 Bài đã lưu <span class="muted small">(${saved.length}/${MAX_SAVED})</span></h3><div class="cp-saved">${saved.map((p, i) => {
        const n = countHan(p), done = Math.min(p.pos || 0, n);
        return `<div class="cp-item"><button class="cp-open" data-open="${i}"><b class="han">${esc(p.title)}</b><span class="muted small">${esc(p.topic)} · ${n} chữ · đã chép ${done}/${n}</span><span class="cp-bar"><i style="width:${n ? done / n * 100 : 0}%"></i></span></button><button class="btn ghost sm" data-del="${i}" title="Xóa">🗑</button></div>`;
      }).join('')}</div></div>` : ''}
      <div class="card pad"><h3>✨ Tạo bài mới</h3>
        <div class="cp-tophead"><span class="small muted">Chủ đề</span><button class="icon tip" id="cp-new" aria-label="Cập nhật chủ đề bằng AI"><span id="cp-new-i">🔄</span><span class="tip-l" aria-hidden="true">Cập nhật chủ đề bằng AI</span></button></div>
        <div class="chips" id="cp-topic">${fresh().map(x => `<button class="chip tip ai ${x.t === topic ? 'on' : ''}" data-t="${esc(x.t)}">✨ ${esc(x.t)}${x.d ? `<span class="tip-l">${esc(x.d)}</span>` : ''}</button>`).join('')}${TOPICS.map(t => `<button class="chip ${t === topic ? 'on' : ''}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
        <p class="small muted" id="cp-tmsg">${fresh().length ? `✨ ${S.copyTopics.web ? 'AI chọn sau khi tra Google' : 'AI tự gợi ý, không tra tin trên mạng'} · ${new Date(S.copyTopics.at).toLocaleDateString('vi-VN')}` : ''}</p>
        <div class="row" style="margin:6px 0 10px"><input class="input" id="cp-own" placeholder="Hoặc tự gõ chủ đề, ví dụ: quay video cho quán cà phê" value="${TOPICS.includes(topic) || fresh().some(x => x.t === topic) ? '' : esc(topic)}"></div>
        <div class="small muted">Số chữ</div><div class="chips" id="cp-len">${LENS.map(n => `<button class="chip ${n === len ? 'on' : ''}" data-n="${n}">${n} chữ</button>`).join('')}</div>
        <button class="btn big" id="cp-make" style="margin-top:10px">${S.ai.key ? '✨ AI viết bài cho tôi' : '📄 Lấy bài mẫu'}</button>
        ${S.ai.key ? '' : '<p class="small muted">Chưa bật AI nên dùng 36 bài mẫu có sẵn. Bật AI ở trang Luyện nói để có bài mới theo chủ đề bất kỳ.</p>'}
        <p class="small" id="cp-msg"></p>
      </div>
      <div id="cp-view"></div>`;
    $('#cp-topic').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; topic = b.dataset.t; $('#cp-own').value = ''; box.querySelectorAll('#cp-topic .chip').forEach(x => x.classList.toggle('on', x === b)); };
    $('#cp-own').oninput = e => { const v = e.target.value.trim(); if (v) { topic = v; box.querySelectorAll('#cp-topic .chip').forEach(x => x.classList.remove('on')); } };
    $('#cp-len').onclick = e => { const b = e.target.closest('[data-n]'); if (!b) return; len = +b.dataset.n; box.querySelectorAll('#cp-len .chip').forEach(x => x.classList.toggle('on', x === b)); };
    $('#cp-make').onclick = make;
    $('#cp-new').onclick = async () => {
      const b = $('#cp-new'), m = $('#cp-tmsg');
      if (!hasAI()) { m.textContent = 'Cần bật AI trước: dán khóa Groq hoặc Gemini miễn phí trong ⚙️ Cài đặt.'; return; }
      b.disabled = true; b.classList.add('spin'); m.textContent = 'Đang tìm chủ đề mới…';
      try {
        await newTopics();
        if (!box.isConnected) return;
        const own = $('#cp-own').value; // giữ chữ đang gõ dở khi vẽ lại
        A.renderCopy(box); if (own) { $('#cp-own').value = own; $('#cp-own').oninput({ target: $('#cp-own') }); }
      } catch (e) { if (b.isConnected) { b.disabled = false; b.classList.remove('spin'); m.innerHTML = `<span class="bad">Chưa cập nhật được: ${esc(e.message.slice(0, 120))}. Chủ đề cũ vẫn dùng được.</span>`; } }
    };
    box.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { cur = saved[+b.dataset.open]; show(); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
      const p = saved[+b.dataset.del]; if (!confirm(`Xóa bài "${p.title}"?`)) return;
      A.forget?.('cp:' + (p.saved || p.title)); saved.splice(+b.dataset.del, 1); if (cur === p) cur = null; save(); A.renderCopy(box);
    });
    if (cur) show();
  };

  async function make() {
    if (busy) return; busy = true;
    const m = $('#cp-msg'), btn = $('#cp-make');
    btn.disabled = true; m.textContent = S.ai.key ? 'Cô đang viết bài…' : '';
    try {
      let p, note = '';
      if (S.ai.key) {
        try { p = await fromAI(); }
        catch (e) { p = await fromBank(); note = `AI lỗi (${e.message.slice(0, 80)}) → dùng bài mẫu.`; }
      } else p = await fromBank();
      p.pos = 0; cur = p; m.textContent = note;
      show(); $('#cp-view').scrollIntoView({ behavior: 'smooth' });
    } catch (e) { m.innerHTML = `<span class="bad">${esc(e.message)}</span>`; }
    finally { busy = false; if (btn.isConnected) btn.disabled = false; }
  }

  function show() {
    const v = $('#cp-view'); if (!v || !cur) return;
    const savedIdx = (S.copies || []).indexOf(cur), n = countHan(cur);
    let k = 0; // chỉ số chữ Hán để tô màu chữ đã chép
    v.innerHTML = `<div class="card pad cp-paper">
      <div class="cp-head"><div><h3 class="han" style="margin:0">${esc(cur.title)}</h3><div class="muted small">${esc(cur.tvi || '')} · ${n} chữ${cur.offline ? ' · bài mẫu' : ''}</div></div>
        <div class="row">${savedIdx < 0 ? '<button class="btn ghost sm" id="cp-save">💾 Lưu bài</button>' : '<span class="small good">✓ Đã lưu</span>'}</div></div>
      <div class="cp-opts small"><label><input type="checkbox" id="cp-showpy" ${S.copyPy !== false ? 'checked' : ''}> Pinyin</label> <label><input type="checkbox" id="cp-showvi" ${S.copyVi !== false ? 'checked' : ''}> Nghĩa</label></div>
      <div class="cp-text ${S.copyPy === false ? 'nopy' : ''} ${S.copyVi === false ? 'novi' : ''}">${cur.sents.map((s, si) => `<div class="cp-sent">
        <button class="cp-play" data-say="${esc(s.w.map(x => x[0]).join(''))}" data-rate="0.8" title="Nghe câu này" aria-label="Nghe câu này">🔊</button>
        <div class="cp-body"><div class="cp-words">${s.w.map(([h, p, mean]) => `<span class="cp-w"><span class="cp-hz">${[...h].map(c => isHan(c) ? `<b class="cp-c ${k < (cur.pos || 0) ? 'done' : ''}" data-k="${k++}">${esc(c)}</b>` : `<b class="cp-punct">${esc(c)}</b>`).join('')}</span><button class="cp-py" data-say="${esc(h)}">${esc(p || ' ')}</button><small class="cp-vi">${esc(mean || ' ')}</small></span>`).join('')}</div>
        <div class="cp-svi muted small">${esc(s.vi || '')}</div></div></div>`).join('')}</div>
      <div class="row" style="margin-top:12px"><button class="btn big" id="cp-go">✍️ ${cur.pos && cur.pos < n ? `Chép tiếp từ chữ ${cur.pos + 1}` : cur.pos >= n ? 'Chép lại từ đầu' : 'Bắt đầu chép'}</button><button class="btn ghost" data-say="${esc(cur.sents.map(s => s.w.map(x => x[0]).join('')).join(''))}" data-rate="0.8">🔊 Nghe cả bài</button></div>
      <p class="small muted">🔊 đầu dòng: nghe cả câu. Chạm pinyin để nghe từ. Chạm một chữ Hán để chép bắt đầu từ chữ đó.</p>
      <div id="cp-stage"></div></div>`;
    /* Ẩn pinyin / ẩn nghĩa áp dụng cho CẢ khung chép bên dưới (chữ đang viết), không chỉ đoạn văn. */
    const hideSync = () => { v.classList.toggle('nopy', S.copyPy === false); v.classList.toggle('novi', S.copyVi === false); };
    hideSync();
    $('#cp-showpy').onchange = e => { S.copyPy = e.target.checked; save(); v.querySelector('.cp-text').classList.toggle('nopy', !e.target.checked); hideSync(); };
    $('#cp-showvi').onchange = e => { S.copyVi = e.target.checked; save(); v.querySelector('.cp-text').classList.toggle('novi', !e.target.checked); hideSync(); };
    $('#cp-save')?.addEventListener('click', savePassage);
    $('#cp-go').onclick = () => practice(cur.pos >= n ? 0 : cur.pos || 0);
    v.querySelectorAll('.cp-c').forEach(c => c.onclick = () => practice(+c.dataset.k));
  }

  function savePassage() {
    const L = S.copies ||= [];
    const done = () => { cur.saved = Date.now(); L.push(cur); save(); A.toast('💾 Đã lưu. Hôm sau mở lại ở mục Bài đã lưu.'); A.renderCopy($('#copy-box')); };
    if (L.length < MAX_SAVED) return done();
    const box = A.modal(`<h3>Chỉ lưu được ${MAX_SAVED} bài</h3><p>Chọn một bài để xóa, nhường chỗ cho bài mới:</p>
      <div class="cp-saved">${L.map((p, i) => `<button class="cp-open" data-x="${i}"><b class="han">${esc(p.title)}</b><span class="muted small">${esc(p.topic)} · đã chép ${Math.min(p.pos || 0, countHan(p))}/${countHan(p)} chữ</span></button>`).join('')}</div>
      <p class="small muted">Bấm vào bài muốn xóa. Đóng hộp này nếu không muốn lưu.</p>`);
    box.querySelectorAll('[data-x]').forEach(b => b.onclick = () => {
      const p = L[+b.dataset.x]; if (!confirm(`Xóa "${p.title}" để lưu bài mới?`)) return;
      A.forget?.('cp:' + (p.saved || p.title)); L.splice(+b.dataset.x, 1); A.closeModal(); done();
    });
  }

  /* Chép lần lượt từ chữ thứ `from`: tô theo nét mờ, sai thì nét gợi ý hiện ra. Vị trí được nhớ. */
  async function practice(from) {
    const st = $('#cp-stage'); if (!st) return;
    const all = []; cur.sents.forEach(s => s.w.forEach(([h, p, m]) => [...h].filter(isHan).forEach(c => all.push({ c, h, p, m }))));
    const token = Symbol(); st._t = token;
    st.innerHTML = '<p class="muted">Đang tải bộ viết chữ…</p>';
    try { await A.loadHW(); } catch (e) { st.innerHTML = `<p class="bad">${esc(e.message)} Hãy chép ra giấy theo bài ở trên.</p>`; return; }
    const HW = window.HanziWriter, color = getComputedStyle(document.body).getPropertyValue('--ink').trim();
    let hide = false;
    for (let i = from; i < all.length; i++) {
      if (st._t !== token || !st.isConnected) return;
      const x = all[i];
      st.innerHTML = `<div class="cp-write"><div class="hw-wrap"><svg class="hw-grid" viewBox="0 0 100 100"><path d="M0 0L100 100M100 0L0 100M50 0V100M0 50H100"/></svg><div class="hw" id="cp-hw"></div></div>
        <div class="cp-side"><div class="muted small">Chữ ${i + 1}/${all.length}</div><div class="han big-word">${esc(x.h)}</div><button class="cp-py big" data-say="${esc(x.h)}" title="Nghe từ này"><span class="cp-pyt">${esc(x.p)}</span><span class="cp-pyi">🔊 Nghe</span></button><div class="small cp-mean">${esc(x.m)}</div>
        <div class="wc-sk" id="cp-demo" title="Thứ tự nét, lặp lại mỗi 2 giây" ${hide ? 'hidden' : ''}></div>
        <div class="row"><button class="btn ghost sm" id="cp-hide">${hide ? '👁 Hiện mẫu' : '🙈 Ẩn mẫu'}</button><button class="btn ghost sm" id="cp-skip">Bỏ qua ›</button><button class="btn ghost sm" id="cp-stop">⏸ Dừng</button></div></div></div>`;
      document.querySelectorAll('.cp-c').forEach(c => c.classList.toggle('now', +c.dataset.k === i));
      document.querySelector(`.cp-c[data-k="${i}"]`)?.scrollIntoView({ block: 'nearest' });
      if (!hide) A.strokeShow($('#cp-demo'), x.c, { size: 100 });
      const size = Math.min(260, st.clientWidth - 20);
      const wr = HW.create($('#cp-hw'), x.c, { width: size, height: size, padding: 8, showCharacter: false, showOutline: !hide, strokeColor: color, outlineColor: '#cfd8e6', drawingColor: '#0a6cf0', drawingWidth: 20 });
      const r = await new Promise(res => {
        wr.quiz({ showHintAfterMisses: 2, onComplete: d => res({ ok: true, miss: d.totalMistakes }) });
        $('#cp-skip').onclick = () => res({ ok: false });
        $('#cp-stop').onclick = () => res({ stop: true });
        $('#cp-hide').onclick = () => { hide = !hide; res({ again: true }); };
      });
      if (r.again) { i--; continue; }
      if (r.stop) { st.innerHTML = `<p class="muted">Đã dừng ở chữ ${i + 1}. ${(S.copies || []).includes(cur) ? 'Lần sau bấm "Chép tiếp".' : 'Lưu bài để hôm sau chép tiếp.'}</p>`; return; }
      cur.pos = Math.max(cur.pos || 0, i + 1); save();
      document.querySelector(`.cp-c[data-k="${i}"]`)?.classList.add('done');
      if (r.ok) { A.beep(r.miss <= 2); await sleep(250); }
    }
    if (st._t === token) { st.innerHTML = `<h3>🎉 Chép xong cả bài ${all.length} chữ!</h3><p class="muted">Giờ đọc to cả bài một lần, nhìn pinyin nếu cần.</p>`; A.beep(true); }
  }
})();
