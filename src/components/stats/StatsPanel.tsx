import type { ReactNode } from "react"

// 카드 모서리 브래킷 장식 (Todo/Focus 페이지와 같은 데이터패드 톤)
const CornerBrackets = () => (
  <>
    <div className="absolute top-1.5 left-1.5 w-2 h-2 border-t border-l border-[#1A3A4B]/40 pointer-events-none" />
    <div className="absolute top-1.5 right-1.5 w-2 h-2 border-t border-r border-[#1A3A4B]/40 pointer-events-none" />
    <div className="absolute bottom-1.5 left-1.5 w-2 h-2 border-b border-l border-[#1A3A4B]/40 pointer-events-none" />
    <div className="absolute bottom-1.5 right-1.5 w-2 h-2 border-b border-r border-[#1A3A4B]/40 pointer-events-none" />
  </>
)

interface StatsPanelProps {
  title: string
  aside?: ReactNode
  className?: string
  children: ReactNode
}

export default function StatsPanel({ title, aside, className = "", children }: StatsPanelProps) {
  return (
    <section className={`relative border-2 border-[#1A3A4B] bg-[#FFFDF9] rounded-md p-4 shadow-[5px_5px_0px_rgba(26,58,75,0.8)] flex flex-col ${className}`}>
      <CornerBrackets />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-2.5 border-b-2 border-x-2 border-[#1A3A4B] bg-[#B0CDE2]/80 rounded-b-xs pointer-events-none" />
      <div className="shrink-0 flex items-center justify-between gap-2 border-b-2 border-[#1A3A4B]/15 pb-2 mb-3">
        <h2 className="text-xs font-black tracking-[0.2em] uppercase text-[#1A3A4B]">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

interface StatTileProps {
  label: string
  value: string
  sub?: ReactNode
}

// 숫자 하나가 주인공인 지표 카드 (총 공부시간, 연속 공부일 등)
export function StatTile({ label, value, sub }: StatTileProps) {
  return (
    <div className="relative border-2 border-[#1A3A4B] bg-[#FFFDF9] rounded-md px-3 py-2.5 shadow-[3px_3px_0px_rgba(26,58,75,0.8)] flex flex-col gap-0.5 min-w-0">
      <span className="text-[10px] font-black tracking-wider text-[#1A3A4B]/60">{label}</span>
      <span className="text-lg md:text-xl font-black tabular-nums tracking-tight truncate">{value}</span>
      {sub && <span className="text-[10px] font-bold text-[#1A3A4B]/50 truncate">{sub}</span>}
    </div>
  )
}
