/* v66: ô chép chữ MỘT màn hình (thay A.practiceChar cũ).
   Bài học gốc: bản cũ có HAI ô vuông. Trên điện thoại ô nhỏ hiện trước chỉ là hình chạy nét mẫu (chạm không ăn), ô viết thật nằm khuất phía dưới và bị khóa ~8 giây
   trong lúc chạy mẫu → người học tô mãi không được. Nay chỉ còn một ô: chữ mẫu mờ nằm ngay trong ô viết, nét kế tiếp tự chạy mẫu, đặt tay là viết được ngay.
   Cách học: giảm dần trợ giúp (có nét mẫu → chỉ còn chữ mờ → tự nhớ). Chữ đã tự viết được từ hôm trước (S.wr) thì bỏ lượt đầu. */
(() => {
  'use strict';
  const A = window.App, { esc, sleep, S, save } = A;
  const GRID = '<svg class="hw-grid" viewBox="0 0 100 100"><path d="M0 0L100 100M100 0L0 100M50 0V100M0 50H100" /></svg>';
  const STAGE = {
    guide: ['✍️ Tô theo nét mẫu', 'Nét xanh chạy tới đâu, tô theo tới đó.'],
    trace: ['✏️ Tô theo chữ mờ', 'Không còn nét mẫu chạy sẵn. Quên thì chờ một chút.'],
    memory: ['🧠 Tự viết', 'Nhớ lại và viết. Sai 2 lần sẽ có gợi ý.'],
  };
  /** Số lần tự viết đúng của một chữ ở các NGÀY khác nhau. */
  A.wroteOk = ch => S.wr?.[ch]?.n || 0;
  const mark = (ch, ok) => { const t = A.dayNum(), r = (S.wr ||= {})[ch] ||= { n: 0, d: 0 }; if (ok) { if (r.d !== t) { r.n++; r.d = t; } } else if (r.d !== t && r.f !== t) { r.n = Math.max(0, r.n - 1); r.f = t; } save(); }; /* mỗi ngày chỉ trừ một lần, và không trừ khi hôm nay đã viết đúng */

  /** Viết một chữ. el: chỗ vẽ. o = { ch, word, py, mean, count, hint (bật gợi ý), hideHan, hidePy, hideMean, canPrev, onHint(on) }.
      Trả về { ok, mistakes, recalled, again } hoặc { skipped } | { prev } | { redo } | { noData }. Màn hình bị thay thì lời hứa bỏ lửng, không làm gì thêm. */
  A.writePad = async (el, o) => {
    const { ch } = o, word = o.word || ch, hint = o.hint !== false;
    const HW = await A.loadHW(); if (!el.isConnected) return new Promise(() => { });
    const mask = word.split(ch).join('＿');
    el.innerHTML = `<div class="wp"><div class="wboxes" id="wp-tools"><button class="wbox${hint ? ' on' : ''}" id="whint" aria-pressed="${hint}">💡<b>${hint ? 'Gợi ý: bật' : 'Gợi ý: tắt'}</b></button><button class="wbox" id="wdemo">▶<b>Xem mẫu</b></button><button class="wbox" data-say="${esc(o.say || word)}">🔊<b>Nghe</b></button><button class="wbox" id="wredo">↺<b>Viết lại</b></button><button class="wbox" id="wskip">⏭<b>Bỏ qua</b></button></div>
      <div class="wboxes after" id="wp-after" hidden><button class="wbox" id="w-again">🔁<b>Viết lại cho quen</b></button><button class="wbox go" id="w-next">▶<b>Chữ tiếp theo</b></button></div>
      <div class="wp-head"><button class="icon" id="wprev" aria-label="Chữ trước" ${o.canPrev ? '' : 'disabled'}>◀</button><div><span class="han" id="wword"></span> <span class="wc-py" ${o.hidePy ? 'hidden' : ''}>${esc(o.py || '')}</span><div class="muted small" ${o.hideMean ? 'hidden' : ''}>${esc(o.mean || '')}</div></div><span class="muted small">${esc(o.count || '')}</span></div>
      <div class="wp-stage" aria-live="polite"><b id="wp-t"></b><span class="small muted" id="wp-s"></span></div>
      <div class="wp-sq"><div class="hw-wrap">${GRID}<div class="hw"></div></div></div></div>`;
    const pad = el.querySelector('.wp'), q = s => pad.querySelector(s), css = v => getComputedStyle(document.body).getPropertyValue(v).trim(), live = () => pad.isConnected; /* q chỉ tìm trong ô của CHÍNH lượt này: lượt cũ về muộn không ghi đè lên chữ mới */
    const title = (a, b) => { q('#wp-t').textContent = a; q('#wp-s').textContent = b || ''; }, showWord = v => { q('#wword').textContent = v ? word : mask; };
    showWord(!o.hideHan);
    /* Ô vuông to nhất mà vẫn nằm gọn trong màn hình cùng các nút: người học không phải cuộn. */
    if (innerHeight < 620 && innerWidth > innerHeight && pad.parentElement.clientWidth >= 480) pad.classList.add('wide2'); /* màn hình thấp mà rộng (máy xoay ngang): ô viết bên trái, nút bên phải */
    const top = document.querySelector('.ses-top')?.getBoundingClientRect().height || 0, nav = document.querySelector('.side')?.getBoundingClientRect(), bar = matchMedia('(max-width:760px)').matches;
    const above = (bar ? 56 : 0) + top + 8, below = bar && nav && nav.top > innerHeight / 2 ? innerHeight - nav.top : 0, room = innerHeight - above - below;
    const two = pad.classList.contains('wide2'), used = two ? 0 : q('.wp-sq').getBoundingClientRect().top - pad.getBoundingClientRect().top;
    const size = Math.round(Math.max(160, Math.min(400, two ? pad.clientWidth * 0.55 : pad.clientWidth - 6, room - used - 14)));
    /* Chỉ cuộn khi ô viết chưa nằm trọn trong màn hình. minHeight: trang ngắn cũng cuộn được tới nơi. */
    pad.style.setProperty('--wp-top', above + 'px'); pad.style.minHeight = room - 8 + 'px';
    const y = pad.getBoundingClientRect().top; if (y < above - 2 || y + used + size + 8 > innerHeight - below) pad.scrollIntoView({ block: 'start' });
    let loaded = false, fail; const failed = new Promise(r => fail = () => r({ noData: true })); setTimeout(() => { if (!loaded) fail(); }, 12000);
    const w = HW.create(q('.hw'), ch, { width: size, height: size, padding: 12, strokeColor: css('--ink') || '#111', radicalColor: null, outlineColor: css('--wp-ghost') || '#dbe3ee', highlightColor: '#4b8dff', drawingColor: '#e0383e', drawingWidth: Math.max(16, size / 14),
      showCharacter: false, showOutline: hint, strokeAnimationSpeed: 1, strokeHighlightSpeed: 0.9, delayBetweenStrokes: 160, onLoadCharDataSuccess: () => { loaded = true; }, onLoadCharDataError: () => fail() });
    /* Mỗi chữ tải nét riêng từ mạng: hỏng hoặc quá 12 giây thì báo về để bỏ qua, không trừ điểm. */
    let act = null; const pickBtn = new Promise(r => { act = r; }); /* các nút chạy được ngay cả khi nét còn đang tải */
    q('#wskip').onclick = () => act({ skipped: true }); q('#wprev').onclick = () => act({ prev: true }); q('#wredo').onclick = () => act({ redo: true });
    q('#whint').onclick = () => { o.onHint?.(!hint); act({ redo: true }); };
    title('⏳ Đang tải nét chữ…');
    const cd = await Promise.race([failed, pickBtn, w.getCharacterData().catch(() => ({ noData: true }))]); if (!live()) return new Promise(() => { });
    if (cd.skipped) return { noData: true, quiet: true }; if (cd.noData || cd.prev || cd.redo) return cd; const N = cd.strokes.length;
    const MAX = Math.max(2, Math.ceil(N * 0.25)); /* chữ nhiều nét được sai nhiều hơn */
    let tk = 0;
    let demoNow = null; q('#wdemo').onclick = () => demoNow?.();

    /** Một lượt viết. Trả về số lỗi nét. */
    const round = kind => new Promise(async res => {
      const me = ++tk, on = () => me === tk && live(); let next = 0, last = performance.now(), miss = 0, lastMiss = 0, playing = false;
      title(...STAGE[kind]); pad.dataset.s = kind;
      if (kind === 'memory') w.hideOutline(); else w.showOutline();
      const begin = () => { last = performance.now(); w.quiz({ quizStartStrokeNum: next, leniency: kind === 'guide' ? 1.6 : kind === 'trace' ? 1.4 : 1.25, showHintAfterMisses: kind === 'memory' ? 2 : 1, markStrokeCorrectAfterMisses: kind === 'memory' ? 5 : 3, highlightOnComplete: true,
        onCorrectStroke: d => { next = d.strokeNum + 1; last = performance.now(); if (kind === 'guide' && next < N) setTimeout(() => on() && show(), 260); },
        onMistake: d => { miss++; lastMiss = last = performance.now(); q('#wp-s').textContent = d.isBackwards ? 'Ngược chiều rồi, đi theo hướng nét xanh.' : 'Chưa đúng nét này, xem nét xanh rồi viết lại.'; },
        onComplete: () => { if (!on()) return; clearInterval(iv); demoNow = null; res(miss); } }); };
      let lastShow = 0; const show = () => { if (!on() || playing || next >= N || down) return; lastShow = performance.now(); w.highlightStroke(next); };
      /* Người học dừng tay thì nét kế tiếp chạy mẫu lại: lượt đầu 2,2 giây, lượt chữ mờ 5 giây, lượt tự nhớ không tự gợi ý. */
      const iv = setInterval(() => { if (!on()) return clearInterval(iv); const t = performance.now(), gap = kind === 'guide' ? 2200 : 5000; if (kind !== 'memory' && !down && t - last > gap && t - lastShow > gap) show(); }, 300);
      demoNow = async () => { if (playing || !on()) return; playing = true; title('👀 Xem mẫu', 'Xem xong rồi viết tiếp.'); w.cancelQuiz(); w.showOutline(); w.hideCharacter({ duration: 0 }); await w.animateCharacter(); if (!on()) return; await sleep(350); if (!on()) return; await w.hideCharacter(); if (!on()) return; if (kind === 'memory') { w.hideOutline(); peek = true; } next = 0; playing = false; title(...STAGE[kind]); begin(); if (kind === 'guide') show(); };
      begin(); if (kind === 'guide') setTimeout(() => on() && show(), 350);
    });
    let down = false, peek = false;
    const sq = q('.hw-wrap'); sq.addEventListener('pointerdown', () => { down = true; }, true);
    const up = () => { if (!sq.isConnected) { removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); return; } down = false; }; addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);

    const lesson = (async () => {
      const seq = !hint ? ['memory'] : A.wroteOk(ch) ? ['trace', 'memory'] : ['guide', 'trace', 'memory'];
      let m = 0;
      for (const k of seq) { m = await round(k); if (k === 'memory') break; showWord(true); await sleep(500); if (!live()) return; await w.hideCharacter({ duration: 200 }); if (!live()) return; if (o.hideHan) showWord(false); }
      /* Tắt gợi ý mà không nhớ ra: học lại chữ này một lượt có mẫu rồi tự viết lại. */
      if (!hint && m > MAX) { showWord(true); await sleep(500); if (!live()) return; await w.hideCharacter({ duration: 200 }); peek = false; await round('guide'); await sleep(400); if (!live()) return; await w.hideCharacter({ duration: 200 }); const m2 = await round('memory'); return { ok: m2 <= MAX, mistakes: m2 }; }
      return { ok: m <= MAX, mistakes: m, recalled: !hint && !peek };
    })();
    const r = await Promise.race([pickBtn, lesson.then(x => x || new Promise(() => { }))]);
    tk++; if (r.skipped || r.prev || r.redo) { try { w.cancelQuiz(); } catch { } return r; }
    if (!live()) return new Promise(() => { });
    showWord(true); w.showOutline(); if (!peek || !r.ok) mark(ch, r.ok); pad.dataset.s = 'done';
    title(r.ok ? (r.recalled ? '🌟 Tự nhớ ra chữ này!' : '✅ Viết đúng') : `Còn ${r.mistakes} lần sai nét`, r.ok ? (r.mistakes ? `${N} nét, sai ${r.mistakes} lần.` : `${N} nét, không sai nét nào.`) : 'Viết lại một lần cho chắc, hoặc sang chữ khác rồi gặp lại sau.');
    q('#wp-tools').hidden = true; const af = q('#wp-after'); af.hidden = false; q('#wprev').disabled = true;
    if (!r.ok) { q('#w-again').classList.add('go'); q('#w-next').classList.remove('go'); q('#w-again b').textContent = 'Viết lại'; }
    o.onDone?.(r);
    return new Promise(res => { q('#w-again').onclick = () => res({ ...r, again: true }); q('#w-next').onclick = () => res(r); });
  };
  /** Tải trước nét của các chữ sắp viết (mạng yếu không phải chờ giữa bài). */
  A.preloadHan = async chars => { try { const HW = await A.loadHW(); for (const c of chars) await HW.loadCharacterData(c).catch(() => { }); } catch { } };
})();
