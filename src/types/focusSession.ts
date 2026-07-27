export interface FocusSession {
  id: number
  user_id: string
  todo_id: number | null
  content: string
  category: string | null
  date: string
  target_duration_sec: number
  actual_duration_sec: number | null
  summary_text: string
  rating: number | null
  tags: string[]
  started_at: string
  completed_at: string | null
  created_at: string
}
