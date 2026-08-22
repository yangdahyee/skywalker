-- 방명록(로그인 없이 누구나 작성 가능) 테이블
-- Supabase 대시보드 > SQL Editor 에서 실행하세요.

create table guestbook (
  id bigint generated always as identity primary key,
  nickname text not null,
  message text not null,
  created_at timestamptz not null default now()
);
create index guestbook_created_at_idx on guestbook (created_at desc);

alter table guestbook enable row level security;

-- 누구나(비로그인 포함) 목록을 볼 수 있음
create policy "anyone can view guestbook" on guestbook for select using (true);

-- 누구나(비로그인 포함) 글을 남길 수 있음. 단, 최소한의 길이 제약으로 빈 글/과도한 도배 글은 DB 단에서도 방어
create policy "anyone can write guestbook" on guestbook for insert
  with check (
    char_length(nickname) between 1 and 20
    and char_length(message) between 1 and 500
  );

-- update/delete 정책은 만들지 않음 -> anon/authenticated 롤은 API로 수정·삭제 불가 (관리자만 대시보드에서 직접 정리)

grant usage on schema public to anon, authenticated;
grant select, insert on guestbook to anon, authenticated;
