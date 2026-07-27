export interface TodoItem {
  id: number
  user_id: string
  date: string
  content: string
  category: string | null
  is_completed: boolean
  created_at: string
}

export interface TodoCategory {
  id: number
  user_id: string
  name: string
  color: string | null
  created_at: string
}

export interface Retrospective {
  id: number
  user_id: string
  date: string
  good_point: string
  bad_point: string
  tomorrow_plan: string
  updated_at: string
}
