/* AI Chinese Companion · giọng nói.
   - hear(): nhận giọng bằng Web Speech (nhanh, có chữ tạm) hoặc Whisper qua Groq/máy chủ (chính xác hơn, chạy cả iPhone).
   - Phát hiện im lặng (VAD) để tự dừng ghi âm; đo thời gian phản hồi.
   - bargeIn(): nghe micro trong lúc AI nói, người học cất tiếng thì ngắt lời AI (nên dùng tai nghe).
   - diagnose(): chấm phát âm theo từng chữ: đúng / sai thanh điệu / sai thanh mẫu / sai vận mẫu / bỏ sót. */
(() => {
  'use strict';
  const A = window.App, { S, save, D } = A;
  S.comp ||= { stt: 'auto', rate: 0.9, barge: false, mode: 'free' };
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(navigator.userAgent);
  const canRecord = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  // Whisper chạy qua Groq (hoặc máy chủ riêng): khóa Groq có thể là AI chính hoặc dự phòng (khi Claude là AI chính).
  const sttCfg = () => [S.ai, S.ai.backup].find(c => ['groq', 'cloud'].includes(c?.provider) && !!c.key);
  const whisperReady = () => canRecord && !!sttCfg();
  /** Chọn bộ nhận giọng: 'browser' | 'whisper' | null */
  function engine() {
    const pref = S.comp.stt;
    if (pref === 'whisper' && whisperReady()) return 'whisper';
    if (pref === 'browser' && A.hasMic) return 'browser';
    // iPhone: nhận giọng của trình duyệt lỗi (WebKit 321436). Android: nghe liên tục kêu "bíp" mỗi lần bật lại. → ưu tiên Whisper.
    if (whisperReady() && (isIOS || isAndroid || !A.hasMic)) return 'whisper';
    return A.hasMic ? 'browser' : whisperReady() ? 'whisper' : null;
  }

  /* ---------- Micro dùng chung (xin quyền một lần) ---------- */
  let stream = null, actx = null, analyser = null, buf = null;
  async function mic() {
    if (actx && actx.state !== 'running') await actx.resume().catch(() => { }); /* iOS treo AudioContext sau cuộc gọi / khi app ra nền */
    if (stream && stream.getTracks().some(t => t.readyState === 'live' && !t.muted)) return stream;
    releaseMic();
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') await actx.resume();
    const src = actx.createMediaStreamSource(stream);
    analyser = actx.createAnalyser(); analyser.fftSize = 1024; buf = new Float32Array(analyser.fftSize);
    src.connect(analyser);
    return stream;
  }
  function level() { if (!analyser) return 0; analyser.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; return Math.sqrt(s / buf.length); }
  function releaseMic() { try { stream?.getTracks().forEach(t => t.stop()); } catch { } stream = null; analyser = null; }

  /* ---------- Whisper ---------- */
  const HALLU = /字幕|谢谢观看|谢谢收看|请不吝|点赞|订阅|明镜|Amara|字幕由/;
  let recState = null;
  // Chạm nút khi đang nghe = "nói xong, gửi ngay" (giữ phần đã nói, không bỏ đi).
  let sending = false;
  function stopHear() { if (recState) recState.stop(); sending = true; try { A.stopListen(); } finally { sending = false; } } /* sending: A.stopListen() bên dưới không được biến "nói xong" thành "bỏ câu vừa nói" */
  /** Bỏ hẳn lượt nghe đang chạy (rời trang, kết thúc, app ra nền): dừng ghi, KHÔNG gửi Whisper, trả micro cho máy. */
  let cancelN = 0;
  function cancelHear(release) { if (sending) return; cancelN++; if (recState) recState.stop(); if (release) releaseMic(); } /* release: trả hẳn micro (rời phòng, ra nền); giữa các lượt thì giữ để iPhone không hỏi quyền lại */
  /** Ghi âm tới khi người nói dừng (VAD), gửi Whisper. Trả về {text, conf, ms} | {error}. */
  async function hearWhisper({ lang = 'zh', onLevel, onWait, maxWait = 9000, silence = 1500 } = {}) {
    const myCancel = cancelN;
    try { await mic(); } catch (e) { return { error: /denied|NotAllowed/i.test(e.name + e.message) ? 'blocked' : 'unsupported' }; }
    if (myCancel !== cancelN) return { error: 'silent' }; /* bị hủy ngay trong lúc xin micro */
    const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/aac'].find(t => MediaRecorder.isTypeSupported?.(t)) || '';
    const rec = new MediaRecorder(stream, type ? { mimeType: type } : {});
    const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const t0 = performance.now();
    let floor = 0.01, n = 0, speaking = false, firstVoice = 0, lastVoice = 0, done = false, raf;
    const finished = new Promise(res => rec.onstop = res);
    const stop = () => { if (done) return; done = true; cancelAnimationFrame(raf); clearInterval(raf); try { rec.stop(); } catch { } document.body.classList.remove('listening'); };
    recState = { stop };
    rec.start(250); document.body.classList.add('listening');
    const tick = () => {
      if (done) return;
      const v = level(), now = performance.now();
      // Độ ồn nền đo lúc đầu; chặn trên để tiếng vọng/tiếng ồn không đẩy ngưỡng quá cao (nói nhỏ bị coi là im lặng → cắt ngang).
      if (n < 8) { floor = Math.min(0.012, Math.max(0.004, (floor * n + v) / (n + 1))); n++; }
      const thr = Math.min(0.035, Math.max(0.014, floor * 2.5));
      onLevel?.(Math.min(1, v / 0.15));
      if (v > thr) { if (!speaking) { speaking = true; firstVoice = now; } lastVoice = now; }
      if (!speaking && now - t0 > maxWait) return stop();
      if (speaking && now - lastVoice > silence) return stop();
      if (speaking) onWait?.(now - lastVoice > 600 ? silence - (now - lastVoice) : null);
      if (now - t0 > 60000) return stop();
    };
    raf = setInterval(tick, 50);
    await finished; if (recState?.stop === stop) recState = null;
    if (myCancel !== cancelN) return { error: 'silent' }; /* đã bỏ lượt nghe này: không gửi đi */
    if (!speaking || lastVoice - firstVoice < 250) return { error: 'silent' };
    const blob = new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' });
    const ext = /mp4|aac|m4a/.test(blob.type) ? 'm4a' : 'webm';
    const fd = new FormData();
    fd.append('file', blob, 'speech.' + ext);
    fd.append('model', 'whisper-large-v3-turbo');
    fd.append('language', lang);
    fd.append('response_format', 'verbose_json');
    fd.append('temperature', '0');
    if (lang === 'zh' && !arguments[0]?.pron) fd.append('prompt', '以下是普通话的句子，使用简体中文。');
    try {
      const sc = sttCfg(); if (!sc) return { error: 'whisper', msg: 'chưa có khóa Groq' };
      arguments[0]?.onUpload?.();
      const ctl = new AbortController(), kill = setTimeout(() => ctl.abort(), 15000); let r;
      try { r = await fetch(A.aiBase(sc.provider) + '/audio/transcriptions', { method: 'POST', signal: ctl.signal, headers: { Authorization: 'Bearer ' + await A.aiBearer(sc) }, body: fd }); }
      finally { clearTimeout(kill); }
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return { error: 'whisper', msg: d.error?.message || 'HTTP ' + r.status, status: r.status, audio: blob };
      const segs = d.segments || [];
      const noSpeech = segs.length ? Math.min(...segs.map(s => s.no_speech_prob ?? 0)) : 0;
      let text = String(d.text || '').trim();
      if (!text || noSpeech > 0.7 || HALLU.test(text)) return { error: 'silent' };
      if (lang === 'zh') text = A.toSimp ? A.toSimp(text) : text;
      const lp = segs.length ? segs.reduce((a, s) => a + (s.avg_logprob ?? -0.5), 0) / segs.length : -0.4;
      return { text, conf: Math.round(100 * Math.exp(lp)), ms: Math.round(firstVoice - t0), audio: blob }; /* audio: bản ghi giọng người học, để nghe lại cạnh giọng mẫu */
    } catch (e) { return { error: 'network', msg: e.name === 'AbortError' ? 'Whisper trả lời quá lâu' : e.message, audio: blob }; } /* audio: máy chấm lỗi thì bản ghi vẫn còn để nghe lại và tự chấm */
  }

  /** Nghe một câu. opt: {lang:'zh'|'vi', onPartial, onLevel}. */
  async function hear(opt = {}) {
    // Luyện phát âm: ưu tiên nhận giọng của trình duyệt (Whisper hay tự sửa câu cho đúng, che mất lỗi).
    const eng = opt.pron && A.hasMic && !isIOS && S.comp.stt !== 'whisper' ? 'browser' : engine(); /* iPhone: nhận giọng của trình duyệt hỏng → vẫn dùng Whisper */
    if (!eng) return { error: 'unsupported' };
    A.stopSpeak();
    if (eng === 'whisper') {
      const r = await hearWhisper(opt);
      // Whisper lỗi (hết lượt, mạng) → dùng nhận giọng của trình duyệt nếu có
      if (r.error === 'whisper' || r.error === 'network') { if (A.hasMic && !isIOS) { /* iPhone: bộ nhận giọng của trình duyệt hỏng, chuyển sang nó là mất luôn micro cả buổi → chỉ báo lỗi để người học chạm nói lại */ A.toast('Whisper lỗi (' + (r.msg || r.error).slice(0, 80) + ') → dùng nhận giọng của trình duyệt.'); return hearBrowser(opt); } }
      return r;
    }
    return hearBrowser(opt);
  }
  /* Nghe liên tục bằng trình duyệt: gộp mọi đoạn bạn nói, chỉ chốt câu khi im lặng đủ `silence` ms
     (trình duyệt tự ngắt sau mỗi quãng nghỉ ngắn → tự bật lại và nối tiếp). */
  function hearBrowser({ lang, onPartial, onWait, maxWait = 12000, silence = 1500 } = {}) {
    return new Promise(res => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return res({ error: 'unsupported' });
      A.stopListen();
      const t0 = performance.now();
      let done = false, finals = '', interim = '', first = 0, lastHeard = 0, rec = null, fatal = null, restarts = 0;
      const text = () => (finals + interim).trim();
      const finish = () => {
        if (done) return; done = true; clearInterval(iv); recState = null;
        try { rec?.stop(); } catch { } document.body.classList.remove('listening');
        const t = text();
        res(t ? { text: t, ms: Math.round(first - t0) } : { error: fatal || 'silent' });
      };
      const open = () => {
        if (done) return;
        const r = rec = new SR(); r.lang = lang === 'vi' ? 'vi-VN' : 'zh-CN'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
        r.onresult = e => {
          let it = '';
          for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) finals += x[0].transcript; else it += x[0].transcript; }
          interim = it; lastHeard = performance.now(); if (!first) first = lastHeard;
          onPartial?.(text()); onWait?.(null);
        };
        r.onerror = e => { if (['not-allowed', 'service-not-allowed'].includes(e.error)) { fatal = 'blocked'; finish(); } else if (e.error === 'network') { fatal = 'network'; } else if (e.error === 'audio-capture') { fatal = 'blocked'; finish(); } };
        // Trình duyệt tự dừng (sau quãng nghỉ, hoặc trên iPhone sau mỗi câu): giữ chữ tạm, mở lại để nghe tiếp.
        r.onend = () => { if (done) return; finals += interim; interim = ''; if (fatal === 'network' || ++restarts > 40) return finish(); setTimeout(open, 60); };
        try { r.start(); document.body.classList.add('listening'); } catch { setTimeout(open, 250); }
      };
      const iv = setInterval(() => {
        const now = performance.now();
        if (!first) { if (now - t0 > maxWait) finish(); return; }
        const quiet = now - lastHeard;
        if (quiet >= silence) return finish();
        onWait?.(quiet > 600 ? silence - quiet : null);
        if (now - t0 > 90000) finish();
      }, 100);
      recState = { stop: finish };
      open();
    });
  }

  /* ---------- Ngắt lời bằng giọng nói ---------- */
  function bargeIn(onBarge) {
    if (!S.comp.barge || !canRecord) return () => { };
    let alive = true, loud = 0, iv;
    mic().then(() => {
      const base = level();
      iv = setInterval(() => {
        if (!alive) return;
        loud = level() > Math.max(0.05, base * 4) ? loud + 1 : 0;
        if (loud >= 6) { alive = false; clearInterval(iv); onBarge(); }
      }, 50);
    }).catch(() => { });
    return () => { alive = false; clearInterval(iv); };
  }

  /* ---------- Pinyin từng chữ (từ bộ từ vựng) ---------- */
  const TONE = { ā: 1, á: 2, ǎ: 3, à: 4, ē: 1, é: 2, ě: 3, è: 4, ī: 1, í: 2, ǐ: 3, ì: 4, ō: 1, ó: 2, ǒ: 3, ò: 4, ū: 1, ú: 2, ǔ: 3, ù: 4, ǖ: 1, ǘ: 2, ǚ: 3, ǜ: 4 };
  const SYL = /(?:[zcs]h|[bpmfdtnlgkhjqxrzcsyw])?(?:[aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+)(?:ng|n(?![aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])|r(?![aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]))?/gi;
  let charPy = null;
  function buildPy() {
    charPy = {};
    for (const w of D.words) {
      const chars = [...w.h], syl = String(w.p).toLowerCase().replace(/[’'·\-]/g, ' ').match(SYL) || [];
      if (syl.length !== chars.length) continue;
      chars.forEach((c, i) => { if (!charPy[c] || chars.length === 1) charPy[c] = syl[i]; });
    }
  }
  function sylInfo(s) {
    if (!s) return null;
    let tone = 5; const base = [...s].map(c => { if (TONE[c]) { tone = TONE[c]; return c.normalize('NFD')[0]; } return c; }).join('').replace(/v/g, 'ü');
    const ini = (base.match(/^(?:[zcs]h|[bpmfdtnlgkhjqxrzcsyw])/) || [''])[0];
    return { s, base, tone, ini, fin: base.slice(ini.length) };
  }
  const TN = { 1: 'thanh 1 (ngang)', 2: 'thanh 2 (lên)', 3: 'thanh 3 (xuống-lên)', 4: 'thanh 4 (xuống)', 5: 'thanh nhẹ' };
  /** Căn chỉnh câu mẫu với câu nhận được, chẩn đoán từng chữ. */
  function diagnose(target, said) {
    if (!charPy) buildPy();
    const a = [...A.hanOnly(target)], b = [...A.hanOnly(said)];
    const n = a.length, m = b.length, dp = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => i + j));
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    const out = []; let i = n, j = m;
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) { out.unshift({ t: a[i - 1], s: b[j - 1] }); i--; j--; }
      else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) { out.unshift({ t: a[i - 1], s: null }); i--; }
      else { j--; } // chữ thừa: bỏ qua
    }
    const issues = [];
    for (const x of out) {
      x.tp = charPy[x.t] || ''; x.sp = x.s ? charPy[x.s] || '' : '';
      if (x.s === x.t) { x.k = 'ok'; continue; }
      if (!x.s) { x.k = 'miss'; issues.push({ k: 'miss', ...x }); continue; }
      const T = sylInfo(x.tp), Sx = sylInfo(x.sp);
      if (T && Sx && T.base === Sx.base) x.k = T.tone === Sx.tone ? 'ok' : 'tone';      // đồng âm khác chữ = đúng
      else if (T && Sx && T.fin === Sx.fin) x.k = 'ini';
      else if (T && Sx && T.ini === Sx.ini) x.k = 'fin';
      else x.k = 'bad';
      if (x.k !== 'ok') issues.push({ ...x, T, S: Sx });
    }
    const ok = out.filter(x => x.k === 'ok').length;
    const score = n ? Math.round(100 * ok / Math.max(n, m * 0.85)) : 0;
    const html = out.map(x => `<span class="dg ${x.k}" title="${x.k === 'ok' ? '' : `Mẫu: ${x.tp}${x.sp ? ' · Nghe ra: ' + x.sp : ''}`}"><b>${x.t}</b><i>${x.tp || ''}</i></span>`).join('');
    const tips = [];
    for (const x of issues.slice(0, 3)) {
      if (x.k === 'miss') tips.push(`Chữ <b class="han">${x.t}</b> (${x.tp}) chưa nghe rõ — đọc to, đủ từng chữ.`);
      else if (x.k === 'tone') tips.push(`<b class="han">${x.t}</b> ${x.tp}: cần ${TN[x.T.tone]}, máy nghe ra ${TN[x.S.tone]}.`);
      else if (x.k === 'ini') tips.push(`<b class="han">${x.t}</b> ${x.tp}: phụ âm đầu <b>${x.T.ini || '∅'}</b>, máy nghe ra <b>${x.S.ini || '∅'}</b>.${hintIni(x.T.ini, x.S.ini)}`);
      else if (x.k === 'fin') tips.push(`<b class="han">${x.t}</b> ${x.tp}: vần <b>${x.T.fin}</b>, máy nghe ra <b>${x.S.fin}</b>.`);
      else tips.push(`<b class="han">${x.t}</b> (${x.tp}) bị nghe thành <b class="han">${x.s}</b> (${x.sp || '?'}).`);
    }
    return { score: Math.min(100, score), html, issues, tips };
  }
  function hintIni(t, s) {
    const H = { zh: 'zh: uốn lưỡi lên vòm, không bật hơi.', ch: 'ch: uốn lưỡi, bật hơi mạnh.', sh: 'sh: uốn lưỡi, như "s" nặng.', z: 'z: đầu lưỡi chạm chân răng, không uốn.', c: 'c: như "ts" bật hơi.', s: 's: đầu lưỡi sát răng, không uốn.', q: 'q: như "ch" tiếng Việt nhưng bật hơi, môi dẹt.', j: 'j: như "ch" tiếng Việt, không bật hơi.', x: 'x: như "x" tiếng Việt, môi dẹt.', r: 'r: uốn lưỡi, rung nhẹ, gần "r" nhẹ.', p: 'p: bật hơi mạnh (đặt tờ giấy trước miệng phải rung).', t: 't: bật hơi mạnh.', k: 'k: bật hơi mạnh.', b: 'b: không bật hơi, giống "p" tiếng Việt.', d: 'd: không bật hơi, giống "t" tiếng Việt.', g: 'g: không bật hơi, giống "c" tiếng Việt.' };
    return H[t] ? ' ' + H[t] : '';
  }
  /** Ghi nhận lỗi âm vào bộ nhớ để lần sau luyện đúng âm đó. */
  function logSounds(dg) {
    const s = A.brain.mem().sounds;
    for (const x of dg.issues) {
      const k = x.k === 'tone' ? `thanh ${x.T.tone}→${x.S.tone}` : x.k === 'ini' ? `${x.T.ini || '∅'}→${x.S.ini || '∅'}` : x.k === 'fin' ? `${x.T.fin}→${x.S.fin}` : null;
      if (k) s[k] = (s[k] || 0) + 1;
    }
    save();
  }

  A.voice = { engine, hear, stopHear, cancelHear, bargeIn, diagnose, logSounds, releaseMic, isIOS, canRecord, whisperReady };
})();
