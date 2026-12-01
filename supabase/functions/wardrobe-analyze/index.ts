import { AIServiceError } from "../_shared/gemini.ts"
import { aiFailure, authenticatedClient, generateJson, json, preflight } from "../_shared/http.ts"
import { encodeBase64, isOwnedImagePath, parseAnalysis } from "../_shared/validation.ts"

const MAX_IMAGE_BYTES = 5 * 1024 * 1024 // must match the Storage bucket limit
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"])

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return preflight()
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405)

  try {
    const auth = await authenticatedClient(req)
    if (!auth) return json({ error: "Authentication required" }, 401)
    const body = await req.json().catch(() => null)
    if (!isOwnedImagePath(body?.imagePath, auth.user.id)) {
      return json({ error: "Invalid image path" }, 400)
    }
    if (!Deno.env.get("GEMINI_API_KEY")) return json({ error: "AI is not configured" }, 503)

    // Storage download uses the caller's JWT, so the Storage SELECT policy also
    // verifies ownership. Never fetch an arbitrary client-supplied URL (SSRF).
    const { data: image, error } = await auth.supabase.storage
      .from("wardrobe-images").download(body.imagePath)
    if (error || !image) return json({ error: "Image not found" }, 404)
    if (image.size > MAX_IMAGE_BYTES || !IMAGE_TYPES.has(image.type)) {
      return json({ error: "Unsupported image" }, 400)
    }
    const { data: allowed, error: quotaError } = await auth.supabase.rpc("consume_ai_quota", { p_action: "analyze" })
    if (quotaError) throw quotaError
    if (!allowed) return json({ error: "AIの利用回数上限（1時間に10回）に達しました" }, 429)

    const generated = await generateJson([
      { text: "服の画像を解析し、JSONのみで返してください。category は tops/bottoms/shoes/outerwear/dresses/accessories/other、sub_category は短い名称、colors は [{name, hex: #RRGGBB}]、season は spring/summer/autumn/winter の配列、occasion_tags は casual/office/date/formal の配列、ai_confidence は 0-100 の数値にしてください。" },
      { inlineData: { mimeType: image.type, data: encodeBase64(new Uint8Array(await image.arrayBuffer())) } },
    ])
    let analysis
    try {
      analysis = parseAnalysis(generated)
    } catch {
      throw new AIServiceError("AIの解析結果を確認できませんでした。再試行してください", 502, "invalid-analysis")
    }
    return json({ analysis })
  } catch (error) {
    return aiFailure(error, "画像の解析に失敗しました", "wardrobe-analyze failed")
  }
})
