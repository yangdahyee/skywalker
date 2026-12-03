// 과목별 비율: 상단 분할 막대(전체 중 비중) + 과목 목록(색 점 · 이름 · 시간 · %) — 목록이 범례이자 표 역할을 겸한다.
import { formatHM, type CategoryTotal } from "../../utils/studyStats"
import type { CategoryColorOption } from "../../utils/categoryColor"

interface SubjectBreakdownProps {
  totals: CategoryTotal[]
  colorOf: (category: string | null) => CategoryColorOption
}

export default function SubjectBreakdown({ totals, colorOf }: SubjectBreakdownProps) {
  const grandTotal = totals.reduce((sum, item) => sum + item.sec, 0)

  if (grandTotal === 0) {
    return <div className="flex-1 flex items-center justify-center py-8 text-xs font-bold text-[#1A3A4B]/40 text-center">이 기간엔 공부 기록이 없어요.</div>
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-3 w-full gap-[2px] rounded-[4px] overflow-hidden">
        {totals.map((item) => (
          <div key={item.category ?? "__none"} className={colorOf(item.category).dot} style={{ flexGrow: item.sec, flexBasis: 0 }} />
        ))}
      </div>

      <ul className="flex flex-col gap-2">
        {totals.map((item) => {
          const pct = Math.round((item.sec / grandTotal) * 100)
          return (
            <li key={item.category ?? "__none"} className="flex items-center gap-2 text-[11px]">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${colorOf(item.category).dot}`} />
              <span className="font-bold truncate min-w-0 flex-1">{item.category ?? "미분류"}</span>
              <span className="font-black tabular-nums shrink-0">{formatHM(item.sec)}</span>
              <span className="w-9 text-right font-bold tabular-nums text-[#1A3A4B]/50 shrink-0">{pct}%</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
