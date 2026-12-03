// src/store/useStudyTimerStore.ts
// 공부 모드 스톱워치(/study-stopwatch) = "오늘(오전 5시 기준) 공부 누적 시간" 계기판.
// (일반 모드의 단순 스톱워치는 별도 스토어 useTimerStore — 규칙이 다른 두 기능이라 상태를 섞지 않는다)
// - 집중 타이머(/focus)처럼 다른 화면에서 잰 공부 시간도 recordExternalSegment로 같은 아웃박스에 넣어 한 곳에서 합산된다.
// - START~STOP 연속 구간 하나하나를 아웃박스(pendingSegments)에 쌓고, useStudyLogSync가 로그인 상태일 때 서버로 올린다.
// - 05:00 경계를 지나면 진행 중인 구간을 경계에서 잘라 어제/오늘로 나눠 기록하고, 표시값은 새 공부일 기준으로 다시 시작한다.
// - 깜빡 방지: 마지막 응답 후 PRESENCE_CHECK_MS가 지나면 "아직 공부 중?"을 묻고, PRESENCE_GRACE_MS 안에 응답이 없으면
//   물어본 시점까지만 기록하고 자동 정지한다. 판단은 타이머 발화가 아니라 lastConfirmedAt 타임스탬프와의 차이로 하므로
//   탭이 백그라운드/절전/닫힘 상태였다가 돌아와도 같은 결과가 나온다.
import { create } from "zustand"
import { persist } from "zustand/middleware"
import { splitByStudyDay, toStudyDateKey } from "../utils/date"
import { fireSessionEndAlerts, requestNotificationPermission, unlockAudioContext } from "../utils/notify"
import type { PendingStudySegment } from "../types/studyLog"

const MIN_SEGMENT_MS = 1000 // 1초 미만 구간(버튼 연타 등)은 기록하지 않음
const MAX_PENDING = 500 // 비로그인 상태로 오래 쓰더라도 localStorage가 무한히 커지지 않도록 상한
export const PRESENCE_CHECK_MS = 2 * 60 * 60 * 1000 // 연속 2시간마다 "아직 공부 중?" 확인
export const PRESENCE_GRACE_MS = 10 * 60 * 1000 // 확인 후 10분 무응답이면 자동 정지

interface TimerState {
  swTime: number // 화면 표시용: 현재 공부일 누적(ms) = baseMs + 진행 중 구간
  swRunning: boolean
  studyDateKey: string // swTime이 속한 공부일 ("YYYY-MM-DD", 05:00 기준)
  baseMs: number // 현재 공부일에 이미 끝난 구간들의 합
  segmentStart: number | null // 진행 중 구간의 시작 시각 (epoch ms) — 새로고침/탭 닫힘에도 유지되어 그 사이 시간도 정확히 계산됨
  subject: string | null // 지금 공부 중인 과목 (todo 카테고리 이름)
  pendingSegments: PendingStudySegment[] // 아웃박스: 서버 저장 대기 중인 구간
  lastConfirmedAt: number | null // 사용자가 자리에 있다고 마지막으로 확인된 시각 (START, 과목 변경, "계속" 응답)
  presenceCheckDue: boolean // "아직 공부 중?" 확인창을 띄워야 하는 상태
  autoStopNotice: { stoppedAt: number } | null // 무응답 자동 정지 안내 (사용자가 닫을 때까지 유지)

  startTimer: () => void
  stopTimer: () => void
  stopTimerAt: (endMs: number) => void // 지정 시각까지만 기록하고 정지 (확인창의 "확인 시점까지만 기록")
  setSubject: (subject: string | null) => void
  confirmPresence: () => void
  dismissAutoStopNotice: () => void
  syncDay: () => void // 멈춰 있는 동안 05:00이 지났으면 표시값을 새 공부일 0으로
  ackSegments: (clientIds: string[]) => void // 서버 저장이 확인된 구간을 아웃박스에서 제거
  recordExternalSegment: (startMs: number, endMs: number, category: string | null) => void // 스톱워치 밖에서 잰 구간(집중 타이머 등)을 기록
}

type TimerData = Pick<
  TimerState,
  "swTime" | "swRunning" | "studyDateKey" | "baseMs" | "segmentStart" | "subject" | "pendingSegments" | "lastConfirmedAt" | "presenceCheckDue" | "autoStopNotice"
>

const createInitialData = (): TimerData => ({
  swTime: 0,
  swRunning: false,
  studyDateKey: toStudyDateKey(),
  baseMs: 0,
  segmentStart: null,
  subject: null,
  pendingSegments: [],
  lastConfirmedAt: null,
  presenceCheckDue: false,
  autoStopNotice: null,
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

// 정지 공통 처리: endMs까지 기록하고 멈춘 상태 조각을 반환
const buildStopPatch = (state: TimerData, endMs: number): Partial<TimerData> => {
  // 진행 중 구간 시작보다 앞선 시각으로는 자를 수 없으므로 하한을 둔다
  const safeEnd = Math.max(endMs, state.segmentStart ?? endMs)
  const patch = closeSegment(state, safeEnd)
  return { ...patch, swRunning: false, segmentStart: null, swTime: patch.baseMs ?? state.baseMs, lastConfirmedAt: null, presenceCheckDue: false }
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
  const state = useStudyTimerStore.getState()
  if (!state.swRunning || state.segmentStart == null) return
  const now = Date.now()

  // 1) 깜빡 방지 — 마지막 응답 시각 기준으로만 판단
  if (state.lastConfirmedAt != null) {
    const checkAt = state.lastConfirmedAt + PRESENCE_CHECK_MS
    if (now >= checkAt + PRESENCE_GRACE_MS) {
      // 응답 없음: 확인을 요청한 시점까지만 인정하고 정지 (그 뒤 시간은 자리에 없었을 가능성이 높음)
      stopTicking()
      useStudyTimerStore.setState({ ...buildStopPatch(state, checkAt), autoStopNotice: { stoppedAt: checkAt } })
      useStudyTimerStore.getState().syncDay()
      return
    }
    if (now >= checkAt && !state.presenceCheckDue) {
      useStudyTimerStore.setState({ presenceCheckDue: true })
      // 다른 탭/창에 가 있어도 알아챌 수 있도록 데스크탑 알림·진동·소리를 best-effort로 함께
      fireSessionEndAlerts("🤖 아직 공부 중이에요?", "응답이 없으면 10분 뒤 스톱워치가 자동으로 멈춰요.")
    }
  }

  // 2) 돌아가는 도중 05:00을 넘었다면: 지금까지를 닫아(어제분/오늘분으로 나눠 저장) 같은 과목으로 새 구간을 바로 이어서 연다
  if (toStudyDateKey(now) !== state.studyDateKey) {
    useStudyTimerStore.setState({ ...closeSegment(state, now), segmentStart: now })
  }

  // 3) 표시값 갱신
  const current = useStudyTimerStore.getState()
  useStudyTimerStore.setState({ swTime: current.baseMs + (now - (current.segmentStart ?? now)) })
}

const startTicking = () => {
  stopTicking()
  timerInterval = window.setInterval(tick, 10)
  tick()
}

export const useStudyTimerStore = create<TimerState>()(
  persist(
    (set, get) => ({
      ...createInitialData(),

      startTimer: () => {
        if (get().swRunning) return // 중복 실행 방지
        // 확인 알림(소리/데스크탑 알림)은 사용자 제스처 안에서 미리 권한/오디오를 열어둬야 나중에 울릴 수 있다
        requestNotificationPermission()
        unlockAudioContext()
        get().syncDay()
        const now = Date.now()
        set({ swRunning: true, segmentStart: now, lastConfirmedAt: now, presenceCheckDue: false, autoStopNotice: null })
        startTicking()
      },

      stopTimer: () => get().stopTimerAt(Date.now()),

      stopTimerAt: (endMs) => {
        const state = get()
        if (!state.swRunning) return
        stopTicking()
        set(buildStopPatch(state, Math.min(endMs, Date.now())))
        get().syncDay()
      },

      // 공부 중에 과목을 바꾸면 그 시점에서 구간을 끊어, 과목별 시간이 섞이지 않게 한다 (자리에 있다는 신호이기도 함)
      setSubject: (subject) => {
        const state = get()
        if (state.subject === subject) return
        if (state.swRunning) {
          const now = Date.now()
          set({ ...closeSegment(state, now), segmentStart: now, lastConfirmedAt: now, presenceCheckDue: false })
        }
        set({ subject })
      },

      confirmPresence: () => {
        if (!get().swRunning) return
        set({ lastConfirmedAt: Date.now(), presenceCheckDue: false })
      },

      dismissAutoStopNotice: () => set({ autoStopNotice: null }),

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

      // 스톱워치 바깥에서 끝난 구간을 아웃박스에 넣는다 — 서버 업로드·재시도·중복 방지는 스톱워치 구간과 똑같이 useStudyLogSync가 맡는다.
      // 오늘 공부일에 속한 부분은 스톱워치의 오늘 누적(baseMs)에도 더해, 큰 숫자와 과목별 합계가 어긋나지 않게 한다.
      recordExternalSegment: (startMs, endMs, category) => {
        get().syncDay()
        const state = get()
        const added: PendingStudySegment[] = []
        let baseMs = state.baseMs
        for (const piece of splitByStudyDay(startMs, endMs)) {
          const duration = piece.endMs - piece.startMs
          if (duration < MIN_SEGMENT_MS) continue
          added.push({ clientId: crypto.randomUUID(), studyDate: piece.studyDate, category, startedAt: piece.startMs, endedAt: piece.endMs })
          if (piece.studyDate === state.studyDateKey) baseMs += duration
        }
        if (added.length === 0) return
        set({
          pendingSegments: [...state.pendingSegments, ...added].slice(-MAX_PENDING),
          baseMs,
          // 돌고 있으면 다음 tick이 baseMs로 다시 계산하고, 멈춰 있으면 여기서 바로 반영
          ...(state.swRunning ? {} : { swTime: baseMs }),
        })
      },
    }),
    {
      // localStorage 키: 공부 스톱워치가 원래 /stopwatch였던 시절의 키를 그대로 유지 → 아직 서버에 안 올라간 기록(아웃박스) 보존
      name: "r2d2-timer-storage",
      version: 2,
      migrate: (persisted, version) => {
        // v0(단순 스톱워치: swTime/startTime만 저장) → 공부일 기반 구조로 새로 시작
        if (version < 1) return createInitialData()
        // v1 → v2: 깜빡 방지 필드 추가. 돌던 중이었다면 구간 시작 시각을 마지막 응답으로 간주
        const prev = persisted as TimerData
        if (version < 2) return { ...prev, lastConfirmedAt: prev.swRunning ? prev.segmentStart : null, presenceCheckDue: false, autoStopNotice: null }
        return prev
      },
      partialize: (state): TimerData => ({
        swTime: state.swTime,
        swRunning: state.swRunning,
        studyDateKey: state.studyDateKey,
        baseMs: state.baseMs,
        segmentStart: state.segmentStart,
        subject: state.subject,
        pendingSegments: state.pendingSegments,
        lastConfirmedAt: state.lastConfirmedAt,
        presenceCheckDue: state.presenceCheckDue,
        autoStopNotice: state.autoStopNotice,
      }),
      // 새로고침 시: 돌던 타이머면 인터벌 재연결(닫혀 있던 동안의 시간·무응답 자동 정지도 타임스탬프로 바로 계산됨), 아니면 날짜만 맞춰준다.
      // localStorage 복원은 create() 도중 동기적으로 일어나 useStudyTimerStore가 아직 할당 전일 수 있으므로 한 틱 미룬다.
      onRehydrateStorage: () => (state) => {
        if (!state) return
        window.setTimeout(() => {
          const current = useStudyTimerStore.getState()
          if (current.swRunning && current.segmentStart != null) startTicking()
          else current.syncDay()
        }, 0)
      },
    },
  ),
)
