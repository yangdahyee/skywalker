// src/pages/FocusTimerPage.tsx
import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useAuthStore } from "../store/useAuthStore"
import { useStudyTimerStore } from "../store/useStudyTimerStore"
import { toast } from "sonner"
import { useFetchCategories } from "../hooks/queries/use-fetch-categories"
import { useFetchFocusSessions } from "../hooks/queries/use-fetch-focus-sessions"
import { useCreateTodo, useToggleTodo } from "../hooks/mutations/use-todos-mutation"
import { useCreateFocusSession, useCompleteFocusSession, useUpdateFocusSession, useDeleteFocusSession } from "../hooks/mutations/use-focus-sessions-mutation"
import { useAlertDialog } from "../hooks/useAlertDialog"
import { toDateKey, addDays, formatDisplayDate, toStudyDateKey, getStudyDate } from "../utils/date"
import { getCategoryColor } from "../utils/categoryColor"
import { requestNotificationPermission, unlockAudioContext, fireSessionEndAlerts } from "../utils/notify"
import type { TodoCategory } from "../types/todos"
import type { FocusSession } from "../types/focusSession"
import MenuModal from "../components/common/MenuModal"
import AlertDialog from "../components/common/AlertDialog"
import StudyNav from "../components/study/StudyNav"

type Phase = "idle" | "running" | "reflecting"

const TARGET_PRESETS_MIN = [15, 25, 30, 45, 60]
const REFLECTION_SEC = 5 * 60

const formatClock = (sec: number) => {
  const safe = Math.max(0, Math.round(sec))
  const m = Math.floor(safe / 60)
  const s = safe % 60
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
}

const formatDurationLabel = (totalSec: number) => {
  const minutes = Math.round(totalSec / 60)
  const hours = Math.floor(minutes / 60)
  const remain = minutes % 60
  return hours > 0 ? `${hours}시간 ${remain}분` : `${remain}분`
}

// 카드 모서리 브래킷 장식 (TodoPage와 동일한 톤, 모듈 스코프에 선언)
const CornerBrackets = () => (
  <>
    <div className="absolute top-1.5 left-1.5 w-2 h-2 border-t border-l border-[#1A3A4B]/40 pointer-events-none" />
    <div className="absolute top-1.5 right-1.5 w-2 h-2 border-t border-r border-[#1A3A4B]/40 pointer-events-none" />
    <div className="absolute bottom-1.5 left-1.5 w-2 h-2 border-b border-l border-[#1A3A4B]/40 pointer-events-none" />
    <div className="absolute bottom-1.5 right-1.5 w-2 h-2 border-b border-r border-[#1A3A4B]/40 pointer-events-none" />
  </>
)

const StarRating = ({ value, onChange, readOnly }: { value: number | null; onChange?: (n: number) => void; readOnly?: boolean }) => (
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((n) => (
      <button
        key={n}
        type="button"
        disabled={readOnly}
        onClick={() => onChange?.(n)}
        className={`text-base leading-none transition-colors ${readOnly ? "cursor-default" : "cursor-pointer hover:text-[#F5A623]"} ${
          (value ?? 0) >= n ? "text-[#F5A623]" : "text-[#1A3A4B]/20"
        }`}
      >
        ★
      </button>
    ))}
  </div>
)

export default function FocusTimerPage() {
  const navigate = useNavigate()
  const { user, isLoggedIn, isLoading: isAuthLoading } = useAuthStore()
  const userId = user?.id
  const todayKey = toStudyDateKey() // 공부 모드 공통: 새벽 5시 전은 전날로 본다

  useEffect(() => {
    if (!isAuthLoading && !isLoggedIn) {
      navigate("/login")
    }
  }, [isAuthLoading, isLoggedIn, navigate])

  const { data: categories } = useFetchCategories(userId)
  const { mutate: createTodo } = useCreateTodo(userId, todayKey)
  const { mutate: toggleTodo } = useToggleTodo(userId, todayKey)
  const { mutate: createSession } = useCreateFocusSession(userId, todayKey)
  const { mutate: completeSession, isPending: isCompletingSession } = useCompleteFocusSession(userId, todayKey)

  // 진행 상태
  const [phase, setPhase] = useState<Phase>("idle")
  const [content, setContent] = useState("")
  const [selectedCategory, setSelectedCategory] = useState("")
  const [targetMinutes, setTargetMinutes] = useState(30)

  const [activeSessionId, setActiveSessionId] = useState<number | null>(null)
  const [activeTodoId, setActiveTodoId] = useState<number | null>(null)
  const [activeContent, setActiveContent] = useState("")
  const [targetSec, setTargetSec] = useState(0)
  const [remainingSec, setRemainingSec] = useState(0)
  const [actualDurationSec, setActualDurationSec] = useState<number | null>(null)

  // 회고 입력
  const [summaryText, setSummaryText] = useState("")
  const [rating, setRating] = useState<number | null>(null)
  const [tagsInput, setTagsInput] = useState("")
  const [reflectionRemainingSec, setReflectionRemainingSec] = useState(REFLECTION_SEC)

  const startTimeRef = useRef(0)
  const reflectionStartRef = useRef(0)
  // 공부 기록(study_logs) 연동용: 실제 시작 시각(epoch ms)·과목, 그리고 한 세션이 두 번 기록되지 않게 막는 표시
  const studyStartWallRef = useRef(0)
  const studyCategoryRef = useRef<string | null>(null)
  const isStudyRecordedRef = useRef(true)

  // 집중한 시간을 공부 기록에도 넣는다 → 공부 스톱워치의 오늘 합계·과목별 시간·통계에 함께 잡힘.
  // 회고 저장 여부와 상관없이 "집중이 끝난 순간"에 기록한다 (회고를 안 남기고 나가도 공부한 시간은 사실이므로).
  const recordFocusAsStudy = (durationSec: number) => {
    if (isStudyRecordedRef.current) return
    isStudyRecordedRef.current = true
    const startMs = studyStartWallRef.current
    useStudyTimerStore.getState().recordExternalSegment(startMs, startMs + durationSec * 1000, studyCategoryRef.current)
  }

  // 진행 중 카운트다운 (performance.now() 기준이라 백그라운드 탭에서도 정확)
  useEffect(() => {
    if (phase !== "running") return
    const tick = () => {
      const elapsed = (performance.now() - startTimeRef.current) / 1000
      const remaining = targetSec - elapsed
      if (remaining <= 0) {
        setRemainingSec(0)
        setActualDurationSec(targetSec)
        recordFocusAsStudy(targetSec)
        fireSessionEndAlerts("⏰ 집중 시간 종료!", `"${activeContent}" 세션이 끝났어요. 회고를 남겨보세요.`)
        setReflectionRemainingSec(REFLECTION_SEC)
        setPhase("reflecting")
      } else {
        setRemainingSec(remaining)
      }
    }
    const interval = setInterval(tick, 250)
    tick()
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  // 회고 5분 카운트다운
  useEffect(() => {
    if (phase !== "reflecting") return
    reflectionStartRef.current = performance.now()
    const tick = () => {
      const elapsed = (performance.now() - reflectionStartRef.current) / 1000
      const remaining = REFLECTION_SEC - elapsed
      setReflectionRemainingSec(Math.max(0, remaining))
    }
    const interval = setInterval(tick, 250)
    tick()
    return () => clearInterval(interval)
  }, [phase])

  // 회고 타이머가 0이 되면 현재 입력값 그대로 자동 저장
  useEffect(() => {
    if (phase === "reflecting" && reflectionRemainingSec <= 0) {
      handleSaveReflection()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reflectionRemainingSec, phase])

  // 기록(리더보드) 조회용 날짜 상태
  const [historyDate, setHistoryDate] = useState(() => getStudyDate())
  const historyDateKey = toDateKey(historyDate)
  const { data: sessions, isLoading: isSessionsLoading } = useFetchFocusSessions(userId, historyDateKey)
  const { mutate: updateSession } = useUpdateFocusSession(userId, historyDateKey)
  const { mutate: deleteSession } = useDeleteFocusSession(userId, historyDateKey)

  const [editingSessionId, setEditingSessionId] = useState<number | null>(null)
  const [editSummary, setEditSummary] = useState("")
  const [editRating, setEditRating] = useState<number | null>(null)
  const [editTags, setEditTags] = useState("")

  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { alertState, showConfirm, closeAlert } = useAlertDialog()

  if (isAuthLoading || !isLoggedIn) {
    return <div className="h-screen w-full bg-[#B2D0E5] flex items-center justify-center font-mono text-[#1A3A4B] text-xs font-bold tracking-widest">📟 AUTH_CHECKING...</div>
  }

  const resetToIdle = () => {
    setPhase("idle")
    setContent("")
    setSelectedCategory("")
    setActiveSessionId(null)
    setActiveTodoId(null)
    setActiveContent("")
    setActualDurationSec(null)
    setSummaryText("")
    setRating(null)
    setTagsInput("")
  }

  const handleStart = () => {
    if (!content.trim() || !userId) return

    requestNotificationPermission()
    unlockAudioContext()

    const trimmedContent = content.trim()
    const category = selectedCategory || null

    // 같은 시간이 스톱워치와 집중 타이머에 두 번 잡히지 않도록, 공부 스톱워치가 돌고 있으면 여기서 멈춘다
    if (useStudyTimerStore.getState().swRunning) {
      useStudyTimerStore.getState().stopTimer()
      toast.info("공부 스톱워치를 멈췄어요. 이제 집중 타이머로 기록돼요.")
    }

    createTodo(
      { userId, date: todayKey, content: trimmedContent, category },
      {
        onSuccess: (createdTodos) => {
          const todoId = createdTodos?.[0]?.id ?? null
          const target = targetMinutes * 60

          createSession(
            { userId, todoId, content: trimmedContent, category, date: todayKey, targetDurationSec: target },
            {
              onSuccess: (session) => {
                setActiveSessionId(session.id)
                setActiveTodoId(todoId)
                setActiveContent(trimmedContent)
                setTargetSec(target)
                setRemainingSec(target)
                startTimeRef.current = performance.now()
                studyStartWallRef.current = Date.now()
                studyCategoryRef.current = category
                isStudyRecordedRef.current = false
                setPhase("running")
              },
            },
          )
        },
      },
    )
  }

  const handleStop = () => {
    const elapsed = Math.round((performance.now() - startTimeRef.current) / 1000)
    setActualDurationSec(elapsed)
    recordFocusAsStudy(elapsed)
    fireSessionEndAlerts("⏸ 세션 중단", `"${activeContent}" 세션을 중단했어요. 회고를 남겨보세요.`)
    setReflectionRemainingSec(REFLECTION_SEC)
    setPhase("reflecting")
  }

  function handleSaveReflection() {
    if (!activeSessionId || isCompletingSession) return
    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)

    completeSession(
      { id: activeSessionId, actualDurationSec: actualDurationSec ?? 0, summaryText, rating, tags },
      {
        onSuccess: () => {
          if (activeTodoId) toggleTodo({ id: activeTodoId, isCompleted: true })
          resetToIdle()
        },
      },
    )
  }

  const handleStartEdit = (session: FocusSession) => {
    setEditingSessionId(session.id)
    setEditSummary(session.summary_text)
    setEditRating(session.rating)
    setEditTags(session.tags.join(", "))
  }

  const handleSaveEdit = (id: number) => {
    const tags = editTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
    updateSession({ id, summaryText: editSummary, rating: editRating, tags }, { onSuccess: () => setEditingSessionId(null) })
  }

  const handleDeleteSession = (session: FocusSession) => {
    showConfirm("⚠️ 기록 삭제", "이 집중 세션 기록을 삭제할까요?", () => deleteSession(session.id))
  }

  const dailyTotalSec = (sessions ?? []).reduce((sum: number, s: FocusSession) => sum + (s.actual_duration_sec ?? 0), 0)

  return (
    <div className="relative h-screen w-full bg-[#B2D0E5] text-[#1A3A4B] font-mono flex flex-col overflow-hidden">
      {/* 배경 레이어 */}
      <div className="absolute inset-0 opacity-[0.05] pointer-events-none z-0 mix-blend-overlay bg-[url('https://www.transparenttextures.com/patterns/stardust.png')]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1A3A4B_1px,transparent_1px),linear-gradient(to_bottom,#1A3A4B_1px,transparent_1px)] bg-[size:2.5rem_2.5rem] opacity-[0.07] pointer-events-none z-0" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_40%,rgba(26,58,75,0.08))] pointer-events-none z-0" />

      {/* 페이지 TITLE 라인 */}
      <header className="relative z-30 w-full border-b-2 border-[#1A3A4B] bg-[#97BDD7] shadow-sm shrink-0">
        <div className="max-w-7xl w-full mx-auto px-4 md:px-10 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="relative w-4 h-4 flex items-center justify-center">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#1A3A4B] opacity-40"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#1A3A4B]"></span>
            </div>
            <span className="font-black text-[18px] md:text-[20px] tracking-widest uppercase"> 집중 타이머 </span>
          </div>
          <button
            onClick={() => setIsMenuOpen(true)}
            className="w-9 h-9 rounded-xl border-2 border-[#1A3A4B] flex items-center justify-center font-black hover:bg-[#4ECDC4] hover:text-slate-900 transition-all cursor-pointer active:scale-90 bg-[#FFFDF9]/60 shadow-[2px_2px_0px_rgba(26,58,75,1)] group"
            title="시스템 파일 메뉴 개방"
          >
            <svg viewBox="0 0 100 100" className="w-4 h-4 stroke-[#1A3A4B] stroke-[10] stroke-linecap-round group-hover:scale-110 transition-transform">
              <line x1="15" y1="25" x2="85" y2="25" />
              <line x1="15" y1="50" x2="85" y2="50" />
              <line x1="15" y1="75" x2="85" y2="75" />
            </svg>
          </button>
        </div>
      </header>
      <StudyNav />

      <main className="relative z-10 flex-1 flex px-4 md:px-8 py-6 overflow-y-auto holonet-scrollbar">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-start max-w-6xl w-full m-auto">
          {/* ------------------------- 좌측: 집중 세션 진행 ------------------------- */}
          <section className="relative lg:col-span-3 border-2 border-[#1A3A4B] bg-[#FFFDF9] rounded-md p-4 shadow-[5px_5px_0px_rgba(26,58,75,0.8)] flex flex-col h-[450px]">
            <CornerBrackets />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-2.5 border-b-2 border-x-2 border-[#1A3A4B] bg-[#B0CDE2]/80 rounded-b-xs pointer-events-none" />

            <h2 className="shrink-0 text-xs font-black tracking-[0.2em] uppercase text-[#1A3A4B] border-b-2 border-[#1A3A4B]/15 pb-2 mb-4">FOCUS_SESSION</h2>

            {phase === "idle" && (
              <div className="flex-1 min-h-0 flex flex-col gap-5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-black tracking-wider text-[#1A3A4B]/80">지금 뭘 하시겠어요?</label>
                  <input
                    type="text"
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="예: 리액트 상태관리 공부"
                    className="w-full bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md px-3 py-2.5 text-xs font-bold focus:outline-none focus:bg-[#FFFDF9] transition-all"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-black tracking-wider text-[#1A3A4B]/80">카테고리</label>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md px-3 py-2.5 text-xs font-bold focus:outline-none focus:bg-[#FFFDF9] transition-all"
                  >
                    <option value="">미분류</option>
                    {categories?.map((category: TodoCategory) => (
                      <option key={category.id} value={category.name}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-[10px] font-black tracking-wider text-[#1A3A4B]/80">목표 시간</label>
                  <div className="flex flex-wrap items-center gap-2">
                    {TARGET_PRESETS_MIN.map((min) => (
                      <button
                        key={min}
                        type="button"
                        onClick={() => setTargetMinutes(min)}
                        className={`text-[11px] font-black px-3 py-1.5 rounded-md border-2 transition-all cursor-pointer ${
                          targetMinutes === min ? "bg-[#1A3A4B] text-[#B0CDE2] border-[#1A3A4B]" : "bg-[#B0CDE2]/20 text-[#1A3A4B] border-[#1A3A4B]/40 hover:border-[#1A3A4B]"
                        }`}
                      >
                        {min}분
                      </button>
                    ))}
                    <span className="w-px h-5 bg-[#1A3A4B]/20 mx-0.5" />
                    <input
                      type="number"
                      min={1}
                      value={targetMinutes}
                      onChange={(e) => setTargetMinutes(Math.max(1, Number(e.target.value) || 1))}
                      className="w-16 bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md px-2 py-1.5 text-xs font-bold text-center focus:outline-none focus:bg-[#FFFDF9] transition-all"
                    />
                    <span className="text-[10px] font-bold text-[#1A3A4B]/50">분</span>
                  </div>
                </div>

                <button
                  onClick={handleStart}
                  disabled={!content.trim()}
                  className="mt-auto w-full border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] font-black uppercase tracking-widest text-xs py-3 rounded-md shadow-[4px_4px_0px_rgba(26,58,75,0.3)] hover:bg-[#254F66] transition-all active:translate-y-[2px] active:translate-x-[2px] active:shadow-none disabled:opacity-40 cursor-pointer"
                >
                  시작
                </button>
              </div>
            )}

            {phase === "running" && (
              <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-5">
                <span className="text-xs font-bold text-[#1A3A4B]/70 text-center px-4">{activeContent}</span>
                <span className="text-5xl font-black tracking-widest tabular-nums">{formatClock(remainingSec)}</span>

                {/* 루크의 라이트세이버 - 집중한 시간만큼 검신이 점점 자라나며 켜진다 (목표 도달 시 완전 점등) */}
                <div className="flex items-center w-full max-w-[300px] h-8 my-1">
                  <svg viewBox="0 0 60 24" className="w-11 h-6 shrink-0 -mr-px z-10 drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)]">
                    <defs>
                      <linearGradient id="saberHiltGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#E5E7EB" />
                        <stop offset="45%" stopColor="#9CA3AF" />
                        <stop offset="100%" stopColor="#4B5563" />
                      </linearGradient>
                    </defs>
                    <rect x="2" y="6" width="36" height="12" rx="2" fill="url(#saberHiltGrad)" stroke="#1F2937" strokeWidth="1.5" />
                    <rect x="10" y="4" width="3" height="16" rx="1" fill="#1F2937" opacity="0.5" />
                    <rect x="19" y="4" width="3" height="16" rx="1" fill="#1F2937" opacity="0.5" />
                    <rect x="28" y="4" width="3" height="16" rx="1" fill="#1F2937" opacity="0.5" />
                    <rect x="37" y="8" width="9" height="8" rx="1" fill="#374151" stroke="#1F2937" strokeWidth="1" />
                  </svg>
                  <div className="relative flex-1 h-2.5 flex items-center -ml-px">
                    <div
                      className="saber-blade absolute inset-y-0 left-0 rounded-r-full transition-all duration-300"
                      style={{
                        width: `${targetSec > 0 ? Math.min(100, ((targetSec - remainingSec) / targetSec) * 100) : 0}%`,
                        background: "linear-gradient(90deg, rgba(74,222,128,0.25), rgba(74,222,128,0.9))",
                        boxShadow: "0 0 14px 4px rgba(74,222,128,0.65)",
                      }}
                    />
                    <div
                      className="absolute left-0 h-[3px] rounded-r-full bg-[#ECFDF5] transition-all duration-300"
                      style={{ width: `${targetSec > 0 ? Math.min(100, ((targetSec - remainingSec) / targetSec) * 100) : 0}%` }}
                    />
                  </div>
                </div>

                <button
                  onClick={handleStop}
                  className="text-[10px] font-black tracking-widest border-2 border-red-700 text-red-700 px-4 py-2 rounded-md hover:bg-red-700 hover:text-white transition-all cursor-pointer"
                >
                  중단
                </button>
              </div>
            )}

            {phase === "reflecting" && (
              <div className="flex-1 min-h-0 flex flex-col gap-3">
                <div className="flex items-center justify-between shrink-0">
                  <span className="text-[10px] font-bold text-[#1A3A4B]/60">
                    "{activeContent}" · {formatDurationLabel(actualDurationSec ?? 0)} 집중함
                  </span>
                  <span className="text-[10px] font-black text-[#F5A623] bg-[#1A3A4B] px-2 py-0.5 rounded-sm">{formatClock(reflectionRemainingSec)} 안에 자동 저장</span>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto holonet-scrollbar pr-3 flex flex-col gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-black tracking-wider opacity-90">무엇을 했나요?</label>
                    <textarea
                      value={summaryText}
                      onChange={(e) => setSummaryText(e.target.value)}
                      placeholder="짧게 아웃풋을 정리해보세요"
                      rows={4}
                      className="w-full bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md p-2.5 text-xs font-bold focus:outline-none focus:bg-[#FFFDF9] transition-all resize-none holonet-scrollbar"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black tracking-wider opacity-90">만족도</label>
                    <StarRating value={rating} onChange={setRating} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-black tracking-wider opacity-90">태그 (쉼표로 구분)</label>
                    <input
                      type="text"
                      value={tagsInput}
                      onChange={(e) => setTagsInput(e.target.value)}
                      placeholder="예: 집중잘됨, 리액트"
                      className="w-full bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md px-3 py-2 text-xs font-bold focus:outline-none focus:bg-[#FFFDF9] transition-all"
                    />
                  </div>
                </div>

                <button
                  onClick={handleSaveReflection}
                  disabled={isCompletingSession}
                  className="shrink-0 w-full border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] font-black uppercase tracking-widest text-xs py-2.5 rounded-md shadow-[4px_4px_0px_rgba(26,58,75,0.3)] hover:bg-[#254F66] transition-all active:translate-y-[2px] active:translate-x-[2px] active:shadow-none disabled:opacity-50 cursor-pointer"
                >
                  {isCompletingSession ? "저장 중..." : "저장"}
                </button>
              </div>
            )}
          </section>

          {/* ------------------------- 우측: 집중 세션 기록 ------------------------- */}
          <section className="relative lg:col-span-2 border-2 border-[#1A3A4B] bg-[#FFFDF9] rounded-md p-4 shadow-[5px_5px_0px_rgba(26,58,75,0.8)] flex flex-col h-[450px]">
            <CornerBrackets />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-2.5 border-b-2 border-x-2 border-[#1A3A4B] bg-[#B0CDE2]/80 rounded-b-xs pointer-events-none" />

            <div className="shrink-0">
              <h2 className="text-xs font-black tracking-[0.2em] uppercase text-[#1A3A4B] border-b-2 border-[#1A3A4B]/15 pb-2 mb-3">SESSION_LOG</h2>

              <div className="flex items-center justify-center gap-3 mb-2">
                <button
                  onClick={() => setHistoryDate((prev) => addDays(prev, -1))}
                  className="w-7 h-7 shrink-0 border-2 border-[#1A3A4B] rounded-md bg-[#FFFDF9] font-black hover:bg-[#4ECDC4] active:scale-90 transition-all cursor-pointer shadow-[2px_2px_0px_rgba(26,58,75,1)]"
                  title="전날로 이동"
                >
                  ◀
                </button>
                <span className="text-xs font-black tracking-wide min-w-[110px] text-center">{formatDisplayDate(historyDate)}</span>
                <button
                  onClick={() => setHistoryDate((prev) => addDays(prev, 1))}
                  className="w-7 h-7 shrink-0 border-2 border-[#1A3A4B] rounded-md bg-[#FFFDF9] font-black hover:bg-[#4ECDC4] active:scale-90 transition-all cursor-pointer shadow-[2px_2px_0px_rgba(26,58,75,1)]"
                  title="다음날로 이동"
                >
                  ▶
                </button>
              </div>
              <div className="text-center text-[10px] font-bold text-[#1A3A4B]/60 mb-3">오늘 누적 {formatDurationLabel(dailyTotalSec)}</div>
            </div>

            {isSessionsLoading && <div className="text-center py-10 text-xs font-bold tracking-widest opacity-60 animate-pulse">📟 SYNCING...</div>}

            {!isSessionsLoading && sessions?.length === 0 && (
              <div className="flex-1 flex items-center justify-center text-xs font-bold text-[#1A3A4B]/40 text-center px-4">이 날짜엔 집중 세션 기록이 없어요.</div>
            )}

            {!isSessionsLoading && sessions && sessions.length > 0 && (
              <ul className="flex-1 min-h-0 overflow-y-auto holonet-scrollbar pr-3 flex flex-col gap-2">
                {sessions.map((session: FocusSession) => {
                  const color = session.category ? getCategoryColor(session.category) : null
                  const isEditing = editingSessionId === session.id
                  return (
                    <li key={session.id} className="border-b border-[#1A3A4B]/10 last:border-b-0 pb-2 last:pb-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="text-xs font-bold break-words">{session.content}</span>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {session.category && color && <span className={`text-[9px] font-black ${color.text}`}>#{session.category}</span>}
                            <span className="text-[9px] font-bold text-[#1A3A4B]/50">
                              {formatDurationLabel(session.actual_duration_sec ?? 0)} / 목표 {formatDurationLabel(session.target_duration_sec)}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button onClick={() => (isEditing ? setEditingSessionId(null) : handleStartEdit(session))} className="text-[9px] font-bold text-[#1A3A4B]/50 hover:text-[#1A3A4B] underline">
                            {isEditing ? "취소" : "수정"}
                          </button>
                          <button onClick={() => handleDeleteSession(session)} className="text-[9px] font-bold text-[#1A3A4B]/30 hover:text-red-600">
                            삭제
                          </button>
                        </div>
                      </div>

                      {!isEditing && (
                        <div className="mt-1 flex flex-col gap-1">
                          {session.rating != null && <StarRating value={session.rating} readOnly />}
                          {session.summary_text && <p className="text-[11px] text-[#2D4D5C] whitespace-pre-wrap">{session.summary_text}</p>}
                          {session.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {session.tags.map((tag) => (
                                <span key={tag} className="text-[9px] font-bold bg-[#1A3A4B]/10 px-1.5 py-0.5 rounded-xs">
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {isEditing && (
                        <div className="mt-2 flex flex-col gap-1.5">
                          <textarea
                            value={editSummary}
                            onChange={(e) => setEditSummary(e.target.value)}
                            rows={2}
                            className="w-full bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md p-2 text-[11px] font-bold focus:outline-none focus:bg-[#FFFDF9] transition-all resize-none"
                          />
                          <div className="flex items-center justify-between">
                            <StarRating value={editRating} onChange={setEditRating} />
                            <input
                              type="text"
                              value={editTags}
                              onChange={(e) => setEditTags(e.target.value)}
                              placeholder="태그(쉼표 구분)"
                              className="flex-1 ml-2 bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md px-2 py-1 text-[10px] font-bold focus:outline-none focus:bg-[#FFFDF9] transition-all"
                            />
                          </div>
                          <button
                            onClick={() => handleSaveEdit(session.id)}
                            className="text-[10px] font-black border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] py-1.5 rounded-md hover:bg-[#254F66] transition-all cursor-pointer"
                          >
                            저장
                          </button>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
      </main>

      {/* 하단 푸터 */}
      <footer className="w-full shrink-0 relative z-10 mt-auto border-t border-[#1A3A4B]/10 bg-[#B2D0E5]">
        <div className="max-w-7xl w-full mx-auto px-4 md:px-10 text-center md:text-right text-[10px] font-bold tracking-[0.25em] text-[#1A3A4B]/30 uppercase py-3 pointer-events-none">
          STAR WARS DATAPAD SYSTEM
        </div>
      </footer>

      {/* 커스텀 Alert/Confirm */}
      <AlertDialog {...alertState} onClose={closeAlert} />

      {/* 글로벌 메뉴 모달 렌더링 파트 트리거 */}
      {isMenuOpen && <MenuModal onClose={() => setIsMenuOpen(false)} />}

      <style>{`
        .holonet-scrollbar::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .holonet-scrollbar::-webkit-scrollbar-track {
          background: rgba(26, 58, 75, 0.05);
          border-radius: 9999px;
        }
        .holonet-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(26, 58, 75, 0.4);
          border-radius: 9999px;
          border: 1px solid transparent;
        }
        .holonet-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(26, 58, 75, 0.7);
        }
        .holonet-scrollbar {
          scrollbar-width: thin;
          scrollbar-color: rgba(26, 58, 75, 0.4) rgba(26, 58, 75, 0.05);
        }
        @keyframes saber-hum {
          0%, 100% { filter: brightness(1); }
          50% { filter: brightness(1.18); }
        }
        .saber-blade {
          animation: saber-hum 1.6s ease-in-out infinite;
        }
      `}</style>
    </div>
  )
}
