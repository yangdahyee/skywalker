import { useState } from "react"

export interface AlertDialogState {
  isOpen: boolean
  title: string
  message: string
  type: "ALERT" | "CONFIRM"
  onConfirm?: () => void
}

const INITIAL_STATE: AlertDialogState = { isOpen: false, title: "", message: "", type: "ALERT" }

// CommunityPage/HoloChatPage/TodoPage에 각각 복붙되어 있던 커스텀 alert/confirm 상태 관리를 한 곳으로 추출
export function useAlertDialog() {
  const [alertState, setAlertState] = useState<AlertDialogState>(INITIAL_STATE)

  const showAlert = (title: string, message: string, onConfirm?: () => void) => {
    setAlertState({ isOpen: true, title, message, type: "ALERT", onConfirm })
  }

  const showConfirm = (title: string, message: string, onConfirm: () => void) => {
    setAlertState({ isOpen: true, title, message, type: "CONFIRM", onConfirm })
  }

  const closeAlert = () => setAlertState((prev) => ({ ...prev, isOpen: false }))

  return { alertState, showAlert, showConfirm, closeAlert }
}
