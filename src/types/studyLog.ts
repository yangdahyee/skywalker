// DB study_logs 행 (스톱워치 START~STOP 연속 구간 1개)
export interface StudyLog {
  id: number
  user_id: string
  client_id: string
  study_date: string
  category: string | null
  started_at: string
  ended_at: string
  duration_sec: number
  created_at: string
}

// 아직 서버로 올라가지 않은 로컬 구간 (아웃박스에 쌓였다가 동기화되면 제거)
export interface PendingStudySegment {
  clientId: string
  studyDate: string
  category: string | null
  startedAt: number
  endedAt: number
}

// DB study_daily_totals 뷰 행
export interface StudyDailyTotal {
  study_date: string
  total_sec: number
}

// 통계 계산용 공통 형태 — 서버 기록 / 동기화 대기 구간 / 지금 진행 중인 구간을 한 모양으로 맞춘다
export interface StudySegment {
  key: string
  source: "server" | "pending" | "live"
  serverId: number | null
  studyDate: string
  category: string | null
  startMs: number
  endMs: number
}

// DB study_goals 행 — effective_from부터 적용되는 하루 목표 (이력으로 쌓임)
export interface StudyGoal {
  id: number
  user_id: string
  effective_from: string
  daily_goal_sec: number
  created_at: string
}
