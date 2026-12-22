# AI Chinese Companion — Cài đặt, cấu hình và vận hành

Companion là lớp mới trên app hiện có (mục **🤖 Trợ lý AI** và **📈 Tiến độ**). Buổi học 50 phút, Từ vựng, Chép chữ, Ngữ pháp, Phát âm, Trò chơi giữ nguyên. Trang nói cũ vẫn mở được ở `#talk` (“Luyện nói nhanh”).

## 1. Chạy ngay (không cần máy chủ)

```powershell
python -m http.server 8765
```

Mở http://localhost:8765/app/#ai bằng **Chrome hoặc Edge** (micro + giọng tốt nhất). Trên mạng: https://kietdes.github.io/HocTiengTrung/app/#ai.

Bật AI: 🤖 Trợ lý AI → “Bật AI” → dán khóa Groq miễn phí (https://console.groq.com/keys). Khóa chỉ lưu trong trình duyệt của máy đó.

Không có khóa vẫn dùng được: Luyện phát âm, Phản xạ nhanh, Luyện thi nói HSK (đề có sẵn), Trò chuyện tự do (bộ câu hỏi có sẵn), Kiểm tra đầu vào, Tiến độ.

## 2. Hạn mức Groq miễn phí

Groq tính hạn mức **theo từng model, theo từng khóa**:

| Loại | Tính theo | Ghi chú |
|---|---|---|
| Hội thoại (gpt-oss-120b, qwen…) | **số lượt gọi** (RPM/RPD) và **số token** (TPM/TPD) | 1 câu cô trả lời = 1 lượt. Một buổi 15 phút ≈ 20–40 lượt + 1 lượt chấm báo cáo. |
| Nhận giọng Whisper | **số giây âm thanh** (ASH/ASD) và số lượt | Chỉ tính khi chọn Whisper. Nhận giọng của trình duyệt không tốn hạn mức. |

Con số cụ thể thay đổi theo thời gian: xem tại https://console.groq.com/settings/limits. Hết lượt một model, app tự đổi sang model khác, rồi sang khóa dự phòng (Luyện nói nhanh → 🤖), rồi sang câu hỏi có sẵn.

## 3. Supabase (tùy chọn): đăng nhập, đồng bộ nhiều máy, giữ khóa AI ở máy chủ

1. Tạo project miễn phí tại https://supabase.com → New project.
2. **SQL Editor** → New query → dán toàn bộ `supabase/schema.sql` → Run. Tạo bảng `learner_state`, `companion_sessions`, `ai_usage` (đều bật Row Level Security).
3. **Authentication → URL Configuration**: Site URL = `https://kietdes.github.io/HocTiengTrung/app/` (thêm `http://localhost:8765/app/` vào Redirect URLs nếu chạy máy nhà). Authentication → Providers → Email: bật.
4. **Edge Functions** → Deploy a new function → Via Editor → tên `companion-ai` → dán `supabase/functions/companion-ai/index.ts` → Deploy.
   (Hoặc bằng CLI: `supabase functions deploy companion-ai`.)
5. **Edge Functions → Secrets**: thêm `GROQ_API_KEY` = khóa Groq. Tùy chọn: `ALLOWED_EMAILS` = email của bạn (chỉ bạn được dùng AI), `DAILY_CALL_LIMIT` = 600.
6. **Project Settings → API**: sao chép Project URL và `anon public` key.
7. Trong web: ⚙️ Cài đặt → “Tài khoản & đồng bộ” → dán URL + anon key → nhập email → Gửi mã → mở mail, bấm link hoặc nhập mã.
8. Bấm **🔒 Dùng AI qua máy chủ**. Từ đây khóa Groq không còn nằm trong trình duyệt.

Đồng bộ: tiến độ đẩy lên mỗi 30 giây khi có thay đổi và khi rời tab; mở web ở máy khác sẽ tải bản mới hơn. Khóa AI không bao giờ được gửi lên. `anon key` là khóa công khai, an toàn vì mọi bảng có RLS.

## 4. Kiến trúc mã

| Tệp | Vai trò |
|---|---|
| `app/companion/brain.js` | System Prompt (vai trò, nguyên tắc dạy, chính sách sửa lỗi, 6 chế độ, độ khó 1–5), bộ nhớ người học `S.mem`, lưu từ hội thoại vào ôn tập, báo cáo cuối buổi (AI chấm JSON + số đo của app), đề xuất bài tiếp. |
| `app/companion/voice.js` | Nhận giọng: trình duyệt hoặc Whisper (ghi âm + phát hiện im lặng), ngắt lời bằng giọng nói, chấm phát âm từng chữ (thanh điệu / phụ âm đầu / vần). |
| `app/companion/companion.js` | Trang 🤖: chọn chế độ, phòng hội thoại (trạng thái nghe/nghĩ/nói), stream + đọc ngay câu đã xong, nghe lại, tốc độ, “Bí rồi”, báo cáo. |
| `app/companion/progress.js` | Đo thời gian học thật, trang 📈 (biểu đồ tuần/tháng, số từ, 6 kỹ năng, lỗi hay gặp, hồ sơ), kiểm tra đầu vào. |
| `app/companion/cloud.js` | Supabase: đăng nhập mã email, đồng bộ, lưu báo cáo, AI qua Edge Function. |
| `app/talk.js` | Lớp gọi AI dùng chung (xoay vòng model/khóa, stream). Thêm `A.askStream`, nhà cung cấp `cloud`. |
| `supabase/` | `schema.sql` (bảng + RLS), `functions/companion-ai` (proxy Groq, kiểm tra đăng nhập, giới hạn lượt). |

### Dữ liệu mới trong `localStorage.tlt2`
- `mem`: hồ sơ, `levelEst`, `diff`, `errors`, `notes`, `sessions`, `skills`, `sounds`, `next`, `placedAt`.
- `custom`: từ gặp trong hội thoại không có trong bộ HSK (id ≥ 900000), ôn chung bằng Leitner.
- `daily`: `{ngày: {sec, words, known}}` cho biểu đồ.
- `comp`: `{stt, rate, barge, hide, mode}`.

### Chính sách giảng dạy (trong `brain.js → system()`)
- Người học nói nhiều hơn AI: tối đa 2 câu tiếng Trung/lượt, gần như luôn kết thúc bằng câu hỏi.
- i+1: ~90% từ đã biết, tối đa 1–2 từ mới mỗi lượt (dòng NEW → tự lưu vào ôn tập).
- Sửa lỗi: lỗi sai nghĩa → FIX ngay; lỗi nhỏ → nhắc lại câu đúng tự nhiên + LOG gom về báo cáo; tối đa 1 FIX/lượt; NATURAL cho câu đúng nhưng cứng.
- Độ khó tự điều chỉnh sau mỗi lượt (nhờ giúp, im lặng, độ dài câu) và sau mỗi báo cáo.

## 5. Kiểm tra sau khi sửa

1. Mở `#ai`, chạy đủ 6 chế độ (có khóa và không khóa). Trong khung xem trước của app Claude, micro bị chặn → app tự chuyển sang gõ phím; thử micro thật trên Chrome/Edge và iPhone (Whisper).
2. Kết thúc một buổi → báo cáo có 6 kỹ năng, lỗi, từ đã lưu; `#progress` cập nhật.
3. Buổi học 50 phút ở `#today` vẫn chạy đủ 6 phần.
4. Đổi `?v=` trong `app/index.html` mỗi lần phát hành.
