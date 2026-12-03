// 하루 목표 입력 폼 — 통계의 GoalPanel과 공부 스톱워치의 목표 설정 창이 함께 쓴다.
// 두 화면의 입력 방식·규칙("오늘부터 적용")이 어긋나지 않도록 폼은 이 컴포넌트 한 곳에만 둔다.
import { useState } from "react"

const PRESET_HOURS = [2, 4, 6, 8, 10]
const MINUTE_OPTIONS = [0, 10, 20, 30, 40, 50]

interface GoalEditorProps {
  initialGoalSec: number // 오늘 적용 중인 목표 (폼 초기값, 0이면 목표 없음)
  todayLabel: string
  isSaving: boolean
  onSave: (goalSec: number) => void
  onCancel: () => void
}

export default function GoalEditor({ initialGoalSec, todayLabel, isSaving, onSave, onCancel }: GoalEditorProps) {
  // 편집을 열 때마다 새로 마운트되므로, 초기값은 useState 초기화 함수로 한 번만 계산
  const [hours, setHours] = useState(() => Math.floor(initialGoalSec / 3600))
  const [minutes, setMinutes] = useState(() => Math.round((initialGoalSec % 3600) / 600) * 10)
  const goalSec = hours * 3600 + minutes * 60

  return (
    <div className="flex flex-col gap-3 text-[#1A3A4B]">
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
        {initialGoalSec > 0 ? (
          <button onClick={() => onSave(0)} disabled={isSaving} className="text-[10px] font-bold text-[#1A3A4B]/40 hover:text-red-600 cursor-pointer disabled:opacity-40">
            목표 없애기
          </button>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2">
          <button onClick={onCancel} className="text-[10px] font-bold px-3 py-1.5 border border-[#1A3A4B] rounded-md hover:bg-[#1A3A4B]/10 cursor-pointer">
            취소
          </button>
          <button
            onClick={() => onSave(goalSec)}
            disabled={isSaving || goalSec === 0}
            className="text-[10px] font-black px-3 py-1.5 border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] rounded-md hover:bg-[#254F66] cursor-pointer disabled:opacity-40"
          >
            {isSaving ? "저장 중..." : "저장"}
          </button>
        </div>
      </div>
    </div>
  )
}
