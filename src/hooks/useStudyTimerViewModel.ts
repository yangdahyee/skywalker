import { useEffect } from "react"
import { useStudyTimerStore } from "../store/useStudyTimerStore"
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

export function useStudyTimerViewModel() {
  const swTime = useStudyTimerStore((state) => state.swTime)
  const swRunning = useStudyTimerStore((state) => state.swRunning)
  const studyDateKey = useStudyTimerStore((state) => state.studyDateKey)
  const subject = useStudyTimerStore((state) => state.subject)
  const pendingSegments = useStudyTimerStore((state) => state.pendingSegments)
  const segmentStart = useStudyTimerStore((state) => state.segmentStart)
  const baseMs = useStudyTimerStore((state) => state.baseMs)
  const startTimer = useStudyTimerStore((state) => state.startTimer)
  const stopTimer = useStudyTimerStore((state) => state.stopTimer)
  const setSubject = useStudyTimerStore((state) => state.setSubject)
  const syncDay = useStudyTimerStore((state) => state.syncDay)

  // 화면을 켜둔 채 멈춰 있다가 05:00을 넘기는 경우에도 표시값이 새 공부일 0으로 넘어가도록 주기적으로 확인
  useEffect(() => {
    syncDay()
    const interval = window.setInterval(syncDay, DAY_CHECK_INTERVAL_MS)
    return () => window.clearInterval(interval)
  }, [syncDay])

  // 진행 중 구간의 경과 시간 — Date.now()를 렌더에서 직접 부르지 않고, 스토어가 10ms마다 갱신하는 swTime에서 역산한다
  const liveMs = swRunning && segmentStart != null ? Math.max(0, swTime - baseMs) : 0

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
    startTimer,
    stopTimer,
    pendingSegments,
    pendingCount: pendingSegments.length,
    // 과목별 오늘 시간/미니 타임라인에 쓰는 "지금 돌고 있는 구간"
    liveSegment: swRunning && segmentStart != null ? { startMs: segmentStart, endMs: segmentStart + liveMs, category: subject } : null,
  }
}
