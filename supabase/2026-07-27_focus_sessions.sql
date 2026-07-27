-- 집중 타이머(뽀모도로) 세션 기록 테이블
-- Supabase 대시보드 > SQL Editor 에서 실행하세요.

create table focus_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  todo_id bigint references todos(id) on delete set null,
  content text not null,
  category text,
  date date not null,
  target_duration_sec integer not null,
  actual_duration_sec integer,
  summary_text text not null default '',
  rating smallint,
  tags text[] not null default '{}',
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index focus_sessions_user_date_idx on focus_sessions (user_id, date);

alter table focus_sessions enable row level security;

create policy "own rows only" on focus_sessions for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on focus_sessions to authenticated;
