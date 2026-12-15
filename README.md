# Hán Học — công cụ tự học tiếng Trung

Website học tiếng Trung theo chủ đề cá nhân, ưu tiên truyền thông đa phương tiện, marketing, kinh doanh, dạy học, du lịch và đời sống. Giao diện dùng tiếng Việt, Hán tự và pinyin.


## Mail nhắc học 12:00 & 21:00 — thiết lập 1 lần

Mở https://script.new → dán toàn bộ `scripts/reminder.gs` → Lưu → chọn hàm `setup` → ▶ Chạy → cấp quyền. Thư thử sẽ tới ngay. Tắt: chạy `stop`.

## Nói chuyện với AI — thiết lập 1 lần (2 phút)

1. Mở https://aistudio.google.com/apikey bằng tài khoản Google, bấm **Create API key** (miễn phí), sao chép khóa.
2. Vào web → **Nói chuyện với AI** → **⚙️ Kết nối AI** → dán khóa → **Kiểm tra & lưu** → **▶ Bắt đầu**.
3. Khóa lưu trong trình duyệt của máy đó; mỗi máy/điện thoại dán 1 lần. Không cần Claude hay máy chủ để dùng tiếp.

Có thể dùng Claude hoặc ChatGPT bằng khóa tương ứng (trả phí theo lượt dùng).


## Mở website

- Website công khai: https://kietdes.github.io/HocTiengTrung/
- Ứng dụng: https://kietdes.github.io/HocTiengTrung/app/
- Mã nguồn: https://github.com/KietDes/HocTiengTrung
- Kho từ Google Sheets: https://docs.google.com/spreadsheets/d/1znhKdZgL7-QqKTuZFDhVWxculIWK_uyui8nv2ol9sPg/edit

## Chạy trên máy

Không cần cài thư viện cho giao diện tĩnh. Mở terminal trong thư mục dự án và chạy `python -m http.server 8000`, sau đó mở `http://localhost:8000/app/`. Cách này cho phép tải gói JSON dự phòng; mở tệp HTML trực tiếp có thể chặn việc đọc dữ liệu.

## Tính năng

- 12 khu vực học và một trang Giáo viên: trang chủ, nghe, nói, đọc, viết, 6 game, kho từ, ngữ pháp, phát âm, hội thoại AI, ôn 4 kỹ năng, góp ý và lộ trình học.
- Chọn HSK 1–5 theo chuẩn HSK 3.0; mỗi trang chỉ hiển thị từ, hội thoại và mẫu ngữ pháp thuộc đúng cấp đang chọn.
- 3.599 dòng từ vựng HSK 1–5 có pinyin, nghĩa Việt và nhóm chủ đề; CSV nhập Sheet và JSON cho trang web được đóng gói trong `data/`.
- Tra từ theo Hán tự, pinyin, nghĩa Việt; lưu từ, dùng lại trong game; sơ đồ từ theo chữ/chủ đề; phân trang 40 từ để giao diện nhẹ.
- Luyện viết bằng chuột/bút cảm ứng/ngón tay và bàn phím.
- Nghe hiện có 33 tình huống hội thoại chữ với pinyin/nghĩa và TTS trên thiết bị; chưa có video quay thật.
- Sáu game; theo dõi bảy lần gần nhất và mở câu ứng dụng khi đúng ít nhất năm lần.
- 30 ngày, 30 cách trải nghiệm; tự chia buổi 10–60 phút từ nội dung cấp hiện tại.
- Giao diện sáng/tối, điều khiển thân thiện trên điện thoại và đồng hồ học.
- Tiến độ, góp ý và ghi chú lưu trên trình duyệt. Có nút xuất bản sao JSON.

## Những phần cần kết nối hoặc còn giới hạn

- Hội thoại AI thật cần triển khai `api/chat.js` lên Vercel và khai báo khóa/model; chưa có khóa nào trong repository.
- Email tự động chạy theo lịch nhưng chỉ gửi khi cấu hình `RESEND_API_KEY` và `RESEND_FROM` trên GitHub.
- Góp ý/cập nhật chủ đề hiện được lưu trên thiết bị; hệ thống chưa tự thu thập tin từ Internet.
- Tiến độ học chưa đồng bộ tài khoản hoặc Sheet riêng tư; lưu cục bộ và có thể xuất JSON.

## Nguồn dữ liệu và cấp độ

Bộ từ chính trong Sheet. Nếu Sheet chưa đủ dữ liệu hoặc không tải được, web dùng `data/hsk1-5-vocabulary.json`. Nguồn HSK và CVDICT, cách ghi công và giấy phép nằm ở [data/SOURCES.md](data/SOURCES.md). Danh sách nhập Sheet là `data/hsk1-5-google-sheet-import.csv`. Bộ dựng có thể chạy lại bằng `python scripts/build_vocabulary.py`.

Kho từ Sheet chỉ chứa dữ liệu học, không lưu tiến độ cá nhân. Vì Sheet chia sẻ chế độ xem công khai, điểm số, bài viết và ghi chú được giữ cục bộ; muốn đồng bộ riêng tư giữa thiết bị cần backend/xác thực hoặc một Sheet riêng tư được cấu hình an toàn.

## Nói chuyện với AI

GitHub Pages chỉ chạy tệp tĩnh, vì vậy chưa thể gọi Gemini, Claude hay ChatGPT API trực tiếp một cách an toàn. Có sẵn adapter tại `api/chat.js` (Vercel Functions). Chọn nhà cung cấp, triển khai project lên Vercel, thêm cặp khóa/model tương ứng vào Environment Variables rồi điền URL `/api/chat` của Vercel trong `app/config.js`. Không đặt API key trong JavaScript phía trình duyệt.

Nhân vật là minh họa hư cấu riêng; âm thanh dùng TTS và nhận dạng giọng có sẵn của trình duyệt. Không dùng ảnh hoặc bản sao giọng của diễn viên.

## Nhắc học qua email

Workflow `.github/workflows/study-reminder.yml` chạy 12:00 và 21:00 giờ Việt Nam (05:00 và 14:00 UTC), dùng Resend. Để gửi thật, thêm `RESEND_API_KEY` và `RESEND_FROM` (địa chỉ đã xác minh ở Resend) trong GitHub → Settings → Secrets and variables → Actions. Nếu chưa có hai secret, workflow ghi chú và bỏ qua gửi. Email hướng tới `nguyentuankiet45637@gmail.com`.

## Triển khai và kiểm tra

Push lên `main` sẽ chạy GitHub Actions Pages workflow. Trước khi phát hành, kiểm tra: `node --check app/app.js`, `node --check app/features.js`, `node --check api/chat.js`, `node --check scripts/send-study-reminder.mjs`, `python scripts/build_vocabulary.py --help`, và mở các trang trên máy tính/điện thoại.

## Tài liệu cho người tiếp tục dự án

- [PROJECT_BRAIN](BRAIN.md): mục tiêu, trạng thái, quyền và nhật ký phiên.
- [Bàn giao cho AI tiếp theo](HANDOFF.md): trạng thái, kiến trúc, cách chạy và phần còn cần kết nối.
- [Hướng dẫn kiến trúc](docs/PROJECT_GUIDE.md): luồng dữ liệu, cách mở rộng ngôn ngữ/môn học và quy trình phát triển.
- [30 trải nghiệm học](docs/learning-methods.md): lịch và cơ sở sư phạm.
- [Nguồn và giấy phép dữ liệu](data/SOURCES.md).

Code website phát hành theo MIT tại [LICENSE](LICENSE). Dữ liệu từ vựng có giấy phép riêng; xem thông báo nguồn ở trên.
