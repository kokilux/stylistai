import { test } from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { analyzeImage, buildRequest, encodeBase64, MAX_IMAGE_BYTES, MODEL, PROMPT, parseGeminiResponse, validateFile } from "./analysis.mjs"
import { createAppServer } from "./server.mjs"

const photo = (type = "image/jpeg", size = 4) => ({
  type, size, name: "shirt.jpg", arrayBuffer: async () => Uint8Array.of(1, 2, 3, 4).buffer,
})
const answer = { category: "tops", sub_category: "青いシャツ", colors: [{ name: "青", hex: "#125aa3" }],
  season: ["spring"], occasion_tags: ["casual"], ai_confidence: 85 }
const providerResponse = (value = answer) => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }] })

test("rejects invalid file types and sizes before sending anything", async () => {
  for (const file of [photo("image/gif"), photo("image/jpeg", 0), photo("image/jpeg", MAX_IMAGE_BYTES + 1), null]) {
    assert.throws(() => validateFile(file), /JPEG・PNG・WebP/)
  }
  let called = false
  await assert.rejects(analyzeImage(photo("image/gif"), "test-key", { request() { called = true } }), /JPEG・PNG・WebP/)
  assert.equal(called, false)
})

test("payload matches the existing Gemini analysis shape and encodes bytes in chunks", async () => {
  const payload = await buildRequest(photo())
  assert.equal(payload.contents[0].parts[1].inlineData.data, "AQIDBA==")
  assert.equal(payload.contents[0].parts[1].inlineData.mimeType, "image/jpeg")
  assert.deepEqual(payload.generationConfig, { responseMimeType: "application/json", maxOutputTokens: 4096 })
  assert.equal("thinkingConfig" in payload.generationConfig, false)
  assert.equal(encodeBase64(new Uint8Array(50_001)).length, Math.ceil(50_001 / 3) * 4)
})

test("model and prompt stay in sync with the production image analysis function", async () => {
  const edge = await readFile(new URL("../../supabase/functions/wardrobe-analyze/index.ts", import.meta.url), "utf8")
  const gemini = await readFile(new URL("../../supabase/functions/_shared/gemini.ts", import.meta.url), "utf8")
  assert.ok(edge.includes(PROMPT))
  assert.ok(gemini.includes(`export const DEFAULT_GEMINI_MODEL = "${MODEL}"`))
})

test("calls Gemini directly from the browser with a transient header, returns only validated attributes", async () => {
  const analysis = await analyzeImage(photo(), " test-key ", {
    request: async (url, options) => {
      assert.equal(url, `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`)
      assert.equal(options.method, "POST")
      assert.equal(options.headers["x-goog-api-key"], "test-key")
      assert.equal(options.credentials, "omit")
      assert.equal(options.referrerPolicy, "no-referrer")
      assert.equal(options.body.includes("test-key"), false)
      return { ok: true, json: async () => providerResponse() }
    },
  })
  assert.deepEqual(analysis, answer)
})

test("does not display provider error bodies or leak keys", async () => {
  await assert.rejects(analyzeImage(photo(), "private-key", { request: async () =>
    ({ ok: false, status: 403, json: async () => ({ error: "secret returned by provider" }) }) }),
  (error) => { assert.match(error.message, /HTTP 403/); assert.doesNotMatch(error.message, /secret|private-key/); return true })
  await assert.rejects(analyzeImage(photo(), "private-key", { request: async () => { throw new TypeError("private-key network error") } }),
    /ネットワークまたはCORS制限/)
})

test("ignores thought parts, validates categories, and rejects unsafe color values", () => {
  assert.deepEqual(parseGeminiResponse({ candidates: [{ content: { parts: [
    { thought: true, text: "thinking" }, { text: `\`\`\`json\n${JSON.stringify(answer)}\n\`\`\`` },
  ] } }] }), answer)
  assert.throws(() => parseGeminiResponse(providerResponse({ ...answer, colors: [{ name: "x", hex: "url(javascript:alert(1))" }] })), /解析結果を確認できません/)
  assert.throws(() => parseGeminiResponse(providerResponse({ ...answer, category: "unknown" })), /解析結果を確認できません/)
  assert.throws(() => parseGeminiResponse({ candidates: [{ finishReason: "MAX_TOKENS" }] }), /途中で切れました/)
})

test("static server has no image upload or credential endpoint", async (t) => {
  const server = createAppServer().listen(0, "127.0.0.1")
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await new Promise((resolve) => server.once("listening", resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  const page = await fetch(base)
  assert.equal(page.status, 200)
  assert.match(await page.text(), /Garment Lab/)
  assert.match(page.headers.get("content-security-policy"), /connect-src https:\/\/generativelanguage.googleapis.com/)
  assert.equal((await fetch(`${base}/analysis.mjs`)).status, 200)
  assert.equal((await fetch(`${base}/api/wardrobe`)).status, 404)
  assert.equal((await fetch(base, { method: "POST", body: "private-key" })).status, 405)
})
