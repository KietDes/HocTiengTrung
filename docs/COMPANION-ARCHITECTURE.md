# AI Chinese Companion — Đánh giá hiện trạng & kiến trúc đề xuất

Ngày: 2026-12-19 · Áp dụng cho repo `KietDes/HocTiengTrung`.

## 1. Hiện trạng (đã kiểm tra mã nguồn)

Web tĩnh trên GitHub Pages, JS thuần (không build), dữ liệu trong `localStorage` (`tlt2`). Máy phát triển chưa có Node.js.

| Năng lực yêu cầu | Đã có | Còn thiếu |
|---|---|---|
| 1. Giọng nói | Web Speech nhận giọng `zh-CN`/`vi-VN`; TTS (giọng máy, Google online); một nút lớn; ngắt lời khi cô đang nói; Chậm/Nhanh; tự dừng sau 1,4 s im lặng | Nghe lại (repeat) từng câu, tốc độ nhiều mức, STT chất lượng cao (Whisper) cho iPhone, hiển thị trạng thái nghe/nghĩ/nói rõ hơn |
| 2. Giáo viên | Cô Vương: ZH/PY/VI/FIX, chế độ "bí rồi" (giảng tiếng Việt → đọc theo → hỏi lại) | Phân biệt "đúng ngữ pháp" và "tự nhiên", giải thích lỗi có hệ thống, dạy từ/ngữ pháp/phát âm theo yêu cầu |
| 3. Sáu chế độ | Chỉ có 1 (tự do) | Teacher, Roleplay, Pronunciation, Quick Response, HSK Practice |
| 4. Cá nhân hóa | Cấp HSK chọn tay; lộ trình ngày; câu chưa biết được ôn lại | Kiểm tra đầu vào, tự điều chỉnh độ khó, **bộ nhớ người học** (lỗi hay gặp, chủ đề, sở thích), đề xuất bài tiếp theo |
| 5. Đánh giá | Chấm buổi học 50′ theo 6 phần; chấm đọc theo (LCS) | Đánh giá sau **hội thoại**: phát âm, từ vựng, ngữ pháp, nghe, nói, trôi chảy |
| 6. Từ vựng | 3.596 từ HSK, Leitner, âm thanh, ví dụ, thẻ, trò chơi | **Tự lưu từ mới xuất hiện trong hội thoại** |
| 7. Dashboard | Trang Hôm nay: chuỗi, 7/14 ngày, lịch sử | Thời gian học, biểu đồ tuần/tháng, kỹ năng yếu |
| 8. Giao diện | Tối giản, responsive, sáng/tối, tiếng Việt | Màn hội thoại Companion mới |
| 9. Kiến trúc | Khóa AI lưu trong trình duyệt, gọi thẳng Groq | Backend giữ khóa, DB, đồng bộ nhiều máy |
| 10. System prompt | Một prompt chung | Bộ prompt theo vai trò/chế độ/trình độ, chính sách sửa lỗi, báo cáo cuối buổi |

## 2. Kiến trúc đề xuất (giữ nguyên app đang chạy, thêm lớp Companion)

```
Trình duyệt (GitHub Pages, JS module, không cần build)
 ├─ app/ (giữ nguyên: buổi học 50′, từ vựng, chép chữ, ngữ pháp, phát âm, trò chơi)
 └─ app/companion/
     ├─ prompts.js   Bộ System Prompt: vai trò, phương pháp dạy, chính sách sửa lỗi, 6 chế độ, điều chỉnh độ khó
     ├─ memory.js    Bộ nhớ người học: trình độ ước lượng, lỗi hay gặp, từ đã gặp, chủ đề, tóm tắt các buổi
     ├─ voice.js     Máy trạng thái giọng nói: nghe → nghĩ → nói; ngắt lời, nghe lại, tốc độ 0.6–1.2
     ├─ stt.js       Web Speech (mặc định) hoặc Whisper qua Groq (ghi âm + phát hiện im lặng)
     ├─ ai.js        Gọi AI qua backend (nếu cấu hình) hoặc khóa trong máy; xoay vòng model; stream
     ├─ engine.js    Vòng hội thoại theo chế độ; trích từ mới; ghi nhận lỗi
     ├─ report.js    Báo cáo cuối buổi (AI chấm 6 kỹ năng, JSON) → cập nhật bộ nhớ + từ vựng ôn tập
     ├─ placement.js Kiểm tra đầu vào (từ vựng + nói) → đặt cấp và độ khó
     └─ dashboard.js Biểu đồ tuần/tháng, thời gian, số từ, kỹ năng yếu, bài đề xuất
        │
        ▼  (tùy chọn, bật khi có Supabase)
Supabase
 ├─ Auth (email magic link)            → đăng nhập, dùng nhiều máy
 ├─ Postgres + RLS                      → profiles, learner_memory, conversations, messages, session_reports, vocab_items, skill_scores
 └─ Edge Function `companion-ai` (Deno) → giữ khóa Groq/OpenAI ở máy chủ, kiểm tra JWT, giới hạn lượt
```

Vì sao không chuyển sang Next.js ngay: app hiện tại đang chạy tốt trên GitHub Pages, người học dùng iPhone + máy tính, máy phát triển chưa có Node. Viết lại sẽ phá các chức năng đang dùng và cần thêm hosting (Vercel). Lớp Companion viết theo module độc lập, sau này chuyển sang React/Next.js vẫn dùng lại được `prompts.js`, `memory.js`, schema DB và Edge Function.

## 3. Chính sách giảng dạy của AI (tóm tắt)

- Ưu tiên giao tiếp: không sửa mọi lỗi. Lỗi làm hiểu sai → sửa ngay, nhẹ nhàng (recast). Lỗi nhỏ → ghi nhận, gom vào báo cáo cuối buổi. Tối đa 1 sửa lỗi mỗi lượt.
- Câu trả lời ngắn (1–3 câu), luôn mở đường cho người học nói tiếp. Không lặp khuôn câu.
- Giữ 90% nội dung ở mức người học hiểu được (i+1): dùng từ đã học, thêm tối đa 1–2 từ mới mỗi lượt và giải nghĩa.
- Khi người học bí: gợi ý trước (từ khóa), sau đó mới đưa câu mẫu.
- Phân biệt: "đúng ngữ pháp" vs "người bản xứ hay nói".
- Mỗi chế độ có mục tiêu và tiêu chí kết thúc riêng; cuối buổi luôn có báo cáo.
