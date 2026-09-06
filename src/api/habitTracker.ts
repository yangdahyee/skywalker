import { supabase } from "../shared/supabaseClient"
import type { HabitCategory, HabitLog } from "../types/habitTracker"

const BUCKET = "habit-logs"
const SIGNED_URL_TTL_SEC = 60 * 60 // 1시간 — 달력 한 화면에 필요한 만큼만 짧게 열어주고, react-query가 그보다 먼저 재요청하도록 staleTime을 더 짧게 잡는다

export interface UploadHabitLogParams {
  userId: string
  date: string
  category: string
  file: File
  memo: string
}

// [GET] 특정 월(YYYY-MM-DD ~ YYYY-MM-DD)의 인증 기록 전체 조회 + 이미지 signed url 일괄 발급
export const getHabitLogsByMonthApi = async (userId: string, monthStart: string, monthEnd: string): Promise<HabitLog[]> => {
  const { data, error } = await supabase
    .from("habit_logs")
    .select("*")
    .eq("user_id", userId)
    .gte("date", monthStart)
    .lte("date", monthEnd)
    .order("date", { ascending: true })
    .order("created_at", { ascending: true })

  if (error) throw error
  const logs = (data ?? []) as HabitLog[]
  if (logs.length === 0) return logs

  // private 버킷이라 사진마다 매번 요청하지 않고, 한 달치 경로를 한 번에 묶어서 signed url을 발급받는다
  const { data: signedUrls, error: signError } = await supabase.storage.from(BUCKET).createSignedUrls(
    logs.map((log) => log.image_path),
    SIGNED_URL_TTL_SEC,
  )
  if (signError) throw signError

  return logs.map((log, index) => ({ ...log, signedUrl: signedUrls?.[index]?.signedUrl ?? null }))
}

// [POST] 사진 업로드(Storage) + 기록 등록(DB) — 캘린더에서 클릭한 날짜를 그대로 date로 받으므로 오늘/과거 날짜 모두 그대로 통과시킨다(백필 허용)
export const uploadHabitLogApi = async ({ userId, date, category, file, memo }: UploadHabitLogParams): Promise<HabitLog> => {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_")
  const imagePath = `${userId}/${date}/${Date.now()}-${safeName}`

  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(imagePath, file, { cacheControl: "3600", upsert: false })
  if (uploadError) throw uploadError

  const { data, error } = await supabase
    .from("habit_logs")
    .insert([{ user_id: userId, date, category, image_path: imagePath, memo: memo || null }])
    .select()
    .single()

  if (error) {
    // DB insert가 실패했는데 이미지 파일만 남아 고아가 되는 걸 막기 위해 방금 올린 파일을 되돌린다
    await supabase.storage.from(BUCKET).remove([imagePath])
    throw error
  }
  return data as HabitLog
}

// [DELETE] 기록 삭제 — DB 행을 먼저 지우고 Storage 원본을 지운다(반대 순서면 파일만 지워지고 화면엔 깨진 기록이 남을 수 있음)
export const deleteHabitLogApi = async (log: HabitLog): Promise<void> => {
  const { error } = await supabase.from("habit_logs").delete().eq("id", log.id)
  if (error) throw error

  await supabase.storage.from(BUCKET).remove([log.image_path])
}

// [GET] 사용자의 습관 카테고리 목록 조회
export const getHabitCategoriesApi = async (userId: string): Promise<HabitCategory[]> => {
  const { data, error } = await supabase.from("habit_categories").select("*").eq("user_id", userId).order("created_at", { ascending: true })

  if (error) throw error
  return data ?? []
}

// [POST] 카테고리 추가 (이미 같은 이름이 있으면 조용히 무시)
export const createHabitCategoryApi = async (userId: string, name: string, color: string): Promise<void> => {
  const { error } = await supabase.from("habit_categories").upsert([{ user_id: userId, name, color }], { onConflict: "user_id,name", ignoreDuplicates: true })

  if (error) throw error
}

// [DELETE] 카테고리 삭제 (이미 기록된 habit_logs.category는 문자열 스냅샷이라 그대로 남는다)
export const deleteHabitCategoryApi = async (id: number): Promise<void> => {
  const { error } = await supabase.from("habit_categories").delete().eq("id", id)
  if (error) throw error
}
