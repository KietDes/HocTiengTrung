# Bàn giao cho AI tiếp tục dự án Hán Học

Cập nhật: 2026-12-15
Phiên bản nền: nhánh `main`, mã nguồn đang phát hành trên GitHub Pages.

## Đọc trước khi sửa

1. `README.md` — cách mở website và các chức năng.
2. `BRAIN.md` — nhật ký phiên, quyền, trạng thái mới nhất.
3. `docs/PROJECT_GUIDE.md` — kiến trúc và quy tắc mở rộng.
4. `data/SOURCES.md` — nguồn dữ liệu và giấy phép.
5. `docs/learning-methods.md` — 30 ngày trải nghiệm học.

Người dùng là Kiệt, trao đổi bằng tiếng Việt. Làm việc trong repository `KietDes/HocTiengTrung`, nhánh `main`, tại thư mục `G:\My Drive\000BOSUA\5. Trợ Lý Tiếng Trung` (gốc repo). Trước mỗi thay đổi, xem `git status`; không xóa hoặc ghi đè thay đổi của người dùng. Sau mỗi phiên, cập nhật `BRAIN.md`.

## Mục tiêu sản phẩm

Công cụ tự học tiếng Trung cho Kiệt theo HSK 1–5, ưu tiên truyền thông đa phương tiện, marketing, kinh doanh, dạy học, du lịch, đời sống, thể thao, mua sắm và nấu ăn. Trải nghiệm bằng tiếng Việt, Hán tự và pinyin; nhẹ, thân thiện trên máy tính/điện thoại, có thể nhân bản sau này cho ngôn ngữ hoặc môn học khác.

## Trạng thái hiện tại

- Website: https://kietdes.github.io/HocTiengTrung/app/
- Repository: https://github.com/KietDes/HocTiengTrung
- Kho từ Google Sheets: https://docs.google.com/spreadsheets/d/1znhKdZgL7-QqKTuZFDhVWxculIWK_uyui8nv2ol9sPg/edit
- 3.599 mục HSK 3.0 trong Google Sheet và `data/`; chia cấp 300 / 200 / 500 / 1.000 / 1.599. Bộ lọc phải luôn là cấp chính xác, không dùng `<=`.
- 13 khu vực học gồm trang chủ, nghe, nói, đọc, viết, trò chơi, kho từ, ngữ pháp, phát âm, AI, ôn 4 kỹ năng, góp ý và giáo viên/lộ trình.
- Có lưu từ, tra từ, sơ đồ liên kết từ, sáu game, lịch 30 ngày, timer 10–60 phút, giao diện sáng/tối, lưới responsive và sao lưu JSON.
- 33 tình huống nghe/nói hiện là hội thoại chữ có TTS từ trình duyệt; chưa phải video quay thật.
- Tiến độ cá nhân lưu trong localStorage và xuất JSON; không đưa lên Sheet công khai.

## Cấu trúc và luồng chạy

- `app/index.html` nạp `app/app.js`, `app/config.js`, `app/features.js` theo thứ tự đó.
- `app/app.js` là lõi ban đầu: dữ liệu mẫu, trạng thái, router, đọc Google Sheet, timer và bài học cũ.
- `app/features.js` là lớp cải tiến giao diện và chức năng. Lõi được nối qua `window.HanHoc`; tránh bỏ cầu nối này.
- Sheet là nguồn từ vựng chính, đọc bằng Google Visualization. Khi Sheet không tải được hoặc có dưới 3.000 từ, website nạp `data/hsk1-5-vocabulary.json`.
- `data/hsk1-5-google-sheet-import.csv` là bản nhập Sheet; schema 9 cột được mô tả trong `docs/PROJECT_GUIDE.md`.
- `api/chat.js` là Vercel Function cho Gemini/Claude/OpenAI. `app/config.js` chỉ nhận URL endpoint, tuyệt đối không đặt API key ở frontend.
- `.github/workflows/pages.yml` triển khai website; `study-reminder.yml` chạy nhắc mail qua Resend.
- Script `scripts/build_vocabulary.py` tải nguồn mở vào `data/sources/` rồi dựng JSON/CSV. Thư mục này bị gitignore; ZIP bàn giao không mang các file tải trung gian.

## Phần cần kết nối thật

1. **AI:** ĐÃ CHẠY bằng khóa người dùng dán trong trang AI (`app/ai.js`, lưu localStorage). Tùy chọn proxy: chưa có API key, endpoint Vercel hoặc model môi trường. Để bật: triển khai `api/chat.js`, thêm cặp biến `GEMINI_API_KEY/GEMINI_MODEL`, `ANTHROPIC_API_KEY/ANTHROPIC_MODEL` hoặc `OPENAI_API_KEY/OPENAI_MODEL`, rồi đặt URL `/api/chat` trong `app/config.js`. Thử bằng câu ở HSK đang chọn. Không commit secrets.
2. **Email:** chưa gửi thư thật. Workflow cần `RESEND_API_KEY` và `RESEND_FROM` đã xác minh trong GitHub Actions Secrets; lịch 05:00/14:00 UTC tương ứng 12:00/21:00 giờ Việt Nam. Người nhận mong muốn: `nguyentuankiet45637@gmail.com`.
3. **Video:** cần chọn 20+ video có nguồn/giấy phép phù hợp, kèm phụ đề, pinyin, nghĩa và bài tập. Tạm thời đang có 33 bài hội thoại chữ + TTS.
4. **Tiến độ riêng tư:** chưa có đăng nhập/backend hoặc Sheet riêng tư; giữ cục bộ và xuất JSON. Sheet hiện chỉ chứa học liệu và có quyền xem theo liên kết.
5. **Cập nhật chủ đề:** trang góp ý lưu trên thiết bị; chưa tự tìm/crawl tin trên Internet.
6. **Điện thoại:** CSS có breakpoints 720px và 420px; lượt gần nhất kiểm tra desktop, chưa thử thiết bị vật lý.

Nhân vật nói chuyện hiện là minh họa hư cấu, dùng giọng và nhận dạng giọng có sẵn của trình duyệt. Không tạo bản sao khuôn mặt/giọng của diễn viên hoặc người thật.

## Cách chạy và kiểm tra

Trong thư mục `01. PROJECT`:

```powershell
python -m http.server 8000
```

Mở `http://localhost:8000/app/`. Có thể dựng lại dữ liệu bằng `python scripts/build_vocabulary.py` (cần mạng để tải nguồn). Các kiểm tra đã dùng:

```powershell
node --check app/app.js
node --check app/features.js
node --check api/chat.js
node --check scripts/send-study-reminder.mjs
python scripts/build_vocabulary.py --help
```

Trước khi đẩy thay đổi giao diện: xác nhận HSK2 đúng 200 từ và không lẫn cấp, kiểm tra sáu lựa chọn thời lượng, chế độ sáng/tối, các trang chính và Sheet. Sau khi push `main`, xác nhận GitHub Pages tải bản mới. Không nói rằng AI/mail/video đã hoạt động nếu dịch vụ chưa cấu hình.

## Nguyên tắc bảo trì

- Cập nhật `BRAIN.md`, `README.md` và tài liệu nguồn khi thay đổi dự án.
- Giữ nguyên ghi công/CC BY-SA 4.0 của dữ liệu nghĩa tiếng Việt; nguồn và giấy phép ở `data/SOURCES.md`.
- Không lưu tiến độ riêng tư trong Sheet công khai. Không commit API key, `.env`, token hay dữ liệu cá nhân.
- Giữ gói từ phân trang; không dựng hàng nghìn node cùng lúc.
- Duy trì khả năng mở rộng theo `language`, `level`, `topic`, `lesson pack`; tránh buộc toàn bộ logic vào riêng một HSK.
- Danh tính Git theo yêu cầu: `Kiet <kiet.nt@share4happy.com>`.
