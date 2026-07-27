import { supabase } from "../shared/supabaseClient"
import type { GroguScore } from "../types/groguGame"

export interface CreateGroguScoreParams {
  userId: string
  nickname: string
  clearTimeMs: number
  mistakeCount: number
}

// [GET] 전체 TOP 랭킹 (빠른 기록 순, 유저당 최고기록 1개만)
// 한 유저가 여러 번 플레이해서 상위권을 전부 차지하면 랭킹의 의미가 없어지므로,
// 넉넉하게 가져온 뒤 user_id 기준으로 첫 번째(=가장 빠른) 기록만 남긴다.
export const getTopGroguScoresApi = async (limit = 10) => {
  const { data, error } = await supabase
    .from("grogu_scores")
    .select("*")
    .order("clear_time_ms", { ascending: true })
    .limit(limit * 5)

  if (error) throw error

  const bestByUser = new Map<string, GroguScore>()
  for (const score of data ?? []) {
    if (!bestByUser.has(score.user_id)) bestByUser.set(score.user_id, score)
  }
  return Array.from(bestByUser.values()).slice(0, limit)
}

// [GET] 내 최고기록 (없으면 null)
export const getMyBestGroguScoreApi = async (userId: string) => {
  const { data, error } = await supabase
    .from("grogu_scores")
    .select("*")
    .eq("user_id", userId)
    .order("clear_time_ms", { ascending: true })
    .limit(1)
    .maybeSingle()

  if (error) throw error
  return data
}

// [POST] 기록 저장
export const createGroguScoreApi = async ({ userId, nickname, clearTimeMs, mistakeCount }: CreateGroguScoreParams) => {
  const { error } = await supabase.from("grogu_scores").insert([{ user_id: userId, nickname, clear_time_ms: clearTimeMs, mistake_count: mistakeCount }])
  if (error) throw error
}
