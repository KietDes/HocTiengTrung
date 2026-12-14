# PROJECT BRAIN — Hán Học

## Mục tiêu
Xây website học tiếng Trung cho một người học Việt Nam; học theo bốn kỹ năng, chủ đề nghề nghiệp và đời sống, có gamification và cá nhân hóa dựa trên lỗi/độ nhớ.

## Nơi lưu
Google Drive: `G:\My Drive\4 -- CLOUD\6 -- Web Học Tiếng Trung`
Git repository: `https://github.com/KietDes/HocTiengTrung.git`
Mã nguồn trong thư mục con `01. PROJECT` (repository ban đầu trống).

## Nguyên tắc sản phẩm
- Ngôn ngữ học chính là tiếng Trung (người dùng có nhắc tiếng Anh ban đầu nhưng mô tả chi tiết là tiếng Trung).
- Hỗ trợ tiếng Việt, Hán tự, pinyin; ưu tiên desktop, responsive cho điện thoại.
- Chủ đề mở rộng: truyền thông đa phương tiện, marketing, kinh doanh, dạy học, du lịch, sinh hoạt, thể thao, mua sắm/trang phục, cây cối/nấu ăn.
- Ôn tập theo câu hỏi ngẫu nhiên. Mục tiêu 5/7 lần đúng để mở khóa câu ứng dụng theo chủ đề.
- Tôn trọng dữ liệu người học; không đưa API key vào frontend.

## Trạng thái 2026-12-14
- Đã clone repository rỗng vào thư mục project trên Drive.
- Đã tạo MVP tĩnh tại `app/`: 7 khu vực, TTS trình duyệt, hội thoại mẫu, bài đọc, nhập viết, sáu game dạng khung quiz, góp ý cục bộ.
- Tiến độ demo lưu bằng localStorage trên cùng trình duyệt/thiết bị.
- Chưa kết nối Google Sheet (không có phiên Sheets kết nối; quyền và cấu trúc sheet cần xác minh).
- Chưa kết nối backend, AI chat, đăng nhập, đồng bộ thiết bị, triển khai hosting.
- Chưa push commit lên GitHub.

## Schema dữ liệu đề xuất
`han,pinyin,vietnamese,topic,hsk,example,example_pinyin,example_vi`

## Việc tiếp theo
1. Xác minh sheet chia sẻ với tài khoản tích hợp hoặc chọn CSV/API có quyền phù hợp.
2. Cá nhân hóa trình độ, công việc và mục tiêu học; hiệu chỉnh nội dung mẫu.
3. Tách game thành sáu vòng chơi thật; hoàn thiện thuật toán 5/7 theo mỗi từ và tạo câu chủ đề.
4. Chọn backend đồng bộ; thiết lập secret server-side nếu dùng mô hình AI.
5. Chạy kiểm tra trình duyệt, sau đó commit và push lên GitHub theo yêu cầu người dùng.

## Nhật ký phiên
### 2026-12-14
- Xác nhận thư mục G: tồn tại và có một file Google Sheets (shortcut) qua File Explorer.
- Clone repository GitHub; repository ban đầu không có commit.
- Tạo MVP tĩnh, README, và file bộ não này.
