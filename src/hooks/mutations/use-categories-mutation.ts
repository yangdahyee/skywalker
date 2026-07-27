import { useMutation, useQueryClient } from "@tanstack/react-query"
import { createCategoryApi, deleteCategoryApi } from "../../api/todos"
import type { PostgrestError } from "@supabase/supabase-js"

export function useCreateCategory(userId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, string>({
    mutationFn: (name) => createCategoryApi(userId as string, name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["todo-categories", userId] })
    },
  })
}

export function useDeleteCategory(userId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, number>({
    mutationFn: deleteCategoryApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["todo-categories", userId] })
    },
  })
}
