// 주간 누적 막대: 요일별 총 공부시간을 과목 색으로 쌓는다. 값은 막대 위(캡)에, 세부는 호버 툴팁에.
import { formatHM, formatShortHM, type CategoryTotal } from "../../utils/studyStats"
import type { CategoryColorOption } from "../../utils/categoryColor"
import { useChartTooltip } from "./useChartTooltip"

export interface WeeklyBarDay {
  dateKey: string
  weekdayLabel: string
  dayLabel: string
  totals: CategoryTotal[]
  total: number
  goalSec: number // 그날 적용된 하루 목표 (0이면 표시 안 함)
}

interface WeeklyBarChartProps {
  days: WeeklyBarDay[]
  colorOf: (category: string | null) => CategoryColorOption
  todayKey: string
  onSelectDay: (dateKey: string) => void
}

const CHART_HEIGHT_PX = 180

export default function WeeklyBarChart({ days, colorOf, todayKey, onSelectDay }: WeeklyBarChartProps) {
  const { containerRef, bind, tooltip } = useChartTooltip()
  // 목표선도 차트 안에 들어오도록 막대/목표 중 큰 값을 기준으로 높이를 잡는다
  const maxTotal = Math.max(...days.map((day) => Math.max(day.total, day.goalSec)), 1)

  return (
    <div ref={containerRef} className="relative">
      {/* pt-5: 가장 높은 막대 위에도 값 라벨이 들어갈 자리 */}
      <div className="flex justify-around border-b border-[#1A3A4B]/30 pt-5" style={{ height: CHART_HEIGHT_PX }}>
        {days.map((day) => {
          const heightPct = (day.total / maxTotal) * 100
          const goalPct = (day.goalSec / maxTotal) * 100
          const isGoalReached = day.goalSec > 0 && day.total >= day.goalSec
          return (
            <button
              key={day.dateKey}
              type="button"
              onClick={() => onSelectDay(day.dateKey)}
              {...bind(
                <>
                  <div>
                    {day.dayLabel} ({day.weekdayLabel}) · {formatHM(day.total)}
                  </div>
                  {day.goalSec > 0 && (
                    <div className="opacity-70">
                      목표 {formatHM(day.goalSec)} {isGoalReached ? "✓ 달성" : ""}
                    </div>
                  )}
                  {day.totals.map((item) => (
                    <div key={item.category ?? "__none"} className="opacity-70">
                      {item.category ?? "미분류"} {formatHM(item.sec)}
                    </div>
                  ))}
                </>,
              )}
              aria-label={`${day.dayLabel} ${formatHM(day.total)}${day.goalSec > 0 ? ` 목표 ${formatHM(day.goalSec)}` : ""}`}
              className="group relative flex-1 h-full cursor-pointer"
            >
              {/* 막대 두께는 24px 상한, 위쪽 끝만 둥글게 / 과목 조각 사이 2px 틈 */}
              {day.total > 0 && (
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 flex flex-col-reverse gap-[2px] rounded-t-[4px] overflow-hidden group-hover:brightness-110 transition-all"
                  style={{ height: `${heightPct}%` }}
                >
                  {day.totals.map((item) => (
                    <div key={item.category ?? "__none"} className={colorOf(item.category).dot} style={{ flexGrow: item.sec, flexBasis: 0, minHeight: 2 }} />
                  ))}
                </div>
              )}
              {/* 그날의 목표선 */}
              {day.goalSec > 0 && <div className="absolute left-1/2 -translate-x-1/2 w-10 border-t-2 border-dashed border-[#F5A623]" style={{ bottom: `${goalPct}%` }} />}
              {day.total > 0 && (
                <span className="absolute left-1/2 -translate-x-1/2 text-[9px] font-black tabular-nums text-[#1A3A4B] whitespace-nowrap" style={{ bottom: `calc(${heightPct}% + 3px)` }}>
                  {isGoalReached ? "✓ " : ""}
                  {formatShortHM(day.total)}
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div className="flex justify-around pt-1.5">
        {days.map((day) => {
          const isToday = day.dateKey === todayKey
          return (
            <div key={day.dateKey} className={`flex-1 flex flex-col items-center text-[9px] tabular-nums ${isToday ? "font-black text-[#1A3A4B]" : "font-bold text-[#1A3A4B]/50"}`}>
              <span>{day.weekdayLabel}</span>
              <span className={isToday ? "bg-[#1A3A4B] text-[#B0CDE2] px-1 rounded-xs" : ""}>{day.dayLabel}</span>
            </div>
          )
        })}
      </div>
      {tooltip}
    </div>
  )
}
