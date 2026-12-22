/* AI Chinese Companion · trang "Trợ lý AI" (#ai): 6 chế độ, hội thoại giọng nói, báo cáo cuối buổi.
   Hội thoại (Tự do / Cô giáo / Đóng vai): AI trả lời dạng stream, câu nào xong thì đọc ngay.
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
  addEventListener('hashchange', () => { token++; V.stopHear(); stopBarge(); clearInterval(clock); });

  /* ---------- Màn chọn chế độ ---------- */
  A.pages.ai = {
    title: 'Trợ lý AI',
    render(view) {
      token++; clearInterval(clock);
      const nx = B.nextLesson(), m = B.mem(), eng = V.engine();
      const aiOn = !!S.ai.key;
      view.innerHTML = `<div class="page-head"><h2>🤖 Trợ lý AI · cô Vương</h2>
        <p class="muted small">${aiOn ? `AI: <b>${esc(S.ai.provider === 'cloud' ? 'máy chủ riêng' : S.ai.provider)}</b>` : '<b class="bad">Chưa bật AI</b> — chỉ dùng được Phát âm, Phản xạ, HSK (đề có sẵn) và trò chuyện bằng câu hỏi có sẵn'} · Nhận giọng: <b>${eng === 'whisper' ? 'Whisper' : eng === 'browser' ? 'trình duyệt' : 'không có — gõ phím'}</b> · Trình độ ước lượng HSK ${m.levelEst.toFixed(1)} · Độ khó ${m.diff}/5</p></div>
        ${!m.placedAt ? `<div class="card pad c-banner"><div><b>🧭 Kiểm tra trình độ đầu vào (khoảng 6 phút)</b><p class="small muted">Từ vựng, nghe hiểu và đọc to. Kết quả dùng để đặt cấp HSK và độ khó cho cô giáo AI.</p></div><a class="btn" href="#progress" id="c-place">Làm bài kiểm tra</a></div>` : ''}
        ${!aiOn ? `<details class="card pad talk-key"><summary><b>⚡ Bật AI (miễn phí với Groq)</b></summary><ol class="small"><li>Mở <a href="https://console.groq.com/keys" target="_blank" rel="noopener">console.groq.com/keys</a>, đăng nhập Google.</li><li>Bấm <b>Create API Key</b>, sao chép khóa.</li><li>Dán vào ô dưới rồi bấm Lưu.</li></ol><div class="row"><input class="input" id="c-key" type="password" placeholder="gsk_…" autocomplete="off" style="flex:1"><button class="btn" id="c-key-save">Lưu</button></div><p class="small" id="c-key-msg"></p></details>` : ''}
        <div class="card pad c-next"><span class="muted small">BÀI ĐỀ XUẤT TIẾP THEO</span><div class="c-next-row"><div><b>${MODES[nx.mode].icon} ${MODES[nx.mode].name}${nx.topic ? ` · ${esc(SCEN[nx.topic]?.name || nx.topic)}` : ''}</b><p class="small muted">${esc(nx.why || '')}</p></div><button class="btn" id="c-go-next">Bắt đầu</button></div></div>
        <div class="c-modes">${Object.entries(MODES).map(([k, x]) => `<button class="card c-mode" data-mode="${k}"><span class="c-ic">${x.icon}</span><b>${x.name}</b><small class="muted">${x.sub}</small></button>`).join('')}</div>
        <p class="small muted center">Cách nói cũ (một nút, câu hỏi có sẵn) vẫn ở <a href="#talk">Luyện nói nhanh</a>.</p>`;
      view.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => setup(b.dataset.mode));
      $('#c-go-next').onclick = () => setup(nx.mode, nx.topic);
      $('#c-key-save')?.addEventListener('click', async () => {
        const k = $('#c-key').value.trim(), msg = $('#c-key-msg'); if (!k) return;
        msg.textContent = 'Đang kiểm tra…';
        Object.assign(S.ai, { provider: /^AIza/.test(k) ? 'gemini' : /^sk-or-/.test(k) ? 'openrouter' : /^sk-ant-/.test(k) ? 'anthropic' : /^sk-/.test(k) ? 'openai' : 'groq', key: k, models: [], model: '' });
        try { await A.aiModels(); A.toast('✅ Đã bật AI.'); A.go('ai'); } catch (e) { S.ai.key = ''; save(); msg.innerHTML = `<span class="bad">Khóa không dùng được: ${esc(e.message.slice(0, 140))}</span>`; }
      });
    },
  };

  /* ---------- Màn chuẩn bị theo chế độ ---------- */
  const TOPICS = ['Giới thiệu bản thân', 'Công việc của tôi', 'Cuối tuần', 'Ăn uống', 'Du lịch', 'Gia đình', 'Mua sắm', 'Sức khỏe, thể thao', 'Mạng xã hội, video', 'Kế hoạch năm tới'];
  const FOCUS = ['Từ vựng theo chủ đề công việc', 'Một mẫu ngữ pháp HSK ' + S.level, 'Lượng từ hay dùng', 'Phân biệt 了 / 过 / 着', 'Bổ ngữ kết quả', 'Cách nói lịch sự khi làm việc'];
  function setup(mode, preset) {
    const view = $('#view'), x = MODES[mode], needAI = ['teacher', 'roleplay'].includes(mode) && !S.ai.key;
    S.comp.mode = mode; save();
    const errs = B.topErrors(3);
    let body = '';
    if (mode === 'free') body = `<p>Chọn chủ đề hoặc tự gõ — cô sẽ đi theo bạn.</p><div class="chips">${TOPICS.map(t => `<button class="chip" data-topic="${esc(t)}">${t}</button>`).join('')}</div>`;
    if (mode === 'teacher') body = `<p>Hôm nay học gì? Chọn hoặc gõ câu hỏi bất kỳ ("phân biệt 想 và 要", "cách nói giá cả"…).</p><div class="chips">${errs.length ? `<button class="chip on" data-topic="${esc('Sửa các lỗi tôi hay mắc: ' + errs.map(e => e.right).join(' / '))}">🔁 Lỗi tôi hay mắc (${errs.length})</button>` : ''}${FOCUS.map(t => `<button class="chip" data-topic="${esc(t)}">${t}</button>`).join('')}</div>`;
    if (mode === 'roleplay') body = `<p>Chọn tình huống. Cô đóng vai, bạn hoàn thành nhiệm vụ.</p><div class="c-scen">${Object.entries(SCEN).map(([k, s]) => `<button class="card c-sc ${preset === k ? 'on' : ''}" data-topic="${k}"><b>${s.name}</b><small class="muted">Nhiệm vụ: ${s.goal}</small></button>`).join('')}</div>`;
    if (mode === 'pron') body = `<p>Đọc to từng câu. Máy chấm từng chữ, chỉ ra chữ sai thanh điệu, sai phụ âm đầu hay vần. Nên dùng Chrome/Edge (nhận giọng của trình duyệt chấm sát hơn).</p><div class="chips">${['Từ đang học', 'Câu ví dụ HSK ' + S.level, 'Âm tôi hay sai'].map((t, i) => `<button class="chip ${i ? '' : 'on'}" data-topic="${t}">${t}</button>`).join('')}</div>`;
    if (mode === 'quick') body = `<p>10 câu hỏi ngắn. Nghe xong trả lời ngay trong <b>8 giây</b> — không cần hoàn hảo, cần nhanh. Cuối buổi có chấm độ trôi chảy và thời gian phản hồi.</p>`;
    if (mode === 'hsk') body = `<p>Mô phỏng thi nói (HSKK): <b>Phần 1</b> nghe và nhắc lại câu · <b>Phần 2</b> nghe câu hỏi và trả lời · <b>Phần 3</b> (từ HSK 3) nói về một chủ đề. Câu hỏi bị che chữ để luyện nghe.</p><div class="chips">${[1, 2, 3, 4, 5, 6].map(l => `<button class="chip ${l === Math.min(6, Math.round(B.mem().levelEst)) ? 'on' : ''}" data-topic="${l}">HSK ${l}</button>`).join('')}</div>`;
    view.innerHTML = `<div class="card pad c-setup"><button class="link" id="c-back">← Chọn chế độ khác</button>
      <h2>${x.icon} ${x.name}</h2><p class="muted">${x.sub}</p>${body}
      ${['free', 'teacher'].includes(mode) ? `<input class="input" id="c-topic" placeholder="${mode === 'free' ? 'Hoặc gõ chủ đề bạn muốn nói…' : 'Hoặc gõ điều bạn muốn học…'}">` : ''}
      ${needAI ? `<p class="bad"><b>Chế độ này cần AI.</b> Quay lại trang Trợ lý AI để dán khóa Groq miễn phí.</p>` : ''}
      <div class="c-opts">
        <label><input type="checkbox" id="o-auto" ${S.talk.auto ? 'checked' : ''}> Rảnh tay: cô nói xong tự bật micro</label>
        <label><input type="checkbox" id="o-hide" ${S.comp.hide ? 'checked' : ''}> Luyện nghe: che chữ, chạm mới hiện</label>
        <label><input type="checkbox" id="o-barge" ${S.comp.barge ? 'checked' : ''} ${V.canRecord ? '' : 'disabled'}> Ngắt lời bằng giọng nói (cần tai nghe)</label>
        <label>Tốc độ cô nói <input type="range" id="o-rate" min="0.6" max="1.2" step="0.05" value="${rate()}"> <b id="o-rate-v">${rate()}×</b></label>
        <label>Chờ bạn nói xong <select id="o-pause">${PAUSES.map(v => `<option value="${v}" ${v === pause() ? 'selected' : ''}>im lặng ${v} giây mới gửi</option>`).join('')}</select></label>
        <label>Nhận giọng <select id="o-stt"><option value="auto">Tự động</option><option value="browser" ${A.hasMic ? '' : 'disabled'}>Trình duyệt (nhanh, có chữ tạm)</option><option value="whisper" ${V.whisperReady() ? '' : 'disabled'}>Whisper (chính xác, chạy cả iPhone)</option></select></label>
      </div>
      <div class="row"><button class="btn big" id="c-start" ${needAI ? 'disabled' : ''}>▶ Bắt đầu</button></div></div>`;
    $('#o-stt').value = S.comp.stt;
    let topic = preset || (mode === 'pron' ? 'Từ đang học' : mode === 'hsk' ? String(Math.min(6, Math.round(B.mem().levelEst))) : mode === 'teacher' && errs.length ? 'Sửa các lỗi tôi hay mắc: ' + errs.map(e => e.right).join(' / ') : '');
    view.querySelectorAll('[data-topic]').forEach(b => b.onclick = () => { view.querySelectorAll('[data-topic]').forEach(c => c.classList.remove('on')); b.classList.add('on'); topic = b.dataset.topic; if ($('#c-topic')) $('#c-topic').value = ''; });
    $('#c-back').onclick = () => A.go('ai');
    $('#o-auto').onchange = e => { S.talk.auto = e.target.checked; save(); };
    $('#o-hide').onchange = e => { S.comp.hide = e.target.checked; save(); };
    $('#o-barge').onchange = e => { S.comp.barge = e.target.checked; save(); };
    $('#o-rate').oninput = e => { S.comp.rate = +e.target.value; $('#o-rate-v').textContent = S.comp.rate + '×'; save(); };
    $('#o-stt').onchange = e => { S.comp.stt = e.target.value; save(); };
    $('#o-pause').onchange = e => { S.comp.pause = +e.target.value; save(); };
    $('#c-start').onclick = () => { const typed = $('#c-topic')?.value.trim(); start(mode, typed || topic); };
  }

  /* ---------- Khung hội thoại ---------- */
  const PH = { idle: ['▶', 'Bắt đầu'], think: ['', 'Cô đang nghĩ…'], speak: ['', 'Cô đang nói · chạm để ngắt lời'], listen: ['', 'Đang nghe… nói xong thì chạm để gửi'], wait: ['🎤', 'Chạm để nói'], vi: ['🇻🇳', 'Nói tiếng Việt điều bạn muốn nói'], done: ['✓', 'Xong'] };
  function setPhase(p, msg) {
    phase = p; const o = $('#c-orb'); if (!o) return;
    o.className = 'c-orb ' + p; $('#c-orb-ic').textContent = PH[p][0];
    $('#c-label').textContent = msg || PH[p][1];
    if (p !== 'speak') { stopBarge(); stopBarge = () => { }; }
  }
  function frame(mode, topic) {
    const x = MODES[mode];
    $('#view').innerHTML = `<div class="card c-room">
      <div class="c-top"><b>${x.icon} ${x.name}</b><span class="muted small">${esc(SCEN[topic]?.name || (mode === 'hsk' ? 'HSK ' + topic : topic || ''))}</span><span class="c-clock small muted" id="c-clock">0:00</span><button class="btn ghost sm" id="c-end">Kết thúc & nhận xét</button></div>
      <div class="c-log" id="c-log"></div>
      <div class="c-stage" id="c-stage">
        <button class="btn ghost sm" id="c-help" title="Không biết nói: nói tiếng Việt">🇻🇳 Bí rồi</button>
        <div class="c-mid"><button class="c-orb idle" id="c-orb" aria-label="Nút nói"><span class="c-ring"></span><span id="c-orb-ic">▶</span></button><div class="small muted" id="c-label">Bắt đầu</div></div>
        <div class="c-side"><button class="btn ghost sm" id="c-replay" title="Nghe lại câu cô vừa nói (bấm 2 lần: chậm hơn)">🔁</button><button class="btn ghost sm" id="c-type" title="Gõ phím">⌨️</button><button class="btn ghost sm" id="c-speed" title="Tốc độ cô nói">${rate()}×</button><button class="btn ghost sm" id="c-pause" title="Im lặng bao lâu thì cô coi là bạn đã nói xong">⏳${pause()}s</button></div>
      </div>
      <div class="row" id="c-typerow" hidden><input class="input" id="c-text" placeholder="Gõ tiếng Trung — hoặc tiếng Việt nếu bí…" style="flex:1"><button class="btn" id="c-send">Gửi</button></div>
      <p class="small center" id="c-status"></p></div>`;
    const t0 = Date.now(); clock = setInterval(() => { const c = $('#c-clock'); if (c) c.textContent = A.fmt((Date.now() - t0) / 1000); else clearInterval(clock); }, 1000);
    $('#c-end').onclick = () => finish(mode, topic);
    $('#c-replay').onclick = () => { if (!lastZh) return; replayN++; A.speak(lastZh, replayN > 1 ? Math.max(0.6, rate() - 0.2) : rate()); setTimeout(() => replayN = 0, 4000); };
    $('#c-speed').onclick = () => { const L = [0.6, 0.75, 0.9, 1, 1.15]; S.comp.rate = L[(L.findIndex(v => v >= rate() - 0.01) + 1) % L.length]; save(); $('#c-speed').textContent = S.comp.rate + '×'; A.toast('Tốc độ cô nói: ' + S.comp.rate + '×', 1200); };
    $('#c-pause').onclick = () => { S.comp.pause = PAUSES[(PAUSES.indexOf(pause()) + 1) % PAUSES.length]; save(); $('#c-pause').textContent = '⏳' + S.comp.pause + 's'; A.toast(`Cô chờ bạn im lặng ${S.comp.pause} giây mới trả lời (chạm nút để gửi ngay).`, 2200); };
    $('#c-type').onclick = () => { const r = $('#c-typerow'); r.hidden = !r.hidden; if (!r.hidden) { V.stopHear(); token++; setPhase('wait', 'Gõ bên dưới'); $('#c-text').focus(); } };
    $('#c-text').onkeydown = e => { if (e.key === 'Enter') $('#c-send').click(); };
  }
  const status = h => { const s = $('#c-status'); if (s) s.innerHTML = h; };

  function addMsg(role, o = {}) {
    const log = $('#c-log'); if (!log) return document.createElement('div');
    const d = document.createElement('div'); d.className = 'msg ' + role + (role === 'ai' && S.comp.hide && o.zh ? ' veil' : '');
    if (role === 'me') d.innerHTML = o.html || `<div class="han">${esc(o.zh)}</div>${o.note ? `<div class="small muted">${o.note}</div>` : ''}`;
    else d.innerHTML = `${o.explain || o.help ? `<div class="help">🇻🇳 ${esc(o.explain || o.help)}</div>` : ''}${o.zh ? `<div class="han zh">${esc(o.zh)}</div>` : ''}${o.py ? `<div class="py">${esc(o.py)}</div>` : ''}${o.vi ? `<div class="vi muted">${esc(o.vi)}</div>` : ''}${o.fix ? `<div class="fix">✏️ ${esc(o.fix)}</div>` : ''}${o.natural ? `<div class="nat">🌿 Người bản xứ hay nói: ${esc(o.natural)}</div>` : ''}${o.news?.length ? `<div class="chips">${o.news.map(w => `<button class="chip sm" data-say="${esc(w[0])}"><span class="han">${esc(w[0])}</span> ${esc(w[1] || '')} · ${esc(w[2] || '')} <span class="good">＋</span></button>`).join('')}</div>` : ''}${o.done ? `<div class="good"><b>🎯 ${esc(o.done)}</b></div>` : ''}${o.note ? `<div class="small muted">${o.note}</div>` : ''}`;
    if (role === 'ai') d.onclick = e => { const c = e.target.closest('[data-say]'); if (c) return A.speak(c.dataset.say, rate()); if (d.classList.contains('veil')) return d.classList.remove('veil'); if (o.zh) A.speak(o.zh, rate()); };
    log.appendChild(d); log.scrollTop = log.scrollHeight; return d;
  }
  const typing = () => { const d = addMsg('ai'); d.classList.add('typing'); d.classList.remove('veil'); d.innerHTML = '<i></i><i></i><i></i>'; d.onclick = null; return d; };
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
    token++; mt = newMetrics(); hist = []; cur = { mode, topic }; lastZh = ''; sayQ = Promise.resolve(); micDead = !V.engine(); typedWait = null;
    frame(mode, topic);
    const t = token;
    $('#c-send').onclick = () => { const v = $('#c-text').value.trim(); if (!v) return; $('#c-text').value = ''; if (typedWait) return typedWait(v); if (!['free', 'teacher', 'roleplay'].includes(mode)) return; if (A.hanOnly(v).length) userSays(v, {}); else help(v); };
    if (['free', 'teacher', 'roleplay'].includes(mode)) {
      $('#c-orb').onclick = orbTap;
      $('#c-help').onclick = () => askVi();
      if (mode === 'free') await review(t);
      if (!alive(t)) return;
      const name = B.mem().profile.name;
      const open = mode === 'free' ? `(BẮT ĐẦU) Chào ${name} thật tự nhiên (nếu bộ nhớ có chuyện buổi trước thì hỏi thăm ngắn), rồi mở đầu chủ đề: ${topic || 'hỏi hôm nay muốn nói chuyện gì'}.`
        : mode === 'teacher' ? `(BẮT ĐẦU) Nội dung người học muốn học hôm nay: "${topic || 'tùy cô chọn theo lỗi hay gặp và cấp HSK'}". Chào ngắn rồi bắt đầu điểm kiến thức đầu tiên theo chu trình.`
          : `(BẮT ĐẦU) Mô tả bối cảnh và nhiệm vụ trong EXPLAIN, rồi nhân vật nói câu đầu tiên.`;
      return aiTurn(open, t);
    }
    $('#c-help').style.visibility = 'hidden';
    if (mode === 'pron') return runPron(topic, t);
    if (mode === 'quick') return runQuick(t);
    if (mode === 'hsk') return runHsk(+topic || S.level, t);
  }
  const extraFor = () => cur.mode === 'roleplay' && SCEN[cur.topic] ? `TÌNH HUỐNG: ${SCEN[cur.topic].name}. Bạn đóng vai: ${SCEN[cur.topic].you}. Nhiệm vụ của người học: ${SCEN[cur.topic].goal}.` : cur.topic ? `CHỦ ĐỀ/NỘI DUNG: ${cur.topic}` : '';

  /* ---------- Một lượt của AI ---------- */
  async function aiTurn(userText, t) {
    setPhase('think'); status('');
    const dots = typing(), helpMode = userText.startsWith('(TRỢ GIÚP)');
    let o, note = '';
    if (S.ai.key) {
      const spoken = new Set();
      try {
        hist.push({ role: 'user', content: userText });
        const reply = await A.askStream(hist.slice(-8), null, { // 8 lượt gần nhất: đủ ngữ cảnh, không vượt hạn mức token/phút
          sys: B.system(cur.mode, extraFor()), max: 450, temp: 0.75, timeout: 25000,
          onText: p => {
            if (!alive(t) || helpMode) return;
            for (const k of ['EXPLAIN', 'ZH']) {
              if (spoken.has(k)) continue;
              const m = p.match(new RegExp(`(?:^|\\n)\\s*[*#-]*\\s*${k}\\s*\\**\\s*[:：]\\s*([^\\n]+)\\n`, 'i'));
              if (m) { spoken.add(k); if (dots.isConnected) dots.classList.add('early'); say(m[1].replace(/\*\*/g, '').trim(), t, k === 'EXPLAIN' ? 'vi' : 'zh'); }
            }
          },
        });
        hist.push({ role: 'assistant', content: reply });
        o = B.parse(reply); o._spoken = spoken;
      } catch (e) {
        hist.pop();
        if (cur.mode !== 'free') { dots.remove(); addMsg('ai', { note: `<span class="bad">AI lỗi: ${esc(e.message.slice(0, 140))}</span> — chạm nút để thử lại.` }); setPhase('wait', 'Chạm để thử lại'); $('#c-orb').onclick = () => { $('#c-orb').onclick = orbTap; aiTurn(userText, ++token); }; return; }
        o = A.talkOffline(userText.startsWith('(') ? '' : userText); note = `AI tạm lỗi (${esc(e.message.slice(0, 80))}) → dùng câu hỏi có sẵn.`;
      }
    } else { o = A.talkOffline(userText.startsWith('(') ? '' : userText); note = 'Chưa bật AI → câu hỏi có sẵn.'; }
    dots.remove();
    if (!alive(t)) return;
    if (o.say) return runHelp(o, t);
    o.note = note;
    // Bộ nhớ & từ vựng ngay trong lúc nói
    (o.news || []).forEach(w => { mt.words.push(w); B.captureWord(w[0], w[1], w[2], { zh: o.zh, py: o.py, vi: o.vi }); });
    (o.logs || []).forEach(l => mt.logs.push(l));
    if (o.fix) { const [right, why] = o.fix.split(/\s+[—–-]\s+/); const lastMe = [...mt.turns].reverse().find(x => x.role === 'me'); mt.logs.push(['sửa', lastMe?.text || '', right, why]); B.addError({ type: 'sửa trong hội thoại', wrong: lastMe?.text || '', right, why }); }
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

  let silent = 0, micDead = false, typedWait = null;
  /** Không có micro: chờ người học gõ. */
  function typed(t, label) {
    $('#c-typerow').hidden = false; setPhase('wait', label || 'Gõ câu trả lời bên dưới'); $('#c-text').focus();
    const t0 = performance.now();
    return new Promise(res => typedWait = v => { typedWait = null; res(alive(t) ? { text: v, ms: Math.round(performance.now() - t0) } : null); });
  }
  async function hearTurn(t, label, opt = {}) {
    if (micDead) return typed(t, (label || 'Trả lời') + ' — gõ bên dưới' + (opt.lang === 'vi' ? ' (tiếng Việt)' : ''));
    setPhase(opt.lang === 'vi' ? 'vi' : 'listen', label);
    const base = $('#c-label')?.textContent;
    const r = await V.hear({
      silence: opt.pron ? 3000 : pause() * 1000, ...opt,
      onPartial: p => status(`<span class="han">${esc(p)}</span>`),
      onLevel: v => { const o = $('#c-orb'); if (o) o.style.setProperty('--lv', v.toFixed(2)); },
      onWait: ms => { const l = $('#c-label'); if (l && alive(t)) l.textContent = ms == null ? base : `Gửi sau ${Math.max(1, Math.ceil(ms / 1000))}s… chạm để gửi ngay`; $('#c-orb')?.classList.toggle('waiting', ms != null); },
    });
    $('#c-orb')?.classList.remove('waiting');
    if (!alive(t)) return null;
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
    const t = ++token;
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
    const t = ++token; mt.help++; B.adjust({ help: true });
    if (viText) { addMsg('me', { zh: '🇻🇳 ' + viText }); mt.turns.push({ role: 'me', text: viText, vi: true }); }
    if (!S.ai.key) { const q = A.TALK_BANK.find(x => x[1] === (hist.at(-1)?.content || '')) || A.TALK_BANK.find(x => x[0] <= S.level); return runHelp({ help: 'Bạn có thể trả lời thế này. Đọc theo cô nhé.', say: q[4], saypy: q[5], sayvi: q[6], q: q[1], qpy: q[2], qvi: q[3] }, t); }
    aiTurn(`(TRỢ GIÚP) ${viText ? `Người học muốn nói ý này bằng tiếng Trung: "${viText}". Dạy câu đó.` : 'Người học im lặng lâu, không biết trả lời câu vừa rồi. Gợi ý và dạy một câu trả lời mẫu dễ.'}`, t);
  }
  /** Đọc theo tới khi đạt (tối đa 3 lần), chấm từng chữ. */
  async function repeatAfter(t, zh, label = 'Đọc theo') {
    let best = 0;
    for (let i = 0; i < 3; i++) {
      if (!alive(t)) return best;
      const r = await hearTurn(t, i ? 'Đọc lại nhé' : label, { pron: true });
      if (!alive(t)) return best;
      if (!r) { await say(zh, t, 'zh'); continue; }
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
    await say((o.help || 'Câu này nói thế này') + '. Nghe cô đọc rồi đọc theo nhé.', t, 'vi'); await say(o.say, t, 'zh', Math.min(rate(), 0.75));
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
    const txt = await A.askStream([{ role: 'user', content: prompt }], null, { sys: 'Bạn là giáo viên tiếng Trung soạn đề luyện nói cho người Việt. Chỉ trả về JSON hợp lệ, không markdown. Pinyin có dấu, đúng biến điệu. Câu tự nhiên như người Bắc Kinh nói.', max, temp: 0.8, timeout: 30000 });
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
    const prev = S.comp.hide; S.comp.hide = true; // che chữ: thi nói thật không có chữ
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
      for (let s = 20; s > 0 && alive(t); s--) { setPhase('wait', `Chuẩn bị… ${s}s (chạm để nói luôn)`); if (await Promise.race([sleep(1000).then(() => 0), new Promise(r => $('#c-orb').onclick = () => r(1))])) break; }
      $('#c-orb').onclick = () => V.stopHear();
      let all = '', t0 = Date.now();
      while (alive(t) && Date.now() - t0 < 90000) {
        const r = await hearTurn(t, `Đang nói… ${Math.round((Date.now() - t0) / 1000)}s / 90s`, { silence: 4000, maxWait: 6000 });
        if (!r) break; all += r.text + '，'; status(`<span class="han">${esc(all)}</span>`); if (r.conf) mt.pron.push(r.conf);
      }
      if (alive(t)) { mt.turns.push({ role: 'me', text: '[nói theo chủ đề] ' + (all || '(im lặng)') }); addMsg('me', { zh: all || '…', note: `${A.hanOnly(all).length} chữ` }); }
    }
    S.comp.hide = prev; save();
    if (alive(t)) finish('hsk', 'HSK ' + lv, `Đây là bài thi nói HSK ${lv}. Phần 1 (nghe-nhắc lại) điểm khớp trung bình ${listenSc.length ? Math.round(listenSc.reduce((a, b) => a + b, 0) / listenSc.length) : 0}%. Hãy cho biết trong "summary" người học có đạt mức HSK ${lv} không và còn thiếu gì.`, lv);
  }

  /* ---------- Kết thúc & báo cáo ---------- */
  async function finish(mode, topic, extra = '', level) {
    const t = ++token; A.stopSpeak(); V.stopHear(); clearInterval(clock);
    if (!mt || !mt.turns.some(x => x.role === 'me')) return A.go('ai');
    const view = $('#view');
    view.innerHTML = `<div class="card pad center"><div class="c-orb think big"><span class="c-ring"></span></div><h3>Cô đang chấm và viết nhận xét…</h3><p class="muted small">Đánh giá phát âm, từ vựng, ngữ pháp, nghe, nói, độ trôi chảy · cập nhật bộ nhớ và từ vựng ôn tập.</p></div>`;
    const r = await B.report(mode, mt, { topic: SCEN[topic]?.name || topic, extra, level });
    if (t !== token) return;
    showReport(mode, r);
  }
  function showReport(mode, r) {
    const bar = (k) => { const v = r.scores[k]; return v == null ? '' : `<div class="rbar"><span>${B.SKILLS[k]}</span><div><i style="width:${v}%" class="${v >= 80 ? 'g' : v >= 60 ? 'y' : 'r'}"></i></div><b>${v}</b></div>`; };
    const vals = Object.values(r.scores).filter(v => v != null), avg = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
    const nx = r.next && MODES[r.next.mode] ? r.next : B.nextLesson();
    $('#view').innerHTML = `<div class="report card pad">
      <div class="rep-head"><div class="grade g-${avg >= 85 ? 'A' : avg >= 70 ? 'B' : avg >= 55 ? 'C' : 'D'}">${avg}</div><div><h2>Nhận xét buổi ${MODES[mode].name.toLowerCase()}</h2><p class="muted">${A.dateKey()} · ${Math.max(1, Math.round((Date.now() - mt.start) / 60000))} phút · ${mt.turns.filter(x => x.role === 'me').length} lượt nói · ${mt.help} lần nhờ giúp</p></div></div>
      <div class="teacher"><div class="t-ava">👩‍🏫</div><div><p>${esc(r.summary)}</p>${(r.strengths || []).length ? `<p class="good">👍 ${r.strengths.map(esc).join(' · ')}</p>` : ''}</div></div>
      ${Object.keys(B.SKILLS).map(bar).join('')}
      ${(r.errors || []).length ? `<h3>Lỗi cần sửa</h3><div class="c-errs">${r.errors.slice(0, 8).map(e => `<div class="c-err"><span class="tag">${esc(e.type || '')}</span>${e.wrong ? `<s class="han">${esc(e.wrong)}</s> → ` : ''}<b class="han" data-say="${esc(e.right)}">${esc(e.right)}</b>${e.why ? `<div class="small muted">${esc(e.why)}</div>` : ''}</div>`).join('')}</div>` : ''}
      ${(r.natural || []).length ? `<h3>Nói tự nhiên hơn</h3>${r.natural.map(n => `<div class="c-err"><span class="han">${esc(n.said)}</span> → <b class="han" data-say="${esc(n.better)}">${esc(n.better)}</b><div class="small muted">${esc(n.why || '')}</div></div>`).join('')}` : ''}
      ${r.saved?.length ? `<h3>Từ đã lưu vào ôn tập (${r.saved.length})</h3><div class="chips">${r.saved.map(w => `<button class="chip" data-say="${esc(w.h)}"><span class="han">${esc(w.h)}</span> ${esc(w.p)} · ${esc(String(w.m).split(/[·;]/)[0])}</button>`).join('')}</div><p class="small muted">Các từ này sẽ xuất hiện trong phần Ôn từ cũ của buổi học và trang Từ vựng.</p>` : ''}
      <div class="card pad c-next"><span class="muted small">BÀI TIẾP THEO</span><div class="c-next-row"><div><b>${MODES[nx.mode].icon} ${MODES[nx.mode].name}${nx.topic ? ' · ' + esc(SCEN[nx.topic]?.name || nx.topic) : ''}</b><p class="small muted">${esc(nx.why || '')}</p></div><button class="btn" id="r-next">Học tiếp</button></div></div>
      <div class="row"><button class="btn ghost" id="r-home">Về Trợ lý AI</button><a class="btn ghost" href="#progress">📈 Xem tiến độ</a></div></div>`;
    $('#view').querySelectorAll('[data-say]').forEach(b => b.onclick = () => A.speak(b.dataset.say, rate()));
    $('#r-next').onclick = () => setup(nx.mode, nx.topic);
    $('#r-home').onclick = () => A.go('ai');
    A.beep(avg >= 60);
  }
  A.companion = { setup, start };
})();
