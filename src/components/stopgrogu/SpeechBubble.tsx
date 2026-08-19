// src/components/stopgrogu/SpeechBubble.tsx
// 캐릭터 위에 떠오르는 2줄짜리 말풍선 SVG 조각. visible로 페이드 인/아웃만 제어.
interface SpeechBubbleProps {
  visible: boolean
  lines: [string, string]
}

export default function SpeechBubble({ visible, lines }: SpeechBubbleProps) {
  return (
    <g transform="translate(0,-177)" opacity={visible ? 1 : 0} style={{ transition: "opacity 0.2s ease" }}>
      <polygon points="-14,43 14,43 0,63" fill="#fff" stroke="#333" strokeWidth={4} strokeLinejoin="round" />
      <rect x={-102} y={-43} width={204} height={86} rx={20} fill="#fff" stroke="#333" strokeWidth={4} />
      <text x={0} y={-8} textAnchor="middle" fontSize={22} fontWeight={700} fill="#222">
        {lines[0]}
      </text>
      <text x={0} y={22} textAnchor="middle" fontSize={22} fontWeight={700} fill="#222">
        {lines[1]}
      </text>
    </g>
  )
}
