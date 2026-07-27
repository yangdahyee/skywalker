export interface CategoryColorOption {
  key: string
  label: string
  bg: string
  border: string
  text: string
  dot: string
}

// 카테고리 생성 시 사용자가 고르는 프리셋 팔레트
export const CATEGORY_COLOR_PALETTE: CategoryColorOption[] = [
  { key: "rose", label: "로즈", bg: "bg-rose-100", border: "border-rose-400", text: "text-rose-800", dot: "bg-rose-500" },
  { key: "amber", label: "앰버", bg: "bg-amber-100", border: "border-amber-400", text: "text-amber-800", dot: "bg-amber-500" },
  { key: "emerald", label: "에메랄드", bg: "bg-emerald-100", border: "border-emerald-400", text: "text-emerald-800", dot: "bg-emerald-500" },
  { key: "sky", label: "스카이", bg: "bg-sky-100", border: "border-sky-400", text: "text-sky-800", dot: "bg-sky-500" },
  { key: "violet", label: "바이올렛", bg: "bg-violet-100", border: "border-violet-400", text: "text-violet-800", dot: "bg-violet-500" },
  { key: "pink", label: "핑크", bg: "bg-pink-100", border: "border-pink-400", text: "text-pink-800", dot: "bg-pink-500" },
  { key: "lime", label: "라임", bg: "bg-lime-100", border: "border-lime-400", text: "text-lime-800", dot: "bg-lime-500" },
  { key: "cyan", label: "시안", bg: "bg-cyan-100", border: "border-cyan-400", text: "text-cyan-800", dot: "bg-cyan-500" },
]

// 미분류 그룹 등에 쓰는 중립 톤 (팔레트에 포함시키지 않음)
export const NEUTRAL_CATEGORY_COLOR: CategoryColorOption = {
  key: "neutral",
  label: "중립",
  bg: "bg-slate-100",
  border: "border-slate-400",
  text: "text-slate-600",
  dot: "bg-slate-400",
}

const hashName = (name: string): number => {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  return hash
}

// DB에 저장된 color 키가 있으면 그대로, 없으면(색 지정 전 구버전 데이터) 이름 해시로 대체 색상을 반환
export function getCategoryColor(name: string, colorKey?: string | null): CategoryColorOption {
  if (colorKey) {
    const found = CATEGORY_COLOR_PALETTE.find((option) => option.key === colorKey)
    if (found) return found
  }
  return CATEGORY_COLOR_PALETTE[hashName(name) % CATEGORY_COLOR_PALETTE.length]
}
