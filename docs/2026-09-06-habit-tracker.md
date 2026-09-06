# 습관 트래커(Habit Tracker) 신설 (2026-09-06)

`/habittracker` — 날짜 칸에 인증 사진(독서/운동처럼 사용자가 직접 만드는 카테고리)을 올려서 달력으로 모아보는 개인 전용 페이지를 새로 만든 기록. 대시보드 카드/메뉴에는 노출하지 않고 URL로만 접근한다.

## 1. 배경 — 왜 만들었나

"매일 인증사진을 달력에 모아보고 싶다"는 요청에서 시작했다. 처음 이름은 "인증 코너"였고, 기획 단계에서는 카테고리를 독서/운동 2개로 고정하고 업로드도 오늘 날짜만 허용하는 좁은 범위로 잡았다. 실제 개발을 확정하는 대화에서 사용자가 세 가지를 더 요구했다: **로그인한 본인만 보고 쓸 수 있을 것**, **카테고리는 자유롭게 만들 수 있을 것**, **오늘이 아니어도 나중에 몰아서 올릴 수 있을 것**("너그럽게" 개발). 이 문서는 그 최종 범위를 기준으로 실제 구현된 내용을 정리한다.

## 2. 설계 방향을 정한 근거

- **로그인 필요, 본인 전용** — 방명록(`GuestbookPage`)은 로그인 없이 누구나 쓰는 공개 데이터라 비밀번호 해시 RPC 패턴을 쓰지만, 인증 사진은 "내가 찍은 사진"이라 공개될 이유가 없다. `TodoPage`/`FocusTimerPage`가 쓰는 `requiresAuth: true` 라우트 + `auth.uid() = user_id` RLS 패턴을 그대로 따랐다.
- **카테고리 자유 생성** — 처음엔 `category text check (category in ('reading','exercise'))` 제약으로 좁게 잡을 계획이었지만, `/todo` 페이지에 이미 "사용자별 자유 입력 카테고리" 테이블(`todo_categories`)이 있다는 걸 확인하고 그 패턴을 그대로 복제하는 쪽으로 바꿨다. 새 개념을 발명하지 않고 검증된 기존 패턴을 재사용한 것.
- **백필 허용** — 달력에서 클릭한 날짜를 그대로 서버에 넘기는 것으로 단순하게 처리했다. 별도의 날짜 선택 UI(달력 안에 또 날짜 피커) 없이, "날짜 칸을 누르면 그 날짜로 업로드"라는 하나의 동작으로 오늘 업로드와 백필 업로드를 통합했다. 다만 아직 오지 않은 미래 날짜는 "인증"이라는 개념상 성립하지 않으므로 그 칸만 클릭을 막았다.

## 3. DB — `habit_categories` / `habit_logs`

`supabase/2026-09-06_habit_tracker.sql`. 두 테이블 모두 `todos`/`todo_categories`와 동일하게 `auth.uid() = user_id` RLS를 건다.

```sql
create table habit_categories (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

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
```

`habit_categories`는 `todo_categories`를 그대로 복제했다. 카테고리를 삭제해도 이미 올라간 사진의 `habit_logs.category`는 문자열 스냅샷이라 그대로 남는다 — `todos.category`가 카테고리 삭제 후에도 남는 것과 같은 이유다. `habit_logs`는 행 하나가 사진 한 장이고, 하루에 여러 장/여러 카테고리를 허용하기 위해 행 개수 제약을 두지 않았다. `(user_id, date)` 인덱스가 월별 조회를 받쳐준다.

## 4. Storage — `habit-logs` 버킷 (private)

이 프로젝트에 이미지 스토리지를 쓰는 기능이 이전에 없어서 새로 설계했다. 같은 SQL 파일 안에 버킷 생성과 `storage.objects` 정책까지 함께 넣었다:

```sql
insert into storage.buckets (id, name, public) values ('habit-logs', 'habit-logs', false)
  on conflict (id) do nothing;

create policy "habit-logs own folder read" on storage.objects for select
  using (bucket_id = 'habit-logs' and (storage.foldername(name))[1] = auth.uid()::text);
-- insert/delete 정책도 동일 조건
```

업로드 경로를 `{user_id}/{date}/{timestamp}-{filename}`으로 강제하고, `storage.foldername(name)[1] = auth.uid()::text` 조건으로 경로의 첫 폴더가 본인 uid일 때만 읽기/쓰기/삭제를 허용했다. 버킷이 private이라 화면에 그릴 땐 `createSignedUrls`(복수형 — 경로 배열을 한 번에 넘겨서 요청 한 번으로 그 달 전체 사진의 서명 URL을 받아옴)를 썼다. 유효시간은 1시간, react-query `staleTime`은 그보다 짧은 40분으로 잡아서 화면에 오래 머물러도 만료된 URL을 계속 쓰는 상황을 피했다 (`src/api/habitTracker.ts`).

## 5. API / 훅 레이어

기존 `todos`/`guestbook` 피처와 동일한 계층 구조(`types` → `api` → `hooks/queries`, `hooks/mutations`)로 맞췄다.

- `src/types/habitTracker.ts` — `HabitCategory`, `HabitLog`(+ 프론트에서만 붙이는 `signedUrl`)
- `src/api/habitTracker.ts`
  - 업로드 시 **DB insert가 실패하면 방금 스토리지에 올린 파일을 `remove`로 되돌린다** — 안 그러면 DB엔 기록이 없는데 스토리지에만 파일이 남는 고아 상태가 생긴다.
  - 삭제 시엔 반대로 **DB 행을 먼저 지우고 스토리지를 나중에 지운다** — 순서를 바꾸면 스토리지 삭제만 성공했을 때 화면엔 이미지가 깨진 카드가 남을 수 있어서다.
- `src/hooks/queries/use-fetch-habit-logs.ts`, `use-fetch-habit-categories.ts`
- `src/hooks/mutations/use-habit-logs-mutation.ts`, `use-habit-categories-mutation.ts` — `sonner` 토스트 피드백 포함, 성공 시 해당 월/사용자 쿼리 캐시를 무효화

## 6. 달력 그리드 — 새 유틸 `getMonthGridDays`

캘린더 라이브러리를 새로 추가하지 않고 직접 구현했다(프로젝트에 선례가 없고, `/todo`·`/focus`도 날짜 UI를 커스텀으로 만들어왔다). `src/utils/date.ts`에 `getMonthGridDays(year, month)`를 추가해서, 해당 월 1일이 속한 주의 일요일부터 말일이 속한 주의 토요일까지 채운 날짜 배열(앞뒤 달 날짜 포함)을 반환하도록 했다 — 다른 캘린더 UI가 앞으로 생기면 그대로 재사용할 수 있다.

날짜 칸은 그날의 첫 번째 사진을 `<img>`로 깔고 위에 `bg-gradient-to-t from-black/55` 오버레이를 얹어 날짜 숫자/배지 가독성을 확보했다. 사진이 여러 장이면 우측 상단에 `+N` 배지, 하단에 카테고리별 색상 점(`getCategoryColor` — `/todo`가 쓰던 색상 팔레트 유틸을 그대로 재사용)을 표시한다. 미래 날짜는 `disabled` 처리로 클릭 자체를 막는다.

## 7. 화면 구성 — 데이터패드 톤 재사용

`GuestbookPage`/`TodoPage`와 동일한 비주얼(네이비 `#1A3A4B` + 연블루 `#B2D0E5`, 모노스페이스 폰트, 점선 구분선, `shadow-[Npx_Npx_0px_...]` 하드섀도우 카드, `holonet-scrollbar`)을 그대로 가져왔다. 페이지 자체 헤더에 햄버거 버튼 + `MenuModal`을 내장(Guestbook과 동일 패턴)했고, 삭제/경고 확인창은 공용 `useAlertDialog`/`AlertDialog`를 재사용했다.

- 날짜 칸 클릭 → 그날 사진 목록(개별 삭제 가능) + 업로드 폼(카테고리 칩 선택 + 파일 미리보기 + 메모)이 함께 있는 모달
- 등록된 카테고리가 하나도 없으면 업로드 폼 대신 "카테고리 관리" 모달로 유도하는 안내 문구
- 헤더 옆 "카테고리 관리" 버튼 → 목록 조회/삭제 + 이름+색상(팔레트 8종) 새로 추가

## 8. 라우팅

`routes.tsx`에 `/habittracker`를 추가하고 `handle: { requiresAuth: true }`만 줬다 — `isMenu`를 생략하면 `MainPage`가 `handle.isMenu`로 대시보드 카드를 필터링할 때 자동으로 빠진다. `App.tsx`의 전역 `DesktopMenu` 숨김 목록에도 `/habittracker`를 추가해서, 페이지 자체 헤더 메뉴 버튼과 전역 메뉴가 중복 노출되지 않게 했다.

## 9. 남은 할 일 (사용자 몫)

- `supabase/2026-09-06_habit_tracker.sql`을 Supabase 대시보드 SQL Editor에서 실행해야 실제로 동작한다(테이블 2개 + storage 버킷 + 정책 생성 — 코드만으로는 만들어지지 않음).
- 실행 후 `/habittracker`로 로그인 접속 → 카테고리 생성 → 업로드까지 한 번 직접 확인 필요.

## 10. 검증

- `tsc -b`, `npm run build` 통과 (기존에도 있던 500kB 청크 크기 경고는 이 기능과 무관한 사전 이슈)
- Supabase 마이그레이션은 대시보드에서 아직 미실행 — 실제 업로드/조회 동작은 실행 후 확인 필요
