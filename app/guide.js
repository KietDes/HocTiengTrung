// Hướng dẫn đầu mỗi bài: Bài này là gì · Học thế nào · Vì sao học kiểu này.
// Hiện mở sẵn; người học bấm "Đã hiểu" thì thu gọn cho trang đó (nhớ trong localStorage 'hanhocGuide').
(() => {
  const H = window.HanHoc; if (!H) return;
  const G = {
    home: ['Trang chủ: xem nhanh hôm nay cần học gì, từ nào hay quên, chuỗi ngày học liên tiếp.',
      ['Chọn cấp HSK ở góc trên (bắt đầu HSK 1).', 'Chọn thời gian học (10–60 phút) rồi bấm "Bắt đầu".', 'Không biết học gì: vào trang Giáo viên để nhận lộ trình từng bước.'],
      'Mỗi ngày một ít nhưng đều đặn nhớ lâu hơn học dồn. Chuỗi ngày giúp bạn giữ thói quen.'],
    coach: ['Giáo viên: tự lập lộ trình học theo thời gian bạn có, chia thành từng bước nhỏ.',
      ['Chọn số phút và mục tiêu, bấm tạo lộ trình.', 'Ở mỗi bước bấm "▶ Làm bước này": web tự mở đúng bài và bật đồng hồ.', 'Làm xong bấm "✓ Xong" để sang bước tiếp.'],
      'Không phải tự nghĩ hôm nay học gì: chỉ việc làm theo thứ tự nghe → nói → đọc → viết → ôn, đủ cả 4 kỹ năng.'],
    listen: ['Nghe: nghe từ và hội thoại ngắn theo tình huống thật (mua đồ, hỏi đường, công ty…).',
      ['Bấm 🔊 nghe trước, chưa nhìn nghĩa.', 'Đoán nghĩa trong đầu, rồi mới xem phần tiếng Việt.', 'Nghe lại 2–3 lần, lần sau giảm tốc độ nếu chưa rõ.'],
      'Tai quen âm trước thì miệng mới nói đúng. Đoán nghĩa trước khi xem giúp não tự xử lý tiếng Trung thay vì dịch.'],
    speak: ['Nói: đọc to từ và câu, máy nghe và chấm xem bạn phát âm có đúng không.',
      ['Bấm 🔊 nghe mẫu.', 'Bấm 🎙 rồi nói lại thật to, rõ (cần mở bằng Chrome/Edge và cho phép micro).', 'Sai thì nghe mẫu lại, chú ý thanh điệu rồi nói lần nữa.'],
      'Nói to thành tiếng giúp cơ miệng nhớ cách phát âm; máy chấm cho biết ngay chỗ sai để sửa sớm.'],
    read: ['Đọc: đọc chữ Hán, nhận mặt chữ và hiểu nghĩa câu.',
      ['Đọc chữ Hán trước, cố không nhìn pinyin.', 'Bí mới xem pinyin, rồi xem nghĩa.', 'Trả lời câu hỏi để kiểm tra hiểu bài.'],
      'Nhìn chữ mà hiểu ngay (không cần pinyin) là bước để đọc được tin nhắn, biển hiệu, tài liệu thật.'],
    write: ['Viết: nhìn nghĩa / nghe âm rồi gõ lại chữ Hán hoặc pinyin.',
      ['Đọc nghĩa tiếng Việt hoặc nghe âm.', 'Gõ câu trả lời (Hán tự hoặc pinyin, không cần dấu thanh).', 'Bấm kiểm tra; sai thì xem đáp án và gõ lại một lần.'],
      'Tự nhớ ra (không nhìn) là cách ghi nhớ mạnh nhất, mạnh hơn nhiều so với chỉ đọc lại.'],
    copy: ['Chép chữ: chép tay đoạn văn 30–200 chữ theo chủ đề, có pinyin và nghĩa bên dưới.',
      ['Chọn chủ đề và độ dài (bắt đầu 30 chữ).', 'Bấm "🔊 Đọc cả bài" nghe một lượt, bấm từng dòng để nghe riêng.', 'Lấy giấy bút chép từng câu, vừa chép vừa đọc thành tiếng. Có thể in ra.'],
      'Tay chép + miệng đọc + tai nghe cùng lúc giúp nhớ mặt chữ và thứ tự nét; học cả câu thì biết luôn cách dùng từ.'],
    games: ['Trò chơi: ôn từ nhanh bằng câu đố, có âm báo đúng/sai.',
      ['Chọn kiểu chơi.', 'Trả lời càng nhanh càng tốt.', 'Từ nào sai sẽ quay lại để ôn.'],
      'Ôn bằng trò chơi đỡ chán, lặp lại nhiều lần trong thời gian ngắn mà không mệt.'],
    vocab: ['Kho từ: toàn bộ từ HSK 1–5, tra nghĩa, nghe phát âm, lưu từ cần học.',
      ['Lọc theo cấp HSK hoặc gõ tìm (Hán tự, pinyin, tiếng Việt).', 'Bấm 🔊 nghe, bấm ♥ để lưu từ.', 'Từ đã lưu sẽ được đưa vào phần ôn tập.'],
      'Học có chọn lọc những từ bạn cần thật sự, thay vì học tràn lan.'],
    grammar: ['Ngữ pháp: các mẫu câu theo từng cấp HSK, có công thức, ví dụ và bài tập.',
      ['Đọc công thức và ý nghĩa.', 'Bấm 🔊 nghe 2 câu ví dụ, đọc theo.', 'Làm 2 câu điền chỗ trống; đúng cả hai là đã nắm mẫu này.'],
      'Biết mẫu câu thì ghép từ thành câu đúng được ngay, không phải học thuộc từng câu riêng lẻ.'],
    sounds: ['Thanh mẫu · vận mẫu: học cách phát âm từng âm đầu, vần và 4 thanh điệu.',
      ['Bấm từng âm để nghe chữ mẫu.', 'Nghe 4 thanh (妈 麻 马 骂) và bắt chước.', 'Làm bài đoán thanh điệu để kiểm tra tai.'],
      'Phát âm sai từ đầu thì rất khó sửa về sau. Nắm chắc âm và thanh là nền cho nghe và nói.'],
    ai: ['Nói chuyện với AI: hội thoại thật bằng tiếng Trung, AI hỏi – bạn trả lời, có pinyin, nghĩa và sửa lỗi.',
      ['Chọn nhân vật, chủ đề, tốc độ rồi bấm ▶ Bắt đầu.', 'Bấm 🎙 Nói và trả lời (hoặc gõ). Bí thì bấm 💡 Gợi ý.', 'Đọc dòng ✏️ sửa lỗi, nói lại câu đúng một lần.'],
      'Giao tiếp thật buộc bạn tự nghĩ câu trả lời ngay lập tức, đây là kỹ năng mà học từ vựng một mình không tạo ra được.'],
    review: ['Ôn tập 4 kỹ năng: một từ được ôn qua nghe, nói, đọc, viết.',
      ['Nghe từ, rồi nói lại.', 'Đọc nghĩa, rồi viết lại.', 'Tự chấm: nhớ / chưa nhớ; từ chưa nhớ sẽ quay lại sớm hơn.'],
      'Ôn đúng lúc sắp quên (lặp lại ngắt quãng) giúp từ vào trí nhớ dài hạn.'],
    feedback: ['Cải tiến & góp ý: ghi lại ý tưởng, lỗi hoặc điều muốn thêm vào web.',
      ['Viết ngắn gọn điều bạn thấy chưa ổn.', 'Bấm lưu.'],
      'Web học được làm cho riêng bạn, góp ý càng cụ thể thì lần sửa sau càng đúng ý.']
  };
  let st = {}; try { st = JSON.parse(localStorage.getItem('hanhocGuide') || '{}'); } catch (e) { }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function mount() {
    const v = document.querySelector('#view'), g = G[H.page]; if (!v || !g || v.querySelector('.lesson-guide')) return;
    const box = document.createElement('details'); box.className = 'lesson-guide'; box.open = !st[H.page];
    box.innerHTML = `<summary>📘 Bài này học gì & học thế nào?</summary><p><b>Bài này:</b> ${esc(g[0])}</p><p><b>Cách học:</b></p><ol>${g[1].map(x => `<li>${esc(x)}</li>`).join('')}</ol><p><b>Vì sao học kiểu này:</b> ${esc(g[2])}</p><button class="btn secondary" type="button">Đã hiểu, bắt đầu học</button>`;
    box.querySelector('button').onclick = () => { box.open = false; };
    box.ontoggle = () => { st[H.page] = !box.open; try { localStorage.setItem('hanhocGuide', JSON.stringify(st)); } catch (e) { } };
    v.prepend(box);
  }
  const prev = H.afterRender;
  H.afterRender = () => { prev && prev(); mount(); };
  // Trang Chép chữ / Ngữ pháp tải dữ liệu rồi vẽ lại #view → gắn lại hướng dẫn khi bị mất.
  const view = document.querySelector('#view');
  if (view) { mount(); const guideObs = new MutationObserver(() => { if (!view.querySelector('.lesson-guide')) mount(); }); guideObs.observe(view, { childList: true }); }
})();
