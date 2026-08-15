# 트렌치런 신설 + 스탑워치 리네임 + 메뉴 모달 아이콘 정리 (2026-08-15)

데스스타 트렌치런 프로토타입 페이지를 라우팅에 연결하고, 이름이 내용과 안 맞던 스탑워치 페이지를 정리하고, 데스크탑 메뉴 모달의 아이콘 순서/디자인을 손본 하루치 작업 기록.

## 1. 데스스타 트렌치런 프로토타입 페이지 추가

**목표**
`/cartoon`(코믹 HUD 스타일)과는 별개로, 미니멀/에디토리얼 톤의 데스스타 트렌치런 스크롤 연출을 새 페이지로 분리해 라우팅에 연결한다.

**현재 상황 / 문제**
[TrenchRunPage.tsx](../src/pages/TrenchRunPage.tsx)는 만들어져 있었지만 `routes.tsx`에 등록되지 않아 URL로도 접근할 수 없는 상태였다. 휠 스크롤 진행도(`progress`)에 따라 조준선이 `LOCK_POINT`(0.85) 지점부터 서서히 수렴하다가, 100%에 도달하는 순간 플래시 → 파티클(BOOM) → IMPACT 타이포 → 클로징 화면 시퀀스가 GSAP으로 재생되는 구조.

**해결 방법**
- `routes.tsx`에 `/trench` 경로로 등록.
- 다만 완성도를 더 다듬기 전까지는 메인 대시보드 카드나 데스크탑 메뉴 모달에는 올리지 않기로 함 — `handle`에 `isMenu`를 아예 넣지 않아(다른 라우트처럼 `isMenu: true` 대신 `transition`만 지정) `MainPage`의 `menuRoutes` 필터와 `MenuModal`의 하드코딩된 링크 그리드 양쪽에서 자동으로 제외되게 함. URL을 직접 입력해야만 들어갈 수 있는 프로토타입 상태로 유지.

**효과**
`/trench`로 직접 접근하면 정상 동작하되, 메뉴 큐레이션(2026-08-08 작업)으로 정리해둔 5개 노출 항목 원칙은 그대로 유지됨.

## 2. 스탑워치 페이지: `MandoPage` → `StopwatchPage` 리네임

**목표**
파일명·컴포넌트명이 실제 페이지 내용과 무관하게 붙어 있던 것을 정리한다.

**현재 상황 / 문제**
라우트 URL은 이미 `/stopwatch`였는데, 정작 구현 파일은 `src/pages/MandoPage.tsx`였고 그 안의 함수명도 `TimerPage`로 또 달랐다(파일명·컴포넌트명·URL이 셋 다 제각각). `routes.tsx`에서 `import MandoPage from "./pages/MandoPage"`로 불러다 쓰고 있어서, 코드만 보고는 이게 스탑워치 페이지라는 걸 바로 알기 어려운 상태였다.

**해결 방법**
- `git mv`로 히스토리를 보존한 채 `MandoPage.tsx` → `StopwatchPage.tsx`로 리네임.
- 내부 함수명도 `TimerPage` → `StopwatchPage`로 통일.
- `routes.tsx`의 import/사용처 갱신. URL(`/stopwatch`)은 원래도 맞았으므로 손대지 않음.

**효과**
파일명 · 컴포넌트명 · 라우트 URL이 전부 "stopwatch"로 일치해 코드 탐색 시 헷갈릴 여지가 없어짐.

## 3. holo / stopwatch: 데스크탑 메뉴 아이콘 중복 노출 제거 + R2 클릭 메뉴 통합

**목표**
자체 R2-D2 캐릭터로 메뉴를 열 수 있는 페이지에서는 화면 좌상단 전역 `MENU.EXE`(CRT 모니터) 아이콘이 굳이 또 뜰 필요가 없게 정리한다.

**현재 상황 / 문제**
[HoloChatPage.tsx](../src/pages/HoloChatPage.tsx)에는 R2-D2 SVG를 클릭하면 `MenuModal`이 열리는 자체 진입점이 있었는데, [App.tsx](../src/App.tsx)의 전역 `DesktopMenu`는 `/`, `/signup`, `/login`, `/community`만 제외하고 모든 페이지에 떠 있어서 홀로챗 화면엔 메뉴를 여는 아이콘이 두 개(R2-D2 + CRT 모니터) 겹쳐 있었다. 스탑워치 페이지는 R2-D2가 있긴 했지만(SVG만) 클릭 핸들러가 없어 장식용이었다.

**해결 방법**
- `App.tsx`: `DesktopMenu`를 안 띄우는 경로 목록에 `/holo`, `/stopwatch` 추가(문자열 배열 + `.includes()` 형태로 정리).
- `StopwatchPage.tsx`: 홀로챗과 동일한 패턴으로 `isMenuOpen` 상태 + `MenuModal` import 추가, R2-D2 SVG를 `onClick`으로 감싸고 호버 시 살짝 떠오르는 glow 효과도 홀로챗과 동일하게 이식.

**효과**
holo/stopwatch 두 페이지 모두 R2-D2를 눌러야만 메뉴가 열리는 단일 진입점으로 통일됐고, 전역 CRT 아이콘과 중복되지 않음.

## 4. 메뉴 모달 아이콘: 순서 정렬 + "복붙 아이콘" 발견 및 교체

**목표**
데스크탑 메뉴 모달([MenuModal.tsx](../src/components/common/MenuModal.tsx))의 링크 순서를 `MainPage` 대시보드 카드 노출 순서와 맞추고, 아이콘이 각 페이지 내용을 제대로 대변하는지 점검한다.

**현재 상황 / 문제**
- **순서 불일치**: `MainPage`는 `routes.tsx`의 `isMenu: true` 등록 순서(`fish → cartoon → game → stopwatch → holo`)를 그대로 따르는데, `MenuModal`의 링크 그리드는 `홈 → game → cartoon → stopwatch → fish → holo` 순으로 따로 하드코딩되어 있어 두 진입점의 아이콘 배치가 서로 달랐다.
- **아이콘이 내용과 무관한 플레이스홀더였음**: 코드를 들여다보니 "간식 타임"(`/game`)과 "스탑워치"(`/stopwatch`) 두 링크가 **완전히 동일한 SVG path**(접힌 모서리 문서/폴더 모양)를 색만 바꿔서 쓰고 있었다. "그로구 픽"(`/cartoon`, 실제로는 X-wing이 행성 사이를 날아다니는 스크롤 연출)도 범용 "풍경 사진" 아이콘이라 내용과 무관했다.

**해결 방법**
- 순서를 `MainPage`와 동일하게 재배치: `메인 기지(홈, 고정) → 초코 피시 → 그로구 픽 → 간식 타임 → 스탑워치 → 홀로챗`.
- 세 아이콘을 실제 페이지 내용에 맞춰 새로 그림:
  - 그로구 픽(`/cartoon`, X-wing 비행 씬) → 미니 스타파이터 실루엣
  - 스탑워치 → 크라운 버튼 + 원형 다이얼 + 초침/분침이 있는 실제 스톱워치 모양
  - 간식 타임(`/game`, 실제로 마카롱/개구리 간식을 캐치하는 타임어택 게임) → 처음엔 마카롱(위/아래 셸 + 크림 필링)으로 그렸으나, Playwright로 실제 렌더링된 44px 크기 아이콘을 스크린샷으로 확인해보니 알약/UFO처럼 뭉개져 보여서 실패로 판단 → 실루엣이 훨씬 단순하고 인식하기 쉬운 초코칩 쿠키(원 + 도트) 모양으로 재작업.
- 검증은 실제 코드 리뷰만으로 끝내지 않고, `npm run dev`로 로컬 서버를 띄운 뒤 Playwright(headless Chromium)로 `/fish` 진입 → `MENU.EXE` 클릭 → 모달 오픈 → 아이콘별 크롭 스크린샷까지 찍어서 눈으로 직접 확인.

**효과**
메뉴 모달과 메인 페이지 카드의 항목 순서가 일치해 "어디서 봐도 같은 순서"가 됐고, 6개 아이콘 모두 각자 페이지 내용을 한눈에 알아볼 수 있는 모양으로 바뀜. 특히 "복붙 플레이스홀더 아이콘"이 두 개나 방치돼 있었다는 걸 이번에 발견해서 정리함.

## 검증

- 매 변경마다 `npx tsc --noEmit -p tsconfig.json` 통과 확인
- Playwright(headless Chromium)로 `npm run dev` 로컬 서버를 직접 띄워 `/fish` 등에서 메뉴 모달을 열고 전체/개별 아이콘 스크린샷을 찍어 시각적으로 검증(마카롱 아이콘은 이 과정에서 실패를 확인하고 쿠키로 교체) — 작업 완료 후 임시 스크립트·프로세스는 정리
