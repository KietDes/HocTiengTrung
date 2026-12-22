// AI Chinese Companion · Edge Function "companion-ai" (Deno).
// Giữ khóa AI ở máy chủ. Trình duyệt gọi như một API kiểu OpenAI:
//   GET  /functions/v1/companion-ai/models
//   POST /functions/v1/companion-ai/chat/completions      (hỗ trợ stream)
//   POST /functions/v1/companion-ai/audio/transcriptions  (Whisper, multipart)
// Bí mật cần đặt (Dashboard → Edge Functions → Secrets):
//   GROQ_API_KEY      bắt buộc
//   ALLOWED_EMAILS    tùy chọn, danh sách email được dùng, cách nhau dấu phẩy (để trống = mọi tài khoản đã đăng nhập)
//   DAILY_CALL_LIMIT  tùy chọn, mặc định 600 lượt/người/ngày
// SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY do Supabase tự cấp.
import { createClient } from 'npm:@supabase/supabase-js@2';

const UPSTREAM = 'https://api.groq.com/openai/v1';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const fail = (message: string, status: number) => json({ error: { message } }, status);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const key = Deno.env.get('GROQ_API_KEY');
  if (!key) return fail('Máy chủ chưa đặt GROQ_API_KEY', 500);

  // 1) Chỉ người đã đăng nhập (JWT thật, không phải anon key).
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const url = Deno.env.get('SUPABASE_URL')!;
  const auth = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!);
  const { data: u, error } = await auth.auth.getUser(jwt);
  if (error || !u?.user) return fail('Chưa đăng nhập', 401);
  const allowed = (Deno.env.get('ALLOWED_EMAILS') || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (allowed.length && !allowed.includes((u.user.email || '').toLowerCase())) return fail('Tài khoản không được phép dùng AI', 403);

  const path = new URL(req.url).pathname.replace(/^.*\/companion-ai/, '') || '/';
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  // 2) Danh sách model
  if (req.method === 'GET' && path === '/models') {
    const r = await fetch(UPSTREAM + '/models', { headers: { Authorization: `Bearer ${key}` } });
    return new Response(r.body, { status: r.status, headers: { ...cors, 'Content-Type': 'application/json' } });
  }

  // 3) Giới hạn lượt mỗi ngày
  const limit = Number(Deno.env.get('DAILY_CALL_LIMIT') || 600);
  const { data: calls } = await admin.rpc('bump_ai_usage', { uid: u.user.id, add_calls: 1, add_audio: 0 });
  if (typeof calls === 'number' && calls > limit) return fail(`Đã dùng hết ${limit} lượt AI hôm nay. Thử lại sau nửa đêm.`, 429);

  // 4) Chuyển tiếp
  if (req.method === 'POST' && path === '/chat/completions') {
    const body = await req.json();
    // Chặn tham số tốn kém
    body.max_tokens = Math.min(Number(body.max_tokens) || 600, 2000);
    delete body.n;
    const r = await fetch(UPSTREAM + '/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return new Response(r.body, { status: r.status, headers: { ...cors, 'Content-Type': r.headers.get('Content-Type') || 'application/json' } });
  }
  if (req.method === 'POST' && path === '/audio/transcriptions') {
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File) || file.size > 8 * 1024 * 1024) return fail('File âm thanh không hợp lệ (tối đa 8 MB)', 400);
    const r = await fetch(UPSTREAM + '/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: form });
    return new Response(r.body, { status: r.status, headers: { ...cors, 'Content-Type': 'application/json' } });
  }
  return fail('Không có đường dẫn ' + path, 404);
});
