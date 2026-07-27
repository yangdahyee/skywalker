const PALETTE = [
  { bg: "bg-rose-100", border: "border-rose-400", text: "text-rose-800", dot: "bg-rose-500" },
  { bg: "bg-amber-100", border: "border-amber-400", text: "text-amber-800", dot: "bg-amber-500" },
  { bg: "bg-emerald-100", border: "border-emerald-400", text: "text-emerald-800", dot: "bg-emerald-500" },
  { bg: "bg-sky-100", border: "border-sky-400", text: "text-sky-800", dot: "bg-sky-500" },
  { bg: "bg-violet-100", border: "border-violet-400", text: "text-violet-800", dot: "bg-violet-500" },
  { bg: "bg-pink-100", border: "border-pink-400", text: "text-pink-800", dot: "bg-pink-500" },
]

// 카테고리 이름을 해시하여 팔레트에서 일관된 색상을 뽑아준다 (같은 이름 = 항상 같은 색)
export function getCategoryColor(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  return PALETTE[hash % PALETTE.length]
}
