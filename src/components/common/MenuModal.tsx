// src/components/MenuModal.tsx
import { useRef, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { gsap } from "gsap"
import { useAuthStore } from "../../store/useAuthStore"
import { useSignOut } from "../../hooks/mutations/use-sign-out"

interface MenuModalProps {
  onClose: () => void
}

export default function MenuModal({ onClose }: MenuModalProps) {
  const modalRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const { user, isLoggedIn } = useAuthStore()
  const { mutate: handleSignOut } = useSignOut()

  useEffect(() => {
    // 팝업 창이 열릴 때 GSAP 애니메이션 가동 (scale과 opacity를 정상화)
    if (modalRef.current) {
      gsap.fromTo(modalRef.current, { scale: 0.3, opacity: 0, y: 50 }, { scale: 1, opacity: 1, y: 0, duration: 0.4, ease: "back.out(1.5)" })
    }
  }, [])

  // ❌ 윈도우 폴더 창 닫기 애니메이션
  const handleClose = () => {
    if (modalRef.current) {
      gsap.to(modalRef.current, {
        scale: 0.5,
        opacity: 0,
        y: 30,
        duration: 0.25,
        ease: "power2.in",
        onComplete: onClose, // 애니메이션이 완전히 끝난 후 상위 컴포넌트의 상태를 false로 변경
      })
    } else {
      onClose()
    }
  }

  // 🧭 단일 진실 공급원 주소 성계 워프 내비게이션 핸들러
  const handleNavigate = (path: string) => {
    navigate(path)
    onClose() // 이동 완료 후 폴더 레이어 닫기
  }

  return (
    <div className="fixed inset-0 bg-slate-950/40 z-99999 backdrop-blur-sm flex items-center justify-center font-mono cursor-default" style={{ cursor: "default" }}>
      <div
        ref={modalRef}
        className="bg-[#FFFDF9] border-[4px] border-slate-900 rounded-2xl p-1 shadow-[10px_10px_0px_0px_rgba(0,0,0,1)] w-[460px] flex flex-col overflow-hidden select-none text-slate-900"
      >
        {/* 상단 윈도우 컨트롤 헤더 */}
        <div className="bg-slate-900 text-[#FDF2E9] text-[11px] rounded-xl font-black px-4 py-2 flex items-center justify-between tracking-widest">
          <span>📂 SPACE_OS_HUD:\PROJECTS_MENU</span>
          <button
            onClick={handleClose}
            className="bg-[#FF6B6B] border-2 border-slate-900 text-slate-950 font-black text-[12px] w-6 h-6 flex items-center justify-center rounded shadow-[1.5px_1.5px_0px_rgba(0,0,0,1)] hover:bg-rose-500 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
          >
            ×
          </button>
        </div>

        {/* 유저 정보 / 상태 */}
        <div className="bg-slate-100 border-b-2 border-slate-900 p-2 text-[9px] font-black text-slate-600 flex justify-between px-4 items-center select-none">
          <div className="text-slate-900 py-0.5 text-[11px] tracking-wide uppercase">{isLoggedIn ? `PILOT: ${user?.user_metadata?.nickname || "AUTHENTICATED"}` : "ANONYMOUS_DRIVE"}</div>
          <div>
            STATUS: <span className="text-emerald-600">ONLINE</span>
          </div>
        </div>

        {/* 윈도우 폴더 내부 링크 보드 */}
        <div className="p-4 bg-[#FDF2E9] bg-[linear-gradient(to_right,#EDD9C4_1px,transparent_1px),linear-gradient(to_bottom,#EDD9C4_1px,transparent_1px)] bg-[size:1.5rem_1.5rem] min-h-[220px] grid grid-cols-4 gap-2 items-start">
          {/* 링크 4: 메인 기지 홈 화면 이동 (/) */}
          <div
            onClick={() => handleNavigate("/")}
            className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-slate-900 hover:bg-[#FFFDF9] rounded-xl cursor-pointer transition-all group"
          >
            <div className="w-11 h-11 text-[#FFD166] group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <polygon points="50,12 12,46 22,46 22,88 40,88 40,60 60,60 60,88 78,88 78,46 88,46" fill="#FFD166" stroke="#1A1A1A" strokeWidth="4" strokeLinejoin="round" />
                <rect x="66" y="22" width="8" height="14" fill="#FFD166" stroke="#1A1A1A" strokeWidth="3" />
              </svg>
            </div>
            <span className="text-[9px] font-black mt-2 text-slate-800 bg-white border border-slate-900 px-1 py-0.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,1)] text-center w-full truncate">
              메인 기지
            </span>
          </div>

          {/* 링크 1: 디자인 참고 */}
          <div
            onClick={() => handleNavigate("/design")}
            className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-slate-900 hover:bg-[#FFFDF9] rounded-xl cursor-pointer transition-all group"
          >
            <div className="w-11 h-11 text-[#FFC5D3] group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <path d="M 20,10 L 65,10 L 80,25 L 80,90 L 20,90 Z" fill="#FFC5D3" stroke="#1A1A1A" strokeWidth="4" />
                <polygon points="65,10 65,25 80,25" fill="#FFFDF9" stroke="#1A1A1A" strokeWidth="3" />
                <line x1="32" y1="45" x2="68" y2="45" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
                <line x1="32" y1="60" x2="55" y2="60" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </div>
            <span className="text-[9px] font-black mt-2 text-slate-800 bg-white border border-slate-900 px-1 py-0.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,1)] text-center w-full truncate">
              디자인 참고
            </span>
          </div>

          {/* 링크 2: 간식 타임 */}
          <div
            onClick={() => handleNavigate("/game")}
            className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-slate-900 hover:bg-[#FFFDF9] rounded-xl cursor-pointer transition-all group"
          >
            <div className="w-11 h-11 text-[#C5B4E3] group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <path d="M 20,10 L 65,10 L 80,25 L 80,90 L 20,90 Z" fill="#C5B4E3" stroke="#1A1A1A" strokeWidth="4" />
                <polygon points="65,10 65,25 80,25" fill="#FFFDF9" stroke="#1A1A1A" strokeWidth="3" />
                <line x1="32" y1="45" x2="68" y2="45" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
                <line x1="32" y1="60" x2="55" y2="60" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </div>
            <span className="text-[9px] font-black mt-2 text-slate-800 bg-white border border-slate-900 px-1 py-0.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,1)] text-center w-full truncate">
              간식 타임
            </span>
          </div>

          {/* 링크 3: 그로구 픽 */}
          <div
            onClick={() => handleNavigate("/cartoon")}
            className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-slate-900 hover:bg-[#FFFDF9] rounded-xl cursor-pointer transition-all group"
          >
            <div className="w-11 h-11 text-[#FF6B6B] group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <rect x="15" y="20" width="70" height="60" fill="#FF6B6B" stroke="#1A1A1A" strokeWidth="4" rx="4" />
                <path d="M 25,35 Q 50,65 75,35" fill="none" stroke="#FFF" strokeWidth="4" />
                <circle cx="50" cy="55" r="5" fill="#FFD166" stroke="#1A1A1A" strokeWidth="2" />
              </svg>
            </div>
            <span className="text-[9px] font-black mt-2 text-slate-800 bg-white border border-slate-900 px-1 py-0.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,1)] text-center w-full truncate">
              그로구 픽
            </span>
          </div>

          {/* 링크 4: 스탑워치 */}
          <div
            onClick={() => handleNavigate("/stopwatch")}
            className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-slate-900 hover:bg-[#FFFDF9] rounded-xl cursor-pointer transition-all group"
          >
            <div className="w-11 h-11 text-[#c9ff6b] group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <path d="M 20,10 L 65,10 L 80,25 L 80,90 L 20,90 Z" fill="#c9ff6b" stroke="#1A1A1A" strokeWidth="4" />
                <polygon points="65,10 65,25 80,25" fill="#FFFDF9" stroke="#1A1A1A" strokeWidth="3" />
                <line x1="32" y1="45" x2="68" y2="45" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
                <line x1="32" y1="60" x2="55" y2="60" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </div>
            <span className="text-[9px] font-black mt-2 text-slate-800 bg-white border border-slate-900 px-1 py-0.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,1)] text-center w-full truncate">
              스탑워치
            </span>
          </div>

          {/* 링크 5 : 다크 초코 물고기 */}
          <div
            onClick={() => handleNavigate("/fish")}
            className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-slate-900 hover:bg-[#FFFDF9] rounded-xl cursor-pointer transition-all group"
          >
            <div className="w-11 h-11 text-[#A7F3D0] group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <path d="M 12,50 C 30,25 65,32 82,50 C 65,68 30,75 12,50 Z" fill="#8B5A2B" stroke="#1A1A1A" strokeWidth="4" />
                <polygon points="82,50 94,36 90,50 94,64" fill="#603813" stroke="#1A1A1A" strokeWidth="3" strokeLinejoin="round" />
                <circle cx="28" cy="45" r="4" fill="#FFF" stroke="#1A1A1A" strokeWidth="2" />
                <circle cx="28" cy="45" r="1.5" fill="#000" />
              </svg>
            </div>
            <span className="text-[9px] font-black mt-2 text-slate-800 bg-white border border-slate-900 px-1 py-0.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,1)] text-center w-full truncate">
              초코 피시
            </span>
          </div>

          {/* 링크 6: 데일리 로그(투두 + 회고) - 로그인 전용이라 미리 확인 후 아니면 바로 로그인으로 보냄 (페이지 트랜지션 중복 재생 방지) */}
          <div
            onClick={() => handleNavigate(isLoggedIn ? "/todo" : "/login")}
            className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-slate-900 hover:bg-[#FFFDF9] rounded-xl cursor-pointer transition-all group"
          >
            <div className="w-11 h-11 text-[#a5b4fc] group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <rect x="18" y="12" width="64" height="76" fill="#a5b4fc" stroke="#1A1A1A" strokeWidth="4" rx="4" />
                <rect x="30" y="30" width="12" height="12" fill="#FFFDF9" stroke="#1A1A1A" strokeWidth="3" />
                <line x1="48" y1="36" x2="70" y2="36" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
                <rect x="30" y="52" width="12" height="12" fill="#FFFDF9" stroke="#1A1A1A" strokeWidth="3" />
                <line x1="48" y1="58" x2="70" y2="58" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </div>
            <span className="text-[9px] font-black mt-2 text-slate-800 bg-white border border-slate-900 px-1 py-0.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,1)] text-center w-full truncate">
              데일리 로그
            </span>
          </div>

          {/* 링크 7: 집중 타이머(뽀모도로) - 로그인 전용이라 미리 확인 후 아니면 바로 로그인으로 보냄 */}
          <div
            onClick={() => handleNavigate(isLoggedIn ? "/focus" : "/login")}
            className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-slate-900 hover:bg-[#FFFDF9] rounded-xl cursor-pointer transition-all group"
          >
            <div className="w-11 h-11 text-[#fdba74] group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <circle cx="50" cy="55" r="34" fill="#fdba74" stroke="#1A1A1A" strokeWidth="4" />
                <line x1="50" y1="55" x2="50" y2="32" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
                <line x1="50" y1="55" x2="66" y2="60" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
                <rect x="40" y="10" width="20" height="8" fill="#FFFDF9" stroke="#1A1A1A" strokeWidth="3" rx="2" />
              </svg>
            </div>
            <span className="text-[9px] font-black mt-2 text-slate-800 bg-white border border-slate-900 px-1 py-0.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,1)] text-center w-full truncate">
              집중 타이머
            </span>
          </div>

          {/* ---------------------------------------------------------------------- */}
          {/* 🔒 3. 동적 인증 오버레이 파트 분기점 (로그인 유무에 따라 폴더 아이콘 완전 자동 스왑) */}
          {/* ---------------------------------------------------------------------- */}
          {isLoggedIn ? (
            /* [A] 로그인 완료 상태: 닉네임 확인 및 로그아웃(탈출) 폴더 개방 */
            <div
              onClick={() => {
                handleSignOut()
                onClose() // 로그아웃 성공 시 모달 즉시 닫기
              }}
              className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-red-500 hover:bg-red-50 rounded-xl cursor-pointer transition-all group"
            >
              <div className="w-11 h-11 text-red-400 group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  <rect x="15" y="15" width="60" height="70" fill="#F87171" stroke="#1A1A1A" strokeWidth="4" />
                  <polygon points="65,50 45,30 45,42 25,42 25,58 45,58 45,70" fill="#FFF" stroke="#1A1A1A" strokeWidth="3" />
                </svg>
              </div>
              <span className="text-[9px] font-black mt-2 text-red-700 bg-white border border-red-500 px-2 py-0.5 rounded shadow-[1px_1px_0px_rgba(239,68,68,0.2)] text-center w-full truncate">
                로그아웃
              </span>
            </div>
          ) : (
            /* [B] 비로그인 상태: 로그인과 회원가입 폴더 노출 */
            <>
              <div
                onClick={() => handleNavigate("/login")}
                className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-[#00e1f5] hover:bg-cyan-50 rounded-xl cursor-pointer transition-all group"
              >
                <div className="w-11 h-11 text-[#00e1f5] group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
                  <svg viewBox="0 0 100 100" className="w-full h-full">
                    <rect x="20" y="25" width="60" height="55" fill="#00e1f5" stroke="#1A1A1A" strokeWidth="4" rx="4" />
                    <circle cx="50" cy="45" r="8" fill="#FFF" stroke="#1A1A1A" strokeWidth="3" />
                    <path d="M 35,72 C 35,58 65,58 65,72" fill="none" stroke="#1A1A1A" strokeWidth="4" />
                  </svg>
                </div>
                <span className="text-[9px] font-black mt-2 text-cyan-800 bg-white border border-[#00e1f5] px-1 py-0.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,1)] text-center w-full truncate">
                  🔑 로그인
                </span>
              </div>

              <div
                onClick={() => handleNavigate("/signup")}
                className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-[#ffb7d5] hover:bg-pink-50 rounded-xl cursor-pointer transition-all group"
              >
                <div className="w-11 h-11 text-[#ffb7d5] group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
                  <svg viewBox="0 0 100 100" className="w-full h-full">
                    <path d="M 25,20 L 75,20 L 85,35 L 85,85 L 15,85 L 15,35 Z" fill="#ffb7d5" stroke="#1A1A1A" strokeWidth="4" />
                    <line x1="50" y1="40" x2="50" y2="66" stroke="#1A1A1A" strokeWidth="5" strokeLinecap="round" />
                    <line x1="37" y1="53" x2="63" y2="53" stroke="#1A1A1A" strokeWidth="5" strokeLinecap="round" />
                  </svg>
                </div>
                <span className="text-[9px] font-black mt-2 text-pink-800 bg-white border border-[#ffb7d5] px-1 py-0.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,1)] text-center w-full truncate">
                  🚀 회원가입
                </span>
              </div>
            </>
          )}
        </div>

        {/* 하단 시스템 인포 영역 장식용 패널 유지 */}
        <div className="bg-slate-900 border-t-2 rounded-xl border-slate-950 p-2 text-[8px] font-bold text-slate-500 flex justify-between px-4">
          <span>SYSTEM: GLOBAL_NAV_ACTIVE</span>
          <span>ITEMS: {isLoggedIn ? "9" : "10"}</span>
        </div>
      </div>
    </div>
  )
}
