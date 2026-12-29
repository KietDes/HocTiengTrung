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
  A.practiceChar = async (box, ch, { size = 260, onStage, recall = false } = {}) => {
    const HW = await A.loadHW();
    box.innerHTML = `<div class="hw-wrap"><svg class="hw-grid" viewBox="0 0 100 100"><path d="M0 0L100 100M100 0L0 100M50 0V100M0 50H100" /></svg><div class="hw"></div></div>`;
    const el = box.querySelector('.hw');
    const color = getComputedStyle(document.body).getPropertyValue('--ink').trim() || '#111';
    /* Mỗi chữ tải nét riêng từ mạng. Tải hỏng thì Hanzi Writer im lặng, bài treo ở khung trống → báo về để bỏ qua không trừ điểm. */
    let bad; const failed = new Promise(r => bad = () => r({ noData: true })), NO = { noData: true, ok: false, mistakes: 0 };
    const w = HW.create(el, ch, { width: size, height: size, padding: 10, strokeColor: color, radicalColor: '#0a6cf0', outlineColor: '#c9d6ea', drawingColor: '#e0383e', showCharacter: false, showOutline: true, strokeAnimationSpeed: 1.2, delayBetweenStrokes: 120, drawingWidth: 22, onLoadCharDataError: bad });
    const quiz = n => Promise.race([failed, new Promise(r => w.quiz({ showHintAfterMisses: n, onComplete: d => r(d) }))]);
    const stage = s => onStage?.(s, w);
    // recall: tự viết từ trí nhớ trước (có gợi ý sau 3 lần sai nét). Viết ra được → xong; không ra → học lại đủ 3 bước.
    if (recall) {
      stage('memory'); w.hideOutline(); w.hideCharacter();
      const r1 = await quiz(3); if (r1.noData) return NO;
      w.showOutline();
      if ((r1.totalMistakes || 0) <= 2) return { mistakes: r1.totalMistakes || 0, ok: true, writer: w, recalled: true };
      w.hideCharacter();
    }
    stage('watch'); if ((await Promise.race([failed, w.animateCharacter().catch(() => { })]))?.noData) return NO;
    let total = 0;
    stage('trace');
    if ((await quiz(2)).noData) return NO;
    stage('memory'); w.hideOutline(); w.hideCharacter();
    const res = await quiz(3); if (res.noData) return NO;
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
    /* say: đọc đáp án ngay lúc trả lời (không đọc lúc câu sau đã hiện). info: chữ Hán + pinyin + nghĩa hiện ra sau khi trả lời để nhớ từ. */
    const info = `<b class="han">${esc(w.h)}</b><span class="py">${esc(w.p)}</span><span>${esc(short(w.m))}</span>`;
    if (mode === 'h2m') return { info, say: A.tts(w), prompt: `<div class="q-han">${esc(w.h)}</div><p class="muted">Nghĩa của từ này là gì?</p>`, choices: all.map(x => ({ label: esc(short(x.m)), ok: x === w })) };
    if (mode === 'm2h') return { info, say: A.tts(w), prompt: `<div class="q-mean">${esc(short(w.m))}</div><p class="muted">Chọn chữ Hán đúng</p>`, choices: hanChoices, big: true };
    if (mode === 'a2h') return { info, say: A.tts(w), prompt: `${sayBtn(A.tts(w), '🔊 Nghe lại')}<p class="muted">Nghe và chọn chữ đúng</p>`, choices: hanChoices, big: true, audio: A.tts(w) };
    return { info, say: A.tts(w), prompt: `<div class="q-han">${esc(w.h)}</div><p class="muted">Pinyin đúng là gì? (chú ý thanh điệu)</p>`, choices: A.toneVariants(w.p).map(p => ({ label: esc(p), ok: p === w.p })) };
  }
  A.wordQ = (w, m) => wordQ(w, m); A.askQ = (b, q) => ask(b, q);
  const ask = (box, q) => new Promise(res => A.mcq(box, { ...q, onDone: res }));
  /** Dòng nhắc trên thẻ từ: chữ này còn cách đọc khác (地 de ≠ 地 dì). */
  const otherRead = w => { const o = A.otherReadings(w); return o.length ? `<div class="small wc-alt">⚠️ Ở nghĩa này đọc là <b class="py">${esc(w.p)}</b>. Cùng chữ còn đọc: ${o.map(x => `<b class="py">${esc(x.p)}</b> = ${esc(short(x.m))}`).join(' · ')}.</div>` : ''; };
  A.otherReadHtml = otherRead;

  /* ---------- Giải thích "vì sao" ngay sau mỗi câu (không cần AI) ----------
     Tách câu thành từng từ kèm pinyin + nghĩa, chỉ ra mẫu ngữ pháp có trong câu. Muốn hỏi sâu hơn: nút «Hỏi cô» mở sẵn câu đó. */
  let byH = null;
  const wordOf = (h, p) => { if (!byH) { byH = new Map(); for (const w of D.words) { const a = byH.get(w.h); a ? a.push(w) : byH.set(w.h, [w]); } } const L = byH.get(h); return !L ? null : (p && L.find(w => A.plain(w.p) === A.plain(p) && w.p.toLowerCase() === p.toLowerCase())) || (p && L.find(w => A.plain(w.p) === A.plain(p))) || L[0]; };
  const PUNC = /[，。！？、；：,.!?]/g;
  function breakdown(zh, py) {
    const toks = A.segment(zh).map(t => t.replace(PUNC, '')).filter(t => /[\u4e00-\u9fff]/.test(t));
    const sy = py ? A.sylls(py) : [], aligned = sy.length === [...A.hanOnly(zh)].length; let k = 0;
    const chips = toks.map(t => {
      const n = [...A.hanOnly(t)].length, p = aligned ? sy.slice(k, k + n).map(x => x.t).join('') : ''; k += n;
      const w = wordOf(t, p);
      return `<button class="bd" data-say="${esc(w ? A.tts(w) : t)}"><b class="han">${esc(t)}</b><i class="py">${esc(p || w?.p || '')}</i><span>${esc(w ? String(w.m).split(' · ').slice(0, 2).join(' · ') : '')}</span></button>`;
    }).join('');
    const gs = (A.grammarIn?.(zh) || []).map(g => `<div class="bd-g">🧩 <b class="han">${esc(g.p)}</b> · <span class="formula-in">${esc(g.f)}</span><br><span class="small">${esc(g.m)}</span></div>`).join('');
    return `<div class="bd-row">${chips}</div>${gs}`;
  }
  const hearBtn = zh => `<button class="btn ghost sm hear" data-say="${esc(zh)}">🔊 Nghe câu</button>`;
  /* Trước khi trả lời: nghe câu nhưng chừa chỗ trống (đọc ngắt ở đó) để không lộ đáp án. */
  const gapBtn = s => `<button class="btn ghost sm hear" data-say="${esc(String(s).replace('___', '，').replace(/，+/g, '，').replace(/^，/, ''))}" data-rate="0.7">🔊 Nghe câu (chừa chỗ trống)</button>`;
  const askBtn = zh => `<button class="link why-ask" data-askco="${esc(zh)}">💬 Chưa rõ? Hỏi cô về câu này</button>`;
  document.addEventListener('click', e => { const b = e.target.closest('[data-askco]'); if (b) { e.preventDefault(); A.feedback?.ask?.(b.dataset.askco); } });
  /** Lời giải thích cho một câu bài tập ngữ pháp có sẵn đáp án (g.q). */
  const gramWhy = (g, [s, opts, ans, vi, why]) => (ok, i) => {
    const full = s.replace('___', opts[ans]);
    return `<p><b class="${ok ? 'good' : 'bad'}">${ok ? '✅ Đúng.' : `❌ Bạn chọn «${esc(opts[i])}». Đáp án đúng: «${esc(opts[ans])}».`}</b></p>
      <div class="why-s">${hearBtn(full)}<span class="han">${esc(s).replace('___', `<mark>${esc(opts[ans])}</mark>`)}</span><span class="muted small">${esc(vi)}</span></div>
      <p class="why-t">💡 <b>Vì sao:</b> ${esc(why || g.m)}</p>${askBtn(full)}`;
  };
  A.explain = { breakdown, gramWhy };

  /* ---------- Cấu trúc buổi học ----------
     Thứ tự phần cố định mỗi ngày (thói quen ổn định), DẠNG BÀI đổi theo "lộ trình" của ngày: hai ngày liền nhau không giống nhau.
     Nguyên tắc (xem docs/research/LEARNING-SCIENCE.md):
     - Nhớ lại từ cũ TRƯỚC khi học mới (retrieval practice). Sai thì gặp lại sau 3 câu, rồi sau ~9 câu.
     - Giữ độ đúng quanh 85%: 12 câu gần nhất đúng > 92% → dạng khó hơn; < 75% → dạng dễ hơn.
     - Xen kẽ từ và ngữ pháp đến hạn. Kết thúc bằng bài Chốt bài (luôn kết thúc bằng câu đúng).
     - Qua bài khi ≥ 70 điểm. Chưa qua → buổi sau học lại ngày đó với lộ trình "Củng cố": phần yếu thêm giờ, phần đã vững bớt giờ. */
  const STEPS = [
    { key: 'review', name: 'Ôn từ cũ', icon: '🔁', min: 7, why: 'Nhớ lại từ đã học đúng lúc sắp quên — cách nhớ lâu nhất. Có xen câu ngữ pháp cũ đến hạn.' },
    { key: 'sound', name: 'Phát âm', icon: '🔊', min: 4, why: 'Khởi động tai và miệng: thanh mẫu, vận mẫu, thanh điệu.' },
    { key: 'new', name: 'Từ mới', icon: '🆕', min: 11, why: 'Học từ mới của ngày: nghe, nhìn, hiểu, rồi kiểm tra ngay theo nhóm 5 từ.' },
    { key: 'fun', name: 'Đổi món', icon: '🎬', min: 0, why: 'Học qua phim, truyện cười hoặc trò chơi: vui thì mới học được lâu.' },
    { key: 'grammar', name: 'Ngữ pháp', icon: '🧩', min: 6, why: 'Một mẫu câu mỗi ngày, luyện bằng điền từ và xếp câu.' },
    { key: 'write', name: 'Chép chữ', icon: '✍️', min: 6, why: 'Viết đúng thứ tự nét; nhớ mặt chữ bằng tay.' },
    { key: 'shadow', name: 'Nói theo', icon: '🎧', min: 7, why: 'Nghe một câu, nói theo ngay, nghe lại giọng mình cạnh giọng mẫu.' },
    { key: 'use', name: 'Nói ra được', icon: '💬', min: 6, why: 'Chỉ nhìn tiếng Việt, tự bật ra tiếng Trung. Đây là chỗ biến từ đã học thành từ nói được.' },
    { key: 'exit', name: 'Chốt bài', icon: '🎯', min: 3, why: 'Kiểm tra nhanh từ mới hôm nay: kết quả thật bạn mang về sau buổi học.' },
  ];
  const PASS = 70;
  const ROUTES = [
    { key: 'ear', name: 'Tai thính', icon: '👂', tip: 'Ưu tiên NGHE: nghe rồi chọn chữ, nghe rồi tự viết, nghe rồi xếp câu.', review: ['a2h', 'h2p', 'a2h', 'h2m'], quiz: ['a2h', 'a2h', 'm2h'], grammar: 'listen', write: 'dictation', speed: 0.8 },
    { key: 'meaning', name: 'Hiểu sâu', icon: '💡', tip: 'Ưu tiên NGHĨA: nhìn chữ đoán nghĩa, nhìn nghĩa tự viết chữ, điền từ vào câu.', review: ['h2m', 'm2h', 'h2m', 'a2h'], quiz: ['h2m', 'm2h', 'a2h'], grammar: 'cloze', write: 'meaning', speed: 0.85 },
    { key: 'tone', name: 'Thanh điệu', icon: '🎵', tip: 'Ưu tiên THANH ĐIỆU: chọn pinyin đúng dấu, shadowing chậm và kỹ.', review: ['h2p', 'a2h', 'h2p', 'm2h'], quiz: ['a2h', 'h2p', 'm2h'], grammar: 'order', write: 'trace', speed: 0.75 },
    { key: 'mix', name: 'Tổng hợp', icon: '🧭', tip: 'XEN KẼ mọi dạng bài, giống đề thi thật.', review: ['m2h', 'a2h', 'h2m', 'h2p'], quiz: ['m2h', 'a2h', 'h2m'], grammar: 'cloze', write: 'dictation', speed: 0.85 },
  ];
  const RETRY = { key: 'retry', name: 'Củng cố', icon: '🛠️', tip: 'Học lại ngày này: phần còn yếu được thêm giờ, phần đã vững rút ngắn.', review: ['h2m', 'a2h', 'm2h', 'h2p'], quiz: ['h2m', 'm2h', 'a2h'], grammar: 'order', write: 'trace', speed: 0.75 };
  const routeOf = x => x?.route === 'retry' ? RETRY : ROUTES.find(r => r.key === x?.route) || ROUTES[A.dayNum() % ROUTES.length];
  const lastTry = (L, d) => [...S.history].reverse().find(h => h.level === L && h.day === d && !h.own); /* "Bài của tôi" không tính vào lộ trình ngày */
  A.ROUTES = ROUTES; A.STEPS = STEPS; A.PASS = PASS;

  let ses = null;           // buổi đang chạy (S.active)
  let ctx = null;           // ngữ cảnh của phần đang chạy
  let timer = null;

  const todayGrammar = (lv = ses?.level ?? S.level, day = ses?.day ?? 1) => { if (ses?.own) return null; const gl = D.grammar.filter(g => g.hsk === lv); return gl.length ? gl[(day - 1) % gl.length] : null; };
  const dueGrammar = () => { const t = A.dayNum(), g0 = todayGrammar(); return Object.entries(S.gram || {}).filter(([, c]) => (c.due ?? t) <= t).map(([p]) => D.grammar.find(g => g.p === p)).filter(g => g && g !== g0 && g.q?.length); };
  function rateGram(g, grade) { if (!g) return; const c = (S.gram ||= {})[g.p] ||= {}; A.fsrs(c, grade); S.grammar[g.p] = grade >= 3 || !!S.grammar[g.p]; save(); }

  /** own = {title, ids, sents}: buổi học từ tài liệu của người học ("Bài của tôi"). Cùng 7 phần, không đổi ngày của lộ trình hệ thống. */
  function newSession(own) {
    const L = S.level, days = A.plan(L), d = Math.min(S.days[L] || 1, days.length);
    const ids = own ? own.ids : days[d - 1].map(w => w.id);
    const prev = own ? null : lastTry(L, d), retry = !!prev && !prev.passed;
    const route = retry ? RETRY : ROUTES[A.dayNum() % ROUTES.length];
    const ix = k => STEPS.findIndex(s => s.key === k);
    /* Kiểu bài theo ngày (A.fun.KINDS). Học lại ngày chưa qua, hoặc bài của tôi: dùng Bài nền vì cần đủ mọi phần. */
    const kind = own || (retry && S.kindPick?.date !== A.dateKey()) ? 'classic' : A.fun.kindOf(), left = A.fun.base(kind, STEPS.map(s => s.key));
    const pyIx = S.history.filter(h => !h.own && h.parts?.sound != null).length; /* bài phát âm đi theo số lần đã học phần này, vì có ngày không học phát âm */
    const hasOld = A.learned().some(id => !ids.includes(id)) || dueGrammar().length;
    if (!hasOld) { const r = left[ix('review')]; left[ix('new')] += r / 2; left[ix('use')] += r / 2; left[ix('review')] = 0; }
    if (retry) {
      let pool = 0;
      STEPS.forEach((s, i) => { const v = prev.parts?.[s.key]; if (v != null && v >= 85 && s.key !== 'exit' && left[i]) { const cut = Math.round(left[i] * 0.4); left[i] -= cut; pool += cut; } });
      const weak = STEPS.map((s, i) => i).filter(i => left[i] && STEPS[i].key !== 'exit' && (prev.parts?.[STEPS[i].key] ?? 100) < PASS);
      if (weak.length) weak.forEach(i => left[i] += Math.round(pool / weak.length)); else left[ix('new')] += pool;
    }
    return { v: 3, kind, py: pyIx, date: A.dateKey(), level: L, day: d, ids, ...(own ? { own: { title: own.title, sents: own.sents || [] } } : {}), route: route.key, retry, step: Math.max(0, left.findIndex(v => v > 0)), left: left.map(Math.round), base: left.map(Math.round), spent: 0, sc: {}, miss: [], skip: [], acc: [], said: 0, exit: null, started: Date.now() };
  }
  const words = () => ses.ids.map(id => D.byId[id]).filter(Boolean);
  const totalLeft = () => ses.left.reduce((a, b) => a + b, 0);
  function score(ok) { const k = STEPS[ses.step].key; const r = ses.sc[k] ||= [0, 0]; r[1]++; if (ok) r[0]++; (ses.acc ||= []).push(!!ok); if (ses.acc.length > 24) ses.acc.shift(); save(); }
  function scoreVal(v) { const k = STEPS[ses.step].key; const r = ses.sc[k] ||= [0, 0]; r[0] += v / 100; r[1]++; save(); }
  function miss(id) { if (id && !ses.miss.includes(id)) ses.miss.push(id); }
  /** Độ khó thích ứng: giữ độ đúng quanh 85% (12 câu gần nhất). */
  function adapt(mode) {
    const a = (ses.acc || []).slice(-12); if (a.length < 6) return mode;
    const r = a.filter(Boolean).length / a.length;
    return r > 0.92 ? pick(['a2h', 'h2p', 'm2h']) : r < 0.75 ? 'h2m' : mode;
  }

  function startTimer() {
    clearInterval(timer);
    timer = setInterval(() => {
      if (!ses || !A.session.running || document.hidden || $('.paused')) return;
      if (ses.left[ses.step] > 0) { ses.left[ses.step]--; ses.spent++; if (ses.spent % 5 === 0) save(); } /* hết giờ rồi thì không lưu mỗi giây nữa */
      if (ses.left[ses.step] <= 0 && ctx && !ctx.timeUp) { ctx.timeUp = true; $('#step-clock')?.classList.add('over'); if (STEPS[ses.step].key !== 'exit') A.toast('⏰ Hết giờ phần này. Làm nốt câu đang làm rồi sang phần sau.'); }
      drawClock();
    }, 1000);
  }
  function drawClock() {
    const sc = $('#step-clock'), tc = $('#total-clock'); if (!sc) return;
    sc.textContent = fmt(ses.left[ses.step]); tc.textContent = fmt(totalLeft());
    const bar = $('#ses-bar'); if (bar) bar.style.width = Math.min(100, 100 * ses.spent / 3000) + '%';
  }

  A.session = {
    running: false,
    /* Rời buổi học (sang trang khác): DỪNG HẲN phần đang chạy, nếu không máy vẫn đọc tiếp ở trang mới. Khi "Học tiếp" phần đó được dựng lại. */
    pause() { if (this.running) { this.running = false; if (ctx) ctx.dead = true; clearInterval(timer); save(); } },
    /** Đang ở giữa một buổi (kể cả màn hình nghỉ giữa hai phần, màn hình báo cáo): đồng bộ / cập nhật không được vẽ lại trang. */
    get busy() { return this.running || !!document.querySelector('#view .transition, #view .report, #view .ses'); },
    where() { return ses ? `${ses.own ? 'Bài của tôi «' + ses.own.title + '»' : `Buổi học HSK ${ses.level} ngày ${ses.day}`} (${routeOf(ses).name}) › ${STEPS[ses.step].name}` : ''; },
    /** Bắt đầu buổi học từ tài liệu của người học. */
    startOwn(own) { S.active = newSession(own); save(); ses = S.active; A.closeModal(); renderSession($('#view')); },
  };

  /* ---------- Màn hình buổi học ---------- */
  const stepTitle = i => { const s = STEPS[i], k = A.fun.KINDS[ses.kind]; return s.key === 'fun' && k ? `${k.icon} ${k.name}` : `${s.icon} ${s.name}`; };
  function renderSession(view) {
    A.session.running = true;
    const route = routeOf(ses);
    view.innerHTML = `<div class="ses">
      <div class="ses-top">
        <div class="steps">${STEPS.map((s, i) => `<span class="pill ${(ses.base || [])[i] === 0 || ses.skip.includes(s.key) ? 'off' : i < ses.step ? 'done' : i === ses.step ? 'now' : ''}" title="${s.name}">${stepTitle(i).replace(/^(\S+) (.*)$/, '$1<b>$2</b>')}</span>`).join('')}</div>
        <div class="clocks"><span title="Thời gian còn lại của phần này">⏱ <b id="step-clock">0:00</b></span><span class="muted" title="Tổng thời gian còn lại">Cả buổi còn <b id="total-clock">50:00</b></span>
        <button class="btn ghost sm" id="ses-pause">⏸ Tạm dừng</button></div>
        <div class="ses-progress"><i id="ses-bar"></i></div>
      </div>
      <div class="step-head"><h2>${stepTitle(ses.step)}${A.fun.hasGuide(STEPS[ses.step].key) ? ' <button class="link small" id="ses-how">❓ Cách học</button>' : ''}</h2><p class="muted">${STEPS[ses.step].why}</p><p class="small route-tag">${route.icon} Lộ trình <b>${route.name}</b></p></div>
      <div id="step" class="card step-body"></div>
      <div class="ses-foot"><button class="btn ghost sm" id="ses-look">📖 Xem lại bài</button><button class="link" id="ses-skip">Bỏ qua phần này</button><button class="link" id="ses-quit" title="Chọn nhầm bài? Thoát ra, buổi này không tính điểm">✕ Thoát buổi</button></div>
    </div>`;
    { const st = view.querySelector('.steps'), now = st?.querySelector('.now'); if (now) st.scrollLeft = now.offsetLeft - st.offsetLeft - (st.clientWidth - now.offsetWidth) / 2; } // điện thoại: dải bước cuộn ngang, luôn thấy bước đang học
    $('#ses-pause').onclick = pauseOverlay;
    $('#ses-look').onclick = lookBack;
    $('#ses-how')?.addEventListener('click', () => A.fun.guide(STEPS[ses.step].key));
    $('#ses-quit').onclick = quitSession;
    $('#ses-skip').onclick = () => {
      if (ctx?.core) { ses.left[ses.step] = 0; return endStep(); } /* bài chính đã xong: sang phần sau, KHÔNG trừ điểm (phần còn lại chỉ là luyện thêm cho đủ giờ) */
      if (!confirm('Bỏ qua phần này khi CHƯA làm xong bài chính? Mỗi phần bỏ qua bị trừ 10 điểm.')) return;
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
  /** Bài chính của phần đã xong (đủ từ, đủ câu): từ đây chỉ là luyện thêm cho đủ giờ. Nút «Bỏ qua» đổi thành «sang phần sau», không trừ điểm.
      Trước đây học xong 10 từ mà đồng hồ còn 6 phút thì hoặc ngồi làm lặp, hoặc bấm Bỏ qua và mất 10 điểm (điểm 93 thành 63, trượt bài). */
  function coreDone(c) {
    if (c.core) return; c.core = true; if (c !== ctx || c.dead) return;
    const b = $('#ses-skip'); if (!b) return;
    b.textContent = '✅ Đủ bài phần này · sang phần sau ▶'; b.className = 'btn ghost sm core-go'; b.title = 'Bài chính đã xong. Sang phần sau không bị trừ điểm; ở lại thì luyện thêm cho đủ giờ.';
    if (!c.timeUp) A.toast('✅ Xong bài chính của phần này. Luyện thêm cho đủ giờ, hoặc bấm «sang phần sau» ở cuối trang (không trừ điểm).', 3800);
  }
  /** Xem lại nội dung đã học của phần đang làm (không ảnh hưởng điểm). */
  function lookBack() {
    const key = STEPS[ses.step].key;
    if (key === 'sound') {
      const l = PY[ses.py ?? ses.day - 1];
      if (!l) return A.toast('Phần này luyện thanh điệu bằng từ đã học. Bấm 🔊 Nghe lại để nghe từ.');
      return A.modal(`<h3>${l.t}</h3><p class="tip">${l.tip}</p><div class="sound-grid">${l.items.map(([p, h]) => `<button class="sound" data-say="${h}" data-rate="0.7"><b>${p}</b><span class="han">${h}</span></button>`).join('')}</div>`);
    }
    if (key === 'grammar') { const g = todayGrammar(); if (g) return A.modal(grammarCard(g, true)); }
    const list = key === 'review' ? (ctx?.seen || []).map(id => D.byId[id]).filter(Boolean) : words();
    if (!list.length) return A.toast('Chưa có từ nào để xem lại.');
    A.wordModal(list.at(-1), list);
  }
  function pauseOverlay() {
    let shP = false; { const b = $('#sh-pause'); if (b && !/Tiếp tục/.test(b.textContent)) { b.click(); shP = true; } } /* Shadowing: chuyển sang "đang dừng" đúng cách, không để nó tính là đã nghe xong một lượt */
    A.stopSpeak(); A.stopListen();
    const o = document.createElement('div'); o.className = 'paused';
    o.innerHTML = `<div class="card pad center"><h2>⏸ Đang tạm dừng</h2><p>Đồng hồ đã dừng. Nghỉ ngắn thôi rồi quay lại nhé.</p><button class="btn big" id="pz-go">▶ Học tiếp</button><p class="small"><button class="link" id="pz-quit">✕ Chọn nhầm bài? Thoát buổi này (không tính điểm)</button></p></div>`;
    o.querySelector('#pz-go').onclick = () => { o.remove(); if (shP) { const b = $('#sh-pause'); if (b && /Tiếp tục/.test(b.textContent)) b.click(); } }; /* một lần chạm là học tiếp, không phải bấm thêm ▶ trong thẻ Shadowing */
    o.querySelector('#pz-quit').onclick = quitSession;
    document.body.appendChild(o);
  }
  /** Thoát hẳn buổi đang học: không chấm điểm, không ghi lịch sử, không trừ điểm. Từ đã xem vẫn nằm trong kho ôn. */
  function quitSession() {
    if (!confirm('Thoát buổi học này?\n\nBuổi này sẽ KHÔNG tính điểm và không ghi vào lịch sử. Từ đã học vẫn được giữ để ôn.')) return;
    if (ctx) ctx.dead = true;
    clearInterval(timer); A.stopSpeak(); A.stopListen();
    A.session.running = false; S.active = null; ses = null; save();
    document.querySelector('.paused')?.remove();
    A.go('today');
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && A.session.running) save(); });

  function endStep() {
    if (ctx) ctx.dead = true;
    A.stopSpeak(); A.stopListen();
    /* Xem phim / truyện / trò chơi xong sớm: giờ thừa chuyển sang «Nói ra được», buổi học vẫn đủ 50 phút. Bấm bỏ qua thì left đã về 0 nên không chuyển. */
    if (STEPS[ses.step].key === 'fun') ses.left[STEPS.findIndex(s => s.key === 'use')] += Math.max(0, ses.left[ses.step]);
    ses.left[ses.step] = 0;
    let n = ses.step + 1; while (n < STEPS.length && ses.left[n] <= 0) n++;
    if (n >= STEPS.length) return finish();
    ses.step = n; save();
    const s = STEPS[n], view = $('#view');
    A.session.running = false;
    const done = STEPS.slice(0, n).filter((x, i) => ses.base[i] > 0 && !ses.skip.includes(x.key)).length, total = ses.base.filter(Boolean).length;
    const brk = ['new', 'fun', 'write', 'use'].includes(s.key) ? 'Nghỉ 30 giây: đứng dậy, uống ngụm nước, nhìn ra xa.' : 'Xong một phần. Thở một hơi rồi vào phần sau.';
    view.innerHTML = `<div class="card pad center transition"><p class="muted">✅ ${done}/${total} phần · ${brk}</p><h2>Tiếp theo: ${stepTitle(n)} · ${Math.max(1, Math.round(ses.left[n] / 60))} phút</h2><p>${s.why}</p><button class="btn big" id="go-next">Bắt đầu ▶</button></div>`;
    $('#go-next').onclick = () => renderSession(view);
    $('#go-next').focus();
  }

  /* ---------- Bài lẻ dùng chung ---------- */
  /** Một câu điền từ từ câu ví dụ: bỏ trống một cụm (ưu tiên từ hôm nay), chọn từ đúng. */
  function clozeQ(s, prefer = []) {
    const toks = A.segment(s.zh);
    const cands = toks.map((t, i) => [t.replace(/[，。！？、；：,.!?]/g, ''), i]).filter(([t]) => /[\u4e00-\u9fff]/.test(t));
    if (cands.length < 3) return null;
    const pref = new Set(prefer);
    const [ans, idx] = cands.find(([t]) => pref.has(t)) || pick(cands);
    const lv = D.byLevel[S.level] || D.words;
    let pool = [...new Set([...prefer, ...lv.map(w => w.h)])].filter(h => h !== ans && !s.zh.includes(h));
    const same = pool.filter(h => h.length === ans.length);
    pool = shuffle(same.length >= 3 ? same : pool).slice(0, 3);
    const shown = toks.map((t, i) => i === idx ? esc(t).replace(esc(ans), '<u>　　</u>') : esc(t)).join('');
    const opts = shuffle([ans, ...pool]), gl = (h, all) => { const w = wordOf(h); return `<b class="han">${esc(h)}</b>${w ? ` <i class="py">${esc(w.p)}</i> = ${esc(all ? w.m : short(w.m))}` : ''}`; };
    const why = (ok, i) => `<p><b class="${ok ? 'good' : 'bad'}">${ok ? '✅ Đúng.' : `❌ Bạn chọn «${esc(opts[i])}». Đáp án đúng: «${esc(ans)}».`}</b></p>
      <div class="why-s">${hearBtn(s.zh)}<span class="han">${esc(s.zh)}</span><span class="py small">${esc(s.py || '')}</span><span class="muted small">${esc(s.vi)}</span></div>
      <p class="why-t">💡 <b>Vì sao:</b> chỗ trống là ${gl(ans, true)}. Có từ này câu mới ra nghĩa «${esc(s.vi)}». Các từ kia không hợp nghĩa: ${opts.filter(o => o !== ans).map(o => gl(o)).join(' · ')}.</p>
      ${breakdown(s.zh, s.py)}${askBtn(s.zh)}`;
    return { say: s.zh, why, prompt: `<div class="q-sent han">${shown}</div><p class="muted">${esc(s.vi)}</p>${gapBtn(toks.map((t, i) => i === idx ? t.replace(ans, '___') : t).join(''))}<p class="muted small">Chọn từ điền vào chỗ trống</p>`, choices: opts.map(o => ({ label: `<span class="han">${esc(o)}</span>`, ok: o === ans })) };
  }
  /** Một câu ôn ngữ pháp đến hạn (điền vào chỗ trống). */
  function grammarQ(box, g) {
    const q = pick(g.q), [s, opts, ans, vi] = q;
    return ask(box, { say: s.replace('___', opts[ans]), why: gramWhy(g, q), prompt: `<p class="small"><span class="badge">Ôn ngữ pháp</span> <b class="han">${esc(g.p)}</b></p>${peek(g)}<div class="q-sent han">${esc(s).replace('___', '<u>　　</u>')}</div><p class="muted">${esc(vi)}</p>${gapBtn(s)}`, choices: opts.map((o, i) => ({ label: `<span class="han">${esc(o)}</span>`, ok: i === ans })) });
  }
  /* Ngân hàng câu chưa nói được (dùng chung với Trợ lý AI): hôm sau gặp lại trong Shadowing. */
  const DAY = 864e5, day0 = () => new Date(new Date().toDateString()).getTime(), SGAP = [1, 2, 4, 7, 15, 30];
  function rememberSent(s) {
    const L = (S.talkReview ||= []); const old = L.find(x => x.zh === s.zh);
    if (old) { old.box = 0; old.due = day0() + DAY; } else L.push({ zh: s.zh, py: s.py || '', vi: s.vi || '', box: 0, due: day0() + DAY, added: Date.now(), src: 'lesson' });
    if (L.length > 300) L.splice(0, L.length - 300); save();
  }
  function reviewSent(it, best) {
    if (best >= 70) { it.box = Math.min((it.box || 0) + 1, SGAP.length - 1); it.due = day0() + SGAP[it.box] * DAY; }
    else { it.box = 0; it.due = day0() + DAY; }
    save();
  }

  /* ---------- Từng phần ---------- */
  const RUN = {
    async review(c) {
      const route = routeOf(ses);
      const queue = A.due().filter(id => !ses.ids.includes(id)), gq = dueGrammar();
      c.el.innerHTML = `<p class="muted" id="rv-info"></p><div id="q"></div>`;
      const info = c.el.querySelector('#rv-info'), q = c.el.querySelector('#q');
      const graded = new Set(), relearn = new Map(), later = [];
      let n = 0;
      while (!c.dead && !c.timeUp) {
        const others = A.learned().filter(x => !ses.ids.includes(x));
        // Xen một câu ngữ pháp đến hạn sau mỗi 4 câu từ (hoặc khi không còn từ cũ).
        if (gq.length && (n % 5 === 4 || !others.length)) {
          const g = gq.shift(); info.textContent = `Ôn mẫu ngữ pháp cũ đến hạn (${gq.length + 1} mẫu).`;
          const ok = await grammarQ(q, g); if (c.dead) return;
          score(ok); rateGram(g, ok ? 3 : 1); n++; continue;
        }
        /* Từ vừa sai gặp lại ĐÚNG sau 3 câu rồi 9 câu (trước đây hàng chờ ngắn thì bị hỏi lại ngay câu kế, khi đáp án còn trên màn hình). */
        const li = later.findIndex(x => x.at <= n); let again = li >= 0;
        let id = again ? later.splice(li, 1)[0].id : queue.shift(), extra = id == null;
        if (extra) {
          if (!later.length && !gq.length) coreDone(c);
          const free = others.filter(x => !later.some(l => l.id === x));
          if (!free.length) { if (!later.length) break; id = later.shift().id; extra = false; again = true; }
          else { const weak = free.filter(x => S.hard.includes(x) || (S.words[x].box ?? 0) <= 2); id = pick(weak.length && Math.random() < 0.7 ? weak : free); }
        }
        const w = D.byId[id]; if (!w) continue;
        info.textContent = again ? 'Gặp lại từ vừa sai.' : queue.length ? `Còn ${queue.length} từ đến hạn ôn hôm nay.` : extra ? 'Đã ôn hết từ đến hạn. Luyện thêm các từ yếu cho đến hết giờ.' : 'Từ đến hạn ôn cuối cùng của hôm nay.';
        const ok = await ask(q, wordQ(w, adapt(route.review[n++ % route.review.length])));
        if (c.dead) return;
        c.seen = [...new Set([...(c.seen || []), id])]; // chỉ từ đã trả lời xong mới hiện ở "Xem lại bài"
        score(ok);
        if (!graded.has(id)) { graded.add(id); if (!extra || !ok) A.grade(id, ok, { ms: A.lastMs }); }
        // Sai: gặp lại sau 3 câu, rồi sau ~9 câu.
        if (!ok) { miss(id); const k = relearn.get(id) || 0; if (k < 2) { relearn.set(id, k + 1); later.push({ id, at: n + (k ? 9 : 3) }); } }
      }
    },

    async sound(c) {
      const idx = ses.py ?? ses.day - 1, lesson = ses.own ? null : PY[idx];
      if (lesson) {
        c.el.innerHTML = `<h3>${lesson.t}</h3><p class="tip">${lesson.tip}</p><div class="sound-grid">${lesson.items.map(([p, h]) => `<button class="sound" data-say="${h}" data-rate="0.7"><b>${p}</b><span class="han">${h}</span></button>`).join('')}</div>
          <div class="row"><button class="btn ghost" id="play-all">▶ Nghe lần lượt cả bảng</button><button class="btn" id="drill">Đã nghe kỹ, kiểm tra tai ▶</button></div><p class="muted small">Bấm từng ô, nghe và đọc to theo 2 lần.</p>`;
        c.el.querySelector('#play-all').onclick = async () => { for (const [, h] of lesson.items) { if (c.dead || $('.paused')) return; await A.speak(h, 0.7); await sleep(350); } };
        await new Promise(r => { c.el.querySelector('#drill').onclick = r; const t = setInterval(() => { if (c.dead || c.timeUp || !ses || ses.left[ses.step] <= 120) { clearInterval(t); r(); } }, 1000); });
        while (!c.dead && !c.timeUp) {
          const [p, h] = pick(lesson.items);
          const opts = shuffle([[p, h], ...shuffle(lesson.items.filter(x => x[0] !== p)).slice(0, 3)]);
          const ok = await ask(c.el, { prompt: `${sayBtn(h, '🔊 Nghe lại', 0.7)}<p class="muted">Bạn nghe thấy âm nào?</p>`, audio: h, choices: opts.map(([q]) => ({ label: `<b class="py">${q}</b>`, ok: q === p })) });
          if (c.dead) return; score(ok); if ((c.n = (c.n || 0) + 1) >= 8) coreDone(c);
        }
      } else {
        // Sau 13 ngày: luyện thanh điệu bằng từ đã học.
        const pool = A.learned().map(id => D.byId[id]).filter(w => /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(w.p));
        const mine = ses.own ? words().filter(w => /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(w.p)) : [];
        const src = mine.length >= 4 ? mine : pool.length >= 8 ? pool : words();
        c.el.innerHTML = `<p class="tip">Nghe từ và chọn pinyin đúng thanh điệu. Sai thanh là sai nghĩa: mǎi (买, mua) khác mài (卖, bán).</p><div id="q"></div>`;
        const q = c.el.querySelector('#q');
        while (!c.dead && !c.timeUp) {
          const w = pick(src);
          const ok = await ask(q, { prompt: `${sayBtn(A.tts(w), '🔊 Nghe lại')}<p class="muted">Pinyin nào đúng?</p>`, audio: A.tts(w), choices: A.toneVariants(w.p).map(p => ({ label: `<b class="py">${esc(p)}</b>`, ok: p === w.p })) });
          if (c.dead) return; score(ok); if (!ok) miss(w.id); if ((c.n = (c.n || 0) + 1) >= 8) coreDone(c);
        }
      }
    },

    async new(c) {
      const ws = words(), route = routeOf(ses);
      const card = (w, i) => `<div class="wcard">
        <div class="wc-top"><span class="muted">Từ ${i + 1}/${ws.length} · ${esc(w.t)}${w.pos ? ' · ' + esc(w.pos) : ''}</span>${sayBtn(A.tts(w), '🔊')}${sayBtn(A.tts(w), '🐢', 0.55)}</div>
        <div class="wc-han">${esc(w.h)}</div><div class="wc-py">${esc(w.p)}</div>
        <div class="wc-sk" title="Cách viết: thứ tự nét, tự lặp lại"></div>
        <div class="wc-mean">${esc(w.m)}</div>${w.mx ? `<div class="muted small">Nghĩa khác: ${esc(w.mx)}</div>` : ''}${otherRead(w)}
        ${w.cl ? `<div class="small">Lượng từ đi kèm: <b class="han">${esc(w.cl)}</b></div>` : ''}
        ${w.e ? `<div class="wc-ex">${sayBtn(w.e, '🔊')}<div><div class="han">${esc(w.e)}</div><div class="py small">${esc(w.ep)}</div><div class="muted small">${esc(w.ev || ('EN: ' + w.ee))}</div></div></div>` : ''}
      </div>`;
      // Học theo nhóm 5 từ: xem thẻ → kiểm tra ngay nhóm đó (sai thì gặp lại sau 2 câu). Nút ◀ xem lại thẻ trước.
      let shown = 0, qi = 0;
      for (let g = 0; g < ws.length; g += 5) {
        const group = ws.slice(g, g + 5);
        let k = g;
        while (k < g + group.length) {
          const w = ws[k], me = ++shown;
          c.el.innerHTML = card(w, k) + `<div class="row end"><button class="btn ghost" id="pv" ${k ? '' : 'disabled'}>◀ Từ trước</button><span class="muted small grow">Đọc to từ và câu ví dụ 2 lần rồi mới bấm tiếp.</span><button class="btn" id="nx">Tiếp ▶</button></div>`;
          A.strokeShow(c.el.querySelector('.wc-sk'), w.h);
          // Chỉ đọc câu ví dụ nếu vẫn đang ở đúng thẻ này (bấm Tiếp nhanh thì không đọc câu của thẻ cũ).
          (async () => { await sleep(200); if (c.dead || me !== shown) return; await A.speak(A.tts(w)); await sleep(400); if (!c.dead && !$('.paused') && me === shown && w.e) await A.speak(w.e); })(); /* thẻ mới hiện 0,2 giây rồi mới đọc */
          const step = await new Promise(r => { c.el.querySelector('#nx').onclick = () => r(1); c.el.querySelector('#pv').onclick = () => r(-1); });
          if (c.dead) return;
          if (!S.words[w.id]) { S.words[w.id] = { box: 0, due: A.dayNum(), ok: 0, bad: 0 }; save(); }
          k = Math.max(0, k + step);
        }
        shown++; A.stopSpeak();
        const qs = shuffle(group), tried = new Map();
        while (qs.length) {
          const w = qs.shift(), n = tried.get(w.id) || 0; tried.set(w.id, n + 1);
          const ok = await ask(c.el, wordQ(w, n ? 'h2m' : route.quiz[qi++ % route.quiz.length]));
          if (c.dead) return;
          if (!n) { score(ok); A.grade(w.id, ok, { ms: A.lastMs }); }
          if (!ok) { miss(w.id); if (n < 2) { if (!qs.length) { const f = group.filter(x => x !== w); if (f.length) qs.push(pick(f)); } /* chen một từ khác vào giữa, không hỏi lại ngay */ qs.splice(Math.min(qs.length, 2), 0, w); } }
        }
      }
      coreDone(c);
      /* Còn giờ: xoay vòng kiểm tra, ưu tiên từ vừa sai.
         Trước v62: chỉ sai MỘT từ (ví dụ 送) thì 60% số câu còn lại là đúng từ đó, hỏi liên tiếp nhiều lần. Nay:
         - một từ không được hỏi lại khi chưa cách ít nhất 3 câu khác (bài ít từ thì cách hết các từ còn lại);
         - từ sai chỉ được ưu tiên đến khi trả lời ĐÚNG 2 lần ở vòng này, sau đó trở lại xoay vòng bình thường. */
      let n = 0, rr = 0; const lastAt = new Map(), fixed = new Map(), GAP = Math.min(3, ws.length - 1);
      while (!c.dead && !c.timeUp) {
        const free = ws.filter(w => !lastAt.has(w.id) || n - lastAt.get(w.id) > GAP);
        const cand = free.length ? free : ws;
        const wrong = cand.filter(w => ses.miss.includes(w.id) && (fixed.get(w.id) || 0) < 2);
        let w;
        if (wrong.length && Math.random() < 0.5) w = pick(wrong);
        else { for (let t = 0; t < ws.length && !w; t++) { const x = ws[rr++ % ws.length]; if (cand.includes(x)) w = x; } w ||= cand[0]; }
        lastAt.set(w.id, n);
        const ok = await ask(c.el, wordQ(w, adapt(MODES[(n++) % 4])));
        if (c.dead) return; score(ok); if (!ok) { miss(w.id); fixed.set(w.id, 0); } else fixed.set(w.id, (fixed.get(w.id) || 0) + 1);
      }
    },

    async grammar(c) {
      const g = todayGrammar(), route = routeOf(ses);
      if (g) {
        const reviewing = S.grammar[g.p];
        c.el.innerHTML = grammarCard(g, reviewing) + `<div class="row end"><button class="btn" id="gq">Làm bài tập ▶</button></div>`;
        A.speak(g.ex[0][0]);
        await new Promise(r => { c.el.querySelector('#gq').onclick = r; });
        let right = 0;
        for (const q of g.q) {
          const [s, opts, ans, vi] = q;
          const ok = await ask(c.el, { say: s.replace('___', opts[ans]), why: gramWhy(g, q), prompt: peek(g) + `<div class="q-sent han">${esc(s).replace('___', '<u>　　</u>')}</div><p class="muted">${esc(vi)}</p>${gapBtn(s)}`, choices: opts.map((o, i) => ({ label: `<span class="han">${esc(o)}</span>`, ok: i === ans })) });
          if (c.dead) return; score(ok); if (ok) right++;
        }
        rateGram(g, right === g.q.length ? 3 : right * 2 >= g.q.length ? 2 : 1);
      }
      // Còn giờ: câu mẫu ngữ pháp + câu ví dụ của từ hôm nay. Dạng bài theo lộ trình: xếp câu / nghe rồi xếp / điền từ.
      const today = words().map(w => w.h);
      const sents = [...(g ? g.ex.map(([zh, py, vi]) => ({ zh, py, vi })) : []), ...(ses.own?.sents || []), ...words().filter(w => w.e).map(w => ({ zh: w.e, py: w.ep, vi: w.ev || 'EN: ' + w.ee }))].filter(x => A.segment(x.zh).length >= 2); /* câu chỉ có một cụm thì không xếp được: bỏ (nếu không vòng lặp chạy vô tận, treo máy) */
      let k = 0;
      while (!c.dead && !c.timeUp && sents.length) {
        const s = sents[k % sents.length];
        const kind = route.grammar === 'cloze' && k % 2 === 0 ? 'cloze' : route.grammar === 'listen' ? 'listen' : 'order';
        k++;
        let ok;
        const cq = kind === 'cloze' ? clozeQ(s, today) : null;
        if (cq) ok = await ask(c.el, cq);
        else ok = await orderSentence(c, s, c.el, g, { listen: kind === 'listen' });
        if (c.dead) return; score(ok); if (k >= (g ? 2 : 4) || k >= sents.length) coreDone(c);
      }
    },

    async write(c) {
      const ws = words(), route = routeOf(ses);
      const chars = [...new Set(ws.flatMap(w => [...w.h].filter(ch => /[\u4e00-\u9fff]/.test(ch))))];
      try { await A.loadHW(); } catch (e) { return fallbackWrite(c, ws); }
      let i = 0, extra = false; /* extra: đang viết lại cho quen tay, không tính điểm */
      while (!c.dead && (!c.timeUp || extra) && chars.length) {
        const ch = chars[i % chars.length], w = ws.find(x => x.h.includes(ch));
        const round = Math.floor(i / chars.length) + 1;
        // Lộ trình "nghe viết" / "nhìn nghĩa viết": tự viết từ trí nhớ trước, quên mới xem mẫu (nhớ ra khó hơn nhưng nhớ lâu hơn).
        /* 💡 Gợi ý cách viết (S.writeHint, mặc định BẬT, người học tự tắt khi đã biết viết): bật thì chữ nào cũng đi đủ xem nét → tô theo nét mờ → tự viết.
           Tắt thì như trước: lộ trình «nghe viết» / «nhìn nghĩa viết» và từ vòng 2 phải tự viết từ trí nhớ. */
        const hint = S.writeHint !== false;
        const recall = !hint && (route.write !== 'trace' || round > 1);
        const hideHan = recall, hidePy = route.write === 'meaning', hideMean = route.write === 'dictation';
        const ask0 = route.write === 'dictation' ? 'Nghe và tự viết chữ còn thiếu' : route.write === 'meaning' ? 'Nhìn nghĩa, tự viết chữ' : 'Xem nét rồi viết theo';
        c.el.innerHTML = `<div class="wboxes"><button class="wbox${hint ? ' on' : ''}" id="whint" aria-pressed="${hint}">💡<b>${hint ? 'Đang hiện gợi ý' : 'Đang ẩn gợi ý'}</b></button><button class="wbox" data-say="${esc(A.tts(w) || ch)}">🔊<b>Nghe</b></button><button class="wbox" id="wredo">🔁<b>Viết lại</b></button><button class="wbox" id="wprev" ${i ? '' : 'disabled'}>◀<b>Chữ trước</b></button><button class="wbox" id="wskip">⏭<b>Bỏ qua</b></button></div>
          <div class="write-layout"><div><div id="hw"></div></div><div class="write-side">
          <div class="muted small">Chữ ${i % chars.length + 1}/${chars.length}${round > 1 ? ' · vòng ' + round : ''} · ${ask0}</div>
          <div class="wc-py" ${hidePy ? 'hidden' : ''}>${esc(w?.p || '')}</div><div class="wc-mean" ${hideMean ? 'hidden' : ''}>${esc(short(w?.m))}</div><div class="han big-word" id="wword">${esc(hideHan ? (w?.h || ch).replace(ch, '＿') : (w?.h || ch))}</div>
          <div class="wc-sk" id="wdemo" title="Thứ tự nét, lặp lại mỗi 2 giây" ${recall ? 'hidden' : ''}></div>
          <ol class="stages"><li data-s="watch">Xem thứ tự nét</li><li data-s="trace">Tô theo nét mờ</li><li data-s="memory">Tự viết, không nhìn mẫu</li></ol>
          <p class="tip small">${recall ? 'Tự nhớ và viết. Sai 3 nét sẽ có gợi ý; viết không ra thì app chuyển sang xem mẫu và tô theo.' : 'Xem thứ tự nét, tô theo nét mờ, rồi tự viết lại. Sai nét sẽ báo đỏ. Vừa viết vừa đọc to.'}</p></div></div>`;
        A.speak(A.tts(w) || ch);
        const demo = c.el.querySelector('#wdemo');
        A.strokeShow(demo, ch, { size: 110 });
        const skip = new Promise(r => { c.el.querySelector('#wskip').onclick = () => r({ ok: false, mistakes: 9, skipped: true }); c.el.querySelector('#wprev').onclick = () => r({ prev: true }); c.el.querySelector('#wredo').onclick = () => r({ redo: true }); c.el.querySelector('#whint').onclick = () => { S.writeHint = !hint; save(); A.toast(!hint ? '💡 Đã hiện gợi ý: xem nét và tô theo trước khi tự viết.' : 'Đã ẩn gợi ý: tự viết từ trí nhớ.', 2200); r({ redo: true }); }; });
        const res = await Promise.race([skip, A.practiceChar(c.el.querySelector('#hw'), ch, { recall, size: Math.min(300, innerWidth - 60), onStage: s => { demo.hidden = s === 'memory'; if (s !== 'memory') { const ww = c.el.querySelector('#wword'); if (ww) ww.textContent = w?.h || ch; } c.el.querySelectorAll('.stages li').forEach(li => li.classList.toggle('on', li.dataset.s === s)); } })]);
        if (c.dead) return;
        if (res.noData) { A.toast(`Chưa tải được nét của chữ ${ch} (mạng yếu hoặc chữ hiếm). Bỏ qua chữ này, không trừ điểm.`, 2600); chars.splice(i % chars.length, 1); continue; }
        if (res.prev) { extra = false; i = Math.max(0, i - 1); continue; }
        if (res.redo) continue; /* vừa bật / tắt gợi ý: vẽ lại chính chữ này theo kiểu mới, không tính điểm */
        if (res.skipped) { if (!extra) { score(false); if (w) miss(w.id); } extra = false; i++; continue; }
        const ww = c.el.querySelector('#wword'); if (ww) ww.textContent = w?.h || ch;
        if (!extra) { score(res.ok); if (!res.ok && w) miss(w.id); }
        A.beep(res.ok); A.toast(res.ok ? (res.recalled ? `🌟 Tự nhớ ra chữ ${ch}!` : `✅ Viết đúng chữ ${ch}`) : `❌ Chữ ${ch}: ${res.mistakes} lỗi nét. Viết lại cho đúng.`, 1800);
        if (!res.ok) { await sleep(900); continue; } // sai thì viết lại chính chữ đó
        /* Viết đúng: người học chọn viết lại cho quen tay, hoặc sang chữ sau. */
        c.el.querySelector('.write-side').insertAdjacentHTML('beforeend', '<div class="wboxes after"><button class="wbox" id="w-again">🔁<b>Viết lại cho quen</b></button><button class="wbox go" id="w-next">▶<b>Chữ tiếp theo</b></button></div>');
        c.el.querySelectorAll('.wboxes:not(.after) .wbox:not([data-say])').forEach(b => b.disabled = true);
        const af = c.el.querySelector('.wboxes.after'); af.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        extra = await new Promise(r => { af.querySelector('#w-again').onclick = () => r(true); af.querySelector('#w-next').onclick = () => r(false); });
        if (c.dead) return; if (extra) continue;
        i++; if (i >= chars.length) coreDone(c);
      }
    },

    async shadow(c) {
      const ws = words(), route = routeOf(ses), g = todayGrammar();
      const dueS = (S.talkReview || []).filter(x => x.due <= Date.now()).slice(0, 2).map(x => ({ zh: x.zh, py: x.py, vi: x.vi, rev: x }));
      const sents = [...dueS, ...(ses.own?.sents || []), ...shuffle(ws.filter(w => w.e).map(w => ({ zh: w.e, py: w.ep, vi: w.ev || 'EN: ' + w.ee, id: w.id })))].filter((x, i, L) => L.findIndex(y => y.zh === x.zh) === i);
      if (g) g.ex.forEach(([zh, py, vi]) => sents.push({ zh, py, vi }));
      if (sents.length < 3) ws.forEach(w => sents.push({ zh: w.h, py: w.p, vi: short(w.m), id: w.id }));
      let k = 0;
      while (!c.dead && !c.timeUp && sents.length) {
        const s = sents[k % sents.length];
        const best = await shadowItem(c, s, { speed: route.speed, k: k % sents.length + 1, n: sents.length });
        k++;
        if (c.dead) return;
        scoreVal(best); ses.said = (ses.said || 0) + 1; if (k >= Math.min(3, sents.length)) coreDone(c);
        if (s.rev) reviewSent(s.rev, best); else if (best < 60) rememberSent(s);
        if (best < 60 && s.id) miss(s.id);
      }
    },

    async fun(c) { await A.fun.run(ses.kind, c, { ask, score, miss, core: coreDone }); },

    async use(c) { await A.fun.use(c, { val: scoreVal, miss, core: coreDone }, ses.ids); },

    async exit(c) {
      // Chốt bài: mỗi từ mới một câu (nhớ ra từ nghĩa hoặc từ âm). Sai thì gặp lại cuối, nên buổi học luôn kết thúc bằng câu đúng.
      const ws = shuffle(words()), qs = [...ws], tried = new Set(), firstOk = new Set();
      if (!ws.length) return;
      c.el.innerHTML = `<p class="tip">🎯 ${ws.length} từ mới hôm nay, mỗi từ một câu. Đây là kết quả thật: bạn nhớ được bao nhiêu sau buổi học.</p><div id="q"></div>`;
      const q = c.el.querySelector('#q');
      while (qs.length && !c.dead) {
        const w = qs.shift(), first = !tried.has(w.id); tried.add(w.id);
        const ok = await ask(q, wordQ(w, first ? pick(['m2h', 'a2h']) : 'h2m'));
        if (c.dead) return;
        if (first) { score(ok); if (ok) firstOk.add(w.id); else { miss(w.id); A.grade(w.id, false); } }
        if (!ok) qs.push(w);
      }
      ses.exit = [firstOk.size, ws.length]; save();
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

  /** Bài xếp câu. opt.listen: nghe câu trước (nghĩa tiếng Việt ẩn, chạm để xem). Trả về Promise<boolean>. */
  function orderSentence(c, s, box = c.el, g = null, opt = {}) {
    return new Promise(res => {
      const toks = A.segment(s.zh);
      if (toks.length < 2) return res(true);
      let order = shuffle(toks.map((t, i) => ({ t, i })));
      if (order.every((x, i) => x.i === i)) order.reverse();
      const picked = [];
      box.innerHTML = `${peek(g)}<p class="muted">${opt.listen ? '🔊 Nghe câu rồi xếp lại cho đúng:' : 'Xếp thành câu đúng:'}</p><div class="q-mean ${opt.listen ? 'veil' : ''}" id="ord-vi" title="Chạm để xem nghĩa">${esc(s.vi)}</div>
        <div class="answer-line" id="ans"></div><p class="muted small" id="ord-tip" hidden>↔️ Xếp nhầm? Giữ và kéo cụm từ sang chỗ khác. Chạm để bỏ ra.</p><div class="tokens" id="toks"></div>
        <div class="row"><button class="btn ghost sm" id="hint">🔊 ${opt.listen ? 'Nghe lại' : 'Nghe gợi ý'}</button><button class="btn ghost sm" id="clr">Xóa</button><button class="btn" id="chk" disabled>Kiểm tra</button></div><div class="q-fb"></div>`;
      box.querySelector('#ord-vi').onclick = e => e.currentTarget.classList.remove('veil');
      const draw = () => {
        box.querySelector('#ans').innerHTML = picked.map((x, j) => `<button class="tok on han" data-j="${j}">${esc(x.t)}</button>`).join('') || '<span class="muted small">Bấm các cụm từ bên dưới theo đúng thứ tự</span>';
        box.querySelector('#ord-tip').hidden = picked.length < 2;
        box.querySelector('#toks').innerHTML = order.map((x, j) => picked.includes(x) ? `<span class="tok ghost han">${esc(x.t)}</span>` : `<button class="tok han" data-k="${j}">${esc(x.t)}</button>`).join('');
        box.querySelector('#chk').disabled = picked.length !== toks.length;
        // Chọn cụm nào thì đọc cụm đó (dễ nhớ mặt chữ + âm).
        box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const x = order[+b.dataset.k]; picked.push(x); draw(); const t = x.t.replace(/[，。！？、；：,.!?]/g, ''); if (t) A.speak(t); });
        box.querySelectorAll('[data-j]').forEach(b => dragTok(b));
      };
      /* Kéo để đổi chỗ, chạm để bỏ ra. Cụm đang kéo chen vào ngay vị trí gần ngón tay nhất. */
      const dragTok = b => {
        b.onpointerdown = e => {
          if (box.querySelector('.q-fb.show')) return; e.preventDefault();
          const x = picked[+b.dataset.j], line = box.querySelector('#ans'), sx = e.clientX, sy = e.clientY; let moved = false;
          const mv = ev => {
            if (ev.pointerId !== e.pointerId) return; if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return; moved = true; b.classList.add('drag');
            const near = [...line.querySelectorAll('.tok')].filter(t => t !== b).map(t => { const r = t.getBoundingClientRect(); return { t, r, d: Math.hypot(ev.clientX - (r.left + r.width / 2), (ev.clientY - (r.top + r.height / 2)) * 2) }; }).sort((p, q) => p.d - q.d)[0];
            if (near) line.insertBefore(b, ev.clientX < near.r.left + near.r.width / 2 ? near.t : near.t.nextSibling);
          };
          const up = ev => {
            if (ev.pointerId !== e.pointerId) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (!b.isConnected) return;
            if (!moved) { if (ev.type === 'pointerup') picked.splice(picked.indexOf(x), 1); }
            else { const seq = [...line.querySelectorAll('.tok')].map(t => picked[+t.dataset.j]); picked.splice(0, picked.length, ...seq); }
            draw();
          };
          addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
        };
        b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); picked.splice(+b.dataset.j, 1); draw(); } };
      };
      draw();
      box.querySelector('#hint').onclick = () => A.speak(s.zh, 0.7);
      box.querySelector('#clr').onclick = () => { picked.length = 0; draw(); };
      if (opt.listen) A.speak(s.zh, 0.8);
      box.querySelector('#chk').onclick = async () => {
        const ok = picked.map(x => x.t).join('') === toks.join('');
        A.beep(ok);
        box.querySelector('#ord-vi').classList.remove('veil');
        const fb = box.querySelector('.q-fb');
        fb.innerHTML = `<p><b class="${ok ? 'good' : 'bad'}">${ok ? '✅ Đúng!' : '❌ Chưa đúng. Câu đúng:'}</b></p>
          <div class="why-s">${hearBtn(s.zh)}<span class="han">${esc(s.zh)}</span><span class="py small">${esc(s.py || '')}</span><span class="muted small">${esc(s.vi || '')}</span></div>
          <p class="why-t">💡 <b>Từng từ trong câu</b> (chạm để nghe):</p>${breakdown(s.zh, s.py)}${askBtn(s.zh)}
          <div class="row end"><button class="btn" id="q-go">Tiếp ▶</button></div>`;
        fb.className = 'q-fb show why-on ' + (ok ? 'ok' : 'no');
        box.querySelector('#chk').disabled = true; box.querySelectorAll('#clr, .tok').forEach(b => b.disabled = true);
        setTimeout(() => { if (fb.isConnected) fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 60);
        A.speak(s.zh);
        await new Promise(r => { fb.querySelector('#q-go').onclick = r; });
        A.stopSpeak();
        res(ok);
      };
    });
  }
  A.orderSentence = orderSentence;

  /* ---------- Nghe lại giọng mình cạnh giọng mẫu ----------
     Trước đây ghi xong máy TỰ phát lại: iPhone chặn âm thanh không do ngón tay bấm nên chỉ nghe thấy giọng mẫu, không nghe được giọng mình.
     Nay ghi xong hiện 3 nút: ▶ Giọng tôi · 🔊 Giọng mẫu · 🔁 Tôi rồi mẫu. Mỗi lần nghe là một lần chạm (iPhone cho phép), nghe lại bao nhiêu lần cũng được.
     Trước khi phát thì trả micro cho máy: iPhone đang giữ micro sẽ phát âm thanh rất nhỏ. */
  const canRecord = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  let takeUrl = '', takeAudio = null;
  const stopTake = () => { try { takeAudio?.pause(); } catch { } };
  function takeRow(host, blob, s, rate) {
    if (!host || !blob || blob.size < 600) return null;
    if (takeUrl) URL.revokeObjectURL(takeUrl);
    takeUrl = URL.createObjectURL(blob);
    host.innerHTML = `<div class="take"><span class="small muted">So giọng:</span><button class="btn ghost sm" id="tk-me">▶ Giọng tôi</button><button class="btn ghost sm" id="tk-model">🔊 Giọng mẫu</button><button class="btn ghost sm" id="tk-both">🔁 Tôi rồi mẫu</button></div>`;
    stopTake(); const a = takeAudio = new Audio(); a.preload = 'auto'; a.setAttribute('playsinline', ''); a.src = takeUrl;
    const me = host.querySelector('#tk-me');
    const mine = () => new Promise(r => {
      A.stopSpeak(); A.stopListen(); try { A.voice?.releaseMic?.(); } catch { }
      let done = false; const end = v => { if (done) return; done = true; clearTimeout(g); me.classList.remove('rec'); r(v); }, g = setTimeout(() => end(true), 20000);
      a.onended = () => end(true); a.onerror = () => end(false);
      try { a.pause(); a.currentTime = 0; } catch { }
      me.classList.add('rec'); a.play().catch(() => end(false));
    });
    const model = () => { try { a.pause(); } catch { } return A.speak(s.zh, rate?.()); };
    me.onclick = async () => { if (!await mine()) A.toast('Chưa phát được bản ghi. Chạm ▶ Giọng tôi lần nữa.', 2500); };
    host.querySelector('#tk-model').onclick = model;
    const both = async () => { const ok = await mine(); if (!host.isConnected) return ok; if (ok) { await sleep(250); if (host.isConnected) await model(); } return ok; };
    host.querySelector('#tk-both').onclick = async () => { if (!await both()) A.toast('Chưa phát được bản ghi. Chạm ▶ Giọng tôi lần nữa.', 2500); };
    const gone = setInterval(() => { if (!host.isConnected) { clearInterval(gone); try { a.pause(); } catch { } } }, 400); /* sang câu khác: tắt tiếng bản ghi cũ */
    return { both };
  }
  /** Ghi âm giọng mình (chạm để dừng, tối đa 15 giây) rồi hiện hàng nút nghe lại. */
  const IOSDEV = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const ANDROID = /Android/i.test(navigator.userAgent);
  const recType = () => (IOSDEV ? ['audio/mp4', 'audio/aac', 'audio/webm'] : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']).find(t => MediaRecorder.isTypeSupported?.(t)) || '';
  /** Ghi MỘT lần bằng nút `btn`: chạm lần nữa để dừng, tự dừng sau tối đa 15 giây. Trả về Blob, hoặc null nếu đã rời câu. Micro lỗi thì ném lỗi. */
  async function recordOnce(s, btn) {
    A.stopSpeak(); A.stopListen(); stopTake(); try { A.voice?.releaseMic?.(); } catch { }
    const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    try {
      const type = recType(), mr = new MediaRecorder(st, type ? { mimeType: type } : {}), chunks = [];
      mr.ondataavailable = e => e.data.size && chunks.push(e.data);
      const stopped = new Promise(r => mr.onstop = r);
      mr.start(); btn.textContent = '⏹ Đang ghi… nói xong chạm để dừng'; btn.classList.add('rec');
      const t = setTimeout(() => mr.state === 'recording' && mr.stop(), Math.min(15000, 4000 + [...s.zh].length * 800));
      const gone = setInterval(() => { if (!btn.isConnected && mr.state === 'recording') mr.stop(); }, 300); /* đã sang câu khác / thoát: dừng ghi ngay */
      btn.onclick = () => mr.state === 'recording' && mr.stop();
      await stopped; clearTimeout(t); clearInterval(gone);
      return btn.isConnected ? new Blob(chunks, { type: mr.mimeType || type || 'audio/webm' }) : null;
    } finally { st.getTracks().forEach(x => x.stop()); btn.classList.remove('rec'); }
  }
  /** Máy tính: trong lúc trình duyệt nghe để chấm thì ghi song song một bản, để lần nói nào cũng nghe lại được (điện thoại không cho hai nơi cùng dùng micro → không làm). Trả về hàm dừng → Blob. */
  async function sideRec() {
    if (!canRecord || IOSDEV || ANDROID) return null;
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: true }), type = recType(), mr = new MediaRecorder(st, type ? { mimeType: type } : {}), chunks = [];
      mr.ondataavailable = e => e.data.size && chunks.push(e.data); mr.start();
      return async () => { try { if (mr.state === 'recording') { const p = new Promise(r => mr.onstop = r); mr.stop(); await p; } } catch { } st.getTracks().forEach(x => x.stop()); return new Blob(chunks, { type: mr.mimeType || type || 'audio/webm' }); };
    } catch { return null; }
  }
  async function recordCompare(s, btn, host, rate) {
    const label = btn.dataset.label ||= btn.textContent;
    try {
      const blob = await recordOnce(s, btn);
      if (!blob) return; /* không phát lại đè lên câu mới */
      const row = takeRow(host, blob, s, rate);
      if (!row) A.toast('Chưa thu được tiếng. Để máy gần miệng hơn rồi ghi lại.', 3000);
      else { A.act(1); await sleep(350); if (!await row.both()) A.toast('Đã ghi xong. Chạm ▶ Giọng tôi để nghe lại.', 3000); } /* thử phát luôn; máy chặn thì người học chạm nút */
    } catch { A.toast('Không ghi âm được (micro bị chặn hoặc không có). Kiểm tra quyền micro của trình duyệt.', 3500); }
    btn.classList.remove('rec'); btn.textContent = label; btn.onclick = () => recordCompare(s, btn, host, rate);
  }

  /** Một câu luyện nói: nghe → nói → máy chấm từng chữ theo ÂM và THANH ĐIỆU (A.judge), sai thì chỉ ngay bằng tiếng Việt (A.coach). Trả về điểm cao nhất (0–100).
      opt.strict: phải đạt 90 mới qua (Shadowing). opt.manual: không tự phát mẫu, không tự bật micro, không tự sang câu: người học bấm khi sẵn sàng. opt.rate(): tốc độ đọc mẫu. */
  function speakItem(c, s, box = c.el, opt = {}) {
    return new Promise(res => {
      const NEED = opt.strict ? 90 : 80;
      let best = 0, first = null, tries = 0, finished = false, busy = false, epoch = 0;
      const slow = () => opt.card ? opt.rate() : S.talk.slow ? 0.6 : opt.rate?.() || S.rate;
      /* iPhone / iPad chưa có khóa nhận giọng (Whisper): bộ nhận giọng của trình duyệt ở đó hỏng (lần thứ hai trở đi treo), nên KHÔNG thử nữa.
         Đi thẳng đường luôn chạy được trên mọi máy: ghi âm → nghe lại giọng mình cạnh giọng mẫu → tự chấm. */
      const whisper = () => !!A.voice?.whisperReady?.();
      /* v62: người học muốn MÁY chấm, ghi âm chỉ là phần thêm. iPhone / iPad chưa có khóa: vẫn thử bộ nghe của Safari trước (A.listen có chốt chống treo);
         nó treo thì lần đó ghi âm + tự chấm, lần sau thử lại. Treo 2 lần liền (A.iosSrFail) mới thôi không thử nữa trong lần mở app này. */
      const iosDead = () => !A.hasMic || (A.iosSrFail || 0) >= 2;
      const selfOnly = () => A.micBlocked || (IOSDEV ? !whisper() && iosDead() : !A.hasMic && !whisper());
      if (opt.card) box.innerHTML = opt.card; else box.innerHTML = `<div class="speak-card"><div class="sp-han han" id="sp-han">${esc(s.zh)}</div><div class="py">${esc(s.py)}</div><div class="muted">${esc(s.vi)}</div>
        <div class="row center"><button class="btn ghost" id="sp-listen">🔊 Nghe mẫu</button><button class="btn mic" id="sp-mic">🎤 Bấm và đọc to</button>${canRecord ? '<button class="btn ghost" id="sp-rec" title="Ghi âm giọng bạn, phát lại cạnh giọng mẫu">🎙 Ghi âm & so sánh</button>' : ''}</div>
        <div class="row center small"><label class="switch"><input type="checkbox" id="sp-auto" ${S.talk.auto ? 'checked' : ''}> Tự động bật micro sau khi nghe</label><label class="switch"><input type="checkbox" id="sp-slow" ${S.talk.slow ? 'checked' : ''}> Đọc chậm</label></div>
        ${opt.strict ? `<p class="small muted center">Chấm gắt: từ ${NEED} điểm mới qua. Điểm của câu = trung bình lần nói ĐẦU và lần tốt nhất, nên hãy nghe kỹ rồi mới nói.</p>` : ''}
        <div class="sp-heard" id="sp-heard"></div><div id="sp-take"></div><div class="q-fb" id="sp-fb"></div>
        <div class="row end"><button class="link" id="sp-next">Câu tiếp ▶</button></div></div>`;
      const fb = box.querySelector('#sp-fb'), heard = box.querySelector('#sp-heard'), take = box.querySelector('#sp-take');
      /* Điểm của câu: trung bình lần nói ĐẦU và lần tốt nhất. Nói sai 3 lần rồi mới đúng thì không còn là 100 (trước đây lấy lần tốt nhất nên làm chưa tốt vẫn 100). */
      const done = () => { if (finished) return; finished = true; A.stopSpeak(); res(first == null ? best : Math.round((first + best) / 2)); };
      box.querySelector('#sp-next').onclick = () => { A.stopListen(); A.voice?.stopHear?.(); done(); };
      box.querySelector('#sp-auto')?.addEventListener('change', e => { S.talk.auto = e.target.checked; save(); });
      box.querySelector('#sp-slow')?.addEventListener('change', e => { S.talk.slow = e.target.checked; save(); });
      const rb = box.querySelector('#sp-rec'); if (rb) rb.onclick = () => recordCompare(s, rb, take, slow);
      /* Nửa song công: chỉ bật micro sau khi giọng mẫu đọc xong 350 ms (micro không thu lại tiếng loa). */
      const model = async () => { await A.speak(s.zh, slow()); await sleep(350); if (!c.dead && !finished && S.talk.auto && !selfOnly()) mic(); };
      box.querySelector('#sp-listen').onclick = opt.listen || model;
      const mic = async () => {
        if (document.body.classList.contains('listening')) return A.finishListen(); /* đang nghe: chạm lần nữa = nói xong */
        if (busy) return; /* đang ghi / đang gửi đi chấm: chạm thêm không mở lượt thứ hai chồng lên */
        if (selfOnly()) return selfMode();
        opt.onMic?.(); A.stopSpeak(); stopTake(); busy = true;
        const mb = box.querySelector('#sp-mic'), my = epoch;
        mb.textContent = '👂 Đang nghe… nói xong chạm để chấm'; heard.textContent = '';
        let r, side = null;
        try { side = sideRec(); r = await A.listen(t => heard.textContent = t); const stop = await side; if (stop) { const b = await stop(); if (!r.audio) r.audio = b; } }
        catch (e) { r = { error: 'network', msg: e.message }; }
        finally { busy = false; }
        if (c.dead || finished || my !== epoch) return;
        mb.textContent = '🎤 Đọc lại';
        if (r.error === 'blocked') { A.micBlocked = true; return mic(); }
        if (r.error === 'ios') { A.iosSrFail = (A.iosSrFail || 0) + 1; const rb2 = box.querySelector('#sp-rec'); if (rb2 && selfOnly()) rb2.hidden = true; return selfMode(r.audio, `<p class="warn small">Bộ nghe của Safari không trả lời nên lần này máy chưa chấm được. Ghi âm câu này, nghe lại và tự chấm${iosDead() ? '' : '; câu sau máy sẽ thử chấm lại'}.</p>`, !iosDead()); }
        if (r.error === 'unsupported') return selfMode(r.audio);
        if (!r.error && IOSDEV) A.iosSrFail = 0;
        /* Máy chấm đang lỗi (hết lượt, mạng yếu, khóa sai): không để người học kẹt. Bản ghi vẫn còn → nghe lại và tự chấm lần này. */
        if (r.error === 'whisper' || r.error === 'network') return selfMode(r.audio, `<p class="warn small">Máy chấm đang không trả lời (${esc(String(r.msg || r.error).slice(0, 70))}). Lần này bạn tự chấm; lần sau bấm 🎤 máy sẽ thử chấm lại.</p>`, true);
        if (r.error) { fb.innerHTML = `<p class="bad">${A.micHelp(r.error)}</p>`; return; }
        const undo = { first, best, tries }; /* để «xóa lần này, đọc lại» trả điểm về như trước lần nói này */
        tries++;
        /* Chấm theo câu máy nghe ra ĐẦU TIÊN (không chọn phương án đẹp nhất trong các phương án dự phòng: cách đó nâng điểm ảo).
           Máy phải đoán mới ra chữ (độ rõ thấp) thì trừ điểm: đúng chữ nhưng tiếng chưa rõ chưa phải là 100. */
        const j = A.judge(s.zh, r.text, s.py), clear = typeof r.conf === 'number' && r.conf > 0 ? r.conf : null;
        const dim = clear != null && clear < 75, sc = dim ? Math.round(j.score * (0.55 + 0.45 * clear / 75)) : j.score;
        if (first == null) first = sc;
        best = Math.max(best, sc);
        box.querySelector('#sp-han').innerHTML = j.html; heard.textContent = 'Máy nghe được: ' + r.text + (clear != null ? ` · độ rõ ${clear}%` : '');
        if (r.audio) takeRow(take, r.audio, s, slow);
        const ok = sc >= NEED, tip = A.coach(j); A.beep(ok);
        if (dim) tip.lines.unshift(`Máy phải đoán mới ra chữ (độ rõ ${clear}%): tiếng còn dính, chưa tròn âm nên bị trừ ${j.score - sc} điểm. Đọc chậm lại, mở miệng rõ từng chữ.`);
        const list = tip.lines.length ? `<ul class="coach">${tip.lines.map(l => `<li>${l}</li>`).join('')}</ul>` : '';
        const honest = '<p class="small muted">Máy chấm theo chữ nó nghe ra, chưa đo hết được thanh điệu. Nghe lại giọng mình cạnh giọng mẫu (🎙 / ▶ Giọng tôi) để tự so cho chắc.</p>';
        /* Đọc xong tự thấy chưa ưng (ho, vấp, bị ồn): xóa hẳn lần này, không tính điểm, đọc lại ngay. */
        const redoBtn = () => {
          fb.insertAdjacentHTML('beforeend', '<div class="row center"><button class="btn ghost sm" id="sp-redo">🗑 Chưa ưng: xóa lần này, đọc lại</button></div>');
          fb.querySelector('#sp-redo').onclick = () => { epoch++; ({ first, best, tries } = undo); A.stopSpeak(); stopTake(); take.innerHTML = ''; fb.innerHTML = ''; heard.textContent = ''; opt.redraw ? opt.redraw() : box.querySelector('#sp-han').textContent = s.zh; box.querySelector('#sp-next').className = 'link'; mic(); };
        };
        const ep = epoch;
        if (ok) {
          fb.innerHTML = `<b class="good">✅ ${sc}/100. ${sc === 100 ? 'Máy nghe ra đủ từng chữ!' : 'Đạt!'}</b>${tries > 1 ? ` <span class="small muted">Lần đầu ${first}: điểm câu này là ${Math.round((first + best) / 2)}.</span>` : ''}${list}${honest}`;
          redoBtn();
          if (opt.manual) { box.querySelector('#sp-next').className = 'btn pulse'; return; } /* Shadowing: người học tự bấm sang câu, kịp nghe lại giọng mình */
          await sleep(list ? 2600 : 1200); if (ep !== epoch) return; return done();
        }
        fb.innerHTML = `<b class="bad">❌ ${sc}/100: chưa đạt (cần ${NEED}).</b>${list}<p class="small muted">${tries < 3 ? 'Bấm 🔊 Nghe mẫu, rồi 🎤 đọc lại chậm và rõ từng chữ.' : 'Đã 3 lần. Câu này được lưu lại để hôm sau luyện tiếp. Bấm Câu tiếp ▶ hoặc thử thêm.'}</p>`;
        redoBtn();
        if (opt.manual) { /* người học tự quyết: đọc lời chỉ, nghe lại, đọc lại; đủ 3 lần thì nút Câu tiếp nổi lên */
          if (tip.say) A.speak(tip.say, 1, 'vi');
          if (tries >= 3) box.querySelector('#sp-next').className = 'btn';
          return;
        }
        if (tries >= 3) { await sleep(3500); if (ep === epoch) done(); }
        else if (S.talk.auto) { await sleep(1800); if (!finished && !c.dead && ep === epoch) model(); }
      };
      /* Tự chấm có bản ghi: ghi âm → nghe giọng mình cạnh giọng mẫu → chọn mức. Dùng khi máy không chấm được (iPhone/iPad chưa có khóa nhận giọng, máy chấm lỗi).
         blob có sẵn (máy chấm lỗi sau khi đã ghi) thì dùng luôn, không bắt đọc lại. once: chỉ lần này, lần sau vẫn thử máy chấm. */
      const selfMode = async (blob, note = '', once) => {
        const mb = box.querySelector('#sp-mic'), my = epoch;
        if (!canRecord || A.micBlocked) {
          fb.innerHTML = `<p class="bad">${A.micHelp(A.micBlocked ? 'blocked' : 'unsupported')}</p><p class="small">Tạm thời tự chấm: nghe mẫu, đọc to 3 lần rồi bấm.</p><div class="row center"><button class="btn" id="self-ok">Tôi đã đọc rõ ✓</button><button class="btn ghost" id="self-no">Chưa đọc được ✗</button></div>`;
          fb.querySelector('#self-ok').onclick = () => { best = 70; A.act(1); done(); }; fb.querySelector('#self-no').onclick = () => { best = 40; A.act(1); done(); }; return;
        }
        if (!blob) {
          busy = true; fb.innerHTML = ''; take.innerHTML = '';
          try { blob = await recordOnce(s, mb); } catch { busy = false; A.micBlocked = true; return selfMode(); }
          busy = false; if (mb.isConnected) { mb.textContent = '🎤 Đọc lại'; mb.onclick = mic; }
          if (!blob || c.dead || finished || my !== epoch) return;
        }
        const row = takeRow(take, blob, s, slow);
        if (!row) { fb.innerHTML = '<p class="bad">Chưa thu được tiếng. Để máy gần miệng hơn rồi bấm 🎤 đọc lại.</p>'; return; }
        fb.innerHTML = `${note}<p><b>Nghe lại giọng mình cạnh giọng mẫu, rồi tự chấm thật lòng:</b></p>
          <div class="row center self-grade"><button class="btn" data-g="85">✓ Giống mẫu</button><button class="btn ghost" data-g="65">≈ Gần giống</button><button class="btn ghost" data-g="40">✗ Chưa được</button></div>
          <div class="row center"><button class="btn ghost sm" id="sp-redo">🗑 Chưa ưng: xóa bản này, đọc lại</button></div>
          ${once || whisper() ? '' : '<p class="small muted">Muốn máy chấm từng chữ ổn định trên iPhone / iPad: nhập khóa Groq miễn phí ở MỘT máy bất kỳ (🤖 Trợ lý AI → Bật AI). Đã bật ☁️ đồng bộ thì các máy khác tự có.</p>'}`;
        fb.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const g = +b.dataset.g; if (first == null) first = g; best = Math.max(best, g); A.act(1); done(); });
        fb.querySelector('#sp-redo').onclick = () => { epoch++; stopTake(); A.stopSpeak(); take.innerHTML = ''; fb.innerHTML = ''; once ? mic() : selfMode(); };
        fb.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
        A.act(1); await sleep(350); if (my === epoch && !finished && !c.dead) row.both(); /* thử phát luôn; máy chặn thì người học chạm ▶ Giọng tôi */
      };
      box.querySelector('#sp-mic').onclick = mic;
      if (selfOnly()) { if (rb) rb.hidden = true; if (!canRecord || A.micBlocked) mic(); } /* tự chấm: nút 🎤 đã là ghi âm & so sánh, không cần nút thứ hai; không tự bật ghi khi người học chưa bấm */
      if (!opt.manual) model();
    });
  }
  A.speakItem = speakItem;

  /** Nói theo một câu (v65, thay 5 vòng nghe–nhẩm–đọc–shadow cũ vì người học thấy rườm rà). Một màn hình, một nút chính:
      🔊 Nghe → 🎤 Nói theo → nghe giọng mình cạnh giọng mẫu, điểm từng chữ → nói lại hoặc sang câu.
      Câu dài: 🧩 Từng cụm (máy đọc một cụm, chừa khoảng lặng cho người học nói theo, cuối cùng cả câu). Quen rồi: 🙈 Ẩn chữ. Tốc độ 3 mức, nhớ ở S.shadowRate. Trả về điểm 0–100. */
  function shadowItem(c, s, { speed = 0.8, k = 1, n = 1 } = {}) {
    const box = c.el, segs = A.segment(s.zh), SP = [[0.6, '🐢 Chậm'], [0.8, 'Vừa'], [1, '🐇 Thật']];
    const rate = () => +S.shadowRate || speed, near = () => SP.reduce((a, b) => Math.abs(b[0] - rate()) < Math.abs(a[0] - rate()) ? b : a)[0];
    const segHtml = () => segs.map((t, i) => `<button class="sg" data-sg="${i}" title="Nghe riêng cụm này">${esc(t)}</button>`).join('');
    const card = `<div class="sh2"><div class="sh2-top"><span>Câu ${k}/${n}</span><div class="seg sm" id="sh2-sp">${SP.map(([v, t]) => `<button data-v="${v}" class="${v === near() ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      <div class="sp-han han" id="sp-han">${segHtml()}</div><div class="py sh2-py">${esc(s.py)}</div><div class="muted">${esc(s.vi)}</div>
      <div class="sh2-ctl"><button class="btn ghost" id="sp-listen">🔊 Nghe</button><button class="btn ghost" id="sh2-echo">🧩 Từng cụm</button><button class="btn ghost" id="sh2-hide">🙈 Ẩn chữ</button></div>
      <p class="sh2-tip" id="sh2-tip">Nghe một lần, rồi bấm nút dưới và nói theo.</p>
      <button class="btn mic" id="sp-mic">🎤 Nói theo</button>
      <div class="sp-heard" id="sp-heard"></div><div id="sp-take"></div><div class="q-fb" id="sp-fb"></div>
      <button class="link" id="sp-next">Câu tiếp ▶</button></div>`;
    let tk = 0; const on = i => box.querySelectorAll('.sg').forEach((b, j) => b.classList.toggle('on', i === -1 || i === j));
    const tip = t => { const e = box.querySelector('#sh2-tip'); if (e) e.textContent = t; }, stop = () => { tk++; on(-2); box.querySelector('#sh2-echo')?.classList.remove('on'); };
    const listen = async () => {
      if (document.body.classList.contains('listening')) return; stop(); stopTake(); const me = tk; tip('👂 Nghe nhịp lên xuống của câu.');
      /* Chữ sáng dần theo giọng đọc (ước lượng theo độ dài). */
      const len = segs.map(t => t.length), all = len.reduce((a, b) => a + b, 0), t0 = performance.now(), est = all * 270 / rate();
      const iv = setInterval(() => { if (me !== tk || !box.isConnected) return clearInterval(iv); let p = (performance.now() - t0 - 150) / est * all, i = 0; while (i < len.length - 1 && p > len[i]) p -= len[i++]; on(i); }, 80);
      await A.speak(s.zh, rate()); clearInterval(iv); if (me === tk && !c.dead) { on(-2); tip('🎤 Tới bạn: bấm nút và nói theo cả câu.'); }
    };
    const echo = async () => {
      const eb = box.querySelector('#sh2-echo'); if (eb.classList.contains('on')) { stop(); A.stopSpeak(); tip('Đã dừng.'); return; }
      if (document.body.classList.contains('listening')) return; stop(); stopTake(); const me = tk; eb.classList.add('on');
      for (let i = 0; i <= segs.length; i++) {
        const whole = i === segs.length, t = whole ? s.zh : segs[i]; on(whole ? -1 : i); tip(whole ? '👂 Giờ cả câu…' : '👂 Nghe…'); await A.speak(t, rate()); if (me !== tk || c.dead) return;
        tip('🗣️ Bạn nói theo!'); await sleep(900 + t.length * 420 / rate()); if (me !== tk || c.dead) return;
      }
      stop(); A.act(1); tip('🎤 Giờ bấm nút và nói cả câu một mình.');
    };
    const wire = () => box.querySelectorAll('.sg').forEach(b => b.onclick = () => { if (document.body.classList.contains('listening')) return; stop(); const i = +b.dataset.sg; on(i); A.speak(segs[i].replace(PUNC, ''), rate()).then(() => on(-2)); });
    const redraw = () => { box.querySelector('#sp-han').innerHTML = segHtml(); wire(); };
    const p = speakItem(c, s, box, { strict: true, manual: true, rate, card, listen, redraw, onMic: () => { stop(); tip('Nói cả câu, xong thì chạm nút lần nữa.'); } });
    wire(); box.querySelector('#sh2-echo').onclick = echo;
    box.querySelector('#sh2-hide').onclick = e => { const h = box.querySelector('.sh2').classList.toggle('blind'); e.currentTarget.textContent = h ? '👁 Hiện chữ' : '🙈 Ẩn chữ'; };
    box.querySelector('#sh2-sp').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; S.shadowRate = +b.dataset.v; save(); box.querySelectorAll('#sh2-sp button').forEach(x => x.classList.toggle('on', x === b)); listen(); };
    setTimeout(() => { if (!c.dead && tk === 0 && box.querySelector('.sh2')) listen(); }, 300);
    return p.then(v => { tk++; return v; });
  }
  A.shadowItem = shadowItem;

  async function fallbackWrite(c, ws) {
    c.el.innerHTML = `<p class="bad">Không tải được bộ viết chữ (cần Internet). Chép tay ra giấy: mỗi từ 5 lần, vừa viết vừa đọc.</p>
      <div class="copy-list">${ws.map(w => `<div class="copy-row"><span class="han big-word">${esc(w.h)}</span><span class="py">${esc(w.p)}</span><span>${esc(short(w.m))}</span>${sayBtn(A.tts(w))}</div>`).join('')}</div>
      <div class="row end"><button class="btn" id="wdone">Tôi đã chép xong ✓</button></div>`;
    await new Promise(r => { c.el.querySelector('#wdone').onclick = r; });
    ws.forEach(() => score(true));
  }

  /* ---------- Kết thúc buổi & đánh giá ---------- */
  const pct = k => { const r = ses.sc[k]; return r && r[1] ? Math.round(100 * r[0] / r[1]) : null; };
  // Điểm nhận giọng nói chỉ tính một nửa (máy nghe chưa hoàn hảo, không để micro quyết định qua/trượt).
  const WEIGHT = { shadow: 0.5, use: 0.5 };
  const FIX = {
    review: v => `Ôn từ cũ ${v}%: từ đã học bắt đầu rơi rụng. Mỗi tối mở Từ vựng → Ôn tập 5 phút, ưu tiên mục "Từ khó".`,
    sound: v => `Nghe thanh điệu ${v}%: tai chưa tách được thanh. Vào mục Phát âm, bấm từng ô, nghe và đọc theo 2 lần mỗi âm.`,
    new: v => `Từ mới ${v}%: thẻ đi quá nhanh. Mỗi thẻ: đọc to từ 2 lần, đọc câu ví dụ, che nghĩa tự nhớ rồi mới bấm Tiếp.`,
    grammar: v => `Ngữ pháp ${v}%: chưa nắm trật tự câu. Mở "Xem lại công thức", đọc to 3 câu mẫu, chú ý vị trí thời gian và nơi chốn.`,
    write: v => `Chép chữ ${v}%: sai thứ tự nét. Xem nét chạy 2 vòng, viết lên không trung theo, rồi mới viết vào ô.`,
    shadow: v => `Nói ${v}/100: tiếng chưa rõ. Bấm "Từng cụm", nói theo từng đoạn ngắn, rồi mới nói cả câu.`,
    use: v => `Nói ra được ${v}%: nhận ra từ nhưng chưa tự bật ra. Nhìn đồ vật quanh nhà, nói to tên bằng tiếng Trung mỗi lần đi ngang.`,
    fun: v => `Phần đổi món ${v}%: xem lại các từ khóa trước khi xem phim hoặc đọc truyện.`,
    exit: v => `Chốt bài ${v}%: học xong chưa đọng lại. Trước khi ngủ, mở "Từ phải học lại" bên dưới và làm lại một lượt.`,
  };
  /** Nhận xét kiểu "chuẩn cao + tin bạn làm được + việc cụ thể" (wise feedback, Yeager 2014): 1 điểm tốt, tối đa 2 việc cần sửa. */
  function teacher(rep) {
    const P = rep.parts, lines = [];
    const got = STEPS.filter(s => P[s.key] != null && !rep.skip.includes(s.key)); /* phần bỏ dở không được khen «làm tốt nhất» */
    const top = [...got].sort((a, b) => P[b.key] - P[a.key])[0];
    const weak = [...got].filter(s => P[s.key] < 80).sort((a, b) => P[a.key] - P[b.key]).slice(0, 2);
    if (rep.passed) lines.push(rep.overall >= 90 ? `Xuất sắc: ${rep.overall}/100. Cô đặt chuẩn cao và hôm nay em vượt chuẩn. Giữ đúng nhịp này.` : `Đạt: ${rep.overall}/100 (chuẩn qua bài là ${PASS}). Làm được rồi, nhưng chưa phải giới hạn của em.`);
    else lines.push(`Chưa đạt: ${rep.overall}/100, cần ${PASS}. Cô giữ chuẩn này vì cô biết em làm được — chỉ cần sửa đúng hai chỗ dưới đây.`);
    if (top) lines.push(`👍 Làm tốt nhất: ${top.icon} ${top.name} (${P[top.key]}${top.key === 'shadow' ? '/100' : '%'}).`);
    weak.forEach(s => lines.push('🔧 ' + FIX[s.key](P[s.key])));
    if (rep.exit) lines.push(`🎯 Chốt bài: nhớ ngay ${rep.exit[0]}/${rep.exit[1]} từ mới.`);
    if (rep.skip.length) lines.push(`⏭ Đã bỏ qua: ${rep.skip.map(k => STEPS.find(s => s.key === k)?.name).join(', ')} (−${rep.skip.length * 10} điểm). Bỏ phần nào là hổng phần đó.`);
    if (rep.minutes < 40) lines.push(`⏱ Mới học ${rep.minutes} phút. Đủ 50 phút thì kết quả mới bền.`);
    lines.push(rep.passed ? 'Việc tiếp theo: mai học đúng giờ này, ngày mới đang chờ.' : `Buổi sau học lại ngày ${rep.day} theo lộ trình 🛠️ Củng cố: phần yếu được thêm giờ, phần đã vững rút ngắn.`);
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
    const lastDay = Object.keys(S.daily || {}).filter(A.studied).sort().at(-1) || '';
    const week = [...Array(7)].map((_, i) => { const x = new Date(); x.setDate(x.getDate() - 6 + i); const k = A.dateKey(x); const r = S.history.filter(h => h.date === k); return [k, r.length ? Math.max(...r.map(h => h.overall)) : null]; });
    const data = {
      v: 1, at: Date.now(), level: L, day: d, days: days.length, theme: A.dayTheme(ws), streak: A.streakAlive(), streakLast: lastDay,
      learned: A.learned().length, due: A.due().length, hard: S.hard.length,
      next: ws.map(w => [w.h, w.p, short(w.m)]),
      last: last && { date: last.date, score: last.overall, passed: last.passed, minutes: last.minutes, day: last.day, note: (last.notes || [])[0] || '', miss: (last.miss || []).slice(0, 8).map(W).filter(Boolean) },
      week, talkDue: (S.talkReview || []).filter(x => x.due <= Date.now()).length,
    };
    fetch(S.mailHook, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(data) }).catch(() => { });
  };
  const knownCount = () => A.learned().filter(id => (S.words[id].box ?? 0) >= 4).length;
  function finish() {
    if (ctx) ctx.dead = true;
    clearInterval(timer); A.session.running = false;
    const parts = {}; STEPS.forEach(s => parts[s.key] = pct(s.key));
    let sum = 0, wt = 0; for (const s of STEPS) { const v = parts[s.key]; if (v == null) continue; const x = WEIGHT[s.key] ?? 1; sum += v * x; wt += x; }
    const overall = Math.max(0, Math.round(wt ? sum / wt : 0) - ses.skip.length * 10);
    const rep = { id: `${A.dateKey()}#${ses.level}-${ses.day}#${ses.started}`, date: A.dateKey(), level: ses.level, day: ses.day, ...(ses.own ? { own: ses.own.title } : {}), route: ses.route, kind: ses.kind || 'classic', minutes: Math.round(ses.spent / 60), parts, overall, skip: ses.skip, miss: ses.miss, exit: ses.exit, said: ses.said || 0, known: knownCount(), learned: A.learned().length, ids: (ses.ids || []).slice(0, 40), gram: todayGrammar()?.p || '' };
    rep.passed = rep.overall >= PASS;
    rep.notes = teacher(rep);
    S.history.push(rep); if (S.history.length > 400) S.history.shift();
    if (rep.passed && !ses.own) S.days[ses.level] = Math.min(Math.max(S.days[ses.level] || 1, ses.day + 1), A.plan(ses.level).length + 1); /* theo NGÀY CỦA BUỔI NÀY: máy khác đã qua ngày đó rồi thì không nhảy cóc thêm một ngày */
    S.active = null; ses = null;
    const first = S.history.filter(h => h.date === A.dateKey()).length === 1; /* bài đầu tiên trong ngày: chúc mừng giữ chuỗi */
    A.markStreak(); (S.streak ||= {}).best = Math.max(S.streak.best || 0, A.streakAlive()); save(); A.snapshot(); A.sync?.flush?.(); /* học xong buổi: đẩy lên GitHub ngay */
    $('#streak').textContent = A.streakAlive();
    showReport(rep, true); if (first) setTimeout(() => A.fun.party(A.streakAlive()), 900);
    A.syncMail(true);
    A.cloud?.saveLesson?.(rep); A.cloud?.push?.(true);
  }
  function showReport(rep, fresh) {
    const view = $('#view');
    const bar = (label, v, unit = '%') => v == null ? '' : `<div class="rbar"><span>${label}</span><div><i style="width:${v}%" class="${v >= 80 ? 'g' : v >= 60 ? 'y' : 'r'}"></i></div><b>${v}${unit}</b></div>`;
    const grade = rep.overall >= 90 ? 'A' : rep.overall >= 75 ? 'B' : rep.overall >= PASS ? 'C' : 'D';
    const route = rep.route ? routeOf(rep) : null;
    const prevKnown = [...S.history].reverse().find(h => h !== rep && h.known != null)?.known;
    /* 📦 Thu hoạch: đúng những gì mang về sau buổi học (từ mới, mẫu câu), xem lại được ngay tại báo cáo. */
    const got = (rep.ids || []).map(id => D.byId[id]).filter(Boolean), gg = rep.gram ? D.grammar.find(x => x.p === rep.gram) : null;
    const harvest = !got.length && !gg ? '' : `<h3>📦 Hôm nay bạn mang về</h3>
      ${got.length ? `<p class="small muted">${got.length} từ (chạm để nghe). ✓ đã nhớ · ↻ còn phải ôn.</p><div class="chips">${got.map(w => `<button class="chip ${rep.miss.includes(w.id) ? 'weak' : 'got'}" data-say="${esc(A.tts(w))}"><span class="han">${esc(w.h)}</span> <span class="py">${esc(w.p)}</span> ${esc(short(w.m))} ${rep.miss.includes(w.id) ? '↻' : '✓'}</button>`).join('')}</div>` : ''}
      ${gg ? `<details class="peek"><summary>🧩 Mẫu câu hôm nay: <b class="han">${esc(gg.p)}</b> · ${esc(gg.f)}</summary>${grammarCard(gg, true)}</details>` : ''}
      <p class="small muted">Không cần chép lại: các từ này tự quay lại ở phần 🔁 Ôn từ cũ vào ngày mai, rồi thưa dần cho tới khi thuộc bền.</p>`;
    /* Ý định cụ thể «khi… thì tôi nói…» giúp đem từ vừa học ra dùng ngoài đời. */
    const three = got.filter(w => w.e && w.ev).slice(0, 3), useIt = fresh && three.length ? `<h3>🗣️ Hôm nay dùng ngay 3 câu này</h3><p class="small muted">Trước khi ngủ, nói to mỗi câu một lần mà không nhìn chữ. Mai gặp lại ở phần 💬 Nói ra được.</p>${three.map(w => `<div class="wc-ex">${sayBtn(w.e)}<div><div class="han">${esc(w.e)}</div><div class="small muted">${esc(w.ev)}</div></div></div>`).join('')}` : '';
    view.innerHTML = `<div class="report card pad">
      <div class="rep-head"><div class="grade g-${grade}">${grade}</div><div><h2>Đánh giá buổi học · ${rep.own ? '📎 ' + esc(rep.own) : `Ngày ${rep.day} · HSK ${rep.level}`}</h2><p class="muted">${rep.date} · ${rep.minutes} phút${route ? ` · ${route.icon} ${route.name}` : ''} · Điểm chung <b>${rep.overall}/100</b> · 🔥 chuỗi ${A.streakAlive()} ngày</p></div></div>
      <div class="rep-kpi">
        ${rep.exit ? `<div><b>${rep.exit[0]}/${rep.exit[1]}</b><span>từ mới nhớ được ngay</span></div>` : ''}
        ${rep.known != null ? `<div><b>${rep.known}</b><span>từ đã thuộc bền${prevKnown != null && rep.known > prevKnown ? ` (+${rep.known - prevKnown})` : ''}</span></div>` : ''}
        ${rep.said ? `<div><b>${rep.said}</b><span>câu đã nói</span></div>` : ''}
        <div><b>${rep.minutes}′</b><span>học thật</span></div>
      </div>
      <div class="teacher"><div class="t-ava">👨‍🏫</div><div>${rep.notes.map(l => `<p>${esc(l)}</p>`).join('')}</div></div>
      ${A.fun.surveyHtml(rep)}
      ${STEPS.map(s => bar(s.icon + ' ' + s.name + (rep.skip.includes(s.key) ? ' <i class="small muted">(bỏ dở)</i>' : ''), rep.parts[s.key], s.key === 'shadow' ? '' : '%')).join('')}
      ${harvest}
      ${useIt}
      ${rep.miss.length ? `<h3>Từ phải học lại</h3><div class="chips">${rep.miss.map(id => D.byId[id]).filter(Boolean).map(w => `<button class="chip" data-say="${esc(A.tts(w))}"><span class="han">${esc(w.h)}</span> ${esc(short(w.m))}</button>`).join('')}</div><p class="muted small">Các từ này đã vào "Từ khó" và sẽ quay lại ở phần ôn tập.</p><button class="btn ghost" id="rep-drill">⚡ Luyện ngay ${rep.miss.length} từ này (1 phút)</button><div id="drill-box"></div>` : ''}
      <p class="${rep.passed ? 'good' : 'bad'}"><b>${rep.own ? (rep.passed ? `✅ Đạt (≥ ${PASS} điểm). Từ của bài này đã vào kho ôn tập.` : `❌ Chưa đạt ${PASS} điểm. Mở lại bài này ở 📎 Bài của tôi để học lại.`) : rep.passed ? `✅ Qua bài (≥ ${PASS} điểm). Buổi sau học ngày ${rep.day + 1}.` : `❌ Chưa qua bài (dưới ${PASS} điểm). Buổi sau học lại ngày ${rep.day}.`}</b></p>
      <div class="row"><a class="btn" href="#today" id="rep-home">Về trang Hôm nay</a></div>
      ${fresh && A.feedback?.unsent().length ? `<p class="small muted">📝 Bạn có <b>${A.feedback.unsent().length} ghi chú lỗi</b> mới chỉ nằm trong máy này. <button class="link" id="rep-fb">📤 Gửi để sửa</button></p>` : ''}</div>`;
    A.fun.surveyBind(view, rep);
    $('#rep-fb')?.addEventListener('click', () => A.feedback.open());
    $('#rep-drill')?.addEventListener('click', () => drill(rep.miss, $('#drill-box')));
    if (fresh) A.beep(rep.passed);
    $('#rep-home').onclick = e => { e.preventDefault(); if (location.hash !== '#today') window.history.replaceState(null, '', '#today'); A.go('today'); }; /* địa chỉ đã là #today thì thẻ <a> không làm gì: phải tự gọi */
  }
  A.showReport = showReport;
  /** Luyện nhanh một nhóm từ: mỗi từ phải trả lời đúng một lần (sai thì quay lại cuối). */
  async function drill(ids, box) {
    const ws = ids.map(id => D.byId[id]).filter(Boolean); if (!ws.length || !box) return;
    const qs = shuffle(ws); let n = 0;
    while (qs.length && box.isConnected) {
      const w = qs.shift();
      const ok = await ask(box, wordQ(w, MODES[n++ % 3]));
      if (!box.isConnected) return;
      if (!ok) qs.push(w);
    }
    box.innerHTML = `<p class="good"><b>✅ Xong! Cả ${ws.length} từ đều đã trả lời đúng.</b></p>`;
  }

  /* ---------- Trang Hôm nay ---------- */
  A.pages.today = {
    title: 'Hôm nay',
    render(view) {
      // Buổi dở dang: giữ lại để học tiếp (kể cả sang ngày hôm sau). Bản cũ không còn tương thích hoặc đã quá 2 ngày thì bỏ (từ đã học vẫn giữ).
      /* v65 thêm 2 phần (fun, use): buổi đang dở của bản cũ được chuyển sang, không bắt học lại. */
      if (S.active?.v === 3 && S.active.left?.length === 7) { const a = S.active, mp = [0, 1, 2, 4, 5, 6, 8], up = L => { const o = Array(9).fill(0); (L || []).forEach((x, i) => o[mp[i]] = x); return o; }; a.left = up(a.left); a.base = up(a.base); a.step = mp[a.step] ?? 0; a.kind = 'classic'; save(); }
      if (S.active && (S.active.v !== 3 || S.active.left?.length !== STEPS.length || A.dayNum() - A.dayNum(new Date(S.active.date + 'T12:00')) > 2)) { S.active = null; save(); }
      if (S.active && !S.active.own && S.active.level !== S.level) { S.active = null; save(); } /* đã đổi cấp độ: buổi dở của cấp cũ bỏ đi, không tính điểm */
      if (S.active) { ses = S.active; return home(view, true); }
      ses = null;
      home(view, false);
    },
  };
  function home(view, resumable) {
    A.syncMail();
    const L = S.level, days = A.plan(L), d = Math.min(S.days[L] || 1, days.length), finished = (S.days[L] || 1) > days.length;
    const own = resumable && S.active.own;
    const ws = own ? S.active.ids.map(id => D.byId[id]).filter(Boolean) : days[d - 1] || [];
    const todayK = A.dateKey(), todayReps = S.history.filter(h => h.date === todayK);
    const lvlIds = new Set((D.byLevel[L] || []).map(w => w.id));
    const lvlLearned = A.learned().filter(id => lvlIds.has(id)).length;
    const streak = A.streakAlive(), doneToday = A.studied(todayK);
    const last14 = [...Array(14)].map((_, i) => { const x = new Date(); x.setDate(x.getDate() - 13 + i); const k = A.dateKey(x); return { k, st: A.studied(k), ok: S.history.some(h => h.date === k && h.passed) }; });
    const lastRep = S.history.at(-1);
    const dueN = A.due().length + dueGrammar().length;
    const prev = lastTry(L, d), retry = !!prev && !prev.passed;
    const route = resumable ? routeOf(S.active) : retry ? RETRY : ROUTES[A.dayNum() % ROUTES.length];
    const oldDay = resumable && S.active.date !== todayK;
    const kind = resumable ? S.active.kind || 'classic' : retry && S.kindPick?.date !== todayK ? 'classic' : A.fun.kindOf(), K = A.fun.KINDS[kind], mins = resumable ? (S.active.base || []) : A.fun.base(kind, STEPS.map(s => s.key));
    view.innerHTML = `<div class="home">
      <section class="hero card">
        <div class="hero-main">
          <p class="eyebrow">${own ? '📎 BÀI CỦA TÔI · ' + esc(own.title) : `HSK ${L} · NGÀY ${d}/${days.length}${ws.length ? ' · ' + esc(A.dayTheme(ws)) : ''}`}</p>
          <div class="lv-pick" role="group" aria-label="Chọn cấp độ">${[1, 2, 3, 4, 5].map(n => `<button class="chip${n === L ? ' on' : ''}" data-lv="${n}" ${n === L ? 'aria-pressed="true"' : ''}>HSK ${n}</button>`).join('')}</div>
          <h2>${finished ? `🎓 Bạn đã đi hết lộ trình HSK ${L}!` : todayReps.some(h => h.passed) ? '✅ Hôm nay đã qua bài. Giữ vững!' : todayReps.length ? `❌ Hôm nay chưa đạt ${PASS} điểm. Học lại cho chắc.` : resumable ? (oldDay ? 'Buổi học hôm trước còn dở — học tiếp ngay.' : 'Buổi học đang dở — học tiếp ngay.') : `${K.icon} Hôm nay: ${K.name}`}</h2>
          <p class="route"><span>${K.icon}</span><span><b>${K.name}.</b> ${K.tip}${kind === 'classic' ? ` Trọng tâm: <b>${route.name}</b>.` : ''}</span></p>
          ${resumable || finished ? '' : `<p class="small muted" style="margin:0">Muốn học kiểu khác? Chạm để đổi:</p><div class="kinds">${Object.entries(A.fun.KINDS).map(([k, x]) => `<button class="chip${k === kind ? ' on' : ''}" data-kind="${k}">${x.icon} ${x.name}</button>`).join('')}</div>`}
          <div class="today-words">${ws.map(w => `<button class="chip han" data-say="${esc(w.h)}" title="${esc(short(w.m))}">${esc(w.h)}</button>`).join('')}</div>
          <div class="row">${finished ? `<button class="btn big" id="next-level">Lên HSK ${L + 1} ▶</button>` : resumable
            ? `<button class="btn big" id="start">▶ Học tiếp (còn ${fmt(totalLeftOf(S.active))})</button><button class="link" id="restart">Bắt đầu lại từ đầu</button>`
            : `<button class="btn big" id="start">${todayReps.some(h => h.passed) ? '▶ Học thêm một buổi' : retry ? '▶ Học lại ngày ' + d : '▶ Bắt đầu học 50 phút'}</button>`}${resumable ? '' : '<button class="btn ghost" id="own-lesson" title="Tạo buổi học từ ảnh chụp, file hoặc đoạn văn của bạn">📎 Học bài của tôi</button>'}</div>
          <p class="muted small">${STEPS.map((s, i) => mins[i] ? `${s.key === 'fun' ? K.icon + ' ' + K.name : s.icon + ' ' + s.name} ${Math.round(mins[i] / 60)}′` : '').filter(Boolean).join(' → ')} → 👨‍🏫 chấm điểm (qua bài: ≥ ${PASS}).</p>
        </div>
        <div class="hero-side">
          <div class="streak-big"><span>🔥</span><b>${streak}</b><small>ngày liên tiếp${S.streak?.best > streak ? ` · kỷ lục ${S.streak.best}` : ''}</small></div>
          <div class="dots">${last14.map(x => `<i class="${x.ok ? 'ok' : x.st ? 'half' : ''}" title="${x.k}${x.ok ? ' · qua bài' : x.st ? ' · có học' : ''}"></i>`).join('')}</div>
          <p class="small muted">${doneToday ? '✓ Hôm nay đã tính là ngày học.' : streak ? `⏳ Còn <b>${A.fun.untilMidnight()}</b> để giữ chuỗi. Qua 24:00 mà chưa xong bài nào là về 0.` : 'Chuỗi đang là 0. Học xong một bài hôm nay là bắt đầu chuỗi mới.'}</p>
        </div>
      </section>
      ${A.fun.watchHtml()}
      ${S.tune && Date.now() - S.tune.at < 3 * 864e5 ? `<section class="card pad"><b>🔧 App vừa chỉnh theo cảm nhận tuần qua của bạn</b><p class="small">${S.tune.lines.map(esc).join(' ')}</p></section>` : ''}
      <section class="stats">
        <div class="card stat"><b>${lvlLearned}/${lvlIds.size}</b><span>từ HSK ${L} đã học</span><div class="mini"><i style="width:${100 * lvlLearned / Math.max(1, lvlIds.size)}%"></i></div></div>
        <div class="card stat"><b>${dueN}</b><span>mục đến hạn ôn</span></div>
        <div class="card stat"><b>${knownCount()}</b><span>từ đã thuộc bền</span></div>
        <div class="card stat"><b>${A.fun.canSay()}</b><span>từ tự nói ra được</span></div>
      </section>
      ${lastRep ? `<section class="card pad"><h3>Lời giáo viên buổi gần nhất (${lastRep.date}, ${lastRep.overall}/100)</h3><div class="teacher"><div class="t-ava">👨‍🏫</div><div>${lastRep.notes.slice(0, 3).map(l => `<p>${esc(l)}</p>`).join('')}</div></div><button class="link" id="see-rep">Xem đầy đủ</button> · <button class="link" id="see-hist">Lịch sử các buổi</button></section>` : `<section class="card pad"><h3>Cách học hiệu quả nhất</h3><ul class="tips"><li>Học cùng một khung giờ mỗi ngày. Đều quan trọng hơn nhiều.</li><li>Luôn đọc to: từ, câu ví dụ, câu mẫu. Không đọc to = không nhớ.</li><li>Dưới ${PASS} điểm thì buổi sau học lại ngày đó (phần yếu được thêm giờ).</li><li>Mỗi ngày một kiểu bài: bài nền, xem phim, ngày nói, truyện cười, ngày chơi.</li><li>Dùng Chrome hoặc Edge trên máy tính để có micro và giọng đọc tốt nhất.</li></ul></section>`}
    </div>`;
    const go = () => { if (!resumable) { S.active = newSession(); save(); } ses = S.active; renderSession(view); };
    $('#start')?.addEventListener('click', go);
    $('#restart')?.addEventListener('click', () => { if (confirm('Bỏ buổi đang dở và bắt đầu lại từ đầu? (Từ đã học vẫn được giữ.)')) { S.active = null; save(); resumable = false; go(); } });
    $('#next-level')?.addEventListener('click', () => { S.level = Math.min(5, L + 1); save(); A.go('today'); });
    $('#own-lesson')?.addEventListener('click', () => A.ownLesson?.open());
    A.sync?.homeCard?.(view.firstElementChild);
    A.fun.watchBind(view);
    view.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { S.kindPick = { date: A.dateKey(), kind: b.dataset.kind }; save(); home(view, false); });
    /* Chọn lại cấp độ ngay tại đây (bấm nhầm HSK 1 thì đổi sang HSK 2 một chạm). Buổi đang dở của cấp cũ được bỏ, không tính điểm. */
    view.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => {
      const n = +b.dataset.lv; if (n === S.level && !own) return;
      if (S.active && !confirm(`Đổi sang HSK ${n}?\n\nBuổi ${own ? '«' + own.title + '»' : 'HSK ' + S.active.level} đang dở sẽ được bỏ, KHÔNG tính điểm. Từ đã học vẫn giữ.`)) return;
      S.active = null; ses = null; S.level = n; save(); A.go('today');
    });
    $('#see-rep')?.addEventListener('click', () => showReport(lastRep));
    $('#see-hist')?.addEventListener('click', history);
  }
  const totalLeftOf = a => a.left.reduce((x, y) => x + y, 0);
  function history() {
    const rows = [...S.history].reverse().slice(0, 60);
    const box = A.modal(`<h2>Lịch sử học</h2><table class="hist"><tr><th>Ngày</th><th>Bài</th><th>Phút</th><th>Điểm</th><th></th></tr>${rows.map((r, i) => `<tr><td>${r.date}</td><td>${r.own ? '📎 ' + esc(r.own) : `HSK ${r.level} · ngày ${r.day}`}${r.route ? ' · ' + routeOf(r).icon : ''}</td><td>${r.minutes}</td><td><b class="${r.overall >= 85 ? 'good' : r.overall >= PASS ? '' : 'bad'}">${r.overall}</b></td><td><button class="link" data-i="${S.history.length - 1 - i}">Xem</button></td></tr>`).join('')}</table>`);
    box.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { A.closeModal(); showReport(S.history[+b.dataset.i]); });
  }
})();
