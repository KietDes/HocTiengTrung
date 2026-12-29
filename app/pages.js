/* Các trang ngoài buổi học: Từ vựng, Chép chữ, Ngữ pháp, Phát âm, Trò chơi, Cài đặt. */
(() => {
  'use strict';
  const A = window.App;
  const { $, $$, esc, shuffle, pick, sleep, S, D, save } = A;
  const short = m => String(m || '').split(' · ')[0];
  const levelTabs = (cur, id = 'lv') => `<div class="tabs" id="${id}">${[1, 2, 3, 4, 5].map(l => `<button class="tab ${l === cur ? 'on' : ''}" data-l="${l}">HSK ${l}</button>`).join('')}</div>`;
  const ST = { new: ['Chưa học', 'st-new'], learning: ['Đang học', 'st-learn'], known: ['Đã thuộc', 'st-known'] };

  /* ---------- Chi tiết một từ ---------- */
  // list: danh sách từ đang xem (để bấm ◀ ▶ chuyển từ trước/sau).
  function wordModal(w, list = null) {
    const st = A.status(w.id), hard = S.hard.includes(w.id);
    const k = list ? list.indexOf(w) : -1;
    const box = A.modal(`<div class="wcard">
      <div class="wc-top"><span class="muted">${w.lv ? 'HSK ' + w.lv : 'Từ hội thoại'} · ${esc(w.t)}${w.pos ? ' · ' + esc(w.pos) : ''} · <span class="${ST[st][1]}">${ST[st][0]}</span></span></div>
      <div class="wc-han">${esc(w.h)}</div><div class="wc-py">${esc(w.p)}</div><div class="wc-sk" title="Cách viết: thứ tự nét, tự lặp lại"></div><div class="wc-mean">${esc(w.m)}</div>
      ${w.mx ? `<div class="muted small">Nghĩa khác: ${esc(w.mx)}</div>` : ''}${A.otherReadHtml?.(w) || ''}${w.cl ? `<div class="small">Lượng từ: <b class="han">${esc(w.cl)}</b></div>` : ''}
      ${w.e ? `<div class="wc-ex"><button class="icon" data-say="${esc(w.e)}">🔊</button><div><div class="han">${esc(w.e)}</div><div class="py small">${esc(w.ep)}</div><div class="muted small">${esc(w.ev || 'EN: ' + w.ee)}</div></div></div>` : ''}
      <div class="row"><button class="btn" data-say="${esc(A.tts(w))}">🔊 Nghe</button><button class="btn ghost" data-say="${esc(A.tts(w))}" data-rate="0.55">🐢 Chậm</button><button class="btn ghost" id="wm-write">✍️ Tập viết</button><button class="btn ghost" id="wm-hard">${hard ? '★ Bỏ khỏi từ khó' : '☆ Đánh dấu từ khó'}</button><button class="btn ghost" id="wm-known">${st === 'known' ? '✓ Bỏ dấu đã thuộc' : '✓ Đã thuộc'}</button><button class="btn ghost" id="wm-hz">${A.mark.isHz(w.id) ? '字 Bỏ dấu khó nhớ' : '字 Hán tự khó nhớ'}</button></div>
      ${k >= 0 ? `<div class="row between"><button class="btn ghost" id="wm-prev" ${k ? '' : 'disabled'}>◀ Từ trước</button><span class="muted small">${k + 1}/${list.length}</span><button class="btn ghost" id="wm-next" ${k < list.length - 1 ? '' : 'disabled'}>Từ sau ▶</button></div>` : ''}</div>`);
    A.speak(A.tts(w));
    A.strokeShow(box.querySelector('.wc-sk'), w.h);
    box.querySelector('#wm-prev')?.addEventListener('click', () => wordModal(list[k - 1], list));
    box.querySelector('#wm-next')?.addEventListener('click', () => wordModal(list[k + 1], list));
    box.querySelector('#wm-hard').onclick = () => { S.hard = hard ? S.hard.filter(x => x !== w.id) : [...S.hard, w.id]; save(); wordModal(w, list); };
    box.querySelector('#wm-known').onclick = () => { A.mark.known(w.id, st !== 'known'); wordModal(w, list); };
    box.querySelector('#wm-hz').onclick = () => { A.mark.hz(w.id, !A.mark.isHz(w.id)); wordModal(w, list); };
    box.querySelector('#wm-write').onclick = () => { A.closeModal(); writeQueue = [w]; if (location.hash === '#write') A.go('write'); else location.hash = '#write'; };
  }
  A.wordModal = wordModal;

  /* ---------- Từ vựng ---------- */
  let vocabLevel = null, vocabFilter = 'all';
  A.pages.vocab = {
    title: 'Từ vựng',
    render(view) {
      vocabLevel ||= S.level;
      view.innerHTML = `<div class="page-head"><h2>📚 Từ vựng</h2><p class="muted">Bấm vào từ để nghe, xem câu ví dụ, tập viết. Tìm bằng chữ Hán, pinyin (không dấu cũng được) hoặc nghĩa tiếng Việt.</p>
        <a class="btn ghost" href="#tree">🌳 Học theo cây từ (chủ đề, chữ gốc)</a></div>
        <div class="card pad"><label class="search"><span>🔎</span><input id="vq" type="search" placeholder="Ví dụ: 学习, xuexi, học tập"></label>
        ${levelTabs(vocabLevel)}
        <div class="chips" id="vf">${[['all', 'Tất cả'], ['new', 'Chưa học'], ['learning', 'Đang học'], ['known', 'Đã thuộc'], ['hard', '★ Từ khó'], ['hz', '字 Khó nhớ']].map(([k, t]) => `<button class="chip ${k === vocabFilter ? 'on' : ''}" data-f="${k}">${t}</button>`).join('')}</div>
        <p class="small muted">✓ đánh dấu đã thuộc · 字 đánh dấu chữ Hán khó nhớ</p><div class="row"><button class="btn ghost" id="v-test">⚡ Kiểm tra nhanh từ đã học</button><button class="btn ghost" id="v-hz">字 Kiểm tra Hán tự khó</button></div>
        <div id="vlist"></div></div>`;
      $('#v-test').onclick = () => A.quickTest(A.learned()); $('#v-hz').onclick = () => A.hzTest();
      const list = $('#vlist');
      const row = A.fun.row;
      const ok = w => vocabFilter === 'all' || (vocabFilter === 'hz' ? A.mark.isHz(w.id) : vocabFilter === 'hard' ? S.hard.includes(w.id) : A.status(w.id) === vocabFilter);
      const draw = () => {
        if (!$('#vq')) return; /* đã sang trang khác trước khi lệnh tìm (trễ một nhịp) kịp chạy */
        const q = $('#vq').value.trim();
        if (q) {
          const qp = A.plain(q), ql = q.toLowerCase();
          /* Gõ nghĩa tiếng Việt KHÔNG DẤU (hoc, cam on) cũng tìm được: trên điện thoại hay gõ không dấu. Xếp sau các kết quả khớp có dấu / pinyin. */
          const bare = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'), asc = /^[a-z ]+$/.test(ql) && ql.length > 1;
          const hits = D.words.map(w => {
            const senses = (w.m + ' · ' + w.mx).toLowerCase().split(/[·;,]/).map(s => s.trim());
            let r = w.h === q ? 0 : A.plain(w.p) === qp ? 1 : senses.includes(ql) ? 2 : w.h.includes(q) ? 3 : A.plain(w.p).startsWith(qp) && qp.length > 1 ? 4 : senses.some(s => s.includes(ql)) && ql.length > 1 ? 5 : 9;
            if (r === 9 && asc) { const bs = senses.map(bare); r = bs.includes(ql) ? 6 : ql.length > 2 && bs.some(s => (' ' + s + ' ').includes(' ' + ql + ' ')) ? 7 : 9; }
            return [r, w];
          }).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1].lv - b[1].lv).slice(0, 60);
          list.innerHTML = hits.length ? `<p class="muted small">${hits.length} kết quả trên mọi cấp</p><div class="vgrid">${hits.map(([, w]) => row(w)).join('')}</div>` : '<p class="muted">Không tìm thấy. Thử từ ngắn hơn.</p>';
          return;
        }
        const days = A.plan(vocabLevel), cur = S.days[vocabLevel] || 1;
        list.innerHTML = days.map((ws, i) => { const shown = ws.filter(ok); return shown.length ? `<h4 class="day-h ${i + 1 === cur ? 'cur' : ''}">Ngày ${i + 1} · ${esc(A.dayTheme(ws))}${i + 1 === cur ? ' · hôm nay' : ''}</h4><div class="vgrid">${shown.map(row).join('')}</div>` : ''; }).join('') || '<p class="muted">Chưa có từ nào trong mục này.</p>';
      };
      list.onclick = e => { if (A.fun.rowClick(e)) return; const b = e.target.closest('.vrow'); if (b) wordModal(D.byId[+b.dataset.id], [...list.querySelectorAll('.vrow')].map(x => D.byId[+x.dataset.id])); };
      $('#lv').onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; vocabLevel = +b.dataset.l; $$('#lv .tab').forEach(t => t.classList.toggle('on', t === b)); draw(); };
      $('#vf').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; vocabFilter = b.dataset.f; $$('#vf .chip').forEach(t => t.classList.toggle('on', t === b)); draw(); };
      let t; $('#vq').oninput = () => { clearTimeout(t); t = setTimeout(draw, 180); };
      draw();
    },
  };

  /* ---------- Chép chữ ---------- */
  let writeQueue = null, writeMode = 'learn';
  A.pages.write = {
    title: 'Chép chữ',
    render(view) {
      if (writeQueue) S.writeTab = 'chars';
      const tabs = `<div class="tabs wtabs" id="wtab"><button class="tab ${S.writeTab !== 'copy' ? 'on' : ''}" data-w="chars">✍️ Viết từng chữ</button><button class="tab ${S.writeTab === 'copy' ? 'on' : ''}" data-w="copy">📄 Chép đoạn văn</button></div>`;
      const bindTabs = () => $('#wtab').onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; S.writeTab = b.dataset.w; save(); A.go('write'); };
      if (S.writeTab === 'copy') {
        view.innerHTML = `<div class="page-head"><h2>✍️ Chép chữ</h2><p class="muted">Chọn chủ đề và số chữ, cô viết cho một bài ngắn. Nhìn chữ, nghe pinyin, chép từng chữ cho quen tay.</p></div>${tabs}<div id="copy-box"></div>`;
        bindTabs(); A.renderCopy($('#copy-box')); return;
      }
      const L = S.level, days = A.plan(L), d = Math.min(S.days[L] || 1, days.length);
      const sources = {
        today: ['Từ của ngày học hiện tại', days[d - 1] || []],
        hard: ['Từ khó', S.hard.map(id => D.byId[id]).filter(Boolean)],
        learned: ['Từ đã học (ngẫu nhiên 20)', shuffle(A.learned().map(id => D.byId[id])).slice(0, 20)],
      };
      view.innerHTML = `<div class="page-head"><h2>✍️ Chép chữ</h2><p class="muted">Học viết: xem thứ tự nét → tô theo nét mờ → tự viết. Kiểm tra trí nhớ: chỉ nghe và xem nghĩa, tự viết từ đầu.</p></div>${tabs}
        <div class="card pad"><div class="tabs" id="wmode"><button class="tab ${writeMode === 'learn' ? 'on' : ''}" data-m="learn">Học viết</button><button class="tab ${writeMode === 'memory' ? 'on' : ''}" data-m="memory">Kiểm tra trí nhớ</button></div>
        ${Object.entries(sources).map(([k, [t, ws]]) => `<h4>${t} <span class="muted small">(${ws.length})</span></h4><div class="chips">${ws.length ? ws.map(w => `<button class="chip han" data-id="${w.id}" data-src="${k}">${esc(w.h)}</button>`).join('') + `<button class="chip on" data-all="${k}">▶ Viết lần lượt cả nhóm</button>` : '<span class="muted small">Chưa có.</span>'}</div>`).join('')}
        <h4>Tự nhập chữ</h4><div class="row"><input id="wq" placeholder="Gõ chữ Hán, ví dụ 谢谢" class="input"><button class="btn ghost" id="wgo">Viết</button></div>
        </div><div class="card pad" id="wstage" hidden></div>`;
      bindTabs();
      $('#wmode').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; writeMode = b.dataset.m; $$('#wmode .tab').forEach(t => t.classList.toggle('on', t === b)); };
      view.querySelector('.card').addEventListener('click', e => {
        const b = e.target.closest('[data-id],[data-all]'); if (!b) return;
        if (b.dataset.all) run(sources[b.dataset.all][1]); else run([D.byId[+b.dataset.id]]);
      });
      $('#wgo').onclick = () => {
        const txt = $('#wq').value.trim(); if (!/[\u4e00-\u9fff]/.test(txt)) return A.toast('Hãy gõ chữ Hán.');
        const w = D.words.find(x => x.h === txt) || { h: txt.replace(/[^\u4e00-\u9fff]/g, ''), p: '', m: '' };
        run([w]);
      };
      if (writeQueue) { const q = writeQueue; writeQueue = null; run(q); }
    },
  };
  async function run(ws) {
    const stage = $('#wstage'); stage.hidden = false; stage.scrollIntoView({ behavior: 'smooth' });
    const token = Symbol(); stage._t = token;
    try { await A.loadHW(); } catch (e) { stage.innerHTML = `<p class="bad">${esc(e.message)}</p>`; return; }
    let good = 0, total = 0;
    const items = ws.flatMap(w => [...w.h].filter(c => /[\u4e00-\u9fff]/.test(c)).map(ch => ({ w, ch })));
    for (let i = 0; i < items.length; i++) {
      const { w, ch } = items[i];
      if (stage._t !== token || !document.body.contains(stage)) return;
      const mem = writeMode === 'memory';
      stage.innerHTML = `<div class="write-layout"><div id="hw"></div><div class="write-side"><div class="muted small">Chữ ${i + 1}/${items.length}</div><div class="han big-word">${mem ? '？' : esc(w.h)}</div><div class="wc-py">${esc(w.p)}</div><div class="wc-mean">${esc(short(w.m))}</div>
        ${mem ? '' : '<div class="wc-sk" id="wdemo" title="Thứ tự nét, lặp lại mỗi 2 giây"></div>'}
        <p class="muted small">${mem ? 'Tự viết chữ theo âm và nghĩa. Sai 3 nét sẽ có gợi ý.' : 'Xem nét → tô → tự viết. Hình nhỏ lặp lại thứ tự nét mỗi 2 giây.'}</p><button class="btn ghost sm" data-say="${esc(A.tts(w))}">🔊 Nghe</button> <button class="btn ghost sm" id="wprev" ${i ? '' : 'disabled'}>◀ Chữ trước</button> <button class="btn ghost sm" id="wskip">Bỏ qua chữ này</button></div></div>`;
      A.speak(A.tts(w));
      const demo = stage.querySelector('#wdemo'); if (demo) A.strokeShow(demo, ch, { size: 110 });
      let res;
      const skip = new Promise(r => { stage.querySelector('#wskip').onclick = () => r({ ok: false, skipped: true }); stage.querySelector('#wprev').onclick = () => r({ prev: true }); });
      if (mem) {
        const HW = window.HanziWriter;
        const el = stage.querySelector('#hw'); el.innerHTML = '<div class="hw-wrap"><svg class="hw-grid" viewBox="0 0 100 100"><path d="M0 0L100 100M100 0L0 100M50 0V100M0 50H100"/></svg><div class="hw"></div></div>';
        const color = getComputedStyle(document.body).getPropertyValue('--ink').trim();
        const wr = HW.create(el.querySelector('.hw'), ch, { width: 280, height: 280, padding: 10, showCharacter: false, showOutline: false, strokeColor: color, drawingColor: '#e0383e', drawingWidth: 22 });
        res = await Promise.race([skip, new Promise(r => wr.quiz({ showHintAfterMisses: 3, onComplete: d => r({ ok: d.totalMistakes <= 2, mistakes: d.totalMistakes }) }))]);
        if (!res.skipped && !res.prev) { wr.showCharacter(); await sleep(700); }
      } else res = await Promise.race([skip, A.practiceChar(stage.querySelector('#hw'), ch, { size: 280, onStage: s => { if (demo) demo.hidden = s === 'memory'; } })]);
      if (res.prev) { i = Math.max(-1, i - 2); continue; }
      if (res.noData) { A.toast(`Chưa tải được nét của chữ ${ch} (mạng yếu hoặc chữ hiếm). Bỏ qua, không tính điểm.`, 2400); await sleep(600); continue; }
      total++; if (res.ok) good++;
      A.beep(res.ok); A.toast(res.skipped ? 'Đã bỏ qua.' : res.ok ? `✅ ${ch} đúng` : `❌ ${ch}: ${res.mistakes} lỗi nét`, 1500);
      await sleep(600);
    }
    if (stage._t === token) stage.innerHTML = `<h3>Xong! Đúng ${good}/${total} chữ.</h3><p class="muted">${good === total ? 'Tốt. Ngày mai viết lại không nhìn mẫu để chắc chắn.' : 'Chữ sai hãy viết thêm 5 lần ra giấy.'}</p>`;
  }

  /* ---------- Ngữ pháp ---------- */
  let gLevel = null;
  A.pages.grammar = {
    title: 'Ngữ pháp',
    render(view) {
      gLevel ||= S.level;
      view.innerHTML = `<div class="page-head"><h2>🧩 Ngữ pháp</h2><p class="muted">Mỗi mẫu câu: công thức → câu mẫu (bấm nghe) → bài tập → xếp câu. Buổi học hằng ngày tự chọn một mẫu cho bạn.</p></div>
        <div class="card pad">${levelTabs(gLevel, 'glv')}<div class="glist" id="glist"></div></div><div class="card pad" id="gstage" hidden></div>`;
      const draw = () => {
        const list = D.grammar.filter(g => g.hsk === gLevel);
        $('#glist').innerHTML = list.map((g, i) => `<button class="gitem" data-i="${D.grammar.indexOf(g)}"><b class="han">${esc(g.p)}</b><span>${esc(g.f)}</span>${S.grammar[g.p] ? '<i class="good">✓ đã làm đúng</i>' : ''}</button>`).join('') || '<p class="muted">Chưa có mẫu.</p>';
      };
      $('#glv').onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; gLevel = +b.dataset.l; $$('#glv .tab').forEach(t => t.classList.toggle('on', t === b)); draw(); };
      $('#glist').onclick = e => { const b = e.target.closest('[data-i]'); if (b) lesson(D.grammar[+b.dataset.i]); };
      draw();
    },
  };
  async function lesson(g) {
    const st = $('#gstage'); st.hidden = false; const token = Symbol(); st._t = token;
    st.innerHTML = A.grammarCard(g, S.grammar[g.p]) + `<div class="row end"><button class="btn" id="gq">Làm bài tập ▶</button></div>`;
    st.scrollIntoView({ behavior: 'smooth' });
    await new Promise(r => st.querySelector('#gq').onclick = r);
    const c = { el: st, dead: false };
    let right = 0;
    for (const [s, opts, ans, vi] of g.q) {
      if (st._t !== token) return;
      const ok = await new Promise(r => A.mcq(st, { say: s.replace('___', opts[ans]), prompt: A.grammarPeek(g) + `<div class="q-sent han">${esc(s).replace('___', '<u>　　</u>')}</div><p class="muted">${esc(vi)}</p>`, choices: opts.map((o, i) => ({ label: `<span class="han">${esc(o)}</span>`, ok: i === ans })), onDone: r }));
      if (ok) right++;
    }
    for (const [zh, py, vi] of g.ex) { if (st._t !== token) return; if (await A.orderSentence(c, { zh, py, vi }, st, g)) right++; }
    if (right === g.q.length + g.ex.length) { S.grammar[g.p] = true; save(); }
    if (st._t === token) st.innerHTML = `<h3>Kết quả: ${right}/${g.q.length + g.ex.length}</h3><p>${right === g.q.length + g.ex.length ? '✅ Nắm được mẫu này. Hãy tự đặt 2 câu và đọc to.' : '❌ Chưa chắc. Đọc lại công thức và làm lại.'}</p><button class="btn ghost" id="gagain">Làm lại</button>`;
    st.querySelector('#gagain')?.addEventListener('click', () => lesson(g));
  }

  /* ---------- Phát âm ---------- */
  const INIT = { b: '波', p: '坡', m: '摸', f: '佛', d: '得', t: '特', n: '讷', l: '勒', g: '哥', k: '科', h: '喝', j: '鸡', q: '七', x: '西', zh: '知', ch: '吃', sh: '诗', r: '日', z: '资', c: '词', s: '思', y: '衣', w: '屋' };
  const FIN = { a: '啊', o: '喔', e: '鹅', i: '衣', u: '乌', ü: '鱼', ai: '爱', ei: '杯', ao: '奥', ou: '欧', an: '安', en: '恩', ang: '昂', eng: '灯', ong: '东', er: '儿', ia: '鸭', ie: '也', iao: '要', iu: '有', ian: '烟', in: '因', iang: '羊', ing: '英', iong: '用', ua: '蛙', uo: '我', uai: '外', ui: '为', uan: '万', un: '问', uang: '王', üe: '月', üan: '元', ün: '云' };
  A.pages.sounds = {
    title: 'Phát âm',
    render(view) {
      view.innerHTML = `<div class="page-head"><h2>🔊 Phát âm: thanh mẫu · vận mẫu · thanh điệu</h2><p class="muted">Bấm để nghe (đọc chậm). Mỗi ô đọc bằng một chữ mẫu có âm đó. Luyện tai bằng các bài bên dưới.</p></div>
        <div class="card pad"><h3>Thanh điệu</h3><div class="sound-grid tones">${[['ā', '妈', 'Thanh 1 · ngang, cao'], ['á', '麻', 'Thanh 2 · đi lên'], ['ǎ', '马', 'Thanh 3 · xuống rồi lên'], ['à', '骂', 'Thanh 4 · rơi mạnh'], ['a', '吗', 'Thanh nhẹ · ngắn, nhẹ']].map(([p, h, t]) => `<button class="sound" data-say="${h}" data-rate="0.6"><b>${p}</b><span class="han">${h}</span><small>${t}</small></button>`).join('')}</div></div>
        <div class="card pad"><h3>Thanh mẫu (phụ âm đầu)</h3><div class="sound-grid">${Object.entries(INIT).map(([k, h]) => `<button class="sound" data-say="${h}" data-rate="0.6"><b>${k}</b><span class="han">${h}</span></button>`).join('')}</div></div>
        <div class="card pad"><h3>Vận mẫu (vần)</h3><div class="sound-grid">${Object.entries(FIN).map(([k, h]) => `<button class="sound" data-say="${h}" data-rate="0.6"><b>${k}</b><span class="han">${h}</span></button>`).join('')}</div></div>
        <div class="card pad"><h3>Bài luyện tai</h3><div class="glist">${A.PY.map((l, i) => `<button class="gitem" data-i="${i}"><b>Bài ${i + 1}</b><span>${esc(l.t)}</span></button>`).join('')}<button class="gitem" data-i="tones"><b>Thanh điệu từ đã học</b><span>Nghe từ, chọn pinyin đúng</span></button></div></div>
        <div class="card pad" id="pstage" hidden></div>`;
      view.querySelector('.glist').onclick = e => { const b = e.target.closest('[data-i]'); if (b) drill(b.dataset.i); };
    },
  };
  async function drill(i) {
    const st = $('#pstage'); st.hidden = false; const token = Symbol(); st._t = token; st.scrollIntoView({ behavior: 'smooth' });
    let right = 0; const N = 10;
    const lesson = A.PY[i];
    const pool = A.learned().map(id => D.byId[id]).filter(w => /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(w.p));
    const src = pool.length >= 6 ? pool : (D.byLevel[S.level] || []).slice(0, 60);
    if (lesson) { st.innerHTML = `<h3>${esc(lesson.t)}</h3><p class="tip">${esc(lesson.tip)}</p><div class="sound-grid">${lesson.items.map(([p, h]) => `<button class="sound" data-say="${h}" data-rate="0.7"><b>${p}</b><span class="han">${h}</span></button>`).join('')}</div><div class="row end"><button class="btn" id="pgo">Kiểm tra 10 câu ▶</button></div>`; await new Promise(r => st.querySelector('#pgo').onclick = r); }
    for (let n = 0; n < N; n++) {
      if (st._t !== token) return;
      let q;
      if (lesson) { const [p, h] = pick(lesson.items); const opts = shuffle([[p, h], ...shuffle(lesson.items.filter(x => x[0] !== p)).slice(0, 3)]); q = { prompt: `<p class="muted">Câu ${n + 1}/${N}</p><button class="btn ghost" data-say="${h}" data-rate="0.7">🔊 Nghe lại</button>`, audio: h, choices: opts.map(([x]) => ({ label: `<b class="py">${x}</b>`, ok: x === p })) }; }
      else { const w = pick(src); q = { prompt: `<p class="muted">Câu ${n + 1}/${N}</p><button class="btn ghost" data-say="${esc(A.tts(w))}">🔊 Nghe lại</button>`, audio: A.tts(w), choices: A.toneVariants(w.p).map(p => ({ label: `<b class="py">${esc(p)}</b>`, ok: p === w.p })) }; }
      if (await new Promise(r => A.mcq(st, { ...q, onDone: r }))) right++;
    }
    if (st._t === token) st.innerHTML = `<h3>Kết quả: ${right}/${N}</h3><p>${right >= 9 ? '✅ Tai tốt.' : right >= 7 ? 'Khá. Nghe lại bảng và làm thêm một lượt.' : '❌ Tai chưa phân biệt được. Bấm nghe từng ô, đọc to theo, rồi làm lại.'}</p><button class="btn ghost" id="pagain">Làm lại</button>`;
    st.querySelector('#pagain')?.addEventListener('click', () => drill(i));
  }

  /* ---------- Trò chơi ---------- */
  const gamePool = () => { const l = A.learned().map(id => D.byId[id]); return l.length >= 12 ? l : (D.byLevel[S.level] || D.words).slice(0, Math.max(40, l.length)); };
  A.pages.games = {
    title: 'Trò chơi',
    render(view) {
      view.innerHTML = `<div class="page-head"><h2>🎮 Trò chơi</h2><p class="muted">Dùng từ bạn đã học (chưa đủ thì dùng từ đầu HSK ${S.level}). Chơi nhanh, có điểm kỷ lục.</p></div>
        <div class="game-cards">
          <button class="card game-card" data-g="match"><span>⚡</span><b>Ghép đôi tốc độ</b><small>60 giây ghép chữ với nghĩa. Ghép liên tiếp để nhân điểm.</small><i>Kỷ lục: ${S.best.match || 0}</i></button>
          <button class="card game-card" data-g="rain"><span>🌧️</span><b>Mưa chữ</b><small>Chữ rơi xuống, chọn đúng nghĩa trước khi chạm đất. Càng chơi càng nhanh.</small><i>Kỷ lục: ${S.best.rain || 0}</i></button>
          <button class="card game-card" data-g="ear"><span>👂</span><b>Tai thính</b><small>Nghe và chọn chữ trong 5 giây. Sai 3 lần là thua.</small><i>Kỷ lục: ${S.best.ear || 0}</i></button>
        </div><div id="game" class="card pad" hidden></div>`;
      view.querySelector('.game-cards').onclick = e => { const b = e.target.closest('[data-g]'); if (b) GAMES[b.dataset.g]($('#game')); };
    },
  };
  const alive = (el, tok) => el._t === tok && document.body.contains(el);
  function gameOver(el, key, score, extra = '') {
    const rec = score > (S.best[key] || 0); if (rec) { S.best[key] = score; save(); }
    A.beep(rec);
    el.innerHTML = `<div class="center"><h2>${rec ? '🏆 Kỷ lục mới!' : 'Hết giờ!'}</h2><div class="big-score">${score}</div><p class="muted">Kỷ lục: ${S.best[key] || 0}</p>${extra}<button class="btn big" id="again">Chơi lại</button></div>`;
    el.querySelector('#again').onclick = () => GAMES[key](el);
  }
  const GAMES = A.games = {
    match(el) {
      el.hidden = false; el.scrollIntoView({ behavior: 'smooth' }); const tok = Symbol(); el._t = tok;
      let time = 60, score = 0, combo = 0, sel = null, left = 0;
      el.innerHTML = `<div class="game-bar"><span>⏱ <b id="gt">60</b>s</span><span>Điểm <b id="gs">0</b></span><span id="gc"></span></div><div class="match-grid" id="mg"></div>`;
      const board = () => {
        const ws = []; const seen = new Set();
        for (const w of shuffle(gamePool())) { if (ws.length >= 6) break; if (seen.has(short(w.m))) continue; seen.add(short(w.m)); ws.push(w); }
        left = ws.length;
        const tiles = shuffle(ws.flatMap(w => [{ id: w.id, t: w.h, han: 1 }, { id: w.id, t: short(w.m) }]));
        el.querySelector('#mg').innerHTML = tiles.map(t => `<button class="tile ${t.han ? 'han' : ''}" data-id="${t.id}" data-h="${t.han ? 1 : 0}">${esc(t.t)}</button>`).join('');
      };
      board();
      el.querySelector('#mg').onclick = e => {
        const b = e.target.closest('.tile'); if (!b || b.classList.contains('gone')) return;
        if (b.dataset.h === '1') A.speak(b.textContent, 1);
        if (!sel) { sel = b; b.classList.add('sel'); return; }
        if (sel === b) { b.classList.remove('sel'); sel = null; return; }
        if (sel.dataset.id === b.dataset.id && sel.dataset.h !== b.dataset.h) {
          combo++; score += 10 * Math.min(combo, 5); [sel, b].forEach(x => x.classList.add('gone')); A.beep(true);
          if (--left === 0) { time += 8; setTimeout(() => alive(el, tok) && board(), 250); }
        } else { combo = 0; time = Math.max(0, time - 3); A.beep(false); [sel, b].forEach(x => { x.classList.add('shake'); setTimeout(() => x.classList.remove('shake'), 400); }); }
        sel.classList.remove('sel'); sel = null;
        el.querySelector('#gs').textContent = score; el.querySelector('#gc').textContent = combo > 1 ? `🔥 x${Math.min(combo, 5)}` : '';
      };
      const t = setInterval(() => { if (!alive(el, tok)) return clearInterval(t); time--; el.querySelector('#gt').textContent = time; if (time <= 0) { clearInterval(t); gameOver(el, 'match', score); } }, 1000);
    },
    rain(el) {
      el.hidden = false; el.scrollIntoView({ behavior: 'smooth' }); const tok = Symbol(); el._t = tok;
      let score = 0, lives = 3, speed = 0.35, drops = [], combo = 0, last = performance.now(), spawnIn = 0;
      const pool = gamePool();
      el.innerHTML = `<div class="game-bar"><span id="lives">❤️❤️❤️</span><span>Điểm <b id="gs">0</b></span><span id="gc"></span></div><div class="rain" id="rain"></div><div class="choices" id="rc"></div>`;
      const area = el.querySelector('#rain'), rc = el.querySelector('#rc');
      let target = null;
      const answers = () => {
        const low = drops.filter(d => !d.dead).sort((a, b) => b.y - a.y)[0];
        if (!low) { rc.innerHTML = ''; target = null; return; }
        if (target === low) return; target = low;
        const ds = shuffle(pool.filter(x => short(x.m) !== short(low.w.m))).slice(0, 3);
        rc.innerHTML = shuffle([low.w, ...ds]).map(x => `<button class="choice" data-id="${x.id}">${esc(short(x.m))}</button>`).join('');
        low.el.classList.add('target');
      };
      rc.onclick = e => {
        const b = e.target.closest('[data-id]'); if (!b || !target) return;
        if (+b.dataset.id === target.w.id) { combo++; score += 10 + 5 * Math.min(combo, 6); const hit = target; hit.dead = true; hit.el.classList.add('pop'); A.speak(hit.w.h, 1.1); setTimeout(() => hit.el.remove(), 260); /* giữ đúng chữ vừa trả lời (trước đây xóa nhầm chữ kế tiếp) */ speed += 0.012; A.beep(true); }
        else { combo = 0; lives--; A.beep(false); b.classList.add('wrong'); }
        target = null; hud(); answers();
      };
      const hud = () => { el.querySelector('#lives').textContent = '❤️'.repeat(Math.max(0, lives)) + '🖤'.repeat(3 - Math.max(0, lives)); el.querySelector('#gs').textContent = score; el.querySelector('#gc').textContent = combo > 1 ? `🔥 x${Math.min(combo, 6)}` : ''; };
      const loop = now => {
        if (!alive(el, tok)) return;
        const dt = Math.min(50, now - last); last = now; spawnIn -= dt;
        if (spawnIn <= 0 && drops.filter(d => !d.dead).length < 4) {
          const w = pick(pool), d = { w, y: 0, x: 8 + Math.random() * 74, el: document.createElement('div') };
          d.el.className = 'drop han'; d.el.textContent = w.h; d.el.style.left = d.x + '%'; area.appendChild(d.el); drops.push(d);
          spawnIn = Math.max(900, 2600 - score * 4);
        }
        const H = area.clientHeight - 40;
        for (const d of drops) {
          if (d.dead) continue;
          d.y += speed * dt * 0.06 * (H / 300); d.el.style.transform = `translateY(${d.y}px)`;
          if (d.y >= H) { d.dead = true; d.el.classList.add('miss'); setTimeout(() => d.el.remove(), 400); lives--; combo = 0; A.beep(false); A.toast(`${d.w.h} = ${short(d.w.m)}`, 1500); if (target === d) target = null; hud(); }
        }
        drops = drops.filter(d => !d.dead || d.el.isConnected);
        answers();
        if (lives <= 0) return gameOver(el, 'rain', score);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    },
    ear(el) {
      el.hidden = false; el.scrollIntoView({ behavior: 'smooth' }); const tok = Symbol(); el._t = tok;
      let score = 0, lives = 3, streak = 0;
      const pool = gamePool();
      const round = async () => {
        if (!alive(el, tok)) return;
        if (lives <= 0) return gameOver(el, 'ear', score);
        const w = pick(pool), ds = shuffle(pool.filter(x => x.h !== w.h && short(x.m) !== short(w.m))).slice(0, 3);
        el.innerHTML = `<div class="game-bar"><span>${'❤️'.repeat(lives)}${'🖤'.repeat(3 - lives)}</span><span>Điểm <b>${score}</b></span><span>${streak > 1 ? '🔥 ' + streak : ''}</span></div><div class="timebar"><i id="tb"></i></div>
          <div class="center"><button class="btn ghost" data-say="${esc(A.tts(w))}">🔊 Nghe lại</button></div><div class="choices big">${shuffle([w, ...ds]).map(x => `<button class="choice" data-id="${x.id}"><span class="han">${esc(x.h)}</span></button>`).join('')}</div>`;
        await A.speak(A.tts(w), 1);
        if (!alive(el, tok)) return;
        const tb = el.querySelector('#tb'); tb.style.transition = 'width 5s linear'; requestAnimationFrame(() => tb.style.width = '0%');
        const ans = await new Promise(r => { const t = setTimeout(() => r(null), 5000); el.querySelectorAll('.choice').forEach(b => b.onclick = () => { clearTimeout(t); r(b); }); });
        if (!alive(el, tok)) return;
        const ok = ans && +ans.dataset.id === w.id;
        if (ok) { streak++; score += 10 + 2 * Math.min(streak, 10); } else { streak = 0; lives--; }
        A.beep(ok);
        el.querySelectorAll('.choice').forEach(b => +b.dataset.id === w.id ? b.classList.add('right') : b === ans && b.classList.add('wrong'));
        if (!ok) A.toast(`${w.h} · ${w.p} · ${short(w.m)}`, 1800);
        await sleep(ok ? 500 : 1500); round();
      };
      round();
    },
  };

  /* ---------- Cài đặt ---------- */
  A.openSettings = async () => {
    await A.voiceReady;
    const vs = A.voices(), cur = S.voice;
    const box = A.modal(`<h2>⚙️ Cài đặt</h2>
      <label class="field">Cấp độ đang học<select id="st-level">${[1, 2, 3, 4, 5].map(l => `<option value="${l}" ${l === S.level ? 'selected' : ''}>HSK ${l} — ngày ${Math.min(S.days[l] || 1, A.plan(l).length)}/${A.plan(l).length}</option>`).join('')}</select></label>
      <label class="field">Giọng đọc<select id="st-voice"><option value="" ${!cur ? 'selected' : ''}>Tự động (chọn giọng rõ nhất)</option>${vs.map(v => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === cur ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}<option value="google" ${cur === 'google' ? 'selected' : ''}>Giọng Google (online)</option></select></label>
      <p class="muted small">Giọng rõ nhất: trên Edge chọn “Xiaoxiao Online (Natural)”; trên Chrome chọn “Google 普通话”. Giọng Huihui/Kangkang của Windows nghe máy móc; chế độ Tự động sẽ dùng giọng Google online thay thế.</p>
      <label class="field">Tốc độ đọc: <b id="st-rate-v">${S.rate}</b><input type="range" id="st-rate" min="0.5" max="1.2" step="0.05" value="${S.rate}"></label>
      <button class="btn ghost" id="st-test">🔊 Nghe thử: 你好，很高兴认识你。</button>
      <h3>AI trò chuyện · cô Vương</h3>
      <div id="st-ai"></div>
      <h3>Mail nhắc học</h3><p class="muted small">Dán link Web app của Google Apps Script (xem hướng dẫn trong file <code>scripts/reminder.gs</code>) để mail 12:00 và 21:00 báo đúng điểm, chuỗi ngày và từ cần học của bạn.</p>
      <div class="row"><input class="input" id="st-hook" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(S.mailHook || '')}" style="flex:1"><button class="btn ghost" id="st-hook-test">Gửi thử</button></div><p class="small" id="st-hook-msg"></p>
      <h3>Dữ liệu & sao lưu</h3><p class="muted small">Tiến độ lưu trong trình duyệt này, có bản sao tự động mỗi ngày (giữ 14 ngày). Muốn điện thoại và máy tính luôn giống nhau: bật <b>☁️ Đồng bộ GitHub</b> ở đầu trang này. Lưu ý iPhone: Safari và biểu tượng ngoài màn hình chính là hai kho dữ liệu riêng, bật đồng bộ ở cả hai là chúng giống nhau.</p>
      <div class="row"><button class="btn ghost" id="st-lock">🔒 Khóa app (hỏi lại mã 4 số)</button></div>
      <div class="row"><button class="btn ghost" id="st-export">⬇ Xuất tiến độ</button><label class="btn ghost">⬆ Nhập tiến độ (gộp)<input type="file" id="st-import" accept=".json" hidden></label><button class="btn danger" id="st-reset">Xóa toàn bộ tiến độ</button></div>
      <details><summary>🗂 Bản sao lưu tự động</summary><div class="bk-list" id="st-bk"><span class="muted small">Đang đọc…</span></div></details>
      <div class="row small muted" id="st-ver"><span>Phiên bản app: <b>v${A.update?.version || '?'}</b></span><button class="btn ghost sm" id="st-upd">🔄 Kiểm tra bản mới</button></div>`);
    A.backups.list().then(L => { const el = box.querySelector('#st-bk'); if (!el) return; el.innerHTML = L.length ? L.map(b => `<div class="row small"><span>📅 ${b.day} · ${b.words} từ · ${b.lessons} buổi</span><button class="btn ghost sm" data-bk="${b.day}">Khôi phục</button></div>`).join('') : '<span class="muted small">Chưa có bản sao nào (app tự chụp sau vài giây sử dụng).</span>'; el.querySelectorAll('[data-bk]').forEach(b => b.onclick = async () => { if (!confirm(`Khôi phục tiến độ về ngày ${b.dataset.bk}? Tiến độ hiện tại sẽ được thay thế.`)) return; try { await A.backups.restore(b.dataset.bk); } catch (e) { A.toast('❌ ' + esc(e.message)); } }); });
    box.querySelector('#st-level').onchange = e => { S.level = +e.target.value; save(); A.go(A.page); };
    box.querySelector('#st-voice').onchange = e => { S.voice = e.target.value; save(); A.speak('你好，很高兴认识你。'); };
    box.querySelector('#st-rate').oninput = e => { S.rate = +e.target.value; box.querySelector('#st-rate-v').textContent = S.rate; save(); };
    box.querySelector('#st-test').onclick = () => A.speak('你好，很高兴认识你。');
    box.querySelector('#st-hook').onchange = e => { const v = e.target.value.trim(); S.mailHook = /^https:\/\/script\.google(usercontent)?\.com\//.test(v) ? v : ''; if (v && !S.mailHook) box.querySelector('#st-hook-msg').innerHTML = '<span class="bad">Link phải bắt đầu bằng https://script.google.com/</span>'; save(); };
    box.querySelector('#st-hook-test').onclick = () => { box.querySelector('#st-hook').dispatchEvent(new Event('change')); if (!S.mailHook) return; A.syncMail(true); box.querySelector('#st-hook-msg').innerHTML = '<span class="good">Đã gửi tiến độ. Trong Apps Script chạy hàm <b>sendReminder</b> để xem mail mẫu.</span>'; };
    A.aiPanel(box.querySelector('#st-ai'));
    box.querySelector('#st-export').onclick = () => { const a = document.createElement('a'); const data = { ...S, ai: { ...S.ai, key: '', backup: undefined } }; /* không bao giờ xuất khóa AI ra file */ a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })); a.download = `tien-do-tieng-trung-${A.dateKey()}.json`; a.click(); };
    box.querySelector('#st-upd').onclick = async e => { const t = e.currentTarget; t.disabled = true; t.textContent = 'Đang kiểm tra…'; const has = await A.update?.check(); if (has) return A.update.apply(); t.disabled = false; t.textContent = navigator.onLine ? '✅ Đang là bản mới nhất' : '📴 Chưa có mạng'; };
    box.querySelector('#st-lock').onclick = () => { if (confirm('Khóa app trên máy này? Lần mở tới phải nhập mã 4 số.')) window.AppLock?.lock(); };
    box.querySelector('#st-import').onchange = async e => {
      try {
        const d = JSON.parse(await e.target.files[0].text()); if (!(d.v >= 2) || !d.words) throw Error('File không đúng định dạng.');
        A.migrateDoc(d);
        /* "Máy này đã có gì chưa" phải xét dữ liệu THÔ: A.learned() rỗng khi kho từ chưa tải xong, lúc đó nhập tệp sẽ THAY mất tiến độ đang có. */
        const has = Object.keys(S.words || {}).length || (S.history || []).length || (S.feedback || []).length || (S.notebook || []).length || (S.copies || []).length || (S.ownLessons || []).length;
        const merged = has ? A.mergeState(S, d) : d; // đã có tiến độ → gộp (không mất bên nào)
        merged.ai = S.ai; A.replaceAll(merged, has ? 'merge' : '');
      }
      catch (err) { A.toast('❌ ' + esc(err.message)); }
    };
    box.querySelector('#st-reset').onclick = () => { if (confirm('Xóa TOÀN BỘ tiến độ, lịch sử, chuỗi ngày trên máy này? Không hoàn tác được.' + (A.sync?.on ? '\n\nĐồng bộ GitHub sẽ được ngắt ở máy này. Bản trên GitHub vẫn còn: kết nối lại là lấy về được.' : ''))) A.replaceAll({ ai: S.ai }); };
  };
})();
