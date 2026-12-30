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

  /* ---------- 🎬 Phim: 4 phần, mỗi phần có mục tiêu và mức đạt ----------
     v66: phim gốc nói nhanh, từ khó. Người học trình độ HSK 1–2 không cần hiểu hết: biết trước truyện + 4 từ khóa, xem lần 1 để hiểu truyện (đọc phụ đề Việt), lần 2 chỉ bắt 4 từ đó,
     kiểm tra, rồi tự nói được 3 trong 4 câu ngắn. Chạm tên phần để xem lại bất cứ lúc nào. Phim chưa đạt đủ 4 phần thì lần sau mở lại đúng phim đó (S.film[id].p). */
  const PART = ['Chuẩn bị', 'Xem phim', 'Kiểm tra', 'Kể lại'];
  const filmOf = id => { const f = (S.film ||= {})[id] ||= {}; f.p ||= [0, 0, 0, 0]; return f; };
  const passed = id => (S.film?.[id]?.p || []).filter(Boolean).length;
  const HARD = v => v.lv > S.level;
  function pickFilm(db) {
    if (!S.film) { const old = db.videos.filter(v => S.seenFun?.[v.id] && !HARD(v)).sort((a, b) => S.seenFun[b.id] - S.seenFun[a.id])[0]; if (old) filmOf(old.id); } /* phim đã xem ở v65 mà chưa theo được: học lại đúng phim đó theo cách mới */
    const half = db.videos.filter(v => S.film?.[v.id] && passed(v.id) < 4 && !S.film[v.id].drop).sort((a, b) => (S.seenFun?.[b.id] || 0) - (S.seenFun?.[a.id] || 0))[0]; if (half) return half;
    const fit = db.videos.filter(v => !HARD(v)); return least(fit.length ? fit : db.videos);
  }
  /** 4 từ khóa: từ có trong kho HSK, cấp thấp trước (dễ gặp lại ngoài đời hơn «được mùa»). */
  const keysOf = v => v.words.map((x, i) => ({ x, r: (D.words.find(w => w.h === x[0] && w.lv > 0)?.lv || 9) * 10 + i })).sort((a, b) => a.r - b.r).slice(0, 4).map(o => o.x);

  async function video(c, X, id) {
    const db = await F.load().catch(() => null);
    if (!db) { c.el.innerHTML = '<p class="bad">Chưa tải được danh sách phim (cần mạng). Bạn sang phần sau nhé.</p><div class="row end"><button class="btn" id="fn-go">Sang phần sau ▶</button></div>'; X.core(c); await click(c.el, '#fn-go'); return; }
    let v = db.videos.find(x => x.id === id) || pickFilm(db), own = null, keys, mine = [], at = 0, scored = new Set(); /* scored: câu đã tính điểm (mỗi câu một lần) */
    const st = () => own || filmOf(v.id); /* luôn lấy bản đang nằm trong S: đồng bộ có thể thay cả S.film giữa chừng */
    const open = x => { v = x; own = x.own ? { p: [0, 0, 0, 0] } : null; keys = keysOf(x); mine = []; scored = new Set(); if (st().drop) { delete st().drop; st().t = Date.now(); } at = Math.max(0, st().p.findIndex(p => !p)); save(); };
    open(v);
    const pass = (k, ok = 1) => { if (ok) { st().p[k] = 1; st().t = Date.now(); save(); drawTabs(); } };
    const drawTabs = () => c.el.querySelectorAll('.fn-tab').forEach((b, i) => { b.classList.toggle('on', i === at); b.innerHTML = `${st().p[i] ? '✅' : i + 1} ${PART[i]}`; });
    const goal = (g, how) => `<div class="fn-goal"><p>🎯 <b>Mục tiêu:</b> ${g}</p><ol>${how.map(x => `<li>${x}</li>`).join('')}</ol></div>`;
    const wordCards = L => `<div class="fn-words">${L.map(([h, p, m]) => `<button class="bd" data-say="${esc(h)}"><b class="han">${esc(h)}</b><i class="py">${esc(p)}</i><span>${esc(m)}</span></button>`).join('')}</div>`;
    const lines = L => L.map(([z, p, m]) => `<div class="wc-ex">${say(z)}<div><div class="han">${esc(z)}</div><div class="py small">${esc(p)}</div><div class="muted small">${esc(m)}</div></div></div>`).join('');
    const btns = (b, L) => new Promise(r => { b.querySelectorAll('[data-go]').forEach(x => x.onclick = () => r(L[x.dataset.go])); });
    const quizWord = async (b, [h, p, m], mode) => X.ask(b, { info: `<b class="han">${esc(h)}</b><span class="py">${esc(p)}</span><span>${esc(m)}</span>`, say: h, audio: h, prompt: `<div class="q-han">${mode ? '👂' : esc(h)}</div><p class="muted small">${mode ? 'Nghe từ này, nghĩa là gì?' : 'Từ này nghĩa là gì?'} ${say(h)}</p>`, choices: shuffle([m, ...shuffle((v.words.length > 3 ? v.words : [...v.words, ...D.words.slice(0, 40).map(w => [w.h, w.p, short(w.m)])]).map(x => x[2]).filter(x => x !== m)).slice(0, 3)]).map(x => ({ label: esc(x), ok: x === m })) });

    /* Mỗi phần vẽ vào ô riêng b; trả về số phần kế tiếp hoặc 'end'. */
    const RUNP = [
      async b => {
        const own = !keys.length;
        b.innerHTML = (own ? goal('Chọn phim vừa sức, bạn hiểu truyện là được.', ['Xem có phụ đề.', 'Gặp từ hay thì lưu lại.']) : goal(`nhớ nghĩa <b>${keys.length} từ khóa</b> và biết trước truyện.`, ['Đọc tóm tắt truyện.', 'Bấm từng từ, đọc to 2 lần.', 'Bấm «Kiểm tra từ». Đúng hết là đạt.']))
          + `<h3>🎬 <span class="han">${esc(v.zh)}</span> · ${esc(v.vi)}${v.min ? ` <span class="small muted">${v.min}</span>` : ''}</h3>${!v.own && HARD(v) ? '<p class="warn small">Phim này khó hơn trình độ của bạn. Chỉ cần bắt được vài từ khóa.</p>' : ''}${v.gist ? `<p class="tip small">${esc(v.gist)}</p>` : ''}
          ${keys.length ? wordCards(keys) : ''}
          ${v.retell.length ? `<details class="peek"><summary>📖 Đọc trước truyện bằng ${v.retell.length} câu dễ</summary>${lines(v.retell)}</details>` : ''}
          <button class="btn big wide" data-go="ok">${own ? 'Xem phim ▶' : 'Kiểm tra từ ▶'}</button>
          <details class="peek"><summary>🔀 Chọn phim khác, hoặc dán link YouTube</summary><div class="fn-list">${[...db.videos].sort((x, y) => x.lv - y.lv).map(x => `<button class="fn-pick${x.id === v.id ? ' on' : ''}" data-v="${x.id}"><b class="han">${esc(x.zh)}</b><span class="small">${esc(x.vi)} · ${x.min} · ${HARD(x) ? '🔴 khó' : '🟢 vừa sức'}${S.film?.[x.id] ? ` · đạt ${passed(x.id)}/4` : ''}</span></button>`).join('')}</div>
            <div class="row"><input class="input" id="fn-url" placeholder="Dán link YouTube" inputmode="url"><button class="btn ghost" id="fn-use">Dùng link này</button></div></details>`;
        const r = await new Promise(res => {
          b.querySelector('[data-go]').onclick = () => res('ok');
          b.querySelectorAll('[data-v]').forEach(x => x.onclick = () => { if (S.film?.[v.id] && !passed(v.id)) delete S.film[v.id]; else if (S.film?.[v.id] && passed(v.id) < 4) { S.film[v.id].drop = 1; S.film[v.id].t = Date.now(); } open(db.videos.find(y => y.id === x.dataset.v)); res('re'); });
          b.querySelector('#fn-use').onclick = () => { const y = yid(b.querySelector('#fn-url').value.trim()); if (!y) return A.toast('Link YouTube chưa đúng. Ví dụ: https://www.youtube.com/watch?v=…'); open({ id: y, own: 1, zh: '我的视频', vi: 'Phim bạn chọn', min: '', lv: 0, words: [], retell: [], q: [] }); res('own'); };
        });
        if (r === 're') return at; if (r === 'own' || own) { pass(0); return 1; }
        const qs = shuffle(keys).map(k => ({ k })); let n = 0;
        while (qs.length) { const q = qs.shift(), ok = await quizWord(b, q.k, n++ % 2); if (!ok) qs.push(q); }
        keys.forEach(k => learnWord(k, 'film')); save(); pass(0); A.act(2); A.toast('✅ Nhớ đủ từ khóa. Giờ xem phim, tai sẽ bắt được chúng.', 2600); return 1;
      },
      async b => {
        let turn = 1; const need = Math.min(2, keys.length), hit = new Set();
        const G = [['hiểu truyện: ai, chuyện gì xảy ra, kết thế nào.', ['Cứ đọc phụ đề tiếng Việt, chưa cần nghe hiểu.', 'Nhìn hình, đoán chuyện.', 'Hết phim bấm nút dưới.']], [`nghe ra <b>ít nhất ${need} từ khóa</b>.`, ['Tua về đầu phim, xem lại.', 'Nghe thấy từ nào thì chạm từ đó.', 'Nhanh quá thì bấm ⚙️ trong phim, chọn tốc độ 0.75.']]];
        b.innerHTML = `<div id="fn-g"></div><div class="fn-video"><iframe src="https://www.youtube-nocookie.com/embed/${v.id}?playsinline=1&rel=0" title="${esc(v.vi)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
          ${keys.length ? `<div class="chips fn-hear">${keys.map(([h, p, m], i) => `<button class="chip" data-w="${i}"><span class="han">${esc(h)}</span> <span class="small">${esc(p)} · ${esc(m)}</span></button>`).join('')}</div>` : ''}
          <button class="btn big wide" id="fn-done"></button>
          <details class="peek"${v.own ? ' open' : ''}><summary>＋ Lưu từ hay gặp trong phim</summary><div class="row fn-add"><input class="input" id="fn-w" placeholder="朋友, pengyou, bạn"><button class="btn ghost" id="fn-wadd">＋ Lưu từ</button></div><div class="chips" id="fn-mine"></div></details>
          <p class="small muted">Không phát được? <a href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener">Mở trên YouTube</a> rồi quay lại đây.</p>`;
        const draw = () => { b.querySelector('#fn-g').innerHTML = goal(`<span class="badge">Lần ${turn}</span> ${G[turn - 1][0]}`, G[turn - 1][1]); b.querySelector('#fn-done').textContent = turn === 1 && need ? 'Xong lần 1, tôi hiểu truyện ▶' : 'Xem xong ▶'; }; draw();
        b.querySelectorAll('[data-w]').forEach(x => x.onclick = () => { x.classList.toggle('on'); x.classList.contains('on') ? hit.add(x.dataset.w) : hit.delete(x.dataset.w); });
        const inp = b.querySelector('#fn-w'), add = async () => {
          const q = inp.value.trim(); if (!q) return; let w = null;
          if (/[\u4e00-\u9fff]/.test(q)) { const h = q.replace(/[^\u4e00-\u9fff]/g, ''); w = D.words.find(x => x.h === h); if (!w) { const e = await A.dict?.info?.(h).catch(() => null); if (e?.p) w = learnWord([h, e.p, e.m], 'film'); } }
          else { const p = A.plain(q), l = q.toLowerCase(); w = D.words.find(x => A.plain(x.p) === p) || D.words.find(x => x.m.toLowerCase().split(/[·;,]/).some(s => s.trim() === l)); }
          if (!inp.isConnected) return; if (!w) return A.toast('Chưa tìm thấy từ này trong từ điển. Thử gõ chữ Hán.');
          if (!S.words[w.id]) S.words[w.id] = { box: 0, due: A.dayNum() + 1, ok: 0, bad: 0, t: Date.now() };
          if (!mine.includes(w)) mine.push(w); save(); inp.value = ''; b.querySelector('#fn-mine').innerHTML = mine.map(x => `<button class="chip on" data-say="${esc(A.tts(x))}"><span class="han">${esc(x.h)}</span> ${esc(short(x.m))}</button>`).join('');
        };
        b.querySelector('#fn-wadd').onclick = add; inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) add(); };
        for (let warned = false; ;) {
          await click(b, '#fn-done'); A.act(2); if (!v.own) seen(v.id);
          if (turn === 1 && need) { turn = 2; draw(); b.scrollIntoView({ block: 'start' }); continue; }
          if (hit.size < need && !warned) { warned = true; A.toast(`Mới bắt được ${hit.size}/${need} từ. Xem lại một đoạn nữa, hoặc bấm lần nữa để đi tiếp.`, 3600); b.querySelector('#fn-done').textContent = 'Vẫn đi tiếp ▶'; continue; }
          pass(1, hit.size >= need); return 2;
        }
      },
      async b => {
        const qw = [...keys, ...mine.map(w => [w.h, w.p, short(w.m)])], total = qw.length + v.q.length, bad = [];
        if (!total) { b.innerHTML = goal('có ít nhất một từ mới từ phim này.', ['Bạn chưa lưu từ nào.', 'Quay lại phim, lưu 2–3 từ bạn nghe thấy.']) + '<div class="row"><button class="btn" data-go="v">🎬 Quay lại phim</button><button class="btn ghost" data-go="n">Đi tiếp ▶</button></div>'; X.core(c); return btns(b, { v: 1, n: 3 }); }
        b.innerHTML = goal('đúng từ <b>80%</b>.', [`${total} câu: nghe từ khóa${v.q.length ? ' và hỏi về truyện' : ''}.`, 'Chưa đạt thì xem lại phần bị sai, rồi làm lại.']) + '<button class="btn big wide" data-go="ok">Bắt đầu ▶</button>'; await btns(b, { ok: 1 });
        let good = 0; const once = k => !scored.has(k) && !!scored.add(k);
        for (const k of shuffle(qw)) { const ok = await quizWord(b, k, 1); if (once(k[0])) { X.score(ok); const w = D.words.find(x => x.h === k[0]) || (S.custom || []).find(x => x.h === k[0]); if (w && S.words[w.id]) { A.grade(w.id, ok); if (!ok) X.miss?.(w.id); } } ok ? good++ : bad.push(k); }
        let story = 0; for (const [q, o, a] of v.q) { const ok = await X.ask(b, { prompt: `<p class="small muted">🎬 Nội dung phim</p><div class="q-mean">${esc(q)}</div>`, choices: shuffle(o.map((t, i) => ({ label: esc(t), ok: i === a }))) }); if (once(q)) X.score(ok); ok ? good++ : story++; }
        const pc = Math.round(100 * good / total), ok = pc >= 80; pass(2, ok); X.core(c); save();
        b.innerHTML = `<div class="center"><div class="big-score">${good}/${total}</div><h3>${ok ? '✅ Đạt!' : `🔁 Chưa đạt (cần 80%, bạn được ${pc}%)`}</h3></div>${bad.length ? `<p><b>Từ cần học lại:</b></p>${wordCards(bad)}` : ''}${story ? '<p>Phần truyện chưa chắc: xem lại phim, đọc phụ đề Việt.</p>' : ''}
          <div class="fn-next">${ok ? '<button class="btn big" data-go="n">Sang Kể lại ▶</button><button class="btn ghost" data-go="a">🔁 Làm lại</button>' : '<button class="btn big" data-go="a">🔁 Làm lại</button><button class="btn ghost" data-go="v">🎬 Xem lại phim</button><button class="btn ghost" data-go="w">📖 Học lại từ</button><button class="link" data-go="n">Để sau, đi tiếp ▶</button>'}</div>`;
        return btns(b, { a: 2, v: 1, w: 0, n: 3 });
      },
      async b => {
        X.core(c);
        if (!v.retell.length) {
          const ws = [...keys.map(k => D.words.find(w => w.h === k[0])).filter(Boolean), ...mine];
          b.innerHTML = goal('nói được <b>2 câu</b> về phim, mỗi câu dùng một từ dưới đây.', ['Câu thật ngắn, ví dụ: 我喜欢… (tôi thích…).', 'Nói sai cũng được, miễn là nói thành tiếng.']) + `<div class="chips">${ws.map(w => `<button class="chip" data-say="${esc(A.tts(w))}"><span class="han">${esc(w.h)}</span> ${esc(short(w.m))}</button>`).join('')}</div><button class="btn big wide" data-go="ok">✅ Tôi đã nói 2 câu ▶</button>`;
          await btns(b, { ok: 1 }); pass(3); A.act(1); return 'end';
        }
        const L = v.retell, need = Math.max(1, L.length - 1); let good = 0;
        for (let i = 0; i < L.length; i++) {
          const [z, p, m] = L[i];
          b.innerHTML = goal(`tự nói được <b>${need}/${L.length} câu</b> khi chỉ nhìn tiếng Việt.`, ['Nghe, đọc to theo 2 lần.', 'Che chữ, tự nói lại.']) + `<p class="small muted">Câu ${i + 1}/${L.length} · đã nói được ${good}</p>${lines([L[i]])}<button class="btn big wide" data-go="ok">🙈 Che chữ, tôi tự nói ▶</button>`;
          A.speak(z, 0.7); await btns(b, { ok: 1 }); A.stopSpeak();
          const box = document.createElement('div'); b.replaceChildren(box);
          const g = await card({ el: box, get dead() { return c.dead || !box.isConnected; } }, { h: z, p, m, e: z, ep: p, ev: m }, 2, z, p, m, i + 1); if (g >= 60) good++;
        }
        const ok = good >= need; pass(3, ok);
        b.innerHTML = `<div class="center"><div class="big-score">${good}/${L.length}</div><h3>${ok ? '✅ Bạn đã tự kể được truyện này!' : `🔁 Cần ${need} câu. Nghe lại rồi thử lần nữa.`}</h3></div><div class="fn-next">${ok ? '<button class="btn big" data-go="n">Xong ▶</button><button class="btn ghost" data-go="a">🔁 Kể lại lần nữa</button>' : '<button class="btn big" data-go="a">🔁 Thử lại</button><button class="link" data-go="n">Để sau ▶</button>'}</div>`;
        return btns(b, { a: 3, n: 'end' });
      },
    ];
    c.el.innerHTML = `<div class="fn-steps">${PART.map((_, i) => `<button class="fn-tab" data-p="${i}"></button>`).join('')}</div><div id="fn-b"></div>`;
    let jump; c.el.querySelectorAll('.fn-tab').forEach(b => b.onclick = () => jump?.(+b.dataset.p));
    for (;;) {
      const old = c.el.querySelector('#fn-b'), b = old.cloneNode(false); old.replaceWith(b); drawTabs(); A.stopSpeak(); A.stopListen(); if (at) top(c);
      const go = await Promise.race([new Promise(r => jump = r), RUNP[at](b)]); if (c.dead) return;
      if (go !== 'end') { at = go; continue; }
      const left = PART.filter((_, i) => !st().p[i]); drawTabs();
      if (!left.length || v.own) return A.toast('🎉 Đạt đủ các phần của phim này!', 2600);
      b.innerHTML = `<div class="center"><h3>Còn ${left.length} phần chưa đạt</h3><p>${left.map(x => `🔁 ${x}`).join(' · ')}</p><p class="small muted">Xem lại bao nhiêu lần cũng được. Để sau thì lần tới app mở lại đúng phim này.</p></div><div class="fn-next"><button class="btn big" data-go="r">🔁 Làm phần chưa đạt</button><button class="btn ghost" data-go="x">Để lần sau ▶</button></div>`;
      const z = await Promise.race([new Promise(r => jump = r), btns(b, { r: st().p.findIndex(p => !p), x: 'out' })]); if (c.dead || z === 'out') return; at = z;
    }
  }
  /** Trang Hôm nay: phim đang học dở, mở lại lúc nào cũng được (không cần vào buổi học). */
  F.filmHtml = () => {
    const ks = Object.keys(S.film || {}).sort((a, b) => (S.film[b].t || 0) - (S.film[a].t || 0)), half = ks.find(k => passed(k) < 4 && passed(k) > 0 && !S.film[k].drop), id = half || ks.find(k => passed(k) === 4);
    return id ? `<button class="card pad fn-half" id="fn-half" data-f="${esc(id)}"><b>🎬 ${half ? `Phim đang học: đạt ${passed(id)}/4 phần` : 'Xem lại phim đã học'}</b><span class="small muted">${half ? 'Chạm để xem lại hoặc làm nốt phần chưa đạt.' : 'Chạm để xem lại phim, từ khóa hoặc kể lại.'}</span></button>` : '';
  };
  F.filmBind = view => { const b = view.querySelector('#fn-half'); if (b) b.onclick = () => F.film(b.dataset.f); };
  F.film = async id => {
    $('#view').innerHTML = '<div class="card step-body" id="mini"></div><div class="row"><button class="btn ghost" id="mini-x">✕ Về Hôm nay</button></div>'; scrollTo(0, 0); $('#mini-x').onclick = () => A.go('today');
    const el = $('#mini'), c = { el, get dead() { return !el.isConnected; }, timeUp: true };
    await video(c, { ask: (b, q) => A.askQ(b, q), score() { }, miss() { }, core() { } }, id); if (!c.dead) A.go('today');
  };

  /* ---------- 😂 Truyện cười ---------- */
  async function story(c, X) {
    const db = await F.load().catch(() => null); if (!db) { c.el.innerHTML = '<p class="bad">Chưa tải được truyện (cần mạng).</p><div class="row end"><button class="btn" id="fn-go">Sang phần sau ▶</button></div>'; X.core(c); await click(c.el, '#fn-go'); return; }
    let again = false; const s = least(db.stories), who = [...new Set(s.lines.map(l => l[0]))];
    const row = ([w, z, p, m], hide) => `<div class="fn-line${who.indexOf(w) % 2 ? ' r' : ''}${hide ? ' hide' : ''}"><small>${esc(w)}</small><div class="fn-bub"><div class="han">${esc(z)}</div><div class="py small">${esc(p)}</div><div class="small muted fn-vi">${esc(m)}</div>${say(z)}</div></div>`;
    /* Đọc lần 1: từng câu hiện dần, nghĩa Việt che lại, chạm mới xem. */
    for (let good = false; !good;) {
    c.el.innerHTML = `<h3>${s.icon} <span class="han">${esc(s.zh)}</span></h3><div class="fn-goal"><p>🎯 <b>Mục tiêu:</b> hiểu chỗ buồn cười (đúng hết câu hỏi), rồi đọc trọn vai của mình.</p><ol><li>Nghe từng câu, tự đoán nghĩa.</li><li>Chạm vào câu để xem nghĩa.</li></ol></div><div class="fn-chat"></div><button class="btn big wide" id="fn-next">Câu tiếp ▶</button>`;
    const chat = c.el.querySelector('.fn-chat'), nx = c.el.querySelector('#fn-next');
    chat.onclick = e => e.target.closest('.fn-line')?.classList.add('open');
    for (let i = 0; i < s.lines.length; i++) {
      chat.insertAdjacentHTML('beforeend', row(s.lines[i])); chat.lastElementChild.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); A.speak(s.lines[i][1]);
      if (i === s.lines.length - 1) nx.textContent = 'Hiểu rồi, trả lời câu hỏi ▶'; await click(c.el, '#fn-next'); if (c.dead) return;
    }
    seen(s.id); A.act(2); A.stopSpeak(); let bad = 0;
    for (const [q, o, a] of s.q) { const ok = await X.ask(c.el, { prompt: `<div class="q-mean">${esc(q)}</div>`, choices: shuffle(o.map((t, i) => ({ label: esc(t), ok: i === a }))) }); if (c.dead) return; if (!again) X.score(ok); if (!ok) bad++; }
    good = !bad; if (bad) { again = true; c.el.innerHTML = '<div class="center"><h3>🔁 Chưa hiểu hết truyện</h3><p>Đọc lại một lượt, nhớ chạm vào câu để xem nghĩa.</p></div><div class="fn-next"><button class="btn big" id="fn-re">📖 Đọc lại truyện</button><button class="link" id="fn-ok">Đi tiếp ▶</button></div>'; const z = await Promise.race([click(c.el, '#fn-re'), click(c.el, '#fn-ok')]); if (c.dead) return; good = z.id === 'fn-ok'; }
    }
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
    c.el.innerHTML = `<div class="fn-goal"><p>🎯 <b>Mục tiêu:</b> chơi ít nhất hai trò, phá một kỷ lục của mình.</p><ol><li>Từ trong trò chơi là từ bạn đã học.</li><li>Gặp từ nào thì đọc to từ đó.</li></ol></div><div class="game-cards">${[['match', '⚡', 'Ghép đôi'], ['rain', '🌧️', 'Mưa chữ'], ['ear', '👂', 'Tai thính']].map(([k, i, n]) => `<button class="card game-card" data-g="${k}"><span>${i}</span><b>${n}</b><i>Kỷ lục: ${S.best[k] || 0}</i></button>`).join('')}</div><div id="fn-game" class="card pad" hidden></div><button class="btn big wide" id="fn-end">Chơi đủ rồi ▶</button>`;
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
        <p class="small muted">${free ? 'Nói một câu thật về bạn, có dùng từ:' : 'Nói bằng tiếng Trung:'}</p><div class="us-vi">${free ? `<span class="han">${esc(w.h)}</span> <small>${esc(w.p)} · ${esc(short(w.m))}</small>` : `${esc(vi)}${rung === 0 ? ` <small>(${[...zh].length} chữ)</small>` : ''}`}</div>
        ${rung === 1 ? `<p class="us-hint">💡 <span class="han">${esc(w.h)}</span> <span class="py">${esc(w.p)}</span> = ${esc(short(w.m))}</p>` : ''}<div class="sp-heard" id="us-heard"></div><div id="us-take"></div>
        <div id="us-ans" hidden></div>
        <div class="us-act" id="us-act"><button class="btn big mic" id="us-mic">🎤 Nói</button><button class="btn ghost big" id="us-show">👀 ${free ? 'Xem câu mẫu' : 'Xem đáp án'}</button></div>
        <p class="small muted center" id="us-tip">Nói thành tiếng trước đã, kể cả khi chưa chắc.</p></div>`;
      const heard = el.querySelector('#us-heard'), tip = el.querySelector('#us-tip'), take = el.querySelector('#us-take'), R = A.recTools; let fails = 0, quiet = 0, last = '';
      /* ok: máy nghe khớp → tính luôn là nói được, người học chỉ bấm Tiếp. Không khớp mà người học chắc mình nói đúng → cũng tính, và ghi lại chỗ máy nghe nhầm. */
      const reveal = (pre, ok) => {
        if (shown) return; shown = true; A.stopListen(); if (!take.innerHTML) A.speak(free ? (w.e || w.h) : zh);
        const a = el.querySelector('#us-ans'); a.hidden = false; a.innerHTML = `<div class="why-s">${say(free ? w.e || w.h : zh, '🔊 Nghe', 'btn ghost sm')}<span class="han">${esc(free ? w.e || w.h : zh)}</span><span class="py small">${esc(free ? w.ep || w.p : py)}</span>${free ? `<span class="muted small">${esc(w.ev || short(w.m))}</span>` : ''}</div>`;
        el.querySelector('#us-act').innerHTML = ok ? `<button class="btn ok3" data-g="100">✅ Đã tính là nói được · Tiếp ▶</button><button class="btn ghost ok3" data-g="60">🟡 Đúng nhưng nhớ ra chậm</button>`
          : `<button class="btn ok3" data-g="100"${last ? ' data-mis="1"' : ''}>${last ? '🙋 Tôi nói đúng, máy nghe nhầm' : '✅ Nói được ngay'}</button><button class="btn ghost" data-g="60">🟡 Nhớ ra chậm</button><button class="btn ghost" data-g="0">❌ Chưa nói được</button>`;
        tip.textContent = pre || 'Đọc to lại theo giọng mẫu một lần, rồi tự chấm thật lòng.';
        el.querySelectorAll('#us-act [data-g]').forEach(b => b.onclick = () => { A.stopSpeak(); R.stopTake(); if (b.dataset.mis) A.misheard(zh, last); res(+b.dataset.g); });
      };
      el.querySelector('#us-show').onclick = () => reveal();
      const mic = el.querySelector('#us-mic');
      /* Máy này không nghe để chấm được (iPhone / iPad chưa có khóa AI…): ghi âm rồi tự so với giọng mẫu, không bắt chờ. */
      const selfRec = async () => {
        if (!R.canRecord || A.micBlocked) return reveal('Máy này chưa chấm giọng được. So với đáp án rồi tự chấm nhé.');
        busy = true; let blob; try { blob = await R.recordOnce({ zh }, mic); } catch { A.micBlocked = true; } busy = false; if (!el.isConnected || c.dead || shown) return;
        mic.textContent = '🎤 Nói lại'; mic.onclick = go; const row = R.takeRow(take, blob, { zh }, () => S.rate); if (!row) { tip.textContent = 'Chưa thu được tiếng. Nói to hơn, gần micro, rồi bấm lại.'; return; }
        reveal('Nghe lại giọng mình cạnh giọng mẫu, rồi tự chấm.');
      };
      const go = async () => {
        if (document.body.classList.contains('listening')) return A.finishListen(); if (busy) return;
        const noEar = R.ios && !A.voice?.whisperReady?.() && (!A.hasMic || (A.iosSrFail || 0) >= 1); if (noEar || (!A.hasMic && !A.voice?.whisperReady?.()) || A.micBlocked) return selfRec();
        busy = true; mic.textContent = '👂 Nói đi, xong thì chạm'; heard.textContent = '';
        const r = await A.listen(t => heard.textContent = t).catch(() => ({ error: 'x' })); busy = false; if (!el.isConnected || c.dead || shown) return; mic.textContent = '🎤 Nói lại';
        if (r.error === 'ios') { A.iosSrFail = (A.iosSrFail || 0) + 1; tip.textContent = 'Bộ nghe của Safari không trả lời. Bấm 🎤 lần nữa: app ghi âm để bạn tự so.'; return; }
        if (r.error === 'blocked') { A.micBlocked = true; tip.textContent = A.micHelp('blocked'); return; }
        if (r.error || !r.text) { heard.textContent = ''; if (++quiet >= 2) return reveal('Máy vẫn chưa nghe được. So với đáp án rồi tự chấm nhé.'); tip.textContent = 'Máy chưa nghe thấy gì. Nói to hơn, gần micro, rồi bấm 🎤 lần nữa.'; return; }
        const show = t => heard.innerHTML = `Máy nghe được: <span class="han">${esc(t)}</span> <span class="py">${esc(A.heardPy(t))}</span>`; show(r.text);
        if (free) { const has = A.hanOnly(r.text).includes(w.h) || A.judge(w.h, r.text, w.p).score >= 80; last = has ? '' : r.text; return reveal(has ? `👍 Câu của bạn có dùng ${w.h}.` : `Máy chưa nghe thấy ${w.h} trong câu.`, has); }
        /* Cả câu: có nhiều cách nói cùng ý, chỉ cần dùng đúng từ đang học và khớp từ 65%. Một từ: khớp 80%. */
        const j = A.judge(zh, r.text, py, r.alts), word = rung === 0 || A.hanOnly(A.toSimp(r.text)).includes(w.h) || A.judge(w.h, r.text, w.p).score === 100, ok = rung === 0 ? j.score >= 80 : j.score >= (word ? 65 : 80);
        if (j.alt) show(j.alt); if (ok) { A.beep(true); return reveal(`✅ Khớp ${j.score}/100. Bật ra được rồi đấy!`, true); }
        last = r.text; const said = A.hanOnly(r.text), syn = rung === 0 && D.words.find(x => x.h === said && x.h !== w.h && sameMean(x, w));
        if (syn && fails < 2) { fails++; tip.innerHTML = `👍 <b class="han">${esc(syn.h)}</b> cũng có nghĩa này. Từ cần nhớ hôm nay là từ khác, có ${[...zh].length} chữ. Thử lại nhé.`; return; }
        if (++fails < 2) { tip.textContent = `Chưa khớp (${j.score}/100). Nói lại lần nữa cho rõ, hoặc xem đáp án.`; return; }
        A.beep(false); reveal(`Khớp ${j.score}/100. So chữ máy nghe được với đáp án. Nếu bạn nói đúng thì bấm nút đầu.`);
      };
      mic.onclick = go;
    });
  }
  /** Hai từ có chung một nghĩa tiếng Việt (回去 / 回来 / 返回 = trở về). */
  const parts = w => String(w.m).toLowerCase().split(/[·;,/()]/).map(x => x.trim()).filter(x => x.length > 1), sameMean = (a, b) => { const B = new Set(parts(b)); return parts(a).some(x => B.has(x)); };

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
    write: ['Chép chữ', '✍️', [['✍️', 'Lượt một: nét xanh chạy mẫu ngay trong ô, tô theo từng nét.'], ['✏️', 'Lượt hai: chỉ còn chữ mờ, tự tô hết chữ.'], ['🧠', 'Lượt ba: ô trống, nhớ lại và viết. Bí thì chờ gợi ý.'], ['🗣️', 'Vừa viết vừa đọc to. Muốn quen tay thì bấm Viết lại cho quen.']]],
    video: ['Xem phim', '🎬', [['📖', 'Đọc tóm tắt truyện và học bốn từ khóa trước.'], ['🇻🇳', 'Xem lần một: đọc phụ đề tiếng Việt, chỉ cần hiểu truyện.'], ['👂', 'Xem lần hai: chỉ rình bốn từ khóa, nghe thấy từ nào thì chạm từ đó.'], ['🗣️', 'Kiểm tra, rồi tự kể ba câu ngắn. Phần nào chưa đạt thì chạm tên phần đó để làm lại.']]],
    story: ['Truyện cười', '😂', [['👂', 'Nghe từng câu, thử đoán nghĩa.'], ['👆', 'Chạm vào câu để xem nghĩa.'], ['🎭', 'Đóng vai: đọc to câu của mình như đang diễn.']]],
    shadow: ['Nói theo', '🎧', [['🔊', 'Bấm Nghe, nghe trọn câu một lần.'], ['🧩', 'Câu dài thì bấm Từng cụm: máy đọc một cụm, bạn nói theo một cụm.'], ['🎤', 'Bấm Nói theo và nói cả câu, bắt chước lên xuống như đang hát theo.'], ['👂', 'Nghe giọng mình cạnh giọng mẫu, sửa đúng một chỗ rồi nói lại.']]],
    use: ['Nói ra được', '💬', [['🇻🇳', 'Màn hình chỉ có tiếng Việt. Tự bật ra tiếng Trung thành tiếng.'], ['👀', 'Bí thì xem đáp án, rồi đọc to theo.'], ['✅', 'Máy nghe khớp thì tự tính. Máy nghe nhầm thì bấm: Tôi nói đúng.'], ['📈', 'Qua bốn bậc, từ một từ đến câu của riêng bạn, là từ đó dùng được ngoài đời.']]],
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
