# Hán Học
Ứng dụng tự học tiếng Trung theo chủ đề cá nhân, tối ưu cho máy tính và dùng được trên điện thoại.

## Website
https://kietdes.github.io/HocTiengTrung/

## Chạy
Mở `app/index.html` hoặc truy cập website công khai.

## Tính năng hiện có
- 12 khu vực học: trang chủ, nghe, nói, đọc, viết, trò chơi, kho từ, ngữ pháp, phát âm, hội thoại AI mô phỏng, ôn tập 4 kỹ năng và góp ý/cập nhật.
- Chọn HSK 1–5, giao diện sáng/tối, đồng hồ học 10–60 phút và thú cưng tra nghĩa khi rê chuột.
- 99 từ khởi đầu và 25 tình huống nghe/nói với giọng đọc TTS của trình duyệt.
- Kho từ đồng bộ đọc từ Google Sheet; thêm/sửa từ trực tiếp trên sheet rồi bấm “Tải lại” trên web. Từ đã lưu và tiến độ luyện vẫn lưu cục bộ trong trình duyệt.

## Google Sheet từ vựng
[Hán Học - Kho từ vựng](https://docs.google.com/spreadsheets/d/1znhKdZgL7-QqKTuZFDhVWxculIWK_uyui8nv2ol9sPg/edit)

Cột: `Hán tự`, `Pinyin`, `Nghĩa tiếng Việt`, `Chủ đề`, `HSK`, `Câu ví dụ`, `Pinyin câu ví dụ`, `Nghĩa câu ví dụ`, `Ghi chú`. Website chỉ đọc sheet; tài khoản chủ sở hữu vẫn có thể chỉnh sửa dữ liệu. Sheet được chia sẻ ở chế độ người có liên kết chỉ xem.

## Giới hạn hiện tại
AI thật cần backend và API key do chủ dự án cấp. Email nhắc 12:00/21:00 cần dịch vụ gửi mail và lịch chạy server. Tự cập nhật tin cần nguồn dữ liệu/backend. 25 tình huống là hội thoại văn bản có TTS, chưa phải video thật. Tiến độ cá nhân lưu trong localStorage và chưa đồng bộ giữa thiết bị.

## GitHub Pages
Workflow `.github/workflows/pages.yml` triển khai tự động khi push nhánh `main`.