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
