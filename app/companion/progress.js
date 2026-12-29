/* AI Chinese Companion · Tiến độ (#progress) và Kiểm tra đầu vào.
   - Đo thời gian học thật: tính khi trang đang mở VÀ có thao tác trong 90 giây gần nhất (S.daily[ngày].sec).
   - Ảnh chụp mỗi ngày: số từ đã học/đã thuộc (S.daily[ngày].words/known) để vẽ đường tiến bộ.
   - Dashboard: thời gian tuần/tháng, số từ, 6 kỹ năng (từ báo cáo hội thoại), kỹ năng yếu, lỗi hay gặp, bài đề xuất.
   - Kiểm tra đầu vào: từ vựng thích ứng HSK 1–5 + nghe hiểu + đọc to → đặt cấp và độ khó. */
(() => {
  'use strict';
  const A = window.App, { $, esc, S, save, D, shuffle, sleep } = A, B = A.brain;

  /* ---------- Đo thời gian học ---------- */
  let lastAct = Date.now();
  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(e => addEventListener(e, () => lastAct = Date.now(), { passive: true, capture: true }));
  const today = () => (S.daily ||= {})[A.dateKey()] ||= { sec: 0, words: 0, known: 0 };
  function snapshot() {
    const d = today(), L = A.learned();
    d.words = L.length; d.known = L.filter(id => S.words[id].box >= 4).length;
  }
  function addMinutes(sec) { today().sec += sec; snapshot(); save(); }
  const busy = () => document.body.classList.contains('speaking') || document.body.classList.contains('listening');
  setInterval(() => {
    if (document.visibilityState === 'visible' && (Date.now() - lastAct < 90e3 || busy() || A.session?.running)) { today().sec += 15; if (Date.now() % 60e3 < 15e3) { snapshot(); save(); } }
  }, 15e3);
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { snapshot(); save(); } });
  D.ready.then(() => { snapshot(); save(); });
  A.track = { addMinutes };

  // Phút học theo ngày: lấy giá trị lớn hơn giữa thời gian đo được và phút của buổi học 50′ (dữ liệu cũ trước khi có bộ đo).
  function minutesOn(k) {
    const tracked = Math.round((S.daily?.[k]?.sec || 0) / 60);
    const ses = S.history.filter(h => h.date === k).reduce((a, h) => a + (h.minutes || 0), 0);
    const comp = (B.mem().sessions || []).filter(s => s.date === k).reduce((a, s) => a + (s.min || 0), 0);
    return Math.max(tracked, ses + comp);
  }
  const daysBack = n => [...Array(n)].map((_, i) => { const x = new Date(); x.setDate(x.getDate() - (n - 1) + i); return x; });

  /* ---------- Biểu đồ SVG (một chuỗi số liệu, một màu thương hiệu, có chú thích khi rê chuột) ---------- */
  function bars(data, { h = 150, unit = '', max } = {}) {
    const W = 600, pad = 30, top = 14, M = max || Math.max(10, ...data.map(d => d.v));
    const bw = (W - pad) / data.length, gap = Math.min(10, bw * 0.25), gridV = [0, M / 2, M].map(v => Math.round(v));
    return `<svg class="chart" viewBox="0 0 ${W} ${h + 22}" role="img">
      ${gridV.map(v => { const y = top + (h - top) * (1 - v / M); return `<line x1="${pad}" x2="${W}" y1="${y}" y2="${y}" class="grid"/><text x="${pad - 4}" y="${y + 4}" class="ax" text-anchor="end">${v}</text>`; }).join('')}
      ${data.map((d, i) => { const bh = Math.max(d.v ? 3 : 0, (h - top) * d.v / M), x = pad + i * bw + gap / 2, y = h - bh, w = bw - gap; return `<g class="bar"><title>${esc(d.tip || d.label)}: ${d.v}${unit}</title><rect x="${pad + i * bw}" y="${top}" width="${bw}" height="${h - top}" class="hit"/>${d.v ? '' : `<line x1="${x}" x2="${x + w}" y1="${h}" y2="${h}" class="zero"/>`}<path ${d.v ? '' : 'hidden'} d="M${x},${h} V${y + Math.min(4, bh)} q0,-4 4,-4 h${Math.max(0, w - 8)} q4,0 4,4 V${h} Z" class="${d.on ? 'on' : ''}"/>${d.show ? `<text x="${x + w / 2}" y="${y - 4}" text-anchor="middle" class="val">${d.v}</text>` : ''}</g>`; }).join('')}
      ${data.map((d, i) => i % Math.ceil(data.length / 10) === 0 || i === data.length - 1 ? `<text x="${pad + i * bw + bw / 2}" y="${h + 16}" text-anchor="middle" class="ax">${esc(d.label)}</text>` : '').join('')}
    </svg>`;
  }
  function line(data, { h = 150 } = {}) {
    const W = 600, pad = 34, top = 12, M = Math.max(10, ...data.map(d => d.v)), m = 0;
    const X = i => pad + (W - pad - 8) * i / Math.max(1, data.length - 1), Y = v => top + (h - top) * (1 - (v - m) / (M - m || 1));
    const pts = data.map((d, i) => `${X(i).toFixed(1)},${Y(d.v).toFixed(1)}`).join(' ');
    return `<svg class="chart" viewBox="0 0 ${W} ${h + 22}" role="img">
      ${[0, M / 2, M].map(v => `<line x1="${pad}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${pad - 4}" y="${Y(v) + 4}" text-anchor="end" class="ax">${Math.round(v)}</text>`).join('')}
      <polyline points="${pts}" class="ln"/>
      ${data.map((d, i) => `<g class="pt"><title>${esc(d.label)}: ${d.v} từ</title><circle cx="${X(i)}" cy="${Y(d.v)}" r="9" class="hit"/><circle cx="${X(i)}" cy="${Y(d.v)}" r="4"/></g>`).join('')}
      <text x="${X(data.length - 1)}" y="${Y(data.at(-1).v) - 8}" text-anchor="end" class="val">${data.at(-1).v}</text>
      ${data.map((d, i) => i % 5 === 0 || i === data.length - 1 ? `<text x="${X(i)}" y="${h + 16}" text-anchor="middle" class="ax">${esc(d.label)}</text>` : '').join('')}
    </svg>`;
  }
  const dm = x => `${x.getDate()}/${x.getMonth() + 1}`;
  const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

  /* ---------- Trang Tiến độ ---------- */
  A.pages.progress = {
    title: 'Tiến độ',
    render(view) {
      snapshot();
      const m = B.mem(), L = A.learned();
      const week = daysBack(7).map(x => { const k = A.dateKey(x); return { label: WD[x.getDay()], tip: dm(x), v: minutesOn(k), show: true, on: k === A.dateKey() }; });
      const month = daysBack(30).map(x => { const k = A.dateKey(x); return { label: dm(x), v: minutesOn(k), on: k === A.dateKey() }; });
      const weeks = [...Array(12)].map((_, w) => { const ds = daysBack(84).slice(w * 7, w * 7 + 7); return { label: dm(ds[0]), tip: `Tuần ${dm(ds[0])}–${dm(ds[6])}`, v: ds.reduce((a, x) => a + minutesOn(A.dateKey(x)), 0), show: true, on: w === 11 }; });
      let lastW = 0; const words = daysBack(30).map(x => { const d = S.daily?.[A.dateKey(x)]; if (d?.words) lastW = d.words; return { label: dm(x), v: lastW }; });
      const wk = week.reduce((a, d) => a + d.v, 0), mo = month.reduce((a, d) => a + d.v, 0);
      const prevWk = daysBack(14).slice(0, 7).reduce((a, x) => a + minutesOn(A.dateKey(x)), 0);
      const known = L.filter(id => S.words[id].box >= 4).length, chat = (S.custom || []).length;
      const sk = m.skills, weak = B.weakSkills(), nx = B.nextLesson();
      const lastS = m.sessions.slice(-12);
      const trend = k => { const v = lastS.map(s => s.scores?.[k]).filter(x => x != null); return v.length >= 2 ? v.at(-1) - v[0] : null; };
      view.innerHTML = `<div class="page-head"><h2>📈 Tiến độ học tập</h2><p class="muted small">Thời gian tính khi bạn thật sự thao tác trên web (không tính lúc để tab mở mà bỏ đi).</p></div>
        ${!m.placedAt ? `<div class="card pad c-banner"><div><b>🧭 Chưa kiểm tra trình độ đầu vào</b><p class="small muted">6 phút: từ vựng, nghe hiểu, đọc to. Cô giáo AI sẽ dạy đúng sức bạn.</p></div><button class="btn" id="p-test">Làm ngay</button></div>` : ''}
        <div class="stats">
          <div class="card stat"><b>${wk}′</b><span>tuần này${prevWk ? ` · ${wk >= prevWk ? '▲' : '▼'} ${Math.abs(wk - prevWk)}′ so với tuần trước` : ''}</span></div>
          <div class="card stat"><b>${(mo / 60).toFixed(1)}h</b><span>30 ngày qua</span></div>
          <button class="card stat" id="p-words"><b>${L.length} ›</b><span>từ đã học · ${known} đã thuộc · ${A.fun.canSay()} tự nói được. <u>Xem và kiểm tra</u></span></button>
          <div class="card stat"><b>${A.streakAlive()}🔥</b><span>chuỗi ngày · HSK ${S.level} · ước lượng ${m.levelEst.toFixed(1)}</span></div>
        </div>
        <div class="grid2 p-grid">
          <div class="card pad"><h3>Thời gian học 7 ngày (phút)</h3>${bars(week)}</div>
          <div class="card pad"><div class="row" style="margin:0;justify-content:space-between"><h3 style="margin:0">Theo tháng</h3><div class="seg sm" id="p-seg"><button class="on" data-v="d">30 ngày</button><button data-v="w">12 tuần</button></div></div><div id="p-month">${bars(month)}</div></div>
          <div class="card pad"><h3>Số từ đã học (30 ngày)</h3>${line(words)}</div>
          <div class="card pad"><h3>Kỹ năng</h3>${Object.keys(B.SKILLS).map(k => { const v = sk[k], tr = trend(k); return `<div class="rbar"><span>${B.SKILLS[k]}</span><div><i style="width:${v ?? 0}%" class="${v == null ? '' : v >= 80 ? 'g' : v >= 60 ? 'y' : 'r'}"></i></div><b>${v ?? '—'}${tr ? ` <small class="${tr > 0 ? 'good' : 'bad'}">${tr > 0 ? '▲' : '▼'}${Math.abs(tr)}</small>` : ''}</b></div>`; }).join('')}
            <p class="small muted">${Object.keys(sk).length ? `Trung bình động từ ${m.sessions.length} buổi hội thoại.` : 'Chưa có dữ liệu: hoàn thành một buổi ở Trợ lý AI để có điểm 6 kỹ năng.'}${weak.length ? ` <b class="bad">Cần luyện: ${weak.map(k => B.SKILLS[k]).join(', ')}.</b>` : ''}</p></div>
        </div>
        <div class="card pad c-next"><span class="muted small">BÀI ĐỀ XUẤT TIẾP THEO</span><div class="c-next-row"><div><b>${B.MODES[nx.mode].icon} ${B.MODES[nx.mode].name}${nx.topic ? ' · ' + esc(B.SCEN[nx.topic]?.name || nx.topic) : ''}</b><p class="small muted">${esc(nx.why || '')}</p></div><button class="btn" id="p-next">Bắt đầu</button></div></div>
        <div class="grid2 p-grid">
          <div class="card pad"><h3>Lỗi hay gặp</h3>${B.topErrors(8).map(e => `<div class="c-err">${e.wrong ? `<s class="han">${esc(e.wrong)}</s> → ` : ''}<b class="han">${esc(e.right)}</b> <span class="muted small">×${e.n}</span>${e.why ? `<div class="small muted">${esc(e.why)}</div>` : ''}</div>`).join('') || '<p class="muted small">Chưa có.</p>'}
            ${Object.keys(m.sounds).length ? `<p class="small"><b>Âm hay sai:</b> ${Object.entries(m.sounds).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${esc(k)} ×${n}`).join(' · ')}</p>` : ''}</div>
          <div class="card pad"><h3>Các buổi hội thoại gần đây</h3>${[...m.sessions].reverse().slice(0, 8).map(s => `<div class="p-ses"><b>${B.MODES[s.mode]?.icon || ''} ${esc(s.date)}</b> · ${s.min}′ · ${s.turns} lượt<div class="small muted">${esc(s.summary)}</div></div>`).join('') || '<p class="muted small">Chưa có.</p>'}</div>
        </div>
        <div class="card pad"><h3>Cô nhớ gì về bạn</h3>
          <div class="grid2"><label class="field">Tên<input class="input" id="p-name" value="${esc(m.profile.name)}"></label><label class="field">Công việc<input class="input" id="p-job" value="${esc(m.profile.job)}"></label>
          <label class="field">Mục tiêu học<input class="input" id="p-goal" value="${esc(m.profile.goals)}"></label><label class="field">Sở thích<input class="input" id="p-int" value="${esc(m.profile.interests)}" placeholder="bóng đá, cà phê, quay video…"></label></div>
          ${m.notes.length ? `<ul class="small">${m.notes.map((n, i) => `<li>${esc(n)} <button class="link" data-del="${i}">xóa</button></li>`).join('')}</ul>` : '<p class="small muted">Cô sẽ tự ghi nhớ thêm sau mỗi buổi nói chuyện.</p>'}
          <div class="row"><button class="btn ghost sm" id="p-retest">🧭 Kiểm tra lại trình độ</button></div></div>`;
      $('#p-words').onclick = () => A.learnedPanel();
      const seg = $('#p-seg'); seg.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); $('#p-month').innerHTML = bars(b.dataset.v === 'w' ? weeks : month); };
      [['p-name', 'name'], ['p-job', 'job'], ['p-goal', 'goals'], ['p-int', 'interests']].forEach(([id, k]) => $('#' + id).onchange = e => { m.profile[k] = e.target.value.trim(); save(); A.toast('Đã lưu — cô sẽ dùng thông tin này khi nói chuyện.', 1800); });
      view.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { m.notes.splice(+b.dataset.del, 1); save(); A.go('progress'); });
      $('#p-next').onclick = () => { location.hash = '#ai'; setTimeout(() => A.companion.setup(nx.mode, nx.topic), 50); };
      ($('#p-test') || {}).onclick = placement; $('#p-retest').onclick = placement;
      if (location.hash === '#progress' && sessionStorage.placeNow) { delete sessionStorage.placeNow; placement(); }
    },
  };

  /* ---------- Kiểm tra đầu vào ---------- */
  async function placement() {
    const view = $('#view'), res = { vocab: {}, listen: {}, read: [] };
    const box = () => { view.innerHTML = `<div class="card pad c-place"><div class="row" style="justify-content:space-between;margin:0"><b>🧭 Kiểm tra trình độ</b><span class="small muted" id="pl-step"></span></div><div id="pl-q"></div></div>`; return $('#pl-q'); };
    const q = box(), step = s => $('#pl-step').textContent = s;
    const ask = (opts) => new Promise(r => A.mcq(q, { ...opts, onDone: r }));
    // Phần 1: từ vựng thích ứng — 6 từ mỗi cấp, đúng ≥5 thì lên cấp, <4 thì dừng.
    let top = 0;
    for (let lv = 1; lv <= 5; lv++) {
      const pool = shuffle(D.byLevel[lv]).slice(0, 6); let ok = 0;
      for (let i = 0; i < pool.length; i++) {
        const w = pool[i]; step(`Phần 1/3 · Từ vựng HSK ${lv} · ${i + 1}/6`);
        const wrong = shuffle(D.byLevel[lv].filter(x => x.id !== w.id && x.m !== w.m)).slice(0, 3);
        const choices = shuffle([w, ...wrong]).map(x => ({ label: esc(String(x.m).split(/[·;]/)[0]), ok: x === w }));
        choices.push({ label: '🤷 Không biết', ok: false });
        if (await ask({ prompt: `<div class="han big-han">${esc(w.h)}</div><p class="muted small">Chọn nghĩa đúng (không đoán bừa — chọn "Không biết" nếu chưa học)</p>`, choices })) ok++;
        if (i >= 3 && ok + (5 - i) < 4) break; // chắc chắn trượt cấp này
      }
      res.vocab[lv] = ok;
      if (ok >= 4) top = lv; if (ok < 5) break;
    }
    // Phần 2: nghe hiểu — 3 câu ở cấp vừa đạt (và cấp kế tiếp nếu đạt cao).
    const lvL = Math.max(1, Math.min(5, top || 1)); let lok = 0;
    const sents = shuffle((D.byLevel[lvL] || []).filter(w => w.e && w.ev)).slice(0, 4);
    for (let i = 0; i < sents.length; i++) {
      const w = sents[i]; step(`Phần 2/3 · Nghe hiểu HSK ${lvL} · ${i + 1}/${sents.length}`);
      const wrong = shuffle((D.byLevel[lvL] || []).filter(x => x.ev && x !== w)).slice(0, 3);
      const choices = shuffle([w, ...wrong]).map(x => ({ label: esc(x.ev), ok: x === w }));
      const p = ask({ prompt: `<button class="btn ghost" id="pl-play">🔊 Nghe lại</button><p class="muted small">Nghe câu, chọn nghĩa đúng (không hiện chữ)</p>`, choices, audio: w.e });
      $('#pl-play').onclick = () => A.speak(w.e, 0.85);
      if (await p) lok++;
    }
    res.listen = { level: lvL, ok: lok, n: sents.length };
    // Phần 3: đọc to 3 câu (đo phát âm thật bằng nhận giọng).
    const read = shuffle((D.byLevel[lvL] || []).filter(w => w.e)).slice(0, 3);
    if (A.voice.engine()) {
      for (let i = 0; i < read.length; i++) {
        const w = read[i]; step(`Phần 3/3 · Đọc to ${i + 1}/3`);
        q.innerHTML = `<div class="q-prompt"><div class="han" style="font-size:1.6rem">${esc(w.e)}</div><div class="py">${esc(w.ep)}</div><p class="muted small">Bấm 🎤 rồi đọc to câu trên.</p></div><div class="row center"><button class="btn mic big" id="pl-mic">🎤 Đọc</button><button class="btn ghost" id="pl-skip">Bỏ qua</button></div><div id="pl-fb" class="center"></div>`;
        const sc = await new Promise(r => {
          $('#pl-skip').onclick = () => r(null);
          $('#pl-mic').onclick = async () => { $('#pl-mic').disabled = true; $('#pl-fb').innerHTML = '<span class="muted">Đang nghe…</span>'; const x = await A.voice.hear({ pron: true }); if (x.error) { $('#pl-fb').innerHTML = `<span class="bad">${A.micHelp(x.error)}</span>`; $('#pl-mic').disabled = false; return; } const dg = A.voice.diagnose(w.e, x.text); A.voice.logSounds(dg); $('#pl-fb').innerHTML = `<div class="dgs">${dg.html}</div><b>${dg.score}%</b>`; await sleep(1600); r(dg.score); };
        });
        if (sc != null) res.read.push(sc);
      }
    }
    // Kết quả
    const vScore = Object.values(res.vocab), est = Math.max(1, top) + (res.vocab[top + 1] ? res.vocab[top + 1] / 6 : 0) * 0.9;
    const pron = res.read.length ? Math.round(res.read.reduce((a, b) => a + b, 0) / res.read.length) : null;
    const listen = res.listen.n ? Math.round(100 * res.listen.ok / res.listen.n) : null;
    const m = B.mem();
    m.levelEst = Math.round(Math.max(1, Math.min(5.9, est - (listen != null && listen < 50 ? 0.5 : 0))) * 10) / 10;
    m.diff = listen == null ? 3 : listen >= 75 ? 3 : listen >= 50 ? 2 : 1;
    if (pron != null) m.skills.pron = m.skills.pron == null ? pron : Math.round((m.skills.pron + pron) / 2);
    if (listen != null) m.skills.listen = m.skills.listen == null ? listen : Math.round((m.skills.listen + listen) / 2);
    m.skills.vocab = m.skills.vocab ?? Math.round(100 * vScore.reduce((a, b) => a + b, 0) / (vScore.length * 6));
    m.placedAt = Date.now(); m.placement = res; save();
    const sug = Math.max(1, Math.min(5, Math.floor(m.levelEst + 0.2) === top && top < 5 && res.vocab[top] === 6 ? top + 1 : Math.max(1, top)));
    view.innerHTML = `<div class="card pad report"><h2>Kết quả kiểm tra đầu vào</h2>
      <p>Trình độ ước lượng: <b>HSK ${m.levelEst.toFixed(1)}</b> · Độ khó hội thoại bắt đầu: <b>${m.diff}/5</b></p>
      ${Object.entries(res.vocab).map(([l, ok]) => `<div class="rbar"><span>Từ vựng HSK ${l}</span><div><i style="width:${Math.round(ok / 6 * 100)}%" class="${ok >= 5 ? 'g' : ok >= 4 ? 'y' : 'r'}"></i></div><b>${ok}/6</b></div>`).join('')}
      ${listen != null ? `<div class="rbar"><span>Nghe hiểu HSK ${res.listen.level}</span><div><i style="width:${listen}%" class="${listen >= 75 ? 'g' : listen >= 50 ? 'y' : 'r'}"></i></div><b>${listen}%</b></div>` : ''}
      ${pron != null ? `<div class="rbar"><span>Đọc to</span><div><i style="width:${pron}%" class="${pron >= 80 ? 'g' : pron >= 60 ? 'y' : 'r'}"></i></div><b>${pron}%</b></div>` : '<p class="small muted">Chưa đo được phát âm (không có micro).</p>'}
      <p>Đề xuất học lộ trình <b>HSK ${sug}</b>${sug !== S.level ? ` (hiện đang chọn HSK ${S.level})` : ' — đúng cấp bạn đang học'}.</p>
      <div class="row">${sug !== S.level ? `<button class="btn" id="pl-set">Chuyển sang HSK ${sug}</button>` : ''}<a class="btn ${sug !== S.level ? 'ghost' : ''}" href="#ai">Nói chuyện với cô</a><a class="btn ghost" href="#progress">Xem tiến độ</a></div></div>`;
    $('#pl-set')?.addEventListener('click', () => { S.level = sug; save(); A.toast(`Đã chuyển sang HSK ${sug}.`); A.go('ai'); });
  }
  A.placement = placement;
  // Nút "Làm bài kiểm tra" ở trang Trợ lý AI
  document.addEventListener('click', e => { if (e.target.closest('#c-place')) { sessionStorage.placeNow = 1; } }, true);
})();
