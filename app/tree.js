/* 🌳 Cây từ: học từ vựng THEO CẤU TRÚC (v62, theo góp ý của người học ngày 2026-12-26).
   Hai loại cây:
   1. Cây CHỦ ĐỀ (data/trees.json, soạn tay): gốc = chủ đề (gia đình, giao thông…), cành = nhóm nhỏ (bố mẹ, anh chị em, dâu rể…), lá = từ.
   2. Cây CHỮ GỐC (dựng lúc chạy): gốc = một chữ Hán (学), cành = «学 đứng đầu» (学习, 学生…) và «学 đứng sau» (大学, 同学…).
      Nguồn: kho HSK 1–5 của app (nghĩa đã rà) + từ điển mở rộng data/dict.txt (chỉ lấy từ có cấp HSK 1–9 cho cành chính; từ ngoài HSK nằm ở cành «Mở rộng»).
   Học một cành: xem thẻ từng từ (tối đa 8 từ một lượt) → kiểm tra ngay, mỗi từ phải đúng một lần. Phương án nhiễu lấy từ chính cây đó (dễ nhầm nhất).
   Từ đã học vào kho ôn tập ngắt quãng như mọi từ khác (từ ngoài kho HSK lưu ở S.custom qua A.customWord). Không thêm trạng thái mới: tiến độ của cây tính từ S.words.
   Tệp này tự chèn mục menu và tệp CSS của nó (tree.css), nên index.html chỉ cần một dòng <script>. */
(() => {
  'use strict';
  const A = window.App, { $, esc, shuffle, sleep, S, D, save } = A;
  const V = (document.currentScript?.src.match(/[?&]v=(\w+)/) || [])[1] || '1';
  const HAN = /[\u4e00-\u9fff]/;
  const short = m => String(m || '').split(' · ')[0];
  const cut = (s, n = 34) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };

  { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'tree.css?v=' + V; document.head.appendChild(l); }
  document.addEventListener('DOMContentLoaded', () => {
    const more = $('#nav-more'); if (!more || $('#nav a[data-page="tree"]')) return;
    const a = document.createElement('a'); a.className = 'x'; a.href = '#tree'; a.dataset.page = 'tree'; a.innerHTML = '<i>🌳</i><span>Cây từ</span>';
    more.parentNode.insertBefore(a, $('#nav a.x') || more);
  });

  /* ---------- Dữ liệu ---------- */
  let themesP = null, dictP = null;
  const loadThemes = () => themesP ||= fetch('../data/trees.json?v=' + V).then(r => { if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); }).catch(e => { themesP = null; throw e; });
  /* Từ điển mở rộng: cùng địa chỉ với bong bóng 💬 nên trình duyệt chỉ tải một lần. Ở đây chỉ cần chỉ mục «chữ → các từ chứa chữ đó». */
  const loadDict = () => dictP ||= fetch('../data/dict.txt?v=1').then(r => { if (!r.ok) throw Error('HTTP ' + r.status); return r.text(); }).then(t => {
    const byChar = new Map(), single = new Map();
    for (const line of t.replace(/\r/g, '').split('\n')) {
      const c = line.split('\t'); if (c.length < 5) continue;
      const h = c[0]; if (!h || h.length > 4 || ![...h].every(x => HAN.test(x))) continue;
      const e = { h, p: c[1], lv: +c[2] || 0, m: c[4] };
      if (h.length === 1) { if (!single.has(h) || e.lv > single.get(h).lv) single.set(h, e); }
      for (const ch of new Set(h)) { let a = byChar.get(ch); if (!a) byChar.set(ch, a = []); a.push(e); }
    }
    return { byChar, single };
  }).catch(e => { dictP = null; throw e; });
  const RARE = /\((cũ|cổ|văn|văn chương|phương ngữ|đài loan|tiếng lóng|thô tục|hiếm|họ|tên)[^)]*\)|^họ |biến thể|xem [\u4e00-\u9fff]/i;
  const dictMean = m => cut(String(m).split('/').filter(s => !RARE.test(s)).slice(0, 2).join('; ') || String(m).split('/')[0], 40);
  const vocabOf = h => D.words.find(w => w.h === h) || (S.custom || []).find(w => w.h === h);
  /** Một lá của cây: {h, p, m, lv, id}. Từ có trong kho HSK thì dùng pinyin và nghĩa đã rà của kho. */
  const leaf = (h, p, m, lv = 0) => { const w = vocabOf(h); return w && w.lv ? { h, p: w.p, m: short(w.m), lv: w.lv, id: w.id, hsk: true } : { h, p, m, lv, id: w?.id }; };
  const st = x => x.id ? A.status(x.id) : 'new';

  /** Cây của một chữ gốc. Trả về {id, icon, name, root, branches:[{name, words}]} cùng dạng với cây chủ đề. */
  async function charTree(ch) {
    let dict = null; try { dict = await loadDict(); } catch { }
    const seen = new Set([ch]), words = [];
    for (const w of D.words) if (w.h.length > 1 && w.h.includes(ch) && !seen.has(w.h)) { seen.add(w.h); words.push(leaf(w.h, w.p, short(w.m), w.lv)); }
    const extra = [];
    for (const e of dict?.byChar.get(ch) || []) {
      if (e.h.length < 2 || seen.has(e.h)) continue;
      if (e.lv > 0) { seen.add(e.h); words.push({ ...leaf(e.h, e.p, dictMean(e.m), 0), dlv: e.lv }); }
      else if (e.h.length <= 3 && !RARE.test(e.m) && !/^[A-ZÀ-Ỹ]/.test(e.m)) extra.push(e);
    }
    const rank = x => (x.hsk ? x.lv : 5 + (x.dlv || 3)) * 10 + x.h.length;
    words.sort((a, b) => rank(a) - rank(b));
    const r0 = D.words.find(w => w.h === ch), r1 = dict?.single.get(ch);
    const root = r0 ? [ch, r0.p, short(r0.m)] : r1 ? [ch, r1.p, dictMean(r1.m)] : [ch, '', ''];
    const head = words.filter(x => x.h[0] === ch), tail = words.filter(x => x.h[0] !== ch);
    const branches = [];
    if (head.length) branches.push({ name: `${ch} đứng đầu`, words: head.slice(0, 48) });
    if (tail.length) branches.push({ name: `${ch} đứng sau`, words: tail.slice(0, 48) });
    seen.clear();
    const more = extra.filter(e => !seen.has(e.h) && seen.add(e.h)).sort((a, b) => a.h.length - b.h.length).slice(0, 24).map(e => leaf(e.h, e.p, dictMean(e.m), 0));
    if (more.length) branches.push({ name: 'Mở rộng (ngoài HSK, ít gặp hơn)', words: more, extra: true });
    return { id: 'ch:' + ch, icon: '🌱', name: `Họ từ của chữ ${ch}`, root, branches, char: ch };
  }
  const themeTree = t => ({ ...t, src: t, branches: t.branches.map(b => ({ ...b, words: b.words.map(([h, p, m]) => leaf(h, p, m)) })) });

  /* ---------- Trang ---------- */
  const ROOTS = '学 电 车 家 人 大 小 国 生 天 水 心 手 口 说 看 机 工 书 时 花 钱 饭 店 路 气 月 日 上 下 开 打 好 多 老 新 高 中 文 语'.split(' ');
  let cur = null; /* cây đang mở (để quay lại sau khi học xong một cành) */
  const count = t => { const all = t.branches.flatMap(b => b.words.map(w => w[0] || w.h)); return { n: all.length, got: all.filter(h => { const w = vocabOf(h); return w && S.words[w.id]; }).length }; };

  async function home(view) {
    cur = null;
    view.innerHTML = `<div class="page-head"><h2>🌳 Cây từ</h2><p class="muted">Học từ theo cấu trúc: một gốc, nhiều cành, mỗi cành là một nhóm từ đi với nhau. Nhớ một từ là kéo theo cả nhóm.</p></div>
      <div class="card pad"><h3>🔎 Tìm cây của một chữ</h3>
        <label class="search"><span>🔎</span><input id="tq" type="search" placeholder="Gõ chữ, pinyin hoặc nghĩa: 学, xue, học" autocomplete="off"></label>
        <div id="tq-out"></div></div>
      <div class="card pad"><h3>🗂 Theo chủ đề</h3><div id="tthemes" class="tree-themes"><p class="muted">Đang tải…</p></div></div>
      <div class="card pad"><h3>🌱 Chữ gốc hay gặp</h3><p class="small muted">Mỗi chữ mở ra một họ từ: 学 → 学生, 学校, 大学, 同学…</p><div class="chips tree-roots">${ROOTS.map(c => `<button class="chip han" data-ch="${c}">${c}</button>`).join('')}</div></div>`;
    const out = $('#tq-out');
    view.onclick = e => { const b = e.target.closest('[data-ch]'); if (b) return openChar(b.dataset.ch); const t = e.target.closest('[data-theme]'); if (t) openTheme(t.dataset.theme); };
    let timer;
    $('#tq').oninput = () => { clearTimeout(timer); timer = setTimeout(search, 220); };
    $('#tq').onkeydown = e => { if (e.key === 'Enter') { const f = out.querySelector('[data-ch]') || (HAN.test(e.target.value) && { dataset: { ch: [...e.target.value].find(c => HAN.test(c)) } }); if (f) openChar(f.dataset.ch); } };
    async function search() {
      const box = $('#tq'); if (!box) return; const q = box.value.trim(); if (!q) { out.innerHTML = ''; return; }
      const hans = [...new Set([...q].filter(c => HAN.test(c)))];
      if (hans.length) { out.innerHTML = `<p class="small muted">Chọn chữ gốc:</p><div class="chips">${hans.map(c => `<button class="chip han main" data-ch="${c}">${c}</button>`).join('')}</div>`; return; }
      const qp = A.plain(q), ql = q.toLowerCase(), hits = new Map();
      const add = (c, p, m, r) => { if (!hits.has(c) || hits.get(c).r > r) hits.set(c, { c, p, m, r }); };
      for (const w of D.words) {
        const senses = (w.m + ' · ' + w.mx).toLowerCase().split(/[·;,]/).map(s => s.trim());
        const r = A.plain(w.p) === qp ? 0 : senses.includes(ql) ? 1 : ql.length > 2 && senses.some(s => (' ' + s + ' ').includes(' ' + ql + ' ')) ? 3 : 9;
        if (r < 9) for (const c of w.h) if (HAN.test(c)) add(c, w.h.length === 1 ? w.p : '', w.h.length === 1 ? short(w.m) : `trong ${w.h} (${short(w.m)})`, r + (w.h.length > 1 ? 1 : 0));
      }
      if (/^[a-zü]+$/i.test(qp)) { try { const d = await loadDict(); for (const [c, e] of d.single) if (e.lv > 0 && A.plain(e.p) === qp) add(c, e.p, dictMean(e.m), 0.5); } catch { } }
      if (!$('#tq') || $('#tq').value.trim() !== q) return;
      const L = [...hits.values()].sort((a, b) => a.r - b.r).slice(0, 18);
      out.innerHTML = L.length ? `<p class="small muted">Chọn chữ gốc:</p><div class="tree-pick">${L.map(x => `<button class="chip" data-ch="${x.c}"><b class="han">${x.c}</b> <span class="py">${esc(x.p)}</span> <span class="small">${esc(cut(x.m, 28))}</span></button>`).join('')}</div>` : '<p class="muted small">Chưa thấy chữ nào khớp. Thử gõ thẳng chữ Hán, hoặc pinyin không dấu (xue, dian, che).</p>';
    }
    try {
      const T = await loadThemes(); if (!$('#tthemes')) return;
      $('#tthemes').innerHTML = T.map(t => { const { n, got } = count(t); return `<button class="tree-theme" data-theme="${esc(t.id)}"><span class="tt-ic">${t.icon}</span><b>${esc(t.name)}</b><span class="small muted">${t.branches.length} cành · ${n} từ${got ? ` · <span class="good">đã học ${got}</span>` : ''}</span></button>`; }).join('');
    } catch (e) { if ($('#tthemes')) $('#tthemes').innerHTML = `<p class="bad">Chưa tải được các cây chủ đề (${esc(e.message)}). Kiểm tra mạng rồi bấm 🔄.</p>`; }
  }
  async function openTheme(id) { const T = await loadThemes().catch(() => []), t = T.find(x => x.id === id); if (t) show(themeTree(t)); }
  async function openChar(ch) { const v = $('#view'); v.innerHTML = '<p class="muted pad">Đang dựng cây…</p>'; show(await charTree(ch)); }

  /** Vẽ lại cây từ dữ liệu gốc (sau khi học: trạng thái từng lá đã đổi). */
  const reshow = tree => tree.char ? openChar(tree.char) : show(themeTree(tree.src));
  /** Vẽ một cây. */
  function show(tree) {
    cur = tree; const view = $('#view'); if (A.page !== 'tree') return;
    const [rh, rp, rm] = tree.root || [];
    const leafHtml = (x, bi, wi) => `<button class="tree-leaf st-${st(x)}" data-b="${bi}" data-w="${wi}"><b class="han">${esc(x.h)}</b><span class="py">${esc(x.p)}</span><span class="tl-m">${esc(cut(x.m))}</span>${x.hsk ? `<i class="tl-lv">HSK ${x.lv}</i>` : x.dlv ? `<i class="tl-lv">${x.dlv >= 7 ? 'HSK 7–9' : 'HSK ' + x.dlv}</i>` : ''}</button>`;
    const total = tree.branches.reduce((n, b) => n + b.words.length, 0);
    view.innerHTML = `<div class="page-head"><button class="link" id="tr-back">◀ Tất cả cây</button><h2>${tree.icon} ${esc(tree.name)}</h2></div>
      <div class="card pad tree">
        <button class="tree-root" data-say="${esc(rh || '')}"><b class="han">${esc(rh || '')}</b><span class="py">${esc(rp || '')}</span><span>${esc(rm || '')}</span></button>
        ${total ? '' : '<p class="muted">Chưa tìm thấy từ ghép nào với chữ này trong từ điển.</p>'}
        ${tree.branches.map((b, bi) => { const got = b.words.filter(x => x.id && S.words[x.id]).length; return `<details class="tree-branch" ${b.extra ? '' : 'open'}><summary><b>${esc(b.name)}</b> <span class="small muted">${b.words.length} từ${got ? ` · đã học ${got}` : ''}</span></summary>
          <div class="tree-leaves">${b.words.map((x, wi) => leafHtml(x, bi, wi)).join('')}</div>
          <div class="row"><button class="btn" data-learn="${bi}">▶ Học cành này</button></div></details>`; }).join('')}
      </div>
      <p class="small muted center">Chạm một từ để nghe và xem chi tiết. Từ học xong tự vào kho ôn tập.</p>`;
    $('#tr-back').onclick = () => home(view);
    view.onclick = e => {
      const lf = e.target.closest('.tree-leaf'); if (lf) return detail(tree.branches[+lf.dataset.b].words[+lf.dataset.w], tree);
      const ln = e.target.closest('[data-learn]'); if (ln) return learn(tree, +ln.dataset.learn);
    };
    view.scrollTop = 0; scrollTo(0, 0);
  }
  /** Chạm một lá: từ trong kho → thẻ đầy đủ của app; từ ngoài kho → thẻ gọn + mở cây của từng chữ trong từ. */
  function detail(x, tree) {
    const w = x.id && D.byId[x.id];
    if (w && w.lv && A.wordModal) return A.wordModal(w);
    const box = A.modal(`<div class="wcard"><div class="wc-han">${esc(x.h)}</div><div class="wc-py">${esc(x.p)}</div><div class="wc-sk"></div><div class="wc-mean">${esc(x.m)}</div>
      <div class="row center"><button class="btn" data-say="${esc(x.h)}">🔊 Nghe</button><button class="btn ghost" data-say="${esc(x.h)}" data-rate="0.55">🐢 Chậm</button></div>
      <p class="small muted">Mở cây của từng chữ trong từ này:</p><div class="chips center">${[...new Set(x.h)].filter(c => HAN.test(c) && c !== tree.char).map(c => `<button class="chip han" data-go="${c}">${c}</button>`).join('')}</div></div>`);
    A.speak(x.h); A.strokeShow?.(box.querySelector('.wc-sk'), x.h);
    box.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { A.closeModal(); openChar(b.dataset.go); });
  }

  /* ---------- Học một cành ---------- */
  const CHUNK = 8;
  async function learn(tree, bi) {
    const view = $('#view'), br = tree.branches[bi]; let alive = true;
    const live = () => alive && A.page === 'tree' && view.querySelector('#tl-stage');
    /* Từ ngoài kho HSK: tạo mục từ riêng để vào kho ôn tập. Từ nào app không nhận (dài quá 8 chữ) thì chỉ xem, không kiểm tra. */
    const items = br.words.map(x => { const w = (x.id && D.byId[x.id]) || A.customWord({ h: x.h, p: x.p, m: x.m, t: tree.char ? 'Cây từ' : tree.name, src: 'tree' }); return w ? { ...x, id: w.id, w } : null; }).filter(Boolean);
    if (!items.length) return A.toast('Cành này chưa có từ nào học được.');
    save();
    const pool = tree.branches.flatMap(b => b.words).filter(x => x.h !== undefined);
    view.onclick = null;
    view.innerHTML = `<div class="page-head"><button class="link" id="tl-back">◀ Về cây</button><h2>${tree.icon} ${esc(br.name)}</h2><p class="muted small" id="tl-info"></p></div><div class="card pad" id="tl-stage"></div>`;
    $('#tl-back').onclick = () => { alive = false; A.stopSpeak(); reshow(tree); };
    const stage = $('#tl-stage'), info = $('#tl-info');
    let right = 0, asked = 0;
    for (let g = 0; g < items.length && live(); g += CHUNK) {
      const group = items.slice(g, g + CHUNK);
      /* 1) Xem thẻ */
      let k = 0;
      while (k < group.length && live()) {
        const x = group[k], me = k;
        info.textContent = `Xem từ ${g + k + 1}/${items.length}. Đọc to theo 2 lần rồi bấm tiếp.`;
        stage.innerHTML = `<div class="wcard"><div class="wc-top"><span class="muted">${esc(br.name)}</span><button class="icon say" data-say="${esc(x.h)}">🔊</button><button class="icon say" data-say="${esc(x.h)}" data-rate="0.55">🐢</button></div>
          <div class="wc-han">${esc(x.h)}</div><div class="wc-py">${esc(x.p)}</div><div class="wc-sk"></div><div class="wc-mean">${esc(x.m)}</div>
          ${x.w.e ? `<div class="wc-ex"><button class="icon" data-say="${esc(x.w.e)}">🔊</button><div><div class="han">${esc(x.w.e)}</div><div class="py small">${esc(x.w.ep || '')}</div><div class="muted small">${esc(x.w.ev || '')}</div></div></div>` : ''}</div>
          <div class="row end"><button class="btn ghost" id="tl-pv" ${k ? '' : 'disabled'}>◀ Từ trước</button><button class="btn" id="tl-nx">${k === group.length - 1 ? 'Kiểm tra ▶' : 'Tiếp ▶'}</button></div>`;
        A.strokeShow?.(stage.querySelector('.wc-sk'), x.h);
        (async () => { await sleep(200); if (live() && k === me && stage.querySelector('.wc-han')?.textContent === x.h) A.speak(x.h); })();
        const step = await new Promise(r => { stage.querySelector('#tl-nx').onclick = () => r(1); stage.querySelector('#tl-pv').onclick = () => r(-1); const t = setInterval(() => { if (!live()) { clearInterval(t); r(0); } }, 500); });
        if (!live()) return;
        if (!S.words[x.id]) { S.words[x.id] = { box: 0, due: A.dayNum(), ok: 0, bad: 0 }; save(); }
        k = Math.max(0, k + step);
      }
      A.stopSpeak();
      /* 2) Kiểm tra: mỗi từ phải đúng một lần; sai thì gặp lại sau 2 câu. */
      const qs = shuffle(group), tried = new Set(); let qi = 0;
      while (qs.length && live()) {
        const x = qs.shift(), first = !tried.has(x.id); tried.add(x.id);
        info.textContent = `Kiểm tra nhóm ${Math.floor(g / CHUNK) + 1}: còn ${qs.length + 1} câu.`;
        const ds = shuffle(pool.filter(y => y.h !== x.h && y.m !== x.m)).sort((a, b) => Math.abs(a.h.length - x.h.length) - Math.abs(b.h.length - x.h.length)).slice(0, 3);
        const all = shuffle([x, ...ds]), mode = ds.length < 2 ? 'h2m' : ['h2m', 'm2h', 'a2h'][qi++ % 3];
        const meta = `<b class="han">${esc(x.h)}</b><span class="py">${esc(x.p)}</span><span>${esc(x.m)}</span>`;
        const hanC = all.map(y => ({ label: `<span class="han">${esc(y.h)}</span>`, ok: y === x }));
        const q = mode === 'h2m' ? { prompt: `<div class="q-han">${esc(x.h)}</div><p class="muted">Nghĩa của từ này là gì?</p>`, choices: all.map(y => ({ label: esc(y.m), ok: y === x })) }
          : mode === 'm2h' ? { prompt: `<div class="q-mean">${esc(x.m)}</div><p class="muted">Chọn chữ Hán đúng</p>`, choices: hanC, big: true }
            : { prompt: `<button class="icon say" data-say="${esc(x.h)}">🔊 Nghe lại</button><p class="muted">Nghe và chọn chữ đúng</p>`, choices: hanC, big: true, audio: x.h };
        const ok = await new Promise(r => A.mcq(stage, { ...q, info: meta, say: x.h, onDone: r }));
        if (!live()) return;
        if (first) { asked++; if (ok) right++; A.grade(x.id, ok, { ms: A.lastMs }); A.act?.(1); }
        if (!ok) qs.splice(Math.min(qs.length, 2), 0, x);
      }
    }
    if (!live()) return;
    const next = tree.branches.findIndex((b, i) => i > bi && !b.extra);
    info.textContent = '';
    stage.innerHTML = `<div class="center"><h3>✅ Xong cành «${esc(br.name)}»</h3><p>Trả lời đúng ngay lần đầu: <b>${right}/${asked}</b> từ.</p><p class="small muted">${items.length} từ này đã vào kho ôn tập: vài ngày tới chúng tự hiện lại ở phần 🔁 Ôn từ cũ.</p>
      <div class="row center">${next > 0 ? `<button class="btn" id="tl-next">▶ Cành tiếp: ${esc(tree.branches[next].name)}</button>` : ''}<button class="btn ghost" id="tl-tree">🌳 Về cây</button></div></div>`;
    stage.querySelector('#tl-next')?.addEventListener('click', () => learn(tree, next));
    stage.querySelector('#tl-tree').onclick = () => reshow(tree);
  }

  A.pages.tree = { title: 'Cây từ', render: view => home(view) };
  A.tree = { open: ch => { if (location.hash !== '#tree') window.history.replaceState(null, '', '#tree'); A.go('tree').then?.(() => ch && openChar(ch)); }, charTree, loadThemes };
})();
