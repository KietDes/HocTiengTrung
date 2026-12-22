# Hướng dẫn kiến trúc

Web tĩnh (GitHub Pages), không có máy chủ. Tiến độ lưu trong `localStorage` khóa `tlt2`.

## Tệp

| Tệp | Vai trò |
|---|---|
| `app/index.html` | Khung trang, thanh điều hướng 7 mục. Đổi `?v=` mỗi lần phát hành để xóa cache. |
| `app/core.js` | `window.App`: lưu trữ, nạp dữ liệu, lộ trình ngày (`plan`), ôn ngắt quãng (`grade`, `due`), giọng đọc (`speak`), nhận giọng nói (`listen`, `compare`), trắc nghiệm (`mcq`), tách câu (`segment`), định tuyến. |
| `app/session.js` | Buổi học 50 phút (6 phần, đồng hồ, tạm dừng, học tiếp), bảng đánh giá của giáo viên, trang Hôm nay, 13 bài phát âm (`App.PY`), viết chữ (`App.practiceChar`). |
| `app/pages.js` | Từ vựng, Chép chữ, Ngữ pháp, Phát âm, Trò chơi, Cài đặt. |
| `app/talk.js` | Luyện nói tự do: AI (Groq/OpenRouter/Gemini/Claude/OpenAI, gọi thẳng từ trình duyệt bằng khóa của người dùng) hoặc bộ câu hỏi có sẵn. |
| `app/companion/*` | AI Chinese Companion: `brain.js` (System Prompt, bộ nhớ, báo cáo), `voice.js` (Whisper, chấm phát âm), `companion.js` (trang #ai, 6 chế độ), `progress.js` (#progress, kiểm tra đầu vào, đo thời gian), `cloud.js` (Supabase). Chi tiết: `docs/SETUP-COMPANION.md`. |
| `supabase/` | Schema SQL + Edge Function `companion-ai` (tùy chọn). |
| `app/style.css` | Toàn bộ giao diện; màu TKUP ở `:root`. Dưới 760px chuyển sang thanh điều hướng dưới. |
| `scripts/build_vocabulary.py` | Dựng `data/vocab.json` + CSV từ nguồn mở. |

## Dữ liệu từ (`data/vocab.json`)

`{id, h: Hán, p: pinyin, m: nghĩa chính, mx: nghĩa khác, en, pos: từ loại, lv: cấp, t: chủ đề, cl: lượng từ, tone, e: câu ví dụ, ep, ev: dịch Việt, ee: dịch Anh}`

Cách chọn nghĩa: danh sách HSK cho biết nghĩa tiếng Anh được dạy ở cấp đó. Bộ dựng tìm các nghĩa CC-CEDICT khớp với nghĩa đó rồi lấy nghĩa tiếng Việt cùng vị trí trong CVDICT (CVDICT dịch CC-CEDICT theo đúng thứ tự). Nghĩa trong `meaning-overrides.json` luôn thắng, khóa:
- `"Hán"`: chỉ áp cho lần xuất hiện đầu tiên (cấp thấp nhất);
- `"Hán|pinyin"`: chữ đa âm;
- `"Hán#cấp"`: cùng chữ nhưng cấp sau học nghĩa khác.

Dịch câu ví dụ: `data/example-vi.json`, khóa là câu tiếng Trung.

## Lộ trình

`App.plan(level)` chia từ của cấp thành các ngày (`PER_DAY`), xếp theo chủ đề từ gần gũi đến trừu tượng; HSK 1 bắt đầu bằng 40 từ chào hỏi/đại từ/số. `S.days[level]` là ngày hiện tại; chỉ tăng khi buổi học đạt từ 60 điểm.

## Quy tắc bảo trì

1. Không commit khóa API hay dữ liệu cá nhân.
2. Nội dung do người viết (dịch, ngữ pháp, câu hỏi nói) phải kiểm tra pinyin, thanh biến điệu 一/不 và nghĩa trước khi thêm.
3. Mỗi lần sửa, chạy thử trong trình duyệt: một buổi học đủ 6 phần, các trang, chế độ tối, màn hình điện thoại.
4. Cập nhật `BRAIN.md` sau mỗi phiên.
