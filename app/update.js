/* 🔄 Tự nhận bản mới.
   Vì sao cần: app thêm vào màn hình chính của iPhone/iPad KHÔNG tải lại trang khi mở lại — nó tiếp tục trang cũ đang nằm trong bộ nhớ,
   nên bản sửa đã lên GitHub nhiều giờ mà máy vẫn chạy bản cũ. Tệp này hỏi máy chủ "bản mới nhất là số mấy" (bỏ qua bộ nhớ đệm):
   lúc mở app, mỗi lần quay lại app, và 30 phút một lần. Thấy số lớn hơn số đang chạy thì tự tải lại
   (đang trong buổi học, đang nói chuyện với AI hoặc đang mở khung nhập thì CHỜ, chỉ hiện một dải báo để người học tự bấm).
   Số phiên bản = số `?v=N` của chính tệp này trong index.html → mỗi lần sửa chỉ cần đổi `?v=N` như cũ. */
(() => {
  'use strict';
  const A = window.App || (window.App = {});
  const CUR = +((document.currentScript?.src || '').match(/[?&]v=(\d+)/) || [])[1] || 0;
  const TRIED = 'tlt.upd.tried'; /* sessionStorage: bản đã thử tải lại, để không lặp vô hạn nếu máy chủ còn trả trang cũ */
  let latest = CUR, lastAt = 0, checking = false;
  /* Vừa tải lại bằng địa chỉ có ?v=N: trả thanh địa chỉ về dạng gọn. */
  try { if (/^\?v=\d+$/.test(location.search)) window.history.replaceState(null, '', location.pathname + location.hash); } catch { }

  const busy = () => !!(A.session?.running || document.querySelector('#modal, #lock')
    || /^#(ai|talk)\b/.test(location.hash) || window.speechSynthesis?.speaking);

  async function check(force) {
    if (checking || !CUR || !navigator.onLine || (!force && Date.now() - lastAt < 10 * 6e4)) return latest > CUR;
    checking = true; lastAt = Date.now();
    try {
      const r = await fetch('index.html?_=' + Date.now(), { cache: 'no-store' });
      if (r.ok) { const n = +((await r.text()).match(/update\.js\?v=(\d+)/) || [])[1] || 0; if (n > latest) latest = n; }
    } catch { /* mất mạng: thử lại lần sau */ }
    checking = false;
    if (latest > CUR) offer();
    return latest > CUR;
  }

  function apply() {
    try { sessionStorage[TRIED] = latest; } catch { }
    try { A.save?.(); A.sync?.flush?.(); } catch { }
    /* Địa chỉ có ?v=N mới → trình duyệt không lấy lại index.html cũ trong bộ nhớ đệm. Giữ nguyên trang đang xem (#…). */
    setTimeout(() => location.replace(location.pathname + '?v=' + latest + location.hash), 250);
  }

  function bar() {
    if (document.getElementById('upd-bar')) return;
    const b = document.createElement('button'); b.id = 'upd-bar'; b.type = 'button';
    b.innerHTML = `🔄 Có bản mới (v${latest}). <b>Chạm để cập nhật</b>`;
    b.onclick = apply; document.body.appendChild(b);
  }

  function offer() {
    let tried = 0; try { tried = +sessionStorage[TRIED] || 0; } catch { }
    if (tried >= latest) return bar();      /* đã thử tải lại mà vẫn bản cũ → không tự lặp, để người học bấm */
    if (busy()) return bar();               /* đang học / đang nói: không cắt ngang */
    apply();
  }

  A.update = { get version() { return CUR; }, get latest() { return latest; }, check: () => check(true), apply };

  document.addEventListener('DOMContentLoaded', () => setTimeout(() => check(true), 1500));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(Date.now() - lastAt > 6e4); });
  addEventListener('pageshow', e => { if (e.persisted) check(true); });
  addEventListener('online', () => check(false));
  addEventListener('hashchange', () => { if (latest > CUR && !busy()) offer(); else check(false); });
  setInterval(() => { if (!document.hidden) check(false); }, 30 * 6e4);
})();
