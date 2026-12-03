// 공부 모드 공통 탭 바 — 공부 모드 페이지들(스톱워치/통계/플래너/집중/습관)을 하나의 앱처럼 오가게 한다.
// 각 페이지 헤더 바로 아래에 같은 모양으로 붙여서, 메뉴 모달을 거치지 않고 한 번에 이동할 수 있게 한다.
import { NavLink } from "react-router-dom"

const STUDY_TABS = [
  { to: "/study-stopwatch", icon: "⏱", label: "스톱워치" },
  { to: "/stats", icon: "📊", label: "통계" },
  { to: "/todo", icon: "📝", label: "플래너" },
  { to: "/focus", icon: "🎯", label: "집중 타이머" },
  { to: "/habittracker", icon: "📷", label: "습관" },
]

export default function StudyNav() {
  return (
    <nav aria-label="공부 모드 메뉴" className="relative z-30 w-full shrink-0 border-b-2 border-[#1A3A4B] bg-[#1A3A4B]">
      <div className="max-w-7xl w-full mx-auto px-1 md:px-5 flex items-stretch gap-1 overflow-x-auto holonet-scrollbar">
        {STUDY_TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              `shrink-0 flex items-center gap-1.5 px-3 py-2 text-[11px] font-black tracking-wider font-mono border-b-[3px] transition-colors ${
                isActive ? "border-[#4ECDC4] text-[#FFFDF9]" : "border-transparent text-[#B0CDE2]/70 hover:text-[#FFFDF9]"
              }`
            }
          >
            <span aria-hidden>{tab.icon}</span>
            {tab.label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
