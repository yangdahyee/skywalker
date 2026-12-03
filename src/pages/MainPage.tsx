// src/pages/MainPage.tsx
import { useNavigate } from "react-router-dom"
import GroguSvg from "../assets/svg/GroguSvg"
import DashboardCard from "../components/main/DashboardCard"
import { appMainRoutes } from "../routes"
import type { RouteHandleMeta } from "../routes"
import { useAuthStore } from "../store/useAuthStore"
import { useSignOut } from "../hooks/mutations/use-sign-out"
import { useAppModeStore } from "../store/useAppModeStore"
import { toast } from "sonner"

export default function MainPage() {
  const navigate = useNavigate()
  const { user, isLoggedIn } = useAuthStore()
  const { mutate: handleSignOut, isPending } = useSignOut()

  // appMainRoutes 구조에서 실제 하위 페이지 배열을 가져옴
  const layoutRoutes = appMainRoutes[0]?.children?.[0]?.children || []

  // 다크/라이트 테마처럼 모드 값 하나로 화면 톤과 노출 카드가 함께 바뀐다 (뛰고 있는 그로구를 누르면 전환)
  const mode = useAppModeStore((state) => state.mode)
  const toggleMode = useAppModeStore((state) => state.toggleMode)
  const isStudyMode = mode === "study"

  const handleToggleMode = () => {
    toggleMode()
    toast(isStudyMode ? "🚀 일반 모드로 돌아왔어요" : "📚 공부 모드 ON — 포스와 함께 집중!")
  }

  // 일반 모드는 handle.isMenu, 공부 모드는 handle.isStudyMenu가 true인 라우트만 카드로 노출 (순서 = routes.tsx 정의 순서)
  const menuRoutes = layoutRoutes.filter((route) => {
    const meta = route.handle as RouteHandleMeta | undefined
    return isStudyMode ? meta?.isStudyMenu : meta?.isMenu
  })

  return (
    // 배경판: h-dvh로 화면 전체를 고정(모바일 주소창 접힘/펼침에 흔들리지 않도록 100vh 대신 100dvh 사용). 히어로는 shrink-0로 고정, 카드 그리드만 내부 스크롤
    <div
      className={`relative flex h-dvh w-full flex-col items-center overflow-hidden font-mono text-slate-900 transition-colors duration-500 ${isStudyMode ? "bg-[#1A3A4B]" : "bg-slate-800"}`}
    >
      {/* UPPER ZONE: 전방 콕핏 유리창 (그로구 코어) - shrink-0으로 카드 개수와 무관하게 항상 고정 크기 유지. 데스크탑에서는 카드 영역을 줄인 만큼 그로구 존을 더 키워서 존재감을 살림 */}
      <div className="shrink-0 flex flex-col items-center justify-center text-center gap-1.5 sm:gap-2 md:gap-4 pointer-events-auto select-none relative w-full py-5 sm:py-7 md:py-14">
        {/* 미세한 콕핏 타깃 조준선 가이드 - 모바일에서는 조금 더 작게 조절 */}
        <div className="absolute w-24 h-24 sm:w-32 sm:h-32 md:w-64 md:h-64 border-2 border-dashed border-slate-600/30 rounded-full animate-[spin_60s_linear_infinite] pointer-events-none" />
        <div className="animate-bounce duration-1000 filter drop-shadow-[0_4px_6px_rgba(0,0,0,0.3)]">
          {/* 그로구 = 모드 스위치. 공부 모드에선 책 배지를 달고 있다 */}
          <button
            type="button"
            onClick={handleToggleMode}
            aria-pressed={isStudyMode}
            aria-label={isStudyMode ? "일반 모드로 전환" : "공부 모드로 전환"}
            title={isStudyMode ? "그로구를 누르면 일반 모드로" : "그로구를 누르면 공부 모드로"}
            className="relative hover:scale-110 active:scale-95 transition-transform duration-200 cursor-pointer"
          >
            <GroguSvg size={114} className="w-16 h-16 sm:w-20 sm:h-20 md:w-40 md:h-40" />
            {isStudyMode && <span className="absolute -right-2 -bottom-1 md:-right-3 md:bottom-1 text-lg sm:text-xl md:text-4xl drop-shadow-[0_2px_0px_rgba(0,0,0,0.4)]">📚</span>}
          </button>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl md:text-5xl font-black tracking-widest text-stone-100 drop-shadow-[0_3px_0px_rgba(15,23,42,1)]">SKYWALKER</h1>
          {isStudyMode ? (
            <p className="text-[11px] md:text-sm text-sky-300 font-bold tracking-widest">STUDY MODE · Focus like a Jedi.</p>
          ) : (
            <p className="text-[11px] md:text-sm text-emerald-400 font-bold tracking-widest">Grogu is cute.</p>
          )}
          <p className="text-[9px] md:text-[10px] text-stone-400/70 font-bold tracking-wider">{isStudyMode ? "◀ 그로구를 누르면 일반 모드" : "그로구를 누르면 공부 모드 ▶"}</p>
        </div>
      </div>

      {/* LOWER ZONE: 남은 높이를 전부 차지(flex-1 min-h-0). 배지는 절대 배치로 패널 경계에 계속 걸쳐 있고, 카드 그리드만 그 아래에서 독립적으로 스크롤 */}
      <div
        className={`relative z-10 w-full flex-1 min-h-0 bg-linear-to-b transition-colors duration-500 ${isStudyMode ? "from-[#E3EEF6] to-[#B2D0E5]" : "from-purple-50 to-purple-100"} border-t-4 border-slate-900 shadow-[0_-8px_0px_0px_rgba(15,23,42,0.15)] pointer-events-auto flex flex-col items-center`}
      >
        {/* 패널 중앙 제어용 장식 바 */}
        <div className="absolute -top-4 left-1/2 -translate-x-1/2 flex items-center gap-2 md:gap-4 whitespace-nowrap z-30 select-none">
          {isLoggedIn ? (
            /* [A] 로그인 상태일 때: 웰컴 / 로그아웃 */
            <>
              <div className="bg-slate-900 text-white text-[9px] font-black px-4 py-1 border-2 border-slate-900 tracking-widest uppercase rounded-sm shadow-[2px_2px_0px_rgba(0,0,0,0.15)] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping" /> {user?.user_metadata?.nickname || "ONLINE"}
              </div>
              <button
                onClick={() => handleSignOut()}
                disabled={isPending}
                className="bg-[#FF6B6B] hover:bg-rose-500 text-slate-950 text-[9px] font-black px-3 py-1 border-2 border-slate-950 rounded-sm shadow-[2px_2px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer disabled:opacity-50"
              >
                {isPending ? "TERMINATING..." : "❌ 로그아웃하기"}
              </button>
            </>
          ) : (
            /* [B] 비로그인 상태일 때: 로그인 / 회원가입 */
            <>
              <button
                onClick={() => navigate("/login")}
                className="bg-[#00e1f5] hover:bg-cyan-400 text-slate-950 text-[9px] font-black px-3 py-1 border-2 border-slate-950 rounded-sm shadow-[2px_2px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
              >
                🔑 로그인하기
              </button>

              <div className="bg-slate-900 text-white text-[9px] font-black px-4 py-1 border-2 border-slate-900 tracking-widest uppercase rounded-sm shadow-[2px_2px_0px_rgba(0,0,0,0.15)]">
                WELCOME TO MY SITE
              </div>

              <button
                onClick={() => navigate("/signup")}
                className="bg-[#ffb7d5] hover:bg-pink-400 text-slate-950 text-[9px] font-black px-3 py-1 border-2 border-slate-950 rounded-sm shadow-[2px_2px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
              >
                🚀 회원가입하기
              </button>
            </>
          )}
        </div>

        {/* 카드 영역: 스크롤 대신 남은 고정 높이를 꽉 채우고, 그 안에서 grid가 행 개수만큼 알아서 등분 */}
        <div className="flex-1 min-h-0 w-full overflow-hidden px-4 md:px-6 pt-9 sm:pt-10 md:pt-14 pb-4 md:pb-6 flex items-center justify-center">
          {/*
            모바일(grid): 2열로 욱여넣으면 카드가 작고 답답해 보여서 1열로 풀고, auto-rows-fr + h-full로
            남은 높이를 5줄이 알아서 나눠 갖게 함 → 가로로 길쭉한 리스트 줄 형태(DashboardCard가 md 미만에선 flex-row)
            데스크탑(md~, flex): 컨테이너 폭에 맞춰 카드를 억지로 늘리거나 줄이지 않고, 카드를 고정 크기(DashboardCard의 md:w-*)로
            둔 채 justify-center로 묶음 전체를 가운데 정렬 → 카드 5개가 필요한 만큼만 폭을 차지해서 좌우 여백이 과하게 넓어지지 않음
          */}
          <div className="grid md:flex grid-cols-1 md:flex-wrap auto-rows-fr gap-3 sm:gap-4 md:gap-6 w-full h-full md:h-auto max-h-full items-center justify-center">
            {menuRoutes.map((route) => (
              <DashboardCard key={route.path} routePath={route.path || "/"} meta={route.handle as RouteHandleMeta} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
