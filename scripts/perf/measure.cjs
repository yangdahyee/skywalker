// 성능 점검 명세서(docs/2026-10-30-performance-test-spec.md)의 TC 실측 스크립트
// 사용: node scripts/perf/measure.cjs http://localhost:4174 [경로...]   (기본 경로: / /fish)
// 측정 항목
//  - 네트워크: 페이지가 요청한 파일과 크기 (로컬 서버는 압축하지 않으므로 원본 크기)
//  - rAF: 아무 조작 없이 3초 동안 requestAnimationFrame 콜백 수 / 프레임 수
//  - React 커밋: 3초 대기 중, 3초 마우스 이동 중 React가 화면을 다시 그린(commit) 횟수
const { chromium, devices } = require("playwright")

const base = process.argv[2] || "http://localhost:4174"
const paths = process.argv.slice(3).length ? process.argv.slice(3) : ["/", "/fish"]

// 페이지 스크립트보다 먼저 실행: rAF 호출을 감싸서 기록하고, React DevTools 훅 자리에 커밋 카운터를 끼워 넣는다
function instrument() {
  window.__raf = []
  const orig = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (cb) => orig((t) => { window.__raf.push(t); cb(t) })
  window.__commits = 0
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true, renderers: new Map(), inject: () => 1,
    onCommitFiberRoot: () => { window.__commits++ },
    onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, onScheduleFiberRoot() {}, checkDCE() {},
  }
}

async function measure(browser, label, contextOptions, path) {
  const context = await browser.newContext(contextOptions)
  const page = await context.newPage()
  await page.addInitScript(instrument)
  const responses = []
  page.on("response", async (r) => { try { responses.push([r.url().replace(base, ""), (await r.body()).length]) } catch {} })

  await page.goto(base + path, { waitUntil: "networkidle" })
  await page.waitForTimeout(2000)

  const idle = await page.evaluate(async () => {
    window.__raf = []; window.__commits = 0
    await new Promise((r) => setTimeout(r, 3000))
    return { callbacks: window.__raf.length, frames: new Set(window.__raf).size, commits: window.__commits }
  })

  let moving = null
  if (!contextOptions.isMobile) {
    await page.evaluate(() => { window.__commits = 0 })
    for (let i = 0; i < 60; i++) { await page.mouse.move(400 + i * 10, 300 + (i % 10) * 20); await page.waitForTimeout(50) }
    moving = await page.evaluate(() => window.__commits)
  }

  console.log(`\n== ${label} ${path}`)
  for (const [url, size] of responses) console.log(`  ${(size / 1000).toFixed(1).padStart(8)} kB  ${url}`)
  console.log(`  total ${(responses.reduce((a, [, s]) => a + s, 0) / 1000).toFixed(1)} kB (uncompressed)`)
  console.log(`  idle 3s   rAF callbacks=${idle.callbacks} frames=${idle.frames} per-frame=${(idle.callbacks / Math.max(idle.frames, 1)).toFixed(2)}  react-commits=${idle.commits}`)
  if (moving !== null) console.log(`  moving 3s react-commits=${moving}`)
  await context.close()
}

;(async () => {
  // WebGL(3D 페이지)이 헤드리스에서도 그려지도록 소프트웨어 렌더러 사용
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] })
  console.log(`chromium ${browser.version()}`)
  for (const path of paths) {
    await measure(browser, "desktop", { viewport: { width: 1440, height: 900 } }, path)
    await measure(browser, "mobile", { ...devices["iPhone 13"] }, path)
  }
  await browser.close()
})()
