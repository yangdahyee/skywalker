# 데일리 투두 + 회고 기능 개발 노트 (2026-07-27)

`/todo` 페이지(날짜별 투두리스트 + 하루 회고)를 Supabase 기반으로 만들면서 정리한 내용. 나중에 비슷한 기능(로그인 사용자 전용 CRUD 페이지)을 만들 때 참고용.

## 1. 무엇을 만들었나

- 좌우 탭(◀ ▶)으로 날짜를 하루씩 이동하며, 그 날짜의 투두(내용/카테고리/완료여부)를 관리
- 카테고리는 사용자가 자유롭게 추가/삭제 (팝업 모달에서 관리)
- 페이지 최하단에 "오늘 하루의 회고"(잘한 점 / 아쉬운 점 / 내일 할 일) 작성 — 날짜당 1건
- 로그인한 본인의 데이터만 조회/수정 가능

## 2. 파일 구조 (기존 `boards` 기능 패턴을 그대로 따름)

```
src/types/todos.ts                        타입 정의
src/api/todos.ts                          supabase 호출 함수 (get/create/toggle/delete...)
src/hooks/queries/use-fetch-*.ts          TanStack Query 조회 훅
src/hooks/mutations/use-*-mutation.ts     TanStack Query 변경 훅
src/utils/date.ts                         날짜 포맷/이동 유틸 (라이브러리 없이 직접 구현)
src/utils/categoryColor.ts                카테고리 이름 해시 → 고정 색상 팔레트
src/pages/TodoPage.tsx                    페이지 컴포넌트
supabase/todo_schema.sql                  DB 스키마 + RLS + GRANT (대시보드 SQL Editor에서 수동 실행)
```

이 프로젝트는 Next.js가 아니라 **Vite + React Router(CSR)** 구조라 서버 컴포넌트가 없고, 모든 supabase 호출이 브라우저에서 anon key로 직접 나간다. 그래서 "내 데이터만 보이게" 하려면 프론트 필터링이 아니라 **DB의 RLS(Row Level Security)** 가 진짜 보안 경계다.

## 3. Supabase 권한 모델: GRANT vs RLS (트러블슈팅 기록)

테이블 생성 + RLS 정책까지 다 해놨는데도 모든 요청이 `403 Forbidden`으로 막힌 적이 있었다. 원인과 함께 정리하면:

Postgres/PostgREST의 접근 제어는 두 층으로 나뉜다.

| 층 | 질문 | 실패 시 동작 |
|---|---|---|
| **GRANT** (테이블 단위 권한) | 이 롤(`anon`/`authenticated`)이 이 테이블을 애초에 만질 수 있는가 | 모든 요청이 `403 permission denied` — RLS까지 가지도 않음 |
| **RLS 정책** (행 단위 필터) | 만질 수 있다면, 어느 행까지 만질 수 있는가 | SELECT는 조용히 빈 배열(200), INSERT/UPDATE는 `with check` 위반 시 `403 new row violates row-level security policy` |

**진단 포인트**: SELECT(조회)에서까지 403이 뜬다면 RLS 문제가 아니라 GRANT 문제일 가능성이 높다. RLS가 막을 땐 보통 에러 없이 빈 배열만 돌아오기 때문.

Supabase 대시보드 Table Editor로 테이블을 만들면 `anon`/`authenticated`에 대한 기본 권한이 자동으로 따라오는데, SQL Editor에서 `create table`을 직접 실행했을 땐 이 GRANT가 누락되는 경우가 있었다. 해결책:

```sql
grant usage on schema public to authenticated;
grant select, insert, update, delete on todo_categories, todos, retrospectives to authenticated;
```

`anon`에는 아무 권한도 주지 않았다 — 로그인 안 한 요청은 여전히 GRANT 단계에서 완전히 막힌다. RLS 정책(`using/with check: auth.uid() = user_id`)은 그대로 유지되므로, 로그인한 사용자 A가 사용자 B의 행을 조회/수정하려 해도 여전히 걸러진다. 즉 **GRANT는 "문을 여는 것", RLS는 "문을 열고 들어가도 자기 방만 보이게 하는 것"** — 이 기능(로그인 전용 CRUD)엔 둘 다 필요하다.

## 4. React Query 훅 설계

- queryKey에 **userId + 날짜**를 함께 넣어서 (`["todos", userId, dateKey]`) 사용자/날짜별로 캐시가 자동으로 분리되게 했다. 날짜 탭을 이동하면 키가 바뀌면서 자동으로 새로 fetch되고, 이전 날짜 데이터는 캐시에 남아있어서 다시 돌아가면 즉시 보여줄 수 있다.
- 모든 훅에 `enabled: !!userId`를 걸어서, 로그인 세션이 아직 로딩 중이거나 없을 때는 쿼리가 아예 나가지 않게 했다 (불필요한 401/403 방지).
- mutation은 성공 시 해당 queryKey만 `invalidateQueries`로 무효화 — 전체 리스트를 다시 그리지 않고 필요한 캐시만 갱신.

## 5. UI 디테일

- **카테고리 색상**: 사용자가 자유 입력하는 텍스트 카테고리라 색상을 미리 정해둘 수 없다. 이름 문자열을 간단한 해시(`hash = hash*31 + charCode`)로 숫자화해서 고정 팔레트(6색) 중 하나에 매핑 → 같은 이름은 항상 같은 색이 나오면서 별도 색상 저장 컬럼이 필요 없다 (`src/utils/categoryColor.ts`).
- **카테고리 관리 모달**: 처음엔 카테고리 목록/추가/삭제를 페이지에 항상 펼쳐놨더니 화면이 세로로 너무 길어졌다. → 관리 UI를 팝업 모달로 분리하고, 페이지 본문은 "카테고리 (N)" 버튼 하나로 축소. 투두 추가 폼의 카테고리 선택(select)은 그대로 인라인 유지 — "관리"와 "선택"의 빈도가 다르기 때문에 분리했다.
- **레이아웃**: 섹션을 세로로 쌓지 않고 `grid lg:grid-cols-5`로 좌(투두, 3/5)·우(회고, 2/5) 2단 배치. 넓은 화면에서 스크롤을 줄이는 효과.
- **날짜 유틸은 라이브러리 없이 직접 구현** (`date-fns` 등 미설치 프로젝트라 `toDateKey`/`addDays`/`formatDisplayDate` 3개 함수로 충분했음).

## 6. 참고: 회고 upsert

회고는 "날짜당 1건"이라 `retrospectives` 테이블에 `unique(user_id, date)` 제약을 걸고, 저장은 `insert`가 아니라 `upsert(..., { onConflict: "user_id,date" })`로 처리했다. 같은 날 여러 번 저장해도 새 행이 늘어나지 않고 기존 행이 갱신된다.
