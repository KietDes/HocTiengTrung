# Hán Học
Ứng dụng học tiếng Trung theo chủ đề cá nhân, tối ưu cho máy tính và dùng được trên điện thoại.

## Chạy
Mở `app/index.html` hoặc dùng GitHub Pages đã triển khai.

## Tính năng
- 12 khu vực: trang chủ, nghe, nói, đọc, viết, game, kho từ, ngữ pháp, phát âm, AI (bản mô phỏng), ôn 4 kỹ năng, góp ý/cập nhật.
- Chọn HSK 1–5, sáng/tối, timer 10–60 phút, thú cưng tra nghĩa khi rê chuột.
- 100+ từ mẫu và 25 tình huống nghe/nói với TTS trên trình duyệt.
- Lưu từ, góp ý, tiến độ và ghi chú cục bộ; game cá nhân hóa theo kho.
- Từ vựng/điểm học được lưu trong localStorage thiết bị này.

## Giới hạn dịch vụ ngoài
AI thật cần API/backend; không đặt khóa bí mật ở frontend. Nhắc email 12:00/21:00 cần nhà cung cấp email và lịch chạy server. Đồng bộ Google Sheet cần quyền truy cập và schema đã thống nhất. Tự cập nhật tin cần nguồn dữ liệu và backend. TTS hiện dùng giọng thiết bị, nội dung hội thoại chưa phải video thật.

## Đưa lên GitHub Pages
Workflow `.github/workflows/pages.yml` tự triển khai khi push nhánh `main`. Nếu GitHub yêu cầu, chọn **Settings → Pages → Build and deployment → GitHub Actions**.

## Website công khai

https://kietdes.github.io/HocTiengTrung/

