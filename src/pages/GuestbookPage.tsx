// src/pages/GuestbookPage.tsx
import React, { useState } from "react"
import { useFetchGuestbook } from "../hooks/queries/use-fetch-guestbook"
import { useCreateGuestbook, useDeleteGuestbook } from "../hooks/mutations/use-guestbook-mutation"
import type { GuestbookEntry } from "../types/guestbook"
import MenuModal from "../components/common/MenuModal"

const NICKNAME_MAX = 20
const MESSAGE_MAX = 500
const PASSWORD_PATTERN = /^[0-9]{4}$/

export default function GuestbookPage() {
  const { data: entries, isLoading, isError } = useFetchGuestbook()
  const { mutate: createGuestbook, isPending: isCreating } = useCreateGuestbook()
  const { mutate: deleteGuestbook, isPending: isDeleting } = useDeleteGuestbook()

  // 폼 입력값 상태 제어 (로그인 없이 닉네임 + 삭제용 비밀번호를 직접 입력받음)
  const [nickname, setNickname] = useState("")
  const [message, setMessage] = useState("")
  const [password, setPassword] = useState("")
  // 봇 차단용 허니팟 필드: 사람 눈에는 안 보이지만 자동입력 봇은 종종 채워 넣음
  const [honeypot, setHoneypot] = useState("")
  const [isModalOpen, setIsModalOpen] = useState(false)

  // 삭제 다이얼로그 상태 (어떤 글을 지울지 + 입력한 비밀번호)
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null)
  const [deletePassword, setDeletePassword] = useState("")

  // 모바일 및 헤더 공용 햄버거 메뉴 모달 상태 제어
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  // 글 제출 핸들러
  const handleSubmit = (e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    e.preventDefault()

    const trimmedNickname = nickname.trim()
    const trimmedMessage = message.trim()
    if (!trimmedNickname || !trimmedMessage || !PASSWORD_PATTERN.test(password)) return

    // 허니팟이 채워졌으면 봇으로 간주 -> 실제 요청은 보내지 않고 조용히 성공한 것처럼 창만 닫음
    if (honeypot) {
      setNickname("")
      setMessage("")
      setPassword("")
      setIsModalOpen(false)
      return
    }

    createGuestbook(
      { nickname: trimmedNickname.slice(0, NICKNAME_MAX), message: trimmedMessage.slice(0, MESSAGE_MAX), password },
      {
        onSuccess: () => {
          setNickname("")
          setMessage("")
          setPassword("")
          setIsModalOpen(false)
        },
      },
    )
  }

  // 삭제 다이얼로그 제출 핸들러
  const handleDeleteSubmit = (e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    e.preventDefault()
    if (deleteTargetId === null || !PASSWORD_PATTERN.test(deletePassword)) return

    deleteGuestbook(
      { id: deleteTargetId, password: deletePassword },
      {
        onSuccess: (matched) => {
          if (matched) {
            setDeleteTargetId(null)
            setDeletePassword("")
          }
        },
      },
    )
  }

  return (
    <div className="relative h-screen w-full bg-[#B2D0E5] text-[#1A3A4B] font-mono flex flex-col overflow-hidden">
      {/* 배경 레이어 */}
      <div className="absolute inset-0 opacity-[0.05] pointer-events-none z-0 mix-blend-overlay bg-[url('https://www.transparenttextures.com/patterns/stardust.png')]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1A3A4B_1px,transparent_1px),linear-gradient(to_bottom,#1A3A4B_1px,transparent_1px)] bg-[size:2.5rem_2.5rem] opacity-[0.07] pointer-events-none z-0" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_40%,rgba(26,58,75,0.08))] pointer-events-none z-0" />

      {/* 페이지 TITLE 라인 */}
      <header className="relative z-30 w-full border-b-2 border-[#1A3A4B] bg-[#97BDD7] shadow-sm shrink-0">
        <div className="max-w-7xl w-full mx-auto px-4 md:px-10 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="relative w-4 h-4 flex items-center justify-center">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#1A3A4B] opacity-40"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#1A3A4B]"></span>
            </div>
            <span className="font-black text-[18px] md:text-[20px] tracking-widest uppercase"> 방명록 </span>
          </div>
          <button
            onClick={() => setIsMenuOpen(true)}
            className="w-9 h-9 rounded-xl border-2 border-[#1A3A4B] flex items-center justify-center font-black hover:bg-[#4ECDC4] hover:text-slate-900 transition-all cursor-pointer active:scale-90 bg-[#FFFDF9]/60 shadow-[2px_2px_0px_rgba(26,58,75,1)] group"
            title="시스템 파일 메뉴 개방"
          >
            <svg viewBox="0 0 100 100" className="w-4 h-4 stroke-[#1A3A4B] stroke-[10] stroke-linecap-round group-hover:scale-110 transition-transform">
              <line x1="15" y1="25" x2="85" y2="25" />
              <line x1="15" y1="50" x2="85" y2="50" />
              <line x1="15" y1="75" x2="85" y2="75" />
            </svg>
          </button>
        </div>
      </header>

      {/* 메뉴줄 */}
      <div className="relative z-30 w-full border-b border-dashed border-[#1A3A4B]/40 bg-[#A2C3DC]/40 backdrop-blur-xs shrink-0">
        <div className="max-w-7xl w-full mx-auto px-4 md:px-10 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-[10px] font-bold tracking-widest text-[#1A3A4B] flex items-center gap-3">
            <span className="bg-[#1A3A4B] text-[#B2D0E5] px-2 py-0.5 rounded-xs font-black">OPEN CHANNEL</span>
            <span className="text-emerald-800 font-black flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
              ANONYMOUS_WELCOME
            </span>
            <span className="opacity-30 hidden sm:inline">|</span>
            <span className="hidden sm:inline">게시글: {entries?.length || 0} 개</span>
          </div>
          <button
            onClick={() => setIsModalOpen(true)}
            className="relative border-2 border-[#1A3A4B] text-[#B0CDE2] bg-[#1A3A4B] font-black tracking-widest text-xs py-2 px-5 rounded-md hover:bg-[#254F66] hover:text-white transition-all shadow-[3px_3px_0px_rgba(26,58,75,0.2)] active:translate-y-[2px] active:translate-x-[2px] active:shadow-none cursor-pointer overflow-hidden text-center"
          >
            메모 남기기
          </button>
        </div>
      </div>

      {/* holonet-scrollbar 클래스를 주입하여 전용 하이테크 스크롤 적용 */}
      <main className="relative z-10 flex-1 px-4 md:px-10 py-8 max-w-7xl w-full mx-auto overflow-y-auto holonet-scrollbar bg-[radial-gradient(#1a3a4b_0.5px,transparent_0.5px)] bg-[size:12px_12px] bg-opacity-5">
        {isLoading && (
          <div className="flex flex-col items-center justify-center py-40 text-xs font-bold tracking-widest text-[#1A3A4B] animate-pulse">📟 DATAPAD_SYNCING: STREAMING HOLO-NOTEPADS...</div>
        )}

        {isError && (
          <div className="border-2 border-red-600 bg-red-500/10 p-6 rounded-lg text-center text-xs font-bold text-red-900 tracking-wide shadow-md">
            🚨 CRITICAL_ERROR: MEMORY NODE CONNECTED REFUSED.
          </div>
        )}

        {!isLoading && !isError && entries?.length === 0 && (
          <div className="flex flex-col items-center justify-center py-40 text-xs font-bold text-[#1A3A4B]/60 border-2 border-dashed border-[#1A3A4B]/40 rounded-xl bg-[#fffdf9]/40 backdrop-blur-xs">
            아직 메모가 없어요!
          </div>
        )}

        {/* 메모 그리드 */}
        {!isLoading && !isError && entries && entries.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {entries.map((entry: GuestbookEntry) => {
              return (
                <div
                  key={entry.id}
                  className="border-2 border-[#1A3A4B] bg-[#FFFDF9] p-5 rounded-md shadow-[5px_5px_0px_rgba(26,58,75,0.8)] transition-all duration-200 flex flex-col justify-between gap-4 relative overflow-hidden transform hover:-translate-y-1 hover:shadow-[8px_8px_0px_rgba(26,58,75,0.9)]"
                >
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-2.5 border-b-2 border-x-2 border-[#1A3A4B] bg-[#B0CDE2]/80 rounded-b-xs pointer-events-none" />
                  <div className="absolute -bottom-2 -right-2 w-16 h-16 opacity-[0.06] bg-[radial-gradient(#1a3a4b_2px,transparent_2px)] bg-[size:6px_6px] pointer-events-none" />
                  <div className="absolute top-2 left-2 w-2 h-2 border-t border-l border-[#1A3A4B]/40" />
                  <div className="absolute top-2 right-2 w-2 h-2 border-t border-r border-[#1A3A4B]/40" />

                  <div>
                    <div className="flex items-start justify-between border-b border-dashed border-[#1A3A4B]/40 pb-2.5 mb-2">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[8px] font-black tracking-widest text-[#1A3A4B]/60 uppercase"> #{entry.id}</span>
                        <h3 className="font-black text-sm text-[#1A3A4B] tracking-tight leading-tight">{entry.nickname}</h3>
                      </div>

                      <button
                        onClick={() => {
                          setDeleteTargetId(entry.id)
                          setDeletePassword("")
                        }}
                        className="text-[9px] text-red-700 font-black px-1.5 py-0.5 border border-red-700 rounded-xs bg-red-50 hover:bg-red-700 hover:text-white transition-all cursor-pointer shrink-0 active:scale-95"
                      >
                        [삭제]
                      </button>
                    </div>
                    {/* 쪽지 본문 내부 스크롤바도 동일하게 holonet-scrollbar 처리 */}
                    <p className="text-xs text-[#2D4D5C] leading-relaxed font-semibold whitespace-pre-wrap min-h-[60px] max-h-[180px] overflow-y-auto holonet-scrollbar">{entry.message}</p>
                  </div>

                  <div className="flex justify-between items-center text-[10px] text-[#1A3A4B]/70 font-bold border-t border-[#1A3A4B]/20 pt-2.5 bg-[#1A3A4B]/5 -mx-5 -mb-5 px-5 py-2">
                    <span className="truncate max-w-[120px]">
                      PILOT: <span className="font-black text-[#1A3A4B]">{entry.nickname}</span>
                    </span>
                    <span className="font-mono text-[9px] tracking-tighter shrink-0 bg-[#B0CDE2]/40 px-1 py-0.5 rounded-xs">STARDATE: {new Date(entry.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </main>

      {/* 하단 푸터 */}
      <footer className="w-full shrink-0 relative z-10 mt-auto border-t border-[#1A3A4B]/10 bg-[#B2D0E5]">
        <div className="max-w-7xl w-full mx-auto px-4 md:px-10 text-center md:text-right text-[10px] font-bold tracking-[0.25em] text-[#1A3A4B]/30 uppercase py-4 pointer-events-none">
          STAR WARS DATAPAD SYSTEM
        </div>
      </footer>

      {/* 글쓰기 다이얼로그 폼 */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-[#1A3A4B]/50 z-50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFDF9] border-2 border-[#1A3A4B] rounded-lg shadow-[8px_8px_0px_rgba(26,58,75,1)] w-full max-w-md flex flex-col overflow-hidden text-[#1A3A4B] animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-[#97BDD7] border-b-2 border-[#1A3A4B] px-5 py-3.5 flex items-center justify-between font-black text-xs tracking-wider">
              <span>ENCRYPT NEW MEMO DATAPAD</span>
              <button onClick={() => setIsModalOpen(false)} className="font-black cursor-pointer hover:text-red-700 text-lg leading-none">
                ×
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
              {/* 허니팟: 시각적으로 숨겨두고 탭 이동에서도 제외해서 사람은 절대 못 건드리게 함 */}
              <input
                type="text"
                name="website"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                className="absolute -left-[9999px] w-px h-px opacity-0"
                aria-hidden="true"
              />

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black tracking-wider opacity-90">PILOT_NICKNAME</label>
                <input
                  type="text"
                  required
                  maxLength={NICKNAME_MAX}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="닉네임을 입력하세요"
                  className="w-full bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md px-3 py-2 text-xs font-bold text-[#1A3A4B] focus:outline-none focus:bg-[#FFFDF9] transition-all"
                />
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-black tracking-wider opacity-90">MEMO_STREAM_DATA</label>
                  <span className="text-[9px] font-bold text-[#1A3A4B]/50">
                    {message.length}/{MESSAGE_MAX}
                  </span>
                </div>
                <textarea
                  required
                  rows={5}
                  maxLength={MESSAGE_MAX}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="메모를 입력하세요"
                  className="w-full bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md p-3 text-xs font-bold text-[#1A3A4B] focus:outline-none focus:bg-[#FFFDF9] transition-all resize-none holonet-scrollbar"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black tracking-wider opacity-90">DELETE_PASSCODE (숫자 4자리)</label>
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  maxLength={4}
                  pattern="[0-9]{4}"
                  title="숫자 4자리를 입력하세요"
                  value={password}
                  onChange={(e) => setPassword(e.target.value.replace(/[^0-9]/g, "").slice(0, 4))}
                  placeholder="나중에 삭제할 때 필요해요"
                  className="w-full bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md px-3 py-2 text-xs font-bold text-[#1A3A4B] tracking-[0.3em] focus:outline-none focus:bg-[#FFFDF9] transition-all"
                />
              </div>
              <button
                type="submit"
                disabled={isCreating}
                className="w-full border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] font-black uppercase tracking-widest text-xs py-3 rounded-md shadow-[4px_4px_0px_rgba(26,58,75,0.3)] hover:bg-[#254F66] transition-all active:translate-y-[2px] active:translate-x-[2px] active:shadow-none disabled:opacity-50 cursor-pointer"
              >
                {isCreating ? "등록 중..." : "등록하기"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 삭제 다이얼로그: id + 비밀번호 확인 후에만 실제 삭제 RPC 호출 */}
      {deleteTargetId !== null && (
        <div className="fixed inset-0 bg-[#1A3A4B]/50 z-50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFDF9] border-2 border-[#1A3A4B] rounded-lg shadow-[8px_8px_0px_rgba(26,58,75,1)] w-full max-w-xs flex flex-col overflow-hidden text-[#1A3A4B] animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-red-100 border-b-2 border-[#1A3A4B] px-5 py-3.5 flex items-center justify-between font-black text-xs tracking-wider text-red-800">
              <span>⚠️ DELETE MEMO #{deleteTargetId}</span>
              <button
                onClick={() => setDeleteTargetId(null)}
                className="font-black cursor-pointer hover:text-red-700 text-lg leading-none"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleDeleteSubmit} className="p-5 flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black tracking-wider opacity-90">DELETE_PASSCODE</label>
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  autoFocus
                  maxLength={4}
                  pattern="[0-9]{4}"
                  title="숫자 4자리를 입력하세요"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value.replace(/[^0-9]/g, "").slice(0, 4))}
                  placeholder="작성할 때 입력한 4자리"
                  className="w-full bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md px-3 py-2 text-xs font-bold text-[#1A3A4B] tracking-[0.3em] focus:outline-none focus:bg-[#FFFDF9] transition-all"
                />
              </div>
              <button
                type="submit"
                disabled={isDeleting}
                className="w-full border-2 border-red-700 bg-red-700 text-red-50 font-black uppercase tracking-widest text-xs py-2.5 rounded-md shadow-[4px_4px_0px_rgba(153,27,27,0.3)] hover:bg-red-800 transition-all active:translate-y-[2px] active:translate-x-[2px] active:shadow-none disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? "확인 중..." : "삭제하기"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 글로벌 메뉴 모달 렌더링 파트 트리거 */}
      {isMenuOpen && <MenuModal onClose={() => setIsMenuOpen(false)} />}

      <style>{`
        /* 크롬, 사파리, 엣지 전용 하이테크 스크롤바 정밀 세팅 */
        .holonet-scrollbar::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        /* 스크롤바 트랙 레일 배경 (반투명 어두운 블루) */
        .holonet-scrollbar::-webkit-scrollbar-track {
          background: rgba(26, 58, 75, 0.05);
          border-radius: 9999px;
        }
        /* 스크롤바 움직이는 바 팩터 (시그니처 테크니컬 딥블루) */
        .holonet-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(26, 58, 75, 0.4);
          border-radius: 9999px;
          border: 1px solid transparent;
        }
        /* 마우스 호버 시 조금 더 짙어지는 발광 효과 */
        .holonet-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(26, 58, 75, 0.7);
        }
        /* 파이어폭스 대응 규격 */
        .holonet-scrollbar {
          scrollbar-width: thin;
          scrollbar-color: rgba(26, 58, 75, 0.4) rgba(26, 58, 75, 0.05);
        }
      `}</style>
    </div>
  )
}
