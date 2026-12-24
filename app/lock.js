/* 🔒 Khóa cửa bằng mã 4 số. Mở app phải nhập mã; nhập đúng một lần thì máy đó được nhớ (localStorage 'tlt.lock').
   ĐÂY LÀ KHÓA NHẸ: trang là web tĩnh công khai, mã chỉ được kiểm ở trình duyệt nên chỉ chặn được người tò mò mở nhầm,
   không chặn được người rành kỹ thuật. Dữ liệu học vốn nằm trong máy của người học, không nằm trên trang.
   Khi làm tài khoản + mật khẩu thật (máy chủ kiểm tra) thì thay tệp này.
   Mã không ghi thẳng trong mã nguồn: chỉ lưu giá trị băm (HASH). Đổi mã: tính lại bằng hàm h() bên dưới trong bảng điều khiển trình duyệt. */
(() => {
  'use strict';
  const KEY = 'tlt.lock', HASH = '13a18fdb', LEN = 4;
  const h = s => { let x = 2166136261; for (let r = 0; r < 3; r++) for (const ch of s + '|tlt-lock|' + r) { x ^= ch.charCodeAt(0); x = Math.imul(x, 16777619) >>> 0; } return x.toString(16); };
  const ok = () => { try { return localStorage[KEY] === HASH; } catch { return false; } };
  window.AppLock = { lock() { try { localStorage.removeItem(KEY); } catch { } location.reload(); }, get open() { return ok(); } };
  if (ok()) return;

  const root = document.documentElement; root.classList.add('locked');
  const el = document.createElement('div'); el.id = 'lock'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Nhập mã để vào');
  el.innerHTML = `<div class="lock-box">
    <img src="assets/tkup-logo.webp" alt="" class="lock-logo">
    <h1>Trợ lý tiếng Trung</h1>
    <p id="lock-msg">Nhập mã 4 số để vào</p>
    <div class="lock-dots" aria-hidden="true">${'<i></i>'.repeat(LEN)}</div>
    <div class="lock-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-k="${n}">${n}</button>`).join('')}<span></span><button type="button" data-k="0">0</button><button type="button" data-k="del" aria-label="Xóa một số">⌫</button></div>
  </div>`;
  let code = '', wait = false;
  const dots = () => el.querySelectorAll('.lock-dots i').forEach((d, i) => d.classList.toggle('on', i < code.length));
  const press = k => {
    if (wait) return;
    if (k === 'del') code = code.slice(0, -1); else if (code.length < LEN) code += k;
    dots();
    if (code.length < LEN) return;
    if (h(code) === HASH) { try { localStorage[KEY] = HASH; } catch { } root.classList.remove('locked'); removeEventListener('keydown', keys, true); el.remove(); return; }
    wait = true; el.querySelector('#lock-msg').textContent = 'Sai mã. Thử lại.'; el.classList.add('bad');
    setTimeout(() => { code = ''; dots(); el.classList.remove('bad'); wait = false; }, 700);
  };
  const keys = e => { /* bàn phím máy tính: số, Backspace. Chặn phím tắt của app phía sau lớp khóa. */
    if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del');
    if (!e.ctrlKey && !e.metaKey && e.key !== 'F5' && e.key !== 'F12' && e.key !== 'Tab') { e.stopPropagation(); e.preventDefault(); }
  };
  el.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); });
  addEventListener('keydown', keys, true);
  (document.body || root).appendChild(el);
})();
