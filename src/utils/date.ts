const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"]

// YYYY-MM-DD 형식 (supabase date 컬럼용, 로컬 타임존 기준)
export const toDateKey = (date: Date): string => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export const addDays = (date: Date, amount: number): Date => {
  const next = new Date(date)
  next.setDate(next.getDate() + amount)
  return next
}

export const isSameDay = (a: Date, b: Date): boolean => toDateKey(a) === toDateKey(b)

// 2026.07.27 (월) 형식
export const formatDisplayDate = (date: Date): string => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}.${month}.${day} (${WEEKDAYS[date.getDay()]})`
}

// 14:32 형식 (저장 시각 표시용)
export const formatTime = (isoString: string): string => {
  const date = new Date(isoString)
  const hours = String(date.getHours()).padStart(2, "0")
  const minutes = String(date.getMinutes()).padStart(2, "0")
  return `${hours}:${minutes}`
}

// "YYYY-MM-DD" → 로컬 자정 Date (new Date("YYYY-MM-DD")는 UTC로 해석되어 하루 밀릴 수 있으므로 직접 분해)
export const parseDateKey = (key: string): Date => {
  const [year, month, day] = key.split("-").map(Number)
  return new Date(year, month - 1, day)
}

// 월요일 시작 주의 첫날
export const startOfWeek = (date: Date): Date => {
  const mondayOffset = (date.getDay() + 6) % 7
  const start = addDays(date, -mondayOffset)
  start.setHours(0, 0, 0, 0)
  return start
}

// ---------------------------------------------------------------------------
// 공부일(Study Day) — 하루의 시작을 오전 5시로 본다.
// 새벽 2시에 공부한 시간은 달력상 다음 날이지만, 사람 기준으로는 "어젯밤 공부"이므로 전날로 친다.
// 스톱워치/DB 저장/통계가 모두 이 함수들만 거치게 해서 기준 시각을 한 곳(DAY_START_HOUR)에서만 관리한다.
// ---------------------------------------------------------------------------
export const DAY_START_HOUR = 5

// 해당 시각이 속한 공부일 (로컬 자정 Date)
export const getStudyDate = (at: number | Date = Date.now()): Date => {
  const date = new Date(at)
  if (date.getHours() < DAY_START_HOUR) date.setDate(date.getDate() - 1)
  date.setHours(0, 0, 0, 0)
  return date
}

export const toStudyDateKey = (at: number | Date = Date.now()): string => toDateKey(getStudyDate(at))

// 공부일이 실제로 시작되는 시각 (그 날짜의 05:00, epoch ms)
export const getStudyDayStartMs = (studyDate: Date): number =>
  new Date(studyDate.getFullYear(), studyDate.getMonth(), studyDate.getDate(), DAY_START_HOUR).getTime()

export interface StudyDayPiece {
  studyDate: string
  startMs: number
  endMs: number
}

// [startMs, endMs) 구간을 05:00 경계마다 잘라서 공부일별 조각으로 나눈다 (밤샘 공부 → 어제분/오늘분)
export const splitByStudyDay = (startMs: number, endMs: number): StudyDayPiece[] => {
  const pieces: StudyDayPiece[] = []
  let cursor = startMs
  while (cursor < endMs) {
    const studyDate = getStudyDate(cursor)
    const nextBoundary = getStudyDayStartMs(addDays(studyDate, 1))
    const pieceEnd = Math.min(endMs, nextBoundary)
    pieces.push({ studyDate: toDateKey(studyDate), startMs: cursor, endMs: pieceEnd })
    cursor = pieceEnd
  }
  return pieces
}

export interface CalendarCell {
  date: Date
  dateKey: string
  isCurrentMonth: boolean
}

// 달력 그리드용 날짜 배열 생성 — 해당 월 1일이 속한 주의 일요일부터, 말일이 속한 주의 토요일까지 채워서
// 앞뒤 달의 날짜도 함께 포함시킨다(HabitTrackerPage 등 월간 캘린더 UI에서 공용으로 사용)
export const getMonthGridDays = (year: number, month: number): CalendarCell[] => {
  const firstOfMonth = new Date(year, month, 1)
  const gridStart = addDays(firstOfMonth, -firstOfMonth.getDay())

  const lastOfMonth = new Date(year, month + 1, 0)
  const gridEnd = addDays(lastOfMonth, 6 - lastOfMonth.getDay())

  const days: CalendarCell[] = []
  for (let cursor = gridStart; cursor <= gridEnd; cursor = addDays(cursor, 1)) {
    days.push({ date: cursor, dateKey: toDateKey(cursor), isCurrentMonth: cursor.getMonth() === month })
  }
  return days
}
