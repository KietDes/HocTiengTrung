<p align="center"><img src="app/assets/avatar-512.png" alt="TKUP" width="140"></p>

# Trợ lý tiếng Trung của Kiệt

Web tự học tiếng Trung HSK 1–5 cho người Việt. Mỗi ngày một buổi học **đúng 50 phút**, đi từ dễ đến khó; cuối buổi giáo viên chấm điểm và chỉ ra chỗ phải sửa.

- Ứng dụng: https://kietdes.github.io/HocTiengTrung/app/
- Mã nguồn: https://github.com/KietDes/HocTiengTrung
- Dùng **Chrome hoặc Edge** để có micro (luyện nói) và giọng đọc tốt nhất.

## Buổi học 50 phút

| Phần | Thời gian | Làm gì |
|---|---|---|
| 🔊 Phát âm | 5′ | 13 bài thanh điệu, thanh mẫu, vận mẫu, biến điệu; sau đó luyện thanh bằng từ đã học |
| 🔁 Ôn từ cũ | 8′ | Ôn ngắt quãng (Leitner): từ đến hạn trước, từ yếu sau |
| 🆕 Từ mới | 12′ | Thẻ từ (âm, nghĩa, câu ví dụ) theo nhóm 5 từ, kiểm tra ngay |
| ✍️ Chép chữ | 8′ | Xem thứ tự nét → tô → tự viết không mẫu (Hanzi Writer) |
| 🧩 Ngữ pháp | 7′ | Một mẫu câu mỗi ngày + bài xếp câu |
| 🎤 Luyện nói | 10′ | Nghe mẫu, đọc theo, máy chấm từng chữ |

- Ngày đầu chưa có từ cũ: 8 phút ôn được chia cho Từ mới, Chép chữ, Luyện nói.
- Làm xong sớm thì phần đó tự luyện thêm cho đến hết giờ. Bỏ qua phần nào bị trừ điểm.
- **Dưới 60 điểm phải học lại ngày đó.** Học từ 40 phút trở lên mới được tính vào chuỗi ngày 🔥.
- Số từ mới mỗi ngày: HSK 1–2: 10 · HSK 3: 12 · HSK 4: 15 · HSK 5: 20. Lộ trình: HSK 1 = 30 ngày, HSK 2 = 20, HSK 3 = 42, HSK 4 = 67, HSK 5 = 80.

## 🤖 Trợ lý AI (AI Chinese Companion)

Cô giáo AI nói chuyện bằng giọng nói, có trí nhớ về bạn, chấm điểm sau mỗi buổi. 6 chế độ: Trò chuyện tự do · Học cùng cô giáo · Đóng vai tình huống · Luyện phát âm (chấm từng chữ, chỉ lỗi thanh điệu) · Phản xạ nhanh · Luyện thi nói HSK 1–6. Có kiểm tra trình độ đầu vào, tự điều chỉnh độ khó, tự lưu từ mới trong hội thoại vào ôn tập, trang 📈 Tiến độ (biểu đồ tuần/tháng, 6 kỹ năng, lỗi hay gặp). Tùy chọn Supabase để đăng nhập, đồng bộ nhiều máy và giữ khóa AI ở máy chủ.

Cài đặt và vận hành: [docs/SETUP-COMPANION.md](docs/SETUP-COMPANION.md) · Kiến trúc: [docs/COMPANION-ARCHITECTURE.md](docs/COMPANION-ARCHITECTURE.md).

## Các mục khác

Từ vựng (tra cứu, lọc theo trạng thái, từ khó) · Luyện nói nhanh (`#talk`, Tự động / Bấm mới nói, Chậm / Nhanh) · Chép chữ (học viết, kiểm tra trí nhớ) · Ngữ pháp · Phát âm · Trò chơi (Ghép đôi tốc độ, Mưa chữ, Tai thính) · ⚙️ Cài đặt (cấp độ, giọng, tốc độ, khóa AI, xuất/nhập tiến độ).

## Luyện nói với AI (không bắt buộc)

Không có khóa vẫn luyện được bằng bộ câu hỏi có sẵn. Muốn trò chuyện tự do: tạo khóa miễn phí tại https://console.groq.com/keys → ⚙️ Cài đặt → dán khóa → Kiểm tra kết nối. Khóa chỉ lưu trong trình duyệt của máy đó. AI lỗi hoặc hết hạn mức thì tự chuyển về bộ câu hỏi.

## Chạy trên máy

```powershell
python -m http.server 8000
```

Rồi mở http://localhost:8000/app/. Không mở thẳng file HTML (trình duyệt chặn đọc dữ liệu).

## Dữ liệu

- `data/vocab.json`: 3.596 từ HSK 1–5 (chuẩn HSK 2025: 300 / 199 / 500 / 999 / 1.598). Nghĩa tiếng Việt được chọn đúng nghĩa HSK dạy ở cấp đó. 500 câu ví dụ HSK 1–2 đã dịch tay.
- Sửa nghĩa: `data/meaning-overrides.json`. Thêm/sửa dịch câu ví dụ: `data/example-vi.json`. Sau đó chạy `python scripts/build_vocabulary.py`.
- `data/grammar.json`: 80 mẫu ngữ pháp (16 mẫu/cấp, mỗi mẫu 2 câu trắc nghiệm + 2 bài xếp câu).
- Nguồn và giấy phép: [data/SOURCES.md](data/SOURCES.md).

## Khóa Sheet từ vựng và nhật ký tiến độ (tùy chọn)

`sheets/HanHoc.gs`: khóa Sheet từ vựng (chỉ chủ sở hữu sửa), cố định dòng tiêu đề, và ghi mỗi ngày một dòng tiến độ vào tab "Tiến độ cá nhân" của một file riêng tư. Dán thành tệp thứ hai trong dự án mail nhắc học rồi chạy `setupSheet`; các bước nằm ở đầu file.

## Mail nhắc học 12:00 & 21:00

Gửi đúng giờ từ Gmail của bạn (Google Apps Script, miễn phí). Mail báo chuỗi ngày, điểm buổi trước, số từ sắp quên, 10 từ của hôm nay và các từ vừa sai; giọng điệu đổi theo việc bạn có học hay không.

1. Mở https://script.google.com → dự án mail cũ (hoặc https://script.new) → dán toàn bộ `scripts/reminder.gs` → Lưu.
2. Chọn hàm `setup` → ▶ Chạy → cấp quyền. Thư thử tới ngay.
3. Deploy → New deployment → Web app · Execute as: Me · Who has access: Anyone → Deploy → sao chép link `/exec`.
4. Web học → ⚙️ Cài đặt → Mail nhắc học → dán link → Gửi thử.

Tắt: chạy `stop`.

## Tài liệu

- [Hướng dẫn kiến trúc](docs/PROJECT_GUIDE.md) · [Bàn giao](HANDOFF.md) · [Nhật ký dự án](BRAIN.md)

Code phát hành theo MIT ([LICENSE](LICENSE)). Dữ liệu từ vựng theo CC BY-SA 4.0 (xem nguồn).
