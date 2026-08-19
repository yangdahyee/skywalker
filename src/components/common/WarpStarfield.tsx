// src/components/common/WarpStarfield.tsx
// 우주를 가로지르는 듯한 입체감을 내는 배경 별빛 — 각 별에 z(카메라로부터의 깊이)를 부여해서
// 가까운 별은 크고 빠르게, 먼 별은 작고 느리게 한 방향으로 천천히 흘러가게 만든 패럴랙스 드리프트.
// DOM 노드 대신 canvas 하나로 그려서 별 개수를 넉넉히 늘려도 가볍다.
import { useEffect, useRef } from "react"

interface WarpStarfieldProps {
  count?: number
  className?: string
}

interface Star {
  x: number // 0~1, 캔버스 폭 기준 비율 좌표
  y: number // 0~1, 캔버스 높이 기준 비율 좌표
  z: number // 0(가장 멀다)~1(가장 가깝다) 깊이
  baseSize: number
  twinkleSpeed: number
  twinklePhase: number
}

// 살짝 왼쪽 아래로 흘러가는 방향 — 배가 대각선으로 천천히 나아가는 느낌
const DRIFT_ANGLE = (200 * Math.PI) / 180
const DRIFT_VX = Math.cos(DRIFT_ANGLE)
const DRIFT_VY = Math.sin(DRIFT_ANGLE)
const BASE_SPEED = 0.012 // z=1(가장 가까움)일 때 초당 이동량 (캔버스 비율 기준)

function randomDepth() {
  return Math.random() * 0.85 + 0.15
}

function createStar(): Star {
  return {
    x: Math.random(),
    y: Math.random(),
    z: randomDepth(),
    baseSize: Math.random() * 1.1 + 0.6,
    twinkleSpeed: Math.random() * 1.2 + 0.6,
    twinklePhase: Math.random() * Math.PI * 2,
  }
}

export default function WarpStarfield({ count = 160, className = "" }: WarpStarfieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // 마운트 시 딱 한 번만 뽑아서 리렌더에도 별 배치가 유지되게
  const starsRef = useRef<Star[] | null>(null)
  if (starsRef.current === null) {
    starsRef.current = Array.from({ length: count }, createStar)
  }

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    const stars = starsRef.current!
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

    let width = 0
    let height = 0

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = width * dpr
      canvas.height = height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const render = (t: number) => {
      ctx.clearRect(0, 0, width, height)

      for (const star of stars) {
        const px = star.x * width
        const py = star.y * height
        const size = star.baseSize * (0.4 + star.z * 1.6)
        const twinkle = reduceMotion ? 0.8 : 0.55 + 0.45 * Math.sin(t * 0.001 * star.twinkleSpeed + star.twinklePhase)
        const alpha = (0.25 + star.z * 0.6) * twinkle

        ctx.beginPath()
        ctx.fillStyle = `rgba(255,255,255,${alpha})`
        ctx.shadowColor = `rgba(255,255,255,${alpha * 0.7})`
        ctx.shadowBlur = size * 3
        ctx.arc(px, py, size, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const update = (dt: number) => {
      for (const star of stars) {
        star.x += DRIFT_VX * BASE_SPEED * star.z * dt
        star.y += DRIFT_VY * BASE_SPEED * star.z * dt

        // 화면 밖으로 나가면 반대편에서 새 깊이를 받아 다시 등장 (계속 다른 속도로 흘러가게)
        if (star.x < -0.05 || star.x > 1.05 || star.y < -0.05 || star.y > 1.05) {
          star.x = (star.x + 1) % 1
          star.y = (star.y + 1) % 1
          star.z = randomDepth()
        }
      }
    }

    resize()
    window.addEventListener("resize", resize)

    // 모션 최소화 설정이면 드리프트 없이 한 번만 정적으로 그리고, 리사이즈에만 다시 그림
    if (reduceMotion) {
      render(performance.now())
      const onResize = () => {
        resize()
        render(performance.now())
      }
      window.removeEventListener("resize", resize)
      window.addEventListener("resize", onResize)
      return () => window.removeEventListener("resize", onResize)
    }

    let rafId: number
    let lastT = performance.now()
    const loop = (t: number) => {
      const dt = Math.min((t - lastT) / 1000, 0.05)
      lastT = t
      update(dt)
      render(t)
      rafId = requestAnimationFrame(loop)
    }
    rafId = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener("resize", resize)
    }
  }, [])

  return <canvas ref={canvasRef} className={`pointer-events-none fixed inset-0 -z-10 h-full w-full ${className}`} />
}
