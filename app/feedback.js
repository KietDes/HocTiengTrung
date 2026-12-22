/* Bong bóng góp ý: luôn hiện ở góc màn hình. Gặp lỗi lúc học → bấm, gõ vài chữ.
   Tự ghi kèm: trang, phần buổi học, nội dung đang hiện, ngày giờ phút. Lưu trong trình duyệt (S.feedback).
   Lần làm việc sau: bấm "Sao chép" rồi dán cho AI sửa. */
(() => {
  'use strict';
  const A = window.App, { $, esc, S, save } = A;
  const list = () => (S.feedback ||= []);
  const pad = n => String(n).padStart(2, '0');
  const stamp = t => { const d = new Date(t); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

  /** Chụp lại "đang ở đâu" lúc mở bong bóng. */
  function where() {
    const page = $(`#nav a[data-page="${A.page}"] span`)?.textContent || A.pages[A.page]?.title || A.page;
    const step = A.session?.running ? A.session.where?.() : '';
    const pick = ['.modal-box .wc-han', '#step .q-sent', '#step .q-han', '#step .q-mean', '#step .wc-han', '#step .sp-han', '#step .big-word', '#step h3', '#view .q-sent', '#view .q-han', '#view .wc-han', '#view .big-word', '#view .msg:last-child .zh']
      .map(s => document.querySelector(s)?.textContent?.trim()).find(Boolean) || '';
    return { page, step: step || '', shown: pick.replace(/\s+/g, ' ').slice(0, 80), hash: location.hash || '#today' };
  }

  function render() {
    let b = $('#fb-btn');
    if (!b) {
      b = document.createElement('button'); b.id = 'fb-btn'; b.title = 'Ghi lỗi / góp ý (tự ghi trang, ngày giờ)';
      b.onclick = toggle; document.body.appendChild(b);
    }
    const n = list().filter(x => !x.done).length;
    b.innerHTML = `💬${n ? `<b>${n}</b>` : ''}`;
  }

  function toggle() {
    const old = $('#fb-panel'); if (old) return old.remove();
    const ctx = where(), at = Date.now();
    const p = document.createElement('div'); p.id = 'fb-panel'; p.setAttribute('role', 'dialog');
    p.innerHTML = `<div class="fb-head"><b>💬 Ghi lỗi / góp ý</b><button class="x" aria-label="Đóng">×</button></div>
      <p class="small muted fb-ctx">📍 ${esc(ctx.page)}${ctx.step ? ' › ' + esc(ctx.step) : ''}${ctx.shown ? ` · đang hiện: <span class="han">${esc(ctx.shown)}</span>` : ''}<br>🕒 ${stamp(at)}</p>
      <textarea id="fb-text" rows="3" placeholder="Lỗi gì? Ví dụ: câu 2 đọc sai từ, nút không bấm được…"></textarea>
      <div class="row"><button class="btn sm" id="fb-save">Lưu ghi chú</button><span class="small muted">Ctrl+Enter để lưu</span></div>
      <div id="fb-list"></div>
      <div class="row fb-foot"><button class="btn ghost sm" id="fb-copy">📋 Sao chép lỗi chưa sửa</button><button class="btn ghost sm" id="fb-dl">⬇ Tải file</button></div>`;
    document.body.appendChild(p);
    const ta = p.querySelector('#fb-text'); ta.focus();
    p.querySelector('.x').onclick = () => p.remove();
    const add = () => {
      const text = ta.value.trim(); if (!text) return ta.focus();
      list().push({ at, ...ctx, text, done: false }); save(); ta.value = ''; draw(); render();
      A.toast('✅ Đã ghi. Lần sau bấm 💬 → Sao chép rồi dán cho AI sửa.', 2500);
    };
    p.querySelector('#fb-save').onclick = add;
    ta.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) add(); if (e.key === 'Escape') p.remove(); };
    p.querySelector('#fb-copy').onclick = async () => {
      const md = toMd(list().filter(x => !x.done));
      if (!md) return A.toast('Không có lỗi nào chưa sửa.');
      try { await navigator.clipboard.writeText(md); A.toast('📋 Đã sao chép. Dán vào khung chat với AI.'); }
      catch { const t = document.createElement('textarea'); t.value = md; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); A.toast('📋 Đã sao chép.'); }
    };
    p.querySelector('#fb-dl').onclick = () => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([toMd(list()) || '(trống)'], { type: 'text/markdown' }));
      a.download = `gop-y-${A.dateKey()}.md`; a.click();
    };
    draw();
  }

  function draw() {
    const box = $('#fb-list'); if (!box) return;
    const L = list().map((x, i) => ({ ...x, i })).sort((a, b) => a.done - b.done || b.at - a.at);
    box.innerHTML = L.length ? L.map(x => `<div class="fb-item ${x.done ? 'done' : ''}"><div class="small muted">${stamp(x.at)} · ${esc(x.page)}${x.step ? ' › ' + esc(x.step) : ''}${x.shown ? ` · <span class="han">${esc(x.shown)}</span>` : ''}</div>
      <div>${esc(x.text)}</div><div class="fb-act"><button class="link" data-done="${x.i}">${x.done ? '↺ Chưa sửa' : '✓ Đã sửa'}</button> <button class="link" data-del="${x.i}">🗑 Xóa</button></div></div>`).join('')
      : '<p class="small muted">Chưa có ghi chú nào.</p>';
    box.querySelectorAll('[data-done]').forEach(b => b.onclick = () => { const x = list()[+b.dataset.done]; x.done = !x.done; save(); draw(); render(); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (!confirm('Xóa ghi chú này?')) return; list().splice(+b.dataset.del, 1); save(); draw(); render(); });
  }

  function toMd(L) {
    if (!L.length) return '';
    return `# Góp ý khi học (${L.length})\n\n` + L.sort((a, b) => a.at - b.at).map((x, i) =>
      `${i + 1}. [${stamp(x.at)}] ${x.page}${x.step ? ' › ' + x.step : ''} (${x.hash})${x.shown ? ` — đang hiện: "${x.shown}"` : ''}\n   ${x.text.replace(/\n/g, '\n   ')}`).join('\n');
  }

  A.feedback = { list, toMd, open: toggle };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render); else render();
})();
