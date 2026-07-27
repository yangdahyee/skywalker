-- 그로구 게임 타임어택 기록/랭킹 테이블
-- Supabase 대시보드 > SQL Editor 에서 실행하세요.

create table grogu_scores (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null,
  clear_time_ms integer not null,
  mistake_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index grogu_scores_time_idx on grogu_scores (clear_time_ms asc);

alter table grogu_scores enable row level security;

-- 리더보드는 비로그인 방문자도 볼 수 있어야 하므로 select는 공개
create policy "anyone can view scores" on grogu_scores for select using (true);
-- 기록 저장은 로그인한 본인 명의로만
create policy "insert own score" on grogu_scores for insert with check (auth.uid() = user_id);

-- 테이블 기본 권한 (SQL Editor로 직접 만든 테이블은 자동으로 안 붙는 경우가 있어 명시)
grant usage on schema public to anon, authenticated;
grant select on grogu_scores to anon, authenticated;
grant insert on grogu_scores to authenticated;
