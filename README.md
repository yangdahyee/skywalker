# SKYWALKER

> Grogu is cute. 🪐 — 스타워즈 세계관으로 꾸민 개인 프로젝트 겸 프론트엔드 포트폴리오.

React 19 + TypeScript + Vite 위에 GSAP/Framer Motion 애니메이션과 Supabase 백엔드를 얹어 만든 미니 페이지 모음입니다. 스크롤 인터랙션, 실시간 방명록, 타임어택 게임, 커스텀 커서 등 프론트엔드에서 다뤄볼 만한 인터랙션들을 하나의 사이트 안에 "우주선 콘솔" 콘셉트로 묶었습니다.

![메인 페이지](docs/screenshots/main-page.jpg)

## 🎬 전역 인터랙션

페이지 하나짜리 기능이 아니라 사이트 전체에 깔려 있는 디테일 두 가지.

### 🗡️ 커스텀 커서 — 라이트세이버 든 루크 스카이워커
데스크탑(`pointer: fine`)에서는 기본 마우스 커서 대신 초록 라이트세이버를 든 루크 SVG가 커서를 따라다닌다. `requestAnimationFrame` + 선형 보간(lerp)으로 실제 마우스 좌표를 살짝 늦게 쫓아가 관성이 붙은 느낌을 내고, 클릭 가능한 요소 위에 올라가면 라이트세이버 광선 `drop-shadow`가 진해지며 하이라이트된다.

![커스텀 커서](docs/screenshots/custom-cursor.jpg)

### 🌀 스타워즈식 화면 전환
페이지를 이동할 때마다 실제 스타워즈 영화 장면 전환처럼 화면이 와이프된다. `wipe`(가로 와이프) → `iris`(원형 수축) → `clock`(시계 방향 마스크) → `reverseWipe` → `verticalBar` 5가지를 `TransitionLayout`이 이동할 때마다 순서대로 돌려쓰고, CSS `clip-path`/`mask-image` 애니메이션으로 구현했다. 아래는 그 중 `wipe`와 `iris` 두 가지를 이동 중간 프레임에 캡처한 것.

<p>
  <img src="docs/screenshots/transition-wipe.jpg" alt="가로 와이프 전환" width="49%" />
  <img src="docs/screenshots/transition-iris.jpg" alt="원형 아이리스 전환" width="49%" />
</p>

## ✨ 주요 기능

### 🏠 메인 대시보드 — `/`
로그인 상태에 따라 헤더가 바뀌는 콕핏 스타일 대시보드. 노출할 메뉴는 `routes.tsx`의 `handle.isMenu` 플래그 하나로 관리되고, 카드 개수가 바뀌어도 스크롤 없이 남은 공간을 자동으로 나눠 채운다.

**뛰고 있는 그로구를 누르면 📚 공부 모드로 전환**된다. 다크/라이트 테마처럼 전역 모드 값 하나(`useAppModeStore`, localStorage 저장)로 화면 톤과 카드 구성이 함께 바뀌고, 공부 모드 카드는 `handle.isStudyMenu` 플래그로 관리한다. 메뉴 모달에서도 모드를 바꿀 수 있다.

### 🐟 초코 피시 — `/fish`
`@react-three/fiber` + `three.js`로 만든 미니 3D 어항. 마우스를 따라 물고기가 시선을 움직인다.

![초코 피시](docs/screenshots/fish-page.jpg)

### 🚀 그로구 픽 — `/cartoon`
휠 스크롤 진행도(0~1)를 GSAP `MotionPathPlugin` 타임라인에 매핑해서, 스크롤하는 만큼 X-wing이 지정된 경로를 따라 행성 사이를 날아가는 연출.

![그로구 픽](docs/screenshots/cartoon-page.jpg)

### 🚶 그로구 산책 — `/stopgrogu`
z-depth 패럴랙스 별빛 배경 위에서, 화면 밖에서 나타났다 사라지는 경로를 따라 그로구가 계속 걸어다닌다. 클릭하면 `pauseAnimations()`로 그 자리에 멈춰 세우고, 부르르 떠는 흔들림과 함께 화난 표정 두 가지를 0.5초 간격으로 번갈아 보여주며 말풍선으로 화를 낸다.

![그로구 산책](docs/screenshots/stopgrogu-demo.gif)

### 🎮 그로구 게임 — `/game`
10초 타임어택으로 간식(마카롱/개구리)을 받아내는 미니게임. Supabase에 기록을 남기고 실시간 전체 랭킹 리더보드를 보여준다.

![그로구 게임](docs/screenshots/grogu-game.jpg)

### ⏱️ 스탑워치 — `/stopwatch`
R2-D2를 클릭하면 전역 메뉴가 열리는 심플 스톱워치. 시작/일시정지/리셋 로직은 `useTimerViewModel` 커스텀 훅으로 분리. 기록 저장 없이 순수하게 시간만 잰다.

![스탑워치](docs/screenshots/stopwatch-page.jpg)

## 📚 공부 모드

메인에서 그로구를 누르면 공부 관련 모듈만 모아 보여준다: **공부 스톱워치 · 공부 통계 · Daily Log(`/todo`) · 집중 타이머(`/focus`) · 습관 트래커(`/habittracker`)**.
다섯 페이지는 헤더 아래 같은 탭 바(`StudyNav`)로 이어져 있고, 모두 **오전 5시**를 하루의 시작으로 본다(새벽 2시에 한 일은 전날 기록).

### ⏱️ 공부 스톱워치 — `/study-stopwatch`
**오전 5시 기준 "오늘 누적 공부시간"** 을 재는 대시보드형 스톱워치. 일반 스탑워치와는 스토어·저장 키까지 완전히 분리되어 있다.
- 왼쪽은 오늘 총 공부시간 + START/STOP + 하루 목표 게이지(누르면 그 자리에서 목표 설정), 오른쪽은 과목 목록과 오늘 요약
- 과목마다 오늘 공부한 시간과 ▶ 버튼 — 누르면 그 과목으로 바로 시작, 공부 중에 다른 과목을 누르면 그 시점에서 구간이 나뉘어 과목별로 기록
- 과목은 이 화면에서 바로 추가(Daily Log 카테고리와 공유)
- 오늘 요약: 05시→익일 05시 미니 타임라인, 첫 시작 시각, 최장 집중, 구간 수
- 집중 타이머로 집중한 시간도 같은 공부 기록에 합산(같은 시간이 두 번 잡히지 않도록 집중 타이머를 시작하면 스톱워치는 자동 정지)
- 05시를 넘기며 켜두면 어제분/오늘분으로 자동 분할, 멈춘 채 날이 바뀌면 0부터 새로 시작
- 끝난 구간은 로컬 대기열(아웃박스)에 먼저 쌓였다가 로그인 상태에서 Supabase로 동기화 — 오프라인/새로고침에도 유실 없음
- 하루 목표 진행 게이지, 연속 2시간마다 "아직 공부 중?" 확인 후 무응답이면 확인 시점까지만 기록하고 자동 정지

### 📊 공부 통계 — `/stats` (로그인 필요)
스톱워치 기록을 스터디 플래너처럼 모아보는 개인 통계 페이지. 차트 라이브러리 없이 직접 그렸다.
- **일간** — 05시~익일 04시 타임테이블(10분 칸)에 과목 색으로 공부한 구간 표시, 구간 수정/삭제/직접 추가(겹침 검사)
- **주간** — 요일별 과목 누적 막대 + 날짜별 목표선
- **월간** — 공부량 히트맵 달력 + 목표 달성 ✓, 칸을 누르면 그날 타임테이블로 이동
- 총 공부시간(지난 기간 대비), 일평균, 최장 연속 집중, 연속 공부일, 과목 비율, 하루 목표(이력 저장으로 과거 달성 판정은 소급 변경 안 됨)

설계 배경: [docs/2026-12-03-study-stats.md](docs/2026-12-03-study-stats.md)

### 🛰️ 홀로챗 — `/holo`
Supabase 테이블을 실시간 방명록처럼 쓰는 페이지. 전송 전 충전 게이지를 100%까지 채워야 메시지를 보낼 수 있는 미니 게이팅 UX가 붙어 있다.

![홀로챗](docs/screenshots/holo-chat.jpg)

### 🗂️ 데스크탑 메뉴 시스템
데스크탑 좌상단 `MENU.EXE` 아이콘(또는 holo/stopwatch에서는 R2-D2)을 클릭하면 뜨는 공용 내비게이션 모달. 아이콘 순서는 메인 대시보드 카드 노출 순서와 항상 동일하게 맞춰져 있다.

![메뉴 모달](docs/screenshots/menu-modal.jpg)

### 🌌 데스스타 트렌치런 — `/trench` (실험적 프로토타입)
`/cartoon`과는 다른 미니멀/에디토리얼 톤으로 만들어본 스크롤 연출. 조준선이 서서히 수렴하다 100% 지점에서 플래시 → 파티클 버스트 → `IMPACT` 타이포 시퀀스가 재생된다. 아직 다듬는 중이라 메뉴에는 올리지 않고 URL로만 접근 가능.

![트렌치런](docs/screenshots/trench-run.jpg)

## 🛠️ 기술 스택

| 영역 | 기술 |
|---|---|
| 코어 | React 19, TypeScript, Vite 8 |
| 스타일 | Tailwind CSS 4 |
| 애니메이션 | GSAP(MotionPath 포함), Framer Motion |
| 3D | Three.js, @react-three/fiber, @react-three/drei |
| 라우팅 | React Router 7 |
| 상태관리 | Zustand(클라이언트), TanStack Query(서버 상태) |
| 백엔드 | Supabase (Auth + Postgres) |
| 배포 | Cloudflare Workers (Wrangler) |

## 🚀 로컬 실행

```bash
npm install
npm run dev       # http://localhost:5173
```

```bash
npm run build      # tsc -b && vite build
npm run lint        # eslint .
npm run preview    # 프로덕션 빌드 후 wrangler dev로 미리보기
npm run deploy      # 프로덕션 빌드 후 Cloudflare Workers 배포
```

Supabase를 쓰는 기능(홀로챗/그로구 게임 랭킹/투두/포커스 타이머)을 로컬에서 그대로 살리려면 `.env`에 Supabase 프로젝트 URL/anon key를 채워야 한다. `supabase/` 폴더에 관련 테이블 스키마 SQL이 정리돼 있다.

## 📁 프로젝트 구조

```
src/
├── pages/           # 라우트별 페이지 컴포넌트
├── components/
│   ├── common/      # MenuModal, AlertDialog 등 공용 컴포넌트
│   ├── main/         # 메인 대시보드 전용 컴포넌트
│   ├── stats/        # 공부 통계 차트(타임테이블/주간 막대/히트맵) 및 패널
│   ├── stopwatch/    # 공부 스톱워치 전역 오버레이(공부 중 확인/목표 달성 알림)
│   └── layout/       # 페이지 전환 레이아웃
├── hooks/            # 쿼리/뮤테이션 및 뷰모델 커스텀 훅
├── store/            # Zustand 스토어 (auth, effect, 앱 모드, 일반/공부 스톱워치 등)
├── utils/            # 날짜(05시 기준 공부일)·통계 계산 등 순수 함수
└── routes.tsx        # 라우트 정의 + 메뉴 노출 메타데이터(handle)
docs/                 # 날짜별 작업 기록(문제 → 원인 → 해결 과정)
supabase/             # 테이블 스키마 SQL
```

## 📝 개발 기록

기능을 왜 그렇게 만들었는지, 막혔던 문제를 어떻게 풀었는지는 커밋 단위가 아니라 `docs/` 아래 날짜별 기록으로 남기고 있다.
