// src/pages/ErrorPage.tsx
import { useRouteError, isRouteErrorResponse } from "react-router-dom"

export default function ErrorPage() {
  const error = useRouteError()
  const is404 = isRouteErrorResponse(error) && error.status === 404

  // 개발 중에는 원인 파악을 위해 실제 에러도 콘솔에 남겨둔다
  if (!is404) {
    console.error("🚨 UNCAUGHT_RENDER_ERROR:", error)
  }

  return (
    <div className="h-screen w-full bg-[#1A3A4B] flex items-center justify-center p-4 font-mono text-[#B0CDE2]">
      <div className="w-full max-w-md bg-[#0F2937] border-2 border-[#B0CDE2]/40 rounded-md shadow-[8px_8px_0px_rgba(0,0,0,0.4)] p-6 flex flex-col items-center text-center gap-4">
        <span className="text-3xl">{is404 ? "❓" : "⚠️"}</span>
        <h1 className="text-sm font-black tracking-widest uppercase">{is404 ? "PAGE_NOT_FOUND" : "SYSTEM_MALFUNCTION"}</h1>
        <p className="text-xs font-semibold leading-relaxed text-[#B0CDE2]/80">
          {is404 ? "요청하신 좌표는 홀로넷 지도에 존재하지 않아요." : "예상치 못한 오류가 발생했어요. 잠시 후 다시 시도해주세요."}
        </p>
        {/* 크래시를 유발한 상태(캐시/스토어)가 메모리에 남아있을 수 있으니, 클라이언트 라우팅이 아닌 완전한 새로고침으로 복귀시킨다 */}
        <a
          href="/"
          className="mt-2 text-[10px] font-black tracking-widest border-2 border-[#B0CDE2] bg-[#B0CDE2] text-[#1A3A4B] px-5 py-2.5 rounded-md hover:bg-[#97BDD7] transition-all"
        >
          메인 기지로 복귀
        </a>
      </div>
    </div>
  )
}
