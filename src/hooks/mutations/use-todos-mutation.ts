import { useMutation, useQueryClient } from "@tanstack/react-query"
import { createTodoApi, toggleTodoApi, deleteTodoApi } from "../../api/todos"
import type { PostgrestError } from "@supabase/supabase-js"
import type { CreateTodoParams } from "../../api/todos"

export function useCreateTodo(userId: string | undefined, date: string) {
  const queryClient = useQueryClient()

  return useMutation<unknown, PostgrestError, CreateTodoParams>({
    mutationFn: createTodoApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["todos", userId, date] })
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
    },
  })
}
