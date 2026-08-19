// src/pages/StopGroguPage.tsx
// 스탑그로구 — 경로를 따라 걷는 Grogu를 클릭해서 잠깐 멈춰 세우는 미니 인터랙션 게임.
// 실제 동작(이동 애니메이션 + 클릭 반응)은 GroguPathScene이 전담하고, 이 페이지는 배치만 담당.
// 카드 없이 경로가 화면을 꽉 채우는 몰입형 씬 — 제목은 상단에 얇게 오버레이만 띄운다.
// holo/stopwatch와 동일하게, 기본 데스크탑 메뉴 아이콘 대신 타이틀을 눌러서 메뉴 모달을 오픈한다(App.tsx 제외 목록 참고).
import { useState } from "react"
import WarpStarfield from "../components/common/WarpStarfield"
import GroguPathScene from "../components/stopgrogu/GroguPathScene"
import MenuModal from "../components/common/MenuModal"

export default function StopGroguPage() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  return (
    <div className="relative isolate flex h-screen w-full items-center justify-center overflow-hidden bg-[linear-gradient(180deg,#0b1220,#141d33)] font-sans text-[#f2ece2] select-none">
      <WarpStarfield />

      {/* 별빛들 사이에 녹아든 타이틀 — 별처럼 밝아졌다 작아졌다 은은하게 반짝인다. 누르면 메뉴가 열린다. */}
      <style>{`
        @keyframes stopgrogu-title-twinkle {
          0%, 100% { opacity: 0.55; transform: scale(0.94); }
          50%      { opacity: 1;    transform: scale(1.06); }
        }
      `}</style>
      <button
        type="button"
        onClick={() => setIsMenuOpen(true)}
        title="메뉴 열기"
        className="group absolute right-14 bottom-16 z-10 cursor-pointer border-none bg-transparent p-0 text-right transition-transform duration-200 ease-out active:scale-90 sm:right-20 sm:bottom-20"
      >
        <div
          className="text-4xl leading-tight tracking-wide text-[#f2ece2] transition-[filter] duration-200 group-hover:brightness-125 group-hover:drop-shadow-[0_0_22px_rgba(231,201,168,0.85)] sm:text-6xl"
          style={{
            fontFamily: "'Black Han Sans', sans-serif",
            animation: "stopgrogu-title-twinkle 4s ease-in-out infinite",
            textShadow: "0 0 24px rgba(231,201,168,0.65), 0 0 6px rgba(255,255,255,0.45)",
          }}
        >
          <p>그로구의</p>
          <p>여행</p>
        </div>
      </button>

      <GroguPathScene />

      {isMenuOpen && <MenuModal onClose={() => setIsMenuOpen(false)} />}
    </div>
  )
}
