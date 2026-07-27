import { supabase } from "../shared/supabaseClient"

export interface CreateTodoParams {
  userId: string
  date: string
  content: string
  category: string | null
}

export interface SaveRetrospectiveParams {
  userId: string
  date: string
  good_point: string
  bad_point: string
  tomorrow_plan: string
}

// [GET] 특정 날짜의 투두 목록 조회
export const getTodosByDateApi = async (userId: string, date: string) => {
  const { data, error } = await supabase.from("todos").select("*").eq("user_id", userId).eq("date", date).order("created_at", { ascending: true })

  if (error) throw error
  return data
}

// [POST] 투두 등록
export const createTodoApi = async ({ userId, date, content, category }: CreateTodoParams) => {
  const { data, error } = await supabase
    .from("todos")
    .insert([{ user_id: userId, date, content, category }])
    .select()

  if (error) throw error
  return data
}

// [PATCH] 완료 여부 토글
export const toggleTodoApi = async (id: number, isCompleted: boolean) => {
  const { error } = await supabase.from("todos").update({ is_completed: isCompleted }).eq("id", id)
  if (error) throw error
}

// [DELETE] 투두 삭제
export const deleteTodoApi = async (id: number) => {
  const { error } = await supabase.from("todos").delete().eq("id", id)
  if (error) throw error
}

// [PATCH] 드래그 앤 드롭으로 카테고리(라벨) 변경
export const updateTodoCategoryApi = async (id: number, category: string | null) => {
  const { error } = await supabase.from("todos").update({ category }).eq("id", id)
  if (error) throw error
}

// [GET] 사용자의 카테고리 목록 조회
export const getCategoriesApi = async (userId: string) => {
  const { data, error } = await supabase.from("todo_categories").select("*").eq("user_id", userId).order("created_at", { ascending: true })

  if (error) throw error
  return data
}

// [POST] 카테고리 추가 (이미 있으면 무시)
export const createCategoryApi = async (userId: string, name: string, color: string) => {
  const { error } = await supabase.from("todo_categories").upsert([{ user_id: userId, name, color }], { onConflict: "user_id,name", ignoreDuplicates: true })

  if (error) throw error
}

// [DELETE] 카테고리 삭제
export const deleteCategoryApi = async (id: number) => {
  const { error } = await supabase.from("todo_categories").delete().eq("id", id)
  if (error) throw error
}

// [GET] 특정 날짜의 회고 조회 (없으면 null)
export const getRetrospectiveApi = async (userId: string, date: string) => {
  const { data, error } = await supabase.from("retrospectives").select("*").eq("user_id", userId).eq("date", date).maybeSingle()

  if (error) throw error
  return data
}

// [UPSERT] 회고 저장/수정
export const upsertRetrospectiveApi = async ({ userId, date, good_point, bad_point, tomorrow_plan }: SaveRetrospectiveParams) => {
  const { data, error } = await supabase
    .from("retrospectives")
    .upsert([{ user_id: userId, date, good_point, bad_point, tomorrow_plan, updated_at: new Date().toISOString() }], { onConflict: "user_id,date" })
    .select()
    .single()

  if (error) throw error
  return data
}
