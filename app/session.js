/* Buổi học 50 phút mỗi ngày: 6 phần cố định, có đồng hồ, tự lấp thời gian bằng luyện thêm, cuối buổi giáo viên chấm.
   Trang "Hôm nay" (App.pages.today) nằm ở đây. */
(() => {
  'use strict';
  const A = window.App;
  const { $, $$, esc, shuffle, pick, sleep, fmt, S, D, save } = A;
  const short = m => String(m || '').split(' · ')[0];
  const sayBtn = (text, label = '🔊', rate = '') => `<button class="icon say" data-say="${esc(text)}" ${rate ? `data-rate="${rate}"` : ''} title="Nghe">${label}</button>`;
  document.addEventListener('click', e => { const b = e.target.closest('[data-say]'); if (b) { e.preventDefault(); A.speak(b.dataset.say, +b.dataset.rate || undefined); } });

  /* ---------- Bài phát âm theo ngày ---------- */
  const PY = [
    { t: 'Bốn thanh điệu', tip: 'Thanh 1 (ā) ngang và cao, giữ đều như hát một nốt. Thanh 2 (á) đi lên như dấu sắc kéo dài. Thanh 3 (ǎ) xuống thấp rồi hơi lên, nói nhanh thường chỉ đọc thấp. Thanh 4 (à) rơi mạnh, dứt khoát như ra lệnh. Đọc to theo từng âm.',
      items: [['mā', '妈'], ['má', '麻'], ['mǎ', '马'], ['mà', '骂'], ['bā', '八'], ['bá', '拔'], ['bǎ', '把'], ['bà', '爸'], ['yī', '一'], ['yí', '姨'], ['yǐ', '椅'], ['yì', '亿']] },
    { t: 'Thanh mẫu b · p · m · f', tip: 'b đọc như “p” tiếng Việt, KHÔNG bật hơi. p bật mạnh hơi ra (đặt tờ giấy trước miệng sẽ thấy rung). m như “m”, f như “ph”.',
      items: [['bā', '八'], ['pà', '怕'], ['mā', '妈'], ['fā', '发'], ['bō', '波'], ['pō', '坡'], ['mō', '摸'], ['fó', '佛'], ['bǐ', '笔'], ['pí', '皮'], ['mǐ', '米'], ['fù', '父']] },
    { t: 'Thanh mẫu d · t · n · l', tip: 'd như “t” tiếng Việt (không bật hơi). t bật hơi như “th”. n như “n”, l như “l”. Đừng đọc d thành “đ”.',
      items: [['dà', '大'], ['tā', '他'], ['ná', '拿'], ['lā', '拉'], ['dì', '弟'], ['tī', '踢'], ['nǐ', '你'], ['lǐ', '里'], ['dú', '读'], ['tú', '图'], ['nǚ', '女'], ['lù', '路']] },
    { t: 'Thanh mẫu g · k · h', tip: 'g như “c/k” tiếng Việt, không bật hơi. k là “k” bật mạnh hơi. h phát ra từ cuống họng, gần “h/kh” tiếng Việt.',
      items: [['gē', '哥'], ['kě', '可'], ['hē', '喝'], ['gǔ', '古'], ['kū', '哭'], ['hú', '湖'], ['gāo', '高'], ['kāi', '开'], ['hǎo', '好'], ['guó', '国'], ['kuài', '快'], ['huā', '花']] },
    { t: 'Thanh mẫu j · q · x', tip: 'j gần “ch” nhẹ, q là “ch” bật hơi, x gần “x” tiếng Việt. Ba âm này chỉ đi với i và ü (viết là u: ju = jü).',
      items: [['jī', '鸡'], ['qī', '七'], ['xī', '西'], ['jiā', '家'], ['qù', '去'], ['xué', '学'], ['jiǔ', '九'], ['qián', '钱'], ['xiǎo', '小'], ['jù', '句'], ['qǐng', '请'], ['xiè', '谢']] },
    { t: 'Thanh mẫu uốn lưỡi zh · ch · sh · r', tip: 'Cong đầu lưỡi lên vòm miệng. zh gần “tr”, ch là “tr” bật hơi, sh là “s” uốn lưỡi, r gần “r” nhẹ (như “j” tiếng Pháp). zhi, chi, shi, ri: i đọc như “ư”.',
      items: [['zhī', '知'], ['chī', '吃'], ['shī', '师'], ['rì', '日'], ['zhè', '这'], ['chē', '车'], ['shū', '书'], ['rè', '热'], ['zhōng', '中'], ['chá', '茶'], ['shuǐ', '水'], ['rén', '人']] },
    { t: 'Thanh mẫu đầu lưỡi z · c · s', tip: 'Lưỡi thẳng, chạm sau răng. z như “tz”, c là “ts” bật hơi, s như “x” tiếng Việt. zi, ci, si: i đọc như “ư”. Phân biệt với zh/ch/sh (uốn lưỡi).',
      items: [['zì', '字'], ['cí', '词'], ['sì', '四'], ['zuò', '坐'], ['cài', '菜'], ['suì', '岁'], ['zǎo', '早'], ['cuò', '错'], ['sān', '三'], ['zài', '在'], ['cóng', '从'], ['sòng', '送']] },
    { t: 'Vận mẫu đơn a · o · e · i · u · ü', tip: 'e đọc gần “ơ”. ü: chu môi tròn rồi đọc “i”, gần “uy”. Sau j, q, x, y thì ü viết thành u nhưng vẫn đọc ü (qù, yú).',
      items: [['bà', '爸'], ['wǒ', '我'], ['è', '饿'], ['yī', '一'], ['wǔ', '五'], ['yú', '鱼'], ['lǜ', '绿'], ['nǚ', '女'], ['hē', '喝'], ['mǐ', '米'], ['bù', '不'], ['qù', '去']] },
    { t: 'Vận mẫu ai · ei · ao · ou', tip: 'ai như “ai”, ei như “ây”, ao như “ao”, ou như “âu”. Lướt nhanh từ âm đầu sang âm cuối.',
      items: [['lái', '来'], ['mài', '卖'], ['bēi', '杯'], ['mèi', '妹'], ['hǎo', '好'], ['gāo', '高'], ['dōu', '都'], ['zǒu', '走'], ['kāi', '开'], ['gěi', '给'], ['bāo', '包'], ['hòu', '后']] },
    { t: 'Vận mẫu mũi an · en · ang · eng · ong', tip: '-n: đầu lưỡi chạm lợi trên (như “n”). -ng: âm mũi phía sau (như “ng”). en ≈ “ân”, eng ≈ “âng”, ong ≈ “ung”. Nhầm -n/-ng là sai nghĩa.',
      items: [['sān', '三'], ['kàn', '看'], ['mén', '门'], ['rén', '人'], ['máng', '忙'], ['táng', '糖'], ['děng', '等'], ['lěng', '冷'], ['dōng', '东'], ['hóng', '红'], ['fàn', '饭'], ['péng', '朋']] },
    { t: 'Vận mẫu có i: ia · ie · iao · iu · ian · in · ing', tip: 'ie ≈ “iê”, ian ≈ “iên”, in ≈ “in”, ing ≈ “inh”, iu thực chất là “iêu” đọc nhanh.',
      items: [['jiā', '家'], ['xiè', '谢'], ['xiǎo', '小'], ['liù', '六'], ['qián', '钱'], ['jìn', '近'], ['liǎng', '两'], ['míng', '明'], ['xióng', '熊'], ['tiān', '天'], ['bié', '别'], ['jiǔ', '九']] },
    { t: 'Vận mẫu có u/ü: ua · uo · uai · ui · uan · un · üe', tip: 'uo ≈ “uơ”, ui thực chất là “uây”, un ≈ “uân”. üe ≈ “uê” chu môi, üan ≈ “uen”.',
      items: [['huā', '花'], ['duō', '多'], ['kuài', '快'], ['duì', '对'], ['chuān', '穿'], ['chūn', '春'], ['chuáng', '床'], ['xué', '学'], ['yuán', '元'], ['yún', '云'], ['guó', '国'], ['shuǐ', '水']] },
    { t: 'Biến điệu và thanh nhẹ', tip: 'Hai thanh 3 đi liền: thanh đầu đọc thành thanh 2 (nǐ hǎo → ní hǎo). 不 trước thanh 4 đọc bú (bú shì). 一 trước thanh 4 đọc yí, trước thanh 1-2-3 đọc yì. Âm lặp thứ hai thường đọc nhẹ (māma).',
      items: [['nǐ hǎo', '你好'], ['bú shì', '不是'], ['bù hǎo', '不好'], ['yí gè', '一个'], ['yì tiān', '一天'], ['hěn hǎo', '很好'], ['māma', '妈妈'], ['xièxie', '谢谢'], ['bú qù', '不去'], ['yìqǐ', '一起'], ['shuǐguǒ', '水果'], ['kěyǐ', '可以']] },
  ];
  A.PY = PY;

  /* ---------- Hán tự viết tay (Hanzi Writer, MIT) ---------- */
  let hwLoad = null;
  A.loadHW = () => hwLoad ||= new Promise((res, rej) => {
    if (window.HanziWriter) return res(window.HanziWriter);
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/hanzi-writer@3.7.2/dist/hanzi-writer.min.js';
    s.onload = () => res(window.HanziWriter); s.onerror = () => { hwLoad = null; rej(Error('Không tải được bộ viết chữ (cần Internet).')); };
    document.head.appendChild(s);
  });
  /** Hiện cách viết (thứ tự nét) của các chữ Hán trong `text`, tự lặp lại sau mỗi `gap` ms cho tới khi phần tử bị gỡ khỏi trang. */
  A.strokeShow = async (el, text, { size = 84, gap = 2000, loop = true } = {}) => {
    const chars = [...String(text || '')].filter(c => /[\u4e00-\u9fff]/.test(c));
    if (!el || !chars.length) return;
    el.classList.add('strokes');
    el.innerHTML = chars.map(() => `<span class="sk"><svg class="hw-grid" viewBox="0 0 100 100"><path d="M0 0L100 100M100 0L0 100M50 0V100M0 50H100" /></svg></span>`).join('');
    let HW; try { HW = await A.loadHW(); } catch { el.innerHTML = ''; return; }
    if (!el.isConnected) return;
    const color = getComputedStyle(document.body).getPropertyValue('--ink').trim() || '#111';
    const ws = chars.map((c, i) => HW.create(el.children[i], c, { width: size, height: size, padding: 4, strokeColor: color, radicalColor: '#0a6cf0', outlineColor: '#d5deea', showOutline: true, showCharacter: false, strokeAnimationSpeed: 1, delayBetweenStrokes: 220 }));
    const on = () => el.isConnected;
    for (;;) {
      for (const w of ws) { if (!on()) return; if (el.hidden) { await sleep(400); continue; } await w.animateCharacter().catch(() => { }); }
      if (!loop || !on()) return;
      await sleep(gap);
      if (!on()) return;
      ws.forEach(w => w.hideCharacter());
      await sleep(250);
    }
  };
  /** Luyện một chữ: xem nét → tô theo mẫu → viết không mẫu. Trả về {mistakes, ok}. */
  A.practiceChar = async (box, ch, { size = 260, onStage } = {}) => {
    const HW = await A.loadHW();
    box.innerHTML = `<div class="hw-wrap"><svg class="hw-grid" viewBox="0 0 100 100"><path d="M0 0L100 100M100 0L0 100M50 0V100M0 50H100" /></svg><div class="hw"></div></div>`;
    const el = box.querySelector('.hw');
    const color = getComputedStyle(document.body).getPropertyValue('--ink').trim() || '#111';
    const w = HW.create(el, ch, { width: size, height: size, padding: 10, strokeColor: color, radicalColor: '#0a6cf0', outlineColor: '#c9d6ea', drawingColor: '#e0383e', showCharacter: false, showOutline: true, strokeAnimationSpeed: 1.2, delayBetweenStrokes: 120, drawingWidth: 22 });
    const stage = s => onStage?.(s, w);
    stage('watch'); await w.animateCharacter().catch(() => { });
    let total = 0;
    stage('trace');
    await new Promise(r => w.quiz({ showHintAfterMisses: 2, onComplete: d => { total += 0; r(d); } }));
    stage('memory'); w.hideOutline(); w.hideCharacter();
    const res = await new Promise(r => w.quiz({ showHintAfterMisses: 3, onComplete: d => r(d) }));
    total = res.totalMistakes || 0;
    w.showOutline();
    return { mistakes: total, ok: total <= 2, writer: w };
  };

  /* ---------- Câu hỏi về từ ---------- */
  function distract(w, n = 3) {
    const pool = (D.byLevel[w.lv] || D.words).concat(w.lv > 1 ? D.byLevel[w.lv - 1] || [] : []);
    const seen = new Set([w.h, short(w.m)]), out = [];
    for (const x of shuffle(pool).sort((a, b) => (a.h.length === w.h.length ? 0 : 1) - (b.h.length === w.h.length ? 0 : 1))) {
      if (out.length >= n) break;
      if (seen.has(x.h) || seen.has(short(x.m))) continue;
      seen.add(x.h); seen.add(short(x.m)); out.push(x);
    }
    return out;
  }
  const MODES = ['h2m', 'a2h', 'm2h', 'h2p'];
  function wordQ(w, mode = pick(MODES)) {
    if (mode === 'h2p' && !/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(w.p)) mode = 'h2m';
    const ds = distract(w), all = shuffle([w, ...ds]);
    const hanChoices = all.map(x => ({ label: `<span class="han">${esc(x.h)}</span>`, ok: x === w }));
    // say: đọc đáp án ngay lúc trả lời (không đọc lúc câu sau đã hiện).
    if (mode === 'h2m') return { say: w.h, prompt: `<div class="q-han">${esc(w.h)}</div><p class="muted">Nghĩa của từ này là gì?</p>`, choices: all.map(x => ({ label: esc(short(x.m)), ok: x === w })) };
    if (mode === 'm2h') return { say: w.h, prompt: `<div class="q-mean">${esc(short(w.m))}</div><p class="muted">Chọn chữ Hán đúng</p>`, choices: hanChoices, big: true };
    if (mode === 'a2h') return { say: w.h, prompt: `${sayBtn(w.h, '🔊 Nghe lại')}<p class="muted">Nghe và chọn chữ đúng</p>`, choices: hanChoices, big: true, audio: w.h };
    return { say: w.h, prompt: `<div class="q-han">${esc(w.h)}</div><p class="muted">Pinyin đúng là gì? (chú ý thanh điệu)</p>`, choices: A.toneVariants(w.p).map(p => ({ label: esc(p), ok: p === w.p })) };
  }
  const ask = (box, q) => new Promise(res => A.mcq(box, { ...q, onDone: res }));

  /* ---------- Cấu trúc buổi học ---------- */
  const STEPS = [
    { key: 'sound', name: 'Phát âm', icon: '🔊', min: 5, why: 'Khởi động miệng và tai: thanh mẫu, vận mẫu, thanh điệu.' },
    { key: 'review', name: 'Ôn từ cũ', icon: '🔁', min: 8, why: 'Gặp lại từ đúng lúc sắp quên, để nhớ lâu.' },
    { key: 'new', name: 'Từ mới', icon: '🆕', min: 12, why: 'Học từ mới của ngày: nghe, nhìn, hiểu, rồi kiểm tra ngay.' },
    { key: 'write', name: 'Chép chữ', icon: '✍️', min: 8, why: 'Viết đúng thứ tự nét, rồi viết lại không nhìn mẫu.' },
    { key: 'grammar', name: 'Ngữ pháp', icon: '🧩', min: 7, why: 'Một mẫu câu mỗi ngày, luyện bằng cách xếp câu.' },
    { key: 'speak', name: 'Luyện nói', icon: '🎤', min: 10, why: 'Nghe câu mẫu, nói theo, máy chấm từng chữ.' },
  ];
  let ses = null;           // buổi đang chạy (S.active)
  let ctx = null;           // ngữ cảnh của phần đang chạy
  let timer = null;

  function newSession() {
    const L = S.level, days = A.plan(L), d = Math.min(S.days[L] || 1, days.length);
    const ids = days[d - 1].map(w => w.id);
    const hasOld = A.learned().some(id => !ids.includes(id));
    const left = STEPS.map(s => s.min * 60);
    if (!hasOld) { left[1] = 0; left[2] += 240; left[3] += 120; left[5] += 120; }
    return { date: A.dateKey(), level: L, day: d, ids, step: 0, left, base: [...left], spent: 0, sc: {}, miss: [], skip: [], started: Date.now() };
  }
  const words = () => ses.ids.map(id => D.byId[id]).filter(Boolean);
  const totalLeft = () => ses.left.reduce((a, b) => a + b, 0);
  function score(ok) { const k = STEPS[ses.step].key; const r = ses.sc[k] ||= [0, 0]; r[1]++; if (ok) r[0]++; save(); }
  function scoreVal(v) { const k = STEPS[ses.step].key; const r = ses.sc[k] ||= [0, 0]; r[0] += v / 100; r[1]++; save(); }
  function miss(id) { if (id && !ses.miss.includes(id)) ses.miss.push(id); }

  function startTimer() {
    clearInterval(timer);
    timer = setInterval(() => {
      if (!ses || !A.session.running || document.hidden || $('.paused')) return;
      if (ses.left[ses.step] > 0) { ses.left[ses.step]--; ses.spent++; }
      if (ses.left[ses.step] <= 0 && ctx && !ctx.timeUp) { ctx.timeUp = true; $('#step-clock')?.classList.add('over'); A.toast('⏰ Hết giờ phần này. Làm nốt câu đang làm rồi sang phần sau.'); }
      drawClock(); if (ses.spent % 5 === 0) save();
    }, 1000);
  }
  function drawClock() {
    const sc = $('#step-clock'), tc = $('#total-clock'); if (!sc) return;
    sc.textContent = fmt(ses.left[ses.step]); tc.textContent = fmt(totalLeft());
    const bar = $('#ses-bar'); if (bar) bar.style.width = (100 * ses.spent / 3000) + '%';
  }

  A.session = {
    running: false,
    pause() { if (this.running) { this.running = false; save(); } },
    where() { return ses ? `Buổi học HSK ${ses.level} ngày ${ses.day} › ${STEPS[ses.step].name}` : ''; },
  };

  /* ---------- Màn hình buổi học ---------- */
  function renderSession(view) {
    A.session.running = true;
    view.innerHTML = `<div class="ses">
      <div class="ses-top">
        <div class="steps">${STEPS.map((s, i) => `<span class="pill ${(ses.base || [])[i] === 0 || ses.skip.includes(s.key) ? 'off' : i < ses.step ? 'done' : i === ses.step ? 'now' : ''}" title="${s.name}">${s.icon}<b>${s.name}</b></span>`).join('')}</div>
        <div class="clocks"><span title="Thời gian còn lại của phần này">⏱ <b id="step-clock">0:00</b></span><span class="muted" title="Tổng thời gian còn lại">Cả buổi còn <b id="total-clock">50:00</b></span>
        <button class="btn ghost sm" id="ses-pause">⏸ Tạm dừng</button></div>
        <div class="ses-progress"><i id="ses-bar"></i></div>
      </div>
      <div class="step-head"><h2>${STEPS[ses.step].icon} ${STEPS[ses.step].name}</h2><p class="muted">${STEPS[ses.step].why}</p></div>
      <div id="step" class="card step-body"></div>
      <div class="ses-foot"><button class="btn ghost sm" id="ses-look">📖 Xem lại bài</button><button class="link" id="ses-skip">Bỏ qua phần này</button></div>
    </div>`;
    $('#ses-pause').onclick = pauseOverlay;
    $('#ses-look').onclick = lookBack;
    $('#ses-skip').onclick = () => {
      if (!confirm('Bỏ qua phần này? Giáo viên sẽ ghi lại và trừ điểm thái độ.')) return;
      ses.skip.push(STEPS[ses.step].key); ses.left[ses.step] = 0; endStep();
    };
    if (ctx) ctx.dead = true;
    ctx = { dead: false, timeUp: ses.left[ses.step] <= 0, el: $('#step') };
    drawClock(); startTimer();
    const run = RUN[STEPS[ses.step].key];
    // Dùng ngữ cảnh RIÊNG của phần này: phần cũ (bị bỏ qua) kết thúc muộn không được làm kết thúc phần mới.
    const mine = ctx;
    run(mine).then(() => { if (!mine.dead) endStep(); }).catch(e => { console.error(e); if (!mine.dead) { A.toast('Lỗi trong phần này: ' + esc(e.message)); endStep(); } });
  }
  /** Xem lại nội dung đã học của phần đang làm (không ảnh hưởng điểm). */
  function lookBack() {
    const key = STEPS[ses.step].key;
    if (key === 'sound') {
      const l = PY[ses.day - 1];
      if (!l) return A.toast('Phần này luyện thanh điệu bằng từ đã học. Bấm 🔊 Nghe lại để nghe từ.');
      return A.modal(`<h3>${l.t}</h3><p class="tip">${l.tip}</p><div class="sound-grid">${l.items.map(([p, h]) => `<button class="sound" data-say="${h}" data-rate="0.7"><b>${p}</b><span class="han">${h}</span></button>`).join('')}</div>`);
    }
    if (key === 'grammar') {
      const gl = D.grammar.filter(g => g.hsk === ses.level), g = gl.length ? gl[(ses.day - 1) % gl.length] : null;
      if (g) return A.modal(grammarCard(g, true));
    }
    const list = key === 'review' ? (ctx?.seen || []).map(id => D.byId[id]).filter(Boolean) : words();
    if (!list.length) return A.toast('Chưa có từ nào để xem lại.');
    A.wordModal(list.at(-1), list);
  }
  function pauseOverlay() {
    A.stopSpeak(); A.stopListen();
    const o = document.createElement('div'); o.className = 'paused';
    o.innerHTML = `<div class="card pad center"><h2>⏸ Đang tạm dừng</h2><p>Đồng hồ đã dừng. Quay lại ngay, đừng để lâu.</p><button class="btn big">▶ Học tiếp</button></div>`;
    o.querySelector('button').onclick = () => o.remove();
    document.body.appendChild(o);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && A.session.running) save(); });

  function endStep() {
    if (ctx) ctx.dead = true;
    A.stopSpeak(); A.stopListen();
    ses.left[ses.step] = 0;
    let n = ses.step + 1; while (n < STEPS.length && ses.left[n] <= 0) n++;
    if (n >= STEPS.length) return finish();
    ses.step = n; save();
    const s = STEPS[n], view = $('#view');
    A.session.running = false;
    view.innerHTML = `<div class="card pad center transition"><p class="muted">Xong một phần. Uống ngụm nước, thở một hơi.</p><h2>Tiếp theo: ${s.icon} ${s.name} · ${Math.round(ses.left[n] / 60)} phút</h2><p>${s.why}</p><button class="btn big" id="go-next">Bắt đầu ▶</button></div>`;
    $('#go-next').onclick = () => renderSession(view);
    $('#go-next').focus();
  }

  /* ---------- Từng phần ---------- */
  const RUN = {
    async sound(c) {
      const idx = ses.day - 1, lesson = PY[idx];
      if (lesson) {
        c.el.innerHTML = `<h3>${lesson.t}</h3><p class="tip">${lesson.tip}</p><div class="sound-grid">${lesson.items.map(([p, h]) => `<button class="sound" data-say="${h}" data-rate="0.7"><b>${p}</b><span class="han">${h}</span></button>`).join('')}</div>
          <div class="row"><button class="btn ghost" id="play-all">▶ Nghe lần lượt cả bảng</button><button class="btn" id="drill">Đã nghe kỹ, kiểm tra tai ▶</button></div><p class="muted small">Bấm từng ô, nghe và đọc to theo 2 lần.</p>`;
        c.el.querySelector('#play-all').onclick = async () => { for (const [, h] of lesson.items) { if (c.dead) return; await A.speak(h, 0.7); await sleep(350); } };
        await new Promise(r => { c.el.querySelector('#drill').onclick = r; const t = setInterval(() => { if (c.dead || c.timeUp || ses.left[ses.step] <= 120) { clearInterval(t); r(); } }, 1000); });
        while (!c.dead && !c.timeUp) {
          const [p, h] = pick(lesson.items);
          const opts = shuffle([[p, h], ...shuffle(lesson.items.filter(x => x[0] !== p)).slice(0, 3)]);
          const ok = await ask(c.el, { prompt: `${sayBtn(h, '🔊 Nghe lại', 0.7)}<p class="muted">Bạn nghe thấy âm nào?</p>`, audio: h, choices: opts.map(([q]) => ({ label: `<b class="py">${q}</b>`, ok: q === p })) });
          if (c.dead) return; score(ok);
        }
      } else {
        // Sau 13 ngày: luyện thanh điệu bằng từ đã học.
        const pool = A.learned().map(id => D.byId[id]).filter(w => /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(w.p));
        const src = pool.length >= 8 ? pool : words();
        c.el.innerHTML = `<p class="tip">Nghe từ và chọn pinyin đúng thanh điệu. Sai thanh là sai nghĩa: mǎi (买, mua) khác mài (卖, bán).</p><div id="q"></div>`;
        const q = c.el.querySelector('#q');
        while (!c.dead && !c.timeUp) {
          const w = pick(src);
          const ok = await ask(q, { prompt: `${sayBtn(w.h, '🔊 Nghe lại')}<p class="muted">Pinyin nào đúng?</p>`, audio: w.h, choices: A.toneVariants(w.p).map(p => ({ label: `<b class="py">${esc(p)}</b>`, ok: p === w.p })) });
          if (c.dead) return; score(ok); if (!ok) miss(w.id);
        }
      }
    },

    async review(c) {
      const dueIds = A.due().filter(id => !ses.ids.includes(id));
      const queue = [...dueIds], again = [];
      c.el.innerHTML = `<p class="muted" id="rv-info"></p><div id="q"></div>`;
      const info = c.el.querySelector('#rv-info'), q = c.el.querySelector('#q');
      const graded = new Set();
      let n = 0;
      while (!c.dead && !c.timeUp) {
        let id = queue.shift() ?? again.shift();
        const extra = id == null;
        if (extra) {
          const all = A.learned().filter(x => !ses.ids.includes(x));
          if (!all.length) break;
          const weak = all.filter(x => S.hard.includes(x) || S.words[x].box <= 2);
          id = pick(weak.length && Math.random() < 0.7 ? weak : all);
        }
        const w = D.byId[id];
        info.textContent = queue.length ? `Còn ${queue.length} từ đến hạn ôn hôm nay.` : extra ? 'Đã ôn hết từ đến hạn. Luyện thêm các từ yếu cho đến hết giờ.' : 'Ôn lại các từ vừa sai.';
        const ok = await ask(q, wordQ(w, MODES[n++ % 4]));
        if (c.dead) return;
        c.seen = [...new Set([...(c.seen || []), id])]; // chỉ từ đã trả lời xong mới hiện ở "Xem lại bài"
        score(ok);
        if (!graded.has(id)) { graded.add(id); if (!extra || !ok) A.grade(id, ok); }
        if (!ok) { miss(id); again.push(id); }
      }
    },

    async new(c) {
      const ws = words();
      const card = (w, i) => `<div class="wcard">
        <div class="wc-top"><span class="muted">Từ ${i + 1}/${ws.length} · ${esc(w.t)}${w.pos ? ' · ' + esc(w.pos) : ''}</span>${sayBtn(w.h, '🔊')}${sayBtn(w.h, '🐢', 0.55)}</div>
        <div class="wc-han">${esc(w.h)}</div><div class="wc-py">${esc(w.p)}</div>
        <div class="wc-sk" title="Cách viết: thứ tự nét, tự lặp lại"></div>
        <div class="wc-mean">${esc(w.m)}</div>${w.mx ? `<div class="muted small">Nghĩa khác: ${esc(w.mx)}</div>` : ''}
        ${w.cl ? `<div class="small">Lượng từ đi kèm: <b class="han">${esc(w.cl)}</b></div>` : ''}
        ${w.e ? `<div class="wc-ex">${sayBtn(w.e, '🔊')}<div><div class="han">${esc(w.e)}</div><div class="py small">${esc(w.ep)}</div><div class="muted small">${esc(w.ev || ('EN: ' + w.ee))}</div></div></div>` : ''}
      </div>`;
      // Học theo nhóm 5 từ: xem thẻ → kiểm tra ngay nhóm đó. Nút ◀ xem lại thẻ trước (cả thẻ nhóm trước).
      let shown = 0;
      for (let g = 0; g < ws.length; g += 5) {
        const group = ws.slice(g, g + 5);
        let k = g;
        while (k < g + group.length) {
          const w = ws[k], me = ++shown;
          c.el.innerHTML = card(w, k) + `<div class="row end"><button class="btn ghost" id="pv" ${k ? '' : 'disabled'}>◀ Từ trước</button><span class="muted small grow">Đọc to từ và câu ví dụ 2 lần rồi mới bấm tiếp.</span><button class="btn" id="nx">Tiếp ▶</button></div>`;
          A.strokeShow(c.el.querySelector('.wc-sk'), w.h);
          // Chỉ đọc câu ví dụ nếu vẫn đang ở đúng thẻ này (bấm Tiếp nhanh thì không đọc câu của thẻ cũ).
          (async () => { await A.speak(w.h); await sleep(400); if (!c.dead && me === shown && w.e) await A.speak(w.e); })();
          const step = await new Promise(r => { c.el.querySelector('#nx').onclick = () => r(1); c.el.querySelector('#pv').onclick = () => r(-1); });
          if (c.dead) return;
          if (!S.words[w.id]) { S.words[w.id] = { box: 0, due: A.dayNum(), ok: 0, bad: 0 }; save(); }
          k = Math.max(0, k + step);
        }
        shown++; A.stopSpeak();
        for (const w of shuffle(group)) {
          const ok = await ask(c.el, wordQ(w, pick(['a2h', 'm2h', 'h2m'])));
          if (c.dead) return; score(ok); if (!ok) miss(w.id);
          A.grade(w.id, ok);
        }
      }
      // Còn giờ: xoay vòng kiểm tra, ưu tiên từ vừa sai.
      let n = 0;
      while (!c.dead && !c.timeUp) {
        const wrong = ws.filter(w => ses.miss.includes(w.id));
        const w = wrong.length && Math.random() < 0.6 ? pick(wrong) : ws[n % ws.length];
        const ok = await ask(c.el, wordQ(w, MODES[(n++) % 4]));
        if (c.dead) return; score(ok); if (!ok) miss(w.id);
      }
    },

    async write(c) {
      const ws = words();
      const chars = [...new Set(ws.flatMap(w => [...w.h].filter(ch => /[\u4e00-\u9fff]/.test(ch))))];
      try { await A.loadHW(); } catch (e) { return fallbackWrite(c, ws); }
      let i = 0;
      while (!c.dead && !c.timeUp) {
        const ch = chars[i % chars.length], w = ws.find(x => x.h.includes(ch));
        const round = Math.floor(i / chars.length) + 1;
        c.el.innerHTML = `<div class="write-layout"><div><div id="hw"></div></div><div class="write-side">
          <div class="muted small">Chữ ${i % chars.length + 1}/${chars.length}${round > 1 ? ' · vòng ' + round : ''}</div>
          <div class="wc-py">${esc(w?.p || '')}</div><div class="wc-mean">${esc(short(w?.m))}</div><div class="han big-word">${esc(w?.h || ch)}</div>
          <div class="wc-sk" id="wdemo" title="Thứ tự nét, lặp lại mỗi 2 giây"></div>
          <ol class="stages"><li data-s="watch">Xem thứ tự nét</li><li data-s="trace">Tô theo nét mờ</li><li data-s="memory">Tự viết, không nhìn mẫu</li></ol>
          <p class="tip small">Viết bằng chuột/ngón tay. Sai nét sẽ báo đỏ. Vừa viết vừa đọc to.</p>
          <button class="btn ghost sm" data-say="${esc(w?.h || ch)}">🔊 Nghe</button> <button class="btn ghost sm" id="wprev" ${i ? '' : 'disabled'}>◀ Chữ trước</button> <button class="btn ghost sm" id="wskip">Bỏ qua chữ này</button></div></div>`;
        A.speak(w?.h || ch);
        const demo = c.el.querySelector('#wdemo');
        A.strokeShow(demo, ch, { size: 110 });
        const skip = new Promise(r => { c.el.querySelector('#wskip').onclick = () => r({ ok: false, mistakes: 9, skipped: true }); c.el.querySelector('#wprev').onclick = () => r({ prev: true }); });
        const res = await Promise.race([skip, A.practiceChar(c.el.querySelector('#hw'), ch, { size: Math.min(300, innerWidth - 60), onStage: s => { demo.hidden = s === 'memory'; c.el.querySelectorAll('.stages li').forEach(li => li.classList.toggle('on', li.dataset.s === s)); } })]);
        if (c.dead) return;
        if (res.prev) { i = Math.max(0, i - 1); continue; }
        if (res.skipped) { score(false); if (w) miss(w.id); i++; continue; }
        score(res.ok); if (!res.ok && w) miss(w.id);
        A.beep(res.ok); A.toast(res.ok ? `✅ Viết đúng chữ ${ch}` : `❌ Chữ ${ch}: ${res.mistakes} lỗi nét. Viết lại cho đúng.`, 1800);
        await sleep(900);
        if (!res.ok) continue; // sai thì viết lại chính chữ đó
        i++;
      }
    },

    async grammar(c) {
      const list = D.grammar.filter(g => g.hsk === ses.level);
      const g = list.length ? list[(ses.day - 1) % list.length] : null;
      if (g) {
        const reviewing = S.grammar[g.p];
        c.el.innerHTML = grammarCard(g, reviewing) + `<div class="row end"><button class="btn" id="gq">Làm bài tập ▶</button></div>`;
        A.speak(g.ex[0][0]);
        await new Promise(r => { c.el.querySelector('#gq').onclick = r; });
        let right = 0;
        for (const [s, opts, ans, vi] of g.q) {
          const ok = await ask(c.el, { say: s.replace('___', opts[ans]), prompt: peek(g) + `<div class="q-sent han">${esc(s).replace('___', '<u>　　</u>')}</div><p class="muted">${esc(vi)}</p>`, choices: opts.map((o, i) => ({ label: `<span class="han">${esc(o)}</span>`, ok: i === ans })) });
          if (c.dead) return; score(ok); if (ok) right++;
        }
        if (right === g.q.length) { S.grammar[g.p] = true; save(); }
      }
      // Xếp câu: câu mẫu ngữ pháp + câu ví dụ của từ hôm nay.
      const sents = [...(g ? g.ex.map(([zh, py, vi]) => ({ zh, py, vi })) : []), ...words().filter(w => w.e).map(w => ({ zh: w.e, py: w.ep, vi: w.ev || 'EN: ' + w.ee }))];
      let k = 0;
      while (!c.dead && !c.timeUp && sents.length) {
        const s = sents[k++ % sents.length];
        const ok = await orderSentence(c, s, c.el, g);
        if (c.dead) return; score(ok);
      }
    },

    async speak(c) {
      const ws = words();
      const sents = shuffle(ws.filter(w => w.e).map(w => ({ zh: w.e, py: w.ep, vi: w.ev || 'EN: ' + w.ee, id: w.id })));
      const gl = D.grammar.filter(g => g.hsk === ses.level), g = gl.length ? gl[(ses.day - 1) % gl.length] : null;
      if (g) g.ex.forEach(([zh, py, vi]) => sents.push({ zh, py, vi }));
      ws.forEach(w => sents.push({ zh: w.h, py: w.p, vi: short(w.m), id: w.id }));
      let k = 0;
      while (!c.dead && !c.timeUp && sents.length) {
        const s = sents[k++ % sents.length];
        const best = await speakItem(c, s);
        if (c.dead) return;
        scoreVal(best); if (best < 60 && s.id) miss(s.id);
      }
    },
  };

  function grammarCard(g, reviewing) {
    return `<div class="gcard">${reviewing ? '<span class="badge">Ôn lại</span>' : '<span class="badge new">Mẫu mới</span>'}
      <h3 class="han">${esc(g.p)}</h3><div class="formula">${esc(g.f)}</div><p>${esc(g.m)}</p>
      ${g.ex.map(([zh, py, vi]) => `<div class="wc-ex">${sayBtn(zh)}<div><div class="han">${esc(zh)}</div><div class="py small">${esc(py)}</div><div class="muted small">${esc(vi)}</div></div></div>`).join('')}</div>`;
  }
  A.grammarCard = grammarCard;
  /** Ô "Xem lại công thức" gập/mở, đặt trên mỗi câu bài tập ngữ pháp. */
  const peek = g => g ? `<details class="peek"><summary>📖 Xem lại công thức</summary>${grammarCard(g, true)}</details>` : '';
  A.grammarPeek = peek;

  /** Bài xếp câu. Trả về Promise<boolean>. */
  function orderSentence(c, s, box = c.el, g = null) {
    return new Promise(res => {
      const toks = A.segment(s.zh);
      if (toks.length < 2) return res(true);
      let order = shuffle(toks.map((t, i) => ({ t, i })));
      if (order.every((x, i) => x.i === i)) order.reverse();
      const picked = [];
      box.innerHTML = `${peek(g)}<p class="muted">Xếp thành câu đúng:</p><div class="q-mean">${esc(s.vi)}</div>
        <div class="answer-line" id="ans"></div><div class="tokens" id="toks"></div>
        <div class="row"><button class="btn ghost sm" id="hint">🔊 Nghe gợi ý</button><button class="btn ghost sm" id="clr">Xóa</button><button class="btn" id="chk" disabled>Kiểm tra</button></div><div class="q-fb"></div>`;
      const draw = () => {
        box.querySelector('#ans').innerHTML = picked.map((x, j) => `<button class="tok on han" data-j="${j}">${esc(x.t)}</button>`).join('') || '<span class="muted small">Bấm các cụm từ bên dưới theo đúng thứ tự</span>';
        box.querySelector('#toks').innerHTML = order.map((x, j) => picked.includes(x) ? `<span class="tok ghost han">${esc(x.t)}</span>` : `<button class="tok han" data-k="${j}">${esc(x.t)}</button>`).join('');
        box.querySelector('#chk').disabled = picked.length !== toks.length;
        // Chọn cụm nào thì đọc cụm đó (dễ nhớ mặt chữ + âm).
        box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const x = order[+b.dataset.k]; picked.push(x); draw(); const t = x.t.replace(/[，。！？、；：,.!?]/g, ''); if (t) A.speak(t); });
        box.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { picked.splice(+b.dataset.j, 1); draw(); });
      };
      draw();
      box.querySelector('#hint').onclick = () => A.speak(s.zh, 0.7);
      box.querySelector('#clr').onclick = () => { picked.length = 0; draw(); };
      box.querySelector('#chk').onclick = async () => {
        const ok = picked.map(x => x.t).join('') === toks.join('');
        A.beep(ok);
        box.querySelector('.q-fb').innerHTML = ok ? `<b class="good">✅ Đúng!</b> <span class="py">${esc(s.py)}</span>` : `<b class="bad">❌ Chưa đúng.</b> Câu đúng: <span class="han">${esc(s.zh)}</span><br><span class="py">${esc(s.py)}</span>`;
        box.querySelector('#chk').disabled = true;
        await A.speak(s.zh); await sleep(ok ? 500 : 1500);
        res(ok);
      };
    });
  }
  A.orderSentence = orderSentence;

  /** Một câu luyện nói: nghe → nói → chấm. Trả về điểm cao nhất (0–100). */
  function speakItem(c, s, box = c.el) {
    return new Promise(res => {
      let best = 0, tries = 0, finished = false;
      const slow = () => S.talk.slow ? 0.6 : S.rate;
      box.innerHTML = `<div class="speak-card"><div class="sp-han han" id="sp-han">${esc(s.zh)}</div><div class="py">${esc(s.py)}</div><div class="muted">${esc(s.vi)}</div>
        <div class="row center"><button class="btn ghost" id="sp-listen">🔊 Nghe mẫu</button><button class="btn mic" id="sp-mic">🎤 Bấm và đọc to</button></div>
        <div class="row center small"><label class="switch"><input type="checkbox" id="sp-auto" ${S.talk.auto ? 'checked' : ''}> Tự động bật micro sau khi nghe</label><label class="switch"><input type="checkbox" id="sp-slow" ${S.talk.slow ? 'checked' : ''}> Đọc chậm</label></div>
        <div class="sp-heard" id="sp-heard"></div><div class="q-fb" id="sp-fb"></div>
        <div class="row end"><button class="link" id="sp-next">Câu tiếp ▶</button></div></div>`;
      const fb = box.querySelector('#sp-fb'), heard = box.querySelector('#sp-heard');
      const done = () => { if (finished) return; finished = true; res(best); };
      box.querySelector('#sp-next').onclick = () => { A.stopListen(); done(); };
      box.querySelector('#sp-auto').onchange = e => { S.talk.auto = e.target.checked; save(); };
      box.querySelector('#sp-slow').onchange = e => { S.talk.slow = e.target.checked; save(); };
      const model = async () => { await A.speak(s.zh, slow()); if (!c.dead && !finished && S.talk.auto && A.hasMic && !A.micBlocked) mic(); };
      box.querySelector('#sp-listen').onclick = model;
      const mic = async () => {
        if (document.body.classList.contains('listening')) return A.finishListen(); // đang nghe: chạm lần nữa = nói xong
        if (!A.hasMic || A.micBlocked) { fb.innerHTML = `<p class="bad">${A.micHelp(A.micBlocked ? 'blocked' : 'unsupported')}</p><p class="small">Tạm thời tự chấm: nghe mẫu, đọc to 3 lần rồi bấm.</p><div class="row center"><button class="btn" id="self-ok">Tôi đã đọc rõ ✓</button><button class="btn ghost" id="self-no">Chưa đọc được ✗</button></div>`; fb.querySelector('#self-ok').onclick = () => { best = 70; done(); }; fb.querySelector('#self-no').onclick = () => { best = 30; done(); }; return; }
        box.querySelector('#sp-mic').textContent = '👂 Đang nghe… nói xong chạm để chấm'; heard.textContent = '';
        const r = await A.listen(t => heard.textContent = t);
        if (c.dead || finished) return;
        box.querySelector('#sp-mic').textContent = '🎤 Đọc lại';
        if (r.error === 'blocked') { A.micBlocked = true; return mic(); }
        if (r.error) { fb.innerHTML = `<p class="bad">${A.micHelp(r.error)}</p>`; return; }
        tries++;
        const alts = [r.text, ...(r.alts || [])].map(t => A.compare(s.zh, t));
        const cmp = alts.sort((a, b) => b.score - a.score)[0];
        best = Math.max(best, cmp.score);
        box.querySelector('#sp-han').innerHTML = cmp.html; heard.textContent = 'Máy nghe được: ' + r.text;
        const ok = cmp.score >= 80; A.beep(ok);
        fb.innerHTML = ok ? `<b class="good">✅ ${cmp.score}/100. Tốt!</b>` : `<b class="bad">${cmp.score}/100.</b> Chữ đỏ là chữ máy không nghe ra. ${tries < 3 ? 'Nghe lại mẫu và đọc lại.' : 'Đã 3 lần, chuyển câu sau.'}`;
        if (ok || tries >= 3) { await sleep(ok ? 1200 : 2000); done(); }
        else if (S.talk.auto) { await sleep(900); if (!finished && !c.dead) model(); }
      };
      box.querySelector('#sp-mic').onclick = mic;
      if (!A.hasMic || A.micBlocked) mic();
      model();
    });
  }
  A.speakItem = speakItem;

  async function fallbackWrite(c, ws) {
    c.el.innerHTML = `<p class="bad">Không tải được bộ viết chữ (cần Internet). Chép tay ra giấy: mỗi từ 5 lần, vừa viết vừa đọc.</p>
      <div class="copy-list">${ws.map(w => `<div class="copy-row"><span class="han big-word">${esc(w.h)}</span><span class="py">${esc(w.p)}</span><span>${esc(short(w.m))}</span>${sayBtn(w.h)}</div>`).join('')}</div>
      <div class="row end"><button class="btn" id="wdone">Tôi đã chép xong ✓</button></div>`;
    await new Promise(r => { c.el.querySelector('#wdone').onclick = r; });
    ws.forEach(() => score(true));
  }

  /* ---------- Kết thúc buổi & đánh giá ---------- */
  const pct = k => { const r = ses.sc[k]; return r && r[1] ? Math.round(100 * r[0] / r[1]) : null; };
  function teacher(rep) {
    const o = rep.overall, lines = [];
    if (o >= 90) lines.push('Được. Hôm nay học nghiêm túc. Nhưng đừng tự mãn — giữ đúng nhịp này mỗi ngày mới thành tài.');
    else if (o >= 75) lines.push('Tạm được, nhưng CHƯA ĐỦ. Học cho có thì nhớ được mấy hôm? Cẩn thận hơn nữa.');
    else if (o >= 60) lines.push('Kém. Học kiểu này thì bao giờ mới nói được tiếng Trung? Tập trung vào, đừng vừa học vừa lướt điện thoại!');
    else lines.push('Không chấp nhận được! Làm bài như thế này là lười suy nghĩ. Ngày mai HỌC LẠI ĐÚNG BÀI NÀY, không có chuyện qua bài mới.');
    const m = rep.parts;
    if (m.sound != null && m.sound < 70) lines.push(`Phát âm/thanh điệu chỉ ${m.sound}%. Tai chưa phân biệt được thanh thì nói ra người ta không hiểu. Mở mục Phát âm, luyện thêm 10 phút.`);
    if (m.review != null && m.review < 75) lines.push(`Ôn từ cũ ${m.review}%: học trước quên sau. Từ đã học mà không nhớ thì coi như chưa học.`);
    if (m.new != null && m.new < 75) lines.push(`Từ mới ${m.new}%: nhìn thẻ quá nhanh. Đọc to từng từ, đọc câu ví dụ, rồi mới bấm tiếp.`);
    if (m.write != null && m.write < 70) lines.push(`Chép chữ ${m.write}%: sai thứ tự nét nhiều. Chữ Hán không phải vẽ tranh — viết đúng nét thì mới nhớ mặt chữ.`);
    if (m.grammar != null && m.grammar < 70) lines.push(`Ngữ pháp ${m.grammar}%: chưa nắm trật tự câu. Đọc lại công thức, đọc to câu mẫu 3 lần.`);
    if (m.speak != null && m.speak < 70) lines.push(`Luyện nói ${m.speak}/100: nói lí nhí, sai thanh. Mở miệng to ra, nghe mẫu rồi bắt chước y hệt.`);
    if (rep.skip.length) lines.push(`Tự ý bỏ qua: ${rep.skip.map(k => STEPS.find(s => s.key === k).name).join(', ')}. Bỏ phần nào là hổng phần đó.`);
    if (rep.minutes < 45) lines.push(`Chỉ học thật ${rep.minutes} phút. Quy định là 50 phút — không hơn, không bớt.`);
    if (o >= 75 && !rep.skip.length) lines.push('Việc tiếp theo: mai đúng giờ học tiếp. Đừng để đứt chuỗi.');
    return lines;
  }
  /* Gửi tiến độ cho mail nhắc học (Google Apps Script của chính người dùng). Không có link thì bỏ qua. */
  let lastSync = 0;
  A.syncMail = function (force) {
    if (!S.mailHook || (!force && Date.now() - lastSync < 5 * 60e3)) return;
    lastSync = Date.now();
    const L = S.level, days = A.plan(L), d = Math.min(S.days[L] || 1, days.length), ws = days[d - 1] || [];
    const W = id => { const w = D.byId[id]; return w ? [w.h, w.p, short(w.m)] : null; };
    const last = S.history.at(-1);
    const week = [...Array(7)].map((_, i) => { const x = new Date(); x.setDate(x.getDate() - 6 + i); const k = A.dateKey(x); const r = S.history.filter(h => h.date === k); return [k, r.length ? Math.max(...r.map(h => h.overall)) : null]; });
    const data = {
      v: 1, at: Date.now(), level: L, day: d, days: days.length, theme: A.dayTheme(ws), streak: A.streakAlive(), streakLast: S.streak.last,
      learned: A.learned().length, due: A.due().length, hard: S.hard.length,
      next: ws.map(w => [w.h, w.p, short(w.m)]),
      last: last && { date: last.date, score: last.overall, passed: last.passed, minutes: last.minutes, day: last.day, note: (last.notes || [])[0] || '', miss: (last.miss || []).slice(0, 8).map(W).filter(Boolean) },
      week, talkDue: (S.talkReview || []).filter(x => x.due <= Date.now()).length,
    };
    fetch(S.mailHook, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(data) }).catch(() => { });
  };
  function finish() {
    if (ctx) ctx.dead = true;
    clearInterval(timer); A.session.running = false;
    const parts = {}; STEPS.forEach(s => parts[s.key] = pct(s.key));
    const vals = Object.values(parts).filter(v => v != null);
    const overall = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) - ses.skip.length * 10 : 0;
    const rep = { date: ses.date, level: ses.level, day: ses.day, minutes: Math.round(ses.spent / 60), parts, overall: Math.max(0, overall), skip: ses.skip, miss: ses.miss };
    rep.passed = rep.overall >= 60;
    rep.notes = teacher(rep);
    S.history.push(rep); if (S.history.length > 400) S.history.shift();
    if (rep.passed) S.days[ses.level] = Math.min((S.days[ses.level] || 1) + 1, A.plan(ses.level).length + 1);
    if (rep.minutes >= 40) A.markStreak();
    S.active = null; ses = null; save();
    $('#streak').textContent = A.streakAlive();
    showReport(rep, true);
    A.syncMail(true);
  }
  function showReport(rep, fresh) {
    const view = $('#view');
    const bar = (label, v) => v == null ? '' : `<div class="rbar"><span>${label}</span><div><i style="width:${v}%" class="${v >= 80 ? 'g' : v >= 60 ? 'y' : 'r'}"></i></div><b>${v}%</b></div>`;
    const grade = rep.overall >= 90 ? 'A' : rep.overall >= 75 ? 'B' : rep.overall >= 60 ? 'C' : 'D';
    view.innerHTML = `<div class="report card pad">
      <div class="rep-head"><div class="grade g-${grade}">${grade}</div><div><h2>Đánh giá buổi học · Ngày ${rep.day} · HSK ${rep.level}</h2><p class="muted">${rep.date} · ${rep.minutes} phút · Điểm chung ${rep.overall}/100 · 🔥 chuỗi ${A.streakAlive()} ngày</p></div></div>
      <div class="teacher"><div class="t-ava">👨‍🏫</div><div>${rep.notes.map(l => `<p>${esc(l)}</p>`).join('')}</div></div>
      ${STEPS.map(s => bar(s.icon + ' ' + s.name, rep.parts[s.key])).join('')}
      ${rep.miss.length ? `<h3>Từ phải học lại</h3><div class="chips">${rep.miss.map(id => D.byId[id]).filter(Boolean).map(w => `<button class="chip" data-say="${esc(w.h)}"><span class="han">${esc(w.h)}</span> ${esc(short(w.m))}</button>`).join('')}</div><p class="muted small">Các từ này đã vào danh sách “Từ khó” và sẽ quay lại ở phần ôn tập.</p>` : ''}
      <p class="${rep.passed ? 'good' : 'bad'}"><b>${rep.passed ? `✅ Qua bài. Buổi sau học ngày ${rep.day + 1}.` : '❌ Chưa qua bài (dưới 60 điểm). Buổi sau học lại ngày ' + rep.day + '.'}</b></p>
      <div class="row"><a class="btn" href="#today" id="rep-home">Về trang Hôm nay</a></div></div>`;
    if (fresh) { A.beep(rep.passed); $('#rep-home').onclick = e => { e.preventDefault(); A.go('today'); }; }
  }
  A.showReport = showReport;

  /* ---------- Trang Hôm nay ---------- */
  A.pages.today = {
    title: 'Hôm nay',
    render(view) {
      if (S.active && S.active.date !== A.dateKey()) {
        // Buổi dở dang từ hôm trước: bỏ, nhưng giữ những từ đã học.
        S.active = null; save();
      }
      if (S.active) { ses = S.active; return home(view, true); }
      home(view, false);
    },
  };
  function home(view, resumable) {
    A.syncMail();
    const L = S.level, days = A.plan(L), d = Math.min(S.days[L] || 1, days.length), finished = (S.days[L] || 1) > days.length;
    const ws = days[d - 1] || [];
    const todayReps = S.history.filter(h => h.date === A.dateKey());
    const lvlIds = new Set((D.byLevel[L] || []).map(w => w.id));
    const lvlLearned = A.learned().filter(id => lvlIds.has(id)).length;
    const streak = A.streakAlive();
    const last14 = [...Array(14)].map((_, i) => { const x = new Date(); x.setDate(x.getDate() - 13 + i); const k = A.dateKey(x); const r = S.history.filter(h => h.date === k); return { k, n: r.length, ok: r.some(h => h.passed) }; });
    const lastRep = S.history.at(-1);
    const dueN = A.due().length;
    view.innerHTML = `<div class="home">
      <section class="hero card">
        <div class="hero-main">
          <p class="eyebrow">HSK ${L} · NGÀY ${d}/${days.length}${ws.length ? ' · ' + esc(A.dayTheme(ws)) : ''}</p>
          <h2>${finished ? `🎓 Bạn đã đi hết lộ trình HSK ${L}!` : todayReps.some(h => h.passed) ? '✅ Hôm nay đã học xong. Giữ vững!' : todayReps.length ? '❌ Hôm nay chưa qua bài. Học lại ngay cho chắc.' : resumable ? 'Buổi học đang dở — học tiếp ngay.' : 'Buổi học hôm nay: 50 phút, 6 phần.'}</h2>
          <div class="today-words">${ws.map(w => `<button class="chip han" data-say="${esc(w.h)}" title="${esc(short(w.m))}">${esc(w.h)}</button>`).join('')}</div>
          <div class="row">${finished ? `<button class="btn big" id="next-level">Lên HSK ${L + 1} ▶</button>` : resumable
            ? `<button class="btn big" id="start">▶ Học tiếp (còn ${fmt(totalLeftOf(S.active))})</button><button class="link" id="restart">Bắt đầu lại từ đầu</button>`
            : `<button class="btn big" id="start">${todayReps.some(h => h.passed) ? '▶ Học thêm một buổi' : todayReps.length ? '▶ Học lại ngày ' + d : '▶ Bắt đầu học 50 phút'}</button>`}</div>
          <p class="muted small">Phát âm 5′ → Ôn từ cũ 8′ → Từ mới 12′ → Chép chữ 8′ → Ngữ pháp 7′ → Luyện nói 10′ → Giáo viên chấm.</p>
        </div>
        <div class="hero-side">
          <div class="streak-big"><span>🔥</span><b>${streak}</b><small>ngày liên tiếp</small></div>
          <div class="dots">${last14.map(x => `<i class="${x.ok ? 'ok' : x.n ? 'half' : ''}" title="${x.k}"></i>`).join('')}</div>
          <p class="small muted">${streak ? 'Học xong buổi hôm nay để giữ chuỗi.' : 'Chuỗi đang là 0. Bắt đầu lại ngay hôm nay.'}</p>
        </div>
      </section>
      <section class="stats">
        <div class="card stat"><b>${lvlLearned}/${lvlIds.size}</b><span>từ HSK ${L} đã học</span><div class="mini"><i style="width:${100 * lvlLearned / Math.max(1, lvlIds.size)}%"></i></div></div>
        <div class="card stat"><b>${dueN}</b><span>từ đến hạn ôn</span></div>
        <div class="card stat"><b>${S.hard.length}</b><span>từ khó</span></div>
        <div class="card stat"><b>${S.history.length}</b><span>buổi đã học</span></div>
      </section>
      ${lastRep ? `<section class="card pad"><h3>Lời giáo viên buổi gần nhất (${lastRep.date}, ${lastRep.overall}/100)</h3><div class="teacher"><div class="t-ava">👨‍🏫</div><div>${lastRep.notes.slice(0, 3).map(l => `<p>${esc(l)}</p>`).join('')}</div></div><button class="link" id="see-rep">Xem đầy đủ</button> · <button class="link" id="see-hist">Lịch sử các buổi</button></section>` : `<section class="card pad"><h3>Cách học hiệu quả nhất</h3><ul class="tips"><li>Học đúng 50 phút mỗi ngày, cùng một khung giờ. Đều quan trọng hơn nhiều.</li><li>Luôn đọc to: từ, câu ví dụ, câu mẫu. Không đọc to = không nhớ.</li><li>Dưới 60 điểm phải học lại ngày đó. Không qua bài thì không lên bài mới.</li><li>Dùng Chrome hoặc Edge để có micro và giọng đọc tốt nhất.</li></ul></section>`}
    </div>`;
    const go = () => { if (!resumable) { S.active = newSession(); save(); } ses = S.active; renderSession(view); };
    $('#start')?.addEventListener('click', go);
    $('#restart')?.addEventListener('click', () => { if (confirm('Bỏ buổi đang dở và bắt đầu lại từ đầu?')) { S.active = null; save(); resumable = false; go(); } });
    $('#next-level')?.addEventListener('click', () => { S.level = Math.min(5, L + 1); save(); A.go('today'); });
    $('#see-rep')?.addEventListener('click', () => showReport(lastRep));
    $('#see-hist')?.addEventListener('click', history);
  }
  const totalLeftOf = a => a.left.reduce((x, y) => x + y, 0);
  function history() {
    const rows = [...S.history].reverse().slice(0, 60);
    const box = A.modal(`<h2>Lịch sử học</h2><table class="hist"><tr><th>Ngày</th><th>Bài</th><th>Phút</th><th>Điểm</th><th></th></tr>${rows.map((r, i) => `<tr><td>${r.date}</td><td>HSK ${r.level} · ngày ${r.day}</td><td>${r.minutes}</td><td><b class="${r.overall >= 75 ? 'good' : r.overall >= 60 ? '' : 'bad'}">${r.overall}</b></td><td><button class="link" data-i="${S.history.length - 1 - i}">Xem</button></td></tr>`).join('')}</table>`);
    box.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { A.closeModal(); showReport(S.history[+b.dataset.i]); });
  }
})();
