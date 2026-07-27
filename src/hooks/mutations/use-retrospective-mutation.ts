import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { upsertRetrospectiveApi } from "../../api/todos"
import type { PostgrestError } from "@supabase/supabase-js"
import type { SaveRetrospectiveParams } from "../../api/todos"
import type { Retrospective } from "../../types/todos"

export function useSaveRetrospective(userId: string | undefined, date: string) {
  const queryClient = useQueryClient()

  return useMutation<Retrospective, PostgrestError, SaveRetrospectiveParams>({
    mutationFn: upsertRetrospectiveApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["retrospective", userId, date] })
      toast.success("회고를 저장했어요.")
    },
  })
}
