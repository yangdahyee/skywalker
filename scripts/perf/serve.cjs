// dist/ 를 SPA fallback(없는 경로는 index.html)으로 서빙하는 측정용 정적 서버
// 사용: node scripts/perf/serve.cjs [dist 경로] [포트]
const http = require("http")
const fs = require("fs")
const path = require("path")

const root = path.resolve(process.argv[2] || "dist")
const port = Number(process.argv[3] || 4174)
const types = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".svg": "image/svg+xml", ".glb": "model/gltf-binary" }

http
  .createServer((req, res) => {
    let file = path.join(root, decodeURIComponent(req.url.split("?")[0]))
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, "index.html")
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" })
    fs.createReadStream(file).pipe(res)
  })
  .listen(port, () => console.log(`serving ${root} on http://localhost:${port}`))
