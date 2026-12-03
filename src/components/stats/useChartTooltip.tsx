import { useRef, useState, type MouseEvent, type ReactNode } from "react"

const TOOLTIP_WIDTH = 170

interface TooltipState {
  x: number
  y: number
  flip: boolean
  content: ReactNode
}

// 차트 공용 호버 툴팁: 컨테이너에 ref를 달고, 각 마크에 bind(내용)을 펼쳐 넣으면 마우스를 따라다니는 툴팁이 뜬다.
// 오른쪽 끝에서는 툴팁을 커서 왼쪽으로 뒤집어 카드 밖으로 넘치지 않게 한다.
export function useChartTooltip() {
  const containerRef = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<TooltipState | null>(null)

  const bind = (content: ReactNode) => ({
    onMouseMove: (e: MouseEvent) => {
      const rect = containerRef.current?.getBoundingClientRect()
      if (!rect) return
      const x = e.clientX - rect.left
      setTip({ x, y: e.clientY - rect.top, flip: x + TOOLTIP_WIDTH + 16 > rect.width, content })
    },
    onMouseLeave: () => setTip(null),
  })

  const tooltip = tip && (
    <div
      className="pointer-events-none absolute z-40 bg-[#1A3A4B] text-[#B0CDE2] border-2 border-[#1A3A4B] rounded-md px-2.5 py-1.5 text-[10px] font-bold leading-relaxed shadow-[3px_3px_0px_rgba(0,0,0,0.25)]"
      style={{ top: tip.y + 14, left: tip.flip ? tip.x - TOOLTIP_WIDTH - 8 : tip.x + 12, width: TOOLTIP_WIDTH }}
    >
      {tip.content}
    </div>
  )

  return { containerRef, bind, tooltip }
}
