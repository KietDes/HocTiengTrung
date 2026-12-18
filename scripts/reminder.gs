/**
 * Mail nhắc học tiếng Trung: Google Apps Script, gửi từ Gmail của bạn, miễn phí.
 * Gửi ĐÚNG 12:00 và 21:00 giờ Việt Nam (kiểm tra mỗi phút, không lệch như lịch "khoảng giờ" của Google).
 * Nội dung lấy từ tiến độ thật mà web gửi về: chuỗi ngày, điểm buổi trước, từ sắp quên, 10 từ của hôm nay.
 *
 * CÀI ĐẶT (làm 1 lần, khoảng 3 phút):
 *   1. Mở https://script.google.com → mở dự án mail nhắc học cũ (hoặc https://script.new để tạo mới).
 *   2. Xóa hết mã cũ, dán toàn bộ file này, bấm 💾 Lưu.
 *   3. Chọn hàm `setup` → ▶ Chạy → cấp quyền. Một thư thử sẽ tới ngay.
 *   4. Nối với web: Triển khai (Deploy) → Tùy chọn triển khai mới (New deployment) → bánh răng → Ứng dụng web (Web app)
 *      · Thực thi bằng (Execute as): Tôi (Me) · Người có quyền truy cập (Who has access): Bất kỳ ai (Anyone) → Triển khai.
 *      Sao chép URL kết thúc bằng /exec → mở web học → ⚙️ Cài đặt → "Mail nhắc học" → dán → Gửi thử.
 *   Tắt hẳn: chạy `stop`. Xem thư mẫu: chạy `sendReminder`.
 */
const TO = 'nguyentuankiet45637@gmail.com';
const APP_URL = 'https://kietdes.github.io/HocTiengTrung/app/';
const TZ = 'Asia/Ho_Chi_Minh';
const SLOTS = [12, 21]; // giờ gửi

/* ---------- Nhận tiến độ từ web ---------- */
function doPost(e) {
  try {
    const p = JSON.parse(e.postData.contents);
    if (p && p.v === 1) PropertiesService.getScriptProperties().setProperty('progress', JSON.stringify(p));
  } catch (err) { }
  return ContentService.createTextOutput('ok');
}
function doGet() { return ContentService.createTextOutput('Mail nhắc học đang chạy.'); }

/* ---------- Đồng hồ: chạy mỗi phút, gửi đúng giờ, mỗi khung giờ một lần ---------- */
function tick() {
  const now = new Date();
  const h = +Utilities.formatDate(now, TZ, 'H'), m = +Utilities.formatDate(now, TZ, 'm');
  if (SLOTS.indexOf(h) < 0 || m > 10) return; // trễ quá 10 phút (máy chủ Google bận) thì bỏ, không gửi muộn
  const key = 'sent_' + Utilities.formatDate(now, TZ, 'yyyy-MM-dd') + '_' + h;
  const props = PropertiesService.getScriptProperties();
  const lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) return;
  try {
    if (props.getProperty(key)) return;
    props.setProperty(key, '1');
    sendReminder(h);
  } finally { lock.releaseLock(); }
}

/* ---------- Nội dung ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dayKey = d => Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);

const FALLBACK = [
  ['Hôm nay bạn lười.', 'Ngày mai người khác nói tiếng Trung thay bạn trong cuộc họp.'],
  ['Khách Trung Quốc gọi.', 'Bạn im lặng. Đồng nghiệp nhận dự án.'],
  ['Mệt 50 phút.', 'Hay hối hận cả năm. Chọn đi.'],
  ['Thêm một ngày "mai học"', 'là thêm một năm "giá như".'],
  ['Bạn có thời gian lướt điện thoại,', 'bạn có thời gian học 10 từ.'],
];

function build(slot) {
  const now = new Date(), today = dayKey(now);
  const raw = PropertiesService.getScriptProperties().getProperty('progress');
  const p = raw ? JSON.parse(raw) : null;
  const night = slot >= 16;
  const hoursLeft = 24 - +Utilities.formatDate(now, TZ, 'H');

  if (!p) {
    const [a, b] = FALLBACK[Math.floor(now.getTime() / 864e5 * 2 + (night ? 1 : 0)) % FALLBACK.length];
    return { subject: '⚠️ ' + a + ' ' + b, big: a, small: b, tone: 'bad', p: null };
  }
  const lastDate = p.last ? p.last.date : null;
  const doneToday = lastDate === today;
  const passedToday = doneToday && p.last.passed;
  const off = lastDate ? daysBetween(lastDate, today) : null; // số ngày kể từ buổi gần nhất
  const streak = p.streakLast && daysBetween(p.streakLast, today) <= 1 ? p.streak : 0;
  const due = p.due || 0;
  let big, small, subject, tone;

  if (passedToday) {
    tone = 'good';
    big = `✅ ${p.last.score}/100. Qua bài.`;
    small = night ? `Chuỗi ${streak} ngày. Mai học ngày ${p.day}: 10 phút đầu ôn ${due} từ.` : `Tốt. Tối nay mở lại 5 phút ôn ${p.last.miss.length || 'vài'} từ vừa sai là chắc.`;
    subject = `✅ ${p.last.score} điểm · chuỗi ${streak} ngày · mai ngày ${p.day}`;
  } else if (doneToday) {
    tone = 'bad';
    big = `❌ ${p.last.score}/100. TRƯỢT.`;
    small = `Ngày ${p.last.day} chưa qua. ${night ? `Còn ${hoursLeft} tiếng — học lại ngay,` : 'Tối nay học lại,'} không thì mai vẫn kẹt ở ngày ${p.last.day}.`;
    subject = `❌ Trượt ${p.last.score}/100 · học lại ngày ${p.last.day}`;
  } else if (off === null) {
    tone = 'bad';
    big = 'Bạn chưa học buổi nào.';
    small = '300 từ HSK 1 vẫn nằm im. Buổi đầu chỉ 50 phút, 10 từ chào hỏi.';
    subject = '⚠️ 0 buổi. 0 từ. Bắt đầu tối nay.';
  } else if (off <= 1 && streak > 0) {
    tone = night ? 'bad' : 'warn';
    big = night ? `⏰ ${hoursLeft} tiếng nữa chuỗi ${streak} ngày về 0.` : `🔥 Chuỗi ${streak} ngày đang chờ.`;
    small = night ? `${streak} ngày cố gắng, mất trong một đêm lười. 50 phút thôi.` : `Hôm nay ngày ${p.day}: ${p.next.length} từ mới, ${due} từ đến hạn ôn.`;
    subject = night ? `⏰ Còn ${hoursLeft} tiếng · chuỗi ${streak} ngày sắp về 0` : `🔥 Chuỗi ${streak} ngày · hôm nay ${p.next.length} từ mới`;
  } else {
    tone = 'bad';
    const forget = off >= 7 ? 'khoảng 3/4' : off >= 3 ? 'hơn một nửa' : 'gần một nửa';
    big = `❌ ${off} ngày không học.`;
    small = `${p.learned} từ đã học: không ôn thì đã quên ${forget}. ${due} từ đang chờ ôn — mỗi ngày bỏ là học lại từ đầu.`;
    subject = `❌ ${off} ngày bỏ học · ${due} từ đang trôi khỏi đầu`;
  }
  return { subject, big, small, tone, p, streak, due };
}

function html(c, slot) {
  const p = c.p, col = { good: '#22c55e', warn: '#ffc400', bad: '#ff4d4f' }[c.tone];
  const stat = (n, l) => `<td align="center" style="padding:10px 4px;background:#0b1530;border-radius:12px"><div style="color:#fff;font-size:26px;font-weight:900">${n}</div><div style="color:#8aa4d6;font-size:12px">${l}</div></td>`;
  let body = '';
  if (p) {
    const week = (p.week || []).map(([d, s]) => `<td align="center" style="padding:2px"><div style="width:30px;height:30px;line-height:30px;border-radius:8px;font-size:11px;font-weight:bold;color:#0b1220;background:${s == null ? '#26314d' : s >= 60 ? '#22c55e' : '#ff4d4f'}">${s == null ? '' : s}</div><div style="color:#6f86b3;font-size:10px">${d.slice(8)}</div></td>`).join('');
    const words = (p.next || []).map(([h, py, m]) => `<td align="center" valign="top" style="padding:8px 4px;width:20%"><div style="color:#fff;font-size:26px;font-family:'Noto Sans SC','PingFang SC',sans-serif">${esc(h)}</div><div style="color:#7fb3ff;font-size:12px">${esc(py)}</div><div style="color:#8aa4d6;font-size:11px">${esc(m)}</div></td>`);
    const rows = []; for (let i = 0; i < words.length; i += 5) rows.push('<tr>' + words.slice(i, i + 5).join('') + '</tr>');
    const miss = p.last && p.last.miss && p.last.miss.length ? `<tr><td style="padding:4px 28px 0;color:#ff8c8c;font-size:13px;font-weight:bold">TỪ BẠN SAI BUỔI TRƯỚC</td></tr><tr><td style="padding:6px 28px 4px;color:#fff;font-size:16px">${p.last.miss.map(([h, py, m]) => `<b style="font-size:20px">${esc(h)}</b> <span style="color:#7fb3ff">${esc(py)}</span> <span style="color:#8aa4d6">${esc(m)}</span>`).join(' &nbsp;·&nbsp; ')}</td></tr>` : '';
    body = `
<tr><td style="padding:0 24px 14px"><table width="100%" cellspacing="6" cellpadding="0"><tr>${stat('🔥 ' + c.streak, 'chuỗi ngày')}${stat(p.last ? p.last.score : '–', 'điểm buổi trước')}${stat(c.due, 'từ đến hạn ôn')}</tr></table></td></tr>
<tr><td style="padding:0 28px 14px"><table cellspacing="0" cellpadding="0"><tr>${week}</tr></table></td></tr>
<tr><td style="padding:6px 28px 0;color:#ffc400;font-size:13px;font-weight:bold;letter-spacing:1px">HÔM NAY · HSK ${p.level} · NGÀY ${p.day}/${p.days}${p.theme ? ' · ' + esc(p.theme).toUpperCase() : ''}</td></tr>
<tr><td style="padding:4px 20px 10px"><table width="100%" cellspacing="0" cellpadding="0">${rows.join('')}</table></td></tr>
${miss}
${p.last && p.last.note ? `<tr><td style="padding:12px 28px 0;color:#cfe0ff;font-size:14px;font-style:italic">👩‍🏫 “${esc(p.last.note)}”</td></tr>` : ''}
${p.talkDue ? `<tr><td style="padding:8px 28px 0;color:#9fc3ff;font-size:13px">🎤 ${p.talkDue} câu nói hôm trước chưa biết đang chờ ôn ở trang Luyện nói.</td></tr>` : ''}`;
  }
  return `<!doctype html><html><body style="margin:0;background:#0b1220;font-family:Arial,Helvetica,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0b1220"><tr><td align="center" style="padding:24px 10px">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#111a2e;border-radius:20px;overflow:hidden">
<tr><td style="height:8px;background:${col}"></td></tr>
<tr><td style="padding:24px 28px 4px;color:${col};font-size:12px;font-weight:bold;letter-spacing:3px">${slot >= 16 ? '21:00 · TRƯỚC KHI NGỦ' : '12:00 · GIỮA NGÀY'}</td></tr>
<tr><td style="padding:4px 28px 0;color:#fff;font-size:34px;line-height:1.15;font-weight:900">${esc(c.big)}</td></tr>
<tr><td style="padding:10px 28px 20px;color:#9fc3ff;font-size:18px;line-height:1.4;font-weight:bold">${esc(c.small)}</td></tr>
${body}
<tr><td style="padding:20px 28px 28px"><a href="${APP_URL}" style="display:block;text-align:center;background:#ffc400;color:#111;text-decoration:none;font-size:20px;font-weight:900;padding:16px;border-radius:14px">▶ HỌC 50 PHÚT NGAY</a></td></tr>
<tr><td style="padding:12px 28px;background:#0b1530;color:#6f86b3;font-size:11px">Trợ lý tiếng Trung của Kiệt · 今天不学，明天后悔。${p ? ' · số liệu cập nhật ' + Utilities.formatDate(new Date(p.at), TZ, 'HH:mm dd/MM') : ' · chưa nối với web: dán link Web app vào ⚙️ Cài đặt'}</td></tr>
</table></td></tr></table></body></html>`;
}

function sendReminder(slot) {
  slot = typeof slot === 'number' ? slot : +Utilities.formatDate(new Date(), TZ, 'H') >= 16 ? 21 : 12;
  const c = build(slot);
  const text = c.big + '\n' + c.small + (c.p ? '\n\nHôm nay: ' + (c.p.next || []).map(w => w[0] + ' ' + w[1] + ' (' + w[2] + ')').join(', ') : '') + '\n\nHọc ngay: ' + APP_URL;
  GmailApp.sendEmail(TO, c.subject, text, { htmlBody: html(c, slot), name: 'Cô Vương · Tiếng Trung' });
}

function setup() {
  stop();
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(1).create();
  sendReminder();
}

function stop() {
  ScriptApp.getProjectTriggers().forEach(t => { if (['sendReminder', 'tick'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
}
