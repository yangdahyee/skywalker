# 스톱워치 공부 기록 + 공부 통계(/stats) 신설 (2026-12-03)

스톱워치를 "오전 5시 기준 오늘 누적 공부시간" 계기판으로 바꾸고, 측정한 구간을 Supabase에 저장해 스터디 플래너처럼 일간/주간/월간으로 모아보는 `/stats` 페이지를 만든 기록. 같은 날 후속 작업으로 하루 목표, 스톱워치 깜빡 방지, 기록 수정/추가까지 붙였다. 커밋은 두 개로 나눴다(`81976bb` 기록 저장·통계, `36680ad` 목표·깜빡 방지·수정). 이후 공부 기능을 메인의 **공부 모드**로 분리하면서 이 스톱워치는 `/study-stopwatch`로 옮기고, `/stopwatch`는 원래의 단순 스톱워치로 되돌렸다(10장).

## 1. 배경 — 왜 만들었나

"스터디 플래너처럼 통계를 볼 수 있는 페이지"와 "스톱워치도 오전 5시를 그날의 시작으로" 두 가지 요청에서 시작했다. 그런데 기존 스톱워치는 `localStorage`에 경과 시간 숫자 하나만 들고 있는 순수 로컬 타이머라서, DB에 남는 기록이 전혀 없었다. 통계 화면보다 **기록을 남기는 구조**를 먼저 만들어야 했다.

## 2. 설계 방향을 정한 근거

### 2-1. "공부일(Study Day)"이라는 개념 하나로 통일

새벽 2시에 공부한 시간은 달력상 다음 날이지만 사람 기준으로는 "어젯밤 공부"다. `src/utils/date.ts`에 기준 시각 상수 `DAY_START_HOUR = 5`와 함수 몇 개만 두고, 스톱워치·DB 저장·통계가 전부 이 함수만 거치게 했다.

- `toStudyDateKey(시각)` — 05시 이전이면 전날 날짜
- `getStudyDayStartMs(날짜)` — 그 공부일이 실제로 시작되는 시각(그날 05:00)
- `splitByStudyDay(start, end)` — 구간을 05:00 경계마다 잘라 공부일별 조각으로 나눔

기준 시각이 한 곳에만 있으니 나중에 4시로 바꾸고 싶어도 상수 하나만 고치면 된다.

### 2-2. 저장 단위는 "하루 합계"가 아니라 "연속 구간"

하루 합계만 저장하면 **몇 시에** 공부했는지가 사라지고, 그러면 스터디 플래너의 핵심인 타임테이블을 그릴 수 없다. 그래서 START~STOP 한 번을 `started_at`/`ended_at`을 가진 행 하나로 저장했다. 일간 합계·주간 막대·과목 비율·최장 집중은 전부 이 원본에서 계산할 수 있다. 05:00을 걸친 구간은 클라이언트에서 두 행으로 쪼개 보낸다.

### 2-3. 저장은 아웃박스(Outbox) 패턴

STOP을 누르는 순간 바로 서버로 보내면 네트워크 오류, 로그아웃 상태, 탭 닫힘에서 기록이 사라진다. 그래서 끝난 구간을 먼저 스토어의 로컬 대기열(`pendingSegments`, persist됨)에 쌓고, 동기화 훅이 로그인을 확인한 뒤 업로드하고, **성공한 것만** 대기열에서 지운다. 각 구간에 클라이언트가 만든 `client_id`(UUID)를 붙이고 DB에서 unique로 막아서, 저장은 됐는데 응답을 못 받아 다시 보내도 중복 행이 생기지 않게 했다(멱등성 키).

### 2-4. 수동 RESET 버튼 제거

하루 누적이 05:00에 자동으로 넘어가는 구조에서 수동 RESET이 있으면 "화면 숫자 ≠ 저장된 기록"이 되는 경로가 생긴다. RESET 자리는 통계 페이지로 가는 STATS 버튼으로 바꿨다.

## 3. DB

### `study_logs` / `study_daily_totals` — `supabase/2026-12-03_study_logs.sql`

```sql
create table study_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid not null unique,          -- 멱등성 키
  study_date date not null,                -- 05시 기준 공부일
  category text,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  duration_sec integer not null check (duration_sec > 0),
  created_at timestamptz not null default now(),
  check (ended_at > started_at)
);

create view study_daily_totals with (security_invoker = true) as
  select user_id, study_date, sum(duration_sec)::integer as total_sec
  from study_logs group by user_id, study_date;
```

RLS는 다른 개인 기능과 같은 `auth.uid() = user_id`. 뷰는 연속 공부일(스트릭)과 지난 기간 대비 비교처럼 **긴 기간의 날짜별 합계만** 필요한 곳에서 쓴다. 구간 수천 개를 브라우저로 내려받아 더하지 않고 DB에서 날짜당 1행으로 집계해 보낸다. `security_invoker = true`라서 뷰도 조회한 사람의 RLS로 실행되어 본인 행만 집계된다.

### `study_goals` — `supabase/2026-12-03_study_goals.sql`

```sql
create table study_goals (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  effective_from date not null,
  daily_goal_sec integer not null check (daily_goal_sec >= 0 and daily_goal_sec <= 86400),
  created_at timestamptz not null default now(),
  unique (user_id, effective_from)
);
```

목표를 "현재 값 하나"로 덮어쓰면, 다음 달에 목표를 6시간 → 4시간으로 낮췄을 때 지난달 기록까지 4시간 기준으로 다시 채점되어 달성 기록이 소급해서 바뀐다. 그래서 `(적용 시작일, 목표)`를 이력으로 쌓고, 어떤 날의 목표는 "그날 이전에 시작된 가장 최근 목표"로 계산했다(`goalForDate`). 목표를 바꾸면 항상 오늘부터 적용되고, 같은 날 여러 번 바꾸면 `(user_id, effective_from)` upsert로 그날 행만 갱신된다. `0`은 "목표 없음".

## 4. 스톱워치 스토어 재작성 — `src/store/useTimerStore.ts`

기존 스토어는 `startTime = Date.now() - swTime`으로 다시 계산해서, 탭이 닫혀 있던 동안의 시간이 빠지는 구조였다. 진행 중 구간의 시작 시각(`segmentStart`)을 그대로 persist하도록 바꿔서, 새로고침이나 탭 닫힘을 거쳐도 경과 시간이 정확해졌다.

| 상태 | 의미 |
|---|---|
| `studyDateKey` | 표시값이 속한 공부일 |
| `baseMs` | 그 공부일에 이미 끝난 구간 합 |
| `segmentStart` | 진행 중 구간 시작 시각 |
| `swTime` | 표시값 = `baseMs + (now - segmentStart)` |
| `pendingSegments` | 아웃박스 |
| `lastConfirmedAt` / `presenceCheckDue` / `autoStopNotice` | 깜빡 방지 (아래 6장) |

핵심은 `closeSegment(state, endMs)` 하나다. 진행 중 구간을 05:00 경계로 쪼개 아웃박스에 넣고, 새 공부일 조각이 나오면 `baseMs`를 0부터 다시 센다. STOP, 과목 변경, 05:00 자동 분할, 자동 정지가 전부 이 함수를 재사용한다.

- **과목 변경 시 구간 분리** — 공부 중에 과목 칩을 바꾸면 그 시점에서 구간을 끊어, 과목별 시간이 섞이지 않게 했다. 과목은 `/todo`의 카테고리(`todo_categories`)를 그대로 재사용해서 집중 타이머와 같은 분류 체계를 쓴다.
- **멈춘 상태에서 날이 바뀌면** — `syncDay()`가 표시값을 새 공부일 0으로 돌린다. 뷰모델이 1분마다 호출한다.
- **persist 마이그레이션** — v0(숫자 하나) → v1(공부일 구조) → v2(깜빡 방지 필드). v0 데이터는 구조가 달라 초기화한다.
- **rehydrate 타이밍 함정** — `localStorage` 복원은 `create()` 도중 동기적으로 일어나서, `onRehydrateStorage` 안에서 `useTimerStore`를 바로 참조하면 아직 할당 전일 수 있다. `setTimeout(…, 0)`으로 한 틱 미뤘다.

동기화는 `src/hooks/useStudyLogSync.ts`를 `App`에 한 번만 마운트해서, 어느 페이지에 있든(예: 다른 페이지에 있는 동안 05:00 자동 분할) 기록이 올라가게 했다. 실패하면 30초 뒤 재시도하고, 백그라운드 작업이라 실패 토스트는 띄우지 않는다(대기열에 남아 있어 유실되지 않으므로).

## 5. 통계 페이지 — `src/pages/StudyStatsPage.tsx`

일간/주간/월간 탭 + 기간 이동 바 + 지표 타일 4개 + 기간별 메인 차트 + 우측 패널(목표/과목/구간 기록) 구성. `TodoPage`/`FocusTimerPage`의 데이터패드 비주얼(카드 브래킷, 하드섀도우, `holonet-scrollbar`)을 그대로 썼다. 차트 라이브러리는 추가하지 않고 `src/components/stats/`에 div 기반으로 직접 그렸다.

| 보기 | 메인 차트 |
|---|---|
| 일간 | `StudyTimetable` — 05시~익일 04시 24줄, 줄마다 10분 칸 6개. 구간을 시간 줄 단위로 잘라(`buildTimetable`) 과목 색 막대로 정확한 위치에 그린다. 오늘이면 현재 시각 줄 강조 |
| 주간 | `WeeklyBarChart` — 요일별 과목 누적 막대(두께 24px 상한, 조각 사이 2px 틈), 캡에 값 라벨, 날짜별 목표선 |
| 월간 | `MonthlyHeatmap` — 단일 색 명암 5단계 달력 + 목표 달성 ✓, 칸을 누르면 그날 일간 보기로 이동 |

지표 타일은 총 공부시간(전날/지난주/지난달 대비), 공부 시간대 또는 일평균(+공부한 날 수), 최장 연속 집중, 연속 공부일. 이번 주/달의 일평균은 아직 오지 않은 날까지 나누면 값이 깎이므로 **오늘까지 지난 날 수**로 나눈다.

### 서버 기록 + 로컬 구간 합치기

통계가 스톱워치 화면과 같은 숫자를 보여주도록, 서버 기록에 **동기화 대기 구간**과 **지금 돌고 있는 구간**(30초마다 갱신)을 합쳐 계산한다(`mergeSegments`). 업로드 직후 대기열에서 지워지기 전에 서버 기록이 먼저 들어와도 두 번 세지 않도록 `client_id`로 중복을 제거한다.

### 계산은 순수 함수로 분리

`src/utils/studyStats.ts`의 함수들(합계, 과목별/날짜별 집계, 스트릭, 타임테이블 배치, 목표 조회, 수동 입력 검증)은 입력만 보고 결과를 돌려주는 순수 함수라서, 화면 없이 가짜 시계로 바로 검증할 수 있었다(8장).

### 시각화 원칙

과목 색은 사용자가 고른 카테고리 색(`getCategoryColor`)을 그대로 따라가서 "색 = 과목"이 화면 전체에서 고정된다. 팔레트 대비를 검사해 보니 일부 색(앰버/라임 등)은 흰 배경 대비가 3:1에 못 미쳐서, 색만으로 정보를 전달하지 않도록 과목 목록(색 점 + 이름 + 시간 + %)을 범례 겸 표로 항상 함께 두고, 모든 마크에 호버 툴팁(`useChartTooltip`)을 달았다.

## 6. 깜빡 방지 — "아직 공부 중이에요?"

스톱워치를 끄는 걸 깜빡하면 밤새 8시간이 쌓인다. 연속 측정 2시간마다(`PRESENCE_CHECK_MS`) 확인창을 띄우고, 10분(`PRESENCE_GRACE_MS`) 안에 응답이 없으면 **확인창을 띄운 시점까지만** 인정하고 자동 정지한다.

핵심 결정은 **타이머가 아니라 타임스탬프로 판단**한 것이다. `setTimeout`에 맡기면 백그라운드 탭에서는 브라우저가 타이머를 늦추고, 노트북이 잠들면 멈추고, 탭을 닫으면 아예 실행되지 않는다. 그래서 "마지막으로 응답한 시각"(`lastConfirmedAt`)만 저장하고, 시계가 돌아올 때마다 `now - lastConfirmedAt`으로 상태를 계산한다. 밤새 탭을 닫아뒀다가 아침에 열어도, 복원 직후 첫 tick에서 같은 계산으로 "확인 시점까지만 기록 + 자동 정지"가 된다.

- 확인창은 다른 탭에 있어도 알 수 있도록 데스크탑 알림·진동·소리를 함께 보낸다(`utils/notify.ts` 재사용). 소리는 사용자 제스처 없이 재생이 막히므로 START 클릭 시점에 오디오 컨텍스트를 미리 열어둔다.
- 과목 칩을 누르는 것도 자리에 있다는 신호라서 응답으로 간주한다.
- 확인창/자동 정지 안내/목표 달성 알림은 스톱워치가 어느 페이지에서든 돌아가므로 `App`에 마운트한 전역 오버레이(`components/stopwatch/StudyTimerOverlay.tsx`)에서 띄운다.
- 목표 달성 알림은 "공부 중에 목표선을 넘는 순간"에만 한 번 뜬다. 새로고침하거나 목표 데이터가 늦게 로딩되면서 "이미 달성된 상태를 새로 알게 된" 경우까지 축하하지 않도록, `공부일:목표` 키가 바뀐 직후의 첫 관측은 건너뛴다.

## 7. 기록 수정/추가 — `components/stats/SessionLog.tsx`

자동 정지가 잘못 잘랐거나 스톱워치 없이 공부한 경우를 위해, 일간 통계에서 구간의 시작/끝 시각·과목을 고치고 직접 추가할 수 있게 했다.

- 시각은 공부일 기준 `HH:MM`으로 받는다. 05시 이전은 다음 날 새벽으로 해석해서(`studyTimeToMs`) 23:00~01:00 같은 자정 넘김 입력이 자연스럽게 된다.
- 저장 전에 `validateManualRange`로 **같은 날 다른 구간과의 겹침**, 미래 시각, 역순을 막는다. 겹치면 같은 시간이 두 번 더해지기 때문이다.
- 이 규칙을 DB의 exclusion constraint(`tstzrange &&`)로 강제하는 방법도 검토했지만, 두 기기에서 동시에 스톱워치를 켠 경우 서버가 아웃박스 업로드를 영원히 거절해 동기화 대기열이 막히는 문제가 생긴다. 그래서 검사는 수동 편집에만 적용했다.
- 수동 추가는 스톱워치 아웃박스와 같은 insert API를 재사용한다(`client_id`도 똑같이 새로 발급).

## 8. 검증

화면 없이 로직을 검증하려고, esbuild로 테스트 스크립트를 번들해 Node에서 `Date.now`를 가짜 시계로 바꿔 실행했다(총 36개 통과).

- 04:59 → 전날 / 05:00 → 당일, 05시를 걸친 구간 2조각, 이틀 넘게 켜둔 구간 3조각
- 연속 공부일: 오늘 아직 기록 전이면 어제부터 세기, 끊긴 경우 0
- `client_id` 중복 제거, 진행 중 구간의 05시 분할, 타임테이블 시간 줄 배치
- 스토어: 03시 시작 → 과목 변경 → 06시 정지 시 3조각 기록 + 표시값이 새 공부일 1시간
- 목표 이력: 목표 변경 후에도 과거 날짜는 당시 목표로 판정
- 수동 입력: 겹침 거절, 맞닿음 허용, 자정 넘김 허용, 미래/역순 거절
- 깜빡 방지: 2시간 전 확인창 없음 → 2시간 후 확인창 → "계속" → 8시간 방치 후 복귀 시 확인 시점까지만 기록하고 자동 정지

`tsc -b` 통과, ESLint는 기존 다른 페이지의 4건 외 신규 경고 없음. 두 커밋은 각각 단독으로도 타입체크/테스트가 통과하도록 나눴다.

## 9. 남은 것 / 다음 후보 (작성 당시)

- 실제 브라우저 화면 확인과 README 스크린샷 갱신(로그인 + 데이터가 필요해 아직 못 찍음)
- 집중 타이머(`focus_sessions`) 기록을 통계에 합산
- 최근 4주 시간대·요일별 평균으로 "집중 잘 되는 시간대" 분석
- 첫 시작~마지막 종료 사이 실제 공부 비율(순공 비율)
- 메인 대시보드 카드에 "오늘 3:12 · 🔥5일 연속" 요약 노출

## 10. 후속 — 공부 모드 분리 (같은 날)

공부 기록 기능이 붙은 뒤 "일반 메인의 스톱워치는 원래대로 아무 연동 없이 쓰고 싶다, 공부 관련 페이지는 따로 모아두고 싶다"는 요청이 나왔다. 메인에서 뛰고 있는 그로구를 누르면 다크/라이트 테마처럼 **공부 모드**로 전환되는 구조로 정리했다.

- **모드는 전역 상태 하나** — `src/store/useAppModeStore.ts`(`"normal" | "study"`, localStorage 저장). 메인 화면의 배경 톤·부제·카드 목록과 메뉴 모달의 링크가 모두 이 값 하나를 보고 그려진다. 메뉴 모달에도 모드 스위치를 달아 어느 페이지에서든 바꿀 수 있다.
- **카드 구성은 라우트 메타데이터로** — 기존 `isMenu`(일반 모드)와 나란히 `isStudyMenu` 플래그를 추가했다. 공부 모드 카드: 공부 스톱워치 → 공부 통계 → Daily Log → 집중 타이머 → 습관 트래커(`routes.tsx` 정의 순서 그대로). 원래 URL로만 들어가던 `/todo`·`/focus`·`/habittracker`가 이제 공부 모드 카드로 노출된다.
- **두 스톱워치는 상태를 섞지 않는다** — 공부 스톱워치를 `useStudyTimerStore`/`useStudyTimerViewModel`/`StudyStopwatchPage`(`/study-stopwatch`)로 이름을 바꿔 옮기고, `useTimerStore`/`useTimerViewModel`/`StopwatchPage`는 이 작업 이전 커밋(`e75a548`) 내용으로 그대로 복원했다.
- **localStorage 키 충돌 주의** — 복원한 단순 스톱워치가 원래 키(`r2d2-timer-storage`)를 그대로 쓰면, 그 키에 저장돼 있던 공부 스톱워치 데이터(v2 형식)를 읽지 못해 결국 덮어쓰고, 아직 서버에 올라가지 않은 공부 기록(아웃박스)이 사라진다. 그래서 **공부 스톱워치가 기존 키를 유지**(대기 기록 보존)하고, 단순 스톱워치는 새 키 `r2d2-stopwatch-storage`를 쓰게 했다. 기존 키에 v2 데이터가 남아 있는 상태를 재현해 두 스토어를 동시에 띄우는 테스트로, 공부 기록이 보존되고 단순 스톱워치 조작이 영향을 주지 않는 것을 확인했다.
