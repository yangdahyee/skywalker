import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { createPostApi, deletePostApi } from "../../api/posts";
import type { PostgrestError } from "@supabase/supabase-js";

export function useCreatePost() {
  const queryClient = useQueryClient();

  return useMutation<unknown, PostgrestError, { title: string; content: string; userId: string; nickname: string }>({
    mutationFn: createPostApi,
    onSuccess: () => {
      // 글쓰기 성공 시 캐시를 강제 무효화하여 화면을 즉시 새로고침
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      toast.success("등록했어요.");
    },
  });
}

export function useDeletePost() {
  const queryClient = useQueryClient();

  return useMutation<unknown, PostgrestError, number>({
    mutationFn: deletePostApi,
    onSuccess: () => {
      // 삭제 성공 시 캐시 무효화
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      toast.success("삭제했어요.");
    },
  });
}