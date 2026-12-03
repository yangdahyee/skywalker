// 하루 목표 패널 — 일간: 그날 목표 대비 진행도 / 주간·월간: 목표 달성일 수. 수정하면 "오늘부터" 적용된다.
import { useState } from "react"
import { formatHM } from "../../utils/studyStats"
import StatsPanel from "./StatsPanel"
import GoalEditor from "./GoalEditor"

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

  return (
    <StatsPanel
      title="DAILY_GOAL"
      aside={
        !isEditing && (
          <button onClick={() => setIsEditing(true)} className="text-[9px] font-bold text-[#1A3A4B]/50 hover:text-[#1A3A4B] underline cursor-pointer">
            {currentGoalSec > 0 ? "목표 수정" : "목표 설정"}
          </button>
        )
      }
    >
      {isEditing ? (
        <GoalEditor
          initialGoalSec={currentGoalSec}
          todayLabel={todayLabel}
          isSaving={isSaving}
          onSave={(goalSec) => onSave(goalSec, () => setIsEditing(false))}
          onCancel={() => setIsEditing(false)}
        />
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
