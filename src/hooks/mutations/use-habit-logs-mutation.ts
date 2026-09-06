import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { uploadHabitLogApi, deleteHabitLogApi, type UploadHabitLogParams } from "../../api/habitTracker"
import type { HabitLog } from "../../types/habitTracker"
import type { PostgrestError } from "@supabase/supabase-js"

export function useUploadHabitLog(userId: string | undefined, monthKey: string) {
  const queryClient = useQueryClient()

  return useMutation<HabitLog, PostgrestError, UploadHabitLogParams>({
    mutationFn: uploadHabitLogApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["habit-logs", userId, monthKey] })
      toast.success("인증 사진을 올렸어요.")
    },
    onError: () => {
      toast.error("업로드에 실패했어요. 잠시 후 다시 시도해주세요.")
    },
  })
}

export function useDeleteHabitLog(userId: string | undefined, monthKey: string) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, HabitLog>({
    mutationFn: deleteHabitLogApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["habit-logs", userId, monthKey] })
      toast.success("삭제했어요.")
    },
    onError: () => {
      toast.error("삭제에 실패했어요. 잠시 후 다시 시도해주세요.")
    },
  })
}
