export interface HabitCategory {
  id: number
  user_id: string
  name: string
  color: string | null
  created_at: string
}

export interface HabitLog {
  id: number
  user_id: string
  date: string
  category: string
  image_path: string
  memo: string | null
  created_at: string
  // 서버 저장 값은 아니고, 조회 시 storage signed url을 붙여서 내려주는 프론트 전용 필드
  signedUrl?: string | null
}
