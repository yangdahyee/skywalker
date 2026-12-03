// 공부 통계 계산 — 전부 입력만 보고 결과를 돌려주는 순수 함수라 화면과 분리해서 검증/재사용하기 쉽다.
import { addDays, DAY_START_HOUR, getStudyDayStartMs, parseDateKey, splitByStudyDay, toDateKey } from "./date"
import type { PendingStudySegment, StudyGoal, StudyLog, StudySegment } from "../types/studyLog"

const HOUR_MS = 60 * 60 * 1000

// ---------------------------------------------------------------------------
// 입력 정규화: 서버 기록 + 동기화 대기 + 진행 중 구간 → StudySegment[]
// ---------------------------------------------------------------------------
export const mergeSegments = (logs: StudyLog[], pending: PendingStudySegment[], live: { startMs: number; endMs: number; category: string | null } | null): StudySegment[] => {
  const segments: StudySegment[] = logs.map((log) => ({
    key: log.client_id,
    source: "server",
    serverId: log.id,
    studyDate: log.study_date,
    category: log.category,
    startMs: new Date(log.started_at).getTime(),
    endMs: new Date(log.ended_at).getTime(),
  }))

  // 업로드 직후 아직 아웃박스에서 안 지워진 순간에도 두 번 세지 않도록 client_id로 중복 제거
  const serverKeys = new Set(segments.map((segment) => segment.key))
  for (const item of pending) {
    if (serverKeys.has(item.clientId)) continue
    segments.push({ key: item.clientId, source: "pending", serverId: null, studyDate: item.studyDate, category: item.category, startMs: item.startedAt, endMs: item.endedAt })
  }

  if (live && live.endMs > live.startMs) {
    for (const piece of splitByStudyDay(live.startMs, live.endMs)) {
      segments.push({ key: `live-${piece.startMs}`, source: "live", serverId: null, category: live.category, ...piece })
    }
  }

  return segments.sort((a, b) => a.startMs - b.startMs)
}

export const inRange = (segments: StudySegment[], from: string, to: string) => segments.filter((segment) => segment.studyDate >= from && segment.studyDate <= to)

export const segmentSec = (segment: StudySegment) => Math.max(0, Math.round((segment.endMs - segment.startMs) / 1000))

export const sumSec = (segments: StudySegment[]) => segments.reduce((sum, segment) => sum + segmentSec(segment), 0)

export const longestSec = (segments: StudySegment[]) => segments.reduce((max, segment) => Math.max(max, segmentSec(segment)), 0)

export const totalsByDate = (segments: StudySegment[]): Map<string, number> => {
  const map = new Map<string, number>()
  for (const segment of segments) map.set(segment.studyDate, (map.get(segment.studyDate) ?? 0) + segmentSec(segment))
  return map
}

export interface CategoryTotal {
  category: string | null
  sec: number
}

// 과목별 합계 (많은 순)
export const totalsByCategory = (segments: StudySegment[]): CategoryTotal[] => {
  const map = new Map<string | null, number>()
  for (const segment of segments) map.set(segment.category, (map.get(segment.category) ?? 0) + segmentSec(segment))
  return [...map.entries()].map(([category, sec]) => ({ category, sec })).sort((a, b) => b.sec - a.sec)
}

// 날짜 × 과목 합계 (주간 누적 막대용)
export const totalsByDateAndCategory = (segments: StudySegment[]): Map<string, CategoryTotal[]> => {
  const grouped = new Map<string, StudySegment[]>()
  for (const segment of segments) grouped.set(segment.studyDate, [...(grouped.get(segment.studyDate) ?? []), segment])
  return new Map([...grouped.entries()].map(([date, list]) => [date, totalsByCategory(list)]))
}

// 연속 공부일: 오늘(공부일)부터 하루씩 거슬러 올라가며 기록이 있는 날을 센다.
// 오늘 아직 공부 전이면 스트릭이 끊긴 게 아니므로 어제부터 센다.
export const calcStreak = (dailyTotals: Map<string, number>, todayKey: string): number => {
  let cursor = parseDateKey(todayKey)
  if (!dailyTotals.get(todayKey)) cursor = addDays(cursor, -1)

  let streak = 0
  while ((dailyTotals.get(toDateKey(cursor)) ?? 0) > 0) {
    streak++
    cursor = addDays(cursor, -1)
  }
  return streak
}

// ---------------------------------------------------------------------------
// 타임테이블: 05시~익일 04시 24행, 각 행 안에서 구간이 차지하는 위치(%)
// ---------------------------------------------------------------------------
export interface TimetableBar {
  key: string
  category: string | null
  leftPct: number
  widthPct: number
  startMs: number
  endMs: number
}

export const buildTimetable = (segments: StudySegment[], studyDateKey: string): TimetableBar[][] => {
  const dayStart = getStudyDayStartMs(parseDateKey(studyDateKey))
  const rows: TimetableBar[][] = Array.from({ length: 24 }, () => [])

  for (const segment of segments) {
    for (let hour = 0; hour < 24; hour++) {
      const rowStart = dayStart + hour * HOUR_MS
      const start = Math.max(segment.startMs, rowStart)
      const end = Math.min(segment.endMs, rowStart + HOUR_MS)
      if (end <= start) continue
      rows[hour].push({
        key: `${segment.key}-${hour}`,
        category: segment.category,
        leftPct: ((start - rowStart) / HOUR_MS) * 100,
        widthPct: ((end - start) / HOUR_MS) * 100,
        startMs: start,
        endMs: end,
      })
    }
  }
  return rows
}

// ---------------------------------------------------------------------------
// 하루 목표 — 이력 중 effective_from <= 그날 인 가장 최근 값 (없으면 0 = 목표 없음)
// 목표를 바꿔도 과거 날짜는 그때의 목표로 판정되어 달성 기록이 소급해서 바뀌지 않는다.
// ---------------------------------------------------------------------------
export const goalForDate = (goals: StudyGoal[], dateKey: string): number => {
  let latest: StudyGoal | null = null
  for (const goal of goals) {
    if (goal.effective_from <= dateKey && (!latest || goal.effective_from > latest.effective_from)) latest = goal
  }
  return latest?.daily_goal_sec ?? 0
}

// ---------------------------------------------------------------------------
// 수동 편집 — 공부일 안의 "HH:MM" ↔ 실제 시각
// ---------------------------------------------------------------------------
// 공부일은 05:00~익일 04:59 이므로, 05시 이전 시각은 다음 달력 날짜로 해석한다 (12/03 공부일의 "01:30" = 12/04 01:30)
export const studyTimeToMs = (studyDateKey: string, hhmm: string): number => {
  const [hours, minutes] = hhmm.split(":").map(Number)
  const date = parseDateKey(studyDateKey)
  if (hours < DAY_START_HOUR) date.setDate(date.getDate() + 1)
  date.setHours(hours, minutes, 0, 0)
  return date.getTime()
}

// 수정/추가하려는 구간이 규칙에 맞는지 검사 — 문제가 있으면 사용자에게 보여줄 메시지, 없으면 null
// 같은 날 다른 구간과 겹치면 같은 시간이 두 번 더해지므로 막는다.
export const validateManualRange = (startMs: number, endMs: number, others: StudySegment[], nowMs: number): string | null => {
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return "시각을 모두 입력해주세요."
  if (endMs <= startMs) return "끝 시각이 시작 시각보다 늦어야 해요. (05시 이전은 다음 날 새벽으로 계산돼요)"
  if (endMs > nowMs) return "아직 오지 않은 시각은 기록할 수 없어요."
  const overlap = others.find((other) => other.startMs < endMs && startMs < other.endMs)
  if (overlap) return `${formatClockTime(overlap.startMs)}–${formatClockTime(overlap.endMs)} 기록과 시간이 겹쳐요.`
  return null
}

// ---------------------------------------------------------------------------
// 포맷터
// ---------------------------------------------------------------------------
// 3시간 12분 / 45분 / 0분
export const formatHM = (totalSec: number) => {
  const minutes = Math.floor(totalSec / 60)
  const hours = Math.floor(minutes / 60)
  const remain = minutes % 60
  if (hours === 0) return `${remain}분`
  return remain === 0 ? `${hours}시간` : `${hours}시간 ${remain}분`
}

// 차트 라벨용 짧은 표기: 3:12 (시:분)
export const formatShortHM = (totalSec: number) => {
  const minutes = Math.floor(totalSec / 60)
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`
}

// 14:05
export const formatClockTime = (ms: number) => {
  const date = new Date(ms)
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
}
