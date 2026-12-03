import { useEffect } from "react"
import { useTimerStore } from "../store/useTimerStore"
import { formatDisplayDate, parseDateKey } from "../utils/date"

const DAY_CHECK_INTERVAL_MS = 60 * 1000

// 시간 출력 포매터 (시:분:초.ms)
const formatSw = (time: number) => {
  const hours = Math.floor(time / 3600000)
    .toString()
    .padStart(2, "0")
  const min = Math.floor((time % 3600000) / 60000)
    .toString()
    .padStart(2, "0")
  const sec = Math.floor((time % 60000) / 1000)
    .toString()
    .padStart(2, "0")
  const ms = Math.floor((time % 1000) / 10)
    .toString()
    .padStart(2, "0")

  return `${hours}:${min}:${sec}.${ms}`
}

export function useTimerViewModel() {
  const swTime = useTimerStore((state) => state.swTime)
  const swRunning = useTimerStore((state) => state.swRunning)
  const studyDateKey = useTimerStore((state) => state.studyDateKey)
  const subject = useTimerStore((state) => state.subject)
  const pendingCount = useTimerStore((state) => state.pendingSegments.length)
  const startTimer = useTimerStore((state) => state.startTimer)
  const stopTimer = useTimerStore((state) => state.stopTimer)
  const setSubject = useTimerStore((state) => state.setSubject)
  const syncDay = useTimerStore((state) => state.syncDay)

  // 화면을 켜둔 채 멈춰 있다가 05:00을 넘기는 경우에도 표시값이 새 공부일 0으로 넘어가도록 주기적으로 확인
  useEffect(() => {
    syncDay()
    const interval = window.setInterval(syncDay, DAY_CHECK_INTERVAL_MS)
    return () => window.clearInterval(interval)
  }, [syncDay])

  return {
    timeDisplay: formatSw(swTime),
    swTime,
    swRunning,
    actionLabel: swRunning ? "STOP" : swTime > 0 ? "RESUME" : "START",
    handleAction: swRunning ? stopTimer : startTimer,
    studyDateKey,
    studyDateLabel: formatDisplayDate(parseDateKey(studyDateKey)),
    subject,
    setSubject,
    pendingCount,
  }
}
