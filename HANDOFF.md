# Bàn giao cho AI tiếp tục dự án

Cập nhật: 2026-12-24 · nhánh `main` · thư mục `G:\My Drive\000BOSUA\5. Trợ Lý Tiếng Trung` (gốc repo `KietDes/HocTiengTrung`).

Người dùng là Kiệt, trao đổi bằng tiếng Việt. Trước mỗi thay đổi xem `git status`; sau mỗi phiên cập nhật `BRAIN.md`.

## Đọc trước

1. `README.md`: sản phẩm làm gì.
2. `docs/PROJECT_GUIDE.md`: kiến trúc, dữ liệu, quy tắc.
3. `BRAIN.md`: **bản thiết kế để nhân bản** (đầu file), nhật ký và việc còn dở. Sau mỗi phiên: cập nhật BRAIN.md rồi commit + push `main`.
4. `data/SOURCES.md`: giấy phép dữ liệu.

## Ưu tiên của người dùng (theo thứ tự)

1. Từ vựng · 2. Luyện nói · 3. Chép chữ · 4. Ngữ pháp · 5. Thanh mẫu, vận mẫu, thanh điệu · 6. Lộ trình từng ngày, chuỗi ngày, đánh giá cuối buổi kiểu giáo viên nghiêm khắc.

Yêu cầu cố định: mỗi buổi đúng 50 phút; hiệu quả là số 1, dễ bắt đầu là số 2, khó dần. Giao diện tối giản, không thêm mục trùng lặp. Luyện nói chỉ cần hai lựa chọn: Tự động / Bấm mới nói, và Chậm / Nhanh.

## Cách chạy và kiểm tra

```powershell
python -m http.server 8765
```

Mở http://localhost:8765/app/ (cổng bận thì dùng 8766) (cấu hình sẵn trong `.claude/launch.json`, tên `hanhoc`). Máy này không có Node.js: kiểm tra JS bằng trình duyệt. Khung trình duyệt trong app Claude chặn micro, nên phần nói chỉ kiểm tra được đường lỗi; thử micro thật trên Chrome/Edge.

Để thử nhanh cả buổi học trong console: `App.S.active.left[App.S.active.step] = 1` cho hết giờ phần hiện tại.

## Còn giới hạn

- Câu ví dụ HSK 3–5 (3.096 câu) đã rà độ tự nhiên (128 câu thay, có tiếng Việt); các câu còn lại vẫn chưa có bản dịch tiếng Việt, đang hiện tiếng Anh của nguồn.
- Góp ý người học: bong bóng 💬 trong app; khi được bảo "sửa feedback", xin người dùng bấm 💬 → Sao chép rồi dán vào.
- Nghĩa HSK 3–5 được chọn tự động (căn theo nghĩa HSK), mới kiểm tra mẫu ngẫu nhiên và các chữ đa âm.
- Ngữ pháp có 16 mẫu/cấp; 34 mẫu thêm ngày 2026-12-21 chưa chạy thử trong trình duyệt.
- Màn Trợ lý AI (chibi + phụ đề, phiên 2026-12-22 (5) trong BRAIN.md): hiệu ứng động của chibi và micro thật chưa xem được trong khung thử; cần xem trên iPhone thật.
- `data/dict.txt` (từ điển mở rộng, 8,7 MB) dựng lại bằng `python -I scripts/build_dictionary.py data/sources/CVDICT.u8 data/sources/hsk3_words.json data/dict.txt`; đổi tệp thì tăng `dict.txt?v=` trong `app/feedback.js`.
- Ghi chú lỗi (💬 → 📝): chỉ tới chỗ sửa khi người học bấm "📤 Gửi … để sửa" rồi bấm Create trên GitHub; app tự xác nhận "đã gửi #N". Người dùng hay tưởng ghi là tự lên: xem phiên 2026-12-24 trong BRAIN.md.
- Tiến độ lưu trên từng trình duyệt; đồng bộ giữa máy cần Supabase (người dùng chưa tạo dự án). Xuất/Nhập trong Cài đặt nay là GỘP, không ghi đè.
- Micro thật và AI thật chưa thử được trong khung trình duyệt của app Claude.
