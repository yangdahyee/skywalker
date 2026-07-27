// src/pages/TodoPage.tsx
import React, { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useAuthStore } from "../store/useAuthStore"
import { useFetchTodos } from "../hooks/queries/use-fetch-todos"
import { useFetchCategories } from "../hooks/queries/use-fetch-categories"
import { useFetchRetrospective } from "../hooks/queries/use-fetch-retrospective"
import { useCreateTodo, useToggleTodo, useDeleteTodo } from "../hooks/mutations/use-todos-mutation"
import { useCreateCategory, useDeleteCategory } from "../hooks/mutations/use-categories-mutation"
import { useSaveRetrospective } from "../hooks/mutations/use-retrospective-mutation"
import { toDateKey, addDays, formatDisplayDate } from "../utils/date"
import { getCategoryColor } from "../utils/categoryColor"
import type { TodoItem, TodoCategory } from "../types/todos"
import MenuModal from "../components/common/MenuModal"

export default function TodoPage() {
  const navigate = useNavigate()
  const { user, isLoggedIn, isLoading: isAuthLoading } = useAuthStore()
  const userId = user?.id

  // 로그인 안 한 파일럿은 접근 차단 후 로그인 화면으로 워프
  useEffect(() => {
    if (!isAuthLoading && !isLoggedIn) {
      navigate("/login")
    }
  }, [isAuthLoading, isLoggedIn, navigate])

  // 좌우 탭으로 이동시킬 기준 날짜
  const [currentDate, setCurrentDate] = useState(() => new Date())
  const dateKey = toDateKey(currentDate)

  // React Query
  const { data: todos, isLoading: isTodosLoading } = useFetchTodos(userId, dateKey)
  const { data: categories } = useFetchCategories(userId)
  const { data: retrospective } = useFetchRetrospective(userId, dateKey)

  const { mutate: createTodo, isPending: isCreatingTodo } = useCreateTodo(userId, dateKey)
  const { mutate: toggleTodo } = useToggleTodo(userId, dateKey)
  const { mutate: deleteTodo } = useDeleteTodo(userId, dateKey)
  const { mutate: createCategory, isPending: isCreatingCategory } = useCreateCategory(userId)
  const { mutate: deleteCategory } = useDeleteCategory(userId)
  const { mutate: saveRetrospective, isPending: isSavingRetro } = useSaveRetrospective(userId, dateKey)

  // 투두 입력 폼 상태
  const [content, setContent] = useState("")
  const [selectedCategory, setSelectedCategory] = useState("")

  // 카테고리 관리 팝업 상태
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState("")

  // 회고 입력 폼 상태 (날짜가 바뀌면 서버에서 받아온 값으로 동기화)
  const [goodPoint, setGoodPoint] = useState("")
  const [badPoint, setBadPoint] = useState("")
  const [tomorrowPlan, setTomorrowPlan] = useState("")
  const [retroSaved, setRetroSaved] = useState(false)

  useEffect(() => {
    setGoodPoint(retrospective?.good_point ?? "")
    setBadPoint(retrospective?.bad_point ?? "")
    setTomorrowPlan(retrospective?.tomorrow_plan ?? "")
    setRetroSaved(false)
  }, [retrospective, dateKey])

  // 모바일 및 헤더 공용 햄버거 메뉴 모달 상태 제어
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  // 커스텀 알림창(Alert/Confirm) 상태 관리
  const [customAlert, setCustomAlert] = useState<{
    isOpen: boolean
    title: string
    message: string
    type: "ALERT" | "CONFIRM"
    onConfirm?: () => void
  }>({
    isOpen: false,
    title: "",
    message: "",
    type: "ALERT",
  })

  if (isAuthLoading || !isLoggedIn) {
    return <div className="h-screen w-full bg-[#B2D0E5] flex items-center justify-center font-mono text-[#1A3A4B] text-xs font-bold tracking-widest">📟 AUTH_CHECKING...</div>
  }

  const handleAddTodo = (e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    e.preventDefault()
    if (!content.trim() || !userId) return

    createTodo(
      { userId, date: dateKey, content, category: selectedCategory || null },
      {
        onSuccess: () => setContent(""),
      },
    )
  }

  const handleAddCategory = (e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    e.preventDefault()
    if (!newCategoryName.trim() || !userId) return
    createCategory(newCategoryName.trim(), { onSuccess: () => setNewCategoryName("") })
  }

  const handleDeleteCategory = (category: TodoCategory) => {
    setCustomAlert({
      isOpen: true,
      title: "⚠️ 카테고리 삭제",
      message: `"${category.name}" 카테고리를 삭제할까요?\n등록된 투두의 카테고리 값은 그대로 남습니다.`,
      type: "CONFIRM",
      onConfirm: () => deleteCategory(category.id),
    })
  }

  const handleDeleteTodo = (todo: TodoItem) => {
    setCustomAlert({
      isOpen: true,
      title: "⚠️ 투두 삭제",
      message: "진짜 삭제 할까요?",
      type: "CONFIRM",
      onConfirm: () => deleteTodo(todo.id),
    })
  }

  const handleSaveRetrospective = () => {
    if (!userId) return
    saveRetrospective(
      { userId, date: dateKey, good_point: goodPoint, bad_point: badPoint, tomorrow_plan: tomorrowPlan },
      { onSuccess: () => setRetroSaved(true) },
    )
  }

  const completedCount = todos?.filter((t: TodoItem) => t.is_completed).length ?? 0
  const totalCount = todos?.length ?? 0
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  // 카드 모서리에 붙이는 스타워즈 데이터패드 톤의 브래킷 장식 (공용 마크업)
  const CornerBrackets = () => (
    <>
      <div className="absolute top-1.5 left-1.5 w-2 h-2 border-t border-l border-[#1A3A4B]/40 pointer-events-none" />
      <div className="absolute top-1.5 right-1.5 w-2 h-2 border-t border-r border-[#1A3A4B]/40 pointer-events-none" />
      <div className="absolute bottom-1.5 left-1.5 w-2 h-2 border-b border-l border-[#1A3A4B]/40 pointer-events-none" />
      <div className="absolute bottom-1.5 right-1.5 w-2 h-2 border-b border-r border-[#1A3A4B]/40 pointer-events-none" />
    </>
  )

  return (
    <div className="relative h-screen w-full bg-[#B2D0E5] text-[#1A3A4B] font-mono flex flex-col overflow-hidden">
      {/* 배경 레이어 */}
      <div className="absolute inset-0 opacity-[0.05] pointer-events-none z-0 mix-blend-overlay bg-[url('https://www.transparenttextures.com/patterns/stardust.png')]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1A3A4B_1px,transparent_1px),linear-gradient(to_bottom,#1A3A4B_1px,transparent_1px)] bg-[size:2.5rem_2.5rem] opacity-[0.07] pointer-events-none z-0" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_40%,rgba(26,58,75,0.08))] pointer-events-none z-0" />

      {/* 페이지 TITLE 라인 */}
      <header className="relative z-30 w-full border-b-2 border-[#1A3A4B] bg-[#97BDD7] shadow-sm shrink-0">
        <div className="max-w-7xl w-full mx-auto px-4 md:px-10 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="relative w-4 h-4 flex items-center justify-center">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#1A3A4B] opacity-40"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#1A3A4B]"></span>
            </div>
            <span className="font-black text-[18px] md:text-[20px] tracking-widest uppercase"> 데일리 로그 </span>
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

      {/* 날짜 좌우 탭 네비게이션 */}
      <div className="relative z-30 w-full border-b border-dashed border-[#1A3A4B]/40 bg-[#A2C3DC]/40 backdrop-blur-xs shrink-0">
        <div className="max-w-7xl w-full mx-auto px-4 md:px-10 py-2.5 flex items-center justify-center gap-3 md:gap-6">
          <button
            onClick={() => setCurrentDate((prev) => addDays(prev, -1))}
            className="w-8 h-8 shrink-0 border-2 border-[#1A3A4B] rounded-md bg-[#FFFDF9] font-black hover:bg-[#4ECDC4] active:scale-90 transition-all cursor-pointer shadow-[2px_2px_0px_rgba(26,58,75,1)]"
            title="전날로 이동"
          >
            ◀
          </button>
          <div className="flex flex-col items-center min-w-[180px]">
            <span className="text-[9px] font-black tracking-widest opacity-50 uppercase">STARDATE</span>
            <span className="text-sm md:text-base font-black tracking-wide">{formatDisplayDate(currentDate)}</span>
          </div>
          <button
            onClick={() => setCurrentDate((prev) => addDays(prev, 1))}
            className="w-8 h-8 shrink-0 border-2 border-[#1A3A4B] rounded-md bg-[#FFFDF9] font-black hover:bg-[#4ECDC4] active:scale-90 transition-all cursor-pointer shadow-[2px_2px_0px_rgba(26,58,75,1)]"
            title="다음날로 이동"
          >
            ▶
          </button>
          <button
            onClick={() => setCurrentDate(new Date())}
            className="ml-2 text-[10px] font-black tracking-widest border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] px-3 py-1.5 rounded-md hover:bg-[#254F66] active:translate-y-[1px] active:translate-x-[1px] transition-all cursor-pointer shrink-0"
          >
            오늘
          </button>
        </div>
      </div>

      <main className="relative z-10 flex-1 px-4 md:px-8 py-5 max-w-6xl w-full mx-auto overflow-y-auto holonet-scrollbar">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-start">
          {/* ------------------------- 좌측: 투두 리스트 ------------------------- */}
          <section className="relative lg:col-span-3 border-2 border-[#1A3A4B] bg-[#FFFDF9] rounded-md p-4 shadow-[5px_5px_0px_rgba(26,58,75,0.8)]">
            <CornerBrackets />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-2.5 border-b-2 border-x-2 border-[#1A3A4B] bg-[#B0CDE2]/80 rounded-b-xs pointer-events-none" />
            <div className="absolute -bottom-2 -right-2 w-16 h-16 opacity-[0.06] bg-[radial-gradient(#1a3a4b_2px,transparent_2px)] bg-[size:6px_6px] pointer-events-none" />

            <div className="flex items-center justify-between mb-3 gap-2">
              <h2 className="text-[10px] font-black tracking-widest uppercase opacity-70">TASK_LIST</h2>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold opacity-60 shrink-0">
                  {completedCount} / {totalCount} 완료
                </span>
                <button
                  onClick={() => setIsCategoryModalOpen(true)}
                  className="text-[9px] font-black tracking-widest border border-[#1A3A4B] bg-[#B0CDE2]/40 text-[#1A3A4B] px-2 py-1 rounded-xs hover:bg-[#1A3A4B] hover:text-[#B0CDE2] transition-all cursor-pointer shrink-0"
                >
                  🏷 카테고리 ({categories?.length ?? 0})
                </button>
              </div>
            </div>

            {/* 완료율 진행 바 */}
            <div className="w-full h-2 rounded-full bg-[#1A3A4B]/10 overflow-hidden border border-[#1A3A4B]/20 mb-4">
              <div
                className="h-full bg-gradient-to-r from-[#4ECDC4] to-[#1A3A4B] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {/* 투두 추가 폼 */}
            <form onSubmit={handleAddTodo} className="flex flex-col sm:flex-row gap-2 mb-4">
              <input
                type="text"
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="할 일을 입력하세요"
                className="flex-1 min-w-0 bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md px-3 py-2 text-xs font-bold focus:outline-none focus:bg-[#FFFDF9] transition-all"
              />
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md px-2 py-2 text-xs font-bold focus:outline-none focus:bg-[#FFFDF9] transition-all shrink-0"
              >
                <option value="">미분류</option>
                {categories?.map((category: TodoCategory) => (
                  <option key={category.id} value={category.name}>
                    {category.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={isCreatingTodo}
                className="border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] font-black tracking-widest text-xs py-2 px-5 rounded-md hover:bg-[#254F66] hover:text-white transition-all shadow-[3px_3px_0px_rgba(26,58,75,0.2)] active:translate-y-[2px] active:translate-x-[2px] active:shadow-none disabled:opacity-50 cursor-pointer shrink-0"
              >
                {isCreatingTodo ? "등록 중..." : "추가"}
              </button>
            </form>

            {isTodosLoading && <div className="text-center py-10 text-xs font-bold tracking-widest opacity-60 animate-pulse">📟 SYNCING...</div>}

            {!isTodosLoading && totalCount === 0 && (
              <div className="text-center py-10 text-xs font-bold text-[#1A3A4B]/50 border-2 border-dashed border-[#1A3A4B]/30 rounded-md">
                이 날짜엔 등록된 할 일이 없어요.
              </div>
            )}

            {!isTodosLoading && todos && todos.length > 0 && (
              <ul className="flex flex-col gap-2 max-h-[420px] overflow-y-auto holonet-scrollbar pr-1">
                {todos.map((todo: TodoItem) => {
                  const color = todo.category ? getCategoryColor(todo.category) : null
                  return (
                    <li key={todo.id} className="flex items-center gap-3 border-2 border-[#1A3A4B] rounded-md px-3 py-2.5 bg-[#B0CDE2]/10">
                      <input
                        type="checkbox"
                        checked={todo.is_completed}
                        onChange={() => toggleTodo({ id: todo.id, isCompleted: !todo.is_completed })}
                        className="w-4 h-4 accent-[#1A3A4B] cursor-pointer shrink-0"
                      />
                      <span className={`flex-1 text-xs font-bold break-all ${todo.is_completed ? "line-through opacity-40" : ""}`}>{todo.content}</span>
                      {todo.category && color && (
                        <span className={`inline-flex items-center gap-1 text-[9px] font-black border ${color.border} ${color.bg} ${color.text} px-1.5 py-0.5 rounded-xs shrink-0`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${color.dot}`} />
                          {todo.category}
                        </span>
                      )}
                      <button
                        onClick={() => handleDeleteTodo(todo)}
                        className="text-[9px] text-red-700 font-black px-1.5 py-0.5 border border-red-700 rounded-xs bg-red-50 hover:bg-red-700 hover:text-white transition-all cursor-pointer shrink-0 active:scale-95"
                      >
                        [삭제]
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {/* ------------------------- 우측: 오늘 하루의 회고 ------------------------- */}
          <section className="relative lg:col-span-2 border-2 border-[#1A3A4B] bg-[#FFFDF9] rounded-md p-4 shadow-[5px_5px_0px_rgba(26,58,75,0.8)]">
            <CornerBrackets />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-2.5 border-b-2 border-x-2 border-[#1A3A4B] bg-[#B0CDE2]/80 rounded-b-xs pointer-events-none" />

            <h2 className="text-[10px] font-black tracking-widest uppercase opacity-70 mb-3">DAILY_RETROSPECTIVE</h2>
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black tracking-wider opacity-90 flex items-center gap-1">✅ 잘한 점</label>
                <textarea
                  rows={3}
                  value={goodPoint}
                  onChange={(e) => {
                    setGoodPoint(e.target.value)
                    setRetroSaved(false)
                  }}
                  placeholder="오늘 잘했던 일을 적어보세요"
                  className="w-full bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md p-2.5 text-xs font-bold focus:outline-none focus:bg-[#FFFDF9] transition-all resize-none holonet-scrollbar"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black tracking-wider opacity-90 flex items-center gap-1">⚠️ 아쉬운 점</label>
                <textarea
                  rows={3}
                  value={badPoint}
                  onChange={(e) => {
                    setBadPoint(e.target.value)
                    setRetroSaved(false)
                  }}
                  placeholder="아쉬웠던 점을 적어보세요"
                  className="w-full bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md p-2.5 text-xs font-bold focus:outline-none focus:bg-[#FFFDF9] transition-all resize-none holonet-scrollbar"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black tracking-wider opacity-90 flex items-center gap-1">📌 내일 할 일</label>
                <textarea
                  rows={3}
                  value={tomorrowPlan}
                  onChange={(e) => {
                    setTomorrowPlan(e.target.value)
                    setRetroSaved(false)
                  }}
                  placeholder="내일 할 일을 적어보세요"
                  className="w-full bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md p-2.5 text-xs font-bold focus:outline-none focus:bg-[#FFFDF9] transition-all resize-none holonet-scrollbar"
                />
              </div>
              <button
                onClick={handleSaveRetrospective}
                disabled={isSavingRetro}
                className="w-full border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] font-black uppercase tracking-widest text-xs py-2.5 rounded-md shadow-[4px_4px_0px_rgba(26,58,75,0.3)] hover:bg-[#254F66] transition-all active:translate-y-[2px] active:translate-x-[2px] active:shadow-none disabled:opacity-50 cursor-pointer"
              >
                {isSavingRetro ? "저장 중..." : retroSaved ? "✓ 저장 완료" : "회고 저장"}
              </button>
            </div>
          </section>
        </div>
      </main>

      {/* 하단 푸터 */}
      <footer className="w-full shrink-0 relative z-10 mt-auto border-t border-[#1A3A4B]/10 bg-[#B2D0E5]">
        <div className="max-w-7xl w-full mx-auto px-4 md:px-10 text-center md:text-right text-[10px] font-bold tracking-[0.25em] text-[#1A3A4B]/30 uppercase py-3 pointer-events-none">
          STAR WARS DATAPAD SYSTEM
        </div>
      </footer>

      {/* 카테고리 관리 팝업 모달 */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 bg-[#1A3A4B]/50 z-50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFDF9] border-2 border-[#1A3A4B] rounded-lg shadow-[8px_8px_0px_rgba(26,58,75,1)] w-full max-w-md flex flex-col overflow-hidden text-[#1A3A4B] animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-[#97BDD7] border-b-2 border-[#1A3A4B] px-5 py-3.5 flex items-center justify-between font-black text-xs tracking-wider">
              <span>🏷 CATEGORY_MANIFEST</span>
              <button onClick={() => setIsCategoryModalOpen(false)} className="font-black cursor-pointer hover:text-red-700 text-lg leading-none">
                ×
              </button>
            </div>
            <div className="p-5 flex flex-col gap-4">
              <div className="flex flex-wrap gap-2 min-h-[32px]">
                {categories?.length === 0 && <span className="text-[11px] text-[#1A3A4B]/50 font-semibold">등록된 카테고리가 없어요. 아래에서 추가해보세요.</span>}
                {categories?.map((category: TodoCategory) => {
                  const color = getCategoryColor(category.name)
                  return (
                    <span
                      key={category.id}
                      className={`inline-flex items-center gap-1.5 text-[11px] font-bold border ${color.border} ${color.bg} ${color.text} px-2 py-1 rounded-xs`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${color.dot}`} />
                      {category.name}
                      <button
                        onClick={() => handleDeleteCategory(category)}
                        className="font-black hover:text-red-700 cursor-pointer leading-none"
                        title="카테고리 삭제"
                      >
                        ×
                      </button>
                    </span>
                  )
                })}
              </div>
              <form onSubmit={handleAddCategory} className="flex gap-2 border-t border-dashed border-[#1A3A4B]/40 pt-4">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="새 카테고리 이름"
                  className="flex-1 min-w-0 bg-[#B0CDE2]/20 border-2 border-[#1A3A4B] rounded-md px-3 py-2 text-xs font-bold focus:outline-none focus:bg-[#FFFDF9] transition-all"
                />
                <button
                  type="submit"
                  disabled={isCreatingCategory}
                  className="text-[10px] font-black tracking-widest border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] px-4 py-2 rounded-md hover:bg-[#254F66] active:translate-y-[1px] active:translate-x-[1px] transition-all cursor-pointer shrink-0 disabled:opacity-50"
                >
                  추가
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* 커스텀 Alert/Confirm */}
      {customAlert.isOpen && (
        <div className="fixed inset-0 bg-[#1A3A4B]/60 z-9999 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFDF9] border-2 border-[#1A3A4B] rounded-md shadow-[8px_8px_0px_rgba(26,58,75,1)] w-full max-w-sm flex flex-col overflow-hidden text-[#1A3A4B] animate-in fade-in zoom-in-95 duration-100">
            <div className="bg-[#97BDD7] border-b-2 border-[#1A3A4B] px-4 py-3 font-black text-xs tracking-wider uppercase flex items-center gap-2">
              <span>{customAlert.title}</span>
            </div>
            <div className="p-5 flex flex-col gap-5">
              <p className="text-xs font-semibold leading-relaxed text-[#2D4D5C] whitespace-pre-line">{customAlert.message}</p>
              <div className="flex items-center justify-end gap-3 text-xs">
                {customAlert.type === "CONFIRM" && (
                  <button
                    onClick={() => setCustomAlert((prev) => ({ ...prev, isOpen: false }))}
                    className="px-4 py-2 border border-[#1A3A4B] rounded-sm font-bold text-[#1A3A4B] hover:bg-[#1A3A4B]/10 active:scale-95 transition-all cursor-pointer"
                  >
                    아니오
                  </button>
                )}
                <button
                  onClick={() => {
                    if (customAlert.onConfirm) customAlert.onConfirm()
                    setCustomAlert((prev) => ({ ...prev, isOpen: false }))
                  }}
                  className="px-4 py-2 border-2 border-[#1A3A4B] bg-[#1A3A4B] text-[#B0CDE2] font-black rounded-sm shadow-[3px_3px_0px_rgba(26,58,75,0.2)] hover:bg-[#254F66] hover:text-white active:translate-y-[1px] active:translate-x-[1px] active:shadow-none transition-all cursor-pointer"
                >
                  {customAlert.type === "CONFIRM" ? "네" : ":: CONFIRM"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 글로벌 메뉴 모달 렌더링 파트 트리거 */}
      {isMenuOpen && <MenuModal onClose={() => setIsMenuOpen(false)} />}

      <style>{`
        .holonet-scrollbar::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .holonet-scrollbar::-webkit-scrollbar-track {
          background: rgba(26, 58, 75, 0.05);
          border-radius: 9999px;
        }
        .holonet-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(26, 58, 75, 0.4);
          border-radius: 9999px;
          border: 1px solid transparent;
        }
        .holonet-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(26, 58, 75, 0.7);
        }
        .holonet-scrollbar {
          scrollbar-width: thin;
          scrollbar-color: rgba(26, 58, 75, 0.4) rgba(26, 58, 75, 0.05);
        }
      `}</style>
    </div>
  )
}
