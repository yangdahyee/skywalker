// src/pages/StudyStatsPage.tsx
// /stats — 스톱워치로 잰 공부 기록을 스터디 플래너처럼 일간(타임테이블) / 주간(누적 막대) / 월간(히트맵)으로 보는 개인 통계 페이지.
// 모든 날짜는 "오전 5시 기준 공부일"이며, 아직 서버에 안 올라간 구간과 지금 돌고 있는 스톱워치 구간까지 합쳐서 보여준다.
import { useCallback, useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useAuthStore } from "../store/useAuthStore"
import { useStudyTimerStore } from "../store/useStudyTimerStore"
import { useFetchStudyLogs, useFetchStudyDailyTotals, useFetchStudyGoals } from "../hooks/queries/use-fetch-study-logs"
import { useFetchCategories } from "../hooks/queries/use-fetch-categories"
import { useAddStudyLog, useDeleteStudyLog, useUpdateStudyLog, useUpsertStudyGoal } from "../hooks/mutations/use-study-logs-mutation"
import { useAlertDialog } from "../hooks/useAlertDialog"
import { addDays, formatDisplayDate, getStudyDate, getStudyDayStartMs, parseDateKey, startOfWeek, toDateKey, toStudyDateKey } from "../utils/date"
import { getCategoryColor, NEUTRAL_CATEGORY_COLOR } from "../utils/categoryColor"
import {
  buildTimetable,
  calcStreak,
  formatClockTime,
  formatHM,
  goalForDate,
  inRange,
  longestSec,
  mergeSegments,
  segmentSec,
  sumSec,
  totalsByCategory,
  totalsByDate,
  totalsByDateAndCategory,
} from "../utils/studyStats"
import type { TodoCategory } from "../types/todos"
import type { StudySegment } from "../types/studyLog"
import StatsPanel, { StatTile } from "../components/stats/StatsPanel"
import StudyTimetable from "../components/stats/StudyTimetable"
import WeeklyBarChart, { type WeeklyBarDay } from "../components/stats/WeeklyBarChart"
import MonthlyHeatmap from "../components/stats/MonthlyHeatmap"
import SubjectBreakdown from "../components/stats/SubjectBreakdown"
import GoalPanel from "../components/stats/GoalPanel"
import SessionLog, { type ManualRange } from "../components/stats/SessionLog"
import MenuModal from "../components/common/MenuModal"
import AlertDialog from "../components/common/AlertDialog"
import StudyNav from "../components/study/StudyNav"

type ViewMode = "day" | "week" | "month"

const VIEW_TABS: { key: ViewMode; label: string }[] = [
  { key: "day", label: "일간" },
  { key: "week", label: "주간" },
  { key: "month", label: "월간" },
]
const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"]
const LIVE_REFRESH_MS = 30 * 1000 // 진행 중인 스톱워치 구간을 통계에 반영하는 주기
const HISTORY_DAYS = 400 // 연속 공부일/지난 기간 비교에 쓰는 날짜별 합계 조회 범위

interface PeriodRange {
  from: string
  to: string
  prevFrom: string
  prevTo: string
  prevLabel: string
  title: string
}

const formatMonthDay = (date: Date) => `${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`

const getPeriodRange = (view: ViewMode, anchor: Date): PeriodRange => {
  if (view === "day") {
    const prev = addDays(anchor, -1)
    return { from: toDateKey(anchor), to: toDateKey(anchor), prevFrom: toDateKey(prev), prevTo: toDateKey(prev), prevLabel: "전날", title: formatDisplayDate(anchor) }
  }
  if (view === "week") {
    const start = startOfWeek(anchor)
    const end = addDays(start, 6)
    return {
      from: toDateKey(start),
      to: toDateKey(end),
      prevFrom: toDateKey(addDays(start, -7)),
      prevTo: toDateKey(addDays(start, -1)),
      prevLabel: "지난주",
      title: `${formatMonthDay(start)} ~ ${formatMonthDay(end)}`,
    }
  }
  const year = anchor.getFullYear()
  const month = anchor.getMonth()
  return {
    from: toDateKey(new Date(year, month, 1)),
    to: toDateKey(new Date(year, month + 1, 0)),
    prevFrom: toDateKey(new Date(year, month - 1, 1)),
    prevTo: toDateKey(new Date(year, month, 0)),
    prevLabel: "지난달",
    title: `${year}년 ${month + 1}월`,
  }
}

const shiftAnchor = (view: ViewMode, anchor: Date, delta: number): Date => {
  if (view === "day") return addDays(anchor, delta)
  if (view === "week") return addDays(anchor, delta * 7)
  return new Date(anchor.getFullYear(), anchor.getMonth() + delta, 1)
}

// from~to(포함) 중 오늘까지 지난 날짜 수 — 이번 주/달의 일평균을 "아직 안 온 날"까지 나눠서 깎아먹지 않도록
const countElapsedDays = (from: string, to: string, todayKey: string) => {
  const last = to < todayKey ? to : todayKey
  if (last < from) return 0
  return Math.round((parseDateKey(last).getTime() - parseDateKey(from).getTime()) / 86400000) + 1
}

export default function StudyStatsPage() {
  const navigate = useNavigate()
  const { user, isLoggedIn, isLoading: isAuthLoading } = useAuthStore()
  const userId = user?.id

  useEffect(() => {
    if (!isAuthLoading && !isLoggedIn) {
      navigate("/login")
    }
  }, [isAuthLoading, isLoggedIn, navigate])

  const [view, setView] = useState<ViewMode>("day")
  const [anchor, setAnchor] = useState(() => getStudyDate())
  const [now, setNow] = useState(() => Date.now())
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { alertState, showConfirm, closeAlert } = useAlertDialog()

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), LIVE_REFRESH_MS)
    return () => window.clearInterval(interval)
  }, [])

  const todayKey = toStudyDateKey(now)
  const range = useMemo(() => getPeriodRange(view, anchor), [view, anchor])
  const historyFrom = toDateKey(addDays(parseDateKey(todayKey), -HISTORY_DAYS))

  const { data: logs, isLoading: isLogsLoading } = useFetchStudyLogs(userId, range.from, range.to)
  const { data: dailyTotalRows } = useFetchStudyDailyTotals(userId, historyFrom, todayKey)
  const { data: categories } = useFetchCategories(userId)
  const { data: goals } = useFetchStudyGoals(userId)
  const { mutate: deleteStudyLog } = useDeleteStudyLog(userId)
  const { mutate: updateStudyLog, isPending: isUpdatingLog } = useUpdateStudyLog(userId)
  const { mutate: addStudyLog, isPending: isAddingLog } = useAddStudyLog(userId)
  const { mutate: upsertGoal, isPending: isSavingGoal } = useUpsertStudyGoal(userId)

  const pendingSegments = useStudyTimerStore((state) => state.pendingSegments)
  const swRunning = useStudyTimerStore((state) => state.swRunning)
  const segmentStart = useStudyTimerStore((state) => state.segmentStart)
  const subject = useStudyTimerStore((state) => state.subject)

  // 아직 서버에 없는 로컬 구간들 (동기화 대기 + 진행 중)
  const localSegments = useMemo(() => {
    const live = swRunning && segmentStart != null ? { startMs: segmentStart, endMs: now, category: subject } : null
    return mergeSegments([], pendingSegments, live)
  }, [pendingSegments, swRunning, segmentStart, subject, now])

  // 선택 기간의 전체 구간 = 서버 기록 + 로컬 구간
  const segments = useMemo(() => {
    const live = swRunning && segmentStart != null ? { startMs: segmentStart, endMs: now, category: subject } : null
    return inRange(mergeSegments(logs ?? [], pendingSegments, live), range.from, range.to)
  }, [logs, pendingSegments, swRunning, segmentStart, subject, now, range])

  // 긴 기간의 날짜별 합계 = DB 뷰 결과 + 로컬 구간
  const historyTotals = useMemo(() => {
    const map = new Map((dailyTotalRows ?? []).map((row) => [row.study_date, row.total_sec]))
    for (const [date, sec] of totalsByDate(localSegments)) map.set(date, (map.get(date) ?? 0) + sec)
    return map
  }, [dailyTotalRows, localSegments])

  const colorMap = useMemo(() => new Map((categories ?? []).map((category: TodoCategory) => [category.name, category.color])), [categories])
  const goalOf = useCallback((dateKey: string) => goalForDate(goals ?? [], dateKey), [goals])
  const colorOf = useCallback((category: string | null) => (category ? getCategoryColor(category, colorMap.get(category)) : NEUTRAL_CATEGORY_COLOR), [colorMap])

  if (isAuthLoading || !isLoggedIn) {
    return <div className="h-screen w-full bg-[#B2D0E5] flex items-center justify-center font-mono text-[#1A3A4B] text-xs font-bold tracking-widest">📟 AUTH_CHECKING...</div>
  }

  // ------------------------------ 지표 계산 ------------------------------
  const totalSec = sumSec(segments)
  const categoryTotals = totalsByCategory(segments)
  const streak = calcStreak(historyTotals, todayKey)

  const canCompare = range.prevFrom >= historyFrom
  const prevTotalSec = canCompare ? [...historyTotals.entries()].filter(([date]) => date >= range.prevFrom && date <= range.prevTo).reduce((sum, [, sec]) => sum + sec, 0) : null
  const diffSec = prevTotalSec == null ? null : totalSec - prevTotalSec

  const dailyTotalsInRange = totalsByDate(segments)
  const elapsedDays = countElapsedDays(range.from, range.to, todayKey)
  const studiedDays = [...dailyTotalsInRange.values()].filter((sec) => sec > 0).length

  const isViewingToday = view === "day" && range.from === todayKey
  const isNextDisabled = range.to >= todayKey

  const goToday = () => setAnchor(getStudyDate(now))
  const selectDay = (dateKey: string) => {
    setAnchor(parseDateKey(dateKey))
    setView("day")
  }

  // ------------------------------ 하루 목표 ------------------------------
  // 주간/월간: 오늘까지 지난 날 중 목표가 있었던 날 수 대비 달성한 날 수
  const goalDayKeys = Array.from({ length: elapsedDays }, (_, index) => toDateKey(addDays(parseDateKey(range.from), index))).filter((dateKey) => goalOf(dateKey) > 0)
  const achievedGoalDays = goalDayKeys.filter((dateKey) => (dailyTotalsInRange.get(dateKey) ?? 0) >= goalOf(dateKey)).length

  const handleSaveGoal = (dailyGoalSec: number, onDone: () => void) => upsertGoal({ effectiveFrom: todayKey, dailyGoalSec }, { onSuccess: onDone })

  // ------------------------------ 구간 수동 편집 ------------------------------
  const handleUpdateSegment = (segment: StudySegment, { startMs, endMs, category }: ManualRange, onDone: () => void) => {
    if (segment.serverId == null) return
    updateStudyLog({ id: segment.serverId, startedAt: startMs, endedAt: endMs, category }, { onSuccess: onDone })
  }

  const handleAddSegment = ({ startMs, endMs, category }: ManualRange, onDone: () => void) => {
    addStudyLog({ clientId: crypto.randomUUID(), studyDate: range.from, category, startedAt: startMs, endedAt: endMs }, { onSuccess: onDone })
  }

  const handleDeleteSegment = (segment: StudySegment) => {
    if (segment.serverId == null) return
    const serverId = segment.serverId
    showConfirm("⚠️ 기록 삭제", `${formatClockTime(segment.startMs)}–${formatClockTime(segment.endMs)} (${formatHM(segmentSec(segment))}) 기록을 삭제할까요?`, () => deleteStudyLog(serverId))
  }

  // 주간 막대 데이터
  const byDateAndCategory = totalsByDateAndCategory(segments)
  const weekDays: WeeklyBarDay[] =
    view === "week"
      ? Array.from({ length: 7 }, (_, index) => {
          const date = addDays(parseDateKey(range.from), index)
          const dateKey = toDateKey(date)
          const totals = byDateAndCategory.get(dateKey) ?? []
          return {
            dateKey,
            weekdayLabel: WEEKDAY_LABELS[date.getDay()],
            dayLabel: `${date.getMonth() + 1}/${date.getDate()}`,
            totals,
            total: totals.reduce((sum, item) => sum + item.sec, 0),
            goalSec: goalOf(dateKey),
          }
        })
      : []

  const firstSegment = segments[0]
  const lastSegment = segments[segments.length - 1]

  return (
    <div className="relative h-screen w-full bg-[#B2D0E5] text-[#1A3A4B] font-mono flex flex-col overflow-hidden">
      {/* 배경 레이어 — 사이트 공용 데이터패드 톤 */}
      <div className="absolute inset-0 opacity-[0.05] pointer-events-none z-0 mix-blend-overlay bg-[url('https://www.transparenttextures.com/patterns/stardust.png')]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1A3A4B_1px,transparent_1px),linear-gradient(to_bottom,#1A3A4B_1px,transparent_1px)] bg-[size:2.5rem_2.5rem] opacity-[0.07] pointer-events-none z-0" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_40%,rgba(26,58,75,0.08))] pointer-events-none z-0" />

      {/* 헤더 */}
      <header className="relative z-30 w-full border-b-2 border-[#1A3A4B] bg-[#97BDD7] shadow-sm shrink-0">
        <div className="max-w-6xl w-full mx-auto px-4 md:px-10 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="relative w-4 h-4 flex items-center justify-center">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#1A3A4B] opacity-40"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#1A3A4B]"></span>
            </div>
            <span className="font-black text-[18px] md:text-[20px] tracking-widest uppercase">공부 통계</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate("/study-stopwatch")}
              className="h-9 px-3 rounded-xl border-2 border-[#1A3A4B] flex items-center gap-1.5 text-[10px] font-black tracking-widest hover:bg-[#4ECDC4] transition-all cursor-pointer active:scale-95 bg-[#FFFDF9]/60 shadow-[2px_2px_0px_rgba(26,58,75,1)]"
              title="공부 스톱워치로 이동"
            >
              {swRunning && <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />}
              STOPWATCH
            </button>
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
        </div>
      </header>
      <StudyNav />

      {/* 보기 전환 + 기간 이동 바 */}
      <div className="relative z-30 w-full border-b border-dashed border-[#1A3A4B]/40 bg-[#A2C3DC]/40 backdrop-blur-xs shrink-0">
        <div className="max-w-6xl w-full mx-auto px-4 md:px-10 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center border-2 border-[#1A3A4B] rounded-md overflow-hidden bg-[#FFFDF9]">
            {VIEW_TABS.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setView(tab.key)}
                className={`px-3 py-1 text-[11px] font-black tracking-wider transition-all cursor-pointer ${view === tab.key ? "bg-[#1A3A4B] text-[#B0CDE2]" : "hover:bg-[#4ECDC4]/40"}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setAnchor((prev) => shiftAnchor(view, prev, -1))}
              className="w-7 h-7 shrink-0 border-2 border-[#1A3A4B] rounded-md bg-[#FFFDF9] font-black hover:bg-[#4ECDC4] active:scale-90 transition-all cursor-pointer shadow-[2px_2px_0px_rgba(26,58,75,1)]"
              title="이전 기간"
            >
              ◀
            </button>
            <span className="text-xs font-black tracking-wide min-w-[120px] text-center tabular-nums">{range.title}</span>
            <button
              onClick={() => setAnchor((prev) => shiftAnchor(view, prev, 1))}
              disabled={isNextDisabled}
              className="w-7 h-7 shrink-0 border-2 border-[#1A3A4B] rounded-md bg-[#FFFDF9] font-black hover:bg-[#4ECDC4] active:scale-90 transition-all cursor-pointer shadow-[2px_2px_0px_rgba(26,58,75,1)] disabled:opacity-30 disabled:cursor-default disabled:hover:bg-[#FFFDF9]"
              title="다음 기간"
            >
              ▶
            </button>
            <button
              onClick={goToday}
              className="ml-1 text-[10px] font-black tracking-widest border-2 border-[#1A3A4B] rounded-md px-2 py-1 bg-[#FFFDF9]/70 hover:bg-[#4ECDC4] transition-all cursor-pointer"
            >
              TODAY
            </button>
          </div>
        </div>
      </div>

      <main className="relative z-10 flex-1 overflow-y-auto holonet-scrollbar px-4 md:px-8 py-5">
        <div className="max-w-6xl w-full mx-auto flex flex-col gap-5">
          {/* 지표 타일 */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile
              label="총 공부시간"
              value={isLogsLoading ? "…" : formatHM(totalSec)}
              sub={
                diffSec == null ? (
                  "05:00 기준"
                ) : (
                  <>
                    <span className={diffSec >= 0 ? "text-emerald-700" : "text-rose-700"}>{diffSec >= 0 ? "▲" : "▼"}</span> {formatHM(Math.abs(diffSec))} ({range.prevLabel} 대비)
                  </>
                )
              }
            />
            {view === "day" ? (
              <StatTile
                label="공부 시간대"
                value={firstSegment ? `${formatClockTime(firstSegment.startMs)}–${formatClockTime(lastSegment.endMs)}` : "–"}
                sub={`구간 ${segments.length}개`}
              />
            ) : (
              <StatTile label="일평균" value={formatHM(elapsedDays > 0 ? Math.round(totalSec / elapsedDays) : 0)} sub={`공부한 날 ${studiedDays}/${elapsedDays}일`} />
            )}
            <StatTile label="최장 연속 집중" value={formatHM(longestSec(segments))} sub="끊지 않고 이어간 한 구간" />
            <StatTile label="연속 공부일" value={`${streak}일`} sub={historyTotals.get(todayKey) ? "오늘도 기록 완료!" : "오늘 공부하면 이어져요"} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-start">
            {/* 좌측: 기간별 메인 차트 */}
            <div className="lg:col-span-3 flex flex-col gap-5">
              {view === "day" && (
                <StatsPanel title="TIME_TABLE" aside={<span className="text-[9px] font-bold text-[#1A3A4B]/50">05:00 → 익일 05:00 · 10분 칸</span>}>
                  <StudyTimetable
                    rows={buildTimetable(segments, range.from)}
                    colorOf={colorOf}
                    nowHourIndex={isViewingToday ? Math.floor((now - getStudyDayStartMs(parseDateKey(todayKey))) / 3600000) : null}
                  />
                </StatsPanel>
              )}
              {view === "week" && (
                <StatsPanel title="WEEKLY_LOG" aside={<span className="text-[9px] font-bold text-[#1A3A4B]/50"><span className="text-[#F5A623]">┅</span> 목표 · 막대를 누르면 그날 타임테이블</span>}>
                  <WeeklyBarChart days={weekDays} colorOf={colorOf} todayKey={todayKey} onSelectDay={selectDay} />
                </StatsPanel>
              )}
              {view === "month" && (
                <StatsPanel title="MONTHLY_MAP" aside={<span className="text-[9px] font-bold text-[#1A3A4B]/50">칸을 누르면 그날 타임테이블</span>}>
                  <MonthlyHeatmap year={anchor.getFullYear()} month={anchor.getMonth()} dailyTotals={dailyTotalsInRange} goalOf={goalOf} todayKey={todayKey} onSelectDay={selectDay} />
                </StatsPanel>
              )}
            </div>

            {/* 우측: 과목 비율 + (일간) 구간 기록 */}
            <div className="lg:col-span-2 flex flex-col gap-5">
              <GoalPanel
                currentGoalSec={goalOf(todayKey)}
                todayLabel={formatDisplayDate(parseDateKey(todayKey))}
                summary={view === "day" ? { mode: "day", goalSec: goalOf(range.from), studiedSec: totalSec } : { mode: "period", achievedDays: achievedGoalDays, goalDays: goalDayKeys.length }}
                isSaving={isSavingGoal}
                onSave={handleSaveGoal}
              />

              <StatsPanel title="SUBJECTS">
                <SubjectBreakdown totals={categoryTotals} colorOf={colorOf} />
              </StatsPanel>

              {view === "day" && (
                <StatsPanel title="SESSION_LOG" aside={<span className="text-[9px] font-bold text-[#1A3A4B]/50">{segments.length}개</span>}>
                  <SessionLog
                    segments={segments}
                    studyDateKey={range.from}
                    categoryNames={(categories ?? []).map((category: TodoCategory) => category.name)}
                    colorOf={colorOf}
                    canAdd={range.from <= todayKey}
                    isSaving={isUpdatingLog || isAddingLog}
                    onDelete={handleDeleteSegment}
                    onUpdate={handleUpdateSegment}
                    onAdd={handleAddSegment}
                  />
                </StatsPanel>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* 하단 푸터 */}
      <footer className="w-full shrink-0 relative z-10 border-t border-[#1A3A4B]/10 bg-[#B2D0E5]">
        <div className="max-w-6xl w-full mx-auto px-4 md:px-10 text-center md:text-right text-[10px] font-bold tracking-[0.25em] text-[#1A3A4B]/30 uppercase py-3 pointer-events-none">
          STAR WARS DATAPAD SYSTEM
        </div>
      </footer>

      <AlertDialog {...alertState} onClose={closeAlert} />
      {isMenuOpen && <MenuModal onClose={() => setIsMenuOpen(false)} />}

      <style>{`
        .holonet-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .holonet-scrollbar::-webkit-scrollbar-track { background: rgba(26, 58, 75, 0.05); border-radius: 9999px; }
        .holonet-scrollbar::-webkit-scrollbar-thumb { background: rgba(26, 58, 75, 0.4); border-radius: 9999px; }
        .holonet-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(26, 58, 75, 0.7); }
        .holonet-scrollbar { scrollbar-width: thin; scrollbar-color: rgba(26, 58, 75, 0.4) rgba(26, 58, 75, 0.05); }
      `}</style>
    </div>
  )
}
