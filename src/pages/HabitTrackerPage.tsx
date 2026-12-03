// src/pages/HabitTrackerPage.tsx
// /habittracker — 메인 메뉴/대시보드에는 노출하지 않고 URL로만 접근하는 개인 전용 습관 인증 달력.
// 날짜 칸을 눌러 그날짜로 사진을 올리거나(오늘/과거 모두 허용, 백필 가능) 이미 올린 사진을 모아본다.
import React, { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useAuthStore } from "../store/useAuthStore"
import { useFetchHabitLogs } from "../hooks/queries/use-fetch-habit-logs"
import { useFetchHabitCategories } from "../hooks/queries/use-fetch-habit-categories"
import { useUploadHabitLog, useDeleteHabitLog } from "../hooks/mutations/use-habit-logs-mutation"
import { useCreateHabitCategory, useDeleteHabitCategory } from "../hooks/mutations/use-habit-categories-mutation"
import { toDateKey, formatDisplayDate, getMonthGridDays, getStudyDate, toStudyDateKey } from "../utils/date"
import { CATEGORY_COLOR_PALETTE, getCategoryColor } from "../utils/categoryColor"
import type { HabitLog, HabitCategory } from "../types/habitTracker"
import { useAlertDialog } from "../hooks/useAlertDialog"
import MenuModal from "../components/common/MenuModal"
import AlertDialog from "../components/common/AlertDialog"
import StudyNav from "../components/study/StudyNav"

const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"]
const WEEKDAY_ROW_PX = 32 // 요일 줄 높이 + 아래 여백 (달력 크기 계산용 근삿값)
const MEMO_MAX = 200
const MAX_FILE_MB = 8

export default function HabitTrackerPage() {
  const navigate = useNavigate()
  const { user, isLoggedIn, isLoading: isAuthLoading } = useAuthStore()
  const userId = user?.id

  // 로그인 안 한 상태면 진입 자체를 막고 로그인 화면으로 워프 (Todo/Focus 페이지와 동일한 가드 패턴)
  useEffect(() => {
    if (!isAuthLoading && !isLoggedIn) {
      navigate("/login")
    }
  }, [isAuthLoading, isLoggedIn, navigate])

  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = getStudyDate()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const year = currentMonth.getFullYear()
  const month = currentMonth.getMonth()
  const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`
  const monthStart = toDateKey(new Date(year, month, 1))
  const monthEnd = toDateKey(new Date(year, month + 1, 0))
  const todayKey = toStudyDateKey() // 공부 모드 공통: 새벽 5시 전은 전날로 본다
  const gridDays = useMemo(() => getMonthGridDays(year, month), [year, month])
  const weekCount = gridDays.length / 7 // 달에 따라 4~6주

  const { data: logs, isLoading: isLogsLoading } = useFetchHabitLogs(userId, monthKey, monthStart, monthEnd)
  const { data: categories } = useFetchHabitCategories(userId)

  const { mutate: uploadLog, isPending: isUploading } = useUploadHabitLog(userId, monthKey)
  const { mutate: deleteLog } = useDeleteHabitLog(userId, monthKey)
  const { mutate: createCategory, isPending: isCreatingCategory } = useCreateHabitCategory(userId)
  const { mutate: deleteCategory } = useDeleteHabitCategory(userId)

  // 날짜별로 그날 올라온 기록들을 묶어두고, 카테고리별 색상도 미리 조회할 수 있게 맵으로 준비
  const logsByDate = useMemo(() => {
    const map = new Map<string, HabitLog[]>()
    for (const log of logs ?? []) {
      const list = map.get(log.date) ?? []
      list.push(log)
      map.set(log.date, list)
    }
    return map
  }, [logs])

  const categoryColorMap = useMemo(() => new Map((categories ?? []).map((c: HabitCategory) => [c.name, c.color])), [categories])

  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false)
  const { alertState, showAlert, showConfirm, closeAlert } = useAlertDialog()

  // 업로드 폼 상태 — 날짜 모달을 열 때마다 초기화
  const [uploadCategory, setUploadCategory] = useState("")
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState<string | null>(null)
  const [uploadMemo, setUploadMemo] = useState("")

  // 카테고리 추가 폼 상태 (관리 모달 안)
  const [newCategoryName, setNewCategoryName] = useState("")
  const [newCategoryColor, setNewCategoryColor] = useState(CATEGORY_COLOR_PALETTE[0].key)

  useEffect(() => {
    // 미리보기 objectURL은 브라우저 메모리에 남으므로, 파일이 바뀌거나 컴포넌트가 사라질 때 반드시 해제
    return () => {
      if (uploadPreviewUrl) URL.revokeObjectURL(uploadPreviewUrl)
    }
  }, [uploadPreviewUrl])

  useEffect(() => {
    // 날짜 모달을 새로 열면 폼을 비우고, 등록된 카테고리가 있으면 첫 번째를 기본 선택
    if (selectedDateKey) {
      setUploadCategory(categories?.[0]?.name ?? "")
      setUploadFile(null)
      setUploadPreviewUrl(null)
      setUploadMemo("")
    }
  }, [selectedDateKey, categories])

  if (isAuthLoading || !isLoggedIn) {
    return <div className="h-screen w-full bg-[#B2D0E5] flex items-center justify-center font-mono text-[#1A3A4B] text-xs font-bold tracking-widest">📟 AUTH_CHECKING...</div>
  }

  const goToMonth = (delta: number) => setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1))
  const goToToday = () => {
    const now = getStudyDate()
    setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1))
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith("image/")) {
      showFileAlert("이미지 파일만 올릴 수 있어요.")
      e.target.value = ""
      return
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      showFileAlert(`파일 용량은 ${MAX_FILE_MB}MB 이하로 올려주세요.`)
      e.target.value = ""
      return
    }

    if (uploadPreviewUrl) URL.revokeObjectURL(uploadPreviewUrl)
    setUploadFile(file)
    setUploadPreviewUrl(URL.createObjectURL(file))
  }

  const showFileAlert = (message: string) => showAlert("⚠️ 알림", message)

  const handleUploadSubmit = (e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    e.preventDefault()
    if (!userId || !selectedDateKey || !uploadFile || !uploadCategory) return

    uploadLog(
      { userId, date: selectedDateKey, category: uploadCategory, file: uploadFile, memo: uploadMemo.trim() },
      {
        onSuccess: () => {
          if (uploadPreviewUrl) URL.revokeObjectURL(uploadPreviewUrl)
          setUploadFile(null)
          setUploadPreviewUrl(null)
          setUploadMemo("")
        },
      },
    )
  }

  const handleDeleteLog = (log: HabitLog) => {
    showConfirm("⚠️ 인증 삭제", "이 사진을 삭제할까요? 되돌릴 수 없어요.", () => deleteLog(log))
  }

  const handleAddCategory = (e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    e.preventDefault()
    if (!newCategoryName.trim() || !userId) return
    createCategory({ name: newCategoryName.trim(), color: newCategoryColor }, { onSuccess: () => setNewCategoryName("") })
  }

  const handleDeleteCategory = (category: HabitCategory) => {
    showConfirm("⚠️ 카테고리 삭제", `"${category.name}" 카테고리를 삭제할까요?\n이미 올린 사진의 기록은 그대로 남습니다.`, () => deleteCategory(category.id))
  }

  const selectedDateLogs = selectedDateKey ? (logsByDate.get(selectedDateKey) ?? []) : []

  return (
    <div className="relative h-screen w-full bg-[#B2D0E5] text-[#1A3A4B] font-mono flex flex-col overflow-hidden">
      {/* 배경 레이어 — 사이트 공용 데이터패드 톤 */}
      <div className="absolute inset-0 opacity-[0.05] pointer-events-none z-0 mix-blend-overlay bg-[url('https://www.transparenttextures.com/patterns/stardust.png')]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1A3A4B_1px,transparent_1px),linear-gradient(to_bottom,#1A3A4B_1px,transparent_1px)] bg-[size:2.5rem_2.5rem] opacity-[0.07] pointer-events-none z-0" />

      {/* 헤더 */}
      <header className="relative z-30 w-full border-b-2 border-[#1A3A4B] bg-[#97BDD7] shadow-sm shrink-0">
        <div className="max-w-5xl w-full mx-auto px-4 md:px-10 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="relative w-4 h-4 flex items-center justify-center">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#1A3A4B] opacity-40"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#1A3A4B]"></span>
            </div>
            <span className="font-black text-[18px] md:text-[20px] tracking-widest uppercase">습관 트래커</span>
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
      <StudyNav />

      {/* 월 이동 바 */}
      <div className="relative z-30 w-full border-b border-dashed border-[#1A3A4B]/40 bg-[#A2C3DC]/40 backdrop-blur-xs shrink-0">
        <div className="max-w-5xl w-full mx-auto px-4 md:px-10 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button onClick={() => goToMonth(-1)} className="w-7 h-7 rounded-md border-2 border-[#1A3A4B] bg-[#FFFDF9] font-black hover:bg-[#4ECDC4] active:scale-90 transition-all cursor-pointer">
              ‹
            </button>
            <span className="font-black text-sm tracking-wider min-w-[110px] text-center">
              {year}년 {month + 1}월
            </span>
            <button onClick={() => goToMonth(1)} className="w-7 h-7 rounded-md border-2 border-[#1A3A4B] bg-[#FFFDF9] font-black hover:bg-[#4ECDC4] active:scale-90 transition-all cursor-pointer">
              ›
            </button>
            <button onClick={goToToday} className="ml-1 text-[10px] font-black tracking-widest px-2.5 py-1 border border-[#1A3A4B] rounded-sm bg-[#FFFDF9]/60 hover:bg-[#4ECDC4] active:scale-95 transition-all cursor-pointer">
              오늘
            </button>
          </div>
          <button
            onClick={() => setIsCategoryModalOpen(true)}
            className="text-[10px] font-black tracking-widest px-3 py-1.5 border-2 border-[#1A3A4B] rounded-sm bg-[#1A3A4B] text-[#B0CDE2] hover:bg-[#254F66] active:scale-95 transition-all cursor-pointer"
          >
            카테고리 관리
          </button>
        </div>
      </div>

      {/* 달력 본문 — 남은 화면(가로·세로) 안에 한 달이 통째로 들어가도록 크기를 맞춘다.
          칸 크기를 가로폭으로만 정하면(aspect-square) 노트북 화면에서 6주짜리 달의 아래가 잘려 스크롤해야 했다.
          바깥 상자를 size 컨테이너로 두고, 달력 폭 = min(가로 전체, (세로 - 요일 줄) × 7 / 주 수)로 계산해 칸이 거의 정사각형을 유지한다. */}
      <main className="relative z-10 flex-1 min-h-0 px-4 md:px-10 py-4 md:py-5 max-w-5xl w-full mx-auto flex flex-col">
        {isLogsLoading && (
          <div className="absolute inset-x-0 top-1 z-20 text-center text-[10px] font-bold tracking-widest text-[#1A3A4B] animate-pulse pointer-events-none">📟 DATAPAD_SYNCING: LOADING RECORDS...</div>
        )}

        <div className="flex-1 min-h-0 [container-type:size]">
          <div
            className="mx-auto flex flex-col"
            style={{
              width: `min(100cqw, calc((100cqh - ${WEEKDAY_ROW_PX}px) * 7 / ${weekCount}))`,
              height: `min(100cqh, calc(100cqw * ${weekCount} / 7 + ${WEEKDAY_ROW_PX}px))`,
            }}
          >
            <div className="shrink-0 grid grid-cols-7 gap-1.5 md:gap-2 mb-1.5 md:mb-2">
              {WEEKDAY_LABELS.map((label, idx) => (
                <div key={label} className={`text-center text-[10px] font-black tracking-widest py-1 ${idx === 0 ? "text-red-700/70" : idx === 6 ? "text-blue-700/70" : "text-[#1A3A4B]/60"}`}>
                  {label}
                </div>
              ))}
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-7 gap-1.5 md:gap-2" style={{ gridTemplateRows: `repeat(${weekCount}, minmax(0, 1fr))` }}>
              {gridDays.map((cell) => {
                const dayLogs = logsByDate.get(cell.dateKey) ?? []
                const isFuture = cell.dateKey > todayKey
                const isToday = cell.dateKey === todayKey
                const isClickable = cell.isCurrentMonth && !isFuture
                const cover = dayLogs[0]
                const categoriesToday = Array.from(new Set(dayLogs.map((l) => l.category)))

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    disabled={!isClickable}
                    onClick={() => setSelectedDateKey(cell.dateKey)}
                    className={`relative h-full min-h-0 rounded-md overflow-hidden border-2 transition-all group ${
                      isClickable ? "cursor-pointer hover:-translate-y-0.5" : "cursor-default"
                    } ${isToday ? "border-[#1A3A4B] shadow-[3px_3px_0px_rgba(26,58,75,0.5)]" : "border-[#1A3A4B]/25"} ${
                      !cell.isCurrentMonth ? "opacity-25" : isFuture ? "opacity-40" : "bg-[#FFFDF9]/50"
                    }`}
                  >
                    {cover?.signedUrl && <img src={cover.signedUrl} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />}
                    {cover && <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent pointer-events-none" />}
                    {!cover && isClickable && <span className="absolute inset-0 flex items-center justify-center text-[#1A3A4B]/10 group-hover:text-[#1A3A4B]/40 text-lg font-black transition-colors">+</span>}

                    <span className={`absolute top-1 left-1 text-[9px] md:text-[10px] font-black ${cover ? "text-white" : "text-[#1A3A4B]"}`}>{cell.date.getDate()}</span>

                    {dayLogs.length > 1 && (
                      <span className="absolute top-1 right-1 text-[8px] font-black bg-[#1A3A4B] text-[#B0CDE2] px-1 py-0.5 rounded-xs leading-none">+{dayLogs.length}</span>
                    )}

                    {categoriesToday.length > 0 && (
                      <div className="absolute bottom-1 left-1 flex gap-0.5">
                        {categoriesToday.slice(0, 4).map((name) => (
                          <span key={name} className={`w-1.5 h-1.5 rounded-full ${getCategoryColor(name, categoryColorMap.get(name)).dot} ring-1 ring-white/70`} />
                        ))}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </main>

      {/* 날짜 상세 + 업로드 모달 */}
      {selectedDateKey && (
        <div className="fixed inset-0 bg-[#1A3A4B]/50 z-50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFDF9] border-2 border-[#1A3A4B] rounded-lg shadow-[8px_8px_0px_rgba(26,58,75,1)] w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden text-[#1A3A4B] animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-[#97BDD7] border-b-2 border-[#1A3A4B] px-5 py-3.5 flex items-center justify-between font-black text-xs tracking-wider shrink-0">
              <span>{formatDisplayDate(new Date(selectedDateKey))}</span>
              <button onClick={() => setSelectedDateKey(null)} className="font-black cursor-pointer hover:text-red-700 text-lg leading-none">
                ×
              </button>
            </div>

            <div className="p-5 flex flex-col gap-5 overflow-y-auto holonet-scrollbar">
              {selectedDateLogs.length > 0 && (
                <div className="grid grid-cols-3 gap-2.5">
                  {selectedDateLogs.map((log) => {
                    const color = getCategoryColor(log.category, categoryColorMap.get(log.category))
                    return (
                      <div key={log.id} className="relative border-2 border-[#1A3A4B] rounded-md overflow-hidden bg-[#1A3A4B]/5 aspect-square group">
                        {log.signedUrl ? (
                          <img src={log.signedUrl} alt={log.category} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[9px] font-bold opacity-50">로딩중...</div>
                        )}
                        <span className={`absolute top-1 left-1 text-[8px] font-black px-1 py-0.5 rounded-xs ${color.bg} ${color.text}`}>{log.category}</span>
                        <button
                          onClick={() => handleDeleteLog(log)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-sm bg-red-700 text-white text-[10px] font-black opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer flex items-center justify-center"
                          title="삭제"
                        >
                          ×
                        </button>
                        {log.memo && (
                          <div className="absolute bottom-0 inset-x-0 bg-black/55 text-white text-[8px] px-1 py-0.5 truncate">{log.memo}</div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}

              <div className="flex flex-col gap-3 border-t border-dashed border-[#1A3A4B]/40 pt-4">
                <span className="text-[10px] font-black tracking-wider opacity-90">새 인증 추가</span>

                {(categories ?? []).length === 0 ? (
                  <div className="text-xs font-semibold text-[#1A3A4B]/70 bg-[#1A3A4B]/5 border border-dashed border-[#1A3A4B]/40 rounded-md p-4 text-center">
                    아직 카테고리가 없어요.{" "}
                    <button onClick={() => setIsCategoryModalOpen(true)} className="underline font-black cursor-pointer">
                      카테고리를 먼저 만들어주세요
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleUploadSubmit} className="flex flex-col gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      {(categories ?? []).map((category: HabitCategory) => {
                        const color = getCategoryColor(category.name, category.color)
                        const isSelected = uploadCategory === category.name
                        return (
                          <button
                            key={category.id}
                            type="button"
                            onClick={() => setUploadCategory(category.name)}
                            className={`text-[10px] font-black px-2.5 py-1 rounded-full border-2 transition-all cursor-pointer ${
                              isSelected ? `${color.bg} ${color.border} ${color.text}` : "border-[#1A3A4B]/25 text-[#1A3A4B]/50 hover:border-[#1A3A4B]/50"
                            }`}
                          >
                            {category.name}
                          </button>
                        )
                      })}
                    </div>

                    <label className="flex flex-col gap-1 cursor-pointer">
                      <span className="text-[10px] font-black tracking-wider opacity-90">사진</span>
                      <div className="border-2 border-dashed border-[#1A3A4B]/40 rounded-md p-3 flex items-center gap-3 hover:border-[#1A3A4B] transition-all bg-[#B0CDE2]/10">
                        {uploadPreviewUrl ? (
                          <img src={uploadPreviewUrl} alt="미리보기" className="w-14 h-14 object-cover rounded-sm border border-[#1A3A4B]" />
                        ) : (
                          <div className="w-14 h-14 rounded-sm border border-[#1A3A4B]/30 flex items-center justify-center text-[9px] opacity-50">없음</div>
                        )}
                        <span className="text-[10px] font-bold text-[#1A3A4B]/70">{uploadFile ? uploadFile.name : `이미지 선택 (최대 ${MAX_FILE_MB}MB)`}</span>
                        <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                      </div>
                    </label>

                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black tracking-wider opacity-90">메모 (선택)</span>
                        <span className="text-[9px] font-bold text-[#1A3A4B]/50">
                          {uploadMemo.length}/{MEMO_MAX}
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={MEMO_MAX}
                        value={uploadMemo}
                        onChange={(e) => setUploadMemo(e.target.value)}
                        placeholder="오늘의 한마디"
                        className="w-full bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md p-2.5 text-xs font-bold text-[#1A3A4B] focus:outline-none focus:bg-[#FFFDF9] transition-all resize-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={!uploadFile || !uploadCategory || isUploading}
                      className="w-full border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] font-black uppercase tracking-widest text-xs py-2.5 rounded-md shadow-[4px_4px_0px_rgba(26,58,75,0.3)] hover:bg-[#254F66] transition-all active:translate-y-[2px] active:translate-x-[2px] active:shadow-none disabled:opacity-50 cursor-pointer"
                    >
                      {isUploading ? "업로드 중..." : "업로드"}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 카테고리 관리 모달 */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 bg-[#1A3A4B]/50 z-50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFDF9] border-2 border-[#1A3A4B] rounded-lg shadow-[8px_8px_0px_rgba(26,58,75,1)] w-full max-w-sm flex flex-col overflow-hidden text-[#1A3A4B] animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-[#97BDD7] border-b-2 border-[#1A3A4B] px-5 py-3.5 flex items-center justify-between font-black text-xs tracking-wider">
              <span>카테고리 관리</span>
              <button onClick={() => setIsCategoryModalOpen(false)} className="font-black cursor-pointer hover:text-red-700 text-lg leading-none">
                ×
              </button>
            </div>
            <div className="p-5 flex flex-col gap-4">
              <div className="flex flex-col gap-2 max-h-40 overflow-y-auto holonet-scrollbar">
                {(categories ?? []).length === 0 && <span className="text-xs font-semibold text-[#1A3A4B]/50 text-center py-3">아직 만든 카테고리가 없어요.</span>}
                {(categories ?? []).map((category: HabitCategory) => {
                  const color = getCategoryColor(category.name, category.color)
                  return (
                    <div key={category.id} className="flex items-center justify-between border border-[#1A3A4B]/25 rounded-md px-3 py-2 bg-[#B0CDE2]/10">
                      <span className="flex items-center gap-2 text-xs font-bold">
                        <span className={`w-2.5 h-2.5 rounded-full ${color.dot}`} />
                        {category.name}
                      </span>
                      <button onClick={() => handleDeleteCategory(category)} className="text-[9px] text-red-700 font-black px-1.5 py-0.5 border border-red-700 rounded-xs bg-red-50 hover:bg-red-700 hover:text-white transition-all cursor-pointer">
                        삭제
                      </button>
                    </div>
                  )
                })}
              </div>

              <form onSubmit={handleAddCategory} className="flex flex-col gap-2.5 border-t border-dashed border-[#1A3A4B]/40 pt-4">
                <input
                  type="text"
                  required
                  maxLength={20}
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="새 카테고리 이름 (예: 독서, 운동)"
                  className="w-full bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md px-3 py-2 text-xs font-bold text-[#1A3A4B] focus:outline-none focus:bg-[#FFFDF9] transition-all"
                />
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORY_COLOR_PALETTE.map((option) => (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => setNewCategoryColor(option.key)}
                      title={option.label}
                      className={`w-6 h-6 rounded-full ${option.dot} transition-all ${newCategoryColor === option.key ? "ring-2 ring-offset-2 ring-[#1A3A4B]" : "opacity-60 hover:opacity-100"}`}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={isCreatingCategory}
                  className="w-full border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] font-black uppercase tracking-widest text-xs py-2 rounded-md shadow-[3px_3px_0px_rgba(26,58,75,0.3)] hover:bg-[#254F66] transition-all active:translate-y-[2px] active:translate-x-[2px] active:shadow-none disabled:opacity-50 cursor-pointer"
                >
                  추가하기
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {isMenuOpen && <MenuModal onClose={() => setIsMenuOpen(false)} />}
      <AlertDialog {...alertState} onClose={closeAlert} />

      <style>{`
        .holonet-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .holonet-scrollbar::-webkit-scrollbar-track { background: rgba(26, 58, 75, 0.05); border-radius: 9999px; }
        .holonet-scrollbar::-webkit-scrollbar-thumb { background: rgba(26, 58, 75, 0.4); border-radius: 9999px; border: 1px solid transparent; }
        .holonet-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(26, 58, 75, 0.7); }
        .holonet-scrollbar { scrollbar-width: thin; scrollbar-color: rgba(26, 58, 75, 0.4) rgba(26, 58, 75, 0.05); }
      `}</style>
    </div>
  )
}
