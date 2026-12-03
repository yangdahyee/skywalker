// 스터디 플래너식 타임테이블: 05시~익일 04시를 1시간 1줄로, 한 줄을 10분 칸 6개로 나눠 공부한 구간을 과목 색으로 칠한다.
import { DAY_START_HOUR } from "../../utils/date"
import { formatClockTime, formatHM, type TimetableBar } from "../../utils/studyStats"
import type { CategoryColorOption } from "../../utils/categoryColor"
import { useChartTooltip } from "./useChartTooltip"

interface StudyTimetableProps {
  rows: TimetableBar[][]
  colorOf: (category: string | null) => CategoryColorOption
  nowHourIndex: number | null // 오늘을 보고 있을 때 현재 시각 줄 강조
}

export default function StudyTimetable({ rows, colorOf, nowHourIndex }: StudyTimetableProps) {
  const { containerRef, bind, tooltip } = useChartTooltip()

  return (
    <div ref={containerRef} className="relative flex flex-col">
      {/* 10분 눈금 머리글 */}
      <div className="flex items-center pl-8 pb-1">
        {[0, 10, 20, 30, 40, 50].map((minute) => (
          <span key={minute} className="flex-1 text-[8px] font-bold text-[#1A3A4B]/40 tabular-nums">
            {minute}
          </span>
        ))}
      </div>

      <div className="flex flex-col border-t border-[#1A3A4B]/15">
        {rows.map((bars, index) => {
          const hour = (DAY_START_HOUR + index) % 24
          const isNow = nowHourIndex === index
          return (
            <div key={index} className={`flex items-stretch h-[18px] border-b border-[#1A3A4B]/10 ${isNow ? "bg-[#4ECDC4]/15" : ""}`}>
              <span className={`w-8 shrink-0 text-[9px] tabular-nums flex items-center ${isNow ? "font-black text-[#1A3A4B]" : "font-bold text-[#1A3A4B]/50"}`}>
                {String(hour).padStart(2, "0")}
              </span>
              <div className="relative flex-1">
                {/* 10분 칸 구분선 (배경 격자) */}
                <div className="absolute inset-0 grid grid-cols-6 pointer-events-none">
                  {Array.from({ length: 6 }, (_, cell) => (
                    <div key={cell} className="border-l border-[#1A3A4B]/10" />
                  ))}
                </div>
                {bars.map((bar) => {
                  const color = colorOf(bar.category)
                  return (
                    <div
                      key={bar.key}
                      {...bind(
                        <>
                          <div>{bar.category ?? "미분류"}</div>
                          <div className="opacity-70">
                            {formatClockTime(bar.startMs)}–{formatClockTime(bar.endMs)} · {formatHM(Math.round((bar.endMs - bar.startMs) / 1000))}
                          </div>
                        </>,
                      )}
                      className={`absolute top-[3px] bottom-[3px] rounded-[3px] ${color.dot} hover:brightness-110`}
                      style={{ left: `${bar.leftPct}%`, width: `max(2px, calc(${bar.widthPct}% - 1px))` }}
                    />
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
      {tooltip}
    </div>
  )
}
