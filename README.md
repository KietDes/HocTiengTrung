# Hán Học
Ứng dụng tự học tiếng Trung theo chủ đề cá nhân, ưu tiên truyền thông, marketing, kinh doanh, dạy học, du lịch, đời sống, thể thao, mua sắm và nấu ăn.

## Chạy thử
Mở `app/index.html` bằng trình duyệt. Không cần cài thư viện hoặc máy chủ. Tiến độ lưu ở localStorage của trình duyệt.

## Hiện có
7 trang: trang chủ, nghe (giọng TTS thiết bị), nói (hội thoại mẫu), đọc, viết, 6 trò chơi khung tương tác, góp ý. Có dữ liệu mẫu HSK 1, ôn tập ngẫu nhiên, lưu góp ý cục bộ.

## Hạn chế hiện tại
Google Sheet chưa được đọc/ghi tự động; trò nói chưa kết nối AI; chưa có tài khoản/đồng bộ đám mây; game cần phát triển từng cơ chế; dữ liệu còn mẫu. Không nhập thông tin nhạy cảm.

## Kết nối Sheet dự kiến
Chuẩn hóa các cột: `han,pinyin,vietnamese,topic,hsk,example,example_pinyin,example_vi`. Cần xác định quyền chia sẻ và cách đồng bộ (CSV công khai chỉ đọc hoặc Apps Script/API có xác thực).

## Tính năng bản mở rộng
- Chọn HSK 1–5, giao diện sáng/tối.
- Kho từ vựng, lưu từ để dùng chung trong ôn tập/game.
- 25 hội thoại thực tế dùng chuyển văn bản thành giọng nói của trình duyệt.
- Timer 10–60 phút; thú cưng bật để rê chuột xem nghĩa.
- Trang ngữ pháp, thanh mẫu/vận mẫu/thanh điệu; khu vực hội thoại AI mẫu.
- Từ và tiến độ lưu trên thiết bị bằng localStorage. Ứng dụng không tải thư viện, video hoặc âm thanh nặng.

AI trực tiếp, email nhắc lịch, đồng bộ Google Sheet và thu thập chủ đề trên Internet chưa được kết nối; chúng cần backend và quyền/tài khoản dịch vụ. Phần AI hiện là demo theo kịch bản. Hội thoại có TTS, không phải video thật.
