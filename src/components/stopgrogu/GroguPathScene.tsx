// src/components/stopgrogu/GroguPathScene.tsx
// 정해진 경로를 따라 걸어다니는 Grogu를 클릭하면, 그 자리에서 걸음을 멈추고 부르르 떨며
// "왜요? 길막하지마세요!"라고 화내는 리액션을 보여주는 완결형 미니 인터랙션 씬.
// (경로 이동 애니메이션 + 클릭으로 잠깐 멈춰 세우는 로직까지 이 컴포넌트 안에서 전부 처리)
import { useEffect, useRef, useState } from "react"
import GroguAngryFigure from "./GroguAngryFigure"
import GroguWalkFigure from "./GroguWalkFigure"
import SpeechBubble from "./SpeechBubble"

const REACTION_DURATION_MS = 2000

// 화면 밖 진입/퇴장 구간까지 포함해서 그린 이동 경로 (가이드 점선으로도 그대로 노출)
const MOTION_PATH_D =
  "M -1220 15.8146 L 9.494 15.8146 C 87.239 12.1587 258.341 9.74586 301.078 7.89965 C 311.382 7.45455 321.499 6.08996 409.481 5.46844 C 497.464 4.84693 662.987 4.84693 755.856 5.45016 C 903.642 6.41009 981.647 32.7778 1043.142 64.4194 C 1110.777 99.2202 1132.02 138.798 1141.437 161.355 C 1150.099 182.101 1155.974 225.076 1150.036 260.063 C 1146.02 283.734 1104.893 297.243 1069.962 309.454 C 1050.677 316.195 1033.238 326.527 1012.817 333.217 C 992.986 339.714 941.418 346.013 742.345 353.324 C 583.98 359.141 308.499 355.81 159.073 357.62 C -5.706 359.616 -39.794 367.984 -77.235 372.225 C -149.072 380.362 -179.778 406.919 -204.525 426.387 C -261.65 471.326 -217.448 554.251 -203.834 592.071 C -185.127 644.038 -145.896 673.798 -105.846 702.99 C -55.862 739.423 12.564 746.952 98.372 751.832 C 150.264 754.784 219.647 751.887 332.172 740.408 C 444.695 728.928 598.396 707.212 734.156 695.422 C 869.916 683.632 983.081 682.425 1063.334 684.217 C 1187.79 686.995 1268.22 706.664 1332.088 727.941 C 1383.034 744.908 1410.096 765.194 1427.106 789.433 C 1455.484 829.842 1452.824 884.449 1451.144 926.436 C 1449.982 955.368 1427.386 982.024 1388.312 1012.42 C 1305.404 1076.92 1227.83 1066.22 1120.274 1083.78 C 1033.42 1097.97 879.283 1117.04 714.808 1128.2 C 550.335 1139.37 379.745 1140.58 262.307 1146.03 C 144.87 1151.47 85.755 1161.12 35.033 1173.94 C -113.47 1211.46 -140.47 1247.7 -163.605 1280.62 C -193.813 1323.61 -154.494 1410.75 -98.246 1476.1 C -37.122 1547.11 16.249 1556.1 29.864 1564.62 C 36.324 1568.66 43.478 1570.73 182.079 1570.16 C 320.68 1569.59 590.922 1565.98 760.539 1560.49 C 930.158 1555.01 990.963 1547.77 1103.359 1543.44 C 1215.748 1539.1 1377.896 1537.9 1550.082 1529.34 L 2308 1529.34"

export default function GroguPathScene() {
  const [isMad, setIsMad] = useState(false)

  const svgRef = useRef<SVGSVGElement>(null)
  const busyRef = useRef(false) // 리액션 재생 중 중복 클릭 방지
  const timeoutRef = useRef<number | null>(null)

  // 언마운트(다른 페이지로 이동 등) 시 대기 중이던 타이머 정리
  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current)
    }
  }, [])

  const handleGroguClick = () => {
    if (busyRef.current) return
    busyRef.current = true

    svgRef.current?.pauseAnimations()
    setIsMad(true)

    timeoutRef.current = window.setTimeout(() => {
      setIsMad(false)
      svgRef.current?.unpauseAnimations()
      busyRef.current = false
    }, REACTION_DURATION_MS)
  }

  return (
    <>
      <style>{`
        @keyframes grogu-shake {
          0%, 100% { transform: rotate(0deg); }
          25%      { transform: rotate(-6deg); }
          75%      { transform: rotate(6deg); }
        }
        .grogu-shake-wrap { transform-box: fill-box; transform-origin: center; }
        .grogu-shake-wrap--mad { animation: grogu-shake 0.5s ease-in-out 0s 4; }

        /* 화났을 때 표정 1번/2번을 흔들림 한 사이클(0.5s)마다 번갈아 보여주는 2프레임 애니메이션 */
        .grogu-angry-frame { opacity: 0; }
        @keyframes grogu-angry-flip-a { 0%, 49.9% { opacity: 1; } 50%, 100% { opacity: 0; } }
        @keyframes grogu-angry-flip-b { 0%, 49.9% { opacity: 0; } 50%, 100% { opacity: 1; } }
        .grogu-shake-wrap--mad .grogu-angry-frame-1 { animation: grogu-angry-flip-a 0.5s steps(1, end) 0s 4; }
        .grogu-shake-wrap--mad .grogu-angry-frame-2 { animation: grogu-angry-flip-b 0.5s steps(1, end) 0s 4; }
      `}</style>

      {/* minY를 -110에서 -220으로 늘려서, 경로 진입부(y가 거의 0)에서 그로구를 클릭해도 말풍선이 위쪽 경계에 안 잘리게 여유 확보 */}
      <svg ref={svgRef} viewBox="-400 -220 2200 1906" xmlns="http://www.w3.org/2000/svg" className="block h-[82vh] max-w-[92vw] w-auto drop-shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
        {/* 이동 경로 가이드 점선 */}
        <path id="grogu-motion-path" d={MOTION_PATH_D} fill="none" stroke="#e7c9a8" strokeWidth={6} strokeDasharray="4 14" strokeLinecap="round" opacity={0.45} />

        {/* 경로를 따라 움직이는 Grogu 전체 (이동 + 클릭 판정 + 말풍선까지 한 덩어리로 같이 이동) */}
        <g>
          <animateMotion dur="17.2s" repeatCount="indefinite" rotate="0" calcMode="linear">
            <mpath href="#grogu-motion-path" />
          </animateMotion>

          {/* 걷는 느낌을 주는 위아래 바운스 */}
          <g>
            <animateTransform attributeName="transform" type="translate" values="0 0; 0 -8; 0 0; 0 -4; 0 0" keyTimes="0;0.25;0.5;0.75;1" dur="0.7s" repeatCount="indefinite" />

            {/* 화나서 몸을 부르르 떠는 효과를 줄 래퍼 */}
            <g className={`grogu-shake-wrap ${isMad ? "grogu-shake-wrap--mad" : ""}`}>
              {isMad ? (
                <>
                  {/* 화난 표정 1번/2번 — 원본 바운딩박스 중심이 서로 달라서 variant별로 translate 값이 다름 */}
                  <g className="grogu-angry-frame grogu-angry-frame-1" transform="scale(0.12) translate(-887.5,-757.5)">
                    <GroguAngryFigure variant={1} />
                  </g>
                  <g className="grogu-angry-frame grogu-angry-frame-2" transform="scale(0.12) translate(-841,-778.5)">
                    <GroguAngryFigure variant={2} />
                  </g>
                </>
              ) : (
                // 원본 아트웍(1753×1505 기준)을 중심(876.5, 757.5) 맞춰 축소 배치 (0.08 → 0.12로 확대)
                <g transform="scale(0.12) translate(-876.5,-757.5)">
                  <GroguWalkFigure />
                </g>
              )}
            </g>
          </g>

          {/* 클릭 판정 영역 (보이지 않지만 넉넉하게 탭 가능) — 그로구 크기에 맞춰 같이 확대 */}
          <circle cx={0} cy={0} r={125} fill="rgba(0,0,0,0.001)" className="cursor-pointer" onClick={handleGroguClick} />

          <SpeechBubble visible={isMad} lines={["왜요?", "길막하지마세요!"]} />
        </g>
      </svg>
    </>
  )
}
