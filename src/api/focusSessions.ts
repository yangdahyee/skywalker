import { supabase } from "../shared/supabaseClient"

export interface CreateFocusSessionParams {
  userId: string
  todoId: number | null
  content: string
  category: string | null
  date: string
  targetDurationSec: number
}

export interface CompleteFocusSessionParams {
  id: number
  actualDurationSec: number
  summaryText: string
  rating: number | null
  tags: string[]
}

export interface UpdateFocusSessionParams {
  id: number
  summaryText: string
  rating: number | null
  tags: string[]
}

// [GET] 특정 날짜의 세션 목록 조회
export const getSessionsByDateApi = async (userId: string, date: string) => {
  const { data, error } = await supabase.from("focus_sessions").select("*").eq("user_id", userId).eq("date", date).order("started_at", { ascending: true })

  if (error) throw error
  return data
}

// [POST] 세션 시작 기록
export const createSessionApi = async ({ userId, todoId, content, category, date, targetDurationSec }: CreateFocusSessionParams) => {
  const { data, error } = await supabase
    .from("focus_sessions")
    .insert([{ user_id: userId, todo_id: todoId, content, category, date, target_duration_sec: targetDurationSec }])
    .select()
    .single()

  if (error) throw error
  return data
}

// [PATCH] 세션 종료 + 회고 저장 (실제 경과시간, 요약, 별점, 태그, 완료시각 기록)
export const completeSessionApi = async ({ id, actualDurationSec, summaryText, rating, tags }: CompleteFocusSessionParams) => {
  const { error } = await supabase
    .from("focus_sessions")
    .update({ actual_duration_sec: actualDurationSec, summary_text: summaryText, rating, tags, completed_at: new Date().toISOString() })
    .eq("id", id)

  if (error) throw error
}

// [PATCH] 완료된 세션의 회고 내용만 사후 수정
export const updateSessionApi = async ({ id, summaryText, rating, tags }: UpdateFocusSessionParams) => {
  const { error } = await supabase.from("focus_sessions").update({ summary_text: summaryText, rating, tags }).eq("id", id)
  if (error) throw error
}

// [DELETE] 세션 삭제
export const deleteSessionApi = async (id: number) => {
  const { error } = await supabase.from("focus_sessions").delete().eq("id", id)
  if (error) throw error
}
