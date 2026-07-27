import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { createCategoryApi, deleteCategoryApi } from "../../api/todos"
import type { PostgrestError } from "@supabase/supabase-js"

export function useCreateCategory(userId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, { name: string; color: string }>({
    mutationFn: ({ name, color }) => createCategoryApi(userId as string, name, color),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["todo-categories", userId] })
      toast.success("카테고리를 추가했어요.")
    },
  })
}

export function useDeleteCategory(userId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, number>({
    mutationFn: deleteCategoryApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["todo-categories", userId] })
      toast.success("카테고리를 삭제했어요.")
    },
  })
}
