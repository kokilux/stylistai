import { describe, expect, it, vi } from "vitest"
import { parseAnalysis, parseGeminiJson, parseOutfit, encodeBase64, isOwnedImagePath } from "@/supabase/functions/_shared/validation"
import { signedImageUrls, storagePath } from "@/lib/wardrobe-images"

const user = "11111111-1111-4111-8111-111111111111"
const other = "22222222-2222-4222-8222-222222222222"
const ownedId = "33333333-3333-4333-8333-333333333333"
const imagePath = `${user}/${ownedId}.jpg`

const outfit = {
  outfit_name: "春のコーデ",
  occasion: "お出かけ",
  selected_items: [{ wardrobe_item_id: ownedId, slot: "top", reason: "合うから" }],
  styling_tip: "羽織りを追加",
}

describe("untrusted AI response", () => {
  it("accepts JSON, including a fenced response, and only owned wardrobe IDs", () => {
    expect(parseGeminiJson(`\n\`\`\`json\n${JSON.stringify(outfit)}\n\`\`\``)).toEqual(outfit)
    expect(parseOutfit(outfit, new Set([ownedId]))).toEqual(outfit)
  })

  it("rejects hallucinated, duplicate, empty and invalid item selections", () => {
    expect(() => parseOutfit({ ...outfit, selected_items: [{ ...outfit.selected_items[0], wardrobe_item_id: other }] }, new Set([ownedId]))).toThrow()
    expect(() => parseOutfit({ ...outfit, selected_items: [...outfit.selected_items, ...outfit.selected_items] }, new Set([ownedId]))).toThrow()
    expect(() => parseOutfit({ ...outfit, selected_items: [] }, new Set([ownedId]))).toThrow()
    expect(() => parseOutfit({ ...outfit, selected_items: [{ ...outfit.selected_items[0], slot: "fake" }] }, new Set([ownedId]))).toThrow()
    expect(() => parseOutfit({ ...outfit, styling_tip: "x".repeat(1000) }, new Set([ownedId]))).toThrow()
  })

  it("accepts a valid analysis but rejects malformed colors and confidence", () => {
    const analysis = { category: "tops", colors: [{ name: "青", hex: "#abcdef" }], season: ["spring"], occasion_tags: ["casual"], ai_confidence: 82 }
    expect(parseAnalysis(analysis).category).toBe("tops")
    expect(() => parseAnalysis({ ...analysis, colors: [{ name: "青", hex: "url(javascript:...)" }] })).toThrow()
    expect(() => parseAnalysis({ ...analysis, ai_confidence: 999 })).toThrow()
    expect(() => parseAnalysis({ ...analysis, category: "injected" })).toThrow()
  })

  it("encodes images much larger than the old function-argument limit", () => {
    const bytes = Uint8Array.from({ length: 200_003 }, (_, i) => i % 256)
    expect(encodeBase64(bytes)).toBe(Buffer.from(bytes).toString("base64"))
  })
})

describe("private wardrobe image paths", () => {
  it("only accepts canonical files inside the user's folder", () => {
    expect(isOwnedImagePath(imagePath, user)).toBe(true)
    for (const path of [imagePath.replace(user, other), "https://evil.example/photo.jpg", `${user}/../secret.jpg`, `${user}/a.png`]) {
      expect(isOwnedImagePath(path, user)).toBe(false)
    }
  })

  it("recognises old public URLs only from this project's bucket", () => {
    const project = "https://example.supabase.co"
    expect(storagePath(`${project}/storage/v1/object/public/wardrobe-images/${imagePath}`, project)).toBe(imagePath)
    expect(storagePath("https://evil.example/storage/v1/object/public/wardrobe-images/secret", project)).toBeNull()
    expect(storagePath("../secret.png", project)).toBeNull()
    expect(storagePath("http://localhost/private.png", project)).toBeNull()
  })

  it("signs only the caller's images, never legacy root paths or another user's", async () => {
    const createSignedUrls = vi.fn(async (paths: string[]) => ({
      data: paths.map((path) => ({ path, signedUrl: `https://signed.example/${path}` })), error: null,
    }))
    const client = { storage: { from: () => ({ createSignedUrls }) } } as unknown as Parameters<typeof signedImageUrls>[0]
    const urls = await signedImageUrls(client, [imagePath, `${other}/${ownedId}.jpg`, "legacy.jpg", imagePath], user, "https://example.supabase.co")
    expect(createSignedUrls).toHaveBeenCalledWith([imagePath], 3600)
    expect(Object.keys(urls)).toEqual([imagePath])
  })
})
