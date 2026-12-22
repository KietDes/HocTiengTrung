/* AI Chinese Companion · Supabase (tùy chọn).
   Bật trong ⚙️ Cài đặt → "Tài khoản & đồng bộ": dán Project URL + anon key (khóa công khai, an toàn khi bật RLS).
   - Đăng nhập bằng mã gửi qua email (không mật khẩu).
   - Đồng bộ toàn bộ tiến độ (bảng learner_state, ghi đè theo bản mới hơn). Khóa AI KHÔNG bao giờ được gửi lên.
   - Lưu báo cáo mỗi buổi hội thoại (bảng companion_sessions).
   - AI qua máy chủ: nhà cung cấp 'cloud' gọi Edge Function companion-ai (khóa Groq nằm ở máy chủ).
   Cấu hình lưu riêng ở localStorage 'tlt2-cloud' để xóa tiến độ không mất cấu hình. */
(() => {
  'use strict';
  const A = window.App, { $, esc, S, save } = A;
  const CK = 'tlt2-cloud';
  const cfg = (() => { try { return JSON.parse(localStorage[CK] || '{}'); } catch { return {}; } })();
  const saveCfg = () => localStorage[CK] = JSON.stringify(cfg);
  let sb = null, user = null;

  async function client() {
    if (sb) return sb;
    if (!cfg.url || !cfg.anon) return null;
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
    sb = createClient(cfg.url, cfg.anon, { auth: { persistSession: true, storageKey: 'tlt2-sb', detectSessionInUrl: true } });
    const { data } = await sb.auth.getSession(); user = data.session?.user || null;
    sb.auth.onAuthStateChange((_e, s) => { const was = user; user = s?.user || null; if (user && !was) pull(); });
    return sb;
  }
  async function token() { const c = await client(); if (!c) throw Error('Chưa cấu hình Supabase'); const { data } = await c.auth.getSession(); if (!data.session) throw Error('Chưa đăng nhập tài khoản (⚙️ Cài đặt)'); return data.session.access_token; }

  /* ---------- Đồng bộ ---------- */
  const strip = () => { const d = JSON.parse(localStorage.tlt2 || '{}'); if (d.ai) d.ai = { ...d.ai, key: d.ai.provider === 'cloud' ? 'cloud' : '', backup: undefined }; return d; };
  let lastSent = '', busy = false;
  async function push(force) {
    if (!user || busy) return; const raw = localStorage.tlt2 || ''; if (!force && raw === lastSent) return;
    busy = true;
    try {
      const now = new Date().toISOString();
      const { error } = await sb.from('learner_state').upsert({ user_id: user.id, data: strip(), updated_at: now });
      if (!error) { lastSent = raw; cfg.syncedAt = now; saveCfg(); }
    } finally { busy = false; }
  }
  async function pull() {
    if (!user) return;
    const { data, error } = await sb.from('learner_state').select('data,updated_at').eq('user_id', user.id).maybeSingle();
    if (error) return A.toast('Đồng bộ lỗi: ' + esc(error.message));
    if (!data) return push(true); // lần đầu: đưa tiến độ máy này lên
    if (!cfg.syncedAt && !confirm('Tài khoản đã có tiến độ (từ máy khác). Tải tiến độ đó về máy này? (Hủy = giữ tiến độ máy này và ghi đè lên tài khoản)')) return push(true);
    if (!cfg.syncedAt) cfg.syncedAt = '0';
    // Bản trên tài khoản mới hơn lần đồng bộ cuối của máy này → máy khác đã học thêm → tải về.
    if (cfg.syncedAt && data.updated_at > cfg.syncedAt) {
      const d = data.data; d.ai = { ...(d.ai || {}), key: S.ai.provider === 'cloud' || d.ai?.provider === 'cloud' ? 'cloud' : S.ai.key, backup: S.ai.backup };
      cfg.syncedAt = data.updated_at; saveCfg();
      A.toast('⬇ Đã tải tiến độ mới nhất từ tài khoản.');
      A.replaceAll(d); // tải lại trang
    } else push();
  }
  setInterval(() => push(), 30e3);
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') push(); else if (user) pull(); });

  async function saveSession(rec) {
    if (!user) return;
    try { await sb.from('companion_sessions').insert({ user_id: user.id, mode: rec.mode, topic: rec.topic, minutes: rec.minutes, scores: rec.report.scores, report: { ...rec.report, saved: (rec.report.saved || []).map(w => w.h) }, transcript: rec.transcript }); } catch { }
  }

  /* ---------- Cài đặt ---------- */
  const orig = A.openSettings;
  A.openSettings = async () => {
    await orig();
    const box = $('#modal .modal-box'); if (!box) return;
    await client().catch(() => null);
    const stt = S.comp?.stt || 'auto';
    box.insertAdjacentHTML('beforeend', `<h3>Trợ lý AI</h3>
      <label class="field">Nhận giọng nói<select id="st-stt"><option value="auto">Tự động (Whisper trên iPhone, trình duyệt trên máy tính)</option><option value="browser">Trình duyệt (nhanh, miễn phí, không giới hạn)</option><option value="whisper">Whisper qua Groq (chính xác hơn, tính vào hạn mức giây âm thanh)</option></select></label>
      <h3>Tài khoản & đồng bộ (Supabase, không bắt buộc)</h3>
      <p class="muted small">Dùng chung tiến độ trên điện thoại và máy tính, và giữ khóa AI ở máy chủ thay vì trong trình duyệt. Cách tạo: xem <code>docs/SETUP-COMPANION.md</code>.</p>
      <div class="grid2"><label class="field">Project URL<input class="input" id="sb-url" value="${esc(cfg.url || '')}" placeholder="https://xxxx.supabase.co"></label><label class="field">anon public key<input class="input" id="sb-anon" value="${esc(cfg.anon || '')}" placeholder="eyJ…" autocomplete="off"></label></div>
      <div id="sb-auth">${!cfg.url ? '' : user ? `<p class="small">✅ Đã đăng nhập: <b>${esc(user.email)}</b>${cfg.syncedAt ? ` · đồng bộ lúc ${new Date(cfg.syncedAt).toLocaleString('vi-VN')}` : ''}</p>
        <div class="row"><button class="btn ghost sm" id="sb-sync">⇅ Đồng bộ ngay</button><button class="btn ghost sm" id="sb-ai">${S.ai.provider === 'cloud' ? '✅ Đang dùng AI qua máy chủ' : '🔒 Dùng AI qua máy chủ (khóa không nằm trong trình duyệt)'}</button><button class="btn ghost sm" id="sb-out">Đăng xuất</button></div>`
        : `<div class="row"><input class="input" id="sb-email" type="email" placeholder="email của bạn" style="flex:1"><button class="btn ghost" id="sb-send">Gửi mã đăng nhập</button></div><div class="row" id="sb-otp-row" hidden><input class="input" id="sb-otp" inputmode="numeric" placeholder="mã 6 số trong email" style="flex:1"><button class="btn" id="sb-verify">Đăng nhập</button></div>`}</div>
      <p class="small" id="sb-msg"></p>`);
    const msg = h => box.querySelector('#sb-msg').innerHTML = h;
    box.querySelector('#st-stt').value = stt;
    box.querySelector('#st-stt').onchange = e => { S.comp.stt = e.target.value; save(); };
    const setCfg = () => { cfg.url = box.querySelector('#sb-url').value.trim().replace(/\/$/, ''); cfg.anon = box.querySelector('#sb-anon').value.trim(); saveCfg(); sb = null; user = null; A.openSettings(); };
    box.querySelector('#sb-url').onchange = setCfg; box.querySelector('#sb-anon').onchange = setCfg;
    box.querySelector('#sb-send')?.addEventListener('click', async () => {
      const email = box.querySelector('#sb-email').value.trim(); if (!email) return;
      msg('Đang gửi…');
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href.split('#')[0] } });
      if (error) return msg(`<span class="bad">${esc(error.message)}</span>`);
      box.querySelector('#sb-otp-row').hidden = false; msg('Đã gửi. Mở email: bấm link đăng nhập, hoặc nhập mã 6 số vào ô dưới.');
    });
    box.querySelector('#sb-verify')?.addEventListener('click', async () => {
      const { error } = await sb.auth.verifyOtp({ email: box.querySelector('#sb-email').value.trim(), token: box.querySelector('#sb-otp').value.trim(), type: 'email' });
      if (error) return msg(`<span class="bad">${esc(error.message)}</span>`);
      user = (await sb.auth.getUser()).data.user; await pull(); A.openSettings();
    });
    box.querySelector('#sb-sync')?.addEventListener('click', async () => { msg('Đang đồng bộ…'); await pull(); await push(true); msg('<span class="good">Đã đồng bộ.</span>'); });
    box.querySelector('#sb-out')?.addEventListener('click', async () => { await sb.auth.signOut(); user = null; if (S.ai.provider === 'cloud') { S.ai.provider = 'groq'; S.ai.key = ''; save(); } A.openSettings(); });
    box.querySelector('#sb-ai')?.addEventListener('click', async () => {
      msg('Đang kiểm tra máy chủ AI…');
      const keep = { ...S.ai };
      Object.assign(S.ai, { provider: 'cloud', key: 'cloud', models: [], model: '' });
      try { const ids = await A.aiModels(); msg(`<span class="good">✅ Máy chủ AI hoạt động (${esc(ids[0])}). Khóa trong trình duyệt đã được xóa.</span>`); delete S.ai.backup; save(); }
      catch (e) { Object.assign(S.ai, keep); save(); msg(`<span class="bad">Máy chủ AI lỗi: ${esc(e.message.slice(0, 160))}. Kiểm tra đã deploy Edge Function companion-ai và đặt GROQ_API_KEY chưa.</span>`); }
    });
  };

  A.cloud = { aiBase: () => cfg.url + '/functions/v1/companion-ai', token, saveSession, push, pull, get user() { return user; } };
  if (cfg.url && cfg.anon) client().then(() => user && pull()).catch(e => console.warn('Supabase', e));
})();
