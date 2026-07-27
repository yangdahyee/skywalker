import { useNavigate } from "react-router-dom"
import { useAuthStore } from "../store/useAuthStore"

const DEFAULT_TITLE = "🚨 SECURITY_BREACH: UNKNOWN_PILOT"
const DEFAULT_MESSAGE = "로그인이 필요합니다."

// CommunityPage/HoloChatPage에서 "액션 실행 전 로그인 여부부터 확인" 하던 패턴을 추출.
// 로그인 상태면 action을 바로 실행하고, 아니면 alert를 띄운 뒤 확인 시 /login으로 보낸다.
export function useRequireLogin(showAlert: (title: string, message: string, onConfirm?: () => void) => void) {
  const navigate = useNavigate()
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn)

  return function requireLogin(action: () => void, options?: { title?: string; message?: string }) {
    if (!isLoggedIn) {
      showAlert(options?.title ?? DEFAULT_TITLE, options?.message ?? DEFAULT_MESSAGE, () => navigate("/login"))
      return
    }
    action()
  }
}
