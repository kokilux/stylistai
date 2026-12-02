// A deliberately standalone browser-only adapter for the same single-garment
// Gemini request as supabase/functions/wardrobe-analyze. No Auth, DB, Storage,
// Supabase keys, or local API server are involved.
export const MODEL = "gemini-3.5-flash-lite"
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"])
export const PROMPT = "服の画像を解析し、JSONのみで返してください。category は tops/bottoms/shoes/outerwear/dresses/accessories/other、sub_category は短い名称、colors は [{name, hex: #RRGGBB}]、season は spring/summer/autumn/winter の配列、occasion_tags は casual/office/date/formal の配列、ai_confidence は 0-100 の数値にしてください。"

const CATEGORIES = ["tops", "bottoms", "shoes", "outerwear", "dresses", "accessories", "other"]
const SEASONS = ["spring", "summer", "autumn", "winter"]
const OCCASIONS = ["casual", "office", "date", "formal"]

export function validateFile(file) {
  if (!file || !IMAGE_TYPES.has(file.type) || !Number.isFinite(file.size) ||
      file.size <= 0 || file.size > MAX_IMAGE_BYTES || typeof file.arrayBuffer !== "function") {
    throw new Error("JPEG・PNG・WebP 形式の5 MB以下の画像を選んでください。")
  }
  return file
}

export function encodeBase64(bytes) {
  // Avoid the argument-count limit on larger photos; chunks are divisible by 3.
  const chunks = []
  const chunkSize = 3 * 16_384
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))))
  }
  return chunks.join("")
}

export async function buildRequest(file) {
  validateFile(file)
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) throw new Error("画像サイズが無効です。")
  return {
    contents: [{ parts: [
      { text: PROMPT },
      { inlineData: { mimeType: file.type, data: encodeBase64(bytes) } },
    ] }],
    generationConfig: { responseMimeType: "application/json", maxOutputTokens: 4096 },
  }
}

function record(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("Invalid AI response")
  return value
}

function shortString(value, max) {
  if (value == null) return ""
  if (typeof value !== "string" || value.length > max) throw new Error("Invalid AI response")
  return value
}

function oneOf(value, options) {
  if (typeof value !== "string" || !options.includes(value)) throw new Error("Invalid AI response")
  return value
}

function stringList(value, options) {
  if (value == null) return []
  if (!Array.isArray(value) || value.length > 8) throw new Error("Invalid AI response")
  return value.map((item) => oneOf(item, options))
}

export function parseAnalysis(value) {
  const result = record(value)
  const colors = result.colors ?? []
  if (!Array.isArray(colors) || colors.length > 8) throw new Error("Invalid AI response")
  const confidence = result.ai_confidence ?? 0
  if (typeof confidence !== "number" || confidence < 0 || confidence > 100 || !Number.isFinite(confidence)) {
    throw new Error("Invalid AI response")
  }
  return {
    category: oneOf(result.category, CATEGORIES),
    sub_category: shortString(result.sub_category, 100),
    colors: colors.map((raw) => {
      const color = record(raw)
      const hex = shortString(color.hex, 7)
      if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error("Invalid AI response")
      return { name: shortString(color.name, 50), hex }
    }),
    season: stringList(result.season, SEASONS),
    occasion_tags: stringList(result.occasion_tags, OCCASIONS),
    ai_confidence: confidence,
  }
}

export function parseGeminiResponse(value) {
  const response = record(value)
  const candidate = Array.isArray(response.candidates) ? response.candidates[0] : undefined
  if (candidate?.finishReason === "MAX_TOKENS") throw new Error("AIの応答が途中で切れました。もう一度お試しください。")
  if (response.promptFeedback?.blockReason ||
      ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION"].includes(candidate?.finishReason)) {
    throw new Error("AIがこの画像を処理できませんでした。別の画像をお試しください。")
  }
  const parts = candidate?.content?.parts
  const text = Array.isArray(parts) ? parts.find((part) =>
    part && typeof part === "object" && !part.thought && typeof part.text === "string" && part.text.trim()
  )?.text : undefined
  if (typeof text !== "string" || text.length > 20_000) throw new Error("AIから有効な応答が返りませんでした。")
  try {
    const json = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
    return parseAnalysis(JSON.parse(json))
  } catch {
    throw new Error("AIの解析結果を確認できませんでした。別の画像でお試しください。")
  }
}

function providerError(status) {
  if (status === 429) return `Gemini HTTP ${status}：利用枠に達しました。時間をおいて再試行してください。`
  if (status === 400) return `Gemini HTTP ${status}：リクエストまたはモデルの設定を確認してください。`
  if (status === 401 || status === 403) return `Gemini HTTP ${status}：テスト用キーの有効性・権限を確認してください。`
  if (status === 404) return `Gemini HTTP ${status}：このキーで ${MODEL} が使えるか確認してください。`
  return `Gemini HTTP ${status}：提供元でエラーが発生しました。`
}

export async function analyzeImage(file, apiKey, { request = fetch, signal } = {}) {
  if (!apiKey?.trim()) throw new Error("テスト用のGemini APIキーを入力してください。")
  const payload = await buildRequest(file)
  let response
  try {
    // The key is ONLY in this browser-to-Google header, never in URL, HTML,
    // localStorage, our static server, or any JSON written to disk.
    response = await request(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey.trim() },
      body: JSON.stringify(payload),
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal,
    })
  } catch (error) {
    if (error?.name === "AbortError") throw error
    throw new Error("ブラウザからGeminiに接続できません。ネットワークまたはCORS制限を確認してください。")
  }
  if (!response.ok) throw new Error(providerError(response.status))
  let body
  try { body = await response.json() } catch { throw new Error("Geminiから有効な応答が返りませんでした。") }
  return parseGeminiResponse(body)
}
