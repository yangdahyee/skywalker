-- 습관 트래커(Habit Tracker) 스키마 — 날짜별 인증 사진(독서/운동 등 자유 카테고리)을 달력에 모아보는 개인 전용 기능
-- Supabase 대시보드 > SQL Editor 에서 실행하세요.

-- 카테고리 (사용자별 자유 입력 목록, todo_categories와 동일한 패턴)
create table habit_categories (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- 인증 기록 (사진 1장 = 행 1개, 하루에 여러 장/여러 카테고리 허용)
create table habit_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  category text not null,
  image_path text not null,
  memo text,
  created_at timestamptz not null default now()
);
create index habit_logs_user_date_idx on habit_logs (user_id, date);

-- RLS: 본인 행만 select/insert/update/delete 가능
alter table habit_categories enable row level security;
alter table habit_logs enable row level security;

create policy "own rows only" on habit_categories for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows only" on habit_logs for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on habit_categories, habit_logs to authenticated;

-- Storage 버킷: 인증 사진 원본 저장 (private — 본인만 열람 가능, signed url로만 접근)
insert into storage.buckets (id, name, public)
values ('habit-logs', 'habit-logs', false)
on conflict (id) do nothing;

-- 업로드 경로 규칙: {user_id}/{date}/{filename} 이므로, 경로의 첫 폴더가 본인 uid일 때만 허용
create policy "habit-logs own folder read" on storage.objects for select
  using (bucket_id = 'habit-logs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "habit-logs own folder insert" on storage.objects for insert
  with check (bucket_id = 'habit-logs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "habit-logs own folder delete" on storage.objects for delete
  using (bucket_id = 'habit-logs' and (storage.foldername(name))[1] = auth.uid()::text);
