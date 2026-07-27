import React from "react"
import ReactDOM from "react-dom/client"
import { createBrowserRouter, RouterProvider } from "react-router-dom"
import { QueryClient, QueryClientProvider, MutationCache } from "@tanstack/react-query"
import { toast } from "sonner"
import { appMainRoutes } from "./routes"
import { translateErrorMessage } from "./utils/errorMessage"
import "./index.css" // 테일윈드 스타일

// 1. 비동기 서버 데이터 상태를 실시간 관제할 핵심 쿼리 클라이언트 인스턴스 생성
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false, // 탭 전환 시 자동 재요청 옵션 가드
      retry: 1, // 통신 유실 시 백그라운드 자동 재시도 1회 제한
    },
  },
  // mutation(쓰기 작업)이 어디서 실패하든 이 한 곳에서 공통으로 실패 토스트를 띄운다.
  // 새 mutation 훅을 추가해도 이 처리는 자동으로 따라온다 (각 훅에 onError를 반복 작성할 필요 없음)
  mutationCache: new MutationCache({
    onError: (error) => {
      toast.error(translateErrorMessage(error))
    },
  }),
})

const router = createBrowserRouter(appMainRoutes)

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </React.StrictMode>,
)
