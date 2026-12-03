// src/stores/useTimerStore.ts
// 스톱워치 = "오늘(오전 5시 기준) 공부 누적 시간" 계기판.
// - START~STOP 연속 구간 하나하나를 아웃박스(pendingSegments)에 쌓고, useStudyLogSync가 로그인 상태일 때 서버로 올린다.
// - 05:00 경계를 지나면 진행 중인 구간을 경계에서 잘라 어제/오늘로 나눠 기록하고, 표시값은 새 공부일 기준으로 다시 시작한다.
import { create } from "zustand"
import { persist } from "zustand/middleware"
import { splitByStudyDay, toStudyDateKey } from "../utils/date"
import type { PendingStudySegment } from "../types/studyLog"

const MIN_SEGMENT_MS = 1000 // 1초 미만 구간(버튼 연타 등)은 기록하지 않음
const MAX_PENDING = 500 // 비로그인 상태로 오래 쓰더라도 localStorage가 무한히 커지지 않도록 상한

interface TimerState {
  swTime: number // 화면 표시용: 현재 공부일 누적(ms) = baseMs + 진행 중 구간
  swRunning: boolean
  studyDateKey: string // swTime이 속한 공부일 ("YYYY-MM-DD", 05:00 기준)
  baseMs: number // 현재 공부일에 이미 끝난 구간들의 합
  segmentStart: number | null // 진행 중 구간의 시작 시각 (epoch ms) — 새로고침/탭 닫힘에도 유지되어 그 사이 시간도 정확히 계산됨
  subject: string | null // 지금 공부 중인 과목 (todo 카테고리 이름)
  pendingSegments: PendingStudySegment[] // 아웃박스: 서버 저장 대기 중인 구간

  startTimer: () => void
  stopTimer: () => void
  setSubject: (subject: string | null) => void
  syncDay: () => void // 멈춰 있는 동안 05:00이 지났으면 표시값을 새 공부일 0으로
  ackSegments: (clientIds: string[]) => void // 서버 저장이 확인된 구간을 아웃박스에서 제거
}

type TimerData = Pick<TimerState, "swTime" | "swRunning" | "studyDateKey" | "baseMs" | "segmentStart" | "subject" | "pendingSegments">

const createInitialData = (): TimerData => ({
  swTime: 0,
  swRunning: false,
  studyDateKey: toStudyDateKey(),
  baseMs: 0,
  segmentStart: null,
  subject: null,
  pendingSegments: [],
})

// 진행 중 구간 [segmentStart, endMs)를 닫는다: 05:00 경계로 쪼개 아웃박스에 넣고, 공부일 누적값(baseMs)을 갱신한 상태 조각을 반환
const closeSegment = (state: TimerData, endMs: number): Partial<TimerData> => {
  if (state.segmentStart == null) return {}

  let { studyDateKey, baseMs } = state
  const closed: PendingStudySegment[] = []

  for (const piece of splitByStudyDay(state.segmentStart, endMs)) {
    const duration = piece.endMs - piece.startMs
    // 새 공부일로 넘어간 조각이 나오면 누적값을 0부터 다시 센다 (YYYY-MM-DD는 문자열 비교로 순서 비교 가능)
    if (piece.studyDate > studyDateKey) {
      studyDateKey = piece.studyDate
      baseMs = 0
    }
    if (piece.studyDate === studyDateKey) baseMs += duration

    if (duration >= MIN_SEGMENT_MS) {
      closed.push({ clientId: crypto.randomUUID(), studyDate: piece.studyDate, category: state.subject, startedAt: piece.startMs, endedAt: piece.endMs })
    }
  }

  return { studyDateKey, baseMs, pendingSegments: [...state.pendingSegments, ...closed].slice(-MAX_PENDING) }
}

// 화면 갱신용 인터벌 (React 바깥에서 관리하므로 리렌더링과 무관)
let timerInterval: number | null = null

const stopTicking = () => {
  if (timerInterval) {
    window.clearInterval(timerInterval)
    timerInterval = null
  }
}

const tick = () => {
  const state = useTimerStore.getState()
  if (!state.swRunning || state.segmentStart == null) return
  const now = Date.now()

  // 돌아가는 도중 05:00을 넘었다면: 지금까지를 닫아(어제분/오늘분으로 나눠 저장) 같은 과목으로 새 구간을 바로 이어서 연다
  if (toStudyDateKey(now) !== state.studyDateKey) {
    useTimerStore.setState({ ...closeSegment(state, now), segmentStart: now })
  }

  const current = useTimerStore.getState()
  useTimerStore.setState({ swTime: current.baseMs + (now - (current.segmentStart ?? now)) })
}

const startTicking = () => {
  stopTicking()
  timerInterval = window.setInterval(tick, 10)
  tick()
}

export const useTimerStore = create<TimerState>()(
  persist(
    (set, get) => ({
      ...createInitialData(),

      startTimer: () => {
        if (get().swRunning) return // 중복 실행 방지
        get().syncDay()
        set({ swRunning: true, segmentStart: Date.now() })
        startTicking()
      },

      stopTimer: () => {
        const state = get()
        if (!state.swRunning) return
        stopTicking()
        const patch = closeSegment(state, Date.now())
        set({ ...patch, swRunning: false, segmentStart: null, swTime: patch.baseMs ?? state.baseMs })
      },

      // 공부 중에 과목을 바꾸면 그 시점에서 구간을 끊어, 과목별 시간이 섞이지 않게 한다
      setSubject: (subject) => {
        const state = get()
        if (state.subject === subject) return
        if (state.swRunning) {
          const now = Date.now()
          set({ ...closeSegment(state, now), segmentStart: now })
        }
        set({ subject })
      },

      syncDay: () => {
        const state = get()
        const today = toStudyDateKey()
        if (!state.swRunning && state.studyDateKey !== today) {
          set({ studyDateKey: today, baseMs: 0, swTime: 0 })
        }
      },

      ackSegments: (clientIds) => {
        const acked = new Set(clientIds)
        set((state) => ({ pendingSegments: state.pendingSegments.filter((segment) => !acked.has(segment.clientId)) }))
      },
    }),
    {
      name: "r2d2-timer-storage", // localStorage 키
      version: 1,
      // v0(단순 스톱워치: swTime/startTime만 저장)에서 넘어오면 공부일 기반 구조로 새로 시작
      migrate: (persisted, version) => (version < 1 ? createInitialData() : (persisted as TimerData)),
      partialize: (state): TimerData => ({
        swTime: state.swTime,
        swRunning: state.swRunning,
        studyDateKey: state.studyDateKey,
        baseMs: state.baseMs,
        segmentStart: state.segmentStart,
        subject: state.subject,
        pendingSegments: state.pendingSegments,
      }),
      // 새로고침 시: 돌던 타이머면 인터벌 재연결(닫혀 있던 동안의 시간도 segmentStart 기준으로 포함), 아니면 날짜만 맞춰준다.
      // localStorage 복원은 create() 도중 동기적으로 일어나 useTimerStore가 아직 할당 전일 수 있으므로 한 틱 미룬다.
      onRehydrateStorage: () => (state) => {
        if (!state) return
        window.setTimeout(() => {
          const current = useTimerStore.getState()
          if (current.swRunning && current.segmentStart != null) startTicking()
          else current.syncDay()
        }, 0)
      },
    },
  ),
)
