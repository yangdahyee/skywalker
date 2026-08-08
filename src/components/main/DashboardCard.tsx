// src/components/main/DashboardCard.tsx
import { useNavigate } from "react-router-dom"
import OrbitPlanet from "./OrbitPlanet"
import type { RouteHandleMeta } from "../../routes"
import { useAuthStore } from "../../store/useAuthStore"

interface DashboardCardProps {
  routePath: string
  meta: RouteHandleMeta
}

export default function DashboardCard({ routePath, meta }: DashboardCardProps) {
  const navigate = useNavigate()
  const { isLoggedIn } = useAuthStore()

  // 로그인 전용 모듈은 진입 자체를 막아서, 페이지 트랜지션이 두 번(모듈 → /login) 겹쳐 재생되는 것을 방지
  const handleClick = () => {
    if (meta.requiresAuth && !isLoggedIn) {
      navigate("/login")
      return
    }
    navigate(routePath || "/")
  }

  return (
    <div
      onClick={handleClick}
      className="group/panel flex flex-row md:flex-col items-center justify-start md:justify-center gap-3 md:gap-0.5 p-3 sm:p-4 md:p-4 relative select-none transition-all duration-300 w-full h-full md:h-auto md:w-40 md:aspect-4/5 max-h-full overflow-hidden cursor-pointer"
    >
      {/* 1. 배경 장식: 상시 은은한 가이드라인 (Hover 시 네온 인디고 및 인쇄 광원 증폭) */}
      <div className="absolute inset-0 border border-indigo-500/15 bg-indigo-500/[0.01] rounded-xl pointer-events-none transition-all duration-300 group-hover/panel:border-indigo-500/40 group-hover/panel:bg-indigo-500/[0.04] group-hover/panel:shadow-[inset_0_0_12px_rgba(99,102,241,0.12)]" />

      {/* 상태 배지: 모듈별 색상(statusColorClass)로 카드 간 시각적 구분을 줌 */}
      {meta.status && (
        <span className={`absolute top-1.5 right-1.5 sm:top-2 sm:right-2 z-10 text-[7px] sm:text-[8px] font-black tracking-widest uppercase px-1 sm:px-1.5 py-0.5 rounded-sm ${meta.statusColorClass || "bg-slate-100 text-slate-700"}`}>
          {meta.status}
        </span>
      )}

      {/* 2. 행성 아이콘 존: 카드 셀이 줄어들면 아이콘도 함께 줄어들도록 breakpoint별 크기 조절 */}
      <div className="relative z-10 p-0.5 sm:p-1 md:p-2 shrink-0 transition-transform duration-300 ease-out group-hover/panel:-translate-y-1">
        {/* 상시 작동 백그라운드 홀로그램 아우라 -> Hover 시 2xl 및 인디고 컬러 증폭 */}
        <div className="absolute inset-0 bg-indigo-500/10 rounded-full blur-xl animate-pulse duration-[4000ms] transition-all group-hover/panel:bg-indigo-400/25 group-hover/panel:blur-2xl" />
        <OrbitPlanet to={routePath || "/"} label="" iconClassName="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16" />
      </div>
      {/* 3. 테크니컬 모듈 텍스트 레이아웃: 모바일은 아이콘 옆에 왼쪽 정렬(리스트 줄), 데스크탑은 아이콘 아래 가운데 정렬(타일) */}
      <div className="text-left md:text-center z-10 min-w-0 flex-1 md:w-full">
        {/* 센터 미세 데코 라인: 데스크탑 타일 레이아웃에서만, 호버 시 확장 */}
        <div className="hidden md:block w-6 h-px bg-indigo-500/40 mx-auto mb-1 md:mb-2 transition-all duration-300 group-hover/panel:w-12 group-hover/panel:bg-indigo-400" />
        <span className="text-sm md:text-sm font-black tracking-wider text-slate-800 transition-colors duration-200 group-hover/panel:text-indigo-600 block truncate">{meta.moduleName}</span>

        {/* 시스템 정보 코드 라벨: Hover 시 선명도 업그레이드 */}
        <span className="block text-[9px] font-mono font-bold tracking-widest text-indigo-400/50 uppercase mt-0.5 transition-all group-hover/panel:text-indigo-400/90 group-hover/panel:scale-105">
          {routePath.replace("/", "SYS_")}
        </span>
      </div>
    </div>
  )
}
