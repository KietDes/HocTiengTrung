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

  /* ---------- Đồng bộ (offline-first, gộp hai chiều) ----------
     Mỗi máy học offline bình thường. Khi có mạng: tải bản trên tài khoản → gộp với bản trong máy theo từng bản ghi
     (A.mergeState: từ nào ôn gần hơn thì giữ, lịch sử và nhật ký ngày thì gộp) → ghi lại cả hai nơi.
     Không bao giờ ghi đè mù, nên học trên điện thoại và máy tính xen kẽ không mất tiến độ. */
  const strip = () => { const d = JSON.parse(localStorage.tlt2 || '{}'); if (d.ai) d.ai = { ...d.ai, key: d.ai.provider === 'cloud' ? 'cloud' : '', backup: undefined }; return d; };
  let lastSent = '', busy = false, pulled = false;
  async function push(force) {
    if (!user || busy || !pulled || window.App?.sync?.on) return; /* đã bật đồng bộ GitHub: đường Supabase cũ đứng yên, không gộp chồng lên nhau */ const raw = localStorage.tlt2 || ''; if (!force && raw === lastSent) return;
    busy = true;
    try {
      const now = new Date().toISOString();
      const { error } = await sb.from('learner_state').upsert({ user_id: user.id, data: strip(), updated_at: now });
      if (!error) { lastSent = raw; cfg.syncedAt = now; saveCfg(); setBadge('ok'); } else setBadge('err', error.message);
    } catch (e) { setBadge('err', e.message); } finally { busy = false; }
  }
  async function pull() {
    if (!user || window.App?.sync?.on) return;
    const { data, error } = await sb.from('learner_state').select('data,updated_at').eq('user_id', user.id).maybeSingle();
    if (error) { setBadge('err', error.message); return A.toast('Đồng bộ lỗi: ' + esc(error.message)); }
    const first = !pulled; pulled = true;
    if (!data) return push(true); // tài khoản mới: đưa tiến độ máy này lên
    if (data.updated_at === cfg.syncedAt) return push(); // máy chủ không có gì mới
    const local = JSON.stringify(S);
    const m = A.mergeState(S, A.migrateDoc(data.data || {}));
    m.ai = S.ai; if (A.session?.running) m.active = S.active;
    A.adopt(m); save();
    cfg.syncedAt = data.updated_at; saveCfg();
    await push(true);
    if (JSON.stringify(S).length !== local.length) { if (!A.session?.running && A.page !== 'ai') A.go(A.page); if (!first) A.toast('⇅ Đã gộp tiến độ mới từ máy khác.', 2500); }
  }
  /* Dấu đồng bộ nhỏ cạnh chuỗi ngày: ☁️ xanh = đã đồng bộ, ⚠️ = lỗi. */
  function setBadge(st, msg) {
    let b = document.getElementById('sync-dot'); const host = document.querySelector('.side-foot'); if (!host) return;
    if (!b) { b = document.createElement('span'); b.id = 'sync-dot'; b.className = 'sync-dot'; host.prepend(b); b.onclick = () => A.openSettings?.(); }
    b.textContent = st === 'ok' ? '☁️' : '⚠️'; b.title = st === 'ok' ? `Đã đồng bộ lúc ${new Date().toLocaleTimeString('vi-VN')}` : 'Đồng bộ lỗi: ' + (msg || '');
  }
  setInterval(() => push(), 30e3);
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') push(); else if (user) pull(); });
  addEventListener('online', () => user && pull());

  /** Lưu mỗi buổi học 50 phút thành một dòng riêng (bảng lesson_reports) để thống kê lâu dài. */
  async function saveLesson(rep) {
    if (!user) return;
    try { await sb.from('lesson_reports').upsert({ user_id: user.id, id: rep.id, day_key: rep.date, level: rep.level, day: rep.day, route: rep.route || null, minutes: rep.minutes, overall: rep.overall, passed: rep.passed, parts: rep.parts, report: rep }); } catch { }
  }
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

  A.cloud = { aiBase: () => cfg.url + '/functions/v1/companion-ai', token, saveSession, saveLesson, push, pull, get user() { return user; } };
  if (cfg.url && cfg.anon) client().then(() => user && pull()).catch(e => console.warn('Supabase', e));
})();
