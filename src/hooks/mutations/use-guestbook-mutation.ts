import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { createGuestbookApi, deleteGuestbookApi } from "../../api/guestbook"
import type { PostgrestError } from "@supabase/supabase-js"

export function useCreateGuestbook() {
  const queryClient = useQueryClient()

  return useMutation<unknown, PostgrestError, { nickname: string; message: string; password: string }>({
    mutationFn: createGuestbookApi,
    onSuccess: () => {
      // 글쓰기 성공 시 캐시를 강제 무효화하여 화면을 즉시 새로고침
      queryClient.invalidateQueries({ queryKey: ["guestbook"] })
      toast.success("방명록에 남겼어요.")
    },
    onError: () => {
      toast.error("등록에 실패했어요. 잠시 후 다시 시도해주세요.")
    },
  })
}

export function useDeleteGuestbook() {
  const queryClient = useQueryClient()

  return useMutation<boolean, PostgrestError, { id: number; password: string }>({
    mutationFn: deleteGuestbookApi,
    onSuccess: (matched) => {
      if (!matched) {
        toast.error("비밀번호가 일치하지 않아요.")
        return
      }
      // 삭제 성공 시 캐시 무효화
      queryClient.invalidateQueries({ queryKey: ["guestbook"] })
      toast.success("삭제했어요.")
    },
    onError: () => {
      toast.error("삭제에 실패했어요. 잠시 후 다시 시도해주세요.")
    },
  })
}
