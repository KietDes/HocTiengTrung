/**
 * Khóa Sheet từ vựng + ghi nhật ký tiến độ cá nhân. KHÔNG gửi mail (mail nằm ở scripts/reminder.gs).
 *
 * CÀI ĐẶT (làm 1 lần):
 *   1. Mở https://script.google.com → mở dự án "mail nhắc học" (đã dán scripts/reminder.gs).
 *   2. Bên cạnh chữ "Tệp" bấm ＋ → Tập lệnh → đặt tên HanHoc → dán toàn bộ file này → 💾 Lưu.
 *   3. Chọn hàm `setupSheet` → ▶ Chạy → cấp quyền (script cần thêm quyền Google Sheets).
 *   4. Xem Nhật ký thực thi: có link file "Hán Học - Tiến độ cá nhân".
 *   Chạy lại bao nhiêu lần cũng được. Dừng ghi tiến độ: chạy `stopSheet`. Bỏ khóa: chạy `moKhoaSheet`.
 *
 * Nếu tài khoản chạy script không phải chủ sở hữu Sheet từ vựng, phần khóa báo lỗi rõ ràng, phần tiến độ vẫn chạy.
 * Khi đó tạo một dự án script mới bằng tài khoản chủ sở hữu, dán file này và chỉ chạy `khoaSheet`.
 *
 * Vì sao tiến độ nằm ở file riêng: Sheet từ vựng cho "bất kỳ ai có liên kết" xem, đặt tiến độ vào đó là lộ ra ngoài.
 */
const HH_VOCAB_ID = '1znhKdZgL7-QqKTuZFDhVWxculIWK_uyui8nv2ol9sPg';
const HH_TZ = 'Asia/Ho_Chi_Minh';
const HH_LOCK = 'HanHoc: chỉ chủ sở hữu sửa';
const HH_TAB = 'Tiến độ cá nhân';
const HH_COLS = ['Ngày', 'Cập nhật lúc', 'HSK', 'Ngày học', 'Chuỗi ngày', 'Từ đã học', 'Đến hạn ôn', 'Từ khó',
  'Buổi gần nhất', 'Điểm', 'Qua bài', 'Phút', 'Từ sai', 'Lời cô giáo'];

function setupSheet() {
  let lockError = null;
  try { khoaSheet(); } catch (e) { lockError = e; console.error('CHƯA khóa được Sheet từ vựng: ' + e.message); }
  const ss = hhProgressFile();
  stopSheet();
  ScriptApp.newTrigger('ghiTienDo').timeBased().everyHours(1).create();
  console.log(ghiTienDo() ? 'Đã ghi tiến độ mới nhất.' : 'Chưa có tiến độ: nối web với script mail (⚙️ Cài đặt → Mail nhắc học) rồi mở trang Hôm nay.');
  console.log('File tiến độ (chỉ mình bạn xem): ' + ss.getUrl());
  if (lockError) throw lockError; // để lần chạy hiện là thất bại, không bị bỏ sót
}

/* ---------- Khóa và định dạng Sheet từ vựng (không đổi nội dung ô nào) ---------- */
function khoaSheet() {
  const me = Session.getEffectiveUser().getEmail();
  const ss = SpreadsheetApp.openById(HH_VOCAB_ID);
  const owner = ss.getOwner();
  if (!owner || owner.getEmail() !== me) throw new Error('tài khoản đang chạy script không phải chủ sở hữu Sheet.');
  const sh = ss.getSheets()[0];
  if (String(sh.getRange(1, 1).getValue()).trim() !== 'Hán tự') throw new Error('ô A1 không phải "Hán tự", dừng để tránh khóa nhầm bảng.');

  // Dùng lại khóa cũ của script nếu có, chỉ gỡ bản trùng.
  ss.getSheets().forEach(s => {
    const old = s.getProtections(SpreadsheetApp.ProtectionType.SHEET).filter(p => p.getDescription() === HH_LOCK);
    const p = old.shift() || s.protect().setDescription(HH_LOCK);
    p.setWarningOnly(false);
    p.removeEditors(p.getEditors()); // chủ sở hữu luôn được giữ lại
    if (p.canDomainEdit()) p.setDomainEdit(false);
    old.forEach(x => x.remove());
  });

  const rows = Math.max(1, sh.getLastRow() - 1), cols = sh.getLastColumn();
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, cols).setBackground('#0a6cf0').setFontColor('#ffffff').setFontWeight('bold').setVerticalAlignment('middle');
  sh.getRange(2, 1, rows, 1).setFontSize(16).setHorizontalAlignment('center');
  [90, 130, 260, 130, 60, 260, 260, 260, 160].slice(0, cols).forEach((w, i) => sh.setColumnWidth(i + 1, w));
  if (cols > 1) sh.getRange(2, 2, rows, cols - 1).setWrap(true).setVerticalAlignment('middle');
  console.log('Đã khóa ' + ss.getSheets().length + ' tab, cố định dòng tiêu đề.');
}

function moKhoaSheet() {
  SpreadsheetApp.openById(HH_VOCAB_ID).getSheets().forEach(s =>
    s.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(p => { if (p.getDescription() === HH_LOCK) p.remove(); }));
}

/* ---------- Nhật ký tiến độ: mỗi ngày một dòng, dữ liệu do web gửi sang doPost của reminder.gs ---------- */
function hhProgressFile() {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('hh_progress_file');
  // Không tự tạo file mới khi mở lỗi: có thể chỉ là lỗi tạm thời của Google, tạo thêm sẽ chia đôi nhật ký.
  if (id) return SpreadsheetApp.openById(id);
  const ss = SpreadsheetApp.create('Hán Học - Tiến độ cá nhân'); // file mới tạo mặc định là riêng tư
  props.setProperty('hh_progress_file', ss.getId());
  hhTab(ss);
  return ss;
}

function hhTab(ss) {
  let sh = ss.getSheetByName(HH_TAB);
  if (sh) return sh;
  const first = ss.getSheets()[0];
  sh = ss.getSheets().length === 1 && first.getLastRow() === 0 ? first.setName(HH_TAB) : ss.insertSheet(HH_TAB);
  sh.getRange('A:B').setNumberFormat('@'); // giữ ngày ở dạng chữ để so khớp chính xác
  sh.getRange(1, 1, 1, HH_COLS.length).setValues([HH_COLS]).setBackground('#0a6cf0').setFontColor('#ffffff').setFontWeight('bold');
  sh.setFrozenRows(1);
  sh.setColumnWidth(13, 260); sh.setColumnWidth(14, 360);
  return sh;
}

// Địa chỉ nhận tiến độ mở cho mọi người có link, nên chữ bắt đầu bằng = + - @ phải thành chữ thường, không thành công thức.
const hhText = v => { const s = String(v == null ? '' : v).slice(0, 500); return /^[=+\-@]/.test(s) ? "'" + s : s; };
const hhNum = v => typeof v === 'number' && isFinite(v) ? v : '';

function ghiTienDo() {
  const raw = PropertiesService.getScriptProperties().getProperty('progress');
  if (!raw) return false;
  const p = JSON.parse(raw), at = new Date(Number(p.at));
  if (isNaN(at.getTime())) return false;
  const lock = LockService.getScriptLock(); if (!lock.tryLock(10000)) return false;
  try {
    const sh = hhTab(hhProgressFile()), day = Utilities.formatDate(at, HH_TZ, 'yyyy-MM-dd'), L = p.last || {};
    const row = [day, Utilities.formatDate(at, HH_TZ, 'HH:mm dd/MM/yyyy'), hhNum(p.level), hhNum(p.day), hhNum(p.streak),
      hhNum(p.learned), hhNum(p.due), hhNum(p.hard), hhText(L.date), hhNum(L.score), p.last ? (L.passed ? 'Đạt' : 'Trượt') : '', hhNum(L.minutes),
      hhText((Array.isArray(L.miss) ? L.miss : []).map(w => [].concat(w).join(' ')).join('; ')), hhText(L.note)];
    const n = sh.getLastRow() - 1;
    const days = n > 0 ? sh.getRange(2, 1, n, 1).getDisplayValues().map(r => r[0]) : [];
    const i = days.lastIndexOf(day);
    sh.getRange(i >= 0 ? i + 2 : n + 2, 1, 1, row.length).setValues([row]);
    return true;
  } finally { lock.releaseLock(); }
}

function stopSheet() {
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'ghiTienDo') ScriptApp.deleteTrigger(t); });
}
