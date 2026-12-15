# Hướng dẫn tiếp tục Hán Học

## Cấu trúc

- `app/index.html`, `app/style.css`: khung và giao diện.
- `app/app.js`: lõi ban đầu, state localStorage, các bài mẫu và bộ định tuyến trang.
- `app/features.js`: cải tiến hiện tại: lọc HSK chính xác, từ điển, phân trang, trò chơi, 30 ngày, AI UI và phần bàn giao.
- `app/config.js`: cấu hình API tùy chọn; không để secret ở đây.
- `data/`: gói JSON dùng cho web, CSV nhập Google Sheets và nguồn/giấy phép.
- `scripts/build_vocabulary.py`: tạo lại bộ từ từ nguồn công khai.
- `api/chat.js`: proxy serverless cho Gemini, Claude hoặc OpenAI. Secret/model chỉ ở biến môi trường.
- `scripts/send-study-reminder.mjs`: gửi email HTML bằng Resend.
- `.github/workflows/pages.yml`: deploy trang tĩnh; `study-reminder.yml`: lịch mail.
- `BRAIN.md`: trạng thái dự án và nhật ký phiên. Luôn cập nhật khi hoàn tất phiên làm việc.

## Luồng từ vựng

Google Sheet là nguồn chính. Trang đọc Sheet qua Google Visualization JSONP. Khi số từ trong Sheet dưới 3.000 hoặc không kết nối được, ứng dụng nạp gói JSON cục bộ. `app/features.js` chỉ lọc `word.hsk === S.level`, giới hạn DOM ở 40 từ/trang và lưu trạng thái người học trong `localStorage`. Nếu thay schema Sheet, cập nhật parser `loadSheetWords()` trong `app/app.js`.

Schema Sheet gồm: Hán tự, Pinyin, Nghĩa tiếng Việt, Chủ đề, HSK, Câu ví dụ, Pinyin câu ví dụ, Nghĩa câu ví dụ, Ghi chú.

## Mở rộng sang ngôn ngữ/môn học khác

Giữ schema nội dung trung tính: `id`, `language`, `headword`, `pronunciation`, `meaning`, `topic`, `level`, `example`, `source`. Mỗi ngôn ngữ nên có gói dữ liệu, quy tắc phát âm, nhóm cấp độ, bài luyện và giọng TTS riêng. Môn học ngoài ngôn ngữ có thể dùng cùng cơ chế `level/topic/session`, thay `pronunciation` bằng kỹ năng hoặc khái niệm. Tách lộ trình thành các lesson pack thay vì nhồi dữ liệu mới vào `features.js`.

## Quy tắc bảo trì

1. Không commit API key, dữ liệu cá nhân hay secret.
2. Từ vựng công khai vào Sheet và gói JSON; tiến độ cá nhân giữ riêng trong trình duyệt/bộ sao lưu.
3. Mọi trang mang nhãn HSK phải lọc đúng một cấp, không dùng `<= level`.
4. Phân trang và tải dữ liệu lười để không dựng hàng nghìn node cùng lúc.
5. Cập nhật `BRAIN.md`, `README.md`, nguồn/giấy phép khi thay đổi chức năng hoặc data.
6. Kiểm tra JS, CSV count, Sheet sync, các trang cấp HSK, chế độ tối và viewport điện thoại trước push.

## Bật tích hợp ngoài

- AI: deploy project lên Vercel; thêm `GEMINI_API_KEY/GEMINI_MODEL`, hoặc `ANTHROPIC_API_KEY/ANTHROPIC_MODEL`, hoặc `OPENAI_API_KEY/OPENAI_MODEL`. Điền URL API đầy đủ trong `app/config.js`. CORS đã giới hạn origin website GitHub Pages và localhost.
- Email: xác minh sender trên Resend, tạo repo secret `RESEND_API_KEY` và `RESEND_FROM`. GitHub Actions chạy 05:00/14:00 UTC.
- Website tĩnh vẫn trên GitHub Pages; không cần đổi URL công khai.
