// src/routes.tsx
import App from "./App"
import MainPage from "./pages/MainPage"
import LukePage from "./pages/LukePage"
import CartoonPage from "./pages/CartoonPage"
import TrenchRunPage from "./pages/TrenchRunPage"
import GroguGame from "./pages/GroguGame"
import StopGroguPage from "./pages/StopGroguPage"
import TransitionLayout from "./components/layout/TransitionLayout"
import StopwatchPage from "./pages/StopwatchPage"
import SignupPage from "./pages/SignupPage"
import FishPage from "./pages/FishPage"
import LoginPage from "./pages/LoginPage"
import CommunityPage from "./pages/CommunityPage"
import GuestbookPage from "./pages/GuestbookPage"
import HoloChatPage from "./pages/HoloChatPage"
import TodoPage from "./pages/TodoPage"
import FocusTimerPage from "./pages/FocusTimerPage"
import HabitTrackerPage from "./pages/HabitTrackerPage"
import StudyStatsPage from "./pages/StudyStatsPage"
import StudyStopwatchPage from "./pages/StudyStopwatchPage"
import ErrorPage from "./pages/ErrorPage"

export interface RouteHandleMeta {
  transition: string
  isMenu?: boolean // 일반 모드 메인 대시보드 카드에 노출할지 여부
  isStudyMenu?: boolean // 공부 모드(메인에서 그로구 클릭) 대시보드 카드에 노출할지 여부
  label?: string // "SYS_01"
  moduleName?: string // "LUKE_MODULE"
  status?: string // "READY"
  statusColorClass?: string // "bg-cyan-100 text-cyan-700"
  requiresAuth?: boolean // 로그인 안 했으면 이 라우트로 진입 자체를 막고 /login으로 보낼지 여부
}

export const appMainRoutes = [
  {
    element: <App />,
    // 404(존재하지 않는 경로)와, 렌더링 중 발생하는 예상치 못한 예외를 이 라우트 트리 전체에 대해 한 곳에서 처리
    errorElement: <ErrorPage />,
    children: [
      {
        element: <TransitionLayout />,
        children: [
          {
            path: "/",
            element: <MainPage />,
            handle: { transition: "random" },
          },
          {
            path: "/fish",
            element: <FishPage />,
            handle: {
              transition: "random",
              isMenu: true,
              label: "SYS_01",
              moduleName: "Fish",
              status: "READY",
              statusColorClass: "bg-cyan-100 text-cyan-700",
            },
          },
          {
            path: "/cartoon",
            element: <CartoonPage />,
            handle: {
              transition: "random",
              // 메인 대시보드/메뉴에서는 방명록으로 대체되어 제거됨, URL로만 접근 가능
              label: "SYS_02",
              moduleName: "Map",
              status: "ONLINE",
              statusColorClass: "bg-amber-100 text-amber-700",
            },
          },
          {
            path: "/trench",
            element: <TrenchRunPage />,
            // 메뉴(대시보드 카드/데스크탑 메뉴)에는 아직 노출하지 않고 URL로만 접근 가능 — 미니멀 스타일 프로토타입
            handle: { transition: "random" },
          },
          {
            path: "/stopgrogu",
            element: <StopGroguPage />,
            handle: {
              transition: "random",
              isMenu: true,
              label: "SYS_05",
              moduleName: "Grogu Walk",
              status: "ACTIVE",
              statusColorClass: "bg-lime-100 text-lime-700",
            },
          },
          {
            path: "/game",
            element: <GroguGame />,
            handle: {
              transition: "random",
              isMenu: true,
              label: "SYS_03",
              moduleName: "Game",
              status: "STANDBY",
              statusColorClass: "bg-pink-100 text-pink-700",
            },
          },
          {
            path: "/stopwatch",
            element: <StopwatchPage />,
            handle: {
              transition: "random",
              isMenu: true,
              label: "SYS_04",
              moduleName: "Stopwatch",
              status: "ACTIVE",
              statusColorClass: "bg-yellow-100 text-yellow-700",
            },
          },
          {
            path: "/signup",
            element: <SignupPage />,
            handle: { transition: "random" }, // 메인 카드에는 안 나오지만 라우팅은 됨
          },
          {
            path: "/design",
            element: <LukePage />,
            handle: { transition: "random" },
          },
          {
            path: "/login",
            element: <LoginPage />,
            handle: { transition: "random" },
          },
          {
            path: "/holo",
            element: <HoloChatPage />,
            handle: {
              transition: "random",
              isMenu: true,
              label: "SYS_04",
              moduleName: "Intro Memo",
              status: "ACTIVE",
              statusColorClass: "bg-yellow-100 text-yellow-700",
            },
          },
          {
            path: "/community",
            element: <CommunityPage />,
            handle: {
              transition: "random",
              // 메뉴(대시보드 카드/데스크탑 메뉴)에서는 제거, URL로만 접근 가능
              label: "SYS_07",
              moduleName: "Community",
              status: "MONITORING",
              statusColorClass: "bg-emerald-100 text-emerald-700",
            },
          },
          {
            path: "/guestbook",
            element: <GuestbookPage />,
            handle: {
              transition: "random",
              isMenu: true,
              label: "SYS_02",
              moduleName: "Guestbook",
              status: "OPEN",
              statusColorClass: "bg-violet-100 text-violet-700",
            },
          },
          // ---------------------------------------------------------------------
          // 공부 모드 모듈 — isStudyMenu: true인 라우트가 이 순서대로 공부 모드 카드로 노출된다
          // ---------------------------------------------------------------------
          {
            path: "/study-stopwatch",
            element: <StudyStopwatchPage />,
            // 05시 기준 하루 누적 + 과목별 기록 저장 스톱워치 (일반 모드의 /stopwatch는 기록 없는 단순 스톱워치)
            handle: {
              transition: "random",
              isStudyMenu: true,
              label: "STD_01",
              moduleName: "Study Watch",
              status: "RECORDING",
              statusColorClass: "bg-sky-100 text-sky-700",
            },
          },
          {
            path: "/stats",
            element: <StudyStatsPage />,
            handle: {
              transition: "random",
              isStudyMenu: true,
              label: "STD_02",
              moduleName: "Study Stats",
              status: "ANALYZING",
              statusColorClass: "bg-emerald-100 text-emerald-700",
              requiresAuth: true,
            },
          },
          {
            path: "/todo",
            element: <TodoPage />,
            handle: {
              transition: "random",
              isStudyMenu: true,
              label: "SYS_08",
              moduleName: "Daily Log",
              status: "ACTIVE",
              statusColorClass: "bg-indigo-100 text-indigo-700",
              requiresAuth: true,
            },
          },
          {
            path: "/focus",
            element: <FocusTimerPage />,
            handle: {
              transition: "random",
              isStudyMenu: true,
              label: "SYS_09",
              moduleName: "Focus Timer",
              status: "ACTIVE",
              statusColorClass: "bg-orange-100 text-orange-700",
              requiresAuth: true,
            },
          },
          {
            path: "/habittracker",
            element: <HabitTrackerPage />,
            // 개인 전용 습관 인증 달력
            handle: {
              transition: "random",
              isStudyMenu: true,
              label: "STD_03",
              moduleName: "Habit Tracker",
              status: "DAILY",
              statusColorClass: "bg-amber-100 text-amber-700",
              requiresAuth: true,
            },
          },
        ],
      },
    ],
  },
]
