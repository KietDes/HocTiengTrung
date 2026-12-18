# Nguồn và giấy phép dữ liệu

Bộ từ đã xử lý (`vocab.json`) gồm **3.596 mục HSK 1–5** (HSK 1: 300; HSK 2: 199; HSK 3: 500; HSK 4: 999; HSK 5: 1.598 sau khi gộp mục trùng cùng chữ/cách đọc/cấp). Chữ đa âm là các mục riêng.

## Danh sách HSK 3.0

- Nguồn: [hsk3-vocabulary của Yujay](https://github.com/itsyujay/hsk3-vocabulary), dữ liệu bản 2026.11.7; [trang nguồn và giấy phép](https://hanzidrill.com/open-data).
- Dữ liệu: CC BY 4.0; phần danh sách từ/cấp độ/pinyin dựa trên đề cương HSK 2025 của Center for Language Education and Cooperation.
- Ghi công: “HSK 3.0 word data: hsk3-vocabulary by Yujay (hanzidrill.com/open-data), CC BY 4.0.”

## Nghĩa tiếng Việt

- Nguồn: [CVDICT của Phong Phan](https://github.com/ph0ngp/CVDICT), bản 1.0.1, dựa trên CC-CEDICT.
- CVDICT phát hành theo CC BY-SA 4.0. Tác giả nói phần lớn dịch thuật ban đầu có hỗ trợ mô hình ngôn ngữ, đã rà soát nhưng có thể còn lỗi; vì vậy nghĩa được ghi là tham khảo, cần xét ngữ cảnh.
- Ghi công: “Vietnamese glosses adapted from CVDICT by Phong Phan, based on CC-CEDICT; CC BY-SA 4.0.” Xem [README CVDICT](https://github.com/ph0ngp/CVDICT) và [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## CC-CEDICT (dùng để căn nghĩa)

- Nguồn: [CC-CEDICT, MDBG](https://www.mdbg.net/chinese/dictionary?page=cc-cedict), CC BY-SA 4.0. Chỉ dùng nghĩa tiếng Anh để xác định nghĩa nào của CVDICT khớp với nghĩa HSK; không phân phối lại tệp gốc.

## Phần viết tay

`meaning-overrides.json` (nghĩa kiểm tra tay), `example-vi.json` (500 câu ví dụ HSK 1–2 dịch tay), `grammar.json` (mẫu ngữ pháp) do dự án viết, phát hành cùng giấy phép CC BY-SA 4.0 của bộ dữ liệu.

Viết chữ dùng [Hanzi Writer](https://github.com/chanind/hanzi-writer) (MIT) và dữ liệu nét chữ hanzi-writer-data (Arphic Public License), tải từ jsDelivr khi dùng.

## Phần dữ liệu phát sinh

`vocab.json` và `hsk1-5-google-sheet-import.csv` ghép từ HSK 3.0 với nghĩa CVDICT, thêm nhóm chủ đề tiếng Việt, bỏ các dòng lặp chính xác cùng từ/cách đọc/cấp. Do chứa phần nghĩa chuyển thể từ CVDICT, bộ dữ liệu ghép được phân phối theo **CC BY-SA 4.0**; khi chỉnh sửa/phân phối lại hãy giữ thông báo này và ghi công cả hai nguồn. Từ chủ đề riêng còn thiếu trong HSK được đánh dấu trong cột ghi chú.

Không đóng gói âm thanh. Web dùng giọng đọc của trình duyệt hoặc giọng Google online. HSK là nhãn phân loại, dự án không liên kết với đơn vị tổ chức kỳ thi.
