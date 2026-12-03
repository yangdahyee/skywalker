import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { deleteStudyLogApi, insertStudyLogsApi, updateStudyLogApi, upsertStudyGoalApi, type UpdateStudyLogParams } from "../../api/studyLogs"
import type { PostgrestError } from "@supabase/supabase-js"
import type { PendingStudySegment } from "../../types/studyLog"

// 기간별 캐시가 여러 개일 수 있으므로 userId 접두어로 한 번에 무효화
const invalidateStudyData = (queryClient: QueryClient, userId: string | undefined) => {
  queryClient.invalidateQueries({ queryKey: ["study-logs", userId] })
  queryClient.invalidateQueries({ queryKey: ["study-daily-totals", userId] })
}

export function useDeleteStudyLog(userId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, number>({
    mutationFn: deleteStudyLogApi,
    onSuccess: () => {
      invalidateStudyData(queryClient, userId)
      toast.success("기록을 삭제했어요.")
    },
  })
}

export function useUpdateStudyLog(userId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, UpdateStudyLogParams>({
    mutationFn: updateStudyLogApi,
    onSuccess: () => {
      invalidateStudyData(queryClient, userId)
      toast.success("기록을 수정했어요.")
    },
  })
}

// 수동 추가: 스톱워치 아웃박스와 같은 insert API를 그대로 재사용 (client_id도 동일하게 새로 발급)
export function useAddStudyLog(userId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, PendingStudySegment>({
    mutationFn: (segment) => insertStudyLogsApi(userId as string, [segment]),
    onSuccess: () => {
      invalidateStudyData(queryClient, userId)
      toast.success("기록을 추가했어요.")
    },
  })
}

export function useUpsertStudyGoal(userId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, { effectiveFrom: string; dailyGoalSec: number }>({
    mutationFn: ({ effectiveFrom, dailyGoalSec }) => upsertStudyGoalApi({ userId: userId as string, effectiveFrom, dailyGoalSec }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["study-goals", userId] })
      toast.success("목표를 저장했어요. 오늘부터 적용돼요.")
    },
  })
}
