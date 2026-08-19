# StopGrogu 씬 — 전략과 아키텍처 정리 (2026-08-19)

`/stopgrogu`("그로구의 여행") 한 페이지를 만들면서 여러 세션에 걸쳐 쌓인 결정들 — 배경 별빛, 경로 이동, 캐릭터 표정, 사이트 통합까지 — 을 한 문서에 정리한다. 각 절은 "왜 이렇게 했는지"에 초점을 맞췄고, 시행착오(포털 연출을 넣었다가 뺀 것 등)도 그대로 남겨서 나중에 같은 삽질을 반복하지 않게 했다.

## 0. 컴포넌트 트리 / 파일 책임

```
StopGroguPage.tsx                (배경 + 타이틀 버튼 + 씬 배치만 담당)
├─ WarpStarfield.tsx             (3D 패럴랙스 배경 별빛, canvas)
├─ (타이틀 <button>)             (Black Han Sans, 트윈클 애니메이션, 클릭 시 메뉴 오픈)
├─ GroguPathScene.tsx            (경로/이동/클릭 리액션 오케스트레이션)
│  ├─ GroguWalkFigure.tsx        (평소 걷는 모습 아트웍, <g>만 반환)
│  ├─ GroguAngryFigure.tsx       (화난 모습 아트웍 variant 1/2, <g>만 반환)
│  └─ SpeechBubble.tsx           (반응 말풍선)
└─ MenuModal.tsx                 (타이틀 클릭 시 오픈 — 사이트 공용 컴포넌트)
```

라우팅/메뉴 통합 지점: [routes.tsx](../src/routes.tsx), [App.tsx](../src/App.tsx), [MenuModal.tsx](../src/components/common/MenuModal.tsx).

핵심 원칙: **모든 애니메이션 관련 컴포넌트는 `<g>`만 반환하고 자체 크기/좌표계를 갖지 않는다.** 실제 위치·스케일은 항상 상위(`GroguPathScene`)가 `transform`으로 부여한다. 이 원칙 덕분에 "걷는 모습 ↔ 화난 모습"을 완전히 다른 아트웍으로 교체해도 이동 경로·클릭 판정·말풍선 로직은 전혀 안 건드려도 됐다 — 반대로 이 원칙 때문에 아트웍을 바꿀 때마다 스케일/오프셋을 수동으로 재계산해야 하는 결합(coupling)도 같이 생겼다(§4 참고).

## 1. 배경: WarpStarfield — DOM 대신 canvas를 고른 이유

**목표**
그냥 반짝이는 정적 별이 아니라, 우주를 가르며 이동하는 듯한 입체감(z-depth 패럴랙스)을 낸다.

**전략**
- 기존 [Starfield.tsx](../src/components/common/Starfield.tsx)는 별 개수만큼 `<div>`를 찍고 CSS `@keyframes`로 반짝이는 방식이었는데, z값 기반으로 매 프레임 위치를 재계산해야 하는 이번 요구사항엔 안 맞음 — 별 수를 늘릴수록(160개) DOM 노드/리플로우 비용이 커지므로 새 컴포넌트를 canvas 기반으로 새로 만듦([WarpStarfield.tsx](../src/components/common/WarpStarfield.tsx)).
- 각 별에 `x, y`(비율 좌표) + `z`(0.15~1, 깊이)를 부여하고, 매 프레임 `z`가 클수록(가까울수록) 크기·속도·불투명도를 키워 원근감을 냄. 화면 밖으로 나가면 반대편에서 새 `z`를 뽑아 재등장.
- `prefers-reduced-motion`이면 드리프트 애니메이션 루프 자체를 안 돌리고 한 번만 정적으로 그림(접근성 + 배터리).

**부작용으로 발견한 버그: 스택 컨텍스트**
`WarpStarfield`를 `-z-10 fixed`로 깔았는데도 별이 안 보이는 문제가 있었다. 원인은 [StopGroguPage.tsx](../src/pages/StopGroguPage.tsx)의 페이지 컨테이너 `<div>`가 `relative`이지만 `z-index`를 명시하지 않아 **자체 스택 컨텍스트를 형성하지 않았고**, 이 경우 브라우저가 그 div의 배경을 "z-index:0짜리 포지션드 요소"로 취급해 `-z-10` 캔버스보다 위에 그려버림. `isolate` 유틸리티 클래스로 그 div를 독립 스택 컨텍스트로 만들어서 해결 — 이 div 자신의 배경이 그 컨텍스트의 맨 아래로, `-z-10` 캔버스가 그 위로 정리됨. (`position: relative` + `z-index` 없음은 스택 컨텍스트를 안 만든다는 게 핵심 교훈.)

## 2. 레이아웃: 카드 제거 → 몰입형 풀스크린

카드(`rounded-2xl border bg-white/5 p-4`)로 경로를 감싸던 걸 걷어내고, svg를 `h-[82vh]`(뷰포트 높이 기준)로 직접 배치. 타이틀도 상단 중앙 고정 문구 대신, 화면 어디서든 배경과 자연스럽게 섞이는 형태로 재배치(§5).

## 3. 이동 경로: 화면 밖 진입/퇴장 + "가로로 넓히기"

**경로 설계**
`MOTION_PATH_D`는 의도적으로 `viewBox` 바깥(왼쪽 `-700`, 오른쪽 `1820`)에서 시작/끝나도록 그려져 있음 — 그로구가 화면 경계 밖에서 걸어 들어오고 나가는 느낌을 주기 위함. `animateMotion` + `<mpath>`로 이 경로를 따라가게 함.

**"경로를 화면에 더 넓게 차지시켜줘" 요청 처리**
단순히 svg를 CSS로 가로만 늘리면(`preserveAspectRatio` 무시) 그로구 아트웍이 옆으로 눌려 보임. 대신:
- 경로 데이터(`d`)의 **x좌표만** 특정 pivot(600) 기준 1.4배 스케일 — y는 그대로 둬서 세로 리듬(굴곡)은 유지.
- `viewBox` 너비도 같은 비율로 넓힘(`1499` → `2200`, minX `-110` → `-400`).
- 좌표가 60개 넘는 베지어 경로라 손으로 옮기면 실수하기 쉬워서, Node 스크립트로 `d` 문자열을 토큰화(`[MLC]` 명령/숫자)해 짝수번째(=x) 토큰만 변환 후 재조립하는 방식으로 처리.

이 방식이 가능했던 이유: `animateMotion`은 그룹의 **원점(origin)**만 경로를 따라 이동시킬 뿐, 그 안의 자식(그로구 아트웍)을 변형시키지 않음. 그래서 경로 모양을 아무리 늘려도 그로구 자체는 찌그러지지 않음.

## 4. 캐릭터 크기: 명시적 종속 구조

`GroguWalkFigure`/`GroguAngryFigure`는 각각 원본 아트웍의 좌표계(1753×1505, 1775×1515, 1682×1557 — 서로 다름)를 그대로 가진 `<g>`만 반환한다. [GroguPathScene.tsx](../src/components/stopgrogu/GroguPathScene.tsx)가 다음을 전부 관리:

- **스케일**: `scale(0.12)` 하나의 값으로 세 아트웍이 화면에서 일관된 크기로 보이게 통일(원본 좌표계가 비슷한 스케일이라 가능했음).
- **중심 정렬**: `translate(-cx,-cy)` — 아트웍마다 바운딩박스 중심이 달라서 variant별로 다른 값을 씀(예: calm `-876.5,-757.5`, angry variant1 `-887.5,-757.5`, variant2 `-841,-778.5`). 안 맞추면 표정이 바뀔 때 캐릭터가 화면에서 미세하게 튐.
- **클릭 판정 원**(`r`)과 **말풍선 오프셋**(`translate(0,-Y)`)도 캐릭터 스케일에 종속 — 그로구를 1.5배(0.08→0.12) 키웠을 때 이 두 값을 같은 비율로 같이 올리지 않으면 클릭 영역이 실제 그림보다 작아지거나 말풍선이 머리에 파묻힘.

**트레이드오프**: 크기를 한 곳(부모의 `scale()`)에서만 관리하니 "그로구 키워줘" 같은 요청이 한 줄 수정으로 끝나는 대신, 파생값(클릭 반경, 말풍선 위치, 필요하면 viewBox 여유)을 사람이 같이 챙겨야 한다. 컴포넌트가 자기 크기를 스스로 모르기 때문.

## 5. 클릭 리액션 파이프라인

`GroguPathScene`의 `handleGroguClick`:
1. `svgRef.current.pauseAnimations()` — SVG 네이티브 API로 SMIL 애니메이션(이동 경로, 바운스) 전체를 그 자리에서 정지.
2. `isMad` state → `true`.
3. `REACTION_DURATION_MS`(2000ms) 뒤 `setTimeout`으로 `isMad`를 `false`로 되돌리고 `unpauseAnimations()`.

`isMad`가 `true`인 동안 세 가지가 동시에 일어남:
- **흔들림**: `.grogu-shake-wrap--mad { animation: grogu-shake 0.5s ease-in-out 0s 4; }` (0.5초 × 4번 = 2000ms, `REACTION_DURATION_MS`와 정확히 일치하도록 맞춰둔 값).
- **표정 교체**: 평소엔 `GroguWalkFigure` 하나만 그리다가, `isMad`면 `GroguAngryFigure variant={1}`/`variant={2}` 두 개를 겹쳐 그리고 CSS `steps(1,end)` 애니메이션(`grogu-angry-flip-a`/`-b`)으로 흔들림 한 사이클(0.5s)마다 표정을 스위치 — 위 흔들림 애니메이션과 **같은 `0.5s × 4` 타이밍 예산을 공유**해서 서로 어긋나지 않게 함. 원래는 `GroguWalkFigure`에 `isMad` prop을 넘겨 눈만 `scaleY`로 찡그리는 임시 효과였는데, 사용자가 실제로 그린 화난 아트웍 2종을 주면서 완전히 이 방식으로 교체 — 이제 `GroguWalkFigure`엔 `isMad` prop 자체가 없음(죽은 코드 제거).
- **말풍선**: `SpeechBubble`이 `opacity` 트랜지션으로 페이드 인.

## 6. 시행착오로 기록: 넣었다가 뺀 "포털" 연출

경로 시작/끝에 문(포털) 느낌을 넣어달라는 요청으로 `PortalGate`(타원형 링) → `PortalFlare`(라이트버스트)까지 두 번 구현했지만, 최종적으로 **완전히 제거**했다. 이유: 경로 선 위에 딱 얹힌 장식이 "문을 통과한다"는 느낌보다는 "게임 아이템을 먹는" 느낌으로 읽혔기 때문(사용자 피드백).

버리기 전에 검증까지 했던 기술은 기록해둠 — 나중에 비슷한 걸 다시 시도할 때 참고할 만함:
- 그로구의 `animateMotion`과 포털의 반짝임 애니메이션을 **같은 `dur` 상수를 공유**하고, `keyTimes`를 정확히 맞추면 "그로구가 사라지는 순간 = 포털이 밝아지는 순간"을 SMIL/CSS만으로 프레임 단위 동기화할 수 있다(별도 JS 타이머 불필요).
- 이 타이밍이 실제로 맞는지 스크린샷만으론 판단하기 어려웠음(같은 세션 안에서도 React 마운트 시점 오차 때문에 "언제가 진짜 t=0인지" 헷갈림) → `page.evaluate`로 `getComputedStyle(...).opacity`를 시간순으로 찍어서(폴링) 실제 애니메이션 값을 확인하는 방식이 훨씬 정확했음.

## 7. 타이포그래피: 오른쪽 하단 트윈클 타이틀

"그로구의 여행" 2줄 타이틀([StopGroguPage.tsx](../src/pages/StopGroguPage.tsx)):
- **폰트**: Google Fonts "Black Han Sans"(SIL OFL 1.1, 상업적 사용 포함 완전 무료) — 한글 글리프 지원이 확인된 폰트를 골라야 했음(사전 검토 없이 사용하면 sci-fi 스타일 라틴 전용 폰트를 골라 한글이 시스템 폰트로 폴백되는 실수를 하기 쉬움). [index.html](../index.html)에 `<link>`로 로드.
- **애니메이션 레이어 분리**: 별처럼 커졌다 작아지는 트윈클(`transform: scale`, 자체 `<div>`에 `animation`)과, 호버 시 밝기(`filter: brightness`)·클릭 시 눌림(`transform: scale`, `active:scale-90`)을 서로 다른 DOM 레이어(바깥 `<button>` vs 안쪽 `<div>`)로 나눔 — 같은 엘리먼트에서 CSS 애니메이션과 `:hover`/`:active` 트랜지션이 둘 다 `transform`을 건드리면 애니메이션이 우선순위를 가져가 트랜지션이 무시되기 때문. `filter`와 `transform`을 서로 다른 레이어에 분산시켜 이 충돌을 피함.

## 8. 사이트 통합: 메뉴 진입점

- **`/stopgrogu` 자체 메뉴 트리거**: 타이틀을 `<button>`으로 만들어 클릭 시 `MenuModal` 오픈. [App.tsx](../src/App.tsx)의 전역 `DesktopMenu`(좌상단 CRT 아이콘) 제외 목록에 `/stopgrogu` 추가 — holo/stopwatch와 동일 패턴(중복 진입점 방지).
- **메인 대시보드**: [routes.tsx](../src/routes.tsx)의 `/stopgrogu` 라우트에 `handle.isMenu: true` + `moduleName: "Grogu Walk"` 부여 — `MainPage`가 `isMenu`인 라우트를 필터링해 자동으로 카드를 그려주는 구조라 별도 UI 코드 없이 노출됨(아이콘은 공용 Saturn 아이콘 그대로).
- **데스크탑 메뉴 모달**: `MenuModal`은 라우트에서 자동 파생되지 않고 전부 하드코딩이라, 그로구 색(`#5AB993`)으로 발자국+점선 경로 아이콘을 새로 그려 "그로구 픽"(`/cartoon`)과 "간식 타임"(`/game`) 사이에 순서 맞춰 삽입, `ITEMS` 카운트도 갱신.

## 검증

- 매 변경마다 `npx tsc -b` + `npx eslint <변경 파일>` 통과 확인.
- `npm run dev`로 로컬 서버를 직접 띄운 뒤 Playwright(headless Chromium)로 실제 화면을 스크린샷 — 특히 SMIL/CSS 애니메이션처럼 타이밍이 걸린 부분은 스크린샷 한 장으로 판단하지 않고, `page.evaluate`로 `getComputedStyle` 값을 폴링해 시간순 표로 뽑아 실제 동작을 검증(§6, 화난 표정 전환 타이밍 등).
- 애니메이션 중인 SVG 요소는 Playwright의 "요소가 안정될 때까지 대기" 로직이 영원히 끝나지 않으므로(`animateMotion`으로 계속 움직임), 그런 요소를 클릭할 땐 `{ force: true }`로 안정성 체크를 우회.
- 검증이 끝나면 임시 스크립트·dev 서버 프로세스는 매번 정리.
