// 일간 구간 기록 목록 — 서버에 저장된 구간은 수정/삭제, 빠진 공부는 수동 추가.
// 시각은 공부일 기준 "HH:MM"으로 입력받고(05시 이전 = 다음 날 새벽), 저장 전에 다른 구간과 겹치는지 검사한다.
import { useState } from "react"
import { formatClockTime, formatHM, segmentSec, studyTimeToMs, validateManualRange } from "../../utils/studyStats"
import type { CategoryColorOption } from "../../utils/categoryColor"
import type { StudySegment } from "../../types/studyLog"

const NEW_KEY = "__new"
const HOUR_MS = 60 * 60 * 1000

export interface ManualRange {
  startMs: number
  endMs: number
  category: string | null
}

interface SessionLogProps {
  segments: StudySegment[]
  studyDateKey: string
  categoryNames: string[]
  colorOf: (category: string | null) => CategoryColorOption
  canAdd: boolean
  isSaving: boolean
  onDelete: (segment: StudySegment) => void
  onUpdate: (segment: StudySegment, range: ManualRange, onDone: () => void) => void
  onAdd: (range: ManualRange, onDone: () => void) => void
}

interface FormState {
  start: string
  end: string
  category: string
}

const inputClass = "bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md px-1.5 py-1 text-[11px] font-bold focus:outline-none focus:bg-[#FFFDF9] transition-all"

export default function SessionLog({ segments, studyDateKey, categoryNames, colorOf, canAdd, isSaving, onDelete, onUpdate, onAdd }: SessionLogProps) {
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>({ start: "", end: "", category: "" })
  const [error, setError] = useState<string | null>(null)

  const openEditor = (key: string, initial: FormState) => {
    setEditingKey(key)
    setForm(initial)
    setError(null)
  }
  const closeEditor = () => {
    setEditingKey(null)
    setError(null)
  }

  const startEdit = (segment: StudySegment) =>
    openEditor(segment.key, { start: formatClockTime(segment.startMs), end: formatClockTime(segment.endMs), category: segment.category ?? "" })

  const startAdd = () => {
    // 마지막 기록이 끝난 시각부터 1시간을 기본값으로 (기록이 없으면 09:00~10:00)
    const last = segments[segments.length - 1]
    const startMs = last ? last.endMs : studyTimeToMs(studyDateKey, "09:00")
    openEditor(NEW_KEY, { start: formatClockTime(startMs), end: formatClockTime(startMs + HOUR_MS), category: last?.category ?? "" })
  }

  const handleSave = () => {
    const startMs = studyTimeToMs(studyDateKey, form.start)
    const endMs = studyTimeToMs(studyDateKey, form.end)
    const others = segments.filter((segment) => segment.key !== editingKey)
    const validationError = validateManualRange(startMs, endMs, others, Date.now())
    if (validationError) {
      setError(validationError)
      return
    }
    const range: ManualRange = { startMs, endMs, category: form.category || null }
    const target = segments.find((segment) => segment.key === editingKey)
    if (editingKey === NEW_KEY) onAdd(range, closeEditor)
    else if (target) onUpdate(target, range, closeEditor)
  }

  const editor = (
    <div className="mt-1.5 mb-1 flex flex-col gap-2 p-2 border border-dashed border-[#1A3A4B]/40 rounded-md bg-[#B0CDE2]/10">
      <div className="flex flex-wrap items-center gap-1.5">
        <input type="time" value={form.start} onChange={(e) => setForm((prev) => ({ ...prev, start: e.target.value }))} aria-label="시작 시각" className={inputClass} />
        <span className="text-[10px] font-bold">~</span>
        <input type="time" value={form.end} onChange={(e) => setForm((prev) => ({ ...prev, end: e.target.value }))} aria-label="끝 시각" className={inputClass} />
        <select value={form.category} onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))} aria-label="과목" className={`${inputClass} flex-1 min-w-[80px]`}>
          <option value="">미분류</option>
          {categoryNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>
      {error && <p className="text-[10px] font-bold text-red-700">{error}</p>}
      <div className="flex items-center justify-end gap-2">
        <button onClick={closeEditor} className="text-[10px] font-bold px-2.5 py-1 border border-[#1A3A4B] rounded-md hover:bg-[#1A3A4B]/10 cursor-pointer">
          취소
        </button>
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="text-[10px] font-black px-2.5 py-1 border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] rounded-md hover:bg-[#254F66] cursor-pointer disabled:opacity-40"
        >
          {isSaving ? "저장 중..." : "저장"}
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex flex-col gap-1">
      {canAdd && editingKey !== NEW_KEY && (
        <button
          onClick={startAdd}
          className="self-end text-[10px] font-black tracking-wider border-2 border-dashed border-[#1A3A4B]/40 rounded-md px-2 py-1 hover:border-[#1A3A4B] hover:bg-[#4ECDC4]/20 transition-all cursor-pointer"
        >
          + 기록 직접 추가
        </button>
      )}
      {editingKey === NEW_KEY && editor}

      {segments.length === 0 && editingKey !== NEW_KEY ? (
        <div className="py-6 text-xs font-bold text-[#1A3A4B]/40 text-center">스톱워치를 START 하면 여기에 쌓여요.</div>
      ) : (
        <ul className="flex flex-col max-h-[360px] overflow-y-auto holonet-scrollbar pr-2">
          {segments.map((segment) => (
            <li key={segment.key} className="py-1.5 border-b border-[#1A3A4B]/10 last:border-b-0">
              <div className="flex items-center gap-2 text-[11px]">
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${colorOf(segment.category).dot}`} />
                <span className="font-bold tabular-nums shrink-0">
                  {formatClockTime(segment.startMs)}–{formatClockTime(segment.endMs)}
                </span>
                <span className="truncate min-w-0 flex-1 text-[#1A3A4B]/70">{segment.category ?? "미분류"}</span>
                <span className="font-black tabular-nums shrink-0">{formatHM(segmentSec(segment))}</span>
                {segment.source === "server" && editingKey !== segment.key && (
                  <>
                    <button onClick={() => startEdit(segment)} className="text-[9px] font-bold text-[#1A3A4B]/50 hover:text-[#1A3A4B] underline shrink-0 cursor-pointer">
                      수정
                    </button>
                    <button onClick={() => onDelete(segment)} className="text-[9px] font-bold text-[#1A3A4B]/30 hover:text-red-600 shrink-0 cursor-pointer">
                      삭제
                    </button>
                  </>
                )}
                {segment.source === "live" && <span className="text-[9px] font-black text-emerald-700 shrink-0">진행 중</span>}
                {segment.source === "pending" && <span className="text-[9px] font-bold text-[#1A3A4B]/40 shrink-0">동기화 대기</span>}
              </div>
              {editingKey === segment.key && editor}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
