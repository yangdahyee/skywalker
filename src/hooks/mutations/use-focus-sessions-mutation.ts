import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { createSessionApi, completeSessionApi, updateSessionApi, deleteSessionApi } from "../../api/focusSessions"
import type { CreateFocusSessionParams, CompleteFocusSessionParams, UpdateFocusSessionParams } from "../../api/focusSessions"
import type { PostgrestError } from "@supabase/supabase-js"
import type { FocusSession } from "../../types/focusSession"

export function useCreateFocusSession(userId: string | undefined, date: string) {
  const queryClient = useQueryClient()

  return useMutation<FocusSession, PostgrestError, CreateFocusSessionParams>({
    mutationFn: createSessionApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["focus-sessions", userId, date] })
    },
  })
}

export function useCompleteFocusSession(userId: string | undefined, date: string) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, CompleteFocusSessionParams>({
    mutationFn: completeSessionApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["focus-sessions", userId, date] })
      queryClient.invalidateQueries({ queryKey: ["todos", userId, date] })
      toast.success("집중 세션이 기록됐어요!")
    },
  })
}

export function useUpdateFocusSession(userId: string | undefined, date: string) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, UpdateFocusSessionParams>({
    mutationFn: updateSessionApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["focus-sessions", userId, date] })
      toast.success("기록을 수정했어요.")
    },
  })
}

export function useDeleteFocusSession(userId: string | undefined, date: string) {
  const queryClient = useQueryClient()

  return useMutation<void, PostgrestError, number>({
    mutationFn: deleteSessionApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["focus-sessions", userId, date] })
      toast.success("삭제했어요.")
    },
  })
}
