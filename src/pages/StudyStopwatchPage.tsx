// src/pages/StudyStopwatchPage.tsx
// 공부 모드 스톱워치 — 열품타식 대시보드.
// 왼쪽: 오늘(05시 기준) 총 공부시간 + 시작/정지 + 목표 게이지
// 오른쪽: 과목 목록(과목별 오늘 시간 + ▶ 바로 시작/전환 + 과목 추가) / 오늘 요약(미니 타임라인, 통계 바로가기)
// 데스크탑은 한 화면에 고정(목록만 내부 스크롤), 모바일은 세로로 쌓고 페이지 스크롤.
import { useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useStudyTimerViewModel } from "../hooks/useStudyTimerViewModel"
import { useAuthStore } from "../store/useAuthStore"
import { useFetchCategories } from "../hooks/queries/use-fetch-categories"
import { useFetchStudyGoals, useFetchStudyLogs } from "../hooks/queries/use-fetch-study-logs"
import { useUpsertStudyGoal } from "../hooks/mutations/use-study-logs-mutation"
import { useCreateCategory } from "../hooks/mutations/use-categories-mutation"
import { getStudyDayStartMs, parseDateKey } from "../utils/date"
import { formatClockTime, formatHM, goalForDate, longestSec, mergeSegments, totalsByCategory } from "../utils/studyStats"
import { CATEGORY_COLOR_PALETTE, getCategoryColor, NEUTRAL_CATEGORY_COLOR } from "../utils/categoryColor"
import type { TodoCategory } from "../types/todos"
import GoalEditor from "../components/stats/GoalEditor"
import StatsPanel from "../components/stats/StatsPanel"
import StudyNav from "../components/study/StudyNav"
import MenuModal from "../components/common/MenuModal"

const DAY_MS = 24 * 60 * 60 * 1000
const TIMELINE_TICKS = ["05", "09", "13", "17", "21", "01", "05"]

// 과목별 시간 표기: 1:05:09 / 0:12:30
const formatHMS = (totalSec: number) => {
  const safe = Math.max(0, Math.floor(totalSec))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60
  return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}

interface SubjectRow {
  name: string | null
  sec: number
}

export default function StudyStopwatchPage() {
  const navigate = useNavigate()
  const { timeDisplay, swTime, swRunning, actionLabel, handleAction, studyDateKey, studyDateLabel, subject, setSubject, startTimer, stopTimer, pendingSegments, pendingCount, liveSegment } =
    useStudyTimerViewModel()

  const { user, isLoggedIn } = useAuthStore()
  const userId = user?.id
  const { data: categories } = useFetchCategories(userId)
  const { data: todayLogs } = useFetchStudyLogs(userId, studyDateKey, studyDateKey)
  const { data: goals } = useFetchStudyGoals(userId)
  const { mutate: upsertGoal, isPending: isSavingGoal } = useUpsertStudyGoal(userId)
  const { mutate: createCategory, isPending: isCreatingCategory } = useCreateCategory(userId)

  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isGoalEditorOpen, setIsGoalEditorOpen] = useState(false)
  const [newSubjectName, setNewSubjectName] = useState("")

  // ------------------------------ 오늘 기록 (서버 + 동기화 대기 + 진행 중) ------------------------------
  const todaySegments = useMemo(
    () => mergeSegments(todayLogs ?? [], pendingSegments, liveSegment).filter((segment) => segment.studyDate === studyDateKey),
    [todayLogs, pendingSegments, liveSegment, studyDateKey],
  )
  const secByCategory = useMemo(() => new Map(totalsByCategory(todaySegments).map((item) => [item.category, item.sec])), [todaySegments])

  // 과목 목록 = 등록된 과목(등록 순) + 미분류 + 오늘 기록엔 있지만 지금은 삭제된 과목
  const subjectRows: SubjectRow[] = useMemo(() => {
    const names = (categories ?? []).map((category: TodoCategory) => category.name)
    const extra = [...secByCategory.keys()].filter((name): name is string => name != null && !names.includes(name))
    return [...names, ...extra, null].map((name) => ({ name, sec: secByCategory.get(name) ?? 0 }))
  }, [categories, secByCategory])

  const colorMap = useMemo(() => new Map((categories ?? []).map((category: TodoCategory) => [category.name, category.color])), [categories])
  const colorOf = (name: string | null) => (name ? getCategoryColor(name, colorMap.get(name)) : NEUTRAL_CATEGORY_COLOR)

  // ------------------------------ 목표 ------------------------------
  const goalSec = goals ? goalForDate(goals, studyDateKey) : 0
  const goalPct = goalSec > 0 ? Math.min(100, (swTime / 1000 / goalSec) * 100) : 0
  const isGoalReached = goalSec > 0 && swTime / 1000 >= goalSec
  const handleSaveGoal = (dailyGoalSec: number) => upsertGoal({ effectiveFrom: studyDateKey, dailyGoalSec }, { onSuccess: () => setIsGoalEditorOpen(false) })

  // ------------------------------ 과목 조작 (열품타식: 과목 ▶ = 그 과목으로 바로 시작/전환) ------------------------------
  const handleSubjectPlay = (name: string | null) => {
    if (swRunning && subject === name) {
      stopTimer()
      return
    }
    setSubject(name) // 돌고 있었다면 여기서 구간이 끊기고 새 과목으로 이어진다
    if (!swRunning) startTimer()
  }

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault()
    const name = newSubjectName.trim()
    if (!name || !userId) return
    // 아직 안 쓰인 색을 먼저 배정해 과목끼리 색이 겹치지 않게
    const usedColors = new Set((categories ?? []).map((category: TodoCategory) => category.color))
    const color = (CATEGORY_COLOR_PALETTE.find((option) => !usedColors.has(option.key)) ?? CATEGORY_COLOR_PALETTE[(categories?.length ?? 0) % CATEGORY_COLOR_PALETTE.length]).key
    createCategory({ name, color }, { onSuccess: () => setNewSubjectName("") })
  }

  // ------------------------------ 오늘 요약 ------------------------------
  const dayStartMs = getStudyDayStartMs(parseDateKey(studyDateKey))
  const firstSegment = todaySegments[0]

  return (
    <div className="relative h-screen w-full bg-[#B2D0E5] text-[#1A3A4B] font-mono flex flex-col overflow-hidden select-none">
      {/* 배경 레이어 — 공부 모드 공용 데이터패드 톤 */}
      <div className="absolute inset-0 opacity-[0.05] pointer-events-none z-0 mix-blend-overlay bg-[url('https://www.transparenttextures.com/patterns/stardust.png')]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1A3A4B_1px,transparent_1px),linear-gradient(to_bottom,#1A3A4B_1px,transparent_1px)] bg-[size:2.5rem_2.5rem] opacity-[0.07] pointer-events-none z-0" />

      {/* 헤더 */}
      <header className="relative z-30 w-full border-b-2 border-[#1A3A4B] bg-[#97BDD7] shadow-sm shrink-0">
        <div className="max-w-7xl w-full mx-auto px-4 md:px-8 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="relative w-4 h-4 flex items-center justify-center">
              <span className={`absolute inline-flex h-full w-full rounded-full opacity-40 ${swRunning ? "animate-ping bg-emerald-600" : "bg-[#1A3A4B]/30"}`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${swRunning ? "bg-emerald-600" : "bg-[#1A3A4B]"}`}></span>
            </div>
            <span className="font-black text-[18px] md:text-[20px] tracking-widest uppercase">공부 스톱워치</span>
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

      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto lg:overflow-hidden holonet-scrollbar px-4 md:px-8 py-5">
        <div className="max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 lg:h-full">
          {/* =============================== 왼쪽: 타이머 =============================== */}
          <StatsPanel
            title="STUDY_TIMER"
            aside={<span className="text-[9px] font-bold text-[#1A3A4B]/50">05:00 기준 · 매일 자동으로 새 하루</span>}
            className="lg:col-span-7 lg:h-full lg:min-h-0"
          >
            <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-5 py-6 lg:py-0 text-center">
              {/* R2-D2 — 공부 중이면 상태등이 깜빡인다 */}
              <svg viewBox="0 0 64 48" className="w-14 h-11 drop-shadow-[0_3px_4px_rgba(0,0,0,0.15)]" aria-hidden>
                <path d="M8,40 A24,24 0 0,1 56,40 Z" fill="#D2E4F2" stroke="#1A3A4B" strokeWidth="1.5" />
                <rect x="8" y="38" width="48" height="4" fill="#A8C5DB" stroke="#1A3A4B" strokeWidth="1.5" />
                <path d="M24,16 H40 V24 H24 Z" fill="#2D4D5C" />
                <rect x="14" y="28" width="6" height="6" fill="#2D4D5C" />
                <rect x="44" y="28" width="6" height="6" fill="#2D4D5C" />
                <circle cx="32" cy="24" r="5" fill="#0f172a" stroke="#1A3A4B" strokeWidth="1" />
                <circle cx="33" cy="23" r="1.5" fill="#B2D0E5" />
                <circle cx="20" cy="34" r="2" className={swRunning ? "fill-emerald-500 animate-pulse" : "fill-blue-900/40"} />
              </svg>

              <div className="flex flex-col items-center gap-1">
                <span className="text-[10px] font-black tracking-[0.3em] text-[#1A3A4B]/60">TODAY · {studyDateLabel}</span>
                <span className={`text-5xl sm:text-6xl xl:text-7xl font-black tracking-tighter tabular-nums transition-colors ${swRunning ? "text-[#1A3A4B]" : "text-[#1A3A4B]/70"}`}>
                  {timeDisplay}
                </span>
              </div>

              {/* 지금 공부 중인 과목 */}
              <div className="flex items-center gap-2 text-[11px] font-black">
                <span className={`w-2.5 h-2.5 rounded-full ${colorOf(subject).dot} ${swRunning ? "animate-pulse" : ""}`} />
                <span>{swRunning ? `${subject ?? "미분류"} 공부 중` : `다음 과목: ${subject ?? "미분류"}`}</span>
              </div>

              {/* 시작/정지 */}
              <button
                onClick={handleAction}
                className={`w-full max-w-xs border-2 border-[#1A3A4B] font-black uppercase tracking-[0.3em] text-sm py-3 rounded-md shadow-[4px_4px_0px_rgba(26,58,75,0.35)] active:translate-y-[2px] active:translate-x-[2px] active:shadow-none transition-all cursor-pointer ${
                  swRunning ? "bg-[#F5A623] text-[#1A3A4B] hover:brightness-105" : "bg-[#1A3A4B] text-[#B0CDE2] hover:bg-[#254F66]"
                }`}
              >
                {swRunning ? "‖ STOP" : `▶ ${actionLabel}`}
              </button>

              {/* 하루 목표 게이지 — 누르면 이 자리에서 바로 설정/수정 */}
              {isLoggedIn && goals && (
                <button type="button" onClick={() => setIsGoalEditorOpen(true)} className="w-full max-w-sm flex flex-col gap-1.5 cursor-pointer group" title={goalSec > 0 ? "하루 목표 바꾸기" : "하루 목표 설정하기"}>
                  {goalSec > 0 ? (
                    <>
                      <div className="flex items-center justify-between text-[10px] font-black tracking-widest">
                        <span>
                          {isGoalReached ? "GOAL CLEAR ✓" : `GOAL ${formatHM(goalSec)}`} <span className="opacity-0 group-hover:opacity-60 transition-opacity">✎</span>
                        </span>
                        <span className="tabular-nums">{Math.floor(goalPct)}%</span>
                      </div>
                      <div className="relative h-2.5 w-full rounded-full bg-[#1A3A4B]/10 overflow-hidden">
                        <div className={`h-full rounded-full transition-[width] duration-500 ${isGoalReached ? "bg-[#F5A623]" : "bg-[#1A3A4B]"}`} style={{ width: `${goalPct}%` }} />
                      </div>
                      {!isGoalReached && <span className="text-[9px] font-bold text-[#1A3A4B]/50 text-right">남은 시간 {formatHM(Math.max(0, goalSec - Math.floor(swTime / 1000)))}</span>}
                    </>
                  ) : (
                    <span className="mx-auto text-[10px] font-black tracking-widest text-[#1A3A4B]/60 border-b border-dashed border-[#1A3A4B]/40 group-hover:text-[#1A3A4B]">🎯 하루 목표 설정하기</span>
                  )}
                </button>
              )}
              {!isLoggedIn && <p className="text-[10px] font-bold text-[#1A3A4B]/60">로그인하면 측정한 시간이 과목별로 저장돼요.</p>}
            </div>
          </StatsPanel>

          {/* =============================== 오른쪽: 과목 + 오늘 요약 =============================== */}
          <div className="lg:col-span-5 flex flex-col gap-5 lg:h-full lg:min-h-0">
            <StatsPanel
              title="SUBJECTS"
              aside={<span className="text-[9px] font-bold text-[#1A3A4B]/50">▶ 누르면 그 과목으로 바로 시작</span>}
              className="lg:flex-1 lg:min-h-0"
            >
              {isLoggedIn ? (
                <>
                  <ul className="flex-1 min-h-0 overflow-y-auto holonet-scrollbar pr-2 flex flex-col">
                    {subjectRows.map((row) => {
                      const isActive = swRunning && subject === row.name
                      return (
                        <li key={row.name ?? "__none"} className={`flex items-center gap-3 py-2 border-b border-[#1A3A4B]/10 last:border-b-0 ${isActive ? "bg-[#4ECDC4]/10 -mx-2 px-2 rounded-md" : ""}`}>
                          <span className={`w-3 h-3 rounded-full shrink-0 ${colorOf(row.name).dot}`} />
                          <span className={`flex-1 min-w-0 truncate text-xs ${row.name ? "font-bold" : "font-bold text-[#1A3A4B]/50"}`}>{row.name ?? "미분류"}</span>
                          <span className={`text-sm font-black tabular-nums ${row.sec > 0 || isActive ? "" : "text-[#1A3A4B]/30"}`}>{formatHMS(row.sec)}</span>
                          <button
                            onClick={() => handleSubjectPlay(row.name)}
                            aria-label={isActive ? `${row.name ?? "미분류"} 정지` : `${row.name ?? "미분류"} 시작`}
                            className={`w-8 h-8 shrink-0 rounded-full border-2 border-[#1A3A4B] flex items-center justify-center text-[10px] font-black transition-all cursor-pointer active:scale-90 ${
                              isActive ? "bg-[#F5A623]" : "bg-[#FFFDF9] hover:bg-[#4ECDC4]"
                            }`}
                          >
                            {isActive ? "‖" : "▶"}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                  <form onSubmit={handleAddSubject} className="shrink-0 mt-3 flex items-center gap-2">
                    <input
                      value={newSubjectName}
                      onChange={(e) => setNewSubjectName(e.target.value)}
                      placeholder="+ 과목 추가 (예: 영어)"
                      maxLength={20}
                      aria-label="새 과목 이름"
                      className="flex-1 min-w-0 bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md px-2.5 py-1.5 text-[11px] font-bold focus:outline-none focus:bg-[#FFFDF9]"
                    />
                    <button
                      type="submit"
                      disabled={!newSubjectName.trim() || isCreatingCategory}
                      className="shrink-0 text-[10px] font-black px-3 py-1.5 border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] rounded-md hover:bg-[#254F66] cursor-pointer disabled:opacity-40"
                    >
                      추가
                    </button>
                  </form>
                  <p className="shrink-0 mt-1.5 text-[9px] font-bold text-[#1A3A4B]/40">과목은 플래너(Daily Log) 카테고리와 함께 써요.</p>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 py-6 text-center">
                  <p className="text-xs font-bold text-[#1A3A4B]/60">로그인하면 과목별로 시간을 나눠 기록할 수 있어요.</p>
                  <button onClick={() => navigate("/login")} className="text-[10px] font-black px-4 py-2 border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] rounded-md hover:bg-[#254F66] cursor-pointer">
                    🔑 로그인
                  </button>
                </div>
              )}
            </StatsPanel>

            <StatsPanel
              title="TODAY"
              aside={
                <Link to="/stats" className="text-[9px] font-black text-[#1A3A4B]/60 hover:text-[#1A3A4B] underline">
                  통계 자세히 →
                </Link>
              }
              className="shrink-0"
            >
              {/* 미니 타임라인: 오늘 05시 → 내일 05시 */}
              <div className="relative h-4 w-full rounded-[3px] bg-[#1A3A4B]/10 overflow-hidden">
                {todaySegments.map((segment) => {
                  const left = ((segment.startMs - dayStartMs) / DAY_MS) * 100
                  const width = ((segment.endMs - segment.startMs) / DAY_MS) * 100
                  return (
                    <div
                      key={segment.key}
                      title={`${segment.category ?? "미분류"} ${formatClockTime(segment.startMs)}–${formatClockTime(segment.endMs)}`}
                      className={`absolute top-0 bottom-0 ${colorOf(segment.category).dot}`}
                      style={{ left: `${left}%`, width: `max(2px, ${width}%)` }}
                    />
                  )
                })}
              </div>
              <div className="flex justify-between mt-1 text-[8px] font-bold text-[#1A3A4B]/40 tabular-nums">
                {TIMELINE_TICKS.map((tick, index) => (
                  <span key={index}>{tick}</span>
                ))}
              </div>

              <dl className="grid grid-cols-3 gap-2 mt-3 text-center">
                <div>
                  <dt className="text-[9px] font-bold text-[#1A3A4B]/50">시작</dt>
                  <dd className="text-sm font-black tabular-nums">{firstSegment ? formatClockTime(firstSegment.startMs) : "–"}</dd>
                </div>
                <div>
                  <dt className="text-[9px] font-bold text-[#1A3A4B]/50">최장 집중</dt>
                  <dd className="text-sm font-black tabular-nums">{formatHM(longestSec(todaySegments))}</dd>
                </div>
                <div>
                  <dt className="text-[9px] font-bold text-[#1A3A4B]/50">구간</dt>
                  <dd className="text-sm font-black tabular-nums">{todaySegments.length}개</dd>
                </div>
              </dl>
              {isLoggedIn && pendingCount > 0 && <p className="mt-2 text-[9px] font-bold text-[#1A3A4B]/40 text-center">기록 {pendingCount}개 동기화 대기 중…</p>}
            </StatsPanel>
          </div>
        </div>
      </main>

      {/* 하루 목표 설정 창 */}
      {isGoalEditorOpen && (
        <div className="fixed inset-0 bg-[#1A3A4B]/60 z-[9999] backdrop-blur-xs flex items-center justify-center p-4 font-mono" onClick={() => setIsGoalEditorOpen(false)}>
          <div
            role="dialog"
            aria-label="하루 목표 설정"
            onClick={(e) => e.stopPropagation()}
            className="bg-[#FFFDF9] border-2 border-[#1A3A4B] rounded-md shadow-[8px_8px_0px_rgba(26,58,75,1)] w-full max-w-sm flex flex-col overflow-hidden"
          >
            <div className="bg-[#97BDD7] border-b-2 border-[#1A3A4B] px-4 py-3 font-black text-xs tracking-wider uppercase text-[#1A3A4B]">🎯 하루 목표 설정</div>
            <div className="p-5">
              <GoalEditor initialGoalSec={goalSec} todayLabel={studyDateLabel} isSaving={isSavingGoal} onSave={handleSaveGoal} onCancel={() => setIsGoalEditorOpen(false)} />
            </div>
          </div>
        </div>
      )}

      {isMenuOpen && <MenuModal onClose={() => setIsMenuOpen(false)} />}

      <style>{`
        .holonet-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .holonet-scrollbar::-webkit-scrollbar-track { background: rgba(26, 58, 75, 0.05); border-radius: 9999px; }
        .holonet-scrollbar::-webkit-scrollbar-thumb { background: rgba(26, 58, 75, 0.4); border-radius: 9999px; }
        .holonet-scrollbar { scrollbar-width: thin; scrollbar-color: rgba(26, 58, 75, 0.4) rgba(26, 58, 75, 0.05); }
      `}</style>
    </div>
  )
}
