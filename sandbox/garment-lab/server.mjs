import { createServer } from "node:http"
import { readFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"

// This server only serves four public static files. It never receives images
// or API keys, and intentionally has no proxy/POST route.
const root = dirname(fileURLToPath(import.meta.url))
const files = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/styles.css", ["styles.css", "text/css; charset=utf-8"]],
  ["/app.mjs", ["app.mjs", "text/javascript; charset=utf-8"]],
  ["/analysis.mjs", ["analysis.mjs", "text/javascript; charset=utf-8"]],
])
const headers = {
  "Cache-Control": "no-store",
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src blob:; connect-src https://generativelanguage.googleapis.com; base-uri 'none'; form-action 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
}

export function createAppServer() {
  return createServer(async (req, res) => {
    const pathname = new URL(req.url ?? "/", "http://sandbox.invalid").pathname
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { ...headers, Allow: "GET, HEAD" }).end()
      return
    }
    if (pathname === "/healthz") {
      res.writeHead(200, { ...headers, "Content-Type": "application/json; charset=utf-8" })
        .end(req.method === "HEAD" ? undefined : '{"status":"ok"}')
      return
    }
    const resource = files.get(pathname)
    if (!resource) {
      res.writeHead(404, headers).end()
      return
    }
    try {
      const data = await readFile(join(root, resource[0]))
      res.writeHead(200, { ...headers, "Content-Type": resource[1], "Content-Length": data.length })
        .end(req.method === "HEAD" ? undefined : data)
    } catch {
      res.writeHead(500, headers).end()
    }
  })
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.PORT || 3000)
  const host = process.env.HOST || "0.0.0.0"
  createAppServer().listen(port, host, () => {
    console.log(`Garment Lab is listening on http://${host}:${port}`)
  })
}
