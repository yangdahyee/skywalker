-- 데일리 투두 + 회고 기능 스키마
-- Supabase 대시보드 > SQL Editor 에서 실행하세요.

-- 카테고리 (사용자별 자유 입력 목록, 추가/삭제 가능)
create table todo_categories (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- 투두
create table todos (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  content text not null,
  category text,
  is_completed boolean not null default false,
  created_at timestamptz not null default now()
);
create index todos_user_date_idx on todos (user_id, date);

-- 하루 회고 (날짜당 1건)
create table retrospectives (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  good_point text not null default '',
  bad_point text not null default '',
  tomorrow_plan text not null default '',
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

-- RLS: 본인 행만 select/insert/update/delete 가능
alter table todo_categories enable row level security;
alter table todos enable row level security;
alter table retrospectives enable row level security;

create policy "own rows only" on todo_categories for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows only" on todos for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows only" on retrospectives for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 로그인한 사용자(authenticated)가 테이블 자체에 접근할 수 있도록 기본 권한 부여
-- (이게 없으면 RLS 정책이 맞아도 PostgREST가 403 permission denied를 반환함)
grant usage on schema public to authenticated;
grant select, insert, update, delete on todo_categories, todos, retrospectives to authenticated;
