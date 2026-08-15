// src/pages/TrenchRunPage.tsx
// 데스스타 트렌치런 — 미니멀/에디토리얼 스타일 버전 (코믹 HUD 스타일인 /cartoon과는 별개의 비주얼 시스템)
import { useEffect, useRef, useState } from "react"
import { gsap } from "gsap"

const LOCK_POINT = 0.85 // 이 지점부터 조준선 펄스가 잦아들며 수렴
const SHARD_COUNT = 12 // BOOM 파티클 개수

export default function TrenchRunPage() {
  const flashRef = useRef<HTMLDivElement>(null)
  const shardRefs = useRef<(HTMLDivElement | null)[]>([])
  const impactTextRef = useRef<HTMLHeadingElement>(null)
  const closingRef = useRef<HTMLDivElement>(null)

  const [progress, setProgress] = useState(0)
  const [hasEngaged, setHasEngaged] = useState(false) // 최초 휠 입력 여부 (인트로 타이틀 페이드아웃용)
  const [boomTriggered, setBoomTriggered] = useState(false)

  const engagedRef = useRef(false)
  const boomFiredRef = useRef(false)

  useEffect(() => {
    // 🌌 전역 마우스 이펙트 레이어 fixed 격상 (다른 영화 장면 페이지들과 동일한 패턴)
    const effectLayer = document.querySelector(".pointer-events-none.absolute.inset-0.z-\\[9999\\]") as HTMLDivElement
    if (effectLayer) {
      effectLayer.style.position = "fixed"
      effectLayer.style.zIndex = "99999"
    }

    // 브라우저 스크롤 잠금
    document.documentElement.style.overflow = "hidden"
    document.body.style.overflow = "hidden"

    let currentProgress = 0
    const handleWheel = (e: WheelEvent) => {
      if (!engagedRef.current) {
        engagedRef.current = true
        setHasEngaged(true)
      }

      const delta = e.deltaY * 0.0006
      currentProgress = Math.min(Math.max(currentProgress + delta, 0), 1)
      setProgress(currentProgress)

      // 100%에 최초로 도달하는 순간 BOOM 시퀀스 트리거
      if (currentProgress >= 1 && !boomFiredRef.current) {
        boomFiredRef.current = true
        setBoomTriggered(true)
        playBoomSequence()
      }
    }

    // 🎆 BOOM: 플래시 → 파티클 방사형 버스트 → IMPACT 타이포 → 클로징 화면 순서로 한 번만 재생
    const playBoomSequence = () => {
      const shards = shardRefs.current.filter((el): el is HTMLDivElement => el !== null)
      // 파티클 초기 상태(중앙 정렬)까지 GSAP이 통째로 관리하게 세팅 — Tailwind translate 클래스와 섞어 쓰면
      // GSAP가 트윈하는 순간 인라인 transform이 통째로 덮어써서 센터링이 깨지는 문제가 있어 이렇게 처리
      gsap.set(shards, { xPercent: -50, yPercent: -50, x: 0, y: 0, opacity: 1, scale: 1 })

      const tl = gsap.timeline()
      tl.to(flashRef.current, { opacity: 1, duration: 0.08 })
        .to(flashRef.current, { opacity: 0, duration: 0.7 }, 0.08)
        .to(
          shards,
          {
            x: (i) => Math.cos((i / SHARD_COUNT) * Math.PI * 2) * 260,
            y: (i) => Math.sin((i / SHARD_COUNT) * Math.PI * 2) * 260,
            opacity: 0,
            scale: 0.3,
            duration: 0.8,
            stagger: 0.015,
            ease: "power2.out",
          },
          0.05,
        )
        .fromTo(impactTextRef.current, { scale: 0.3, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: "back.out(2)" }, 0.1)
        .to(impactTextRef.current, { opacity: 0, duration: 0.4 }, 1.5)
        .fromTo(closingRef.current, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.7 }, 1.7)
    }

    window.addEventListener("wheel", handleWheel)

    return () => {
      window.removeEventListener("wheel", handleWheel)
      document.documentElement.style.overflow = ""
      document.body.style.overflow = ""
    }
  }, [])

  // 조준선 바깥 원 스케일: LOCK_POINT까지는 sin파로 계속 줄었다 늘었다 하다가, 그 지점부터 진폭이 0으로 수렴해 안쪽 원과 딱 맞물림
  const amplitude = 0.35 * Math.max(0, 1 - progress / LOCK_POINT)
  const outerScale = 1 + amplitude * Math.sin(progress * 14 * Math.PI)
  const isLocked = progress >= LOCK_POINT
  const distance = Math.max(0, Math.round((1 - progress) * 1400))

  // 레드 레이저 가이드라인: 처음엔 넓게 벌어져 떨리다가(펄스와 동기화), LOCK_POINT에 가까워질수록 좁아져서
  // 락온 순간 정확히 한 줄기로 합쳐짐 — "조여드는 레이저" 연출
  const laserConverge = Math.max(0, 1 - progress / LOCK_POINT)
  const laserJitter = amplitude * 8 * Math.sin(progress * 14 * Math.PI)
  const laserOffset = isLocked ? 0 : 8 * laserConverge + laserJitter
  const laserGlow = 0.4 + 0.6 * (1 - laserConverge)

  return (
    <div className="fixed inset-0 z-[999] w-screen h-screen bg-[#0A1128] overflow-hidden select-none font-sans text-white">
      {/* 은은한 별 텍스처 */}
      <div
        className="absolute inset-0 opacity-70 pointer-events-none"
        style={{ backgroundImage: "radial-gradient(white 0.5px, transparent 0.5px)", backgroundSize: "3rem 3rem" }}
      />

      {/* 트렌치 원근감을 암시하는 얇은 대각선 점선 (레퍼런스 사이트의 가는 궤적선에서 착안) */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-30" preserveAspectRatio="none">
        <line x1="0" y1="0" x2="50%" y2="50%" stroke="white" strokeWidth="1" strokeDasharray="3 10" />
        <line x1="100%" y1="0" x2="50%" y2="50%" stroke="white" strokeWidth="1" strokeDasharray="3 10" />
        <line x1="0" y1="100%" x2="50%" y2="50%" stroke="white" strokeWidth="1" strokeDasharray="3 10" />
        <line x1="100%" y1="100%" x2="50%" y2="50%" stroke="white" strokeWidth="1" strokeDasharray="3 10" />
      </svg>

      {/* 중앙 타겟 조준선: 데스스타 타겟팅 컴퓨터(트렌치 와이어프레임 터널 + 레드 센터 가이드라인) 오마주 */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="relative w-72 h-48 md:w-104 md:h-64">
          {/* 원근감 있는 와이어프레임 터널 (펄스 — 줄었다 늘었다 하다가 락온 지점에 수렴) */}
          <div className="absolute inset-0 transition-[filter] duration-300" style={{ transform: `scale(${outerScale})` }}>
            <svg viewBox="0 0 240 160" className="w-full h-full">
              <g fill="none" stroke={isLocked ? "#FFE066" : "#FFD166"} strokeWidth="1.2">
                {/* 3중 프레임 */}
                <rect x="10" y="10" width="220" height="140" />
                <rect x="55" y="35" width="130" height="90" />
                <rect x="95" y="55" width="50" height="50" />
                {/* 코너를 잇는 대각선 — 터널이 안쪽으로 좁아지는 원근감 연출 */}
                <line x1="10" y1="10" x2="95" y2="55" />
                <line x1="230" y1="10" x2="145" y2="55" />
                <line x1="10" y1="150" x2="95" y2="105" />
                <line x1="230" y1="150" x2="145" y2="105" />
              </g>
              {/* 중앙 크로스헤어 — 락온 시 골드에서 레드로 전환 */}
              <circle cx="120" cy="80" r="7" fill="none" stroke={isLocked ? "#FF3B3B" : "#FFD166"} strokeWidth="1.5" />
            </svg>
          </div>

          {/* 레드 레이저 가이드라인 — 스크롤에 맞춰 펄스와 함께 떨리며 좁혀지다가 락온 순간 한 줄기로 합쳐짐 */}
          <div
            className="absolute left-1/2 top-0 bottom-0 w-px bg-red-500 transition-[width] duration-300"
            style={{ transform: `translateX(${-laserOffset}px)`, opacity: laserGlow, boxShadow: `0 0 ${6 * laserGlow}px rgba(255,59,59,${laserGlow})` }}
          />
          <div
            className="absolute left-1/2 top-0 bottom-0 w-px bg-red-500 transition-[width] duration-300"
            style={{ transform: `translateX(${laserOffset}px)`, opacity: laserGlow, boxShadow: `0 0 ${6 * laserGlow}px rgba(255,59,59,${laserGlow})` }}
          />

          {isLocked && !boomTriggered && (
            <div className="absolute -bottom-12 inset-x-0 flex justify-center">
              <span className="border border-red-500 text-red-400 text-[10px] font-black tracking-[0.35em] px-3 py-1 animate-pulse">TARGET</span>
            </div>
          )}
        </div>
      </div>

      {/* 인트로 타이틀: 첫 휠 입력 전까지만 노출 */}
      <div
        className={`absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none transition-opacity duration-700 ${
          hasEngaged ? "opacity-0" : "opacity-100"
        }`}
      >
        <h1 className="italic font-black leading-[0.85] tracking-tight" style={{ fontSize: "clamp(3rem, 13vw, 9rem)" }}>
          TRENCH RUN
        </h1>
        <p className="mt-6 text-[11px] tracking-[0.5em] uppercase text-white/50 animate-pulse">Scroll</p>
      </div>

      {/* 코너 HUD: 최소한의 텍스트 정보만 */}
      <div className="absolute bottom-6 left-6 text-[10px] font-mono tracking-widest text-white/50">EXHAUST_PORT — {distance}m</div>
      <div className="absolute bottom-6 right-6 text-[10px] font-mono tracking-widest text-white/50">{boomTriggered ? "IMPACT" : `${Math.round(progress * 100)}%`}</div>

      {/* BOOM: 플래시 */}
      <div ref={flashRef} className="absolute inset-0 bg-orange-100 opacity-0 pointer-events-none" />

      {/* BOOM: 파티클 버스트 + IMPACT 타이포 */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        {Array.from({ length: SHARD_COUNT }).map((_, i) => (
          <div
            key={i}
            ref={(el) => {
              shardRefs.current[i] = el
            }}
            className="absolute left-1/2 top-1/2 w-2 h-2 rounded-full bg-orange-300 opacity-0"
          />
        ))}
        <h2 ref={impactTextRef} className="absolute italic font-black opacity-0" style={{ fontSize: "clamp(3.5rem, 16vw, 11rem)" }}>
          IMPACT
        </h2>
      </div>

      {/* 클로징 화면 */}
      <div ref={closingRef} className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 opacity-0 pointer-events-none">
        <p className="text-[11px] tracking-[0.5em] uppercase text-white/50 mb-3">Mission</p>
        <h2 className="italic font-black leading-[0.85] tracking-tight" style={{ fontSize: "clamp(2.5rem, 10vw, 7rem)" }}>
          COMPLETE
        </h2>
      </div>
    </div>
  )
}
