import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { createHabitCategoryApi, deleteHabitCategoryApi } from "../../api/habitTracker"
import type { PostgrestError } from "@supabase/supabase-js"

export function useCreateHabitCategory(userId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, { name: string; color: string }>({
    mutationFn: ({ name, color }) => createHabitCategoryApi(userId as string, name, color),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["habit-categories", userId] })
      toast.success("카테고리를 추가했어요.")
    },
  })
}

export function useDeleteHabitCategory(userId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, number>({
    mutationFn: deleteHabitCategoryApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["habit-categories", userId] })
      toast.success("카테고리를 삭제했어요.")
    },
  })
}
