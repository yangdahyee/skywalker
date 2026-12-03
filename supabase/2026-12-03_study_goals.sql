-- 하루 목표 공부시간(Study Goal) 스키마
-- Supabase 대시보드 > SQL Editor 에서 실행하세요. (2026-12-03_study_logs.sql 다음에 실행)
--
-- 목표를 "현재 값 하나"로 덮어쓰지 않고 (적용 시작일, 목표) 이력으로 쌓는다.
-- 어떤 공부일의 목표 = effective_from <= 그날 인 행 중 가장 최근 것.
-- → 목표를 바꿔도 과거 날짜의 달성/미달성 판정이 소급해서 바뀌지 않는다.
-- 같은 날 여러 번 바꾸면 그날 행 하나만 갱신(upsert)된다. daily_goal_sec = 0 은 "목표 없음".

create table study_goals (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  effective_from date not null,
  daily_goal_sec integer not null check (daily_goal_sec >= 0 and daily_goal_sec <= 86400),
  created_at timestamptz not null default now(),
  unique (user_id, effective_from)
);

alter table study_goals enable row level security;

create policy "own rows only" on study_goals for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on study_goals to authenticated;
