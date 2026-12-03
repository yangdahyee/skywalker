// src/components/MenuModal.tsx
import { useRef, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { gsap } from "gsap"
import { useAuthStore } from "../../store/useAuthStore"
import { useSignOut } from "../../hooks/mutations/use-sign-out"
import { useAppModeStore } from "../../store/useAppModeStore"
import type { ReactNode } from "react"

interface MenuModalProps {
  onClose: () => void
}

// 공부 모드 링크 타일 (일반 모드 타일과 같은 모양, 아이콘만 다름)
function MenuTile({ label, icon, onClick }: { label: string; icon: ReactNode; onClick: () => void }) {
  return (
    <div onClick={onClick} className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-slate-900 hover:bg-[#FFFDF9] rounded-xl cursor-pointer transition-all group">
      <div className="w-11 h-11 group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
        <svg viewBox="0 0 100 100" className="w-full h-full">
          {icon}
        </svg>
      </div>
      <span className="text-[9px] font-black mt-2 text-slate-800 bg-white border border-slate-900 px-1 py-0.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,1)] text-center w-full truncate">{label}</span>
    </div>
  )
}

// 공부 모드 메뉴 — 순서는 routes.tsx의 isStudyMenu 카드 순서와 동일
const STUDY_LINKS: { path: string; label: string; icon: ReactNode }[] = [
  {
    path: "/study-stopwatch",
    label: "공부 스톱워치",
    icon: (
      <>
        <rect x="42" y="6" width="16" height="9" fill="#7DD3FC" stroke="#1A1A1A" strokeWidth="3.5" rx="2" />
        <circle cx="50" cy="58" r="34" fill="#7DD3FC" stroke="#1A1A1A" strokeWidth="4" />
        <circle cx="50" cy="58" r="25" fill="#FFFDF9" stroke="#1A1A1A" strokeWidth="3" />
        <line x1="50" y1="58" x2="50" y2="40" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
        <line x1="50" y1="58" x2="63" y2="58" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
        <circle cx="50" cy="58" r="3.5" fill="#1A1A1A" />
      </>
    ),
  },
  {
    path: "/stats",
    label: "공부 통계",
    icon: (
      <>
        <rect x="12" y="12" width="76" height="76" rx="6" fill="#A7F3D0" stroke="#1A1A1A" strokeWidth="4" />
        <rect x="24" y="52" width="12" height="26" fill="#1A1A1A" />
        <rect x="44" y="32" width="12" height="46" fill="#1A1A1A" />
        <rect x="64" y="44" width="12" height="34" fill="#1A1A1A" />
      </>
    ),
  },
  {
    path: "/todo",
    label: "Daily Log",
    icon: (
      <>
        <rect x="18" y="10" width="64" height="80" rx="4" fill="#C7D2FE" stroke="#1A1A1A" strokeWidth="4" />
        <polyline points="28,34 34,40 44,28" fill="none" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="52" y1="34" x2="72" y2="34" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
        <polyline points="28,60 34,66 44,54" fill="none" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="52" y1="60" x2="72" y2="60" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
      </>
    ),
  },
  {
    path: "/focus",
    label: "집중 타이머",
    icon: (
      <>
        <path d="M 24,10 L 76,10 L 76,18 Q 76,40 52,50 Q 76,60 76,82 L 76,90 L 24,90 L 24,82 Q 24,60 48,50 Q 24,40 24,18 Z" fill="#FDBA74" stroke="#1A1A1A" strokeWidth="4" strokeLinejoin="round" />
        <path d="M 36,82 Q 50,64 64,82 Z" fill="#1A1A1A" />
      </>
    ),
  },
  {
    path: "/habittracker",
    label: "습관 트래커",
    icon: (
      <>
        <rect x="12" y="18" width="76" height="70" rx="5" fill="#FDE68A" stroke="#1A1A1A" strokeWidth="4" />
        <line x1="12" y1="36" x2="88" y2="36" stroke="#1A1A1A" strokeWidth="4" />
        <line x1="32" y1="10" x2="32" y2="24" stroke="#1A1A1A" strokeWidth="5" strokeLinecap="round" />
        <line x1="68" y1="10" x2="68" y2="24" stroke="#1A1A1A" strokeWidth="5" strokeLinecap="round" />
        <polyline points="34,62 46,73 68,50" fill="none" stroke="#1A1A1A" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
]
const NORMAL_LINK_COUNT = 6 // 피시, 방명록, 그로구 산책, 간식 타임, 스탑워치, 홀로챗

export default function MenuModal({ onClose }: MenuModalProps) {
  const modalRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const { user, isLoggedIn } = useAuthStore()
  const { mutate: handleSignOut } = useSignOut()
  // 메인 화면과 같은 모드 값을 읽어, 지금 모드의 링크만 보여준다 (여기서 바로 모드 전환도 가능)
  const mode = useAppModeStore((state) => state.mode)
  const setMode = useAppModeStore((state) => state.setMode)
  const isStudyMode = mode === "study"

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

        {/* 모드 전환 스위치 — 메인 화면의 그로구 클릭과 같은 전역 모드 값을 바꾼다 */}
        <div className="bg-[#FFFDF9] border-b-2 border-slate-900 px-4 py-1.5 flex items-center justify-between text-[9px] font-black">
          <span className="text-slate-500 tracking-widest">MODE</span>
          <div className="flex border-2 border-slate-900 rounded-md overflow-hidden">
            {(
              [
                { key: "normal", label: "🚀 일반" },
                { key: "study", label: "📚 공부" },
              ] as const
            ).map((option) => (
              <button
                key={option.key}
                onClick={() => setMode(option.key)}
                aria-pressed={mode === option.key}
                className={`px-2.5 py-0.5 transition-all cursor-pointer ${mode === option.key ? "bg-slate-900 text-[#FDF2E9]" : "hover:bg-slate-100"}`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* 윈도우 폴더 내부 링크 보드 */}
        <div className="p-4 bg-[#FDF2E9] bg-[linear-gradient(to_right,#EDD9C4_1px,transparent_1px),linear-gradient(to_bottom,#EDD9C4_1px,transparent_1px)] bg-[size:1.5rem_1.5rem] min-h-[220px] grid grid-cols-4 gap-2 items-start">
          {/* 링크 1: 메인 기지 홈 화면 이동 (/) */}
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

          {isStudyMode ? (
            /* 📚 공부 모드 링크 */
            STUDY_LINKS.map((link) => <MenuTile key={link.path} label={link.label} icon={link.icon} onClick={() => handleNavigate(link.path)} />)
          ) : (
            /* 🚀 일반 모드 링크 */
            <>
              {/* 링크 2: 다크 초코 물고기 (아래 순서는 MainPage 대시보드 카드에 노출되는 순서와 동일하게 정렬) */}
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

              {/* 링크 3: 방명록 (/guestbook 실제 내용 = 로그인 없이 남기는 메모 카드들 → 노트/메모장 모양) */}
              <div
                onClick={() => handleNavigate("/guestbook")}
                className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-slate-900 hover:bg-[#FFFDF9] rounded-xl cursor-pointer transition-all group"
              >
                <div className="w-11 h-11 text-[#C4B5FD] group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
                  <svg viewBox="0 0 100 100" className="w-full h-full">
                    {/* 메모 카드 본체 */}
                    <rect x="16" y="15" width="68" height="70" rx="4" fill="#C4B5FD" stroke="#1A1A1A" strokeWidth="4" />
                    {/* 손글씨를 표현하는 가로줄 세 개 */}
                    <line x1="28" y1="38" x2="72" y2="38" stroke="#1A1A1A" strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="28" y1="52" x2="72" y2="52" stroke="#1A1A1A" strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="28" y1="66" x2="56" y2="66" stroke="#1A1A1A" strokeWidth="3.5" strokeLinecap="round" />
                  </svg>
                </div>
                <span className="text-[9px] font-black mt-2 text-slate-800 bg-white border border-slate-900 px-1 py-0.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,1)] text-center w-full truncate">
                  방명록
                </span>
              </div>

              {/* 링크 3.5: 그로구 산책 (/stopgrogu 실제 내용 = 경로를 따라 걷는 그로구를 클릭해서 세우는 미니 게임 → 발자국 모양) */}
              <div
                onClick={() => handleNavigate("/stopgrogu")}
                className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-slate-900 hover:bg-[#FFFDF9] rounded-xl cursor-pointer transition-all group"
              >
                <div className="w-11 h-11 text-[#5AB993] group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
                  <svg viewBox="0 0 100 100" className="w-full h-full">
                    {/* 점선 경로 가이드 */}
                    <path d="M 15,80 Q 40,20 85,25" fill="none" stroke="#1A1A1A" strokeWidth="3" strokeDasharray="6 7" strokeLinecap="round" opacity="0.35" />
                    {/* 발자국 두 개 */}
                    <ellipse cx="30" cy="66" rx="10" ry="14" fill="#5AB993" stroke="#1A1A1A" strokeWidth="3" transform="rotate(-20 30 66)" />
                    <ellipse cx="58" cy="40" rx="9" ry="13" fill="#5AB993" stroke="#1A1A1A" strokeWidth="3" transform="rotate(15 58 40)" />
                  </svg>
                </div>
                <span className="text-[9px] font-black mt-2 text-slate-800 bg-white border border-slate-900 px-1 py-0.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,1)] text-center w-full truncate">
                  그로구 산책
                </span>
              </div>

              {/* 링크 4: 간식 타임 (/game 실제 내용 = 마카롱/개구리 간식을 받아내는 타임어택 게임 → 마카롱 모양) */}
              <div
                onClick={() => handleNavigate("/game")}
                className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-slate-900 hover:bg-[#FFFDF9] rounded-xl cursor-pointer transition-all group"
              >
                <div className="w-11 h-11 text-[#E8B979] group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
                  <svg viewBox="0 0 100 100" className="w-full h-full">
                    {/* 쿠키 반죽 원판 */}
                    <circle cx="50" cy="50" r="35" fill="#E8B979" stroke="#1A1A1A" strokeWidth="4" />
                    {/* 초코칩 */}
                    <circle cx="37" cy="37" r="5" fill="#6B4226" stroke="#1A1A1A" strokeWidth="1" />
                    <circle cx="60" cy="33" r="4.5" fill="#6B4226" stroke="#1A1A1A" strokeWidth="1" />
                    <circle cx="64" cy="60" r="5" fill="#6B4226" stroke="#1A1A1A" strokeWidth="1" />
                    <circle cx="35" cy="62" r="4.5" fill="#6B4226" stroke="#1A1A1A" strokeWidth="1" />
                    <circle cx="50" cy="50" r="4" fill="#6B4226" stroke="#1A1A1A" strokeWidth="1" />
                  </svg>
                </div>
                <span className="text-[9px] font-black mt-2 text-slate-800 bg-white border border-slate-900 px-1 py-0.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,1)] text-center w-full truncate">
                  간식 타임
                </span>
              </div>

              {/* 링크 5: 스탑워치 (실제 스톱워치 다이얼 모양) */}
              <div
                onClick={() => handleNavigate("/stopwatch")}
                className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-slate-900 hover:bg-[#FFFDF9] rounded-xl cursor-pointer transition-all group"
              >
                <div className="w-11 h-11 text-[#c9ff6b] group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
                  <svg viewBox="0 0 100 100" className="w-full h-full">
                    {/* 상단 크라운 버튼 + 사이드 버튼 */}
                    <line x1="50" y1="10" x2="50" y2="2" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
                    <rect x="42" y="6" width="16" height="9" fill="#c9ff6b" stroke="#1A1A1A" strokeWidth="3.5" rx="2" />
                    <circle cx="76" cy="27" r="6" fill="#c9ff6b" stroke="#1A1A1A" strokeWidth="3.5" />
                    {/* 원형 본체 다이얼 */}
                    <circle cx="50" cy="58" r="34" fill="#c9ff6b" stroke="#1A1A1A" strokeWidth="4" />
                    <circle cx="50" cy="58" r="25" fill="#FFFDF9" stroke="#1A1A1A" strokeWidth="3" />
                    {/* 초침 / 분침 */}
                    <line x1="50" y1="58" x2="50" y2="40" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
                    <line x1="50" y1="58" x2="63" y2="58" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
                    <circle cx="50" cy="58" r="3.5" fill="#1A1A1A" />
                  </svg>
                </div>
                <span className="text-[9px] font-black mt-2 text-slate-800 bg-white border border-slate-900 px-1 py-0.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,1)] text-center w-full truncate">
                  스탑워치
                </span>
              </div>

              {/* 링크 6: 홀로챗 */}
              <div
                onClick={() => handleNavigate("/holo")}
                className="flex flex-col items-center p-3 border-2 border-dashed border-transparent hover:border-slate-900 hover:bg-[#FFFDF9] rounded-xl cursor-pointer transition-all group"
              >
                <div className="w-11 h-11 text-[#7dd3fc] group-hover:scale-110 transition-transform filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
                  <svg viewBox="0 0 100 100" className="w-full h-full">
                    <path
                      d="M 18,15 L 82,15 Q 90,15 90,23 L 90,60 Q 90,68 82,68 L 45,68 L 25,88 L 25,68 L 18,68 Q 10,68 10,60 L 10,23 Q 10,15 18,15 Z"
                      fill="#7dd3fc"
                      stroke="#1A1A1A"
                      strokeWidth="4"
                      strokeLinejoin="round"
                    />
                    <circle cx="32" cy="41" r="4" fill="#1A1A1A" />
                    <circle cx="50" cy="41" r="4" fill="#1A1A1A" />
                    <circle cx="68" cy="41" r="4" fill="#1A1A1A" />
                  </svg>
                </div>
                <span className="text-[9px] font-black mt-2 text-slate-800 bg-white border border-slate-900 px-1 py-0.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,1)] text-center w-full truncate">
                  홀로챗
                </span>
              </div>

            </>
          )}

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
          <span>ITEMS: {1 + (isStudyMode ? STUDY_LINKS.length : NORMAL_LINK_COUNT) + (isLoggedIn ? 1 : 2)}</span>
        </div>
      </div>
    </div>
  )
}
