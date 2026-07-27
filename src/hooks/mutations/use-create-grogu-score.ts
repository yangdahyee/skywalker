import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { createGroguScoreApi } from "../../api/groguGame"
import type { CreateGroguScoreParams } from "../../api/groguGame"
import type { PostgrestError } from "@supabase/supabase-js"

export function useCreateGroguScore(userId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, CreateGroguScoreParams>({
    mutationFn: createGroguScoreApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grogu-leaderboard"] })
      queryClient.invalidateQueries({ queryKey: ["grogu-my-best", userId] })
      toast.success("기록이 저장됐어요!")
    },
  })
}
