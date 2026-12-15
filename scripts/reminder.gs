/**
 * Mail nhắc học tiếng Trung — Google Apps Script (chạy trên máy chủ Google, gửi từ Gmail của bạn, miễn phí).
 * CÀI ĐẶT 1 LẦN:
 *   1. Mở https://script.new (đăng nhập Gmail sẽ dùng để gửi).
 *   2. Xóa hết mã mẫu, dán toàn bộ file này vào, bấm 💾 Lưu.
 *   3. Chọn hàm `setup` ở thanh trên → bấm ▶ Chạy → cấp quyền (Gmail + trigger).
 *      → Gửi ngay 1 thư thử và đặt lịch 12:00 + 21:00 mỗi ngày (giờ Việt Nam).
 *   Tắt: chạy hàm `stop`.  Gửi thử lại: chạy `sendReminder`.
 */
const TO = 'nguyentuankiet45637@gmail.com';
const APP_URL = 'https://kietdes.github.io/HocTiengTrung/app/';

// Mỗi lần gửi 1 câu. Ngắn, đánh thẳng vào nỗi sợ hối tiếc.
const LINES = [
  ['Hôm nay bạn lười.', 'Ngày mai người khác nói tiếng Trung thay bạn trong cuộc họp.'],
  ['Cơ hội không chờ.', 'Nó đến với người đã chuẩn bị — không phải bạn của hôm nay.'],
  ['5 năm nữa', 'bạn sẽ ước gì đã bắt đầu từ tối nay.'],
  ['Không học hôm nay,', 'thì mãi mãi chỉ là "sẽ học".'],
  ['Khách hàng Trung Quốc gọi.', 'Bạn im lặng. Đồng nghiệp nhận dự án.'],
  ['Tuổi trẻ không quay lại.', 'Từ vựng bạn bỏ qua hôm nay cũng vậy.'],
  ['Mỗi ngày bỏ học', 'là một ngày khoảng cách với người giỏi xa thêm.'],
  ['Lương cao hơn', 'đang nằm trong 10 từ bạn chưa học tối nay.'],
  ['Đừng để sau này', 'phải nói câu: "Giá như hồi đó mình chịu học."'],
  ['Hối hận đau hơn mệt.', 'Mệt 20 phút. Hối hận cả đời.'],
  ['Người thành công', 'cũng mệt, cũng lười — nhưng họ vẫn học.'],
  ['Bạn có thời gian lướt điện thoại,', 'bạn có thời gian học 10 từ.'],
  ['Một năm nữa bạn sẽ là ai?', 'Câu trả lời nằm trong 30 phút tới.'],
  ['Không ai cứu bạn khỏi sự tầm thường', 'ngoài chính bạn — ngay bây giờ.'],
  ['Thế giới không đợi bạn sẵn sàng.', 'Mở sách ra. Ngay.'],
  ['Mỗi chữ Hán bạn bỏ qua', 'là một cánh cửa tự đóng lại.'],
  ['Lười hôm nay', 'là nợ của chính bạn trong tương lai — có lãi.'],
  ['Đừng chỉ mơ đi Trung Quốc làm việc.', 'Người ta tuyển người nói được, không tuyển người định học.'],
  ['Kỷ luật hôm nay', 'hay hối tiếc ngày mai. Chọn đi.'],
  ['Người giỏi tiếng Trung hôm nay', 'cũng từng ngồi đúng chỗ bạn — và họ đã không bỏ.'],
  ['Thêm một ngày "mai học"', 'là thêm một năm "giá như".'],
  ['Bạn không thiếu thời gian.', 'Bạn thiếu quyết tâm. Chứng minh điều ngược lại tối nay.'],
  ['Tiếng Trung không khó.', 'Bỏ cuộc mới khiến nó khó mãi mãi.'],
  ['20 phút.', 'Chỉ 20 phút. Hay bạn chọn thua chính mình?'],
];

function sendReminder() {
  const now = new Date();
  const hour = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'H');
  const dayIndex = Math.floor(now.getTime() / 86400000) * 2 + (hour >= 16 ? 1 : 0);
  const [big, small] = LINES[dayIndex % LINES.length];
  const slot = hour >= 16 ? '21:00 · ĐỪNG NGỦ KHI CHƯA HỌC' : '12:00 · DÀNH 15 PHÚT CHO TƯƠNG LAI';
  const html = `<!doctype html><html><body style="margin:0;background:#0b1220;font-family:Arial,Helvetica,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0b1220"><tr><td align="center" style="padding:36px 14px">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#111a2e;border-radius:22px;overflow:hidden">
<tr><td style="height:8px;background:linear-gradient(90deg,#0a6cf0,#00a8ff,#ffc400);background-color:#0a6cf0"></td></tr>
<tr><td style="padding:34px 30px 8px;color:#ffc400;font-size:13px;font-weight:bold;letter-spacing:3px">${slot}</td></tr>
<tr><td style="padding:6px 30px 0;color:#ffffff;font-size:40px;line-height:1.15;font-weight:900">${big}</td></tr>
<tr><td style="padding:12px 30px 26px;color:#9fc3ff;font-size:24px;line-height:1.35;font-weight:bold">${small}</td></tr>
<tr><td style="padding:0 30px 34px"><a href="${APP_URL}" style="display:inline-block;background:#ffc400;color:#111111;text-decoration:none;font-size:20px;font-weight:900;padding:16px 28px;border-radius:14px">HỌC NGAY →</a></td></tr>
<tr><td style="padding:16px 30px;background:#0b1530;color:#6f86b3;font-size:12px">Trợ lý học tiếng Trung của Kiệt · 不学习，将来会后悔。</td></tr>
</table></td></tr></table></body></html>`;
  GmailApp.sendEmail(TO, '⚠️ ' + big + ' ' + small, big + '\n' + small + '\n\nHọc ngay: ' + APP_URL, { htmlBody: html, name: 'Trợ lý tiếng Trung' });
}

function setup() {
  stop();
  ScriptApp.newTrigger('sendReminder').timeBased().atHour(12).nearMinute(0).everyDays(1).inTimezone('Asia/Ho_Chi_Minh').create();
  ScriptApp.newTrigger('sendReminder').timeBased().atHour(21).nearMinute(0).everyDays(1).inTimezone('Asia/Ho_Chi_Minh').create();
  sendReminder();
}

function stop() {
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'sendReminder') ScriptApp.deleteTrigger(t); });
}
