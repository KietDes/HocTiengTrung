-- AI Chinese Companion · Supabase schema
-- Chạy toàn bộ file này trong Supabase Dashboard → SQL Editor → New query → Run.
-- Mọi bảng bật Row Level Security: mỗi người chỉ đọc/ghi dữ liệu của chính mình.

-- Toàn bộ tiến độ của người học (bản JSON giống localStorage 'tlt2', không chứa khóa AI).
create table if not exists public.learner_state (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

-- Mỗi buổi hội thoại với cô giáo AI: điểm, báo cáo, bản ghi.
create table if not exists public.companion_sessions (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  mode       text not null,
  topic      text,
  minutes    int,
  scores     jsonb,
  report     jsonb,
  transcript jsonb
);
create index if not exists companion_sessions_user_time on public.companion_sessions (user_id, created_at desc);

-- Đếm lượt gọi AI mỗi ngày (Edge Function dùng để giới hạn, tránh lạm dụng khóa).
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day     date not null default current_date,
  calls   int  not null default 0,
  audio_s int  not null default 0,
  primary key (user_id, day)
);

alter table public.learner_state      enable row level security;
alter table public.companion_sessions enable row level security;
alter table public.ai_usage           enable row level security;

drop policy if exists "own state" on public.learner_state;
create policy "own state" on public.learner_state
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own sessions" on public.companion_sessions;
create policy "own sessions" on public.companion_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "read own usage" on public.ai_usage;
create policy "read own usage" on public.ai_usage
  for select using (auth.uid() = user_id);
-- ai_usage chỉ được ghi bởi Edge Function (service role), người dùng chỉ đọc.

-- Hàm tăng bộ đếm (gọi từ Edge Function bằng service role).
create or replace function public.bump_ai_usage(uid uuid, add_calls int, add_audio int)
returns int language sql security definer set search_path = public as $$
  insert into ai_usage (user_id, day, calls, audio_s) values (uid, current_date, add_calls, add_audio)
  on conflict (user_id, day) do update set calls = ai_usage.calls + add_calls, audio_s = ai_usage.audio_s + add_audio
  returning calls;
$$;
revoke all on function public.bump_ai_usage(uuid, int, int) from public, anon, authenticated;

-- Mỗi buổi học 50 phút một dòng (để thống kê lâu dài; bản đầy đủ vẫn nằm trong learner_state).
create table if not exists public.lesson_reports (
  user_id    uuid not null references auth.users(id) on delete cascade,
  id         text not null,
  created_at timestamptz not null default now(),
  day_key    date not null,
  level      int,
  day        int,
  route      text,
  minutes    int,
  overall    int,
  passed     boolean,
  parts      jsonb,
  report     jsonb,
  primary key (user_id, id)
);
create index if not exists lesson_reports_user_day on public.lesson_reports (user_id, day_key desc);
alter table public.lesson_reports enable row level security;
drop policy if exists "own lessons" on public.lesson_reports;
create policy "own lessons" on public.lesson_reports
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
