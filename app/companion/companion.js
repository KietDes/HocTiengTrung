/* AI Chinese Companion · trang "Trợ lý AI" (#ai): nói chuyện với nhân vật chibi cô Vương, báo cáo cuối buổi.
   Giao diện: MỘT nút để nói ngay; nhân vật ở giữa đổi nét mặt theo trạng thái (nghe / nghĩ / nói); lời cô hiện như PHỤ ĐỀ bên dưới
   (không phải khung tin nhắn); toàn bộ đoạn hội thoại nằm trong 📜; mọi tùy chỉnh gom vào ⚙️.
   Hội thoại (Tự do / Cô giáo / Đóng vai): AI trả lời dạng stream, câu nào xong thì đọc ngay và hiện phụ đề ngay.
   Bài có kịch bản (Phát âm / Phản xạ / HSK): ứng dụng chấm bằng số đo thật, AI tạo đề và nhận xét. */
(() => {
  'use strict';
  const A = window.App, { $, esc, S, save, D, sleep, shuffle } = A, B = A.brain, V = A.voice;
  const MODES = B.MODES, SCEN = B.SCEN;
  let token = 0, phase = 'idle', mt = null, hist = [], cur = null, lastZh = '', replayN = 0, sayQ = Promise.resolve(), stopBarge = () => { }, clock = null;
  const alive = t => t === token && document.body.contains($('#c-stage'));
  const rate = () => S.comp.rate || 0.9;
  // Im lặng bao lâu thì coi là bạn đã nói xong (giây). Chạm nút để gửi ngay không cần chờ.
  const PAUSES = [2, 3, 5, 8];
  const pause = () => S.comp.pause ?? 5;
  addEventListener('hashchange', () => { token++; V.cancelHear(true); A.stopListen(); stopBarge(); clearInterval(clock); document.body.classList.remove('in-room'); });
  /* App ra nền (khóa màn hình, chuyển app): dừng nói, dừng nghe, trả micro. Hội thoại tự do dừng ở "Chạm để nói tiếp" để quay lại là nói tiếp được. */
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || !$('#c-stage')) return;
    A.stopSpeak(); stopBarge(); V.cancelHear(true); A.stopListen();
    if (cur && ['free', 'teacher', 'roleplay'].includes(cur.mode) && ['speak', 'listen', 'vi'].includes(phase)) { token++; sayQ = Promise.resolve(); setPhase('wait', 'Chạm để nói tiếp'); }
  });

  /* ---------- Nhân vật chibi cô Vương (SVG tự vẽ, đổi trạng thái bằng class: idle | wait | listen | vi | think | speak | done | hello) ----------
     Nhân bản sang ngôn ngữ khác: đổi kiểu tóc / trang phục / màu ở đây, giữ nguyên tên class để hiệu ứng vẫn chạy. */
  const chibi = () => `<svg class="chibi" viewBox="0 0 200 232" aria-hidden="true">
    <ellipse cx="100" cy="224" rx="44" ry="6" fill="rgba(0,0,0,.13)"/>
    <g class="ch-body">
      <rect x="83" y="194" width="12" height="22" rx="6" fill="#ffe0c7"/><rect x="105" y="194" width="12" height="22" rx="6" fill="#ffe0c7"/>
      <ellipse cx="87" cy="218" rx="11" ry="6" fill="#12305f"/><ellipse cx="113" cy="218" rx="11" ry="6" fill="#12305f"/>
      <path d="M74 150 Q100 138 126 150 L137 199 Q100 211 63 199 Z" fill="#0a6cf0"/>
      <path d="M63 199 Q100 211 137 199 L136 193 Q100 204 64 193 Z" fill="#ffc400"/>
      <path d="M87 145 L100 159 L113 145 Q100 140 87 145Z" fill="#fff"/>
      <path d="M100 159 Q108 166 104 176" stroke="#ffc400" stroke-width="2.5" fill="none" stroke-linecap="round"/><circle cx="104" cy="177" r="3.2" fill="#ffc400"/>
      <g class="ch-arm-l"><path d="M79 158 Q60 164 55 181" stroke="#0a6cf0" stroke-width="13" stroke-linecap="round" fill="none"/><circle cx="54" cy="185" r="7.5" fill="#ffe0c7"/></g>
      <g class="ch-arm-r"><path d="M121 158 Q140 164 145 181" stroke="#0a6cf0" stroke-width="13" stroke-linecap="round" fill="none"/><circle cx="146" cy="185" r="7.5" fill="#ffe0c7"/></g>
    </g>
    <g class="ch-head">
      <circle cx="44" cy="38" r="21" fill="#2b2233"/><circle cx="156" cy="38" r="21" fill="#2b2233"/>
      <ellipse cx="100" cy="86" rx="67" ry="62" fill="#2b2233"/>
      <path d="M52 50 l-13 4 l9 9 z" fill="#ff5a5f"/><path d="M148 50 l13 4 l-9 9 z" fill="#ff5a5f"/><circle cx="55" cy="52" r="5.5" fill="#ff5a5f"/><circle cx="145" cy="52" r="5.5" fill="#ff5a5f"/>
      <ellipse cx="100" cy="94" rx="56" ry="50" fill="#ffe0c7"/>
      <path d="M43 92 Q44 40 100 36 Q156 40 157 92 Q146 64 122 58 Q116 72 98 76 Q100 66 94 58 Q62 62 43 92Z" fill="#2b2233"/>
      <g class="ch-eyes"><ellipse cx="77" cy="100" rx="9" ry="12" fill="#2b2233"/><circle cx="80.5" cy="95" r="3.6" fill="#fff"/><circle cx="74" cy="104" r="1.8" fill="#fff"/><ellipse cx="123" cy="100" rx="9" ry="12" fill="#2b2233"/><circle cx="126.5" cy="95" r="3.6" fill="#fff"/><circle cx="120" cy="104" r="1.8" fill="#fff"/></g>
      <g class="ch-happy" fill="none" stroke="#2b2233" stroke-width="4.5" stroke-linecap="round"><path d="M67 103 Q77 90 87 103"/><path d="M113 103 Q123 90 133 103"/></g>
      <ellipse cx="62" cy="116" rx="9" ry="5" fill="#ff9aa2" opacity=".65"/><ellipse cx="138" cy="116" rx="9" ry="5" fill="#ff9aa2" opacity=".65"/>
      <path class="ch-smile" d="M90 119 Q100 129 110 119" stroke="#b5475a" stroke-width="3.6" fill="none" stroke-linecap="round"/>
      <ellipse class="ch-talk" cx="100" cy="122" rx="8.5" ry="6.5" fill="#b5475a"/>
      <ellipse class="ch-oh" cx="100" cy="122" rx="4.5" ry="4.5" fill="#b5475a"/>
    </g>
    <g class="ch-think" fill="#fff" stroke="#c9d6ea" stroke-width="2"><circle cx="160" cy="62" r="4"/><circle cx="171" cy="48" r="6"/><ellipse cx="176" cy="24" rx="20" ry="14"/><g stroke="none" fill="#0a6cf0"><circle cx="167" cy="24" r="3"/><circle cx="176" cy="24" r="3"/><circle cx="185" cy="24" r="3"/></g></g>
    <g class="ch-wave" fill="none" stroke="#0f9d58" stroke-width="4" stroke-linecap="round"><path d="M166 104 q8 12 0 24"/><path d="M177 96 q13 20 0 40"/></g>
    <g class="ch-ear" fill="none" stroke="#ff5a5f" stroke-width="4" stroke-linecap="round"><path d="M34 104 q-8 12 0 24"/><path d="M23 96 q-13 20 0 40"/></g>
  </svg>`;
  A.chibi = chibi;

  /* ---------- Màn chính: một nút để nói ngay ---------- */
  const SHORT = { teacher: 'Học với cô', roleplay: 'Đóng vai', pron: 'Phát âm', quick: 'Phản xạ', hsk: 'Thi nói HSK' };
  A.pages.ai = {
    title: 'Trợ lý AI',
    render(view) {
      token++; clearInterval(clock); document.body.classList.remove('in-room');
      const nx = B.nextLesson(), m = B.mem(), aiOn = !!S.ai.key, name = m.profile?.name || '';
      const sugg = nx.mode !== 'free' && MODES[nx.mode];
      view.innerHTML = `<div class="c-home">
        <div class="card c-hero">
          <div class="chibi-wrap hello">${chibi()}</div>
          <h2>Chào ${esc(name || 'bạn')}! Mình nói chuyện nhé?</h2>
          <p class="muted small">${aiOn ? 'Bạn nói — cô Vương nghe, trả lời bằng giọng nói và sửa lỗi nhẹ nhàng.' : 'Chưa bật AI: cô nói theo kịch bản soạn sẵn của chủ đề bạn chọn.'}</p>
          <button class="btn big c-talk" id="c-talk">🎙 Nói chuyện ngay</button>
          ${aiOn ? '' : '<button class="link" id="c-key">⚡ Bật AI để cô trả lời theo ý bạn (miễn phí với Groq)</button>'}
        </div>
        <div class="c-quick">${Object.keys(SHORT).map(k => `<button class="c-q" data-mode="${k}" title="${esc(MODES[k].sub)}"><span>${MODES[k].icon}</span><b>${SHORT[k]}</b></button>`).join('')}</div>
        ${sugg ? `<button class="card c-sugg" id="c-go-next"><span class="c-sugg-ic">${sugg.icon}</span><span><span class="muted small">GỢI Ý HÔM NAY</span><br><b>${SHORT[nx.mode] || sugg.name}${nx.topic ? ` · ${esc(SCEN[nx.topic]?.name || nx.topic)}` : ''}</b>${nx.why ? `<br><span class="small muted">${esc(nx.why)}</span>` : ''}</span><span class="c-sugg-go">▶</span></button>` : ''}
        <div class="c-foot small"><button class="link" id="c-opts">⚙️ Cài đặt trò chuyện</button>${!m.placedAt ? '<a href="#progress">🧭 Kiểm tra trình độ</a>' : `<span class="muted">Trình độ ước lượng HSK ${m.levelEst.toFixed(1)}</span>`}</div>
      </div>`;
      $('#c-talk').onclick = () => setup('free');
      view.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => setup(b.dataset.mode));
      if (sugg) $('#c-go-next').onclick = () => setup(nx.mode, nx.topic);
      $('#c-opts').onclick = () => openOpts();
      if ($('#c-key')) $('#c-key').onclick = () => openOpts(true);
    },
  };

  /* ---------- ⚙️ Cài đặt trò chuyện (một bảng duy nhất, mở được cả khi đang nói) ---------- */
  function openOpts(keyOpen) {
    const eng = V.engine();
    const box = A.modal(`<h3>⚙️ Cài đặt trò chuyện</h3>
      <div class="c-opts">
        <label class="c-opt"><input type="checkbox" id="o-auto" ${S.talk.auto ? 'checked' : ''}><span><b>Rảnh tay</b><small>Cô nói xong tự bật micro, không cần chạm</small></span></label>
        <label class="c-opt"><input type="checkbox" id="o-hide" ${S.comp.hide ? 'checked' : ''}><span><b>Luyện nghe</b><small>Che chữ phụ đề, chạm mới hiện</small></span></label>
        <label class="c-opt"><input type="checkbox" id="o-barge" ${S.comp.barge ? 'checked' : ''} ${V.canRecord ? '' : 'disabled'}><span><b>Ngắt lời bằng giọng nói</b><small>Cần đeo tai nghe</small></span></label>
        <div class="c-opt col"><b>Tốc độ cô nói</b><div class="seg" id="o-rate">${[0.6, 0.75, 0.9, 1, 1.15].map(v => `<button data-v="${v}" class="${Math.abs(v - rate()) < 0.01 ? 'on' : ''}">${v}×</button>`).join('')}</div></div>
        <div class="c-opt col"><b>Cô chờ bạn im lặng bao lâu rồi mới trả lời</b><div class="seg" id="o-pause">${PAUSES.map(v => `<button data-v="${v}" class="${v === pause() ? 'on' : ''}">${v} giây</button>`).join('')}</div></div>
        <div class="c-opt col"><b>Nhận giọng nói</b><select id="o-stt" class="input"><option value="auto">Tự động (đang dùng: ${eng === 'whisper' ? 'Whisper' : eng === 'browser' ? 'trình duyệt' : 'không có — gõ phím'})</option><option value="browser" ${A.hasMic ? '' : 'disabled'}>Trình duyệt (nhanh, có chữ tạm)</option><option value="whisper" ${V.whisperReady() ? '' : 'disabled'}>Whisper (chính xác, chạy cả iPhone)</option></select></div>
      </div>
      ${$('#c-stage') ? '<div class="row"><button class="btn ghost" id="o-type">⌨️ Gõ phím thay vì nói</button></div>' : ''}
      <details class="c-keybox" ${keyOpen || !S.ai.key ? 'open' : ''}><summary><b>${S.ai.key ? `AI đang dùng: ${esc(A.aiLabel(S.ai))}` : '⚡ Bật AI: dán khóa Claude hoặc Groq (miễn phí)'}</b></summary><div id="c-ai"></div></details>`, 'c-sheet');
    box.querySelector('#o-stt').value = S.comp.stt;
    if (box.querySelector('#o-type')) box.querySelector('#o-type').onclick = () => { A.closeModal(); if ($('#c-typerow')?.hidden) $('#c-type').click(); else $('#c-text')?.focus(); };
    box.querySelector('#o-auto').onchange = e => { S.talk.auto = e.target.checked; save(); };
    box.querySelector('#o-hide').onchange = e => { S.comp.hide = e.target.checked; save(); };
    box.querySelector('#o-barge').onchange = e => { S.comp.barge = e.target.checked; save(); };
    box.querySelector('#o-stt').onchange = e => { S.comp.stt = e.target.value; save(); };
    const seg = (id, set) => box.querySelectorAll(`#${id} button`).forEach(b => b.onclick = () => { box.querySelectorAll(`#${id} button`).forEach(c => c.classList.toggle('on', c === b)); set(+b.dataset.v); save(); });
    seg('o-rate', v => S.comp.rate = v); seg('o-pause', v => S.comp.pause = v);
    A.aiPanel(box.querySelector('#c-ai'), () => { A.closeModal(); if (!$('#c-stage')) A.go('ai'); });
  }

  /* ---------- Chọn nhanh nội dung: chạm một lựa chọn là vào nói luôn (không còn màn chuẩn bị riêng) ---------- */
  const FOCUS = ['Từ vựng theo chủ đề công việc', 'Một mẫu ngữ pháp HSK ' + S.level, 'Lượng từ hay dùng', 'Phân biệt 了 / 过 / 着', 'Bổ ngữ kết quả', 'Cách nói lịch sự khi làm việc'];
  function setup(mode, preset) {
    if (!MODES[mode]) mode = 'free';
    S.comp.mode = mode; save();
    if (mode === 'quick' || (preset != null && preset !== '')) return start(mode, preset || '');
    if (mode === 'free') return topicSheet(t => { if (location.hash !== '#ai') { location.hash = '#ai'; setTimeout(() => start('free', t), 60); } else start('free', t); });
    const x = MODES[mode], needAI = ['teacher', 'roleplay'].includes(mode) && !S.ai.key, errs = B.topErrors(3);
    if (needAI) { const b = A.modal(`<h3>${x.icon} ${x.name}</h3><p>Kiểu luyện này cần AI để cô trả lời theo ý bạn.</p><div class="row"><button class="btn" id="n-key">⚡ Bật AI (miễn phí với Groq)</button><button class="btn ghost" data-close>Để sau</button></div>`, 'c-sheet'); b.querySelector('#n-key').onclick = () => openOpts(true); return; }
    const pick = (t, label, cls = '') => `<button class="c-pick ${cls}" data-topic="${esc(t)}">${label}</button>`;
    let body = '';
    if (mode === 'teacher') body = `<p class="muted small">Chạm một nội dung để bắt đầu ngay, hoặc gõ điều bạn muốn hỏi.</p><div class="c-picks">${errs.length ? pick('Sửa các lỗi tôi hay mắc: ' + errs.map(e => e.right).join(' / '), `🔁 Lỗi tôi hay mắc (${errs.length})`, 'hot') : ''}${pick('', '✨ Cô chọn giúp')}${FOCUS.map(t => pick(t, t)).join('')}</div>
      <div class="row c-ask"><input class="input" id="c-topic" placeholder='Ví dụ: phân biệt 想 và 要'><button class="btn" id="c-start">Hỏi cô</button></div>`;
    if (mode === 'roleplay') body = `<p class="muted small">Chạm một tình huống. Cô đóng vai, bạn hoàn thành nhiệm vụ.</p><div class="c-picks one">${Object.entries(SCEN).map(([k, s]) => pick(k, `<b>${s.name}</b><small>Nhiệm vụ: ${s.goal}</small>`)).join('')}</div>`;
    if (mode === 'pron') body = `<p class="muted small">Đọc to theo cô. Máy chấm từng chữ, chỉ ra chữ sai thanh điệu, phụ âm đầu hay vần.</p><div class="c-picks">${['Từ đang học', 'Câu ví dụ HSK ' + S.level, 'Âm tôi hay sai'].map(t => pick(t, t)).join('')}</div>`;
    if (mode === 'hsk') { const est = Math.min(6, Math.max(1, Math.round(B.mem().levelEst))); body = `<p class="muted small">Mô phỏng thi nói (HSKK): nghe và nhắc lại · nghe câu hỏi và trả lời · từ HSK 3 có nói theo chủ đề. Chạm cấp muốn thi.</p><div class="c-picks six">${[1, 2, 3, 4, 5, 6].map(l => pick(String(l), `HSK ${l}`, l === est ? 'hot' : '')).join('')}</div>`; }
    const box = A.modal(`<h3>${x.icon} ${x.name}</h3>${body}`, 'c-sheet');
    const go = t => { A.closeModal(); if (location.hash !== '#ai') { location.hash = '#ai'; setTimeout(() => start(mode, t), 60); } else start(mode, t); };
    box.querySelectorAll('[data-topic]').forEach(b => b.onclick = () => go(b.dataset.topic));
    if (box.querySelector('#c-start')) { const send = () => go(box.querySelector('#c-topic').value.trim()); box.querySelector('#c-start').onclick = send; box.querySelector('#c-topic').onkeydown = e => { if (e.key === 'Enter') send(); }; }
  }

  /* ---------- Phòng trò chuyện: nhân vật + phụ đề ---------- */
  const PH = { idle: ['▶', 'Bắt đầu'], think: ['', 'Cô đang nghĩ…'], speak: ['✋', 'Cô đang nói · chạm để ngắt lời'], listen: ['', 'Đang nghe… nói xong thì chạm để gửi'], wait: ['🎤', 'Chạm để nói'], vi: ['🇻🇳', 'Nói tiếng Việt điều bạn muốn nói'], done: ['✓', 'Xong'] };
  function setPhase(p, msg) {
    phase = p; const o = $('#c-orb'); if (!o) return;
    o.className = 'c-orb ' + p; $('#c-orb-ic').textContent = PH[p][0];
    $('#c-label').textContent = msg || (p === 'wait' && micDead ? 'Gõ câu trả lời bên dưới' : PH[p][1]); /* không có micro thì đừng bảo "Chạm để nói" */
    const c = $('#c-chibi'); if (c) c.className = 'chibi-wrap ' + p;
    if (p !== 'speak') { stopBarge(); stopBarge = () => { }; }
  }
  /* Trò chuyện tự do: NGƯỜI HỌC chọn chủ đề (trước khi nói, và đổi bất cứ lúc nào bằng cách chạm tên chủ đề ở đầu màn hình). */
  const TALK_TOPICS = [['🍜', 'Ăn uống'], ['👨‍👩‍👧', 'Gia đình'], ['💼', 'Công việc'], ['🎬', 'Sở thích, cuối tuần'], ['✈️', 'Học tiếng Trung, du lịch']];
  function topicSheet(done, now) {
    const box = A.modal(`<h3>🎯 Bạn muốn nói về chuyện gì?</h3><p class="muted small">Cô nói theo chủ đề bạn chọn và ở lại chủ đề đó. Muốn đổi thì chạm tên chủ đề ở đầu màn hình.</p>
      <div class="c-picks">${TALK_TOPICS.map(([ic, t]) => `<button class="c-pick${now === t ? ' hot' : ''}" data-topic="${esc(t)}">${ic} ${esc(t)}</button>`).join('')}<button class="c-pick" data-topic="">✨ Tùy cô</button></div>
      ${S.ai.key ? `<div class="row c-ask"><input class="input" id="c-topic" placeholder="Chủ đề khác: bóng đá, mua nhà, chuyện hôm nay…"><button class="btn" id="c-start">Nói chuyện</button></div>` : `<p class="small muted">Chưa bật AI: cô nói theo kịch bản soạn sẵn của 5 chủ đề trên. Bật AI (⚙️) để nói về bất cứ chuyện gì và cô đáp đúng ý bạn.</p>`}`, 'c-sheet');
    const go = t => { A.closeModal(); done(t); };
    box.querySelectorAll('[data-topic]').forEach(b => b.onclick = () => go(b.dataset.topic));
    if (box.querySelector('#c-start')) { const send = () => { const v = box.querySelector('#c-topic').value.trim(); if (v) go(v); }; box.querySelector('#c-start').onclick = send; box.querySelector('#c-topic').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') send(); }; }
  }
  function switchTopic(tp) {
    if (!cur || cur.mode !== 'free' || !$('#c-stage')) return;
    cur.topic = tp; const lb = $('#c-topic-lb'); if (lb) lb.textContent = `🎯 ${tp || 'Tùy cô'} ▾`;
    A.stopSpeak(); sayQ = Promise.resolve(); V.stopHear();
    aiTurn(`(ĐỔI CHỦ ĐỀ) Mình muốn chuyển sang nói về: ${tp || 'chủ đề cô chọn'}.`, ++token);
  }
  function frame(mode, topic) {
    const x = MODES[mode];
    msgN = 0; aiSinceMe = 0;
    document.body.classList.add('in-room');
    $('#view').innerHTML = `<div class="card c-room">
      <div class="c-top"><button class="btn ghost sm" id="c-end" title="Kết thúc và xem nhận xét">✕ Xong</button>${mode === 'free' ? `<button class="c-title c-title-btn" id="c-topic-btn" title="Đổi chủ đề"><b>${x.icon} Trò chuyện</b><span class="small" id="c-topic-lb">🎯 ${esc(topic || 'Tùy cô')} ▾</span></button>` : `<div class="c-title"><b>${x.icon} ${esc(SHORT[mode] || 'Trò chuyện')}</b><span class="muted small">${esc(SCEN[topic]?.name || (mode === 'hsk' ? 'HSK ' + topic : topic || ''))}</span></div>`}<span class="c-clock small muted" id="c-clock">0:00</span>
        <button class="icon" id="c-type" title="Gõ phím thay vì nói" aria-label="Gõ phím">⌨️</button><button class="icon" id="c-hist-btn" title="Xem lại cả đoạn hội thoại" aria-label="Đoạn hội thoại">📜</button><button class="icon" id="c-opt" title="Cài đặt trò chuyện" aria-label="Cài đặt">⚙️</button></div>
      <div class="c-scene" id="c-scene">
        <div class="chibi-wrap idle" id="c-chibi">${chibi()}</div>
        <div class="c-you" id="c-you"></div>
        <div class="c-sub" id="c-sub" aria-live="polite"></div>
        <div class="c-hist" id="c-hist" hidden><div class="c-hist-head"><b>📜 Đoạn hội thoại</b><button class="btn ghost sm" id="c-hist-x">Đóng</button></div><div class="c-log" id="c-log"></div></div>
      </div>
      <p class="small center" id="c-status"></p>
      <div class="row" id="c-typerow" hidden><input class="input" id="c-text" placeholder="Gõ tiếng Trung — hoặc tiếng Việt nếu bí…" style="flex:1"><button class="btn" id="c-send">Gửi</button></div>
      <div class="c-stage" id="c-stage">
        <button class="c-act" id="c-help" title="Không biết nói: nói tiếng Việt, cô dạy câu đó"><span>🙋</span>Bí rồi</button>
        <div class="c-mid"><button class="c-orb idle" id="c-orb" aria-label="Nút nói"><span class="c-ring"></span><span id="c-orb-ic">▶</span></button><div class="small muted" id="c-label">Bắt đầu</div></div>
        <button class="c-act" id="c-replay" title="Nghe lại câu cô vừa nói (bấm 2 lần: chậm hơn)"><span>🔁</span>Nghe lại</button>
      </div></div>`;
    const t0 = Date.now(); clock = setInterval(() => { const c = $('#c-clock'); if (c) c.textContent = A.fmt((Date.now() - t0) / 1000); else clearInterval(clock); }, 1000);
    $('#c-end').onclick = () => finish(mode, cur?.topic ?? topic);
    if ($('#c-topic-btn')) $('#c-topic-btn').onclick = () => topicSheet(switchTopic, cur?.topic);
    $('#c-replay').onclick = () => { if (!lastZh) return; replayN++; A.speak(lastZh, replayN > 1 ? Math.max(0.6, rate() - 0.2) : rate()); setTimeout(() => replayN = 0, 4000); };
    $('#c-opt').onclick = () => openOpts();
    const showHist = on => { // 📜 gồm cả các câu đang hiện trên sân khấu (bản sao tạm, xóa khi đóng)
      const l = $('#c-log'); l.querySelectorAll('.tmp').forEach(x => x.remove()); $('#c-hist').hidden = !on; if (!on) return;
      [...$('#c-you').children, ...$('#c-sub').children].filter(x => !x.classList.contains('typing')).sort((a, b) => a.dataset.n - b.dataset.n).forEach(x => { const c = x.cloneNode(true); c.classList.add('tmp'); c.classList.remove('veil'); l.appendChild(c); });
      l.scrollTop = l.scrollHeight;
    };
    $('#c-hist-btn').onclick = () => showHist($('#c-hist').hidden); $('#c-hist-x').onclick = () => showHist(false);
    $('#c-type').onclick = () => { const r = $('#c-typerow'); r.hidden = !r.hidden; if (!r.hidden) { V.stopHear(); token++; setPhase('wait', 'Gõ bên dưới'); $('#c-text').focus(); } };
    $('#c-text').onkeydown = e => { if (e.key === 'Enter') $('#c-send').click(); };
  }
  const status = h => { const s = $('#c-status'); if (s) s.innerHTML = h; };

  /* Phụ đề: câu mới nhất của cô nằm ở #c-sub, câu mới nhất của bạn ở #c-you (phía trên, chữ nhỏ). Câu cũ chuyển vào 📜 theo đúng thứ tự (data-n). */
  let msgN = 0, aiSinceMe = 0;
  function toLog(el) { const log = $('#c-log'); if (!log) return; if (!el.innerHTML.trim() || el.classList.contains('typing')) return el.remove(); el.classList.remove('veil'); const nx = [...log.children].find(c => +c.dataset.n > +el.dataset.n); log.insertBefore(el, nx || null); }
  function addMsg(role, o = {}) {
    const slot = $(role === 'me' ? '#c-you' : '#c-sub'); if (!slot) return document.createElement('div');
    const d = document.createElement('div'); d.dataset.n = ++msgN; d.className = 'msg ' + role + (role === 'ai' && S.comp.hide && o.zh ? ' veil' : '');
    if (role === 'me') d.innerHTML = o.html || `<div class="han">${esc(o.zh)}</div>${o.note ? `<div class="small muted">${o.note}</div>` : ''}`;
    else d.innerHTML = `${o.explain || o.help ? `<div class="help">🇻🇳 ${esc(o.explain || o.help)}</div>` : ''}${o.zh ? `<div class="han zh">${esc(o.zh)}</div>` : ''}${o.py ? `<div class="py">${esc(o.py)}</div>` : ''}${o.vi ? `<div class="vi muted">${esc(o.vi)}</div>` : ''}${o.fix ? `<div class="fix">✏️ ${esc(o.fix)}</div>` : ''}${o.natural ? `<div class="nat">🌿 Người bản xứ hay nói: ${esc(o.natural)}</div>` : ''}${o.news?.length ? `<div class="chips">${o.news.map(w => `<button class="chip sm" data-say="${esc(w[0])}"><span class="han">${esc(w[0])}</span> ${esc(w[1] || '')} · ${esc(w[2] || '')} <span class="good">＋</span></button>`).join('')}</div>` : ''}${o.done ? `<div class="good"><b>🎯 ${esc(o.done)}</b></div>` : ''}${o.note ? `<div class="small muted">${o.note}</div>` : ''}`;
    if (role === 'ai') d.onclick = e => { const c = e.target.closest('[data-say]'); if (c) return A.speak(c.dataset.say, rate()); if (d.classList.contains('veil')) return d.classList.remove('veil'); if (o.zh) A.speak(o.zh, rate()); };
    [...slot.children].forEach(toLog);
    if (role === 'me') aiSinceMe = 0; else if (!o._typing && ++aiSinceMe >= 2) [...$('#c-you').children].forEach(toLog); // câu bạn nói chỉ ở lại cho tới khi cô đáp xong
    slot.appendChild(d); slot.scrollTop = 0; return d;
  }
  const typing = () => { const d = addMsg('ai', { _typing: true }); d.classList.add('typing'); d.classList.remove('veil'); d.innerHTML = '<i></i><i></i><i></i>'; d.onclick = null; return d; };
  function say(text, t, lang, r) {
    if (!text) return sayQ;
    if (lang !== 'vi') lastZh = text;
    sayQ = sayQ.then(async () => {
      if (!alive(t)) return;
      setPhase('speak');
      stopBarge(); stopBarge = V.bargeIn(() => { if (alive(t) && phase === 'speak') interrupt(); });
      await A.speak(lang === 'vi' ? viOnly(text) : text, lang === 'vi' ? 1 : r || rate(), lang);
    });
    return sayQ;
  }
  // Giọng Việt đọc chữ Hán rất kỳ: bỏ phần chữ Hán khỏi lời giảng tiếng Việt.
  const viOnly = s => String(s).replace(/[（(][^)）]*[\u4e00-\u9fff][^)）]*[)）]/g, '').replace(/[\u4e00-\u9fff，。！？、；：“”]+/g, ' … ').replace(/(\s*…\s*)+/g, ' … ').trim();

  function newMetrics() { return { start: Date.now(), turns: [], help: 0, latency: [], pron: [], logs: [], words: [], mems: [] }; }

  /* ---------- Bắt đầu ---------- */
  async function start(mode, topic) {
    token++; mt = newMetrics(); hist = []; cur = { mode, topic }; lastZh = ''; sayQ = Promise.resolve(); micDead = !V.engine(); typedWait = null; lastHint = null; silent = 0; idleHelp = 0;
    frame(mode, topic);
    const t = token;
    $('#c-send').onclick = () => { const v = $('#c-text').value.trim(); if (!v) return; $('#c-text').value = ''; if (typedWait) return typedWait(v); if (!['free', 'teacher', 'roleplay'].includes(mode)) return; if (A.hanOnly(v).length) userSays(v, {}); else help(v); };
    if (['free', 'teacher', 'roleplay'].includes(mode)) {
      $('#c-orb').onclick = orbTap;
      $('#c-help').onclick = () => askVi();
      if (mode === 'free') await review(t);
      if (!alive(t)) return;
      const name = B.mem().profile.name;
      const open = mode === 'free' ? `(BẮT ĐẦU) Chào ${name} thật tự nhiên (nếu bộ nhớ có chuyện buổi trước thì hỏi thăm ngắn). ${topic ? `Người học đã CHỌN chủ đề: «${topic}». Mở đầu bằng một điều thật của bạn về chủ đề này (một câu ngắn), rồi mời họ kể chuyện của họ.` : 'Người học để bạn chọn: kể một chuyện nhỏ hôm nay của bạn rồi hỏi lại họ, hoặc hỏi hôm nay họ muốn nói chuyện gì.'}`
        : mode === 'teacher' ? `(BẮT ĐẦU) Nội dung người học muốn học hôm nay: "${topic || 'tùy cô chọn theo lỗi hay gặp và cấp HSK'}". Chào ngắn rồi bắt đầu điểm kiến thức đầu tiên theo chu trình.`
          : `(BẮT ĐẦU) Mô tả bối cảnh và nhiệm vụ trong EXPLAIN, rồi nhân vật nói câu đầu tiên.`;
      return aiTurn(open, t);
    }
    $('#c-help').classList.add('off');
    if (mode === 'pron') return runPron(topic, t);
    if (mode === 'quick') return runQuick(t);
    if (mode === 'hsk') { const prev = S.comp.hide; try { return await runHsk(+topic || S.level, t); } finally { S.comp.hide = prev; save(); } } /* thi nói che chữ; thoát giữa chừng cũng phải trả lại thiết lập cũ */
  }
  const extraFor = () => cur.mode === 'roleplay' && SCEN[cur.topic] ? `TÌNH HUỐNG: ${SCEN[cur.topic].name}. Bạn đóng vai: ${SCEN[cur.topic].you}. Nhiệm vụ của người học: ${SCEN[cur.topic].goal}.` : cur.topic ? `CHỦ ĐỀ/NỘI DUNG: ${cur.topic}` : '';

  /* System prompt giữ NGUYÊN trong một cuộc nói chuyện (đổi mỗi lượt thì Claude không dùng được bộ nhớ đệm, lượt nào cũng trả tiền ghi lại ~4.000 token).
     Chỉ dựng lại khi đổi chủ đề hoặc khi bậc độ khó (số tròn) đổi. */
  function sysFor() {
    const k = cur.mode + '|' + (cur.topic || '') + '|' + Math.round(B.mem().diff);
    if (cur.sysKey !== k) { cur.sysKey = k; cur.sys = B.system(cur.mode, extraFor()); }
    return cur.sys;
  }
  const offHow = u => u.startsWith('(BẮT ĐẦU)') ? 'open' : u.startsWith('(ĐỔI CHỦ ĐỀ)') ? 'switch' : '';
  /* ---------- Một lượt của AI ---------- */
  async function aiTurn(userText, t) {
    setPhase('think'); status('');
    const dots = typing(), helpMode = userText.startsWith('(TRỢ GIÚP)');
    let o, note = ''; const mine = { role: 'user', content: userText };
    if (S.ai.key) {
      const spoken = new Set();
      try {
        hist.push(mine);
        /* Claude: gửi 24 tin gần nhất để cô nhớ chuyện đã nói và không hỏi lại câu cũ. Groq miễn phí (8.000 token/phút): 8 tin. Cửa sổ luôn bắt đầu bằng tin của người học. */
        const win = hist.slice(S.ai.provider === 'anthropic' ? -24 : -8); while (win.length > 1 && win[0].role !== 'user') win.shift();
        const reply = await A.askStream(win, null, {
          sys: sysFor(), max: 450, temp: 0.75, timeout: 25000,
          onText: p => {
            if (!alive(t) || helpMode) return;
            for (const k of ['EXPLAIN', 'ZH']) {
              if (spoken.has(k)) continue;
              const m = p.match(new RegExp(`(?:^|\\n)\\s*[*#-]*\\s*${k}\\s*\\**\\s*[:：]\\s*([^\\n]+)\\n`, 'i'));
              if (m) {
                const line = m[1].replace(/\*\*/g, '').trim(); spoken.add(k);
                if (dots.isConnected) { // phụ đề hiện ngay khi cô bắt đầu nói câu đó (không đợi cả câu trả lời)
                  if (!dots.classList.contains('early')) { dots.classList.remove('typing'); dots.classList.add('early'); dots.innerHTML = ''; }
                  dots.insertAdjacentHTML('beforeend', k === 'EXPLAIN' ? `<div class="help">🇻🇳 ${esc(line)}</div>` : `<div class="han zh${S.comp.hide ? ' blur' : ''}">${esc(line)}</div>`);
                }
                say(line, t, k === 'EXPLAIN' ? 'vi' : 'zh');
              }
            }
          },
        });
        const at = hist.indexOf(mine);
        if (!alive(t)) { if (at >= 0) hist.splice(at, 1); dots.remove(); return; } /* lượt này đã bị thay (đổi chủ đề, bấm Bí rồi…): không ghi vào lịch sử */
        if (at >= 0) hist.splice(at + 1, 0, { role: 'assistant', content: reply });
        o = B.parse(reply); o._spoken = spoken;
      } catch (e) {
        const at = hist.indexOf(mine); if (at >= 0) hist.splice(at, 1);
        if (!alive(t)) { dots.remove(); return; }
        if (cur.mode !== 'free') { dots.remove(); addMsg('ai', { note: `<span class="bad">AI lỗi: ${esc(e.message.slice(0, 140))}</span> — chạm nút để thử lại.` }); setPhase('wait', 'Chạm để thử lại'); $('#c-orb').onclick = () => { $('#c-orb').onclick = orbTap; aiTurn(userText, ++token); }; return; }
        if (helpMode) { dots.remove(); if (!alive(t)) return; status(`<span class="muted">AI tạm lỗi → cô giúp bằng câu soạn sẵn.</span>`); return offHelp(lastHelpVi, t); }
        o = A.talkOffline(userText.startsWith('(') ? '' : userText, cur.topic, offHow(userText)); note = `AI tạm lỗi (${esc(e.message.slice(0, 80))}) → cô tạm nói theo kịch bản soạn sẵn.`;
      }
    } else { o = A.talkOffline(userText.startsWith('(') ? '' : userText, cur.topic, offHow(userText)); note = 'Chưa bật AI: cô nói theo kịch bản soạn sẵn của chủ đề. Bật AI (⚙️) để cô hiểu và đáp đúng ý bạn.'; }
    dots.remove();
    if (!alive(t)) return;
    if (o.hint) lastHint = o.hint;
    if (o.say) return runHelp(o, t);
    o.note = note;
    // Bộ nhớ & từ vựng ngay trong lúc nói
    (o.news || []).forEach(w => { mt.words.push(w); B.captureWord(w[0], w[1], w[2], { zh: o.zh, py: o.py, vi: o.vi }); });
    (o.logs || []).forEach(l => mt.logs.push(l));
    if (o.fix && !/^(Hãy trả lời|Nói cả câu)/.test(o.fix)) { /* lời nhắc của kịch bản không AI không phải là "lỗi": không ghi vào sổ lỗi */ const [right, why] = o.fix.split(/\s+[—–-]\s+/); const lastMe = [...mt.turns].reverse().find(x => x.role === 'me'); mt.logs.push(['sửa', lastMe?.text || '', right, why]); B.addError({ type: 'sửa trong hội thoại', wrong: lastMe?.text || '', right, why }); }
    if (o.mem) mt.mems.push(o.mem);
    mt.turns.push({ role: 'ai', text: [o.explain, o.zh].filter(Boolean).join(' / ') });
    addMsg('ai', o);
    if (!o._spoken?.has('EXPLAIN') && o.explain) say(o.explain, t, 'vi');
    if (!o._spoken?.has('ZH') && o.zh) say(o.zh, t, 'zh');
    await sayQ;
    if (!alive(t)) return;
    await sleep(300); // nửa song công: micro bật sau khi loa tắt hẳn, không thu lại giọng cô
    if (!alive(t)) return;
    if (o.done) { setPhase('done', 'Hoàn thành tình huống!'); await sleep(800); return finish(cur.mode, cur.topic); }
    if (S.talk.auto && $('#c-typerow')?.hidden) listenOnce(); else setPhase('wait');
  }
  function orbTap() {
    if (phase === 'speak') return interrupt();
    if (phase === 'listen' || phase === 'vi') { V.stopHear(); return; }
    if (phase === 'wait' || phase === 'idle') return listenOnce();
  }
  function interrupt() { A.stopSpeak(); sayQ = Promise.resolve(); token++; status('<span class="muted">Đã ngắt lời — bạn nói đi.</span>'); listenOnce(); }

  let silent = 0, micDead = false, typedWait = null, lastHint = null, lastHelpVi = '', idleHelp = 0, hearErr = '';
  /** Không có micro: chờ người học gõ. */
  function typed(t, label) {
    $('#c-typerow').hidden = false; setPhase('wait', label || 'Gõ câu trả lời bên dưới'); $('#c-text').focus();
    const t0 = performance.now();
    return new Promise(res => typedWait = v => { typedWait = null; res(alive(t) ? { text: v, ms: Math.round(performance.now() - t0) } : null); });
  }
  async function hearTurn(t, label, opt = {}) {
    if (micDead) { status(''); return typed(t, (label || 'Trả lời') + ' — gõ bên dưới' + (opt.lang === 'vi' ? ' (tiếng Việt)' : '')); }
    setPhase(opt.lang === 'vi' ? 'vi' : 'listen', label);
    const base = $('#c-label')?.textContent;
    const r = await V.hear({
      silence: opt.pron ? 3000 : pause() * 1000, ...opt,
      onPartial: p => status(`<span class="han">${esc(p)}</span>`),
      onUpload: () => { const l = $('#c-label'); if (l && alive(t)) l.textContent = 'Đang chép lời bạn nói…'; },
      onLevel: v => { const o = $('#c-orb'); if (o) o.style.setProperty('--lv', v.toFixed(2)); $('#c-chibi')?.style.setProperty('--lv', v.toFixed(2)); },
      onWait: ms => { const l = $('#c-label'); if (l && alive(t)) l.textContent = ms == null ? base : `Gửi sau ${Math.max(1, Math.ceil(ms / 1000))}s… chạm để gửi ngay`; $('#c-orb')?.classList.toggle('waiting', ms != null); },
    });
    $('#c-orb')?.classList.remove('waiting');
    if (!alive(t)) return null;
    hearErr = r.error && r.error !== 'silent' ? r.error : '';
    status('');
    if (r.error && r.error !== 'silent') status(`<span class="bad">${A.micHelp(r.error === 'whisper' ? 'network' : r.error)}</span>`);
    if (r.error === 'unsupported' || r.error === 'blocked') { micDead = true; return typed(t, 'Không dùng được micro — gõ câu trả lời bên dưới'); }
    return r.error ? null : r;
  }
  async function listenOnce() {
    const t = ++token;
    const r = await hearTurn(t);
    if (!alive(t)) return;
    if (!r) {
      if (phase === 'wait' && !$('#c-typerow').hidden) return;
      /* Lỗi mạng / Whisper không phải là "im lặng": dừng lại chờ người học, không tự xoay vòng gọi AI. */
      if (hearErr) return setPhase('wait', 'Chưa nghe được — chạm để nói lại, hoặc ⌨️ để gõ');
      silent++;
      if (silent >= 2) { silent = 0; B.adjust({ silent: true }); return help(''); }
      if (S.talk.auto) { status('<span class="muted">Chưa nghe thấy — nói lại nhé (im lặng lần nữa cô sẽ gợi ý).</span>'); return listenOnce(); }
      return setPhase('wait', 'Chưa nghe rõ — chạm để nói lại');
    }
    silent = 0;
    if (micDead && !A.hanOnly(r.text).length) return help(r.text); // gõ tiếng Việt = nhờ cô dạy câu đó
    userSays(r.text, r);
  }
  function userSays(text, r) {
    const t = ++token; idleHelp = 0;
    const han = A.hanOnly(text).length;
    mt.turns.push({ role: 'me', text, ms: r.ms, score: r.conf }); A.act(2);
    if (r.ms) mt.latency.push(r.ms);
    if (r.conf) mt.pron.push(r.conf);
    B.adjust({ hanLen: han });
    addMsg('me', { zh: text, note: r.conf ? `độ rõ ${r.conf}%` : '' });
    aiTurn(text, t);
  }
  async function askVi() {
    const t = ++token; A.stopSpeak(); sayQ = Promise.resolve(); V.stopHear();
    const r = await hearTurn(t, 'Nói tiếng Việt điều bạn muốn nói', { lang: 'vi' });
    if (!alive(t)) return;
    help(r?.text || '');
  }
  function help(viText) {
    /* Đã giúp một lần mà người học vẫn không nói gì (đi vắng, micro hỏng): dừng chờ, không lặp vô hạn (mỗi vòng là một lượt gọi AI tốn tiền). */
    if (!viText && idleHelp >= 1) { idleHelp = 0; silent = 0; token++; return setPhase('wait', 'Cô chờ bạn — chạm để nói tiếp'); }
    if (!viText) idleHelp++; else idleHelp = 0;
    const t = ++token; mt.help++; B.adjust({ help: true });
    if (viText) { addMsg('me', { zh: '🇻🇳 ' + viText }); mt.turns.push({ role: 'me', text: viText, vi: true }); }
    lastHelpVi = viText || '';
    if (!S.ai.key) return offHelp(viText, t);
    aiTurn(`(TRỢ GIÚP) ${viText ? `Người học muốn nói ý này bằng tiếng Trung: "${viText}". Dạy câu đó.` : 'Người học im lặng lâu, không biết trả lời câu vừa rồi. Gợi ý và dạy một câu trả lời mẫu dễ.'}`, t);
  }
  /** Giúp khi KHÔNG có AI (hoặc AI đang lỗi): dạy đúng câu người học cần cho câu cô ĐANG hỏi, không lấy một câu lạc đề.
      Có ý tiếng Việt → dịch máy ý đó (ghi rõ là tham khảo). Không có → câu trả lời mẫu của chính câu đang hỏi. Xong cô hỏi lại câu đó để người học tự trả lời. */
  async function offHelp(viText, t) {
    const h = lastHint || A.TALK_BANK.find(x => x[0] <= S.level) || A.TALK_BANK[0];
    const q = { q: h[1], qpy: h[2], qvi: h[3] };
    if (viText) {
      setPhase('think', 'Cô đang tìm cách nói…');
      let tr = null; try { tr = await A.translate(viText, 'vi', 'zh-CN'); } catch { }
      if (!alive(t)) return;
      if (tr?.text && A.hanOnly(tr.text).length) return runHelp({ help: 'Ý của bạn nói thế này (dịch máy, để tham khảo).', say: tr.text, saypy: tr.py || '', sayvi: viText, ...q }, t);
    }
    return runHelp({ help: 'Bạn có thể trả lời thế này.', say: h[4], saypy: h[5], sayvi: h[6], ...q }, t);
  }
  /** Đọc theo tới khi đạt (tối đa 3 lần), chấm từng chữ. */
  async function repeatAfter(t, zh, label = 'Đọc theo') {
    let best = 0;
    for (let i = 0; i < 3; i++) {
      if (!alive(t)) return best;
      const r = await hearTurn(t, i ? 'Đọc lại nhé' : label, { pron: true, silence: Math.min(3000, 1400 + A.hanOnly(zh).length * 250) }); /* từ ngắn không phải chờ đủ 3 giây im lặng mới chấm */
      if (!alive(t)) return best;
      if (!r) { await say(zh, t, 'zh'); continue; }
      idleHelp = 0;
      const dg = V.diagnose(zh, r.text); if (!micDead) V.logSounds(dg); best = Math.max(best, dg.score);
      addMsg('me', { html: `<div class="dgs">${dg.html}</div><div class="small"><b>${dg.score}%</b>${dg.tips.length ? ' · ' + dg.tips.join(' ') : ''}</div>` });
      if (dg.score >= 75) { A.beep(true); break; }
      await say(i < 2 ? 'Chưa chuẩn, nghe lại nhé.' : 'Không sao, mình đi tiếp.', t, 'vi'); if (i < 2) await say(zh, t, 'zh', Math.min(rate(), 0.75));
    }
    if (!micDead) mt.pron.push(best); // gõ phím thì không chấm phát âm
    return best;
  }
  async function runHelp(o, t) {
    addMsg('ai', { help: o.help || 'Câu này nói thế này.', zh: o.say, py: o.saypy, vi: o.sayvi });
    mt.turns.push({ role: 'ai', text: `[giúp] ${o.say}` });
    await say(String(o.help || 'Câu này nói thế này').replace(/\s*\([^)]*\)/g, '').replace(/[.!\s]+$/, '') + '. Nghe cô đọc rồi đọc theo nhé.', t, 'vi'); await say(o.say, t, 'zh', Math.min(rate(), 0.75));
    await sayQ; if (!alive(t)) return;
    await repeatAfter(t, o.say);
    if (!alive(t)) return;
    if (o.q) { (S.talkReview ||= []).push({ zh: o.say, py: o.saypy || '', vi: o.sayvi || '', q: o.q, qpy: o.qpy || '', qvi: o.qvi || '', box: 0, due: new Date(new Date().toDateString()).getTime() + 864e5, added: Date.now() }); save(); }
    if (!o.q) return S.talk.auto ? listenOnce() : setPhase('wait');
    addMsg('ai', { zh: o.q, py: o.qpy, vi: o.qvi });
    hist.push({ role: 'assistant', content: `ZH: ${o.q}` });
    await say('Giờ cô hỏi, em trả lời bằng câu vừa học nhé.', t, 'vi'); await say(o.q, t, 'zh'); await sayQ;
    if (!alive(t)) return;
    listenOnce();
  }
  /** Ôn câu hôm trước chưa biết (dùng chung danh sách với trang Luyện nói nhanh). */
  async function review(t) {
    const L = (S.talkReview || []).filter(x => x.due <= Date.now()).slice(0, 3); if (!L.length) return;
    addMsg('ai', { explain: `Ôn nhanh ${L.length} câu hôm trước bạn chưa biết.` }); await say(`Trước tiên ôn nhanh ${L.length} câu hôm trước nhé.`, t, 'vi');
    for (const it of L) {
      if (!alive(t)) return;
      addMsg('ai', { zh: it.q, py: it.qpy, vi: it.qvi }); await say(it.q, t, 'zh'); await sayQ;
      const r = await hearTurn(t, 'Trả lời câu hỏi');
      if (!alive(t)) return;
      const c = r ? A.compare(it.zh, r.text) : { score: 0 };
      if (r) addMsg('me', { zh: r.text });
      const GAPS = [1, 2, 4, 7, 15, 30], day0 = new Date(new Date().toDateString()).getTime();
      if (c.score >= 60) { it.box = Math.min((it.box || 0) + 1, GAPS.length - 1); it.due = day0 + GAPS[it.box] * 864e5; A.beep(true); }
      else { it.box = 0; it.due = day0 + 864e5; addMsg('ai', { help: 'Câu trả lời là:', zh: it.zh, py: it.py, vi: it.vi }); await say(it.zh, t, 'zh'); await sayQ; await repeatAfter(t, it.zh); }
      save();
    }
  }

  /* ---------- Phát âm ---------- */
  async function runPron(src, t) {
    const lv = S.level, items = [];
    const learnedW = A.learned().map(id => D.byId[id]).filter(w => w?.e && w.lv);
    const snd = Object.entries(B.mem().sounds).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
    let pool = src === 'Từ đang học' && learnedW.length >= 4 ? learnedW : (D.byLevel[Math.min(lv, 5)] || []).filter(w => w.e);
    if (src === 'Âm tôi hay sai' && snd.length) {
      const want = snd.map(k => k.split('→')[0].replace('thanh ', ''));
      const hit = pool.concat(D.byLevel[Math.min(lv, 5)] || []).filter(w => w.e && want.some(s => /^\d$/.test(s) ? String(w.tone).includes(s) : A.plain(w.p).startsWith(s)));
      if (hit.length >= 4) pool = hit;
    }
    shuffle(pool).slice(0, 4).forEach(w => items.push({ zh: w.h, py: w.p, vi: w.m }, { zh: w.e, py: w.ep, vi: w.ev || w.ee }));
    if (!items.length) { addMsg('ai', { note: 'Chưa có dữ liệu từ vựng.' }); return; }
    $('#c-orb').onclick = () => { if (phase === 'listen') V.stopHear(); };
    addMsg('ai', { explain: `Luyện ${items.length} mục: 4 từ và 4 câu. Nghe cô đọc, rồi đọc theo. Đạt 75% là qua.` });
    await say('Nghe cô đọc, rồi em đọc theo nhé.', t, 'vi');
    for (let i = 0; i < items.length; i++) {
      const it = items[i]; if (!alive(t)) return;
      addMsg('ai', { zh: it.zh, py: it.py, vi: it.vi, note: `${i + 1}/${items.length}` }); mt.turns.push({ role: 'ai', text: it.zh });
      await say(it.zh, t, 'zh'); await sayQ;
      const before = mt.pron.length, sc = await repeatAfter(t, it.zh, 'Đọc theo');
      if (!alive(t)) return;
      mt.turns.push({ role: 'me', text: `[đọc theo] ${it.zh}`, score: sc });
      if (sc < 60 && S.ai.key && mt.pron.length > before) {
        try {
          const dg = B.mem().sounds; const tip = await A.askStream([{ role: 'user', content: `Câu mẫu: ${it.zh} (${it.py}). Điểm ${sc}%. Âm người học hay sai: ${Object.keys(dg).slice(-5).join(', ') || 'chưa rõ'}.` }], null, { sys: B.system('pron'), max: 250, temp: 0.5, timeout: 12000 });
          const o = B.parse(tip); addMsg('ai', o); await say(o.explain, t, 'vi'); if (o.zh) { items.splice(i + 1, 0, { zh: o.zh, py: o.py, vi: o.vi }); }
          await sayQ;
        } catch { }
      }
    }
    if (alive(t)) finish('pron', src);
  }

  /* ---------- Phản xạ nhanh ---------- */
  async function getJSON(prompt, max = 1200) {
    const txt = await A.askStream([{ role: 'user', content: prompt }], null, { sys: 'Bạn là giáo viên tiếng Trung soạn đề luyện nói cho người Việt. Chỉ trả về JSON hợp lệ, không markdown. Pinyin có dấu, đúng biến điệu. Câu tự nhiên như người Bắc Kinh nói.', max, temp: 0.8, timeout: 30000, whole: true });
    return JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
  }
  const bank = lv => shuffle(A.TALK_BANK.filter(q => q[0] <= Math.max(1, lv))).map(q => ({ zh: q[1], py: q[2], vi: q[3], a: q[4], apy: q[5], avi: q[6] }));
  async function runQuick(t) {
    setPhase('think', 'Cô đang soạn câu hỏi…');
    const m = B.mem(); let items;
    if (S.ai.key) {
      try { items = (await getJSON(`Soạn 10 câu hỏi nói phản xạ ngắn (tối đa 10 chữ), trình độ HSK ${S.level}, độ khó ${m.diff}/5, đa dạng: đời sống, công việc (${m.profile.job}), sở thích${m.profile.interests ? ' (' + m.profile.interests + ')' : ''}. Mỗi câu kèm câu trả lời mẫu ngắn. JSON: {"items":[{"zh":"","py":"","vi":"","a":"","apy":"","avi":""}]}`)).items; } catch (e) { status(`<span class="muted">AI lỗi → dùng câu hỏi có sẵn.</span>`); }
    }
    items = (items?.length ? items : bank(S.level)).slice(0, 10);
    if (!alive(t)) return;
    $('#c-orb').onclick = () => { if (phase === 'listen') V.stopHear(); };
    for (let i = 0; i < items.length; i++) {
      const q = items[i]; if (!alive(t)) return;
      const d = addMsg('ai', { zh: q.zh, py: q.py, vi: q.vi, note: `Câu ${i + 1}/${items.length}` });
      mt.turns.push({ role: 'ai', text: q.zh });
      await say(q.zh, t, 'zh'); await sayQ;
      const r = await hearTurn(t, '⏱ Trả lời ngay!', { maxWait: 8000, silence: 1200 });
      if (!alive(t)) return;
      const ms = r?.ms ?? 8000, ok = r && A.hanOnly(r.text).length >= 2;
      mt.turns.push({ role: 'me', text: r?.text || '(không trả lời)', ms, score: r?.conf }); mt.latency.push(ms); if (r?.conf) mt.pron.push(r.conf);
      addMsg('me', { zh: r?.text || '…', note: `${ok ? '✓' : '✗'} phản hồi sau ${(ms / 1000).toFixed(1)} giây` });
      d.insertAdjacentHTML('beforeend', `<div class="nat">Mẫu: <span class="han">${esc(q.a)}</span> <span class="py">${esc(q.apy || '')}</span> <span class="muted">${esc(q.avi || '')}</span></div>`);
      d.classList.remove('veil');
      if (!ok) { await say(q.a, t, 'zh'); await sayQ; }
    }
    if (alive(t)) finish('quick', '', `Thời gian phản hồi trung bình: ${(mt.latency.reduce((a, b) => a + b, 0) / mt.latency.length / 1000).toFixed(1)} giây. Câu hỏi kèm câu trả lời mẫu ở trên; chấm "listen" theo việc người học trả lời đúng ý câu hỏi.`);
  }

  /* ---------- Luyện thi nói HSK ---------- */
  async function runHsk(lv, t) {
    setPhase('think', 'Cô đang soạn đề…');
    let ex = null;
    if (S.ai.key) {
      try { ex = await getJSON(`Soạn đề luyện nói kiểu HSKK cho trình độ HSK ${lv}, chủ đề gần với người làm ${B.mem().profile.job}. JSON: {"repeat":[4 câu {"zh","py","vi"} dài ${lv <= 2 ? '4-7' : lv <= 4 ? '8-12' : '12-18'} chữ],"questions":[4 câu hỏi {"zh","py","vi","a":"câu trả lời mẫu"}],"topic":${lv >= 3 ? '{"zh":"đề nói 1 phút","py":"","vi":""}' : 'null'}}`, 1600); } catch (e) { status('<span class="muted">AI lỗi → dùng đề từ bộ câu có sẵn.</span>'); }
    }
    const pool = (D.byLevel[Math.min(lv, 5)] || []).filter(w => w.e && w.ev);
    ex ||= { repeat: shuffle(pool.length ? pool : D.byLevel[1]).slice(0, 4).map(w => ({ zh: w.e, py: w.ep, vi: w.ev || w.ee })), questions: bank(lv).slice(0, 4), topic: lv >= 3 ? { zh: '请介绍一下你的工作。', py: 'Qǐng jièshào yíxià nǐ de gōngzuò.', vi: 'Hãy giới thiệu công việc của bạn.' } : null };
    if (!alive(t)) return;
    $('#c-orb').onclick = () => { if (phase === 'listen') V.stopHear(); };
    S.comp.hide = true; // che chữ: thi nói thật không có chữ (start() trả lại thiết lập cũ)
    const listenSc = [];
    addMsg('ai', { explain: 'Phần 1: nghe và nhắc lại. Câu bị che chữ, chỉ nghe thôi.' }); await say('Phần một. Nghe và nhắc lại.', t, 'vi');
    for (const it of ex.repeat || []) {
      if (!alive(t)) break;
      const d = addMsg('ai', it); mt.turns.push({ role: 'ai', text: '[nhắc lại] ' + it.zh });
      await say(it.zh, t, 'zh'); await sayQ;
      const r = await hearTurn(t, 'Nhắc lại câu vừa nghe', { pron: true }); if (!alive(t)) break;
      d.classList.remove('veil');
      const dg = r ? V.diagnose(it.zh, r.text) : { score: 0, html: '', tips: [] }; if (r && !micDead) V.logSounds(dg);
      if (!micDead) mt.pron.push(dg.score); listenSc.push(dg.score); mt.turns.push({ role: 'me', text: r?.text || '(im lặng)', score: dg.score, ms: r?.ms });
      addMsg('me', { html: r ? `<div class="dgs">${dg.html}</div><div class="small"><b>${dg.score}%</b></div>` : '<div class="muted">(không nghe thấy)</div>' });
    }
    if (alive(t)) { addMsg('ai', { explain: 'Phần 2: nghe câu hỏi và trả lời bằng câu hoàn chỉnh.' }); await say('Phần hai. Nghe câu hỏi và trả lời.', t, 'vi'); }
    for (const q of ex.questions || []) {
      if (!alive(t)) break;
      const d = addMsg('ai', q); mt.turns.push({ role: 'ai', text: q.zh });
      await say(q.zh, t, 'zh'); await sayQ;
      const r = await hearTurn(t, 'Trả lời câu hỏi', { maxWait: 10000 }); if (!alive(t)) break;
      d.classList.remove('veil');
      mt.turns.push({ role: 'me', text: r?.text || '(không trả lời)', ms: r?.ms, score: r?.conf }); if (r?.ms) mt.latency.push(r.ms); if (r?.conf) mt.pron.push(r.conf);
      addMsg('me', { zh: r?.text || '…' }); d.insertAdjacentHTML('beforeend', q.a ? `<div class="nat">Gợi ý: <span class="han">${esc(q.a)}</span></div>` : '');
    }
    if (ex.topic && alive(t)) {
      addMsg('ai', { explain: 'Phần 3: nói khoảng 1 phút về đề sau. Nói liên tục; dừng 4 giây hoặc chạm nút là kết thúc.', zh: ex.topic.zh, py: ex.topic.py, vi: ex.topic.vi }).classList.remove('veil');
      await say('Phần ba. Em có hai mươi giây chuẩn bị.', t, 'vi'); await say(ex.topic.zh, t, 'zh'); await sayQ;
      for (let s = 20; s > 0 && alive(t); s--) { setPhase('wait', `Chuẩn bị… ${s}s (chạm để nói luôn)`); if (await Promise.race([sleep(1000).then(() => 0), new Promise(r => { const o = $('#c-orb'); if (o) o.onclick = () => r(1); })])) break; }
      if (!alive(t)) return;
      $('#c-orb').onclick = () => V.stopHear();
      let all = '', t0 = Date.now();
      while (alive(t) && Date.now() - t0 < 90000) {
        const r = await hearTurn(t, `Đang nói… ${Math.round((Date.now() - t0) / 1000)}s / 90s`, { silence: 4000, maxWait: 6000 });
        if (!r) break; all += r.text + '，'; status(`<span class="han">${esc(all)}</span>`); if (r.conf) mt.pron.push(r.conf);
      }
      if (alive(t)) { mt.turns.push({ role: 'me', text: '[nói theo chủ đề] ' + (all || '(im lặng)') }); addMsg('me', { zh: all || '…', note: `${A.hanOnly(all).length} chữ` }); }
    }
    if (alive(t)) finish('hsk', 'HSK ' + lv, `Đây là bài thi nói HSK ${lv}. Phần 1 (nghe-nhắc lại) điểm khớp trung bình ${listenSc.length ? Math.round(listenSc.reduce((a, b) => a + b, 0) / listenSc.length) : 0}%. Hãy cho biết trong "summary" người học có đạt mức HSK ${lv} không và còn thiếu gì.`, lv);
  }

  /* ---------- Kết thúc & báo cáo ---------- */
  async function finish(mode, topic, extra = '', level) {
    const t = ++token; A.stopSpeak(); V.cancelHear(true); A.stopListen(); clearInterval(clock); document.body.classList.remove('in-room');
    if (!mt || !mt.turns.some(x => x.role === 'me')) return A.go('ai');
    const view = $('#view');
    view.innerHTML = `<div class="card pad center"><div class="chibi-wrap think sm">${chibi()}</div><h3>Cô đang chấm và viết nhận xét…</h3><p class="muted small">Đánh giá phát âm, từ vựng, ngữ pháp, nghe, nói, độ trôi chảy · cập nhật bộ nhớ và từ vựng ôn tập.</p></div>`;
    let r;
    try { r = await B.report(mode, mt, { topic: SCEN[topic]?.name || topic, extra, level }); }
    catch (e) { r = { scores: B.localScores(mt), summary: 'Không tạo được nhận xét (' + String(e.message || e).slice(0, 80) + '). Điểm dưới đây do ứng dụng đo.', strengths: [], errors: [], natural: [], saved: [], next: null }; }
    if (t !== token) return;
    showReport(mode, r);
  }
  function showReport(mode, r) {
    const bar = (k) => { const v = r.scores[k]; return v == null ? '' : `<div class="rbar"><span>${B.SKILLS[k]}</span><div><i style="width:${v}%" class="${v >= 80 ? 'g' : v >= 60 ? 'y' : 'r'}"></i></div><b>${v}</b></div>`; };
    const vals = Object.values(r.scores).filter(v => v != null), avg = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
    const nx = r.next && MODES[r.next.mode] ? r.next : B.nextLesson();
    $('#view').innerHTML = `<div class="report card pad">
      <div class="rep-head"><div class="grade g-${avg >= 85 ? 'A' : avg >= 70 ? 'B' : avg >= 55 ? 'C' : 'D'}">${avg}</div><div><h2>Nhận xét buổi ${MODES[mode].name.toLowerCase().replace(/hsk/g, 'HSK')}</h2><p class="muted">${A.dateKey()} · ${Math.max(1, Math.round((Date.now() - mt.start) / 60000))} phút · ${mt.turns.filter(x => x.role === 'me').length} lượt nói · ${mt.help} lần nhờ giúp</p></div></div>
      <div class="teacher"><div class="t-ava chibi-wrap done xs">${chibi()}</div><div><p>${esc(r.summary)}</p>${(r.strengths || []).length ? `<p class="good">👍 ${r.strengths.map(esc).join(' · ')}</p>` : ''}</div></div>
      ${Object.keys(B.SKILLS).map(bar).join('')}
      ${(r.errors || []).length ? `<h3>Lỗi cần sửa</h3><div class="c-errs">${r.errors.slice(0, 8).map(e => `<div class="c-err"><span class="tag">${esc(e.type || '')}</span>${e.wrong ? `<s class="han">${esc(e.wrong)}</s> → ` : ''}<b class="han" data-say="${esc(e.right)}">${esc(e.right)}</b>${e.why ? `<div class="small muted">${esc(e.why)}</div>` : ''}</div>`).join('')}</div>` : ''}
      ${(r.natural || []).length ? `<h3>Nói tự nhiên hơn</h3>${r.natural.map(n => `<div class="c-err"><span class="han">${esc(n.said)}</span> → <b class="han" data-say="${esc(n.better)}">${esc(n.better)}</b><div class="small muted">${esc(n.why || '')}</div></div>`).join('')}` : ''}
      ${r.saved?.length ? `<h3>Từ đã lưu vào ôn tập (${r.saved.length})</h3><div class="chips">${r.saved.map(w => `<button class="chip" data-say="${esc(A.tts(w))}"><span class="han">${esc(w.h)}</span> ${esc(w.p)} · ${esc(String(w.m).split(/[·;]/)[0])}</button>`).join('')}</div><p class="small muted">Các từ này sẽ xuất hiện trong phần Ôn từ cũ của buổi học và trang Từ vựng.</p>` : ''}
      <div class="card pad c-next"><span class="muted small">BÀI TIẾP THEO</span><div class="c-next-row"><div><b>${MODES[nx.mode].icon} ${MODES[nx.mode].name}${nx.topic ? ' · ' + esc(SCEN[nx.topic]?.name || nx.topic) : ''}</b><p class="small muted">${esc(nx.why || '')}</p></div><button class="btn" id="r-next">Học tiếp</button></div></div>
      <div class="row"><button class="btn ghost" id="r-home">Về Trợ lý AI</button><a class="btn ghost" href="#progress">📈 Xem tiến độ</a></div></div>`;
    $('#view').querySelectorAll('[data-say]').forEach(b => b.onclick = () => A.speak(b.dataset.say, rate()));
    $('#r-next').onclick = () => setup(nx.mode, nx.topic);
    $('#r-home').onclick = () => A.go('ai');
    A.beep(avg >= 60);
  }
  A.companion = { setup, start };
})();
