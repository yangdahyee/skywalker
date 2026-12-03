import { supabase } from "../shared/supabaseClient"
import type { PendingStudySegment, StudyDailyTotal, StudyLog } from "../types/studyLog"

// [POST] 아웃박스 구간 일괄 저장
// client_id 충돌 시 무시(ignoreDuplicates) → 저장은 됐는데 응답을 못 받고 재전송해도 중복 행이 생기지 않는다(멱등성)
export const insertStudyLogsApi = async (userId: string, segments: PendingStudySegment[]) => {
  const rows = segments.map((segment) => ({
    user_id: userId,
    client_id: segment.clientId,
    study_date: segment.studyDate,
    category: segment.category,
    started_at: new Date(segment.startedAt).toISOString(),
    ended_at: new Date(segment.endedAt).toISOString(),
    duration_sec: Math.max(1, Math.round((segment.endedAt - segment.startedAt) / 1000)),
  }))

  const { error } = await supabase.from("study_logs").upsert(rows, { onConflict: "client_id", ignoreDuplicates: true })
  if (error) throw error
}

// [GET] 공부일 범위(from~to, 포함)의 구간 기록
export const getStudyLogsByRangeApi = async (userId: string, from: string, to: string): Promise<StudyLog[]> => {
  const { data, error } = await supabase
    .from("study_logs")
    .select("*")
    .eq("user_id", userId)
    .gte("study_date", from)
    .lte("study_date", to)
    .order("started_at", { ascending: true })

  if (error) throw error
  return (data ?? []) as StudyLog[]
}

// [GET] 공부일 범위의 날짜별 합계 (DB 뷰에서 집계된 결과만 받아온다)
export const getStudyDailyTotalsApi = async (userId: string, from: string, to: string): Promise<StudyDailyTotal[]> => {
  const { data, error } = await supabase
    .from("study_daily_totals")
    .select("study_date, total_sec")
    .eq("user_id", userId)
    .gte("study_date", from)
    .lte("study_date", to)

  if (error) throw error
  return (data ?? []) as StudyDailyTotal[]
}

// [DELETE] 구간 삭제 (스톱워치 끄는 걸 깜빡해서 잘못 쌓인 기록 정리용)
export const deleteStudyLogApi = async (id: number) => {
  const { error } = await supabase.from("study_logs").delete().eq("id", id)
  if (error) throw error
}
