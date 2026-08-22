import { supabase } from "../shared/supabaseClient"
import type { GuestbookEntry } from "../types/guestbook"

export interface CreateGuestbookParams {
  nickname: string
  message: string
  password: string
}

export interface DeleteGuestbookParams {
  id: number
  password: string
}

// [GET] 최신 등록순으로 전체 방명록 목록 스캔 (로그인 여부와 무관하게 조회 가능)
export const getGuestbookApi = async (): Promise<GuestbookEntry[]> => {
  const { data, error } = await supabase.from("guestbook").select("*").order("created_at", { ascending: false })

  if (error) throw error
  return data ?? []
}

// [RPC] 새 방명록 작성 (로그인 없이 닉네임 + 삭제용 비밀번호로 작성).
// 비밀번호 해싱은 create_guestbook_entry 함수 내부(서버)에서만 처리하므로 테이블에 직접 insert하지 않음.
export const createGuestbookApi = async ({ nickname, message, password }: CreateGuestbookParams): Promise<GuestbookEntry> => {
  const { data, error } = await supabase.rpc("create_guestbook_entry", {
    p_nickname: nickname,
    p_message: message,
    p_password: password,
  })

  if (error) throw error
  return data
}

// [RPC] 비밀번호가 일치할 때만 삭제. 불일치/존재하지 않는 id면 false가 돌아옴(에러 아님).
export const deleteGuestbookApi = async ({ id, password }: DeleteGuestbookParams): Promise<boolean> => {
  const { data, error } = await supabase.rpc("delete_guestbook_entry", {
    p_id: id,
    p_password: password,
  })

  if (error) throw error
  return data
}
