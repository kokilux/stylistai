// Dependency-free so the same validation can be exercised by the Node test suite
// and by the Deno Edge Functions. AI output is untrusted input.
export const CATEGORIES = ["tops", "bottoms", "shoes", "outerwear", "dresses", "accessories", "other"] as const
export const SLOTS = ["top", "bottom", "shoes", "outerwear", "dress", "accessory", "other"] as const
const SEASONS = ["spring", "summer", "autumn", "winter"] as const
const OCCASIONS = ["casual", "office", "date", "formal"] as const

export type Analysis = {
  category: typeof CATEGORIES[number]
  sub_category: string
  colors: { name: string; hex: string }[]
  season: string[]
  occasion_tags: string[]
  ai_confidence: number
}

export type SelectedItem = {
  wardrobe_item_id: string
  slot: typeof SLOTS[number]
  reason: string
}

export type AIOutfit = {
  outfit_name: string
  occasion: string
  selected_items: SelectedItem[]
  styling_tip: string
}

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Invalid AI response")
  }
  return value as Record<string, unknown>
}

function shortString(value: unknown, max: number, fallback?: string): string {
  if (value === undefined || value === null) return fallback ?? ""
  if (typeof value !== "string" || value.length > max) throw new Error("Invalid AI response")
  return value
}

function oneOf<T extends string>(value: unknown, options: readonly T[]): T {
  if (typeof value !== "string" || !options.includes(value as T)) throw new Error("Invalid AI response")
  return value as T
}

function stringList(value: unknown, options: readonly string[]): string[] {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value) || value.length > 8) throw new Error("Invalid AI response")
  return value.map((v) => oneOf(v, options))
}

export function parseGeminiJson(text: unknown): unknown {
  if (typeof text !== "string" || text.length > 20_000) throw new Error("Invalid AI response")
  // Some models wrap JSON in a code fence despite responseMimeType.
  const json = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
  return JSON.parse(json)
}

export function parseAnalysis(value: unknown): Analysis {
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
    colors: colors.map((color) => {
      const c = record(color)
      const hex = shortString(c.hex, 7)
      if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error("Invalid AI response")
      return { name: shortString(c.name, 50), hex }
    }),
    season: stringList(result.season, SEASONS),
    occasion_tags: stringList(result.occasion_tags, OCCASIONS),
    ai_confidence: confidence,
  }
}

export function parseOutfit(value: unknown, ownedIds: ReadonlySet<string>): AIOutfit {
  const result = record(value)
  if (!Array.isArray(result.selected_items) ||
      result.selected_items.length < 1 || result.selected_items.length > 10) {
    throw new Error("Invalid AI response")
  }
  const seen = new Set<string>()
  const selected_items = result.selected_items.map((raw) => {
    const item = record(raw)
    const id = shortString(item.wardrobe_item_id, 36)
    if (!ownedIds.has(id) || seen.has(id)) throw new Error("Invalid or duplicate wardrobe item")
    seen.add(id)
    return {
      wardrobe_item_id: id,
      slot: oneOf(item.slot, SLOTS),
      reason: shortString(item.reason, 200),
    }
  })
  return {
    outfit_name: shortString(result.outfit_name, 100, "AI生成コーデ"),
    occasion: shortString(result.occasion, 100),
    selected_items,
    styling_tip: shortString(result.styling_tip, 500),
  }
}

export function isOwnedImagePath(value: unknown, userId: string): value is string {
  return typeof value === "string" &&
    new RegExp(`^${userId}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|png|webp)$`).test(value)
}

// Avoid spreading a multi-megabyte Uint8Array into String.fromCharCode:
// that exceeds the JS engine's maximum number of function arguments.
export function encodeBase64(bytes: Uint8Array): string {
  const chunks: string[] = []
  const chunkSize = 3 * 16_384 // divisible by 3; base64 blocks can be joined
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))))
  }
  return chunks.join("")
}
