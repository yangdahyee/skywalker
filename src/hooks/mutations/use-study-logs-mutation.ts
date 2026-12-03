import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { deleteStudyLogApi } from "../../api/studyLogs"
import type { PostgrestError } from "@supabase/supabase-js"

export function useDeleteStudyLog(userId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, number>({
    mutationFn: deleteStudyLogApi,
    onSuccess: () => {
      // 기간별 캐시가 여러 개일 수 있으므로 userId 접두어로 한 번에 무효화
      queryClient.invalidateQueries({ queryKey: ["study-logs", userId] })
      queryClient.invalidateQueries({ queryKey: ["study-daily-totals", userId] })
      toast.success("기록을 삭제했어요.")
    },
  })
}
