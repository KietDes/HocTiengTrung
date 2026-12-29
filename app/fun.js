/* v65: kiểu bài theo ngày (phim, truyện cười, trò chơi), «Nói ra được», kiểm tra nhanh, đánh dấu từ, chúc mừng chuỗi, khảo sát cuối buổi, theo dõi phần ít học, hướng dẫn cách học.
   session.js gọi vào A.fun.*; nội dung phim / truyện ở data/fun.json (từ vựng phim lấy từ phần mô tả của chính video, pinyin đã đối chiếu dict.txt). */
(() => {
  'use strict';
  const A = window.App, { $, esc, shuffle, pick, sleep, S, D, save } = A;
  const V = new URL(document.currentScript.src).search;
  document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="fun.css${V}">`);
  const short = m => String(m || '').split(' · ')[0];
  const say = (t, label = '🔊', cls = 'icon') => `<button class="${cls}" data-say="${esc(t)}" title="Nghe">${label}</button>`;
  const F = A.fun = {};
  let data = null;
  F.load = () => data ||= fetch('../data/fun.json' + V).then(r => { if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); }).catch(e => { data = null; throw e; });

  /* ---------- Kiểu bài trong tuần ----------
     Tổng luôn 50 phút. Mỗi ngày vẫn có ôn, từ mới, ngữ pháp, nói, chốt bài (xương sống để nhớ lâu); phần còn lại đổi theo kiểu.
     Thứ tự phút: review, sound, new, fun, grammar, write, shadow, use, exit. */
  F.KINDS = {
    classic: { name: 'Bài nền', icon: '🧭', tip: 'Đủ mọi kỹ năng: nghe, nói, đọc, viết.', min: [7, 4, 11, 0, 6, 6, 7, 6, 3] },
    video: { name: 'Xem phim', icon: '🎬', tip: 'Xem hoạt hình ngắn có pinyin và phụ đề Việt, rút từ vựng từ phim.', min: [7, 0, 10, 15, 4, 5, 0, 6, 3] },
    talk: { name: 'Ngày nói', icon: '🗣️', tip: 'Nói nhiều nhất tuần: nói theo giọng mẫu và tự nói thành câu. Không chép chữ.', min: [6, 5, 10, 0, 5, 0, 11, 10, 3] },
    story: { name: 'Truyện cười', icon: '😂', tip: 'Đọc một truyện cười ngắn, đóng vai, rồi học từ và viết.', min: [7, 0, 11, 11, 5, 5, 0, 8, 3] },
    game: { name: 'Ngày chơi', icon: '🎮', tip: 'Chơi ba trò chơi với đúng những từ đã học, rồi luyện nói.', min: [7, 0, 11, 11, 4, 6, 0, 8, 3] },
  };
  const WEEK = ['story', 'classic', 'video', 'talk', 'story', 'game', 'video']; /* CN, T2 … T7 */
  F.kindOf = (d = new Date()) => { const k = A.dateKey(d); if (S.kindPick?.date === k && F.KINDS[S.kindPick.kind]) return S.kindPick.kind; const w = WEEK[d.getDay()], sw = S.tune?.swap; return sw && sw[0] === w && F.KINDS[sw[1]] ? sw[1] : w; };
  /** Số giây từng phần của một kiểu bài, đã chỉnh theo cảm nhận cuối buổi (S.tune.mult), tổng giữ đúng 3000 giây. */
  F.base = (kind, keys) => {
    const m = F.KINDS[kind].min, mult = S.tune?.mult || {}, raw = m.map((v, i) => v * 60 * (keys[i] === 'exit' ? 1 : mult[keys[i]] || 1)), sum = raw.reduce((a, b) => a + b, 0);
    const out = raw.map(v => Math.round(v * 3000 / sum)); out[out.indexOf(Math.max(...out))] += 3000 - out.reduce((a, b) => a + b, 0); return out;
  };
  const least = L => { const seen = S.seenFun || {}; return [...L].sort((a, b) => (seen[a.id] || 0) - (seen[b.id] || 0) || (a.lv || 0) - (b.lv || 0))[0]; };
  const seen = id => { (S.seenFun ||= {})[id] = Date.now(); save(); };
  const click = (box, sel) => new Promise(r => { const b = box.querySelector(sel); if (b) b.onclick = () => r(b); });

  /** Từ gặp trong phim: vào kho ôn như mọi từ khác. */
  function learnWord([h, p, m], src, ex) {
    const w = A.customWord({ h: h.replace(/[^\u4e00-\u9fff]/g, ''), p, m, t: 'Từ trong phim', src, ...(ex || {}) }); if (!w) return null;
    if (!S.words[w.id]) S.words[w.id] = { box: 0, due: A.dayNum() + 1, ok: 0, bad: 0, t: Date.now() }; return w;
  }
  const top = c => c.el.scrollIntoView?.({ block: 'start' }); /* sang bước mới: đưa đầu khung lên màn hình */
  const yid = u => (String(u).match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/) || String(u).match(/^([\w-]{11})$/) || [])[1];

  /* ---------- 🎬 Xem phim rút từ vựng ---------- */
  async function video(c, X) {
    const db = await F.load().catch(() => null);
    if (!db) { c.el.innerHTML = '<p class="bad">Chưa tải được danh sách phim (cần mạng). Bạn sang phần sau nhé.</p><div class="row end"><button class="btn" id="fn-go">Sang phần sau ▶</button></div>'; X.core(c); await click(c.el, '#fn-go'); return; }
    let v = least(db.videos), go = 'pre';
    for (;;) {
      /* Bước 1: làm quen từ trước khi xem (biết trước từ khóa thì nghe mới kịp). */
      c.el.innerHTML = `<div class="fn-steps"><b class="on">1 Từ khóa</b><b>2 Xem phim</b><b>3 Kiểm tra</b><b>4 Kể lại</b></div>
        <h3>🎬 <span class="han">${esc(v.zh)}</span></h3><p>${esc(v.vi)}${v.min ? ` · ${v.min}` : ''}</p>${v.gist ? `<p class="tip small">${esc(v.gist)}</p>` : ''}
        ${v.words.length ? `<p class="small muted">Chạm từng từ để nghe. Lát nữa xem phim, cố bắt cho được các từ này.</p><div class="fn-words">${v.words.map(([h, p, m]) => `<button class="bd" data-say="${esc(h)}"><b class="han">${esc(h)}</b><i class="py">${esc(p)}</i><span>${esc(m)}</span></button>`).join('')}</div>` : ''}
        <button class="btn big wide" id="fn-go">▶ Xem phim</button>
        <details class="peek"><summary>🔀 Chọn phim khác, hoặc dán link YouTube của bạn</summary><div class="fn-list">${db.videos.map(x => `<button class="fn-pick${x.id === v.id ? ' on' : ''}" data-v="${x.id}"><b class="han">${esc(x.zh)}</b><span class="small">${esc(x.vi)} · ${x.min}${S.seenFun?.[x.id] ? ' · đã xem' : ''}</span></button>`).join('')}</div>
          <div class="row"><input class="input" id="fn-url" placeholder="Dán link YouTube" inputmode="url"><button class="btn ghost" id="fn-use">Dùng link này</button></div></details>`;
      go = await new Promise(r => {
        c.el.querySelector('#fn-go').onclick = () => r('ok');
        c.el.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { v = db.videos.find(x => x.id === b.dataset.v); r('re'); });
        c.el.querySelector('#fn-use').onclick = () => { const id = yid(c.el.querySelector('#fn-url').value.trim()); if (!id) return A.toast('Link YouTube chưa đúng. Ví dụ: https://www.youtube.com/watch?v=…'); v = { id, zh: '我的视频', vi: 'Phim bạn chọn', min: '', words: [], retell: [], q: [] }; r('ok'); };
      });
      if (c.dead) return; if (go === 'ok') break;
    }
    A.stopSpeak(); const mine = [];
    c.el.innerHTML = `<div class="fn-steps"><b>1 Từ khóa</b><b class="on">2 Xem phim</b><b>3 Kiểm tra</b><b>4 Kể lại</b></div>
      <div class="fn-video"><iframe src="https://www.youtube-nocookie.com/embed/${v.id}?playsinline=1&rel=0" title="${esc(v.vi)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
      <p class="small muted">Không phát được? <a href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener">Mở trên YouTube</a> rồi quay lại đây.</p>
      ${v.words.length ? `<p class="small"><b>Nghe thấy từ nào thì chạm từ đó:</b></p><div class="chips fn-hear">${v.words.map(([h], i) => `<button class="chip han" data-w="${i}">${esc(h)}</button>`).join('')}</div>` : ''}
      <label class="small"><b>Từ hay khác trong phim</b> (gõ chữ Hán, pinyin hoặc nghĩa Việt)</label><div class="row fn-add"><input class="input" id="fn-w" placeholder="Ví dụ: 朋友, pengyou, bạn"><button class="btn ghost" id="fn-wadd">＋ Lưu từ</button></div><div class="chips" id="fn-mine"></div>
      <button class="btn big wide" id="fn-done">Xem xong ▶</button>`;
    top(c); c.el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => b.classList.toggle('on'));
    const inp = c.el.querySelector('#fn-w'), add = async () => {
      const q = inp.value.trim(); if (!q) return; let w = null;
      if (/[\u4e00-\u9fff]/.test(q)) { const h = q.replace(/[^\u4e00-\u9fff]/g, ''); w = D.words.find(x => x.h === h); if (!w) { const e = await A.dict?.info?.(h).catch(() => null); if (e?.p) w = learnWord([h, e.p, e.m], 'film'); } }
      else { const p = A.plain(q), l = q.toLowerCase(); w = D.words.find(x => A.plain(x.p) === p) || D.words.find(x => x.m.toLowerCase().split(/[·;,]/).some(s => s.trim() === l)); }
      if (!inp.isConnected) return; if (!w) return A.toast('Chưa tìm thấy từ này trong từ điển. Thử gõ chữ Hán.');
      if (!S.words[w.id]) S.words[w.id] = { box: 0, due: A.dayNum() + 1, ok: 0, bad: 0, t: Date.now() };
      if (!mine.includes(w)) mine.push(w); save(); inp.value = ''; c.el.querySelector('#fn-mine').innerHTML = mine.map(x => `<button class="chip on" data-say="${esc(A.tts(x))}"><span class="han">${esc(x.h)}</span> ${esc(short(x.m))}</button>`).join('');
    };
    c.el.querySelector('#fn-wadd').onclick = add; inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) add(); };
    await click(c.el, '#fn-done'); if (c.dead) return;
    seen(v.id); A.act(3);
    const ws = [...v.words.map(x => learnWord(x, 'film')), ...mine].filter(Boolean); save();
    /* Bước 3: mỗi từ một câu, thêm câu hỏi nội dung. */
    top(c); const pool = v.words.map(x => x[2]);
    for (const [h, p, m] of shuffle(v.words)) {
      const w = D.words.find(x => x.h === h) || D.byId[ws.find(x => x.h === h)?.id], ds = shuffle(pool.filter(x => x !== m)).slice(0, 3);
      const ok = await X.ask(c.el, { info: `<b class="han">${esc(h)}</b><span class="py">${esc(p)}</span><span>${esc(m)}</span>`, say: h, audio: h, prompt: `<p class="small muted">🎬 Từ trong phim</p><div class="q-han">${esc(h)}</div>`, choices: shuffle([m, ...ds]).map(x => ({ label: esc(x), ok: x === m })) });
      if (c.dead) return; X.score(ok); if (w) { A.grade(w.id, ok); if (!ok) X.miss(w.id); }
    }
    for (const [q, o, a] of v.q) { const ok = await X.ask(c.el, { prompt: `<p class="small muted">🎬 Nội dung phim</p><div class="q-mean">${esc(q)}</div>`, choices: shuffle(o.map((t, i) => ({ label: esc(t), ok: i === a }))) }); if (c.dead) return; X.score(ok); }
    X.core(c);
    /* Bước 4: kể lại. */
    c.el.innerHTML = `<div class="fn-steps"><b>1 Từ khóa</b><b>2 Xem phim</b><b>3 Kiểm tra</b><b class="on">4 Kể lại</b></div><h3>🗣️ Kể lại phim bằng vài câu ngắn</h3>
      ${v.retell.length ? `<p class="small muted">Chạm 🔊 nghe từng câu, đọc to theo. Sau đó che chữ và tự kể.</p>${v.retell.map(([z, p, m]) => `<div class="wc-ex">${say(z)}<div><div class="han">${esc(z)}</div><div class="py small">${esc(p)}</div><div class="muted small">${esc(m)}</div></div></div>`).join('')}` : `<p>Dùng 3 từ bất kỳ dưới đây, nói 3 câu về phim (nói sai cũng được, miễn là nói thành tiếng):</p><div class="chips">${ws.slice(0, 8).map(w => `<button class="chip" data-say="${esc(A.tts(w))}"><span class="han">${esc(w.h)}</span> ${esc(short(w.m))}</button>`).join('')}</div>`}
      <button class="btn big wide" id="fn-end">✅ Tôi đã kể thành tiếng ▶</button>`;
    top(c); await click(c.el, '#fn-end'); A.act(1);
  }

  /* ---------- 😂 Truyện cười ---------- */
  async function story(c, X) {
    const db = await F.load().catch(() => null); if (!db) { c.el.innerHTML = '<p class="bad">Chưa tải được truyện (cần mạng).</p><div class="row end"><button class="btn" id="fn-go">Sang phần sau ▶</button></div>'; X.core(c); await click(c.el, '#fn-go'); return; }
    const s = least(db.stories), who = [...new Set(s.lines.map(l => l[0]))];
    const row = ([w, z, p, m], hide) => `<div class="fn-line${who.indexOf(w) % 2 ? ' r' : ''}${hide ? ' hide' : ''}"><small>${esc(w)}</small><div class="fn-bub"><div class="han">${esc(z)}</div><div class="py small">${esc(p)}</div><div class="small muted fn-vi">${esc(m)}</div>${say(z)}</div></div>`;
    /* Đọc lần 1: từng câu hiện dần, nghĩa Việt che lại, chạm mới xem. */
    c.el.innerHTML = `<h3>${s.icon} <span class="han">${esc(s.zh)}</span></h3><p class="small muted">Nghe từng câu, thử tự hiểu trước. Chạm vào câu để xem nghĩa.</p><div class="fn-chat"></div><button class="btn big wide" id="fn-next">Câu tiếp ▶</button>`;
    const chat = c.el.querySelector('.fn-chat'), nx = c.el.querySelector('#fn-next');
    chat.onclick = e => e.target.closest('.fn-line')?.classList.add('open');
    for (let i = 0; i < s.lines.length; i++) {
      chat.insertAdjacentHTML('beforeend', row(s.lines[i])); chat.lastElementChild.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); A.speak(s.lines[i][1]);
      if (i === s.lines.length - 1) nx.textContent = 'Hiểu rồi, trả lời câu hỏi ▶'; await click(c.el, '#fn-next'); if (c.dead) return;
    }
    seen(s.id); A.act(2); A.stopSpeak();
    for (const [q, o, a] of s.q) { const ok = await X.ask(c.el, { prompt: `<div class="q-mean">${esc(q)}</div>`, choices: shuffle(o.map((t, i) => ({ label: esc(t), ok: i === a }))) }); if (c.dead) return; X.score(ok); }
    /* Đóng vai: máy đọc vai kia, người học đọc vai mình. */
    for (let turn = 0; turn < who.length && !c.dead; turn++) {
      const me = who[turn];
      c.el.innerHTML = `<h3>🎭 Đóng vai: bạn là <span class="han">${esc(me)}</span></h3><p class="small muted">Tới lượt bạn thì đọc to câu của mình, rồi bấm nút.</p><div class="fn-chat"></div><button class="btn big wide" id="fn-next" disabled>Đang nghe…</button>`;
      top(c); const box = c.el.querySelector('.fn-chat'), b = c.el.querySelector('#fn-next');
      for (const l of s.lines) {
        box.insertAdjacentHTML('beforeend', row(l)); const el = box.lastElementChild; el.classList.add('open'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        if (l[0] === me) { el.classList.add('me'); b.disabled = false; b.textContent = '🗣️ Đọc to câu này xong ▶'; await click(c.el, '#fn-next'); b.disabled = true; b.textContent = 'Đang nghe…'; }
        else await A.speak(l[1]);
        if (c.dead) return;
      }
      A.act(2); X.core(c);
      if (turn < who.length - 1) { c.el.innerHTML = `<div class="center"><h3>👏 Hay lắm!</h3><p>Đổi vai chơi lại một lần nhé?</p><div class="row center"><button class="btn big" id="fn-sw">🔄 Đổi vai</button><button class="btn ghost" id="fn-out">Đủ rồi, sang phần sau</button></div></div>`; const x = await Promise.race([click(c.el, '#fn-sw'), click(c.el, '#fn-out')]); if (c.dead || x.id === 'fn-out') return; }
    }
  }

  /* ---------- 🎮 Trò chơi ngay trong buổi học ---------- */
  async function game(c, X) {
    c.el.innerHTML = `<p class="tip">Chơi ít nhất hai trò. Từ trong trò chơi là từ bạn đã học.</p><div class="game-cards">${[['match', '⚡', 'Ghép đôi'], ['rain', '🌧️', 'Mưa chữ'], ['ear', '👂', 'Tai thính']].map(([k, i, n]) => `<button class="card game-card" data-g="${k}"><span>${i}</span><b>${n}</b><i>Kỷ lục: ${S.best[k] || 0}</i></button>`).join('')}</div><div id="fn-game" class="card pad" hidden></div><button class="btn big wide" id="fn-end">Chơi đủ rồi ▶</button>`;
    let n = 0; const g = c.el.querySelector('#fn-game');
    c.el.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { if (!b.classList.contains('on')) { b.classList.add('on'); n++; } A.act(5); if (n >= 2) X.core(c); A.games[b.dataset.g](g); });
    await click(c.el, '#fn-end'); g.remove(); X.core(c);
  }
  F.run = (kind, c, X) => ({ video, story, game })[kind]?.(c, X) || Promise.resolve();

  /* ---------- 💬 Nói ra được (nhớ chủ động) ----------
     Nhận ra từ khi nhìn thấy không có nghĩa là nói ra được. Phần này chỉ cho nghĩa tiếng Việt, người học phải TỰ BẬT ra tiếng Trung rồi mới xem đáp án,
     và gặp lại đúng từ đó sau 1, 3, 7, 16 ngày. Bốn bậc: từ → câu có gợi ý → câu không gợi ý → câu của riêng mình. S.words[id].sp = {n: bậc, due, d: ngày lên bậc gần nhất}. */
  const SPGAP = [1, 3, 7, 16, 30];
  F.canSay = () => A.learned().filter(id => (S.words[id].sp?.n || 0) >= 3).length;
  F.sayDue = () => A.learned().filter(id => { const s = S.words[id].sp; return s && s.due <= A.dayNum(); });
  function rateSay(id, ok) {
    const r = S.words[id]; if (!r) return; const s = r.sp ||= { n: 0, due: 0 }, t = A.dayNum();
    if (ok && s.d !== t) { s.n = Math.min(4, s.n + 1); s.d = t; s.due = t + SPGAP[s.n - 1]; } else if (!ok) { s.n = Math.max(0, s.n - 1); s.due = t + 1; s.d = t; }
    r.t = Date.now(); save();
  }
  F.use = async (c, X, ids) => {
    const due = shuffle(F.sayDue().filter(id => !ids.includes(id))).slice(0, 6), old = due.length < 3 ? shuffle(A.learned().filter(id => !ids.includes(id) && !S.words[id].sp && !due.includes(id))).slice(0, 4) : [];
    const first = [...due, ...old, ...ids].filter(id => D.byId[id] && S.words[id]), queue = first.map(id => ({ id, up: 0 })), need = Math.min(6, first.length); let n = 0;
    if (!first.length) return;
    while (queue.length && !c.dead && (n < need || !c.timeUp)) {
      const it = queue.shift(), w = D.byId[it.id], sent = w.e && w.ev && w.e.includes(w.h), lv = Math.min(3, S.words[w.id].sp?.n || 0), rung = lv === 0 || (!sent && lv < 3) ? 0 : lv;
      const zh = rung === 0 ? w.h : w.e, py = rung === 0 ? w.p : w.ep, vi = rung === 0 ? short(w.m) : w.ev;
      const g = await card(c, w, rung, zh, py, vi, n + 1); if (c.dead) return; n++;
      X.val(g); if (!it.up || g < 60) rateSay(w.id, g >= 60); A.act(1);
      if (g < 60) { X.miss?.(w.id); queue.splice(Math.min(3, queue.length), 0, { id: it.id, up: 0, re: 1 }); if (it.re) queue.splice(queue.findIndex(q => q.id === it.id), 1); }
      else if (it.up < 1 && !it.re) queue.push({ id: it.id, up: 1 });
      if (n >= need) X.core?.(c);
    }
  };
  const RUNG = ['Nói từ này', 'Nói cả câu (có gợi ý)', 'Nói cả câu, không gợi ý', 'Tự đặt câu của bạn'];
  function card(c, w, rung, zh, py, vi, k) {
    return new Promise(res => {
      const free = rung === 3, el = c.el; let shown = false, busy = false;
      el.innerHTML = `<div class="us"><div class="us-top"><span>Câu ${k}</span><span class="us-lv">${RUNG.map((_, i) => `<i class="${i <= rung ? 'on' : ''}"></i>`).join('')} ${RUNG[rung]}</span></div>
        <p class="small muted">${free ? 'Nói một câu thật về bạn, có dùng từ:' : 'Nói bằng tiếng Trung:'}</p><div class="us-vi">${free ? `<span class="han">${esc(w.h)}</span> <small>${esc(w.p)} · ${esc(short(w.m))}</small>` : esc(vi)}</div>
        ${rung === 1 ? `<p class="us-hint">💡 <span class="han">${esc(w.h)}</span> <span class="py">${esc(w.p)}</span> = ${esc(short(w.m))}</p>` : ''}<div class="sp-heard" id="us-heard"></div>
        <div id="us-ans" hidden></div>
        <div class="us-act" id="us-act"><button class="btn big mic" id="us-mic">🎤 Nói</button><button class="btn ghost big" id="us-show">👀 ${free ? 'Xem câu mẫu' : 'Xem đáp án'}</button></div>
        <p class="small muted center" id="us-tip">Nói thành tiếng trước đã, kể cả khi chưa chắc.</p></div>`;
      const heard = el.querySelector('#us-heard'), tip = el.querySelector('#us-tip');
      const reveal = pre => {
        if (shown) return; shown = true; A.stopListen(); A.speak(free ? (w.e || w.h) : zh);
        const a = el.querySelector('#us-ans'); a.hidden = false; a.innerHTML = `<div class="why-s">${say(free ? w.e || w.h : zh, '🔊 Nghe', 'btn ghost sm')}<span class="han">${esc(free ? w.e || w.h : zh)}</span><span class="py small">${esc(free ? w.ep || w.p : py)}</span>${free ? `<span class="muted small">${esc(w.ev || short(w.m))}</span>` : ''}</div>`;
        el.querySelector('#us-act').innerHTML = `<button class="btn ok3" data-g="100">✅ Nói được ngay</button><button class="btn ghost" data-g="60">🟡 Nhớ ra chậm</button><button class="btn ghost" data-g="0">❌ Chưa nói được</button>`;
        tip.textContent = pre || 'Đọc to lại theo giọng mẫu một lần, rồi tự chấm thật lòng.';
        el.querySelectorAll('#us-act [data-g]').forEach(b => b.onclick = () => { A.stopSpeak(); res(+b.dataset.g); });
      };
      el.querySelector('#us-show').onclick = () => reveal();
      el.querySelector('#us-mic').onclick = async e => {
        if (document.body.classList.contains('listening')) return A.finishListen(); if (busy) return; busy = true; const b = e.currentTarget; b.textContent = '👂 Nói đi, xong thì chạm';
        const r = await A.listen(t => heard.textContent = t).catch(() => ({ error: 'x' })); busy = false; if (!el.isConnected || c.dead || shown) return; b.textContent = '🎤 Nói lại';
        if (r.error || !r.text) return reveal('Máy chưa nghe được. So với đáp án rồi tự chấm nhé.');
        heard.textContent = 'Máy nghe được: ' + r.text;
        if (free) return reveal(r.text.includes(w.h) ? `👍 Câu của bạn có dùng ${w.h}. So với câu mẫu rồi tự chấm.` : `Máy chưa nghe thấy ${w.h} trong câu. So lại rồi tự chấm.`);
        const sc = A.judge(zh, r.text, py).score; A.beep(sc >= 80); reveal(sc >= 80 ? `✅ Khớp ${sc}/100. Bật ra được rồi đấy!` : `Khớp ${sc}/100. Nghe mẫu, nói lại một lần rồi tự chấm.`);
      };
    });
  }

  /* ---------- Đánh dấu từ: đã thuộc · Hán tự khó nhớ ---------- */
  const rec = id => S.words[id] ||= { box: 0, due: A.dayNum(), ok: 0, bad: 0 };
  A.mark = {
    known(id, on) { const r = rec(id), t = A.dayNum(); if (on) { r.s = Math.max(r.s || 0, 21); r.d ||= 5; r.box = Math.max(5, r.box || 0); r.last = t; r.due = t + 21; S.hard = S.hard.filter(x => x !== id); } else { r.s = 3; r.d ||= 5; r.box = 2; r.last = t; r.due = t; } r.t = Date.now(); save(); },
    hz(id, on) { const r = rec(id); if (on) r.hz = 1; else delete r.hz; r.t = Date.now(); save(); },
    isHz: id => !!S.words[id]?.hz, hzList: () => A.learned().filter(id => S.words[id].hz),
  };
  /* ---------- ⚡ Kiểm tra nhanh một nhóm từ ---------- */
  A.quickTest = async (ids, { title = '⚡ Kiểm tra nhanh', modes = ['h2m', 'm2h', 'a2h', 'h2p'], n = 10 } = {}) => {
    ids = ids.filter(id => D.byId[id]); if (!ids.length) return A.toast('Chưa có từ nào để kiểm tra.');
    /* Từ dễ quên nhất lên trước. */
    const L = shuffle(ids).sort((a, b) => A.retention(S.words[a]) - A.retention(S.words[b])).slice(0, n), qs = shuffle(L).map(id => ({ id })), bad = new Set();
    const box = A.modal(`<h2>${esc(title)}</h2><div class="ses-progress"><i id="qt-bar"></i></div><div id="qt"></div>`), el = box.querySelector('#qt'); let done = 0, k = 0;
    while (qs.length) {
      const q = qs.shift(), w = D.byId[q.id], ok = await A.askQ(el, A.wordQ(w, q.re ? 'h2m' : modes[k++ % modes.length])); if (!el.isConnected) return;
      if (!q.re) { A.grade(w.id, ok, { ms: A.lastMs }); A.act(1); }
      if (ok) done++; else { bad.add(q.id); qs.splice(Math.min(3, qs.length), 0, { id: q.id, re: 1 }); }
      box.querySelector('#qt-bar').style.width = 100 * done / L.length + '%';
    }
    const good = L.length - bad.size, bw = [...bad].map(id => D.byId[id]);
    el.innerHTML = `<div class="center"><div class="big-score">${good}/${L.length}</div><p>${bad.size ? 'Từ cần để ý (đã hỏi lại đến khi đúng):' : '🎉 Đúng hết ngay lần đầu!'}</p><div class="chips center">${bw.map(w => `<button class="chip" data-say="${esc(A.tts(w))}"><span class="han">${esc(w.h)}</span> ${esc(w.p)} · ${esc(short(w.m))}</button>`).join('')}</div><div class="row center"><button class="btn" id="qt-more">⚡ Làm ${Math.min(n, ids.length)} từ nữa</button><button class="btn ghost" data-close>Xong</button></div></div>`;
    el.querySelector('#qt-more').onclick = () => A.quickTest(ids, { title, modes, n });
  };
  A.hzTest = () => { const L = A.mark.hzList(); if (!L.length) return A.toast('Chưa đánh dấu Hán tự khó nào. Chạm nút 字 cạnh một từ để đánh dấu.', 3500); return A.quickTest(L, { title: '字 Kiểm tra Hán tự khó nhớ', modes: ['m2h', 'h2m', 'a2h'] }); };
  /** Danh sách từ đã học (mở từ trang Tiến độ). */
  A.learnedPanel = (f = 'all') => {
    const all = A.learned().sort((a, b) => (S.words[b].t || 0) - (S.words[a].t || 0)), FL = { all: ['Tất cả', () => true], learning: ['Đang học', id => A.status(id) !== 'known'], known: ['Đã thuộc', id => A.status(id) === 'known'], hz: ['字 Khó nhớ', A.mark.isHz] };
    const L = all.filter(FL[f][1]), box = A.modal(`<h2>📚 Từ đã học</h2><div class="chips">${Object.entries(FL).map(([k, [t, fn]]) => `<button class="chip${k === f ? ' on' : ''}" data-f="${k}">${t} (${all.filter(fn).length})</button>`).join('')}</div>
      ${L.length ? `<button class="btn big wide" id="lp-test">⚡ Kiểm tra nhanh ${Math.min(10, L.length)} từ</button>` : ''}<p class="small muted">✓ đã thuộc · 字 chữ Hán khó nhớ. Chạm từ để nghe và xem.</p><div class="vgrid">${L.map(id => F.row(D.byId[id])).join('') || '<p class="muted">Chưa có từ nào.</p>'}</div>`);
    box.querySelectorAll('[data-f]').forEach(b => b.onclick = () => A.learnedPanel(b.dataset.f));
    box.querySelector('#lp-test')?.addEventListener('click', () => f === 'hz' ? A.hzTest() : A.quickTest(L));
    box.querySelector('.vgrid').onclick = e => { if (F.rowClick(e)) return; const b = e.target.closest('.vrow'); if (b) A.wordModal(D.byId[+b.dataset.id], L.map(id => D.byId[id])); };
  };
  const DOT = { new: ['Chưa học', 'st-new'], learning: ['Đang học', 'st-learn'], known: ['Đã thuộc', 'st-known'] };
  F.row = w => { const st = A.status(w.id); return `<div class="vrow-w"><button class="vrow" data-id="${w.id}"><span class="han">${esc(w.h)}</span><span class="py">${esc(w.p)}</span><span class="vm">${esc(short(w.m))}</span><i class="dot ${DOT[st][1]}" title="${DOT[st][0]}"></i>${S.hard.includes(w.id) ? '<b class="star">★</b>' : ''}</button><button class="vmark${st === 'known' ? ' on' : ''}" data-mk="known" data-i="${w.id}" title="Đã thuộc" aria-label="Đã thuộc" aria-pressed="${st === 'known'}">✓</button><button class="vmark hz${A.mark.isHz(w.id) ? ' on' : ''}" data-mk="hz" data-i="${w.id}" title="Hán tự khó nhớ" aria-label="Hán tự khó nhớ" aria-pressed="${A.mark.isHz(w.id)}">字</button></div>`; };
  F.rowClick = e => { const b = e.target.closest('[data-mk]'); if (!b) return false; const id = +b.dataset.i, on = !b.classList.contains('on'); A.mark[b.dataset.mk](id, on); b.closest('.vrow-w').outerHTML = F.row(D.byId[id]); A.toast(b.dataset.mk === 'known' ? (on ? '✓ Đã đánh dấu thuộc. 21 ngày nữa app hỏi lại một lần cho chắc.' : 'Đã bỏ dấu thuộc, từ này quay lại phần ôn.') : on ? '字 Đã đánh dấu Hán tự khó nhớ.' : 'Đã bỏ dấu Hán tự khó.', 2200); return true; };

  /* ---------- 🔥 Chuỗi ngày: chúc mừng + một câu tiếp sức ----------
     Câu cổ văn: trích nguyên văn (kèm pinyin, nghĩa). Sách hiện đại: diễn lại ý, không trích nguyên văn. */
  const QUOTES = [
    ['千里之行，始于足下。', 'qiān lǐ zhī xíng, shǐ yú zú xià.', 'Đi nghìn dặm bắt đầu từ một bước chân.', 'Lão Tử, Đạo Đức Kinh'],
    ['', '', 'Mỗi lần học là một lá phiếu bầu cho con người bạn muốn trở thành.', 'Ý từ Atomic Habits, James Clear'],
    ['学而时习之，不亦说乎？', 'xué ér shí xí zhī, bú yì yuè hū?', 'Học rồi thường xuyên luyện lại, chẳng phải vui sao?', 'Luận Ngữ'],
    ['', '', 'Thấy khó khi cố nhớ lại là dấu hiệu não đang ghi thật, không phải dấu hiệu bạn kém.', 'Ý từ Make It Stick, Brown, Roediger, McDaniel'],
    ['不积跬步，无以至千里。', 'bù jī kuǐ bù, wú yǐ zhì qiān lǐ.', 'Không góp từng nửa bước thì không thể đi tới nghìn dặm.', 'Tuân Tử, Khuyến Học'],
    ['', '', 'Chưa nói được không phải là không nói được. Chỉ là chưa.', 'Ý từ Mindset, Carol Dweck'],
    ['锲而不舍，金石可镂。', 'qiè ér bù shě, jīn shí kě lòu.', 'Khắc mãi không buông thì vàng đá cũng chạm khắc được.', 'Tuân Tử, Khuyến Học'],
    ['', '', 'Bền bỉ với một mục tiêu lâu dài thường đi xa hơn tài năng đơn thuần.', 'Ý từ Grit, Angela Duckworth'],
    ['温故而知新。', 'wēn gù ér zhī xīn.', 'Ôn điều cũ mà biết thêm điều mới.', 'Luận Ngữ'],
    ['业精于勤，荒于嬉。', 'yè jīng yú qín, huāng yú xī.', 'Nghề giỏi nhờ chăm, bỏ bê vì ham chơi.', 'Hàn Dũ, Tiến Học Giải'],
  ];
  F.party = n => {
    const [z, p, v, src] = QUOTES[(n - 1) % QUOTES.length], big = n > 0 && n % 5 === 0;
    const box = A.modal(`<div class="center st-party${big ? ' big' : ''}"><div class="st-fire">${big ? '🏆' : '🔥'}</div><h2>${big ? `${n} ngày liên tiếp!` : `Chuỗi ${n} ngày`}</h2><p>${big ? `Tròn ${n} ngày không bỏ buổi nào. Thành tích thật sự đáng tự hào!` : n === 1 ? 'Ngày đầu tiên của chuỗi mới. Mai quay lại nhé!' : `Hôm nay bạn đã giữ được chuỗi. Còn ${5 - n % 5} ngày nữa tới mốc ${n + 5 - n % 5}.`}</p>
      <blockquote>${z ? `<div class="han">${z}</div><div class="py small">${p}</div>` : ''}<div>${v}</div><small class="muted">${src}</small></blockquote>${z ? say(z, '🔊 Nghe câu này', 'btn ghost sm') : ''}<button class="btn big wide" data-close>Tiếp tục 💪</button></div>`, 'st-modal');
    if (big && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const f = document.createElement('div'); f.className = 'st-conf'; f.innerHTML = [...Array(36)].map((_, i) => `<i style="left:${Math.random() * 100}%;animation-delay:${(Math.random() * 1.2).toFixed(2)}s">${['🎉', '⭐', '🎊', '🔥', '🌟'][i % 5]}</i>`).join(''); box.parentElement.appendChild(f); setTimeout(() => f.remove(), 5000); }
    A.beep(true);
  };
  F.untilMidnight = () => { const m = Math.ceil((new Date().setHours(24, 0, 0, 0) - Date.now()) / 6e4); return m >= 60 ? `${Math.floor(m / 60)} giờ ${m % 60} phút` : `${m} phút`; };

  /* ---------- 📝 Cảm nhận cuối buổi → tự chỉnh bài học sau mỗi tuần ---------- */
  const FACE = ['😫', '😕', '😐', '🙂', '🤩'], stepName = k => { const s = A.STEPS.find(x => x.key === k); return s ? s.icon + ' ' + s.name : k; };
  F.surveyHtml = rep => rep.sv ? '' : `<section class="sv" id="sv"><h3>📝 Buổi học hôm nay thế nào?</h3>
    <div class="sv-row"><span>Hài lòng</span><div data-s="fun">${FACE.map((f, i) => `<button data-v="${i + 1}" aria-label="${i + 1} trên 5">${f}</button>`).join('')}</div></div>
    <div class="sv-row"><span>Hiệu quả</span><div data-s="eff">${FACE.map((f, i) => `<button data-v="${i + 1}" aria-label="${i + 1} trên 5">${f}</button>`).join('')}</div></div>
    <p class="small"><b>Phần nào thích, phần nào chán?</b> Chạm 1 lần = 👍, 2 lần = 👎</p><div class="chips" id="sv-st">${A.STEPS.filter(s => rep.parts[s.key] != null || (s.key === 'fun' && rep.kind && F.KINDS[rep.kind]?.min[3])).map(s => `<button class="chip" data-k="${s.key}">${s.key === 'fun' && F.KINDS[rep.kind] ? F.KINDS[rep.kind].icon + ' ' + F.KINDS[rep.kind].name : s.icon + ' ' + s.name}</button>`).join('')}</div>
    <textarea class="input" id="sv-note" rows="2" placeholder="Muốn góp ý thêm gì không? (không bắt buộc)"></textarea><button class="btn big wide" id="sv-go">Gửi cảm nhận</button></section>`;
  F.surveyBind = (view, rep) => {
    const el = view.querySelector('#sv'); if (!el) return; const a = { fun: 0, eff: 0, st: {} };
    el.querySelectorAll('[data-s]').forEach(g => g.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; a[g.dataset.s] = +b.dataset.v; g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
    el.querySelectorAll('#sv-st [data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k, v = a.st[k] === 1 ? -1 : a.st[k] === -1 ? 0 : 1; a.st[k] = v; b.className = 'chip' + (v > 0 ? ' like' : v < 0 ? ' dull' : ''); b.textContent = (v > 0 ? '👍 ' : v < 0 ? '👎 ' : '') + (b.dataset.n ||= b.textContent); });
    el.querySelector('#sv-go').onclick = () => {
      if (!a.fun || !a.eff) return A.toast('Chạm một khuôn mặt cho mỗi dòng nhé.');
      const h = S.history.find(x => x.id === rep.id) || rep, note = el.querySelector('#sv-note').value.trim(); h.sv = rep.sv = { ...a, at: Date.now() };
      const by = v => Object.keys(a.st).filter(k => a.st[k] === v).map(stepName).join(', ');
      const done = pending().length, L = A.feedback?.list?.();
      if (L) { const at = Math.max(Date.now(), ...L.map(x => x.at + 1)); L.push({ at, page: 'Cảm nhận cuối buổi', step: `HSK ${rep.level} ngày ${rep.day}${rep.kind ? ' · ' + F.KINDS[rep.kind].name : ''}`, shown: '', hash: '#today', kind: 'survey', text: `Hài lòng ${a.fun}/5 · Hiệu quả ${a.eff}/5${by(1) ? ' · Thích: ' + by(1) : ''}${by(-1) ? ' · Chán: ' + by(-1) : ''}${note ? `\n${note}` : ''}`, done: !note, ...(note ? {} : { fixedAt: at, mt: at, reply: `Đã ghi nhận (${Math.min(done, 7)}/7 buổi). Đủ 7 buổi app tự chỉnh bài học.` }) }); }
      const t = tune(); save(); A.feedback?.refresh?.(); A.sync?.flush?.();
      el.innerHTML = `<p class="good"><b>✅ Cảm ơn bạn! Đã ghi nhận.</b></p><p class="small">${t ? '🔧 Đủ một tuần, app vừa chỉnh bài học: ' + esc(t.lines.join(' ')) : `Còn ${Math.max(1, 7 - done)} buổi nữa là app tự chỉnh bài học theo cảm nhận của bạn.`}</p>`;
    };
  };
  const pending = () => S.history.filter(h => h.sv && h.sv.at > (S.tune?.at || 0));
  /** Đủ 7 lần cảm nhận: phần hay bị chê bớt 25% giờ, phần được thích thêm 20%, kiểu bài điểm thấp nhất đổi thành kiểu điểm cao nhất. */
  function tune() {
    const L = pending(); if (L.length < 7) return null;
    const net = {}, kd = {}, lines = [], mult = { ...(S.tune?.mult || {}) }; let swap = null;
    for (const h of L) { for (const k in h.sv.st || {}) net[k] = (net[k] || 0) + h.sv.st[k]; if (h.kind) (kd[h.kind] ||= []).push((h.sv.fun + h.sv.eff) / 2); }
    const lim = x => Math.min(1.5, Math.max(0.6, +x.toFixed(2)));
    for (const k in net) { if (k === 'exit') continue; if (net[k] <= -2) { mult[k] = lim((mult[k] || 1) * 0.75); lines.push(`Bớt giờ ${stepName(k)}.`); } else if (net[k] >= 2) { mult[k] = lim((mult[k] || 1) * 1.2); lines.push(`Thêm giờ ${stepName(k)}.`); } }
    const eff = L.reduce((a, h) => a + h.sv.eff, 0) / L.length, fun = L.reduce((a, h) => a + h.sv.fun, 0) / L.length;
    if (eff < 3) { mult.use = lim((mult.use || 1) * 1.2); mult.review = lim((mult.review || 1) * 1.1); lines.push('Hiệu quả còn thấp nên thêm giờ tự nói và ôn từ cũ.'); }
    const avg = Object.entries(kd).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]).sort((a, b) => a[1] - b[1]);
    if (avg.length > 1 && avg[0][1] < 3.2 && avg.at(-1)[1] - avg[0][1] >= 0.8) { swap = [avg[0][0], avg.at(-1)[0]]; lines.push(`Kiểu bài «${F.KINDS[swap[0]].name}» đổi thành «${F.KINDS[swap[1]].name}».`); }
    if (!lines.length) lines.push('Cảm nhận đều tốt nên giữ nguyên cách học.');
    S.tune = { at: Date.now(), mult, swap, lines, fun: +fun.toFixed(1), eff: +eff.toFixed(1) };
    const F0 = A.feedback?.list?.(); if (F0) F0.push({ at: Math.max(Date.now(), ...F0.map(x => x.at + 1)), page: 'Tổng kết tuần', step: '', shown: '', hash: '#today', kind: 'week', text: `Tổng kết ${L.length} buổi: hài lòng ${S.tune.fun}/5, hiệu quả ${S.tune.eff}/5. App đã tự chỉnh: ${lines.join(' ')} Cần xem lại sâu hơn các phần bị chê.`, done: false });
    return S.tune;
  }
  F._tune = tune;

  /* ---------- 👀 Theo dõi phần ít học ---------- */
  const HOW = {
    review: ['Ôn từ cũ', '🔁', [['🤔', 'Nhìn từ, tự nhớ nghĩa trong đầu trước, đừng nhìn đáp án vội.'], ['👆', 'Chọn đáp án. Sai cũng không sao, máy sẽ hỏi lại sau ba câu.'], ['🔊', 'Khi đáp án hiện ra, đọc to từ đó một lần theo giọng máy.'], ['📅', 'Từ nào sắp quên thì hôm sau tự quay lại. Bạn chỉ cần học đều.']]],
    sound: ['Phát âm', '🔊', [['👂', 'Bấm một ô, chỉ nghe, chưa đọc.'], ['🖐️', 'Bấm lại lần nữa, đưa tay theo thanh: ngang, lên, xuống lên, rơi mạnh.'], ['🗣️', 'Đọc to theo hai lần, miệng mở rộng hơn bình thường.'], ['🎯', 'Vào kiểm tra tai: nghe và chọn đúng thanh.']]],
    new: ['Từ mới', '🆕', [['👀', 'Nhìn chữ, nghe âm, rồi mới nhìn nghĩa.'], ['🗣️', 'Đọc to từ hai lần và câu ví dụ hai lần.'], ['🙈', 'Che nghĩa, tự nhắc lại trong ba giây.'], ['▶️', 'Nhớ được rồi mới bấm Tiếp.']]],
    grammar: ['Ngữ pháp', '🧩', [['📖', 'Đọc công thức và đọc to ba câu mẫu.'], ['👆', 'Chạm các cụm từ để xếp thành câu.'], ['↔️', 'Xếp nhầm thì giữ và kéo cụm từ sang chỗ đúng, không cần xếp lại từ đầu.'], ['🔊', 'Làm xong bấm nghe câu, rồi đọc theo một lần.']]],
    write: ['Chép chữ', '✍️', [['👀', 'Xem nét chạy một vòng, để ý nét đầu và nét cuối.'], ['✏️', 'Tô theo nét mờ, vừa viết vừa đọc to.'], ['🧠', 'Tự viết không nhìn mẫu.'], ['🔁', 'Muốn quen tay thì bấm Viết lại thêm hai lần.']]],
    shadow: ['Nói theo', '🎧', [['🔊', 'Bấm Nghe, nghe trọn câu một lần.'], ['🧩', 'Câu dài thì bấm Từng cụm: máy đọc một cụm, bạn nói theo một cụm.'], ['🎤', 'Bấm Nói theo và nói cả câu, bắt chước lên xuống như đang hát theo.'], ['👂', 'Nghe giọng mình cạnh giọng mẫu, sửa đúng một chỗ rồi nói lại.']]],
    use: ['Nói ra được', '💬', [['🇻🇳', 'Màn hình chỉ có tiếng Việt. Tự bật ra tiếng Trung thành tiếng.'], ['👀', 'Bí thì xem đáp án, rồi đọc to theo.'], ['✅', 'Tự chấm thật lòng: ngay, chậm, hay chưa được.'], ['📈', 'Qua bốn bậc, từ một từ đến câu của riêng bạn, là từ đó dùng được ngoài đời.']]],
    ai: ['Nói chuyện với cô AI', '🤖', [['🗂️', 'Vào Trợ lý AI, chọn một tình huống quen thuộc, ví dụ gọi món.'], ['🗣️', 'Trả lời bằng câu thật ngắn, sai cũng cứ nói.'], ['🆘', 'Bí thì nói tiếng Việt, cô sẽ chỉ cách nói.'], ['⏱️', 'Mỗi ngày năm phút là đủ.']]],
  };
  /** Hướng dẫn chạy như video: cảnh tự chuyển, có giọng đọc tiếng Việt và phụ đề. */
  F.guide = key => {
    const g = HOW[key]; if (!g) return; const [name, icon, sc] = g; let i = 0, tk = 0, play = true;
    const box = A.modal(`<h2>${icon} Cách học: ${name}</h2><div class="gd"><div class="gd-pic" id="gd-pic"></div><p class="gd-sub" id="gd-sub" aria-live="polite"></p><div class="gd-dots">${sc.map(() => '<i></i>').join('')}</div></div><div class="row center"><button class="btn ghost" id="gd-prev">◀</button><button class="btn" id="gd-play">⏸ Dừng</button><button class="btn ghost" id="gd-next">▶</button></div>`);
    const q = s => box.querySelector(s), show = async () => {
      const me = ++tk; q('#gd-pic').innerHTML = `<span>${sc[i][0]}</span>`; q('#gd-sub').textContent = `${i + 1}. ${sc[i][1]}`; box.querySelectorAll('.gd-dots i').forEach((d, j) => d.classList.toggle('on', j <= i));
      if (!play) return; await Promise.all([A.speak(sc[i][1], 1, 'vi'), sleep(3200)]); if (me !== tk || !box.isConnected || !play) return;
      if (i < sc.length - 1) { i++; show(); } else { play = false; q('#gd-play').textContent = '🔁 Xem lại'; }
    };
    const to = d => { tk++; A.stopSpeak(); i = Math.max(0, Math.min(sc.length - 1, i + d)); show(); };
    q('#gd-prev').onclick = () => to(-1); q('#gd-next').onclick = () => to(1);
    q('#gd-play').onclick = () => { play = !play; if (play && /Xem lại/.test(q('#gd-play').textContent)) i = 0; q('#gd-play').textContent = play ? '⏸ Dừng' : '▶ Chạy'; tk++; A.stopSpeak(); if (play) show(); };
    const end = setInterval(() => { if (!box.isConnected) { clearInterval(end); tk++; A.stopSpeak(); } }, 300);
    show();
  };
  F.hasGuide = k => !!HOW[k];
  /** Phần đáng nhắc nhất trong 7 buổi gần đây: bỏ qua nhiều, hoặc điểm thấp. */
  F.watch = () => {
    const H = S.history.filter(h => !h.own).slice(-7); if (H.length < 3) return null; const out = [];
    for (const k of ['review', 'sound', 'new', 'grammar', 'write', 'shadow', 'use']) {
      const v = H.filter(h => h.parts?.[k] != null), sk = H.filter(h => (h.skip || []).includes(k)).length, avg = v.length ? v.reduce((a, h) => a + h.parts[k], 0) / v.length : null;
      if (sk >= 2) out.push([sk * 40, k, `bạn đã bỏ qua ${sk} lần trong ${H.length} buổi gần đây`]); else if (avg != null && v.length >= 2 && avg < 60) out.push([100 - avg, k, `điểm trung bình mới ${Math.round(avg)}/100`]);
    }
    const talks = (A.brain?.mem?.().sessions || []).filter(s => Date.now() - new Date(s.date + 'T12:00') < 8 * 864e5).length; if (!talks) out.push([30, 'ai', '7 ngày qua chưa nói chuyện lần nào']);
    out.sort((a, b) => b[0] - a[0]); const t = A.dateKey(), hid = S.watchHide?.date === t ? S.watchHide.keys : []; const x = out.find(o => !hid.includes(o[1])); return x && { key: x[1], why: x[2] };
  };
  const hide = k => { const t = A.dateKey(); if (S.watchHide?.date !== t) S.watchHide = { date: t, keys: [] }; S.watchHide.keys.push(k); save(); };
  F.watchHtml = () => { const w = F.watch(); return !w ? '' : `<section class="card pad wt" id="wt"><button class="x" id="wt-x" aria-label="Ẩn hôm nay">×</button><p><b>👀 Đừng bỏ quên ${HOW[w.key][1]} ${HOW[w.key][0]}</b><br><span class="small muted">${w.why[0].toUpperCase() + w.why.slice(1)}.</span></p><div class="row"><button class="btn" id="wt-go">▶ Luyện ngay</button><button class="btn ghost" id="wt-how">❓ Tôi chưa biết học thế nào</button></div></section>`; };
  F.watchBind = view => {
    const w = F.watch(), el = view.querySelector('#wt'); if (!w || !el) return;
    el.querySelector('#wt-x').onclick = () => { hide(w.key); el.remove(); };
    el.querySelector('#wt-go').onclick = () => F.mini(w.key);
    el.querySelector('#wt-how').onclick = () => {
      const L = A.feedback?.list?.(), text = `Chưa biết học phần «${HOW[w.key][0]}» thế nào`;
      if (L && !L.some(x => x.text === text && !x.done)) { L.push({ at: Math.max(Date.now(), ...L.map(x => x.at + 1)), page: 'Hôm nay', step: 'Theo dõi phần ít học', shown: w.why, hash: '#today', text, done: false }); save(); A.feedback.refresh?.(); A.sync?.flush?.(); }
      F.guide(w.key);
    };
  };
  /** Luyện riêng một phần, ngoài buổi học. */
  F.mini = async key => {
    const page = { sound: 'sounds', grammar: 'grammar', write: 'write', ai: 'ai' }[key]; if (page) { location.hash = '#' + page; return; }
    if (key === 'review' || key === 'new') return A.quickTest(A.due().length ? A.due() : A.learned());
    const view = $('#view'); view.innerHTML = `<div class="page-head"><h2>${HOW[key][1]} Luyện nhanh: ${HOW[key][0]}</h2></div><div class="card step-body" id="mini"></div><div class="row"><button class="btn ghost" id="mini-x">✕ Về Hôm nay</button></div>`; scrollTo(0, 0);
    const el = $('#mini'), c = { el, get dead() { return !el.isConnected; }, timeUp: true }; $('#mini-x').onclick = () => A.go('today');
    const ids = shuffle(A.learned().filter(id => D.byId[id]?.e)).slice(0, 5);
    if (key === 'use') await F.use(c, { val() { } }, ids);
    else for (let i = 0; i < Math.min(3, ids.length) && !c.dead; i++) { const w = D.byId[ids[i]]; await A.shadowItem(c, { zh: w.e, py: w.ep, vi: w.ev }, { k: i + 1, n: Math.min(3, ids.length) }); }
    if (!c.dead) el.innerHTML = '<div class="center"><h3>👏 Xong rồi!</h3><p>Mỗi ngày thêm vài phút như vậy là đủ.</p></div>';
  };
})();
