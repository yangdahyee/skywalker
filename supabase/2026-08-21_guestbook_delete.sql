-- 방명록 "비밀번호로 본인 글 삭제" 기능 추가
-- Supabase 대시보드 > SQL Editor 에서, 2026-08-21_guestbook.sql 다음에 실행하세요.

create extension if not exists pgcrypto;

-- 비밀번호(해시)는 guestbook과 완전히 분리된 테이블에 보관.
-- RLS는 켜두고 정책을 하나도 만들지 않아서, anon/authenticated는 이 테이블에 직접 접근 자체가 불가능함.
-- (오직 아래 security definer 함수들만 우회해서 다룰 수 있음)
create table guestbook_secrets (
  entry_id bigint primary key references guestbook (id) on delete cascade,
  password_hash text not null
);
alter table guestbook_secrets enable row level security;

-- 기존에는 클라이언트가 guestbook에 직접 insert 했지만,
-- 이제부터는 비밀번호 해싱을 서버에서 강제하기 위해 아래 함수를 통해서만 글을 쓰도록 막음.
revoke insert on guestbook from anon, authenticated;
drop policy if exists "anyone can write guestbook" on guestbook;

-- [RPC] 글쓰기: 닉네임/메시지/비밀번호(4자리 숫자)를 받아 검증 후 해싱해서 저장
create or replace function create_guestbook_entry(p_nickname text, p_message text, p_password text)
returns guestbook
language plpgsql
security definer
-- pgcrypto(crypt/gen_salt)는 Supabase 기본 설정상 public이 아니라 extensions 스키마에 설치되므로 반드시 함께 넣어야 함
set search_path = public, extensions
as $$
declare
  v_row guestbook;
begin
  if char_length(p_nickname) not between 1 and 20 then
    raise exception 'invalid nickname length';
  end if;
  if char_length(p_message) not between 1 and 500 then
    raise exception 'invalid message length';
  end if;
  if p_password !~ '^[0-9]{4}$' then
    raise exception 'password must be 4 digits';
  end if;

  insert into guestbook (nickname, message) values (p_nickname, p_message) returning * into v_row;
  insert into guestbook_secrets (entry_id, password_hash) values (v_row.id, crypt(p_password, gen_salt('bf')));

  return v_row;
end;
$$;

-- [RPC] 삭제: id + 비밀번호가 맞을 때만 해당 글 삭제. 맞으면 true, 틀리거나 없으면 false 반환.
create or replace function delete_guestbook_entry(p_id bigint, p_password text)
returns boolean
language plpgsql
security definer
-- pgcrypto(crypt/gen_salt)는 Supabase 기본 설정상 public이 아니라 extensions 스키마에 설치되므로 반드시 함께 넣어야 함
set search_path = public, extensions
as $$
declare
  v_matched boolean;
begin
  select (password_hash = crypt(p_password, password_hash)) into v_matched
  from guestbook_secrets
  where entry_id = p_id;

  if v_matched is not true then
    return false;
  end if;

  delete from guestbook where id = p_id;
  return true;
end;
$$;

grant execute on function create_guestbook_entry(text, text, text) to anon, authenticated;
grant execute on function delete_guestbook_entry(bigint, text) to anon, authenticated;
