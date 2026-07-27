import type { AlertDialogState } from "../../hooks/useAlertDialog"

interface AlertDialogProps extends AlertDialogState {
  onClose: () => void
}

// CommunityPage/HoloChatPage/TodoPage에 반복되던 커스텀 alert/confirm 모달 UI를 공용 컴포넌트로 추출
export default function AlertDialog({ isOpen, title, message, type, onConfirm, onClose }: AlertDialogProps) {
  if (!isOpen) return null

  const handleConfirm = () => {
    onConfirm?.()
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-[#1A3A4B]/60 z-9999 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#FFFDF9] border-2 border-[#1A3A4B] rounded-md shadow-[8px_8px_0px_rgba(26,58,75,1)] w-full max-w-sm flex flex-col overflow-hidden text-[#1A3A4B] animate-in fade-in zoom-in-95 duration-100">
        <div className="bg-[#97BDD7] border-b-2 border-[#1A3A4B] px-4 py-3 font-black text-xs tracking-wider uppercase flex items-center gap-2">
          <span>{title}</span>
        </div>
        <div className="p-5 flex flex-col gap-5">
          <p className="text-xs font-semibold leading-relaxed text-[#2D4D5C] whitespace-pre-line">{message}</p>
          <div className="flex items-center justify-end gap-3 text-xs">
            {type === "CONFIRM" && (
              <button
                onClick={onClose}
                className="px-4 py-2 border border-[#1A3A4B] rounded-sm font-bold text-[#1A3A4B] hover:bg-[#1A3A4B]/10 active:scale-95 transition-all cursor-pointer"
              >
                아니오
              </button>
            )}
            <button
              onClick={handleConfirm}
              className="px-4 py-2 border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] font-black rounded-sm shadow-[3px_3px_0px_rgba(26,58,75,0.2)] hover:bg-[#254F66] hover:text-white active:translate-y-[1px] active:translate-x-[1px] active:shadow-none transition-all cursor-pointer"
            >
              {type === "CONFIRM" ? "네" : ":: CONFIRM"}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
