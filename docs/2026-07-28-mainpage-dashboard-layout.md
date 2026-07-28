# 메인 페이지 대시보드 레이아웃 개선 (2026-07-28)

`MainPage.tsx`가 "안 예쁘다"는 피드백에서 시작해서, 카드 그리드 정렬 → 화면 높이 붕괴 버그 → 스크롤 vs 축소 논의까지 이어진 작업 기록.

## 1. flex-wrap의 "고아 행" 문제

카드가 8개(Fish/Map/Game/Stopwatch/Intro Memo/Community/Daily Log/Focus Timer)로 늘어난 상태에서 `flex flex-wrap justify-center`를 쓰고 있었는데, 마지막 카드 하나만 둘째 줄에 혼자 남아 어색해 보였다. `justify-center`가 줄 단위로 중앙 정렬을 하다 보니 마지막 줄이 통째로 비어 보이는 게 원인. CSS Grid로 교체.

## 2. 카드가 전부 똑같아서 "리스트"처럼 보임

`routes.tsx`에 모듈별 `status`/`statusColorClass` 메타데이터가 이미 정의돼 있었는데 `DashboardCard`가 전혀 안 쓰고 있었다. 이 데이터를 살려서 카드마다 색이 다른 상태 배지(READY/ONLINE/STANDBY/ACTIVE 등)를 추가해 시각적 구분을 줬다.

## 3. 숨겨진 SVG의 그라데이션 `id` 충돌 버그

모바일/데스크탑용 아이콘 크기를 다르게 주려고 카드마다 `<OrbitPlanet>`을 두 개(하나는 `sm:hidden`, 하나는 `hidden sm:block`) 렌더링했더니, **모든 카드의 행성 아이콘에서 파란 구체가 사라지고 분홍 고리만 남는** 버그가 생겼다. 원인은 `SaturnSvg`의 그라데이션 정의가 `id="planetGrad"` 하나뿐인데, `display:none`인 숨겨진 SVG의 `<defs>`는 브라우저가 페인트 소스로 인정하지 않아서 `url(#planetGrad)`을 참조하는 다른(보이는) 원까지 칠이 안 되는 것. DOM 노드를 두 개 만드는 대신 아이콘 하나만 렌더링하고 Tailwind 반응형 클래스(`iconClassName`)로 크기만 조절하도록 고쳤다. (`OrbitPlanet`/`SaturnSvg`/`GroguSvg`에 `className`을 얹어 CSS로 크기를 덮어쓸 수 있게 함)

## 4. 화면 높이 고정 + 카드 증가 = 히어로(그로구) 영역 압착

페이지가 `md:h-screen` + `overflow-hidden`으로 "화면 한 장에 다 들어가야 한다"는 구조였는데, 카드 컬럼이 `sm:grid-cols-2 lg:grid-cols-4`라 640~1023px 너비 구간에서 카드가 4줄로 쌓이면서 대시보드가 커졌고, 그 여파로 `flex-1`이던 그로구 영역이 눌려서 "Grogu is cute." 문구가 안 보이는 문제가 발생했다. 1차 조치로 컬럼 전환 기준을 `lg`(1024px)에서 `md`(768px, 높이 고정이 시작되는 지점)로 당기고, 히어로에 `shrink-0` + `min-h`를 줘서 방어선을 뒀다.

## 5. "그럼 스크롤은요?" — 스크롤 패널 → 스크롤 없는 축소형으로 최종 결정

높이가 부족한 경우의 근본 대책으로 처음엔 "히어로 고정 + 카드 그리드만 내부 스크롤"(`flex-1 min-h-0 overflow-y-auto`) 구조를 적용했다. 이 과정에서 겪은 디버깅 포인트:

- **flexbox `min-height: auto` 함정**: 스크롤 자식 컨테이너가 실제로 스크롤되려면 그 부모(`flex-1`)에 `min-h-0`이 꼭 있어야 한다. 없으면 `overflow-y-auto`를 걸어도 부모가 그냥 늘어나 버린다.
- **모바일 `100vh` 문제**: 모바일 브라우저 주소창이 접혔다 펴졌다 하면서 `100vh` 기준 레이아웃이 덜컹거리는 걸 피하려고 `h-screen` 대신 `h-dvh`(동적 뷰포트 높이) 사용.
- **디버깅 삽질**: 스크롤이 되는지 Playwright로 확인하는 과정에서, `document.querySelector(".overflow-y-auto")`가 실제로는 `App.tsx`/`TransitionLayout.tsx`가 이미 갖고 있던 동명의 조상 래퍼를 먼저 잡아버려서 "스크롤이 안 된다"는 오탐이 한 번 있었다. 실제로 오버플로우가 있는 요소를 `scrollHeight - clientHeight`로 걸러서 재확인 후 정상 동작 확인.

그런데 사용자가 스크롤이 생기는 것 자체가 안 예뻐 보인다며 반려: "스크롤없이 그냥 카드 크기를 조절해줄 수 없을까?" → 최종적으로 `grid-cols-2 md:grid-cols-4 auto-rows-fr`로 교체. `auto-rows-fr`은 카드 개수(행 수)를 하드코딩하지 않고 "남은 고정 높이를 행 개수만큼 균등하게 나눠 갖는" 방식이라, 모듈이 늘어나도(4→8로 이미 늘었음) 코드 수정 없이 계속 작동한다. `DashboardCard`에는 `h-full overflow-hidden`을 줘서 셀이 실제로 줄어들 수 있게 했다(그리드 아이템에도 flex와 동일한 최소 크기 함정이 있음).

**알려진 한계**: 이 방식은 카드 개수가 아주 많아지면 카드가 계속 작아진다. 나중에 모듈이 너무 늘어나서 카드가 읽기 힘들어지면, 메인엔 즐겨찾기 몇 개만 보여주고 "더보기" 링크로 전체 목록 페이지를 분리하는 방향을 검토하기로 함.

## 6. 검증

- `tsc --noEmit` 통과
- Playwright(headless Chromium)로 1440×900(데스크탑), 800×700(태블릿), 390×844/360×640/360×568(모바일, 구형 iPhone SE급 포함) 스크린샷 확인 — 모든 사이즈에서 `document.scrollHeight === document.clientHeight` (스크롤 없음) 확인
