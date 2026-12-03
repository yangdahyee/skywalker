// 월간 히트맵 달력: 날짜 칸의 진하기 = 그날 공부량 (단일 색상 명암 단계). 칸을 누르면 그날의 일간 통계로 이동.
import { useMemo } from "react"
import { getMonthGridDays } from "../../utils/date"
import { formatHM, formatShortHM } from "../../utils/studyStats"
import { useChartTooltip } from "./useChartTooltip"

const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"]

// 공부량 단계 (시간 기준) — 0 / ~1h / 1~3h / 3~5h / 5h+
const LEVELS = [
  { minSec: 5 * 3600, className: "bg-[#1A3A4B] text-[#FFFDF9]", label: "5h+" },
  { minSec: 3 * 3600, className: "bg-[#1A3A4B]/70 text-[#FFFDF9]", label: "3h" },
  { minSec: 1 * 3600, className: "bg-[#1A3A4B]/40 text-[#1A3A4B]", label: "1h" },
  { minSec: 1, className: "bg-[#1A3A4B]/15 text-[#1A3A4B]", label: "~1h" },
]
const EMPTY_CLASS = "bg-[#B0CDE2]/15 text-[#1A3A4B]/50"

const levelClass = (sec: number) => LEVELS.find((level) => sec >= level.minSec)?.className ?? EMPTY_CLASS

interface MonthlyHeatmapProps {
  year: number
  month: number
  dailyTotals: Map<string, number>
  goalOf: (dateKey: string) => number // 그날 적용된 목표(초), 0이면 목표 없음
  todayKey: string
  onSelectDay: (dateKey: string) => void
}

export default function MonthlyHeatmap({ year, month, dailyTotals, goalOf, todayKey, onSelectDay }: MonthlyHeatmapProps) {
  const { containerRef, bind, tooltip } = useChartTooltip()
  const cells = useMemo(() => getMonthGridDays(year, month), [year, month])

  return (
    <div ref={containerRef} className="relative flex flex-col gap-2">
      <div className="grid grid-cols-7 gap-1">
        {WEEKDAY_LABELS.map((label, index) => (
          <span key={label} className={`text-center text-[9px] font-black ${index === 0 ? "text-rose-700/70" : "text-[#1A3A4B]/50"}`}>
            {label}
          </span>
        ))}
        {cells.map((cell) => {
          const sec = cell.isCurrentMonth ? (dailyTotals.get(cell.dateKey) ?? 0) : 0
          const isToday = cell.dateKey === todayKey
          const goalSec = goalOf(cell.dateKey)
          const isGoalReached = goalSec > 0 && sec >= goalSec
          if (!cell.isCurrentMonth) return <div key={cell.dateKey} className="aspect-square md:aspect-[4/3]" />
          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => onSelectDay(cell.dateKey)}
              {...bind(
                <div>
                  <div>
                    {cell.date.getMonth() + 1}/{cell.date.getDate()} · {sec > 0 ? formatHM(sec) : "기록 없음"}
                  </div>
                  {goalSec > 0 && (
                    <div className="opacity-70">
                      목표 {formatHM(goalSec)} {isGoalReached ? "✓ 달성" : ""}
                    </div>
                  )}
                </div>,
              )}
              aria-label={`${cell.date.getDate()}일 ${formatHM(sec)}`}
              className={`relative aspect-square md:aspect-[4/3] rounded-[4px] flex flex-col items-start justify-between p-1 cursor-pointer transition-all hover:ring-2 hover:ring-[#4ECDC4] ${levelClass(sec)} ${
                isToday ? "ring-2 ring-[#F5A623]" : ""
              }`}
            >
              <span className="text-[9px] font-black leading-none">{cell.date.getDate()}</span>
              {isGoalReached && <span className="absolute top-0.5 right-1 text-[9px] font-black leading-none">✓</span>}
              {sec > 0 && <span className="hidden sm:block self-end text-[9px] font-bold tabular-nums leading-none">{formatShortHM(sec)}</span>}
            </button>
          )
        })}
      </div>

      {/* 범례: 명암 단계 */}
      <div className="flex items-center justify-end gap-1 text-[9px] font-bold text-[#1A3A4B]/60">
        <span>적음</span>
        <span className={`w-3 h-3 rounded-[2px] ${EMPTY_CLASS}`} />
        {[...LEVELS].reverse().map((level) => (
          <span key={level.label} title={level.label} className={`w-3 h-3 rounded-[2px] ${level.className}`} />
        ))}
        <span>많음 (1h · 3h · 5h)</span>
        <span className="ml-2">✓ 목표 달성</span>
      </div>
      {tooltip}
    </div>
  )
}
