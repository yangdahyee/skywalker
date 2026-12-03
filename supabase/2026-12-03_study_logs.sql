-- 스톱워치 공부 기록(Study Log) 스키마
-- Supabase 대시보드 > SQL Editor 에서 실행하세요.
--
-- 행 1개 = 스톱워치를 START~STOP 한 "연속 구간" 1개.
-- 하루 합계가 아니라 구간 단위로 저장해야 "몇 시에 공부했는지"(타임테이블)까지 복원할 수 있다.
-- study_date 는 달력 날짜가 아니라 "오전 5시 기준 공부일" — 새벽 2시 기록은 전날로 들어간다.
-- 05:00 을 걸친 구간은 클라이언트에서 두 행으로 쪼개서 보낸다.

create table study_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  -- 클라이언트가 만든 멱등성 키: 같은 구간이 네트워크 재시도로 두 번 전송돼도 한 행만 남는다
  client_id uuid not null unique,
  study_date date not null,
  category text,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  duration_sec integer not null check (duration_sec > 0),
  created_at timestamptz not null default now(),
  check (ended_at > started_at)
);
create index study_logs_user_date_idx on study_logs (user_id, study_date);

alter table study_logs enable row level security;

create policy "own rows only" on study_logs for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on study_logs to authenticated;

-- 날짜별 합계 뷰 — 연속 공부일(스트릭)/기간 비교처럼 "긴 기간의 하루 합계"만 필요한 곳에서 사용.
-- 구간 수천 개를 브라우저로 내려받아 더하지 않고, DB에서 날짜별로 미리 합산해 날짜당 1행만 보낸다.
-- security_invoker = true: 뷰를 조회하는 사람의 권한(RLS)으로 실행되어 본인 행만 집계된다.
create view study_daily_totals with (security_invoker = true) as
  select user_id, study_date, sum(duration_sec)::integer as total_sec
  from study_logs
  group by user_id, study_date;

grant select on study_daily_totals to authenticated;
