import { useMutation } from "@tanstack/react-query"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { signInWithPasswordApi } from "../../api/auth"
import { useAuthStore } from "../../store/useAuthStore"
import { translateErrorMessage } from "../../utils/errorMessage"
import type { AuthError } from "@supabase/supabase-js"

export const useSignInWithPassword = () => {
  const navigate = useNavigate()
  const setSession = useAuthStore((state) => state.setSession)

  return useMutation({
    mutationFn: signInWithPasswordApi,

    onSuccess: (response) => {
      if (response.data.user) {
        setSession(response.data.user)
        toast.success("로그인 되었습니다.")
        navigate("/")
      }
    },

    // LoginPage가 이 mutation의 error.message를 폼 하단에 그대로 렌더링하므로,
    // 여기서 번역해두면 인라인 에러 표시와 전역 실패 토스트(main.tsx) 둘 다 같은 한글 문구를 보여준다
    onError: (error: AuthError) => {
      error.message = translateErrorMessage(error)
    },
  })
}
