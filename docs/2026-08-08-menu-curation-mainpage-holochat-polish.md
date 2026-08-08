# 메뉴 큐레이션 + 메인 페이지 레이아웃 + 홀로챗 개선 (2026-08-08)

포트폴리오 목적에 맞춰 메뉴를 5개로 추리고, 그 여파로 깨진 메인 페이지 레이아웃을 다듬고, 홀로챗 페이지의 스크롤 버그를 고치고 타임스탬프를 추가한 하루치 작업 기록.

## 1. 메뉴 노출 항목 큐레이션

**목표**
포트폴리오 열람자에게 보여줄 메뉴를 그로구 게임 / 홀로챗 / 카툰 / 스톱워치 / 피시, 5개로만 좁힌다. 투두 · 포커스 타이머 · 커뮤니티 · 디자인 참고는 기능은 유지하되 메뉴에서는 숨기고 URL로만 접근 가능하게 한다.

**현재 상황 / 문제**
메뉴 진입 지점이 두 군데였다.
- [routes.tsx](../src/routes.tsx)의 `handle.isMenu: true` 플래그로 결정되는 `MainPage`의 대시보드 카드
- 데스크탑 좌상단 `MENU.EXE` 버튼을 누르면 뜨는 [MenuModal.tsx](../src/components/common/MenuModal.tsx)의 하드코딩된 링크 그리드(디자인 참고, 데일리 로그, 집중 타이머 등 8~9개)

두 곳을 따로 관리하고 있어서 하나만 고치면 다른 쪽에 숨기고 싶었던 페이지가 그대로 남는 구조였다.

**해결 방법**
- `routes.tsx`: `/community`, `/todo`, `/focus`에서 `isMenu: true`를 제거. 라우트 자체(및 `requiresAuth` 로그인 가드)는 그대로 둬서 URL 직접 접근·인증 리다이렉트는 정상 동작. `/design`은 원래도 `isMenu`가 없어서 손댈 필요 없었음.
- `MenuModal.tsx`: 디자인 참고 / 데일리 로그(투두) / 집중 타이머 링크 카드를 제거하고, 대신 홀로챗(`/holo`) 링크를 새 아이콘(말풍선 SVG)과 함께 추가. 하단 `ITEMS` 카운트 표시(9/10 → 7/8)도 맞춤.

**효과**
메뉴 카드·메뉴 버튼 어디로도 그로구 게임/홀로챗/카툰/스톱워치/피시 외에는 이동할 수 없고, 나머지 4개는 URL을 직접 입력해야만 들어갈 수 있는 상태가 됐다. 투두·포커스 타이머는 컴포넌트 자체에 비로그인 시 `/login` 리다이렉트 가드가 이미 있어서 메뉴에서 빠져도 URL 직접 접근 시 보안상 문제는 없음.

## 2. 메인 페이지 카드 레이아웃 붕괴 → 재정비

**목표**
메뉴가 5개로 줄어들면서 깨진 `MainPage`의 카드 배치를 다시 예쁘게 잡고, 겸사겸사 그로구 히어로 영역의 존재감을 키운다.

**현재 상황 / 문제**
이전까지 `MainPage`는 카드 8~9개를 전제로 `grid-cols-2 md:grid-cols-4 auto-rows-fr h-full`로 "남은 세로 공간을 행 개수만큼 균등 분할"하는 무-스크롤 구조였다([2026-07-28 메인 페이지 레이아웃 작업 기록](./2026-07-28-mainpage-dashboard-layout.md) 참고). 5개로 줄자 문제가 연쇄적으로 드러났다.
1. `md:grid-cols-4`에 5개를 채우면 데스크탑에서 마지막 줄에 카드 1개만 남아 오른쪽이 텅 빔.
2. `md:grid-cols-5`로 맞춰 한 줄로 만들면, 이번엔 `auto-rows-fr` + `h-full`이 남은 세로 공간 전체를 억지로 1개 행에 밀어 넣어 카드가 세로로 긴 기둥처럼 늘어남.
3. 카드를 `aspect-square`로 눌러 비율을 고정하니 이번엔 `md:max-w-3xl` 컨테이너 폭에 5칸을 나누다 보니 카드 자체가 너무 작아짐(라벨 텍스트가 카드 하단에서 잘리기까지 함).

**해결 방법**
- 카드 컨테이너를 데스크탑(`md~`)에서는 CSS Grid 대신 `flex flex-wrap justify-center`로 전환. 컨테이너 폭에 맞춰 카드를 늘리거나 줄이지 않고, [DashboardCard.tsx](../src/components/main/DashboardCard.tsx)에 고정폭(`md:w-40`)을 줘서 카드가 자기 크기만큼만 차지한 뒤 그 묶음을 가운데 정렬하도록 바꿈. 모바일은 기존 `grid-cols-2`를 유지하되, 홀수로 남는 마지막 카드는 `[&>*:last-child:nth-child(odd)]:col-span-2` + `max-w-[50%]` + `mx-auto`로 다음 줄 가운데 정렬.
- 카드 비율은 정사각형 대신 `aspect-4/5`(세로로 살짝 긴 비율)로 바꾸고 아이콘 크기(`md:w-16`)도 재조정해서 상태 배지 + 아이콘 + 제목 + `SYS_*` 서브라벨이 잘리지 않게 함.
- 그로구 히어로 존은 `shrink-0`로 카드 개수와 무관하게 고정 크기였는데, 카드 영역이 줄어든 만큼 데스크탑에서 더 존재감 있게 키움: 아이콘 `md:w-28→w-40`, 제목 `md:text-4xl→text-5xl`, 조준선 가이드 원·패딩·간격도 비례해서 확대.

**효과**
Playwright로 모바일(390×844)·태블릿(820×1180)·데스크탑(1440×900)을 스크린샷으로 직접 확인. 카드 5개가 필요한 만큼만(~900px) 폭을 차지하며 화면 중앙에 모이고, 라벨 잘림 없이 이전 수준의 카드 크기를 유지하면서 그로구 영역은 더 커진 상태로 정리됐다.

## 3. 홀로챗 페이지: 진입 시 스크롤이 맨 위에 걸리는 버그

**목표**
홀로챗(`/holo`)에 들어갔을 때부터 항상 채팅 목록의 맨 아래(최신 메시지)가 보이게 한다.

**현재 상황 / 문제**
[HoloChatPage.tsx](../src/pages/HoloChatPage.tsx)에는 이미 `chatEndRef.current?.scrollIntoView({ behavior: "smooth" })`로 새 글이 올라올 때 아래로 스크롤하는 로직이 있었다. 그런데 실제로 확인해보니(Playwright로 `scrollTop`/`scrollHeight` 직접 측정) 스크롤이 전혀 동작하지 않고 있었다. 원인은 채팅창에 걸려 있는 `transform: perspective(1200px) rotateX(20deg)` 3D 기울임 연출 — 이 transform이 조상 요소에 걸려 있으면 `scrollIntoView()`가 대상 요소의 위치를 `getBoundingClientRect()` 기준으로 계산할 때 좌표가 수만 픽셀 단위로 왜곡되어(`y: -27070` 같은 값) 스크롤 계산 자체가 무력화됐다.

**해결 방법**
- `scrollIntoView()` 의존을 버리고, 메시지 목록 스크롤 컨테이너(`.custom-blueprint-scroll`)에 직접 ref(`chatScrollRef`)를 걸어 `scrollTop`을 제어하도록 변경(3D transform의 영향을 받지 않음).
- 페이지 진입 후 데이터가 처음 로드되는 시점엔 `useLayoutEffect` 안에서 `scrollTop = scrollHeight`로 애니메이션 없이 즉시 맨 아래에 위치시켜, "위에서부터 스르륵 내려오는" 게 안 보이게 함. 이후 새 메시지가 도착할 때만 `scrollTo({ behavior: "smooth" })`로 부드럽게 스크롤. `hasScrolledOnEntryRef`로 최초 1회 여부를 구분.
- 더는 쓰이지 않는 `chatEndRef` sentinel div는 제거.

**효과**
Playwright로 `scrollTop === scrollHeight - clientHeight`(`atBottom: true`)를 직접 확인. 스크린샷으로도 페이지 진입 즉시 가장 최근 메시지가 보이는 걸 확인했다.

## 4. 홀로챗 메시지에 타임스탬프 추가

**목표**
채팅 UI처럼 각 메시지 아래에 전송 날짜/시간을 작은 글씨로 표시한다.

**현재 상황 / 문제**
`PostItem` 타입에 `created_at`(ISO 문자열)이 이미 있었지만 [HoloChatPage.tsx](../src/pages/HoloChatPage.tsx)의 메시지 렌더링에서는 쓰이지 않고 있었다.

**해결 방법**
`formatTransmitTime(iso)` 헬퍼를 추가해 `M/D HH:mm`(예: `8/8 01:59`) 짧은 포맷으로 변환하고, 각 말풍선 바로 아래 `text-[8px]` 크기의 옅은 색(`text-[#1A3A4B]/40`) 텍스트로 표시. 말풍선과 동일하게 내 메시지는 오른쪽, 상대 메시지는 왼쪽 정렬을 따라가게 함.

**효과**
말풍선마다 전송 시각이 표시돼 카카오톡류 채팅 UI에 가까운 느낌이 됐다. 별도 라이브러리 추가 없이 순수 JS `Date`로 처리해 번들 크기 영향 없음.

## 검증

- 매 변경마다 `npx tsc --noEmit -p .` / `npx eslint <변경 파일>` 통과 확인
- Playwright(headless Chromium)로 실제 dev 서버를 띄워 스크린샷 및 `scrollTop`/`scrollHeight`/콘솔 에러를 직접 측정해 시각적·기능적으로 검증(작업 완료 후 프로세스·임시 스크립트는 정리)
