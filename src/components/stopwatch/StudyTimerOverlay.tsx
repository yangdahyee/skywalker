// 스톱워치 전역 오버레이 — 스톱워치는 어느 페이지에 있든 돌아가므로, 관련 안내도 App 최상단에서 한 번만 띄운다.
// 1) "아직 공부 중?" 확인창 (깜빡 방지)  2) 무응답 자동 정지 안내  3) 하루 목표 달성 알림
import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { useStudyTimerStore, PRESENCE_CHECK_MS, PRESENCE_GRACE_MS } from "../../store/useStudyTimerStore"
import { useAuthStore } from "../../store/useAuthStore"
import { useFetchStudyGoals } from "../../hooks/queries/use-fetch-study-logs"
import { formatClockTime, formatHM, goalForDate } from "../../utils/studyStats"
import { fireSessionEndAlerts } from "../../utils/notify"

const formatCountdown = (ms: number) => {
  const totalSec = Math.max(0, Math.ceil(ms / 1000))
  return `${String(Math.floor(totalSec / 60)).padStart(2, "0")}:${String(totalSec % 60).padStart(2, "0")}`
}

function DialogFrame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 bg-[#1A3A4B]/60 z-[10000] backdrop-blur-xs flex items-center justify-center p-4 font-mono">
      <div role="alertdialog" aria-label={title} className="bg-[#FFFDF9] border-2 border-[#1A3A4B] rounded-md shadow-[8px_8px_0px_rgba(26,58,75,1)] w-full max-w-sm flex flex-col overflow-hidden text-[#1A3A4B]">
        <div className="bg-[#97BDD7] border-b-2 border-[#1A3A4B] px-4 py-3 font-black text-xs tracking-wider uppercase">{title}</div>
        <div className="p-5 flex flex-col gap-4">{children}</div>
      </div>
    </div>
  )
}

const primaryButton =
  "px-4 py-2 border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] text-xs font-black rounded-sm shadow-[3px_3px_0px_rgba(26,58,75,0.2)] hover:bg-[#254F66] hover:text-white active:translate-y-[1px] active:translate-x-[1px] active:shadow-none transition-all cursor-pointer"
const secondaryButton = "px-3 py-2 border border-[#1A3A4B] rounded-sm text-xs font-bold text-[#1A3A4B] hover:bg-[#1A3A4B]/10 active:scale-95 transition-all cursor-pointer"

function PresenceCheckDialog({ lastConfirmedAt }: { lastConfirmedAt: number }) {
  const confirmPresence = useStudyTimerStore((state) => state.confirmPresence)
  const stopTimerAt = useStudyTimerStore((state) => state.stopTimerAt)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [])

  const checkAt = lastConfirmedAt + PRESENCE_CHECK_MS
  const autoStopIn = checkAt + PRESENCE_GRACE_MS - now

  return (
    <DialogFrame title="🤖 R2-D2 : 아직 공부 중이에요?">
      <p className="text-xs font-semibold leading-relaxed text-[#2D4D5C]">
        {formatHM(PRESENCE_CHECK_MS / 1000)}째 쉬지 않고 측정 중이에요.
        <br />
        <span className="font-black text-[#1A3A4B]">{formatCountdown(autoStopIn)}</span> 안에 응답이 없으면 <span className="font-black">{formatClockTime(checkAt)}</span>까지만 기록하고 멈출게요.
      </p>
      <div className="flex items-center justify-end gap-2">
        <button onClick={() => stopTimerAt(checkAt)} className={secondaryButton}>
          {formatClockTime(checkAt)}까지만 기록
        </button>
        <button onClick={confirmPresence} className={primaryButton} autoFocus>
          계속 공부 중!
        </button>
      </div>
    </DialogFrame>
  )
}

export default function StudyTimerOverlay() {
  const navigate = useNavigate()
  const userId = useAuthStore((state) => state.user?.id)
  const swRunning = useStudyTimerStore((state) => state.swRunning)
  const presenceCheckDue = useStudyTimerStore((state) => state.presenceCheckDue)
  const lastConfirmedAt = useStudyTimerStore((state) => state.lastConfirmedAt)
  const autoStopNotice = useStudyTimerStore((state) => state.autoStopNotice)
  const dismissAutoStopNotice = useStudyTimerStore((state) => state.dismissAutoStopNotice)
  const studyDateKey = useStudyTimerStore((state) => state.studyDateKey)

  // ------------------------------ 목표 달성 알림 ------------------------------
  const { data: goals } = useFetchStudyGoals(userId)
  const goalSec = goals ? goalForDate(goals, studyDateKey) : 0
  // swTime은 10ms마다 바뀌지만, boolean으로 좁혀서 구독하므로 달성 여부가 바뀔 때만 리렌더된다
  const isGoalReached = useStudyTimerStore((state) => goalSec > 0 && state.swTime >= goalSec * 1000)
  const goalWatchRef = useRef<{ key: string; reached: boolean } | null>(null)

  useEffect(() => {
    const key = `${studyDateKey}:${goalSec}`
    const prev = goalWatchRef.current
    goalWatchRef.current = { key, reached: isGoalReached }
    // 날짜나 목표가 바뀐 직후(목표 로딩 완료 포함)는 "이미 달성된 상태"를 새로 알게 된 것일 뿐이므로 축하하지 않는다
    if (!prev || prev.key !== key) return
    if (!prev.reached && isGoalReached && swRunning) {
      toast.success(`🎯 오늘 목표 ${formatHM(goalSec)} 달성! 포스가 함께하길.`, { duration: 6000 })
      fireSessionEndAlerts("🎯 오늘 목표 달성!", `${formatHM(goalSec)}을 채웠어요.`)
    }
  }, [isGoalReached, studyDateKey, goalSec, swRunning])

  if (swRunning && presenceCheckDue && lastConfirmedAt != null) {
    return <PresenceCheckDialog lastConfirmedAt={lastConfirmedAt} />
  }

  if (autoStopNotice) {
    return (
      <DialogFrame title="⏸ 스톱워치 자동 정지">
        <p className="text-xs font-semibold leading-relaxed text-[#2D4D5C]">
          확인 요청에 응답이 없어서 <span className="font-black text-[#1A3A4B]">{formatClockTime(autoStopNotice.stoppedAt)}</span>까지만 기록하고 멈췄어요.
          <br />
          실제로 더 공부했다면 통계에서 기록을 고칠 수 있어요.
        </p>
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={() => {
              dismissAutoStopNotice()
              navigate("/stats")
            }}
            className={secondaryButton}
          >
            기록 고치러 가기
          </button>
          <button onClick={dismissAutoStopNotice} className={primaryButton} autoFocus>
            확인
          </button>
        </div>
      </DialogFrame>
    )
  }

  return null
}
