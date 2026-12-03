// 하루 목표 패널 — 일간: 그날 목표 대비 진행도 / 주간·월간: 목표 달성일 수. 수정하면 "오늘부터" 적용된다.
import { useState } from "react"
import { formatHM } from "../../utils/studyStats"
import StatsPanel from "./StatsPanel"

const PRESET_HOURS = [2, 4, 6, 8, 10]
const MINUTE_OPTIONS = [0, 10, 20, 30, 40, 50]

type GoalSummary = { mode: "day"; goalSec: number; studiedSec: number } | { mode: "period"; achievedDays: number; goalDays: number }

interface GoalPanelProps {
  currentGoalSec: number // 오늘 적용 중인 목표 (수정 폼 초기값)
  todayLabel: string
  summary: GoalSummary
  isSaving: boolean
  onSave: (goalSec: number, onDone: () => void) => void
}

// 진행 게이지: 채움은 진한 남색, 빈 트랙은 같은 색의 옅은 단계 / 달성 시 앰버
function Meter({ pct, isDone }: { pct: number; isDone: boolean }) {
  return (
    <div className="h-2.5 w-full rounded-full bg-[#1A3A4B]/10 overflow-hidden">
      <div className={`h-full rounded-full transition-[width] duration-500 ${isDone ? "bg-[#F5A623]" : "bg-[#1A3A4B]"}`} style={{ width: `${Math.min(100, pct)}%` }} />
    </div>
  )
}

export default function GoalPanel({ currentGoalSec, todayLabel, summary, isSaving, onSave }: GoalPanelProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [hours, setHours] = useState(0)
  const [minutes, setMinutes] = useState(0)

  const openEditor = () => {
    setHours(Math.floor(currentGoalSec / 3600))
    setMinutes(Math.round((currentGoalSec % 3600) / 600) * 10)
    setIsEditing(true)
  }

  const handleSave = (goalSec: number) => onSave(goalSec, () => setIsEditing(false))

  return (
    <StatsPanel
      title="DAILY_GOAL"
      aside={
        !isEditing && (
          <button onClick={openEditor} className="text-[9px] font-bold text-[#1A3A4B]/50 hover:text-[#1A3A4B] underline cursor-pointer">
            {currentGoalSec > 0 ? "목표 수정" : "목표 설정"}
          </button>
        )
      }
    >
      {isEditing ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-1.5">
            {PRESET_HOURS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setHours(preset)
                  setMinutes(0)
                }}
                className={`text-[11px] font-black px-2.5 py-1 rounded-md border-2 transition-all cursor-pointer ${
                  hours === preset && minutes === 0 ? "bg-[#1A3A4B] text-[#B0CDE2] border-[#1A3A4B]" : "bg-[#B0CDE2]/20 border-[#1A3A4B]/40 hover:border-[#1A3A4B]"
                }`}
              >
                {preset}시간
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-[11px] font-bold">
            <input
              type="number"
              min={0}
              max={23}
              value={hours}
              onChange={(e) => setHours(Math.min(23, Math.max(0, Number(e.target.value) || 0)))}
              aria-label="목표 시간(시)"
              className="w-14 bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md px-2 py-1 text-center focus:outline-none focus:bg-[#FFFDF9]"
            />
            <span>시간</span>
            <select
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
              aria-label="목표 시간(분)"
              className="bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md px-2 py-1 focus:outline-none focus:bg-[#FFFDF9]"
            >
              {MINUTE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <span>분</span>
          </div>
          <p className="text-[9px] font-bold text-[#1A3A4B]/50 leading-relaxed">오늘({todayLabel})부터 적용돼요. 지난 날짜는 그때의 목표로 계속 판정돼요.</p>
          <div className="flex items-center justify-between gap-2">
            <button onClick={() => handleSave(0)} disabled={isSaving} className="text-[10px] font-bold text-[#1A3A4B]/40 hover:text-red-600 cursor-pointer disabled:opacity-40">
              목표 없애기
            </button>
            <div className="flex items-center gap-2">
              <button onClick={() => setIsEditing(false)} className="text-[10px] font-bold px-3 py-1.5 border border-[#1A3A4B] rounded-md hover:bg-[#1A3A4B]/10 cursor-pointer">
                취소
              </button>
              <button
                onClick={() => handleSave(hours * 3600 + minutes * 60)}
                disabled={isSaving || hours * 3600 + minutes * 60 === 0}
                className="text-[10px] font-black px-3 py-1.5 border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] rounded-md hover:bg-[#254F66] cursor-pointer disabled:opacity-40"
              >
                {isSaving ? "저장 중..." : "저장"}
              </button>
            </div>
          </div>
        </div>
      ) : summary.mode === "day" ? (
        summary.goalSec > 0 ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between text-[11px] font-bold">
              <span>
                <span className="text-base font-black tabular-nums">{formatHM(summary.studiedSec)}</span> / {formatHM(summary.goalSec)}
              </span>
              <span className="font-black tabular-nums">{Math.floor((summary.studiedSec / summary.goalSec) * 100)}%</span>
            </div>
            <Meter pct={(summary.studiedSec / summary.goalSec) * 100} isDone={summary.studiedSec >= summary.goalSec} />
            <span className="text-[10px] font-bold text-[#1A3A4B]/60">
              {summary.studiedSec >= summary.goalSec ? `✓ 목표 달성! (+${formatHM(summary.studiedSec - summary.goalSec)})` : `남은 시간 ${formatHM(summary.goalSec - summary.studiedSec)}`}
            </span>
          </div>
        ) : (
          <div className="py-3 text-[11px] font-bold text-[#1A3A4B]/50 text-center">이 날엔 목표가 없었어요.</div>
        )
      ) : summary.goalDays > 0 ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between text-[11px] font-bold">
            <span>
              목표 달성일 <span className="text-base font-black tabular-nums">{summary.achievedDays}</span> / {summary.goalDays}일
            </span>
            <span className="font-black tabular-nums">{Math.round((summary.achievedDays / summary.goalDays) * 100)}%</span>
          </div>
          <Meter pct={(summary.achievedDays / summary.goalDays) * 100} isDone={summary.achievedDays === summary.goalDays} />
        </div>
      ) : (
        <div className="py-3 text-[11px] font-bold text-[#1A3A4B]/50 text-center">이 기간엔 목표가 없었어요.</div>
      )}
    </StatsPanel>
  )
}
