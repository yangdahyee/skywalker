// src/pages/GroguGame.tsx
import React, { useState, useRef, useEffect } from "react"
import { gsap } from "gsap"
import { useAuthStore } from "../store/useAuthStore"
import { useNavigate } from "react-router-dom"
import { useFetchGroguLeaderboard } from "../hooks/queries/use-fetch-grogu-leaderboard"
import { useFetchMyGroguBest } from "../hooks/queries/use-fetch-my-grogu-best"
import { useCreateGroguScore } from "../hooks/mutations/use-create-grogu-score"
import type { GroguScore } from "../types/groguGame"

type SnackType = "frog" | "macaron"
type GamePhase = "idle" | "countdown" | "playing" | "complete"

const TARGET_COUNT = 10
const MISS_PENALTY_MS = 500

const formatClearTime = (ms: number) => (ms / 1000).toFixed(2) + "s"

// 헬멧 바이저 조준선 - 네 모서리 레티클 (공용 마크업, 렌더링마다 재생성되지 않도록 모듈 스코프에 선언)
const Reticle = () => (
  <>
    <div className="absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 border-[#F5A623]/70 pointer-events-none" />
    <div className="absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 border-[#F5A623]/70 pointer-events-none" />
    <div className="absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 border-[#F5A623]/70 pointer-events-none" />
    <div className="absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 border-[#F5A623]/70 pointer-events-none" />
  </>
)

// 베스카 강철 플레이팅 느낌의 모서리 리벳 장식 (공용 마크업) - 실제 갑옷 플레이팅처럼 네 모서리에만 배치
const Rivets = () => (
  <>
    <div className="absolute top-2 left-2 w-1.5 h-1.5 rounded-full bg-[#D1D5DB] border border-[#1F2937] shadow-[0_1px_1px_rgba(0,0,0,0.6)] pointer-events-none" />
    <div className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#D1D5DB] border border-[#1F2937] shadow-[0_1px_1px_rgba(0,0,0,0.6)] pointer-events-none" />
    <div className="absolute bottom-2 left-2 w-1.5 h-1.5 rounded-full bg-[#D1D5DB] border border-[#1F2937] shadow-[0_1px_1px_rgba(0,0,0,0.6)] pointer-events-none" />
    <div className="absolute bottom-2 right-2 w-1.5 h-1.5 rounded-full bg-[#D1D5DB] border border-[#1F2937] shadow-[0_1px_1px_rgba(0,0,0,0.6)] pointer-events-none" />
  </>
)

export default function GroguGame() {
  const navigate = useNavigate()
  const { user, isLoggedIn } = useAuthStore()
  const userId = user?.id

  const { data: topScores, isLoading: isLeaderboardLoading } = useFetchGroguLeaderboard(10)
  const { data: myBest } = useFetchMyGroguBest(userId)
  const { mutate: createScore } = useCreateGroguScore(userId)

  // 게임 진행 상태
  const [phase, setPhase] = useState<GamePhase>("idle")
  const [countdownValue, setCountdownValue] = useState(3)
  const [sequence, setSequence] = useState<SnackType[]>([])
  const [stepIndex, setStepIndex] = useState(0)
  const [mistakeCount, setMistakeCount] = useState(0)
  const [liveElapsedMs, setLiveElapsedMs] = useState(0)
  const [finalResult, setFinalResult] = useState<{ clearTimeMs: number; mistakeCount: number } | null>(null)
  const [hasSavedThisRun, setHasSavedThisRun] = useState(false)

  // 연출용 로컬 상태
  const [isChewing, setIsChewing] = useState(false)
  const [currentSnack, setCurrentSnack] = useState<"none" | SnackType>("none")
  const [isMissFlash, setIsMissFlash] = useState(false)

  const groguRef = useRef<HTMLDivElement>(null)
  const flyingSnackRef = useRef<HTMLDivElement>(null)
  const heartContainerRef = useRef<HTMLDivElement>(null)
  const startTimeRef = useRef(0)
  const rafRef = useRef(0)

  const currentTarget = sequence[stepIndex]

  // 카운트다운 진행
  useEffect(() => {
    if (phase !== "countdown") return
    if (countdownValue <= 0) {
      startTimeRef.current = performance.now()
      setLiveElapsedMs(0)
      setPhase("playing")
      return
    }
    const timer = setTimeout(() => setCountdownValue((prev) => prev - 1), 700)
    return () => clearTimeout(timer)
  }, [phase, countdownValue])

  // 플레이 중 실시간 타이머 표시
  useEffect(() => {
    if (phase !== "playing") return
    const tick = () => {
      setLiveElapsedMs(performance.now() - startTimeRef.current)
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [phase])

  // 완료 시 하트 둥둥 애니메이션
  useEffect(() => {
    if (phase === "complete" && heartContainerRef.current) {
      const hearts = heartContainerRef.current.querySelectorAll(".heart-sticker")

      hearts.forEach((heart, index) => {
        gsap.killTweensOf(heart)
        gsap.set(heart, { x: (index - 2) * 35 + Math.random() * 15, y: 40, scale: 0, opacity: 0 })

        gsap.to(heart, {
          y: -80,
          scale: index % 2 === 0 ? 1.2 : 0.9,
          opacity: 1,
          duration: 1.5 + Math.random() * 0.5,
          delay: index * 0.3,
          repeat: -1,
          ease: "power1.out",
          keyframes: [
            { opacity: 1, offset: 0.2 },
            { opacity: 0, offset: 0.9 },
          ],
        })
      })
    }
  }, [phase])

  // 로그인한 경우 완료 시 자동으로 기록 저장 (한 판당 한 번만)
  useEffect(() => {
    if (phase === "complete" && finalResult && isLoggedIn && userId && !hasSavedThisRun) {
      setHasSavedThisRun(true)
      createScore({
        userId,
        nickname: user?.user_metadata?.nickname || "UNKNOWN_PILOT",
        clearTimeMs: finalResult.clearTimeMs,
        mistakeCount: finalResult.mistakeCount,
      })
    }
  }, [phase, finalResult, isLoggedIn, userId, hasSavedThisRun, createScore, user])

  const handleStart = () => {
    const nextSequence: SnackType[] = Array.from({ length: TARGET_COUNT }, () => (Math.random() < 0.5 ? "frog" : "macaron"))
    setSequence(nextSequence)
    setStepIndex(0)
    setMistakeCount(0)
    setFinalResult(null)
    setHasSavedThisRun(false)
    setCountdownValue(3)
    setPhase("countdown")
  }

  const handleReset = () => {
    if (heartContainerRef.current) {
      const hearts = heartContainerRef.current.querySelectorAll(".heart-sticker")
      hearts.forEach((heart) => gsap.killTweensOf(heart))
    }
    setPhase("idle")
    setIsChewing(false)
    setCurrentSnack("none")
  }

  const finishGame = (mistakes: number) => {
    const elapsed = performance.now() - startTimeRef.current
    const clearTimeMs = Math.round(elapsed + mistakes * MISS_PENALTY_MS)
    setFinalResult({ clearTimeMs, mistakeCount: mistakes })
    setPhase("complete")
  }

  const handleFeed = (type: SnackType, e: React.MouseEvent<HTMLButtonElement>) => {
    if (phase !== "playing" || isChewing) return

    // 오답: 진행은 막고 페널티만 누적, 화면에 짧게 경고 표시
    if (type !== currentTarget) {
      setMistakeCount((prev) => prev + 1)
      setIsMissFlash(true)
      setTimeout(() => setIsMissFlash(false), 250)
      return
    }

    setIsChewing(true)
    setCurrentSnack(type)

    const buttonRect = e.currentTarget.getBoundingClientRect()
    const groguRect = groguRef.current?.getBoundingClientRect()

    if (!flyingSnackRef.current || !groguRect) return

    gsap.set(flyingSnackRef.current, {
      x: buttonRect.left - groguRect.left + 20,
      y: buttonRect.top - groguRect.top + 20,
      scale: 1,
      opacity: 1,
    })

    gsap.to(flyingSnackRef.current, {
      x: groguRect.width / 2 - 20,
      y: groguRect.height / 2 + 10,
      scale: 0.3,
      duration: 0.6,
      ease: "back.in(1.5)",
      onComplete: () => {
        gsap.set(flyingSnackRef.current, { opacity: 0 })

        const next = stepIndex + 1
        setStepIndex(next)
        if (next >= TARGET_COUNT) {
          finishGame(mistakeCount)
        }

        gsap.to(groguRef.current, {
          y: -15,
          duration: 0.15,
          yoyo: true,
          repeat: 3,
          ease: "power1.inOut",
          onComplete: () => {
            setIsChewing(false)
            setCurrentSnack("none")
          },
        })
      },
    })
  }

  const progressPercent = phase === "playing" || phase === "complete" ? Math.min((stepIndex / TARGET_COUNT) * 100, 100) : 0

  return (
    <div className="fixed inset-0 z-[999] w-full min-h-screen bg-[#0A0A0C] bg-[radial-gradient(#1A1A1F_1px,transparent_1px)] bg-[size:1.5rem_1.5rem] font-mono overflow-y-auto select-none flex flex-col lg:flex-row items-center justify-center gap-5 p-4">
      {/* 📡 만달로리안 헬멧 HUD 콘솔 바디 (베스카 강철 프레임) */}
      <div className="relative bg-gradient-to-b from-[#9CA3AF] via-[#6B7280] to-[#374151] border-[4px] border-[#1F2937] rounded-2xl p-1 shadow-[0_0_30px_rgba(245,166,35,0.15),8px_8px_0px_0px_rgba(0,0,0,1)] w-full max-w-[420px] shrink-0 flex flex-col overflow-hidden">
        <Rivets />

        {/* 상단 전광판 */}
        <div className="bg-[#1F2937] border-b-[4px] border-[#F5A623] text-[#F5A623] text-[11px] font-black px-4 py-2 flex items-center justify-between tracking-widest rounded-t-xl">
          <span className="animate-pulse">{phase === "complete" ? "★ TARGET SECURED ★" : "VISOR_ONLINE"}</span>
          <button
            onClick={handleReset}
            className="bg-[#FF6B35] border-2 border-slate-900 text-slate-950 font-black text-[9px] px-2 py-0.5 rounded shadow-[2px_2px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
          >
            RESET
          </button>
        </div>

        {/* 🎮 내부 스크린 (바이저 뷰포트) 영역 */}
        <div
          className={`relative p-6 flex flex-col items-center justify-center min-h-[320px] bg-[#05070A] border-b-[4px] border-[#F5A623] overflow-hidden transition-colors duration-150 ${
            isMissFlash ? "bg-red-950" : ""
          }`}
        >
          {/* 스캔라인 오버레이 */}
          <div className="absolute inset-0 z-0 pointer-events-none bg-[linear-gradient(rgba(245,166,35,0)_50%,rgba(245,166,35,0.06)_50%)] bg-[size:100%_4px]" />
          <div className="absolute inset-0 z-0 bg-[linear-gradient(to_right,#1F2937_1px,transparent_1px),linear-gradient(to_bottom,#1F2937_1px,transparent_1px)] bg-[size:1.25rem_1.25rem] opacity-40" />
          <Reticle />

          {/* 💘 완료 시 하트 팝업 */}
          <div ref={heartContainerRef} className="absolute inset-0 pointer-events-none z-30 flex items-center justify-center">
            {phase === "complete" &&
              [1, 2, 3, 4, 5].map((num) => (
                <div key={num} className="heart-sticker absolute text-2xl filter drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
                  {num % 2 === 0 ? "💖" : "💝"}
                </div>
              ))}
          </div>

          {/* 포스로 날아가는 간식 레이어 */}
          <div ref={flyingSnackRef} className="absolute pointer-events-none z-40 w-10 h-10 opacity-0 filter drop-shadow-[0_0_8px_currentColor]">
            {currentSnack === "frog" ? (
              <svg viewBox="0 0 100 100" className="w-full h-full text-[#A5D6A7]">
                <ellipse cx="50" cy="50" rx="30" ry="25" fill="currentColor" stroke="#000" strokeWidth="5" />
                <circle cx="38" cy="35" r="5" fill="#000" />
                <circle cx="62" cy="35" r="5" fill="#000" />
              </svg>
            ) : (
              <svg viewBox="0 0 100 100" className="w-full h-full text-[#F5A623]">
                <path d="M 15,45 C 15,15 85,15 85,45 Z" fill="currentColor" stroke="#000" strokeWidth="5" />
                <rect x="18" y="45" width="64" height="10" fill="#FFFDF9" stroke="#000" strokeWidth="3" />
              </svg>
            )}
          </div>

          {/* 👶 그로구 에셋 (레티클 중심) */}
          <div ref={groguRef} className="w-32 h-32 relative z-20">
            <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_12px_rgba(245,166,35,0.35)]">
              <path d="M 6,36 C 14,35 24,42 28,45 C 20,49 10,46 6,36 Z" fill="#FFAEC9" stroke="#1A1A1A" strokeWidth="2" />
              <path d="M 94,36 C 86,35 76,42 72,45 C 80,49 90,46 94,36 Z" fill="#FFAEC9" stroke="#1A1A1A" strokeWidth="2" />
              <path d="M 32,42 C 15,30 2,33 4,37 C 6,42 16,52 30,49 Z" fill="#A8E6CF" stroke="#1A1A1A" strokeWidth="3.5" />
              <path d="M 68,42 C 85,30 98,33 96,37 C 94,42 84,52 70,49 Z" fill="#A8E6CF" stroke="#1A1A1A" strokeWidth="3.5" />
              <ellipse cx="50" cy="45" rx="20" ry="15" fill="#A8E6CF" stroke="#1A1A1A" strokeWidth="3.5" />

              {phase === "complete" ? (
                <>
                  <path d="M 34,46 Q 41,38 46,46" fill="none" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
                  <path d="M 66,46 Q 59,38 54,46" fill="none" stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" />
                </>
              ) : isChewing ? (
                <>
                  <path d="M 36,44 Q 41,40 45,46" fill="none" stroke="#1A1A1A" strokeWidth="3.5" strokeLinecap="round" />
                  <path d="M 64,44 Q 59,40 55,46" fill="none" stroke="#1A1A1A" strokeWidth="3.5" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <circle cx="42" cy="45" r="4.5" fill="#1A1A1A" />
                  <circle cx="40.5" cy="43.5" r="1.5" fill="#FFFFFF" />
                  <circle cx="58" cy="45" r="4.5" fill="#1A1A1A" />
                  <circle cx="56.5" cy="43.5" r="1.5" fill="#FFFFFF" />
                </>
              )}

              <path d="M 48,49 Q 50,47 52,49" fill="none" stroke="#1A1A1A" strokeWidth="2" />

              {phase === "complete" ? (
                <path d="M 42,52 Q 50,62 58,52 Z" fill="#FF6B6B" stroke="#1A1A1A" strokeWidth="2.5" />
              ) : isChewing ? (
                <ellipse cx="50" cy="54" rx="4" ry="3" fill="#1A1A1A" />
              ) : (
                <path d="M 46,54 Q 50,56 54,54" fill="none" stroke="#1A1A1A" strokeWidth="2.5" strokeLinecap="round" />
              )}

              <path d="M 26,58 C 32,54 68,54 74,58 C 76,66 24,66 26,58 Z" fill="#F9E2AF" stroke="#1A1A1A" strokeWidth="3.5" />
              <path d="M 28,64 L 22,88 L 78,88 L 72,64 Z" fill="#EAD2AC" stroke="#1A1A1A" strokeWidth="3.5" />
              <path d="M 50,65 L 50,88" stroke="#1A1A1A" strokeWidth="2.5" />
            </svg>
          </div>

          {/* 상태별 HUD 안내 패널 */}
          <div className="relative z-20 mt-5 min-h-[70px] flex flex-col items-center justify-center gap-2 w-full">
            {phase === "idle" && (
              <>
                <div className="bg-[#121820] border border-[#F5A623] text-[#F5A623] text-[10px] px-4 py-1.5 rounded-md tracking-widest text-center shadow-[0_0_10px_rgba(245,166,35,0.2)]">
                  BOUNTY: FEED THE FOUNDLING
                </div>
                <button
                  onClick={handleStart}
                  className="mt-1 bg-[#F5A623] border-2 border-[#1F2937] text-[#1F2937] font-black text-xs px-6 py-2 rounded-md shadow-[3px_3px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all tracking-widest"
                >
                  ENGAGE
                </button>
              </>
            )}

            {phase === "countdown" && <div className="text-[#F5A623] text-4xl font-black tracking-widest animate-pulse">{countdownValue > 0 ? countdownValue : "GO"}</div>}

            {phase === "playing" && (
              <>
                <div className="bg-[#121820] border border-[#F5A623] text-[#F5A623] text-[10px] px-4 py-1.5 rounded-md tracking-widest text-center shadow-[0_0_10px_rgba(245,166,35,0.2)]">
                  TARGET: {currentTarget === "frog" ? "🐸 개구리" : "🥐 마카롱"}
                </div>
                <div className="text-[#F5A623] text-xl font-black tracking-wider">{formatClearTime(liveElapsedMs)}</div>
              </>
            )}

            {phase === "complete" && finalResult && (
              <>
                <div className="bg-[#121820] border border-[#F5A623] text-[#FFD166] font-mono text-[10px] px-4 py-1.5 rounded-md tracking-widest text-center shadow-[0_0_10px_rgba(255,209,102,0.2)]">
                  💖 I LOVE YOU, LUKE! 💖
                </div>
                <div className="text-[#F5A623] text-lg font-black tracking-wider">
                  CLEAR TIME: {formatClearTime(finalResult.clearTimeMs)} ({finalResult.mistakeCount} MISS)
                </div>
                {!isLoggedIn && (
                  <button onClick={() => navigate("/login")} className="text-[9px] text-[#F5A623]/70 underline underline-offset-2 hover:text-[#F5A623]">
                    로그인하면 기록이 저장돼요
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* 하단 제어창 */}
        <div className="bg-[#121820] p-4 flex flex-col space-y-3 rounded-b-xl">
          <div className="flex items-center justify-center space-x-6">
            <button
              onClick={(e) => handleFeed("frog", e)}
              disabled={phase !== "playing" || isChewing}
              className="w-24 bg-[#1F2937] border-2 border-[#A5D6A7] rounded-xl p-2 shadow-[4px_4px_0px_rgba(0,0,0,1)] flex flex-col items-center active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-20 disabled:pointer-events-none hover:bg-slate-800 transition-all group"
            >
              <div className="w-8 h-8 text-[#A5D6A7] group-hover:scale-110 transition-transform">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  <ellipse cx="50" cy="50" rx="30" ry="25" fill="currentColor" stroke="#000" strokeWidth="4" />
                  <circle cx="38" cy="35" r="5" fill="#000" />
                  <circle cx="62" cy="35" r="5" fill="#000" />
                </svg>
              </div>
              <span className="text-[9px] font-black text-[#A5D6A7] mt-1.5 tracking-wider">개구리</span>
            </button>

            <button
              onClick={(e) => handleFeed("macaron", e)}
              disabled={phase !== "playing" || isChewing}
              className="w-24 bg-[#1F2937] border-2 border-[#F5A623] rounded-xl p-2 shadow-[4px_4px_0px_rgba(0,0,0,1)] flex flex-col items-center active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-20 disabled:pointer-events-none hover:bg-slate-800 transition-all group"
            >
              <div className="w-8 h-8 text-[#F5A623] group-hover:scale-110 transition-transform">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  <path d="M 15,45 C 15,15 85,15 85,45 Z" fill="currentColor" stroke="#000" strokeWidth="4" />
                  <rect x="18" y="45" width="64" height="10" fill="#FFFDF9" stroke="#000" strokeWidth="3" />
                </svg>
              </div>
              <span className="text-[9px] font-black text-[#F5A623] mt-1.5 tracking-wider">마카롱</span>
            </button>
          </div>

          {/* 진행률 게이지 */}
          <div className="flex items-center justify-between px-1 pt-1">
            <span className="text-[9px] font-black text-[#F5A623] tracking-wider">PROGRESS:</span>
            <div className="w-44 h-4 bg-[#05070A] border-2 border-[#F5A623] rounded-sm overflow-hidden relative shadow-[inset_0_0_6px_rgba(0,0,0,0.8)]">
              <div className="h-full bg-gradient-to-r from-[#FF6B35] to-[#F5A623] transition-all duration-300" style={{ width: `${progressPercent}%` }} />
            </div>
            <span className="text-[9px] font-black text-[#000] bg-[#F5A623] px-1.5 py-0.5 rounded-sm">
              {stepIndex}/{TARGET_COUNT}
            </span>
          </div>
        </div>
      </div>

      {/* 🏆 BOUNTY BOARD 리더보드 패널 - 게임 콘솔 옆(데스크톱)/아래(모바일)에 항상 노출 */}
      <div className="relative bg-gradient-to-b from-[#9CA3AF] via-[#6B7280] to-[#374151] border-[4px] border-[#1F2937] rounded-2xl p-1 shadow-[0_0_30px_rgba(245,166,35,0.15),8px_8px_0px_0px_rgba(0,0,0,1)] w-full max-w-[420px] lg:max-w-[280px] shrink-0 flex flex-col overflow-hidden">
        <Rivets />
        <div className="bg-[#1F2937] border-b-[4px] border-[#F5A623] text-[#F5A623] text-[11px] font-black px-4 py-2.5 tracking-widest rounded-t-xl">🏆 BOUNTY BOARD</div>
        <div className="relative bg-[#05070A] p-4 flex flex-col gap-3 max-h-[50vh] lg:max-h-[500px] overflow-y-auto rounded-b-xl">
          {isLeaderboardLoading && <div className="text-center py-6 text-xs font-bold text-[#F5A623]/70 tracking-widest animate-pulse">📡 SCANNING...</div>}

          {!isLeaderboardLoading && topScores?.length === 0 && <div className="text-center py-6 text-xs font-bold text-[#F5A623]/50">아직 등록된 기록이 없어요.</div>}

          {!isLeaderboardLoading && topScores && topScores.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {topScores.map((score: GroguScore, index: number) => {
                const isMe = score.user_id === userId
                return (
                  <li
                    key={score.id}
                    className={`flex items-center gap-2 text-xs font-bold px-2 py-1.5 rounded-md ${isMe ? "bg-[#F5A623]/20 text-[#F5A623]" : "text-[#B8BCC2]"}`}
                  >
                    <span className="w-6 shrink-0 text-center font-black">{index + 1}</span>
                    <span className="flex-1 truncate">{score.nickname}</span>
                    <span className="shrink-0 font-mono">{formatClearTime(score.clear_time_ms)}</span>
                  </li>
                )
              })}
            </ul>
          )}

          <div className="border-t border-dashed border-[#F5A623]/30 pt-3 mt-1 text-center">
            {!isLoggedIn ? (
              <span className="text-[10px] font-bold text-[#F5A623]/60">로그인하면 내 기록도 여기 남길 수 있어요</span>
            ) : myBest ? (
              <span className="text-[10px] font-bold text-[#F5A623]">MY BEST: {formatClearTime(myBest.clear_time_ms)}</span>
            ) : (
              <span className="text-[10px] font-bold text-[#F5A623]/60">아직 내 기록이 없어요 — 플레이해보세요!</span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
