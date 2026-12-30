/* ☁️ Đồng bộ qua GitHub: điện thoại ⇄ máy tính dùng chung MỘT kho dữ liệu RIÊNG TƯ trên GitHub của người học.
   Vì sao cần: GitHub Pages chỉ phát trang web, không nhận dữ liệu. Tiến độ, chuỗi ngày, ghi chú lỗi nằm trong bộ nhớ của TỪNG máy.
   Không đồng bộ thì máy này không thấy những gì làm ở máy kia, và AI lập trình không đọc được ghi chú lỗi.

   Cách chạy:
   - Người học tạo một kho riêng tư (mặc định <chủ>/<repo>-data) và một mã truy cập (fine-grained token) chỉ có quyền Contents của kho đó, dán vào app MỘT lần trên mỗi máy.
   - Dữ liệu là một tệp state.json trong kho. Mỗi lần đẩy là một commit: lịch sử commit chính là bản sao lưu theo thời gian.
   - Mở app / quay lại app / mỗi 3 phút: hỏi GitHub tệp có đổi không (một lệnh nhẹ). Có đổi → tải về → GỘP → hiện lên.
   - Có thay đổi ở máy này: đẩy lên sau 15 giây, tối đa 5 phút một lần khi đang học liên tục; ghi chú lỗi, học xong buổi, rời app thì đẩy ngay.
   - Gộp không mất bên nào: từ vựng, lịch sử, ghi chú… gộp theo từng bản ghi (A.mergeState). Thiết lập (cấp độ, giao diện…) gộp ba chiều
     dựa trên bản gốc của lần đồng bộ trước: máy nào đổi thì lấy của máy đó; cả hai cùng đổi thì lấy bản mới hơn.
   - Khôi phục bản sao lưu / nhập tệp = "thay toàn bộ": tăng S.epoch, các máy khác nhận nguyên bản đó thay vì gộp.

   An toàn:
   - Token chỉ nằm trong localStorage 'tlt.sync' của máy này: không nằm trong S, không vào tệp xuất, không bao giờ được đẩy lên GitHub.
   - Không bao giờ đẩy: link mail, giọng đọc của máy, buổi đang học dở (LOCAL).
   - Khóa AI ĐI THEO kho riêng (người học quyết ngày 2026-12-26): nhập ở một máy, mọi máy đã kết nối tự có máy chấm giọng và AI đọc ảnh.
     Chỉ gửi phần gọn (loại khóa, khóa, model đã chọn, thời điểm đổi); xem slimAi / pickAi. Tệp xuất tiến độ vẫn KHÔNG chứa khóa.
   - Từ chối kết nối kho CÔNG KHAI (dữ liệu học và ghi chú sẽ lộ). */
(() => {
  'use strict';
  const A = window.App, { $, esc, S, save } = A;
  const CK = 'tlt.sync', BK = 'tlt.sync.base', FILE = 'state.json', API = 'https://api.github.com';
  const cfg = (() => { try { return JSON.parse(localStorage[CK] || '{}') || {}; } catch { return {}; } })();
  const saveCfg = () => { try { localStorage[CK] = JSON.stringify(cfg); } catch { } };
  const OWNER = (location.hostname.match(/^([^.]+)\.github\.io$/) || [])[1] || 'KietDes';
  const SITE = /\.github\.io$/.test(location.hostname) && location.pathname.split('/')[1] || 'HocTiengTrung';
  const DEF_REPO = `${OWNER}/${SITE}-data`;
  /* Chỉ ở máy này, không bao giờ lên GitHub. */
  const LOCAL = ['voice', 'fbPos', 'active', 'mailHook', 'fbChecked', 'bubbleTab'];
  /* Gộp theo từng bản ghi trong A.mergeState. Mọi khóa còn lại gộp ba chiều (xem merge). */
  const RECORDS = ['words', 'gram', 'history', 'daily', 'days', 'best', 'grammar', 'hard', 'feedback', 'custom', 'talkReview', 'streak', 'notebook', 'copies', 'ownLessons', 'gone', 'film', 'wr'];
  const SKIP = new Set([...LOCAL, ...RECORDS, 'ai', 'at', 'v', 'epoch']);
  const on = () => !!(cfg.token && cfg.repo);
  let busy = false, queued = null, dirty = false, pushTimer = 0, state = 'off', lastMsg = '', failN = 0, retryAt = 0, leaving = false, replacing = false;
  const GAP = 5 * 6e4; /* khi đang học liên tục: tối đa một lần đẩy mỗi 5 phút (việc quan trọng thì đẩy ngay, xem flush) */

  /* ---------- Khóa AI dùng chung ----------
     Gửi lên: chỉ {provider, key, pick, mt, backup:{provider,key}}. Danh sách model không gửi (mỗi máy tự hỏi lại, tránh hai máy đẩy qua đẩy lại).
     'cloud' (AI qua máy chủ Supabase, theo lần đăng nhập của từng máy) không gửi. mt = lúc người học thêm / gỡ / đổi khóa.
     Gộp: bên nào đổi sau (mt lớn hơn) thì thắng, kể cả khi đó là GỠ khóa. Bằng nhau: bên có khóa thắng; cả hai có khóa khác nhau thì lấy bản trên GitHub (để hai máy không giằng co). */
  const okAi = c => c && typeof c === 'object' && typeof c.provider === 'string' && c.provider !== 'cloud' && (c.provider in (A.PROVIDERS || { groq: 1, anthropic: 1, gemini: 1, openai: 1, openrouter: 1 })) && typeof (c.key ?? '') === 'string' && (c.key || '').length < 400;
  function slimAi(ai) {
    if (!okAi(ai)) return undefined;
    const o = { provider: ai.provider, key: ai.key || '', mt: +ai.mt || 0 };
    if (ai.pick) o.pick = String(ai.pick);
    if (okAi(ai.backup) && ai.backup.key) o.backup = { provider: ai.backup.provider, key: ai.backup.key };
    return o.key || o.backup || o.mt ? o : undefined;
  }
  const aiKeyed = a => !!(a && (a.key || a.backup?.key));
  function pickAi(l, r0) {
    l = l && typeof l === 'object' ? l : { provider: 'groq', key: '', model: '' };
    const r = slimAi(r0);
    if (!r || l.provider === 'cloud') return l;
    if (cs(slimAi(l) ?? null) === cs(r)) return l;
    const lt = +l.mt || 0;
    if (!(r.mt > lt || r.mt === lt && aiKeyed(r))) return l;
    const old = [l, l.backup].filter(Boolean);
    const mk = c => { const o = old.find(x => x.provider === c.provider && x.key === c.key); return { provider: c.provider, key: c.key || '', models: o?.models || [], model: o?.models?.[0] || '' }; };
    const n = { ...mk(r), mt: r.mt }; if (r.pick) n.pick = r.pick;
    if (r.backup) n.backup = { ...mk(r.backup), pick: r.pick || '' };
    return n;
  }
  const strip = d => { const o = {}; for (const k of Object.keys(d).sort()) if (!LOCAL.includes(k) && k !== 'ai') o[k] = d[k]; const ai = slimAi(d.ai); if (ai) o.ai = ai; return o; };
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + ':' + s.length; };
  /* Dấu vân tay nội dung: không tính thời điểm ghi, không phụ thuộc thứ tự khóa hay thứ tự phần tử (hai máy gộp ra cùng nội dung thì cùng dấu,
     nhờ vậy không có chuyện hai máy cứ đẩy qua đẩy lại một nội dung giống nhau). */
  const cs = v => v === null || typeof v !== 'object' ? (JSON.stringify(v) ?? 'null') : Array.isArray(v) ? '[' + v.map(cs).sort().join(',') + ']' : '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + cs(v[k])).join(',') + '}';
  const sig = d => { const o = strip(d); delete o.at; return hash(cs(o)); };
  const enc = s => { const b = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < b.length; i += 0x8000) o += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(o); };
  const dec = s => new TextDecoder().decode(Uint8Array.from(atob(String(s).replace(/\s/g, '')), c => c.charCodeAt(0)));
  /* ---------- Link kết nối: một máy đã bật → mọi máy khác chỉ cần MỞ LINK (hoặc dán link), không tạo kho, không tạo token nữa ----------
     Link = địa chỉ app + #k=<tên kho + token, mã hóa base64url>. Phần sau dấu # không bao giờ được gửi lên máy chủ; app đọc xong là xóa khỏi thanh địa chỉ.
     Link là chìa khóa vào kho dữ liệu riêng: chỉ gửi cho chính mình. */
  const linkOf = () => location.origin + location.pathname + '#k=' + enc(cfg.repo + ' ' + cfg.token).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  /** Ô nhập nhận token trần HOẶC link kết nối. */
  function parseKey(v, repo) {
    v = String(v || '').trim();
    const m = v.match(/[#&?]k=([\w-]+)/);
    if (!m) return { repo, token: v };
    try { const [r, t] = dec(m[1].replace(/-/g, '+').replace(/_/g, '/')).split(' '); if (r && /^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(t || '')) return { repo: r, token: t }; } catch { }
    throw Error('Link kết nối bị thiếu hoặc hỏng. Ở máy đã bật: ☁️ → "Sao chép link kết nối" rồi dán lại nguyên cả link.');
  }
  let pendKey = null;
  { const m = location.hash.match(/^#k=[\w-]+/); if (m) { pendKey = m[0]; try { window.history.replaceState(null, '', location.pathname + location.search + '#today'); } catch { location.hash = '#today'; } } }

  /* ---------- Nhắc học qua mail: một lịch chạy trên GitHub (trong chính kho dữ liệu), không cần máy nào đang mở ----------
     12:00 và 21:00 giờ Việt Nam, GitHub đọc state.json; hôm nay chưa xong bài nào thì ghi một lời nhắc vào mục Issues của kho, có gọi tên chủ kho
     → GitHub gửi mail tới địa chỉ mail của tài khoản GitHub. Không cần khóa gửi mail nào. Cần token có quyền Workflows. */
  const WF = '.github/workflows/nhac-hoc.yml';
  const wfText = () => [
    'name: Nhac hoc tieng Trung',
    'on:',
    '  schedule:',
    "    - cron: '0 5 * * *'   # 12:00 gio Viet Nam",
    "    - cron: '0 14 * * *'  # 21:00 gio Viet Nam",
    '  workflow_dispatch:',
    'permissions:',
    '  contents: read',
    '  issues: write',
    'jobs:',
    '  nhac:',
    '    runs-on: ubuntu-latest',
    '    steps:',
    '      - uses: actions/checkout@v4',
    '      - uses: actions/github-script@v7',
    '        with:',
    '          script: |',
    ...[
      "const fs = require('fs');",
      "const APP = '" + location.origin + location.pathname + "';",
      "let s = {};",
      "try { const raw = JSON.parse(fs.readFileSync('state.json', 'utf8')); s = raw.state || raw; } catch (e) { core.info('Chua co state.json'); }",
      "const VN = 7 * 3600e3;",
      "const day = n => new Date(Date.now() + VN - n * 864e5).toISOString().slice(0, 10);",
      "const done = k => (((s.daily || {})[k] || {}).lessons || 0) > 0 || (s.history || []).some(h => h.date === k);",
      "const manual = context.eventName === 'workflow_dispatch';",
      "if (done(day(0)) && !manual) { core.info('Hom nay da hoc xong mot bai: khong nhac.'); return; }",
      "let streak = 0; while (streak < 4000 && done(day(streak + 1))) streak++;",
      "const last = (s.history || []).slice(-1)[0];",
      "const { owner, repo } = context.repo;",
      "const lines = ['@' + owner + ' Hôm nay (' + day(0) + ') bạn chưa hoàn thành bài học tiếng Trung nào.', ''];",
      "lines.push(streak ? '🔥 Chuỗi đang là ' + streak + ' ngày. Hết hôm nay mà chưa học xong một bài là chuỗi về 0.' : 'Chuỗi đang là 0. Học xong một bài hôm nay để bắt đầu chuỗi mới.');",
      "if (last) lines.push('', 'Buổi gần nhất: ' + last.date + ' · HSK ' + last.level + ' ngày ' + last.day + ' · ' + last.overall + ' điểm.');",
      "lines.push('', '▶ Mở app học ngay: ' + APP, '', '(Tắt lời nhắc: trong app bấm ☁️ → Tắt nhắc học qua mail.)');",
      "if (manual) lines.unshift('(Thư thử, gửi bằng nút Run workflow.)', '');",
      "const TITLE = '⏰ Nhắc học tiếng Trung';",
      "const open = (await github.rest.issues.listForRepo({ owner, repo, state: 'open', per_page: 100 })).data.find(i => !i.pull_request && i.title === TITLE);",
      "if (open) await github.rest.issues.createComment({ owner, repo, issue_number: open.number, body: lines.join('\\n') });",
      "else await github.rest.issues.create({ owner, repo, title: TITLE, body: lines.join('\\n') });",
    ].map(l => '            ' + l),
    ''].join('\n');
  /** Bật / tắt lịch nhắc (ghi hoặc xóa tệp lịch trong kho dữ liệu). */
  async function mail(want) {
    const p = `/repos/${cfg.repo}/contents/${WF}`; let cur = null;
    try { cur = await gh(p); } catch (e) { if (e.status !== 404) throw e; }
    try {
      if (want) { const content = enc(wfText()); if (!cur || String(cur.content || '').replace(/\s/g, '') !== content) await gh(p, { method: 'PUT', body: { message: 'Bat nhac hoc qua mail', content, ...(cur ? { sha: cur.sha } : {}) } }); }
      else if (cur) await gh(p, { method: 'DELETE', body: { message: 'Tat nhac hoc qua mail', sha: cur.sha } });
    } catch (e) { if (e.status === 403 || e.status === 404) throw Error('Token của máy này chưa có quyền Workflows nên chưa đặt được lịch nhắc. Tạo token mới có thêm quyền Workflows: Read and write rồi kết nối lại.'); throw e; }
    cfg.mail = want ? 1 : 0; saveCfg(); return !!want;
  }
  const mailOn = async () => { try { await gh(`/repos/${cfg.repo}/contents/${WF}`); cfg.mail = 1; } catch (e) { if (e.status !== 404) throw e; cfg.mail = 0; } saveCfg(); return !!cfg.mail; };

  const getBase = () => { try { return JSON.parse(localStorage[BK] || 'null'); } catch { return null; } };
  const mkBase = d => { const b = {}; for (const k in d) if (!SKIP.has(k) && d[k] !== undefined) b[k] = cs(d[k]); return b; };
  const putBase = b => { try { localStorage[BK] = JSON.stringify(b); } catch { } };
  const setBase = d => putBase(mkBase(d));
  const rich = d => Object.keys(d.words || {}).length + (d.history || []).length * 5 + (d.feedback || []).length;

  async function gh(path, opt = {}) {
    let r;
    /* Hẹn giờ 25 giây: một yêu cầu treo (iPhone đóng băng trang khi ra nền, wifi cần đăng nhập) không được khóa đồng bộ mãi mãi.
       Lúc rời app: keepalive để trình duyệt gửi nốt dù trang đã ẩn (chỉ được với nội dung dưới ~60 KB). */
    const body = opt.body ? JSON.stringify(opt.body) : undefined, ctl = new AbortController(), kill = setTimeout(() => ctl.abort(), 25000);
    try { r = await fetch(API + path, { method: opt.method || 'GET', cache: 'no-store', signal: ctl.signal, ...(leaving && body && body.length < 60000 ? { keepalive: true } : {}), headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + (opt.token || cfg.token), 'X-GitHub-Api-Version': '2022-11-28', ...(opt.body ? { 'Content-Type': 'application/json' } : {}) }, body }); }
    catch (e) { const x = Error('Không có mạng hoặc GitHub không phản hồi.'); x.net = true; throw x; }
    finally { clearTimeout(kill); }
    if (r.ok) return r.json();
    const d = await r.json().catch(() => ({})), x = Error(d.message || 'HTTP ' + r.status); x.status = r.status; throw x;
  }
  /** Tệp dữ liệu trên GitHub đang ở bản nào? Một lệnh nhẹ (liệt kê thư mục gốc), không tải nội dung. null = chưa có tệp. */
  async function head() {
    try { const L = await gh(`/repos/${cfg.repo}/contents/`); const f = Array.isArray(L) && L.find(x => x.path === FILE); return f ? { sha: f.sha, size: f.size } : null; }
    catch (e) { if (e.status === 404 && /empty/i.test(e.message)) return null; throw e; }
  }
  const blob = async sha => JSON.parse(dec((await gh(`/repos/${cfg.repo}/git/blobs/${sha}`)).content));

  /** Gộp bản trên GitHub vào bản của máy này. Trả về bản đã gộp (chưa áp dụng). */
  function merge(remote) {
    const local = JSON.parse(JSON.stringify(S)), base = getBase();
    if ((remote.epoch || 0) > (local.epoch || 0)) { const m = { ...remote }; for (const k of LOCAL) { if (k in S) m[k] = S[k]; else delete m[k]; } m.ai = pickAi(S.ai, remote.ai); return m; } /* máy khác vừa khôi phục / nhập: nhận nguyên bản đó */
    const m = A.mergeState(local, remote), firstRich = !base && rich(local) >= rich(remote);
    for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      if (SKIP.has(k)) continue;
      const l = local[k] === undefined ? undefined : cs(local[k]), r = remote[k] === undefined ? undefined : cs(remote[k]), b = base ? base[k] : undefined;
      let mine;
      if (l === r) mine = true;
      else if (!base) mine = r === undefined || (l !== undefined && firstRich); /* máy mới nối vào: theo bên đang có nhiều dữ liệu học hơn */
      else if (l === b) mine = false; /* chỉ máy khác đổi */
      else if (r === b) mine = true;  /* chỉ máy này đổi */
      else mine = (local.at || 0) >= (remote.at || 0); /* cả hai cùng đổi: bản mới hơn */
      const v = mine ? local[k] : remote[k];
      if (v === undefined) delete m[k]; else m[k] = v;
    }
    m.epoch = Math.max(local.epoch || 0, remote.epoch || 0) || undefined; if (!m.epoch) delete m.epoch;
    for (const k of LOCAL) { if (k in S) m[k] = S[k]; else delete m[k]; }
    m.ai = pickAi(S.ai, remote.ai);
    return m;
  }

  function setState(s, msg) {
    state = s; if (msg != null) lastMsg = msg;
    if (document.body) document.body.dataset.sync = s; /* điện thoại: không thêm nút lên thanh trên, chỉ hiện một chấm trạng thái trên nút ⚙️ */
    let b = $('#gh-sync');
    if (!b) { const host = $('.side-foot'); if (!host) return; b = document.createElement('button'); b.id = 'gh-sync'; b.className = 'icon'; b.onclick = () => open(); host.insertBefore(b, host.querySelector('#theme')); }
    b.dataset.s = s; b.textContent = s === 'busy' ? '🔄' : s === 'err' ? '⚠️' : s === 'off' ? '☁️' : '☁️';
    b.title = s === 'off' ? 'Chưa bật đồng bộ GitHub: dữ liệu chỉ nằm trong máy này. Bấm để bật.' : s === 'err' ? 'Đồng bộ lỗi: ' + lastMsg : s === 'busy' ? 'Đang đồng bộ…' : 'Đã đồng bộ GitHub lúc ' + clock(cfg.okAt);
    const line = $('#gs-state'); if (line) line.innerHTML = statusHtml();
  }
  const clock = t => t ? new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + (new Date(t).toDateString() === new Date().toDateString() ? '' : ' ngày ' + new Date(t).toLocaleDateString('vi-VN')) : 'chưa lần nào';
  const statusHtml = () => !on() ? '<b class="bad">Chưa bật.</b> Dữ liệu học đang chỉ nằm trong máy này.'
    : state === 'err' ? `<b class="bad">⚠️ Lỗi đồng bộ:</b> ${esc(lastMsg)}`
      : state === 'busy' ? '🔄 Đang đồng bộ…' : `<b class="good">✅ Đang đồng bộ</b> với <code>${esc(cfg.repo)}</code> · lần gần nhất ${clock(cfg.okAt)}`;
  function fail(e, was) {
    /* Lỗi thì giãn dần lần thử lại (30 giây → 10 phút; token hỏng: 30 phút), không gõ GitHub 15 giây một lần suốt buổi học. Bấm "Đồng bộ ngay" thì thử liền. */
    failN++; retryAt = Date.now() + (e.net ? 30e3 : e.status === 401 ? 30 * 6e4 : Math.min(10 * 6e4, 30e3 * 2 ** Math.min(failN, 5)));
    if (e.net) return setState(cfg.okAt ? 'ok' : 'err', 'mất mạng, sẽ tự thử lại'); /* mất mạng: im lặng thử lại sau */
    const msg = e.status === 401 ? 'mã truy cập (token) sai, hết hạn hoặc đã bị thu hồi. Tạo token mới rồi dán lại.' : e.status === 403 ? 'token không có quyền ghi vào kho (cần Contents: Read and write), hoặc GitHub đang giới hạn lượt gọi.' : e.status === 404 ? 'không thấy kho dữ liệu, hoặc token không được cấp cho kho này.' : String(e.message).slice(0, 140);
    if (was !== 'err') A.toast('⚠️ Đồng bộ GitHub lỗi: ' + msg, 6000); /* chỉ báo một lần cho một đợt lỗi */
    setState('err', msg);
  }
  function applied(changed) {
    A.injectCustom?.(); A.applyTheme?.();
    const st = $('#streak'); if (st) st.textContent = A.streakAlive();
    A.feedback?.refresh?.();
    if (!changed) return;
    /* Dữ liệu mới từ máy khác: vẽ lại trang nếu người học không đang làm dở việc gì. */
    if (!A.session?.busy && !A.session?.running && !$('#modal') && !$('#fb-panel') && ['today', 'progress', 'vocab', 'grammar'].includes(A.page)) A.go(A.page); /* busy: cả màn hình nghỉ giữa hai phần và màn hình báo cáo cuối buổi */
    A.toast('☁️ Đã nhận dữ liệu mới từ máy khác.', 2500);
  }

  /** Kéo về (nếu GitHub có bản mới) rồi gộp. force: tải cả khi mã bản không đổi. */
  async function pull(force) {
    const h = await head();
    if (!h) return { none: true };
    if (!force && h.sha === cfg.sha) return { same: true, sha: h.sha };
    const remote = await blob(h.sha);
    if (!remote || typeof remote !== 'object' || Array.isArray(remote)) throw Error('Tệp state.json trên GitHub không đúng định dạng.');
    if ((remote.v || 2) > (S.v || 3)) { const e = Error('máy này đang chạy bản app cũ hơn máy kia. Tải lại trang (kéo xuống để làm mới) rồi thử lại.'); e.old = true; throw e; }
    A.migrateDoc(remote);
    const before = sig(S), aiWas = cs(slimAi(S.ai) ?? null), m = merge(remote);
    A.adopt(m); save();
    if (cs(slimAi(S.ai) ?? null) !== aiWas) { A.aiRefresh?.(); if (aiKeyed(S.ai)) setTimeout(() => A.toast('🤖 Máy này đã nhận khóa AI từ máy khác: máy chấm giọng và AI đã sẵn sàng.', 5000), 2800); /* sau câu "đã nhận dữ liệu mới" */ }
    setBase(m); cfg.sha = h.sha; cfg.pushed = sig(remote); saveCfg();
    return { sha: h.sha, changed: sig(S) !== before };
  }
  /** Đẩy bản của máy này lên. Xung đột (máy khác vừa đẩy) → kéo về, gộp, đẩy lại. */
  async function push(tries = 0) {
    const now = sig(S);
    if (now === cfg.pushed && cfg.sha) { dirty = false; return false; }
    const body = strip(S); body.at = S.at || Date.now();
    const baseNow = mkBase(S); /* chụp ĐÚNG bản gửi đi: thiết lập đổi trong lúc đang gửi không được ghi nhầm là "đã lên GitHub" */
    try {
      const r = await gh(`/repos/${cfg.repo}/contents/${FILE}`, { method: 'PUT', body: { message: `sync ${new Date().toISOString().slice(0, 16).replace('T', ' ')} · ${device()}`, content: enc(JSON.stringify(body)), ...(cfg.sha ? { sha: cfg.sha } : {}) } });
      cfg.sha = r.content.sha; cfg.pushed = now; cfg.okAt = cfg.pushAt = Date.now(); saveCfg(); putBase(baseNow); dirty = sig(S) !== now;
      return true;
    } catch (e) {
      if ((e.status === 409 || e.status === 422) && tries < 3 && replacing) { const h = await head(); if (h) cfg.sha = h.sha; else delete cfg.sha; return push(tries + 1); } /* đang thay toàn bộ: không gộp bản cũ vào, chỉ lấy lại mã bản rồi đẩy đè */
      if ((e.status === 409 || e.status === 422) && tries < 3) { const p = await pull(true); if (p.none) delete cfg.sha; if (p.changed) applied(true); return push(tries + 1); }
      throw e;
    }
  }
  const device = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad|Macintosh.*Mobile/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : 'máy tính'; };

  /** Một vòng đồng bộ đầy đủ: kéo → gộp → đẩy nếu máy này có gì mới. */
  async function sync(opt = {}) {
    if (!on()) return;
    if (busy) { if (opt.push || opt.force) queued = opt; return; } /* đang đồng bộ dở: việc cần đẩy ngay thì xếp hàng, chạy liền sau đó */
    if (!opt.force && retryAt > Date.now()) { if (opt.push) dirty = true; return; } /* vừa lỗi: chờ hết thời gian giãn */
    /* Đang làm dở việc gì (buổi học, màn hình nghỉ giữa hai phần, chép chữ, nói chuyện với AI, bong bóng 💬 hay một khung đang mở):
       KHÔNG thay dữ liệu dưới chân (các màn hình đó đang giữ tham chiếu tới dữ liệu cũ, kéo về là phần đang làm ghi vào chỗ bị bỏ). Chỉ đẩy lên. */
    const midWork = A.session?.running || $('#view .transition, #view .ses, #view #mini') || ['copy', 'write', 'ai', 'talk'].includes(A.page) || $('#fb-panel') || $('#modal');
    if (midWork && !opt.force && !opt.pushOnly) opt = { ...opt, pushOnly: true };
    const was = state; busy = true; setState('busy');
    try {
      let changed = false;
      replacing = !!cfg.replace;
      if (replacing) { /* máy này vừa khôi phục / nhập tệp: bản của máy này thay bản trên GitHub. Cờ chỉ gỡ SAU khi đẩy thành công. */
        const h = await head(); if (h) cfg.sha = h.sha; else delete cfg.sha;
        cfg.pushed = ''; saveCfg(); opt = { ...opt, push: true };
      } else if (!opt.pushOnly) {
        const p = await pull(opt.force); changed = !!p.changed;
        if (p.none) { delete cfg.sha; cfg.pushed = ''; }
        if (changed) applied(true); /* vẽ dữ liệu vừa nhận NGAY, kể cả khi bước đẩy phía sau lỗi */
      }
      /* Đẩy ngay khi: được yêu cầu (ghi chú, xong buổi, rời app, bấm tay), chưa có tệp, hoặc đã cách lần đẩy trước đủ lâu.
         Còn lại (lần kiểm tra định kỳ) chỉ hẹn giờ: bộ đếm thời gian học đổi liên tục, đẩy mỗi lần kiểm tra thì kho đầy commit vô ích. */
      if (opt.force || opt.push || !cfg.sha || Date.now() - (cfg.pushAt || 0) >= GAP) await push(); else if (sig(S) !== cfg.pushed) touch();
      cfg.checkAt = Date.now(); if (sig(S) === cfg.pushed) cfg.okAt = Date.now(); /* okAt: lúc gần nhất máy này và GitHub giống hệt nhau */
      if (replacing && sig(S) === cfg.pushed) delete cfg.replace;
      failN = 0; retryAt = 0;
      saveCfg(); setState('ok'); applied(false);
    } catch (e) { fail(e, was); }
    finally { busy = false; replacing = false; if (queued) { const o = queued; queued = null; sync(o); } }
  }
  /* save() gọi vào đây: có thay đổi → hẹn giờ đẩy (15 giây sau, nhưng cách lần đẩy trước ít nhất 5 phút khi đang học liên tục). */
  function touch() {
    if (!on()) return;
    dirty = true; if (pushTimer) return;
    const wait = Math.max(15e3, (cfg.pushAt || 0) + GAP - Date.now(), retryAt - Date.now());
    pushTimer = setTimeout(() => { pushTimer = 0; if (dirty) sync({ push: true }); }, wait);
  }
  /** Đẩy ngay (ghi chú lỗi, học xong buổi, rời app). */
  function flush() { if (!on()) return; clearTimeout(pushTimer); pushTimer = 0; return sync({ push: true }); }

  async function connect(repo, token) {
    ({ repo, token } = parseKey(token, repo));
    repo = String(repo || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/, '').replace(/\/+$/, ''); token = String(token || '').trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw Error('Tên kho phải có dạng chủ/kho, ví dụ ' + DEF_REPO);
    if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(token)) throw Error('Mã truy cập không đúng dạng. Token GitHub bắt đầu bằng github_pat_ (sao chép nguyên cả dòng).');
    let info;
    try { info = await gh(`/repos/${repo}`, { token }); }
    catch (e) { throw Error(e.net ? e.message : e.status === 401 ? 'GitHub không nhận token này (sai hoặc đã hết hạn).' : e.status === 404 ? `Không thấy kho ${repo}, hoặc token chưa được cấp cho kho này (Repository access → chọn đúng kho).` : e.message); }
    if (!info.private) throw Error(`Kho ${repo} đang CÔNG KHAI: dữ liệu học và ghi chú của bạn sẽ ai cũng xem được. Vào Settings của kho → Change visibility → Private rồi kết nối lại.`);
    if (info.permissions && !info.permissions.push) throw Error('Token chỉ có quyền đọc. Tạo lại với quyền Contents: Read and write.');
    Object.assign(cfg, { repo, token }); delete cfg.sha; delete cfg.pushed; delete cfg.okAt; saveCfg(); localStorage.removeItem(BK);
    await sync({ force: true });
    if (state === 'err') { const m = lastMsg; disconnect(); throw Error(m); } /* lần đầu không chạy được thì coi như chưa kết nối */
    mail(true).catch(() => { cfg.mail = 0; saveCfg(); }); /* nhắc học qua mail: bật sẵn nếu token cho phép; không được thì màn hình ☁️ nói rõ */
  }
  function disconnect() { for (const k of Object.keys(cfg)) delete cfg[k]; saveCfg(); localStorage.removeItem(BK); clearTimeout(pushTimer); pushTimer = 0; dirty = false; setState('off'); }

  /* ---------- Giao diện ---------- */
  function open() {
    const newRepo = `https://github.com/new?name=${encodeURIComponent(DEF_REPO.split('/')[1])}&visibility=private&description=${encodeURIComponent('Du lieu hoc tieng Trung (dong bo giua cac may)')}`;
    const newTok = `https://github.com/settings/personal-access-tokens/new?name=${encodeURIComponent('Hoc tieng Trung - dong bo')}&description=${encodeURIComponent('Dong bo du lieu hoc giua dien thoai va may tinh')}&contents=write&workflows=write&expires_in=none`;
    const box = A.modal(`<h2>☁️ Đồng bộ qua GitHub</h2>
      <p>Điện thoại và máy tính dùng chung một kho dữ liệu <b>riêng tư</b> trên GitHub của bạn. Máy nào đổi gì, máy kia tự có: tiến độ, chuỗi ngày, sổ từ, ghi chú lỗi.</p>
      <p class="gs-state" id="gs-state">${statusHtml()}</p>
      ${on() ? `<div class="row"><button class="btn" id="gs-now">🔄 Đồng bộ ngay</button><button class="btn ghost" id="gs-off">Ngắt khỏi máy này</button></div>
        <div class="gs-add"><b>📲 Dùng trên máy khác</b>
          <div class="small muted">Không phải tạo gì thêm: gửi link kết nối sang máy kia rồi <b>mở link</b> là máy đó dùng chung dữ liệu. Riêng app đã thêm vào màn hình chính của iPhone/iPad: mở app → <b>Bật đồng bộ</b> → dán link vào ô.</div>
          <div class="row"><button class="btn" id="gs-copy">📋 Sao chép link kết nối</button>${navigator.share ? '<button class="btn ghost" id="gs-share">📤 Gửi sang máy khác</button>' : ''}</div>
          <div class="small muted">🔒 Link này là chìa khóa vào dữ liệu học của bạn: chỉ gửi cho chính mình (Zalo "Cloud của tôi", AirDrop, ghi chú).</div></div>
        <div class="gs-add"><b>🤖 Khóa AI dùng chung</b> · ${aiKeyed(S.ai) ? '<span class="good">máy này đã có</span>' : '<span class="bad">chưa máy nào nhập</span>'}
          <div class="small muted">Nhập khóa AI ở <b>một</b> máy (🤖 Trợ lý AI → Bật AI), các máy khác tự có sau lần đồng bộ tới. Khóa nằm trong kho riêng tư này cùng dữ liệu học.</div></div>
        <div class="gs-add"><b>📧 Nhắc học qua mail</b> · <span id="gs-mail-st" class="muted">đang kiểm tra…</span>
          <div class="small muted">12:00 và 21:00, nếu hôm đó chưa học xong bài nào thì GitHub gửi mail nhắc tới địa chỉ mail của tài khoản GitHub. Không cần mở máy nào.</div>
          <div class="row"><button class="btn ghost sm" id="gs-mail" disabled>…</button></div><div class="small" id="gs-mail-msg"></div></div>
        <p class="small muted">Ghi chú lỗi (💬 → 📝 Lỗi) tự lên kho này. Khi vào chỗ lập trình nói “sửa feedback”, Claude đọc thẳng từ kho, không cần gửi gì thêm.</p>`
        : `<label class="field"><b>Đã bật ở một máy khác?</b> Dán link kết nối vào đây<input class="input" id="gs-token" type="password" placeholder="Dán link kết nối (hoặc token github_pat_…)" autocomplete="off"></label>
        <button class="btn big" id="gs-go">☁️ Kết nối và đồng bộ</button>
        <p class="small" id="gs-msg"></p>
        <details class="gs-first"><summary><b>Lần đầu tiên, chưa máy nào bật</b> (làm đúng 1 lần cho mọi máy, khoảng 3 phút)</summary><ol class="gs-steps">
        <li><b>Tạo kho riêng tư</b><br><a class="btn ghost sm" target="_blank" rel="noopener" href="${newRepo}">1️⃣ Mở GitHub: tạo kho ${esc(DEF_REPO.split('/')[1])}</a><br><span class="small muted">Trang mở ra đã chọn sẵn <b>Private</b>. Chỉ cần bấm nút xanh <b>Create repository</b>.</span></li>
        <li><b>Tạo mã truy cập (token) chỉ cho kho đó</b><br><a class="btn ghost sm" target="_blank" rel="noopener" href="${newTok}">2️⃣ Mở trang tạo token</a><br><span class="small muted">Ở mục <b>Repository access</b> chọn <b>Only select repositories</b> → chọn kho vừa tạo. Ở <b>Permissions → Repository permissions</b>: <b>Contents</b> và <b>Workflows</b> đều chọn <b>Read and write</b> (Workflows để GitHub gửi mail nhắc học). Bấm <b>Generate token</b> rồi <b>sao chép</b> dòng bắt đầu bằng <code>github_pat_</code>.</span></li>
        <li><b>Dán token vào ô phía trên</b> rồi bấm Kết nối. Các máy sau không làm lại 3 bước này: chỉ cần link kết nối.<label class="field">Kho dữ liệu<input class="input" id="gs-repo" value="${esc(cfg.repo || DEF_REPO)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label></li></ol></details>
        <p class="small muted">🔒 Token chỉ nằm trong máy này: không vào tệp xuất tiến độ, không được đẩy lên GitHub. Đừng gửi token hay link kết nối cho ai, kể cả dán vào khung chat với AI. Khóa AI (Claude, Groq) đi theo kho riêng tư này để máy nào của bạn cũng dùng được.</p>`}`);
    if (on()) {
      const copy = box.querySelector('#gs-copy');
      copy.onclick = async () => { try { await navigator.clipboard.writeText(linkOf()); copy.textContent = '✅ Đã sao chép. Dán sang máy kia'; } catch { prompt('Sao chép link này rồi mở ở máy kia:', linkOf()); } };
      box.querySelector('#gs-share')?.addEventListener('click', () => navigator.share({ title: 'Link kết nối app tiếng Trung', url: linkOf() }).catch(() => { }));
      const mb = box.querySelector('#gs-mail'), ms = box.querySelector('#gs-mail-st'), mm = box.querySelector('#gs-mail-msg');
      const drawMail = v => { ms.innerHTML = v ? '<span class="good">đang bật</span>' : '<span class="bad">chưa bật</span>'; mb.textContent = v ? 'Tắt nhắc học qua mail' : '📧 Bật nhắc học qua mail'; mb.disabled = false; };
      mailOn().then(drawMail, e => { ms.textContent = 'chưa kiểm tra được'; mb.textContent = 'Thử lại'; mb.disabled = false; });
      mb.onclick = async () => { const want = !cfg.mail; mb.disabled = true; mm.textContent = 'Đang ghi lịch nhắc lên GitHub…'; try { drawMail(await mail(want)); mm.innerHTML = want ? 'Đã đặt lịch. Thư đầu tiên đến vào 12:00 hoặc 21:00 của ngày chưa học. Chưa thấy thư: xem hộp Quảng cáo/Spam, và GitHub → Settings → Notifications phải bật Email.' : 'Đã tắt.'; } catch (e) { mm.innerHTML = `<span class="bad">❌ ${esc(String(e.message).slice(0, 300))}</span>`; mb.disabled = false; } };
    }
    box.querySelector('#gs-now')?.addEventListener('click', async () => { await sync({ force: true }); if (state === 'ok') A.toast('✅ Đã đồng bộ.', 2000); });
    box.querySelector('#gs-off')?.addEventListener('click', () => { if (!confirm('Ngắt đồng bộ ở máy này?\n\nDữ liệu trong máy và trên GitHub đều được giữ nguyên. Máy này sẽ không tự cập nhật nữa cho đến khi kết nối lại.')) return; disconnect(); open(); });
    const go = box.querySelector('#gs-go');
    if (go) {
      const msg = box.querySelector('#gs-msg');
      go.onclick = async () => {
        go.disabled = true; msg.textContent = 'Đang kiểm tra kho và token…';
        try { await connect(box.querySelector('#gs-repo').value, box.querySelector('#gs-token').value); A.toast('✅ Đã bật đồng bộ GitHub.', 3000); open(); A.sync.homeCard(); }
        catch (e) { msg.innerHTML = `<span class="bad">❌ ${esc(String(e.message).slice(0, 300))}</span>`; go.disabled = false; }
      };
      box.querySelectorAll('.input').forEach(i => i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') go.click(); });
    }
  }
  /** Trang Hôm nay: nhắc bật đồng bộ khi dữ liệu còn nằm một máy (ẩn được 3 ngày). */
  function homeCard(home = $('#view .home')) {
    $('#gs-card')?.remove();
    if (!home || on() || Date.now() - (+localStorage['tlt.sync.later'] || 0) < 3 * 864e5) return;
    const c = document.createElement('section'); c.id = 'gs-card'; c.className = 'card pad gs-card';
    c.innerHTML = `<div><b>☁️ Dữ liệu học đang chỉ nằm trong máy này.</b><div class="small muted">Bật đồng bộ GitHub để điện thoại và máy tính luôn giống nhau, và ghi chú lỗi tự tới chỗ sửa. Làm 1 lần, khoảng 3 phút.</div></div><div class="row"><button class="btn" id="gs-open">Bật đồng bộ</button><button class="link" id="gs-later">Để sau</button></div>`;
    home.prepend(c);
    c.querySelector('#gs-open').onclick = open;
    c.querySelector('#gs-later').onclick = () => { localStorage['tlt.sync.later'] = Date.now(); c.remove(); };
  }
  /* Cài đặt: thêm một dòng mở màn hình đồng bộ. */
  const openSettings0 = A.openSettings;
  A.openSettings = async () => {
    await openSettings0();
    const box = $('#modal .modal-box'), h2 = box?.querySelector('h2'); if (!h2 || box.querySelector('#st-gh')) return;
    h2.insertAdjacentHTML('afterend', `<div class="gs-row" id="st-gh"><span>☁️ <b>Đồng bộ GitHub</b> · ${on() ? '<span class="good">đang bật</span>' : '<span class="bad">chưa bật</span>'}<br><span class="small muted">Điện thoại và máy tính dùng chung dữ liệu.</span></span><button class="btn ghost sm" id="st-gh-open">${on() ? 'Xem' : 'Bật'}</button></div>`);
    box.querySelector('#st-gh-open').onclick = open;
  };

  A.sync = {
    get on() { return on(); }, get repo() { return cfg.repo || ''; }, get state() { return state; },
    has: t => on() && t <= (cfg.okAt || 0), /* mục ghi lúc t đã có trên GitHub chưa (okAt: lần gần nhất máy này khớp với GitHub) */
    touch, flush, now: () => { retryAt = 0; return sync({ force: true }); }, open, homeCard, connect, disconnect, mail, get link() { return on() ? linkOf() : ''; }, _wf: wfText,
    /** Khôi phục / nhập / xóa toàn bộ (A.replaceAll). Có dữ liệu → bản này thay bản trên GitHub ở lần đồng bộ tới. Xóa trắng → ngắt đồng bộ ở máy này, GitHub giữ nguyên. */
    onReplace(d) { if (!on()) return; if (d && d.words) { d.epoch = Date.now(); cfg.replace = 1; saveCfg(); } else disconnect(); },
    _merge: merge, _strip: strip, _pickAi: pickAi, _slimAi: slimAi, /* cho việc kiểm thử */
  };

  document.addEventListener('DOMContentLoaded', () => {
    setState(on() ? 'ok' : 'off');
    if (pendKey) { /* vừa mở app bằng link kết nối */
      const k = pendKey; pendKey = null;
      A.D.ready.then(async () => {
        try {
          if (on() && parseKey(k).repo === cfg.repo) return A.toast('☁️ Máy này đã dùng chung dữ liệu từ trước rồi.', 3500);
          A.toast('☁️ Đang kết nối máy này với dữ liệu của bạn…', 6000);
          await connect('', k); A.toast('✅ Xong. Máy này đã dùng chung dữ liệu và tự đồng bộ từ giờ.', 5000); homeCard();
        } catch (e) { A.toast('❌ Chưa kết nối được: ' + esc(String(e.message).slice(0, 200)), 8000); }
      }).catch(() => { });
      return;
    }
    if (!on()) return;
    A.D.ready.then(() => setTimeout(() => sync(), 600)).catch(() => { });
  });
  document.addEventListener('visibilitychange', () => {
    if (!on()) return;
    /* Rời app: MỘT yêu cầu đẩy duy nhất (không kéo trước), kèm keepalive: iPhone đóng băng trang gần như ngay nên chuỗi kéo → gộp → đẩy không kịp chạy. */
    if (document.hidden) { if (dirty) { clearTimeout(pushTimer); pushTimer = 0; leaving = true; Promise.resolve(sync({ push: true, pushOnly: true })).finally(() => { leaving = false; }); } }
    else if (Date.now() - (cfg.checkAt || 0) > 45e3) sync();
  });
  addEventListener('online', () => { if (on()) sync(); });
  setInterval(() => { if (on() && !document.hidden && Date.now() - (cfg.checkAt || 0) > 3 * 6e4) sync(); }, 30e3);
})();
