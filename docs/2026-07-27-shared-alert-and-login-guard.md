# 커스텀 alert/confirm 모달 + 로그인 가드 중복 제거 (2026-07-27)

프론트엔드 기본기 체크리스트 3번 — `CommunityPage`, `HoloChatPage`, `TodoPage` 세 곳에 복붙되어 있던 알림창 코드를 공용화한 기록.

## 1. 문제

세 페이지 모두 아래 구조가 거의 토씨 하나 안 틀리고 반복되어 있었다.

```tsx
const [customAlert, setCustomAlert] = useState<{
  isOpen: boolean
  title: string
  message: string
  type: "ALERT" | "CONFIRM"
  onConfirm?: () => void
}>({ isOpen: false, title: "", message: "", type: "ALERT" })
```
+ 약 25줄짜리 모달 JSX(오버레이, 확인/취소 버튼, `onConfirm` 실행 후 닫기 로직) 전체.

추가로 `CommunityPage`(글쓰기 버튼)와 `HoloChatPage`(충전 버튼, 송신 버튼 — 2곳)에는 "로그인 안 했으면 alert 띄우고 확인 시 `/login`으로 이동, 로그인했으면 원래 하려던 동작 실행"이라는 패턴이 액션마다 또 반복되어 있었다.

## 2. 개념 — Rule of Three

같은 코드가 세 번째 나타나면 그건 우연이 아니라 패턴이니 추출해야 한다는 원칙. 지금처럼 두면 나중에 모달 버튼 스타일 하나만 바꿔도 3곳을 찾아 고쳐야 하고, 하나라도 놓치면 그 페이지만 디자인이 어긋난다.

## 3. 만든 것

| 파일 | 역할 |
|---|---|
| `src/hooks/useAlertDialog.ts` | alert/confirm의 상태(state)와 `showAlert`/`showConfirm`/`closeAlert` 함수만 제공. UI는 모른다 |
| `src/components/common/AlertDialog.tsx` | 실제 모달 UI(오버레이, 버튼 등)만 렌더링. 상태는 props로 받는다 |
| `src/hooks/useRequireLogin.ts` | `requireLogin(action, options?)` — 로그인 상태면 `action()`을 바로 실행, 아니면 `useAlertDialog`의 `showAlert`를 이용해 알림 후 `/login`으로 이동 |

**의도적으로 상태(훅)와 화면(컴포넌트)을 분리**했다 — `useAlertDialog`는 어떤 페이지에서도 재사용 가능하고, `AlertDialog` 컴포넌트는 그 상태를 어떻게 그릴지만 안다. `useRequireLogin`은 `useAlertDialog`가 반환하는 `showAlert` 함수를 인자로 받는 식으로 의존성을 주입받아서, 자기가 직접 알림 UI 상태를 만들지 않는다 — 페이지마다 하나씩만 있는 alert 상태를 그대로 재사용하기 위함.

## 4. 사용법 (Before → After)

```tsx
// Before (페이지마다 반복)
if (!isLoggedIn) {
  setCustomAlert({ isOpen: true, title: "...", message: "...", type: "ALERT", onConfirm: () => navigate("/login") })
  return
}
setIsModalOpen(true)

// After
const { alertState, showAlert, closeAlert } = useAlertDialog()
const requireLogin = useRequireLogin(showAlert)
...
const handleOpenModal = () => requireLogin(() => setIsModalOpen(true))
...
<AlertDialog {...alertState} onClose={closeAlert} />
```

삭제 확인 같은 단순 confirm은 더 짧아졌다:
```tsx
// Before: 8줄짜리 setCustomAlert 객체
// After
showConfirm("⚠️ 투두 삭제", "진짜 삭제 할까요?", () => deleteTodo(todo.id))
```

## 5. 손대지 않은 것 (범위 판단)

`DashboardCard.tsx`, `MenuModal.tsx`의 "로그인 안 했으면 `/todo` 대신 `/login`으로 보낸다" 같은 1줄짜리 체크는 그대로 뒀다. 이미 `routes.tsx`의 `requiresAuth` 메타를 활용하고 있고, 로직도 한 줄이라 별도 훅으로 뽑으면 오히려 간접 참조만 늘어나는 과잉 추상화(over-engineering)가 될 것으로 판단했다. 반면 `CommunityPage`/`HoloChatPage`의 "로그인 체크 → alert → 리다이렉트" 3단계 로직은 여러 곳에서 완전히 동일한 형태로 반복돼서 추출할 가치가 있었다.

## 6. 결과

- 3개 페이지에서 중복 코드 약 90줄 제거, 대신 재사용 가능한 훅 2개 + 컴포넌트 1개로 대체
- 모달 디자인을 바꾸고 싶으면 이제 `AlertDialog.tsx` 한 곳만 고치면 3개 페이지에 전부 반영됨
- `tsc -b`, `npm run build` 통과 확인 (번들 사이즈도 중복 제거 덕분에 소폭 감소)
