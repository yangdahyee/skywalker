import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { createTodoApi, toggleTodoApi, deleteTodoApi, updateTodoCategoryApi } from "../../api/todos"
import type { PostgrestError } from "@supabase/supabase-js"
import type { CreateTodoParams } from "../../api/todos"
import type { TodoItem } from "../../types/todos"

export function useCreateTodo(userId: string | undefined, date: string) {
  const queryClient = useQueryClient()

  return useMutation<TodoItem[], PostgrestError, CreateTodoParams>({
    mutationFn: createTodoApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["todos", userId, date] })
      toast.success("할 일을 추가했어요.")
    },
  })
}

export function useToggleTodo(userId: string | undefined, date: string) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, { id: number; isCompleted: boolean }>({
    mutationFn: ({ id, isCompleted }) => toggleTodoApi(id, isCompleted),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["todos", userId, date] })
    },
  })
}

export function useDeleteTodo(userId: string | undefined, date: string) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, number>({
    mutationFn: deleteTodoApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["todos", userId, date] })
      toast.success("삭제했어요.")
    },
  })
}

// 드래그 앤 드롭으로 라벨 변경 시, 서버 응답을 기다리지 않고 캐시를 먼저 옮겨서 즉시 반응하도록 처리 (optimistic update)
export function useUpdateTodoCategory(userId: string | undefined, date: string) {
  const queryClient = useQueryClient()
  const queryKey = ["todos", userId, date]

  return useMutation<void, PostgrestError, { id: number; category: string | null }, { previous?: TodoItem[] }>({
    mutationFn: ({ id, category }) => updateTodoCategoryApi(id, category),
    onMutate: async ({ id, category }) => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<TodoItem[]>(queryKey)
      queryClient.setQueryData<TodoItem[]>(queryKey, (old) => old?.map((todo) => (todo.id === id ? { ...todo, category } : todo)))
      return { previous }
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey })
    },
  })
}
