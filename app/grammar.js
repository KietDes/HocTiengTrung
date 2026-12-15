/* Trang Ngữ pháp: mẫu câu theo đúng cấp HSK đang chọn (data/grammar.json), ví dụ bấm để nghe,
   bài trắc nghiệm chấm ngay (âm báo qua .feedback), lưu tiến độ localStorage.hanhocGrammar. */
(() => {
  const H = window.HanHoc; if (!H) return;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const prog = JSON.parse(localStorage.hanhocGrammar || '{}');
  let data = null;

  function mount() {
    const v = $('#view'), L = +H.state.level;
    if (!data) { v.innerHTML = '<article class="card">Đang tải ngữ pháp…</article>'; fetch('../data/grammar.json?v=1').then(r => r.json()).then(d => { data = d; if (H.page === 'grammar') mount(); }); return; }
    const rows = data.map((g, i) => ({ g, i })).filter(x => x.g.hsk === L), done = rows.filter(x => prog[x.i] >= 2).length;
    v.innerHTML = `<div class="page-lead"><div><p class="eyebrow">NGỮ PHÁP · HSK ${L}</p><h2>${rows.length} mẫu câu cốt lõi của HSK ${L}.</h2><p>Đọc công thức → nghe ví dụ → làm 2 câu. Đúng cả 2 là thuộc ✓.</p></div><span class="level-badge">${done}/${rows.length}<small>đã thuộc</small></span></div>
${rows.map(({ g, i }, n) => `<article class="card grammar-card ${prog[i] >= 2 ? 'mastered' : ''}"><div class="row space"><small>HSK ${L} · MẪU ${n + 1}${prog[i] >= 2 ? ' · ✓ ĐÃ THUỘC' : ''}</small></div>
<h2 class="g-title">${esc(g.p)}</h2><p class="g-formula">${esc(g.f)}</p><p>${esc(g.m)}</p>
${g.ex.map(e => `<div class="g-ex" onclick="speak('${esc(e[0])}',0.85)" title="Bấm để nghe"><b class="hanline" data-meaning="${esc(e[2])}">🔊 ${esc(e[0])}</b><div class="copy-py">${esc(e[1])}</div><div class="copy-vi">${esc(e[2])}</div></div>`).join('')}
<div class="g-quiz">${g.q.map((q, k) => `<div class="g-q"><p><b>${k + 1}.</b> ${esc(q[0]).replace('___', '<span class="g-blank">___</span>')} <small class="muted">(${esc(q[3])})</small></p><div class="row">${q[1].map((o, j) => `<button class="btn secondary" onclick="HanGrammar.answer(${i},${k},${j},this)">${esc(o)}</button>`).join('')}</div><p class="feedback" id="gq-${i}-${k}"></p></div>`).join('')}</div></article>`).join('') || '<article class="card">Chưa có mẫu câu cho cấp này.</article>'}`;
  }

  function answer(i, k, j, btn) {
    const q = data[i].q[k], ok = j === q[2], fb = $(`#gq-${i}-${k}`);
    btn.parentElement.querySelectorAll('button').forEach((b, x) => { b.disabled = true; b.classList.toggle('g-right', x === q[2]); b.classList.toggle('g-wrong', x === j && !ok); });
    const full = q[0].replace('___', q[1][q[2]]);
    fb.textContent = ok ? `Đúng! ${full}` : `Đáp án: ${q[1][q[2]]} → ${full}`;
    const key = i + ':' + k; prog.ans = prog.ans || {}; prog.ans[key] = ok;
    prog[i] = data[i].q.filter((_, x) => prog.ans[i + ':' + x]).length;
    localStorage.hanhocGrammar = JSON.stringify(prog);
    H.speak(full, 0.85);
  }

  window.HanGrammar = { answer };
  const prev = H.afterRender;
  H.afterRender = () => { if (H.page === 'grammar') mount(); prev && prev(); };
  if (H.page === 'grammar') H.render();
})();
