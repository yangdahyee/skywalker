// src/store/useAppModeStore.ts
// 사이트 전체 모드 — 다크/라이트 테마처럼 값 하나로 메인 화면의 색·카드 구성과 메뉴 모달 링크가 함께 바뀐다.
// - normal: 기존 놀이/소개 모듈 (피시, 게임, 스탑워치 등)
// - study : 공부 관련 모듈만 모아 보기 (공부 스톱워치, 통계, Daily Log, 집중 타이머, 습관 트래커)
// 마지막으로 고른 모드는 새로고침해도 유지되도록 localStorage에 저장한다.
import { create } from "zustand"
import { persist } from "zustand/middleware"

export type AppMode = "normal" | "study"

interface AppModeState {
  mode: AppMode
  setMode: (mode: AppMode) => void
  toggleMode: () => void
}

export const useAppModeStore = create<AppModeState>()(
  persist(
    (set) => ({
      mode: "normal",
      setMode: (mode) => set({ mode }),
      toggleMode: () => set((state) => ({ mode: state.mode === "normal" ? "study" : "normal" })),
    }),
    { name: "skywalker-app-mode" },
  ),
)
